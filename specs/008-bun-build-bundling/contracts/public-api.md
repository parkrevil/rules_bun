# Contract: Public API of Feature 008

What consumers observe. Additions only (P4, FR-050); every symbol, attribute, default and generated
target on `main` keeps its meaning.

## New symbols in `@rules_bun//bun:defs.bzl`

```starlark
load("@rules_bun//bun:defs.bzl", "bun_binary", "bun_build", "bun_compile", "bun_test")

bun_build(
    name = "web",
    entry_point = "main.ts",
    srcs = ["util.ts", "tsconfig.json"],
    deps = ["//lib:greet", "//:node_modules/is-odd"],
    sourcemap = "inline",
    env = {"PUBLIC_API": "https://api.example"},
    env_mode = "PUBLIC_*",
)
# Output: web.js (file mode: one entry_point; sourcemap "linked" or "external" adds web.js.map;
# output_css = True adds web.css)

bun_binary(name = "serve", entry_point = ":web")   # runs web.js (file mode, no map file)
bun_test(name = "web_test", srcs = ["web.test.ts"], data = [":web"])

bun_compile(name = "cli", entry_point = "cli.ts", deps = ["//:node_modules/is-odd"])
# Output: cli (cli.exe for a Windows target platform); `bazel run //:cli -- args`
```

### `bun_build`

- Attributes: data-model.md, "`bun_build` attributes". `env` is a `string_dict` of environment
  variables, as on `bun_binary` and `bun_test`; `env_mode` is Bun's `--env` mode, which selects
  the ones inlined through `define` (research R8).
- Modes, as rules_nodejs's and rules_esbuild's bundler macros decide them (research R5): directory
  mode when `output_dir = True`, `entry_points` is given (also with one entry) or `splitting = True`;
  file mode otherwise, with one `entry_point`. Exactly one of `entry_point` and `entry_points`.
- Outputs: file mode (the default), the bundle `<name>.js`, for `sourcemap` `linked` or `external`
  the map `<name>.js.map`, and for `output_css = True` the CSS bundle `<name>.css`, which Bun writes
  with the rule's `--outdir=<bin dir>/<package>` and `--entry-naming=<name>.[ext]`; every
  `sourcemap` value is accepted (research R5; Part 4, G2, D2 (1)); a target name holding `/` puts
  them in that subdirectory of the package (research R5, E64). Directory mode, the directory
  `<name>` holding every file Bun wrote (bundles, chunks, CSS, assets, maps); it is needed for the
  naming templates, `root`, and imports that make Bun write assets or an HTML import's files. In
  file mode any other file Bun writes fails the build; in directory mode files Bun writes outside
  the directory are not outputs (research R5). The outputs are not predeclared and there is no
  `output` attribute: a target `web` has no labels `:web.js`, `:web.js.map` or `:web.css`, and
  consumers name `:web` (research R5, B3).
- Providers: `DefaultInfo(files = outputs, runfiles = outputs)`. In file mode without a map or CSS
  bundle `files` is the one bundle, so the target can be `bun_binary`'s `entry_point` as that
  attribute stands; with either it holds two or three files, which that attribute rejects.
- Action: the execution platform's Bun (`//bun/toolchain:execution_type`); no execution
  requirement for network (research R14). Shown network-free on Linux and macOS in Bazel's
  sandboxes, the `network-denied` CI job naming the sandbox strategy so that no action of the rules
  runs outside it (research R14); on Windows, where no Bazel sandbox denies the network, only the
  rules' own checks hold and network denial is unverified (research R14).

### `bun_compile`

- Attributes: data-model.md, "`bun_compile` attributes". One `entry_point`, shaped as
  `bun_binary`'s; several entry points are not expressible (research Part 4, D2). The bundling
  options are those bun.com documents with `--compile`, shaped as `bun_build`'s: `minify`,
  `minify_whitespace`, `minify_syntax`, `minify_identifiers`, `sourcemap`, `define`, `loader`,
  `asset_naming` and `splitting` (research R10, S2, E44); besides the autoload settings, the
  runtime options `exec_argv` (`--compile-exec-argv`) and `jit_policy` (`--compile-jit-policy`;
  research R10, S2, E50). No `target`: the
  Bazel target platform decides (`--platforms`), one of the seven of data-model.md's table.
