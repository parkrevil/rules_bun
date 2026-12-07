# Research: Close Feature 008's Follow-ups

Branch `009-close-008-followups`, from `main` at `b227fa7`. Pinned: Bun 1.4.4, Bazel 9.2.0.
Every decision in Part 3 was taken by the lead under the user's delegation (2026-12-04).

## Part 1: Sources (read 2026-12-04 unless noted)

Feature 008's rows are cited by their IDs in `specs/008-bun-build-bundling/research.md` and not
repeated: W1 (`CreateProcessW`, 32,767 characters with the null), S19 (bun.com child-process: no
documented form for a process that does not start), B4 (bazel.build sandboxing: fallback, and
"Explicitly request the strategy by name … Bazel immediately errors out"), B7, B21, B22 (bazel-lib's
copy actions carry `no-sandbox`), B23, B25 (test `size` and timeouts), B31 (`starlark_doc_extract`),
B32 (`bzl_library`'s `deps`, `build_test`), U1–U3 (Ubuntu's AppArmor user-namespace restriction and
the per-application profile), GH1 (runner image keeps the restriction).

| ID | Source | What it says (quoted where relied on) |
|---|---|---|
| BT1 | https://bun.com/docs/test/writing-tests | "Optionally specify a per-test timeout in milliseconds by passing a number as the third argument to `test`", with `}, 500); // test must run in <500ms`; "The default timeout for each test is 5000ms (5 seconds) unless you override it with this timeout option or `jest.setTimeout()`." (`jest.setTimeout()` is named only there, with no argument, scope or example; it is bun.com's only mention of it, `https://bun.com/llms-full.txt`); "In `bun:test`, a timeout throws an uncatchable exception to force the test to stop running and fail"; "When a test times out, Bun kills any still-running processes that the test spawned" (`Bun.spawn`, `Bun.spawnSync`, `node:child_process`; section "Zombie Process Killer"). Its table under "Importing from `vitest`", row "Default hook timeout": `"bun:test"`, `"@jest/globals"` "same as a test's"; `"vitest"` "10 seconds, or `--timeout` if it's longer". No options-object `timeout` on the page, and no `setDefaultTimeout` in bun.com's documentation (`llms-full.txt`) |
| BT2 | https://bun.com/docs/test/runtime-behavior | "Each test has a default timeout of 5000ms (5 seconds). Tests that exceed it fail."; "Set a per-test timeout as the third argument to the test function"; "Change the timeout globally with the `--timeout` flag" |
| BT3 | https://bun.com/docs/test (the former `/docs/cli/test` redirects there) | `--timeout`: "Set the per-test timeout in milliseconds (default 5000)"; "If a test times out, Bun marks it as failed." |
| BT4 | https://bun.com/docs/test/reporters | Default console reporter, without colors: `(pass) test/package.json [0.48ms]`, each test with its duration in brackets, and `Ran 4 tests across 1 file. [8.00ms]`. The JUnit reporter's "Current Limitations" include "Precise timestamp fields per test case" |
| BT5 | https://bun.com/docs/test/lifecycle | No timeout argument for `beforeAll`/`beforeEach`/`afterEach`/`afterAll`; only `aroundEach(fn, 1000)`/`aroundAll` take one |
| BZ1 | https://bazel.build/concepts/visibility | "For files that do not appear in a call to `exports_files`, the visibility depends on the value of the flag `--incompatible_no_implicit_file_export`"; legacy: "the same as the `BUILD` file's `default_visibility`, or private"; "Avoid relying on the legacy behavior. Always write an `exports_files` declaration whenever a source file target needs non-private visibility." (Bazel 9.2.0's default of the flag is `false`, `bazel help build`) |
| BZ2 | https://bazel.build/reference/be/common-definitions | `timeout`: `short`/`moderate`/`long`/`eternal` (1/5/15/60 min); "While a test's size attribute controls resource estimation, a test's timeout may be set independently"; "The timeout is for all tests in the BUILD target, not for each individual test." |
| BZ3 | `bazel help test --long`, Bazel 9.2.0; https://bazel.build/versions/9.2.0/reference/command-line-reference | `--runs_per_test` ("a positive integer or test_regex@runs. This flag may be passed more than once"): "Specifies number of times to run each test. If any of those attempts fail for any reason, the whole test is considered failed."; "Alternate syntax: `regex_filter@runs_per_test`. Where `runs_per_test` stands for an integer value and `regex_filter` stands for a list of include and exclude regular expression patterns"; "Example: `--runs_per_test=//foo/.*,-//foo/bar/.*@3` runs all tests in `//foo/` except those under `//foo/bar` three times. This option can be passed multiple times. The most recently passed argument that matches takes precedence. If nothing matches, the test is only run once."; `--flaky_test_attempts`: "Each test will be retried up to the specified number of times in case of any test failure. Tests that required more than one attempt to pass are marked as 'FLAKY'"; `--test_arg`: "Specifies additional options and arguments that should be passed to the test executable … each of them will receive identical"; `--test_output`: summary, errors, all or streamed; `--test_summary` (default "short"): "`short` to list all tests that ran to completion", "`terse` to list only failed and flaky tests." (used by R8's `patched-30`, whose `ci` config sets `terse`; added at T041); `--spawn_strategy`/`--strategy`: "For each action Bazel picks the strategy with the highest priority that can execute" |
| BZ4 | https://bazel.build/versions/9.2.0/reference/command-line-reference | `--[no]skip_incompatible_explicit_targets`, default "false": "Skip incompatible targets that are explicitly listed on the command line. By default, building such targets results in an error but they are silently skipped when this option is enabled." |
| BZ5 | https://bazel.build/versions/9.2.0/rules/lib/builtins/Label, https://bazel.build/versions/9.2.0/external/overview | `Label.repo_name`: "The canonical name of the repository containing the target referred to by this label, without any leading at-signs (`@`)"; `Label.workspace_name`: "Deprecated. The field name “workspace name” is a misnomer here; use the identically-behaving `Label.repo_name` instead." (constitution V forbids it, so T004 reads `repo_name`). External overview: "The main repository always has the empty string as the canonical name." |
| BZ6 | `bazel help query --long` and `bazel help build --long`, Bazel 9.2.0; https://bazel.build/versions/9.2.0/reference/command-line-reference | `--query_file`: "If set, query will read the query from the file named here, rather than on the command line. It is an error to specify a file here as well as a command-line query."; `--output_file`: "When specified, query results will be written directly to this file, and nothing will be printed to Bazel's standard output stream (stdout)."; `--target_pattern_file`: "If set, build will read patterns from the file named here, rather than on the command line." Used by T054 (read 2026-12-07) |
| BR1 | https://bun.com/docs/runtime/module-resolution, https://bun.com/docs/runtime/nodejs-compat | "Bun implements the Node.js module resolution algorithm, so you can import packages from `node_modules` with a bare specifier." "The full algorithm is specified in the Node.js documentation." (so NJ1 counts as Bun's, constitution V); "You can also load ES modules on the fly with the asynchronous `import()` function, called a \"dynamic import\"."; `import.meta.url`: "A `string` url to the current file, e.g. `file:///path/to/project/index.ts`"; compat: `node:url` "Fully implemented." Used by R1 (read 2026-12-07, T055) |
| NJ1 | https://nodejs.org/api/esm.html, https://nodejs.org/api/url.html (`url.pathToFileURL`), the documentation BR1 links to | "ES modules are resolved and cached as URLs."; "`file:`, `node:`, and `data:` URL schemes are supported."; "_Relative specifiers_ like `'./startup.js'` or `'../config.mjs'`. They refer to a path relative to the location of the importing file."; "_Absolute specifiers_ like `'file:///opt/nodejs/config.js'`. They refer directly and explicitly to a full path."; dynamic `import()` "is supported in both CommonJS and ES modules"; `url.pathToFileURL(path)`: "This function ensures that `path` is resolved absolutely, and that the URL control characters are correctly encoded when converting into a File URL.", with the examples `file:///...` (POSIX) and `file:///C:/...` (Windows). Used by R1 (read 2026-12-07, T055) |
| SK1 | https://github.com/bazelbuild/bazel-skylib/blob/main/docs/unittest_doc.md | `unittest.make(impl, attrs)`: "The optional `attrs` argument can be used to define dependencies for this test"; `unittest.begin`/`end`; `asserts.true`, `asserts.equals`; `unittest.fail`: "Unconditionally causes the current test to fail." Used by 23 test files of this repository |
| GH2 | https://docs.github.com/en/actions/sharing-automations/creating-actions/creating-a-composite-action, https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax | "use the relative path to the folder where the composite action's `action.yml` file is located in the `uses` key" (the example checks out first); "With composite actions you can use the `inputs` context to access action inputs"; `runs.steps[*].shell`: "Required if `run` is set"; `runs.steps[*].working-directory`: "Specifies the working directory where the command is run." |
| GH3 | https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax | `jobs.<job_id>.strategy.matrix.include`: "For each object in the `include` list, the key:value pairs in the object will be added to each of the matrix combinations if none of the key:value pairs overwrite any of the original matrix values. If the object cannot be added to any of the matrix combinations, a new matrix combination will be created instead. Note that the original matrix values will not be overwritten, but added matrix values can be overwritten." Used by T023 (`sandbox` added to both `ubuntu-latest` legs of `test`, no leg created) and R7 (each `timings` group's values added to its three OS legs). `jobs.<job_id>.timeout-minutes`: "The maximum number of minutes to let a job run before GitHub automatically cancels it. Default: 360". `jobs.<job_id>.steps[*].continue-on-error`: "Prevents a job from failing when a step fails. Set to `true` to allow a job to pass when this step fails." |
| GH4 | https://docs.github.com/en/actions/reference/workflows-and-actions/contexts (section "Context availability"), https://docs.github.com/en/actions/reference/limits | Context availability: `jobs.<job_id>.timeout-minutes` takes the contexts `github, needs, strategy, matrix, vars, inputs`, so `${{ matrix.timeout }}` is allowed there. Limits, row "All GitHub-hosted runners", "Job execution time", "6 hours": "Each job in a workflow can run for up to 6 hours of execution time. If a job reaches this limit, the job is terminated and fails." |
| SB1 | https://github.com/bazel-contrib/setup-bazel/blob/0.19.0/README.md (the version `ci.yaml` pins) | `disk-cache`: "Enable [`disk_cache`] and store it on GitHub based on contents of `BUILD` files. You can also pass a string to use as a cache key to separate caches from different workflows."; the README's example `disk-cache: ${{ github.workflow }}`, commented "Store build cache per workflow." Used by R7 "Caches" |
| GH5 | https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations | "When you call a reusable workflow, you can only use the following keywords in the job containing the call:" `name`, `uses`, `with`, `secrets`, `strategy`, `needs`, `if`, `concurrency`, `permissions`, `cache-mode` (each as `jobs.<job_id>.…`), no `steps`; "Reusable workflows are called directly within a job, and not from within a job step." Used by R9 "Expected exceptions" (read 2026-12-04, T049) |
| RW1 | https://github.com/bazel-contrib/.github/blob/1d798ff015ed0696433e01e2c3ccbb2abefadad7/.github/workflows/release_ruleset.yaml (the SHA `.github/workflows/release.yaml` pins) | Job `build`: `runs-on: ubuntu-latest` (L85); `bazel-contrib/setup-bazel` (L92–L96); then the step `Test`, `run: ${{ inputs.bazel_test_command }} --disk_cache=… --repository_cache=…` (L98–L99). Input `bazel_test_command`, `default: "bazel test //..."`, described as "Bazel test command that may be overridden to set custom flags and targets." (L46–L52). Used by R9 "Expected exceptions" (read 2026-12-04, T049) |
| GQ1 | https://bazel.build/versions/9.2.0/reference/be/general (section `genquery`; the unversioned page reads the same) | "queries containing wildcard target specifications (e.g. `//pkg:*` or `//pkg:all`) are not allowed here", "because `BUILD` files do not support wildcard dependencies"; `scope`: "The query is not allowed to touch targets outside the transitive closure of these targets." Used by R6 "Inventory": why the test cannot list a package's targets itself (read 2026-12-04, T050) |
| MC1 | https://bazel.build/versions/9.2.0/extending/macros (sections "Finalizers", "Visibility and macros"), https://bazel.build/versions/9.2.0/rules/lib/globals/bzl#macro | A rule finalizer, "regardless of its lexical position in a BUILD file", "is evaluated in the final stage of loading a package, after all non-finalizer targets have been defined"; "Unlike ordinary symbolic macros, a finalizer can call `native.existing_rules()`, where it behaves slightly differently than in legacy macros: it only returns the set of non-finalizer rule targets"; declared by calling `macro()` "with `finalizer = True`" (`macro(*, implementation, attrs={}, inherit_attrs=None, finalizer=False, doc=None)`); "Symbolic macros are available by default in Bazel 8."; `name` and `visibility` are its only implicit attributes (no `testonly`); "(The package's default visibility does not apply within a macro.)"; finalizer targets "can *also* see all targets which are visible to the finalizer target's package." Used by R6 "Inventory" (read 2026-12-07, T052) |
| NA1 | https://bazel.build/versions/9.2.0/rules/lib/toplevel/native | `existing_rules()`: "Returns an immutable dict-like object describing the rules so far instantiated in this thread's package"; "Each entry of the dict-like object maps the name of the rule instance to the result that would be returned by `existing_rule(name)`"; "If possible, use this function only in implementation functions of rule finalizer symbolic macros." (elsewhere it "makes `BUILD` files brittle and order-dependent"). Used by R6 "Inventory" (read 2026-12-07, T052) |
| GZ1 | `bazel_skylib_gazelle_plugin` 1.9.2, `bzl/gazelle.go` L143–L207 (the module this repository's `MODULE.bazel` L15 pins) | `Resolve` computes `deps` from the loads; `kinds["bzl_library"]` is `NonEmptyAttrs: srcs, deps; MergeableAttrs: srcs` and has no `ResolveAttrs` |
| MS1 | https://learn.microsoft.com/en-us/cpp/c-language/parsing-c-command-line-arguments ("Parsing C command-line arguments", Microsoft Specific) | "Arguments are delimited by whitespace characters, which are either spaces or tabs."; for `argv[0]`, "parts surrounded by double quote marks (`"`) are allowed. The double quote marks aren't included in the `argv[0]` output. … The later rules in this list don't apply."; "A string surrounded by double quote marks is interpreted as a single argument, whether it contains whitespace characters or not."; "Within a quoted string, a pair of double quote marks is interpreted as a single escaped double quote mark."; "A double quote mark preceded by a backslash (`\"`) is interpreted as a literal double quote mark (`"`)."; "Backslashes are interpreted literally, unless they immediately precede a double quote mark."; "If an even number of backslashes is followed by a double quote mark, then one backslash (`\`) is placed in the `argv` array for every pair of backslashes (`\\`), and the double quote mark (`"`) is interpreted as a string delimiter."; "If an odd number of backslashes is followed by a double quote mark, then one backslash (`\`) is placed in the `argv` array for every pair of backslashes (`\\`). The double quote mark is interpreted as an escape sequence by the remaining backslash, causing a literal double quote mark (`"`) to be placed in `argv`." Used by R1 for what the most length covers (read 2026-12-07, T065) |
| GZ2 | `gazelle` 0.54.0, `v2/merger/merger.go` L50–L60, L85–L100; `v2/rule/types.go` L49–L55 | "The post-resolve merge … All attributes related to dependencies are merged (i.e., rule.KindInfo.ResolveAttrs)"; "If an attribute is mergeable (according to KindInfo), values from the existing attribute are replaced by values from the generated attribute" |

GZ1 and GZ2 are source, read only to answer FR-009 (why Gazelle omits the dep). Nothing relies on
them: the test of R6 holds whatever Gazelle does.

## Part 2: Experiments (2026-12-04, Linux x64, WSL2, Bazel 9.2.0, tree at `b227fa7`)

| ID | What was run | Result |
|---|---|---|
| E1 | A temporary package `bun/tests/zz_probe` (removed afterwards) with one `starlark_doc_extract(src = "//<pkg>:<name>.bzl", deps = ["//<pkg>:<name>"])` per `bzl_library` of `bun/` and `bun/private` (36), `bazel build --keep_going`; then again with `exports_files(glob(["*.bzl"]), visibility = ["//bun/tests:__subpackages__"])` appended to `bun/BUILD.bazel` (reverted with `git checkout`) | First run: the four `//bun:*.bzl` are "not visible" (BZ1: `bun/BUILD.bazel` has no default visibility); `//bun/private:lockfile` fails "in deps attribute of starlark_doc_extract rule …: missing bzl_library targets for Starlark module(s) //bun/private:bun_install_types.bzl"; the other 31 build. Second run: 35 build, `lockfile` fails as before. So the lockfile gap is the only one, transitively and in `bun/`'s four libraries too |
| E2 | `bazel coverage --combined_report=lcov //bun/tests/run/protocol/coverage:coverage_test --spawn_strategy=linux-sandbox --strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local --nocache_test_results` | `INFO: 8 processes: 19 action cache hit, 5 internal, 3 linux-sandbox.`; PASSED. Every spawn of coverage, its report generation included, runs in `linux-sandbox` |
| E3 | `bazel test //bun/tests/run/... --noenable_runfiles --spawn_strategy=linux-sandbox` with the three copy mnemonics `local`, `--keep_going` | `INFO: 41 processes: 65277 action cache hit, 3 internal, 38 linux-sandbox.`; "37 tests pass". Manifest-only tests run in `linux-sandbox` |
| E4 | `bazel run //:gazelle -- -mode=diff` (spec, "Found while specifying") | No change proposed |
| E5 | Inventory of bun:test tests (Part 4), by reading every `*.test.ts` of `bun/tests` and `e2e/smoke`, their helpers and their `bun_test` targets | 97 targets; no `setDefaultTimeout`, no `jest.setTimeout`, no bun_test `timeout` attribute anywhere; the only target `--timeout` is `slow_declared_test`'s `args = ["--timeout=6000"]` |
| E6 | `gh run view 46877794427 --json jobs` and `gh run view --job <id> --log`, `main`'s last CI run (the push of `b227fa7`, 2026-12-02) | `test` in `.`: the `bazel test //...` step took 11.7 min on `ubuntu-latest` (job 143448476332, 12.6 min in all; `Elapsed time: 700.269s, Critical Path: 121.90s`; `Executed 642 out of 646 tests`), 19.0 min on `macos-latest` (job 143448476510, 21.7 min; 1,139.442 s, 132.62 s; 639 of 646) and 24.4 min on `windows-latest` (job 143448476542, 28.3 min; 1,458.438 s, 186.08 s; 637 of 646); the job's other steps took at most 3.9 min. `test` in `e2e/smoke`: the step took 0.8, 0.3 and 0.3 min (jobs 143448476684, 143448476941, 143448476396). The `ci` config's `--test_summary=terse` prints no per-target time, so the step durations are the measure. Used by R7 "Job size" |

## Part 3: Decisions

### R1. The launcher's decision in a module of its own (US1; FR-001, FR-004, FR-006)

**Decision**: a new `bun/private/command_line.js`, with no side effect on import, exports
`MAX_COMMAND_LINE`, `commandLineBounds(args)`, `checkCommandLine(label, args, platform)` and
`runSecondProcess(...)` ([contracts/command-line.md](contracts/command-line.md)). `launcher.js`
loses `quoteWindowsArgument` and `commandLineLength` and calls the module from `main()` through a
dynamic `import()`. `run.bzl` gains a private `_command_line` attribute whose file joins
`rule_files`, so the module is in every `bun_binary`/`bun_test`'s runfiles, and since T055 writes
its rlocation path into the launch config as `command_line`.

The bounds are 008 R13's, carried over: the least length joins the arguments unquoted with single
spaces, plus the null; the most quotes every argument and escapes each `"` and `\`. Only the least
relies on no quoting rule: quoting only adds characters, and arguments are separated by at least
one character, so the refusal (R2) assumes nothing about the library that starts Bun. The most is
the most a command line needs for Microsoft's documented parsing of C command-line arguments (MS1)
to read each argument back unchanged: each argument in double quotes, a backslash before each `"`,
and each run of backslashes that precedes a `"` or the closing quote doubled, which adds at most
two quotes per argument and one character per `"` or `\` (`argv[0]`, Bun's path, takes its quotes
only, MS1). A library that quotes more than that is not bounded by the most and would only skip
the band note (R2), never refuse or block a run. Nothing is known from libuv's source any more (E83
of feature 008 and constitution V); the documents relied on are W1 for the limit and MS1 for what
the most covers. Feature 002's R2, which counted the length by WIN-argv's quoting, is
superseded: a note is added to `specs/002-bun-binary-test/research.md` R2, and the launcher's
comments cite W1 and this R1 only (FR-004).

**Why a module**: `launcher.js` cannot be imported by a test. Imported as a non-main module it runs
`guard()`, which registers the load guard (L495–L499). `driver_test` imports `build_driver.js`,
which has no such side effect (008 R13), and the spec asks the launcher's decision to be tested the
same way (FR-006).

**Why imported dynamically, in `main()` only**: the second Bun process preloads `launcher.js` as the
load guard. A static import would load `command_line.js` there too, and `bun test --coverage` would
report it; `rewriteCoverage` removes only the record of `launcher.js` itself (L165) and fails a
record naming no declared file (L173–L175). The first process is not under coverage.

**How the launcher reaches the module** (final review, finding 4, T055): as it reaches every other
file it reads, through the runfiles. `main()` resolves the launch config's `command_line` with the
launcher's runfiles resolution (the manifest's entry, or the path under the runfiles directory) and
imports `pathToFileURL(<that path>).href`: an absolute specifier, which "refer[s] directly and
explicitly to a full path", in the form NJ1 gives on POSIX and on Windows (BR1, NJ1). Until T055 it
imported `./command_line.js`, a relative specifier resolved against "the location of the importing
file" (NJ1); that held only while both files resolve to siblings, which no cited source states for
every case (a manifest-only run, a real path of `launcher.js` outside the runfiles tree).

**Alternatives rejected**: (a) evaluating a slice of `launcher.js`'s text with `new Function`, as
`scale_test` does for the guard functions: fragile, and the spawn could not be replaced through
the module's own interface. (b) A test-only environment variable that skips `guard()`: it would let
any caller disable the load guard. (c) One module shared with `build_driver.js`: it would add an
input to every `BunBuild` and `BunCompile` action and change the driver, which item 1 does not
cover; the driver keeps its three lines of arithmetic, and both are tested.

### R2. The run in the band (US1; FR-002, FR-003, FR-005)

`checkCommandLine` throws the refusal message when the least length is over 32,767 on any platform
(the launcher prints it through `fail()`, exit 1), and otherwise returns `"within"`, or `"unknown"`
on `win32` when the most length is over the limit. The refusal rests on the least alone, which
relies on no quoting rule (R1). `"within"` rests on the most, which bounds what Microsoft's
documented parsing needs (MS1): a library that quotes more could start Bun with a `"within"` command
line over the limit, which then fails to start as any `"within"` start does, without the band note;
no run is refused or blocked because of it. `runSecondProcess` spawns Bun with the options
the launcher passes today and awaits its exit:

- `"within"`: exactly `main`'s behavior; a throwing spawn or a rejecting `exited` stays the
  uncaught error it is today.
- `"unknown"`: a throwing spawn, or an `exited` that rejects, becomes the band note plus the error's
  message, exit 1 (FR-003, explicit rather than Bun's uncaught-error status). `runSecondProcess`
  reports both and resolves exit status 1 itself, so the module owns FR-003's status and
  `command_line_test` covers it with a replaced spawn; the launcher has no band handling of its own.
  A non-zero exit or a signal prints the band note after Bun's own output and keeps the status (the
  launcher then forwards it as today, `128 + n` for a signal).

bun.com documents `Bun.spawn`'s `exited` and `signalCode`, which the launcher already uses, and no
form for a process that does not start (S19). The driver's `Bun.spawnSync` can report one only by
throwing; `Bun.spawn` could also reject `exited`. So in the band both count as Bun not starting:
the note with the error's message, exit 1, each tested with a replaced spawn (R3).

The refusal message keeps "32767" without a comma: `length_test` matches `\b32767\b` (FR-005,
unchanged tests). It says "at least N characters", which is exact on Linux and macOS and the lower
bound on Windows.

### R3. Tests of the decision (US1; FR-006, SC-001)

`//bun/tests/run/length:command_line_test` (`command_line.test.ts`, `data =
["//bun/private:command_line.js"]`, imported by path as `driver_test` imports the driver) runs on
every OS, with the platform as a parameter:

- `win32`: least over → throws naming the label, `at least <least> characters long` and 32767
  (FR-001's wording); most within → `"within"`; an argument `"x\n".repeat(k)`-style with a newline
  and no space, and one with `\v`, whose most is over by up to 2 per argument and least within →
  `"unknown"`; bounds of `""`, `a"b`, `a\b`, `a b`, `a\tb`, `a\nb`, `a\vb`.
- `linux`, `darwin`: least over → throws, worded the same; a list whose most is over but least
  within → `"within"`.
- `runSecondProcess` on `win32` in the band with a replaced spawn: throwing → note + message, exit
  1; an `exited` that rejects → note + message, exit 1; exit 0 → nothing printed; exit 3 → note,
  status 3; signal → note, signal kept. On `win32` within and on `linux` in the same band: no note
  on failure.

Red first (`tdd-log.md`): `command_line.js` is created with `main`'s logic moved verbatim
(`quoteWindowsArgument`-based length, `MAX_COMMAND_LINE`), the launcher switched to it, and every
existing test green; then the tests above are added and the changed outcomes fail: the refusal
cases on their wording (the moved message says "is N characters long"; the test computes `least`
from its list, not through `commandLineBounds`) and the band cases (the MSVCRT count puts
`\n`/`\v` arguments over), while the `"within"` cases (FR-002) pass before and after; then the
bounds make them pass. `length_test` (400 files, least over the limit) passes on the three runners
in the change's first CI run, before US3 adds its per-test timeout, and in the final run (SC-002).
No end-to-end Windows test of the band: its real outcome depends on libuv's undocumented quoting,
which is exactly what the change stops relying on.

### R4. Documentation (FR-023)

`run.bzl`'s shared Limits paragraph (L64–L66) becomes: the run fails before Bun starts, naming the
length and the limit, when the command line of the Bun process that runs the program or test is
over 32,767 characters with no argument quoted, on every operating system; on Windows, a run whose
command line is within the limit unquoted but over it with its arguments quoted is not refused
before Bun starts, and if Bun does not start or the run fails, the launcher also names the limit as
a possible cause. It claims only what `command_line_test` shows (constitution II), not that Bun
starts: whether Windows accepts such a command line depends on the quoting of the library that
starts Bun, which no test covers (R3). Tested by `length_test` on Linux, macOS and Windows and by
`command_line_test` (the decision, and the run with a replaced spawn, with the platform as a
parameter) on the three runners.

### R5. The bzl_library gap and Gazelle (US4; FR-007, FR-009)

`//bun/private:lockfile`'s `deps` become `[":bun_install_types", ":jsonc"]`. E1 shows it is the only
gap among the 36 libraries.

Gazelle omits it because the bazel-skylib plugin lists `deps` in neither `MergeableAttrs` nor
`ResolveAttrs` (GZ1), and Gazelle merges into an existing rule only those attributes (GZ2). The
plugin's resolved `deps` therefore reach a `BUILD` file only when Gazelle creates the rule; an
existing library keeps whatever `deps` it has, so a load added later is never added (E4) and a
dependency added by hand is never removed. The fix survives `bazel run //:gazelle` for the same
reason (V4). Fixing the plugin is upstream and out of scope; the test of R6 is what catches a gap.

### R6. The bzl_library test (US4; FR-008, SC-003)

New package `bun/tests/bzl_library`. Its `BUILD.bazel` lists the 36 libraries once (37 since T052,
"Inventory" below) and calls a macro in `bzl_library_test.bzl`:

- per library `//<pkg>:<name>`: `starlark_doc_extract(name = …, testonly = True, src =
  "//<pkg>:<name>.bzl", deps = ["//<pkg>:<name>"])`, the check T090 applies to `build.bzl` (B31,
  E1); and one `build_test` over all of them (B32);
- one skylib `unittest` (SK1) with `libraries` (the 36, `StarlarkLibraryInfo`), `files =
  ["//bun:all_files"]` and, since T052, both packages' inventories ("Inventory" below). It fails
  naming the library when a library of either package is not listed, naming the file when a `.bzl`
  file of package `bun` or `bun/private` is the source of no listed library, and
  naming the library when a listed library's `srcs` is not exactly `[<name>.bzl]` (the convention
  Gazelle's plugin follows, GZ1 `GenerateRules`, so every source is extracted);
- a `test_suite` `bzl_library_test` of both.

`build_bzl_library_test` (008 T090) stays as it is. The `.bzl` files become visible to the test
through explicit `exports_files` (BZ1 advises against the legacy implicit export, E1 shows
`bun/`'s are private): `bun/BUILD.bazel` exports `glob(["*.bzl"])` to `//bun/tests:__subpackages__`,
and `bun/private/BUILD.bazel`'s existing `exports_files` takes `glob(["*.bzl"])` plus its non-`.bzl`
files and `command_line.js`.

`starlark_doc_extract` checks that every module the source loads, directly or through another
loaded module, is among the files the deps provide; a dependency listed only transitively passes.
That is what a consumer of the library (documentation extraction) needs, and E1 together with the
spec's direct comparison of the 36 libraries finds no such case today. Red first: the test is added
on `main`'s `BUILD` files and fails naming `bun_install_types.bzl` (US4-1); then the dep.

**Inventory** (found in the final review, T052; replaces T050's "Limit"): keying on `.bzl` files
alone left a gap. A further library whose `srcs` repeat a listed library's source (say a
hand-written `bzl_library(name = "lockfile_extra", srcs = ["lockfile.bzl"], deps = [":jsonc"])`)
left every file covered, so it was never extracted against its own `deps` and the test passed
although it misses `bun_install_types.bzl`. T050 recorded this as a limit no test could close, since
`genquery` rejects wildcard target patterns (GQ1); that overlooked `native.existing_rules()` (NA1),
which the package's own loading can call. `bun/private/bzl_inventory.bzl` defines `bzl_inventory`,
a rule finalizer (MC1, the context NA1 recommends): it runs after every other target of the package
is defined, wherever the BUILD file calls it, so a library that Gazelle appends at the end of the
file, or one written by hand after the call, is still seen, which a legacy macro called last would
miss. It declares one `testonly` target, `bzl_libraries`, visible to `//bun/tests:__subpackages__`
only, whose `targets` are every rule target of the package and which provides `BzlInventoryInfo`
with the labels of those that provide skylib's `StarlarkLibraryInfo`, as bazel-skylib's and
bazel_lib's `bzl_library` do; choosing by provider relies on no rule kind's name. `bun/BUILD.bazel`
and `bun/private/BUILD.bazel` each call it once. `bazel run //:gazelle` keeps both calls and
generates `//bun/private:bzl_inventory`, which the test lists (37 libraries).

The unittest takes both inventories and fails naming each library of them that it does not list,
and each listed library that its package's inventory does not name (so a broken inventory cannot
pass the test unseen). With the check that each listed library's `srcs` is exactly `[<name>.bzl]`,
a library over another's source fails until it follows that convention or is removed, so a passing
test means every library of both packages was extracted against its own `deps` (FR-008). No
`starlark_doc_extract` is added outside `bun/tests`: `bzl_inventory` declares none, and bazel_lib's
`bzl_library` declares none in a package named `private` (its source, `bzl_library.bzl`; research
Part 6), so `release_prep.sh`'s archive is unchanged. The finalizer lives in `bun/private`, not in
`bun/tests`, because the Bazel-in-Bazel tests copy `//bun:all_files`, which holds no file of
`bun/tests`, and both BUILD files must load in that copy.

### R7. Per-test timeouts (US3; FR-010–FR-014)

**Inventory**: Part 4 (FR-010): 120 rows after T029, rows 1–97 as planned (row 62 a hook) and
rows 98–120 the hooks T029 added.

**Measurement** (FR-011): a temporary CI job `timings` on `ubuntu-latest`, `macos-latest` and
`windows-latest`, after US2's change (the Linux legs in `linux-sandbox`), in three matrix groups,
each a matrix value whose `include` entry adds its folder, targets, run count and job timeout to its
three OS legs (GH3): `tests`, the Part 4 targets of `.` that run no inner Bazel, 10 runs each;
`bazel-in-bazel`, the Part 4 targets that run an inner Bazel (`build_hermetic_test`, the targets of
the integration hooks under "Hooks" below, and `c_winname_test`), 3 runs each, on runners of their
own so that their inner builds do not share a runner with the other targets' timed runs; `smoke`,
`e2e/smoke`'s `//bundle:hello_test`, 10 runs. Each leg runs `bazel test <its targets>
--nocache_test_results --runs_per_test=<its count> --flaky_test_attempts=1
--test_arg=--timeout=600000 --skip_incompatible_explicit_targets` (BZ3, BZ4) and uploads its
`bazel-testlogs/**/test.log`. The lifted bun:test timeout (BT3, BZ3) keeps a slow run from being cut
at 5,000 ms; one attempt per run keeps a failure visible (BZ3; the `ci` config's
`--flaky_test_attempts=2` would hide it). Durations are read from the console report, `(pass) <name>
[<ms>]` (BT4), for every test of an inventory target: the listed ones for FR-011, the others for the
target sums below. A hook's duration is the file's `Ran … [<ms>]` duration less the sum of its
tests' durations: the time the file spends outside its tests, where its `beforeAll` and `afterAll`
hooks run. BT4 documents the line's form, not that its duration includes the hooks, so T040 checks
it once for a `beforeAll` and once for an `afterAll` (a hook that sleeps 10 s must add at least
10,000 ms to `Ran` less the tests) and records the result. If `Ran` leaves a kind of hook out, that
kind's duration is measured another way a documented source gives, which T040 records here with its
source, and that kind's hook rows are re-sized; if no documented way exists, the work stops and is
reported. Observed (T040, `tdd-log.md`): under `--timeout=20000`, a `beforeAll` and an `afterAll` that
each sleep 10 s add 10,009.89 ms and 10,009.87 ms to `Ran` less the tests, so `Ran` includes both
kinds and no hook row is re-sized; a `beforeAll` that sleeps 30 s is cut at 20,002 ms, bun:test
printing `a beforeEach/afterEach hook timed out for this test.` The table in Part 4 gets the
slowest per OS, the run id and job id. On an OS where a
listed test or hook cannot run, its cell reads `n/a (incompatible)` when its target is incompatible
with that OS, which the leg then skips (BZ4; for example rows 45 and 46 run on Windows only and row
62 not on Windows), or `n/a (skipped)` when the test skips itself there (`build/oracle.test.ts`
L54's `test.skipIf`); every size below taken "over the three OSes" uses the OSes where it ran
(FR-011). A failed run of `//bun/tests/integration:source_node_modules_test`, the Windows flake
feature 008 reported (its tdd-log T079) and the spec leaves out of scope (Assumptions), is recorded
and reported, and the measurement continues from its passing runs; any other failed run stops the
work (T031).

**Job size** (E6): on `main`'s last CI run, `bazel test //...` in `.` took 11.7 min on
`ubuntu-latest`, 19.0 min on `macos-latest` and 24.4 min on `windows-latest`, executing 642, 639 and
637 of 646 tests, and in `e2e/smoke` at most 0.8 min. Each group runs a subset of those tests,
`tests` and `smoke` 10 times and `bazel-in-bazel` 3 times, so a leg should take at most about that
factor times its OS's step: `tests` 117, 190 and 244 min, `bazel-in-bazel` 35, 57 and 73 min,
`smoke` 8 min, all within the 360 minutes a job may run (GH3, GH4). Each group's `timeout-minutes`
is its slowest leg's estimate plus the job's other steps (at most 3.9 min, E6), rounded up to a
multiple of 10: `tests` 250, `bazel-in-bazel` 80, `smoke` 20 (`${{ matrix.timeout }}`, GH4). A leg
cancelled at its timeout is a failed run (T031).

**Caches** (CI disk use): the job's `setup-bazel` takes `test`'s inputs unchanged, so it shares
`test`'s disk cache through the same key string, `${{ github.workflow }}` (SB1), instead of adding
one; no other cache is added, and its artifacts hold only the `test.log` files. `patched-30` (R8)
does the same.

**Size and form** (FR-012): per test, `max(5 × its slowest over the three OSes, 5,000 ms)`, rounded
up to a multiple of 5,000 ms; never under today's 5,000 ms, so no test is bounded tighter than now.
A run that bun:test cut at a timeout (`this test timed out after <n>ms`, BT1) took at least the
duration it printed (BT4), so it counts toward the slowest as at least that duration, whichever CI
run showed it (second final review, T063; Part 4 row 78 and "Notes of T063"). How long such a run
would have taken is unknown beyond the cut, so the rule then sizes from a lower bound: whether the
timeout is five times that run's real duration is unverified, and the evidence that it suffices is
runs that passed under it (row 78: SC-004's 30 of 30, R8, Part 4; third final review, T068).
It is written as `test()`'s third argument (BT1, BT2), as feature 008's tests do, through named
constants: one per file (`SPAWN_TIMEOUT_MS`), sized from the slowest listed test of that file, or,
where a file's slowest listed test is more than twice as slow as its fastest (each over the three
OSes), one per group of its tests, each sized the same way from its group's slowest. A group is
the tests to which the rule, applied to each one's own slowest duration, gives the same size, so a
file whose tests all size alike keeps one constant: two constants of one value would bound nothing
differently (decided by the lead at T032, 2026-12-04; only Part 4 row 15 splits). Each constant
has beside it a comment naming the run and the slowest durations it is sized from. Part 4 names each
file's constant(s) and which test takes which (T032), and T033–T039 apply exactly that. No file-wide
setter is used. bun.com documents no `setDefaultTimeout` (BT1–BT5), and it names `jest.setTimeout()`
only as overriding the default (BT1), without its argument, its scope (the file, or every file the
run loads after it) or an example. The third argument is documented with its form and an example
(BT1, BT2), bounds exactly the test it belongs to, allows the per-group sizes above, and is what
feature 008's tests use.

**Hooks** (FR-010 as Part 6 extends it): a hook that starts Bun or Bazel runs under bun:test's hook
default, which bun.com gives for `bun:test` as "same as a test's" (BT1; for `vitest` it reads "10
seconds, or `--timeout` if it's longer"), and a test's default is what `--timeout` sets (BT2, BT3).
bun.com documents no timeout argument for `beforeAll`, `beforeEach`, `afterEach` or `afterAll`
(BT5), so the hook's target gets `args = ["--timeout=<n>"]` (BT3, allowed by the launcher's
`--timeout=<n>` form), with `n` sized the same way from the hook's duration (Measurement); the
file's tests keep their explicit third arguments. That `--timeout` bounds a hook rests on BT1's
"same as a test's" with BT3; T040 observes it once on `c_symlink_test` (under `--timeout=20000`, a
`beforeAll` that sleeps 10 s passes and one that sleeps 30 s fails), recorded in `tdd-log.md`,
before the hook rows' `--timeout` comments are kept. On `main`:
`//bun/tests/canary/build:c_symlink_test` builds with Bun in `beforeAll` (L26), and
`canary/npm/c_winname.test.ts` L38 and about 20 `integration/*.test.ts` files close an inner Bazel
in `afterAll` (`Inner.close()` runs the inner `bazel shutdown`, `integration/support/inner.ts`
L246–L247). T029 lists each. The spec's edge case lists a target's `--timeout` as a per-test
timeout.

**Target sums** (FR-013, amended in Part 6): per inventory target, the timeouts of its listed tests,
plus those of its listed hooks (`n` once for a `beforeAll` or `afterAll` hook, once per test for a
`beforeEach` or `afterEach` hook), plus the slowest duration over the three OSes of each of its
other tests (Measurement), MUST stay within the target's Bazel timeout (BZ2: medium 300 s, large
900 s, enormous 3600 s). Where it does not, the target's `timeout` attribute is raised (`long`,
`eternal`), not its `size`: the need is time, and `size` also sets resource estimation (BZ2). A sum
over 3,600 s, which no `timeout` holds, is a finding reported to the user. Expected:
`build:oracle_test` (99 instances, ≥ 495 s) and probably `allowlist_test` (40) and
`c_overrides_test` (≈58). Found (T032, Part 4 notes): `build:oracle_test` only, 495,010 ms;
`allowlist_test` (200,000 ms) and `c_overrides_test` (290,000 ms) stay within 300 s.

