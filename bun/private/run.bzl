"""Implementation of the `bun_binary` and `bun_test` rules."""

load("@bazel_lib//lib:copy_directory.bzl", "copy_directory_bin_action")
load("@bazel_lib//lib:copy_file.bzl", "COPY_FILE_TOOLCHAINS", "copy_file_action")
load("@bazel_skylib//lib:shell.bzl", "shell")
load("@hermetic_launcher//launcher:lib.bzl", "launcher")
load(":library.bzl", "SOURCE_EXTENSIONS", "check_no_dep_source_directory", "check_no_source_directory", "declared_targets_aspect", "library_info", "library_runfiles", "packages_of")
load(":providers.bzl", "BunLibraryInfo")
load(":store_layout.bzl", "name_version", "store_key", "store_layout", "store_path")

_TARGET_TYPE = Label("//bun/toolchain:target_type")
_WINDOWS_LAUNCHER_TYPE = Label("//bun/private/windows_launcher:toolchain_type")

_COPY_DIRECTORY_TOOLCHAIN = "@bazel_lib//lib:copy_directory_toolchain_type"

_FILES_DOC = """
Files: the target copies its {main}, sources, {preload}and data files, including those of its
`deps`, into its own directory `<name>.bun/` next to its outputs, and Bun runs those copies. A file
the target does not declare, even one next to a declared file in the source tree, is not there, so
importing it fails with Bun's module-not-found error. A directory a rule produced, in `data` or in
the `data` of a `bun_library`, is copied with its files, which the load guard admits; anywhere
else, as an entry point, a test file, a preload or a source, also of a `bun_library` in `deps`, it
fails analysis naming the attribute. A checked-in source directory is not supported, so pass its
files with `glob(["<dir>/**"])`.

Load guard: if Bun is about to load a module file outside the declared copies (a copy left from an
earlier build, a file reached by a `../` import, `package.json` `"imports"` or `node_modules`, or
the original of a declared data file), the run fails with an English error naming the file. If the
guard cannot read its configuration, it rejects every module load. The guard is a check, not
complete isolation: it does not cover modules loaded before it, code the program starts itself
(Workers, child processes, `Bun.build`) or plain file reads (`Bun.file`, `fs`), and `tsconfig.json`
and `package.json` in ancestor directories of `<name>.bun/` can still change how a declared import
resolves. A guard error that the code catches itself (for example `try`/`catch` around a dynamic
`import()`) does not fail the run. JSX needs the `react` package; a consumer gets it from its
`bun.lock` through the `npm` extension (`:node_modules/react` in `deps`). TSX without JSX, `.node`
and `.wasm` files are not covered by a test.

Launching: on Linux and macOS the executable `<name>` is a shell launcher that finds Bun and the
rule's files with the Bash runfiles library (`@rules_shell//shell/runfiles`), so running it needs
`/usr/bin/env`, `bash` and the utilities that library calls (`grep`, `sed`, `cut`, `tr`, `wc`,
`awk`, `tail`, `uname`, `dirname`, `basename`). For a Windows target platform the executable is
`<name>.exe`, a hermetic-launcher stub, which runs without Bash (see Platforms). The shell launcher
finds its files through a runfiles manifest when no runfiles tree is staged, so `bazel run
--noenable_runfiles` and `bazel test --noenable_runfiles` without a sandbox work.

Platforms: the jobs of rules_bun's CI (`.github/workflows/ci.yaml`) that run these rules'
targets; a statement here holds once a CI run of the change passes, and a test whose
`target_compatible_with` names one OS runs only there. The root suite and the `e2e/smoke` suite
pass on the GitHub Actions runners
`ubuntu-latest`, `macos-latest` and `windows-latest` (job `test`). On `ubuntu-latest` only: with
tests denied network access (`network-denied`), `bazel test` and `bazel run` with
`--noenable_runfiles`, also without a sandbox (`manifest-only`), and `bazel coverage`
(`coverage`). On `windows-latest` only: with Bazel's shell set to a path that does not exist and
no Bash directory on the `PATH` of actions, tests and `bazel run` (`windows-without-bash`), with
`--windows_enable_symlinks` (`windows-symlinks`), with an output user root holding a space
(`output-root-with-space`), and the npm package tests built from a disk cache another output base
filled (`windows-disk-cache`). `mod-compare` checks that `bazel mod` prints the same on the three
runners. A Linux target or execution platform with `@rules_bun//bun/platforms/libc:musl` gets
Bun's musl release, which is verified by toolchain resolution and its integrity only; no test runs
it on a musl system (unverified).

Limits: the guard's pattern may be at most 1,048,576 characters with Bun 1.4.4, and its length
grows with the unique part of the declared files' real paths; beyond that the run fails naming
the declared-file count. When the command line of the Bun process that runs the {code} is over
32,767 characters (the Windows limit) with no argument quoted, the run fails before Bun starts,
naming the length and the limit, on every operating system. On Windows, a run whose command line
is within the limit unquoted but over it with its arguments quoted is not refused before Bun
starts, and if Bun does not start or the run fails, the launcher also names the limit as a
possible cause. On Linux and macOS the Bun
process that runs only the rule's launcher writes no transpiler-cache entry, and a set
`BUN_OPTIONS` fails the run before Bun starts. Each of these is tested on the platforms named in
Platforms, the Linux and macOS ones on Linux and macOS.

Windows only, each tested on `windows-latest` unless marked unverified: an argument containing
`"` does not arrive unchanged, and of 130 runtime arguments fewer arrive
(https://github.com/hermeticbuild/hermetic-launcher/issues/80 reports the first split and arguments
past 128 dropped); the Bun process that runs only the rule's launcher may read a `bunfig.toml` of
the working directory (https://github.com/hermeticbuild/hermetic-launcher/issues/81; unverified);
an inherited `BUN_OPTIONS` reaches that process, because the stub cannot change the environment
(https://github.com/hermeticbuild/hermetic-launcher/issues/78), so code it names runs there; and a
target whose runfiles path of `<name>.launch.json` is longer than 256 bytes fails analysis naming
the path.

A target platform without a `//bun/toolchain:target_type` toolchain, or a Windows target platform
without a hermetic-launcher stub, fails analysis naming the missing toolchain type.

npm packages (the `:node_modules/<package>` targets of the `npm` extension in `deps`): each store
entry the target reaches is copied once into `<name>.bun/.store/<name>@<version>/node_modules/<name>/`
(a scope's `/` written `+`), or, for a package whose transitive peers bind, into
`.store/<name>@<version>+<peer hash>/...`, the form of the pinned Bun's isolated store entries, so a
package version reached under different peer bindings is copied once per binding; copies use
hardlinks where the file system allows them, and an empty directory of the package's archive is not
carried. Each package can
load, by Node's `node_modules` lookup, exactly its own dependencies and resolved peers, and the
workspace package's `node_modules` holds only that package's direct links; importing anything else
fails with Bun's module-not-found error, or with the load guard's error when a copy is reachable.
rules_bun does not act on the lockfile's `configVersion` (it only refuses a value Bun refuses to
load), so a lockfile written for Bun's hoisted installs gets this layout too, and code that relies on a hoisted, undeclared package fails. Peers
resolve as the pinned Bun's isolated install resolves them (the `npm` extension's Resolution): to
the version a dependent above the package provides, else to the version the lockfile lists; a peer
nothing provides is absent. That paragraph names where rules_bun links or loads differently on
purpose (ID-1 to ID-6 and ID-8 to ID-13), among them a workspace member a package links, which the
target must have in its `deps` (ID-8), a layout the hub cannot express, which fails evaluation
(ID-9), a `bunfig.toml` that sets `linkWorkspacePackages = false`, which rules_bun does not read
(ID-6), an entry outside Bun's configured registry without integrity, which fails analysis of the
target that needs it (ID-5), a URL holding user information in `bun.lock`, which fails evaluation
(ID-10), a `packages` row of a workspace in a `lockfileVersion` 0 lockfile, which fails
evaluation (ID-11), two `bin` names of one package that become one target name, which fail
evaluation (ID-12), and a `bun.lock` that writes a key twice, which is read with its last value
(ID-13). Two instances with one store directory that come from different lockfiles and differ fail
analysis, as the `npm` extension's "Several lockfiles" states.

The load guard admits every file under the target's store entries and nothing else; its limits
above apply unchanged, and Bun's resolver may still read a `package.json` outside the declared set
without loading it. Nothing in a `node_modules` directory that a local `bun install` left in the
source tree loads: when `REPO.bazel` does not ignore it, it is reachable through the execution
root and an undeclared import from it fails with the guard's error naming the file; with
`ignore_directories(["**/node_modules"])` it is not reachable and the import fails with Bun's
module-not-found error. No lifecycle
script (`preinstall`, `postinstall`, ...) runs, whatever `trustedDependencies` says: Bun runs
scripts for the packages named there or, when the field is absent, for those on the list
`bun pm default-trusted` prints (`bun pm untrusted` lists only the packages it blocked).
Packages with native add-ons or WebAssembly are not covered by a test.

Links in the copy tree are symbolic links of type `directory`, which Bazel creates as directory
junctions on Windows, so no Bazel flag is needed there. Store paths are deep: the longest tested
one is 398 characters on Linux and 369 on Windows, over Windows' 260-character `MAX_PATH`, so
Windows needs long-path support enabled (`LongPathsEnabled`, Microsoft's "Maximum Path Length
Limitation"); without it, packages are untested there. A file name Windows cannot hold, such as
`aux.js` or `a:b.js`, is handled as Bazel's extractor handles it; rules_bun promises neither a
failure nor a message. On Windows (one local run), Bazel 9.2.0's extraction of `a:b.js` fails with
an internal error, so such a package cannot be fetched there. The package tests are part of the
root suite, so they ran where Platforms says, except a test constrained to one OS (the case-only
file name test, Linux).
"""

