# Quickstart: validating feature 009

Run from the repository root on Linux unless a step says otherwise. Each red result goes into
`tdd-log.md` with the command and its output before the change that turns it green.

## Prerequisites

- Bazelisk with `.bazelversion` 9.2.0; `prek`.
- A Linux host where `linux-sandbox` runs (WSL2 does: research E2, E3), for V5.
- For V6–V8: a push of the branch, which the user approves.

## V1 — US1 red

1. Create `bun/private/command_line.js` with `main`'s decision moved verbatim, switch
   `launcher.js` to it ([contracts/command-line.md](contracts/command-line.md)), and run
   `bazel test //bun/tests/run/...`: all pass (a pure move).
2. Add `//bun/tests/run/length:command_line_test` (research R3).
   `bazel test //bun/tests/run/length:command_line_test`: **fails** on the refusal cases' wording
   (`at least <least> characters long` expected, the move says "is N characters long"), on the
   `win32` band cases (newline and vertical-tab arguments, `"unknown"` expected, the move refuses)
   and on the `runSecondProcess` band cases; the `"within"` cases (FR-002, unchanged) pass.

## V2 — US1 green

Replace the quoting count with `commandLineBounds` and add `runSecondProcess`.
`bazel test //bun/tests/run/...`: all pass, `command_line_test` and `length_test` among them
(`length_test` unchanged).

## V3 — US4 red, then green

1. Add `bun/tests/bzl_library/` and the `exports_files` (research R6), not yet the dep.
   `bazel test //bun/tests/bzl_library:all`: **fails** with
   `missing bzl_library targets for Starlark module(s) //bun/private:bun_install_types.bzl`
   for `//bun/private:lockfile` (US4-1).
2. Check the coverage unittest's two reds (FR-008, tasks T008): (a) a temporary `.bzl` file in
   `bun/private` with its `bzl_library` (made by `bazel run //:gazelle`) and not listed in the test
   → the unittest fails naming the file (US4-3); (b) a second temporary `bzl_library`, added by
   hand, whose `srcs` is that same file and whose name differs from it, listed in the test →
   `bazel test //bun/tests/bzl_library:bzl_library_test_coverage` fails naming the library (its
   `srcs` is not `[<name>.bzl]`); (c) the same library, not listed, declared at the end of
   `bun/private/BUILD.bazel` after the `bzl_inventory` call → the unittest fails naming it (T052).
   Remove every probe edit.
3. Add `:bun_install_types` to `lockfile`'s deps: `bazel test //bun/tests/bzl_library:all` passes.

## V4 — the fix survives Gazelle

`git add -A bun && bazel run //:gazelle && git diff --exit-code` after V3: no unstaged change
anywhere in the tree (research R5, tasks T009). V3's edits are staged first, so the diff shows only
what Gazelle writes.

## V5 — each CI test step under `linux-sandbox`, locally

With `S="--spawn_strategy=linux-sandbox --strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local"`:

| Folder | Command | Expected |
|---|---|---|
| `.` | `bazel test //... $S` | all pass; summary lists `linux-sandbox`, no `processwrapper-sandbox` |
| `.` | `bazel test //... --noenable_runfiles $S` | the same |
| `.` | `bazel coverage --combined_report=lcov //bun/tests/run/protocol/coverage:coverage_test $S` | passes (E2) |
| `.` | the conformance 1.4.2, `env_inherit_set_test` (with `RULES_BUN_INHERITED=set RULES_BUN_BOTH=inherited`) and `reproducible_test --nocache_test_results` commands of `ci.yaml` plus `$S` | pass |
| `e2e/smoke` | `bazel test //... $S`; `bazel test //... --noenable_runfiles $S` | pass |

A failure here is recorded with its log and handled by FR-017 before any push.

## V6 — timings (CI, temporary `timings` job)

Push with the `timings` job ([contracts/ci.md](contracts/ci.md)): three OSes × the groups `tests`,
`bazel-in-bazel` and `smoke` (research R7 "Measurement", "Job size"). From its nine artifacts, the
slowest `(pass) <name> [<ms>]` per listed test and OS, and each listed hook's duration (its file's
`Ran … [<ms>]` less its tests' durations, research R7; T040 checks that `Ran` includes the hooks),
go into research Part 4 with run and job ids; an OS where a test or hook cannot run reads
`n/a (incompatible)` or `n/a (skipped)` (FR-011). The other tests of each listed target give the
target sums (FR-013). This run is the change's first CI run: V8 is read from it, and its `test`
jobs, with the tests of features 002 to 008 unchanged, are SC-002's three-OS evidence. No run may
fail and no leg may reach its `timeout-minutes`; either is a finding, reported. The one exception is
a failed run of `source_node_modules_test`, out of scope (spec Assumptions): it is recorded and
reported, and the measurement continues (research R7).

## V7 — timeouts applied; 30 runs (CI, temporary `patched-30` job)

1. Each file of Part 4 gets the constant(s) Part 4 names, their comments and third arguments; each
   target with a listed hook its `--timeout` argument; any target whose sum under FR-013 (research
   R7 "Target sums") exceeds its Bazel timeout its `timeout` attribute. Locally: `bazel test //...`
   in both folders.
2. Push with `patched-30`, `timings` removed: 30 of 30 pass on `macos-latest` and on
   `windows-latest` (SC-004). Record run and job ids.

## V8 — process summaries (CI, the first run with US2)

From the run of V6, the change's first CI run (FR-020's record; V10's run confirms it): for each job
of [contracts/ci.md](contracts/ci.md), each `bazel test` or `bazel coverage` step's `INFO: …
processes: …` line names `linux-sandbox` and no `processwrapper-sandbox` (FR-020); and the unprofiled
step of `timings`' `smoke` leg on `ubuntu-latest` passed its assertion: Bazel failed at the start of
the build with an error naming `linux-sandbox` (US2-4, research R9 "Unprofiled check"). Recorded in
research with ids.

## V9 — gates (AGENTS.md)

In the root: `bazel run //:gazelle`, `prek run --all-files`, `bazel test //...`; in `e2e/smoke/`:
`bazel test //...`. All pass, with no diff left by Gazelle.

## V10 — final CI

The temporary jobs removed; every job of the PR's CI run passes on Linux, macOS and Windows
(FR-024, SC-006).
