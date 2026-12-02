"""Implementation of the `bun_build` and `bun_compile` rules (feature 008).

One action per target: the execution platform's Bun runs the rule-owned driver `build_driver.js`
with the rule's `--config=` and `--no-env-file`, as `npm_replacement_check` runs
`check_integrity.js` (research R2). The driver copies every declared file as a regular file into a
private directory outside the execution root, at its workspace-relative ("mirror") path, lays out
npm packages as the pinned Bun's isolated install does, runs `bun build` there with the target's
options, fails when a `tsconfig.json` or `jsconfig.json` there extends a file outside that
directory or Bun's metafile lists a file it read outside it, and copies the declared outputs to
the target's outputs (research R3, R5, G4, E73). The rule writes
what the driver needs into a build request, `<name>.bun_build.json` (data-model.md "Build
request").
"""

load(":library.bzl", "SOURCE_EXTENSIONS", "check_no_dep_source_directory", "declared_targets_aspect", "library_info")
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

_ASCII_LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

def _is_absolute(path):
    """Absolute on some execution platform: `/`, `\\`, or a Windows drive, an ASCII letter and `:`."""
    return path.startswith("/") or path.startswith("\\") or (len(path) > 1 and path[0] in _ASCII_LETTERS and path[1] == ":")

def _entry_files(ctx):
    """The entry points, checked: exactly one of the two attributes, each with a source extension."""
    has_entry_point = ctx.attr.entry_point != None
    has_entry_points = len(ctx.attr.entry_points) > 0
    if has_entry_point == has_entry_points:
        fail("{}: entry_point and entry_points: set exactly one of them, entry_point for one bundle file or entry_points for an output directory".format(ctx.label))
    attribute = "entry_point" if has_entry_point else "entry_points"
    files = ctx.files.entry_point if has_entry_point else ctx.files.entry_points
    if not files:
        fail("{}: entry_points {}: the labels give no file; directory mode needs at least one entry point".format(
            ctx.label,
            ", ".join([str(t.label) for t in ctx.attr.entry_points]),
        ))
    for f in files:
        if f.is_directory or ("." + f.extension) not in SOURCE_EXTENSIONS:
            fail("{}: {} {}: an entry point must be a file with one of the extensions {}".format(
                ctx.label,
                attribute,
                _mirror_path(f),
                " ".join(SOURCE_EXTENSIONS),
            ))
    return files

def root_mirror_path(repo_name, package, root):
    """The mirror path of a target's `root`, bounded by the root of the target's repository.

    Args:
        repo_name: The target's repository's canonical name, `""` for the main repository.
        package: The target's package within that repository.
        root: The `root` attribute, relative to `package`.

    Returns:
        The mirror path, `""` for the workspace root, or `None` when `root` leaves the
        repository's root: the workspace root for the main repository, `external/<repo_name>` for
        another, so that no output path holds the name of a directory above it, such as a
        repository's canonical name (FR-016; tasks.md T120).
    """
    inside = _normalize(package + "/" + root)
    if inside == None:
        return None
    if not repo_name:
        return inside
    return "/".join([p for p in ["external", repo_name, inside] if p])