# hermetic-launcher limits each embedded stub argument to 256 bytes.
_MAX_EMBEDDED_ARGUMENT = 256

def _rlocation_path(f):
    return launcher.to_rlocation_path(f)

def _check_entry_point(ctx):
    files = ctx.files.entry_point
    if len(files) != 1 or files[0].is_directory or ("." + files[0].extension) not in SOURCE_EXTENSIONS:
        fail("{}: entry_point must be exactly one file with one of the extensions {}; got {}".format(
            ctx.label,
            " ".join(SOURCE_EXTENSIONS),
            [f.short_path for f in files],
        ))

def _check_embedded_arguments(ctx, files):
    for f in files:
        path = _rlocation_path(f)
        if len(path) > _MAX_EMBEDDED_ARGUMENT:
            fail("{}: the runfiles path {} is longer than {} bytes, the limit of an embedded launcher argument".format(
                ctx.label,
                path,
                _MAX_EMBEDDED_ARGUMENT,
            ))

def _copy_tree(ctx, root, files):
    """Copies each file once to `<root>/<rlocation path>`.

    A directory a rule produced (`File.is_directory`, feature 008 research B17) is copied with its
    files by `copy_directory_bin_action`, as store entries are (research R11).

    Args:
        ctx: The rule context.
        root: The copy tree's directory, relative to the target's package (`<name>.bun`).
        files: List of `File`s, possibly with duplicates.

    Returns:
        `(copies, directories)`: dicts from the rlocation path of each original file, and of each
        original directory, to its copy.
    """
    copies = {}
    directories = {}
    for f in files:
        path = _rlocation_path(f)
        if path in copies or path in directories:
            continue
        if f.is_directory:
            copy = ctx.actions.declare_directory("{}/{}".format(root, path))
            copy_directory_bin = ctx.toolchains[_COPY_DIRECTORY_TOOLCHAIN].copy_directory_info.bin
            copy_directory_bin_action(ctx, src = f, dst = copy, copy_directory_bin = copy_directory_bin, hardlink = "auto")
            directories[path] = copy
        else:
            copy = ctx.actions.declare_file("{}/{}".format(root, path))
            copy_file_action(ctx, f, copy)
            copies[path] = copy
    return copies, directories

