"""A test-only rule that writes the bin directory of its configuration (feature 008 research R15)."""

def _bin_dir_impl(ctx):
    out = ctx.actions.declare_file(ctx.label.name + ".txt")
    ctx.actions.write(out, ctx.bin_dir.path)
    return [DefaultInfo(files = depset([out]), runfiles = ctx.runfiles([out]))]

bin_dir = rule(
    implementation = _bin_dir_impl,
    doc = """Writes `ctx.bin_dir.path`, the bin directory relative to the execution root
(`bazel-out/<configuration>/bin`), to `<name>.txt`. The oracle tests pass `--outdir` under it,
where `bun_build` makes Bun write, so the oracle run writes the same paths into bundles and maps.""",
    attrs = {},
)