def _root_argument(ctx, entries):
    """`--root=<mirror path>`, `--root=.` for the workspace root, or `None` when `root` is unset (R7).

    `root` is relative to the target's package; it must stay inside the root of the target's
    repository (`root_mirror_path`) and be an ancestor of every entry point, as bun.com describes the root (research R7, S1, E59).
    """
    root = ctx.attr.root
    if not root:
        return None
    if _is_absolute(root):
        fail("{}: root {}: the root must be a path relative to the target's package".format(ctx.label, root))
    path = root_mirror_path(ctx.label.repo_name, ctx.label.package, root)
    if path == None:
        fail("{}: root {}: the root leaves the root of the target's repository, the workspace root for the main repository".format(ctx.label, root))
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
            fail("{}: env {}: an env name must be of ASCII letters, digits, _ and $, not starting with a digit, as process.env.<NAME> reads it".format(ctx.label, name))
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

    # A directory a rule produced is accepted in `srcs` and in a `bun_library` dep's `data`, not
    # among a dep's sources (FR-008).
    check_no_dep_source_directory(ctx.label, deps)
    info = library_info(entries + ctx.files.srcs, [], deps)
    declared = {}
    for f in info.srcs.to_list() + info.data.to_list():
        declared.setdefault(f.path, f)
    files = [(_mirror_path(f), f) for f in declared.values() if not f.is_directory]
    trees = [(_mirror_path(f), f) for f in declared.values() if f.is_directory]

    layout = store_layout(ctx, deps, {f: True for f in declared.values()})
    stores = {}
    for entry in layout.entries:
        # Hubs whose lockfiles lie in one package share its store root, laid out once (T110).
        roots = {_store_root(lockfile): True for lockfile in entry.lockfiles}.keys()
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
        doc = """Bun's `--asset-naming` template for the files an import makes Bun write, relative to the output directory.

For `bun_build` it needs directory mode; in file mode the target fails analysis. For `bun_compile` it names the assets Bun embeds in the executable, which writes no asset file; the rule makes no claim about a CSS file imported from JavaScript. An absolute template or one holding `..` fails analysis. Absolute means starting with `/` or `\\`, or with an ASCII letter and `:`, a Windows drive (`C:[name].[ext]`, `c:/x`), on every execution platform, since such a value is not portable; another `:` (`1:[name].[ext]`) is relative. Unset by default: the flag is not passed and Bun's default template applies, `[name]-[hash].[ext]` (bun.com/docs/bundler).""",
    ),
    "define": attr.string_dict(
        doc = """Bun's `--define`, one flag per entry, sorted by key: the key is replaced by the value, as the pinned Bun reads it. A JSON value (`"x"`, `true`, `{"a": 1}`) is inlined as that value, and a value that starts with one as only that leading value (`1 + 2` gives `1`); a name or a chain of names joined by `.` (`foo.bar`) as that expression; any other text (`not json`, `foo()`) as a string. A value Bun cannot read, such as `{`, fails the build with Bun's error.

A key holding `=` fails analysis. Empty by default.""",
    ),
    "loader": attr.string_dict(
        doc = """Bun's `--loader`, one flag per entry, sorted by key: file extension (with its leading `.`, holding no `:`) to loader. Bun validates any value the rule does not reject.

The values `dataurl`, `binary`, `base64`, `copy` and `empty` fail analysis; bun.com documents them as not implemented in the bundler (bun.com/docs/bundler/esbuild). The value `sh` fails analysis too; bun.com documents it as not available in the bundler (bun.com/docs/bundler/loaders), so importing a `.sh` file is not supported. Mapping another extension to `jsonc` or `sqlite` is not supported. bun.com documents the `sqlite` loader with `with { type: "sqlite" }` and `target = "bun"`; the database stays outside the outputs unless the import sets `embed: "true"`, which copies it into the output directory (`bun_build`, directory mode) or embeds it in the executable (`bun_compile`). Empty by default.""",
    ),
    "minify": attr.bool(doc = "Bun's `--minify`. Off by default."),
    "minify_identifiers": attr.bool(doc = "Bun's `--minify-identifiers`. Off by default."),
    "minify_syntax": attr.bool(doc = "Bun's `--minify-syntax`. Off by default."),
    "minify_whitespace": attr.bool(doc = "Bun's `--minify-whitespace`. Off by default."),
    "sourcemap": attr.string(
        doc = """Bun's `--sourcemap`: `linked`, `inline`, `external` or `none`; Bazel rejects any other value when it loads the `BUILD` file. Unset by default: the flag is not passed and Bun's default applies, `none` (bun.com/docs/bundler).

For `bun_build` in file mode, `linked` and `external` add the map `<name>.js.map` beside the bundle, and `inline` and `none` write no map; in directory mode the maps Bun writes are in the directory. For `bun_compile` Bun embeds the map in the executable, as bun.com documents; the files Bun writes beside the executable are not outputs, and the executable runs without them.""",
        values = ["linked", "inline", "external", "none", ""],
    ),
    "splitting": attr.bool(
        doc = """Bun's `--splitting`. Off by default.

For `bun_build` it selects directory mode. For `bun_compile` only the executable is an output; the files Bun writes beside it, a source map per chunk included, are ignored and the executable runs without them.""",
    ),
}