def _relative(from_dir, to):
    """The relative path from the directory `from_dir` to `to`, both relative to one root."""
    a = from_dir.split("/")
    b = to.split("/")
    common = 0
    for i in range(min(len(a), len(b))):
        if a[i] != b[i]:
            break
        common = i + 1
    return "/".join([".."] * (len(a) - common) + b[common:])

def _directory_link(ctx, root, path, target):
    """Declares `<root>/<path>`, a link to the directory `<root>/<target>` (research R5)."""
    link = ctx.actions.declare_symlink("{}/{}".format(root, path))
    ctx.actions.symlink(
        output = link,
        target_path = _relative(path.rpartition("/")[0], target),
        target_type = "directory",
    )
    return link

def _store_target(target):
    """The copy-tree path of a `store_layout` link target: a store entry under `.store/`, or a member's package."""
    return ".store/" + target.path if target.kind == "store" else target.path

def _package_layout(ctx, root, deps, copied):
    """Lays out the packages of `deps` in the copy tree as a strict store (research R5).

    `store_layout` decides the entries and links (feature 008 R12). Each instance tree is copied
    once to `.store/<store directory>/node_modules/<package>`; each dependency edge is a directory
    link next to it, and each link record a direct link in its workspace package's `node_modules`,
    to a store entry or, for a workspace member, to the member's package, where the member target's
    files are copied.

    Args:
        ctx: The rule context.
        root: The copy tree's directory, relative to the target's package.
        deps: The target's `deps`.
        copied: Dict whose keys are the `File`s copied into the copy tree.

    Returns:
        `struct(outputs, checks, directories, links, stores)`: the copies and links, the
        replacement stamps of the carried instances, the store-entry and link paths relative to
        the copy-tree root, and instance key (`store_key`) -> its store entry's tree artifact.
    """
    layout = store_layout(ctx, deps, copied)
    copy_directory_bin = ctx.toolchains[_COPY_DIRECTORY_TOOLCHAIN].copy_directory_info.bin if layout.entries else None
    copies = {}
    outputs = []
    for entry in layout.entries:
        copy = ctx.actions.declare_directory("{}/.store/{}".format(root, entry.path))
        copy_directory_bin_action(ctx, src = entry.tree, dst = copy, copy_directory_bin = copy_directory_bin, hardlink = "auto")
        copies[entry.path] = copy
        outputs.append(copy)
    link_paths = []
    for path, target in layout.edges:
        outputs.append(_directory_link(ctx, root, ".store/" + path, _store_target(target)))
        link_paths.append(".store/" + path)
    for path, target in layout.links:
        outputs.append(_directory_link(ctx, root, path, _store_target(target)))
        link_paths.append(path)
    return struct(
        outputs = outputs,
        checks = layout.checks,
        directories = [".store/" + entry.path for entry in layout.entries],
        links = link_paths,
        stores = {key: copies[path] for key, path in layout.paths.items()},
    )

