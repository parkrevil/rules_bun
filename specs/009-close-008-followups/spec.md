# Feature Specification: Close Feature 008's Follow-ups

**Feature Branch**: `009-close-008-followups`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "Close the follow-ups feature 008 found outside its own scope
(specs/008-bun-build-bundling/research.md, its final review rounds).
1. bun/private/launcher.js decides whether a bun_binary or bun_test command line fits Windows'
32,767-character CreateProcess limit by quoting each argument as the Microsoft C runtime parses it.
Bun spawns through libuv, which does not quote an argument holding a newline or vertical tab but no
space, so the launcher counts such an argument 2 characters too long (008 research E83); and relying
on libuv's quoting, known only from source, is not allowed by constitution V. Make the launcher's
check rely only on documented behavior, as bun/private/build_driver.js does since 008 T123 (a lower
and an upper bound of the command line's length; fail before running only when the lower bound
exceeds the limit; a command line within the limit always reaches Bun), without changing anything
else bun_binary and bun_test accept.
2. //bun/private:lockfile's bzl_library lacks :bun_install_types, which lockfile.bzl loads, although
a bzl_library's deps must cover every file its sources load. Fix it and every other such gap in bun/
and bun/private, and add a test that fails when a bzl_library misses a file its sources load, as 008
T090's build_bzl_library_test does for build.bzl.
3. //bun/tests/canary/npm:c_patched_test runs bun install and bun patch under bun:test's default
5,000 ms per-test timeout and intermittently times out on the macOS and Windows CI runners. Give it,
and every other test in the repository that runs Bun or Bazel as a child process under that default,
a per-test timeout sized from CI timings, as feature 008 did for its integration tests.
4. .bazelrc's \"test:linux --modify_execution_info=TestRunner=+block-network\" (feature 003, research
G5) takes effect only under linux-sandbox, but the Ubuntu CI jobs other than network-denied fall back
silently to processwrapper-sandbox, because the GitHub-hosted runner's AppArmor restricts
unprivileged user namespaces (008 research B23, R14, E47). So tests there are not network-blocked as
.bazelrc states. Make every Ubuntu CI job that runs tests sandboxed use linux-sandbox by the route
feature 008 established for network-denied (the AppArmor profile step, and naming the strategy so
Bazel fails instead of falling back), or state why a job cannot; keep the jobs that deliberately run
with the local strategy as they are.
Out of scope: anything else, including feature 008's own documented limits (Bun macros, a module
whose every import() tree shaking removes)."

**Where feature 008 found them** (`specs/008-bun-build-bundling/`): item 1 in research E83 and the
fourteenth re-run of the final review (T118), the driver's own reliance replaced by T123 (R13);
item 2 in the re-run of the final review of 2026-12-02 (T090); item 3 in tdd-log T079 (CI run
46418835839, job `test (macos-latest, .)`: attempt 1 `(fail) bun patch --commit writes
patchedDependencies keyed name@version [5000.68ms]`, `this test timed out after 5000ms`, `FLAKY,
failed in 1 out of 2`); item 4 in R14's finding about feature 003 and E47 (CI run 45844059685: the
process summaries of every Linux job list `processwrapper-sandbox` spawns and none of
`linux-sandbox`).

**Found while specifying (2026-12-03, on `main` at `b227fa7`)**:

- `bazel run //:gazelle -- -mode=diff` proposes no change: the repository's Gazelle, which maintains
  the `bzl_library` targets through bazel-skylib's plugin, does not add the missing
  `:bun_install_types`. Nothing in the gates catches such a gap today, and a hand-made fix must
  survive Gazelle.
- Comparing each of the 36 `bzl_library` targets of `bun/` and `bun/private` with its sources'
  `load` statements finds this one gap. `npm_repositories.bzl`'s `{bzl}` and `{run_bzl}` loads are
  lines of the text it generates, not its own.
- The public `//bun:extensions` reaches `//bun/private:bun_install_types` through
  `//bun/private:extensions` (`bazel query somepath`), so documentation extracted through the public
  `bzl_library` targets is not affected today. The gap shows for `//bun/private:lockfile`, and for
  any library whose closure reaches `lockfile.bzl` without `bun_install_types.bzl`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A command line within Windows' limit always reaches Bun (Priority: P1)