_COMMON_ATTRS = {
    "deps": attr.label_list(
        doc = """`bun_library` targets and npm package targets (`:node_modules/<package>`) the entry points import; their sources, data files and packages are copied too.

A directory a rule produced in the `srcs` of a `bun_library` here fails analysis; one in its `data` is copied. npm packages get the layout of Bun's isolated install. A bundled package's import of a package it does not declare, which the target's `deps` do not provide, fails with Bun's module-not-found error, because the rule does not lay out the fallback `node_modules/.bun/node_modules` through which bun.com documents that Bun's isolated install lets such an import resolve (`install.hoist`, default `true`). The rule makes no claim about which `os`, `cpu` or `libc` variant of a package a bundle gets, nor about sources from repositories other than the main one. Empty by default.""",
        providers = [BunLibraryInfo],
        aspects = [declared_targets_aspect],
    ),
    "srcs": attr.label_list(
        doc = """Files the entry points import: sources, files a loader handles, a `tsconfig.json` or `package.json`, and directories other rules produced. Empty by default.

Only declared files exist in the private directory where Bun runs. A declared `tsconfig.json` or `package.json` takes effect at build time. A directory a rule produced (`ctx.actions.declare_directory`), in `srcs` or in the `data` of a `bun_library` in `deps`, is copied with its files. A checked-in source directory is not supported: the build fails naming it; pass its files with `glob(["<dir>/**"])`.""",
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

Bun runs in a private directory outside the execution root, holding a regular-file copy of every declared file at its workspace-relative path and the npm packages of `deps` laid out as Bun's isolated install does. Nothing else is there. `bunfig.toml` and `.env` files, declared or not, take no effect: the rule passes its own `--config=` and `--no-env-file`. A declared `tsconfig.json` or `package.json` takes effect at build time. The rule always passes `--outdir`, `--metafile` (Bun's list of the files it read, written in the private directory and not an output; see **Files read by absolute path**) and, in file mode, `--entry-naming=<name>.[ext]`; the options of the attributes are passed as Bun's flags only when set.

**Modes.** Directory mode when `output_dir = True`, `entry_points` is given (also with one entry) or `splitting = True`; file mode otherwise, with one `entry_point`. Exactly one of `entry_point` and `entry_points` must be set.

**Outputs.** They are not predeclared and there is no `output` attribute: a target `web` has no labels `:web.js`, `:web.js.map` or `:web.css`; consumers name `:web`. `DefaultInfo` holds the outputs as files and runfiles.

* File mode: the bundle `<name>.js`; for `sourcemap` `linked` or `external` the map `<name>.js.map`; for `output_css = True` the CSS bundle `<name>.css`. A target name holding `/` puts them in that subdirectory of the package. A file-mode target without a map or CSS bundle has one `.js` file, so it can be the `entry_point` of a `bun_binary`; with either it has two or three files, which that attribute rejects.
* Directory mode: the directory `<name>` holding every file Bun wrote (bundles, chunks, CSS, assets, maps). Use it for the naming templates, `root`, and imports that make Bun write assets or an HTML import's files. Files Bun writes outside the directory are not outputs.

In file mode a CSS import needs `output_css = True`. Imports that make Bun write a further file need directory mode: in file mode the build fails with an error naming each file Bun wrote and saying so. They are an asset (a file the `file` loader copies, such as an image), a `.wasm` file, a `.node` file or an HTML import's files with `target` `bun` or `node`, and a database with `embed: "true"` with `target = "bun"`. With other `target` values Bun fails with its own error before it writes a file, and the rule adds only the line that the private root stands for the workspace root: an HTML import with `target` `browser` or unset, a `.node` import with `target = "browser"`, and a database with `embed: "true"` with `target` `browser` or `node`. A source file named like the bundle is not covered.

**Differences from running `bun build` by hand.**

* A bundle that would hold the private directory's absolute path (`__filename`, `__dirname`) fails the build.
* Bun runs with only the driver's `TMPDIR`, `TMP`, `TEMP`, `BUN_INSTALL_CACHE_DIR` and `BUN_RUNTIME_TRANSPILER_CACHE_PATH`, and on a Windows execution platform also the action's `SYSTEMROOT`. In every `env_mode`, no variable of the shell or of the action's environment (`PATH`, `HOME`, `SYSTEMROOT`, `TMP`, `TEMP`, one set only in the shell) reaches the bundle, where a `process.env` read of one stays a read (a macro, which runs while Bun bundles, is not confined; see **Files read by absolute path**), and changing a shell variable, also one `--action_env` names, reruns no `bun_build` action.
* Bun's environment holds no variable declared in `env` either. The rule inlines the values through `--define=process.env.<NAME>=...`, as `env_mode` selects them, so a variable not selected is absent (`NODE_ENV` stays `"development"`).
* npm packages get the isolated layout, also for a lockfile Bun installs hoisted; a bundled package's undeclared import fails, as `deps` describes.

**Errors.** Analysis fails naming the target, the attribute and the value for: an entry point that is a directory a rule produced or has an extension other than `.ts .tsx .mts .cts .js .jsx .mjs .cjs`; both of `entry_point` and `entry_points` set or neither, or `entry_points` whose labels give no file; in file mode, `entry_naming`, `chunk_naming`, `asset_naming`, `root`, or a target name holding `[` (the message says directory mode accepts it); `output_css = True` in directory mode; a naming template that is absolute or holds `..`; a `root` that is absolute, leaves the root of the target's repository (the workspace root for the main repository), or is not an ancestor of every entry point (the message names the root and the first entry outside it); a `loader` value or key, `define` key, `env` name or `env_mode` the attribute docs reject; a `define` key `process.env.<NAME>` for a name `env_mode` selects from `env`; a `bun_library` in `deps` whose sources hold a directory a rule produced (the message names the dep and the directory). An `entry_point` label that is not exactly one file fails with Bazel's own message. Bazel rejects a `target`, `format`, `sourcemap` or `packages` value outside the lists below when it loads the `BUILD` file, naming the target, the attribute, the allowed values and the value.

The build fails, naming the file or value, when: an ancestor of the private directory holds `node_modules`, `package.json`, `tsconfig.json` or `jsconfig.json`; a declared file is a checked-in source directory; a `tsconfig.json` or `jsconfig.json` in the private directory, or a file one extends there, extends a file outside it (the message names the target, the configuration file and the value; see below); Bun fails (its diagnostic is shown, plus a line saying the private root stands for the workspace root); Bun succeeds but read a file outside the private directory (the message names the target and each file; see below); Bun succeeds but does not write a declared output (for example `<name>.css` of an `output_css = True` target that imports no CSS); in file mode Bun writes a file beyond the bundle, map and CSS bundle (the message names the target and each file, and says to set `output_css = True` or to use directory mode); an output holds the private directory's absolute path; or Bun writes to its install cache. On a Windows execution platform it also fails, before Bun runs, when Bun's command line is over 32,767 characters however its arguments are quoted; when only their quoting decides whether it fits, Bun runs, and a failure names the limit as a possible cause.

A bundle built with `packages = "external"` needs those packages in the `deps` of whatever runs it.

**Files read by absolute path.** The private directory changes where relative paths and package names resolve, not what Bun may read: a declared file can name another file by an absolute path (an import, a `tsconfig.json` `extends` or `paths` entry, a `package.json` field such as `main`, a CSS `@import`), and Bun reads it, though it is not an input of the action. Before Bun runs, the rule reads the `extends` of every `tsconfig.json` and `jsconfig.json` in the private directory, and of each file such a chain extends there, and fails the build, naming the target, the configuration file and the value, when a value names a file outside the private directory: Bun does not list an extended file among the files it read. A value is taken as a path relative to the configuration file's directory, with `.json` added, and, when it is neither relative nor absolute, also as a package name; a list of values, which TypeScript 5.0 accepts, is checked value by value. A configuration file with more than one top-level `extends` key fails the build too, naming it: the pinned Bun applies the first, a JSON parser the last. The rule reads these files more widely than Bun does, so that a difference from Bun's reading can only fail a build: it finds them whatever the case of their names, counts keys in double or single quotes and bare keys, reads comments and white space as JavaScript does, decodes keys as JavaScript strings, takes any key written with a backslash escape for a possible `extends`, and checks the value of every top-level `extends` it finds besides the one a JSON parser keeps; where Bun's JSONC parser reads a file, the two readings must find the same keys and the same `extends` value, or the build fails naming the file. After Bun succeeds the rule reads Bun's metafile and fails the build, naming the target and each file, when a file Bun lists among its inputs lies outside the private directory; a missing metafile, or one without its `inputs`, fails the build too. Both checks were tested with Bazel's `local` strategy in CI on Linux on x86_64, macOS on aarch64 and Windows on x86_64, and with `linux-sandbox` in local runs only, on Linux on x86_64: the metafile check for an import of an undeclared file of the workspace and of a file outside it, the `extends` check for a declared `tsconfig.json` that extends a configuration outside the workspace and, for `bun_build` with `local`, for one with two `extends` keys. Not checked: a module whose every `import()` tree shaking removes, which Bun does not list among its inputs and whose content is not in the outputs; and macros. A declared source can import a function with `with { type: "macro" }`, which Bun runs while it bundles, putting its result into the outputs (bun.com/docs/bundler/macros); Bun lists neither the macro's module nor what the macro reads among its inputs, and the rule checks neither, so a macro can read any file it can reach and any value of the machine that builds. A macro must read only declared files and must not put a value of that machine (such as `os.homedir()`, `os.hostname()` or an environment variable) into the outputs. Name declared files by relative path or package name.

**Out of scope.** `--watch`, `--app`, `--no-bundle`, `--banner`, `--footer`, `--drop`, `--conditions`, `--keep-names`, `--css-chunking`, `--check`, the JSX and React options, `bun compile` (`--aot`), `--bytecode`, `--bytecode-order`, `--asset`, `--windows-*`, `--trim`, `--disallow-code-generation-from-strings` and HTML entry points. `--metafile` is not an option of the target: the rule passes its own.

**Tested platforms.** The tests of `bun_build` passed in CI with each of these as the execution platform: Linux on x86_64 (Ubuntu 26.04), also without a runfiles directory (`--noenable_runfiles`); macOS on aarch64 (macOS 26); and Windows on x86_64 (Windows Server 2025), also with an output root whose path holds a space, without Bash, and with `--windows_enable_symlinks`. Other platforms are untested.

**Network.** The action runs on the execution platform's Bun with no network requirement. It was shown to need no network on Linux and macOS only, by tests run with network denied in Bazel's Linux sandbox (`linux-sandbox`, Linux on x86_64) and macOS sandbox (`darwin-sandbox`, macOS on aarch64); where Bazel has no sandbox that denies the network, only the rules' own checks hold and network denial is unverified.
""",
    attrs = _COMMON_ATTRS | _SHARED_OPTION_ATTRS | {
        "chunk_naming": attr.string(
            doc = "Directory mode: Bun's `--chunk-naming` template, relative to the output directory. An absolute template or one holding `..` fails analysis, and so does setting it in file mode. Absolute means starting with `/` or `\\`, or with an ASCII letter and `:`, a Windows drive (`C:[name].[ext]`, `c:/x`), on every execution platform, since such a value is not portable; another `:` (`1:[name].[ext]`) is relative. Unset by default: the flag is not passed and Bun's default template applies, `[name]-[hash].[ext]` (bun.com/docs/bundler).",
        ),
        "entry_naming": attr.string(
            doc = "Directory mode: Bun's `--entry-naming` template, relative to the output directory. An absolute template or one holding `..` fails analysis. Absolute means starting with `/` or `\\`, or with an ASCII letter and `:`, a Windows drive (`C:[name].[ext]`, `c:/x`), on every execution platform, since such a value is not portable; another `:` (`1:[name].[ext]`) is relative. In file mode the rule passes `--entry-naming=<name>.[ext]` itself, so setting it there fails analysis. Unset by default: the flag is not passed and Bun's default template applies, `[dir]/[name].[ext]` (bun.com/docs/bundler).",
        ),
        "env": attr.string_dict(
            doc = "Environment variables, name to literal value, as on `bun_binary` and `bun_test`, but they never enter Bun's environment: the values `env_mode` selects are inlined through `--define=process.env.<NAME>=...`. Names must be of ASCII letters, digits, `_` and `$`, not starting with a digit; any other name, a non-ASCII one included, fails analysis. Empty by default.",
        ),
        "env_mode": attr.string(
            doc = "Bun's `--env` mode, selecting which names of `env` are inlined: `inline` (all), `<PREFIX>*` with a non-empty prefix, or `disable`; unset selects none. `*` alone fails analysis (use `inline`), as does any other value, and so does a `define` key `process.env.<NAME>` for a name the mode selects. Unset by default, which selects none, as Bun's default mode `disable` does (bun.com/docs/bundler).",
        ),
        "external": attr.string_list(
            doc = "Bun's `--external`, one flag per pattern, sorted and de-duplicated; `*` wildcards are read as Bun reads them. Empty by default.",
        ),
        "format": attr.string(
            doc = "Bun's `--format`: `esm`, `cjs` or `iife`; Bazel rejects any other value when it loads the `BUILD` file. Unset by default: the flag is not passed and Bun's default applies, `esm` (bun.com/docs/bundler).",
            values = ["esm", "cjs", "iife", ""],
        ),
        "packages": attr.string(
            doc = "Bun's `--packages`: `external` or `bundle`; Bazel rejects any other value when it loads the `BUILD` file. Unset by default: the flag is not passed and Bun's default applies, `bundle` (bun.com/docs/bundler). With `external`, whatever runs the bundle needs those packages in its `deps`.",
            values = ["external", "bundle", ""],
        ),
        "public_path": attr.string(
            doc = "Bun's `--public-path`, a prefix Bun adds to the paths of the output files a bundle names: an asset's, with `splitting` a chunk's, and with `sourcemap = \"linked\"` the map's in the `//# sourceMappingURL=` comment. An external import keeps its specifier, unprefixed. Unset by default: the flag is not passed and Bun's default applies, no prefix, so those paths stay relative (`./logo-<hash>.svg`; bun.com/docs/bundler: \"By default these imports are relative\", `publicPath` \"default is undefined\").",
        ),
        "target": attr.string(
            doc = "Bun's `--target`: `browser`, `bun` or `node`; Bazel rejects any other value when it loads the `BUILD` file. Unset by default: the flag is not passed and Bun's default applies. The pinned Bun builds for `browser`, also with `format = \"cjs\"`, for which bun.com/docs/bundler gives `node`. For an entry point that starts with a Bun shebang (`#!/usr/bin/env bun`) it builds for `bun`, as bun.com gives, and does so whatever `target` is set to.",
            values = ["browser", "bun", "node", ""],
        ),
        "entry_point": attr.label(
            doc = "The one entry point of file mode (`.ts .tsx .mts .cts .js .jsx .mjs .cjs`); it is an input even when not in `srcs`. Exactly one of `entry_point` and `entry_points`. A label that is not exactly one file fails with Bazel's own error. `None` by default.",
            allow_single_file = True,
        ),
        "entry_points": attr.label_list(
            doc = "The entry points of directory mode, with the same extensions as `entry_point`, passed in this order; the directory `<name>` is the output, also with one entry. Labels that give no file, such as an empty `filegroup`, fail analysis. Empty by default.",
            allow_files = True,
        ),
        "output_css": attr.bool(
            doc = "File mode: declare `<name>.css`, the CSS bundle Bun writes for a CSS import; a target that then imports no CSS fails the build. Without it a CSS import fails the build in file mode, the error naming `<name>.css` and this attribute. In directory mode the directory holds the CSS bundle, so `True` fails analysis. Off by default.",
        ),
        "output_dir": attr.bool(
            doc = "Directory mode for one `entry_point`: the output is the directory `<name>`, as `entry_points` and `splitting` also select. Off by default.",
        ),
        "root": attr.string(
            doc = "Directory mode: Bun's `--root`, relative to the target's package, which must be an ancestor of every entry point, analysis failing otherwise. It may stay inside the target's repository through `..` segments and may be the workspace root, passed as `--root=.`, or, for a target of another repository, that repository's root; an absolute path or one leaving the root of the target's repository fails analysis, so that no output path holds the name of a directory above it, such as a repository's canonical name. Absolute means starting with `/` or `\\`, or with an ASCII letter and `:`, a Windows drive (`C:[name].[ext]`, `c:/x`), on every execution platform, since such a value is not portable; another `:` (`1:[name].[ext]`) is relative. Setting it in file mode fails analysis. Unset by default: Bun's own root applies, the entries' first common ancestor.",
        ),
    },
    toolchains = [_EXECUTION_TYPE],
)

bun_compile = rule(
    implementation = _bun_compile_impl,
    doc = """Compiles a TypeScript or JavaScript entry point into a standalone executable with
`bun build --compile`.

Bun runs in a private directory outside the execution root, holding a regular-file copy of every declared file at its workspace-relative path and the npm packages of `deps` laid out as Bun's isolated install does. Nothing else is there. `bunfig.toml` and `.env` files, declared or not, take no effect at build time: the rule passes its own `--config=` and `--no-env-file`. A declared `tsconfig.json` or `package.json` takes effect at build time, a matter separate from `autoload_tsconfig` and `autoload_package_json`. The rule always passes `--compile`, `--target`, `--compile-executable-path`, `--outfile` and `--metafile` (Bun's list of the files it read, written in the private directory and not an output; see **Files read by absolute path**); the options of the attributes are passed as Bun's flags only when set. There is no `target` attribute: the Bazel target platform decides (`--platforms`).

