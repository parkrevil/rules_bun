# Specification Quality Checklist: Bundling with `bun build`

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-11-27
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Iteration 1 fixed two items: a dangling reference ("P5" in P4, now FR-008) and an ambiguous
  outcome in US5-3 (pass or fail is now determined by the command-line length).
- Implementation details, stakeholders, technology-agnostic criteria: the product is a Bazel
  ruleset and its users are Bazel module authors, so Bazel and Bun concepts (rules, attributes,
  toolchains, `bun build` options, platforms) are the domain vocabulary, as in specs 001–007.
  Mechanisms are left to the plan: how outputs are declared (FR-005), how undeclared files are kept
  out (FR-003, FR-021), how inlining stays hermetic (FR-018), and how the base executable reaches
  `--compile` (FR-033). FR-001's `ctx.actions.run` restates constitution VI, not a design choice.
- Two stop conditions are stated, not guessed (constitution V): FR-021 (undeclared ancestor
  `tsconfig.json`/`package.json` when unsandboxed) and FR-033 (whether bun.com documents a way to
  give `--compile` the base executable). Research settles each; a gap goes to the plan gate.
  FR-021's went to the plan gate as G1; FR-033's does not apply, since bun.com/docs/bundler's CLI
  table documents `--compile-executable-path` (research S1; spec, Sources).
- Decisions made without a clarification marker, recorded in the spec: working rule names
  `bun_build` and `bun_compile` (FR-001, FR-030); no free-form argument passthrough (FR-019);
  produced directories accepted in `data` of the existing rules (FR-008, an addition); compile
  platform taken from the Bazel target platform (FR-032); compiled executables keep Bun's runtime
  autoload defaults (FR-031); HTML entry points, `--bytecode`, `--asset`, `--windows-*` metadata and
  `windows-arm64` out of scope (Assumptions).
- Iteration after the convention audit (2026-11-29, research Part 6): file mode takes one entry
  point and passes `--outfile` (FR-005); several entry points, splitting, naming templates, `root`
  and CSS or asset imports need `output_dir = True`; files Bun writes beyond the declared outputs
  are ignored (FR-004); `bun_compile` declares only the executable (FR-030); FR-022 and SC-004 rest
  on `--nosandbox_default_allow_network`, with no network tag on the actions; `dataurl` and
  `base64` are not supported (FR-015). FR-012's `linked` and `external` maps in file mode, gate
  item G2 (research Part 4), were decided by the lead under the user's delegation (2026-11-29), approved
  at the plan gate (2026-11-29; superseded in part below): they fail analysis saying that they need
  `output_dir = True`, because bun.com documents `linked` only with `--outdir` and the pinned Bun
  rejects `external` with `--outfile`; no [NEEDS CLARIFICATION] marker is used. (Superseded in part:
  since the third round of the review file mode writes with `--outdir`, accepts every `sourcemap`
  value and takes `entry_points` or `splitting` as directory mode; since the fourth FR-004 states
  each mode, file mode failing for files beyond its declared ones.)
- Iteration after the review of the redesign (2026-11-29, research Part 6): FR-015 rejects the six
  loader values bun.com documents as unavailable in the bundler, `sh` among them, and tests every
  other loader in its documented usage; FR-004 has the driver fail for a declared output Bun did
  not write; FR-005 and P4 say that `bun_binary` needs no change for a file-mode `entry_point`;
  FR-022 and SC-004 scope the network evidence to Bazel's Linux and macOS sandboxes, with a positive
  control, and state what holds on Windows; file mode's reliance on Bun failing an import that
  writes a second file is gate item D4 (research Part 4), withdrawn, G2 being approved at the plan gate (2026-11-29).
  (Superseded: the second round replaced the positive control by naming the sandbox strategy, and
  the third withdrew D4 under G2.)
- Second round of the review of the redesign (2026-11-29, research Part 6): FR-022, SC-004 and US3-5
  replace the positive control by naming the sandbox strategy (`linux-sandbox`, `darwin-sandbox`)
  in both folders, bazel-lib's `no-sandbox` copy actions taking `local` by mnemonic; FR-015 covers
  `.json5`, `.md` and `.markdown` by default extension in both rules; FR-031 names the options
  `bun_compile` takes, per-kind minification, `loader` and `asset_naming` among them; US2-9 names
  the six rejected `loader` values; the edge cases on native addons and on file-mode imports name
  their fixtures, and the latter no longer cites rules_esbuild as documenting a need for
  `output_dir`; the redesign is recorded as the lead's design, approved at the plan gate (2026-11-29); no
  [NEEDS CLARIFICATION] marker is used.