A consumer runs a `bun_binary` or `bun_test` on Windows. The command line of the second Bun process
is within 32,767 characters as Windows starts it. But one argument, for example an `args` value,
holds a newline or a vertical tab and no space. The launcher measures the command line by the
Microsoft C runtime's quoting rules, which quote such an argument. libuv, through which Bun spawns,
does not. So the launcher counts 2 characters too many per such argument and can refuse the run
before Bun starts. The rule libuv applies is known only from its source, which constitution V
forbids relying on. After this feature, the launcher refuses a run only when no quoting at all could
bring the command line within the limit, and relies on no undocumented quoting rule: the refusal
relies on none, and only the band note's upper bound on Microsoft's documented argument parsing
(FR-004 as amended).

**Why this priority**: a consumer's program or test is refused although Windows would run it. That
breaks the guarantee feature 008 gave `bun_build` and `bun_compile` (008 US5-3): a command line
within the limit always reaches Bun.

**Independent Test**: the launcher's length decision is called with the platform as a parameter,
on every OS, as `driver_test` calls the driver's (008 R13). Each outcome that changes (the refusal's
wording in scenarios 1 and 4, and scenario 3) is recorded failing before the change; scenario 2's,
which does not change, passes before and after. The existing `//bun/tests/run/length:length_test`,
which runs the `manual` target `long_cmdline_test` and expects its refusal, keeps passing on Linux,
macOS and Windows, unchanged except US3's timeouts (FR-005).

**Acceptance Scenarios**:

1. **Given** Windows, **When** the command line's least length (no argument quoted) is over 32,767
   characters, **Then** the launcher exits 1 before Bun starts, with its English message naming the
   target, the least length and the limit, worded as FR-001 states.
2. **Given** Windows, **When** the command line's most length (every argument quoted, each double
   quote and backslash escaped) is within 32,767 characters, **Then** Bun starts as today and the
   launcher prints nothing more.
3. **Given** Windows and a command line between the two bounds, for example one whose argument with
   a newline and no space puts the most length 2 characters over the limit, **When** the target
   runs, **Then** the launcher does not refuse the run before starting Bun; whether Windows then
   starts it is not claimed (BC-1). If Bun does not start, or ends with a non-zero status or a
   signal, the launcher also prints a message naming both lengths and the limit as a possible cause.
   The exit status is the one the run has without that message.
4. **Given** Linux or macOS, **When** a target runs, **Then** the launcher decides as today: it
   refuses the run above 32,767 characters with the arguments joined unquoted (feature 002 R2), which
   is the least length, and otherwise starts Bun.

---

### User Story 2 - Tests on the Ubuntu CI runners run in the Linux sandbox (Priority: P2)

A maintainer relies on `.bazelrc`'s `test:linux --modify_execution_info=TestRunner=+block-network`:
tests on Linux reach only loopback, so the Bazel-in-Bazel tests' inner builds are offline. In CI,
only the Linux leg of the `network-denied` job runs in `linux-sandbox`. The `test`, `manifest-only`
and `coverage` jobs on `ubuntu-latest` fall back silently to `processwrapper-sandbox`, which ignores
the key (008 E47, B21, B23). After this feature, every Ubuntu job that runs tests sandboxed runs
them in `linux-sandbox`, or fails at its start when it cannot. A job that cannot is listed with its
reason.

**Why this priority**: no consumer build changes. But the repository claims an offline property its
CI does not show (constitution II), and a Linux test that needs the network would pass CI unnoticed.

**Independent Test**: the first CI run of the change. Each job's process summaries list
`linux-sandbox` spawns and no `processwrapper-sandbox` spawn. A job whose profile step did not take
effect fails at the start of its build (bazel.build, B4). The same run shows this once: a temporary
step on `ubuntu-latest` names the strategy without the profile step and must fail at the start of
its build (research R9).

**Acceptance Scenarios**:

1. **Given** the `test` job on `ubuntu-latest`, in `.` and in `e2e/smoke`, **When** it runs its
   tests, **Then** they run in `linux-sandbox` after the AppArmor profile step. The job's process
   summaries list `linux-sandbox` spawns and none of `processwrapper-sandbox`.