**Output.** The executable `<name>` (`<name>.exe` for a Windows target platform) is the target's only output, `DefaultInfo.executable`, so `bazel run` works. It embeds the target platform's pinned Bun and runs without Bun installed. Files Bun writes beside the executable (`<outfile>.map` and, with `splitting` and a source map, a map per chunk, as C-COMPILE pins) are ignored, and the executable runs without them. A `bun_compile` takes one `entry_point`; several entry points (workers) are not supported.

**Target platforms.** The target platform must have a `//bun/toolchain:target_type` toolchain and be one of seven, each embedding the matching `--target`: Linux on x86_64 and aarch64, each with glibc (`bun-linux-x64`, `bun-linux-arm64`) or musl (`bun-linux-x64-musl`, `bun-linux-arm64-musl`; `//bun/platforms/libc:musl`), macOS on x86_64 and aarch64 (`bun-darwin-x64`, `bun-darwin-arm64`), and Windows on x86_64 (`bun-windows-x64`). Windows on aarch64 is not supported. This lists the targets the rule accepts, not where its tests ran. Signing a macOS executable is the consumer's step.

**Run time.** The executable reads `.env` and `bunfig.toml` of its working directory unless `autoload_dotenv` or `autoload_bunfig` is `False`. `exec_argv` reaches the program as `process.execArgv`. `autoload_tsconfig`, `autoload_package_json` and `jit_policy` are documented only as the flag each passes, with no claim about their effect at run time.

