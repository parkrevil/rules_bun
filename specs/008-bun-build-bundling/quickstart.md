# Quickstart: Validating Feature 008

Each run names the requirement it proves. Targets and files are those of the plan's Project
Structure; fixtures and their option values are in [data-model.md](data-model.md), errors in
[contracts/public-api.md](contracts/public-api.md).

## Prerequisites

- Bazel 9.2.0 (`.bazelversion`), the root module and `e2e/smoke` as checked in.
- Linux for V4 (all seven compile platforms) and V7 (network blocked); macOS and Windows through
  CI (`.github/workflows/ci.yaml`).
- The plan gate answered for G1 and LD-1–LD-3 (LD-3 as it stood on 2026-11-27), the analysis
  gates for D1 and D3, the gate of the fourth analysis for D2 (3) (still relied on, C-COMPILE), and
  the plan gate again for what the convention audit led to (2026-11-29): the redesign, the lead's
  design submitted at that gate with the five rounds of its review, approved there as a whole, and
  the four items it called out for the user, all approved: G2 as the lead re-decided it in the third round of the review and adjusted it in the fourth
  (file mode writes `<name>.js`, its map and, with `output_css`, `<name>.css` with `--outdir` and
  `--entry-naming=<name>.[ext]`, and the driver fails for any other file Bun writes there; P5's
  `out_dirs` considered and not adopted), G3 (the `network-denied` job's AppArmor step), D2 (1) in
  two parts (`[ext]` = `js` for the bundle, approved at the analysis gate and reinstated; the CSS
  bundle named by the entry template with `[ext]` = `css`, approved at the plan gate; C-FILEMODE), and LD-3's extension (a
  bundled package's phantom import failing where the oracle's install resolves it); D4 stays
  withdrawn, G2 being approved (research Part 4, Part 6). The gate of the final review for G4
  (2026-12-01): relying on the metafile's `inputs` keys being relative to Bun's working directory
  (C-METAFILE).

## V1. Bundles equal the oracle (US1, US2; FR-041, SC-002)

```sh
bazel test //bun/tests/build:oracle_test
```

Expected: pass. Each fixture target's declared files (and a directory output's file set) equal the
pinned Bun's own `bun build` run by the test on the same files, packages (isolated install from the
fixture `bun.lock`, offline) and the option list the test states, the file-mode `output_css` targets
with `<name>.css` among their declared files, `mode:nested/file`, whose name holds `/`, with
`nested/file.js` (research R5, E64), and `multi:multi_root_workspace`, whose `root` is the
workspace root, passed as `--root=.` (research R7, E65). A difference fails naming the fixture, the
file and the first differing byte. One assertion goes beyond the comparison: the entry bundle of
`naming:templates` names its PNG `https://cdn.example/a/logo-<hash>.png` and its chunks with the
same prefix (research E16, E61).

## V2. Consumers use the outputs (US1-3, US1-4, FR-005, FR-008)

```sh
bazel test //bun/tests/build:consumers_test //bun/tests/build:dir_data_test //bun/tests/build:data_npm_test \
  //bun/tests/build:dir_data_coverage_test
bazel run //bun/tests/build/fixtures/basic:serve
bazel run //bun/tests/build/fixtures/external:run_external
```

Expected: the `bun_test` imports the bundle and reads every output relative to `import.meta.dir`,
also with `--noenable_runfiles`, the file-mode `linked` target's `<name>.js.map` beside its
`<name>.js` among them; the `bun_binary` whose `entry_point` is the bundle target prints
the fixture's line; a `packages = "external"` bundle runs under a `bun_binary` whose `deps` hold the
packages and fails without them; the same bundle target built in the target and the exec
configuration gives two outputs that both import; a directory output in `data` of `bun_binary`,
`bun_test` and `bun_library` works (`dir_data_test`; their analysis in `//bun/tests:copy_tree`),
also one holding `node_modules/` in the data of a `bun_test` and a `bun_binary` with an npm
dependency, whose launcher's stale-link check takes it for declared, and one that is a scope
directory under `node_modules/` itself (`data_npm_test`; T093, T100); under `COVERAGE_DIR`, as `bazel
coverage` runs it, a `bun_test` importing a file of a produced directory reports it under the
produced directory's path (`dir_data_coverage_test`; T104).

