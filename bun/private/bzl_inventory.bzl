"""Lists the `bzl_library` targets of a package, for `//bun/tests/bzl_library:bzl_library_test`.

Not part of the public API (constitution I). A rule finalizer runs after every other target of the
package is defined, wherever the BUILD file calls it, and may call `native.existing_rules()`
(bazel.build, "Macros", "Finalizers"; feature 009 research R6), so a library added anywhere in the
file, by hand or by Gazelle, is listed.
"""

load("@bazel_skylib//:bzl_library.bzl", "StarlarkLibraryInfo")

BzlInventoryInfo = provider(
    doc = "The `bzl_library` targets of one package.",
    fields = {
        "libraries": "list of Label: each rule target of the package that provides `StarlarkLibraryInfo`.",
    },
)

def _bzl_inventory_rule_impl(ctx):
    return [BzlInventoryInfo(
        libraries = [target.label for target in ctx.attr.targets if StarlarkLibraryInfo in target],
    )]

_bzl_inventory_rule = rule(
    implementation = _bzl_inventory_rule_impl,
    attrs = {
        "targets": attr.label_list(
            doc = "Every rule target of the package.",
        ),
    },
    doc = "Provides the labels of the `targets` that provide `StarlarkLibraryInfo`.",
)

def _bzl_inventory_impl(name, visibility):
    _bzl_inventory_rule(
        name = name,
        testonly = True,
        targets = [":" + rule for rule in native.existing_rules().keys()],
        visibility = visibility,
    )

bzl_inventory = macro(
    implementation = _bzl_inventory_impl,
    finalizer = True,
    doc = """Declares a `testonly` target providing `BzlInventoryInfo` for the package's libraries.

A library is any rule target of the package that provides `StarlarkLibraryInfo`, as bazel-skylib's
and bazel_lib's `bzl_library` do, whatever its kind.
""",
)