**Differences from running `bun build --compile` by hand.**

* An executable that would hold the private directory's absolute path (`__filename`, `__dirname`) fails the build.
* Undeclared files that no macro reads, and a variable set only in the shell, leave the executable unchanged (a declared file that names an undeclared file by an absolute path fails the build instead; a macro is not checked; see **Files read by absolute path**), and changing a shell variable, also one `--action_env` names, reruns no `bun_compile` action.
* Bun's environment holds no declared value. The rule has no `env` attribute; use `define` to inline a value.
* npm packages get the isolated layout, also for a lockfile Bun installs hoisted; a bundled package's undeclared import fails with Bun's module-not-found error, as `deps` describes.

**Errors.** Analysis fails naming the target, the attribute and the value for: an `entry_point` that is not exactly one file with one of the extensions `.ts .tsx .mts .cts .js .jsx .mjs .cjs`; an `asset_naming` that is absolute or holds `..`; a `loader` value or key, or a `define` key, the attribute docs reject; an `exec_argv` element that is empty or holds whitespace; a `bun_library` in `deps` whose sources hold a directory a rule produced; a target platform without a `//bun/toolchain:target_type` toolchain, or outside the seven above (each with its own message, also when a toolchain is registered for the platform). Bazel rejects a `sourcemap` value outside the list below when it loads the `BUILD` file. The build fails, naming the file or value, when an ancestor of the private directory holds `node_modules`, `package.json`, `tsconfig.json` or `jsconfig.json`, when a declared file is a checked-in source directory, when a `tsconfig.json` or `jsconfig.json` in the private directory, or a file one extends there, extends a file outside it (the message names the target, the configuration file and the value; see below), when Bun fails (its diagnostic is shown, plus a line saying the private root stands for the workspace root), when Bun succeeds but read a file outside the private directory (the message names the target and each file; see below), when the executable is missing after Bun succeeds, when the executable holds the private directory's absolute path, or when Bun writes to its install cache. On a Windows execution platform it also fails, before Bun runs, when Bun's command line is over 32,767 characters however its arguments are quoted; when only their quoting decides whether it fits, Bun runs, and a failure names the limit as a possible cause.