**Unchanged** (FR-014, US3-4): `slower.test.ts`, the `--timeout` values `args_spawn.test.ts` and
`allowlist.test.ts` pass to their inner targets, every test of Part 4's second table, every
assertion; no `flaky`, no retry.

### R8. `c_patched_test`'s 30 runs (SC-004)

After the timeouts are applied, a temporary job `patched-30` of its own
([contracts/ci.md](contracts/ci.md) "Temporary"), on `macos-latest` and `windows-latest` in `.`,
with `setup-bazel` as `test` has it: `bazel test //bun/tests/canary/npm:c_patched_test
--runs_per_test=30 --flaky_test_attempts=1 --nocache_test_results`. Its summary must show 30 passes
on each; the run and job ids go into Part 4. Both temporary jobs (R7, R8) are removed before the PR
is marked ready, as feature 007's SC-003 step was: `timings` in the commit that adds `patched-30`,
so that push does not repeat its runs, and `patched-30` after its run.

### R9. The Linux sandbox in CI (US2; FR-015–FR-020)

**Composite action** `.github/actions/linux-sandbox/action.yml` (GH2), input `working-directory`,
holding `network-denied`'s step verbatim (`sysctl kernel.apparmor_restrict_unprivileged_userns`,
the profile for `$(bazel info install_base)/linux-sandbox` with `flags=(unconfined)` and `userns,`,
`apparmor_parser -r`, `bazel shutdown`), each `run` with `shell: bash` and the input as
`working-directory`. It runs in the job's folder because `bazel info` there uses that folder's
`.bazelversion` and starts, then stops, that folder's server (008 R14: a server started before the
profile keeps the fallback). One definition serves four jobs; `network-denied` switches to it with
its commands unchanged.