2. **Given** the `manifest-only` job, in both folders, **When** its sandboxed
   `bazel test //... --noenable_runfiles` step runs, **Then** it runs as scenario 1 says. Its step
   with `--spawn_strategy=local` keeps that strategy.
3. **Given** the `coverage` job, **When** its `bazel coverage` step runs, **Then** it runs as
   scenario 1 says.
4. **Given** a job whose profile step did not take effect (the profile not loaded, or a Bazel server
   started before it), **When** the job names the strategy, **Then** Bazel fails at the start of the
   build (B4), so the job fails instead of passing in another sandbox. The change's first CI run
   observes this once (research R9 "Unprofiled check").
5. **Given** the jobs on macOS and Windows, `network-denied`, `mod-compare`, `prek`, and the steps
   that run with `--spawn_strategy=local`, **When** CI runs, **Then** they run what they run on
   `main`.

---

### User Story 3 - Tests that run Bun or Bazel do not time out at bun:test's default (Priority: P2)

A maintainer's CI run passes or fails `//bun/tests/canary/npm:c_patched_test` by what the test checks,
not by how fast the runner is. The same holds for the repository's other tests that start Bun or
Bazel. Today `c_patched_test` runs `bun install` and `bun patch` under bun:test's default per-test
timeout of 5,000 ms. On the macOS and Windows runners, an attempt sometimes ends at 5,000 ms and the
test passes only on Bazel's second attempt (CI run 46418835839).

**Why this priority**: a flaky test hides real failures and costs CI reruns. No consumer build is
wrong because of it.

**Independent Test**: research lists the tests and hooks under the default and gives each one's
timeout with its CI evidence. `c_patched_test` passes 30 of 30 runs on the macOS and Windows CI jobs.

**Acceptance Scenarios**:

1. **Given** `c_patched_test`, **When** it runs 30 times on the macOS and on the Windows CI runner,
   **Then** every run passes, under a per-test timeout sized from the durations those runners showed.
2. **Given** any test or hook in the inventory (FR-010), **When** its source is read (for a hook,
   its target's `BUILD` entry), **Then** the test declares a per-test timeout, or the hook's target
   passes bun:test a `--timeout`, sized as FR-012 states, with a comment naming the CI runs and
   durations it is sized from. Feature 008's tests do the same (`build_hermetic.test.ts` L158–L163).
3. **Given** a listed test that hangs, **When** it runs, **Then** bun:test ends it and names it
   before Bazel's timeout ends the whole target.
4. **Given** the timeouts that are a test's subject (`slower.test.ts` and the `--timeout=6000` with
   which `//bun/tests/run/protocol/args:slow_declared_test` runs it, and the `--timeout` values that
   `args_spawn.test.ts` and `allowlist.test.ts` pass to the targets they run), **When** this feature
   is done, **Then** they are unchanged. The outer tests that run those targets are in the inventory
   like any other.

---

### User Story 4 - Every bzl_library provides what its sources load (Priority: P3)

A maintainer or a consumer extracts documentation from, or builds on, a `bzl_library` of `bun/` or
`bun/private`. Every file its sources load comes from the library itself or its deps, as
bazel-skylib documents `deps` (008 B32). Today `//bun/private:lockfile` lacks `:bun_install_types`,
which `lockfile.bzl` loads. Extracting documentation from `lockfile.bzl` with that library fails
(`missing bzl_library targets for Starlark module(s)`), as 008 T090 showed for `build.bzl`, and
Gazelle does not add the dep (see "Found while specifying").

**Why this priority**: the public `bzl_library` targets' closures provide the file today. The gap
affects the private graph and any library later built on it.

**Independent Test**: a test over every `bzl_library` of `bun/` and `bun/private`, recorded failing
on `//bun/private:lockfile` before the fix and passing after.

**Acceptance Scenarios**:

1. **Given** `main`'s BUILD files, **When** the test runs, **Then** it fails, naming
   `bun_install_types.bzl` as the module `//bun/private:lockfile` misses.
2. **Given** the fix, **When** the test runs after `bazel run //:gazelle`, **Then** it passes.
3. **Given** a later `load` in a source of such a library, with no library among its deps providing
   the loaded file, **When** the test runs, **Then** it fails, naming the file.

---

### Edge Cases

