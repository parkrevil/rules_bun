# TDD Log: Feature 009

Every behavior's test is recorded here failing for the expected reason before the change that makes
it pass (FR-022). US2's and US3's reds are the CI runs feature 008 recorded (T027, T040): US2's, run
45844059685, whose Linux jobs' process summaries list `processwrapper-sandbox` and no
`linux-sandbox` (feature 008 E47); US3's, run 46418835839, where `c_patched_test` timed out at
bun:test's default (feature 008 tdd-log T079). A red that fails for a reason other than the one
under test (a typo, a missing `load`) does not count: the test is fixed and run again.

| Task | Target | Command | Platform | Result | Excerpt |
|---|---|---|---|---|---|
| T003 | `//...` (root, 646 tests) | `bazel test //...` | linux-x64 (WSL2) | green | `Executed 37 out of 646 tests: 642 tests pass and 4 were skipped.` |
| T003 | `//...` (`e2e/smoke`, 7 tests) | `cd e2e/smoke && bazel test //...` | linux-x64 (WSL2) | green | `Executed 0 out of 7 tests: 7 tests pass.` |
| T007 | `//bun/tests/bzl_library:bzl_library_test` | `bazel test //bun/tests/bzl_library:bzl_library_test`; `bazel build --keep_going //bun/tests/bzl_library:all` | linux-x64 (WSL2) | red (US4-1) | only error: `in deps attribute of starlark_doc_extract rule //bun/tests/bzl_library:bun_private_lockfile_doc: missing bzl_library targets for Starlark module(s) //bun/private:bun_install_types.bzl`; `bzl_library_test_coverage PASSED` |
| T008 | `//bun/tests/bzl_library:bzl_library_test_coverage` | temporary `bun/private/zz_probe.bzl` and its `bzl_library` from `bazel run //:gazelle`, unlisted; `bazel test //bun/tests/bzl_library:bzl_library_test_coverage --test_output=errors` | linux-x64 (WSL2) | red (US4-3) | `bun/private/zz_probe.bzl: no bzl_library listed in //bun/tests/bzl_library:BUILD.bazel has it as its source; add the library to the list` |
| T008 | `//bun/tests/bzl_library:bzl_library_test_coverage` | temporary `bzl_library(name = "zz_other", srcs = ["zz_probe.bzl"])`, listed in the test; the same command | linux-x64 (WSL2) | red (FR-008) | `//bun/private:zz_other: srcs must be exactly [zz_other.bzl] of its own package, so that bzl_library_test extracts every source`; probes removed |
| T009 | `//bun/tests/bzl_library:bzl_library_test` | `bazel test //bun/tests/bzl_library:bzl_library_test` | linux-x64 (WSL2) | green | `Executed 2 out of 2 tests: 2 tests pass.` |
| T009 | Gazelle keeps the dep (FR-009, V4) | `git add -A bun && bazel run //:gazelle && git diff --exit-code` | linux-x64 (WSL2) | green | exit 0, no unstaged change |
| T012 | release docs query (FR-021) | in a clean worktree of `89b5c8e`: `bazel --output_base=/tmp/bun009-release-ob query 'kind("starlark_doc_extract rule", //...) except //bun/tests/...'` | linux-x64 (WSL2) | green | exactly `//bun:defs.doc_extract`, `//bun:extensions.doc_extract`, `//bun:repositories.doc_extract`, `//bun:toolchain.doc_extract` |
| T014 | `//bun/tests/run/...`, `//bun/tests:all`, `//bun/tests/build:driver_test` (pure move) | `bazel test //bun/tests/run/... //bun/tests:all //bun/tests/build:driver_test` | linux-x64 (WSL2) | green | `Executed 38 out of 117 tests: 117 tests pass.` |
| T015 | `//bun/tests/run/length:command_line_test` (module as moved by T013) | `bazel test //bun/tests/run/length:command_line_test --test_output=all` | linux-x64 (WSL2) | red (US1-1, US1-2; FR-006) | 16 of 24 fail: the 8 `commandLineBounds` cases `TypeError: commandLine.commandLineBounds is not a function`; the refusal on `win32`, `linux`, `darwin` `Expected substring: "…is at least 32772 characters long, over the limit of 32767"` / `Received message: "…is 32772 characters long…"`; the `win32` band cases `…is 40004 characters long, over the limit of 32767` (the MSVCRT count refuses); the 5 `runSecondProcess` band cases (refused). The 8 others pass: `win32` within, `linux`/`darwin` band `"within"` (FR-002), `win32` within exit 3, `linux` band exit 3, `win32` within throwing spawn |
| T017 | `command_line_test`, `length_test` (unchanged) | `bazel test //bun/tests/run/length:command_line_test //bun/tests/run/length:length_test` | linux-x64 (WSL2) | green | `Executed 2 out of 2 tests: 2 tests pass.` |
| T017 | `//bun/tests/run/...`, `//bun/tests:all`, `//bun/tests/build/...`, `scale_test` (FR-005) | `bazel test //bun/tests/run/... //bun/tests:all //bun/tests/build/... //bun/tests/integration:scale_test` | linux-x64 (WSL2) | green | `Executed 46 out of 249 tests: 249 tests pass.` |