def required_toolchain(ctx, toolchain_type):
    """Returns the resolved toolchain of an optional type, or fails naming the type and the target platform.

    Args:
        ctx: The rule context; the rule has the `platform` fragment.
        toolchain_type: The toolchain type, declared with `mandatory = False`.

    Returns:
        The resolved toolchain.
    """
    toolchain = ctx.toolchains[toolchain_type]
    if toolchain == None:
        fail("{}: no toolchain of type {} matches the target platform {}".format(
            ctx.label,
            toolchain_type,
            ctx.fragments.platform.platform,
        ))
    return toolchain

def _windows_stub(ctx, buninfo, launch_config):
    """Compiles the hermetic-launcher stub `<name>.exe`, the Windows launcher (FR-001).

    The template and the finalizer come from rules_bun's Windows launcher toolchain (feature 005
    research R6); the embedded arguments are built with hermetic-launcher's helpers and the
    finalizer runs with the command line its README documents.
    """
    toolchain = ctx.toolchains[_WINDOWS_LAUNCHER_TYPE]

    # hermetic-launcher matches the template to the target platform and the finalizer, which runs
    # in the build, to the execution platform (its toolchains' exec_compatible_with).
    for toolchain_type, field, platform in [
        (launcher.template_toolchain_type, "template", "the target platform {}".format(ctx.fragments.platform.platform)),
        (launcher.finalizer_toolchain_type, "finalizer", "the execution platform of this target"),
    ]:
        if toolchain == None or getattr(toolchain, field) == None:
            fail("{}: no toolchain of type {} matches {}".format(ctx.label, toolchain_type, platform))
    _check_embedded_arguments(ctx, [buninfo.bun, ctx.file._launcher, launch_config])
    embedded, transformed = launcher.args_from_entrypoint(buninfo.bun)
    launcher.append_embedded_arg(arg = "--no-env-file", embedded_args = embedded, transformed_args = transformed)
    for file in [ctx.file._launcher, launch_config]:
        launcher.append_runfile(file = file, embedded_args = embedded, transformed_args = transformed)
    stub = ctx.actions.declare_file(ctx.label.name + ".exe")
    args = ctx.actions.args()
    args.add("--template", toolchain.template)
    args.add("-o", stub)
    args.add_joined("--transform", transformed, join_with = ",")
    args.add("--")
    args.add_all(embedded)
    ctx.actions.run(
        executable = toolchain.finalizer,
        arguments = [args],
        inputs = [toolchain.template],
        outputs = [stub],
        mnemonic = "BunWindowsStub",
        progress_message = "Compiling the Windows launcher %{output}",
        toolchain = _WINDOWS_LAUNCHER_TYPE,
    )
    return stub

