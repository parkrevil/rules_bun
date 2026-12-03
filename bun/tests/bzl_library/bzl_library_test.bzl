"""Tests that every `bzl_library` of `bun/` and `bun/private` provides what its source loads.

bazel-skylib's `bzl_library` documents `deps` as the libraries the sources load (feature 008
research B32), and `starlark_doc_extract` fails a source whose loads, direct or transitive, are not
among the files its `deps` provide (feature 008 research B31). One extract per listed library, with
the library as its only dep, checks the library; a skylib `unittest` checks that every `.bzl` file
of `bun/` and `bun/private` is the only source of a listed library, so that a `.bzl` file added
later fails until its library is listed (feature 009 research R6). It keys on files: a further
library whose `srcs` repeat a listed library's source is not extracted against its own `deps`, and
no test can find it, since no supported query lists a package's targets to a test (research R6,
"Limit").
"""

load("@bazel_skylib//:bzl_library.bzl", "StarlarkLibraryInfo")
load("@bazel_skylib//lib:unittest.bzl", "unittest")
load("@bazel_skylib//rules:build_test.bzl", "build_test")

# The packages whose `.bzl` files must each be a listed library's source.
_PACKAGES = ["bun", "bun/private"]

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
        "libraries": attr.label_list(
            providers = [StarlarkLibraryInfo],
            doc = "The libraries under test.",
        ),
    },
)

def bzl_library_test(name, libraries):
    """Checks that each library provides what its source loads, and that every library is listed.

    Declares one `starlark_doc_extract` per library, a `build_test` of them (`<name>_extract`), a
    `unittest` of the libraries' coverage of `//bun:all_files` (`<name>_coverage`), and a
    `test_suite` of both (`<name>`).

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
        files = ["//bun:all_files"],
    )

    native.test_suite(
        name = name,
        tests = [
            ":" + name + "_coverage",
            ":" + name + "_extract",
        ],
    )