- Launcher: an argument with a double quote, a backslash, a tab or a space, and an empty argument,
  each counted within the bounds. Lengths are counted in UTF-16 code units, the terminating null
  included, as today.
- Launcher: a `bun_test` command line holds the guard preload, the protocol arguments, the preloads,
  the user's arguments and the test files. All of them are counted, as today.
- Launcher: a command line in the band whose real length is over the limit. Bun does not start, or
  Windows refuses it, and the launcher's message names the limit as a possible cause (US1-3).
- Launcher: the guard pattern's own limit (1,048,576 characters) is unchanged.
- Sandbox: bazel-lib's copy actions carry `no-sandbox`, so `linux-sandbox` cannot run them when it
  is the only strategy named (008 E46). They run with the local strategy, as in `network-denied`.
  They are bazel-lib's actions, not the ruleset's.
- Sandbox: Bazel reuses a test result or an action from the workflow's disk cache whatever the
  strategy, which is not part of the cache key (as `manifest-only`'s comment notes). A test runs in
  `linux-sandbox` whenever it runs; a cache hit is not a fallback.
- Sandbox: a test that fails only in `linux-sandbox`. Its cause is recorded and reported, and that
  step keeps its strategy with the reason stated (FR-017). It is not fixed here unless the cause is
  one of the four items.
- Sandbox: `e2e/smoke` has no `.bazelrc`, so the `block-network` key does not apply there. Its legs
  still run in `linux-sandbox`, and the key is not added (out of scope).
- Sandbox: in the Bazel-in-Bazel tests, the outer `linux-sandbox` with `block-network` leaves the
  inner Bazel only loopback. That is what `network-denied`'s Linux leg already passes with for
  `//...` (008 R14). The inner Bazel gets no strategy flags.
- Timeouts: a test whose child runs through a target's launcher (`spawnTarget`) runs Bun as a child
  process, and is in the inventory.
- Timeouts: a test that already sets a per-test timeout, through its test call, its file
  (`setDefaultTimeout`, `jest.setTimeout()`) or its target's `--timeout` argument, is not under the
  default and stays as it is.
- Timeouts: a test of another kind (a `build_test`, a shell test, a `bazel_integration_test`) is
  not under bun:test's default and stays as it is.
- Timeouts: a duration the CI logs do not show. Bazel prints a passing test's output only on
  request, so a CI run of the PR that prints it is the evidence. A local run (WSL2) does not size a
  timeout.
- Timeouts: a target's inventory timeouts, plus the slowest CI durations of its other tests, do not
  fit the target's Bazel timeout. The target's `timeout` is raised as bazel.build documents, not its
  `size`; the margin is not lowered (FR-013).
- bzl_library: loads from other modules (`@bazel_lib`, `@bazel_skylib`, `@hermetic_launcher`,
  `@bazel_tools`) are provided as today, and the test covers them too.
- bzl_library: `bun/toolchain` and `bun/platforms` hold no `bzl_library`. A library added to `bun/`
  or `bun/private` later is covered by FR-008.

## Requirements *(mandatory)*

### Functional Requirements

Launcher (US1):

- **FR-001**: On every OS, the launcher MUST refuse a run before the second Bun process starts only
  when the command line's least length is over 32,767 characters. The least length is every argument
  unquoted, joined by single spaces, plus the terminating null, in UTF-16 code units (008 W1). A
  refused run exits 1 with an English message naming the target, the least length and the limit:
  `<label>: the command line of the second Bun process is at least <least> characters long, over the
  limit of 32767`. Today it says "is <length> characters long"; "at least" is exact on Linux and
  macOS and the lower bound on Windows. On Linux and macOS, this is the length the launcher compares
  today.
- **FR-002**: On Windows, when the command line's most length is within the limit, the launcher
  MUST start Bun as today and print nothing more. The most length is every argument quoted, each
  double quote and backslash escaped, joined by single spaces, plus the null.
- **FR-003** (amended 2026-12-04, research Part 6): On Windows, when the least length is within the
  limit and the most length is over it, the launcher MUST start Bun. If Bun does not start, or ends
  with a non-zero status or a signal, the launcher MUST also print an English message naming the
  target, both lengths and the limit as a possible cause. The exit status MUST stay what it is
  without the message: Bun's status passed through, or 1 when Bun did not start. bun.com documents
  no form for a process that does not start (008 S19), so a spawn that throws and an `exited` that
  rejects both count as Bun not starting.
- **FR-004** (amended 2026-12-07, research Part 6): The launcher's refusal MUST rely on no quoting
  rule, and the rest of its decision on no undocumented one: the upper bound, which decides only
  whether the band's note prints, follows Microsoft's documented argument parsing (MS1). `research.md` MUST cite the
  documentation each part relies on (constitution V). Feature 002's reliance on WIN-argv for the
  length (its research R2) MUST be recorded as superseded, and the launcher's comments MUST NOT cite
  WIN-argv as the rule for the length.
- **FR-005** (amended 2026-12-04, research Part 6): Everything else the launcher does for
  `bun_binary` and `bun_test` MUST stay as on `main`: the arguments it accepts and passes, the
  environment, the working directory, the guard pattern's limit, exit-status and signal forwarding,
  and coverage. Every test of features 002 to 008 MUST pass, unchanged except US3's timeouts (a
  test's per-test timeout, a hook's target's `--timeout` argument, a target's `timeout` attribute),
  `length_test` among them.