def _shell_launcher(ctx, buninfo, launch_config):
    """Writes the shell launcher `<name>`, the Linux and macOS launcher (FR-001)."""
    executable = ctx.actions.declare_file(ctx.label.name)
    ctx.actions.expand_template(
        template = ctx.file._launcher_template,
        output = executable,
        substitutions = {
            "%bun%": shell.quote(_rlocation_path(buninfo.bun)),
            "%bunfig%": shell.quote(_rlocation_path(ctx.file._bunfig)),
            "%launch_config%": shell.quote(_rlocation_path(launch_config)),
            "%launcher%": shell.quote(_rlocation_path(ctx.file._launcher)),
        },
        is_executable = True,
    )
    return executable

def _bin_record(ctx):
    """The link record and root instance of an `npm_bin` target's package."""
    records = packages_of(ctx.attr.package[BunLibraryInfo]).to_list()
    record = [r for r in records if r.root != None][0]
    root = [i for i in record.instances.to_list() if i.id == record.root][0]
    return record, root

def _check_bin(ctx):
    """Fails analysis unless the bin file is a JavaScript program for Node or Bun (FR-012).

    The package repository decided it from the file (research R4); the reason names why not.
    """
    _, root = _bin_record(ctx)
    reason = root.bins.get(ctx.attr.path, "the package holds no such file")
    if reason:
        fail('{}: the bin entry "{}" of the npm package {} is the file {}, which is not a JavaScript program for Node or Bun: {}'.format(
            ctx.label,
            ctx.attr.entry,
            name_version(root),
            ctx.attr.path,
            reason,
        ))

