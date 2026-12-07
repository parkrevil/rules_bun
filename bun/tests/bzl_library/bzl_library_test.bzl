"""Tests that every `bzl_library` of `bun/` and `bun/private` provides what its source loads.

bazel-skylib's `bzl_library` documents `deps` as the libraries the sources load (feature 008
research B32), and `starlark_doc_extract` fails a source whose loads, direct or transitive, are not
among the files its `deps` provide (feature 008 research B31). One extract per listed library, with
the library as its only dep, checks the library. A skylib `unittest` checks that the list is
complete: each package's `bzl_inventory` finalizer lists the package's libraries wherever they are
declared (feature 009 research R6), and every one of them must be listed here with exactly
`[<name>.bzl]` as its `srcs`, so that its extract covers all of its sources; and every `.bzl` file
of `bun/` and `bun/private` must be a listed library's source. A library or `.bzl` file added later
fails until it is covered.
"""

load("@bazel_skylib//:bzl_library.bzl", "StarlarkLibraryInfo")
load("@bazel_skylib//lib:unittest.bzl", "unittest")
load("@bazel_skylib//rules:build_test.bzl", "build_test")
load("//bun/private:bzl_inventory.bzl", "BzlInventoryInfo")

# The packages whose libraries must each be listed, and whose `.bzl` files must each be a listed
# library's source.
_PACKAGES = ["bun", "bun/private"]

# Each package's `bzl_inventory` target.
_INVENTORIES = ["//{}:bzl_libraries".format(package) for package in _PACKAGES]

def _label_string(label):
    return "//{}:{}".format(label.package, label.name)

def _coverage_test_impl(ctx):
    env = unittest.begin(ctx)
    sources = {}
    for library in ctx.attr.libraries:
        label = library.label
        srcs = library[StarlarkLibraryInfo].srcs
        own = label.same_package_label(label.name + ".bzl")

        # One source named after the library, so that the library's extract covers all of it.
        if len(srcs) != 1 or srcs[0].owner != own:
            unittest.fail(env, "{}: srcs must be exactly [{}.bzl] of its own package, so that bzl_library_test extracts every source".format(
                _label_string(label),
                label.name,
            ))
        for src in srcs:
            sources[src.owner] = True
    listed = {library.label: True for library in ctx.attr.libraries}
    declared = {}
    for inventory in ctx.attr.inventories:
        for label in inventory[BzlInventoryInfo].libraries:
            declared[label] = True
            if label not in listed:
                unittest.fail(env, "{}: a bzl_library of {} that //bun/tests/bzl_library:BUILD.bazel does not list; list it, with srcs exactly [{}.bzl]".format(
                    _label_string(label),
                    label.package,
                    label.name,
                ))

    # A listed library that its package's inventory does not name means the inventory is incomplete.
    for label in listed:
        if label not in declared:
            unittest.fail(env, "{}: listed, but //{}:bzl_libraries does not name it".format(
                _label_string(label),
                label.package,
            ))
    for file in ctx.files.files:
        owner = file.owner

        # The main repository's canonical name is empty (research BZ5).
        if owner.repo_name != "" or owner.package not in _PACKAGES or file.extension != "bzl":
            continue
        if owner not in sources:
            unittest.fail(env, "{}: no bzl_library listed in //bun/tests/bzl_library:BUILD.bazel has it as its source; add the library to the list".format(
                file.short_path,
            ))
    return unittest.end(env)

_coverage_test = unittest.make(
    _coverage_test_impl,
    attrs = {
        "files": attr.label_list(
            allow_files = True,
            doc = "Files whose `.bzl` files of `bun/` and `bun/private` must each be a listed library's source.",
        ),
        "inventories": attr.label_list(
            providers = [BzlInventoryInfo],
            doc = "The `bzl_inventory` targets of `bun/` and `bun/private`, whose libraries must each be listed.",
        ),
        "libraries": attr.label_list(
            providers = [StarlarkLibraryInfo],
            doc = "The libraries under test.",
        ),
    },
)

def bzl_library_test(name, libraries):
    """Checks that each library provides what its source loads, and that every library is listed.

    Declares one `starlark_doc_extract` per library, a `build_test` of them (`<name>_extract`), a
    `unittest` of the libraries' coverage of the packages' `bzl_inventory` targets and of
    `//bun:all_files` (`<name>_coverage`), and a `test_suite` of both (`<name>`).

    Args:
        name: The name of the test suite.
        libraries: Labels `//<package>:<library>` of `bzl_library` targets whose only source is
            `//<package>:<library>.bzl`.
    """
    extracts = []
    for library in libraries:
        label = Label(library)
        extract = "{}_{}_doc".format(label.package.replace("/", "_"), label.name)
        native.starlark_doc_extract(
            name = extract,
            testonly = True,
            src = "//{}:{}.bzl".format(label.package, label.name),
            deps = [library],
        )
        extracts.append(":" + extract)

    build_test(
        name = name + "_extract",
        targets = extracts,
    )

    _coverage_test(
        name = name + "_coverage",
        libraries = libraries,
        inventories = _INVENTORIES,
        files = ["//bun:all_files"],
    )

    native.test_suite(
        name = name,
        tests = [
            ":" + name + "_coverage",
            ":" + name + "_extract",
        ],
    )
