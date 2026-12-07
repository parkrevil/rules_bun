---

description: "Task list for feature 009: close feature 008's follow-ups"
---

# Tasks: Close Feature 008's Follow-ups

**Input**: Design documents from `specs/009-close-008-followups/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (public-api.md,
command-line.md, ci.md), quickstart.md

**Tests**: required. FR-006 (each changed outcome of the launcher's decision red before the change,
FR-002's green before and after), FR-008 (the bzl_library test, red on `main`'s gap), FR-022 (every
behavior change test-first), SC-004 (30 runs), FR-020 (CI process summaries).

**Organization**: by user story, in the plan's "Phases after this plan" order: Setup, US4 (smallest,
independent), US1, US2, US3 (its timing job needs US2's sandbox), Polish. Paths are relative to the
repository root.

**Generated**: 2026-12-04. research.md Part 6 gained one entry at generation (the release docs
query, T010), and plan.md's source tree the matching line.

**Remediated**: 2026-12-04, after `/speckit-analyze` (findings C1, C2, H1, M1–M3, L1–L7): T004,
T010, T015–T018, T029–T032, T037–T040, T044, T046 and the US2 checkpoint and dependencies.

**Remediated again**: 2026-12-04, after the second `/speckit-analyze` (findings C1, H1, H2, M1–M7,
L1–L5): the Tests line, T008, T015, T016, T018, T030–T033, T040–T042, T044, T046, the US1–US3
goals and independent tests, the dependencies and the implementation strategy.

**Remediated a third time**: 2026-12-04, after the third `/speckit-analyze` (findings I1–I5, U1–U3,
C1, C2): T015, T019, T031–T033, T040 and T047.

**Conventions used in every task**:

- Work and commit on branch `009-close-008-followups` (from `main` at `b227fa7`). Every push, and
  opening, updating or marking the PR ready, needs the user's approval (T030, T041, T046, T047).
- `B` is the development toolchain's Bun:
  `B="$(bazel info output_base)/external/+bun+bun_linux-x64/bun"`; `$B --version` prints `1.4.4`.
- "Record red" / "record green" means: append to `specs/009-close-008-followups/tdd-log.md` one row
  with the task ID, the target, the exact command, the platform, the result and a short excerpt of
  the failure text (red) or the pass line (green). A red that fails for a reason other than the one
  under test (a typo, a missing `load`) does not count: fix the test and run it again. A red for a
  function that does not exist yet is the error naming it (`… is not a function`).
- Scratch files, parsing scripts and worktrees go into a new, empty directory under `/tmp/bun009-*`,
  never into the repository.
- "Stop and report" means: change nothing more for that item and tell the user what was observed.
- Every diagnostic, comment, `doc =` string and commit message is in English. Commit messages are
  Conventional Commits and end with the attribution line the session requires.
- After adding a `.bzl` file or a package, run `bazel run //:gazelle` and keep what it writes.
- No test is marked `flaky`, retried, skipped or weakened, and no assertion changes (FR-014).
- `S` is `--spawn_strategy=linux-sandbox --strategy=CopyFile=local --strategy=CopyDirectory=local
  --strategy=CopyToDirectory=local` (contracts/ci.md `SANDBOX`).
- Pattern work marked [P] in US3 (T033–T039) may go to parallel Sonnet subagents; `command_line.js`,
  the launcher, the bzl_library test, the workflow, the timeout sizing, the gates and reviews stay
  with the lead (Opus).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1–US4)

---

## Phase 1: Setup

**Purpose**: the branch, the design documents committed, the TDD log, a green baseline.

- [X] T001 Confirm `git branch --show-current` prints `009-close-008-followups`, `git merge-base HEAD
  main` is `b227fa7`, and `git status --short` shows only `specs/009-close-008-followups/`; commit
  that directory as `docs: specify, plan and task feature 009 (close 008's follow-ups)`
- [X] T002 Create `specs/009-close-008-followups/tdd-log.md` with a heading `# TDD Log: Feature 009`,
  a paragraph stating that every behavior's test is recorded failing for the expected reason before
  the change that makes it pass (FR-022), that US2's and US3's reds are the CI runs feature 008
  recorded (T027, T040), and the table header
  `| Task | Target | Command | Platform | Result | Excerpt |` with its separator row
- [X] T003 Baseline: in the root `bazel test //...`, in `e2e/smoke/` `bazel test //...`; both pass;
  record each summary line (`Executed N out of M tests`) as a baseline row. A failure: stop and
  report (AGENTS.md: do not widen the task)

---

## Phase 2: Foundational (Blocking Prerequisites)

None. The stories touch disjoint files except `bun/private/BUILD.bazel` (US4's `exports_files` and
dep, then US1's `command_line.js` export) and `.github/workflows/ci.yaml` (US2's steps, then US3's
temporary jobs), which the phase order sequences.

---

## Phase 3: User Story 4 - Every bzl_library provides what its sources load (Priority: P3)

**Goal**: every `bzl_library` of `bun/` and `bun/private` lists in `deps` what its sources load;
a test fails on any gap and on any library added without being covered (FR-007, FR-008, FR-009).

**Independent Test**: `bazel test //bun/tests/bzl_library:bzl_library_test` fails on `main`'s
BUILD files naming `bun_install_types.bzl` for `//bun/private:lockfile`, passes after the dep, and
still passes after `bazel run //:gazelle` (quickstart V3, V4).

### Tests for User Story 4 (write first, see them fail) ⚠️

- [X] T004 [US4] Create `bun/tests/bzl_library/bzl_library_test.bzl` (research R6) defining the
  macro `bzl_library_test(name, libraries)`. It loads `starlark_doc_extract` natively, `build_test`
  from `@bazel_skylib//rules:build_test.bzl`, `unittest` and `asserts` from
  `@bazel_skylib//lib:unittest.bzl`, `StarlarkLibraryInfo` from `@bazel_skylib//:bzl_library.bzl`.
  For each label `//<pkg>:<lib>` in `libraries` it declares `starlark_doc_extract(name = "<pkg with
  / as _>_<lib>_doc", testonly = True, src = "//<pkg>:<lib>.bzl", deps = ["//<pkg>:<lib>"])`; then
  `build_test(name = name + "_extract", targets = <those>)`; then a skylib `unittest.make` rule
  `_coverage_test` (attrs `libraries`: label_list with `providers = [StarlarkLibraryInfo]`; `files`:
  label_list, `allow_files = True`) instantiated as `name + "_coverage"` with `files =
  ["//bun:all_files"]`; then `native.test_suite(name = name, tests = [name + "_extract", name +
  "_coverage"])`. The coverage implementation fails, with `unittest.fail` or `asserts`: (a) naming
  the library, `"<label>: srcs must be exactly [<lib>.bzl] of its own package, so that
  bzl_library_test extracts every source"`, when a listed library's `StarlarkLibraryInfo.srcs` is
  not that one file; (b) naming the file, `"<short path>: no bzl_library listed in
  //bun/tests/bzl_library:BUILD.bazel has it as its source; add the library to the list"`, for each
  file of `files` whose `owner.repo_name` is empty (the main repository's canonical name; research
  BZ5: `workspace_name` is deprecated), whose `owner.package` is `bun` or `bun/private` and whose
  extension is `bzl`, that is no listed library's source. Module docstring and comments cite
  research R6, B31 and B32 (feature 008)
- [X] T005 [US4] Create `bun/tests/bzl_library/BUILD.bazel` loading the macro and calling
  `bzl_library_test(name = "bzl_library_test", libraries = [...])` with the 36 libraries, sorted:
  the four of `bun/BUILD.bazel` (`//bun:defs`, `//bun:extensions`, `//bun:repositories`,
  `//bun:toolchain`) and the 32 of `bun/private/BUILD.bazel` (take the names from
  `grep -A1 '^bzl_library' bun/private/BUILD.bazel`; the count must be 32), with a comment that a
  library added to `bun/` or `bun/private` fails `_coverage` until listed here (FR-008)
- [X] T006 [US4] Make the `.bzl` files visible to the test (research R6, BZ1): append to
  `bun/BUILD.bazel` `exports_files(glob(["*.bzl"]), visibility = ["//bun/tests:__subpackages__"])`;
  in `bun/private/BUILD.bazel` replace the explicit list of `exports_files` (L38–L56) by
  `glob(["*.bzl"]) + ["build_driver.js", "isolated_bunfig.toml", "launcher.js", "launcher.sh.tpl"]`
  with the same visibility. Then `bazel run //:gazelle` and keep what it writes
