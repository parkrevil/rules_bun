"""Implementation of the `bun_build` rule (feature 008).

One action per target: the execution platform's Bun runs the rule-owned driver `build_driver.js`
with the rule's `--config=` and `--no-env-file`, as `npm_replacement_check` runs
`check_integrity.js` (research R2). The driver copies every declared file as a regular file into a
private directory outside the execution root, at its workspace-relative ("mirror") path, lays out
npm packages as the pinned Bun's isolated install does, runs `bun build` there with the target's
options and copies the declared outputs to the target's outputs (research R3, R5). The rule writes
what the driver needs into a build request, `<name>.bun_build.json` (data-model.md "Build
request").
"""

load(":library.bzl", "SOURCE_EXTENSIONS", "declared_targets_aspect", "library_info")
load(":providers.bzl", "BunLibraryInfo")
load(":store_layout.bzl", "lockfile_dir", "store_layout")

_EXECUTION_TYPE = Label("//bun/toolchain:execution_type")

def _mirror_path(f):
    """A file's path in the private copy: its workspace-relative path (research R3).

    The main repository's files lie at their `short_path`, another repository's at
    `external/<repository>/<path>`, for source and generated files alike.
    """
    if f.short_path.startswith("../"):
        return "external/" + f.short_path[len("../"):]
    return f.short_path

def _mirror_of_runfiles_path(path):
    """The mirror path of a runfiles path: `_main/<path>` or `<repository>/<path>`."""
    repository, _, rest = path.partition("/")
    if repository == "_main":
        return rest
    return "/".join([p for p in ["external", repository, rest] if p])

def _package_mirror_path(label):
    """The mirror path of a label's package."""
    if label.repo_name:
        return "/".join([p for p in ["external", label.repo_name, label.package] if p])
    return label.package

def _store_root(lockfile):
    """The store of a hub in the private copy: `<lockfile dir>/node_modules/.bun` (research R3)."""
    directory = lockfile_dir(lockfile)
    return (directory + "/" if directory else "") + "node_modules/.bun"

def _normalize(path):
    """`path` with `.` and `..` segments resolved, or `None` when it leaves its root."""
    parts = []
    for segment in path.split("/"):
        if segment in ("", "."):
            continue
        if segment == "..":
            if not parts:
                return None
            parts.pop()
        else:
            parts.append(segment)
    return "/".join(parts)

def _is_absolute(path):
    return path.startswith("/") or path.startswith("\\") or (len(path) > 1 and path[1] == ":")

def _entry_files(ctx):
    """The entry points, checked: exactly one of the two attributes, each with a source extension."""
    has_entry_point = ctx.attr.entry_point != None
    has_entry_points = len(ctx.attr.entry_points) > 0
    if has_entry_point == has_entry_points:
        fail("{}: entry_point and entry_points: set exactly one of them, entry_point for one bundle file or entry_points for an output directory".format(ctx.label))
    attribute = "entry_point" if has_entry_point else "entry_points"
    files = ctx.files.entry_point if has_entry_point else ctx.files.entry_points
    for f in files:
        if f.is_directory or ("." + f.extension) not in SOURCE_EXTENSIONS:
            fail("{}: {} {}: an entry point must be a file with one of the extensions {}".format(
                ctx.label,
                attribute,
                _mirror_path(f),
                " ".join(SOURCE_EXTENSIONS),
            ))
    return files

def _root_argument(ctx, entries):
    """`--root=<mirror path>`, `--root=.` for the workspace root, or `None` when `root` is unset (R7).

    `root` is relative to the target's package; it must stay inside the workspace and be an
    ancestor of every entry point, as bun.com describes the root (research R7, S1, E59).
    """
    root = ctx.attr.root
    if not root:
        return None
    if _is_absolute(root):
        fail("{}: root {}: the root must be a path relative to the target's package".format(ctx.label, root))
    path = _normalize(_package_mirror_path(ctx.label) + "/" + root)
    if path == None:
        fail("{}: root {}: the root leaves the workspace root".format(ctx.label, root))
    for entry in entries:
        if path and not entry.startswith(path + "/"):
            fail("{}: root {}: {} is not an ancestor of the entry point {}; bun.com documents the root as the directory that holds every entry point".format(
                ctx.label,
                root,
                path,
                entry,
            ))
    return "--root=" + (path or ".")

def _check_file_mode(ctx):
    """Fails for what only directory mode accepts (research R5, E49)."""
    for attribute in ["root"]:
        value = getattr(ctx.attr, attribute)
        if value:
            fail("{}: {} {}: file mode, one entry_point without output_dir, takes no {}; directory mode (output_dir = True) accepts it".format(
                ctx.label,
                attribute,
                value,
                attribute,
            ))
    if "[" in ctx.label.name:
        fail("{}: name {}: a file-mode target name cannot hold [, which Bun reads as a placeholder of its naming template; directory mode (output_dir = True) accepts it".format(
            ctx.label,
            ctx.label.name,
        ))