- **FR-006** (amended 2026-12-04, research Part 6): The decision MUST be tested on every OS with the
  platform as a parameter, as `driver_test` tests the driver's (008 R13). Each changed outcome
  (FR-001's wording, FR-003's band) MUST be recorded red before the change (TDD log); FR-002's
  outcome, which does not change, MUST be shown green before and after it. The tests MUST include an
  argument with a newline and no space, and one with a vertical tab, whose quoting puts the most
  length over the limit while the least length stays within it. A failed start (a spawn that throws,
  an `exited` that rejects) and a failed run MUST be tested with a replaced spawn.

bzl_library (US4):

- **FR-007**: Every `bzl_library` of `bun/` and `bun/private` MUST list in `deps`, for each file
  its sources load, the `bzl_library` whose `srcs` hold that file, unless its own `srcs` hold it, as
  bazel-skylib documents `deps` (008 B32). `//bun/private:lockfile` gains `:bun_install_types`. Any
  other gap the test of FR-008 finds is fixed the same way.
- **FR-008**: A test MUST fail when a `bzl_library` of `bun/` or `bun/private` misses a file its
  sources load, that is a file neither its `srcs` nor its deps provide, as
  `//bun/tests/build:build_bzl_library_test` does for `build.bzl` (008 T090, B31). It MUST be
  recorded failing on `//bun/private:lockfile` before the fix (TDD log). It MUST cover every source
  of every such library, including a library added later without an edit to the test, or else fail
  until the new library is covered.
- **FR-009**: The fix MUST survive `bazel run //:gazelle`. `research.md` MUST state why the
  repository's Gazelle does not generate the dep, with evidence.

Per-test timeouts (US3):

- **FR-010** (amended 2026-12-04, research Part 6): `research.md` MUST list every test, and every
  `beforeAll`, `beforeEach`, `afterEach` or `afterAll` hook, in the repository, in the root module
  and in `e2e/smoke`, that runs under bun:test's default timeout of 5,000 ms (a hook's default is a
  test's, research BT1) and starts Bun or Bazel as a child process, directly or through a target it
  runs.
- **FR-011** (amended 2026-12-04, research Part 6): For each listed test or hook, `research.md` MUST
  record the slowest duration observed on each of the Linux, macOS and Windows CI runners, with the
  run and job it is read from. On an OS where it cannot run, its record reads `n/a (incompatible)`
  when its target is incompatible with that OS, or `n/a (skipped)` when the test skips itself there,
  and FR-012 and FR-013 size it from the OSes where it ran.
- **FR-012** (amended 2026-12-04, research Part 6): Each listed test MUST declare a per-test timeout
  of at least five times its slowest duration under FR-011. Each listed hook's target MUST pass
  bun:test a `--timeout` of at least five times the hook's slowest duration, because bun.com
  documents no timeout argument for a hook (research R7 "Hooks", BT5). Feature 008 observed builds
  on one runner varying fivefold (C-FILEMODE, `c_flags.test.ts` L20). A comment MUST name the runs
  and durations the timeout is sized from, as feature 008's comments do.