- [X] T007 [US4] Record red (US4-1): `bazel test //bun/tests/bzl_library:bzl_library_test` fails
  only with `missing bzl_library targets for Starlark module(s) //bun/private:bun_install_types.bzl`
  for the extract of `//bun/private:lockfile`; the other 35 extracts and `_coverage` build and pass
  (`bazel build --keep_going //bun/tests/bzl_library:all` lists only that error). Any other
  failure: stop and report (research E1 found only this gap)
- [X] T008 [US4] Record the coverage test's reds (FR-008, quickstart V3 step 2): (1) add a temporary
  `bun/private/zz_probe.bzl` holding only a docstring, run `bazel run //:gazelle` (it adds
  `bzl_library(name = "zz_probe", …)`), and record `bzl_library_test_coverage` failing naming
  `bun/private/zz_probe.bzl`; (2) add by hand a temporary `bzl_library(name = "zz_other", srcs =
  ["zz_probe.bzl"])` to `bun/private/BUILD.bazel`, list `//bun/private:zz_other` in the test, and
  record `bazel test //bun/tests/bzl_library:bzl_library_test_coverage` failing naming
  `//bun/private:zz_other` (that target by name: the macro also declares an extract of
  `//bun/private:zz_other.bzl`, which does not exist, so `:all` and the suite fail in analysis).
  Remove every probe edit; `git status --short` shows only this story's files

### Implementation for User Story 4

- [X] T009 [US4] In `bun/private/BUILD.bazel` set `lockfile`'s `deps` to
  `[":bun_install_types", ":jsonc"]` (FR-007, research R5). Record green:
  `bazel test //bun/tests/bzl_library:bzl_library_test` passes. Then `git add -A bun`, `bazel run
  //:gazelle`, and `git diff --exit-code` (the unstaged changes) shows none (FR-009, quickstart V4);
  record
- [X] T010 [US4] In `.github/workflows/release_prep.sh` change the query to
  `'kind("starlark_doc_extract rule", //...) except //bun/tests/...'` (FR-021; research Part 6,
  "Found in task generation"), so the release's docs archive holds the public libraries' extracts
  only
- [X] T011 [US4] Commit as
  `fix: give //bun/private:lockfile its bun_install_types dep and test every bzl_library's loads (US4)`
- [X] T012 [US4] Check T010 in a clean tree as the release workflow sees it:
  `git worktree add --detach /tmp/bun009-release HEAD`, there
  `bazel --output_base=/tmp/bun009-release-ob query 'kind("starlark_doc_extract rule", //...) except //bun/tests/...'`
  prints exactly `//bun:defs.doc_extract`, `//bun:extensions.doc_extract`,
  `//bun:repositories.doc_extract`, `//bun:toolchain.doc_extract` (without `except`, a clean tree
  at `b227fa7` also prints `//bun/tests/build:build_bzl_doc`, checked at task generation); record;
  then
  `bazel --output_base=/tmp/bun009-release-ob shutdown` and `git worktree remove /tmp/bun009-release`.
  Any other target: stop and report

**Checkpoint**: US4 complete; `bzl_library_test` is part of `bazel test //...`.

---

## Phase 4: User Story 1 - A command line within Windows' limit always reaches Bun (Priority: P1) 🎯 MVP

**Goal**: the launcher refuses a run only when the least length is over 32,767, on every OS; on
Windows in the band it starts Bun and names the limit when the run fails; no undocumented quoting
rule is relied on (FR-001–FR-006 with FR-004 as amended 2026-12-07, BC-1, BC-2).

