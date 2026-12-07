# Implementation Plan: Close Feature 008's Follow-ups

**Branch**: `009-close-008-followups` (from `main` at `b227fa7`) | **Date**: 2026-12-04 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/009-close-008-followups/spec.md`

## Summary

US1: the launcher's length decision moves into a new side-effect-free module,
`bun/private/command_line.js`, which `launcher.js` imports dynamically in its first process only,
so the load guard the second process preloads loads nothing more (research R1). The module bounds
the command line as `build_driver.js` does since 008 T123 (least: no argument quoted; most: every
argument quoted, each `"` and `\` escaped), refuses only above the least length, on every OS, and on
Windows in the band between the bounds starts Bun and names the limit when the run fails (R2).
`command_line_test` calls it with the platform and a replaced spawn on every OS, red first (R3).
The `bun_binary`/`bun_test` docs and feature 002's R2 are updated; `long_cmdline_test` is unchanged
(R4).

US4: `//bun/private:lockfile` gains `:bun_install_types`. Gazelle does not add it because
bazel-skylib's Gazelle plugin declares `deps` neither mergeable nor resolvable, so Gazelle never
updates `deps` of an existing `bzl_library` (research R5, E4). A new package
`bun/tests/bzl_library` runs `starlark_doc_extract` on each of the 37 libraries' sources with the
library as `deps`, and a skylib `unittest` fails for any `.bzl` file of `bun/` or `bun/private`
that no listed library covers, and for any library of either package not listed, which each
package's `testonly` `bzl_libraries` target names through a finalizer macro over
`native.existing_rules()` (R6; T052, after the final review). A probe on `main` shows the lockfile gap as the only one (E1).