## V3. Analysis and build failures (US1-5, US1-6, US2-9, US5-3, FR-016, edge cases)

```sh
bazel test //bun/tests/build:build_test //bun/tests/build:driver_test //bun/tests/integration:build_failures_test
```

Expected: every analysis error of the contract table appears with its attribute and value, the six
rejected `loader` values with the bun.com page; build failures show Bun's module-not-found error for
an undeclared sibling, a `../` file, a workspace-root file, a source-tree `node_modules` and a hub
package, each built sandboxed and again with `--spawn_strategy=local` (FR-003), for `bun_build` in
`app/` and for `bun_compile` in `cli/` (FR-030), and for `phantom`, a bundled package importing `b`,
which it does not declare, and `cli:phantom`, the same import in a `bun_compile` target (research
E54, E60); Bun's diagnostic for a
syntax error, Bun's errors for a bad loader value and `splitting` with `cjs` and with `iife`;
Bazel's own error, when it loads the package, for a `target`, `format`, `sourcemap` or `packages`
value outside the documented ones (`values/`, and `cli_values/` for `bun_compile`'s `sourcemap`;
research R6, E69); in file mode Bun's own errors, before it writes a file, for an HTML import with
`target` `browser` and with `target` unset (`No matching export in "<file>" for import "default"`),
a `.node` import with `target = "browser"` (`Loading .node files won't work in the browser`) and an
embedded-database import with `target` `browser` and `node` (`To use the "sqlite" loader, set target
to "bun"`) (research E25, E41, E58); in file mode a CSS import without `output_css` with the
driver's error naming `<name>.css` and `output_css`, an HTML import and a `.node` import, each with
`target` `bun` and `node`, an embedded-database import with `target = "bun"`, and PNG, mapped `file`
and `.wasm` imports with the driver's error naming the files Bun wrote and directory mode (research
E58), and `output_css = True` without a CSS import with the driver's missing-output error naming
`<name>.css` (research R5, E53); a `.xsqlite` mapped to `sqlite`, which fails with the driver's
absolute-path error (research E41), colliding outputs in directory mode and a `define` value it
cannot parse, and the driver's errors for an absolute path in an output (LD-1) and a command line
over 32,767 characters on Windows; the driver's error naming the target and the file for an entry
that imports by absolute path an undeclared file of the inner workspace (`abs_workspace`) or a file
beside it (`abs_outside`), for `bun_build` in `app/` and `bun_compile` in `cli/`, each built with
`--spawn_strategy=local` and, on Linux where the inner Bazel has it, `--spawn_strategy=linux-sandbox`
(FR-003; research G4, E71); the driver's error, before Bun runs, naming the target, the declared
`tsconfig.json` and its `extends` value for `abs_tsconfig`, whose declared `tsconfig.json` extends by
absolute path a configuration beside the inner workspace, in `app/` and `cli/`, with the same
strategies (FR-003; research E73); analysis fails, naming the attributes, for both or neither of
`entry_point` and `entry_points`, for `entry_points` whose labels give no file, for a template or
`root` starting with an ASCII letter and `:` (`C:[name].[ext]`, `c:/x`) while `1:[name].[ext]` and
`[name]:x` pass, in file mode for a naming template, `root` and a target name
holding `[` (research R5), in directory mode for a `root` that is not an ancestor of every entry
point, naming the root and the entry (FR-016; research R7), for `output_css = True` in directory
mode, whether `output_dir`, `entry_points` or `splitting = True` gives it (research E55), and for an
`exec_argv` element holding whitespace; `driver_test` shows every driver check of the contract,
including a declared output Bun did not write, a file-mode file beyond the bundle, its map and the
CSS bundle, also one in a subdirectory for a target name holding `/` (research E64), an
executable holding the private directory's path, a file Bun's metafile lists outside the private
root (an absolute key, a `..` key, and with `win32` a key on another drive) and a missing or
malformed metafile, an `extends` outside the private root (absolute, relative, joined through a
name, in an array, at the end of a chain inside it, through a package `Bun.resolveSync` finds, in a
JSONC `jsconfig.json` of a package of the store) while a cycle, an unresolved package and an
unparsable config pass, a directory link to an ancestor (a junction on Windows) ends the scan and a
config reached through a link to its directory is named once, a config with two top-level
`extends` keys fails whichever comes first and whether escaped (a nested key, comments and a string
holding `extends` do not count), also with keys in single quotes or bare, an outside value in single
quotes, under a bare key or in a single-quoted array fails, and so does a config named
`TSConfig.json` or `JSCONFIG.JSON`, and requests whose entry imports a file by absolute path or whose declared
`tsconfig.json` extends one, run through the driver's `main`; the Windows-only checks, the inputs
check and the resolution of an `extends` value are called with the platform `win32` on every OS.