**Independent Test**: `//bun/tests/run/length:command_line_test` calls the decision with the
platform as a parameter, red on the changed outcomes (the refusal's wording, the band cases) before
T016 and green after it, its `"within"` cases green throughout; `length_test` and every test of
`//bun/tests/run/...` pass unchanged (quickstart V1, V2).

### Tests for User Story 1 (write first, see them fail) ⚠️

- [X] T013 [US1] Create `bun/private/command_line.js` with `main`'s decision moved verbatim, no side
  effect on import (contracts/command-line.md "Exports"): `export const MAX_COMMAND_LINE = 32767`;
  `quoteWindowsArgument` and the length counting from `bun/private/launcher.js` L46–L72 unchanged,
  except that the platform is a parameter instead of `process.platform`; `export function
  checkCommandLine(label, args, platform)` throwing `new Error` with `main`'s message text (L369–L372)
  when that length is over the limit, else returning `"within"`; `export async function
  runSecondProcess(label, args, options, platform, spawn = Bun.spawn, report = console.error)`
  calling `checkCommandLine`, spawning `spawn(args, options)`, awaiting `child.exited` and returning
  `{ exitCode, signalCode }`. No `commandLineBounds` yet
- [X] T014 [US1] Switch the launcher to the module (research R1): in `bun/private/launcher.js`
  delete L46–L72 (the limit comment, `MAX_COMMAND_LINE`, `quoteWindowsArgument`,
  `commandLineLength`); in `main()` replace the length check and the `Bun.spawn` block (L367–L387)
  by `const { checkCommandLine, runSecondProcess } = await import("./command_line.js")`, the
  refusal through `fail(error.message)`, and `runSecondProcess(config.label, [process.execPath,
  ...argv], { cwd, env, stdin: "inherit", stdout: "inherit", stderr: "inherit" },
  process.platform)`, keeping the `env` construction, the coverage rewrite, the signal exit
  `128 + n` and `process.exit(exitCode)` as they are. Leave `escapeRegExp` through `registerGuard`
  and `runfilesResolver` byte-identical (`bun/tests/integration/scale.test.ts` L117–L129 slices the
  launcher's text by those names). In `bun/private/run.bzl` add the private attribute
  `"_command_line": attr.label(default = Label("//bun/private:command_line.js"), allow_single_file =
  True)` beside `_launcher` (L486) and append `ctx.file._command_line` to `rule_files` (L429). Add
  `"command_line.js"` to `bun/private/BUILD.bazel`'s `exports_files` list. Record green (a pure
  move): `bazel test //bun/tests/run/... //bun/tests:all //bun/tests/build:driver_test` passes
- [X] T015 [US1] Create `bun/tests/run/length/command_line.test.ts` (research R3) importing the
  module by path as `bun/tests/build/driver.test.ts` L11 imports the driver (`join(import.meta.dir,
  "..", "..", "..", "private", "command_line.js")`, checked against the copy tree), and add to
  `bun/tests/run/length/BUILD.bazel` `bun_test(name = "command_line_test", srcs =
  ["command_line.test.ts"], data = ["//bun/private:command_line.js"])`. Cases, each one behavior:
  `commandLineBounds` of `[""]`, `['a"b']`, `["a\\b"]`, `["a b"]`, `["a\tb"]`, `["a\nb"]`,
  `["a\vb"]` and a two-argument list (least and most as data-model.md §1 defines);
  `checkCommandLine` on `win32`: least over → throws a message holding the label,
  `at least ${least} characters long` and `32767` (FR-001's wording), with `least` computed in the
  test from its list (data-model.md §1), not through `commandLineBounds`, so that its red is the
  wording (T013's moved message says "is N characters long"); most within → `"within"`; a list whose
  arguments are `"x\n"`-style (newline, no space) and one whose arguments hold `\v`, with least
  within and most over by up to 2 per argument → `"unknown"`; on `linux` and `darwin`: least over →
  throws, asserted as on `win32`; the same band list → `"within"`. `runSecondProcess` with a
  replaced `spawn` and `report`: on `win32` in the band, a throwing spawn → reports `rules_bun: `
  with the band note (contracts/command-line.md `NOTE`, both lengths and `32767`) and the thrown
  message, and resolves `{ exitCode: 1, signalCode: null }` (FR-003's status); a spawn whose
  `exited` rejects → the same, with the rejection's message (research R2); exit 0 → resolves
  `{ exitCode: 0, signalCode: null }` and reports nothing; exit 3 → reports the note, resolves exit
  3; signal `SIGTERM` → reports the note, resolves with the signal; on `win32` within and on `linux`
  with the band list, exit 3 → reports nothing; on `win32` within, a throwing spawn → the thrown
  Error unchanged. Record red: `bazel test //bun/tests/run/length:command_line_test` fails on the
  `commandLineBounds` cases (not a function), the refusal cases on `win32`, `linux` and `darwin`
  (the wording), the `win32` band cases (the MSVCRT count refuses) and the `runSecondProcess` band
  cases (the moved count refuses them); every other case passes, the `"within"` cases of FR-002
  among them (FR-006: an unchanged outcome is green before and after)

### Implementation for User Story 1

- [X] T016 [US1] In `bun/private/command_line.js` replace the quoting count by `export function
  commandLineBounds(args)` (least `args.join(" ").length + 1`; most `Σ (arg.length + 2 + count of "
  and \ in arg) + max(args.length − 1, 0) + 1`), and implement `checkCommandLine` and
  `runSecondProcess` exactly as contracts/command-line.md states: refusal on every platform when
  least is over, its message `<label>: the command line of the second Bun process is at least
  <least> characters long, over the limit of 32767`; `"unknown"` only on `win32` when most is over;
  in `"unknown"` a throwing spawn or a rejecting `exited` reported as `rules_bun: <NOTE>: <message>`
  and resolved as `{ exitCode: 1, signalCode: null }`, so the module owns FR-003's status and
  `command_line_test` covers it, and a non-zero exit or a signal reported as `rules_bun: <NOTE>`
  after Bun's output; in `"within"` exactly `main`'s path. Remove `quoteWindowsArgument`. Comments
  cite W1 (feature 008 research) for the limit and feature 009 research R1 for the bounds, and
  nowhere WIN-argv (FR-004). `bun/private/launcher.js` needs no band handling: it exits with the
  status `runSecondProcess` resolves, as T014 wired it, and a rejection (a throwing spawn or a
  rejecting `exited` outside the band) propagates as on `main`
- [X] T017 [US1] Record green: `bazel test //bun/tests/run/length:command_line_test
  //bun/tests/run/length:length_test` passes with both files as T015 and `main` left them; then
  `bazel test //bun/tests/run/... //bun/tests:all //bun/tests/build/...
  //bun/tests/integration:scale_test` passes (FR-005, SC-002 on Linux; `scale_test` slices
  `launcher.js` by function names, `bun/tests/integration/scale.test.ts` L117–L129)
- [X] T018 [US1] Rewrite the command-line sentence of the shared Limits paragraph of
  `bun/private/run.bzl` (L64–L66) as research R4 states: the run fails before Bun starts, naming the
  length and the limit, when the command line of the Bun process that runs the {code} is over 32,767
  characters with no argument quoted, on every operating system; on Windows, a run whose command
  line is within the limit unquoted but over it with its arguments quoted is not refused before Bun
  starts, and if Bun does not start or the run fails, the launcher also names the limit as a
  possible cause. It does not say that Bun starts: no test covers that (constitution II, research
  R3). The paragraph's closing sentence keeps naming the platforms; T047 confirms them. Then `rg -n
  "32,767|32767" bun e2e` and change only text that states the launcher's limit (FR-023);
  the driver's (`build.bzl`, `build_driver.js`) stays
- [X] T019 [P] [US1] In `specs/002-bun-binary-test/research.md`, at the command-line length
  paragraphs (L596–L601, L701–L705, and L1542–L1547, R2's own decision "Command-line length
  (Revisions 8, 9)", which cites WIN-argv), add one line each: `Superseded by feature 009 research
  R1 (2026-12-04): the launcher bounds the length without relying on WIN-argv's quoting.` (FR-004)
- [X] T020 [US1] `bazel run //:gazelle`; commit as
  `fix: bound the launcher's command line without a quoting rule (US1, BC-1, BC-2)`

**Checkpoint**: US1 complete on Linux; Windows and macOS confirmed by CI in T046.

---

## Phase 5: User Story 2 - Tests on the Ubuntu CI runners run in the Linux sandbox (Priority: P2)

**Goal**: every Ubuntu job that runs tests sandboxed takes the AppArmor profile step and names
`linux-sandbox`, so Bazel fails instead of falling back (FR-015–FR-019).

**Independent Test**: each command of quickstart V5 passes locally under `S`; the first CI run's
process summaries of each job list `linux-sandbox` and no `processwrapper-sandbox` (T031, confirmed
by T046), and its unprofiled step shows Bazel failing at the start of the build (T031, US2-4).

- [X] T021 [US2] Create `.github/actions/linux-sandbox/action.yml` (contracts/ci.md, research R9,
  GH2): `name`, `description`, `inputs.working-directory` (required, the folder whose Bazel runs
  next), `runs.using: composite`, one step with `shell: bash` and `working-directory: ${{
  inputs.working-directory }}` whose `run` is `network-denied`'s script in
  `.github/workflows/ci.yaml` (`sysctl kernel.apparmor_restrict_unprivileged_userns` … `bazel
  shutdown`) verbatim; above it the comment of that step, plus `(feature 009 research R9)`
- [X] T022 [US2] In `.github/workflows/ci.yaml` job `network-denied`, replace the inline profile step
  by `- if: runner.os == 'Linux'` / `uses: ./.github/actions/linux-sandbox` / `with:
  working-directory: ${{ matrix.folder }}`, keeping its comment; its other steps and matrix unchanged
- [X] T023 [US2] In job `test`: add to `matrix` an `include` entry `- os: ubuntu-latest` with
  `sandbox: >-` and the value of `S`, so both Ubuntu legs get it and the macOS and Windows legs get
  none; after `setup-bazel` add the profile step as in T022; append ` ${{ matrix.sandbox }}` to
  `bazel test //...`, the `conformance_1_4_2_test` step, the `env_inherit_set_test` step and the
  `reproducible_test` step. A comment above the `include` names FR-015, 008 R14 and E46. Every
  `bazel run`, `bazel mod` and upload step is unchanged
- [X] T024 [US2] In job `manifest-only`: the profile step after `setup-bazel` with
  `working-directory: ${{ matrix.folder }}` (no `if`, Ubuntu only); append `S` to the first step,
  `bazel test //... --noenable_runfiles`; the `bazel run` step and the `--spawn_strategy=local`
  step unchanged (FR-018)
- [X] T025 [US2] In job `coverage`: the profile step after `setup-bazel` with `working-directory:
  .`; append `S` to `bazel coverage --combined_report=lcov …`; the `bazel run …:coverage_check` step
  unchanged
- [X] T026 [P] [US2] In `.bazelrc` rewrite the comment above
  `test:linux --modify_execution_info=TestRunner=+block-network` (L11–L13) (FR-019, research R9):
  the key takes effect where `linux-sandbox` runs the test, which CI's Linux test jobs name
  (feature 009); `processwrapper-sandbox` and `local` ignore it (feature 008 B21); the preset sets
  `--enable_platform_specific_config`
- [X] T027 [US2] Run quickstart V5 locally, each command of its table with `S` in its folder, the
  `env_inherit_set_test` one with `RULES_BUN_INHERITED=set RULES_BUN_BOTH=inherited` and
  `reproducible_test` with `--nocache_test_results`; record each `INFO: … processes: …` line (it
  must name `linux-sandbox` and no `processwrapper-sandbox`) and the summary. Record as this
  story's red the reference of feature 008 E47 (CI run 45844059685: every Linux job's summaries
  list `processwrapper-sandbox` and no `linux-sandbox`). A command that fails only under `S`: record
  its log, keep that step's strategy with the reason in a comment beside it in `ci.yaml` and in
  research R9 "Expected exceptions" (FR-017), and report it to the user before any push
- [X] T028 [US2] Commit as `ci: run the Ubuntu test jobs in linux-sandbox (US2)`

**Checkpoint**: US2 ready for CI; T031 records its evidence from the first push (T030's), and T046
confirms it.

---

## Phase 6: User Story 3 - Tests that run Bun or Bazel do not time out at bun:test's default (Priority: P2)

**Goal**: every test of research Part 4 declares a per-test timeout of at least 5× its slowest CI
duration, and every listed hook's target a `--timeout` of that size, within the target's Bazel
timeout; `c_patched_test` passes 30 of 30 on macOS and Windows (FR-010–FR-014, SC-004).

**Independent Test**: Part 4's table filled from the timing run; each listed file's constant(s) and
comment, and each hook target's `--timeout`; target sums within Bazel timeouts; the hook check of
T040; the 30-run job's summaries (quickstart V6, V7).

- [X] T029 [US3] Re-check research Part 4 against HEAD (FR-010, E5): read every `*.test.ts` of
  `bun/tests` and `e2e/smoke`, their helpers (`bun/tests/support/spawn.ts`,
  `bun/tests/canary/build/support.ts`, `bun/tests/canary/npm/support.ts`,
  `bun/tests/build/support/oracle_build.ts`) and their `bun_test` targets; correct each row's lines
  and routes, count every instance marked `≈` exactly (rows 44, 95), and add any test under the
  default that starts Bun or Bazel and remove any that does not (`command_line.test.ts` spawns
  nothing). Inventory hooks too (research R7 "Hooks", Part 6): add a row for each `beforeAll`,
  `beforeEach`, `afterEach` or `afterAll` hook that starts Bun or Bazel, directly or through a
  helper, with its target's `--timeout` argument as its route: row 62, and the `afterAll` hooks that
  close an inner Bazel (`Inner.close()` runs the inner `bazel shutdown`,
  `bun/tests/integration/support/inner.ts` L246–L247) in `canary/npm/c_winname.test.ts` L38 and
  about 20 `integration/*.test.ts` files. Their files' tests keep their explicit third arguments.
  Update the table in `specs/009-close-008-followups/research.md`
- [X] T030 [US3] Add the temporary job `timings` to `.github/workflows/ci.yaml` (contracts/ci.md
  "Temporary", research R7 "Measurement", "Job size" and "Caches"): `strategy.fail-fast: false`;
  matrix `os` the three runners × `group` `tests`, `bazel-in-bazel`, `smoke`, with `include`
  entries (GH3) giving each group its `folder`, `targets`, `runs` and `timeout` (`tests`: `.`, the
  Part 4 targets of `.` that run no inner Bazel, 10, 250; `bazel-in-bazel`: `.`, the Part 4 targets
  of `//bun/tests/integration` and `//bun/tests/canary/npm:c_winname_test`, 3, 80; `smoke`:
  `e2e/smoke`, `//bundle:hello_test`, 10, 20) and `os: ubuntu-latest` its `sandbox`, the value of
  `S`, as in T023; `timeout-minutes: ${{ matrix.timeout }}` (GH4);
  `defaults.run.working-directory: ${{ matrix.folder }}`. Steps: checkout; `setup-bazel` with
  `test`'s inputs unchanged, so it shares `test`'s disk cache and adds no cache (SB1); on
  `ubuntu-latest` in `smoke` only, the temporary unprofiled step (research R9 "Unprofiled check",
  US2-4): `continue-on-error: true` (GH3), `bazel build //app:main --spawn_strategy=linux-sandbox`
  with its output printed, exiting 0 only when Bazel exited non-zero with an error naming
  `linux-sandbox` and printed no `processes:` line, else 1; the Linux profile step as in T022 (its
  `bazel shutdown` stops the server the unprofiled step started); `bazel test ${{ matrix.targets }}
  --nocache_test_results --runs_per_test=${{ matrix.runs }} --flaky_test_attempts=1
  --test_arg=--timeout=600000 --skip_incompatible_explicit_targets ${{ matrix.sandbox }}` (research
  BZ3 and R7; `--skip_incompatible_explicit_targets` because some listed targets are incompatible
  with some OSes, e.g. `c_symlink_test` on Windows, research BZ4); `actions/upload-artifact` at the
  SHA `ci.yaml` pins, `if: always()`, name `timings-${{ matrix.os }}-${{ matrix.group }}`, path
  `${{ matrix.folder }}/bazel-testlogs/**/test.log`. Add `timings` to no job's `needs`. Commit as
  `ci: add a temporary job timing the tests of research Part 4 (US3)`. Ask the user to approve
  pushing the branch and opening a draft PR; push
- [X] T031 [US3] From the `timings` run, download the nine artifacts (three OSes × three groups)
  into `/tmp/bun009-timings/`; with a throwaway `$B` script there, read the `(pass) <name> [<ms>]`
  lines (BT4) of every test of each inventory target, and for each file with a listed hook its
  `Ran … [<ms>]` line, a hook's duration being that less the sum of its file's tests' durations
  (research R7 "Measurement"); fill Part 4's "Slowest L / M / W" column with the slowest per OS of
  each listed test and hook, the run id and the job ids (FR-011), and keep the other tests' slowest
  durations for T032. A cell for an OS where none of the row's tests ran reads `n/a (incompatible)`
  when that OS's leg skipped the target as incompatible (for example rows 45 and 46 on Linux and
  macOS, row 62 on Windows) or `n/a (skipped)` when its tests skip themselves there; a test that
  skips itself on one OS (`build/oracle.test.ts` L54's `test.skipIf`, the fixture
  `define:define_33000` on Windows) counts on the OSes where it ran. Every run must pass; a failed
  run, or a leg cancelled at its `timeout-minutes`, is a finding: stop and report. One exception: a
  failed run of `//bun/tests/integration:source_node_modules_test`, the Windows flake feature 008
  reported (its tdd-log T079) and the spec leaves out of scope (Assumptions), does not stop the
  work: record it in `tdd-log.md` with its job id and failure excerpt, report it to the user, and
  continue the measurement, its hook row read from its passing runs. Record in `tdd-log.md` the run
  id. This run is the change's first CI run, so it is FR-020's record (SC-005, quickstart V8): add
  to research R9 a "CI evidence" paragraph, and to `tdd-log.md` a row, with the run id and, for each
  job of FR-015, its job id and every `bazel test`/`bazel coverage` step's `INFO: … processes: …`
  line (`linux-sandbox` spawns and no `processwrapper-sandbox` spawn), and the unprofiled step's
  result with Bazel's error line under R9 "Unprofiled check" (US2-4; a step that failed its
  assertion, as Bazel building or failing for another reason: stop and report); T046 confirms the
  summaries on the final run. From the same run, record in `tdd-log.md` SC-002's three-OS evidence
  with the tests of features 002 to 008 unchanged (US3 has edited none yet): each `test` job's OS,
  folder, job id and `Executed N out of M tests` line, all passing (FR-005); a failure: stop and
  report
- [X] T032 [US3] Size the timeouts (FR-012, FR-013 as amended, research R7 and Part 6, data-model.md
  §3): per file, `SPAWN_TIMEOUT_MS = max(5 × slowest listed test over the three OSes, 5,000)`
  rounded up to a multiple of 5,000 ms; where a file's slowest listed test is more than twice as
  slow as its fastest (each over the three OSes), one constant per group instead, each sized the
  same way; per listed hook, its target's `--timeout=<n>` sized the same way from the hook's
  duration (research R7 "Hooks"); fill Part 4's "Timeout (constant)" column with each row's value
  and the name of the constant that holds it, `SPAWN_TIMEOUT_MS` in a file with one constant and one
  name per group otherwise (e.g. `INSTALL_TIMEOUT_MS`), or a hook row's `--timeout=<n>`, so that
  T033–T039 apply exactly what Part 4 lists (research R7 "Size and form"). Then per inventory
  target, the sum of its listed tests' timeouts, its listed hooks' (`n` once for a `beforeAll` or
  `afterAll` hook, once per test for a `beforeEach` or `afterEach` hook) and the slowest duration
  over the three OSes of each of its other tests (T031), against its Bazel timeout (BZ2:
  medium 300 s, large 900 s, enormous 3,600 s); list in Part 4's notes each target whose sum exceeds it, with
  the sum's parts and the `timeout` value that fits (`long` 900 s, `eternal` 3,600 s). A sum over
  3,600 s, which no `timeout` holds: stop and report. Throughout, "over the three OSes" means over
  those where the test or hook ran: an `n/a` cell of Part 4 (T031) is left out (FR-011)
- [X] T033 [P] [US3] Apply T032 to the `run` files of Part 4 rows 1–26:
  `bun/tests/run/failing_spawn.test.ts`, `run/length/length.test.ts`, `run/stdin/stdin.test.ts`,
  `run/manifest/manifest_only.test.ts`, `run/guard/guard.test.ts`, `run/guard/fail_closed.test.ts`,
  `run/guard/caught.test.ts`, `run/spaces/manifest_spawn.test.ts`, `run/isolation/isolation.test.ts`,
  `run/isolation/install.test.ts`, `run/isolation/bun_options.test.ts`,
  `run/isolation/bun_options_injection.test.ts`, `run/isolation/transpiler_cache.test.ts`,
  `run/protocol/filter/filter.test.ts`, `run/protocol/shard/shard_spawn.test.ts`,
  `run/protocol/allowlist/allowlist.test.ts`, `run/protocol/args/args_spawn.test.ts`,
  `run/protocol/coverage/coverage_spawn.test.ts`, `run/protocol/coverage/chdir_spawn.test.ts`,
  `run/protocol/junit/junit.test.ts`, `run/timestamp/timestamp.test.ts`, `run/exit/exit.test.ts`,
  `run/args/args.test.ts`, `run/args/args_quotes.test.ts`, `run/tree/sibling_spawn.test.ts`,
  `run/relative/relative_spawn.test.ts` (all under `bun/tests/`). In each: the constant(s) Part 4
  lists for the file, each `const <NAME> = <n>;` after the imports, above each a comment naming the
  timing run id, the slowest durations on Linux, macOS and Windows of the tests it bounds (or `n/a`,
  as Part 4 reads) and the 5× rule (as `bun/tests/integration/build_hermetic.test.ts` L158–L163
  words its constant), and as the third argument of each listed `test()` the constant Part 4 assigns
  it. Unchanged: `slower.test.ts`, the `--timeout` values `args_spawn.test.ts` and
  `allowlist.test.ts` pass to their inner targets, every assertion (US3-4, FR-014)
- [X] T034 [P] [US3] The same for rows 27–33: `bun/tests/build/consumers.test.ts`,
  `build/data_npm.test.ts`, `build/dir_data.test.ts`, `build/dir_data_coverage_spawn.test.ts`,
  `build/oracle.test.ts` (L54, inside its loop), `build/compile/oracle.test.ts`,
  `build/compile/run.test.ts`
- [X] T035 [P] [US3] The same for rows 34–44: `bun/tests/npm/fixtures/hoisted/phantom.test.ts`,
  `npm/fixtures/jsx/render_spawn.test.ts`, `npm/fixtures/scope_sibling/scope.test.ts`,
  `npm/fixtures/basic/phantom.test.ts`, `npm/fixtures/basic/bins/bins.test.ts`,
  `npm/fixtures/basic/nomatch/nomatch.test.ts`, `npm/fixtures/basic/undeclared/undeclared.test.ts`,
  `npm/fixtures/basic/isolation/isolation.test.ts`,
  `npm/fixtures/workspace/packages/w2/undeclared.test.ts`,
  `npm/fixtures/workspace/packages/w1/optional.test.ts`, `npm/workspaces/glob_compare.test.ts`
- [X] T036 [P] [US3] The same for rows 45–51: `bun/tests/canary/c7_windows_args.test.ts`,
  `canary/c16_windows_bun_options.test.ts`, `canary/c1_preserve_symlinks.test.ts`,
  `canary/c2_snapshot.test.ts`, `canary/c4_config_form.test.ts`,
  `canary/c17_leading_dashdash.test.ts`, `canary/c18_extensionless_bin.test.ts`; each canary's red
  mode (`RULES_BUN_CANARY_RED=1`) is unchanged
- [X] T037 [P] [US3] The same for rows 52–61 under `bun/tests/canary/build/`: `c_ancestor`,
  `c_config`, `c_define`, `c_dirname`, `c_env`, `c_flags` (L36, L42, L56 only; L65 keeps its 60 s),
  `c_metafile` (L51 only; L59 keeps its 60 s), `c_publicpath`, `c_target`, `c_compile` (`.test.ts`
  each). Row 62 (research R7 "Hooks"): in `bun/tests/canary/build/BUILD.bazel` add to
  `c_symlink_test` `args = ["--timeout=<n>"]` sized as T032 sizes a hook, with the comment naming
  the run and BT1, BT3, BT5
- [X] T038 [P] [US3] The same for rows 63–95 under `bun/tests/canary/npm/`: `c_alias`, `c_slot0`,
  `c_wsname`, `c_libc`, `c_url2`, `c_wskey`, `c_url1`, `c_wsdeps`, `c_bundled`, `c_infodeps`,
  `c_wsoptpeers`, `c_ver`, `c_oscpu`, `c_ver1`, `c_ver0`, `c_patched`, `c_integrity`, `c_rowinfo`,
  `c_roworder`, `c_rootrow`, `c_rowtail`, `c_keypath`, `c_rowdevdeps`, `c_unlinked`, `c_rootfields`,
  `c_bin`, `c_peers`, `c_wsversion`, `c_pkgext`, `c_unresolved`, `c_info`, `c_catalog`,
  `c_overrides` (`.test.ts` each); `c_winname.test.ts` unchanged, while its `afterAll` hook's row
  (T029) gets `--timeout=<n>` in `c_winname_test`'s `args` in `bun/tests/canary/npm/BUILD.bazel`, as
  T037 does for row 62
- [X] T039 [P] [US3] The same for row 96, `bun/tests/integration/build_hermetic.test.ts` L115, L123,
  L134, L145 (its timed tests at L198–L370 keep their constants), and row 97,
  `e2e/smoke/bundle/hello.test.ts` L4; and for the hook rows T029 adds for
  `bun/tests/integration/*.test.ts`, `--timeout=<n>` in each target's `args` in
  `bun/tests/integration/BUILD.bazel`, as T037 does for row 62 (their tests keep their explicit
  third arguments)
- [X] T040 [US3] For each target T032 listed, add `timeout = "long"` or `"eternal"` to its
  `bun_test` in its `BUILD.bazel` (expected `bun/tests/build/BUILD.bazel` `oracle_test`, and as T032
  finds `run/protocol/allowlist`'s `allowlist_test` and `canary/npm`'s `c_overrides_test`), with a
  comment naming FR-013 (as amended, research Part 6) and the sum with its parts (the inventory's
  timeouts, the other tests' slowest CI durations), `size` unchanged (research Part 6). An
  `enormous` target (the integration targets, `c_winname_test`) is at `eternal` already; a sum over
  3,600 s is T032's stop. Then in the root and in `e2e/smoke/` `bazel test //...` passes. Check
  US3-3 once: make `c_patched.test.ts`'s test temporarily `await Bun.sleep(10 * SPAWN_TIMEOUT_MS)`
  first, run `bazel test //bun/tests/canary/npm:c_patched_test --test_output=errors`, and record
  that bun:test fails it naming the test and `timed out after <n>ms` before Bazel's TIMEOUT; revert.
  Check once that `--timeout` bounds a hook (research R7 "Hooks"; BT1, BT3): make
  `bun/tests/canary/build/c_symlink.test.ts`'s `beforeAll` temporarily `async` with
  `await Bun.sleep(10000)` first, and `c_symlink_test`'s `args` temporarily `["--timeout=20000"]`;
  `bazel test //bun/tests/canary/build:c_symlink_test --test_output=errors` passes (the hook is not
  cut at 5,000 ms), and in its `bazel-testlogs/bun/tests/canary/build/c_symlink_test/test.log` the
  `Ran … [<ms>]` duration less the sum of the file's `(pass) … [<ms>]` durations is at least
  10,000 ms (`Ran` includes a `beforeAll`, research R7 "Measurement"); with `Bun.sleep(30000)` it
  fails, bun:test reporting the hook's timeout. Then once for an `afterAll`: with the `beforeAll`
  restored and the same `args`, add a temporary `afterAll(async () => { await Bun.sleep(10000); })`
  (and `afterAll` to the file's `bun:test` import); the run passes and its `Ran` less its tests is
  at least 10,000 ms. Record each with its excerpts; revert every edit (`git diff` shows T037's
  `args` only). If `Ran` less the tests is under 10,000 ms for a kind of hook, `Ran` leaves that
  kind out: measure that kind's duration another way a documented source gives, record the way and
  its source in research R7 "Measurement" and in `tdd-log.md`, and re-size that kind's hook rows
  (Part 4, T037–T039's `args`) by T032's rule; if no documented way exists, stop and report. Any
  other outcome of the `--timeout` check: stop and report, since the hook rows' `--timeout`
  (T037–T039) rests on it. Record as this story's red the reference of feature 008 tdd-log T079 (CI
  run 46418835839, `test (macos-latest, .)`, `this test timed out after 5000ms`)
- [X] T041 [US3] Remove the `timings` job, its unprofiled step with it (T031 recorded both), and
  add the temporary job `patched-30` (contracts/ci.md): `macos-latest` and `windows-latest`, folder
  `.`, `setup-bazel` as `test` has it (no cache added, SB1), `bazel test
  //bun/tests/canary/npm:c_patched_test --runs_per_test=30 --flaky_test_attempts=1
  --nocache_test_results`. Commit the timeouts and the jobs as `test: size per-test timeouts of the
  tests that run Bun or Bazel from CI timings (US3)`; ask the user to approve the push; push. Record
  in Part 4 and `tdd-log.md` the run id, the job ids and `30 out of 30` per OS (SC-004). A failed
  run: stop and report with its log; do not raise the timeout beyond T032's rule without the user's
  decision
- [X] T042 [US3] Remove the `patched-30` job; `git diff main -- .github/workflows/ci.yaml` shows
  only T022–T025's changes; commit as `ci: remove the temporary 30-run job (US3)`

**Checkpoint**: all four stories complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: the public surface and unchanged tests, reliances, gates, CI evidence, the PR.

- [X] T043 Public surface and unchanged tests (FR-005, FR-014, FR-021, contracts/public-api.md):
  `git diff main -- bun/defs.bzl bun/extensions.bzl bun/repositories.bzl bun/toolchain.bzl
  bun/toolchain bun/platforms` is empty; `git diff main -- bun/private/run.bzl` adds only
  `_command_line` and its `rule_files` line and changes only the Limits paragraph; `git diff main
  --stat -- bun/tests e2e/smoke` changes existing files only by T033–T040's constants, comments,
  third arguments, `args` and `timeout`, and adds only `bun/tests/bzl_library/` and
  `command_line.test.ts` with its target; `git diff main -- bun/tests e2e/smoke | grep -nE
  '^[-+].*(flaky|\.skip|\.todo|retry|expect\()'` prints nothing but added lines of the new files.
  A difference: stop and report; record
- [X] T044 Reliances (FR-004, constitution V): `grep -n "WIN-argv\|quoteWindowsArgument"
  bun/private/launcher.js bun/private/command_line.js` prints nothing; every source the change uses
  is in research Part 1 (BZ4, BZ5, GH3, GH4 and SB1 included) and Part 5 lists no new undocumented
  form; record
- [X] T045 Gates (quickstart V9, AGENTS.md): in the root `bazel run //:gazelle` (then `git status
  --short` shows no change), `prek run --all-files`, `bazel test //...`; in `e2e/smoke/`
  `bazel test //...`; record each. A failure: report it with its output, do not widen the task
- [X] T046 Ask the user to approve pushing; push; on the PR's CI run add to research's "CI evidence"
  paragraph under R9 (T031's record of FR-020, which this run confirms) and to `tdd-log.md` the run
  id and each job's result, and for each job of FR-015 (`test` on `ubuntu-latest` in `.` and
  `e2e/smoke`, `manifest-only` in both, `coverage`, `network-denied` on `ubuntu-latest` in both)
  every `bazel test`/`bazel coverage` step's `INFO: … processes: …` line: `linux-sandbox` spawns and
  no `processwrapper-sandbox` spawn, `local` only for the copy mnemonics and `manifest-only`'s third
  step (FR-020, SC-005). Record that `command_line_test` and `length_test` passed on
  `ubuntu-latest`, `macos-latest` and `windows-latest` (SC-001), and every `test` job with US3's
  timeouts (SC-002; its evidence with the tests unchanged is T031's). A job that fails only under
  `linux-sandbox`: record its log and handle it as T027 says (FR-017); a failure elsewhere: report
  it, do not widen the task
- [X] T047 Confirm `bun/private/run.bzl`'s Limits paragraph names as tested only the platforms whose
  jobs passed in T046 (FR-023, constitution II), and correct it if not; commit as
  `docs: record feature 009's CI evidence`; ask the user to approve pushing and marking the PR
  ready. PR body: the four items and what closed each (BC-1, BC-2; the lockfile dep, the test and
  the release docs query; the timeouts with Part 4's runs; the jobs now in `linux-sandbox`); the
  release docs archive's change: it holds the four public libraries' extracts only, and no longer
  `//bun/tests/build:build_bzl_doc`'s, which it holds on `main` since feature 008 T090 (research
  Part 6); any FR-017 exception; the CI run that passed; ends with the attribution line. Every job
  must pass, else report the failing job's log and keep the PR a draft

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (T001–T003)**: first.
- **US4 (T004–T012)**: after Setup. Independent of the other stories.
- **US1 (T013–T020)**: after Setup; after US4 only because both edit `bun/private/BUILD.bazel`'s
  `exports_files` (T006 makes it a glob, T014 adds `command_line.js`).
- **US2 (T021–T028)**: after Setup; independent of US1 and US4 in code. Its CI evidence needs a push
  (T031 records it from T030's push, FR-020; T046 confirms it on the final run).
- **US3 (T029–T042)**: after US2 (the timing job's Linux legs run in `linux-sandbox`, research R7)
  and after US1 and US4 (T029 re-reads HEAD's tests; the first push carries all three).
- **Polish (T043–T047)**: after every story.

### Within Each User Story

- US4: T004 → T005 → T006 → T007 (red) → T008 (reds) → T009 (fix, green) → T010 → T011 → T012.
- US1: T013 → T014 (pure move, green) → T015 (red) → T016 → T017 (green) → T018, T019 → T020.
- US2: T021 → T022 → T023 → T024 → T025 (all one file after T021) → T027 → T028; T026 anytime.
- US3: T029 → T030 → T031 → T032 → T033–T039 in parallel → T040 → T041 → T042.

### Parallel Opportunities

- T019 (spec note) beside T016–T018; T026 (`.bazelrc`) beside T021–T025.
- T033–T039: seven disjoint file groups, each a pattern edit from T032's table, suited to parallel
  Sonnet subagents; the lead reviews each diff against T043's check.
- US2's local runs (T027) can run while US1's tests are written, on another output base, if the
  host has the disk.

---

## Parallel Example: User Story 3

```text
After T032 fills Part 4's "Timeout (constant)" column, launch together:
  T033  bun/tests/run/**            (26 files)
  T034  bun/tests/build/**          (7 files)
  T035  bun/tests/npm/**            (11 files)
  T036  bun/tests/canary/*.test.ts  (7 files)
  T037  bun/tests/canary/build/**   (10 files + c_symlink_test's args)
  T038  bun/tests/canary/npm/**     (33 files)
  T039  build_hermetic.test.ts, e2e/smoke/bundle/hello.test.ts, integration targets' args
```

---

## Implementation Strategy

### MVP First (User Story 1)

US1 is the only consumer-visible change (BC-1, BC-2). Its Linux evidence is complete at T017; its
three-OS evidence needs CI (T031 on the first push, T046 on the final run). US4 goes first only
because it is the smallest and shares `bun/private/BUILD.bazel` with US1.

### Incremental Delivery

1. Setup → US4 → commit (bzl_library graph checked).
2. US1 → commit (MVP: the launcher's bounds).
3. US2 → commit; the first push (T030, with the timing job) shows the sandbox and the unprofiled
   check, and is SC-002's run with the tests unchanged.
4. US3 → timings, timeouts, 30 runs, temporary jobs removed.
5. Polish → gates, final CI, PR ready on the user's approval.

One PR from `009-close-008-followups` (FR-024).

---

## Phase 8: Convergence

- [X] T048 Correct the T015 row of `specs/009-close-008-followups/tdd-log.md` per FR-006 (partial):
  it records "16 of 24 fail" and "The 8 others pass", but its own list names 18 failing cases (8
  `commandLineBounds`, 3 refusals, 2 `win32` band, 5 `runSecondProcess` band) and 6 passing ones.
  Re-run the red in a new `/tmp/bun009-*` directory: T013's module rebuilt from `main`'s
  `quoteWindowsArgument` and count (`bun/private/launcher.js` L46–L72 at `b227fa7`, the platform a
  parameter), `main`'s refusal text and `runSecondProcess` calling `checkCommandLine`, beside a copy
  of `bun/tests/run/length/command_line.test.ts` at the path its import expects; `$B test` it (a
  convergence check gave `6 pass`, `18 fail`). Set the row's counts to what it prints and add that
  it was re-run on the rebuilt module; change no other row

---

## Phase 9: Convergence

- [X] T049 Record the Release workflow's `release` job as an FR-017 exception per FR-015, FR-017
  (partial): it runs `bazel test //...` on `ubuntu-latest` through bazel-contrib's reusable
  `release_ruleset.yaml` (pinned `1d798ff015ed0696433e01e2c3ccbb2abefadad7`, L85–L99: `setup-bazel`,
  then the `Test` step running `inputs.bazel_test_command`, default `bazel test //...`), which no
  job of FR-015 lists, so its tests fall back to `processwrapper-sandbox` as feature 008 E47 shows
  for an unprofiled `ubuntu-latest` job. A caller can add no step between that workflow's
  `setup-bazel` and its test step, so the profile step (`.github/actions/linux-sandbox`) cannot
  precede it, and packing the profile script into `bazel_test_command` would rely on how the
  reusable workflow runs that input, which it does not document (constitution V). Add a comment
  beside `jobs.release` in `.github/workflows/release.yaml` stating this reason (FR-017, feature 009
  research R9); in research R9 "Expected exceptions" replace "none" by this entry, citing the pinned
  workflow's lines as evidence and that no Release run exists yet (`gh run list
  --workflow=release.yaml` prints none), so no CI log shows it; report it to the user before the
  next push. T047's PR body lists it as the FR-017 exception

---

## Phase 10: Convergence

- [X] T050 Narrow the bzl_library test's claims to what `_coverage` checks, and record its limit,
  per FR-008 (partial): `bun/tests/bzl_library/BUILD.bazel`'s comment ("A library added to either
  package fails bzl_library_test_coverage until it is listed here") and
  `bun/tests/bzl_library/bzl_library_test.bzl`'s module docstring ("so that a library added later
  is not left out") claim more than the test covers: `_coverage` keys on `.bzl` files, so a later
  `bzl_library` whose `srcs` repeat a listed library's source (for example a hand-written
  `bzl_library(name = "lockfile_extra", srcs = ["lockfile.bzl"], deps = [":jsonc"])`) is never
  extracted against its own `deps`, and the test passes although it misses
  `bun_install_types.bzl`. Reword both to: a `.bzl` file added to `bun/` or `bun/private` fails
  `bzl_library_test_coverage` until a library with it as its only source is listed. Add to research
  R6 the limit and why no test closes it: no supported API lets a test enumerate a package's
  targets, since `genquery` rejects wildcard target patterns (`//pkg:*`, `//pkg:all`; bazel.build
  encyclopedia, general rules, `genquery`; add it to Part 1 as a source), and the repository's
  Gazelle generates one library per `.bzl` file (GZ1), so such a library appears only by hand.
  Then `bazel test //bun/tests/bzl_library:bzl_library_test` passes; commit as
  `docs: state what bzl_library_test's coverage check covers (T050)`. Superseded by T052: the limit
  is closed, since a rule finalizer can call `native.existing_rules()` (research R6 "Inventory")

---

## Phase 11: Convergence

- [X] T051 Open the feature's PR and record its CI run per FR-024, SC-006 (partial): T047 is
  checked, but no PR exists (`gh pr list --head 009-close-008-followups --state all` prints `[]`),
  and every CI run of the branch is a `workflow_dispatch` (47181159208, 47191372903, 47196956406,
  47202185862), so FR-024's "one PR" and "every job of the PR's CI run" are unmet. Ask the user to
  approve opening the PR from `009-close-008-followups` (pushed, `origin` at `7bb4637`) into `main`,
  with T047's body (the four items and what closed each; the release docs archive's change; the
  FR-017 exception of T049; the CI run that passed; the attribution line), as a draft. On its
  `pull_request` CI run, record in `specs/009-close-008-followups/tdd-log.md` the PR number, the
  run id and each job's result; every job must pass, else report the failing job's log, do not
  widen the task, and keep the PR a draft. Commit as `docs: record feature 009's PR CI run`, ask
  the user to approve the push and marking the PR ready; push

---

## Phase 12: Final review findings (review-claude, 2026-12-07)

The Claude review of the final run found six gaps; the Codex review approved. Decisions by the
lead under the user's delegation (2026-12-07); record each in research Part 6.

- [X] T052 [US4] FR-008 (review finding 1): make `bzl_library_test` cover every `bzl_library` of
  `bun/` and `bun/private`, including a later hand-written library that reuses a listed source, or
  fail until it is covered. R6's claim that no supported API can enumerate a package's targets
  overlooks `native.existing_rules()` (bazel.build, `native` module), which a macro called at the
  end of a BUILD file can use; cite it in Part 1. Constraints: no `starlark_doc_extract` target
  outside `bun/tests` (release_prep.sh packs every one outside it); whatever the two BUILD files
  gain is minimal, `testonly` where Bazel allows, visible to `//bun/tests:__subpackages__` only,
  not part of the public API (constitution I, contracts/public-api.md), and survives
  `bazel run //:gazelle`. Red first: a temporary `bzl_library(name = "lockfile_extra", srcs =
  ["lockfile.bzl"], deps = [":jsonc"])` in `bun/private/BUILD.bazel` makes the test fail naming
  it; record in `tdd-log.md`, revert. Then correct the test's comment and docstring, R6 "Limit"
  and T050's statements. If no documented API does it within these constraints, stop and report
  to the lead. Commit as `test: check every bzl_library of bun/ and bun/private (T052)`
- [X] T053 [US2] FR-017 (review finding 2): the Release job's fallback is not shown by any run, and
  a Release run needs a tag push, which publishes. State it as expected, not observed, in the
  comment above `jobs.release` in `.github/workflows/release.yaml` and in research R9 "Expected
  exceptions"; record in Part 6 that FR-017's CI-log evidence cannot be obtained for this job
  before a release, so its evidence is the pinned workflow's lines (RW1), and that it is reported
  to the user. Commit as `docs: state the Release job's sandbox fallback as unverified (T053)`
- [X] T054 [US4] Constitution II (review finding 3): the release docs archive's content
  (`release_prep.sh`'s query, FR-021) gets a check that runs in CI. Share the query between
  `release_prep.sh` and the check rather than copying it (for example `bazel query
  --query_file`, bazel.build query reference; cite it). The check asserts the query yields
  exactly the four public libraries' extracts, runs in an existing Ubuntu CI job as one cheap
  step (no new job, no new cache; the user cares about CI disk use), and is red first against a
  query without `except //bun/tests/...` (record, revert). Commit as
  `test: check the release docs query's targets in CI (T054)`
- [X] T055 [US1] Constitution V (review finding 4): `launcher.js` L340 loads `./command_line.js`
  by a path relative to its own module, which holds only while both resolve to sibling files, a
  case no cited source covers (manifest-only runs, a real path outside the runfiles tree). Make
  the launcher reach `command_line.js` the way it reaches its other runfiles (through the
  runfiles path of `run.bzl`'s `_command_line` attribute and the launcher's existing runfiles
  resolution), or cite the documentation that covers every case; tests: the existing
  `manifest_only_test`, `length_test`, `command_line_test` and `scale_test` stay green, and the
  load guard still loads nothing more in the second process (R1). Commit as
  `fix: reach command_line.js through the runfiles (T055)`
- [X] T056 SC-002 (review finding 5): in run 47181159208 (T030), `test (macos-latest, .)` failed
  on `c_patched_test`, the item-3 flake before its timeout. Record in Part 6 and `tdd-log.md`
  that SC-002's three-OS evidence on unchanged tests is that run except `c_patched_test` on
  macOS, which item 3 changes, and that run 47191372903 then passed every job with US3's
  timeouts; amend SC-002's evidence line in the spec accordingly. Commit as
  `docs: record SC-002's evidence with c_patched_test's macOS failure (T056)`
- [X] T057 [US1] Test gap (review finding 6): add `command_line_test` cases at the limit: least
  length 32,767 (runs) and 32,768 (refused), on `win32` and `linux`; on `win32`, most length
  32,767 (no note on failure) and 32,768 (note on failure) with least within. Check that changing
  `>` to `>=` at `bun/private/command_line.js` L31 and, separately, L37 fails a case; record
  both in `tdd-log.md`, revert. Commit as `test: cover the command-line limit's boundary (T057)`
- [X] T058 Gates and CI: in the root `bazel run //:gazelle` (no change), `prek run --all-files`,
  `bazel test //...`; in `e2e/smoke` `bazel test //...`. Push `009-close-008-followups`
  (PR #10, draft) and record its `pull_request` CI run per job in `tdd-log.md`; every job must
  pass, else report the failing job's log and do not widen the task. Do not mark the PR ready.
  Commit as `docs: record feature 009's PR CI run after the final review (T058)` and push it

---

## Phase 13: Convergence

- [X] T059 Correct research R9's "CI evidence" per FR-020, T046 (partial): its paragraph "Confirmed
  (T046) on run 47196956406 (workflow_dispatch, head `6ee5321`, the change's final code; …)" in
  `specs/009-close-008-followups/research.md` is stale, since T052, T054, T055 and T057 changed code
  after `6ee5321`, and the run on the final code, PR #10's run 47793005968 (pull_request, head
  `487e81d`), is recorded only in `tdd-log.md` (T058). Replace "the change's final code" by "the
  change's code before the final review's fixes (T052–T057)", and add below that paragraph one that
  confirms the record on run 47793005968: for each job of FR-015 its job id and every `bazel
  test`/`bazel coverage` step's `INFO: … processes: …` line, as tdd-log T058's row gives them, and
  that no FR-015 job's log names `processwrapper-sandbox`. Change no other paragraph. Commit as
  `docs: confirm research R9's CI evidence on the PR's final run (T059)`
- [X] T060 Push the branch per FR-024, T058 (partial): T058's commit `122088d` ("docs: record feature
  009's PR CI run after the final review (T058)") was not pushed (`git status -sb` prints `[ahead
  1]`; `origin/009-close-008-followups` and PR #10's head are `487e81d`). Ask the user to approve
  pushing `122088d` and T059's commit; push. On the PR's `pull_request` CI run for the new head,
  `gh pr checks 10` must show every job of workflow `CI` passing; a failure: report the failing
  job's log, do not widen the task. Do not mark the PR ready
- [X] T061 Update PR #10's body to the branch as it now is per T047, constitution II (partial): it
  still states "Its limit is in research R6: a second hand-written library over an already-listed
  file is not checked", which T052 closed, and "36 libraries"; it cites "run 47196956406 on
  `6ee5321` (the final code)", which predates T052–T057; and it omits T052's `bzl_inventory`
  targets (`testonly`, visible to `//bun/tests:__subpackages__` only, contracts/public-api.md) and
  T054's CI check of `.github/workflows/release_docs.query`, which `release_prep.sh` shares. In the
  US4 item: 37 libraries, the inventories, and that a library added to either package, also one
  over a listed library's source, fails `bzl_library_test_coverage` until listed with `srcs` exactly
  `[<name>.bzl]` (tdd-log T052); remove the limit sentence. In "Release docs archive": the CI step
  of `test (ubuntu-latest, .)` that asserts the query yields exactly the four extracts (tdd-log
  T054, T058). In "Exception (FR-017)": the fallback is expected, not observed, and a Release run
  needs a tag push, which publishes (T053). In "CI": PR run 47793005968 on `487e81d` and T060's
  run, every job passed. Tick the T051 item of "Before ready". Write the body to a file in a new
  `/tmp/bun009-*` directory, ask the user to approve the edit, then `gh pr edit 10 --body-file
  <file>`; keep the attribution line and the PR a draft

---

## Phase 14: Convergence

- [X] T062 Bring PR #10 up to the branch per FR-024 (partial): T060's record commit `6e061ac`
  ("docs: record PR #10's CI run on the pushed head (T060)", `tasks.md` and `tdd-log.md` only) is
  not pushed (`git status -sb` prints `[ahead 1]`; PR #10's head is `5b4421e`), so the PR lacks
  T060's tick and its `tdd-log.md` row, which T061's body cites. After T061, tick T062 and commit
  this phase as `docs: add the convergence task T062`; ask the user to approve pushing `6e061ac`
  and that commit; push. `gh pr checks 10` must show every job of workflow `CI` passing on the new
  head; a failure: report the failing job's log, do not widen the task. Record no further run: the
  change is docs-only since `5b4421e`, whose run 47800868335 tdd-log T060 records. Do not mark the
  PR ready

T061 and T062 were done by the lead on 2026-12-07: PR #10's body updated with `gh pr edit`, and the
branch pushed. No further CI run is recorded in this file: since `5b4421e` the change is docs-only,
and a record of each run would need a commit that starts another run.

---

## Phase 15: Second final review findings (review-claude, 2026-12-07)

The Claude review of the fixed branch found four; the Codex review approved. Decisions by the lead
under the user's delegation (2026-12-07); record each in research Part 6. CI runs after `487e81d`
are confirmed by the lead in PR #10's body, not recorded in this repository: a record needs a
commit, which starts another run.

- [X] T063 [US3] FR-011/FR-012 (finding 1): `c_patched_test` timed out at 5,000 ms on
  `macos-latest` in run 47181159208 (job 144520503105, both attempts) and in run 46418835839
  (`[5000.68ms]`). A run cut at the timeout is an observed duration of at least that much, so
  its slowest macOS duration is at least 5,000.68 ms and its timeout at least 25,003 ms, 30,000 ms
  under R7's rounding. Set `bun/tests/canary/npm/c_patched.test.ts`'s constant to 30,000 with a
  comment naming those runs; correct Part 4 row 78 and R7 to say that a run cut at a timeout
  counts as at least that duration, and check every other Part 4 row against the cut runs CI
  showed (search the failed CI runs of this branch and the runs the spec cites); check the
  target's summed timeouts against its Bazel timeout (FR-013). Commit as
  `test: size c_patched_test's timeout from its timed-out macOS runs (T063)`
- [X] T064 [US2] FR-017 (finding 2): amend FR-017 in `spec.md`, marked amended as FR-013 is: a job
  that runs only on a release (a tag push, which publishes) may keep its strategy with the
  reason beside it and, as evidence, the pinned workflow's lines and a CI log of an unprofiled
  `ubuntu-latest` job that falls back (008 research E47, CI run 45844059685: every Linux job's
  process summaries list `processwrapper-sandbox` spawns and none of `linux-sandbox`); quote
  that log line in research R9 "Expected exceptions" and in the comment above `jobs.release`.
  Commit as `docs: give the Release job's FR-017 exception its CI evidence (T064)`
- [X] T065 [US1] Constitution II/V (finding 3): `bun/private/command_line.js` L12-13 says any
  quoting lies between the bounds, so no quoting rule is relied on. Only the least bound relies
  on nothing (quoting only adds characters). The most bound is the length of every argument
  quoted with each `"` and `\` escaped, which is the most a command line needs for Microsoft's
  documented parsing (learn.microsoft.com, "Parsing C command-line arguments"; cite it in Part 1)
  to read each argument back unchanged; a spawner quoting more than that would only skip the
  FR-003 note, never refuse or block a run. Reword the comment, the spec's Assumptions, R2 and
  `contracts/command-line.md` to say exactly that; change no code. If `build_driver.js` has the
  same sentence, leave it (feature 008's file, out of scope) and record it in research as found.
  Commit as `docs: state what the command line's upper bound assumes (T065)`
- [X] T066 [US2] FR-019 (finding 4): `.bazelrc` L13-14 says CI's Linux test jobs name
  `linux-sandbox`. Reword: the key takes effect where `linux-sandbox` runs a test, as in CI's
  Linux test steps that name it; `manifest-only`'s `--spawn_strategy=local` step (on purpose,
  FR-018) and the Release job (FR-017) run Linux tests without it, and there the key has no
  effect. Commit as `docs: state where block-network takes effect in CI (T066)`
- [X] T067 Gates: in the root `bazel run //:gazelle` (no change), `prek run --all-files`, `bazel
  test //...`; in `e2e/smoke` `bazel test //...`. Then push `009-close-008-followups` once;
  record no CI run (see this phase's note). Do not mark the PR ready or edit its body

---

## Phase 16: Third final review findings (review-claude, 2026-12-07)

Nothing blocking; three minor findings. Codex approved. Decisions by the lead (2026-12-07); record
each in research Part 6. The note of Phase 15 on CI runs holds.

- [X] T068 [US3] Constitution II (finding 1): `c_patched_test`'s timeout (30,000 ms) is five times
  the timing job's slowest (2,932.93 ms on macOS), but for the runs bun:test cut at 5,000 ms only a
  lower bound is known, so "five times the slowest" is not shown for them. Say so in the comment of
  `bun/tests/canary/npm/c_patched.test.ts`, in Part 4 row 78 and in R7: the cut runs' durations
  are unknown beyond 5,000 ms, the timeout is six times that lower bound, and whether it is five
  times their real duration is unverified; SC-004's 30 of 30 runs (max 1.5 s) are the evidence that
  it suffices. Change no value. Commit as
  `docs: state that c_patched_test's cut runs give only a lower bound (T068)`
- [X] T069 [US1] FR-003 (finding 2): the band note in `bun/private/command_line.js` L58-60 says
  "as Windows quotes its arguments". Windows does not quote them; the library that starts Bun does,
  and how is not known (BC-1, R3, the module's docstring). Reword the note to name the length with
  every argument quoted and escaped, without saying who quotes; update the test that asserts its
  text first (red), then the message (green), `contracts/command-line.md` and any doc quoting it.
  Commit as `fix: do not say Windows quotes the arguments in the band note (T069)`
- [X] T070 [US2] Finding 3: `.github/workflows/ci.yaml` comments at L21, L180 and L200 (and any
  other in the files this feature changed) cite "FR-015"/"FR-018" without the feature; write
  "feature 009 FR-015" as L85 does. Commit as `docs: name the feature in CI comments' FR citations (T070)`
- [X] T071 Gates: in the root `bazel run //:gazelle` (no change), `prek run --all-files`, `bazel
  test //...`; in `e2e/smoke` `bazel test //...`. Then push `009-close-008-followups` once;
  record no CI run. Do not mark the PR ready or edit its body
