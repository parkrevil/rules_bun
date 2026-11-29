"""Implementation of the `bun_build` and `bun_compile` rules (feature 008).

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
load(":run.bzl", "required_toolchain")
load(":store_layout.bzl", "lockfile_dir", "store_layout")

_EXECUTION_TYPE = Label("//bun/toolchain:execution_type")
_TARGET_TYPE = Label("//bun/toolchain:target_type")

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
    for attribute in ["entry_naming", "chunk_naming", "asset_naming", "root"]:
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

# The loader values bun.com documents as unavailable in the bundler, and the page that does
# (research R6, S8, S11, E40).
_UNAVAILABLE_LOADERS = {
    "base64": "bun.com/docs/bundler/esbuild, where esbuild's base64 loader is not implemented",
    "binary": "bun.com/docs/bundler/esbuild, where esbuild's binary loader is not implemented",
    "copy": "bun.com/docs/bundler/esbuild, where esbuild's copy loader is not implemented",
    "dataurl": "bun.com/docs/bundler/esbuild, where esbuild's dataurl loader is not implemented",
    "empty": "bun.com/docs/bundler/esbuild, where esbuild's empty loader is not implemented",
    "sh": "bun.com/docs/bundler/loaders, where the sh loader is not available in the bundler",
}

_IDENTIFIER_START = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$"
_IDENTIFIER_PART = _IDENTIFIER_START + "0123456789"

def _is_identifier(name):
    if not name or name[0] not in _IDENTIFIER_START:
        return False
    for c in name.elems():
        if c not in _IDENTIFIER_PART:
            return False
    return True

def _check_template(ctx, attribute):
    """A naming template must stay inside the output directory (research R7)."""
    value = getattr(ctx.attr, attribute)
    if value and (_is_absolute(value) or ".." in value.replace("\\", "/").split("/")):
        fail("{}: {} {}: a naming template must be a relative path inside the output directory, without .. segments".format(
            ctx.label,
            attribute,
            value,
        ))

def _define_flags(ctx):
    """`--define=<K>=<V>` per `define` entry, sorted by key (research R6)."""
    flags = []
    for key in sorted(ctx.attr.define.keys()):
        if "=" in key:
            fail("{}: define {}: a define key cannot hold =, which separates the key from the value".format(ctx.label, key))
        flags.append("--define={}={}".format(key, ctx.attr.define[key]))
    return flags

def _loader_flags(ctx):
    """`--loader=<.ext>:<loader>` per `loader` entry, sorted by key (research R6)."""
    flags = []
    for key in sorted(ctx.attr.loader.keys()):
        value = ctx.attr.loader[key]
        if not key.startswith(".") or ":" in key:
            fail("{}: loader {}: a loader key must be a file extension starting with . and holding no :".format(ctx.label, key))
        if value in _UNAVAILABLE_LOADERS:
            fail("{}: loader {}: the {} loader is not available in Bun's bundler ({})".format(ctx.label, value, value, _UNAVAILABLE_LOADERS[value]))
        flags.append("--loader={}:{}".format(key, value))
    return flags

def _env_flags(ctx):
    """`--define=process.env.<NAME>=<JSON>` for each `env` name `env_mode` selects, sorted (R8).

    Bun's `--env` reads Bun's own process environment, which the driver empties; the rule
    inlines the declared values through `define`, as bun.com documents `--env` (research R8).
    """
    for name in ctx.attr.env.keys():
        if not _is_identifier(name):
            fail("{}: env {}: an env name must be a JavaScript identifier, as process.env.<NAME> reads it".format(ctx.label, name))
    mode = ctx.attr.env_mode
    if mode == "*":
        fail("{}: env_mode *: an empty prefix selects every variable; use env_mode = \"inline\"".format(ctx.label))
    if mode in ("", "disable"):
        selected = []
    elif mode == "inline":
        selected = sorted(ctx.attr.env.keys())
    elif mode.endswith("*") and "*" not in mode[:-1]:
        selected = sorted([name for name in ctx.attr.env.keys() if name.startswith(mode[:-1])])
    else:
        fail("{}: env_mode {}: env_mode must be inline, <PREFIX>* with a non-empty prefix, or disable".format(ctx.label, mode))
    for name in selected:
        key = "process.env." + name
        if key in ctx.attr.define:
            fail("{}: define {}: env_mode {} also inlines env's {} as {}; set the value in env or in define, not in both".format(
                ctx.label,
                key,
                mode,
                name,
                key,
            ))
    return ["--define=process.env.{}={}".format(name, json.encode(ctx.attr.env[name])) for name in selected]

def _option_flags(ctx, root):
    """Bun's flags for the options a target sets, in data-model.md's order; unset is absent (P2)."""
    flags = []
    for attribute, flag in [("target", "--target"), ("format", "--format")]:
        if getattr(ctx.attr, attribute):
            flags.append("{}={}".format(flag, getattr(ctx.attr, attribute)))
    for attribute, flag in [
        ("minify", "--minify"),
        ("minify_whitespace", "--minify-whitespace"),
        ("minify_syntax", "--minify-syntax"),
        ("minify_identifiers", "--minify-identifiers"),
    ]:
        if getattr(ctx.attr, attribute):
            flags.append(flag)
    if ctx.attr.sourcemap:
        flags.append("--sourcemap=" + ctx.attr.sourcemap)
    if ctx.attr.splitting:
        flags.append("--splitting")
    flags.extend(["--external=" + p for p in sorted({p: True for p in ctx.attr.external}.keys())])
    if ctx.attr.packages:
        flags.append("--packages=" + ctx.attr.packages)
    flags.extend(_define_flags(ctx))
    flags.extend(_loader_flags(ctx))
    for attribute, flag in [
        ("entry_naming", "--entry-naming"),
        ("chunk_naming", "--chunk-naming"),
        ("asset_naming", "--asset-naming"),
    ]:
        _check_template(ctx, attribute)
        if getattr(ctx.attr, attribute):
            flags.append("{}={}".format(flag, getattr(ctx.attr, attribute)))
    if root:
        flags.append(root)
    if ctx.attr.public_path:
        flags.append("--public-path=" + ctx.attr.public_path)
    flags.extend(_env_flags(ctx))
    return flags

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
    directory = ctx.attr.output_dir or ctx.attr.splitting or len(ctx.attr.entry_points) > 0
    name = ctx.label.name

    if directory:
        if ctx.attr.output_css:
            fail("{}: output_css True: in directory mode the directory holds the CSS bundle, so output_css declares nothing; leave it unset".format(ctx.label))
        outputs = [ctx.actions.declare_directory(name)]
        arguments = ["--outdir={outdir}"]
    else:
        _check_file_mode(ctx)
        outputs = [ctx.actions.declare_file(name + ".js")]
        if ctx.attr.sourcemap in ("linked", "external"):
            outputs.append(ctx.actions.declare_file(name + ".js.map"))
        if ctx.attr.output_css:
            outputs.append(ctx.actions.declare_file(name + ".css"))
        arguments = ["--outdir={outdir}", "--entry-naming={}.[ext]".format(name)]

    arguments.extend(_option_flags(ctx, _root_argument(ctx, entries)))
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

# data-model.md, "Target platform → --target": (os, cpu, musl) -> Bun's --target.
_COMPILE_TARGETS = {
    ("linux", "x86_64", False): "bun-linux-x64",
    ("linux", "x86_64", True): "bun-linux-x64-musl",
    ("linux", "aarch64", False): "bun-linux-arm64",
    ("linux", "aarch64", True): "bun-linux-arm64-musl",
    ("macos", "x86_64", False): "bun-darwin-x64",
    ("macos", "aarch64", False): "bun-darwin-arm64",
    ("windows", "x86_64", False): "bun-windows-x64",
}

def _has(ctx, attribute):
    return ctx.target_platform_has_constraint(getattr(ctx.attr, attribute)[platform_common.ConstraintValueInfo])

def _compile_target(ctx):
    """Bun's `--target` for the target platform, or an analysis error naming the platform (R10)."""
    os = [name for name in ["linux", "macos", "windows"] if _has(ctx, "_" + name)]
    cpu = [name for name in ["x86_64", "aarch64"] if _has(ctx, "_" + name)]
    musl = _has(ctx, "_musl")
    target = _COMPILE_TARGETS.get((os[0] if os else None, cpu[0] if cpu else None, musl and os == ["linux"]))
    if target == None:
        fail("{}: the target platform {} is not one of the seven bun_compile compiles for: Linux on x86_64 and aarch64, with glibc or musl, macOS on x86_64 and aarch64, and Windows on x86_64".format(
            ctx.label,
            ctx.fragments.platform.platform,
        ))
    return target