**Jobs** (FR-015, FR-018): the action runs right after `setup-bazel` (with `if: runner.os ==
'Linux'` in the `test` matrix) in `test` (ubuntu legs, both folders), `manifest-only` (both
folders), `coverage` and `network-denied`. Each step that runs tests on Linux adds
`--spawn_strategy=linux-sandbox --strategy=CopyFile=local --strategy=CopyDirectory=local
--strategy=CopyToDirectory=local` (FR-016, 008 E46), on the command line as `network-denied`
does. In the `test` matrix the flags come from a matrix `include` value set for `ubuntu-latest`
only, so the macOS and Windows legs run the same commands as on `main`. `manifest-only`'s
`--spawn_strategy=local` step and every `bazel run`/`bazel mod` step are unchanged
([contracts/ci.md](contracts/ci.md)).

**Expected exceptions** (FR-017): one, the Release workflow's `release` job (found in convergence,
T049). It calls bazel-contrib's reusable `release_ruleset.yaml` at the pinned
`1d798ff015ed0696433e01e2c3ccbb2abefadad7`, whose `build` job runs `bazel test //...` on
`ubuntu-latest` right after `setup-bazel` (RW1: L85, L92–L99, the input's default at L47). FR-015
lists no such job, and without the AppArmor profile its tests are expected to fall back to
`processwrapper-sandbox`, as an `ubuntu-latest` job without the profile step does: in CI run
45844059685 (008 E47), `test (ubuntu-latest, .)` (job 139992985278), whose `bazel test //...` ran
right after `setup-bazel` as the Release job's does, logged `INFO: 72550 processes: 34881 internal,
37006 local, 1024 processwrapper-sandbox.`, and no Linux job of that run lists a `linux-sandbox`
spawn. For the Release job this is expected, not observed (T053). A job that calls a reusable workflow takes
no `steps` (GH5), so no step can run between that workflow's `setup-bazel` and its `Test` step and
the profile step (`.github/actions/linux-sandbox`) cannot precede the test. `bazel_test_command` is
documented as a Bazel test command with custom flags and targets (RW1), not as a script: packing the
profile script into it would rely on how the workflow runs the input, which it does not document
(constitution V), and naming `linux-sandbox` there without the profile fails the build at its start
(B4, 008 R14). The job keeps its strategy, with this reason beside `jobs.release`. No Release run
exists yet (`gh run list --workflow=release.yaml` printed none on 2026-12-04 and on 2026-12-07), so
no log of the job itself shows the fallback. A Release run starts only on a tag push, and a tag
push publishes the release (constitution VII), so the job's own log cannot be obtained before a
release. FR-017 as amended (Part 6, T064) takes for such a job the pinned workflow's lines (RW1) and
the log of the job without the profile step above as its evidence. No job of FR-015 is an exception:
`network-denied`'s Linux leg already passes `//...` in both folders in `linux-sandbox` with the
network denied (008 R14), coverage passes (E2), manifest-only passes (E3). A step that fails only in
`linux-sandbox` in CI is recorded with its log, keeps its strategy with the reason beside it, and is
reported to the user.

**Unprofiled check** (US2-4, FR-020): B4 states that Bazel "immediately errors out at the start of
the build" when the named strategy is not supported. The change's first CI run observes it once: in
`timings`' `smoke` leg on `ubuntu-latest`, before the profile step, a temporary step with
`continue-on-error: true` (GH3) runs `bazel build //app:main --spawn_strategy=linux-sandbox` in
`e2e/smoke` and exits 0 only when Bazel exits non-zero with an error naming `linux-sandbox` and
prints no `processes:` line, so an unexpected outcome shows as a failed step while the run goes on.
The profile step after it ends with `bazel shutdown`, so the server the check started does not keep
the fallback (008 R14). T031 records here the step's result and Bazel's error line; the step leaves
with `timings` (T041).

Observed (T031): in run 47181159208, job 144520503113 (`timings (ubuntu-latest, smoke)`), the step
passed its assertion. Bazel exited with status 2 at loading (`Loading: 0 packages loaded`),
printing `ERROR: 'linux-sandbox' was requested for explicit default strategies but no strategy
with that identifier was registered. Valid values are: [dynamic_worker, processwrapper-sandbox,
standalone, dynamic, remote, worker, sandboxed, local]` and `INFO: 0 processes.`, so it ran no
process (US2-4). The profile step after it then let that leg's `bazel test` run in `linux-sandbox`
(`INFO: 21 processes: 8 internal, 11 linux-sandbox, 2 local.`).

**CI evidence** (FR-020, SC-005): the change's first CI run is 47181159208 (workflow_dispatch,
head `57b9dcf`, T030). Each job of FR-015, each `bazel test`/`bazel coverage` step's process
summary:

