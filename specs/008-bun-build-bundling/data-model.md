# Data Model: Bundling with `bun build`

**Feature**: `008-bun-build-bundling` | **Plan**: [plan.md](plan.md) | **Research**: [research.md](research.md)

## `bun_build` attributes (FR-002, FR-010–FR-019)

"Unset" is the default; an unset option is not passed (P2). Flags are written as the driver passes
them, one argument each.

| Attribute | Type, default | Passed as | Notes |
|---|---|---|---|
| `entry_point` | `label`, `allow_single_file = True`, `None` | positional, its mirror path | One file, as the `entry_point` of rules_nodejs's and rules_esbuild's bundlers (research P1, P5): a label that gives several files fails Bazel's own analysis check ("must produce a single file", research B10, E55). Its extension must be one of `.ts .tsx .mts .cts .js .jsx .mjs .cjs`, else the rule's analysis error (FR-002). File mode unless `output_dir` or `splitting` is set (research R5). An input even when not in `srcs`. |
| `entry_points` | `label_list`, files, `[]` | positional, mirror paths, in `BUILD` order | The same extensions (FR-002). Directory mode, also for one entry point, as in rules_nodejs's and rules_esbuild's macros (research P1, P5, R5). Setting both `entry_point` and `entry_points`, or neither, fails analysis naming the target and both attributes (P1's `helpers.bzl` L55–L58); labels that give no file, such as an empty `filegroup`, fail analysis naming `entry_points` and the labels, where Bun would fail with `Missing entrypoints` (research E76). |
| `srcs` | `label_list`, `allow_files = True` | copied into the mirror | Any file a loader handles, `tsconfig.json`, `package.json`. |
| `deps` | `label_list`, `providers = [BunLibraryInfo]` | copied; packages laid out | `bun_library` and `:node_modules/<package>` targets, transitively (sources, data, packages). |
| `target` | `string`, `values = ["browser", "bun", "node", ""]`, `""` | `--target=<v>` | The values bun.com documents (research S1). Bazel rejects any other value when it loads the `BUILD` file, before analysis, naming the target, the attribute, the allowed values and the value, and the whole package fails (research R6, B30, E69); the pinned Bun's own message, `Invalid Argument ''`, names neither the flag nor the value (E16). Unset, the pinned Bun builds for `browser`, also with `--format=cjs`, where bun.com gives `node` (S1); for an entry point that starts with a Bun shebang it builds for `bun` whatever `--target` says (E76). |
| `format` | `string`, `values = ["esm", "cjs", "iife", ""]`, `""` | `--format=<v>` | The values bun.com documents (research S1), checked as `target`'s; Bazel's check also keeps out `internal_bake_dev`, which the pinned Bun accepts and bun.com does not document (research E16). |
| `minify` | `bool`, `False` | `--minify` | |
| `minify_whitespace` | `bool`, `False` | `--minify-whitespace` | |
| `minify_syntax` | `bool`, `False` | `--minify-syntax` | |
| `minify_identifiers` | `bool`, `False` | `--minify-identifiers` | |
| `sourcemap` | `string`, `values = ["linked", "inline", "external", "none", ""]`, `""` | `--sourcemap=<v>` | The values bun.com documents (research S1), checked as `target`'s. All four values in both modes. Directory mode: the maps Bun writes are in the directory. File mode: `linked` and `external` declare `<name>.js.map` beside the bundle; `none` and `inline` write no map (research R5, Part 4, G2; S1, E49). |
| `splitting` | `bool`, `False` | `--splitting` | Gives directory mode (research R5). |
| `external` | `string_list`, `[]` | `--external=<p>` each, sorted, de-duplicated | `*` wildcards as Bun reads them. |
| `packages` | `string`, `values = ["external", "bundle", ""]`, `""` | `--packages=<v>` | The values bun.com documents (research S1), checked as `target`'s. |
| `define` | `string_dict`, `{}` | `--define=<K>=<V>` each, sorted by key | `K` holding `=` fails analysis; `V` as the pinned Bun reads it: a JSON value as that value, a value that starts with one as only that leading value (`1 + 2` gives `1`), a name or a chain of names joined by `.` as that expression, other text as a string, and `{` failing (research E24, E81; canary C-DEFINE). A key `process.env.<NAME>` for a name `env_mode` selects from `env` fails analysis naming `define`, `env` and the key: Bun would get two `--define` flags for one key (research R8). |
| `loader` | `string_dict`, `{}` | `--loader=<.ext>:<loader>` each, sorted by key | Key must start with `.` and hold no `:`. The values `dataurl`, `binary`, `base64`, `copy`, `empty` and `sh` fail analysis naming `loader`, the value and the bun.com page that documents them as unavailable in the bundler (bun.com/docs/bundler/esbuild for the first five, bun.com/docs/bundler/loaders for `sh`; research S8, S11, E40); any other value is validated by Bun. Each loader of bun.com's loaders page is tested in its documented usage (Fixtures, `loaders`), and the page's further default extensions `.json5`, `.md` and `.markdown` by default extension (research E43); a mapping is claimed only where it takes effect as documented, not for `jsonc` or `sqlite`, nor for `.json5` or `.md`, whose loader names bun.com does not document (research R6, E28, E41, E43). |
| `entry_naming` | `string`, `""` | `--entry-naming=<v>` | Needs directory mode (analysis error in file mode, where the rule passes its own `--entry-naming=<name>.[ext]`); absolute or `..` fails analysis. |
| `chunk_naming` | `string`, `""` | `--chunk-naming=<v>` | Needs directory mode; absolute or `..` fails analysis. Absolute, for the templates and `root`, is absolute on some execution platform: starting with `/` or `\`, or with an ASCII letter and `:` (a Windows drive), on every execution platform; any other `:` is relative (R7). |
| `asset_naming` | `string`, `""` | `--asset-naming=<v>` | Needs directory mode; absolute or `..` fails analysis. |
| `root` | `string`, `""` | `--root=<mirror path>`, `--root=.` for the workspace root | Needs directory mode; relative to the target's package; `..` segments are accepted while it stays inside the target's repository; absolute or leaving the root of the target's repository (the workspace root for the main repository, `external/<repository>` for another) fails analysis (R7; tasks.md T120). The workspace root itself is passed as `--root=.`, since `--root=` with an empty value is Bun's default root (E59). It must be an ancestor of every entry point's mirror path (the workspace root is one of every entry), as bun.com describes the root, "The root directory of the project", by default "the first common ancestor of all entrypoint files" (S1): a root that is not fails analysis naming `root`, the root's mirror path and the first entry outside it, so the rule never reaches the `_.._` segments Bun writes for an entry outside the root, which bun.com does not document (R7, E59). |
| `public_path` | `string`, `""` | `--public-path=<v>` | The pinned Bun prefixes the paths of the output files a bundle names, an asset's, with `--splitting` a chunk's and with `--sourcemap=linked` the map's in the `//# sourceMappingURL=` comment, and not an external import, which keeps its specifier (research E61, E81, E82; canary C-PUBLICPATH; oracle fixtures `sourcemap:file_linked_public` and `dir_linked_public`). Unset, no prefix: those paths stay relative, as bun.com documents and the pinned Bun does (research S1, E77). |
| `env` | `string_dict`, `{}` | `--define=process.env.<NAME>=<JSON>` for the names `env_mode` selects, sorted | Environment variables, name to literal value, as `env` of `bun_binary` and `bun_test`; they never enter Bun's environment (R8). Names must be of ASCII letters, digits, `_` and `| `env` | `string_dict`, `{}` | `--define=process.env.<NAME>=<JSON>` for the names `env_mode` selects, sorted | Environment variables, name to literal value, as `env` of `bun_binary` and `bun_test`; they never enter Bun's environment (R8). , not starting with a digit (tasks.md T124). |
| `env_mode` | `string`, `""` | not passed; selects the names of `env` for `define` (R8) | Bun's `--env` mode: `inline`, `<PREFIX>*` with a non-empty prefix, `disable`. `*` (an empty prefix) fails analysis with a message saying to use `env_mode = "inline"`, because bun.com documents `<PREFIX>*` only with a prefix (S1); any other value fails analysis (it decides which defines are written). |
| `output_dir` | `bool`, `False` | — | `True` gives directory mode, as `entry_points` and `splitting` do (below; research R5). Directory mode is needed for an import that makes Bun write an asset or an HTML import's files: in file mode the build fails (E53); a CSS import also works in file mode, with `output_css`. |
| `output_css` | `bool`, `False` | — | File mode only, after the `output_css` of rules_nodejs's and rules_esbuild's bundlers, which take the file's name (research P1, P5, R5): `True` declares `<name>.css`, where Bun writes the CSS bundle of a CSS import under the rule's `<name>.[ext]` (research E53; Part 4, D2 (1), its CSS part, approved at the plan gate 2026-11-29); a target that then imports no CSS fails with the driver's missing-output error. Without it a CSS import fails with the driver's file-mode error naming `<name>.css` and `output_css`. `True` in directory mode, whose directory holds the CSS bundle, fails analysis naming the attribute (research R5, E55). |

Rule-owned arguments, always passed and documented: `--config=<isolated_bunfig.toml>`,
`--no-env-file` (before `build`), and `--outdir=<bin dir>/<package>` with
`--entry-naming=<name>.[ext]` (file mode) or `--outdir=<bin dir>/<package>/<name>` (directory mode).

The oracle tests do not take the `env` fixtures' option list from this table: they pass Bun's own
`--env=<mode>` (nothing when `env_mode` is unset) with the selected variables in the oracle's
environment (research R15, LD-2).

## `bun_compile` attributes (FR-030–FR-035)

| Attribute | Type, default | Passed as |
|---|---|---|
| `entry_point` | `label`, mandatory, `allow_files = True` | positional, its mirror path; exactly one file with an extension of `bun_build`'s `entry_points`, else analysis error (research R10, Part 4 D2) |
| `srcs`, `deps` | as `bun_build` | as `bun_build` |
| `minify` | `bool`, `False` | `--minify` |
| `minify_whitespace`, `minify_syntax`, `minify_identifiers` | `bool`, `False` each | `--minify-whitespace`, `--minify-syntax`, `--minify-identifiers`, as `bun_build`; bun.com shows granular minification with `--compile` (research S2, E44) |
| `loader` | `string_dict`, `{}` | as `bun_build`, with the same analysis checks: the six values bun.com documents as unavailable in the bundler fail naming the page (research R6, E44); tested with `.md` mapped to `text`, the usage bun.com shows with `--compile` (research S2) |
| `asset_naming` | `string`, `""` | `--asset-naming=<v>`; Bun names the embedded assets by it and writes no asset file (research S2, E44); absolute or `..` fails analysis, as in `bun_build` (research R7). No `output_dir` is involved: the executable is the only output |
| `sourcemap` | `string`, `values` as `bun_build`'s, `""` | `--sourcemap=<v>`, any other value failing when Bazel loads the `BUILD` file, as for `bun_build` (research R6, E69); Bun embeds the map in the executable (research S2, E37; C-COMPILE), and no `.map` is declared (D2 (2) superseded, research Part 4) |
| `define` | `string_dict`, `{}` | as `bun_build` |
| `splitting` | `bool`, `False` | `--splitting`, the usage bun.com documents (research S2); only the executable is declared, which relies on it running without the files Bun writes beside it, a form bun.com does not document (research Part 4, D2 (3), approved), and C-COMPILE checks that it does |
| `autoload_dotenv` | `bool`, `True` | `--no-compile-autoload-dotenv` when `False` |
| `autoload_bunfig` | `bool`, `True` | `--no-compile-autoload-bunfig` when `False` |
| `autoload_tsconfig` | `bool`, `False` | `--compile-autoload-tsconfig` when `True` |
| `autoload_package_json` | `bool`, `False` | `--compile-autoload-package-json` when `True` |
| `exec_argv` | `string_list`, `[]` | when not empty, one `--compile-exec-argv=<elements joined by single spaces>`, in the order given; an element that is empty or holds whitespace fails analysis naming `exec_argv` and the element, since Bun splits the value at spaces, keeps quotes as characters and lets a second flag replace the first (research R10, S2, E50; C-FLAGS) |
| `jit_policy` | `string`, `""` | `--compile-jit-policy=<v>`; Bun validates the value ("Must be a number >= 1", E50); `1`, Bun's default, gives the bytes of no flag; checked only by the build request and by oracle equality (`compile`'s `hello_off`), documented only as the flag it passes (research R10, S2) |