def _compile_entry(ctx):
    """The one entry point, checked as `bun_binary` checks its `entry_point`."""
    files = ctx.files.entry_point
    if len(files) != 1 or files[0].is_directory or ("." + files[0].extension) not in SOURCE_EXTENSIONS:
        fail("{}: entry_point must be exactly one file with one of the extensions {}; got {}".format(
            ctx.label,
            " ".join(SOURCE_EXTENSIONS),
            [_mirror_path(f) for f in files],
        ))
    return files

def _compile_flags(ctx):
    """Bun's flags for the options a `bun_compile` sets, in data-model.md's order (R10)."""
    flags = []
    for attribute, flag in [
        ("minify", "--minify"),
        ("minify_whitespace", "--minify-whitespace"),
        ("minify_syntax", "--minify-syntax"),
        ("minify_identifiers", "--minify-identifiers"),
    ]:
        if getattr(ctx.attr, attribute):
            flags.append(flag)
    if ctx.attr.sourcemap:
        flags.append("--sourcemap=" + ctx.attr.sourcemap)
    if ctx.attr.splitting:
        flags.append("--splitting")
    flags.extend(_define_flags(ctx))
    flags.extend(_loader_flags(ctx))
    _check_template(ctx, "asset_naming")
    if ctx.attr.asset_naming:
        flags.append("--asset-naming=" + ctx.attr.asset_naming)

    # The autoload settings: a flag only where the value differs from Bun's default (research R10).
    for attribute, default, flag in [
        ("autoload_dotenv", True, "--no-compile-autoload-dotenv"),
        ("autoload_bunfig", True, "--no-compile-autoload-bunfig"),
        ("autoload_tsconfig", False, "--compile-autoload-tsconfig"),
        ("autoload_package_json", False, "--compile-autoload-package-json"),
    ]:
        if getattr(ctx.attr, attribute) != default:
            flags.append(flag)
    for element in ctx.attr.exec_argv:
        if not element or [c for c in element.elems() if c in " \t\n\r\v\f"]:
            fail("{}: exec_argv {}: an element must be non-empty and hold no whitespace, because Bun splits --compile-exec-argv at spaces and keeps quotes as characters".format(
                ctx.label,
                repr(element),
            ))
    if ctx.attr.exec_argv:
        flags.append("--compile-exec-argv=" + " ".join(ctx.attr.exec_argv))
    if ctx.attr.jit_policy:
        flags.append("--compile-jit-policy=" + ctx.attr.jit_policy)
    return flags