## V4. Standalone executables (US4; FR-030–FR-035)

```sh
bazel test //bun/tests/build:build_test                # each attribute value's flag in the build request
bazel test //bun/tests/build/compile:oracle_test       # Linux: seven platforms and the host, byte equality
bazel test //bun/tests/build/compile:run_test          # each OS: the two host executables
bazel run //bun/tests/build/fixtures/compile:hello -- a b
bazel run //bun/tests/build/fixtures/compile:hello -- --exit=3   # exit status 3
```

Expected: every compiled executable embeds the Bun runtime, so only `hello` and `hello_off` are
compiled, `hello` also for the seven platforms (plan.md's CI disk budget). In `build_test`, the
build request of a `bun_compile` target that sets nothing holds only the rule-owned options, the
request of one target per value of each attribute holds beyond them exactly the flag data-model.md
gives (`minify` and its three kinds, `sourcemap` `none`/`inline`/`linked`/`external`, `define`,
`loader`, `asset_naming`, `splitting`, each autoload setting changed, `exec_argv`, `jit_policy`),
and for each of the seven platforms `--target` from data-model.md's table, the platform's pinned Bun
as `executable_path` and the output `<name>` or `<name>.exe`. `hello` for the seven platforms and
`hello` and `hello_off` on the host equal the oracle's `--compile --target=<…>
--compile-executable-path=<pinned binary>`, each target's only output, the Windows one named
`hello.exe`, every executable compared through the SHA-256 of its bytes, which a build action
writes, so that the test's `data` holds no executable and it deletes each oracle executable once
compared (a difference names the fixture, the platform and both digests); the oracle runs leave the
empty install cache empty; `hello_off`'s oracle run without its declared `tsconfig.json` fails and
without its declared `package.json` writes other bytes (research E60, E66). Run, each executable
its target's only output, without the files Bun wrote beside it (research E57): `hello a b
--exit=3` prints `a,b` and exits 3, then, in a directory holding `.env`, `bunfig.toml` (a
`preload`), `tsconfig.json` and `package.json`, the `.env` value and the preload's marker,
`process.execArgv` as `["--smol","--user-agent=MyBot"]` (research E50), the defined value, the
Markdown as written, `<P>logo.png`, its database's row from a directory without the database, the
produced directory's and the package's values, the dynamically imported value and a stack naming
`thrower.ts`; `hello_off` prints neither the `.env` value nor the marker, the `.json5` object,
the HTML of the `.md` and `.markdown` files (research E43, E44), the `@lib/util` value, the
produced directory's value and a stack naming `thrower.ts`. `<P>` is `/$bunfs/root/` on Linux and
macOS (research S2) and `B:/~BUN/root/` on Windows, a form bun.com does not document, which the
first Windows CI run confirms (research S15, E63). The six rejected `loader` values fail
`bun_compile`'s analysis as they fail `bun_build`'s (V3); analysis for
`//bun/tests/platforms:no_stub` with a target toolchain registered for it fails naming the platform
as outside the seven, for `//bun/tests/platforms:freebsd_x64` without one fails naming the toolchain
type and the platform, and an `entry_point` of two files fails naming `entry_point`; the host
executable prints `a,b` and exits with the program's code under `bazel run` too (status 3 for
`--exit=3`); the `tsconfig.json` and `package.json` autoload settings and `jit_policy` are
checked by the build request and `hello_off`'s oracle comparison only (no run-time check, spec
US4-5, US4-8), and `sourcemap` `external` by its request case and C-COMPILE (V5).

