---

description: "Task list for feature 008: bundling with bun build"
---

# Tasks: Bundling with `bun build`

**Input**: Design documents from `specs/008-bun-build-bundling/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/public-api.md,
quickstart.md

**Tests**: required. FR-040 (every behavior test-first, recorded in `tdd-log.md`, with exactly the
three exceptions of research R15), FR-041 (oracle tests), FR-042 (canaries with red modes), FR-043
(hermeticity red before green), FR-044 (`e2e/smoke`), FR-045 (CI on three OSes and the
output-root-with-space job).

**Organization**: by user story, in the plan's "Phases after this plan": Setup, Foundational (the
shared store layout R12, the fixture hub, the oracle support), US6 (the eight canaries, first), US1,
US2, US3, US4, US5, US7, Polish. Paths are relative to the repository root.

**Generated**: 2026-11-29, after the plan gate approved the redesigned plan as a whole with its four
items (G2, G3, D2 (1) in two parts, LD-3's extension; research Part 4). It replaces the `tasks.md`
of the earlier cycle; task IDs in research.md and plan.md refer to that earlier file, as their notes
say. Nothing here waits for a gate: every item is approved, superseded, withdrawn or the lead's.
Revised the same day for the twelfth to fifteenth analyses (research Part 6, "Twelfth analysis" to
"Fifteenth analysis"); no task was added or renumbered. The fifteenth analysis's finding C1 was
resolved on 2026-11-30 by amending the constitution to 2.4.0 with the user's approval (research Part
4); T001 commits the amendment. Revised on 2026-11-30 for the compile test redesign (research Part
6, "Compile test redesign (disk)"): T010, T016, T018 and T059–T064 compile fewer executables, T063
checks each `bun_compile` option in the build request; no task was added or renumbered. Revised on
2026-11-30 for the sixteenth analysis (research Part 6, "Sixteenth analysis"): `hello` sets the
three granular minification flags (T059, T062), T062 states its run directory's files and T064 no
longer counts the root `tsconfig.json`; no task was added or renumbered. Revised on 2026-11-30 for
the seventeenth analysis (research Part 6, "Seventeenth analysis"): T050 and T064 start each
strategy leg with `bazel clean` and check each leg's spawns in its execution log (research E68,
B28); no task was added or renumbered. Revised on 2026-11-30 for the eighteenth analysis (research
Part 6, "Eighteenth analysis"): T045 names Bun's message for `bad_target` (research E16); no task
was added or renumbered. Revised on 2026-11-30 for the eighteenth analysis's follow-up (research
Part 6, "Eighteenth analysis follow-up"): `target`, `format`, `sourcemap` and `packages` take
Bazel's `values` (T046, T067), T045 moves `bad_target` to a package `values/` that Bazel fails when
it loads it, beside one target per such attribute, and T064 adds `cli_values/` (T028 and the
dependencies follow); no task was added or renumbered.

**Conventions used in every task**:

- Work and commit on branch `008-bun-build-bundling` (from `main` at `6c419eb`). Pushing and
  opening, updating or marking the PR ready each need the user's approval (T079, T080).
- `B` is the development toolchain's Bun:
  `B="$(bazel info output_base)/external/+bun+bun_linux-x64/bun"`; `$B --version` prints `1.4.4`.
- "Record red" / "record green" means: append to `specs/008-bun-build-bundling/tdd-log.md` one row
  with the task ID, the test target, the exact command, the platform, the result and a short excerpt
  of the failure text (red) or the pass line (green). A red that fails for a reason other than the
  one under test (a typo, a missing `load`) does not count: fix the test and run it again. For a test
  whose rule does not exist yet, the expected red is the load error naming the missing symbol
  (`bun_build` or `bun_compile` not in `//bun:defs.bzl`) or the unknown attribute. "Green with its
  reason" is used only for FR-040's three exceptions (research R15), each named where it occurs.
- Fixture archives are produced only by `$B bun/tests/npm/registry/pack.ts`, fixture lockfiles only
  by `$B bun/tests/npm/registry/write_lockfiles.ts` or, for an inner workspace, by the pinned Bun's
  `install` against the loopback registry as `bun/tests/integration/workspaces/stale_link/`'s
  `bun.lock` was. Never edit a `.tgz` or a Bun-written `bun.lock` by hand. A binary fixture (a PNG,
  the SQLite database `my.db`) is written once by a script run with `$B` and checked in.