Rule-owned: `--config=…`, `--no-env-file`, `--compile`, `--target=<bun-…>` (below),
`--compile-executable-path=<target Bun>`, `--outfile=<mirror path of the executable>`.

### Target platform → `--target`

Read with `ctx.target_platform_has_constraint`; any other combination fails analysis naming the
platform, as does a missing `//bun/toolchain:target_type` toolchain. The table holds the seven
platforms of the pinned toolchains; Windows on `aarch64` (`bun-windows-arm64`) has no pinned Bun,
is out of scope (spec Assumptions) and fails like any other combination. A missing toolchain is
checked first, with the message naming the toolchain type; the table next, before any field of the
toolchain is read, so a combination outside the table fails with the table's own message also when
a target toolchain is registered for it (research R10; `build_test`).

| os | cpu | `//bun/platforms/libc:musl` | `--target` |
|---|---|---|---|
| linux | x86_64 | no | `bun-linux-x64` |
| linux | x86_64 | yes | `bun-linux-x64-musl` |
| linux | aarch64 | no | `bun-linux-arm64` |
| linux | aarch64 | yes | `bun-linux-arm64-musl` |
| macos | x86_64 | — | `bun-darwin-x64` |
| macos | aarch64 | — | `bun-darwin-arm64` |
| windows | x86_64 | — | `bun-windows-x64` |