## V5. Canaries (US6; FR-042, SC-006)

```sh
bazel test //bun/tests/canary/build:all
bazel test //bun/tests/canary/build:all --test_env=RULES_BUN_CANARY_RED=1
```

Expected: all pass; then all fail, each message naming the rule behavior it guards (research Part
5), C-FILEMODE naming D2 (1), file mode's `<name>.[ext]` and `output_css`, C-METAFILE naming G4,
the driver's check that Bun read no file outside its private directory, C-TARGET naming the
`target` doc of `bun_build`, and C-DEFINE and C-PUBLICPATH naming the `define` and `public_path`
docs.

## V6. Hermeticity (US3; FR-020, FR-021, FR-018; SC-005)

```sh
bazel test //bun/tests/integration:build_hermetic_test //bun/tests/build:build_test
```

Expected: the inner workspace's undeclared `.env`, `bunfig.toml`, `tsconfig.json` and
`package.json` (in its root; `.env` and `bunfig.toml` also in the package `app/`, which holds the
`bun_build` targets, and in the package `cli/`, which holds the `bun_compile` target `compiled`)
change the output of an oracle run (red record, `tdd-log.md`): the root's files that of a run from
the workspace root, the `.env` and `bunfig.toml` of `app/` and `cli/` that of a run whose working
directory is their package, because Bun reads those two files only from its working directory, and
each `.env` only with `--env=inline` (research E31; ninth analysis, finding H1); they leave the
targets' outputs unchanged, sandboxed and with `--spawn_strategy=local`, each strategy's build after
`bazel clean`, its execution log listing the `BunBuild` (after US4 also `BunCompile`) spawns as run
by `local` or, on Linux and macOS, by a sandbox (research E68, R15); a second build with a different
shell variable runs no `BunBuild` (after US4 no `BunCompile`) action and gives identical outputs,
while a probe action that uses the default shell environment shows the new value, so the variable
reached the inner Bazel; no value of `PATH`, `HOME`, `USERPROFILE`, `SYSTEMROOT`, `TMP`, `TEMP` or
the changed variable appears in any output; the targets that declare the root `bunfig.toml` and
`.env` get neither's values (`app:declared_config`'s bundle holds none of them; `cli:compiled`,
which declares them, equals its build in a copy without the undeclared files where the two files are
empty), while the same files read without the rule-owned `--config=` and `--no-env-file`, with
`--env=inline` for the `.env`, change the output (red record; research E60); in `build_test`, the
two `env` targets that differ only in the value of `PUBLIC_URL`, which `env_mode = "PUBLIC_*"`
selects, have requests whose `arguments` differ in exactly `--define=process.env.PUBLIC_URL=<JSON>`,
so the action's cache key changes with a selected value (FR-018; research B16, R15).

## V7. No network (US3-5; FR-022, SC-004)