- **FR-013** (amended 2026-12-04, research Part 6): For each target holding an entry of FR-010's
  inventory, the per-test timeouts of its inventory entries, plus the slowest CI duration in
  FR-011's runs of each of its other tests, summed, MUST stay within the target's Bazel test timeout
  (bazel.build test encyclopedia, 008 B25), so that bun:test, not Bazel, names an inventory test
  that hangs while the target's other tests take no longer than CI showed. Where they do not fit,
  the target's `timeout` is raised as bazel.build documents, not its `size`, which also sets
  resource estimation (research BZ2), and the margin is not lowered.
- **FR-014**: No test MAY be marked flaky, retried, skipped, or have an assertion removed or weakened
  to meet US3. The timeouts that are a test's subject (US3-4) stay as they are.

Linux sandbox in CI (US2):

- **FR-015**: Every Ubuntu CI job that runs tests in a sandbox MUST take the AppArmor profile step
  that `network-denied` takes (008 R14). On `main` these are `test` on `ubuntu-latest` in `.` and in
  `e2e/smoke`, `manifest-only` in both folders for its sandboxed step, and `coverage`. The step is
  the profile for Bazel's `linux-sandbox` binary, the printed sysctl and `bazel shutdown`, after
  `setup-bazel` and before every other Bazel command. Each step that runs tests (`bazel test`,
  `bazel coverage`) MUST name `linux-sandbox` as its spawn strategy, so that Bazel fails at the start
  instead of falling back (B4).
- **FR-016**: In those steps, bazel-lib's copy actions that carry `no-sandbox` MUST run with the
  local strategy, as in `network-denied` (008 E46). Every other spawn runs in `linux-sandbox`, or the
  step fails.
- **FR-017** (amended 2026-12-07, research Part 6): A job or step that cannot run its tests in
  `linux-sandbox` MAY keep its current strategy only with the reason stated beside it in the
  workflow and in `research.md`, with the CI log as evidence. A job that runs only on a release (a
  tag push, which publishes the release), and so has no CI log before one, MAY keep its strategy
  with the reason beside it and, as evidence, the lines of the workflow it pins and the CI log of an
  `ubuntu-latest` job without the profile step that falls back: 008 E47, CI run 45844059685, where
  no Linux job's process summaries list a `linux-sandbox` spawn and those that ran sandboxed spawns
  list `processwrapper-sandbox`. The cause is reported to the user, and is not fixed in this feature
  unless it is one of the four items.
- **FR-018**: The steps that run with the local strategy on purpose (`manifest-only`'s
  `--spawn_strategy=local` step) and the jobs on macOS and Windows MUST keep what they run.
- **FR-019**: `.bazelrc`'s comment on the `block-network` line MUST state where the key takes
  effect: wherever `linux-sandbox` runs, which the jobs of FR-015 show in CI.
- **FR-020** (amended 2026-12-04, research Part 6): `research.md` MUST record, from the first CI run
  of the change, each job's process summaries, `linux-sandbox` spawns and no
  `processwrapper-sandbox` spawn, and the temporary step that names `linux-sandbox` without the
  profile step failing at the start of its build (US2-4).

Delivery:

- **FR-021**: The public API (constitution I) MUST NOT change. The release's documentation archive
  (`.github/workflows/release_prep.sh`) MUST keep only the public libraries' extracts, so that the
  test extracts FR-008 adds, private modules among them, do not reach it (research Part 6).
- **FR-022**: Each behavior change MUST be listed below as a Behavior Change before it is made, and
  made test-first (constitution II).
- **FR-023**: Documentation that states the launcher's command-line limit MUST describe the rule of
  FR-001 to FR-003, and MUST claim only what a test covers, naming the platforms it ran on.
- **FR-024**: The change is one PR from branch `009-close-008-followups`. Before hand-back, these
  MUST pass: in the root, `bazel run //:gazelle`, `prek run --all-files` and `bazel test //...`; in
  `e2e/smoke/`, `bazel test //...`; and every job of the PR's CI run on Linux, macOS and Windows.

### Behavior Changes

These are the only changes, from `main`, in what a consumer's build or run does:

