# Implementation Plan: Bundling with `bun build`

**Branch**: `008-bun-build-bundling` (from `main` at `6c419eb`) | **Date**: 2026-11-27 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/008-bun-build-bundling/spec.md`

## Summary

Two public rules, `bun_build` (bundles) and `bun_compile` (standalone executables). Each runs one
build action: the execution platform's Bun runs a rule-owned driver (`build_driver.js`) with the
rule's `--config=` and `--no-env-file`, as `npm_replacement_check` runs `check_integrity.js`. The
driver copies every declared file as a regular file into a private directory outside the execution
root. The copies sit at their workspace-relative paths, and npm packages are laid out as the pinned
Bun's isolated install lays them out. The driver then runs `bun build` there with the target's
options and copies the declared outputs, or Bun's whole output directory, to the target's outputs;
a declared output Bun did not write fails the build with the driver's error naming it, and other
files Bun writes are ignored, as bazel.build allows, except in file mode (research B3, R5). The
experiments behind this (research E1–E23) found that Bazel's sandboxes hand Bun symbolic links,
which Bun follows. That puts bundles outside `--outdir` and output-base paths into source maps (E4).
Bun also reads ancestor `tsconfig.json`, `package.json` and `node_modules` (E9–E11), its own
process environment (`NODE_ENV`, E8), and the working directory's `bunfig.toml` and `.env` (E6,
E7). The private directory, rule-owned `--config=` and `--no-env-file`, an empty environment, and
environment inlining through `define` address each of these. An ancestor check makes the build fail
instead of reading an undeclared file. Every check names its file in English. The private directory
has a partial precedent in rules_go's builders, which take a per-action work directory under the
operating system's temporary directory for intermediate files, stage inputs there where a tool
needs them in one directory, and copy `protoc`'s expected outputs out of a temporary directory,
while running every tool in the execution root (research P10, P12, R3); running Bun with the
private copy as its working directory is this ruleset's own design, which G1 approved. rules_js
and rules_esbuild run their tools in the bin directory instead and rely on the sandbox (rules_js,
with its patch of Node's `fs` API, and rules_esbuild, with its resolver plugin); for Bun that
layout fails and neither patch carries over (E34–E36, E42), which research R3 records as the reason
for not following them (constitution V).

The output form follows the bundler rules of rules_nodejs and rules_esbuild (P1, P5): directory mode
when a target sets `output_dir = True`, gives `entry_points` or sets `splitting = True`, one
directory holding every file Bun writes; otherwise file mode, one `entry_point` and the bundle
`<name>.js`, with `<name>.js.map` for `sourcemap` `linked` or `external` and `<name>.css` for
`output_css = True`, as those rules declare their `output_css` on request. File mode passes
`--outdir=<bin dir>/<package>` and `--entry-naming=<name>.[ext]`, the route bun.com documents for
one entry point with the `[ext]` it requires, because the pinned Bun's `--outfile` cannot write a
map (research R5, E38, E48, E52, E53; G2); that `[ext]` is `js` for the bundle is D2 (1) as the
analysis gate approved it, reinstated, and that Bun names the CSS bundle by that template with
`[ext]` `css` is D2 (1)'s CSS part, approved at the plan gate (2026-11-29); C-FILEMODE pins both. Naming
templates and `root` need directory mode. An import that makes Bun write an asset or an HTML
import's files needs directory mode too, and a CSS import `output_css`: otherwise in file mode the
build fails with the driver's error naming the file. A file-mode bundle without a map or CSS bundle
can be `bun_binary`'s `entry_point` with no change to `bun_binary`, whose check already accepts one
`.js` file (research R5). `bun_binary`, `bun_test` and `bun_library` now accept produced directories
in `data` (FR-008). `bun_compile` compiles one entry point into one executable, its only output (Bun
embeds the source map, as bun.com documents), and embeds the target platform's pinned Bun. The
driver passes it with `--compile-executable-path`, which bun.com's bundler CLI table documents
(research S1; FR-033's stop does not apply), and derives `--target` from the target platform.
Research E19 built all seven targets offline on Linux and got byte-identical results across
directories. No action carries a network tag: FR-022 is shown by running this feature's tests with
`--nosandbox_default_allow_network`, which every root-module build already sets through `.bazelrc`'s
import of `tools/preset.bazelrc` (L162), in Bazel's Linux and macOS sandboxes, the only ones where
the flag takes effect, named on the command line (`--spawn_strategy=linux-sandbox`,
`darwin-sandbox`) so that Bazel fails instead of falling back; bazel-lib's `no-sandbox` copy actions
get `local` by mnemonic (research R14, E46). On the GitHub-hosted Ubuntu runner the Linux sandbox
does not run today (the last green CI run used the process-wrapper sandbox, E47), so the job's Linux
leg first installs the AppArmor profile Ubuntu documents for Bazel's `linux-sandbox` (research R14,
U1–U3; G3). `loader` values that bun.com documents as unavailable in the bundler (`dataurl`,
`binary`, `base64`, `copy`, `empty`, `sh`) fail analysis in both rules, and each other loader, with
the default extensions `.json5`, `.md` and `.markdown`, is tested in its documented usage (research
R6, E43). `bun_compile` takes the bundling options bun.com documents with `--compile`, `loader`,
`asset_naming` and per-kind minification among them, and the runtime options `exec_argv` and
`jit_policy` (research R10, E44, E50).

Gate items (research Part 4). At the plan gate (2026-11-27) the user approved G1 (FR-021's stop
condition holds in its letter, so ancestor files are made unreachable and checked rather than
ignored) and LD-1–LD-3, three listed differences from the oracle run: absolute paths fail the build,
Bun's environment holds no declared value, and npm packages always get the isolated layout (LD-3 as
it then stood; its extension to a bundled package's phantom import was approved at the plan gate on 2026-11-29, below). The
analysis gate (2026-11-27) approved D1, relying on `--config=` and `--no-env-file` applying to `bun
build`, pinned by a canary, and D3 was resolved by constitution 2.3.1, under which a self-contained
executable needs no launcher. `bun_compile` takes one entry point (D2). The gate of the eighth
analysis (2026-11-29) dropped FR-008's requirement that a checked-in source directory fail analysis:
bazel.build documents no way to detect one (research B17). The user approved going back to re-plan
as the convention audit proposed (2026-11-29); the redesign that followed (research Part 6) is the
lead's design, approved at the plan gate (2026-11-29). It superseded D2 (1), which the fourth round of its
review reinstates and the fifth splits (below), and D2 (2), re-records D2 (3) (corrected by the
review of the redesign: S2 documents `--compile --splitting` but not where the chunks live, so D2
(3) stays an approved undocumented form), withdraws D2 (4), and withdraws the tenth analysis's
approval of reading aquery's `executionInfo`, which nothing needs once the actions carry no
`block-network`. The plan gate (2026-11-29) approved the redesigned plan as a whole; the items it called out for
the user were four, all approved, listed in "Items for the user at the plan gate" below (fifth round of the
review): G2, re-decided in the third round of the review and adjusted in the fourth (file-mode
outputs written with `--outdir` and `--entry-naming=<name>.[ext]`, `output_css`, the driver failing
for any other file Bun writes there), G3 (the AppArmor step), D2 (1) in two parts (`[ext]` = `js`,
approved at the analysis gate and reinstated; the CSS bundle named by the entry template with
`[ext]` = `css`, approved at the plan gate), and LD-3's extension (a bundled package's phantom import). D4
stays withdrawn, G2 being approved.

## Technical Context

**Language/Version**: Starlark on Bazel 9.2.0 (`bazel_compatibility = [">=9.2.0"]`); JavaScript run
by the toolchain's Bun 1.4.4 (driver, launcher); TypeScript run by Bun 1.4.4 (tests, canaries)

**Primary Dependencies**: no `bazel_dep` change. Existing: `bazel_lib` 3.0.0
(`copy_directory_bin_action` for FR-008, B13), `bazel_skylib` 1.9.0 (`analysistest`, `write_file`,
B14, B15), `platforms` 1.1.0. Upstream behavior: bun.com pages S1–S12, S14 and S15 and esbuild's
S13, the pinned Bun 1.4.4 (experiments E1–E29, E31–E45, E48–E50, E52–E54 and E56–E67; its source at
the pinned tag, SRC1–SRC4), the pinned Bazel 9.2.0 (E34–E36, E46, E51, E55, E68 and E69; E30's
aquery output, no longer used; its sandbox source, B21; its issues on Ubuntu's restriction, B23; its
source on the execution log's runner names and on `bazel clean`, B28, and on when it checks an
attribute's `values`, B30), the last green CI run (E47),
Ubuntu's documentation of that restriction and GitHub's runner images (U1–U3, GH1), GitHub's
documentation of runner storage and the Actions cache and bazel-contrib's setup-bazel (GH2, GH3),
Microsoft's documentation of the Windows command-line limit (W1);
shape: rules_nodejs 5.8.5 `esbuild` (P1; the last 5.x release of a package bazel-contrib removed in
6.0.0, whose maintained successor, rules_esbuild, P5, has every point taken from it), rules_go
cross-compilation (P2, P4) and builders (P10, P12), rules_python toolchains (P3); the convention
audit's evidence (P5–P10, B20; research Part 6), rules_js's `patch_node_fs` (P11), bazel-lib's copy
actions (B22) and bazel-contrib's bazelrc-preset.bzl, the source of the root module's network flag
(P13); Bazel APIs B1–B12 and B16–B18 (of B16 only the `content` field is used, by `build_test`'s
cache-key cases, US2-7 and FR-018, and its `bun_compile` request cases; its `block-network` part,
B18 and Bazel's `analysis_v2.proto`, B19, are no longer used), bazel-lib and bazel-skylib APIs
B13–B15, bazel.build's rules for target names (B24), which allow the `/` file mode accepts, its
test sizes (B25), caching (B26), its page on testing rules (B27), its pages on `bazel clean`, the
spawn strategy and the execution log (B29) and its `attr.string` with `values` (B30)

**Storage**: N/A (files: the declared outputs; a private temporary directory per action, removed
after it)

**Testing**: `bun_test` oracle tests against the pinned Bun's own `bun build` with an isolated
install from a fixture `bun.lock` over the loopback registry (`bun/tests/npm/conformance/oracle.ts`,
`bun/tests/support/npm_registry.ts`); a transition test rule for the seven compile platforms;
skylib `analysistest` for analysis errors and for the flags `bun_compile` writes into its build
request; canaries with `RULES_BUN_CANARY_RED=1`; Bazel-in-Bazel integration tests for hermeticity
and reproducibility; `e2e/smoke`; CI on `ubuntu-latest`,
`macos-latest`, `windows-latest`, `network-denied` (Linux; now also macOS, for this feature's
tests; on both, in both folders, the sandbox strategy named, the Linux leg after an AppArmor step
that lets `linux-sandbox` run on the GitHub-hosted runner, R14, G3), `manifest-only`,
`output-root-with-space`, `windows-without-bash`, `windows-symlinks`, the jobs this feature leaves
unchanged, `mod-compare`, `coverage`, `windows-disk-cache` and `prek`, and `conclusion`, which needs
every other job; the driver's Windows-only checks take the platform as a parameter, so their tests
run on every OS

**Target Platform**: execution platforms as `main` (seven pinned Bun platforms); compile targets the
same seven (`bun-windows-arm64` has no pinned Bun and is out of scope, spec Assumptions)

**Project Type**: Bazel ruleset (library)

**Performance Goals**: one action per target; the copy into the private directory is linear in the
inputs' size, as `bun_binary`'s copy tree is. CI disk budget (fifteenth analysis, finding H1;
compile test redesign, research Part 6; research E65, E66): GitHub documents 14 GB of SSD storage
for each standard hosted runner (GH2). A compiled executable embeds its base Bun and is about as
large: the seven pinned binaries are 89–115 MB, 717 MB together; `hello`, the fixture compiled for
the seven targets, 725 MB, and each of the two host fixtures 109 MB for `bun-linux-x64` (E65, E66,
E67). `bun_test` copies each file of its `data` into its copy tree with bazel-lib's
`copy_file_action`, a full `cp` (`bun/private/run.bzl` L172), and `--disk_cache` stores each
distinct output once more on the same disk (B26). The compile tests therefore build as few
executables as the requirements allow: `bun_compile`'s options are shown in the build request at
analysis time, which builds nothing (B14, B16, B27), and only two host fixtures, which together set
every attribute, and one fixture for the seven platforms are compiled (research R15). What the
feature adds on the Linux root `test` job, which has a disk cache, estimated from those sizes (the
fifteenth analysis's design, then this one):

| Item | Fifteenth analysis | Redesign |
|---|---|---|
| Host `bun_compile` fixtures (tasks T059) | 2.8 GB: 26 | 0.22 GB: `hello`, `hello_off` |
| `all_platforms` (T060) | 1.5 GB: `hello` and `hello_map` for seven platforms | 0.73 GB: `hello` for seven platforms |
| `compile:oracle_test`'s copies (T061) | 0.7 GB: the seven pinned binaries; digests stand for the executables | 0.7 GB: the same |
| `compile:run_test`'s copies of the executables it runs (T062) | 1.3 GB: twelve | 0.22 GB: two |
| `c_compile_test`'s copies of pinned binaries (T010) | 0.7 GB: seven | 0.12 GB: `bun.exe`; the host target uses `process.execPath` |
| Executables the tests write, each deleted once checked, so at most one per test | 0.3 GB of the oracle's 38, C-COMPILE's 9 and C-FLAGS's 3 | 0.3 GB of the oracle's 10, C-COMPILE's 3 and C-FLAGS's 1 |
| `bun_compile` in the Bazel-in-Bazel tests: T064's red-record pair, `build_hermetic`'s inner builds, T053's two output bases and disk cache | 1.3 GB: 2 + 4 + 6 | 0.76 GB: 2 + 2 + 3, `cli/`'s two targets merged into `compiled` |
| Disk cache: each distinct executable and copy | 2.0 GB: the pinned binaries' copies and `run_test`'s | 0.94 GB: the pinned binaries' copies and `run_test`'s two; `hello` tagged `no-cache` (T059; B2, B7) |
| Total | 10.7 GB | 4.0 GB |

The existing suite adds its outputs and external repositories, about 1 GB and 1.4 GB (the pinned
binaries among them) on this host, so the job needs about 6.4 GB of the runner's 14 GB, where the
fifteenth analysis's design needed about 13 GB; T079 still stops and reports a job that runs out of
disk. The `no-cache` tag on `hello` keeps its six cross-compiled executables that no test copies,
about 0.6 GB per OS, out of the disk caches that setup-bazel stores in GitHub's Actions cache, 10 GB
per repository (GH3); `hello_off` carries no tag, `run_test`'s copy putting the same bytes in the
cache anyway (B26), and each executable rebuilds in about 0.3 seconds (E65, E66). The other jobs
that build these targets, same method, the fifteenth analysis's design first: `test` on
`macos-latest` (89 MB executables), where no Linux-only test runs, 7.1 GB and 2.0 GB; `test` on
`windows-latest` (115 MB) 8.7 GB and 2.3 GB; the Windows jobs without a disk cache
(`output-root-with-space`, `windows-without-bash`, `windows-symlinks`) 7.3 GB and 2.1 GB;
`network-denied`, without a disk cache, 8.7 GB and 3.1 GB on Linux and 6.0 GB and 1.8 GB on
macOS; `manifest-only` as the Linux `test` job; the `e2e/smoke` jobs about 0.3 GB, unchanged
(one executable, its copy and its cache entry). `coverage` builds one test and `windows-disk-cache`
only `//bun/tests/npm/...`, so neither builds these targets (`.github/workflows/ci.yaml`)

