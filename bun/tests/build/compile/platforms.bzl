"""Builds a target for the seven platforms bun_compile compiles for (feature 008 research R15).

A 1:2+ transition on `//command_line_option:platforms`, as rules_go's `go_cross_transition` sets it
(research B8, P4), read through `ctx.split_attr` (B11). Only digests leave the rule: the executables
it builds are about 100 MB each (plan.md's disk budget).
"""

load(":digests.bzl", "DIGEST_ATTRS", "DIGEST_TOOLCHAINS", "digest_files")

# The seven platforms of the pinned toolchains (data-model.md, "Target platform → --target").
COMPILE_PLATFORMS = [
    "linux_x64",
    "linux_aarch64",
    "linux_x64_musl",
    "linux_aarch64_musl",
    "darwin_x64",
    "darwin_aarch64",
    "windows_x64",
]

def _platforms_transition_impl(_settings, _attr):
    return {
        platform: {"//command_line_option:platforms": str(Label("//bun/tests/platforms:" + platform))}
        for platform in COMPILE_PLATFORMS
    }

_platforms_transition = transition(
    implementation = _platforms_transition_impl,
    inputs = [],
    outputs = ["//command_line_option:platforms"],
)

def _compile_for_platforms_impl(ctx):
    digests = []
    listing = {}
    for platform in COMPILE_PLATFORMS:
        files = []
        for target in ctx.split_attr.srcs[platform]:
            files.extend(target[DefaultInfo].files.to_list())
        platform_digests, entries = digest_files(ctx, files, "{}/{}".format(ctx.label.name, platform))
        digests.extend(platform_digests)
        listing[platform] = entries
    out = ctx.actions.declare_file(ctx.label.name + ".json")
    ctx.actions.write(out, json.encode(listing))
    files = digests + [out]
    return [DefaultInfo(files = depset(files), runfiles = ctx.runfiles(files))]

compile_for_platforms = rule(
    implementation = _compile_for_platforms_impl,
    doc = """Builds `srcs` for each of the seven platforms and writes the SHA-256 of each file
`<name>/<platform>/<short path>.sha256`, and `<name>.json`: per platform, each file's
`short_path`, `File.root.path` and its digest's rlocation path.""",
    attrs = DIGEST_ATTRS | {
        "srcs": attr.label_list(cfg = _platforms_transition, mandatory = True),
    },
    toolchains = DIGEST_TOOLCHAINS,
)