Output: `<name>` (`<name>.exe` for windows), and nothing else. The files Bun writes beside the
executable are ignored, as spec.md FR-004 states (research B3, R10, E22, E56, E57; the `compile`
fixtures' runs below); the documentation claims nothing about a CSS file imported from
JavaScript (research Part 4, D2 (4), withdrawn).

## Output set (FR-004, FR-005)

The mode follows rules_nodejs's and rules_esbuild's bundler macros (research P1, P5, R5): directory
mode when `output_dir = True`, `entry_points` is given or `splitting = True`; file mode otherwise,
with one `entry_point`. File-mode outputs are `<package>/<name>.js`, `<package>/<name>.js.map` and
`<package>/<name>.css`, the directory-mode output is `<package>/<name>/`, and executables are
`<package>/<name>[.exe]`. The driver copies the declared outputs; a declared output Bun did not
write fails the build with the driver's error naming it (research R5).

**File mode**: one `entry_point` `e`; no naming template, `root`, or `[` in the target name (each an
analysis error naming the attribute and saying that directory mode accepts it). A `/` in the target
name is accepted (bazel.build allows it, research B24): `<name>` then holds directories, so the
bundle, its map and the CSS bundle lie in that subdirectory of `<bin dir>/<package>`, where Bun
writes them under the same `--outdir` and template, an asset staying at the top (research R5, E64).

1. Bundle = `<name>.js`, written by Bun with `--outdir=<bin dir>/<package>` and
   `--entry-naming=<name>.[ext]`, the template holding the `[ext]` bun.com requires; `[ext]` is `js`
   for every entry extension, `format` and `target` (research S1, S11, E52; Part 4, D2 (1), its `js`
   part, approved at the analysis gate and reinstated; C-FILEMODE).
2. Map = `<name>.js.map`, declared when `sourcemap` is `linked` or `external`, which Bun writes
   beside the bundle; unset, `none` and `inline` write no map (research E49, E52; Part 4, G2).
3. CSS bundle = `<name>.css`, declared when `output_css = True`: Bun writes the CSS bundle of a CSS
   import under the same template, `[ext]` being `css`, and writes no map for it (research E53; Part
   4, D2 (1), its CSS part, approved at the plan gate 2026-11-29; C-FILEMODE).
4. Any other file Bun writes into `<bin dir>/<package>`, at any depth (the driver lists it
   recursively, research E64), fails the build with the driver's error naming the target and each
   file and saying what declares it: `output_css = True` for `<name>.css`, directory mode for any
   other file. spec.md FR-005 states the outcome of each file-mode import and `target` value, Bun's
   own error coming first for some (research R5, E53, E58); each is a `failures` fixture.

**Directory mode**: one tree artifact `<name>`, Bun's `--outdir=<bin dir>/<package>/<name>`; its
contents are the files Bun wrote there, copied whole. Files Bun writes elsewhere are ignored
(research B3).

Providers: `DefaultInfo` only, its `files` and runfiles all outputs (as P1's and P5's). A file-mode
target without a map or CSS bundle has the one bundle, which `bun_binary`'s `entry_point` accepts as
it stands: `_check_entry_point` (`bun/private/run.bzl`) requires exactly one file with one of the
eight extensions (research R5); with a map or CSS bundle it has two or three files, which that check
rejects, and reaches a program through `data`.

## Build request (written by the rule, read by the driver)

`<name>.bun_build.json`, one per target, an input of its action (not an output of the target).

| Field | Content |
|---|---|
| `label` | the target's label, for messages |
| `mode` | `"file"` (file mode), `"directory"` or `"compile"` |
| `files` | `[[mirror path, execroot path], …]`: every declared file to copy, a `File` whose `is_directory` is false among the entries, `srcs`, and the `deps`' sources and data; a produced directory among them is in `trees` only |
| `trees` | `[[mirror path, execroot path of the tree artifact], …]`: npm store entries, each at `<lockfile dir>/node_modules/.bun/<store directory>/node_modules/<package>` under the directory of each lockfile it comes from (R3), and every directory a rule produced among the declared inputs (`srcs`, `deps`' data; a `File` whose `is_directory` is true, research B17; one among `deps`' sources fails analysis, FR-008), at its mirror path (`File.short_path`); copied recursively as regular files (R3). A checked-in source directory is not supported (spec FR-008; research Part 4, eighth analysis, finding C1). |
| `links` | `[[mirror path, mirror path of the target directory], …]`: package edges and `node_modules` links; each link and tree once: hubs whose lockfiles lie in one package share that package's store, laid out once (tasks.md T110), and the driver lays out a link given twice once and fails for a link given two targets |
| `arguments` | Bun's arguments after `build`, with the placeholder `{outdir}` (file: `<bin dir>/<package>`, also for a target name holding `/`, research E64; directory: the output directory's mirror path) or `{outfile}` (compile); the driver appends `--metafile=<S>/meta.json` in every mode, a path known only in the action (research G4) |
| `outputs` | `[[mirror path Bun writes, execroot path of the declared output], …]`: the bundle and, when declared, its map and CSS bundle (file), or the executable (compile); or the tree artifact's execroot path (directory). In file mode any other file under the output directory fails the build (R5) |
| `executable_path` | compile: execroot path of the target platform's Bun |
| `config` | execroot path of `//bun/private:isolated_bunfig.toml`, which the driver passes to Bun as `--config=<absolute path>` |

