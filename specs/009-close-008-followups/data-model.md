# Data Model: Close Feature 008's Follow-ups

## 1. Command-line bounds (US1; research R1, R2)

The command line of the second Bun process is the list `args = [process.execPath, ...argv]`, where
`argv` is what `launcher.js` builds today for `binary` or `test` mode (unchanged, FR-005).

| Field | Definition |
|---|---|
| `least` | `args.join(" ").length + 1`: no argument quoted, single spaces, the terminating null; UTF-16 code units (W1) |
| `most` | `Σ (arg.length + 2 + e(arg)) + max(args.length − 1, 0) + 1`, where `e(arg)` counts the `"` and `\` in `arg`: every argument quoted, each double quote and backslash escaped |
| `MAX_COMMAND_LINE` | 32,767 (W1, `CreateProcessW`'s `lpCommandLine`, the null included) |

`least ≤ most` for every list. No command line with these arguments is shorter than `least`:
quoting only adds characters to an argument, and arguments are separated by at least one character.
`most` is the most a command line needs for Microsoft's documented parsing (research MS1) to read
each argument back unchanged, at most two quotes and one escape per `"` or `\`; a library that
quotes more only skips the band note (research R1, R2). On Linux and macOS `least` is the length
`launcher.js` compares today (feature 002 R2).

### Outcome

| Platform | `least > 32,767` | `least ≤ 32,767`, `most ≤ 32,767` | `least ≤ 32,767 < most` (the band) |
|---|---|---|---|
| `win32` | **refuse**: exit 1 before Bun starts, refusal message | **run**: as today | **run, note on failure** (below) |
| any other | **refuse** (as today) | **run** (as today) | **run** (as today; no note) |

### Run in the band (Windows only)

| What happens | Printed (stderr) | Exit status of the launcher |
|---|---|---|
| spawn throws, or `exited` rejects (Bun did not start) | band note, then the error's message | 1 |
| Bun exits 0 | nothing more | 0 |
| Bun exits n ≠ 0 | Bun's own output, then the band note | n |
| Bun ends by signal s | Bun's own output, then the band note | 128 + number(s), as today |

Outside the band the spawn and the exit handling are exactly `main`'s (a throwing spawn or a
rejecting `exited` stays an uncaught error). Coverage, the guard, the environment and the working
directory do not change. Messages: [contracts/command-line.md](contracts/command-line.md).

## 2. bzl_library coverage (US4; research R5, R6)

| Field | Value |
|---|---|
| Library | one of the `bzl_library` targets of `//bun` (4) and `//bun/private` (32; 33 since T052, `bzl_inventory`), as each package's `bzl_inventory` finalizer names them (research R6 "Inventory") |
| Source | `<package>:<name>.bzl`; the coverage unittest fails when a library's `srcs` is anything else |
| Check | `starlark_doc_extract(src = <source>, deps = [<library>])` builds; Bazel fails its analysis with `missing bzl_library targets for Starlark module(s) <file>` when a file the source loads, directly or through a loaded file, is not among the srcs the library and its deps provide (B31, E1) |
| Coverage | every library the two inventories name is listed, or the unittest fails naming the library; every listed library is named by its package's inventory; every `.bzl` file of packages `bun` and `bun/private` in `//bun:all_files` is the source of a listed library, or the unittest fails naming the file |

State on `main` (E1): 35 libraries pass; `//bun/private:lockfile` fails, naming
`//bun/private:bun_install_types.bzl`.

## 3. Inventory entry (US3; research R7, Part 4)

| Field | Definition |
|---|---|
| Target | the `bun_test` label, its `size`/`timeout`, hence its Bazel timeout (BZ2: small 60 s, medium 300 s, large 900 s, enormous 3600 s) |
| Test | file, line of the `test()` call, or of the hook (research Part 6), name |
| Route | how it starts Bun or Bazel (`spawnTarget`, `Bun.spawn[Sync]`, an inner Bazel) |
| Slowest per OS | the largest duration over the timing job's runs on each of `ubuntu-latest`, `macos-latest`, `windows-latest`, with run id and job id (FR-011); `n/a (incompatible)` or `n/a (skipped)` on an OS where it cannot run (research R7 "Measurement") |
| Timeout | `max(5 × slowest over the OSes where it ran, 5,000 ms)`, rounded up to a multiple of 5,000 ms (FR-012, R7), held by the constant Part 4 names for the entry (`SPAWN_TIMEOUT_MS`, or its group's; R7 "Size and form"); for a hook, its target's `--timeout` argument, sized the same way from the hook's duration (R7 "Hooks") |
| Target sum | Σ of the target's inventory timeouts (a hook's once for `beforeAll`/`afterAll`, once per test for `beforeEach`/`afterEach`) and of the slowest CI duration of each of its other tests (FR-013 as amended, research Part 6); MUST be ≤ the target's Bazel timeout, else its `timeout` is raised, not its `size` (BZ2) |

Validation: the comment beside each timeout names the run and the slowest duration on each OS, or
its `n/a`.

## 4. Sandboxed CI job (US2; research R9)

| Job / leg | Folder | Test steps that name `linux-sandbox` | Unchanged steps |
|---|---|---|---|
| `test` / `ubuntu-latest` | `.` | `bazel test //...`; `conformance_1_4_2_test`; `env_inherit_set_test`; `reproducible_test` | every `bazel run`, `bazel mod` and upload step |
| `test` / `ubuntu-latest` | `e2e/smoke` | `bazel test //...` | as above |
| `manifest-only` | `.`, `e2e/smoke` | `bazel test //... --noenable_runfiles` | `bazel run --noenable_runfiles …`; the `--spawn_strategy=local` step |
| `coverage` | `.` | `bazel coverage --combined_report=lcov …` | `bazel run …:coverage_check` |
| `network-denied` / `ubuntu-latest` | both | unchanged command; its inline profile step becomes the composite action | — |

Each listed job takes `.github/actions/linux-sandbox` after `setup-bazel` and before any other Bazel
command, in its folder. Each named step adds
`--spawn_strategy=linux-sandbox --strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local`.
Evidence per job (FR-020): its process summaries list `linux-sandbox` spawns and no
`processwrapper-sandbox` spawn. Jobs on macOS and Windows, `mod-compare`, `prek` and the `local`
step run what they run on `main`.