**Constraints**: oracle equality (P1) with only LD-1–LD-3 listed (P3); additions only (P4,
constitution I); no network in any action (shown with `--nosandbox_default_allow_network` in
Bazel's Linux and macOS sandboxes, FR-022); shell-free (VI); only the
toolchain's Bun runs (III); English diagnostics; test-first (`tdd-log.md`); on a Windows execution
platform, Bun's command line ≤ 32,767 characters (R13)

**Scale/Scope**: `bun/private/build.bzl` (~500 lines), `build_driver.js` (~400), `store_layout.bzl`
(moved from `run.bzl`, ~250), `run.bzl`/`library.bzl`/`launcher.js` changes for FR-008 (~100), docs;
19 fixture groups (data-model.md) with one hub and archives; 8
canaries of Bun's forms; 2 Bazel-in-Bazel workspaces; `e2e/smoke/bundle/`; CI matrix change

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Public API Boundary | Adds `bun_build`, `bun_compile` to `bun/defs.bzl`; `bun_binary`/`bun_test`/`bun_library` accept produced directories in `data` (a case that failed analysis before, FR-008); a file-mode bundle is accepted as `bun_binary`'s `entry_point` by the existing check, with no change to `bun_binary` (research R5); no symbol, attribute, default or generated target changes meaning; implementation in `bun/private/`, tests in `bun/tests/` and `e2e/smoke/` ([contracts/public-api.md](contracts/public-api.md)) | PASS |
| II. Tested Claims | Each option value, output form and failure has an oracle, analysis or failure test (data-model.md, Fixtures), each loader in the usage bun.com documents for it, with the outcome the rule gives (research R6, E28, E41); docs name only the CI jobs where they passed; FR-022 and SC-004 are shown by this feature's tests run with `--nosandbox_default_allow_network` (from `tools/preset.bazelrc`) in Bazel's Linux and macOS sandboxes, the only ones where the flag takes effect (research B21), the job naming the sandbox strategy so that Bazel fails instead of running an action elsewhere (research B4, R14; bazel-lib's `no-sandbox` copies given `local` by mnemonic, B22, E46; on the GitHub-hosted Ubuntu runner after the AppArmor step that lets `linux-sandbox` run, E47, G3, shown first by that job's CI run, whose process summaries must list `linux-sandbox` spawns), and the actions carrying no network tag (research R14); on Windows the docs claim no network denial; the driver's compile-mode check, LD-1 on the executable, its check for a declared output Bun did not write and its file-mode check for a file beyond the bundle, map and CSS bundle each have a `driver_test` case recorded red before the check exists; outside file mode the files Bun writes beyond the declared outputs are ignored, so no claim rests on them (research R5); the Bazel-in-Bazel tests run with the network on macOS (`requires-network`), so their inner actions are not claimed network-free there (research R14); feature 003's `test:linux` `block-network` has had no effect in CI (E47), a finding reported, not fixed; FR-003's module-not-found cases run sandboxed and with `--spawn_strategy=local` in `build_failures_test`; Windows-only behaviors (junction links, `SYSTEMROOT` in Bun's environment, ancestor check under `%TEMP%`) are claimed only after the Windows CI run; the driver's Windows-only checks (command-line limit, `\` path forms) take the platform as a parameter, so their red and green are recorded on Linux and Windows CI confirms them; FR-040's exceptions are the named rows of research R15, each recorded green with its reason; the one edge case no test covers (`os`/`cpu`/`libc` variant selection) is marked unverified in the spec and not documented; file mode's bundle and map for every `sourcemap` value and its CSS bundle (`output_css`) are compared with the oracle (G2), and a bundled package's phantom import has a failure test, `phantom` (LD-3, E54); each file-mode import outcome US2-5 states has a `failures` fixture, among them an HTML import with `target` `browser`, unset and `node`, a `.node` import with `node` and an embedded database with `node` (E58; final check of the review); FR-018's cache-key requirement has `build_test`'s case of two `env` targets that differ only in the value of a selected variable (B16); `exec_argv` is run while `jit_policy` is checked by the build request and oracle equality only and documented as its flag (research R10); every `bun_compile` attribute value has a `build_test` case for the flag its build request holds, and every attribute is set in one of the two host fixtures compared with the oracle, one of them for each of the seven platforms (research R15; compile test redesign, Part 6); `bun_compile`'s host fixtures `hello` (`splitting` with `sourcemap` `linked`) and `hello_off` (`sourcemap` `inline`) are run by `compile:run_test` as their target's only output, so without the files Bun writes beside them (research R10, R15, E57, E66; fifth round of the review) | PASS |
| III. Pinned, Verified Downloads | No new download; the target platform's Bun is the registered target toolchain's file, given with `--compile-executable-path` so Bun never downloads (E18); actions run only the toolchain's Bun, and `bun build --compile` signs a `bun-darwin-arm64` executable itself, in process, spawning no host `codesign` (research SRC1–SRC3) | PASS |
| IV. Minimum Dependency Versions | No `bazel_dep` change; `e2e/smoke` unchanged in versions | PASS |
| V. Supported APIs Only | The flags and forms bun.com documents are cited (S1–S4, S8, S11, S12, S14; esbuild's S13 only as the direction S11 points, not as bun.com documentation): file mode passes `--outdir` with the entry naming template `<name>.[ext]` (S1: one entry point with `--outdir`; "a template string" Bun uses "for all bundles that correspond to entrypoints"; S11: "you must include `[ext]` explicitly"), `bun_compile` relies on the embedded map (S2) and uses `--compile --splitting` as S2 documents it, and the six `loader` values bun.com documents as unavailable in the bundler (`dataurl`, `binary`, `base64`, `copy`, `empty`, S11; `sh`, S8) fail analysis. Three forms bun.com does not document are relied on, each pinned by a canary with a red mode (research Part 4, Part 5), as constitution 2.4.0's V allows for a form of an upstream tool's output or command-line behavior, naming these three as its first approvals (V's second paragraph, amended with the user's approval on 2026-11-30; fifteenth analysis, finding C1), and D4 only under G2's alternative: D1, `--config=` and `--no-env-file` applying to `bun build` (E6, E7; C-CONFIG; approved at the analysis gate); D2 (1), reinstated in the fourth round of the review and split in the fifth: `[ext]` being `js` for the file-mode bundle of every entry extension, `format` and `target`, beyond S1's `js` for `./index.tsx` and `./nested/entry.ts` (E52; the reliance approved at the analysis gate, E13), and Bun naming the CSS bundle by the entry template with `[ext]` `css`, where S1 says "The names of chunks and copied assets are not affected" (E53; approved at the plan gate, 2026-11-29), both pinned by C-FILEMODE, a change failing the build through the driver's missing-output and file-mode checks; D2 (3), an executable built with `--compile --splitting` running without the files Bun writes beside it, S2 saying only that it "loads code-split chunks at runtime" (E22, C-COMPILE; approved at the gate of the fourth analysis); and, only under G2's alternative (`--outfile`), D4, a file-mode build failing when an import makes Bun write a second file (E38, E39, E45; C-EXTRA), where the documentation bun.com points to has Bun write that file (S11, S13); under G2 as re-decided the driver fails for that file instead (R5). The redesign after the convention audit (research Part 6) superseded D2 (1) (`[ext]` = `js`, C-NAMES; reinstated in the fourth round for file mode's `<name>.[ext]`) and D2 (2) (`<outfile>.map`) and withdrew D2 (4) (an embedded CSS import); of these the rules rely only on D2 (1) as reinstated. Which of several `--compile` entry points runs is not relied on: `bun_compile` takes one (D2). Nor is where Bun writes the output of an entry point outside `root` (`_.._` segments, E59): `root` is used as S1 documents it, the project root, by default the entries' first common ancestor, and a `root` that is not an ancestor of every entry point fails analysis (R7; thirteenth analysis, finding K1), so the undocumented forms relied on stay the three above. The Windows prefix of an embedded path (`B:/~BUN/root/`, E63, SRC4; S2 documents only `/$bunfs/`) is no rule behavior: only `compile:run_test`'s expected output on Windows names it, confirmed by the first Windows CI run. Bazel, bazel-lib and bazel-skylib APIs as documented (B1–B15, B17: bazel.build, bazel-contrib's bazel-lib for `copy_directory_bin_action`, bazelbuild's bazel-skylib for `analysistest` and `write_file`; B16's `content` for the cache-key cases, US2-7 and FR-018); outside file mode the other files an action writes are ignored as B3 allows, file mode failing for them since B3 allows them without requiring that they be ignored, and the driver itself fails for a declared output Bun did not write, B3 stating that duty without a check; no aquery field is read, `block-network` being removed and the tenth analysis's approval withdrawn (B18, B19 no longer used); the network tags, the flag and the strategy flags (`--spawn_strategy`, `--strategy`) are used as B2, B4 and B7 document them, and Bazel's source (B21) only shows where the flag takes effect; a checked-in source directory is not detected, since bazel.build documents no way to (B17; FR-008's requirement dropped at the eighth analysis's gate); the rule's shape follows rules_nodejs 5.8.5 (bazel-contrib's; the last release of a package bazel-contrib removed in 6.0.0, still a bazel-contrib pattern, every point taken from it being also P5's, its maintained successor; research Part 1), its macro's choice of mode and file-mode names `<name>.js` and `<name>.js.map`, its `entry_point` (`allow_single_file`, B10, E55) and its `output_css` among it (P1), and rules_go, with departures for which bazel.build's text is the reason (B3, read on the live page in the fifth round of the review): no user-named `output` attribute (P1 L324–L327, macro L459–L461; P5 `defs.bzl` L65–L67), since "Typically, output attributes are only used when a rule needs to create outputs with user-defined names which can't be based on the target name", and for that reason `output_css` is a boolean for the one name P1's documentation prescribes, `<name>.css`; and outputs declared with `ctx.actions.declare_file`, not predeclared (no labels `:<name>.js` or `:<name>.css`), after "Prefer using non-predeclared outputs and explicitly adding outputs to `DefaultInfo.files`", which bazel.build writes of the deprecated `outputs` parameter of `rule`; P5's `out_dirs` is not followed, directory mode already declaring every file Bun writes (G2); no outside pattern for the rules (P5–P9 and P11, aspect-build's, are evidence only); the network flag comes from bazel-contrib's bazelrc-preset.bzl (P13), as rules_js and rules_ts set it (P9); the CI step that lets `linux-sandbox` run on the GitHub-hosted Ubuntu runner follows Ubuntu's documentation (U1–U3), which no bazelbuild or bazel-contrib workflow has a counterpart of (GH1), so it is G3. The private copy has a partial precedent in rules_go's builders, a per-action work directory under the OS temporary directory, while they run their tools in the execution root (P10, P12; R3), and deviates from the layout of rules_js and rules_esbuild, research R3 recording why that layout does not serve (E34–E36, E42). FR-021's documented-way condition is not met and was reported as G1, approved at the plan gate. The pinned Bun's `--outfile` cannot write a map (E38, E48), so file mode writes its bundle and map with `--outdir`, as S1 documents for one entry point (G2) | PASS (G1 at the plan gate, re-submitted with the redesign; D1 at the analysis gate; D2 (3) at the gate of the fourth analysis; the redesigned plan approved as a whole at the plan gate (2026-11-29), with G2, decided by the lead under the user's delegation, re-decided in the third round of the review and adjusted in the fourth, G3, D2 (1) in two parts, its `js` part previously approved and its CSS part approved at the gate, and LD-3's extension to phantom imports; D4 withdrawn, G2 being approved; D1, D2 (1) and D2 (3) under constitution 2.4.0's V exception, 2026-11-30; G4, a fourth such form, at the gate of the final review, 2026-12-01, see its re-check below) |
| VI. Shell-Free Actions | `ctx.actions.run` only, never `run_shell`, with its arguments built by `ctx.actions.args()` (`Args`) and passed as `arguments = [args]`, as `npm_replacement_check` builds them (research R2); `bun_compile`'s executable is one self-contained file that embeds its runtime and reads no runfiles, so it needs no launcher under constitution 2.3.1 (VI as amended at the analysis gate, D3), as the outputs of `go_binary` and `cc_binary` have none; test rules are skylib's or the ruleset's own | PASS |
| VII. Releases Come From Tags | No release step | PASS |

Task IDs in the re-checks below (`T…`) refer to `tasks.md` as it stood on the date of each
re-check; `tasks.md` is regenerated after the plan gate.

Post-design re-check (after Phase 1): unchanged. The one item the constitution cannot settle
alone, G1, is on the gate together with LD-1–LD-3 (spec P3).

Re-check after the analysis (2026-11-27, constitution 2.3.1): V passes with the user's approvals D1
and D2 recorded in research Part 4; VI passes under the 2.3.1 text (D3).

Re-check after the fourth analysis (2026-11-29): V passes with the user's approval D2 (3) recorded
in research Part 4 (finding C1); the other principles are unchanged.

Re-check after the fifth analysis (2026-11-29): VI's check names `Args`, which R2 and tasks T030
now use (finding D1); III records that the compile action spawns no `codesign` (finding U3); the
other principles are unchanged.

Re-check after the sixth analysis (2026-11-29): V records the documentation of bazel-lib's
`copy_directory_bin_action`, bazel-skylib's `analysistest` and `write_file`, and `Action.content`
(research B13–B16; finding C2); II: the `.node` import with `target = "browser"` has a failure test
(finding C1), the claims about a bunfig `preload`, which `bun build` does not use, are dropped
(finding M2), and FR-040 names its exceptions (finding H1); the other principles are unchanged.

Re-check after the eighth analysis (2026-11-29): V no longer relies on undocumented behavior of
`File.is_directory` for a checked-in directory: FR-008 drops the requirement that one fail
analysis, the user's decision recorded in research Part 4 (B17; finding C1), and
`check_no_directory` is removed; the other principles are unchanged.

Re-check after the ninth analysis (2026-11-29): II: SC-004's `block-network` had no test (finding
C1). V: bazel.build documents no field that shows it (B16, B18), so the checks that would cover it
read aquery's `executionInfo` under V's second paragraph, pinned by C-AQUERY (E30, B19), which
needed the user's approval (research Part 4). The hermeticity tests' red records read each
undeclared `.env` and `bunfig.toml` in an oracle run whose working directory holds it, with
`--env=inline` for a `.env` (finding H1, E31); the other principles are unchanged.

Re-check after the tenth analysis (2026-11-29): V and II pass. The user approved reading aquery's
`executionInfo` (research Part 4, finding C1), so C-AQUERY (T084) pins the field and T028 and T068
check SC-004's `block-network`; the other principles are unchanged.

Re-check after the eleventh analysis (2026-11-29; superseded by the redesign below: the
`block-network` checks, C-COMPILE's map, CSS and PNG checks and D2 (4) are gone): II: the driver's
compile-mode checks, the absolute-path check on the executable among them, had no test (finding G1);
`driver_test` now records them red before the driver has them (tasks T085), and every inner
`BunBuild` and `BunCompile` action is checked for `block-network` by name (finding I2; tasks T028,
T046, T052, T054, T068, T069). V: C-COMPILE now pins the Windows map name and that Bun embeds an
imported CSS file and PNG (finding G2; research E32, E33); bun.com does not describe the CSS case,
so it is D2 (4), pending the user's answer (research Part 4). VI: `build_hermetic`'s probe passes
its argument with `Args` (finding U2). The other principles are unchanged.

Re-check after the convention audit (2026-11-29; research Part 6; superseded in part by the rounds
of the review below: since the third, file mode passes `--outdir` and `--entry-naming` and accepts
every `sourcemap` value, and rules_go's builders are a partial precedent only, running their tools
in the execution root): V passes. The rules rely on the
undocumented form D1 (`--config=` and `--no-env-file` applying to `bun build`, C-CONFIG) and, as the
review below corrects, on D2 (3). File mode passes `--outfile` (S1) and predicts no name from Bun's
naming (D2 (1) superseded); `bun_compile` declares only the executable, whose map Bun embeds (S2; D2
(2) superseded, D2 (4) withdrawn); `--compile --splitting` is documented usage (D2 (3) re-recorded;
corrected below); no aquery field is read, `block-network` being removed and the tenth analysis's
approval withdrawn as no longer needed. The private copy deviates from the layout of rules_js and
rules_esbuild, and research R3 records why that layout does not serve (E34–E36; the second round of
the review adds rules_go's builders as the bazel-contrib precedent the copy follows, P10, P12, which
the third round corrects to a partial one); the driver's own Bun gets
`--config=` and `--no-env-file` (E35). The map of a file-mode bundle is
G2, which the lead decided under the user's delegation: bun.com documents `linked` only with
`--outdir`, and the pinned Bun writes neither map at `--outfile`'s place (E38), so file mode accepts
`sourcemap` `none` and `inline` and fails analysis for `linked` and `external`. II: FR-022 and
SC-004 rest on this feature's tests run with `--nosandbox_default_allow_network` on Linux and macOS;
the exact-output check and its `driver_test` cases are gone, and a declared output Bun did not write
fails in Bazel (moved into the driver by the review below, R5). The statements about
`block-network`, aquery, `<outfile>.map` and the exact-output check in the re-checks above are
superseded. The plan is re-submitted to the plan gate: G1 and LD-1–LD-3 as approved, the redesign,
and G2 as decided.

Re-check after the review of the redesign (2026-11-29; research Part 6): V passes with three
undocumented forms relied on, each pinned by a canary with a red mode: D1 (approved), D2 (3)
(approved; S2 documents `--compile --splitting` but not where the chunks live, so the executable
running on its own is undocumented, C-COMPILE) and D4 (file mode relies on Bun failing an import
that writes a second file, C-EXTRA; withdrawn, G2 being approved at the plan gate (2026-11-29); superseded: the third round
withdrew D4 under G2, and the fourth reinstated D2 (1)). The six `loader` values
bun.com documents as unavailable in the bundler fail analysis (S8, S11, E40). B16's `content` stays
in use; B3 states a duty, so the driver fails for a missing declared output. II: each loader is
tested in its documented usage (E28 redone, E41); FR-003's cases run sandboxed and with
`--spawn_strategy=local`; FR-022 is scoped to Bazel's Linux and macOS sandboxes (B4, B21) with a
positive control (R14; replaced in the second round below). I: `BunBuildInfo` and the change to
`bun_binary`'s `entry_point` are dropped, since the existing check accepts a file-mode bundle. The
other principles are unchanged.

Re-check after the second round of the review of the redesign (2026-11-29; research Part 6): V
passes. The private copy follows a bazel-contrib pattern, rules_go's builders (P10, P12), and the
earlier statement that no such pattern exists is withdrawn;
`--experimental_use_hermetic_linux_sandbox` is recorded and rejected (B7, E34). D4 states that the
documentation bun.com points to (esbuild's, S13, not bun.com documentation under V) has Bun write
the second file, so the pinned failure D4 relies on runs against that direction; C-EXTRA covers
every kind of import D4 names. `bun_compile` gains the options bun.com documents with `--compile`
(S2, E44). II: FR-022 and SC-004 rest on the `network-denied` job naming the sandbox strategy (B4,
B20, R14); the positive control is removed; E46 shows the strategy named alone failing on
bazel-lib's `no-sandbox` copies (B22), which the job gives `local` by mnemonic (B7). The `.json5`,
`.md` and `.markdown` imports, the `.wasm` and HTML imports in file mode, and `.node` and `.wasm`
assets for `target = "node"` gain fixtures (E43, E45). The redesign is the lead's design, approved
at the plan gate (2026-11-29). The other principles are unchanged.

Re-check after the third round of the review of the redesign (2026-11-29; research Part 6): V
passes. File mode follows P1's and P5's macros: `output_dir`, `entry_points` or `splitting` give the
directory, and file mode declares `<name>.js` and, for `linked` and `external`, `<name>.js.map`,
written with `--outdir` and the template `<name>.js` (corrected in the fourth round below: bun.com
requires `[ext]` in it, so the template is `<name>.[ext]`, D2 (1)), since the pinned Bun's
`--outfile` cannot write a map (E48, E49); G2 is re-decided for that route, with the
driver failing for any other file Bun writes in file mode, and D4 is withdrawn under it, coming
back only with G2's alternative. The private copy's precedent in rules_go is partial: rules_go runs
its tools in the execution root (P10, P12; R3), and the statement of the second round that it
follows a bazel-contrib pattern is corrected. `bun_compile` gains `exec_argv` and `jit_policy`,
documented with `--compile` and listed by the pinned Bun (S2, E50). II: the `network-denied` job
cannot name `linux-sandbox` on the GitHub-hosted Ubuntu runner, where Bazel fell back to the
process-wrapper sandbox in the last green run (E47), so its Linux leg first installs the AppArmor
profile Ubuntu documents (U1–U3), a step outside the bazelbuild and bazel-contrib patterns (GH1)
and gate item G3, proved by the job's first CI run; the Bazel-in-Bazel tests run with the network
on macOS (R14); feature 003's `test:linux` `block-network` has had no effect in CI, reported as a
finding. The other principles are unchanged.

Re-check after the fourth round of the review of the redesign (2026-11-29; research Part 6): V
passes. File mode passes `--entry-naming=<name>.[ext]`, the template holding the `[ext]` bun.com
requires (S11), and relies on `[ext]` being `js` and `css` (E52, E53), D2 (1), approved at the
analysis gate and reinstated for that reliance, pinned by C-FILEMODE, a change failing the build
through the driver's missing-output and file-mode checks; the statements that file mode relies only
on documented forms are corrected. `output_css` follows P1's and P5's attribute, as a boolean for
the one name their documentation prescribes (`<name>.css`), and fails analysis in directory mode as
their unwritten output does (E55); `bun_build`'s `entry_point` is `allow_single_file`, as theirs
(B10, E55). II: FR-004 states each mode, the files Bun writes beside a compiled executable among
them (E56); a bundled package's phantom import has a failure test (LD-3, E54); the documentation
duty on a source file named like the bundle is dropped, no test covering it (E51). The plan gate
approves the redesigned plan as a whole and calls out G2, G3 and D2 (1); the `--strategy` exception
for bazel-lib's copies is the lead's technical decision. The other principles are unchanged.
(Corrected in the fifth round below: the items are four.)

Re-check after the fifth round of the review of the redesign (2026-11-29; research Part 6): V
passes. D2 (1) is split: its `js` part is the reliance the analysis gate approved (E13), reinstated;
its CSS part, the CSS bundle named by the entry template with `[ext]` `css`, was approved at the plan
gate (2026-11-29; S1, E53). P5's `out_dirs` is recorded and not followed (P5, G2); the departures from P1 of no
user-named `output` attribute and of non-predeclared outputs, and `output_css` as a boolean, rest on
bazel.build's text (B3); the network flag's source is bazel-contrib's bazelrc-preset.bzl (P13). II:
`compile:run_test` runs `bun_compile`'s executables with `sourcemap` `inline` and `linked` and with
`splitting` and a source map, each its target's only output (R10, E57); US2-5 states which imports
fail with Bun's own error for `target = "browser"`, and the `failures` fixtures for `.node` and the
embedded database set `target = "bun"` (E25, E41, E58); the contract no longer says that a file-mode
target with a CSS bundle is a `bun_binary` `entry_point`. P3 (spec): LD-3's extension to phantom
imports was not covered by the 2026-11-27 approval and was approved at the plan gate (2026-11-29). The plan
gate approved four items: G2, G3, D2 (1) and LD-3's extension. The other principles are unchanged.

Re-check after the final check of the review of the redesign (2026-11-29; research Part 6): V
passes. P1 is the last 5.x release of a package bazel-contrib removed in rules_nodejs 6.0.0 as
unmaintained; it stays a bazel-contrib pattern, and every point the rules take from it is also
P5's, its maintained successor, so no decision rests on P1 alone; P5's `out_dirs` is not followed
because directory mode already declares every file Bun writes; the SHA-256 values of the two
`launcher.js` files are corrected. II: each file-mode import outcome that US2-5 and the edge case
state has a `failures` fixture, the new ones an HTML import with `target` `browser`, unset and
`node`, a `.node` import with `node` and an embedded database with `node` (E58), and the claims
name only the `target` values the fixtures build; FR-018's cache-key requirement has a `build_test`
case (B16). The four items of the plan gate are unchanged. The other principles are unchanged.

Re-check after the twelfth analysis (2026-11-29; research Part 6): II: the contract's claims on
declared configuration files and phantom imports, made for both rules, had tests only for
`bun_build`; `bun_compile` gains its own (`cli:declared_config`, `tsconfig_declared`,
`package_json_declared`, `cli:phantom`; E60), and each rule's documentation claims only what its
own tests cover. FR-016's root behavior is recorded (E59) and tested (`multi_root_sibling`),
`public_path`'s asset prefix is asserted (E61), and C-FILEMODE's CSS check covers every `sourcemap`
value (E62). The other principles are unchanged; no item for the user.

Re-check after the thirteenth analysis (2026-11-29; research Part 6): V: a `root` that is not an
ancestor of every entry point now fails analysis (FR-016, R7), so the rules do not rely on the
`_.._` placement E59 shows, which bun.com does not document, and the forms relied on stay D1, D2 (1)
and D2 (3); C-SYMLINK no longer asserts the `_.._` segments of a followed link. II:
`compile:run_test` expects on Windows the embedded-path prefix the pinned `bun.exe` writes,
`B:/~BUN/root/` (E63, SRC4), which bun.com does not document (S15), and the first Windows CI run
confirms it; T065's compile-mode cases call a driver entry that only T068 exports, so their red is
real; `bun_compile` gets FR-003's five failure cases and a produced directory in a `bun_library`
dep's `data` (`hello_tree_data`), each claim in the contract naming its test. The other principles
are unchanged; no item for the user.

Re-check after the fourteenth analysis (2026-11-29; research Part 6): V: a target name holding `/`
is accepted in file mode; bazel.build allows it (B24), `declare_file` places the name relative to
the package (B1), and bun.com documents a `/` in the entry template placing the bundle in a
subdirectory of `--outdir` (S1's `files/[dir]/[name]-[hash].[ext]` example; E64), so the forms
relied on stay D1, D2 (1) and D2 (3); the map's `sources`, relative to `--outdir` (E64), are passed
on as the oracle run writes them and the documentation claims nothing about them. II: the `/` name
has an oracle fixture (`mode:nested/file`) and a `driver_test` case for an extra file in a
subdirectory, which the recursive listing catches; `output_css` with `splitting` has a `build_test`
case; FR-040's first exception names the disk-cache rebuild its test already held. The other
principles are unchanged; no item for the user.

Re-check after the fifteenth analysis (2026-11-29; research Part 6): II: `compile:oracle_test`
compares each executable with the oracle's through the SHA-256 of its bytes, which a build action
writes, as FR-041 now states, so its `data` holds no executable (CI disk budget, Performance
Goals); the workspace root as `root`, passed as `--root=.`, which the documentation names, has an
oracle fixture (`multi:multi_root_workspace`). III and VI: the digest action runs the execution
toolchain's Bun with `ctx.actions.run` and `Args`, as `npm_replacement_check` does. V is not
re-checked here: the analysis's finding C1 awaits the user's decision. The other principles are
unchanged.

Re-check after the compile test redesign (2026-11-30; research Part 6, "Compile test redesign
(disk)"): II: every `bun_compile` claim keeps its test. Each attribute value's flag is checked in
the build request at analysis time (`build_test`; B14, B16, B27), as `build_test` already checks
`bun_build`'s requests; the two host fixtures `hello` and `hello_off` together set every attribute
and are compared with the oracle, `hello` also for the seven platforms, and they run every behavior
`compile:run_test` ran before, `sourcemap` `external` being covered by the request and C-COMPILE
(E37, E66); `build_hermetic`'s `cli/` holds one target, which declares the root `bunfig.toml` and
`.env`. The rules do not change; the CI disk budget (Performance Goals) falls from about 10.7 GB to
4.0 GB on the Linux `test` job. V is not re-checked here: the fifteenth analysis's finding C1
awaits the user's decision. The other principles are unchanged.

Re-check after the constitution amendment (2026-11-30, constitution 2.4.0): V passes. The
fifteenth analysis's finding C1 is resolved: V's second paragraph now allows relying on a form of an
upstream tool's output or command-line behavior that the owner's documentation does not describe,
under the conditions it sets for a field of an upstream file format, and names D1, D2 (1) and D2 (3)
as its first approvals; each is pinned against the pinned Bun's output (research E6, E7; E13, E52,
E53; E22), guarded by a canary with a red mode (C-CONFIG, C-FILEMODE, C-COMPILE) and recorded with
the user's approval in research Part 4. The other principles are unchanged.

Re-check after the sixteenth analysis (2026-11-30; research Part 6): II: `hello` now sets
`minify_whitespace`, `minify_syntax` and `minify_identifiers`, so the two host fixtures together
set every `bun_compile` attribute, as FR-041, Constitution Check row II and the Performance Goals
say, at no extra executable (E67, which also shows `hello`'s stack naming `thrower.ts` with
identifiers minified); the oracle writes ten executables, one at a time; T064 no longer counts the
root `tsconfig.json`, which `cli.ts` gives no way to show. The other principles are unchanged; no
item for the user.

Re-check after the seventeenth analysis (2026-11-30; research Part 6): unchanged. T050 and T064
start each strategy leg with `bazel clean` and check in its execution log that each target's spawn
ran with that leg's runner (E68, B28, B29), and US5-3 and R13 cite Microsoft's command-line limit
(W1): test design and a source; no item for the user.

Re-check after the eighteenth analysis (2026-11-30; research Part 6): unchanged. E16 records the
pinned Bun's message for `--target=bogus`, which T045 asserts; SC-003's disk-cache rebuild names the
hermeticity fixtures, as T053 tests it; FR-050 names the backward-compatible changes T077 lists;
FR-005 and FR-004 alone state the outcome of each file-mode import and the files Bun writes beside
an executable: evidence and wording; no item for the user.

Re-check after the eighteenth analysis's follow-up (2026-11-30; research Part 6): unchanged.
`target`, `format`, `sourcemap` and `packages` declare bun.com's values as Bazel's `values`, as P1
(bazel-contrib's) and P5 declare `format` and `sourcemap` (V: bazel.build's `attr.string` used as
documented, B30), and Bazel rejects any other value when it loads the `BUILD` file (E69);
`bad_target` moves to a package `values/` of `build_failures`, with one case per such attribute, and
`cli_values/` holds `bun_compile`'s (II: each check has a test, recorded red first): a pattern and
test design; no item for the user.

Re-check after the final review's finding A (2026-12-01; research Part 4, G4; Part 6): V passes
with the user's approval of G4 (2026-12-01): the rules rely on a fourth form bun.com does not
document, the `inputs` keys of the metafile `--metafile=<path>` writes being paths relative to
Bun's working directory, with `/` separators and `..` segments for a file outside it, `--compile`
included (E71, E72), pinned by C-METAFILE with its red mode (Part 5) under constitution V's second
paragraph; bun.com documents the metafile as the list of every input file (S1). The driver passes
`--metafile=<S>/meta.json` in every mode, a rule-owned option the docs name, and after Bun exits 0,
before the output checks, fails naming the target and every input that resolves outside `S/root`,
and for a missing or malformed metafile. II: the check has `driver_test` cases (posix and `win32`
keys, a missing or malformed metafile, and two runs through the driver's `main`) and
`build_failures_test` cases for `bun_build` and `bun_compile`, an undeclared workspace file and a
file outside the workspace, each by absolute path, with `local` and, on Linux where the inner Bazel
has it, `linux-sandbox`, each recorded red first; the docs state what stays unchecked (a
`tsconfig.json` `extends` by an absolute path, a module whose every `import()` tree shaking
removes; E71, S1) and name Linux on x86_64 as where the check was tested. The other principles are
unchanged.

Re-check after the re-run final reviews (2026-12-02; research Part 6, "Re-run final review"): V:
the driver checks, before Bun runs, the `extends` of every `tsconfig.json` and `jsconfig.json` in
the private root, as TypeScript documents the field (a path relative to the configuration file, or a
package by Node.js-style resolution; since 5.0 also an array; TS1, TS2), and, from E73, as the
pinned Bun reads a string value, joined to the file's directory; it parses the files with
`Bun.JSONC.parse` (S16), bun.com documenting that Bun reads them as JSONC (S8), and resolves a
package with `Bun.resolveSync` (S17). The check relies on no undocumented form: it covers each
reading and fails on any that names a file outside the private root. `//bun/private:build` now
lists `:run`, as bazel-skylib documents a `bzl_library`'s `deps` (B32), and a
`starlark_doc_extract` of `build.bzl` with that library as its `deps` (B31) checks it. II: the
`extends` check has `driver_test` cases and `build_failures_test` cases (`abs_tsconfig` for
`bun_build` and `bun_compile`, `local` and, on Linux where the inner Bazel has it,
`linux-sandbox`), and the `bzl_library` fix `build_bzl_library_test`, each recorded red first; the
docs now leave only a module whose every `import()` tree shaking removes unchecked. The other
principles are unchanged.

Re-check after the third re-run of the final reviews (2026-12-02; research Part 6): II:
`launcher.js`'s stale-link check takes a produced data directory, with the `node_modules/`
directories in it, for declared, which `data_npm_test` checks for a `bun_test` and a `bun_binary`
with an npm dependency, recorded red first (R11 corrected); the rules' docs, FR-003, FR-007 and
FR-018 state that a macro is not checked, a limit with evidence (E74) and no claim of behavior. V:
macros stay enabled, a bundler feature bun.com documents (S18); the rules pass no `--no-macros`, so
no difference from running `bun build` by hand is added (P3). The other principles are unchanged.

Re-check after the fourth re-run of the final reviews (2026-12-02; research Part 6): II: the
`extends` scan's guard against a link reported as a directory had no test and could not be reached
(the pinned Bun's `readdir` reports a directory link as a link on every OS, E75, SRC5, SRC6), so it
is removed, and `driver_test` covers the scan's not following links with a junction on Windows and
a symlink elsewhere, recorded red first. The other principles are unchanged.

Re-check after the fifth re-run of the final reviews (2026-12-02; research Part 6): II: `target`'s
doc states Bun's default as the pinned Bun applies it (E76), not as S1 gives it for `cjs`; the
file-mode doc gives FR-005's split between the rule's error and Bun's own; `entry_points` that give
no file and the narrowed Windows-drive test of `_is_absolute` have `build_test` cases, and a
produced scope directory under `node_modules/` has `data_npm_test`'s, each recorded red first. V:
the defaults the docs state rest on E76 and S1, no rule behavior relying on them, and canary
C-TARGET pins them with a red mode (T101). The other principles are unchanged.

Re-check after the sixth and seventh re-runs of the final reviews (2026-12-02; research Part 6):
II: a produced directory as `bun_build`'s and `bun_compile`'s entry point (T102), the template and
root checks of FR-016 (T105), coverage of a file of a produced directory (T104) and the driver's
labelled layout failures (T106) have tests, each recorded red first; `public_path`'s doc states
Bun's default (T103, E77). The other principles are unchanged.

Re-check after the eighth re-run of the final reviews (2026-12-02; research Part 6): II: a
configuration file with more than one top-level `extends` key fails the build, the pinned Bun and
JSON parsers disagreeing on which applies (E78), with `driver_test` and `build_failures_test`
cases recorded red first. The other principles are unchanged.

Re-check after the ninth re-run of the final reviews (2026-12-02; research Part 6): V: the `extends`
check no longer emulates the pinned Bun's reader of configuration files; it reads them as a superset
of what Bun could read (any case of the names, keys in either quotes or bare, every top-level value
found), so it relies on no form of Bun's reading, a difference only failing a build (E79). II: each
form has a `driver_test` case, recorded red first. The other principles are unchanged.

Re-check after the tenth re-run of the final reviews (2026-12-02; research Part 6): II: hubs whose
lockfiles share a package lay out their shared store once, with a fixture of two such hubs, its
`build_test` layout cases, which now check for a tree or link named twice, and `driver_test`'s
`layOut` cases, each recorded red first; `dir_data_test` exercises the `deps` path it names, and
`build_test`'s comment claims only what it compares. The root module gains the dev hubs
`npm_two_hubs_one` and `npm_two_hubs_two` (`dev_dependency` extension, constitution IV unaffected).
The other principles are unchanged.

Re-check after the eleventh re-run of the final reviews (2026-12-02; research Part 6): II: the
absolute-path docs name where their tests ran, `local` in CI on Linux on x86_64, macOS on aarch64
and Windows on x86_64 and `linux-sandbox` in local runs on Linux only, and `build_hermetic_test`'s
root `tsconfig.json` can now change `//cli:compiled`, with a red record and a recorded red. The
other principles are unchanged.

Re-check after the twelfth re-run of the final reviews (2026-12-02; research Part 6): II: the
`define` and `public_path` docs state what the pinned Bun does (E24, E77, E81), each statement
pinned by a canary with a red mode, C-DEFINE and C-PUBLICPATH. The other principles are unchanged.

Re-check after the fourteenth and fifteenth re-runs of the final reviews (2026-12-02; research Part
6): II: the driver counts Bun's Windows command line as libuv quotes it (T118, SRC7–SRC9), decodes
the scanned keys as JavaScript strings and counts an escaped key as a possible `extends` (T119),
`root` is bounded by its target's repository (T120), and C-COMPILE checks that a compiled asset
writes no file (T121), each with tests recorded red first. The other principles are unchanged.

Re-check after the sixteenth re-run of the final reviews (2026-12-02; research Part 6): V: the
driver relies on no quoting rule for Bun's Windows command line, bounding its length between no
quoting and full quoting and naming the limit as a possible cause of a failure in between (T123,
S19); II: the scan ends a line comment as ECMAScript does and must read a file as
`Bun.JSONC.parse` does where that parses it (T122, E86), the `env` name rule is stated as
checked (T124), and C-COMPILE pins the maps Bun writes beside an executable (T125, E87), each with
tests recorded red first. The other principles are unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/008-bun-build-bundling/
├── plan.md              # This file
├── research.md          # Sources S1–S15, SRC1–SRC4, B1–B30, P1–P13, U1–U3, GH1–GH3, W1; experiments E1–E69; decisions R1–R16; gate items; canaries; the redesign, the five rounds of its review, its final check, the twelfth to fifteenth analyses, the compile test redesign, the sixteenth to eighteenth analyses and the eighteenth's follow-up
├── data-model.md        # attributes and flags, output set, request, private directory, environment, fixtures
├── quickstart.md        # validation runs V1–V10
├── contracts/
│   └── public-api.md    # what consumers observe: rules, outputs, errors, documentation obligations
├── tdd-log.md           # implementation: each red before its change
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
bun/
├── defs.bzl                        # exports bun_build, bun_compile; module doc example
├── private/
│   ├── build.bzl                   # NEW  bun_build, bun_compile: attributes, checks, output prediction,
│   │                               #      request file, the one action (R1, R2, R5–R10, R13, R14)
│   ├── build_driver.js             # NEW  private directory, copies and links, ancestor check, Bun's
│   │                               #      environment, command-line limit, copy of the declared outputs (R3–R5, R8, R9)
│   ├── store_layout.bzl            # NEW  instance collection, _check_unique, store paths, links (moved, R12)
│   ├── run.bzl                     # loads store_layout.bzl; FR-008 directory copies (entry_point unchanged, R5)
│   ├── library.bzl                 # check_no_directory and its two calls removed (R11)
│   ├── launcher.js                 # load guard admits files under copied directories (R11)
│   ├── isolated_bunfig.toml        # header comment names the BunBuild and BunCompile actions
│   └── BUILD.bazel                 # exports build_driver.js; bzl_library targets (gazelle)
└── tests/
    ├── build/                      # NEW  oracle_test, consumers_test, dir_data_test, driver_test,
    │   │                           #      build_test (build_test.bzl, analysistest; a target toolchain
    │   │                           #      for no_stub that only build_test registers)
    │   ├── fixtures.ts             # NEW  FIXTURES table of the oracle test
    │   ├── cases/                  # NEW  the manual targets build_test analyzes, in a package of their own
    │   ├── support/                # NEW  bin_dir.bzl, configs.bzl (both_configs), oracle_build.ts
    │   ├── fixtures/               # NEW  groups of data-model.md, compile/ among them; bun.lock, package.json
    │   └── compile/                # NEW  seven-platform transition rule, SHA-256 digests (sha256.js,
    │                               #      digests.bzl), oracle_test, run_test
    ├── npm/
    │   ├── registry/               # packages/ and archives/ of bundle-esm, bundle-dep, bundle-cjs;
    │   │                           #   write_lockfiles.ts gains the project build
    │   └── conformance/BUILD.bazel # the oracle library visible to //bun/tests/build/support
    ├── platforms/BUILD.bazel       # no_stub's comment names bun_compile too; no new platform
    ├── canary/build/               # NEW  C-FILEMODE … C-COMPILE, C-METAFILE, C-TARGET, C-DEFINE, C-PUBLICPATH (research Part 5)
    ├── integration/
    │   ├── BUILD.bazel             # build_failures_test, build_hermetic_test, build_reproducible_test
    │   ├── support/inner.ts        # Inner.run takes a per-run env
    │   ├── build_failures.test.ts  # NEW  (V3); FR-003's cases sandboxed and with --spawn_strategy=local;
    │   │                           #      reads by absolute path with local and linux-sandbox (G4)
    │   ├── build_hermetic.test.ts  # NEW  (V6)
    │   ├── build_reproducible.test.ts   # NEW  (V8)
    │   └── workspaces/
    │       ├── build_failures/     # NEW  targets whose build fails (data-model "Fixtures", failures):
    │       │                       #   app/ (bun_build), opts/ (US2's attributes), cli/ (bun_compile),
    │       │                       #   values/ and cli_values/ (values outside an attribute's `values`)
    │       └── build_hermetic/     # NEW  undeclared .env, bunfig.toml, tsconfig.json, package.json;
    │                               #   the manual probe //:shell_env; app/ (bun_build targets),
    │                               #   cli/ (bun_compile, its own package)
    └── run_test.bzl                # produced-directory case now passes (FR-008)

MODULE.bazel                        # dev: npm.translate_lock for the fixtures' hub, npm.replace_package archives
MODULE.bazel.lock                   # updated with bazel mod deps --lockfile_mode=update
.bazelrc                            # --deleted_packages for the new inner workspaces
.github/workflows/ci.yaml           # network-denied on macos-latest too, for this feature's
                                    #   tests; both legs, in both folders, pass
                                    #   --spawn_strategy=linux-sandbox or darwin-sandbox and
                                    #   --strategy=<bazel-lib copy>=local (FR-022, R14, E46);
                                    #   the Linux leg first installs the AppArmor profile for
                                    #   Bazel's linux-sandbox and runs bazel shutdown (R14, G3);
                                    #   --nosandbox_default_allow_network as today; bazel run of
                                    #   the compiled hello in the test job
e2e/smoke/bundle/                   # NEW  bun_build + bun_test, bun_compile + bun_test (US7)
```

**Structure Decision**: the existing layout (constitution I). The new rules get their own private
file next to `run.bzl`. The package-layout logic shared with `bun_binary` moves to one module, so
both lay out the same store directories (R12). `MODULE.bazel` changes only in dev-dependency
fixture lines, which go through the speckit workflow (AGENTS.md).

## Phases after this plan

1. **Gate** (user): G1, LD-1, LD-2, LD-3. A rejection of G1 stops US1–US3. A rejected listed
   difference becomes a defect to design out before its fixtures. Analysis gate (user, 2026-11-27):
   D1 and D2 approved, D3 resolved by constitution 2.3.1 (research Part 4). Gate of the fourth
   analysis (user, 2026-11-29): D2 (3) approved (research Part 4). Gate of the eighth analysis
   (user, 2026-11-29): FR-008's checked-in-directory failure dropped (research Part 4, finding C1).
   Gate of the tenth analysis (user, 2026-11-29): the ninth analysis's C1, reading aquery's
   `executionInfo` for the `block-network` checks, approved (research Part 4), and withdrawn on
   2026-11-29 as no longer needed. Plan gate again (user, 2026-11-29), after the redesign of the convention
   audit (research Part 6): the redesign, the lead's design, with the five rounds of its review,
   approved as a whole; in the redesign D2 (1) and D2 (2) are superseded and D2 (1) is reinstated in the
   fourth round and split in the fifth, D2 (3) re-recorded (still an approved undocumented form, as
   the review of the redesign corrects), D2 (4) withdrawn. The items the gate called out for the user
   are the four of "Items for the user at the plan gate" below: G2, G3, D2 (1) and LD-3's extension,
   all approved. Had it rejected them: a rejection of G2 would restore the second round's file mode, with D4, and make D2 (1) unneeded; a
   rejection of D2 (1)'s `js` part would leave file mode no template bun.com accepts (S11 requires
   `[ext]`), so it would mean G2's alternative too; a rejection of its CSS part would remove `output_css`, a
   CSS import in file mode then failing with the driver's error naming directory mode; a rejection
   of G3 would leave FR-022 without its Linux evidence on the GitHub-hosted runner; a rejection of LD-3's
   extension would make it a defect to design out before the `phantom` fixture, as for any listed
   difference. Gate of the final review (user, 2026-12-01): G4, relying on the metafile's `inputs`
   keys, approved (research Part 4).
2. **Canaries first** (US6): the eight canaries of Bun's forms, each green against the pinned Bun,
   then failing in its red mode (`tdd-log.md`; fifth analysis, finding L7).
   They are pattern work for Sonnet subagents.
3. **Shared layout** (R12): move into `store_layout.bzl`; `bun_binary`/`bun_test` suites stay green
   unchanged.
4. **US1/US2 red → green**: fixtures and oracle test (red: no rule), then `build.bzl` and
   `build_driver.js`, then consumers and FR-008, then each option group.
5. **US3**: hermeticity workspace red (the oracle run reads the undeclared files), then green;
   reproducibility test; `network-denied` on macOS for this feature's tests, both legs naming the
   sandbox strategy, the Linux leg after the AppArmor step, whose first CI run is its proof (R14,
   G3).
6. **US4**: `build_test`'s request cases, one per value of each `bun_compile` attribute and one per
   platform for the seven; the compile oracle for `hello` and `hello_off` on the host, which set
   every attribute between them, and `hello` for the seven platforms, through each executable's
   SHA-256; `compile:run_test` running `hello` and `hello_off`, the autoload settings among their
   lines; `bun_compile` joins the hermeticity, reproducibility and build-failure tests from a
   package of its own in each of their workspaces, red (the load error) before the rule exists.
7. **US5/US7**: the driver's Windows-only checks red and green on Linux through a platform
   parameter, confirmed by CI on Windows; `e2e/smoke/bundle/`; docs (FR-051) naming the platforms
   that passed.
8. Gates (V10), CI on every job, PR.

## Decisions taken in planning

Taken by the lead under the user's delegation (2026-11-27); those of the redesign after the
convention audit (2026-11-29) and of the five rounds of its review are the lead's design, approved
as a whole by the user at the plan gate (2026-11-29); the items the gate called out for the user are those listed at the
end of this plan:

- **Driver and private directory** (R2, R3) instead of a bare action or Bazel copy actions. E4
  shows that sandbox links break both output placement and paths. The private directory has a
  partial precedent in rules_go's builders, a per-action work directory under the OS temporary
  directory, while they run their tools in the execution root (P10, P12; third round of the
  review): Bun's working directory in the private copy is this ruleset's design (R3, G1).
- **Output forms** (R5; third and fourth rounds of the review): as rules_nodejs's and
  rules_esbuild's macros decide (P1 L447, P5 L52), directory mode for `output_dir = True`,
  `entry_points` or `splitting`, and otherwise file mode, one `entry_point` and the bundle
  `<name>.js` with `<name>.js.map` for `linked` and `external` (P1 L459–L466) and `<name>.css` for
  `output_css = True` (P1 L127–L128, L328–L334; P5 L101–L108), taken as a boolean for the one name
  their documentation prescribes (fourth round); naming templates, `root` and asset or HTML imports
  need directory mode. Unlike P1 and P5, an unset `sourcemap` stays Bun's `none` (P2). `bun_binary`
  takes a file-mode bundle without a map or CSS bundle as `entry_point` unchanged, its
  `_check_entry_point` accepting one `.js` file (FR-005). The driver copies the declared outputs,
  ignores other files outside file mode (B3; redesign, research Part 6), fails in file mode for any
  other file Bun writes there (G2), and fails naming a declared output Bun did not write (review of
  the redesign). `bun_build`'s `entry_point` is `allow_single_file`, as P1's and P5's, so Bazel
  rejects a label of several files (B10, E55; fourth round). Unlike P1 and P5, the rules take no
  `output` attribute (P1 L324–L327, L459–L461; P5 `defs.bzl` L65–L67) and declare their outputs
  with `ctx.actions.declare_file` rather than predeclaring them, so consumers name the target and
  there are no labels `:<name>.js` or `:<name>.css`: bazel.build reserves output attributes for
  "outputs with user-defined names which can't be based on the target name" and, of the deprecated
  `outputs` parameter, prefers "non-predeclared outputs" added "to `DefaultInfo.files`" (research
  B3, R5; fifth round). P5's `out_dirs` is not adopted (G2; fifth round).
- **Inlining through `define`** (R8). Bun's `--env` reads Bun's process environment, and that
  cannot be emptied of the OS variables Windows needs. bun.com documents `--env` as `define`.
- **`root` relative to the package** (R7). `root` needs directory mode: in file mode any `root`
  fails analysis (R5). The workspace root itself is passed as `--root=.`, since `--root=` with an
  empty value is Bun's default root; a root inside the target's repository that is not an ancestor
  of every entry fails analysis, as S1 documents the root only as the project root, by default the entries'
  first common ancestor, and not where Bun writes an entry outside it (`_.._` segments, E59; twelfth
  analysis; thirteenth analysis, finding K1).
- **`bun_compile` option subset** (R10): what bun.com shows with `--compile` and writes only
  declared outputs: `minify` and its three kinds, `sourcemap`, `define`, `loader`, `asset_naming`
  and `splitting`, shaped as `bun_build`'s (S2, E44; the second round of the review added the
  per-kind minification, `loader` and `asset_naming`). The autoload settings are booleans with Bun's
  defaults, and a flag is passed only when the value differs. The third round of the review adds
  `exec_argv` (one `--compile-exec-argv`, elements without whitespace) and `jit_policy`
  (`--compile-jit-policy`), documented with `--compile` and listed by the pinned Bun (S2, E50);
  `--trim` and `--disallow-code-generation-from-strings`, which S2 shows but the pinned Bun neither
  lists nor applies, are out (FR-035).
- **`bun_compile` takes one entry point** (R10; analysis gate, D2): `entry_point`, shaped as
  `bun_binary`'s. Which of several `--compile` entry points runs is undocumented, so several are
  not expressible.
- **`bun_compile`'s tests build few executables** (R15; compile test redesign, research Part 6):
  every executable embeds Bun's runtime, about 100 MB (E65, E66). Each option's flag is checked
  where the rule decides it, in the build request at analysis time (`build_test`; analysis tests,
  "currently the best option for testing the inner workings of rules", B27; B14, B16), and
  `bun_build`'s oracle shows the shared flags' bundling; two host fixtures that set every attribute
  between them are compared with the oracle and run, one of them also built for the seven platforms.
- **Output-base independence through the oracle** (R15; analysis finding E4): every fixture's
  outputs are compared byte for byte with the oracle run (an executable through the SHA-256 of its
  bytes, spec FR-041), which runs outside Bazel and holds no output-base path, so an output that
  depended on the output base would fail that comparison. The
  two-output-base build stays on the hermeticity workspace, where the oracle comparison does not
  apply; SC-003 and US3-6 say so.
- **No network tag on the actions** (R14; redesign, research Part 6). FR-022 is shown by running
  this feature's tests with `--nosandbox_default_allow_network`, which `tools/preset.bazelrc` L162
  already sets for every root-module build, a file bazel-contrib's bazelrc-preset.bzl generates with
  the flag set (P13; fifth round of the review), as rules_js and rules_ts set it (P9). It takes effect
  only in Bazel's Linux and macOS sandboxes (B4, B21), so the `network-denied` job names the
  strategy, `--spawn_strategy=linux-sandbox` or `darwin-sandbox`, in both folders, as bazel.build
  documents for preventing fallback and as Bazel's own networking test pins it (B4, B20; second
  round of the review); bazel-lib's `no-sandbox` copy actions get `local` by mnemonic, without which
  the strategy named alone fails 135 root-module tests and 3 `e2e/smoke` tests to build (B7, B22,
  E46). On Windows the docs claim no network denial (review of the redesign). The `block-network`
  key, its aquery checks and C-AQUERY are withdrawn. On the GitHub-hosted Ubuntu runner the Linux
  sandbox does not run (E47), so the job's Linux leg first installs the AppArmor profile Ubuntu
  documents for an application that needs unprivileged user namespaces, for Bazel's
  `linux-sandbox`, and stops the Bazel server (U1–U3, B21; G3, third round of the review). The
  `--strategy` exception for bazel-lib's copies is a technical decision of the lead, the
  per-mnemonic `--strategy` bazel.build documents (B7), not an item for the user (fourth round).
- **Redesign after the convention audit** (research Part 6; the lead's design, approved at the plan
  gate, 2026-11-29): the private copy and ancestor
  check stay, with R3 recording why the reference layout does not serve; file mode as above;
  `bun_compile` declares only the executable; `dataurl` and `base64` are not supported (the review
  of the redesign adds `binary`, `copy`, `empty` and `sh`, R6).
- **File-mode outputs and source maps** (G2, research Part 4; by the lead under the user's
  delegation, 2026-11-29, re-decided in the third round of the review and adjusted in the fourth,
  approved at the plan gate, 2026-11-29): file mode passes `--outdir=<bin dir>/<package>` and
  `--entry-naming=<name>.[ext]`, the route bun.com documents for one entry point with the `[ext]` it
  requires (S11), and declares `<name>.js`, for `linked` and `external` `<name>.js.map`, and for
  `output_css = True` `<name>.css`, as P1 and P5 do; the pinned Bun's `--outfile` rejects `external`
  and misplaces `linked` (E38, E48), while `--outdir` writes both maps where S1 says and the CSS
  bundle at `<name>.css` (E52, E53). That `[ext]` is `js` is D2 (1) as approved and reinstated, and
  that the CSS bundle is named by that template with `[ext]` `css` is its CSS part, approved
  at the plan gate (2026-11-29; research Part 4; fifth round of the review). Every file Bun writes into file
  mode's output directory beyond those fails the build, the driver naming it (R5).
- **Loaders** (R6; review of the redesign, research Part 6): the six `loader` values bun.com
  documents as unavailable in the bundler fail analysis naming the page, in both rules; `.json5`,
  `.md` and `.markdown` are tested by default extension (second round, E43); each other loader is
  tested in the usage bun.com documents for it (default extension or import attribute, required
  target), with the outcome the rule gives; the mapping form is not claimed for `jsonc` and
  `sqlite`, where the pinned Bun does not apply it as documented (E28, E41).
- **File mode and a second output file** (D4, research Part 4; withdrawn under G2 as re-decided in
  the third round): with `--outdir` Bun writes such a file, as S1 and S8 document, and the driver's
  check fails the build for it, so file mode no longer relies on the pinned Bun failing the build
  under `--outfile` (E38, E39, E45), the undocumented form D4 named. D4 and C-EXTRA come back only
  with G2's alternative, of which they are part, not an item of their own (fourth round).
- **Spec correction** (research Part 6): `--compile-executable-path` is documented on
  bun.com/docs/bundler.
- **Phantom imports** (R3, LD-3; fourth round): the private copy lays out no
  `node_modules/.bun/node_modules`, as `bun_binary` does not (feature 006, ID-3), so a bundled
  package's import of a package it does not declare fails with Bun's module-not-found error where
  Bun's own install resolves it (E54); the `failures` fixtures `phantom` and, for `bun_compile`,
  `cli:phantom` cover it (E60). This extension of LD-3 was not part of the 2026-11-27 approval and was approved at the plan gate (2026-11-29).

## Complexity Tracking

No constitution violation to justify. The private directory and driver are more machinery than
a bare `ctx.actions.run`. Experiments E3, E4 and E9–E11 show that a bare action cannot meet
FR-003, FR-006 or FR-020/FR-021, and E34–E36 and E42 that the layout of rules_js and
rules_esbuild, the tool run in the bin directory with or without a resolver plugin or a patch of
Node's `fs`, cannot either (research R3). The private directory has a partial precedent in
rules_go's builders, which run their tools in the execution root (research P10, P12, R3).

## Items for the user at the plan gate

The plan gate (user, 2026-11-29) approved the redesigned plan as a whole, including exactly these
four items it called out for the user, as research Part 4 lists them (fifth round of the review,
2026-11-29). Everything else recorded above, outside these four items, is approved, superseded,
withdrawn or decided by the lead under the user's delegation; the two parts that no earlier gate had
approved and that are not the lead's to decide, D2 (1)'s CSS part and LD-3's extension, are items 3
and 4. The `network-denied` job's
`--strategy=CopyFile=local`, `CopyDirectory` and `CopyToDirectory` is a technical decision of the
lead, the per-mnemonic `--strategy` bazel.build documents (research B7, E46), not an item, and D4
stays withdrawn, G2 being approved.

1. **G2, file-mode outputs** (research Part 4, R5). Evidence: bun.com documents `external` maps
   "alongside each `*.js` bundle" with no `--outdir` condition and `linked` as "Requires `--outdir`
   to be set" (S1); the pinned Bun's `--outfile` rejects `external` and misplaces `linked` (E38,
   E48); `--outdir` with the template `<name>.[ext]` writes `<name>.js` and `<name>.js.map` as P1
   and P5 declare them (E52), and a CSS import's `<name>.css`, which P1's and P5's `output_css`
   declares on request (E53). Neither P1 nor P5 fails on a file it did not declare. P5, the
   maintained successor of P1's package, which bazel-contrib removed in rules_nodejs 6.0.0 (research
   P1), also offers `out_dirs`, asset directories declared in file mode (P5 `esbuild.bzl` L109–L123,
   L291–L292, L333–L335), considered and not adopted because directory mode already declares every
   file Bun writes, assets among them (final check of the review). Decision (approved at the plan gate,
   2026-11-29): that route, with `output_css` and the driver failing for any other file Bun writes in
   file mode, a check neither P1 nor P5 has. The alternative is the second round's `--outfile`
   design with D4, Bun failing such an import, an undocumented form against the esbuild text
   bun.com points to (E38, E39, E45; S11, S13). Recommendation: approve.
2. **G3, the `network-denied` job's AppArmor step** (research Part 4, R14). Evidence: the last green
   CI run used `processwrapper-sandbox` on `ubuntu-26.04` (E47); Ubuntu documents a per-application
   profile in `unconfined` mode with `userns,` as the route for such an application (U1–U3); no
   bazelbuild or bazel-contrib workflow addresses it (GH1). Decision (approved at the plan gate, 2026-11-29): the profile for
   Bazel's `linux-sandbox`, proved by the job's first CI run. Recommendation: approve.
3. **D2 (1), in two parts** (research Part 4, Part 5). Evidence: bun.com requires `[ext]` in a
   naming template (S11), defines it as "The extension of the generated bundle" and shows it as `js`
   only for `./index.tsx` and `./nested/entry.ts` (S1). The `js` part, approved at the analysis gate
   (2026-11-27; research E13) and reinstated: `[ext]` is `js` for every entry extension, `format`
   and `target`, so that file mode's template gives `<name>.js` and `<name>.js.map` (E52). The CSS
   part, new: Bun names a CSS import's bundle by the entry template with `[ext]` = `css`, giving
   `<name>.css` (E53), where bun.com says that a naming string applies to "bundles that correspond
   to entrypoints" and "The names of chunks and copied assets are not affected" (S1), and the
   pinned Bun lists that bundle as `(asset)` (E53). A change in Bun fails the build through the
   driver's missing-output and file-mode checks, and C-FILEMODE's red mode pins both parts.
   Decision (approved at the plan gate, 2026-11-29): the `js` part as reinstated, and the CSS part, on which `output_css` rests.
   Rejecting the CSS part removes `output_css`: a CSS import in file mode then fails with the
   driver's error naming directory mode, as an asset import does. Rejecting the `js` part leaves
   file mode no template bun.com accepts (S11), so it means G2's alternative. Recommendation:
   approve both; G2's route needs the `js` part, and the CSS part gives file mode P1's and P5's
   `output_css` under the name their documentation prescribes.
4. **LD-3's extension, phantom imports** (research Part 4, LD-3; R3). Evidence: bun.com documents
   that the isolated install's fallback `node_modules/.bun/node_modules` (`install.hoist`) "sits on
   the upward resolution path of every package in the store, so a package can still resolve
   dependencies it never declared" (S3); the pinned Bun resolves such an import through it and fails
   without it (E54); the private copy lays it out no more than `bun_binary` does (feature 006,
   ID-3). So a bundled package's import of a package it does not declare, which the target's `deps`
   do not provide, fails with Bun's module-not-found error where the oracle's install resolves it;
   the `failures` fixture `phantom` covers it. The approval of LD-3 on 2026-11-27 covered only the
   paths a hoisted lockfile's packages get in the isolated layout. Decision (approved at the plan gate, 2026-11-29): this
   difference from the oracle (spec P3). Rejecting it makes it a defect to design out before its
   fixture: the fallback laid out for `bun_build` and `bun_compile`, unlike `bun_binary`.
   Recommendation: approve; the rules then resolve a store package's imports as `bun_binary` does,
   through declared dependencies only.