def _bun_run_impl(ctx, mode):
    buninfo = required_toolchain(ctx, _TARGET_TYPE).buninfo

    if mode == "bin":
        # A package executable: its copy tree lies outside `node_modules` (research R10).
        _check_bin(ctx)
        root = "_npm_bin/{}/{}.bun".format(ctx.attr.package.label.name.removeprefix("node_modules/"), ctx.attr.bin)
        deps = [ctx.attr.package] + ctx.attr.members
        data = []
        main_files = []
        sources = []
    elif mode == "binary":
        _check_entry_point(ctx)
        root = ctx.label.name + ".bun"
        deps = ctx.attr.deps
        data = ctx.attr.data
        main_files = ctx.files.entry_point
        sources = ctx.files.entry_point + ctx.files.srcs
    else:
        if not ctx.files.srcs:
            fail("{}: srcs must name at least one test file".format(ctx.label))
        root = ctx.label.name + ".bun"
        deps = ctx.attr.deps
        data = ctx.attr.data
        main_files = ctx.files.srcs
        sources = ctx.files.srcs

    # A directory a rule produced is data, never a source (feature 008 FR-008).
    if mode != "bin":
        check_no_source_directory(ctx.label, "srcs", ctx.files.srcs)
    preloads = ctx.files.preload if mode == "test" else []
    check_no_source_directory(ctx.label, "preload", preloads)
    check_no_dep_source_directory(ctx.label, deps)
    info = library_info(sources, data, deps)
    to_copy = info.srcs.to_list() + preloads + info.data.to_list()
    originals = {_rlocation_path(f): f for f in to_copy}
    copies, data_directories = _copy_tree(ctx, root, to_copy)
    packages = _package_layout(ctx, root, deps, {f: True for f in to_copy})

    config = {
        "copies": [[_rlocation_path(copy), originals[path].path] for path, copy in copies.items()],
        # The launcher imports command_line.js through the runfiles (feature 009 research R1).
        "command_line": _rlocation_path(ctx.file._command_line),
        "label": str(ctx.label),
        "mode": "binary" if mode == "bin" else mode,
    }
    if packages.links:
        config["directories"] = packages.directories
        config["links"] = packages.links
    if data_directories:
        config["data_directories"] = sorted(data_directories.keys())

        # Each directory's place in the copy tree and its original's path, to which coverage maps
        # the records of the files under the copy (feature 008 FR-008; tasks.md T104).
        config["data_directory_originals"] = [[path, originals[path].path] for path in sorted(data_directories.keys())]
    main_copies = [_rlocation_path(copies[_rlocation_path(f)]) for f in main_files]
    if mode == "bin":
        # The entry point is a file of the package's store entry.
        _, instance = _bin_record(ctx)
        config["bunfig"] = _rlocation_path(ctx.file._bunfig)
        config["entry_point"] = _rlocation_path(packages.stores[store_key(instance)]) + "/" + ctx.attr.path
        config["entry_point_tree"] = ".store/{}/node_modules/{}/{}".format(store_path(instance), instance.package, ctx.attr.path)
    elif mode == "binary":
        config["bunfig"] = _rlocation_path(ctx.file._bunfig)
        config["entry_point"] = main_copies[0]
        config["entry_point_tree"] = _rlocation_path(main_files[0])
    else:
        config["tests"] = [[copy, _rlocation_path(f)] for copy, f in zip(main_copies, main_files)]
        config["preload"] = [_rlocation_path(copies[_rlocation_path(f)]) for f in preloads]
    launch_config = ctx.actions.declare_file(ctx.label.name + ".launch.json")
    ctx.actions.write(launch_config, json.encode(config))

    windows = ctx.target_platform_has_constraint(ctx.attr._windows_constraint[platform_common.ConstraintValueInfo])
    rule_files = [ctx.file._launcher, ctx.file._command_line, launch_config]
    if windows:
        executable = _windows_stub(ctx, buninfo, launch_config)
        if mode != "test":
            rule_files.append(ctx.file._bunfig)
    else:
        executable = _shell_launcher(ctx, buninfo, launch_config)
        rule_files.append(ctx.file._bunfig)

    runfiles = library_runfiles(
        ctx,
        buninfo.tool_files + rule_files + copies.values() + data_directories.values() + packages.outputs + packages.checks,
        data,
        deps,
    )
    runfiles = runfiles.merge(ctx.runfiles(transitive_files = info.data))
    if not windows:
        runfiles = runfiles.merge(ctx.attr._bash_runfiles[DefaultInfo].default_runfiles)

    return [
        DefaultInfo(executable = executable, runfiles = runfiles),
        info,
        coverage_common.instrumented_files_info(
            ctx,
            source_attributes = {"bin": [], "binary": ["entry_point", "srcs"], "test": ["srcs"]}[mode],
            dependency_attributes = ["package"] if mode == "bin" else ["deps", "data"],
        ),
        RunEnvironmentInfo(
            environment = getattr(ctx.attr, "env", {}),
            inherited_environment = getattr(ctx.attr, "env_inherit", []),
        ),
    ]