- Third round of the review of the redesign (2026-11-29, research Part 6): SC-004 and US3-5 now
  state FR-022's exception for bazel-lib's copy actions, so the note above holds for FR-022, SC-004
  and US3-5 alike; FR-022 adds the AppArmor step that lets the Linux sandbox run on the
  GitHub-hosted Ubuntu runner (gate item G3); file mode follows the macros of rules_nodejs's and
  rules_esbuild's bundlers, `entry_point` or `entry_points` choosing the mode and file mode
  declaring `<name>.js` and, for linked and external maps, `<name>.js.map` (FR-002, FR-004, FR-005,
  FR-012, FR-013, US1, US2), with G2 re-decided for that route and D4 withdrawn under it; FR-031 and
  US4-8 add `exec_argv` and `jit_policy`, and FR-035 and the Assumptions put `--trim` and
  `--disallow-code-generation-from-strings` out of scope; FR-042 no longer asks for a canary of the
  file-mode failure, which the driver's check replaces; an edge case covers a source file named like
  the bundle; no [NEEDS CLARIFICATION] marker is used. (The edge case on a source file named like
  the bundle is dropped in the fourth round, below.)
- Fourth round of the review of the redesign (2026-11-29, research Part 6): FR-005 states file
  mode's template `<name>.[ext]` and `output_css`, the reliance on `[ext]` being D2 (1), reinstated
  and approved at the plan gate (2026-11-29); FR-004 states each mode's handling of other files,
  `bun_compile`'s among them; FR-002 leaves a label of several files to Bazel's `allow_single_file`;
  the edge cases drop the duty on a source file named like the bundle, which no test covers, and add
  phantom imports (LD-3), which a `failures` fixture covers; no [NEEDS CLARIFICATION] marker is
  used.
- Fifth round of the review of the redesign (2026-11-29, research Part 6): US2-5 and the edge case
  on file-mode imports state which imports fail with Bun's own error for `target = "browser"`;
  US4-7, FR-004 and the edge case on files beside a compiled executable name the run test that
  covers them; FR-005 splits D2 (1) into its `js` part, approved at the analysis gate, and its CSS part, approved at the plan gate
  (2026-11-29), and the edge case on phantom imports says that LD-3's extension was approved at
  the plan gate, so P3 holds;
  FR-022 names bazel-contrib's bazelrc-preset.bzl as the source of the network flag; no [NEEDS
  CLARIFICATION] marker is used.
- Final check of the review of the redesign (2026-11-29, research Part 6): US2-5 and the edge case
  on file-mode imports state each import's outcome only for the `target` values a `failures` fixture
  builds, HTML with `browser`, unset and `node`, `.node` and the embedded database with `node` among
  them; US3-1 names FR-018's cache-key check in `build_test`; no [NEEDS CLARIFICATION] marker is
  used.
- Plan gate (user, 2026-11-29): approved the redesigned plan as a whole, including G2, G3, D2 (1) in
  both parts and LD-3's extension; D4 stays withdrawn. No item of the plan gate is pending.
- Twelfth analysis (2026-11-29, research Part 6): the Status says that the plan is approved; FR-001
  and FR-030 no longer call the rule names working names; FR-012 refers to research's G2 for its
  history; FR-016 states which roots fail analysis and that a root which is not an ancestor of every
  entry is accepted, which the `multi_root_sibling` fixture covers (E59); FR-042 drops the clause on
  G2's alternative; US2-5 refers to the edge case on file-mode imports instead of repeating it; the
  edge cases on the root and on phantom imports name their fixtures, `bun_compile`'s `cli:phantom`
  among them (E60); no [NEEDS CLARIFICATION] marker is used.
- Thirteenth analysis (2026-11-29, research Part 6): FR-016, US2-9 and the edge case on the root
  make a root that is not an ancestor of every entry point an analysis error, so no requirement
  rests on the undocumented `_.._` placement (E59), and `multi_root_sibling` is gone; FR-005 is the
  one statement of file mode's outputs, to which FR-004, FR-012, the Key Entities' output set and
  US2's introduction refer; SC-004 says that `requires-network` gives the Bazel-in-Bazel tests the
  network on macOS while `.bazelrc`'s `block-network` takes precedence on Linux; the sources list
  records the re-read of bun.com's root and embedded-path texts (S1, S2, S15); no [NEEDS
  CLARIFICATION] marker is used.
- Fourteenth analysis (2026-11-29, research Part 6): FR-005 accepts a file-mode target name holding
  `/` and fails the build for another file at any depth of the output directory (B24, E64);
  FR-040's first exception names the disk-cache rebuild (SC-003) beside the two-output-base build;
  the sources list records the re-read of bun.com's naming example and bazel.build's labels page
  (S1, B24); no [NEEDS CLARIFICATION] marker is used.
- Fifteenth analysis (2026-11-29, research Part 6): FR-041, US4's Independent Test and SC-003 say
  that a compiled executable is compared with the oracle run through the SHA-256 of its bytes,
  which a build action writes, so that the compile oracle test takes no executable as data
  (plan.md's CI disk budget); no [NEEDS CLARIFICATION] marker is used. The analysis's finding C1
  was resolved on 2026-11-30 by amending the constitution to 2.4.0 (research Part 4).
- Compile test redesign (2026-11-30, research Part 6): FR-031, FR-041, SC-002 and US4's Independent
  Test and scenarios 5, 7 and 8 say that `bun_compile`'s attribute values are checked in the build
  request at analysis time and that two host fixtures, which set every attribute between them, are
  compared with the oracle and run, one of them for the seven platforms (plan.md's CI disk budget);
  the sources list records bazel.build's page on testing rules (B27); no [NEEDS CLARIFICATION]
  marker is used.
