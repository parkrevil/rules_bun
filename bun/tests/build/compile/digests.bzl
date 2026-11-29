"""SHA-256 digests of executables, which compile:oracle_test compares (feature 008 research R15).

A digest is a build action of the execution toolchain's Bun, built as `npm_replacement_check`
builds its action (constitution III, VI), so a test takes in `data` the digests, not the
executables, each about 100 MB (plan.md's disk budget).
"""

_EXECUTION_TYPE = Label("//bun/toolchain:execution_type")

DIGEST_ATTRS = {
    "_bunfig": attr.label(
        default = Label("//bun/private:isolated_bunfig.toml"),
        allow_single_file = True,
    ),
    "_script": attr.label(
        default = Label("//bun/tests/build/compile:sha256.js"),
        allow_single_file = True,
    ),
}

DIGEST_TOOLCHAINS = [_EXECUTION_TYPE]

def sha256_action(ctx, src, out):
    """Writes the SHA-256 of `src` as lowercase hex and a newline to `out`.

    Args:
        ctx: The rule context; the rule has `DIGEST_ATTRS` and `DIGEST_TOOLCHAINS`.
        src: The `File` to digest.
        out: The digest `File`.
    """
    buninfo = ctx.toolchains[_EXECUTION_TYPE].buninfo
    args = ctx.actions.args()
    args.add("--config=" + ctx.file._bunfig.path)
    args.add("--no-env-file")
    args.add(ctx.file._script)
    args.add(src)
    args.add(out)
    ctx.actions.run(
        executable = buninfo.bun,
        arguments = [args],
        inputs = [src, ctx.file._script, ctx.file._bunfig],
        tools = buninfo.tool_files,
        outputs = [out],
        env = {"BUN_RUNTIME_TRANSPILER_CACHE_PATH": "0"},
        mnemonic = "Sha256",
        progress_message = "Computing the SHA-256 of %s" % src.short_path,
        toolchain = _EXECUTION_TYPE,
    )

def _rlocation_path(f):
    return f.short_path[3:] if f.short_path.startswith("../") else "_main/" + f.short_path

def digest_files(ctx, files, prefix):
    """Digests each of `files` into `<prefix>/<short path>.sha256`.

    Args:
        ctx: The rule context; the rule has `DIGEST_ATTRS` and `DIGEST_TOOLCHAINS`.
        files: The `File`s to digest.
        prefix: The directory of the digests, relative to the rule's package.

    Returns:
        `(digests, entries)`: the digest `File`s, and per file a dict of its `short_path`, its
        `File.root.path` and its digest's rlocation path.
    """
    digests = []
    entries = []
    for f in files:
        out = ctx.actions.declare_file("{}/{}.sha256".format(prefix, f.short_path.replace("../", "external/")))
        sha256_action(ctx, f, out)
        digests.append(out)
        entries.append({"digest": _rlocation_path(out), "root": f.root.path, "short_path": f.short_path})
    return digests, entries

def _sha256_digests_impl(ctx):
    digests, entries = digest_files(ctx, ctx.files.srcs, ctx.label.name)
    listing = ctx.actions.declare_file(ctx.label.name + ".json")
    ctx.actions.write(listing, json.encode(entries))
    files = digests + [listing]
    return [DefaultInfo(files = depset(files), runfiles = ctx.runfiles(files))]

sha256_digests = rule(
    implementation = _sha256_digests_impl,
    doc = """Writes `<name>/<short path>.sha256` per file of `srcs` and `<name>.json`, a list of each
file's `short_path`, `File.root.path` and its digest's rlocation path. `DefaultInfo` holds the
digests and the listing, not the files.""",
    attrs = DIGEST_ATTRS | {
        "srcs": attr.label_list(allow_files = True, mandatory = True),
    },
    toolchains = DIGEST_TOOLCHAINS,
)