- Scratch directories and downloads go into a new, empty directory under `/tmp/bun008-*`.
- Disk (plan.md's Performance Goals, disk budget): every compiled executable embeds the Bun
  runtime, about 100 MB, so a `bun_compile` attribute value gets a request case in `build_test`
  (T063), not an executable of its own, and only `hello` and `hello_off` are compiled, `hello` also
  for the seven platforms (T059, T060). No test takes a compiled executable in `data` unless it runs
  it, `compile:oracle_test` comparing SHA-256 digests instead (T060, T061); a test that writes a
  compiled executable (the canaries, the oracle tests) deletes it as soon as it is checked, so it
  holds at most one at a time, and the Bazel-in-Bazel red records delete each pair once compared.
- "Stop and report" means: change nothing more for that item and tell the user what was observed.
- A difference between a target's outputs and the oracle run that LD-1–LD-3 (data-model.md "Listed
  differences") do not explain is a new finding: stop and report. Only after the user approves it as
  a listed difference is it added as the next `LD-n` to research Part 4, data-model.md and the rule's
  `doc`; otherwise it is a defect and is fixed (spec P3).
- Every diagnostic, `doc =` string, docstring, comment and commit message is in English (FR-052).
  Analysis errors are `fail("{label}: <attribute> <value>: <reason>")`, naming the target, the
  attribute and the value (contract "Errors"). Driver errors start with `<label>: ` (the request's
  `label`), name the file or value, go to stderr, and exit with status 1.
- Flags are passed as data-model.md's "Passed as" column writes them, one argument each
  (`--flag=value`); an unset attribute passes nothing (spec P2). The oracle tests' option lists are
  written from that column, never read from `build.bzl`.
- A canary's red mode (`RULES_BUN_CANARY_RED=1`) alters each expected form through a `red(alter)`
  helper as `bun/tests/canary/npm/support.ts` L149–L151 does, so every assertion fails; its message
  starts with the canary ID (`C-FILEMODE: …`) and names the rule behavior of research Part 5's last
  column.
- The driver's checks are exported functions of `bun/private/build_driver.js` with these names, so
  that tests written before the driver agree with it: `checkOutputsWritten(request, root)`,
  `checkFileModeFiles(request, root)`, `checkAncestors(dir)`, `checkCache(label, cacheDir)`,
  `checkAbsolutePaths(label, files, paths, platform)` and `checkCommandLine(label, args, platform)`;
  each throws an `Error` whose message is the English diagnostic. Bun's run is the exported
  `runBun(request, S, platform)` (T030, T056), so that a test can lay out `S` itself, `cache/`
  included: it runs Bun with the request's arguments in an `S` its caller has laid out, with
  data-model.md's environment, captures Bun's stdout and stderr, runs `checkCache` as soon as Bun
  exits (from T056), and throws an `Error` whose message holds, in this order, the cache error,
  Bun's captured output and, on a non-zero exit, the driver's "bun build failed" line; after a run
  with status 0 and an empty cache it returns Bun's captured output, which the driver writes after
  the checks that follow (data-model.md's check order). Compile mode's completion is the exported
  `finishCompile(request, S, platform)` (T065, T068), which throws the same way.
- The build request's `mode` is `file` (file mode), `directory` or `compile` (data-model.md "Build
  request").
- After adding or moving a `.bzl` file, run `bazel run //:gazelle` so its `bzl_library` exists.
- Every new package under `bun/tests/build/fixtures/` and `bun/tests/build/support/` starts its
  `BUILD.bazel` with `package(default_visibility = ["//bun/tests:__subpackages__"])`, as
  `bun/tests/npm/fixtures/basic/BUILD.bazel` does.
- Every new inner workspace directory that gets a `BUILD.bazel` is added by name to
  `--deleted_packages` in `.bazelrc` (L9), as `multi_root/one` is listed, so it does not become a
  package of the outer workspace.
- Pattern work marked [P] (the canaries, the US2 fixture groups) may go to parallel Sonnet subagents
  under the workflow's execution policy; design, `build.bzl`, `build_driver.js`, the gates and
  reviews stay with the lead (Opus).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1–US7)

---

## Phase 1: Setup

**Purpose**: the branch, the design documents committed, the TDD log, a green baseline.

- [X] T001 Confirm `git branch --show-current` prints `008-bun-build-bundling`, `git merge-base HEAD
  main` is `6c419eb`, and `git status --short` shows only `specs/008-bun-build-bundling/` and
  `.specify/memory/constitution.md` (now 2.4.0, holding two amendments: 2.3.1, research Part 4,
  D3, and 2.4.0, research Part 4, the fifteenth analysis's finding C1); remove the Sync Impact
  Report comment at the top of `.specify/memory/constitution.md`, which `speckit-constitution`
  leaves for review only, and commit that file first as
  `docs: amend constitution to v2.4.0 (self-contained executables, undocumented forms)`, then
  `specs/008-bun-build-bundling/` as `docs: specify and plan feature 008, bundling with bun build`
- [X] T002 Create `specs/008-bun-build-bundling/tdd-log.md`: title `# TDD Log: Feature 008`, one
  paragraph stating the rule (FR-040: every behavior's test recorded failing for the expected reason
  before the change; its three exceptions of research R15, each recorded green on its first run with
  its reason; FR-043: each hermeticity fixture's red state before its green; each canary green and
  then failing in its red mode; a red for another reason does not count), and the table header
  `| Task | Target | Command | Platform | Result | Excerpt |`
- [X] T003 Baseline on `main`'s code: run `bazel test //...` in the root and in `e2e/smoke/`; record
  each as a green row in `specs/008-bun-build-bundling/tdd-log.md`. A failure: stop and report
  (AGENTS.md: do not widen the task)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the store layout shared by `bun_binary` and the new rules (research R12), the fixture
hub `npm_build` (data-model.md "Fixtures"), the seven compile platforms, and the oracle support every
oracle test uses (research R15).

**⚠️ CRITICAL**: no user story but US6 can begin until this phase is complete. The canaries (US6,
T010–T019) need only Setup: no rule code and nothing of this phase.

- [X] T004 Move the store layout computation out of `bun/private/run.bzl` into the new
  `bun/private/store_layout.bzl` (research R12): `_name_version`, `_store_path`, `_key`,
  `_resolved`, `_IDENTITY`, `_identity_value`, `_identity_difference`, `_equivalent`,
  `_check_unique`, `_link_dir`, `_display`, `_declared_members`, and the computation (not the
  actions) of `_member_links` and `_package_layout` (`run.bzl` L197–L490), keeping their docstrings
  and Bun citations. Expose one function `store_layout(ctx, deps, copied)` returning `struct(entries,
  edges, links, checks)`: `entries` the carried instances as `struct(key, path, tree,
  lockfile_dirs)`, with `path` = `<store directory>/node_modules/<package>` relative to a store root
  and `lockfile_dirs` the mirror path of the package of each hub lockfile the entry stands for (from
  `instance.lockfile`; the driver lays the entry out under each, research R3); `edges` as `(path,
  target path)` pairs relative to a store root; `links` as `(link path, struct(kind, path))` with
  `kind` `"store"` (a store-root-relative entry path) or `"member"` (the member's package path,
  `_link_dir`); `checks` the replacement stamps; the member-declaration `fail` unchanged.
  `_package_layout` in `run.bzl` keeps creating the `copy_directory_bin_action` copies and
  `_directory_link` links under the prefix `.store/`, so `bun_binary` and `bun_test` lay out exactly
  the same files. Run `bazel run //:gazelle`, then `bazel test //bun/tests/...`: passes with
  `git diff main --diff-filter=M -- bun/tests` empty (no existing test file changed; the canaries of
  US6, if already written, are new files). Record green; commit as
  `refactor: move the store layout computation to store_layout.bzl (research R12)`
- [X] T005 [P] Fixture npm packages (after T004): add the sources of `bundle-esm@1.0.0`
  (`"type": "module"`, `"exports": {".": "./index.js"}`, `index.js` exporting `greet(name)`, which
  imports `PREFIX` from `bundle-dep` and returns `` `${PREFIX} ${name}` ``), `bundle-dep@1.0.0`
  (ESM, `index.js` exporting `const PREFIX = "hello"`) and `bundle-cjs@1.0.0` (CommonJS,
  `"main": "index.js"`, `module.exports = { double: (n) => n * 2 }`) under
  `bun/tests/npm/registry/packages/<name>@<version>/`, and pack them with
  `$B bun/tests/npm/registry/pack.ts` into `bun/tests/npm/registry/archives/`
- [X] T006 Fixture lockfile (after T005): add a project `build` to
  `bun/tests/npm/registry/write_lockfiles.ts` with an optional destination field on `Project`
  (existing projects keep `bun/tests/npm/fixtures/<project>/`) set to `bun/tests/build/fixtures/`;
  its `package.json` is `{"name": "build-fixtures", "private": true, "dependencies":
  {"bundle-esm": "1.0.0", "bundle-cjs": "1.0.0"}}`. Run
  `$B bun/tests/npm/registry/write_lockfiles.ts build`; check that
  `bun/tests/build/fixtures/bun.lock` lists `bundle-esm`, `bundle-dep` and `bundle-cjs`; no existing
  project's lockfile changes (FR-050)
- [X] T007 The `npm_build` hub (after T006): in `MODULE.bazel` add
  `npm.translate_lock(name = "npm_build", bun_lock = "//bun/tests/build/fixtures:bun.lock")`, one
  `npm.replace_package` per archive of T005 (`replacement =
  "//bun/tests/npm/registry/archives:<name>@<version>.tgz"`), both dev-only as the existing fixture
  hubs are, and `npm_build` in `use_repo(npm, ...)`; create `bun/tests/build/fixtures/BUILD.bazel`
  with `load("@npm_build//:defs.bzl", "npm_link_all_packages")`, `npm_link_all_packages()` and
  `exports_files(["bun.lock", "package.json"])`; update `MODULE.bazel.lock` with
  `bazel mod deps --lockfile_mode=update`; `bazel build //bun/tests/build/fixtures:all` passes;
  record green
- [X] T008 [P] In `bun/tests/platforms/BUILD.bazel` add no platform: extend the comment of the
  existing `no_stub` (L148; `@platforms//os:windows`, `@platforms//cpu:aarch64`) to say that the
  `bun_compile` analysis tests use it too, because no Bun is pinned for Windows on `aarch64` (FR-032;
  T063). The seven compile platforms are the existing `linux_x64`, `linux_aarch64`,
  `linux_x64_musl`, `linux_aarch64_musl`, `darwin_x64`, `darwin_aarch64` and `windows_x64`
- [X] T009 Oracle support (research R15, spec P1), after T007: create
  `bun/tests/build/support/bin_dir.bzl` with a test-only rule `bin_dir` writing `ctx.bin_dir.path`
  to `<name>.txt`; `bun/tests/build/support/oracle_build.ts`; and
  `bun/tests/build/support/BUILD.bazel` (`bun_library(name = "oracle_build", srcs =
  ["oracle_build.ts"], deps = ["//bun/tests/npm/conformance:oracle", "//bun/tests/support:spawn"])`
  and a `bin_dir` target). In `bun/tests/npm/conformance/BUILD.bazel` give the `oracle` library
  `visibility = ["//bun/tests/build/support:__pkg__"]` (it declares none today, so only its own
  package sees it). `oracle_build.ts` exports: `oracleRun({files, trees, entries, args, env, cwd})`,
  which creates a fresh `TEST_TMPDIR/O-<n>`, first fails, naming the path, when an ancestor of `O`
  holds `node_modules`, `package.json`, `tsconfig.json` or `jsconfig.json`, which Bun would read
  (research R3, R4; as T050 checks its marker), then copies each `[mirror path, rlocation path]` of
  `files` as a regular file to its mirror path and each of `trees` (produced directories)
  recursively as regular files, writes the fixture `package.json` and `bun.lock` to
  `O/bun/tests/build/fixtures/`, installs there offline with the pinned Bun against the loopback
  registry with the command, flags and environment `installWithBun` uses
  (`bun/tests/npm/conformance/oracle.ts`), removes that `package.json` and `bun.lock` unless the
  fixture declares them, then runs `process.execPath --config=<copy of
  //bun/private:isolated_bunfig.toml> --no-env-file build <args> <entries>` with working directory
  `O` (or `O/<cwd>`), and an environment holding only `env`, `TMPDIR`/`TMP`/`TEMP` and
  `BUN_INSTALL_CACHE_DIR` (fresh empty directories outside `O`),
  `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0` and, on Windows, `SYSTEMROOT` (data-model.md "Bun's
  environment"); it returns `O`, the exit status, stdout and stderr. `args` holds every flag,
  rule-owned ones included (`--outdir=<bin dir>/<package>` with `--entry-naming=<name>.[ext]` for
  file mode, `--outdir=<bin dir>/<package>/<name>` for directory mode, `--outfile=<path>` for
  `--compile`), so the oracle passes the rule's template as R15 and E52 require. Also export
  `treeOf(dir)` (sorted relative paths → bytes), `compareFiles(fixture, pairs)` (each `[expected
  path, actual path]` byte for byte) and `compareTrees(fixture, expected, actual)`; both throw
  naming the fixture and either the files present on one side only or the first file and byte offset
  that differ (quickstart V1)

**Checkpoint**: foundation ready; `bun_binary` and `bun_test` unchanged and green.

---

## Phase 3: User Story 6 - Canaries pin each Bun output form the rule relies on (Priority: P2)

**Goal**: research Part 5's eight canaries (C-FILEMODE, C-SYMLINK, C-ANCESTOR, C-CONFIG, C-ENV,
C-FLAGS, C-DIRNAME, C-COMPILE), each passing with Bun 1.4.4 and failing in its red mode, before any
rule code relies on the forms (plan phase 2). C-NAMES, C-MAP, C-OUTFILE, C-EXTRA and C-AQUERY are
dropped or withdrawn (research Part 5) and are not written.

**Independent Test**: `bazel test //bun/tests/canary/build:all` passes; the same with
`--test_env=RULES_BUN_CANARY_RED=1` fails for every canary, each naming its reliance (quickstart
V5, SC-006).

- [X] T010 [US6] Create `bun/tests/canary/build/support.ts` (`red(alter)` as
  `bun/tests/canary/npm/support.ts` L149–L151; `bunBuild(cwd, args, env)` spawning
  `process.execPath` with `--config=<empty file>` and `--no-env-file` before `build` unless the
  canary says otherwise, with an environment holding only `env` and fresh `TMPDIR`/`TMP`/`TEMP` and
  `BUN_INSTALL_CACHE_DIR`, returning the exit status, stdout and stderr; `tree(dir)` listing
  relative paths; `runAlone(executable, args)`, which moves an executable alone into a fresh
  directory (a rename, not a second copy), runs it there with an environment holding only `PATH`
  and, on Windows, `SYSTEMROOT`, and then removes that directory, as the conventions' disk item
  asks) and
  `bun/tests/canary/build/BUILD.bazel` with a `bun_library` for the support file and one `bun_test`
  per canary of T011–T018 (`c_filemode_test` … `c_compile_test`, `srcs` the file each task names).
  `c_filemode_test` has `size = "large"`: its 576 builds (T011) make a long test, and bazel.build
  allots a `large` test 900 seconds where the default `medium` gets 300 (research B25).
  `c_compile_test` has `target_compatible_with = ["@platforms//os:linux"]` and
  `data` only `@bun_windows-x64//:bun.exe`, its host builds using `process.execPath` (T018;
  plan.md's disk budget); `c_symlink_test` is incompatible with
  `@platforms//os:windows` (the sandbox links it pins exist on Linux and macOS, research B4)
- [X] T011 [P] [US6] C-FILEMODE in `bun/tests/canary/build/c_filemode.test.ts` (research Part 5,
  E52, E53, E62): with `--outdir=<d> --entry-naming=bundle.[ext]` (a name unlike the entry's stem),
  an entry `e.<ext>` importing `./sub/b.ts`, for each of the eight extensions `.ts .tsx .mts .cts
  .js .jsx .mjs .cjs`, each `--format` `esm`, `cjs`, `iife` and each `--target` `browser`, `bun`,
  `node` (72 builds), writes `<d>/bundle.js` alone; with `--sourcemap=linked` and `external` (on
  those 72 combinations) also `<d>/bundle.js.map`, the `linked` bundle ending in `//#
  sourceMappingURL=bundle.js.map`; an entry of each extension, `format` and `target` that also
  imports `./style.css` makes Bun write `<d>/bundle.css`, and no map for it, with `sourcemap` unset
  and each of `none`, `inline`, `linked` and `external` (360 builds, E62), `<d>/bundle.js.map`
  beside it only for `linked` and `external`. Every assertion goes through `red(alter)`: the red
  mode expects `<d>/e.js` and `<d>/e.css`, so it fails naming "D2 (1): file mode's
  --entry-naming=<name>.[ext] gives <name>.js, <name>.js.map and, with output_css, <name>.css
  (research R5)". Record green and red
- [X] T012 [P] [US6] C-SYMLINK in `bun/tests/canary/build/c_symlink.test.ts` (E4; research Part 5):
  Bun follows an entry point that is a symbolic link to a file elsewhere: with `--outdir=<d>`, no
  bundle is at `<d>/<stem>.js`, where the link's own path puts it, one bundle is elsewhere under
  `<d>`, and its comments name the link target, not the link. The test does not assert the `_.._`
  segments the pinned Bun writes that bundle under, since no rule behavior depends on where a
  followed entry's output lands (thirteenth analysis, finding K1). Red names "copies as regular
  files in the private directory (research R3)". Record green and red
- [X] T013 [P] [US6] C-ANCESTOR in `bun/tests/canary/build/c_ancestor.test.ts` (E9–E11): each of
  `node_modules/leak`, `package.json` (`"type": "commonjs"`, `"sideEffects": false`),
  `tsconfig.json` (`jsx`, `jsxImportSource`) and `jsconfig.json` in an ancestor of the working
  directory changes the bundle compared with the same build without it. Red names "the ancestor
  check's list: node_modules, package.json, tsconfig.json, jsconfig.json (research R4)". Record
  green and red
- [X] T014 [P] [US6] C-CONFIG in `bun/tests/canary/build/c_config.test.ts` (E6, E7; D1, approved at
  the analysis gate): a working-directory `bunfig.toml` with `[define]` takes effect for `bun build`
  and `--config=<empty file>` replaces it (passed before `build`); a `.env` with `X=dotenv` is
  inlined under `--env=inline` and `--no-env-file` stops it. This canary spawns Bun itself, without
  `bunBuild`'s default options. Red names "D1: the rule-owned --config= and --no-env-file (research
  R4)". Record green and red
- [X] T015 [P] [US6] C-ENV in `bun/tests/canary/build/c_env.test.ts` (E8): `NODE_ENV=production` in
  Bun's environment reaches `process.env.NODE_ENV` in the bundle without `--env`; `--env=inline`
  with `X=shell` in the environment gives the same bundle as `--define=process.env.X="shell"`. Red
  names "Bun's empty environment and inlining through define (research R8)". Record green and red
- [X] T016 [P] [US6] C-FLAGS in `bun/tests/canary/build/c_flags.test.ts` (E16, E50, E66):
  `--define=K=V` (bun.com's form) and `--loader=.ext:loader` are accepted in that form and take
  effect; `--define=process.env.PUBLIC_API="https://api.example"` inlines `"https://api.example"`,
  the value taken whole after the first `=`; for the host target (`--compile
  --compile-executable-path=<process.execPath>`, `--outfile` ending in `.exe` on Windows),
  one executable built with `--compile-exec-argv=--smol` and then
  `--compile-exec-argv='--user-agent="My Bot" --smol'` and run alone (`runAlone`) gives
  `process.execArgv` `["--user-agent=\"My","Bot\"","--smol"]`: the second flag replaced the first,
  and its value was split at the spaces with the quotes kept as characters (E50, E66; one
  executable where there were three, S2's own form being run through the rule by
  `compile:run_test`, T062; plan.md's disk budget). Red names "the flag forms the rules pass, and
  exec_argv as one --compile-exec-argv whose elements hold no whitespace (research R6, R10)". Record
  green and red
- [X] T017 [P] [US6] C-DIRNAME in `bun/tests/canary/build/c_dirname.test.ts` (E5): `__filename` and
  `__dirname` are inlined as the build machine's absolute paths for `--target=browser` and `bun`.
  Red names "the absolute-path check, LD-1 (research R9)". Record green and red
- [X] T018 [P] [US6] C-COMPILE in `bun/tests/canary/build/c_compile.test.ts` (research Part 5, R10;
  E17–E22, E37, E56, E57, E66): each build with an empty `BUN_INSTALL_CACHE_DIR` that stays empty.
  `--compile --target=bun-windows-x64 --compile-executable-path=<the pinned bun.exe of T010's
  data> --outfile=…/app.exe` succeeds and writes `app.exe`, kept as named (E21). For the host's
  Linux target (`bun-linux-x64` or `bun-linux-arm64` by `process.arch`) with
  `--compile-executable-path=<process.execPath>`, as C-FLAGS builds it: an executable built from
  `d/app.ts`, which prints the stack of an error thrown in `d/thrower.ts`, with
  `--sourcemap=external` and run alone (`runAlone`, without the `app.map` Bun wrote beside it)
  prints a stack naming `d/thrower.ts` (S2, E37); one built with `--splitting` from an entry that
  imports `./lazy.ts` dynamically and prints its export, run alone, prints that export and exits 0
  (D2 (3), approved at the gate of the fourth analysis). The other five targets are compiled the
  same way, with the same cache check, by `compile:oracle_test`'s oracle runs (T061; research Part
  6, compile test redesign: three executables where there were nine). Each executable is deleted
  once its assertions are done (conventions, disk). Every assertion goes through `red(alter)`.
  Red names "bun_compile's base executable, its .exe output, and the executable as its only output
  with sourcemap and splitting (research R10)". Record green and red
- [X] T019 [US6] Run `bazel test //bun/tests/canary/build:all` (green) and again with
  `--test_env=RULES_BUN_CANARY_RED=1` (every canary fails naming its reliance); record both; commit
  as `test: pin the Bun forms bun_build and bun_compile rely on (FR-042)`

**Checkpoint**: every reliance of research Part 5 that the rules keep has a canary (US6-3; T078
checks it against the final code).

---

## Phase 4: User Story 1 - Bundle sources and npm packages into declared outputs (Priority: P1) 🎯 MVP

**Goal**: `bun_build` bundles an entry point or several, sources, `bun_library` deps and hub
packages in one action into declared outputs other rules consume: file mode `<name>.js` (and, with
`output_css`, `<name>.css`), directory mode `<name>/` (FR-001–FR-008).

**Independent Test**: quickstart V1 for the `basic`, `mode`, `multi`, `generated`, `dir_input`,
`tsconfig` and `package_json` fixtures and `assets:css_file`, V2 (consumers and produced
directories), V3's US1 cases.

### Tests for User Story 1 (write first, see them fail) ⚠️

- [X] T020 [P] [US1] Fixtures under `bun/tests/build/fixtures/` (data-model.md "Fixtures" rows
  `basic`, `mode`, `multi`, `generated`, and `assets`' `css_file`): `lib/BUILD.bazel`
  (`bun_library(name = "greet", srcs = ["greet.ts"])`, `greet.ts` exporting `greet(name)` returning
  `` `${name} world` ``, and `exports_files(["entry.ts"])` for an entry in another package);
  `basic/` (`main.ts` importing `../lib/greet.ts`, `bundle-esm` and `bundle-cjs`, exporting
  `greeting()`, which returns `hello world 4`, and printing `basic: ` followed by `greeting()` when
  it is the main module; `bun_build(name = "bundle", entry_point = "main.ts", deps =
  ["//bun/tests/build/fixtures/lib:greet", "//bun/tests/build/fixtures:node_modules/bundle-esm",
  "//bun/tests/build/fixtures:node_modules/bundle-cjs"])` in file mode, and `bun_binary(name =
  "serve", entry_point = ":bundle")`, which the existing `_check_entry_point` accepts, one `.js`
  file (research R5)); `mode/` (`main.ts`; `dir_flag` with `entry_point` and `output_dir = True`,
  `dir_list` with `entry_points = ["main.ts"]`, each a directory, and `nested/file` with
  `entry_point = "main.ts"` in file mode, a target name holding `/`, whose bundle is
  `nested/file.js` in the package's output directory, research R5, B24, E64; T036 adds
  `entry_splitting`); `multi/` (`app/x/main.ts`, `app/y/index.mts` importing a shared
  `app/shared.ts`; `multi_dir` with `entry_points` both, the directory holding `x/main.js` and
  `y/index.js`; `multi_root` with the same and `root = "."`, holding `app/x/main.js`, E13;
  `multi_root_workspace` with the same and `root = "../../../../.."`, the workspace root seen from
  the five-segment package `bun/tests/build/fixtures/multi`, which the rule passes as `--root=.`,
  holding `bun/tests/build/fixtures/multi/app/x/main.js` and `.../app/y/index.js` (research R7, E59,
  E65; the boundary value of `root` that T075 documents); a `root` that is not an ancestor of every
  entry fails analysis, T024, research R7); `generated/` (a
  `write_file`, research B15, producing `gen.ts` used as `entry_point` of `gen`, and `other_pkg`,
  whose `entry_point` is `//bun/tests/build/fixtures/lib:entry.ts`); `assets/` (`style.css`,
  `css.ts` importing it, and the file-mode target `css_file` with `output_css = True`, whose outputs
  are `css_file.js` and `css_file.css`, research R5, E53; T037 adds the rest of the group)
- [X] T021 [US1] Oracle test (after T020): create `bun/tests/build/fixtures.ts` with a `FIXTURES`
  table, one row per fixture target: its label; its mode (`file` or `directory`); the rlocation
  paths of its declared outputs; its declared files and entries as `[mirror path, rlocation path]`;
  its produced input directories (`trees`); the oracle's option list and environment, written from
  data-model.md's "Passed as" column. Add `bun/tests/build/oracle.test.ts` running `oracleRun` per
  row (the outdir under `bin_dir`'s path) and then `compareFiles` on the declared files (file mode)
  or `compareTrees` on the directory (directory mode), and `bun/tests/build/BUILD.bazel` with
  `bun_test(name = "oracle_test", srcs = ["oracle.test.ts", "fixtures.ts"], data = [<the fixture
  targets>, <their sources>, "//bun/tests/build/fixtures:bun.lock",
  "//bun/tests/build/fixtures:package.json", <the T005 archives>,
  "//bun/private:isolated_bunfig.toml", "//bun/tests/build/support:bin_dir"], deps =
  ["//bun/tests/build/support:oracle_build"])` holding the T020 rows; the row of
  `multi:multi_root_workspace` passes `--root=.`, as data-model.md's `root` row writes the
  workspace root. The packages come from
  `bun/tests/build/fixtures/bun.lock`, below the workspace root, so a row fails if the rule lays out
  the store anywhere but `bun/tests/build/fixtures/node_modules/.bun/` in the mirror, where the
  oracle installs (research R3). Record red
- [X] T022 [US1] Consumers (after T021, same `bun/tests/build/BUILD.bazel`; US1-3, US1-4, FR-005):
  `bun/tests/build/consumers.test.ts` and `bun_test(name = "consumers_test", data =
  ["//bun/tests/build/fixtures/basic:bundle", "//bun/tests/build/fixtures/basic:serve",
  ":basic_both_configs"], deps = ["//bun/tests/support:spawn"])`: imports `bundle.js` by a path
  relative to `import.meta.dir` and calls `greeting()`, expecting `hello world 4`; runs `serve`
  with `spawnTarget`, expecting `basic: hello world 4`. Two configurations (spec Edge Cases): create
  `bun/tests/build/support/configs.bzl` with a test-only rule `both_configs` whose attribute `target`
  (no `cfg`) and `exec` (`cfg = "exec"`) take the same bundle target; it links the two `bundle.js`
  files to `<name>/target.js` and `<name>/exec.js` with `ctx.actions.symlink` (`target_file`,
  research B9), writes `<name>/paths.json` with each original's `File.path`, and returns the three as
  runfiles; `both_configs(name = "basic_both_configs", ...)` over
  `//bun/tests/build/fixtures/basic:bundle` in `bun/tests/build/BUILD.bazel`; the test asserts that
  the two paths differ and imports both, each `greeting()` returning `hello world 4`. Record red
  (the load error naming `bun_build`)
- [X] T023 [US1] Produced directories in `data` (after T022; FR-008, research R11): in
  `bun/tests/run_test.bzl` turn `_directory_library_test` and `_directory_binary_test` of
  `copy_tree_test_suite` (L522–L523, `//bun/tests:copy_tree`) into analysis-success tests, remove
  `directory_failure_test` (L481–L486), which no test uses then, and say in the suite's docstring
  that a produced directory in `data` is accepted (a checked-in source directory is not supported
  and gets no test, research Part 4, eighth analysis, finding C1); add
  `bun/tests/build/dir_data.test.ts` and `bun_test(name = "dir_data_test", data =
  ["//bun/tests/build/fixtures/multi:multi_dir", ":dir_data_bin"], deps = [":dir_data_lib",
  "//bun/tests/support:spawn"])` in `bun/tests/build/BUILD.bazel`, with `bun_library(name =
  "dir_data_lib", data = ["//bun/tests/build/fixtures/multi:multi_dir"])` and `bun_binary(name =
  "dir_data_bin", entry_point = "dir_data_bin.ts", data =
  ["//bun/tests/build/fixtures/multi:multi_dir"])`: the test imports `x/main.js` from the directory
  by a path relative to `import.meta.dir` (the load guard admits it), and spawns `dir_data_bin`,
  which imports the same file and prints what it exports. Record red
- [X] T024 [US1] Analysis tests (after T023): `bun/tests/build/build_test.bzl` (skylib
  `analysistest`, research B14, as `bun/tests/run_test.bzl`) with a `build_test_suite` macro and
  `build_test` in `bun/tests/build/BUILD.bazel`, the targets under test `manual` in a package of
  their own, `bun/tests/build/cases/`: `entry_point = "main.css"` fails naming `entry_point`, the
  file and the eight extensions, and `entry_points = ["main.css"]` naming `entry_points`; both
  `entry_point` and `entry_points` set, and neither, fail naming the target and both attributes; a
  file-mode target named `web[x]` fails naming the name and saying that directory mode accepts it; a
  file-mode target with `root = "."` fails naming `root` and saying that directory mode accepts it;
  `output_css = True` with `output_dir = True`, and with `entry_points`, fails naming `output_css`
  and saying that the directory holds the CSS bundle (research R5, E55); `root = "/x"` and `root =
  "../../../../.."` (five segments from the four-segment package `bun/tests/build/cases`, past the
  workspace root) with `entry_points` fail naming `root`; `root = "../.."` (inside the workspace,
  and an ancestor of the entries, which lie in `bun/tests/build/cases/`) is accepted and the
  request's write action (`analysistest.target_actions`, `content`, research B16) holds
  `--root=bun/tests`, and `root = "../../../.."` (the workspace root itself) is accepted and holds
  `--root=.`, since `--root=` with an empty value would give Bun's default root (research R7, E59);
  with `entry_points = ["x/a.ts", "y/b.ts"]`, files of `bun/tests/build/cases/`, `root = "y"`, a
  sibling of `x`, fails naming `root`, `bun/tests/build/cases/y` and the entry
  `bun/tests/build/cases/x/a.ts`, and `root = "x/sub"`, below that entry's directory, fails naming
  `bun/tests/build/cases/x/sub` and the same entry (FR-016; research R7, S1; thirteenth analysis,
  finding K1); an `entry_point` naming a `filegroup` of two `.ts` files fails with Bazel's own `must
  produce a single file` (research B10, E55; if `analysistest` does not report this attribute error,
  cover it instead with a target of T028's workspace that `build_failures_test` analyzes, and record
  that); a file-mode target's `DefaultInfo.files` is exactly `[<name>.js]`, with `output_css = True`
  `[<name>.js, <name>.css]`, and a directory-mode target's one directory `<name>`; a `bun_binary`
  whose `entry_point` is `//bun/tests/build/fixtures/multi:multi_dir` still fails with
  `_check_entry_point`'s message. Record red
- [X] T025 [US1] Driver output checks (after T024; FR-004; contract "Build" errors):
  `bun/tests/build/driver.test.ts` and `bun_test(name = "driver_test", data =
  ["//bun/private:build_driver.js"])` in `bun/tests/build/BUILD.bazel`, importing the driver's
  exported checks from its runfiles path and running them on a temporary `S/root` holding the files
  each case writes: `checkOutputsWritten` fails naming the target and a declared output Bun did not
  write (file mode: `app.js`, and `app.css` of an `output_css` request; directory mode: the output
  directory) and passes when all exist; `checkFileModeFiles` fails for a file-mode output directory
  holding `app.js` and `app.css` when only `app.js` is declared, naming `app.css` and saying to set
  `output_css = True`, fails for `app.js` and `logo-<hash>.png`, naming the PNG and saying that such
  imports need directory mode, names every extra file when there are several, and passes for exactly
  the declared files; for a target named `web/app` (a name holding `/`, research R5, E64) it fails
  for `web/app.js` and `web/app.css` when only `web/app.js` is declared, naming `web/app.css`, a
  file in a subdirectory that a listing of the top level alone would miss, fails for `web/app.js`
  and `logo-<hash>.png` at the top, naming the PNG, and passes for exactly `web/app.js`; in
  directory mode a file under `S/root` outside the output directory is ignored (research R5, B3).
  Record red (the driver does not exist)
- [X] T026 [US1] Produced directories among the inputs (after T025; FR-008, research R3):
  `bun/tests/build/fixtures/dir_input/` with `main.ts` importing `../multi/multi_dir/x/main.js` (a
  file of the produced directory `//bun/tests/build/fixtures/multi:multi_dir`) and printing what it
  exports; targets `from_srcs` (`srcs = ["//bun/tests/build/fixtures/multi:multi_dir"]`) and
  `from_data` (`deps = [":dir_lib"]`, with `bun_library(name = "dir_lib", data =
  ["//bun/tests/build/fixtures/multi:multi_dir"])`); rows in `bun/tests/build/fixtures.ts` with the
  directory in `trees`, and the targets in `oracle_test`'s `data`. Record red
- [X] T027 [US3] Declared configuration files take effect (after T026; FR-021, US3-4 second half;
  written here because they need only US1's attributes, so they are red before the rule exists,
  research R15): `bun/tests/build/fixtures/tsconfig/` with a declared `tsconfig.json`
  (`"compilerOptions": {"paths": {"@lib/*": ["./lib/*"]}, "jsx": "react", "jsxFactory": "h"}`),
  `lib/util.ts`, and `main.tsx` importing `@lib/util` and using JSX with a local `h`; target
  `declared` with `srcs` holding `tsconfig.json` and `lib/util.ts`. `bun/tests/build/fixtures/package_json/`
  with a `package.json` `{"type": "commonjs"}`, `main.ts` importing `./side.ts` for its side effect
  only and a value from `./lib.ts`; target `declared` with the `package.json` in `srcs` and target
  `undeclared` without it (E26). Rows in `bun/tests/build/fixtures.ts`, the targets in
  `oracle_test`'s `data`, and an assertion in `bun/tests/build/oracle.test.ts` that
  `package_json:declared`'s bundle holds `__commonJS` and `undeclared`'s does not, so the declared
  file is shown to take effect, not only to match the oracle. Record red (the load error naming
  `bun_build`)
- [X] T028 [P] [US1] Build failures (FR-003, US1-5, US1-6; research R15, LD-3): create the inner
  workspace `bun/tests/integration/workspaces/build_failures/` (`MODULE.bazel` as `stale_link`'s;
  `package.json` depending on `bundle-esm`, `bundle-cjs`, `phantom-user` and `b`, so that `b` is in
  the workspace's `bun.lock` too; that `bun.lock` written by the pinned Bun's install against the
  loopback registry; `BUILD.bazel` with `npm_link_all_packages()`, and a root-level `root_file.ts`
  exported for `root_file`) and one package `app/` holding `manual` targets (T052 and T070 add
  theirs there; T045 puts its targets, which set attributes US2 adds, in packages `opts/` and
  `values/` of their own, and T064 the `bun_compile` targets in `cli/` and `cli_values/`):
  `syntax_error`; `undeclared_sibling` (imports `./sibling.ts`, not in `srcs`); `parent_import`
  (`../outside.ts`); `root_file` (imports the workspace-root file); `source_node_modules` (a
  checked-in `app/node_modules/leak/` added with `git add -f`, checked with `git ls-files`);
  `undeclared_package` (imports `bundle-cjs`, only `bundle-esm` in `deps`); `phantom` (imports
  `phantom-user`, feature 003's package that requires `b` without declaring it, with only
  `//:node_modules/phantom-user` in `deps`; research E54); and the file-mode targets that need only
  US1's attributes (research R5, E53, E58): `css_no_output_css` (imports `style.css`), `png_file`
  (imports a valid PNG), `wasm_file` (imports `mod.wasm`, a few arbitrary bytes),
  `output_css_no_css` (`output_css = True`, no CSS import) and `html_unset` (imports `page.html`
  with a module script, `target` unset). Add `bun/tests/integration/build_failures.test.ts` and
  `bun_test(name = "build_failures_test")` in `bun/tests/integration/BUILD.bazel` (pattern of
  `stale_link_test`, L258–L270: `size = "enormous"`, `tags = ["requires-network"]` for the inner
  Bazel's own fetch, `data` the archives of `bundle-esm`, `bundle-dep`, `bundle-cjs`, `phantom-user`
  and `b`): `undeclared_sibling`, `parent_import`, `root_file`, `source_node_modules` and
  `undeclared_package` are each built twice, with the default strategy and with
  `--spawn_strategy=local` passed in `Inner.run`'s arguments (as
  `bun/tests/integration/source_node_modules.test.ts` L58 does), each run failing with Bun's `Could
  not resolve: "<import>"`; `syntax_error` fails with Bun's diagnostic naming the file; `phantom`
  fails with Bun's `Could not resolve: "b"`; `html_unset` fails with Bun's `No matching export in
  "<file>" for import "default"`; every one of these outputs also holds the driver's line `<label>:
  bun build failed; Bun ran in a private copy of the declared files, so the paths it prints lie
  under that copy's root, which stands for the workspace root` with the target's label (the pinned
  Bun prints a diagnostic's file by its absolute path, research E65). For the other file-mode
  targets Bun exits with status 0 and the driver fails naming the target: `css_no_output_css` naming
  `css_no_output_css.css` and saying to set `output_css = True`, `png_file` and `wasm_file` naming
  the file Bun wrote beyond the declared ones and saying that such imports need directory mode, and
  `output_css_no_css` with the missing-output error naming `output_css_no_css.css`. Add
  `bun/tests/integration/workspaces/build_failures` and `.../build_failures/app` to
  `--deleted_packages` in `.bazelrc`. Record red

### Implementation for User Story 1

- [X] T029 [US1] Create `bun/private/build.bzl` with `bun_build` (research R2, R3, R5, R7;
  data-model.md): private constants `_EXECUTION_TYPE = Label("//bun/toolchain:execution_type")` and
  `_TARGET_TYPE = Label("//bun/toolchain:target_type")`, as `bun/private/npm_package.bzl` L9 and
  `bun/private/run.bzl` L10 declare them; `toolchains = [_EXECUTION_TYPE]`; attributes `entry_point`
  (`attr.label(allow_single_file = True)`), `entry_points` (`attr.label_list(allow_files = True)`),
  `srcs` (`allow_files = True`), `deps` (`providers = [BunLibraryInfo]`), `root`, `output_dir`,
  `output_css`, `_driver` (`//bun/private:build_driver.js`) and `_bunfig`
  (`//bun/private:isolated_bunfig.toml`). Checks of T024: exactly one of `entry_point` and
  `entry_points`; each entry's extension in `SOURCE_EXTENSIONS` (`bun/private/library.bzl`); the
  mode (directory when `output_dir` or `entry_points`; T046 adds `splitting`); in file mode `root`
  and a name holding `[` fail saying that directory mode accepts them; `output_css` in directory
  mode fails; `root` is joined to the package's mirror path and normalized, fails when absolute or
  leaving the workspace, and fails unless it is an ancestor of every entry's mirror path (a root `r`
  is one of an entry `e` when `e` starts with `r/`; the workspace root is one of every entry),
  naming `root`, the root's mirror path and the first entry outside it, so that Bun's undocumented
  `_.._` placement of an entry outside the root (E59) is never reached (research R7, S1); it is
  passed only when set (`--root=<mirror path>`, `--root=.` for the workspace root, since `--root=`
  with an empty value is Bun's default root; research R7, E59). Mirror path of a `File`: the main
  repository's `short_path`, another repository's `external/<repo>/<path>`. Outputs:
  `ctx.actions.declare_file(name + ".js")`, plus `name + ".css"` when `output_css` (file mode), or
  `ctx.actions.declare_directory(name)`. The request `<name>.bun_build.json`, written with
  `ctx.actions.write` (data-model.md "Build request"): `label`; `mode` (`file` or `directory`);
  `files` (every `File` whose `is_directory` is false among the entries, `srcs`, and the `deps`'
  `BunLibraryInfo` sources and data); `trees` (each `store_layout` entry under `<lockfile
  dir>/node_modules/.bun/` for each of its `lockfile_dirs`, T004, and every `File` among `srcs` and
  the `deps`' sources and data whose `is_directory` is true, research B17, at its mirror path: a
  produced directory goes to `trees` only, never to `files`); `links` (edges and link records at
  their mirror paths, member links to the member's mirror path); `arguments` (`--outdir={outdir}`
  and, in file mode, `--entry-naming=<name>.[ext]`, then the options, then the entries' mirror
  paths); `outputs` (`[mirror path Bun writes, execroot path]`, the mirror path being the output's
  `File.path`, the path relative to the execution root that spec P1's oracle run uses relative to
  the workspace root); `config`. No directory check: a checked-in source directory is not supported
  (spec FR-008). One `ctx.actions.run` with `executable = buninfo.bun` (`buninfo =
  ctx.toolchains[_EXECUTION_TYPE].buninfo`), `arguments = [args]`, where `args = ctx.actions.args()`
  gets one `args.add` each for `"--config=" + bunfig.path`, `"--no-env-file"`, the driver and the
  request, as `npm_replacement_check` builds them (`npm_package.bzl` L42–L56; constitution VI);
  inputs (files, trees, `store_layout`'s `checks`, driver, bunfig, request); `tools =
  buninfo.tool_files`; `env = {"BUN_RUNTIME_TRANSPILER_CACHE_PATH": "0"}`; `mnemonic = "BunBuild"`;
  an English `progress_message`; `toolchain = _EXECUTION_TYPE`; no `execution_requirements`
  (research R14). Providers `DefaultInfo(files = depset(outputs), runfiles = ctx.runfiles(outputs))`
  only. Name the `BunBuild` action in the header comment of `bun/private/isolated_bunfig.toml`,
  which names only `bun_binary` and `bun_test` today (T067 adds `BunCompile`). Export `bun_build`
  from `bun/defs.bzl` (a one-paragraph doc; the full doc is T075) and `build_driver.js` from
  `bun/private/BUILD.bazel` (`exports_files`, visible to `//bun/tests:__subpackages__`); run `bazel
  run //:gazelle`
- [X] T030 [US1] Create `bun/private/build_driver.js` (research R3, R5; data-model.md "The private
  directory `S`", "Bun's environment"), exported functions run by `if (import.meta.main)`: read the
  request (`process.argv[2]`); `S = realpathSync(mkdtempSync(join(os.tmpdir(), "rules_bun_build-")))`,
  canonical so that `/var` → `/private/var` or an 8.3 short name does not make Bun's working
  directory and `S`'s paths disagree, with `tmp/`, `cache/`, `root/`; copy each `files` entry as a
  regular file (following links) to `S/root/<mirror path>`, each `trees` entry recursively as
  regular files, each `links` entry as a relative directory link (`symlinkSync(…, "dir")`; on
  Windows a junction with an absolute target); replace `{outdir}` with the directory-mode output's
  mirror path, or in file mode with the package's output directory `<bin dir>/<package>`, the
  bundle's mirror path less `/<name>.js`, `<name>` being the target name of `label` (for a name
  holding `/` not the bundle's parent, research R5, E64); run Bun through the exported
  `runBun(request, S, platform)` (conventions), called with `process.platform`: `process.execPath`
  with `--config=<absolute config path>`, `--no-env-file`, `build` and the arguments, working
  directory `S/root`, environment exactly data-model.md's table (`SYSTEMROOT` only on Windows, from
  the driver's own environment), Bun's stdout and stderr captured, not passed through, so that
  T056's cache check comes before them without reworking this task; on a non-zero exit `runBun`
  throws with Bun's captured output followed by the line `<label>: bun build failed; Bun ran in a
  private copy of the declared files, so the paths it prints lie under that copy's root, which
  stands for the workspace root`, and the driver writes the message to stderr and exits 1; after
  status 0 run `checkOutputsWritten` and, in file mode, `checkFileModeFiles` (listing
  `S/root/<bin dir>/<package>` recursively, each file by its path relative to that directory,
  with the driver's own file-system calls, research Part 5's last note; a name holding `/` puts the
  bundle and the CSS bundle in a subdirectory, research E64), which T025 tests; copy each declared
  file of `outputs` (file mode) or the whole output directory as regular files (directory mode) to
  the declared outputs' execroot paths, and nothing else; write Bun's captured output after these
  checks (before a failed check's error, else after the copy; data-model.md's check order); remove
  `S` in a `finally`
- [X] T031 [US1] Produced directories in `data` (FR-008, research R11): in `bun/private/library.bzl`
  remove `check_no_directory` (L7) and its call in `_bun_library_impl` (L90), and in
  `bun/private/run.bzl` its call in `_bun_run_impl` (L612) and its name in the `load` (L7); in
  `run.bzl` copy each produced directory of the copy set (`File.is_directory`, research B17) with
  `copy_directory_bin_action` (research B13) to `<name>.bun/<rlocation path>` instead of
  `copy_file_action`, and list their rlocation paths in a new launch-config field
  `data_directories`; in `bun/private/launcher.js` admit files under `data_directories` as prefixes
  of the load guard (`guardPattern(declared.paths, declared.prefixes)`, L270, prefixes built as L191
  builds them) without passing them to the stale-link check over `config.directories`. Reword the
  docs that state the old rule so that they claim only what T023 tests (constitution II): in
  `run.bzl` the sentence of `_FILES_DOC` ending "holds a directory fails analysis." (L19–L20) and
  the `data` attribute's "A directory fails analysis." (L680), and in `library.bzl` `bun_library`'s
  "A directory in `data` fails analysis." (L109): each says that a directory a rule produced is
  copied with its files, which the load guard admits, and that a checked-in source directory is not
  supported, its files being passed with `glob(["<dir>/**"])`
- [X] T032 [US1] Green: `bazel test //bun/tests/build:oracle_test //bun/tests/build:consumers_test
  //bun/tests/build:dir_data_test //bun/tests/build:build_test //bun/tests/build:driver_test
  //bun/tests:copy_tree //bun/tests/integration:build_failures_test`, then `bazel test
  //bun/tests/build:consumers_test --noenable_runfiles`, `bazel run
  //bun/tests/build/fixtures/basic:serve` (prints `basic: hello world 4`) and `bazel test //...`
  (the tests of features 001–007 pass unchanged except T023's FR-008 cases, FR-050); `oracle_test`
  covers T026's and T027's rows, which turn green here; record each; commit as
  `feat: add bun_build for bundles of declared files (US1)`

**Checkpoint**: US1 works alone: a bundle built in either mode, equal to the oracle, consumed by
`bun_binary` and `bun_test`.

---

## Phase 5: User Story 2 - Choose Bun's bundling options (Priority: P1)

**Goal**: every option of FR-010–FR-018 as an attribute passed only when set; file mode declares the
map for `linked` and `external`; every file Bun writes in directory mode is in the directory.

**Independent Test**: quickstart V1 for every fixture group of data-model.md "Fixtures"; V2's
`external` and map cases; V3's US2 cases.

### Tests for User Story 2 (write first, see them fail) ⚠️

- [X] T033 [P] [US2] `bun/tests/build/fixtures/formats/`: one `main.ts` (imports `bundle-esm`,
  `bundle-cjs` and a local module) and nine file-mode targets `<target>_<format>` for `target` in
  `browser`, `bun`, `node` and `format` in `esm`, `cjs`, `iife` (FR-010, US2-1)
- [X] T034 [P] [US2] `bun/tests/build/fixtures/minify/`: one `main.ts` with long names, a temporary
  and a dead branch; file-mode targets `plain`, `minify`, `whitespace`, `syntax`, `identifiers`,
  `whitespace_syntax`, `whitespace_identifiers`, `syntax_identifiers`,
  `whitespace_syntax_identifiers` (FR-011, US2-2)
- [X] T035 [P] [US2] `bun/tests/build/fixtures/sourcemap/`: `main.ts` importing `./sub/b.ts`;
  file-mode targets `file_none`, `file_linked`, `file_external`, `file_inline` and
  `file_linked_public` (`sourcemap = "linked"`, `public_path = "https://cdn.example/"`), the
  `linked` and `external` ones declaring `<name>.js.map`; directory-mode targets `dir_none`,
  `dir_linked`, `dir_external`, `dir_inline` and `dir_linked_public` (`output_dir = True`) (FR-012,
  FR-017, US2-3; research R5, G2)
- [X] T036 [P] [US2] `bun/tests/build/fixtures/splitting/`: `a.ts` and `b.ts` sharing `shared.ts`,
  `a.ts` importing `./lazy.ts` dynamically; target `split` with `entry_points` both and `splitting =
  True` (FR-013, US2-4); and in `bun/tests/build/fixtures/mode/BUILD.bazel` the target
  `entry_splitting` (`entry_point = "main.ts"`, `splitting = True`), a directory (research R5)
- [X] T037 [P] [US2] Add to `bun/tests/build/fixtures/assets/`, which T020 created with `css_file`
  (US2-5; research E13, E25, E45, E53): directory mode `assets_dir` (`output_dir = True`; the entry
  imports `style.css`, a valid `logo.png` and `notes.txt` with `loader = {".txt": "file"}`),
  `native_bun` and `native_node` (`output_dir = True`, `target` `bun` and `node`; the entry imports
  `mod.wasm` and requires `addon.node`, a few arbitrary bytes each, never loaded); file mode
  `css_file_linked` (`css_file`'s entry with `output_css = True` and `sourcemap = "linked"`; outputs
  `css_file_linked.js`, `css_file_linked.css` and `css_file_linked.js.map`)
- [X] T038 [P] [US2] `bun/tests/build/fixtures/external/`: `main.ts` importing `bundle-esm` and
  `bundle-cjs` and printing `external: hello world 4`; file-mode targets `external_exact`
  (`external = ["bundle-cjs"]`), `external_wildcard` (`external = ["bundle-*"]`),
  `packages_external` (`packages = "external"`) and `packages_bundle` (`packages = "bundle"`)
  (FR-014, US2-6); `bun_binary` targets `run_external` (`entry_point = ":packages_external"`, `deps`
  the hub's `bundle-esm` and `bundle-cjs`) and `run_external_nodeps` (no `deps`)
- [X] T039 [P] [US2] `bun/tests/build/fixtures/define/` (FR-015, US2-7; spec Edge Cases):
  directory-mode targets with `entry_points = ["main.ts", "other.ts"]`: `define_a` and `define_b`
  with `define = {"A": "\"x\"", "nested.flag": "true"}` written in opposite key orders, `loader_a`
  and `loader_b` with `loader = {".data": "text", ".cfg": "json"}` in opposite orders (the entries
  import `x.data` and `y.cfg`), and `define_not_json` with `define = {"A": "not json", "B":
  "foo.bar"}` (E24: inlined as a string and as an expression)
- [X] T040 [P] [US2] `bun/tests/build/fixtures/naming/` (FR-016, FR-017, US2-8; research E16, E61):
  directory-mode target `templates` with `entry_points` in two directories, `splitting = True`, an
  imported PNG, `entry_naming = "[dir]/e-[name]-[hash].[ext]"`, `chunk_naming =
  "c-[name]-[hash].[ext]"`, `asset_naming = "a/[name]-[hash].[ext]"` and `public_path =
  "https://cdn.example/"`
- [X] T041 [P] [US2] `bun/tests/build/fixtures/loaders/` (FR-015, FR-041; research R6, E28, E40,
  E41, E43), each target importing a non-empty file in the usage bun.com/docs/bundler/loaders
  documents: by default extension in file mode `loader_js` (`data.mjs`), `loader_jsx`, `loader_ts`,
  `loader_tsx` (`jsx` and `tsx` with `packages = "external"`, E27), `loader_json`, `loader_jsonc`
  (`.jsonc` holding a comment and a trailing comma), `loader_toml`, `loader_yaml`, `loader_xml`,
  `loader_text` (`.txt`), `loader_json5` (`.json5` holding a comment, a single-quoted string, a
  hexadecimal number and trailing commas), `loader_md` (`.md`) and `loader_markdown`
  (`.markdown`); by default extension in directory mode (`output_dir = True`) `loader_css`,
  `loader_file` (a valid `.png`), `loader_napi` (`addon.node`, `target = "bun"`) and `loader_html`
  (`page.html` holding a module `<script>`, `target = "bun"`); `loader_sqlite` (`target = "bun"`,
  `import db from "./my.db" with { type: "sqlite" }`, file mode: the import kept, the database not an
  output) and `loader_sqlite_embed` (`target = "bun"`, `with { type: "sqlite", embed: "true" }`,
  directory mode: a hashed copy of the database), `my.db` an 8,192-byte database holding one table
  with the row `sqlite-row`, written once with `$B` and `bun:sqlite` and checked in; mapped
  extensions `mapped_<loader>` with `loader = {".x<loader>": "<loader>"}` for `js`, `jsx`, `ts`,
  `tsx`, `json`, `toml`, `yaml`, `xml`, `text` (file mode) and `css`, `file`, `napi`, `html`
  (directory mode), and none for `jsonc`, `sqlite`, `.json5`, `.md` and `.markdown` (research R6)
- [X] T042 [P] [US2] `bun/tests/build/fixtures/env/` (FR-018; research R8, R15, LD-2): `main.ts`
  reading `process.env.PUBLIC_A`, `PUBLIC_B`, `PUBLIC_URL` and `OTHER`; `env = {"PUBLIC_A":
  <a value holding ", a newline and é>, "PUBLIC_B": "b", "PUBLIC_URL": "https://api.example",
  "PUBLIC_UNUSED": "u", "OTHER": "o"}` (`PUBLIC_UNUSED` read by no source); file-mode targets
  `env_inline`, `env_prefix` (`PUBLIC_*`), `env_disable` and `env_unset`; and for FR-018's cache key
  `url_a` and `url_b`, directory-mode targets (`entry_points = ["main.ts"]`, so that their requests'
  `arguments` hold no target name), `env_mode = "PUBLIC_*"`, the same `env` but for the value of
  `PUBLIC_URL`
- [X] T043 [US2] After T033–T042: add their rows (and `mode:entry_splitting`) to
  `bun/tests/build/fixtures.ts` and their targets to `oracle_test`'s `data` in
  `bun/tests/build/BUILD.bazel`; the `env` rows give the oracle Bun's own `--env=<mode>` (nothing
  for `env_unset`) and an environment holding exactly the declared variables that mode selects,
  never the rule's `--define=process.env.…` (research R15, LD-2); the file-mode rows compare
  `<name>.js` and, where declared, `<name>.js.map` and `<name>.css`. Add to
  `bun/tests/build/oracle.test.ts` an assertion that the entry bundle of `naming:templates` whose
  entry imports the PNG holds `"https://cdn.example/a/logo-<hash>.png"`, the asset's path in the
  directory with the public path before it, and its chunk imports `"https://cdn.example/c-…"`
  (research E16, E61). Add to `bun/tests/build/consumers.test.ts` and `consumers_test`'s `data`:
  `//bun/tests/build/fixtures/sourcemap:file_linked`, whose `file_linked.js.map` the test reads
  beside `file_linked.js` relative to `import.meta.dir`, its `sources` the relative paths the oracle
  writes (data-model.md `sourcemap` row); `run_external`, printing `external: hello world 4`; and
  `run_external_nodeps`, exiting non-zero with an error naming `bundle-esm` (contract "Documentation
  obligations"). Run `oracle_test` and `consumers_test`; record red (unknown attributes)
- [X] T044 [P] [US2] Add to `bun/tests/build/build_test.bzl` and `bun/tests/build/cases/`
  (FR-015, FR-016, FR-018; research R6–R8): in file mode each of `entry_naming`, `chunk_naming`
  and `asset_naming` fails naming the attribute and saying that directory mode accepts it; in
  directory mode each template `/x/[name].[ext]`, `C:/x/[name].[ext]` and `../[name].[ext]` fails
  naming the attribute and the value; a `define` key holding `=`; a `loader` key `txt` and one
  `.t:x`; each `loader` value `dataurl`, `binary`, `base64`, `copy` and `empty` fails naming
  `loader`, the value and `bun.com/docs/bundler/esbuild`, and `sh` naming
  `bun.com/docs/bundler/loaders`; an `env` name `1A`; `env_mode = "everything"`; `env_mode = "*"`
  fails saying to use `env_mode = "inline"`; a `define` key `process.env.PUBLIC_A` with `env =
  {"PUBLIC_A": "x"}` and `env_mode = "PUBLIC_*"` fails naming `define`, `env` and the key, and with
  `env_mode = "disable"` is accepted; `entry_point` with `splitting = True` gives one directory, and
  with `output_css = True` too fails naming `output_css` and saying that the directory holds the CSS
  bundle (research R5, E55; fourteenth analysis, finding C1); the requests of `define:define_a` and
  `define:define_b`, and of `loader_a` and `loader_b`, have equal `arguments` (the write action's
  `content`, research B16; US2-7); those of `env:url_a` and `env:url_b` differ in exactly
  `--define=process.env.PUBLIC_URL=<JSON>` (FR-018); a `bun_binary` whose `entry_point` is
  `//bun/tests/build/fixtures/sourcemap:file_linked` (two files) fails with `_check_entry_point`'s
  message. Record red
- [X] T045 [P] [US2] Add the package `bun/tests/integration/workspaces/build_failures/opts/`, apart
  from `app/`, so that its load error before T046 leaves T028's checks of `app/` green (thirteenth
  analysis, finding I3), and add `.../build_failures/opts` to `--deleted_packages` in `.bazelrc`;
  add to `opts/` and to `bun/tests/integration/build_failures.test.ts` (US2-5, US2-9; research R5,
  E14, E15, E16, E24, E25, E41, E53, E58; data-model.md `failures` row), each target `manual` and
  each setting an attribute of US2 (T028 has the file-mode targets that need none): file-mode
  targets for which the driver fails, naming the target and each file Bun wrote beyond the declared
  ones: `html_bun` and `html_node` (import `page.html` with a module script, `target` `bun` and
  `node`; name `<name>.html` and `page-<hash>.js` and say directory mode), `txt_file` (`.txt` mapped
  to `file`), `node_bun` and `node_node` (require `addon.node`, `target` `bun` and `node`) and
  `db_embed_bun` (`my.db` `with { type: "sqlite", embed: "true" }`, `target = "bun"`), each naming
  the file and directory mode; file-mode targets for which Bun fails first, with the driver's "bun
  build failed" line: `html_browser` (Bun's `No matching export in "<file>" for import "default"`),
  `node_browser` (`Loading .node files won't work in the browser`) and `db_embed_browser` and
  `db_embed_node` (`To use the "sqlite" loader, set target to "bun"`); and `collision`
  (`entry_points = ["a/index.ts", "b/index.ts"]`, `entry_naming = "[name].[ext]"`, Bun's error with
  its note to add `[hash]`, E15), `bad_loader` (`loader = {".png": "nope"}`, Bun's `invalid loader
  "nope"`), `split_cjs` and `split_iife` (`entry_points` two, `splitting = True`, `format` `cjs` and
  `iife`, Bun's `Code splitting is currently only supported when format is set to "esm"`) and
  `bad_define` (`define = {"A": "{"}`, Bun's `Expected "}" but found end of file`). Add the package
  `.../build_failures/values/`, apart from `app/` and `opts/`, and add it to `--deleted_packages`: a
  value outside an attribute's `values` puts the whole package in error when Bazel loads it, before
  analysis, so that no other target can share it and no `build_test` case can hold it (research R6,
  R15, E69; eighteenth analysis follow-up). It holds `main.ts` and only the `manual` targets
  `bad_target`, `bad_format`, `bad_sourcemap` and `bad_packages`, each with `entry_point =
  "main.ts"` and one of `target`, `format`, `sourcemap` and `packages` set to `"bogus"`;
  `build_failures.test.ts` builds each, expecting a failed build whose output holds Bazel's line
  `//values:<name>: invalid value in '<attribute>' attribute: has to be one of <values> instead of
  'bogus'`, `<values>` being data-model.md's list for the attribute in its order, each value in `'`
  and joined as Bazel joins them (`'browser', 'bun', 'node', or ''` for `target`; research B30,
  E69), written from data-model.md, never read from `build.bzl`, and no "bun build failed" line,
  since no action runs. Record red: the unknown-attribute load error in `opts/BUILD.bazel` and in
  `values/BUILD.bazel`, while T028's checks of `app/` still pass

### Implementation for User Story 2

- [X] T046 [US2] In `bun/private/build.bzl` add the attributes and flags of data-model.md
  "`bun_build` attributes" (`target`, `format`, `minify`, `minify_whitespace`, `minify_syntax`,
  `minify_identifiers`, `sourcemap`, `splitting`, `external` sorted and de-duplicated, `packages`,
  `define` and `loader` sorted by key, `entry_naming`, `chunk_naming`, `asset_naming`,
  `public_path`), each passed only when set; `target`, `format`, `sourcemap` and `packages` as
  `attr.string` with data-model.md's `values`, in its order (research R6; green for T045's
  `values/`); `splitting = True` gives directory mode; in file mode `sourcemap` `linked` and
  `external` declare `<name>.js.map`, added to `outputs`; the naming templates fail in file mode;
  R7's path checks on the templates; R6's checks on `define` and `loader` keys and the six rejected
  `loader` values with their bun.com pages, as T044 states
- [X] T047 [US2] In `bun/private/build.bzl` add `env` (`string_dict`, as `env` of `bun_binary` and
  `bun_test`) and `env_mode` (research R8): an `env` name that is not a JavaScript identifier and an
  `env_mode` other than `inline`, `<PREFIX>*` (non-empty prefix) and `disable` fail analysis, and
  `env_mode = "*"` fails saying to use `env_mode = "inline"`; the names `env_mode` selects (all for
  `inline`, those starting with the prefix for `<PREFIX>*`, none for `disable` or unset) become
  `--define=process.env.<NAME>=<json.encode(value)>`, sorted by name; `--env` is never passed; a
  `define` key `process.env.<NAME>` for a selected name fails analysis naming `define`, `env` and the
  key
- [X] T048 [US2] Green: `bazel test //bun/tests/build:oracle_test //bun/tests/build:build_test
  //bun/tests/build:consumers_test //bun/tests/integration:build_failures_test`, and `bazel run
  //bun/tests/build/fixtures/external:run_external`; record each; commit as
  `feat: add the bundling options of bun_build (US2)`

**Checkpoint**: US1 and US2 work; every documented value of every option equals the oracle.

---

## Phase 6: User Story 3 - Bundling is hermetic and needs no network (Priority: P1)

**Goal**: outputs depend only on what the target declares; undeclared configuration files and the
invoking environment change nothing; no action needs the network (FR-006, FR-007, FR-018,
FR-020–FR-022).

**Independent Test**: quickstart V6, V7 (its Linux commands locally, both legs in CI, T079), V8.

### Tests for User Story 3 (write first, see them fail) ⚠️

T027, this story's test that declared configuration files take effect, runs among US1's tests,
before the rule exists.

- [X] T049 [US3] Inner workspace `bun/tests/integration/workspaces/build_hermetic/` (`MODULE.bazel`
  as `stale_link`'s; `package.json` and its Bun-written `bun.lock` as T028's): in the root and in
  the package `app/`, an undeclared `.env` (`LEAK=dotenv`, `NODE_ENV=production`) and `bunfig.toml`
  (`[define]` `LEAKED = "\"bunfig\""`; no `preload`, which `bun build` does not use, E6); in the
  root an undeclared `tsconfig.json` (`"jsx": "react-jsx"`, `"jsxImportSource": "leak"`) and
  `package.json` additions (`"type": "commonjs"`, `"sideEffects": false`); `app/main.tsx` reading
  `process.env.PATH`, `HOME`, `USERPROFILE`, `SYSTEMROOT`, `TMP`, `TEMP`, `SHELL_ONLY_VAR`,
  `NODE_ENV`, `LEAK` and `LEAKED`, using JSX, and importing `./side.ts` (declared, `console.log`
  only) for its side effect (E26); in `app/BUILD.bazel` file-mode `bun_build` targets `env_inline`,
  `env_shell`, `env_disable` and `env_unset` for `env_mode` `inline`, `SHELL_*`, `disable` and
  unset, each with `packages = "external"` (E27), and `declared_config` (`env_mode` unset, `packages
  = "external"`), whose `srcs` declare the root `bunfig.toml` and `.env`
  (`exports_files(["bunfig.toml", ".env"])` in the root `BUILD.bazel`), which land in Bun's working
  directory `S/root` (FR-020). In the root package the `manual` probe (research R15): `probe.bzl`
  with a rule `shell_env_probe` whose one action, `ctx.actions.run` with `use_default_shell_env =
  True` (research B1), runs its `tool` attribute (`cfg = "exec"`) with `arguments = [args]`, where
  `args = ctx.actions.args()` gets the path of its output `<name>.txt` with one `args.add`
  (constitution VI); `bun_binary(name = "write_env", entry_point = "write_env.ts")`, which writes
  `process.env.SHELL_ONLY_VAR` (nothing when it is unset) to that path; and `shell_env_probe(name =
  "shell_env", tool = ":write_env")`, both `manual`. No `bun_compile` target in `app/`: T064 adds
  them in their own package `cli/`. Add `.../build_hermetic` and `.../build_hermetic/app` to
  `--deleted_packages` in `.bazelrc`. `probe.bzl` is the first `.bzl` file of an inner workspace:
  after `bazel run //:gazelle`, check its output, and if it adds to `build_hermetic/BUILD.bazel` a
  `bzl_library` that loads `@bazel_lib//:bzl_library.bzl` (the root `BUILD.bazel` L5 maps
  `bzl_library` to it, and the inner `MODULE.bazel`, as `stale_link`'s, declares no `bazel_lib`),
  remove it and add `# gazelle:exclude probe.bzl` to that `BUILD.bazel`
- [X] T050 [US3] `bun/tests/integration/build_hermetic.test.ts` and its `bun_test` in
  `bun/tests/integration/BUILD.bazel` (pattern of `stale_link_test`), building by name
  `//app:env_inline`, `//app:env_shell`, `//app:env_disable`, `//app:env_unset` and
  `//app:declared_config`, never `//...`. In `bun/tests/integration/support/inner.ts` add to
  `Inner.run` (L213) an optional per-run `env`, merged over the session's environment for that run
  only (the session drops every `RULES_BUN_*` name, L179–L183; FR-050 allows this addition). First
  the red records (FR-043; research E6–E10, E26, E27, E31): the pinned Bun's `bun build
  --packages=external` with each undeclared file in turn differs from the same run without it (for
  the root `package.json`, the same run with that file without its `type` and `sideEffects`
  additions), each run where Bun reads the file: the root's `tsconfig.json` and `package.json`, and
  the root's `.env` and `bunfig.toml`, in the run of `app/main.tsx` from the workspace root;
  `app/.env` and `app/bunfig.toml` in the run of `main.tsx` from `app/`; every run for a `.env`
  passes `--env=inline` (E31), so `LEAK` shows as `"dotenv"` and `NODE_ENV` as `"production"`; and
  the environment: the run from the root of the copy without the undeclared files, with
  `SHELL_ONLY_VAR=shell` and `NODE_ENV=production` in Bun's environment, writes `"shell"` for
  `process.env.SHELL_ONLY_VAR` with `--env=SHELL_*` and `"production"` for `NODE_ENV` without
  `--env` (E8), where the run without them does not. Then the checks. Every inner build writes
  `--execution_log_json_file`, read with `parseStream` of
  `bun/tests/integration/disk_cache_check.ts`, the test reading each spawn's `mnemonic`,
  `targetLabel`, `runner` and `cacheHit` itself, so that file does not change (T077). The five
  targets are built in two legs, with the default strategy and with `--spawn_strategy=local`, each
  leg starting with `Inner.run(["clean"])`, as `bins.test.ts` L225 runs it, and each leg's outputs
  read before the next leg's clean: Bazel's action key does not hold the strategy, so without the
  clean the second leg is an action-cache hit that runs no spawn, and no `--disk_cache` reaches the
  inner build (the harness passes none, `inner.ts` L168–L173, and the workspace holds no
  `.bazelrc`), since after a clean a disk cache answers the spawn (research E68, B28; seventeenth
  analysis, finding U1). Each leg's log holds a `BunBuild` spawn of each of the five targets with
  `cacheHit` `false`, its `runner` `local` in the local leg and, on Linux and macOS,
  `linux-sandbox`, `processwrapper-sandbox` or `darwin-sandbox` in the default leg (on Windows that
  runner is printed, not checked); in each leg the four `env_*` targets equal the build of a copy of
  the workspace without the undeclared files (the root `package.json` without its additions). A
  first and a second build, with no clean between them, both pass `--action_env=SHELL_ONLY_VAR` and
  set `SHELL_ONLY_VAR` through `Inner.run`'s per-run `env` to two distinct values found in no input,
  both build `//:shell_env`, and the second executes no `BunBuild` spawn and gives identical
  outputs, counted only after the probe's output holds the first value after the first build and the
  second after the second, with a probe spawn in the second build's log. Every inner build passes
  `--action_env=TMP=<marker>` and `--action_env=TEMP=<marker>`, and on Linux and macOS
  `--action_env=SYSTEMROOT=<marker>`, `<marker>` a fresh, existing directory under the test's
  `TEST_TMPDIR` whose ancestors hold none of `node_modules`, `package.json`, `tsconfig.json` and
  `jsconfig.json` (the test checks this first; research R3). For every `env_mode` value, each of
  `process.env.PATH`, `HOME`, `USERPROFILE`, `SYSTEMROOT`, `TMP`, `TEMP` and `SHELL_ONLY_VAR` stays
  a `process.env` read in the bundle, and no output of the five targets holds the shell's or the
  action's values of those variables, `<marker>`, `dotenv` or `bunfig` (US3-1–US3-4, FR-018,
  SC-005). Declared `bunfig.toml` and `.env` (FR-020): red row first, the pinned Bun's `bun build
  --packages=external --env=inline` of `app/main.tsx` in a copy holding only `declared_config`'s
  declared files, run from that copy's root without `--config=` and `--no-env-file`, writes
  `"bunfig"`, `"dotenv"` and `"production"`; then `declared_config`'s bundle holds none of them and
  keeps `process.env.NODE_ENV` at `"development"`. Record the red rows, then the result
- [X] T051 [P] [US3] Add to `bun/tests/build/driver.test.ts` (`driver_test`, T025) the US3 checks
  (research R4, R9, R14): `checkAncestors` fails naming the path for each of `node_modules`,
  `package.json`, `tsconfig.json` and `jsconfig.json` placed in an ancestor of a temporary `S`, and
  passes without them; `checkAbsolutePaths` fails naming the first output holding `S`'s path in `/`
  form, and, called with `win32` and a Windows-form `S` (`C:\…`), also in single-`\` form and with
  each `\` doubled, as a JavaScript string literal writes it, these cases running on every OS so
  their red and green are recorded on Linux; `checkCache` fails naming the cache directory when it
  holds a file; and `runBun(request, S, process.platform)` (conventions), called on a temporary `S`
  the test lays out, whose `cache/` holds a file and whose `root/` holds an entry `bad.ts` with a
  syntax error (`export const = ;`), for a file-mode request building it whose `config` is an empty
  file of the test, throws an `Error` whose message holds the cache error naming `S/cache` first,
  then Bun's diagnostic naming `bad.ts`, then the driver's "bun build failed" line (research E65:
  the pinned Bun exits 1 for that entry and leaves the cache's file in place). Record red:
  `checkCache` is not exported, and `runBun`, which T030 exports, has no cache check before T056
- [X] T052 [P] [US3] Add to `bun/tests/integration/workspaces/build_failures/app/` and
  `bun/tests/integration/build_failures.test.ts`: `dirname` (a source reading `__dirname`: the
  driver's LD-1 error naming the output file) and `xsqlite` (`my.xsqlite` mapped with `loader =
  {".xsqlite": "sqlite"}`, `target = "bun"`: Bun writes the source's absolute path into the bundle,
  so the driver's LD-1 error names the bundle, E41); record red. Add to T028's `undeclared_package`
  check the assertion that its output holds no install-cache error beside Bun's module-not-found
  error; record it green on its first run with its reason, FR-040's third exception (research R15):
  `bun build` does not install (E12), so no cache error can appear before T056 adds the check, whose
  own red is T051's `driver_test` case
- [X] T053 [US3] `bun/tests/integration/build_reproducible.test.ts` and its `bun_test` in
  `bun/tests/integration/BUILD.bazel` (quickstart V8): build every target of `build_hermetic` but
  the `manual` probe under two `--output_base`s and compare the outputs byte for byte, checking that
  none holds either output base or the inner workspace's path (US3-6, FR-007); then with one
  `--disk_cache`, `bazel clean` and rebuild: every `BunBuild` spawn is a cache hit (SC-003). Record
  its first run green with its reason, FR-040's first exception (research R15): the targets need
  US2's `packages` and `env_mode`, T030's private directory already gives FR-007, and T029's action,
  which carries no `execution_requirements` and is keyed by its inputs and the request, already
  gives SC-003's cache hits (fourteenth analysis, finding I3); a failure is a defect of T029's or
  T030's design: record it as the red and fix it

### Implementation for User Story 3

- [X] T054 [US3] In `bun/private/build_driver.js` add `checkAncestors` (research R4, G1), run
  before copying: walk from `S`'s parent to the file-system root and fail naming the first path
  where `node_modules`, `package.json`, `tsconfig.json` or `jsconfig.json` exists
- [X] T055 [US3] In `bun/private/build_driver.js` add `checkAbsolutePaths` (research R9, LD-1),
  with the platform as a parameter, which the driver passes as `process.platform`: search every
  output's bytes for `S`'s absolute path (the canonical one and, where it differs, the one
  `mkdtempSync` returned) in `/` form and, for `win32`, with single `\` and with doubled `\`, and fail
  naming the first output file that holds one; run it after `runBun` returns and the file-mode
  check, before the copy
- [X] T056 [US3] In `bun/private/build_driver.js` add `checkCache` (research R14) and call it in
  `runBun` as soon as Bun exits, whatever its status: when `S/cache` is not empty, its error naming
  `S/cache` comes first in the message `runBun` throws, before Bun's captured output and, on a
  non-zero exit, the "bun build failed" line, and `S` is removed after it (data-model.md check
  order); green for T051's `checkCache` and `runBun` cases
- [X] T057 [US3] In `.github/workflows/ci.yaml` change the `network-denied` job (L89–L107; FR-022,
  SC-004; research R14, G3, E46, E47): matrix `os: [ubuntu-latest, macos-latest]` × `folder: [".",
  "e2e/smoke"]`, `runs-on: ${{ matrix.os }}`; the test patterns as a matrix value (`include`):
  `ubuntu-latest` keeps `//...` in both folders, `macos-latest` runs in the root
  `//bun/tests/build/... //bun/tests/canary/build/... //bun/tests:copy_tree
  //bun/tests/integration:build_failures_test //bun/tests/integration:build_hermetic_test
  //bun/tests/integration:build_reproducible_test` and in `e2e/smoke` `//bundle/...`; the strategy
  as a matrix value, `linux-sandbox` on Linux and `darwin-sandbox` on macOS; the test step `bazel
  test <patterns> --nosandbox_default_allow_network --spawn_strategy=<strategy>
  --strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local`; on the
  Linux leg only, after `setup-bazel` and before `bazel fetch`, the AppArmor step of research R14
  (print `kernel.apparmor_restrict_unprivileged_userns`, write
  `/etc/apparmor.d/bazel-linux-sandbox` for `$(bazel info install_base)/linux-sandbox` with
  `flags=(unconfined)` and `userns,`, `sudo apparmor_parser -r`, `bazel shutdown`), verbatim. The
  other tests of features 001–007 are not added to the macOS leg (AGENTS.md)
- [X] T058 [US3] Green: `bazel test //bun/tests/build:oracle_test //bun/tests/build:driver_test
  //bun/tests/integration:build_hermetic_test //bun/tests/integration:build_reproducible_test
  //bun/tests/integration:build_failures_test`; then on this Linux host, in the root, quickstart
  V7's Linux command over `//bun/tests/build/... //bun/tests/canary/build/... //bun/tests:copy_tree
  //bun/tests/integration:build_failures_test //bun/tests/integration:build_hermetic_test
  //bun/tests/integration:build_reproducible_test` with `--spawn_strategy=linux-sandbox` and the
  three `--strategy` flags (E46 ran on this host; if Bazel reports that `linux-sandbox` is not
  supported here, record that and leave the evidence to T079); record each; commit as
  `feat: make bun_build hermetic and offline (US3)`

**Checkpoint**: US1–US3 (the P1 stories) are complete, pending FR-022's CI evidence (T079).

---

## Phase 7: User Story 4 - Standalone executables with `--compile` (Priority: P2)

**Goal**: `bun_compile` builds one executable, its only output, for the Bazel target platform from
that platform's pinned Bun, offline, for each of the seven pinned platforms (FR-030–FR-035).

**Independent Test**: quickstart V4.

### Tests for User Story 4 (write first, see them fail) ⚠️

- [X] T059 [US4] The `compile` fixture group `bun/tests/build/fixtures/compile/` (data-model.md
  `compile` row; research R10, R15, E66; plan.md's disk budget): two `bun_compile` targets that set
  every attribute between them, each printed line depending on one attribute, since every executable
  embeds the Bun runtime and each value's flag is checked in the build request instead (T063), and
  `bun_library(name = "tree_lib", data = ["//bun/tests/build/fixtures/multi:multi_dir"])`. `hello`
  (`entry_point = "hello.ts"`, `srcs = ["lazy.ts", "thrower.ts", "README.md", "logo.png", "my.db",
  "//bun/tests/build/fixtures/multi:multi_dir"]`, `deps =
  ["//bun/tests/build/fixtures:node_modules/bundle-esm"]`, `splitting = True`, `sourcemap =
  "linked"`, `minify_whitespace = True`, `minify_syntax = True`, `minify_identifiers = True`,
  `loader = {".md": "text"}`, `asset_naming = "[name].[ext]"`, `exec_argv = ["--smol",
  "--user-agent=MyBot"]`, `define = {"DEFINED": "\"defined\""}`, the autoload settings unset):
  `hello.ts` imports `bundle-esm`, `./README.md`, `./logo.png` (a PNG signature and ten bytes),
  `./my.db` `with { type: "sqlite", embed: "true" }` (a copy of T041's `my.db`) and
  `../multi/multi_dir/x/main.js`, a file of a produced directory (FR-008); prints, one per line, its
  arguments without `--exit=<n>` joined with `,`, `process.env.FROM_DOTENV`, `globalThis.PRELOADED`,
  `JSON.stringify(process.execArgv)`, `DEFINED`, the Markdown, the PNG's path, the database's row,
  what `main.js` exports and `bundle-esm`'s `PREFIX`; then imports `./lazy.ts` dynamically
  (exporting `two = 2` and a function calling `thrower` of `./thrower.ts`, which throws an `Error`),
  prints `two` and the error's stack, and exits with the code `--exit=<n>` gives. The three
  minification flags print no line of their own: `compile:oracle_test` shows them (T061), and with
  `minify_identifiers` the stack still names `thrower.ts` through the embedded map while its
  function names are shortened (research E67; sixteenth analysis, finding H1). `hello_off`
  (`entry_point = "hello_off.ts"`, `srcs = ["side.ts", "thrower.ts", "lib/util.ts", "tsconfig.json",
  "package.json", "c.json5", "doc.md", "notes.markdown"]`, `deps = [":tree_lib"]`, `minify = True`,
  `sourcemap = "inline"`, `autoload_dotenv = False`, `autoload_bunfig = False`, `autoload_tsconfig =
  True`, `autoload_package_json = True`, `jit_policy = "8"`): `tsconfig.json` with
  `compilerOptions.paths` `{"@lib/*": ["./lib/*"]}` and `package.json` `{"type": "commonjs"}` lie in
  the group's directory, declared by `hello_off` alone, for FR-021's declared configuration files at
  build time (research E60, E66); `hello_off.ts` imports `./side.ts` (it only prints `side`, so that
  the declared `package.json` wraps it in `__commonJS`, E26), `thrower`, `@lib/util` (`lib/util.ts`
  exporting a string), `./c.json5`, `./doc.md`, `./notes.markdown` and
  `../multi/multi_dir/x/main.js`, and prints `process.env.FROM_DOTENV`, `globalThis.PRELOADED`, the
  three imports (the object with `JSON.stringify`), the `@lib/util` value, what `main.js` exports
  and the stack of the error `thrower` throws. The group has no other target. `hello` carries `tags
  = ["no-cache"]`: bazel.build propagates a target's tags to its actions' execution requirements,
  and `no-cache` keeps an action's result out of the local and remote caches, the disk cache among
  them, while Skyframe and the persistent action cache are not affected (research B2, B7), so the CI
  jobs' disk caches do not hold its cross-compiled executables (T060), which no test copies, each
  rebuilding in about 0.3 seconds (research E65, E66); `hello_off` carries no tag, since
  `run_test`'s copy (T062) puts its bytes in the disk cache whatever its tags (research B26)
- [X] T060 [US4] After T059, the digests the compile oracle compares instead of the executables
  (plan.md's disk budget; research R15): `bun/tests/build/compile/sha256.js`, exporting
  `sha256(path)`, the SHA-256 of a file as lowercase hex, read as a stream into `Bun.CryptoHasher`,
  as `bun/private/check_integrity.js` digests an archive, and, run as a program (`if
  (import.meta.main)`), `sha256.js <file> <digest file>` writing that digest and a newline;
  `bun_library(name = "sha256", srcs = ["sha256.js"])`; `bun/tests/build/compile/digests.bzl` with
  `sha256_action(ctx, src, out)`, one `ctx.actions.run` built as `npm_replacement_check` builds its
  action (`bun/private/npm_package.bzl` L42–L56; constitution III, VI): `executable` the execution
  toolchain's Bun (`ctx.toolchains[Label("//bun/toolchain:execution_type")].buninfo`), `arguments =
  [args]` with one `args.add` each for `"--config=" +` the path of
  `//bun/private:isolated_bunfig.toml`, `"--no-env-file"`, the script, `src` and `out`, `inputs`
  `src`, the script and the bunfig, `tools = buninfo.tool_files`, `env =
  {"BUN_RUNTIME_TRANSPILER_CACHE_PATH": "0"}`, `mnemonic = "Sha256"`, an English `progress_message`,
  `toolchain` the execution type and no `execution_requirements`, so that the action is cached by
  its inputs as any action is (research B26; the digest is a function of the executable's bytes
  alone, E65, E66); and a test-only rule `sha256_digests` (`srcs`, private `_script` and `_bunfig`
  attributes, that toolchain) writing `<name>/<short path>.sha256` per file and `<name>.json` giving
  each file's short path, its `File.root.path` and its digest's rlocation path, its `DefaultInfo`
  holding the digests and the JSON, not the files; target `host_digests` over
  `//bun/tests/build/fixtures/compile:hello` and `:hello_off`. Then
  `bun/tests/build/compile/platforms.bzl` with a test-only rule `compile_for_platforms` whose 1:2+
  transition on `//command_line_option:platforms` (research B8; as rules_go's `go_cross_transition`
  sets it, P4), read through `ctx.split_attr` (B11), builds `srcs` for the seven platforms of T008,
  runs `sha256_action` on each of their files into `<name>/<platform>/<basename>.sha256`, and writes
  `<name>.json` giving, per platform, each file's short path, its `File.root.path` and its digest's
  rlocation path, its `DefaultInfo` holding the digests and the JSON, not the executables; target
  `all_platforms` over `//bun/tests/build/fixtures/compile:hello` alone in
  `bun/tests/build/compile/BUILD.bazel`, with no `target_compatible_with`: cross-compiling is what
  `bun_compile` offers on every execution platform, so `bazel test //...` builds it on the macOS and
  Windows jobs too (research R15). Run `bazel run //:gazelle` after adding the `.bzl` files
- [X] T061 [US4] After T060: `bun/tests/build/compile/oracle.test.ts` and `bun_test(name =
  "oracle_test", target_compatible_with = ["@platforms//os:linux"], data = [":all_platforms",
  ":host_digests", "@bun_linux-x64//:bun", "@bun_linux-aarch64//:bun", "@bun_linux-x64-musl//:bun",
  "@bun_linux-aarch64-musl//:bun", "@bun_darwin-x64//:bun", "@bun_darwin-aarch64//:bun",
  "@bun_windows-x64//:bun.exe", <the sources of T059's two targets>,
  "//bun/tests/build/fixtures/multi:multi_dir", "//bun/tests/build/fixtures:bun.lock",
  "//bun/tests/build/fixtures:package.json", <the T005 archives>,
  "//bun/private:isolated_bunfig.toml", "//bun/tests/build/support:bin_dir"], deps =
  ["//bun/tests/build/support:oracle_build", ":sha256"])` in `bun/tests/build/compile/BUILD.bazel`,
  whose `data` holds no executable (plan.md's disk budget): for each platform `oracleRun` with
  `hello`'s flags (data-model.md's `bun_compile` table) and `--compile --target=<data-model.md's
  table> --compile-executable-path=<that platform's pinned binary>
  --outfile=<root.path>/bun/tests/build/fixtures/compile/hello[.exe]`, `root.path` from
  `all_platforms.json`, writes an executable whose `sha256` (T060's function, the one the build
  action runs) equals the digest `all_platforms.json` names for that platform, `hello.exe` for
  `windows_x64` (FR-034, US4-2, US4-3); on the host platform, derived from `process.arch` (`x64`:
  `--target=bun-linux-x64` and `@bun_linux-x64//:bun`; `arm64`: `--target=bun-linux-arm64` and
  `@bun_linux-aarch64//:bun`; any other architecture fails the test naming it), `hello` and
  `hello_off` likewise against `host_digests.json`, each with its flags from that table (`--outfile`
  under `bin_dir`'s path); `//bun/tests/build/fixtures/multi:multi_dir` is in `oracleRun`'s `trees`
  for both; only the executable is compared (FR-041). Each oracle build runs with an empty
  `BUN_INSTALL_CACHE_DIR` of its own, and the test asserts that it stays empty, for every target of
  the seven (FR-033; research Part 6, compile test redesign: C-COMPILE builds two of them). A
  difference fails naming the fixture, the platform and both digests. After each comparison the test
  deletes that oracle run's directory, so it holds at most one oracle executable at a time. For
  `hello_off` the test also runs the oracle without the declared `tsconfig.json`, expecting a
  non-zero exit naming `@lib/util`, and without the declared `package.json`, expecting another
  digest, so that each declared file is shown to take effect, not only to match the oracle (FR-021;
  research E60, E66). Record red
- [X] T062 [US4] After T061: `bun/tests/build/compile/run.test.ts` and `bun_test(name = "run_test",
  data = ["//bun/tests/build/fixtures/compile:hello",
  "//bun/tests/build/fixtures/compile:hello_off"])` in `bun/tests/build/compile/BUILD.bazel`, on
  every OS (US4-1, US4-5–US4-8; research R10, R15, E37, E41, E43, E44, E50, E57, E63, E66), its
  `data` exactly these two executables, since `bun_test` copies each file of its `data` (plan.md's
  disk budget): each executable is spawned through `executable()` of `bun/tests/support/spawn.ts`
  from a fresh working directory holding `.env` (`FROM_DOTENV=yes`), `bunfig.toml` (a `preload` of a
  file setting `globalThis.PRELOADED`), `tsconfig.json` and `package.json`, each `{}` (research E66,
  E67), and no database (if the copy is not executable, stop and report); its rlocation path ends in
  `bun/tests/build/fixtures/compile/<name>` on Linux and macOS and in
  `bun/tests/build/fixtures/compile/<name>.exe` on Windows, where `bun_compile` names the host
  executable `<name>.exe` (FR-034) and `executable()` appends `.exe`. The test first asserts that no
  map lies beside the executable in the runfiles (`<name>.map`, and `<name>.exe.map` on Windows,
  E22; each executable its target's only output). The embedded-path prefix `P` is chosen per OS in
  `run.test.ts`: `/$bunfs/root/` on Linux and macOS, as bun.com documents it (research S2; E37,
  E44), and `B:/~BUN/root/` on Windows, which bun.com does not document (research S15) and which the
  pinned `bun.exe` writes into a Windows executable (research E63, SRC4); the first Windows CI run
  (T079) confirms it, and if Windows prints another form, record it and correct `P` test-first. Each
  expected line is checked with a message naming the attribute it shows. `hello a b --exit=3` exits
  3 and prints `a,b`; `yes` and the marker (autoload defaults, US4-5);
  `["--smol","--user-agent=MyBot"]` (`exec_argv`); `defined` (`define`); the Markdown as written
  (`loader`); `P` followed by `logo.png` (`asset_naming`); `sqlite-row` (the embedded database, from
  a directory without it); what `main.js` exports (a produced directory in `srcs`, FR-008);
  `bundle-esm`'s `PREFIX`; `2` and then a stack naming `thrower.ts` (`splitting` with `sourcemap =
  "linked"`, D2 (3)), the check naming the file and not the function, whose name
  `minify_identifiers` shortens (research E67). `hello_off` exits 0 and prints `side`; `undefined`
  twice (`autoload_dotenv` and `autoload_bunfig` off, US4-5); the `.json5` object and the HTML of
  the `.md` and `.markdown` files (default loaders); the `@lib/util` value (the declared
  `tsconfig.json`); what `main.js` exports (a `bun_library` dep's `data`, FR-008); a stack naming
  `thrower.ts` (`sourcemap = "inline"`). `autoload_tsconfig`, `autoload_package_json` and
  `jit_policy` are checked by T063's request cases and T061's oracle equality only (spec FR-031).
  Record red
- [X] T063 [P] [US4] Add to `bun/tests/build/build_test.bzl` and `bun/tests/build/cases/` (FR-030,
  FR-031, FR-032, FR-034, FR-041; research R6, R7, R10, R15, B14, B16, B27): `bun_compile` analyzed
  for `//bun/tests/platforms:no_stub` (Windows on `aarch64`) with a target toolchain registered for
  it fails with the message for a platform outside data-model.md's seven, naming the platform, not
  with `required_toolchain`'s; the toolchain is `toolchain(name = "no_stub_target_toolchain",
  target_compatible_with = ["@platforms//os:windows", "@platforms//cpu:aarch64"], toolchain =
  "//bun/tests/platforms:empty_test_toolchain", toolchain_type = "//bun/toolchain:target_type")` in
  `bun/tests/build/BUILD.bazel`, registered only by this test through
  `//command_line_option:extra_toolchains` in its `config_settings` (research B14), as
  `//bun/tests/platforms:windows_test_on_host` is registered only by the test that needs it;
  `bun_compile` analyzed for `//bun/tests/platforms:freebsd_x64` without a target toolchain fails
  with `required_toolchain`'s message naming `//bun/toolchain:target_type` and the platform; an
  `entry_point` `main.css` fails naming `entry_point`; an `entry_point` naming a `filegroup` of two
  `.ts` files fails naming `entry_point` and both files; each of the six rejected `loader` values
  fails naming the bun.com page, as for `bun_build`; an `exec_argv` element `"--user-agent=My Bot"`
  and an empty element each fail naming `exec_argv` and the element; `asset_naming`
  `/x/[name].[ext]` and `../[name].[ext]` fail naming `asset_naming`; for a Windows target platform
  (`//bun/tests/platforms:windows_x64`) the executable is `<name>.exe`, and `DefaultInfo.files` is
  the executable alone. Request cases, which take the place of an executable per option value
  (plan.md's disk budget; research Part 6, compile test redesign): each target under test is
  `manual` in `bun/tests/build/cases/`, so that `bazel test //...` never builds it, and its request
  is read from the write action's `content` as T044 reads `bun_build`'s. `compile_base`, which sets
  no option, has a request with `mode` `compile` whose `arguments` hold the rule-owned options of
  data-model.md and no other flag (P2), and `compile_defaults`, which sets the four autoload
  settings to their defaults, the same `arguments`; one target per value has `arguments` holding
  `compile_base`'s and, beyond them, exactly the flags data-model.md's "Passed as" column gives:
  `minify`, `minify_whitespace`, `minify_syntax` and `minify_identifiers` each `True`; `sourcemap`
  `none`, `inline`, `linked` and `external`; `define` with two entries (two `--define=K=V`); `loader
  = {".md": "text"}`; `asset_naming = "[name].[ext]"`; `splitting = True`; `autoload_dotenv =
  False`, `autoload_bunfig = False`, `autoload_tsconfig = True` and `autoload_package_json = True`;
  `exec_argv = ["--smol", "--user-agent=MyBot"]` (one `--compile-exec-argv=--smol
  --user-agent=MyBot`); `jit_policy = "8"`. For each of the seven platforms of T008, one test rule
  each with `//command_line_option:platforms` in its `config_settings`, as
  `bun/tests/target_toolchain_test.bzl` makes its tests, `compile_base`'s request holds `--target=`
  with data-model.md's value, its `executable_path` is that platform's pinned Bun (the labels
  written out as that file's `_EXPECTED_BUN` writes them) and its `outputs` the executable
  `compile_base`, or `compile_base.exe` for `windows_x64`. The expected flags are written from
  data-model.md, never read from `build.bzl`. Record red
- [X] T064 [P] [US4] Inner-workspace tests of `bun_compile`, written before the rule exists
  (research R15): in `bun/tests/integration/workspaces/build_hermetic/` add the package `cli/`,
  apart from `app/`, whose `load` of `bun_compile` fails only `cli/` until T067: an undeclared
  `.env` (`LEAK=dotenv`, `NODE_ENV=production`) and `bunfig.toml` (`[define]` `LEAKED =
  "\"bunfig\""`) of its own; `cli.ts` without JSX reading the variables `main.tsx` reads and
  importing `./side.ts` (declared) for its side effect; `BUILD.bazel` with one target,
  `bun_compile(name = "compiled", entry_point = "cli.ts", srcs = ["side.ts", "//:bunfig.toml",
  "//:.env"])`, the root files T049 exports (FR-020), so that one executable shows the declared root
  files and the undeclared `cli/` files and root `package.json` additions (plan.md's disk budget;
  research Part 6, compile test redesign). The root `tsconfig.json` is not among them: it sets only
  JSX, which `cli.ts` does not use, so `compiled` shows nothing about it (sixteenth analysis,
  finding L4). Add `.../build_hermetic/cli` to `--deleted_packages` in `.bazelrc`. Add to
  `build_hermetic.test.ts` first the red records (FR-043): the pinned Bun's `bun build --compile`
  with each undeclared file in turn gives other bytes than the same run without it, each run where
  Bun reads the file (the root `package.json` with its additions from the workspace root, `cli/`'s
  `.env` and `bunfig.toml` from `cli/`), with `--env=inline` for a `.env` (E31), and, for the root
  `bunfig.toml` and `.env` that `compiled` declares, the pinned Bun's `bun build --compile` of
  `cli/cli.ts` in a copy holding only its declared files, run from that copy's root without
  `--config=` and `--no-env-file` and with `--env=inline`, gives other bytes than the same run with
  the root `bunfig.toml` and `.env` empty (E60), each pair of executables deleted once compared
  (conventions, disk); then `//cli:compiled`, built in two legs of its own as T050's (each after
  `Inner.run(["clean"])`, its log holding a `BunCompile` spawn of `//cli:compiled` with `cacheHit`
  `false` and the runner T050 checks in that leg, its output read before the next clean; research
  E68), equals in each leg its build in a copy of the workspace without the undeclared files whose
  root `bunfig.toml` and `.env` are empty files, so that neither the undeclared nor the declared
  files take effect (E60), and the second build with `SHELL_ONLY_VAR` changed runs no `BunCompile`
  spawn, with T050's flags, per-run `env` and probe check; add `//cli:compiled` and its `BunCompile`
  spawn to `build_reproducible.test.ts` (T053). In
  `bun/tests/integration/workspaces/build_failures/` add the package `cli/`, apart from `app/` and
  `opts/`, with `manual` `bun_compile` targets: `phantom` (`entry_point = "main.ts"`, `deps =
  ["//:node_modules/phantom-user"]`, `main.ts` calling `phantom-user` as `app/`'s `phantom` does)
  and, for FR-003 as FR-030 requires it of `bun_compile`, the five cases of T028's `app/`, each with
  an entry of its own (thirteenth analysis, finding C1): `undeclared_sibling` (imports
  `./sibling.ts`, not in `srcs`), `parent_import` (`../outside.ts`), `root_file` (imports the
  workspace-root `root_file.ts`), `source_node_modules` (a checked-in `cli/node_modules/leak/` added
  with `git add -f`, checked with `git ls-files`) and `undeclared_package` (imports `bundle-cjs`,
  only `bundle-esm` in `deps`); and `.../build_failures/cli` in `--deleted_packages`. Add also the
  package `.../build_failures/cli_values/`, apart from `cli/` and `values/`, and add it to
  `--deleted_packages`: `main.ts` and the `manual` `bun_compile` target `bad_sourcemap`
  (`entry_point = "main.ts"`, `sourcemap = "bogus"`), which `build_failures.test.ts` builds
  expecting, as for T045's `values/`, Bazel's line for `//cli_values:bad_sourcemap` and `sourcemap`
  with data-model.md's values (research R6, E69).
  `build_failures.test.ts` builds `//cli:phantom` and expects Bun's `Could not resolve: "b"` and the
  driver's "bun build failed" line with the target's label (LD-3; research E54, E60), and builds
  each of the five twice, with the default strategy and with `--spawn_strategy=local` passed in
  `Inner.run`'s arguments, each run expecting Bun's `Could not resolve: "<import>"` and the driver's
  "bun build failed" line with the target's label. Run `bazel test
  //bun/tests/integration:build_hermetic_test //bun/tests/integration:build_reproducible_test
  //bun/tests/integration:build_failures_test` and record red: the load error naming `bun_compile`
  in each `cli/BUILD.bazel` and in `cli_values/BUILD.bazel`, for `//cli:phantom`, for each of the
  five under both strategies and for `//cli_values:bad_sourcemap`, while T050's checks of
  `build_hermetic`'s `app/`, T028's and T052's checks of `build_failures`' `app/` and T045's of its
  `opts/` and `values/` still pass
- [X] T065 [P] [US4] Compile-mode driver checks (FR-004, FR-006; research R9, R10): add to
  `bun/tests/build/driver.test.ts` cases that call `finishCompile(request, S, platform)`, the
  compile-mode completion that only T068 exports from `bun/private/build_driver.js` (conventions),
  on a `compile` request whose declared output is `app` (its execroot path under a temporary
  directory) and a temporary `S`, and assert its outcome: with no executable under `S/root` it
  throws naming the declared `app`; with `app` and `app.map` there it returns, and the declared
  output's directory then holds `app` alone, byte-identical to the one under `S/root`, the map not
  copied (FR-004); with an `app` whose bytes hold `S`'s path in `/` form between binary bytes (NUL
  bytes included) it throws naming `app`, and, called with `win32` and a Windows-form `S`, it throws
  as well for an `app` holding the path with single `\` and for one holding it with doubled `\`.
  These run on every OS. Record red: `finishCompile` is not exported before T068. The cases do not
  call `checkOutputsWritten` or `checkAbsolutePaths` directly, which T030 and T055 implement for any
  file, so those calls would pass before compile mode exists (thirteenth analysis, finding I2)

### Implementation for User Story 4

- [X] T066 [US4] In `bun/private/run.bzl` rename `_required_toolchain` (L492) to
  `required_toolchain`, callers updated and message unchanged, so `build.bzl` can load it
- [X] T067 [US4] In `bun/private/build.bzl` add `bun_compile` (`executable = True`; research R10;
  data-model.md "`bun_compile` attributes"): `entry_point` (`attr.label`, mandatory, `allow_files =
  True`; analysis fails naming `entry_point` and its files unless it is exactly one file with one of
  the eight extensions, worded as `_check_entry_point`); `srcs` and `deps` as `bun_build` (a
  produced directory among `srcs` and the `deps`' sources and data going to `trees` only, as in
  T029); `minify`, `minify_whitespace`, `minify_syntax`, `minify_identifiers`, `sourcemap` (with
  `bun_build`'s `values`; green for T064's `cli_values/`), `define`, `loader` (with `bun_build`'s
  checks), `asset_naming` (with R7's check) and `splitting`, shaped and passed as on `bun_build`;
  `autoload_dotenv` (default `True`, else `--no-compile-autoload-dotenv`), `autoload_bunfig`
  (default `True`, else `--no-compile-autoload-bunfig`), `autoload_tsconfig` (default `False`, else
  `--compile-autoload-tsconfig`), `autoload_package_json` (default `False`, else
  `--compile-autoload-package-json`); `exec_argv` (`string_list`; when not empty one
  `--compile-exec-argv=<elements joined by single spaces>`, an empty element or one holding
  whitespace failing analysis); `jit_policy` (`string`; `--compile-jit-policy=<v>`); toolchains
  `_EXECUTION_TYPE` and `config_common.toolchain_type(_TARGET_TYPE, mandatory = False)` (as
  `run.bzl` L717); `fragments = ["platform"]`; the target toolchain checked first with
  `required_toolchain` (T066), then data-model.md's table with `ctx.target_platform_has_constraint`
  (research B11) over `@platforms//os:{linux,macos,windows}`, `@platforms//cpu:{x86_64,aarch64}` and
  `//bun/platforms/libc:musl`, before any field of the toolchain is read, any other combination
  failing naming `ctx.fragments.platform.platform` (B12) and saying that the platform is not one of
  the seven `bun_compile` compiles for; the target toolchain's `bun` as an input and
  `--compile-executable-path`; output `<name>` or `<name>.exe` only, passed as
  `--outfile={outfile}`; request mode `compile` with `executable_path`; one `ctx.actions.run` as
  T029's (four `args.add`, the same inputs plus the target toolchain's `bun`, `tools`, `env`,
  `toolchain`, no `execution_requirements`) with `mnemonic = "BunCompile"`; `DefaultInfo(executable
  = …, files = depset([executable]))`, no launcher (constitution 2.3.1, VI); name the `BunCompile`
  action in the header comment of `bun/private/isolated_bunfig.toml`. Export `bun_compile` from
  `bun/defs.bzl` (a one-paragraph doc); from then on `build_hermetic`'s `cli/` loads
- [X] T068 [US4] In `bun/private/build_driver.js` handle mode `compile`: replace `{outfile}` with
  the executable's mirror path; export `finishCompile(request, S, platform)`, which runs
  `checkOutputsWritten` for the executable and `checkAbsolutePaths` on it with `platform`, then
  copies the executable alone to the declared output, ignoring any other file Bun wrote (research
  R10, B3); after `runBun` returns, its cache check passed (T056), the driver runs
  `finishCompile` with `process.platform` and then writes Bun's captured output; green for T065's
  `driver_test` cases
- [X] T069 [US4] Green: `bazel test //bun/tests/build/compile/... //bun/tests/build:build_test
  //bun/tests/build:driver_test //bun/tests/integration:build_hermetic_test
  //bun/tests/integration:build_reproducible_test //bun/tests/integration:build_failures_test`;
  `bazel run //bun/tests/build/fixtures/compile:hello -- a b` prints `a,b` on its first line, and
  `bazel run //bun/tests/build/fixtures/compile:hello -- --exit=3` exits with status 3 (US4-1);
  record each; commit as `feat: add bun_compile for standalone executables (US4)`

**Checkpoint**: executables for seven platforms and the two host fixtures equal the oracle, the two
host executables run, and each option value's flag is in the build request.

---

## Phase 8: User Story 5 - The same on Linux, macOS and Windows (Priority: P2)

**Goal**: US1–US4 with Bazel's defaults on the three OSes and the output root with a space; the
command-line limit on Windows (US5-3).

**Independent Test**: the CI run of T079: `test` (`ubuntu-latest`, `macos-latest`,
`windows-latest`), `network-denied` (Linux, macOS), `manifest-only`, `output-root-with-space`,
`windows-without-bash`, `windows-symlinks`, `mod-compare`, `coverage`, `windows-disk-cache` and
`prek` pass, and so `conclusion`, which needs every one of them.

### Tests for User Story 5 (write first, see them fail) ⚠️

- [X] T070 [US5] Command-line limit (research R13, R15): add to `bun/tests/build/driver.test.ts`
  cases for `checkCommandLine`, which takes the platform as a parameter so they run on every OS and
  their red and green are recorded on Linux: called with `win32`, an argument list whose length as
  Windows quotes it exceeds 32,767 characters fails naming the length and the limit, and one just
  under it passes whole; called with `linux` and `darwin`, the same over-long list passes. Record
  red. Add to `bun/tests/integration/workspaces/build_failures/app/` a target `long_define` with a
  `define` value of 33,000 characters, checked by `build_failures.test.ts` to fail with the driver's
  error on Windows only (the test skips it elsewhere), which the Windows CI jobs confirm (T079). Add
  to `bun/tests/build/fixtures/define/` two directory-mode targets with the group's `entry_points =
  ["main.ts", "other.ts"]` (T039): `define_30000` (`define = {"A": <a JSON string literal of 30,000
  characters>}`, compared with the oracle on every OS) and `define_33000` (the same with 33,000
  characters, `target_compatible_with = select({"@platforms//os:windows":
  ["@platforms//:incompatible"], "//conditions:default": []})`), their rows in
  `bun/tests/build/fixtures.ts`, and in `oracle_test`'s `data` `define_30000` and, through
  `select({"@platforms//os:windows": [], "//conditions:default":
  ["//bun/tests/build/fixtures/define:define_33000"]})`, `define_33000`, whose row the test skips on
  Windows; record the two rows' first run on Linux green with its reason, FR-040's second exception
  (research R15): they need US2's `define`, and T030's driver already passes the command line whole
  on Linux and macOS

### Implementation for User Story 5

- [X] T071 [US5] In `bun/private/build_driver.js` carry over `quoteWindowsArgument` and
  `commandLineLength` from `bun/private/launcher.js` (L51–L71, cited), the latter taking the
  platform as a parameter (`commandLineLength(args, platform)`, where `launcher.js` reads
  `process.platform` itself, L69); export `checkCommandLine`, which the driver calls before Bun runs
  with `process.platform`: for `win32` it fails above 32,767 characters; for every other platform it
  passes. Green for T070's `driver_test` cases on Linux; record; commit as
  `feat: check the length of Bun's command line in bun_build (US5)`
- [X] T072 [US5] In `.github/workflows/ci.yaml` add to the `test` job, for the root folder
  (`if: matrix.folder == '.'`), the step `bazel run //bun/tests/build/fixtures/compile:hello -- a b`
  beside the existing `bazel run` steps (L41–L44)

**Checkpoint**: the Windows-only checks are recorded red and green on Linux; the CI run (T079)
confirms them and names the platforms the documentation may claim.

---

## Phase 9: User Story 7 - The consumer module bundles and compiles (Priority: P3)

**Goal**: `e2e/smoke` uses `bun_build` and `bun_compile` through the public API only (FR-044).

**Independent Test**: quickstart V9.

- [X] T073 [US7] Create `e2e/smoke/bundle/` (research R16): `BUILD.bazel` loading only
  `@rules_bun//bun:defs.bzl` with `bun_build(name = "web", entry_point = "main.ts", deps =
  ["//:node_modules/react"], sourcemap = "inline")` (file mode, one output `web.js`), `bun_test(name
  = "web_test", srcs = ["web.test.ts"], data = [":web"])`, `bun_compile(name = "hello", entry_point
  = "hello.ts")` and `bun_test(name = "hello_test", srcs = ["hello.test.ts"], data = [":hello"])`;
  `main.ts` exporting `React.version`; `web.test.ts` importing `web.js` relative to
  `import.meta.dir` and checking the exported version and that `web.js` ends in an inline
  `sourceMappingURL=data:` comment (no assertion about the smoke root's `bunfig.toml`, whose only
  settings are `preload`s, research R16); `hello.ts` printing its arguments joined with `,`;
  `hello.test.ts` spawning `hello a b` (`hello.exe` on Windows) found relative to `import.meta.dir`
  (if the copy is not executable, stop and report), expecting `a,b` on its standard output and exit
  status 0 (SC-007). Run `bazel test //...` in `e2e/smoke/` and record the result
- [X] T074 [US7] Check that `git diff main -- e2e/smoke/MODULE.bazel` is empty (constitution IV) and
  that `grep -n "load(" e2e/smoke/bundle/BUILD.bazel` shows only `@rules_bun//bun:defs.bzl`
  (US7-2); record; commit as `test: bundle and compile in e2e/smoke (US7)`

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: documentation (FR-051), the public surface (FR-050, SC-008), the reliance check
(US6-3), the gates, CI on every job (US5, FR-022's evidence), the PR.

- [X] T075 [P] Write the `doc` of `bun_build` and `bun_compile` and every attribute's `doc` in
  `bun/private/build.bzl` per contracts/public-api.md "Documentation obligations", every item it
  lists, each claim tied to the test the contract names, and made in a rule's `doc` only where the
  contract names a test of that rule (constitution II): for `bun_compile`, the claims on declared
  and undeclared `bunfig.toml` and `.env` rest on `build_hermetic_test`'s `//cli:compiled`, which
  declares the root ones, on a declared `tsconfig.json` and `package.json` taking effect at build
  time on `compile:oracle_test`'s `hello_off`, on a phantom import on `build_failures_test`'s
  `//cli:phantom`, on a produced directory among the inputs on `compile:oracle_test`'s and
  `compile:run_test`'s `hello` (`srcs`) and `hello_off` (a `bun_library` dep's `data`), as the claim
  for `bun_build` rests on `oracle_test`'s `dir_input:from_srcs` and `dir_input:from_data`, and on
  each option's flag on `build_test`'s request cases (T063); but no platform list yet (T080
  adds the platforms whose CI jobs passed, constitution II). Then check the docs of the existing
  rules that T031 reworded (`_FILES_DOC` and the `data` attribute docs in `bun/private/run.bzl`,
  `bun_library`'s doc in `bun/private/library.bzl`): no text says that every directory in `data`
  fails analysis; they state what T023 tests, that a checked-in directory is not supported and its
  files are passed with `glob`; `bun_binary`'s `entry_point` doc is unchanged (research R5)
- [X] T076 [P] In `bun/defs.bzl` add `bun_build` and `bun_compile` to the module docstring with the
  example of contracts/public-api.md "New symbols"
- [X] T077 Public surface (FR-019, FR-050, SC-008): `git diff main -- bun/defs.bzl
  bun/extensions.bzl bun/toolchain bun/platforms` shows only additions; `git diff main --
  bun/private/run.bzl bun/private/library.bzl` removes no attribute of `bun_binary`, `bun_test` or
  `bun_library` and changes no `default` or `mandatory`, their attributes changing only in `doc =`
  text (T031); `git diff main --stat -- bun/tests` changes no existing test file except those the
  tasks list: `bun/tests/run_test.bzl` (FR-008, T023), `bun/tests/npm/registry/write_lockfiles.ts`
  (T006), `bun/tests/platforms/BUILD.bazel` (T008), `bun/tests/npm/conformance/BUILD.bazel` (T009),
  `bun/tests/integration/BUILD.bazel` (T028, T050, T053) and
  `bun/tests/integration/support/inner.ts` (T050); in each, as FR-050 requires, no existing
  assertion changes but `run_test.bzl`'s FR-008 cases (T023), and every edit stays within what the
  task that lists the file states (T006's destination field and T050's per-run `env` of `Inner.run`
  change existing lines, which FR-050 allows); the attributes `bun_build` and `bun_compile` declare
  in `bun/private/build.bzl`, apart from `_driver` and `_bunfig`, are exactly the rows of
  data-model.md's two attribute tables, so no other option, a free-form argument list among them, is
  accepted; a difference: stop and report; record
- [X] T078 Compare research Part 5 with the final `bun/private/build.bzl` and
  `bun/private/build_driver.js` (US6-3, FR-042): every output name or location they predict at
  analysis time (file mode's `<name>.js`, `<name>.js.map`, `<name>.css`; the executable and its
  `.exe`) and every flag form they pass whose spelling bun.com and `--help` give differently or whose
  splitting they rely on has the canary of Part 5 that pins it, and no rule code relies on a dropped
  canary's form; a reliance without one: stop and report; record the comparison. Then run quickstart
  V1–V9 and the gates V10 (in the root `bazel run //:gazelle`, `prek run --all-files`, `bazel test
  //...`; in `e2e/smoke/` `bazel test //...`); record each. A failure: report it with its output, do
  not widen the task (AGENTS.md)
- [X] T079 Commit the remaining changes as `docs: document bun_build and bun_compile (FR-051)`; ask
  the user to approve pushing the branch and opening a draft PR; then record in
  `specs/008-bun-build-bundling/tdd-log.md` the CI run ID and each job's result: `test`
  (`ubuntu-latest`, `macos-latest`, `windows-latest`), `network-denied` (both OSes, both folders),
  `manifest-only`, `output-root-with-space`, `windows-without-bash`, `windows-symlinks`,
  `mod-compare`, `coverage`, `windows-disk-cache` and `prek` (jobs this feature does not change) and
  `conclusion`, whose `needs` in `.github/workflows/ci.yaml` names every other job. Record as
  confirmations of what Linux recorded: on the Windows jobs `build_failures_test`'s `long_define`,
  `dirname` and `xsqlite` and `driver_test`'s `win32` cases run with `process.platform` (T051, T065,
  T070), and `oracle_test`'s `define_30000` row; on `windows-latest`, that
  `//bun/tests/build/compile:run_test`'s check of `hello`'s asset line passed with the
  prefix `B:/~BUN/root/`, which bun.com does not document (research E63, S15; T062; if Windows
  prints another form, correct the test as T062 says); on `macos-latest` the `define_30000` and
  `define_33000` rows; on `macos-latest` and `windows-latest` that
  `//bun/tests/build/compile:all_platforms` built (T060); on `macos-latest` (root) the runner image
  the job's "Set up job" names, and that `//bun/tests/build/compile:run_test` and T072's `bazel run`
  passed, the darwin executable Bun signs itself in the action running there (research SRC1–SRC3; if
  it does not run, stop and report); on `network-denied`'s Linux legs the sysctl value the AppArmor
  step printed and that the process summaries list `linux-sandbox` spawns and no
  `processwrapper-sandbox` spawn (G3's proof, research R14), and that the macOS legs passed with
  `darwin-sandbox`. A failure of this feature's tests: fix it in this feature's files test-first and
  re-run; a job that runs out of disk (`No space left on device`): stop and report it with plan.md's
  disk budget; a failure elsewhere: report it, do not widen the task. A test of features 001–007 that
  fails on `network-denied`'s Linux legs, where this run first puts all of `//...` under
  `linux-sandbox` and `.bazelrc`'s `block-network` (L14) first takes effect in CI (research R14, G3;
  only this host's run, E46, showed them passing so): stop, report the test and its log for the
  user's decision, change neither that test, its feature's code nor the job, and do not start T080
  until the user decides (AGENTS.md). Report feature 003's finding that `.bazelrc`'s `test:linux`
  `block-network` (L14) had no effect in the earlier CI runs (research R14), without fixing it
- [X] T080 Add to the docs of `bun/private/build.bzl` (T075) the platforms whose jobs passed in T079,
  and nothing about network denial on Windows (research R14); commit as
  `docs: name the platforms bun_build and bun_compile were tested on (FR-051)`; ask the user to
  approve pushing and marking the PR ready. PR body: what the two rules do, the canaries of research
  Part 5, LD-1–LD-3 and G1–G3 as approved, the undocumented forms relied on (D1, D2 (1), D2 (3)), and
  the CI jobs that passed. Record the final CI run ID in `tdd-log.md`; every job must pass, else
  report the failing job's log, keep the PR a draft, and take that platform out of the documentation
  until it passes

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none; T001 → T002 → T003.
- **Foundational (Phase 2)**: after Setup; blocks every story but US6. T004 first (its check needs
  no existing file of `bun/tests` changed); T005 and T008 after T004; T006 after T005; T007 after
  T006; T009 after T007.
- **US6 (Phase 3)**: after Setup only, so it may run before or beside Phase 2 (plan phase 2: the
  canaries come first).
- **US1 (Phase 4)**: after Phase 2 and US6. T027, a US3 test that needs only US1's attributes, runs
  among its tests so it is red before the rule exists.
- **US2 (Phase 5)**: after US1 (same `build.bzl`, `build_driver.js`, `fixtures.ts`). T045 adds the
  packages `opts/` and `values/` to US1's `build_failures` workspace, red with the unknown-attribute
  load error while T028's checks of `app/` stay green.
- **US3 (Phase 6)**: after US2 (the hermeticity targets set `packages` and `env_mode`). No US3 task
  loads `bun_compile`.
- **US4 (Phase 7)**: after US3 (the driver's checks apply to executables). T064 extends US3's
  `build_hermetic` workspace and US1's `build_failures` workspace, and their tests, with a package
  `cli/` each, and `build_failures` also with `cli_values/`, red with the load error naming
  `bun_compile`.
- **US5 (Phase 8)**: after US4 (`long_define` and the define rows reuse US2's fixtures; T072 runs
  US4's `hello`).
- **US7 (Phase 9)**: after US1–US5; it must exist before T079, since the `network-denied` macOS leg
  tests `//bundle/...` in `e2e/smoke`.
- **Polish (Phase 10)**: after all stories; T079 and T080 need the user's approval to push; T080
  needs T079's CI results.

### Within Each User Story

- Tests are written and recorded red before the implementation (FR-040). FR-040's three exceptions
  (research R15), each recorded green on its first run with its reason: T053's first run, T070's
  `define_30000` and `define_33000` rows on Linux and macOS, T052's assertion on
  `undeclared_package`. T064's `bun_compile` checks and T065's compile-mode driver cases are not
  exceptions: T064's are recorded red with the load error naming `bun_compile` before T067, and
  T065's with `finishCompile` not exported before T068. The driver's Windows-only checks (T051,
  T065, T070) record red and green on Linux through their platform parameter; Windows CI (T079)
  confirms them.
- US6: T010 → T011–T018 → T019.
- US1: T020 → T021 → T022 → T023 → T024 → T025 → T026 → T027 (each adds to
  `bun/tests/build/BUILD.bazel` or `fixtures.ts`, which T021 creates); T028 beside them; then T029 →
  T030 → T031 → T032.
- US2: T033–T042 → T043; T044 and T045 beside T043; then T046 → T047 → T048.
- US3: T049 → T050; T051, T052 beside them; T053 after T049; then T054 → T055 → T056 → T057 → T058.
- US4: T059 → T060 → T061 → T062 (each adds to `bun/tests/build/compile/BUILD.bazel` or the fixture
  group); T063, T064, T065 beside them; then T066 → T067 → T068 → T069.
- US5: T070 → T071 → T072.
- US7: T073 → T074.
- Polish: T075, T076 → T077 → T078 → T079 → T080.

### Parallel Opportunities

- T005 with T008, both after T004.
- US6 (T010–T019) beside Phase 2; the eight canaries T011–T018 in parallel after T010 (one file
  each; T010 wrote the BUILD file).
- T028 (the inner workspace, `bun/tests/integration/BUILD.bazel`, `.bazelrc`) beside T020–T027,
  which share `bun/tests/build/` files and run one after another.
- The ten fixture groups T033–T042 (one directory each; T036 also touches `mode/BUILD.bazel`, and
  T037 adds to `assets/`, which T020 created; no other of them touches either); T044 and T045 beside each other and beside T043.
- T051 and T052 (different files), beside T049–T050.
- T063, T064 and T065 (different files), beside T059–T062.
- T075 with T076.

---

## Parallel Example: User Story 6

```bash
# After T010, one subagent per canary (pattern work):
Task: "T011 C-FILEMODE in bun/tests/canary/build/c_filemode.test.ts"
Task: "T012 C-SYMLINK in bun/tests/canary/build/c_symlink.test.ts"
Task: "T016 C-FLAGS in bun/tests/canary/build/c_flags.test.ts"
Task: "T018 C-COMPILE in bun/tests/canary/build/c_compile.test.ts"
```

## Parallel Example: User Story 2

```bash
# After T032, one subagent per fixture group:
Task: "T033 bun/tests/build/fixtures/formats/: nine target x format targets"
Task: "T035 bun/tests/build/fixtures/sourcemap/: five file-mode and five directory-mode targets"
Task: "T041 bun/tests/build/fixtures/loaders/: every documented loader in its documented usage"
Task: "T042 bun/tests/build/fixtures/env/: inline, PUBLIC_*, disable, unset, and the cache-key pair"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1, Phase 2, Phase 3 (canaries).
2. Phase 4: US1. **Stop and validate**: quickstart V1 for the US1 fixtures, V2, V3's US1 cases.

### Incremental Delivery

1. US1 → a bundle of declared files in file or directory mode, equal to the oracle, consumable by
   `bun_binary` and `bun_test`.
2. US2 → every option of FR-010–FR-018.
3. US3 → hermetic and offline; the P1 stories are complete.
4. US4 → standalone executables for seven platforms.
5. US5 → the command-line limit; US7 → `e2e/smoke`.
6. Polish → docs, the public surface, CI on every job, docs naming the platforms that passed, one PR.

---

## Notes

- [P] tasks touch different files and depend on no incomplete task.
- Commit after each task group as the tasks state.
- Pushing and the PR (T079, T080) wait for the user's approval.
- The documentation claims only platforms whose CI jobs passed (constitution II), and network denial
  only on Linux and macOS (research R14).

---

## Phase 11: Convergence

- [X] T081 In `bun/private/build.bzl`, extend the "**Out of scope.**" paragraph of the `doc` of both `bun_build` and `bun_compile` with the other `bun build` options that spec.md's Assumptions puts out of scope and the rules do not accept (FR-019): `--watch`, `--app`, `--no-bundle`, `--metafile`, `--banner`, `--footer`, `--drop`, `--conditions`, `--keep-names`, `--css-chunking`, `--check`, the JSX and React options, and `bun compile` (`--aot`), keeping the FR-035 options already listed; do this before T079's push per FR-051 and contracts/public-api.md "Documentation obligations" (partial)
- [X] T082 In `bun/private/build.bzl`, reword the "**Run time.**" paragraph of `bun_compile`'s `doc` so that `exec_argv` is no longer among the attributes "documented only as the flag each passes": it reaches the program as `process.execArgv`, as its attribute `doc` states and `compile:run_test` checks, while `autoload_tsconfig`, `autoload_package_json` and `jit_policy` stay described only as their flags (FR-031); then run `bazel run //:gazelle`, `prek run --all-files`, `bazel test //...` in the root and in `e2e/smoke/`, record the result in `tdd-log.md`, and commit T081 and T082 as `docs: complete the out-of-scope options and the run-time paragraph (FR-051)` per US4-8 and contracts/public-api.md "Documentation obligations" (contradicts)

---

## Phase 12: Convergence

- [X] T083 CRITICAL: In `bun/private/build.bzl`, reduce the "**Network.**" paragraph of the `doc` of both `bun_build` and `bun_compile` to the network-denied runs `tdd-log.md` records (T078's V7: Linux, `--spawn_strategy=linux-sandbox` with `--nosandbox_default_allow_network`, root and `e2e/smoke`), dropping the claim for macOS's sandbox, which no run has shown yet, so that T080 names macOS only after `network-denied`'s macOS legs pass in T079; keep the sentence that network denial is unverified where Bazel has no sandbox that denies the network; then run `bazel run //:gazelle`, `prek run --all-files`, `bazel test //...` in the root and in `e2e/smoke/`, record the result in `tdd-log.md`, and commit as `docs: claim network denial only where a run showed it (FR-051)` before T079's push, per Constitution II and FR-022 (contradicts)

---

## Phase 13: Convergence

- [X] T084 In `bun/private/build.bzl`, state in the `doc` of `bun_build` what contracts/public-api.md "Documentation obligations" calls "Bun's empty environment (LD-2)": Bun runs with only the driver's `TMPDIR`, `TMP`, `TEMP`, `BUN_INSTALL_CACHE_DIR` and `BUN_RUNTIME_TRANSPILER_CACHE_PATH` (data-model.md "Bun's environment"), so no variable of the shell or of the action's environment (`PATH`, `HOME`, `SYSTEMROOT`, `TMP`, `TEMP`, a shell-only variable) reaches the bundle in any `env_mode`, and changing a shell variable reruns no action, as `build_hermetic_test`'s `env_*` targets and its shell-variable case check; in the `doc` of `bun_compile` state only what that test's `//cli:compiled` cases check (the executable unchanged by the undeclared files and the environment, and no `BunCompile` rerun when a shell variable changes); leave `SYSTEMROOT` in Bun's environment on a Windows execution platform to T080, which names the platforms (constitution II); then run `bazel run //:gazelle`, `prek run --all-files`, `bazel test //...` in the root and in `e2e/smoke/`, record the result in `tdd-log.md`, and commit as `docs: state that Bun runs with an empty environment (FR-051)` before T079's push, per FR-051, FR-018 and US3/AC2 (partial)

---

## Phase 14: Final review fixes

Defects the workflow's final reviews found (research Part 6, "Final review (2026-11-30)").

- [X] T085 In `bun/private/library.bzl`, `run.bzl` and `build.bzl`, fail analysis in English, naming the attribute, for a directory a rule produced as `bun_binary`'s `entry_point`, among `bun_binary`'s or `bun_test`'s `srcs` or `bun_test`'s `preload`, or among the sources of a `bun_library` in the `deps` of `bun_binary`, `bun_test`, `bun_build` or `bun_compile` (spec FR-008; finding B), test-first with `build_test`'s `_DIRECTORY_FAILURES` and `compile_deps_directory` on directories with a source extension (`bun/tests/build/cases/` `dir.js`, `dir.test.ts`); update the rules' docs, spec FR-008, research R11, data-model.md and the contract; commit as `fix: reject produced directories where FR-008 accepts none`
- [X] T086 Cover LD-3's "also for a lockfile Bun installs hoisted" (finding C; constitution II): in `bun/tests/npm/fixtures/hoisted/` (`"configVersion": 0`) add `bun_build` `:bundle` and `manual` `bun_compile` `:compile` with `deps = [":node_modules/b"]`, `bun/tests/build:hoisted_test` (the source map names the isolated store entry; the bundle works) and `build_test`'s `hoisted_bundle` and `hoisted_compile` request cases; record red against `_inputs` changed, uncommitted, to a hoisted layout, then green; update the contract; commit as `test: cover the isolated layout of a hoisted lockfile's packages`
- [X] T087 In `bun/private/build.bzl`, state Bun's default in the docs of `target` (`browser`; `bun` for an entry point with a Bun shebang, `node` with `format = "cjs"`), `format` (`esm`), `sourcemap` (`none`), `packages` (`bundle`), `entry_naming` (`[dir]/[name].[ext]`), `chunk_naming` and `asset_naming` (`[name]-[hash].[ext]`), `env_mode` (`disable`) and `jit_policy` (`1`), each checked against bun.com and the pinned Bun's `--help` (finding D; FR-051); docs only, no test; commit as `docs: state Bun's default of each bun_build and bun_compile attribute (FR-051)`
- [X] T088 Fail a build whose Bun read a file outside its private directory (finding A; research G4, E71, E72), G4 approved by the user on 2026-12-01: `bun/private/build_driver.js` appends `--metafile=<S>/meta.json` (beside `S/root`, so never an output) to Bun's arguments in every mode and, after Bun exits 0 and before the output checks, `checkInputs` fails in English naming the target and every `inputs` key that, resolved against the realpath'd `S/root` with the platform's path rules, lies outside it (a `..` key, an absolute key, another drive on Windows), and for a missing metafile or one without an `inputs` object; canary C-METAFILE (`bun/tests/canary/build/c_metafile.test.ts`) pins the keys' form for a bundle and for `--compile`, with a red mode naming G4; `driver_test` gains `checkInputs` cases (posix and `win32` keys, `node:` polyfill keys, missing and malformed metafiles) and two `main` cases; `build_failures_test` gains `abs_workspace` and `abs_outside` in `app/` (`bun_build`) and `cli/` (`bun_compile`), entries the test writes, built with `--spawn_strategy=local` and, on Linux where the inner Bazel has it, `linux-sandbox`; each recorded red first. `--metafile` is named among the rule-owned options, and the "**Not checked.**" paragraphs of the rules' docs became "**Files read by absolute path.**", stating the check and the two reads it does not cover (a `tsconfig.json` `extends` by an absolute path, a module whose every `import()` tree shaking removes); spec FR-003, the contract, data-model.md, quickstart.md, plan.md and research (G4 approved, E72, C-METAFILE in Part 5) updated. Before the approval: E71 and G4 recorded and the limit documented, committed as `docs: state that the rules do not stop reads by absolute path (finding A, T088)`

---

## Phase 15: Re-run final review fixes

Defects the workflow's final reviews found when run again after T088 (research Part 6, "Re-run final review (2026-12-02)").

- [X] T089 In `bun/private/build_driver.js`, before Bun runs and in every mode, check the `extends` of every `tsconfig.json` and `jsconfig.json` under `S/root` (packages of the store included, not through links) and of each file such a chain extends inside `S/root`, each once: parse with `Bun.JSONC.parse` (research S16; an unparsable file is left to Bun), take a string or each string of an array (TS1, TS2), and fail in English, naming the target, the configuration file relative to `S/root` and the value, when the value names a file outside `S/root` as the pinned Bun joins it to the file's directory, with `.json` added, or, for a value neither relative nor absolute, as the package `Bun.resolveSync` finds (S17; unresolved: no failure) (Codex finding, high; research E71, E73); test-first with `driver_test`'s `checkConfigs`, `extendsTargets` and `main` cases and `build_failures_test`'s `abs_tsconfig` (`bun_build` in `app/`, `bun_compile` in `cli/`; `local` and, on Linux where the inner Bazel has it, `linux-sandbox`); update the "**Files read by absolute path.**" docs of both rules, spec FR-003, the contract, data-model.md, quickstart.md, plan.md and research (E73, TS1, TS2, S16, S17, G4's record); commit as `fix: fail a build whose tsconfig.json extends a file outside the private directory (T089)`
- [X] T090 In `bun/private/BUILD.bazel`, add `:run` to the `deps` of `bzl_library(name = "build")`, which `build.bzl` loads (research B32), test-first with `//bun/tests/build:build_bzl_library_test`, a `starlark_doc_extract` of `build.bzl` with that library as its `deps` (B31); the other `bzl_library` targets of `bun/private` and `bun` compared with their loads: `//bun/private:lockfile`'s missing `:bun_install_types` is in a file this feature did not change, so it is reported, not fixed
- [X] T091 Set `spec.md`'s status to `Draft`, as the specs of the finished features 001 to 007 keep it; docs only, no test

---

## Phase 16: CI fixes

Failures of CI run 46674187728 (research Part 6, "CI run 46674187728 (2026-12-02)").

- [X] T092 In `bun/tests/build/driver.test.ts`, make the `checkInputs` case "names every input outside S/root: under S beside root, and an absolute key" correct on every host: pass `process.platform`, since `S/root` is a real directory of the host, and expect each outside key resolved against the root; keep the `win32` case; and make the `checkConfigs` cases' layout write the directory beside the root with `/`, so its JSON parses on Windows; the driver is not at fault; red from the Windows jobs of CI run 46674187728 and, for the layout, the pinned Bun's `Bun.JSONC.parse` on the unescaped form; commit as `test: make driver_test's outside-root cases correct on Windows (T092)`

---

## Phase 17: Third re-run final review fixes

Defects the workflow's final reviews found when run a third time, after T092 (research Part 6, "Third re-run of the final review (2026-12-02)").

- [X] T093 In `bun/private/launcher.js`, make `staleLink` take each produced data directory (`config.data_directories`, FR-008) for declared, not walk into it, and take the directories under a `node_modules/` that hold one for holders, so that a `bun_binary` or `bun_test` with an npm dependency and, in its data, a produced directory holding `node_modules/` runs, while a stale link outside declared trees is still rejected (Codex finding, medium); test-first with `//bun/tests/build:data_npm_test` (a `bun_test` with `bundle-esm` in `deps` and `//bun/tests/build/fixtures/data_npm:npm_dir`, a `bun_build` writing `node_modules/embedded/entry.js`, and the `bun_binary` `:main` in `data`), red against the launcher of HEAD; correct research R11, quickstart V2 and plan; commit as `fix: take a produced data directory's node_modules for declared in the stale-link check (T093)`
- [X] T094 Document Bun macros as not checked, no behavior change (the lead's decision: no `--no-macros`, macros being a bundler feature bun.com documents, S18; P3): in the "**Files read by absolute path.**" docs of `bun_build` and `bun_compile`, that a macro runs while Bun bundles and the rule checks neither its module nor what it reads, so a macro must read only declared files and must not put a value of the machine that builds into the outputs, and qualify `bun_build`'s environment bullet and `bun_compile`'s undeclared-files bullet; amend spec FR-003, FR-007 and FR-018, the contract, data-model.md, plan.md and research (S18, E74 from the pinned Bun, G4's record, Part 6); docs only, no test: the statement is a limit with E74 as its evidence, not a claim of behavior (constitution II)

---

## Phase 18: Fourth re-run final review fixes

The defect the workflow's final reviews found when run a fourth time, after T094 (research Part 6, "Fourth re-run of the final review (2026-12-02)").

- [X] T095 Cover `configFiles`' handling of directory links in `bun/private/build_driver.js` (constitution II): `driver_test` cases with a directory link inside the private root (`fs.symlinkSync` with `"junction"` on win32, `"dir"` elsewhere), one to an ancestor, where the scan ends and an inside-only tree passes, and one to a sibling holding a `tsconfig.json` that extends a file outside, named exactly once by its own path; red against `configFiles` changed, uncommitted, to take a link for a directory. The guard that listed each directory once by its real path is unreachable on every OS the pinned Bun runs on, its `readdir` reporting a directory link, a Windows junction included, as a link (research E75; SRC5, SRC6), so it is removed; Windows is shown by source until the Windows CI jobs run the cases; commit as `test: cover the extends scan's directory links and drop its unreachable guard (T095)`

---

## Phase 19: Fifth re-run final review fixes

Defects the workflow's final reviews found when run a fifth time, after T095 (research Part 6, "Fifth re-run of the final review (2026-12-02)").

- [X] T096 In `bun/private/build.bzl`, make `target`'s doc state Bun's default as the pinned Bun applies it (research E76): `browser` when unset, also with `format = "cjs"`, where bun.com gives `node`, and `bun` for an entry point with a Bun shebang, whatever `target` says; record the difference in research S1; docs only, the rule passing no `--target` when `target` is unset
- [X] T097 In `bun/private/build.bzl`, make the file-mode doc state FR-005's split: the rule's error naming each file for an asset, a `.wasm` file, a `.node` file or an HTML import's files with `target` `bun` or `node`, and an embedded database with `target = "bun"`; Bun's own error, before it writes a file, for an HTML import with `target` `browser` or unset, a `.node` import with `target = "browser"` and an embedded database with `target` `browser` or `node` (as `build_failures_test` checks); docs only
- [X] T098 In `bun/private/build.bzl`, fail analysis in English, naming `entry_points` and its labels, when `entry_points` gives no file (FR-002, US2-9; research E76), test-first with `build_test`'s `entries_empty` (an empty `filegroup`); update the rule's doc, spec FR-002 and US2-9, the contract, data-model.md and quickstart.md
- [X] T099 In `bun/private/build.bzl`, take a value for a Windows drive only when its first character is an ASCII letter and its second `:`, still on every execution platform, and say so in the docs of the naming templates and `root` (FR-016), test-first with `build_test`'s `entry_naming_digit_colon` and `compile_asset_naming_colon` (passing) beside `entry_naming_name_colon`, `entry_naming_drive_letter` and `root_drive`; update spec FR-016, the contract, data-model.md, quickstart.md and research R7
- [X] T100 In `bun/private/launcher.js`, skip a declared entry of a `node_modules/` directory before expanding a scope, so that a produced data directory that is itself a scope directory (`node_modules/@scope`) is not taken for a stale link, while a stale link is still rejected (Codex finding, medium), test-first with `data_npm_test` and the fixture `//bun/tests/build/fixtures/data_npm:node_modules/@scope`
- [X] T101 Add canary C-TARGET (`bun/tests/canary/build/c_target.test.ts`) pinning research E76's two observations, which `target`'s doc states since T096: `--format=cjs` with `--target` unset bundles as `--target=browser`, not `--target=node`, and an entry with a Bun shebang bundles for `bun` with `--target` unset, `browser` or `node`; a red mode naming the `target` doc, recorded green and then red as the canaries are; a row in research Part 5 (the lead's decision: no approval needed, no rule behavior relying on it; constitution II)

---

## Phase 20: Sixth re-run final review fixes

Defects the workflow's final reviews found when run a sixth time, after T101 (research Part 6, "Sixth re-run of the final review (2026-12-02)").

- [X] T102 Cover the rejection of a directory a rule produced as `bun_build`'s `entry_point` and `entry_points` and `bun_compile`'s `entry_point` (FR-008; constitution II) with `build_test`'s `build_entry_point_directory`, `build_entry_points_directory` and `compile_entry_point_directory` (the produced directory `dir.js`), each expecting the English error naming the target, the attribute and the directory; red against `bun/private/build.bzl` with both `is_directory` branches removed, uncommitted, then green; name the case in `bun_build`'s doc and the contract
- [X] T103 State `public_path`'s default in its doc (FR-051): Bun's default, no prefix, the paths of assets, chunks and external modules staying relative, checked against bun.com and the pinned Bun (research E77); docs only

---

## Phase 21: Seventh re-run final review fixes

Defects the workflow's final reviews found when run a seventh time, after T103 (research Part 6, "Seventh re-run of the final review (2026-12-02)").

- [X] T104 Map a coverage record of a file under the copy of a directory a rule produced in a `bun_test`'s data to that file's path under the produced directory's `File.path` (Codex finding, medium): `bun/private/run.bzl` writes `data_directory_originals` into the launch configuration and `bun/private/launcher.js`'s `rewriteCoverage` resolves records beneath those directories, at the copy-tree root; test-first with `//bun/tests/build:dir_data_coverage_test`, which runs the manual `dir_data_coverage_target_test` with `COVERAGE_DIR`, as `coverage_spawn_test` does; update `bun_test`'s doc, research R11 and quickstart V2
- [X] T105 Add `build_test` cases for FR-016's documented template and root checks without one: `chunk_naming_absolute`, `chunk_naming_parent`, `asset_naming_absolute` (`bun_build`), `entry_naming_backslash`, `entry_naming_parent_backslash` and `root_backslash`, each expecting the check's own message, as `root_absolute` and `root_drive` now do; red against `_check_template` and `_root_argument`'s absolute test bypassed, uncommitted, then green
- [X] T106 In `bun/private/build_driver.js`, fail for a checked-in source directory among the request's files naming it and `glob(["<dir>/**"])`, and start any failure of laying out the private copy with the target's label, keeping its message (the driver's statement that every diagnostic starts with the label); test-first with `driver_test`'s two `main` cases; update the rules' docs, the contract and data-model.md

---

## Phase 22: Eighth re-run final review fix

The defect the workflow's final reviews found when run an eighth time, after T106 (research Part 6, "Eighth re-run of the final review (2026-12-02)").

- [X] T107 In `bun/private/build_driver.js`, fail the build, naming the target and the file, when a `tsconfig.json` or `jsconfig.json` the `extends` check reads has more than one top-level `extends` key, which the pinned Bun applies first and `Bun.JSONC.parse` last (research E78): `topLevelKeys`, a scan of the file's tokens (strings decoded, comments skipped, nesting counted), not a regular expression; test-first with `driver_test`'s duplicate cases (the outside key first, the declared one first, an escaped first key) and a passing case of a nested key, comments and a string holding `extends`, and `build_failures_test`'s `dup_tsconfig` for `bun_build` with `local`; update the "**Files read by absolute path.**" docs of both rules, spec FR-003, the contract, data-model.md, quickstart.md, plan.md and research

---

## Phase 23: Ninth re-run final review fixes

Defects the workflow's final reviews found when run a ninth time, after T107 (research Part 6, "Ninth re-run of the final review (2026-12-02)"). The lead's decision: the `extends` check reads configuration files as a superset of what the pinned Bun could read, so that a difference can only fail a build.

- [X] T108 In `bun/private/build_driver.js`, replace `topLevelKeys` by `topLevelEntries` on a token scan (`jsoncTokens`) that takes keys and string values in double or single quotes, escapes decoded, and bare keys; count every top-level `extends` key in any form (more than one fails, as before) and check the value of each one the scan finds (a string, or the strings of an array, in either quotes) beside `Bun.JSONC.parse`'s, also when it rejects the file (research E79); test-first with `driver_test`'s cases of single-quoted, mixed and bare duplicate keys, a single-quoted escaped key, and outside values in single quotes, under a bare key and in a single-quoted array
- [X] T109 In `bun/private/build_driver.js`, match `tsconfig.json` and `jsconfig.json` without regard to case on every platform, as the pinned Bun looks the names up (research E79); test-first with `driver_test`'s `TSConfig.json` and `JSCONFIG.JSON` cases; update for both tasks the "**Files read by absolute path.**" docs of both rules, spec FR-003, the contract, data-model.md, quickstart.md, plan.md and research

---

## Phase 24: Tenth re-run final review fixes

Defects the workflow's final reviews found when run a tenth time, after T109 (research Part 6, "Tenth re-run of the final review (2026-12-02)").

- [X] T110 In `bun/private/build.bzl`'s `_inputs`, take each store root once, so that hubs whose lockfiles lie in one package lay out their shared store once (Codex finding, medium); in `bun/private/build_driver.js`'s `layOut`, lay out a link given twice once and fail, naming both, for a link given two targets; test-first with the fixture `//bun/tests/build/fixtures/two_hubs` (dev hubs `npm_two_hubs_one` and `npm_two_hubs_two` in `MODULE.bazel`), `build_test`'s `two_hubs_bundle` and `two_hubs_compile` with every `layout_test` checking for a tree or link named twice, and `driver_test`'s `layOut` cases
- [X] T111 Drop `multi:multi_dir` from `dir_data_test`'s own `data`, so that its case of an import through a `bun_library` dep's data exercises that path; shown by the case failing with `dir_data_lib` removed from `deps`, uncommitted
- [X] T112 Correct `build_test.bzl`'s comment on targets that differ only in the order of their entries: the test compares the requests' `arguments`, not whole requests or cache keys

---

## Phase 25: Eleventh re-run final review fixes

Gaps in tested claims the workflow's final reviews found when run an eleventh time, after T112 (research Part 6, "Eleventh re-run of the final review (2026-12-02)").

- [X] T113 In `bun/private/build.bzl`, make the "**Files read by absolute path.**" docs of both rules name where their tests ran: `local` in CI on Linux on x86_64, macOS on aarch64 and Windows on x86_64 (CI runs 46725576555 and 46754856295), and `linux-sandbox` in local runs on Linux on x86_64 only; the same in the contract; docs only
- [X] T114 Make `build_hermetic_test`'s root `tsconfig.json` able to change `//cli:compiled`: `useDefineForClassFields: false` in it and a class field in `cli/cli.ts` (research E80), with a red record of the pinned Bun's own `bun build` of `cli/cli.ts` (a bundle, keeping the compile tests' disk and time); red shown with the driver changed, uncommitted, to copy the execution root's `tsconfig.json` into the private copy, the `local` leg failing, then green

---

## Phase 26: Twelfth re-run final review fixes

Errors in the docs the workflow's final reviews found when run a twelfth time, after T114 (research Part 6, "Twelfth re-run of the final review (2026-12-02)").

- [X] T115 State in `public_path`'s doc and data-model.md what the pinned Bun prefixes: an asset's path and, with `splitting`, a chunk's, not an external import (research E81); pin it with canary C-PUBLICPATH, recorded green and then in its red mode, since no test backed the statement (constitution II)
- [X] T116 State in `define`'s doc, spec's edge case and data-model.md how the pinned Bun reads a `--define` value: a JSON value as that value, a value that starts with one as only that leading value (`1 + 2` gives `1`), a name or a chain of names joined by `.` as that expression, other text as a string, `{` failing (research E24, E81); pin it with canary C-DEFINE, recorded green and then in its red mode

---

## Phase 27: Thirteenth re-run final review fix

The omission the workflow's final reviews found when run a thirteenth time, after T116 (research Part 6, "Thirteenth re-run of the final review (2026-12-02)").

- [X] T117 Name in `public_path`'s doc and data-model.md the map's path in the `//# sourceMappingURL=` comment, which Bun prefixes with `sourcemap = "linked"` (research E61, E82); C-PUBLICPATH's build also passes `--sourcemap=linked` and checks the comment, recorded green and then in its red mode; docs and canary only

---

## Phase 28: Fourteenth re-run final review fix

The defect the workflow's final reviews found when run a fourteenth time, after T117 (research Part 6, "Fourteenth re-run of the final review (2026-12-02)").

- [X] T118 In `bun/private/build_driver.js`, count Bun's Windows command line as libuv's `quote_cmd_arg` quotes it, the pinned Bun spawning through libuv (research SRC7-SRC9, E83): an argument with a newline or vertical tab and no space, tab or double quote unquoted; test-first with `driver_test`'s cases of an argument with `\n`, with `\v`, with a space, with `\n` and a space, with a double quote and empty; `launcher.js`'s same rule, of an earlier feature, reported, not changed

---

## Phase 29: Fifteenth re-run final review fixes

Defects the workflow's final reviews found when run a fifteenth time, after T118 (research Part 6, "Fifteenth re-run of the final review (2026-12-02)").

- [X] T119 In `bun/private/build_driver.js`, decode the scan's strings as JavaScript string literals (`decodeEscape`, by hand: `\xHH`, `\uHHHH`, `\u{…}`, `\0` and legacy octal, the letter escapes, line continuations, any other character as itself) and take any top-level key written with a backslash escape for a possible `extends`, two such keys failing as duplicates and each one's value checked (research E84); test-first with `driver_test`'s `\x`, `\u{…}`, octal and escaped-other-key duplicates and the lone escaped keys
- [X] T120 In `bun/private/build.bzl`, bound `root` by the root of the target's own repository (`root_mirror_path`), so that a target of another repository cannot pass `--root=external`; test-first with `build_test`'s unit test `root_mirror_path` (no local repository fixture of `bun_build` targets exists); update the `root` doc, the rule's Errors, spec FR-016, the contract, data-model.md and research R7
- [X] T121 Check in C-COMPILE's `bun-windows-x64` case, whose entry now imports a PNG named by `--asset-naming`, that the output directory holds only `app.exe`, the `asset_naming` doc's statement that with `bun_compile` Bun writes no asset file (research E85), with no further build or disk; recorded green and in its red mode

## Phase 30: Sixteenth re-run final review fixes

Defects the workflow's final reviews found when run a sixteenth time, after T119–T121 (research Part 6, "Sixteenth re-run of the final review (2026-12-02)").

- [X] T122 In `bun/private/build_driver.js`, end the scan's line comment at every ECMAScript line terminator (LF, CR, U+2028, U+2029), as the pinned Bun does (research E86), and, where `Bun.JSONC.parse` reads a configuration file, fail naming the file when the scan's top-level keys, taken once each, or its last `extends` value differ from the parse's; test-first with `driver_test`'s CR, U+2028 and U+2029 duplicates and two forced disagreements and `build_failures_test`'s `cr_tsconfig` (`bun_build`, local)
- [X] T123 In `bun/private/build_driver.js`, rely on no quoting rule for Bun's Windows command line: bound its length between no quoting and full quoting (`commandLineBounds`), fail before Bun runs when the least is over 32,767 characters, run Bun when the most is within it, and otherwise run Bun and name the limit as a possible cause when it fails or does not start (research R13, S19, W1); test-first with `driver_test`'s bounds, `checkCommandLine` outcomes and `runBun` with a replaced spawn; replace research's reliance on SRC7–SRC9 in R13 and E83
- [X] T124 In `bun/private/build.bzl`, state the `env` name rule as checked, ASCII letters, digits, `_` and `$`, not starting with a digit, in the attribute's doc and its error; test-first with `build_test`'s `env_name` and `env_name_non_ascii` messages
- [X] T125 Pin in C-COMPILE's existing `--sourcemap=external` and `--splitting` builds, the second now with `--sourcemap=external`, the files Bun writes beside the executable, `app.map` and a map per chunk, as `bun_compile`'s doc states (research E87), with no further build or disk; recorded green and in its red mode

## Phase 31: Seventeenth re-run final review fix

The stale statement the workflow's final reviews found when run a seventeenth time, after T122–T125 (research Part 6, "Seventeenth re-run of the final review (2026-12-02)").

- [X] T126 State in spec's naming-template edge case, the contract's `root` parenthesis, research R7, plan.md's `root` paragraph, FR-016's ancestor sentence and `_root_argument`'s docstring that `root` must stay inside the root of the target's repository (the workspace for the main repository), as FR-016 and `root_mirror_path` do since T120; docs only, `build_test`'s unit test `root_mirror_path` being the test