_COMMON_ATTRS = {
    "data": attr.label_list(
        doc = """Files needed at run time. Each file is copied into `<name>.bun/` and is read
relative to `import.meta.dir` of the file that reads it, with the same relative path as in the
source tree. A directory a rule produced is copied with its files, which the load guard admits; a
checked-in source directory is not supported, so pass its files with `glob(["<dir>/**"])`.""",
        allow_files = True,
    ),
    "deps": attr.label_list(
        doc = "`bun_library` targets and npm package targets (`:node_modules/<package>`) the sources import; their sources, data files and packages are copied too.",
        providers = [BunLibraryInfo],
        aspects = [declared_targets_aspect],
    ),
    "env": attr.string_dict(
        doc = """Environment variables of the program or tests. Values are taken literally: `$(location)`
and other substitutions are not expanded. Locate data files through `import.meta.dir`.""",
    ),
    "_bash_runfiles": attr.label(
        default = Label("@rules_shell//shell/runfiles"),
    ),
    "_bunfig": attr.label(
        default = Label("//bun/private:isolated_bunfig.toml"),
        allow_single_file = True,
    ),
    "_command_line": attr.label(
        default = Label("//bun/private:command_line.js"),
        allow_single_file = True,
    ),
    "_launcher": attr.label(
        default = Label("//bun/private:launcher.js"),
        allow_single_file = True,
    ),
    "_launcher_template": attr.label(
        default = Label("//bun/private:launcher.sh.tpl"),
        allow_single_file = True,
    ),
    "_windows_constraint": attr.label(
        default = Label("@platforms//os:windows"),
    ),
}

# A target platform without a Bun, or a Windows platform without a launcher stub,
# fails analysis in English (required_toolchain, _windows_stub) instead of aborting
# toolchain resolution. The Windows launcher type has a toolchain for Windows targets
# only, so Linux and macOS targets resolve and fetch nothing of hermetic-launcher.
_TOOLCHAINS = [
    config_common.toolchain_type(_TARGET_TYPE, mandatory = False),
    config_common.toolchain_type(_WINDOWS_LAUNCHER_TYPE, mandatory = False),
] + COPY_FILE_TOOLCHAINS + [_COPY_DIRECTORY_TOOLCHAIN]

bun_binary = rule(
    implementation = lambda ctx: _bun_run_impl(ctx, "binary"),
    doc = """Runs a TypeScript or JavaScript entry point with Bun.

`bazel run` runs `entry_point` as Bun's main module with the target's `args` and `env`;
`process.argv.slice(2)` is exactly the program's arguments, and the exit code, standard input,
standard output and standard error are Bun's. An argument list whose first argument is `--` fails
with an English error, because Bun 1.4.4 drops a `--` directly after the entry point (canary C17
pins it). A
`$(rlocationpath …)` in `args` names the original data file, which may be read through
`RUNFILES_DIR` or `RUNFILES_MANIFEST_FILE`, but importing it fails the load guard. A data file of
another repository has no stable path relative to `import.meta.dir`, because the path contains
that repository's canonical name; pass `$(rlocationpath …)` instead.

Isolation: Bun reads only the configuration file the rule supplies (`--config=`, with
`env = false` and `install.auto = "disable"`) and gets `--no-env-file` and `--no-install`, so a
`bunfig.toml` or `.env` in the working directory takes no effect and a missing package is not
installed. The working directory is the one `bazel run` gives. The program runs with
`BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`, so Bun writes no transpiler-cache entry for it.
""" + _FILES_DOC.format(main = "entry point", preload = "", code = "program"),
    executable = True,
    fragments = ["platform"],
    attrs = _COMMON_ATTRS | {
        "entry_point": attr.label(
            doc = "The file Bun runs as its main module: exactly one file with one of the extensions of `srcs`.",
            allow_files = True,
        ),
        "srcs": attr.label_list(
            doc = "Source files the entry point imports (`.ts .tsx .mts .cts .js .jsx .mjs .cjs`).",
            allow_files = SOURCE_EXTENSIONS,
        ),
    },
    toolchains = _TOOLCHAINS,
)