US3: the inventory of tests under bun:test's default 5,000 ms that start Bun or Bazel (research
Part 4) is timed in a temporary CI job on the three runners, with bun:test's timeout lifted
through `--test_arg=--timeout=` so no duration is cut at 5 s (R7). Each listed test then gets the
documented third argument of `test()`, at least five times its slowest CI duration and never under
5,000 ms, with a comment naming the run (a listed hook, its target's `--timeout` argument), and each
target's inventory timeouts plus its other tests' slowest CI durations are checked against its
Bazel timeout (R7; FR-013 as amended, research Part 6). `c_patched_test`'s 30-run evidence on macOS
and Windows comes from a temporary job removed before merge (R8).

US2: the AppArmor profile step of `network-denied` becomes a local composite action,
`.github/actions/linux-sandbox`, used by `network-denied`, the Linux legs of `test`,
`manifest-only` and `coverage`. Each of their test steps names `--spawn_strategy=linux-sandbox`
with bazel-lib's three copy mnemonics local (R9). Local runs of the coverage and manifest-only
commands under `linux-sandbox` pass (E2, E3), so no job is expected to need FR-017's exception.

## Technical Context

**Language/Version**: JavaScript run by Bun 1.4.4 (`launcher.js`, the new `command_line.js`);
TypeScript tests run by Bun 1.4.4; Starlark on Bazel 9.2.0 (`.bazelversion`,
`bazel_compatibility = [">=9.2.0"]`); GitHub Actions workflow YAML

**Primary Dependencies**: no `bazel_dep` change. Native `starlark_doc_extract` (B31); bazel-skylib's
`build_test` and `unittest` (B32, SK1); bazel-lib's `bzl_library` (as today); GitHub composite
actions (GH2) and matrix `include` (GH3)

**Storage**: N/A

**Testing**: `bun_test` (`//bun/tests/run/length:command_line_test` NEW; `length_test` and every
test of features 002–008, unchanged except US3's timeouts: per-test, a hook's target's `--timeout`,
a target's `timeout`); skylib `build_test` and `unittest`
(`//bun/tests/bzl_library:bzl_library_test` NEW); CI on `ubuntu-latest`, `macos-latest`,
`windows-latest`, with two temporary measurement jobs (R7, R8) removed before merge

**Target Platform**: as `main` (linux-x64, linux-aarch64 glibc/musl, darwin-x64, darwin-aarch64,
windows-x64); CI runners as above

**Project Type**: Bazel ruleset (library)

**Performance Goals**: no new bound. The launcher adds one module import in its first process.
`scale_test`'s bound keeps holding

**Constraints**: no undocumented quoting rule relied on: the refusal on none, the band note's
upper bound on MS1 (FR-004 as amended, constitution V); only documented bun:test APIs
(the per-test timeout as `test()`'s third argument; `setDefaultTimeout` is not on bun.com, and
`jest.setTimeout()` is only named there, BT1–BT3); no test marked flaky, retried or weakened
(FR-014); public API unchanged (FR-021); shell-free (VI); English; test-first (`tdd-log.md`)

**Scale/Scope**: `command_line.js` (~80 lines, NEW); `launcher.js` (the length block and the spawn,
~25 lines); `run.bzl` (one private attribute, the Limits paragraph); `bun/BUILD.bazel` and
`bun/private/BUILD.bazel` (`exports_files`, one dep); `bun/tests/bzl_library/` (NEW: BUILD, macro,
unittest); per test file of the inventory, the timeout constant(s) Part 4 names with their comments,
and per listed hook its target's `--timeout` (Part 4); `ci.yaml` and
`.github/actions/linux-sandbox/action.yml` (NEW); `.bazelrc` (one comment)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Public API Boundary | No rule, attribute, symbol or generated target changes; the `bzl_libraries` targets T052 adds to `bun/` and `bun/private` are `testonly` and visible to `//bun/tests:__subpackages__` only; `command_line.js` lives in `bun/private/`, tests in `bun/tests/`; the `exports_files` added for the test are visible to `//bun/tests:__subpackages__` only ([contracts/public-api.md](contracts/public-api.md)) | PASS |
| II. Tested Claims | BC-1/BC-2 are covered by `command_line_test` on the three CI runners and `length_test`; the docs name those platforms and claim nothing on the band beyond what the replaced spawn shows (R4); the bzl_library test is red on `main` (E1); the timeouts' sizes cite CI runs; the sandbox claim cites the first CI run's process summaries, and US2-4's fail-at-start claim that run's unprofiled step (FR-020) | PASS |
| III. Pinned, Verified Downloads | No download added or changed | PASS |
| IV. Minimum Dependency Versions | No `bazel_dep` change; `e2e/smoke` unchanged except per-test timeouts of its own tests if listed | PASS |
| V. Supported APIs Only | The launcher's refusal relies on W1 and arithmetic only, and the band note's upper bound on MS1 (R1, T065); `bzl_inventory` on symbolic-macro finalizers and `native.existing_rules()` as documented (MC1, NA1; T052); bun:test's timeout through the documented third argument (BT1); `starlark_doc_extract` as documented (B31); the CI route is 008's (B4, U1–U3) packaged as a documented composite action (GH2), with matrix `include` and `timeout-minutes` as GitHub documents them (GH3, GH4); Gazelle's source is read only to explain FR-009, not relied on (R5) | PASS |
| VI. Shell-Free Actions | No action added; tests are `bun_test`, `build_test` and skylib `unittest` | PASS |
| VII. Releases Come From Tags | No release step | PASS |

No violation. Post-design re-check (after Phase 1): unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/009-close-008-followups/
├── plan.md              # This file
├── research.md          # Phase 0: sources, experiments E1–E5, decisions R1–R9, inventory (Part 4)
├── data-model.md        # Phase 1: bounds and outcomes, inventory entry, coverage table, CI jobs
├── quickstart.md        # Phase 1: validation runs V1–V10
├── contracts/
│   ├── public-api.md    # what consumers observe (BC-1, BC-2, docs)
│   ├── command-line.md  # bun/private/command_line.js: functions, messages, exit statuses
│   └── ci.md            # each CI job's test steps before and after
├── tdd-log.md           # implementation: each red before its change
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
bun/
├── BUILD.bazel                       # exports_files(glob(["*.bzl"])) to //bun/tests:__subpackages__
└── private/
    ├── command_line.js               # NEW  MAX_COMMAND_LINE, commandLineBounds, checkCommandLine,
    │                                 #      runSecondProcess (contracts/command-line.md)
    ├── launcher.js                   # quoteWindowsArgument and commandLineLength removed; main()
    │                                 # imports command_line.js dynamically
    ├── run.bzl                       # _command_line attribute, in the runfiles; Limits paragraph
    └── BUILD.bazel                   # lockfile deps += :bun_install_types; exports_files covers
                                      # every .bzl and command_line.js

bun/tests/
├── run/length/
│   ├── command_line.test.ts          # NEW (R3)
│   └── BUILD.bazel                   # command_line_test
├── bzl_library/                      # NEW package (R6)
│   ├── BUILD.bazel                   # bzl_library_test over the 36 libraries
│   └── bzl_library_test.bzl          # macro: starlark_doc_extract per library, build_test,
│                                     # coverage unittest
└── <inventory files>                 # a timeout constant with its CI evidence (Part 4)

e2e/smoke/<inventory files>           # the same, if listed

.github/
├── actions/linux-sandbox/action.yml  # NEW composite action: AppArmor profile, sysctl, bazel shutdown
└── workflows/ci.yaml                 # test/manifest-only/coverage Linux steps name linux-sandbox;
                                      # network-denied uses the action; temporary timing jobs (R7, R8)
.bazelrc                              # the block-network comment (FR-019)
.github/workflows/release_prep.sh     # docs query excludes //bun/tests/... (research Part 6)
specs/002-bun-binary-test/research.md # R2 marked superseded by 009 R1 (FR-004)
```

**Structure Decision**: existing layout (constitution I). The decision module is a sibling of
`launcher.js` because the launcher cannot be imported by a test (as non-main module it registers
the load guard), and `driver_test` imports `build_driver.js` the same way (R1).

## Phases after this plan

1. **US4** (smallest, independent): the bzl_library test, red on `main` (V3), then the dep and
   `exports_files`; `bazel run //:gazelle` leaves it (V4).
2. **US1**: move today's decision verbatim into `command_line.js` (all tests green), then
   `command_line_test` red on the refusal's wording and the band cases (V1), then the bounds (V2);
   docs; 002 R2 note.
3. **US2**: composite action; flags on each Linux test step; local runs of each step's command under
   `linux-sandbox` (V5).
4. **US3**: temporary timing job (V6, a push the user approves; its CI run, the change's first, is
   FR-020's record of the process summaries and of the unprofiled step, V8, and SC-002's with the
   tests unchanged); timeouts sized and applied; temporary 30-run job (V7), which replaces the
   timing job; then removed.
5. Final CI run with everything: process summaries confirmed (V8); gates (V9, V10); PR.

## Decisions taken in planning

All by the lead under the user's delegation (2026-12-04), recorded in research Part 3:

- **R1 module, not shared with the driver**: `build_driver.js` keeps its own `commandLineBounds`;
  sharing would add an input to every `BunBuild`/`BunCompile` action, which item 1 does not cover.
- **R7 timeout floor**: a listed test's timeout is at least 5× its slowest CI duration and never
  below 5,000 ms, so no test gets a tighter bound than today; rounded up to a multiple of 5 s.
- **R7 form**: `test()`'s third argument, as feature 008's tests; no file-wide setter:
  `setDefaultTimeout` is not on bun.com, and `jest.setTimeout()` is only named there, without its
  argument, scope or an example (research R7, BT1).
- **R9 composite action**: one definition of the AppArmor step for the four jobs, including
  `network-denied`, whose commands do not change.

## Complexity Tracking

No constitution violation to justify.