```sh
# Linux (CI job network-denied), in the root module and again in e2e/smoke, after the step that
# installs the AppArmor profile for Bazel's linux-sandbox and runs bazel shutdown (research R14, G3):
bazel test //... --nosandbox_default_allow_network --spawn_strategy=linux-sandbox \
  --strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local
# macOS (the same job), in the root module:
bazel test //bun/tests/build/... //bun/tests/canary/build/... //bun/tests:copy_tree \
  //bun/tests/integration:build_failures_test //bun/tests/integration:build_hermetic_test \
  //bun/tests/integration:build_reproducible_test --nosandbox_default_allow_network \
  --spawn_strategy=darwin-sandbox \
  --strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local
# macOS, in e2e/smoke: //bundle/... with the same flags
```

`--nosandbox_default_allow_network` also comes from `tools/preset.bazelrc` L162, which `.bazelrc`
imports, for every root-module command, a file bazel-contrib's bazelrc-preset.bzl generates
(research P13); `e2e/smoke`, which has no `.bazelrc`, gets it only on the
command line. On macOS the job runs this feature's tests only (FR-022's scope;
`//bun/tests:copy_tree` for its FR-008 cases), and `//bundle/...` in `e2e/smoke/`. The job has no
disk cache, so the actions run. Naming the strategy makes Bazel fail at the start where the sandbox
is not supported, and fail any action the sandbox cannot run, instead of running it elsewhere
(research B4, R14). On the GitHub-hosted Ubuntu runner the Linux sandbox runs only after the job's
AppArmor step (research E47, R14, G3); the first CI run of the job is its proof, and its process
summaries list `linux-sandbox` spawns and no `processwrapper-sandbox` spawn; the `--strategy` flags
take out of the sandbox only bazel-lib's copy actions, which declare `no-sandbox` (research B22).
Expected: pass, including V1, V4 and V6; `build_failures`' `undeclared_package` fails with Bun's
module-not-found error and no cache error: the driver checks the private install cache on a failed
run too, before passing Bun's error through. The actions carry no network tag: the fixture targets
the outer Bazel builds run in the sandbox with the network denied, which shows FR-022; the
Bazel-in-Bazel tests carry `requires-network` for the inner Bazel's own fetch, so on macOS they run
with the network, while on Linux `.bazelrc`'s `block-network` for every test takes precedence
(SC-004, research R14). On this branch's tree before the feature's code, the Linux commands pass,
and with `--spawn_strategy=linux-sandbox` alone 135 root-module tests and 3 `e2e/smoke` tests fail
to build on bazel-lib's copies (research E46). Windows: no Bazel sandbox applies the flag, so V7
does not run there, network denial is unverified, and the rule docs claim nothing about it (research
R14).

## V8. Reproducible (US1-7, US3-6; FR-007, SC-003)

```sh
bazel test //bun/tests/integration:build_reproducible_test
```

Expected: two output bases give byte-identical outputs for the hermeticity workspace's targets;
after `bazel clean` with a disk cache, zero `BunBuild`/`BunCompile` actions run. The other
fixtures' independence of the output base follows from V1 and V4: their outputs equal the oracle
run's, which runs outside Bazel and holds no output-base path (research R15).

## V9. `e2e/smoke` (US7; FR-044, SC-007)

```sh
cd e2e/smoke && bazel test //...
```

Expected: the bundle test and the executable test pass alongside the existing ones; the executable
test spawns `hello a b` and gets `a,b` and exit status 0 (SC-007); `e2e/smoke/bundle/BUILD.bazel`
loads only `@rules_bun//bun:defs.bzl` (US7-2).

## V10. Gates before handing back (AGENTS.md)

```sh
bazel run //:gazelle && prek run --all-files && bazel test //... && (cd e2e/smoke && bazel test //...)
```

Then CI on `ubuntu-latest`, `macos-latest`, `windows-latest`, `network-denied` (Linux, macOS),
`manifest-only`, `output-root-with-space`, `windows-without-bash` and `windows-symlinks` (FR-045),
with the unchanged jobs `mod-compare`, `coverage`, `windows-disk-cache` and `prek`, and
`conclusion`, whose `needs` names every other job;
the rule docs name only the platforms where these passed.