- `test (ubuntu-latest, .)`, job 144520502554: `bazel test //...` `INFO: 74509 processes: 3 disk
  cache hit, 35730 internal, 1487 linux-sandbox, 37774 local.`; `conformance_1_4_2_test` `INFO:
  897 processes: 6 internal, 1 linux-sandbox, 890 local.`; `env_inherit_set_test` `INFO: 8
  processes: 6 internal, 1 linux-sandbox, 1 local.`; `reproducible_test` `INFO: 2 processes: 12
  action cache hit, 1 internal, 1 linux-sandbox.`
- `test (ubuntu-latest, e2e/smoke)`, job 144520502628: `INFO: 113 processes: 29 disk cache hit, 75
  internal, 7 linux-sandbox, 4 local.`
- `manifest-only (.)`, job 144520502486: `INFO: 74509 processes: 3 disk cache hit, 35730 internal,
  1487 linux-sandbox, 37774 local.`; its unchanged `--spawn_strategy=local` step (FR-018) `INFO:
  647 processes: 73862 action cache hit, 485 disk cache hit, 1 internal, 646 local.`
- `manifest-only (e2e/smoke)`, job 144520502754: `INFO: 113 processes: 29 disk cache hit, 75
  internal, 7 linux-sandbox, 4 local.`; its `--spawn_strategy=local` step `INFO: 8 processes: 96
  action cache hit, 2 disk cache hit, 1 internal, 7 local.`
- `coverage`, job 144520502133: `INFO: 27 processes: 8 disk cache hit, 18 internal, 1
  linux-sandbox.`
- `network-denied (ubuntu-latest, .)`, job 144520502855: `INFO: 74509 processes: 35730 internal,
  1487 linux-sandbox, 37777 local.`
- `network-denied (ubuntu-latest, e2e/smoke)`, job 144520502758: `INFO: 113 processes: 75
  internal, 12 linux-sandbox, 28 local.`

Every one names `linux-sandbox` spawns, and no log of the run names `processwrapper-sandbox`
except the unprofiled step's error above. Every step passed. T046 confirms these on the final run.