- Output: the executable `<name>` or `<name>.exe`, `DefaultInfo.executable`, and nothing else. With
  `sourcemap` Bun embeds the map in the executable, as bun.com documents (research R10, E37); files
  Bun writes beside the executable (`<outfile>.map` and, with `splitting` and a source map, a map per
  chunk) are not outputs, and the executable runs without them (`compile:run_test`; research R10,
  E57).
- Toolchains: `//bun/toolchain:execution_type` (runs Bun) and `//bun/toolchain:target_type` for
  the target platform (embedded).

## Changed behavior of existing rules (additions)

| Rule | Before | After |
|---|---|---|
| `bun_binary`, `bun_test`, `bun_library` | A directory in `data` (direct or through `deps`) fails analysis | A directory produced by a rule (`ctx.actions.declare_directory`) is copied into the copy tree and readable relative to `import.meta.dir`; the load guard admits its files. A checked-in source directory is not supported; its files are passed with `glob(["<dir>/**"])`. As an entry point, a test file, a preload or a source (also of a `bun_library` in `deps`) a produced directory still fails analysis, the message naming the attribute (`build_test`'s `_DIRECTORY_FAILURES`). |

This is the only change (spec P4, FR-008). A `bun_build` target in file mode without a map file or
CSS bundle is accepted as `bun_binary`'s `entry_point` by the existing check, exactly one file with
one of the eight extensions, since its one output is a `.js` file; with a map or `output_css = True`
it has two or three files, which that check rejects (`bun/private/run.bzl` `_check_entry_point`);
`bun_binary` does not change (research R5).

## Errors (all English, FR-052)

Analysis (`fail`), each naming the target, the attribute and the value:

| Condition | Rule |
|---|---|
| Entry point extension not one of the eight, or an entry point that is a directory a rule produced (FR-008; `build_test`'s `build_entry_point_directory`, `build_entry_points_directory` and `compile_entry_point_directory`) | both |
| `entry_point` not exactly one file (for example a `filegroup` of two): for `bun_compile` the rule's error, as `bun_binary`'s; for `bun_build`, whose `entry_point` is `allow_single_file = True` as in rules_nodejs's and rules_esbuild's bundlers, Bazel's own (`'<label>' must produce a single file`; research R6, B10, E55) | both |
| Both `entry_point` and `entry_points` set, or neither (names both attributes, as rules_nodejs's bundler fails, research P1) | `bun_build` |
| `entry_points` whose labels give no file, such as an empty `filegroup` (names `entry_points` and the labels; Bun would fail with "Missing entrypoints" instead, research Part 6, fifth re-run) | `bun_build` |
| A `bun_library` in `deps` whose sources hold a directory a rule produced (names `deps`, the dep and the directory; spec FR-008) | both |
| In file mode (`entry_point` without `output_dir = True` or `splitting = True`): any of `entry_naming`, `chunk_naming`, `asset_naming`, or `root` (the message says that directory mode accepts it), or a target name holding `[` (research R5, E49) | `bun_build` |
| `output_css = True` in directory mode (the message says that the directory holds the CSS bundle; research R5, E55) | `bun_build` |
| Naming template absolute (starting with `/` or `\`, or with an ASCII letter and `:`, a Windows drive, on every execution platform; any other `:` is relative) or holding `..`; `root` absolute or leaving the root of the target's repository, the workspace root for the main repository (tasks.md T120; a `root` whose `..` segments stay inside the root of the target's repository is accepted, the workspace root itself passed as `--root=.`; research R7, E59); a `root` that is not an ancestor of every entry point (names `root`, the root's workspace-relative path and the first entry outside it: bun.com documents the root as the project root, by default the entries' first common ancestor, and not where Bun writes an entry outside it; research R7, S1, E59) | `bun_build`; `bun_compile` for `asset_naming`, its one naming template (research R7) |
| `loader` value `dataurl`, `binary`, `base64`, `copy` or `empty` (the message cites bun.com/docs/bundler/esbuild, "not implemented") or `sh` (cites bun.com/docs/bundler/loaders, "not available in the bundler"; research R6, S8, S11) | both |
| An `exec_argv` element that is empty or holds whitespace (names `exec_argv` and the element; research R10, E50) | `bun_compile` |
| `define` key with `=`; `loader` key without leading `.` or with `:`; `env` name not of ASCII letters, digits, `_` and `$` or starting with a digit (tasks.md T124); `env_mode` not `inline`, `<PREFIX>*` or `disable`; `env_mode = "*"` (an empty prefix; the message says to use `env_mode = "inline"`); a `define` key `process.env.<NAME>` for a name `env_mode` selects from `env` (names `define`, `env` and the key) | as applicable |
| No `//bun/toolchain:target_type` toolchain for the target platform, or a platform outside the seven of data-model.md's table (Windows on `aarch64` among them), also when a target toolchain is registered for it; the two have their own messages | `bun_compile` |

Loading (Bazel's own check of an attribute's `values`, when it loads the `BUILD` file, before
analysis; the whole package is then in error), naming the target, the attribute, the allowed values
and the value (research R6, B30, E69):

| Condition | Rule |
|---|---|
| `target`, `format`, `sourcemap` or `packages` set to a value outside the list data-model.md gives it (bun.com's values and `""`, unset): Bazel's `<label>: invalid value in '<attribute>' attribute: has to be one of <values> instead of '<value>'` (research E69) | `bun_build`; `bun_compile` for `sourcemap` |

Build (the driver), each naming the file or value. Files Bun writes beyond the declared outputs are
ignored, except in file mode (research R5):

| Condition |
|---|
| An ancestor of the private directory holds `node_modules`, `package.json`, `tsconfig.json` or `jsconfig.json` (G1) |
| A declared file is a checked-in source directory, which Bazel passes as a file (names it and says to pass its files with `glob(["<dir>/**"])`; spec FR-008, research B17); any other failure of laying out the private copy starts with the target's label and keeps its message (tasks.md T106) |
| Before Bun runs: a `tsconfig.json` or `jsconfig.json` in the private root, or a file such a chain extends there, has an `extends` value (a string, or each string of an array) naming a file outside the private root, as a path relative to the file's directory, with `.json` added, or as a package `Bun.resolveSync` finds; names the target, the configuration file (relative to the private root) and the value. Bun does not list an extended file among its metafile's inputs (research E71, E73, TS1, TS2); such a file with more than one top-level `extends` key fails too, naming the target and the file: the pinned Bun applies the first and a JSON parser the last (research E78); the files are found whatever the case of their names, and keys in double or single quotes or bare count, decoded as JavaScript strings, a key written with a backslash escape counting as a possible `extends`, every value found being checked, comments ended as ECMAScript ends them, a superset of what the pinned Bun reads (research E79, E84, E86); a file `Bun.JSONC.parse` reads whose keys or `extends` value it reads otherwise than the scan fails too, naming the file (T122) |
| On a Windows execution platform: Bun's command line longer than 32,767 characters, Windows' limit, however its arguments are quoted, where Bun's own run fails too (names length and limit; research R13); when only their quoting decides, Bun runs, and its failure, or its failing to start, names the limit as a possible cause (tasks.md T123) |
| Bun fails: Bun's own diagnostic, plus a line saying the private root stands for the workspace root |
| Bun exits with status 0 but its metafile lists among its `inputs` a file outside the private root, one a declared file names by absolute path; names the target and each such file, its key resolved against the private root; a missing metafile, or one without an `inputs` object, fails too (research G4, E71; checked before the outputs) |
| Bun exits with status 0 but a declared output is missing where Bun was to write it, `<name>.css` of an `output_css = True` target that imports no CSS among them (names the target and the output; research R5) |
| In file mode, Bun wrote a file into the output directory beyond the declared bundle, map and CSS bundle: `<name>.css` without `output_css` (the message says to set `output_css = True`), or an HTML import's `<name>.html` and `page-<hash>.js`, an asset, a `.node`, `.wasm` or embedded-database copy (the message says that such imports need directory mode); names the target and each file (research R5, E53) |
| An output, a `bun_compile` executable included, holds the private directory's absolute path (`__filename`, `__dirname`; LD-1) |
| Bun wrote to its install cache |

## Documentation obligations (FR-051)

Each rule's `doc` states the items below that apply to it, and a claim only where a test of that
rule covers it, the test named below for each rule (constitution II): every attribute with Bun's
default; the values `target`, `format`, `sourcemap` and `packages` accept, Bazel rejecting any
other when it loads the `BUILD` file (tested by `build_failures_test`'s `values/` for `bun_build`
and `cli_values/` for `bun_compile`; research R6, E69); the outputs and where they land; the rule-owned options (`--config=`, `--no-env-file`,
`--metafile=<private directory>/meta.json`, `--outdir` and, in file mode,
`--entry-naming=<name>.[ext]`, and for `bun_compile` `--compile`, `--target`,
`--compile-executable-path`, `--outfile`; research G4); the mode, which `output_dir`, `entry_points`
and `splitting` select as in rules_nodejs's bundler, and the file-mode outputs `<name>.js`, for
`sourcemap` `linked` and `external` `<name>.js.map`, and for `output_css = True` `<name>.css`
(research R5); that `root` must be an ancestor of every entry point, analysis failing otherwise
(tested by `build_test`; research R7, S1), and that it may be the workspace root, passed as
`--root=.` (tested by `oracle_test`'s `multi:multi_root_workspace`; research R7, E65); that
`bunfig.toml` and `.env` files, declared or not, take no effect (tested by `build_hermetic_test`:
for `bun_build` with `app:declared_config`, for `bun_compile` with `cli:compiled`, each of the two
declaring the root `bunfig.toml` and `.env`); that a declared `tsconfig.json`/`package.json` does at
build time (tested by `oracle_test`'s `tsconfig` and `package_json` rows for `bun_build`, and by
`compile:oracle_test`'s `hello_off`, which declares both, for `bun_compile`, a matter separate from
its run-time `autoload_tsconfig` and `autoload_package_json`; research E60); the npm
layout (isolated, LD-3, also for a lockfile Bun installs hoisted: tested for `bun_build` by
`hoisted_test`, which reads the source map of `//bun/tests/npm/fixtures/hoisted:bundle`, and for
both rules by `build_test`'s `hoisted_bundle` and `hoisted_compile`, which read the build request's
store entry and link), and that a bundled npm package's import of a package it does not declare,
which the target's `deps` do not provide, fails with Bun's module-not-found error (tested by
`build_failures_test`'s `phantom` for `bun_build` and `cli:phantom` for `bun_compile`; research E54,
E60), because the rules do not lay out the fallback `node_modules/.bun/node_modules` through which
bun.com documents that Bun's isolated install lets such an import resolve (`install.hoist`, default
`true`; research R3, LD-3, E54); environment inlining through `define` and Bun's empty environment
(LD-2); absolute-path failures (LD-1); the ancestor check (G1); that a file a declared file names by an absolute
path, which Bun reads though it is not an input of the action, fails the build naming it, as Bun's
metafile lists it among its inputs (tested by `build_failures_test`'s `abs_workspace` and
`abs_outside` for `bun_build` and `cli:abs_workspace` and `cli:abs_outside` for `bun_compile`,
each with `--spawn_strategy=local`, which ran in CI on Linux on x86_64, macOS on aarch64 and Windows on x86_64, and, on Linux where the inner Bazel has it, `linux-sandbox`, which ran in local runs on Linux on x86_64 only;
research G4, E71); that a `tsconfig.json` or `jsconfig.json` whose `extends` names a file outside
the private directory fails the build before Bun runs, naming it (tested by `build_failures_test`'s
`abs_tsconfig` for `bun_build` and `cli:abs_tsconfig` for `bun_compile`, with the same strategies,
and `driver_test`; research E73); that a module whose every `import()` tree shaking removes is not
checked, Bun not listing it (S1, "splitting"); that a macro (`with { type: "macro" }`) runs while
Bun bundles and the rule checks neither its module nor what it reads, so a macro must read only
declared files and must not put a value of the machine that builds into the outputs (research S18,
E74; no test, a limit);
that a directory a rule produced
among the inputs, in `srcs` or in a `bun_library` dep's `data`, is copied (tested for `bun_build` by
`oracle_test`'s `dir_input:from_srcs` and `dir_input:from_data`, and for `bun_compile` by
`compile:oracle_test`'s and `compile:run_test`'s `hello`, in `srcs`, and `hello_off`, in a
`bun_library` dep's `data`), and that a checked-in source directory
is not supported and its files are passed with `glob(["<dir>/**"])` (spec FR-008; research Part 4,
eighth analysis, finding C1); out of scope (`--bytecode`, `--bytecode-order`, `--asset`,
`--windows-*`, `--trim`, `--disallow-code-generation-from-strings`, HTML entry points, several
`bun_compile` entry points (workers), `bun-windows-arm64`, and the other options listed in the
spec's Assumptions); that a bundle built with `packages = "external"` needs those packages in the
`deps` of whatever runs it (tested by `consumers_test` with the `external` fixtures); that a
compiled executable reads `.env` and `bunfig.toml` of its working directory unless the autoload
attributes say otherwise; `autoload_tsconfig` and `autoload_package_json` only as the Bun flag each
passes, with no claim about their effect at run time (checked by oracle equality only, spec FR-031);
macOS signing is the consumer's step; and the platforms the tests ran on (constitution II). The
documentation does not describe which `os`/`cpu`/`libc` variant of a package a bundle gets (no test
covers it, spec Edge Cases); sources from repositories other than the main one, apart from the hub's
npm packages (no fixture covers their `external/<repository>/<path>` mirror path, research R3). It
names the six `loader` values the rule rejects and the bun.com pages that document them as
unavailable in the bundler (research R6); that a `.sh` import is not supported (bun.com: "not
available in the bundler"); that the `sqlite` loader is documented with `with { type: "sqlite" }`
and `target = "bun"`, the database staying outside the outputs unless `embed: "true"`, which copies
it into the output directory or embeds it in a `bun_compile` executable (research R6, E41); that
mapping another extension to `jsonc` or `sqlite` is not supported; that a CSS import in file mode
needs `output_css = True`, which declares `<name>.css`, and that imports that make Bun write an
asset or an HTML import's files need directory mode, the build failing in file mode with the
driver's error naming each file (research R5, E53; Part 4, G2); that a file-mode target without a
map file or CSS bundle can be a `bun_binary`'s `entry_point`; that the actions were shown
network-free on Linux and macOS only (research R14); that files Bun writes outside the output
directory in directory mode, and beside the executable for `bun_compile`, are not outputs; and, for
`bun_compile`, that the executable is the only output, that `sourcemap` embeds the map, as bun.com
documents, that `asset_naming` names the embedded assets, with no claim about a CSS file imported
from JavaScript (research R10, E44), that `exec_argv` is passed as one `--compile-exec-argv`, its
elements in order and without whitespace, and reaches the program as `process.execArgv`, and that
`jit_policy` is described only as the flag it passes (research R10, E50). `bun/defs.bzl`'s module
docstring gains the example above. The existing docs that the changed behavior above touches
(`_FILES_DOC`, the `data` attribute docs, `bun_library`'s doc) say what that table states and
nothing of the old rule (constitution II). The documentation claims nothing about a source file
named like the file-mode bundle, which no test covers (research R5, E51).