- **BC-1**: On Windows, a `bun_binary` or `bun_test` whose command line is within the limit by its
  least length, but over it by the Microsoft C runtime's quoting, is no longer refused before Bun
  starts (FR-001 to FR-003). Before, it failed before Bun started. If Bun does not start or the run
  fails, the launcher also names the limit as a possible cause (BC-2). Whether Windows starts Bun
  with such a command line depends on the quoting of the library that starts it, which no test
  covers (research R3), so nothing more is claimed.
- **BC-2**: On Windows, a run in that band that fails also prints the limit as a possible cause
  (FR-003).

The refusal message's wording also changes (FR-001); which runs it refuses changes only as BC-1
says.

US2, US3 and US4 change the repository's CI, tests and `bzl_library` graph, not a consumer's build
or run.

### Key Entities

- **Command-line bounds**: the least and most length of the second Bun process's command line, the
  limit of 32,767 characters, and the outcome: refuse, run, or run and name the limit on failure.
- **Inventory entry**: a test or hook under bun:test's default timeout that starts Bun or Bazel,
  with its slowest CI duration per OS, the runs read, and its timeout: the test's third argument, or
  for a hook its target's `--timeout`.
- **Sandboxed CI job**: an Ubuntu job and its test steps, with its profile step, its named strategy
  and its process summaries, or its stated reason for keeping another strategy.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** (amended 2026-12-04, research Part 6): Each changed outcome of FR-001 to FR-003
  (FR-001's wording, FR-003's band) has a test recorded red before the change (TDD log), and
  FR-002's outcome a test green before it; all are green after, on the Linux, macOS and Windows CI
  runners. No command line whose least length is within 32,767 characters is refused before Bun
  starts.
- **SC-002** (amended 2026-12-04 and 2026-12-07, research Part 6): Every test of features 002 to 008
  passes on the three OSes, unchanged except US3's timeouts (a test's per-test timeout, a hook's
  target's `--timeout`, a target's `timeout`; FR-005): in the change's first CI run (47181159208),
  before US3 applies them, except `c_patched_test` on macOS, which failed there at bun:test's
  default timeout (item 3, which US3 changes); and with them in run 47191372903, where every job
  passed, and in the final run. So no launcher behavior changes besides BC-1 and BC-2.
- **SC-003**: No `bzl_library` of `bun/` or `bun/private` misses a file its sources load. The test
  of FR-008 fails on `main`'s gap (TDD log) and passes after the fix, also after
  `bazel run //:gazelle`.
- **SC-004**: `c_patched_test` passes 30 of 30 runs on each of the macOS and Windows CI test jobs. A
  10% failure rate would show in 30 runs with 96% probability. Every entry of FR-010's inventory has
  a timeout meeting FR-012 and FR-013.
- **SC-005**: In the first CI run of the change, every job of FR-015 lists `linux-sandbox` spawns
  and no `processwrapper-sandbox` spawn in its process summaries, or is listed under FR-017 with its
  reason.
- **SC-006**: The public API does not change, and the gates of FR-024 pass, locally and in every job
  of the PR's CI run.

## Assumptions

- The pinned Bun is 1.4.4 and the pinned Bazel 9.2.0, as on `main`.
- The least length holds whatever quoting the library that starts Bun applies: quoting only adds
  characters to an argument, and arguments are separated by at least one character (008 R13 since
  T123), so the refusal relies on no quoting rule. The most length is the most a command line needs
  for Microsoft's documented parsing of C command-line arguments (research MS1) to read each
  argument back unchanged; a library that quotes more than that would only skip FR-003's note,
  never refuse or block a run. Neither needs an undocumented source. Windows' limit is the one
  Microsoft documents for `CreateProcessW` (008 W1).
- The AppArmor step is the route Ubuntu documents (008 R14, U1–U3, gate item G3), applied unchanged
  to each further job. No new source is needed unless a job differs.
- The 30-run measure of SC-004 runs once on the PR, through `--runs_per_test`. It is evidence, not
  a permanent CI job, as in feature 007's SC-003.
- The other flaky test feature 008 reported, `source_node_modules_test` on the Windows jobs (tdd-log
  T079), is not in the input and stays out of scope. A failure of it in the timing job, which runs
  each test with one attempt, is recorded and reported, and the measurement continues (research R7
  "Measurement").
- Feature 008's documented limits (Bun macros, a module whose every `import()` tree shaking removes)
  are unchanged.