Confirmed (T046) on run 47196956406 (workflow_dispatch, head `6ee5321`, the change's code before
the final review's fixes (T052–T057); every job passed, `conclusion` job 144594555443):

- `test (ubuntu-latest, .)`, job 144577617944: `bazel test //...` `INFO: 74509 processes: 3 disk
  cache hit, 35730 internal, 1487 linux-sandbox, 37774 local.`; `conformance_1_4_2_test` `INFO:
  897 processes: 6 internal, 1 linux-sandbox, 890 local.`; `env_inherit_set_test` `INFO: 8
  processes: 6 internal, 1 linux-sandbox, 1 local.`; `reproducible_test` `INFO: 2 processes: 12
  action cache hit, 1 internal, 1 linux-sandbox.`
- `test (ubuntu-latest, e2e/smoke)`, job 144577618200: `INFO: 113 processes: 35 disk cache hit, 75
  internal, 5 linux-sandbox.`
- `manifest-only (.)`, job 144577617266: `INFO: 74509 processes: 3 disk cache hit, 35730 internal,
  1487 linux-sandbox, 37774 local.`; the `--spawn_strategy=local` step `INFO: 647 processes: 73862
  action cache hit, 485 disk cache hit, 1 internal, 646 local.`
- `manifest-only (e2e/smoke)`, job 144577617745: `INFO: 113 processes: 40 disk cache hit, 75
  internal.` (`Executed 0 out of 7 tests`); the `--spawn_strategy=local` step `INFO: 8 processes:
  96 action cache hit, 2 disk cache hit, 1 internal, 7 local.`
- `coverage`, job 144577618119: `INFO: 27 processes: 9 disk cache hit, 18 internal.` (`Executed 0
  out of 1 test`)
- `network-denied (ubuntu-latest, .)`, job 144577618114: `INFO: 74509 processes: 35730 internal,
  1487 linux-sandbox, 37777 local.`
- `network-denied (ubuntu-latest, e2e/smoke)`, job 144577617986: `INFO: 113 processes: 75
  internal, 12 linux-sandbox, 28 local.`

No log of the run names `processwrapper-sandbox`. In `coverage` and the first step of
`manifest-only (e2e/smoke)` every spawn was a disk cache hit, so those two steps ran no process of
any strategy; a cached result is reused whatever the strategy ("Disk cache" below), and run
47181159208 above shows both steps' spawns in `linux-sandbox`.

Confirmed (T059) on PR #10's run 47793005968 (pull_request, head `487e81d`, the code with the final
review's fixes T052–T057; every job passed, `conclusion` job 146558111185; tdd-log T058):

- `test (ubuntu-latest, .)`, job 146539692767: `bazel test //...` `INFO: 74511 processes: 3 disk
  cache hit, 35731 internal, 1488 linux-sandbox, 37774 local.`; `conformance_1_4_2_test` `INFO:
  897 processes: 6 internal, 1 linux-sandbox, 890 local.`; `env_inherit_set_test` `INFO: 8
  processes: 6 internal, 1 linux-sandbox, 1 local.`; `reproducible_test` `INFO: 2 processes: 12
  action cache hit, 1 internal, 1 linux-sandbox.`
- `test (ubuntu-latest, e2e/smoke)`, job 146539692898: `INFO: 113 processes: 35 disk cache hit, 75
  internal, 5 linux-sandbox.`
- `manifest-only (.)`, job 146539692637: `INFO: 74511 processes: 3 disk cache hit, 35731 internal,
  1488 linux-sandbox, 37774 local.`; the `--spawn_strategy=local` step `INFO: 647 processes: 73864
  action cache hit, 484 disk cache hit, 1 internal, 647 local.`
- `manifest-only (e2e/smoke)`, job 146539692598: `INFO: 113 processes: 35 disk cache hit, 75
  internal, 5 linux-sandbox.`; the `--spawn_strategy=local` step `INFO: 8 processes: 96 action
  cache hit, 2 disk cache hit, 1 internal, 7 local.`
- `coverage`, job 146539692122: `INFO: 27 processes: 8 disk cache hit, 18 internal, 1
  linux-sandbox.`
- `network-denied (ubuntu-latest, .)`, job 146539692636: `INFO: 74511 processes: 35731 internal,
  1488 linux-sandbox, 37777 local.`
- `network-denied (ubuntu-latest, e2e/smoke)`, job 146539692961: `INFO: 113 processes: 75
  internal, 12 linux-sandbox, 28 local.`

No log of these seven jobs names `processwrapper-sandbox`.

**Disk cache**: `test`, `manifest-only` and `coverage` keep their disk cache; a cached result is
reused whatever the strategy (spec edge case). The first CI run of the change re-runs nearly every
test, because `launcher.js` and `run.bzl` change, so the process summaries show the strategy
(FR-020).

**`.bazelrc`** (FR-019): the comment above `test:linux --modify_execution_info=TestRunner=+block-network`
states that the key takes effect where `linux-sandbox` runs a test, as in CI's Linux test steps
that name it (this feature), and that `processwrapper-sandbox` and `local` ignore it (008 B21), so
it has no effect in the two places CI runs Linux tests without `linux-sandbox`: `manifest-only`'s
`--spawn_strategy=local` step (on purpose, FR-018) and the Release job (FR-017, "Expected
exceptions" above). Since T066; before, it said CI's Linux test jobs name `linux-sandbox`, which
those two do not.

## Part 4: Inventory (FR-010, FR-011)

Tests under bun:test's default 5,000 ms that start Bun or Bazel, directly or through a target's
launcher (E5). "Route": `spawnTarget` runs the target's launcher, which is Bun (`support/spawn.ts`
L106); `bunBuild` is `canary/build/support.ts` L68 (`Bun.spawnSync([execPath, "build", …])`);
`runInstall` is `canary/npm/support.ts` L103 (`Bun.spawn([execPath, "install", …])`). Every target
is `size` medium (300 s) unless noted. Lines are `main`'s and are re-checked at implementation.
The column "Slowest L / M / W" is filled from R7's job (T031), with run and job ids, and "Timeout
(constant)" by T032: the value and the name of the constant that holds it (R7 "Size and form"), or
for a hook its target's `--timeout`. A cell for an OS where none of the row's tests ran reads
`n/a (incompatible)` or `n/a (skipped)` (R7 "Measurement", FR-011).

"Slowest L / M / W" (T031) is in milliseconds, the largest over the runs on `ubuntu-latest`,
`macos-latest` and `windows-latest` of CI run 47181159208 (workflow_dispatch, head `57b9dcf`), job
`timings`: group `tests` (10 runs per target) jobs 144520503232, 144520502591, 144520503028; group
`bazel-in-bazel` (3 runs) jobs 144520502877, 144520503082, 144520503548; group `smoke` (10 runs)
jobs 144520503113, 144520503120, 144520503140, each in that order of OS. For a test row it is the
slowest `(pass) <name> [<ms>]` (BT4) of the row's tests; for a hook row, the largest `Ran … [<ms>]`
less the sum of that run's test durations (R7 "Measurement"). Every run passed but one, noted below.
Row 78's macOS cell is the exception: a run that bun:test cut at its timeout outside that job is
at least as slow (R7 "Size and form", "Notes of T063"), and the cell is a lower bound, so its
timeout is sized from one (T068).

| # | Target (`//bun/tests/…`) | File: test lines (×instances) | Route | Slowest L / M / W | Timeout (constant) |
|---|---|---|---|---|---|
| 1 | `run:failing_spawn_test` | `run/failing_spawn.test.ts`: 4 | spawnTarget | 248.89 / 504.11 / 130.59 | 5,000 `SPAWN_TIMEOUT_MS` |
| 2 | `run/length:length_test` | `length.test.ts`: 4 | spawnTarget | 357.55 / 461.48 / 317.41 | 5,000 `SPAWN_TIMEOUT_MS` |
| 3 | `run/stdin:stdin_test` | `stdin.test.ts`: 4 | spawnTarget | 307.62 / 548.22 / 149.83 | 5,000 `SPAWN_TIMEOUT_MS` |
| 4 | `run/manifest:manifest_only_test` | `manifest_only.test.ts`: 25, 32, 40 | spawnTarget | 186.82 / 534.78 / 161.04 | 5,000 `SPAWN_TIMEOUT_MS` |
| 5 | `run/guard:guard_test` | `guard.test.ts`: 13, 27 (×7), 32, 38, 42, 46 (12) | spawnTarget | 295.37 / 674.77 / 138.44 | 5,000 `SPAWN_TIMEOUT_MS` |
| 6 | `run/guard:fail_closed_test` | `fail_closed.test.ts`: 19, 26, 34, 42 | `Bun.spawnSync(execPath)` | 18.65 / 42.91 / 69.66 | 5,000 `SPAWN_TIMEOUT_MS` |
| 7 | `run/guard:caught_test` | `caught.test.ts`: 4 | spawnTarget | 239.89 / 522.43 / 168.56 | 5,000 `SPAWN_TIMEOUT_MS` |
| 8 | `run/spaces:manifest_spawn_test` | `manifest_spawn.test.ts`: 4 | spawnTarget | 153.13 / 292.44 / 139.42 | 5,000 `SPAWN_TIMEOUT_MS` |
| 9 | `run/isolation:isolation_test` | `isolation.test.ts`: 34, 41, 55, 61 | spawnTarget | 249.25 / 586.48 / 138.22 | 5,000 `SPAWN_TIMEOUT_MS` |
| 10 | `run/isolation:install_test` | `install.test.ts`: 42 (×2) | spawnTarget | 250.05 / 589.59 / 145.83 | 5,000 `SPAWN_TIMEOUT_MS` |
| 11 | `run/isolation:bun_options_test` | `bun_options.test.ts`: 4, 11, 20 | spawnTarget; 20 `Bun.spawnSync` of `launcher.js` | 19.47 / 35.00 / 69.61 | 5,000 `SPAWN_TIMEOUT_MS` |
| 12 | `run/isolation:bun_options_injection_test` | `bun_options_injection.test.ts`: 17 (×4), 28 | spawnTarget | 24.01 / 54.67 / n/a (incompatible) | 5,000 `SPAWN_TIMEOUT_MS` |
| 13 | `run/isolation:transpiler_cache_test` | `transpiler_cache.test.ts`: 10 | spawnTarget (×2) | 478.81 / 905.99 / 266.16 | 5,000 `SPAWN_TIMEOUT_MS` |
| 14 | `run/protocol/filter:filter_test` | `filter.test.ts`: 7, 16 | spawnTarget | 263.77 / 546.50 / 119.07 | 5,000 `SPAWN_TIMEOUT_MS` |
| 15 | `run/protocol/shard:shard_spawn_test` | `shard_spawn.test.ts`: 25, 35, 45 (×2) | spawnTarget | 958.75 / 2133.37 / 433.81 | 5,000 `SPAWN_TIMEOUT_MS` (L25, L45 ×2); 15,000 `FOUR_SHARDS_TIMEOUT_MS` (L35) |
| 16 | `run/protocol/allowlist:allowlist_test` | `allowlist.test.ts`: 53 (×15), 61 (×25) | spawnTarget | 238.64 / 742.27 / 125.07 | 5,000 `SPAWN_TIMEOUT_MS` |
| 17 | `run/protocol/args:args_spawn_test` | `args_spawn.test.ts`: 4, 10 | spawnTarget | 418.13 / 728.24 / 319.98 | 5,000 `SPAWN_TIMEOUT_MS` |
| 18 | `run/protocol/coverage:coverage_spawn_test` | `coverage_spawn.test.ts`: 6 | spawnTarget | 246.11 / 1472.58 / 112.05 | 10,000 `SPAWN_TIMEOUT_MS` |
| 19 | `run/protocol/coverage:coverage_chdir_test` | `chdir_spawn.test.ts`: 6 | spawnTarget | 274.68 / 575.34 / 148.20 | 5,000 `SPAWN_TIMEOUT_MS` |
| 20 | `run/protocol/junit:junit_test` | `junit.test.ts`: 5 | spawnTarget | 256.27 / 603.62 / 157.02 | 5,000 `SPAWN_TIMEOUT_MS` |
| 21 | `run/timestamp:timestamp_test` | `timestamp.test.ts`: 10 | spawnTarget | 258.65 / 473.30 / 133.31 | 5,000 `SPAWN_TIMEOUT_MS` |
| 22 | `run/exit:exit_test` | `exit.test.ts`: 4 | spawnTarget | 228.45 / 399.02 / 185.86 | 5,000 `SPAWN_TIMEOUT_MS` |
| 23 | `run/args:args_test` | `args.test.ts`: 7 (×5), 15 (×2) | spawnTarget | 265.52 / 661.42 / 281.92 | 5,000 `SPAWN_TIMEOUT_MS` |
| 24 | `run/args:args_quotes_test` | `args_quotes.test.ts`: 6 | spawnTarget | 248.21 / 519.69 / n/a (incompatible) | 5,000 `SPAWN_TIMEOUT_MS` |
| 25 | `run/tree:sibling_spawn_test` | `sibling_spawn.test.ts`: 13, 20, 27, 33 | spawnTarget | 236.11 / 637.95 / 219.58 | 5,000 `SPAWN_TIMEOUT_MS` |
| 26 | `run/relative:relative_spawn_test` | `relative_spawn.test.ts`: 20 (×2), 42 (×2), 63 (×2) | spawnTarget; 63 `Bun.spawn` of the launcher | 273.76 / 574.90 / n/a (incompatible) | 5,000 `SPAWN_TIMEOUT_MS` |
| 27 | `build:consumers_test` | `consumers.test.ts`: 16, 46, 52 | spawnTarget | 263.30 / 625.40 / 129.27 | 5,000 `SPAWN_TIMEOUT_MS` |
| 28 | `build:data_npm_test` | `data_npm.test.ts`: 22 | spawnTarget | 248.02 / 571.76 / 166.40 | 5,000 `SPAWN_TIMEOUT_MS` |
| 29 | `build:dir_data_test` | `dir_data.test.ts`: 13 | spawnTarget | 239.33 / 373.31 / 139.70 | 5,000 `SPAWN_TIMEOUT_MS` |
| 30 | `build:dir_data_coverage_test` | `dir_data_coverage_spawn.test.ts`: 11 | spawnTarget | 238.30 / 1344.81 / 120.80 | 10,000 `SPAWN_TIMEOUT_MS` |
| 31 | `build:oracle_test` | `oracle.test.ts`: 54 (×99) | `oracleRun`, `install` (`support/oracle_build.ts` L106, L167) | 56.19 / 472.48 / 166.44 | 5,000 `SPAWN_TIMEOUT_MS` |
| 32 | `build/compile:oracle_test` | `compile/oracle.test.ts`: 106 (×7), 121 (×2), 131 | oracle runs | 580.71 / n/a (incompatible) / n/a (incompatible) | 5,000 `SPAWN_TIMEOUT_MS` |
| 33 | `build/compile:run_test` | `compile/run.test.ts`: 35, 54 | spawnTarget | 21.43 / 362.08 / 66.26 | 5,000 `SPAWN_TIMEOUT_MS` |
| 34 | `npm/fixtures/hoisted:phantom_test` | `hoisted/phantom.test.ts`: 7 | spawnTarget | 231.61 / 577.86 / 230.40 | 5,000 `SPAWN_TIMEOUT_MS` |
| 35 | `npm/fixtures/jsx:render_spawn_test` | `render_spawn.test.ts`: 6 | spawnTarget | 335.45 / 647.10 / 210.82 | 5,000 `SPAWN_TIMEOUT_MS` |
| 36 | `npm/fixtures/scope_sibling:scope_test` | `scope.test.ts`: 4 | spawnTarget | 240.17 / 1033.71 / 114.80 | 10,000 `SPAWN_TIMEOUT_MS` |
| 37 | `npm/fixtures/basic:phantom_test` | `basic/phantom.test.ts`: 7 | spawnTarget | 248.83 / 597.15 / 151.14 | 5,000 `SPAWN_TIMEOUT_MS` |
| 38 | `npm/fixtures/basic/bins:bins_test` | `bins.test.ts`: 8, 15 | spawnTarget | 238.68 / 585.74 / 129.11 | 5,000 `SPAWN_TIMEOUT_MS` |
| 39 | `npm/fixtures/basic/nomatch:nomatch_test` | `nomatch.test.ts`: 4 | spawnTarget | 236.36 / 495.77 / 186.79 | 5,000 `SPAWN_TIMEOUT_MS` |
| 40 | `npm/fixtures/basic/undeclared:undeclared_test` | `undeclared.test.ts`: 7 | spawnTarget | 238.99 / 630.56 / 137.15 | 5,000 `SPAWN_TIMEOUT_MS` |
| 41 | `npm/fixtures/basic/isolation:isolation_test` | `isolation.test.ts`: 30, 37, 44 (×2) | spawnTarget | 254.30 / 776.86 / 133.66 | 5,000 `SPAWN_TIMEOUT_MS` |
| 42 | `npm/fixtures/workspace/packages/w2:undeclared_test` | `undeclared.test.ts`: 7 | spawnTarget | 261.34 / 627.89 / 124.01 | 5,000 `SPAWN_TIMEOUT_MS` |
| 43 | `npm/fixtures/workspace/packages/w1:optional_test` | `optional.test.ts`: 8 | spawnTarget | 251.80 / 470.01 / 169.28 | 5,000 `SPAWN_TIMEOUT_MS` |
| 44 | `npm/workspaces:glob_compare_test` | `glob_compare.test.ts`: 26 (×29) | `Bun.spawn` (`bun install --lockfile-only`) | 21.72 / 94.84 / 139.80 | 5,000 `SPAWN_TIMEOUT_MS` |
| 45 | `canary:c7_windows_args_test` | `c7_windows_args.test.ts`: 17, 24 | spawnTarget | n/a (incompatible) / n/a (incompatible) / 168.32 | 5,000 `SPAWN_TIMEOUT_MS` |
| 46 | `canary:c16_windows_bun_options_test` | `c16_windows_bun_options.test.ts`: 13 | spawnTarget | n/a (incompatible) / n/a (incompatible) / 52.41 | 5,000 `SPAWN_TIMEOUT_MS` |
| 47 | `canary:c1_preserve_symlinks_test` | `c1_preserve_symlinks.test.ts`: 14 | `Bun.spawnSync(execPath)` | 9.65 / 38.16 / 50.11 | 5,000 `SPAWN_TIMEOUT_MS` |
| 48 | `canary:c2_snapshot_test` | `c2_snapshot.test.ts`: 14 | `Bun.spawnSync(execPath)` | 16.58 / 25.51 / 78.52 | 5,000 `SPAWN_TIMEOUT_MS` |
| 49 | `canary:c4_config_form_test` | `c4_config_form.test.ts`: 17 (×2) | `Bun.spawnSync(execPath)` | 9.43 / 30.34 / 59.97 | 5,000 `SPAWN_TIMEOUT_MS` |
| 50 | `canary:c17_leading_dashdash_test` | `c17_leading_dashdash.test.ts`: 23 (×2) | `Bun.spawnSync(execPath)` | 9.58 / 27.50 / 37.46 | 5,000 `SPAWN_TIMEOUT_MS` |
| 51 | `canary:c18_extensionless_bin_test` | `c18_extensionless_bin.test.ts`: 36 (×2) | `Bun.spawnSync(execPath)` | 9.61 / 18.58 / 38.83 | 5,000 `SPAWN_TIMEOUT_MS` |
| 52 | `canary/build:c_ancestor_test` | `c_ancestor.test.ts`: 45, 57, 69, 77 | bunBuild | 21.61 / 60.92 / 110.59 | 5,000 `SPAWN_TIMEOUT_MS` |
| 53 | `canary/build:c_config_test` | `c_config.test.ts`: 43, 51, 58, 66 | bunBuild; `Bun.spawnSync` (L18) | 11.64 / 60.78 / 104.22 | 5,000 `SPAWN_TIMEOUT_MS` |
| 54 | `canary/build:c_define_test` | `c_define.test.ts`: 35 (×7) | bunBuild | 12.93 / 40.45 / 71.39 | 5,000 `SPAWN_TIMEOUT_MS` |
| 55 | `canary/build:c_dirname_test` | `c_dirname.test.ts`: 22 (×2) | bunBuild | 11.55 / 24.65 / 129.09 | 5,000 `SPAWN_TIMEOUT_MS` |
| 56 | `canary/build:c_env_test` | `c_env.test.ts`: 30, 38 | bunBuild | 22.14 / 246.26 / 84.21 | 5,000 `SPAWN_TIMEOUT_MS` |
| 57 | `canary/build:c_flags_test` | `c_flags.test.ts`: 36, 42, 56 | bunBuild | 12.13 / 40.67 / 75.68 | 5,000 `SPAWN_TIMEOUT_MS` |
| 58 | `canary/build:c_metafile_test` | `c_metafile.test.ts`: 51 | bunBuild | 12.83 / 79.33 / 67.37 | 5,000 `SPAWN_TIMEOUT_MS` |
| 59 | `canary/build:c_publicpath_test` | `c_publicpath.test.ts`: 20 | bunBuild | 12.64 / 53.61 / 58.32 | 5,000 `SPAWN_TIMEOUT_MS` |
| 60 | `canary/build:c_target_test` | `c_target.test.ts`: 31, 37 | bunBuild | 47.31 / 203.11 / 266.47 | 5,000 `SPAWN_TIMEOUT_MS` |
| 61 | `canary/build:c_compile_test` | `c_compile.test.ts`: 76, 95, 114 | bunBuild; `runAlone` (support.ts L110) | 398.38 / n/a (incompatible) / n/a (incompatible) | 5,000 `SPAWN_TIMEOUT_MS` |
| 62 | `canary/build:c_symlink_test` | `c_symlink.test.ts`: `beforeAll` 26 (tests 37, 41, 45, 49) | bunBuild in a hook (R7 "Hooks") | 27.64 / 141.74 / n/a (incompatible) | `--timeout=5000` |
| 63 | `canary/npm:c_alias_test` | `c_alias.test.ts`: 7 | runInstall | 25.28 / 38.77 / 86.63 | 5,000 `SPAWN_TIMEOUT_MS` |
| 64 | `canary/npm:c_slot0_test` | `c_slot0.test.ts`: 10 | runInstall | 32.29 / 101.59 / 118.68 | 5,000 `SPAWN_TIMEOUT_MS` |
| 65 | `canary/npm:c_wsname_test` | `c_wsname.test.ts`: 7 | runInstall | 22.95 / 39.16 / 61.01 | 5,000 `SPAWN_TIMEOUT_MS` |
| 66 | `canary/npm:c_libc_test` | `c_libc.test.ts`: 19 | runInstall | 20.85 / 153.07 / 88.28 | 5,000 `SPAWN_TIMEOUT_MS` |
| 67 | `canary/npm:c_url2_test` | `c_url2.test.ts`: 11 | runInstall | 50.07 / 64.40 / 169.48 | 5,000 `SPAWN_TIMEOUT_MS` |
| 68 | `canary/npm:c_wskey_test` | `c_wskey.test.ts`: 7 | runInstall | 27.10 / 53.61 / 99.90 | 5,000 `SPAWN_TIMEOUT_MS` |
| 69 | `canary/npm:c_url1_test` | `c_url1.test.ts`: 11, 22 | runInstall | 24.10 / 42.15 / 105.32 | 5,000 `SPAWN_TIMEOUT_MS` |
| 70 | `canary/npm:c_wsdeps_test` | `c_wsdeps.test.ts`: 16 | runInstall | 38.98 / 104.35 / 98.36 | 5,000 `SPAWN_TIMEOUT_MS` |
| 71 | `canary/npm:c_bundled_test` | `c_bundled.test.ts`: 9 | runInstall | 29.51 / 41.82 / 96.88 | 5,000 `SPAWN_TIMEOUT_MS` |
| 72 | `canary/npm:c_infodeps_test` | `c_infodeps.test.ts`: 8, 28 | runInstall | 26.02 / 72.67 / 190.38 | 5,000 `SPAWN_TIMEOUT_MS` |
| 73 | `canary/npm:c_wsoptpeers_test` | `c_wsoptpeers.test.ts`: 18 | runInstall | 24.86 / 71.38 / 91.44 | 5,000 `SPAWN_TIMEOUT_MS` |
| 74 | `canary/npm:c_ver_test` | `c_ver.test.ts`: 10, 15 | runInstall | 28.24 / 132.92 / 131.65 | 5,000 `SPAWN_TIMEOUT_MS` |
| 75 | `canary/npm:c_oscpu_test` | `c_oscpu.test.ts`: 10 | runInstall | 27.50 / 66.12 / 66.66 | 5,000 `SPAWN_TIMEOUT_MS` |
| 76 | `canary/npm:c_ver1_test` | `c_ver1.test.ts`: 11 | runInstall (×2) | 262.15 / 135.08 / 206.31 | 5,000 `SPAWN_TIMEOUT_MS` |
| 77 | `canary/npm:c_ver0_test` | `c_ver0.test.ts`: 13 | runInstall (×2) | 52.88 / 138.37 / 182.74 | 5,000 `SPAWN_TIMEOUT_MS` |
| 78 | `canary/npm:c_patched_test` | `c_patched.test.ts`: 16 | `Bun.spawn` (install, patch, patch --commit) | 33.76 / ≥ 5005.24 (cut, T063) / 217.97 | 30,000 `SPAWN_TIMEOUT_MS` (from a lower bound, T068) |
| 79 | `canary/npm:c_integrity_test` | `c_integrity.test.ts`: 20 | runInstall | 26.91 / 37.29 / 111.71 | 5,000 `SPAWN_TIMEOUT_MS` |
| 80 | `canary/npm:c_rowinfo_test` | `c_rowinfo.test.ts`: 16, 47 | runInstall | 25.28 / 156.34 / 166.79 | 5,000 `SPAWN_TIMEOUT_MS` |
| 81 | `canary/npm:c_roworder_test` | `c_roworder.test.ts`: 55 | runInstall (×2) | 52.45 / 133.36 / 216.97 | 5,000 `SPAWN_TIMEOUT_MS` |
| 82 | `canary/npm:c_rootrow_test` | `c_rootrow.test.ts`: 19 | runInstall (×2) | 39.24 / 111.09 / 122.36 | 5,000 `SPAWN_TIMEOUT_MS` |
| 83 | `canary/npm:c_rowtail_test` | `c_rowtail.test.ts`: 43 | runInstall (×2) | 65.81 / 118.25 / 184.31 | 5,000 `SPAWN_TIMEOUT_MS` |
| 84 | `canary/npm:c_keypath_test` | `c_keypath.test.ts`: 11 | runInstall | 80.66 / 256.58 / 118.70 | 5,000 `SPAWN_TIMEOUT_MS` |
| 85 | `canary/npm:c_rowdevdeps_test` | `c_rowdevdeps.test.ts`: 11 | runInstall | 24.17 / 55.93 / 78.75 | 5,000 `SPAWN_TIMEOUT_MS` |
| 86 | `canary/npm:c_unlinked_test` | `c_unlinked.test.ts`: 10 | runInstall | 30.74 / 34.98 / 139.25 | 5,000 `SPAWN_TIMEOUT_MS` |
| 87 | `canary/npm:c_rootfields_test` | `c_rootfields.test.ts`: 37, 45 | runInstall (×2) | 42.40 / 91.12 / 148.66 | 5,000 `SPAWN_TIMEOUT_MS` |
| 88 | `canary/npm:c_bin_test` | `c_bin.test.ts`: 10 | runInstall | 25.09 / 94.58 / 135.76 | 5,000 `SPAWN_TIMEOUT_MS` |
| 89 | `canary/npm:c_peers_test` | `c_peers.test.ts`: 11, 38 | runInstall | 46.04 / 133.00 / 187.32 | 5,000 `SPAWN_TIMEOUT_MS` |
| 90 | `canary/npm:c_wsversion_test` | `c_wsversion.test.ts`: 12 | runInstall | 25.05 / 28.21 / 68.96 | 5,000 `SPAWN_TIMEOUT_MS` |
| 91 | `canary/npm:c_pkgext_test` | `c_pkgext.test.ts`: 16 | runInstall | 27.62 / 39.22 / 127.89 | 5,000 `SPAWN_TIMEOUT_MS` |
| 92 | `canary/npm:c_unresolved_test` | `c_unresolved.test.ts`: 10 | runInstall | 29.62 / 83.87 / 131.35 | 5,000 `SPAWN_TIMEOUT_MS` |
| 93 | `canary/npm:c_info_test` | `c_info.test.ts`: 6 | runInstall | 31.93 / 47.37 / 100.22 | 5,000 `SPAWN_TIMEOUT_MS` |
| 94 | `canary/npm:c_catalog_test` | `c_catalog.test.ts`: 16, 43, 61, 70, 82, 101 (×2), 114 (8) | runInstall | 30.23 / 120.31 / 100.02 | 5,000 `SPAWN_TIMEOUT_MS` |
| 95 | `canary/npm:c_overrides_test` | `c_overrides.test.ts`: 79 (×58) | runInstall | 34.73 / 93.59 / 144.60 | 5,000 `SPAWN_TIMEOUT_MS` |
| 96 | `integration:build_hermetic_test` (enormous) | `build_hermetic.test.ts`: 115, 123 (×7), 134, 145 | `Bun.spawnSync(execPath, "build")` (L80) | 133.23 / 350.01 / 955.46 | 5,000 `SPAWN_TIMEOUT_MS` |
| 97 | e2e/smoke `//bundle:hello_test` | `e2e/smoke/bundle/hello.test.ts`: 4 | `Bun.spawnSync` of the `bun_compile` executable, which embeds Bun | 6.69 / 98.95 / 443.57 | 5,000 `SPAWN_TIMEOUT_MS` |
| 98 | `canary/npm:c_winname_test` (enormous) | `c_winname.test.ts`: `afterAll` 38 | `Inner.close()`: the inner `bazel shutdown` (hook) | n/a (incompatible) / n/a (incompatible) / 1342.24 | `--timeout=10000` |
| 99 | `integration:bins_test` (enormous) | `bins.test.ts`: `afterAll` 26 | `Inner.close()`: the inner `bazel shutdown` (hook) | 944.48 / 1074.74 / 1536.35 | `--timeout=10000` |
| 100 | `integration:build_failures_test` (enormous) | `build_failures.test.ts`: `afterAll` 20 | `Inner.close()`: the inner `bazel shutdown` (hook) | 14643.24 / 1308.06 / 1133.51 | `--timeout=75000` |
| 101 | `integration:build_hermetic_test` (enormous) | `build_hermetic.test.ts`: `afterAll` 27 | `Inner.close()`: the inner `bazel shutdown` (hook) | 814.83 / 865.95 / 1423.79 | `--timeout=10000` |
| 102 | `integration:build_reproducible_test` (enormous) | `build_reproducible.test.ts`: `afterAll` 22 | `Inner.close()` of `first` and `second`: the inner `bazel shutdown` (hook) | 1717.22 / 3819.28 / 2148.66 | `--timeout=20000` |
| 103 | `integration:conflict_test` (enormous) | `conflict.test.ts`: `afterAll` 17 | `Inner.close()`: the inner `bazel shutdown` (hook) | 930.04 / 1116.18 / 1897.72 | `--timeout=10000` |
| 104 | `integration:credentials_test` (enormous) | `credentials.test.ts`: `afterAll` 22 | `Inner.close()` of each session, through `cleanups`: the inner `bazel shutdown` (hook) | 1457.17 / 1497.23 / 1318.79 | `--timeout=10000` |
| 105 | `integration:fetch_algorithms_test` (enormous) | `fetch_algorithms.test.ts`: `afterAll` 16 | `Inner.close()`: the inner `bazel shutdown` (hook) | 1066.86 / 1196.22 / 1088.93 | `--timeout=10000` |
| 106 | `integration:integrity_test` (enormous) | `integrity.test.ts`: `afterAll` 16 | `Inner.close()`: the inner `bazel shutdown` (hook) | 857.65 / 1088.74 / 1175.32 | `--timeout=10000` |
| 107 | `integration:laziness_test` (enormous) | `laziness.test.ts`: `afterAll` 19 | `Inner.close()`: the inner `bazel shutdown` (hook) | 944.72 / 851.42 / 1169.86 | `--timeout=10000` |
| 108 | `integration:lockfile_errors_test` (enormous) | `lockfile_errors.test.ts`: `afterAll` 15 | `Inner.close()`: the inner `bazel shutdown` (hook) | 795.72 / 919.55 / 1676.35 | `--timeout=10000` |
| 109 | `integration:manifest_mismatch_test` (enormous) | `manifest_mismatch.test.ts`: `afterAll` 11 | `Inner.close()`: the inner `bazel shutdown` (hook) | 204.95 / 540.07 / 1083.32 | `--timeout=10000` |
| 110 | `integration:members_test` (enormous) | `members.test.ts`: `afterAll` 15 | `Inner.close()`: the inner `bazel shutdown` (hook) | 940.34 / 775.23 / 1026.68 | `--timeout=10000` |
| 111 | `integration:multi_test` (enormous) | `multi.test.ts`: `afterAll` 17 | `Inner.close()`: the inner `bazel shutdown` (hook) | 216.18 / 641.46 / 958.91 | `--timeout=5000` |
| 112 | `integration:registries_test` (enormous) | `registries.test.ts`: `afterAll` 22 | `Inner.close()`, through `cleanups`: the inner `bazel shutdown` (hook) | 1000.44 / 874.64 / 2236.43 | `--timeout=15000` |
| 113 | `integration:rename_test` (enormous) | `rename.test.ts`: `afterAll` 20 | `Inner.close()`: the inner `bazel shutdown` (hook) | 902.32 / n/a (incompatible) / n/a (incompatible) | `--timeout=5000` |
| 114 | `integration:replace_test` (enormous) | `replace.test.ts`: `afterAll` 53 | `Inner.close()` of `good` and `bad`: the inner `bazel shutdown` (hook) | 1428.06 / 1667.06 / 2087.80 | `--timeout=15000` |
| 115 | `integration:reproducible_test` (enormous) | `reproducible.test.ts`: `afterAll` 16 | `Inner.close()`: the inner `bazel shutdown` (hook) | 830.44 / 1415.16 / 1755.56 | `--timeout=10000` |
| 116 | `integration:restricted_test` (enormous) | `restricted.test.ts`: `afterAll` 23 | `Inner.close()`: the inner `bazel shutdown` (hook) | 713.88 / 1020.96 / 1002.29 | `--timeout=10000` |
| 117 | `integration:scale_test` (enormous) | `scale.test.ts`: `afterAll` 34 | `Inner.close()`: the inner `bazel shutdown` (hook) | 919.78 / 1890.32 / 1178.06 | `--timeout=10000` |
| 118 | `integration:source_node_modules_test` (enormous) | `source_node_modules.test.ts`: `afterAll` 21 | `Inner.close()` of each session in `sessions`: the inner `bazel shutdown` (hook) | 1196.56 / 1600.90 / 2015.04 | `--timeout=15000` |
| 119 | `integration:stale_link_test` (enormous) | `stale_link.test.ts`: `afterAll` 18 | `Inner.close()`: the inner `bazel shutdown` (hook) | 1036.74 / 1028.62 / 2028.10 | `--timeout=15000` |
| 120 | `integration:toolchain_tags_test` (enormous) | `toolchain_tags.test.ts`: `afterAll` 11 | `Inner.close()`: the inner `bazel shutdown` (hook) | 899.49 / 887.71 / 1428.95 | `--timeout=10000` |

Notes: 26 (L20) spawns only where a runfiles tree exists; it is listed. 2, 12 and 16's rejected
arguments fail in the launcher, which is a Bun process. Rows 44 and 95 were counted exactly by
T029 (29 cases in `glob_members.json`, 58 in `CASES`). Hooks (R7 "Hooks", Part 6): rows 62 and
98–120 (T029, re-checked against HEAD `2478def`): `c_symlink_test`'s `beforeAll` builds with Bun;
`c_winname_test`'s `afterAll` and that of 22 of the 25 `integration/*.test.ts` files close an
inner Bazel (`Inner.close()` runs the inner `bazel shutdown`, `integration/support/inner.ts`
L246–L247); their tests are listed below as already timed. No other hook starts Bun or Bazel:
`run/isolation/install.test.ts`'s `beforeAll` and `afterAll` start and stop an in-process server,
`replace.test.ts`'s `beforeAll` writes files (the `Inner` constructor starts no Bazel),
`c_compile.test.ts`'s `afterEach` removes directories, the `afterAll` of
`npm/fixtures/basic/isolation/isolation.test.ts` and `glob_compare.test.ts` and the `afterEach` of
`support/npm_registry.test.ts` stop a registry, and `conformance.test.ts`'s `afterAll` prints.
`harness.test.ts`, `launcher_fetch.test.ts` and `ci_tools.test.ts` have no hook. T029's scan of
every `test()` call of `bun/tests` and `e2e/smoke` found no other test under the default that
starts Bun or Bazel, and no listed one that does not.

Notes of T031 (run 47181159208). Where a file also holds tests outside the inventory (rows 27, 28,
29, 31, 33, 57, 58, 96), the row's tests are those of its listed lines, matched by name; the
others' slowest durations count in their target's sum (T032). Row 31's `define:define_33000` skips
itself on Windows (`test.skipIf`, L54) and counts on Linux and macOS. Row 94 holds 8 instances,
not 9: L101's loop gives 2, and each run printed 8 tests. Row 118 on Windows: run 1 of 3 failed
(job 144520503548), `(fail) ignored, default strategy: b and r from the source node_modules do
not load [37884.49ms]`, `error: phantom_test` / `Expected to contain: "Cannot find module 'b'"`,
the flake feature 008 reported (its tdd-log T079) that the spec leaves out of scope (Assumptions);
its cell, and its target's durations in T032, are read from runs 2 and 3. Row 100 on Linux reads
10,759 to 14,643 ms in its three runs against at most 1,308 ms on macOS and Windows: besides its
`afterAll` (L20), `build_failures.test.ts` runs `await hasLinuxSandbox()` at module load (L366),
an inner `bazel build --nobuild` on Linux only, the one work outside the tests that only Linux
runs, so the difference is read as `Ran` including it. That probe is neither a test nor a hook, so FR-010 does not list it; the row's Linux duration is an upper bound of the hook's,
and T032 sizes the hook from it as measured, which keeps FR-012's "at least five times".

Notes of T032. "Timeout (constant)" applies R7 "Size and form" to "Slowest L / M / W": in ms, the
value and the constant that holds it, or a hook's target's `--timeout`. Every listed test of a file
takes its file's one constant, except row 15: `FOUR_SHARDS_TIMEOUT_MS` = 15,000 for L35 (958.75 /
2133.37 / 433.81) and `SPAWN_TIMEOUT_MS` = 5,000 for L25 and L45's two (492.52 / 993.76 / 249.16).
Rows 31, 33, 44, 53, 55, 56, 60, 94, 95 and 96 have a slowest test more than twice as slow as
their fastest but every test of the row sizes to 5,000, so one constant each (R7 "Size and
form"). Target sums (FR-013 as amended, R7 "Target sums"): each listed test's timeout, each hook's
`--timeout` once (every listed hook is a `beforeAll` or `afterAll`), and the slowest duration over
the three OSes of each other test of the target (T031's runs). One target exceeds its Bazel
timeout: `//bun/tests/build:oracle_test`, medium (300 s), sums 99 × 5,000 ms for row 31 plus
1.58 ms and 8.75 ms for its other two tests, 495,010 ms; `timeout = "long"` (900 s) fits it
(T040). The largest others: `canary/npm:c_overrides_test` 58 × 5,000 = 290,000 ms and
`run/protocol/allowlist:allowlist_test` 40 × 5,000 = 200,000 ms, within medium's 300 s; among the
enormous (3,600 s) targets, `integration:build_hermetic_test` 311,450 ms (row 96's 10 × 5,000, row
101's 10,000, and 251,450 ms for its 12 other tests) and `integration:multi_test` 268,260 ms
(5,000 and 263,260 ms for its 10 tests). No sum exceeds 3,600 s.

SC-004 (T041, R8): in CI run 47191372903 (workflow_dispatch, head `717072f`), job `patched-30`,
`//bun/tests/canary/npm:c_patched_test` under row 78's 15,000 ms of then (30,000 since T063) passed 30 out of 30 runs with one
attempt each on `macos-latest` (job 144557494991, `Stats over 30 runs: max = 1.5s, min = 0.4s, avg
= 0.6s, dev = 0.3s`) and `windows-latest` (job 144557494876, `max = 0.5s, min = 0.3s, avg = 0.4s,
dev = 0.0s`), each `Executed 1 out of 1 test: 1 test passes.`

Notes of T063 (second final review, finding 1). The job logs of every completed CI run of this
branch (47181159208, 47191372903, 47196956406, 47202185862, 47782641572, 47793005968, 47800868335,
47806080571; 47181159208 is the one that failed) and of the earlier runs the spec and this file
cite (45844059685, 46418835839, 46877794427), 262 jobs, were searched for a test or hook that bun:test
cut (`timed out after`, `hook timed out`) and for Bazel's `TIMEOUT`. Under `--test_output=errors`
(`tools/preset.bazelrc`, BZ3) each failed attempt's log is printed, a flaky one's included, so
every cut is in them. Found: row 78 on `macos-latest`, `(fail) bun patch --commit writes
patchedDependencies keyed name@version` cut at 5,000 ms in run 45844059685 (job 139992985072,
`[5002.40ms]`, `FLAKY`), 46418835839 (job 141848416628, `[5000.68ms]`, `FLAKY`) and 47181159208
(job 144520503105, both attempts, `[5005.24ms]` and `[5005.00ms]`, `FAILED`). Its slowest macOS
duration is therefore at least 5,005.24 ms, not the timing job's 2,932.93 ms: five times that is
25,026.2 ms, 30,000 ms rounded up, the constant since T063 (15,000 ms before). That is five times a
lower bound (third final review, T068): how long the cut runs would have taken is unknown beyond
the cut, 30,000 ms is six times the 5,000 ms at which they were cut, and whether it is five times
their real duration is unverified; the evidence that it suffices is SC-004's 30 of 30 runs above,
the slowest 1.5 s. Its target, medium
(300 s), holds this one test: 30,000 ms, within 300 s (FR-013). The only other cut tests are
`integration:build_hermetic_test`'s compile cases, `control: … bun build --compile of the same
files …` (`[5063.41ms]`) and `red record: … --compile reads the root package.json's "type" and
"sideEffects"` (`[5016.14ms]`) in run 46418835839 (`network-denied (macos-latest, .)`, job
141848416741). They are no Part 4 row: feature 008 gave them `COMPILE_TIMEOUT_MS` (60,000 ms,
commit `9d09eab`, after that run), at least five times the durations those runs printed, which are
lower bounds as row 78's are; even with its five compile
cases at their full 60,000 ms, the target's sum (T032: 311,450 ms) stays under 611,450 ms, within
its 3,600 s. No other row's test or hook was cut in these runs, and no target hit Bazel's timeout.

Already timed, checked and unchanged (spawn Bun or Bazel with a per-test timeout):
`run/guard/large_set.test.ts`, `over_limit.test.ts` (60 s); `canary/build/c_flags.test.ts` L65,
`c_metafile.test.ts` L59 (60 s); `c_filemode.test.ts` (50 s, large); `canary/npm/c_winname.test.ts`
(1,200 s, enormous); `npm/conformance/conformance.test.ts` L203 (600 s, enormous);
`integration/build_hermetic.test.ts` L198–L370 (60 s, 1,200 s); `integration/scale.test.ts`
(3,600 s); every other `integration/*.test.ts` test (`INNER_TIMEOUT`, 1,200 s; counted per file).
Spawning nothing: `build/driver.test.ts` (replaced spawn), `integration/ci_tools.test.ts`,
`canary/npm/readers.test.ts`, `canary/c13_regexp_limit.test.ts`, `run/protocol/env/*`,
`npm/conformance/citations.test.ts`, `graph.test.ts`, the `render.test.tsx` files, and the
non-spawning tests of the listed files.

## Part 5: Reliances

No new reliance on an undocumented form. Removed: the launcher's reliance on WIN-argv's quoting as
the length Windows builds (feature 002 R2), replaced by bounds (R1). The console duration form read
in R7 is documented (BT4) and used only as measurement, by no code; that its `Ran` duration includes
the hooks is not documented, and T040 observed it for a `beforeAll` and an `afterAll` (R7
"Measurement"). The unprofiled check (R9) reads Bazel's console output only in a temporary CI step,
whose result is recorded and relied on by no code.

## Part 6: Spec corrections found in planning and analysis

- FR-010's inventory includes hooks: a `beforeAll`, `beforeEach`, `afterEach` or `afterAll` hook
  that starts Bun or Bazel runs under bun:test's default (BT1: a hook's default is "same as a
  test's"), and bun.com documents no hook timeout argument (BT5); its target's `--timeout` argument
  is the documented route (R7 "Hooks"). Found in planning: `c_symlink_test`'s `beforeAll`. Found in
  analysis: the `afterAll` hooks that close an inner Bazel, in `c_winname.test.ts` and about 20
  `integration/*.test.ts` files; T029 lists each, and T032 counts hooks in their targets' sums.
  Decided by the lead under the user's delegation (2026-12-04).
- FR-013 is met by raising a target's `timeout` attribute, not its `size` (BZ2: size sets resource
  estimation). Decided by the lead under the user's delegation (2026-12-04).
- FR-013 amended (found in analysis): a target's sum is the inventory's per-test timeouts plus the
  slowest CI durations of the target's other tests, no longer every test's declared timeout.
  `//bun/tests/integration:build_hermetic_test` (row 96) declares `INNER_TIMEOUT` (1,200 s) for the
  tests at L269, L290 (in a loop), L314, L349 and L370 (in a loop): at least 6,000 s, more than
  `eternal`'s 3,600 s (BZ2), so no `timeout` value could hold the first rule's sum and T032 and T040
  had no path. Those timeouts are bounds feature 008 set for tests outside the inventory; what such
  a test adds to its target's run is its duration. Decided by the lead under the user's delegation
  (2026-12-04).
- Found in task generation: bazel_lib's `bzl_library` macro (its docstring: "Generates
  starlark_doc_extract targets, one for each element of `srcs`") already gives each library outside
  a `private` package a `<name>.doc_extract`, so the four `//bun:*` libraries are checked today and
  the 32 of `bun/private` are not; R6 keeps its own extract for all 36, so one unittest covers them
  alike. `.github/workflows/release_prep.sh` (rules-template's) builds every `starlark_doc_extract`
  in `//...` and archives `bazel-bin` as the release's docs. Since 008 T090 that includes
  `//bun/tests/build:build_bzl_doc`, and R6 would add 36 test extracts, private modules among them,
  to what the registry renders as the module's documentation (constitution I). Its query becomes
  `kind("starlark_doc_extract rule", //...) except //bun/tests/...`, leaving the four public
  libraries' extracts feature 001 verified. Decided by the lead under the user's delegation
  (2026-12-04). The spec states it under FR-021 since the analysis (2026-12-04).
- Found in the second analysis (2026-12-04): FR-006 and SC-001 require red first only for the
  outcomes that change (FR-001's wording, FR-003's band); FR-002's outcome is the same before and
  after and is shown green before and after. FR-005 and SC-002 read "unchanged except US3's
  per-test timeouts", because T033–T039 add those to tests of features 002 to 008; SC-002's
  three-OS evidence with the tests unchanged is the change's first CI run (T030, T031). FR-010,
  FR-011, FR-012, US3-2 and the Inventory entry name hooks as FR-013 does. FR-003 counts an
  `exited` that rejects as Bun not starting (R2). FR-020 includes the unprofiled check of R9
  (US2-4). Decided by the lead under the user's delegation (2026-12-04).
- Found in the third analysis (2026-12-04): US1's independent test and FR-005 name `length_test`,
  which runs the `manual` target `long_cmdline_test` and expects its refusal, instead of
  `long_cmdline_test`, which exits 1 by design. US3-4 names `slow_declared_test`, which runs
  `slower.test.ts` with `args = ["--timeout=6000"]`, instead of `slow_test`, which runs
  `slow.test.ts`. FR-005 and SC-002 read "unchanged except US3's timeouts": a test's per-test
  timeout, a hook's target's `--timeout` argument and a target's `timeout` attribute, as T043
  allows. FR-011 records `n/a (incompatible)` or `n/a (skipped)` for an OS where a listed test or
  hook cannot run, and FR-012 and FR-013 size it from the OSes where it ran (R7 "Measurement"). A
  failed run of `source_node_modules_test` in the timing job is recorded and reported, and the
  measurement continues (spec Assumptions, R7 "Measurement"). That `Ran` includes the hooks is
  checked by T040 (R7 "Measurement", Part 5). The release docs query ("Found in task generation"
  above) also drops `//bun/tests/build:build_bzl_doc`'s extract, which the archive holds on `main`
  since feature 008 T090, so the archive holds the four public libraries' extracts only; T012 checks
  the query once in a clean tree and no test guards it, and the PR body states the change (T047).
  Since T054 a CI step guards it (final review, finding 3, below).
  Decided by the lead under the user's delegation (2026-12-04).
- Found in the final review (2026-12-07, the Claude review of the final run; the Codex review
  approved). Decided by the lead under the user's delegation (2026-12-07):
  - Finding 1 (FR-008, T052): `bzl_library_test` missed a library whose `srcs` repeat a listed
    library's source, and T050 called that a limit no supported API could close. `bzl_inventory`,
    a rule finalizer calling `native.existing_rules()` (MC1, NA1), closes it (R6 "Inventory"). The
    task proposed a legacy macro called at the end of each BUILD file; a finalizer is used instead
    because it sees the targets declared after it, which Gazelle appends at the end, and because
    NA1 recommends `existing_rules()` only in finalizers.
  - Finding 2 (FR-017, T053): the Release job's fallback to `processwrapper-sandbox` is shown by no
    run, and a Release run needs a tag push, which publishes. FR-017 asks for the CI log as
    evidence; for this job it cannot be obtained before a release, so its evidence is the pinned
    workflow's lines (RW1), the fallback is stated as expected, not observed, beside `jobs.release`
    and in R9 "Expected exceptions", and the gap is reported to the user.
  - Finding 3 (constitution II, T054): nothing checked the release docs archive's content
    (FR-021) after T012's one-off run. The query moves to `.github/workflows/release_docs.query`,
    which `release_prep.sh` and a CI step both read with `--query_file` (BZ6), so the step checks
    the query the release runs, not a copy. The step is the last of `test (ubuntu-latest, .)`, whose
    `bazel test //...` has already loaded every package, so it adds no job and no cache; it fails
    unless the query yields exactly `//bun:defs.doc_extract`, `//bun:extensions.doc_extract`,
    `//bun:repositories.doc_extract` and `//bun:toolchain.doc_extract`. In `e2e/smoke`'s leg the
    step does not run: there `//...` is the consumer module's.
  - Finding 4 (constitution V, T055): `launcher.js` imported `./command_line.js` relative to its
    own location, which holds only while both resolve to sibling files, a case no cited source
    covers. It now reaches the module through the runfiles, as R1 "How the launcher reaches the
    module" states (BR1, NJ1). `manifest_only_test`, `length_test`, `command_line_test`,
    `scale_test` and the coverage test (the second process loads nothing more) pass.
  - Finding 5 (SC-002, T056): in run 47181159208 (T030), `test (macos-latest, .)` failed on
    `c_patched_test`, item 3's flake, before US3's timeouts. SC-002's three-OS evidence on unchanged
    tests is therefore that run except `c_patched_test` on macOS, which item 3 changes; run
    47191372903 then passed every job with US3's timeouts (T041). SC-002's evidence line in the spec
    says so.
  - Finding 6 (test gap, T057): `command_line_test` had no case at the limit itself. It gains, on
    `win32` and `linux`, a least length of 32,767 (Bun starts) and of 32,768 (refused), and on
    `win32`, with the least within, a most length of 32,767 (no note when Bun fails) and of 32,768
    (the note). Changing `>` to `>=` in either comparison of `command_line.js` (L31, L37) fails a
    case (TDD log).
- Found in the second final review (2026-12-07, the Claude review of the fixed branch; the Codex
  review approved). Decided by the lead under the user's delegation (2026-12-07):
  - Finding 1 (FR-011, FR-012, T063): `c_patched_test` was sized from the timing job's slowest
    macOS duration, 2,932.93 ms, although CI had cut it at bun:test's default 5,000 ms on macOS in
    runs 45844059685, 46418835839 and 47181159208. A run cut at a timeout took at least the
    duration it printed, so it counts toward the slowest (R7 "Size and form"): row 78's macOS
    duration is at least 5,005.24 ms and its timeout 30,000 ms. Every other row was checked against
    every cut run CI showed, and none changes (Part 4 "Notes of T063").
  - Finding 2 (FR-017, T064): T053 gave the Release job's exception the pinned workflow's lines but
    not the CI log FR-017 asks for, which no run can give before a release. FR-017 is amended: a
    job that runs only on a release may keep its strategy with the reason beside it and, as
    evidence, the pinned workflow's lines and the CI log of an `ubuntu-latest` job without the
    profile step that falls back. R9 "Expected exceptions" and the comment above `jobs.release`
    quote that log, run 45844059685's `test (ubuntu-latest, .)` (008 E47).
  - Finding 3 (constitution II and V, T065): `command_line.js`'s comment, the spec's Assumptions,
    R1 and `data-model.md` said that any quoting lies between the bounds, so no quoting rule is
    relied on. Only the least relies on none (quoting only adds characters). The most is the most
    a command line needs for Microsoft's documented parsing (MS1) to read each argument back
    unchanged, and a library quoting more would only skip FR-003's note (R1, R2). Those texts and
    `contracts/command-line.md` say so now; no code changes. Found and left: feature 008's
    `bun/private/build_driver.js` L602–L606 (`commandLineBounds`' comment) says the same of its
    bounds, "whatever quoting the library that spawns Bun applies" and "No quoting rule is relied
    on", outside this feature's scope.
  - Finding 4 (FR-019, T066): `.bazelrc`'s comment on the `block-network` line said that CI's Linux
    test jobs name `linux-sandbox`; `manifest-only`'s `--spawn_strategy=local` step (FR-018) and
    the Release job (FR-017) run Linux tests without it, and there the key has no effect. The
    comment and R9 "`.bazelrc`" now say where it takes effect and where it does not.
- Found in the third final review (2026-12-07, the Claude review; the Codex review approved;
  nothing blocking). Decided by the lead (2026-12-07):
  - Finding 1 (constitution II, T068): T063 sized `c_patched_test`'s timeout as five times its
    slowest macOS duration, but the runs that set it were cut at 5,000 ms, so that duration is only
    a lower bound. The comment of `c_patched.test.ts`, R7 "Size and form" and Part 4 (row 78,
    "Notes of T063") now say so: 30,000 ms is six times the 5,000 ms cut, whether it is five times
    the cut runs' real duration is unverified, and SC-004's 30 of 30 runs (slowest 1.5 s) are the
    evidence that it suffices. No value changes. The same note's compile cases of
    `integration:build_hermetic_test`, also cut, now say that their durations are lower bounds.
  - Finding 2 (FR-003, T069): the band note said the command line is `<least>` to `<most>`
    characters long "as Windows quotes its arguments". Windows does not quote them; the library
    that starts Bun does, and how is not known (`contracts/public-api.md` BC-1, R3). The note now
    names `<least>` with no argument quoted and `<most>` with every argument quoted and escaped,
    without saying who quotes; `command_line_test` asserted the new text red first (TDD log), and
    `contracts/command-line.md` quotes it. Found and left: feature 008's
    `bun/private/build_driver.js` L675 (the build's band note) says the same, "as Windows quotes
    its arguments", outside this feature's scope.
  - Finding 3 (T070): comments this feature added cited its requirements without the feature, as
    "FR-015" beside feature 008's research. Each now names it as `ci.yaml`'s release docs comment
    does ("feature 009 FR-021"): `ci.yaml`'s three FR-015 and FR-018 comments, the FR-017
    exception above `release.yaml`'s `jobs.release`, `oracle_test`'s FR-013 comment in
    `bun/tests/build/BUILD.bazel`, `bun/tests/bzl_library/BUILD.bazel`'s FR-008 and
    `c_patched.test.ts`'s SC-004. The citations in lines from earlier features are theirs and stay.
- Found in the fourth final review (2026-12-07, the Claude review; the Codex review approved; no
  code defect). Decided and fixed by the lead (2026-12-07):
  - Finding 1 (FR-004): FR-004 said the launcher's decision relies on no quoting rule, but since
    T065 the band note's upper bound follows Microsoft's documented parsing (MS1), and a library
    quoting more than MS1 needs would only skip the note. FR-004 is amended: the refusal relies on
    no quoting rule, the rest of the decision on no undocumented one. US1's text, the plan's
    Constraints and the goal of tasks.md's Phase 4 say the same.
  - Finding 2: plan.md's Constitution Check (I and V) and its US4 summary predated T052 and T065;
    they now name the `bzl_libraries` targets (testonly, visible to tests only), `bzl_inventory`'s
    reliance on finalizers and `native.existing_rules()` (MC1, NA1), MS1, and 37 libraries.
