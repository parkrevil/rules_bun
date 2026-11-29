"""A probe of the inner build's shell environment (feature 008 research R15)."""

def _shell_env_probe_impl(ctx):
    out = ctx.actions.declare_file(ctx.label.name + ".txt")
    args = ctx.actions.args()
    args.add(out)
    ctx.actions.run(
        executable = ctx.attr.tool[DefaultInfo].files_to_run,
        arguments = [args],
        outputs = [out],
        use_default_shell_env = True,
        mnemonic = "ShellEnvProbe",
        progress_message = "Writing the shell environment probe %{output}",
    )
    return [DefaultInfo(files = depset([out]))]

shell_env_probe = rule(
    implementation = _shell_env_probe_impl,
    doc = "Runs `tool` with the default shell environment and its output path as the one argument.",
    attrs = {
        "tool": attr.label(executable = True, cfg = "exec", mandatory = True),
    },
)