def _bun_compile_impl(ctx):
    # The target toolchain first, then the table, before any field of the toolchain is read (R10).
    toolchain = required_toolchain(ctx, _TARGET_TYPE)
    target = _compile_target(ctx)
    buninfo = toolchain.buninfo
    entry_files = _compile_entry(ctx)
    windows = target == "bun-windows-x64"
    executable = ctx.actions.declare_file(ctx.label.name + (".exe" if windows else ""))
    arguments = [
        "--compile",
        "--target=" + target,
        "--compile-executable-path={executable_path}",
        "--outfile={outfile}",
    ] + _compile_flags(ctx) + [_mirror_path(f) for f in entry_files]
    _run_driver(
        ctx,
        mode = "compile",
        mnemonic = "BunCompile",
        progress_message = "Compiling %{label} with bun build --compile",
        inputs = _inputs(ctx, entry_files, ctx.attr.deps),
        arguments = arguments,
        outputs = [executable],
        extra = {"executable_path": buninfo.bun.path},
        extra_inputs = [buninfo.bun],
    )
    return [DefaultInfo(executable = executable, files = depset([executable]))]

# Options bun_build shares with bun_compile (data-model.md; research R6, R10).
_SHARED_OPTION_ATTRS = {
    "asset_naming": attr.string(
        doc = "Bun's `--asset-naming` template for files an import makes Bun write, relative to the output directory.",
    ),
    "define": attr.string_dict(
        doc = "Bun's `--define`, one flag per entry, sorted by key: the key is replaced by the value, which Bun parses as JSON or else as an expression.",
    ),
    "loader": attr.string_dict(
        doc = "Bun's `--loader`, one flag per entry, sorted by key: file extension (with its leading `.`) to loader.",
    ),
    "minify": attr.bool(doc = "Bun's `--minify`."),
    "minify_identifiers": attr.bool(doc = "Bun's `--minify-identifiers`."),
    "minify_syntax": attr.bool(doc = "Bun's `--minify-syntax`."),
    "minify_whitespace": attr.bool(doc = "Bun's `--minify-whitespace`."),
    "sourcemap": attr.string(
        doc = "Bun's `--sourcemap`.",
        values = ["linked", "inline", "external", "none", ""],
    ),
    "splitting": attr.bool(doc = "Bun's `--splitting`."),
}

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
    attrs = _COMMON_ATTRS | _SHARED_OPTION_ATTRS | {
        "chunk_naming": attr.string(
            doc = "Directory mode: Bun's `--chunk-naming` template, relative to the output directory.",
        ),
        "entry_naming": attr.string(
            doc = "Directory mode: Bun's `--entry-naming` template, relative to the output directory.",
        ),
        "env": attr.string_dict(
            doc = "Environment variables, name to literal value, inlined as `env_mode` selects them; they never enter Bun's environment.",
        ),
        "env_mode": attr.string(
            doc = "Which names of `env` are inlined: `inline` (all), `<PREFIX>*`, `disable` or unset (none).",
        ),
        "external": attr.string_list(
            doc = "Bun's `--external`, one flag per pattern, sorted and de-duplicated.",
        ),
        "format": attr.string(
            doc = "Bun's `--format`.",
            values = ["esm", "cjs", "iife", ""],
        ),
        "packages": attr.string(
            doc = "Bun's `--packages`.",
            values = ["external", "bundle", ""],
        ),
        "public_path": attr.string(
            doc = "Bun's `--public-path`.",
        ),
        "target": attr.string(
            doc = "Bun's `--target`.",
            values = ["browser", "bun", "node", ""],
        ),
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

bun_compile = rule(
    implementation = _bun_compile_impl,
    doc = """Compiles a TypeScript or JavaScript entry point into a standalone executable with
`bun build --compile`.

The executable `<name>` (`<name>.exe` for a Windows target platform) is the target's only output;
it embeds the target platform's pinned Bun and runs without Bun installed.
""",
    executable = True,
    fragments = ["platform"],
    attrs = _COMMON_ATTRS | _SHARED_OPTION_ATTRS | {
        "autoload_bunfig": attr.bool(
            default = True,
            doc = "Whether the executable reads `bunfig.toml` at run time; `False` passes `--no-compile-autoload-bunfig`.",
        ),
        "autoload_dotenv": attr.bool(
            default = True,
            doc = "Whether the executable reads `.env` at run time; `False` passes `--no-compile-autoload-dotenv`.",
        ),
        "autoload_package_json": attr.bool(
            doc = "Whether the executable reads `package.json` at run time; `True` passes `--compile-autoload-package-json`.",
        ),
        "autoload_tsconfig": attr.bool(
            doc = "Whether the executable reads `tsconfig.json` at run time; `True` passes `--compile-autoload-tsconfig`.",
        ),
        "entry_point": attr.label(
            doc = "The one entry point (`.ts .tsx .mts .cts .js .jsx .mjs .cjs`).",
            allow_files = True,
            mandatory = True,
        ),
        "exec_argv": attr.string_list(
            doc = "Runtime arguments embedded in the executable, its `process.execArgv`: one `--compile-exec-argv`, the elements joined by spaces.",
        ),
        "jit_policy": attr.string(
            doc = "Bun's `--compile-jit-policy`.",
        ),
        "_aarch64": attr.label(default = Label("@platforms//cpu:aarch64")),
        "_linux": attr.label(default = Label("@platforms//os:linux")),
        "_macos": attr.label(default = Label("@platforms//os:macos")),
        "_musl": attr.label(default = Label("//bun/platforms/libc:musl")),
        "_windows": attr.label(default = Label("@platforms//os:windows")),
        "_x86_64": attr.label(default = Label("@platforms//cpu:x86_64")),
    },
    toolchains = [
        _EXECUTION_TYPE,
        config_common.toolchain_type(_TARGET_TYPE, mandatory = False),
    ],
)
