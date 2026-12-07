# Contract: CI jobs (research R7–R9)

`SANDBOX` below stands for
`--spawn_strategy=linux-sandbox --strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local`.
`PROFILE` stands for `uses: ./.github/actions/linux-sandbox` with `working-directory:` the job's
folder, placed right after `setup-bazel`.

## Composite action `.github/actions/linux-sandbox/action.yml`

| Field | Value |
|---|---|
| `inputs.working-directory` | required; the folder whose Bazel runs next |
| steps | one `run` step, `shell: bash`, `working-directory: ${{ inputs.working-directory }}`: `network-denied`'s script on `main` verbatim (sysctl printed; profile `abi <abi/4.0>`, `include <tunables/global>`, `<install_base>/linux-sandbox flags=(unconfined) { userns, }`; `sudo apparmor_parser -r`; `bazel shutdown`) |
| comment | its purpose and sources (feature 008 R14, G3, U1–U3; 009 R9) |

## Jobs

| Job (leg) | Before (`main`) | After |
|---|---|---|
| `test` (ubuntu-latest, `.`) | `bazel test //...`; `… conformance_1_4_2_test …`; `… env_inherit_set_test`; `… reproducible_test --nocache_test_results` | `PROFILE` (`if: runner.os == 'Linux'`); each of the four adds `${{ matrix.sandbox }}` = `SANDBOX`; last, the release docs check (T054, `if: runner.os == 'Linux' && matrix.folder == '.'`): `bazel query --query_file=.github/workflows/release_docs.query --output=label`, sorted, must equal the four `//bun:<name>.doc_extract` |
| `test` (ubuntu-latest, `e2e/smoke`) | `bazel test //...` | `PROFILE`; adds `SANDBOX` |
| `test` (macos-latest, windows-latest) | — | unchanged commands (`matrix.sandbox` empty) |
| `manifest-only` (both folders) | `bazel test //... --noenable_runfiles`; `bazel run --noenable_runfiles …`; `bazel test //... --noenable_runfiles --spawn_strategy=local --nocache_test_results` | `PROFILE`; first step adds `SANDBOX`; the other two unchanged |
| `coverage` | `bazel coverage --combined_report=lcov //bun/tests/run/protocol/coverage:coverage_test`; `bazel run …:coverage_check …` | `PROFILE`; the coverage step adds `SANDBOX`; `bazel run` unchanged |
| `network-denied` (ubuntu-latest) | inline profile step; `bazel fetch //...`; `bazel test … --spawn_strategy=${{ matrix.sandbox }} …` | the inline step replaced by `PROFILE` (same script); commands unchanged |
| `network-denied` (macos-latest), `mod-compare`, `output-root-with-space`, `windows-*`, `prek`, `conclusion` | — | unchanged |

## Temporary (removed before the PR is marked ready)

`timings` is removed in the commit that adds `patched-30` (tasks T041), so that push does not repeat
its runs; `patched-30` after its run (T042). Both take `test`'s `setup-bazel` inputs unchanged, so
they share `test`'s disk cache and add no cache (research R7 "Caches", SB1).

| Job | Runs | Output |
|---|---|---|
| `timings` (3 OSes × the groups `tests`, `bazel-in-bazel`, `smoke`, each group's `folder`, `targets`, `runs` and `timeout` from a matrix `include` entry, GH3; `timeout-minutes: ${{ matrix.timeout }}`, 250, 80 and 20, research R7 "Job size"; Linux with `PROFILE` and `SANDBOX`) | `bazel test ${{ matrix.targets }} --nocache_test_results --runs_per_test=${{ matrix.runs }} --flaky_test_attempts=1 --test_arg=--timeout=600000 --skip_incompatible_explicit_targets`: `tests`, the Part 4 targets of `.` that run no inner Bazel, 10 runs; `bazel-in-bazel`, the Part 4 targets of `//bun/tests/integration` and `c_winname_test`, 3 runs; `smoke`, `e2e/smoke`'s `//bundle:hello_test`, 10 runs. On `ubuntu-latest` in `smoke`, before `PROFILE`, the unprofiled step: `continue-on-error: true`, `bazel build //app:main --spawn_strategy=linux-sandbox`, exit 0 only when Bazel fails naming `linux-sandbox` with no `processes:` line (research R9 "Unprofiled check") | artifact `timings-<os>-<group>`: `<folder>/bazel-testlogs/**/test.log`; the unprofiled step's log |
| `patched-30` (macos-latest, windows-latest) | `bazel test //bun/tests/canary/npm:c_patched_test --runs_per_test=30 --flaky_test_attempts=1 --nocache_test_results` | the job's test summary |

## Evidence (FR-020, SC-005)

For each job and leg of the first CI run of the change: the `INFO: N processes: …` lines of every
`bazel test`/`bazel coverage` step, recorded in research with run and job ids. Each must name
`linux-sandbox` and no `processwrapper-sandbox`; `local` spawns are the copy mnemonics (and, in
`manifest-only`'s third step, everything). From the same run, the unprofiled step's result and
Bazel's error line (US2-4).