Mirror paths use `/`; the driver joins them under `S/root`.

## The private directory `S` (R3)

```text
S/                                   mkdtemp under the action's temporary directory, then the OS's realpath (R3)
├── tmp/                             TMPDIR, TMP, TEMP of Bun
├── cache/                           BUN_INSTALL_CACHE_DIR of Bun; must be empty afterwards
├── meta.json                        Bun's metafile (--metafile), beside root/, so never an output (research G4)
└── root/                            Bun's working directory = the oracle's directory
    ├── <workspace paths of declared files>
    ├── external/<repository>/<path>
    ├── <lockfile dir>/node_modules/.bun/<store directory>/node_modules/<package>/…   copies of store entries
    ├── <workspace package>/node_modules/<alias> -> link to a store entry or member package
    ├── <bin dir>/<package>/<name>/  --outdir (bun_build, directory mode)
    └── <bin dir>/<package>/        --outdir with --entry-naming=<name>.[ext] (bun_build, file mode:
                                    <name>.js, <name>.js.map, <name>.css), or the directory of
                                    --outfile=<bin dir>/<package>/<name>[.exe] (bun_compile)
```

Checks, in order, each failing the build with an English message naming what it found: an ancestor
of `S` holding `node_modules`, `package.json`, `tsconfig.json` or `jsconfig.json` (R4); while
`S/root` is laid out, a declared file that is a checked-in source directory, named by its mirror
path, and a link given two targets, naming both (T110), any other failure of the layout starting
with the target's label too (T106); once
`S/root` is laid out, before Bun runs, every `extends` value (a string, or each string of an
array, research TS1, TS2) of a `tsconfig.json` or `jsconfig.json` under `S/root`, at any depth and
not through links, and of each file such a chain extends under `S/root`, each followed once and
parsed with `Bun.JSONC.parse` (one it cannot parse left to Bun), that names a file outside
`S/root`: resolved against the file's directory as a path, as the pinned Bun reads it, also with
`.json` added, and, for a value neither relative nor absolute, as the module `Bun.resolveSync`
finds, each such value named with the configuration file and the target (research E73), and
before them every such file with more than one top-level `extends` key, found by a scan of its
tokens that skips comments, decodes strings in double or single quotes as JavaScript strings, takes
bare keys, counts a key written with a backslash escape as a possible `extends`, ends a line comment
at any ECMAScript line terminator and counts nesting (research E78, E79, E84, E86), a file
`Bun.JSONC.parse` reads failing when its keys or last `extends` value differ from the scan's; the files are found whatever the case of their names, and every
top-level `extends` value the scan finds is checked beside the one `Bun.JSONC.parse` keeps, a
superset of what the pinned Bun reads (E79); Bun's
command line over 32,767 characters however its arguments are quoted, on a Windows execution
platform only, and, when only the quoting decides, a failure of Bun's run naming the limit as a
possible cause (R13; T123); once Bun exits,
whatever its status, a non-empty `cache/` (R14); Bun's exit status (its captured output written
after the cache error, with one line saying that `S/root` stands for the workspace root); after a
run with status 0, first every file Bun read outside `S/root`, each an `inputs` key of
`meta.json` that, resolved against `S/root`, lies outside it (another drive on Windows included),
named as so resolved, with the target, and a missing `meta.json` or one without an `inputs` object
(research G4, E71, E72); then a declared
output missing where Bun was to write it, named with the target (R5); in file mode, any file under
the output directory, at any depth, beyond the declared bundle, map and CSS bundle, each named, with
the target (R5); `S`'s absolute path inside an output, the executable included, with `/` and, on
Windows, also with single and doubled `\` (R9). Not checked: a module whose every `import()` tree
shaking removes, and a macro (`with { type: "macro" }`), which Bun runs while it bundles and whose
module and reads Bun does not list among its inputs (research S18, E74). The driver then copies the declared outputs and
nothing else; the
earlier checks of files written outside the outdir, of extra outputs in directory mode and
`bun_compile` and of the compile-mode `.map` stay dropped (research R5, R10, Part 6). On a failed
run the cache check comes first, so a failing build still shows whether Bun wrote to its install
cache. Bun's stdout and stderr are captured, not passed through, and written after these checks:
before a failed check's error, else after the copy. Bun's run, the cache check and the exit status
are one exported function of the driver, `runBun(request, S, platform)`, which takes an `S` its
caller has laid out, so `driver_test` lays out `S`, `cache/` included, itself. The two
Windows-only checks take the platform as a parameter (the driver passes `process.platform`), so `driver_test` runs their Windows branch on every OS (R9, R13); so do the inputs check, `checkInputs`, and `extendsTargets`, the `extends` check's resolution of a value, for their path arithmetic (`path.win32` for `win32`, research G4, E73).

## Bun's environment (R8)

| Variable | Value |
|---|---|
| `TMPDIR`, `TMP`, `TEMP` | `S/tmp` |
| `BUN_INSTALL_CACHE_DIR` | `S/cache` |
| `BUN_RUNTIME_TRANSPILER_CACHE_PATH` | `0` |
| `SYSTEMROOT` | Windows execution platform only: as the action received it |

Nothing else; the values declared in `env` never enter it.

## Listed differences (P3; approved at the plan gate, 2026-11-27, and LD-3's extension at the plan gate, 2026-11-29)

| ID | Difference from the oracle run | Cause |
|---|---|---|
| LD-1 | A source whose bundle would hold an absolute path (`__filename`, `__dirname`) fails the build; the oracle writes its own path | R9, E5 |
| LD-2 | A declared variable not selected by `env_mode` is not in Bun's environment (`NODE_ENV` stays `"development"`) | R8, E8 |
| LD-3 | Packages laid out as Bun's isolated install also for a lockfile Bun installs hoisted (approved 2026-11-27). Extension, approved at the plan gate 2026-11-29 (research Part 4): without that install's fallback `node_modules/.bun/node_modules` (`install.hoist`), a bundled package's import of a package it does not declare, which the target's `deps` do not provide, fails with Bun's module-not-found error where the oracle's install resolves it (feature 006, ID-3; fixture `phantom` of the `failures` row) | R3, E23, E54 |

## Fixtures (FR-041)

Under `bun/tests/build/fixtures/` with their own `bun.lock` and hub `npm_build` (archives via
`npm.replace_package`, dev only). Each row is a group of `bun_build` (or, for `compile`,
`bun_compile`) targets compared with the oracle; every documented value of each option gets a
target, except in `compile`, whose two targets set every attribute between them while each value's
flag is checked in the build request (`build_test`; plan.md's CI disk budget). The oracle run
happens outside Bazel and holds no output-base path, so this comparison also shows that no fixture's
output depends on the output base (SC-003, research R15). The lockfile lies
below the workspace root, so the oracle installs the packages under
`bun/tests/build/fixtures/node_modules/.bun/`, and a rule that laid out its store anywhere else
would write other module comments and source-map paths and fail the comparison (R3). The `failures`
row is the exception: its targets live in the inner workspace
`bun/tests/integration/workspaces/build_failures/` and are checked by
`//bun/tests/integration:build_failures_test`, not compared with the oracle. Nor is the hermeticity
workspace `bun/tests/integration/workspaces/build_hermetic/` a group (`build_hermetic_test`,
`build_reproducible_test`): its package `app/` holds the `bun_build` targets and its package `cli/`
the `bun_compile` target `compiled`, which declares the root `bunfig.toml` and `.env` as `app/`'s
`declared_config` does (research E60; one target since the compile test redesign, research Part
6), each package with an undeclared `.env` and `bunfig.toml` of its
own, which an oracle run reads only with that package as its working directory (E31); `cli/` is
written before `bun_compile` exists, so its load error is the red and `app/` keeps loading (seventh
analysis, finding F1). Its root package holds the `manual` probe `//:shell_env`, which shows that
the shell variable reached the inner Bazel (eighth analysis, finding H2). Its root `tsconfig.json`
sets `jsx` and `jsxImportSource`, which change `app/main.tsx`'s bundle, and
`useDefineForClassFields: false`, which changes `cli/cli.ts`'s class field, so it would change
both outputs if Bun read it (research E80; tasks.md T114).