def _inputs(ctx, entries, deps):
    """The files and produced directories to copy, and the npm layout, of a target (research R3).

    Returns:
        `struct(files, trees, links, checks)`: the request's `files`, `trees` and `links`, and the
        replacement stamps of the carried npm instances; `files` and `trees` as `(mirror path,
        File)` pairs.
    """
    info = library_info(entries + ctx.files.srcs, [], deps)
    declared = {}
    for f in info.srcs.to_list() + info.data.to_list():
        declared.setdefault(f.path, f)
    files = [(_mirror_path(f), f) for f in declared.values() if not f.is_directory]
    trees = [(_mirror_path(f), f) for f in declared.values() if f.is_directory]

    layout = store_layout(ctx, deps, {f: True for f in declared.values()})
    stores = {}
    for entry in layout.entries:
        roots = [_store_root(lockfile) for lockfile in entry.lockfiles]
        stores[entry.path.partition("/")[0]] = roots
        trees.extend([(root + "/" + entry.path, entry.tree) for root in roots])
    links = []
    for path, target in layout.edges:
        for root in stores[path.partition("/")[0]]:
            to = root + "/" + target.path if target.kind == "store" else _mirror_of_runfiles_path(target.path)
            links.append([root + "/" + path, to])
    for path, target in layout.links:
        to = _store_root(target.lockfile) + "/" + target.path if target.kind == "store" else _mirror_of_runfiles_path(target.path)
        links.append([_mirror_of_runfiles_path(path), to])
    return struct(files = files, trees = trees, links = links, checks = layout.checks)

def _run_driver(ctx, mode, mnemonic, progress_message, inputs, arguments, outputs, extra = {}, extra_inputs = []):
    """Writes the build request and runs the driver in one action (research R2)."""
    request = ctx.actions.declare_file(ctx.label.name + ".bun_build.json")
    content = {
        "label": str(ctx.label),
        "mode": mode,
        "files": [[mirror, f.path] for mirror, f in inputs.files],
        "trees": [[mirror, f.path] for mirror, f in inputs.trees],
        "links": inputs.links,
        "arguments": arguments,
        "outputs": [[f.path, f.path] for f in outputs],
        "config": ctx.file._bunfig.path,
    } | extra
    ctx.actions.write(request, json.encode(content))

    buninfo = ctx.toolchains[_EXECUTION_TYPE].buninfo
    args = ctx.actions.args()
    args.add("--config=" + ctx.file._bunfig.path)
    args.add("--no-env-file")
    args.add(ctx.file._driver)
    args.add(request)
    ctx.actions.run(
        executable = buninfo.bun,
        arguments = [args],
        inputs = depset(
            [ctx.file._driver, ctx.file._bunfig, request] + extra_inputs + inputs.checks +
            [f for _, f in inputs.files] + [f for _, f in inputs.trees],
        ),
        tools = buninfo.tool_files,
        outputs = outputs,
        env = {"BUN_RUNTIME_TRANSPILER_CACHE_PATH": "0"},
        mnemonic = mnemonic,
        progress_message = progress_message,
        toolchain = _EXECUTION_TYPE,
    )

def _bun_build_impl(ctx):
    entry_files = _entry_files(ctx)
    entries = [_mirror_path(f) for f in entry_files]
    directory = ctx.attr.output_dir or len(ctx.attr.entry_points) > 0
    name = ctx.label.name

    if directory:
        if ctx.attr.output_css:
            fail("{}: output_css True: in directory mode the directory holds the CSS bundle, so output_css declares nothing; leave it unset".format(ctx.label))
        outputs = [ctx.actions.declare_directory(name)]
        arguments = ["--outdir={outdir}"]
    else:
        _check_file_mode(ctx)
        outputs = [ctx.actions.declare_file(name + ".js")]
        if ctx.attr.output_css:
            outputs.append(ctx.actions.declare_file(name + ".css"))
        arguments = ["--outdir={outdir}", "--entry-naming={}.[ext]".format(name)]

    root = _root_argument(ctx, entries)
    if root:
        arguments.append(root)
    arguments.extend(entries)

    _run_driver(
        ctx,
        mode = "directory" if directory else "file",
        mnemonic = "BunBuild",
        progress_message = "Bundling %{label} with bun build",
        inputs = _inputs(ctx, entry_files, ctx.attr.deps),
        arguments = arguments,
        outputs = outputs,
    )
    return [DefaultInfo(files = depset(outputs), runfiles = ctx.runfiles(outputs))]

_COMMON_ATTRS = {
    "deps": attr.label_list(
        doc = "`bun_library` targets and npm package targets (`:node_modules/<package>`) the entry points import; their sources, data files and packages are copied too.",
        providers = [BunLibraryInfo],
        aspects = [declared_targets_aspect],
    ),
    "srcs": attr.label_list(
        doc = "Files the entry points import: sources, files a loader handles, a `tsconfig.json` or `package.json`, and directories other rules produced.",
        allow_files = True,
    ),
    "_bunfig": attr.label(
        default = Label("//bun/private:isolated_bunfig.toml"),
        allow_single_file = True,
    ),
    "_driver": attr.label(
        default = Label("//bun/private:build_driver.js"),
        allow_single_file = True,
    ),
}

bun_build = rule(
    implementation = _bun_build_impl,
    doc = """Bundles TypeScript and JavaScript with `bun build`.

File mode (one `entry_point`): the bundle `<name>.js`, and with `output_css = True` the CSS bundle
`<name>.css`. Directory mode (`entry_points`, or `output_dir = True`): one directory `<name>`
holding every file Bun writes. Bun runs in a private copy of the declared files.
""",
    attrs = _COMMON_ATTRS | {
        "entry_point": attr.label(
            doc = "The one entry point of file mode (`.ts .tsx .mts .cts .js .jsx .mjs .cjs`).",
            allow_single_file = True,
        ),
        "entry_points": attr.label_list(
            doc = "The entry points of directory mode, passed in this order.",
            allow_files = True,
        ),
        "output_css": attr.bool(
            doc = "File mode: declare `<name>.css`, the CSS bundle Bun writes for a CSS import.",
        ),
        "output_dir": attr.bool(
            doc = "Directory mode for one `entry_point`: the output is the directory `<name>`.",
        ),
        "root": attr.string(
            doc = "Directory mode: Bun's `--root`, relative to the target's package.",
        ),
    },
    toolchains = [_EXECUTION_TYPE],
)