**Files read by absolute path.** The private directory changes where relative paths and package names resolve, not what Bun may read: a declared file can name another file by an absolute path (an import, a `tsconfig.json` `extends` or `paths` entry, a `package.json` field such as `main`, a CSS `@import`), and Bun reads it, though it is not an input of the action. Before Bun runs, the rule reads the `extends` of every `tsconfig.json` and `jsconfig.json` in the private directory, and of each file such a chain extends there, and fails the build, naming the target, the configuration file and the value, when a value names a file outside the private directory: Bun does not list an extended file among the files it read. A value is taken as a path relative to the configuration file's directory, with `.json` added, and, when it is neither relative nor absolute, also as a package name; a list of values, which TypeScript 5.0 accepts, is checked value by value. A configuration file with more than one top-level `extends` key fails the build too, naming it: the pinned Bun applies the first, a JSON parser the last. The rule reads these files more widely than Bun does, so that a difference from Bun's reading can only fail a build: it finds them whatever the case of their names, counts keys in double or single quotes and bare keys, reads comments and white space as JavaScript does, decodes keys as JavaScript strings, takes any key written with a backslash escape for a possible `extends`, and checks the value of every top-level `extends` it finds besides the one a JSON parser keeps; where Bun's JSONC parser reads a file, the two readings must find the same keys and the same `extends` value, or the build fails naming the file. After Bun succeeds the rule reads Bun's metafile and fails the build, naming the target and each file, when a file Bun lists among its inputs lies outside the private directory; a missing metafile, or one without its `inputs`, fails the build too. Both checks were tested with Bazel's `local` strategy in CI on Linux on x86_64, macOS on aarch64 and Windows on x86_64, and with `linux-sandbox` in local runs only, on Linux on x86_64: the metafile check for an import of an undeclared file of the workspace and of a file outside it, the `extends` check for a declared `tsconfig.json` that extends a configuration outside the workspace and, for `bun_build` with `local`, for one with two `extends` keys. Not checked: a module whose every `import()` tree shaking removes, which Bun does not list among its inputs and whose content is not in the outputs; and macros. A declared source can import a function with `with { type: "macro" }`, which Bun runs while it bundles, putting its result into the outputs (bun.com/docs/bundler/macros); Bun lists neither the macro's module nor what the macro reads among its inputs, and the rule checks neither, so a macro can read any file it can reach and any value of the machine that builds. A macro must read only declared files and must not put a value of that machine (such as `os.homedir()`, `os.hostname()` or an environment variable) into the outputs. Name declared files by relative path or package name.