| Group | Targets |
|---|---|
| basic | one TS `entry_point` importing a source of another package (`bun_library`) and an npm package (file mode, `<name>.js`); same as `bun_binary` `entry_point`; same as `bun_test` `data` |
| mode | the rule of research R5: one `entry_point` with `output_dir = True`, one `entry_point` with `splitting = True`, and `entry_points` with one entry, each a directory; `entry_point` and `entry_points` both set, and neither, and a file-mode target named with `[`, failing analysis (`build_test`); `output_css = True` with `output_dir = True`, with `entry_points` and with `splitting = True` failing analysis (`build_test`; research R5, E55); a file-mode target whose name holds `/`, `nested/file`, whose bundle `nested/file.js` is compared with the oracle (research R5, B24, E64) |
| multi | two `entry_points` in different directories (directory mode); with `root = "."` (research E13); with `root = "../../../../.."`, the workspace root, passed as `--root=.` (`multi_root_workspace`, its directory holding `bun/tests/build/fixtures/multi/app/x/main.js` and `.../app/y/index.js`; research R7, E59, E65); a `root` that is not an ancestor of every entry failing analysis (`build_test`; research R7, E59) |
| target × format | `browser`/`bun`/`node` × `esm`/`cjs`/`iife` |
| minify | none, `minify`, each of the three alone, each pair, all three together (`whitespace_syntax_identifiers`) |
| sourcemap | file mode `none`, `linked`, `external`, `inline`, and `linked` with `public_path` (`<name>.js`, and `<name>.js.map` for `linked` and `external`); directory mode with the same five; the file-mode `linked` target as `data` of `consumers_test`, which reads the map beside the bundle (research R5, E49; Part 4, G2) |
| splitting | two `entry_points` sharing a module and a dynamic import (directory mode) |
| assets | CSS, PNG, a `.txt` mapped to `file` (directory mode); `.node` and `.wasm` imports in directory mode, for `target = "bun"` and for `target = "node"` (E25, E45); in file mode, an entry importing a CSS file with `output_css = True`, `sourcemap` unset and `linked` (`<name>.js` and `<name>.css`, and `<name>.js.map` for `linked`; research R5, E53) |
| external | exact name, `*` pattern, `packages = "external"` and `"bundle"`; the external bundle run by a `bun_binary` with the packages in `deps` and failing without them |
| define, loader | two `entry_points` each (directory mode); a second target with reversed `BUILD` order (same action key); `define` values that are not JSON (E24); two more targets with the same two `entry_points`, one with a `define` value of 30,000 characters and one with a value of 33,000 characters, the latter incompatible with Windows (`target_compatible_with`, `@platforms//:incompatible`) and taken into `oracle_test`'s `data` through a matching `select`, so it is compared on Linux and macOS and skipped on Windows, where the driver fails it by design (checked by the `failures` row) |
| naming | entry/chunk/asset templates with `[dir]`, `[name]`, `[hash]`, `[ext]` and `public_path` (directory mode), `oracle_test` asserting that the entry bundle names the imported PNG `https://cdn.example/a/logo-<hash>.png` and its chunks with the same prefix (research E16, E61); each template and `root` in file mode failing analysis (`build_test`) |
| loaders | one target per loader of bun.com/docs/bundler/loaders that the bundler supports, each importing a non-empty file in the usage the page documents (research R6, E28, E41): by default extension, inlined in file mode, `js` (`.mjs`), `jsx`, `ts`, `tsx` (`jsx` and `tsx` with `packages = "external"`), `json`, `jsonc` (`.jsonc`), `toml`, `yaml`, `xml`, `text` (`.txt`), and the page's further default extensions `.json5` (an object) and `.md` and `.markdown` (a string of HTML), which it lists without a section (E43); by default extension in directory mode, `css`, `file` (`.png`), `napi` (`.node`, `target = "bun"`), `html` (`.html`, `target = "bun"`); `sqlite` with `target = "bun"`, `with { type: "sqlite" }` in file mode (the import kept, the database not an output) and `with { type: "sqlite", embed: "true" }` in directory mode (a hashed copy of the database); one mapped extension per loader where the mapping takes effect (`.x<loader>` for each of the above loaders but `jsonc` and `sqlite`, E28; none for `.json5`, `.md` and `.markdown`, whose loader names bun.com does not document, E43); `loader` values `dataurl`, `binary`, `base64`, `copy`, `empty` and `sh` fail analysis naming the bun.com page, for `bun_build` and `bun_compile` (`build_test`; research S8, S11, E44) |
| dir_input | a file of a produced directory (`multi:multi_dir`) imported through `srcs` and through a `bun_library` dep's `data` (FR-008) |
| env | `env_mode` `inline`, `PUBLIC_*`, `disable`, unset; values with quotes, newline, non-ASCII, and a `:` (a URL, as the contract's example); an unread variable; the oracle passes `--env=<mode>`; for FR-018's cache key, two directory-mode targets (`entry_points` with one entry, so that their `arguments` hold no target name) with `env_mode = "PUBLIC_*"` and the same `env` but for the value of `PUBLIC_URL`, whose requests' `arguments` `build_test` finds different in exactly `--define=process.env.PUBLIC_URL=<JSON>` (research B16, R8, R15), as it finds the `define, loader` group's reversed-order target's equal (US2-7) |
| tsconfig | declared `tsconfig.json` with `paths` and JSX |
| package_json | declared `package.json` with `"type": "commonjs"` (E26), and the same sources without it |
| generated | an entry produced by a `write_file`, and one in another package |
| compile | `bun/tests/build/fixtures/compile/`; every executable embeds the Bun runtime, so two host targets set every `bun_compile` attribute between them, each printed line depending on one attribute, and each attribute value's flag is checked in the build request instead (`build_test`, `manual` case targets in `bun/tests/build/cases/`: a target that sets nothing, one per value of each attribute, and the seven platforms through `config_settings`, each `--target`, `executable_path` and `<name>` or `<name>.exe`; research R15, B16, B27; Part 6, "Compile test redesign (disk)"). `hello` (`hello.ts`, `srcs` `lazy.ts`, `thrower.ts`, `README.md`, `logo.png`, `my.db` and `//bun/tests/build/fixtures/multi:multi_dir`, `deps` `bundle-esm`; `splitting = True`, `sourcemap = "linked"`, `minify_whitespace`, `minify_syntax` and `minify_identifiers` `True`, `loader = {".md": "text"}`, `asset_naming = "[name].[ext]"`, `exec_argv = ["--smol", "--user-agent=MyBot"]`, a `define`, the autoload defaults), built for the host and for each of the seven platforms (`hello.exe` for Windows), `tags = ["no-cache"]`, so that the CI disk caches do not hold its six cross-compiled executables that no test copies (research B2, B7, E65, E66); run, it prints its arguments and exits with the code asked (also under `bazel run`), the `.env` value and the bunfig `preload`'s marker of its working directory, `process.execArgv`, the defined value, the Markdown as written, `<P>logo.png`, the row of a database imported `with { type: "sqlite", embed: "true" }` from a directory without the database (research S2, S8, E41), the produced directory's and the package's values (FR-008), the value of the dynamically imported `lazy.ts` and a stack naming `thrower.ts`, its function names shortened by `minify_identifiers` while the embedded map still names the file (research R10, D2 (3), E57, E66, E67); the three minification flags print no line of their own, and the oracle comparison shows them. `hello_off` (`hello_off.ts`, `srcs` `side.ts`, `thrower.ts`, `lib/util.ts`, a declared `tsconfig.json` with `paths` and `package.json` with `"type": "commonjs"`, `c.json5`, `doc.md`, `notes.markdown`, `deps` a `bun_library` whose `data` is `multi_dir`; `minify = True`, `sourcemap = "inline"`, `autoload_dotenv` and `autoload_bunfig` `False`, `autoload_tsconfig` and `autoload_package_json` `True`, `jit_policy = "8"`), built for the host; run, it prints neither the `.env` value nor the marker, the `.json5` object and the HTML of the `.md` and `.markdown` files (research E43, E44), the `@lib/util` value, the produced directory's value and a stack naming `thrower.ts`; the oracle run without its `tsconfig.json` fails and without its `package.json` writes other bytes, so each declared file takes effect at build time (FR-021; research E60, E66). Each run executable is its target's only output, without the files Bun wrote beside it (research R10, E57). `<P>` is the prefix of an embedded path, which `compile:run_test` chooses per OS: `/$bunfs/root/` on Linux and macOS, as bun.com documents it (research S2, E37, E44), and `B:/~BUN/root/` on Windows, which bun.com does not document and which the pinned `bun.exe` writes into a Windows executable (research S15, SRC4, E63), the first Windows CI run confirming it. On Windows each host executable the test runs is `<name>.exe` (FR-034). `compile:oracle_test` compares `hello` for the seven platforms and `hello` and `hello_off` on the host with the oracle through the SHA-256 of each executable's bytes, which a build action of the test-only rules `compile_for_platforms` and `sha256_digests` writes with the execution toolchain's Bun, so its `data` holds no executable, and it deletes each oracle executable once compared; `compile:run_test` takes in `data` only `hello` and `hello_off` (plan.md's CI disk budget). `tsconfig.json` and `package.json` autoloading and `jit_policy` are checked only by the build request and `hello_off`'s oracle comparison (spec US4-5, US4-8); `sourcemap` `external` by its request case and C-COMPILE's run of Bun's own executable, the pinned Bun writing it byte-identical to `linked` (research E37, E66) |
| failures | inner workspace `build_failures` (`//bun/tests/integration:build_failures_test`): syntax error; undeclared sibling, `../` import, workspace-root file, source-tree `node_modules`, undeclared hub package (Bun's module-not-found error, and for the hub package no install-cache error, US3-5), these five built sandboxed and with `--spawn_strategy=local` (FR-003, research R15); in file mode, one fixture for each import and `target` value spec.md FR-005 names, each failing with the outcome FR-005 states for it, the driver's error or Bun's own (research R5, E25, E41, E53, E58; Part 4, G2; final check of the review): a CSS import without `output_css`; an HTML import with `target` `bun`, `node`, `browser` and unset; PNG; a `.txt` mapped to `file`; `.wasm`; a `.node` import with `target` `bun`, `node` and `browser`; a database with `embed: "true"` with `target` `bun`, `browser` and `node`; and `output_css = True` with no CSS import (the driver's missing-output error naming `<name>.css`); `phantom`, an entry importing `phantom-user`, feature 003's registry package that requires `b` without declaring it, with only `:node_modules/phantom-user` in `deps` and `b` in the workspace's `bun.lock` too (Bun's module-not-found error naming `b`; research R3, LD-3, E54); a `.xsqlite` mapped with `loader` to `sqlite` (R9's error naming the bundle, E41); `__dirname`, name collision in directory mode, a bad loader value (Bun's `invalid loader "nope"`, research E16), `splitting` with `cjs` and `iife`, a `define` value Bun cannot parse, a command line over Windows' limit (on Windows only); the targets of US2's tests, each setting an attribute US2 adds (the HTML, `.node` and embedded-database imports with a `target`, the `.txt` mapped to `file`, the name collision, the bad loader value, `splitting` with `cjs` and `iife`, the `define` value Bun cannot parse), in a package `opts/` of their own, so that their load error before those attributes exist leaves `app/` loading (research R15); in a package `values/` of its own, `bad_target`, `bad_format`, `bad_sourcemap` and `bad_packages`, each setting one of those attributes to `"bogus"`, a value outside its `values`, each failing with Bazel's error naming the target, the attribute, the allowed values and the value when Bazel loads the package, which puts the whole package in error (research R6, R15, E69; eighteenth analysis follow-up); in the package `cli/`, apart from `app/` and `opts/`, the `bun_compile` target `phantom`, the same phantom import, failing with Bun's error naming `b` (research LD-3, E54, E60), and the five FR-003 cases above as `bun_compile` targets (undeclared sibling, `../` import, workspace-root file, source-tree `node_modules`, undeclared hub package), each failing with Bun's module-not-found error, built sandboxed and with `--spawn_strategy=local` (FR-003, FR-030); in a package `cli_values/` of its own, the `bun_compile` target `bad_sourcemap` (`sourcemap = "bogus"`), failing as `values/`' targets do (research R6, E69); in `app/` the `bun_build` targets and in `cli/` the `bun_compile` targets `abs_workspace` and `abs_outside`, whose entry points the test writes, since the absolute path each imports exists only at test time: the package's undeclared `sibling.ts`, and a file the test writes beside the inner workspace, under `TEST_TMPDIR` and not under `/tmp`, which Bazel's Linux sandbox replaces; each fails with the driver's error naming the target and the file, built with `--spawn_strategy=local` and, on Linux where the inner Bazel has it, `--spawn_strategy=linux-sandbox` (FR-003; research G4, E71); in `app/` and `cli/` `abs_tsconfig`, a `.tsx` entry with a declared `tsconfig.json` the test writes, whose `extends` names by absolute path a configuration beside the inner workspace that sets `jsxFactory`, each failing before Bun runs with the driver's error naming the target, the configuration file and the value, with the same strategies (FR-003; research E73) |