bun_test = rule(
    implementation = lambda ctx: _bun_run_impl(ctx, "test"),
    doc = """Runs test files with `bun test`.

Runs exactly the files in `srcs`, with the root of `<name>.bun/` as the working directory
(`process.cwd()`), not `$TEST_SRCDIR/$TEST_WORKSPACE`; that root holds no file. Each value of
`args` and `--test_arg` must be one of `--timeout=<n>`, `--rerun-each=<n>`, `--retry=<n>`,
`--concurrent`, `--randomize`, `--seed=<n>`, `--bail`, `--bail=<n>`, `--max-concurrency=<n>`,
`--todo`, `--isolate`, `--smol`, `--conditions=<value>`, `--prefer-offline` or
`--frozen-lockfile`; anything else, including short options, positional arguments and a bare
`--`, fails with an English error naming it. An accepted form is passed to `bun test` unchanged;
what it does is Bun's, and only `--timeout` and `--isolate` are covered by a test of their effect.
Under `--isolate` every file stays under the load guard.

Bazel's test protocol: `--test_filter` becomes `--test-name-pattern` (a test name may be prefixed
with its `describe` labels), and a filter that matches no test fails; `--test_filter` on a target
with `shard_count` greater than 1 fails with an English error; a shard that gets no file passes;
`XML_OUTPUT_FILE` receives Bun's JUnit report. Under `bazel coverage` the report is written to
`COVERAGE_DIR` as `bunlcov_<uuid>.dat`, each record naming the source file of a declared file,
or, for a file under a directory a rule produced in `data`, that file's path under the produced
directory's. Every file Bun reports must match exactly one declared file (its path read relative to
the working directory or as an absolute path); otherwise, for example after the test calls
`process.chdir`, the test fails with an English error naming the reported path and no coverage
file is written. Snapshot tests (`toMatchSnapshot`) are not supported.

Isolation: bun.com documents no `--config` and no `bunfig.toml` lookup for `bun test`
(https://github.com/oven-sh/bun/issues/45331), so the rule passes no configuration option to
`bun test` and offers no `bunfig.toml`; use `preload`. Whether Bun reads a `bunfig.toml` or `.env` from a parent
directory of `<name>.bun/` is not verified. Those parent directories include Bazel's
`execroot/_main`, which links every top-level entry of the main repository, so a `bunfig.toml`
or `.env` at the root of the workspace is within reach if Bun searches upward; the rules_bun
consumer test module has both, declared by no target, and checks that neither takes effect. Bun
1.4.4 does not install a missing package under `bun test`.
""" + _FILES_DOC.format(main = "test files", preload = "preloads ", code = "tests"),
    test = True,
    fragments = ["platform"],
    attrs = _COMMON_ATTRS | {
        "preload": attr.label_list(
            doc = "Files `bun test` imports before the test files, in order (`--preload`).",
            allow_files = SOURCE_EXTENSIONS,
        ),
        "_lcov_merger": attr.label(
            default = configuration_field(fragment = "coverage", name = "output_generator"),
            executable = True,
            cfg = config.exec(exec_group = "test"),
        ),
        "env_inherit": attr.string_list(
            doc = "Names of environment variables to take from the environment Bazel was invoked in; they take precedence over `env`.",
        ),
        "srcs": attr.label_list(
            doc = "The test files; every one is run and nothing else. Supporting sources come through `deps`.",
            allow_files = SOURCE_EXTENSIONS,
        ),
    },
    toolchains = _TOOLCHAINS,
)

npm_bin = rule(
    implementation = lambda ctx: _bun_run_impl(ctx, "bin"),
    doc = """Private: a `:node_modules/<package>/bin/<bin>` target: runs a `bin` file of a package as
`bun_binary` runs its entry point (research R10). The copy tree is `_npm_bin/<package>/<bin>.bun/`
in the target's package, outside any `node_modules` directory. The file must be a JavaScript
program for Node or Bun: a source extension, or a first line that is a `#!` line naming `node` or
`bun` (feature 005 FR-012, canary C18); otherwise analysis fails naming the reason. The hub tags
every bin target `manual` (research D1).""",
    executable = True,
    fragments = ["platform"],
    attrs = {k: v for k, v in _COMMON_ATTRS.items() if k.startswith("_")} | {
        "bin": attr.string(doc = "The `bin` entry's target name.", mandatory = True),
        "entry": attr.string(doc = "The `bin` entry's name as the package writes it, for errors.", mandatory = True),
        "members": attr.label_list(
            doc = "The targets of the workspace members the package's instances link by path (feature 006 BC-4), laid out as a declaring target's `deps` are.",
            providers = [BunLibraryInfo],
            aspects = [declared_targets_aspect],
        ),
        "package": attr.label(doc = "The package's `:node_modules/<package>` target.", mandatory = True, providers = [BunLibraryInfo], aspects = [declared_targets_aspect]),
        "path": attr.string(doc = "The `bin` file's path in the package.", mandatory = True),
    },
    toolchains = _TOOLCHAINS,
)
