"""A test-only rule that builds one bundle target in the target and the exec configuration."""

def _bundle(target):
    return [f for f in target[DefaultInfo].files.to_list() if f.extension == "js"][0]

def _both_configs_impl(ctx):
    originals = {"exec": _bundle(ctx.attr.exec), "target": _bundle(ctx.attr.target)}
    outputs = []
    for config, original in originals.items():
        link = ctx.actions.declare_file("{}/{}.js".format(ctx.label.name, config))
        ctx.actions.symlink(output = link, target_file = original)
        outputs.append(link)
    paths = ctx.actions.declare_file(ctx.label.name + "/paths.json")
    ctx.actions.write(paths, json.encode({config: f.path for config, f in originals.items()}))
    outputs.append(paths)
    return [DefaultInfo(files = depset(outputs), runfiles = ctx.runfiles(outputs))]

both_configs = rule(
    implementation = _both_configs_impl,
    doc = """Links the `.js` bundle of `target`, built in the target configuration, to
`<name>/target.js`, and that of `exec`, built in the exec configuration, to `<name>/exec.js`, and
writes `<name>/paths.json` with each original's `File.path` (spec Edge Cases: one target in two
configurations in one build).""",
    attrs = {
        "exec": attr.label(mandatory = True, cfg = "exec"),
        "target": attr.label(mandatory = True),
    },
)