**Out of scope.** `--watch`, `--app`, `--no-bundle`, `--banner`, `--footer`, `--drop`, `--conditions`, `--keep-names`, `--css-chunking`, `--check`, the JSX and React options, `bun compile` (`--aot`), `--bytecode`, `--bytecode-order`, `--asset`, `--windows-*`, `--trim`, `--disallow-code-generation-from-strings`, HTML entry points and `bun-windows-arm64`. `--metafile` is not an option of the target: the rule passes its own.

**Tested platforms.** The tests of `bun_compile` passed in CI with each of these as the execution platform: Linux on x86_64 (Ubuntu 26.04, glibc), also without a runfiles directory (`--noenable_runfiles`); macOS on aarch64 (macOS 26); and Windows on x86_64 (Windows Server 2025), also with an output root whose path holds a space, without Bash, and with `--windows_enable_symlinks`. On each, an executable was built for every one of the seven target platforms and the one for the execution platform itself was run; the executables for the other six were not run. Only on Linux were the seven compared with the pinned Bun's own `bun build --compile` output. Other execution platforms are untested.

**Network.** The action runs on the execution platform's Bun with no network requirement. It was shown to need no network on Linux and macOS only, by tests run with network denied in Bazel's Linux sandbox (`linux-sandbox`, Linux on x86_64) and macOS sandbox (`darwin-sandbox`, macOS on aarch64); where Bazel has no sandbox that denies the network, only the rules' own checks hold and network denial is unverified.
""",
    executable = True,
    fragments = ["platform"],
    attrs = _COMMON_ATTRS | _SHARED_OPTION_ATTRS | {
        "autoload_bunfig": attr.bool(
            default = True,
            doc = "Whether the executable reads `bunfig.toml` of its working directory at run time; `False` passes `--no-compile-autoload-bunfig`. Bun's default is `True`, which passes no flag.",
        ),
        "autoload_dotenv": attr.bool(
            default = True,
            doc = "Whether the executable reads `.env` of its working directory at run time; `False` passes `--no-compile-autoload-dotenv`. Bun's default is `True`, which passes no flag.",
        ),
        "autoload_package_json": attr.bool(
            doc = "Passes `--compile-autoload-package-json` when `True`; no claim is made about its effect at run time. Bun's default is `False`, which passes no flag.",
        ),
        "autoload_tsconfig": attr.bool(
            doc = "Passes `--compile-autoload-tsconfig` when `True`; no claim is made about its effect at run time. Bun's default is `False`, which passes no flag.",
        ),
        "entry_point": attr.label(
            doc = "The one entry point (`.ts .tsx .mts .cts .js .jsx .mjs .cjs`), shaped as `bun_binary`'s: exactly one file, else analysis fails. Mandatory.",
            allow_files = True,
            mandatory = True,
        ),
        "exec_argv": attr.string_list(
            doc = "Runtime arguments embedded in the executable, reaching the program as `process.execArgv`: passed as one `--compile-exec-argv`, the elements in order and joined by single spaces. An element that is empty or holds whitespace fails analysis, because Bun splits the value at spaces. Empty by default: no flag.",
        ),
        "jit_policy": attr.string(
            doc = "Passes Bun's `--compile-jit-policy=<value>`; Bun validates the value. Only the flag it passes is documented. Unset by default: no flag; bun.com/docs/compiler/executables gives Bun's default as `1`.",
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
