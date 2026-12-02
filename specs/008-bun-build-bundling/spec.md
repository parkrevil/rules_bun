# Feature Specification: Bundling with `bun build`

**Feature Branch**: `008-bun-build-bundling`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "Bundling with `bun build` (feature 008). Add a public rule that
bundles JavaScript and TypeScript with the registered toolchain's Bun (`bun build`), so a repository
builds its bundles hermetically with Bazel. The rule takes entry points, sources, and npm
dependencies from the `npm` extension's hub repository, and declares every output Bun writes (the
bundles, plus source maps and assets), so the result is cacheable and other rules can use it, for
example as `data` of `bun_binary` or `bun_test`. Cover the `bun build` options documented at
bun.com/docs/bundler that fit a Bazel action: target, format, minify, sourcemap, splitting,
external, define, loaders, naming, public path, and environment-variable inlining. Also cover
`--compile` standalone executables, for the targets the pinned toolchains can compile for. Follow
bun.com for Bun's behavior, and the official bazelbuild and bazel-contrib rulesets for the rule's
shape (AGENTS.md). The rule must work on Linux, macOS, and Windows, and its actions must run
without network. Changes to the public API are additions only. Tests: compare outputs with what the
pinned Bun's own `bun build` writes for the same inputs; add canaries with red modes for each Bun
output form the rule relies on; add an `e2e/smoke` example."

## Sources checked while writing this specification

Each fact below was read at its source on 2026-11-27; research MUST re-read and record them with
their URLs (constitution V).

- bun.com/docs/bundler documents the CLI options this feature covers: `--target`
  (`browser`, `bun`, `node`; default `browser`, or `bun` when an entry point has a Bun shebang),
  `--format` (`esm`, `cjs`, `iife`; `cjs` and `iife` are marked experimental), `--minify` and
  `--minify-whitespace`, `--minify-identifiers`, `--minify-syntax`, `--sourcemap` (`none`,
  `linked`, `external`, `inline`), `--splitting`, `--external` (repeatable, `*` wildcard),
  `--packages` (`bundle`, `external`), `--define`, `--loader .ext:loader`, `--entry-naming`,
  `--chunk-naming`, `--asset-naming`, `--public-path`, `--env` (`inline`, `<PREFIX>*`, `disable`)
  and `--root`.
- The same page documents what Bun writes: one bundle per entry point, named by default
  `[dir]/[name].[ext]` (no hash); with `--splitting`, chunks whose names hold a content hash by
  default (`[name]-[hash].[ext]`); assets of the `file` loader, copied under `[name]-[hash].[ext]`;
  for `linked`, a `*.js.map` beside each bundle and a `//# sourceMappingURL` comment whose base
  `--public-path` changes; for `external`, a `*.js.map` without that comment and a
  `//# debugId=<id>` comment matching the map's `debugId`; for `inline`, a data URL appended to the
  bundle. `[dir]` is the path from the root to the source file's parent directory, and the root
  defaults to the entry points' first common ancestor.
- bun.com documents `--env` as using `define` to inject environment variables; it does not say
  which environment the values come from beyond the examples (the process environment), nor
  whether `bun build` loads `.env` files or `bunfig.toml`. It says JSX configuration "is handled via
  bunfig.toml or tsconfig.json".
- bun.com/docs/bundler/loaders lists the built-in loaders (`js`, `jsx`, `ts`, `tsx`, `json`,
  `jsonc`, `toml`, `yaml`, `xml`, `text`, `napi`, `sqlite`, `html`, `css`, `sh`, `file`), their
  default extensions, and `file` as the default for unrecognized extensions; the CLI form
  `--loader .png:dataurl` appears only in an example on the bundler page, and `dataurl` is not in
  the loaders list.
- bun.com/docs/compiler/executables (bun.com/docs/bundler/executables returns HTTP 404) documents
  `bun build --compile --outfile <name>`, the `--target` values `bun-linux-x64`, `bun-linux-arm64`,
  `bun-linux-x64-musl`, `bun-linux-arm64-musl`, `bun-darwin-x64`, `bun-darwin-arm64`,
  `bun-windows-x64` and `bun-windows-arm64`, that Bun adds `.exe` for Windows executables when the
  output name lacks it, that the `--windows-*` metadata options except `--windows-hide-console`
  cannot be used when cross-compiling, macOS code signing as a step the user runs, and the runtime
  autoload defaults of a compiled executable: `.env` and `bunfig.toml` on (opt-out flags
  `--no-compile-autoload-dotenv`, `--no-compile-autoload-bunfig`), `tsconfig.json` and
  `package.json` off (opt-in flags `--compile-autoload-tsconfig`,
  `--compile-autoload-package-json`).
- The text read does not document how Bun obtains another platform's executable when
  cross-compiling. `bun build --help` of the pinned Bun 1.4.4 lists
  `--compile-executable-path=<val>`, "Path to a Bun executable to use for cross-compilation instead
  of downloading"; a summary of the rest of the page mentions a JS API option `executablePath`,
  not confirmed verbatim. Feature 002 (Revision 10) treated an option that only `--help` lists as
  undocumented and withdrew its use. Planning found `--compile-executable-path` in the CLI table of
  bun.com/docs/bundler ("Path to a Bun executable to use for cross-compilation instead of
  downloading"), so it is documented and FR-033's stop condition does not apply (research S1).
- `bun build --help` of the pinned Bun 1.4.4 lists `--define` as `K:V` and bun.com's example as
  `KEY=VALUE`; `--define`, `--loader`, `--drop`, `--no-env-file`, `--config` and
  `--tsconfig-override` are global options of `bun`, not listed under `bun build`. No bun.com text
  says that `--config` and `--no-env-file` apply to `bun build`; the user approved relying on
  them, pinned by a canary (research Part 4, analysis gate, D1).
- The pinned toolchains (`bun/private/versions.bzl`, Bun 1.4.4) cover seven platforms:
  `linux-x64`, `linux-aarch64`, `linux-x64-musl`, `linux-aarch64-musl`, `darwin-x64`,
  `darwin-aarch64`, `windows-x64`. Bun's `windows-arm64` executable is not pinned.
- Feature 002 decided (research G12) that a directory among a target's `data` fails analysis,
  because bazel-lib then offered no documented way to copy it; feature 003 copies package
  directories into the copy tree with bazel-lib's `copy_directory_bin_action`
  (`bun/private/run.bzl`).
- Re-read on 2026-11-29 for the convention audit (research Part 6): bun.com/docs/bundler's CLI
  table lists `--outfile`, "Write output to a specific file", and says of `linked` "Requires
  `--outdir` to be set"; bun.com/docs/compiler/executables documents `--compile --splitting` and
  says "The `--sourcemap` argument embeds a sourcemap compressed with zstd";
  bun.com/docs/bundler/esbuild says "The esbuild loaders `dataurl`, `binary`, `base64`, `copy`, and
  `empty` are not implemented"; bazel.build/extending/rules says "Actions must create all of their
  outputs. They may write other files, but anything not in outputs won't be available to
  consumers."
- Re-read on 2026-11-29 for the review of the redesign (research Part 6):
  bun.com/docs/bundler/loaders says of the `sh` loader "it's not available in the bundler or in the
  runtime", and of `sqlite` that it "Requires `with { "type": "sqlite" }` import attribute" and "is
  only supported when the target is `bun`", the database staying external unless `embed: "true"`; no
  bun.com page says what `bun build --outfile` does when the build has a second output file, a CSS
  bundle or an asset (research Part 4, D4); bazel.build/docs/sandboxing says that Bazel
  "automatically falls back to using processwrapper-sandbox (or local if no sandbox strategy is
  supported)" where a sandbox cannot run.
- Re-read on 2026-11-29 for the second round of the review (research Part 6):
  bazel.build/docs/sandboxing says that to prevent that fallback one should "Explicitly request the
  strategy by name, such as `--spawn_strategy=linux-sandbox`", after which "Bazel immediately errors
  out at the start of the build" where the strategy is not supported;
  bun.com/docs/compiler/executables documents `--asset-naming`, `--loader` (`--loader .md:text`) and
  granular minification with `--compile`; bun.com/docs/bundler/loaders lists `.json5`, `.md` and
  `.markdown` among the file types the bundler supports by default, with no section for them;
  bun.com/docs/bundler/esbuild says that Bun's `--outfile` has "No differences" from esbuild's,
  without linking esbuild's documentation, which writes a CSS file imported from JavaScript beside
  the bundle (research S11, S13; Part 4, D4).
- Re-read on 2026-11-29 for the third round of the review (research Part 6): bun.com/docs/bundler
  gives an `external` map "alongside each `*.js` bundle" with no condition on `--outdir` and only
  `linked` as "Requires `--outdir` to be set", and documents `--outdir` with one entry point and the
  entry naming as "a template string" that Bun uses "for all bundles that correspond to
  entrypoints", without saying which `[ext]` it gives each output (the fourth round, below);
  bun.com/docs/compiler/executables documents `--compile-exec-argv` ("Embed runtime arguments,
  available at runtime in `process.execArgv`") and `--compile-jit-policy`; Ubuntu's documentation
  recommends an AppArmor profile that allows an application unprivileged user namespaces over
  lifting the restriction for the whole system (research U1–U3), and the GitHub-hosted Ubuntu runner
  applies that restriction, so Bazel's Linux sandbox does not run there today (research E47).
- Re-read on 2026-11-29 for the fourth round of the review (research Part 6):
  bun.com/docs/bundler/esbuild's JavaScript API table says of the entry, chunk and asset naming
  templates "Uses the same templating syntax as esbuild, but you must include `[ext]` explicitly";
  bun.com/docs/bundler says that Bun uses a `naming` string "only for bundles that correspond to
  entrypoints. The names of chunks and copied assets are not affected", gives `[ext]` as `js` only
  for `./index.tsx` and `./nested/entry.ts`, and names `<outfile>.map` only for `--obfuscate`, and
  `--sourcemap=external`, with `--aot`; bun.com/docs/runtime/bunfig says that with the isolated
  linker Bun creates `node_modules/.bun/node_modules`, through which "a package can still resolve
  dependencies it never declared" (`install.hoist`, default `true`); bazel.build documents
  `allow_single_file` as "the label must correspond to a single File".
- Re-read on 2026-11-29 for the thirteenth analysis (research Part 6): bun.com/docs/bundler's
  section "root" says "The root directory of the project." and "If unspecified, Bun uses the first
  common ancestor of all entrypoint files as the root", its CLI table gives `--root` as "Root
  directory used when bundling multiple entry points", and `[dir]` is "The relative path from the
  project root to the parent directory of the source file"; no text says where Bun writes the output
  of an entry point outside the root (research S1, R7, E59). bun.com/docs/compiler/executables gives
  an embedded file's path as `/$bunfs/root/…` ("prefixed with `/$bunfs/`"), and no bun.com page
  gives the form a Windows executable uses (research S2, S15, E63).
- Re-read on 2026-11-29 for the fourteenth analysis (research Part 6): bun.com/docs/bundler's
  section "naming" shows `--entry-naming 'files/[dir]/[name]-[hash].[ext]'` writing
  `out/files/index-a1b2c3d4.js`, a `/` in the template placing the bundle in a subdirectory of
  `--outdir`; bazel.build/concepts/labels allows `/` in a target name while advising against it for
  rules (research S1, B24, E64).
- Read on 2026-11-30 for the compile test redesign (research Part 6): bazel.build/rules/testing
  calls analysis tests "currently the best option for testing the inner workings of rules" and
  documents assertions on "the actions that your rule registers" (research B27).
- Read on 2026-11-30 for the eighteenth analysis's follow-up (research Part 6):
  bun.com/docs/bundler's CLI table gives `--target` as "One of `browser`, `bun`, or `node`",
  `--format` as "One of `esm`, `cjs`, or `iife`", `--sourcemap` as "One of `linked`, `inline`,
  `external`, or `none`" and `--packages` as "`external` or `bundle`"; bazel.build documents
  `attr.string`'s `values` as "The list of allowed values for the attribute. An error is raised if
  any other value is given.", and rules_nodejs's and rules_esbuild's bundlers declare `format` and
  `sourcemap` with such lists (research S1, B30, P1, P5).

Research MUST also read and record, with the source URL, before the plan relies on it: how a
bazelbuild or bazel-contrib ruleset declares outputs whose names are known only after the action
runs (bazel.build's `ctx.actions.declare_directory`) and how it exposes a single predictable file;
how such a ruleset builds an executable for a target platform other than the execution platform
(for example rules_go's cross-compilation by `--platforms`); bazel.build's documentation of
`--sandbox_default_allow_network` and of the execution requirements that block or require network;
and whether bun.com documents how `bun build` reads `tsconfig.json`, `package.json`, `bunfig.toml`
and `.env` files.

## Design Principles

### P1. The pinned Bun's own `bun build` is the oracle

What a bundle or executable contains is what the pinned Bun's `bun build` writes for the same
inputs and options. The **oracle run** is the pinned Bun's command line run outside Bazel, in a
directory that holds the same files at the same workspace-relative paths, with npm packages
installed by the pinned Bun from the same `bun.lock` without network, and with the output
directory at the path the target's outputs have relative to the workspace root.

### P2. An option the target does not set is not passed

An option the target leaves unset is absent from the command line, so Bun's own default applies.
The only options the rule always passes are those a Bazel action needs (where outputs go, which
inputs Bun may read), and each is listed in the rule's documentation.

### P3. Differences are listed, or they are defects

A difference between the target's outputs and the oracle run's is a defect, unless research lists
it with its cause and the user approved it at a gate; the rule's documentation then states it.

### P4. The public API only grows

Existing public symbols, attributes and generated targets keep their meaning; this feature adds
symbols and attributes and turns one analysis error, a directory a rule produced in `data` (FR-008),
into a working build. A file-mode bundle without a map file or CSS bundle is accepted as
`bun_binary`'s `entry_point` with no change to `bun_binary` (FR-005).

## User Scenarios & Testing *(mandatory)*

Actors:

- **Consumer**: a Bazel module that depends on `rules_bun`, registers its toolchain, uses the
  `npm` extension for its `bun.lock`, and wants bundles or standalone executables built by Bazel.
- **Maintainer**: a person who changes `rules_bun` and must know, from test results alone, whether
  the change is correct on every supported platform.
- **Registry**: the Bazel Central Registry presubmit, which runs `e2e/smoke` on debian11, macos,
  ubuntu2204 and windows.

Today a consumer can run and test Bun programs with Bazel but cannot bundle them: `bun build` has
to run outside Bazel, so its outputs are neither cached nor tracked as inputs of other targets.

### User Story 1 - Bundle sources and npm packages into declared outputs (Priority: P1)

A consumer declares a bundle target in a `BUILD` file: one or more entry points, the sources they
import, `bun_library` targets and `:node_modules/<package>` targets of the hub in `deps`.
`bazel build` runs the registered toolchain's Bun in a build action and produces the bundles as the
target's outputs, which other targets use.

**Why this priority**: it is the feature; every option and the compile mode build on it.

**Independent Test**: a fixture with a TypeScript entry point that imports a source of another
package and an npm package is bundled; a test compares the outputs with the oracle run (P1) byte for
byte; a `bun_test` takes the bundle as `data` and imports it; a `bun_binary` runs the bundle as its
entry point.

**Acceptance Scenarios**:

1. **Given** a target with one entry point that imports a workspace source and an npm package,
   **When** it is built, **Then** its outputs are the files the oracle run writes, with the same
   relative paths and the same bytes.
2. **Given** a target with several entry points in different directories, given as `entry_points`
   (which, as in rules_nodejs's bundler, gives an output directory), **When** it is built, **Then**
   there is one bundle per entry point, laid out under the target's output directory as the oracle
   run lays them out (relative to the entry points' first common ancestor, or the root the target
   names).
3. **Given** the bundle target in the `data` of a `bun_test` or `bun_binary`, **When** the test or
   program runs, **Then** it finds every output file by a path relative to `import.meta.dir` and
   can import the bundle, on every OS and with or without a runfiles tree.
4. **Given** a target with one `entry_point` and no map file, whose output is a single bundle,
   **When** it is used as the `entry_point` of a `bun_binary`, **Then** `bazel run` runs the bundle.
5. **Given** an entry point that imports a file next to it that no target declares, or an npm
   package the hub has but the target's `deps` do not name, **When** the target is built, sandboxed
   or not, **Then** the build fails with Bun's module-not-found error naming the import.
6. **Given** a source with a syntax error, **When** the target is built, **Then** the build fails
   and prints Bun's diagnostic naming the file.
7. **Given** a target already built, **When** it is built again with no input changed, or after
   `bazel clean` with a disk cache, **Then** no bundling action runs and the outputs are identical.

---

### User Story 2 - Choose Bun's bundling options (Priority: P1)

A consumer sets the documented `bun build` options a Bazel action can honor: target, format,
minification, source maps, code splitting, externals, defines, loaders, output naming, public path
and environment-variable inlining. Every file Bun writes for those options (bundles, chunks, CSS,
assets, source maps) is an output of a target in directory mode; a target in file mode declares the
files FR-005 lists.

**Why this priority**: a bundle without these options is not usable for a browser, Node or Bun
deployment; the user named them.

**Independent Test**: for each option and each of its documented values, a fixture is bundled and
compared with the oracle run byte for byte: the declared bundle in file mode, the whole output
directory in directory mode.

**Acceptance Scenarios**:

1. **Given** `target` set to `browser`, `bun` or `node`, and `format` set to `esm`, `cjs` or
   `iife`, **When** built, **Then** the outputs equal the oracle run's for the same values.
2. **Given** full minification, or any combination of whitespace, syntax and identifier
   minification, **When** built, **Then** the outputs equal the oracle run's.
3. **Given** `sourcemap` set to `none`, `linked`, `external` or `inline`, in directory mode or in
   file mode, **When** built, **Then** the outputs equal the oracle run's, the maps Bun writes are
   the target's outputs (in file mode `<name>.js.map` beside `<name>.js`), and the `sources` of
   each map are the relative paths the oracle run writes (research R5; Part 4, G2).
4. **Given** code splitting with two entry points that share a module (`splitting`, like
   `entry_points`, gives directory mode),
   **When** built, **Then** the shared chunk is in the output directory, with the name Bun gives it.
5. **Given** an entry point that imports a CSS file, an image and a file whose extension the target
   maps to the `file` loader, in directory mode, **When** built, **Then** the CSS bundle and the
   copied assets are in the output directory, with the names Bun gives them; **given** a CSS import
   in file mode with `output_css = True`, **Then** the CSS bundle is the output `<name>.css` and
   equals the oracle run's; **given** in file mode a CSS import without `output_css`, or one of the
   other imports FR-005 lists, **Then** the build fails as FR-005 states for that import and
   `target` value, each checked by a `failures` fixture (research R5, E53, E58; Part 4, G2).
6. **Given** `external` patterns (with and without `*`), or all packages kept external, **When**
   built, **Then** the matching imports stay imports in the bundle, as in the oracle run.
7. **Given** `define` entries and `loader` mappings, **When** built, **Then** the outputs equal the
   oracle run's; reordering the entries in the `BUILD` file changes neither the outputs nor the
   action's cache key.
8. **Given** entry, chunk and asset naming templates using `[dir]`, `[name]`, `[hash]` and
   `[ext]` in directory mode, and a `public_path`, **When** built, **Then** the outputs equal
   the oracle run's.
9. **Given** `target`, `format`, `sourcemap` or `packages` set to a value bun.com does not list for
   it, **When** the `BUILD` file is loaded, **Then** Bazel fails, before analysis, with its own
   error naming the target, the attribute, the allowed values and the value (FR-010; research R6,
   E69); **given** another option set to a value Bun rejects, **When** built, **Then** the build
   fails with Bun's error; **given** an option set to a value the rule cannot express on Bun's
   command line (for example an entry-point extension that is not JavaScript or TypeScript), an
   attribute file mode cannot honor (a naming template or `root` with `entry_point` and neither
   `output_dir` nor `splitting`), `output_css` in directory mode, a `root` that is not an ancestor
   of every entry point (FR-016), both or neither of `entry_point` and `entry_points`, or
   `entry_points` whose labels give no file, **Then**
   analysis fails with an English error naming the attribute and the value; **given** a `loader`
   value that bun.com documents as unavailable in the bundler (`dataurl`, `binary`, `base64`,
   `copy`, `empty`, `sh`), **Then** analysis fails naming `loader`, the value and the bun.com page,
   instead of the build giving Bun's error or Bun's silent acceptance (FR-015).

---

### User Story 3 - Bundling is hermetic and needs no network (Priority: P1)

The outputs depend only on what the target declares: its files, its `deps`, its options and the
values it declares for environment-variable inlining. Files Bun would otherwise read on its own
(`bunfig.toml`, `.env`, a `tsconfig.json` or `package.json` the target does not declare) and the
environment of the user who runs Bazel change nothing. No bundling action reaches the network.

**Why this priority**: a bundle that depends on untracked state is wrongly cached and differs
between machines; it is what "hermetically with Bazel" means.

**Independent Test**: each fixture below is shown to change the output of an oracle run that reads
it (the red record): an undeclared `.env` or `bunfig.toml` changes that of a run whose working
directory is the directory holding the file (in the hermeticity workspace its root, `app/` or
`cli/`), because Bun reads both only from its working directory, and a `.env` only with
`--env=inline` (research E6, E7, E31). Each is then shown to leave the target's outputs unchanged,
sandboxed and with `--spawn_strategy=local`, on Linux, macOS and Windows.

**Acceptance Scenarios**:

1. **Given** values the target declares for inlining and a source that reads them through
   `process.env`, **When** built, **Then** the bundle holds the declared values, as the oracle run
   with exactly those variables set holds them; changing the value of a declared variable that
   `env_mode` selects changes the action's cache key, which `build_test` checks in the request the
   action reads (FR-018).
2. **Given** a source that reads `process.env.PATH`, `process.env.HOME` (or `USERPROFILE`),
   `SYSTEMROOT`, `TMP`, `TEMP` and a variable set only in the shell that runs Bazel, in every
   inlining mode, **When** built, **Then** no value from the build machine or the action's
   environment appears in the bundle, and changing that shell variable neither changes the outputs
   nor reruns the action.
3. **Given** a `.env` file and a `bunfig.toml` (with a `define`) in the target's
   package and in the workspace root, none of them declared, **When** built, **Then** the outputs
   are unchanged, while each of those files changes the output of an oracle run whose working
   directory is the directory holding it (with `--env=inline` for a `.env`; research E31).
4. **Given** a `tsconfig.json` with `paths` or JSX settings in the workspace root that the target
   does not declare, **When** built, **Then** the outputs are unchanged; **given** the same file
   declared among the target's sources, **Then** it takes effect as in the oracle run.
5. **Given** a source that imports a package the target does not provide and an empty Bun install
   cache, **When** built, **Then** the build fails with Bun's module-not-found error and the cache
   is still empty; **given** `--nosandbox_default_allow_network`, which denies the network to
   actions in Bazel's Linux and macOS sandboxes, and the sandbox strategy named on the command line
   (`linux-sandbox`, `darwin-sandbox`), so that Bazel fails instead of running an action outside
   the sandbox, with only bazel-lib's copy actions (`CopyFile`, `CopyDirectory`,
   `CopyToDirectory`) given `local` (FR-022), **When** every fixture is built, **Then** every build
   passes.
6. **Given** every fixture compared byte for byte with the oracle run, which runs outside Bazel and
   holds no output-base path, and the hermeticity fixtures, which the oracle comparison does not
   cover, built twice in different output bases on the same OS, **When** compared, **Then** the
   outputs are byte-identical and contain no absolute path of the build machine.

---

### User Story 4 - Standalone executables with `--compile` (Priority: P2)

A consumer declares a standalone executable: one entry point, sources and `deps` as for a bundle,
and the bundling options bun.com documents with `--compile`. The executable is built for the Bazel
target platform, for each of the seven platforms the pinned toolchains cover, from the pinned Bun
for that platform, without network. Built for the host platform it runs under `bazel run` and as
`data` of a test.

**Why this priority**: it is a separate output form with its own platform question; bundling
(US1–US3) is useful without it.

**Independent Test**: each attribute value's flag is checked in the build request at analysis
time; two host executables that together set every attribute are compared with the oracle run,
one of them also built on Linux for each of the seven target platforms and compared with the
oracle run given the same target and the same pinned Bun for that platform, each through the
SHA-256 of its bytes (FR-041); on each CI OS the two host executables run and print the expected
output.

**Acceptance Scenarios**:

1. **Given** a target built for the host platform, **When** it is run with `bazel run` and
   arguments, **Then** the program runs with those arguments and exits with its exit code.
2. **Given** a target built with `--platforms` set to each of the seven platforms the pinned
   toolchains cover, **When** built on a Linux host with `--nosandbox_default_allow_network`,
   **Then** each build passes and its output equals the oracle run's for that platform.
3. **Given** a Windows target platform, **When** built, **Then** the output's name ends in `.exe`.
4. **Given** a target platform without a pinned Bun (for example `windows-arm64`), **When** the
   target is analyzed, **Then** analysis fails with an error naming the platform, and no Bun of
   another platform is embedded.
5. **Given** the runtime autoload settings for `.env`, `bunfig.toml`, `tsconfig.json` and
   `package.json` left unset, **When** the host executable runs in a directory holding those files,
   **Then** it behaves as bun.com documents for the defaults; **given** each setting changed,
   **Then** it behaves as documented for the changed value. The settings for `tsconfig.json` and
   `package.json`, which bun.com describes only as "runtime loading" of the file, are checked only
   by the build request and by oracle equality (scenario 2's comparison of the host executable that
   sets them), not by running the executable.
6. **Given** an executable built for the host platform in the `data` of a `bun_test`, **When** the
   test spawns it, **Then** it runs, on Linux, macOS and Windows.
7. **Given** `sourcemap` set to a value other than `none`, or `splitting`, **When** built, **Then**
   the executable is the target's only output and runs without the files Bun writes beside it;
   with a source map its stack traces name the source files, from the map Bun embeds, as bun.com
   documents; `compile:run_test` runs a target built with `splitting` and `sourcemap` `linked` and
   one built with `sourcemap` `inline`, each executable being the target's only output, and
   `external`, which the pinned Bun writes byte-identical to `linked`, is checked in the build
   request and by a canary that runs Bun's own such executable alone (research R10, E37, E57,
   E66).
8. **Given** embedded runtime arguments (`exec_argv`), **When** the executable runs, **Then**
   `process.execArgv` holds them, as bun.com documents; **given** a JIT policy (`jit_policy`),
   **Then** the build request holds its flag and the host executable that sets it equals the oracle
   run's, its only checks, since bun.com documents no way for a program to observe the policy
   (research R10, E50).

---

### User Story 5 - The same on Linux, macOS and Windows (Priority: P2)

A consumer on any of the three operating systems gets stories 1–4 with Bazel's default settings,
including Windows without a runfiles tree and without a sandbox.

**Why this priority**: the ruleset supports the three operating systems (constitution VI); Windows
builds have no sandbox, so hermeticity there rests on the rule alone.

**Independent Test**: CI runs the root tests and `e2e/smoke` on Linux, macOS and Windows, plus the
existing job whose output root path contains a space.

**Acceptance Scenarios**:

1. **Given** each CI OS with Bazel's defaults, **When** the root tests and `e2e/smoke` run,
   **Then** they pass.
2. **Given** the output-root-with-space job, **When** the bundling and compile tests run, **Then**
   they pass.
3. **Given** a target whose command line would exceed Windows' limit of 32,767 characters however
   its arguments are quoted, **When** built on a Windows execution platform, **Then** the build fails
   with an English error naming the limit and the length, where Bun's own run fails too, the limit
   being the operating system's (`CreateProcessW`'s command line, 32,767 characters with its
   terminating null; research R13); when only the arguments' quoting decides, Bun runs and a failure
   names the limit as a possible cause, no quoting rule being relied on (T123); a command line
   within the limit is passed to Bun whole, never truncated. **Given** the same
   target on Linux or macOS, **When** built, **Then** the rule passes the command line whole, as Bun
   accepts it, and the outputs equal the oracle run's.

---

### User Story 6 - Canaries pin each Bun output form the rule relies on (Priority: P2)

Wherever the rule relies on the form of something Bun writes or accepts (an output name it
predicts, the place a file lands, a suffix Bun adds, a flag form), a canary runs the pinned Bun and
asserts that form, so a Bun upgrade that changes it fails a named test instead of a consumer's
build.

**Why this priority**: the toolchain version moves (feature 004); a silent change in Bun's output
forms would break consumers.

**Independent Test**: each canary passes with the pinned Bun and fails in its red mode
(`RULES_BUN_CANARY_RED=1`), naming the reliance it guards.

**Acceptance Scenarios**:

1. **Given** the pinned Bun, **When** the canaries run, **Then** each passes.
2. **Given** a canary's red mode, **When** it runs, **Then** it fails and its message names the
   rule behavior that depends on the form.
3. **Given** the list of reliances in research, **When** compared with the canaries, **Then** every
   reliance has one.

---

### User Story 7 - The consumer module bundles and compiles (Priority: P3)

`e2e/smoke` gains a bundle of a TypeScript entry point that imports an npm package, with a source
map, used by a `bun_test` as `data`, and a standalone executable for the host platform that a test
spawns, declared only through the public API with the dependency versions the ruleset declares.

**Why this priority**: it proves the rules from outside the ruleset; it depends on stories 1–5.

**Independent Test**: `bazel test //...` in `e2e/smoke` passes on Linux, macOS and Windows in CI.
The Registry's platforms run it at publication (`.bcr/presubmit.yml`), after a release and
outside this feature.

**Acceptance Scenarios**:

1. **Given** `e2e/smoke`, **When** `bazel test //...` runs on each CI OS, **Then** the new tests
   pass alongside the existing ones.
2. **Given** `e2e/smoke/bundle/`, the example's package, **When** its `BUILD.bazel` is read,
   **Then** it loads only `@rules_bun//bun:defs.bzl`.

---

### Edge Cases

- Two entry points whose outputs would have the same path (for example `a/index.ts` and
  `b/index.ts` with an entry naming template without `[dir]`): several entry points are given as
  `entry_points`, which gives directory mode, where the build fails with Bun's error (research
  E15).
- A naming template that would put an output outside the target's output directory (a `..` segment,
  an absolute path): analysis fails with an English error naming the attribute. The root is relative
  to the target's package and may hold `..` segments while it stays inside the root of the target's
  repository (the workspace for the main repository, FR-016); an absolute root, or one that leaves
  that repository's root, fails analysis with an English error naming the attribute. A root must also be an ancestor of every entry point, as bun.com describes it ("The
  root directory of the project", by default "the first common ancestor of all entrypoint files"): a
  root that is not, such as a sibling of an entry's directory, fails analysis with an English error
  naming `root`, the root and the first entry point outside it, which `build_test` checks, so the
  rule never relies on where Bun writes the output of an entry point outside the root, which bun.com
  does not document (research R7, E59). In file mode the naming templates and the root fail
  analysis, since the rule passes its own entry naming there (research R5, R7).
- An entry point produced by another rule, or in another package: it is bundled, and in directory
  mode `[dir]` and the root follow the oracle run, where the file sits at its
  workspace-relative path.
- An entry point that is not listed in the target's sources: it is an input all the same.
- Code splitting with a format Bun does not split (`cjs`, `iife`): `splitting` gives directory mode
  (FR-013), and Bun's behavior, error or not, is the target's.
- All packages kept external: the bundle imports packages by name; a `bun_binary` that runs it
  needs those packages in its own `deps`, which the documentation states.
- A package with `os`/`cpu`/`libc` variants: the variant the hub selects for the configuration the
  bundle target is built in is bundled, as for `bun_library`. Unverified: no test of this feature
  covers it, so the documentation does not claim it (constitution II).
- A native addon (`.node`) or WebAssembly file imported by a source: with `target` `bun` or `node`
  in directory mode, Bun copies it as an asset named `<name>-<hash>.<ext>` into the output
  directory like any asset, which the `assets` fixtures check for both targets (research E25, E45);
  in file mode the build fails as FR-005 states; with `target = "browser"` (Bun's default) Bun
  fails the build for a `.node` file, which a failure test pins (research E25).
- A `define` value that is not valid JSON: Bun's behavior, which the oracle and failure tests pin;
  the pinned Bun inlines `not json` as a string and `foo.bar` as an expression, a value that starts
  with JSON (`1 + 2`) as only that leading value, and fails for `{` (research E24, E81; canary
  C-DEFINE).
- A declared inlining value containing quotes, newlines or non-ASCII characters: inlined as the
  oracle run with that value in its environment inlines it.
- A variable declared for inlining that the sources never read: no effect on the bundle.
- The same bundle target built in two configurations (target and exec): separate outputs, each
  built by the Bun of its action's execution platform (FR-001), and both usable.
- Several entry points for `bun_compile` (bun.com's worker example): not expressible; the rule takes
  one `entry_point`, and a label that gives several files fails analysis with an English error
  (FR-030).
- A directory produced by another rule in the `data` of a `bun_binary`, `bun_test` or
  `bun_library` (P4, FR-008): it is copied into the copy tree. A checked-in source directory is not
  supported: bazel.build documents no way for a rule to detect one (research Part 4), so its files
  are passed with `glob(["<dir>/**"])`, as the documentation says.
- A host-compiled executable run under `bazel run` reads `.env` and `bunfig.toml` from its working
  directory by Bun's defaults; the documentation says so and names the settings that turn it off.
- An import in file mode of a CSS file, an asset, a `.wasm` or `.node` file, an `html` file or a
  database with `embed: "true"`: FR-005 states the outcome for each such import and `target`
  value, the declared CSS bundle, the rule's English error or Bun's own, and a `failures` fixture
  checks each.
- An npm package that imports a package it does not declare (a phantom dependency), where the
  target's `deps` do not provide that package: the build fails with Bun's module-not-found error,
  where Bun's own isolated install would resolve it through the fallback
  `node_modules/.bun/node_modules` that bun.com documents (`install.hoist`, default `true`; the
  pinned Bun does, research E54). The rules link only declared dependencies, as `bun_binary` does
  (feature 006, ID-3; research R3, LD-3, E54), and the `failures` fixtures `phantom` (`bun_build`)
  and `cli:phantom` (`bun_compile`, research E60) check it. This
  difference from the oracle run extends LD-3 beyond what the user approved on 2026-11-27 and was
  approved at the plan gate on 2026-11-29 (P3; research Part 4).
- An import of a `.sh` file: bun.com says the `sh` loader is "not available in the bundler or in the
  runtime"; the pinned Bun inlines an empty string for it (research E40). The documentation says
  that such imports are not supported, and no test claims an output for them.
- Files Bun writes beside a compiled executable: they are not outputs and are ignored, as FR-004
  states, and `compile:run_test` runs such executables (US4-7).

## Requirements *(mandatory)*

### Functional Requirements

#### The bundle rule

- **FR-001**: The ruleset MUST provide a public rule `bun_build`, loaded from
  `@rules_bun//bun:defs.bzl`, that runs `bun build` with the Bun of the `BUN_TOOLCHAIN_TYPE`
  toolchain (the execution platform's) in build actions that use `ctx.actions.run` (constitution
  VI); research R1 records its name.
- **FR-002**: The rule MUST take its entry points as `entry_point` (one file; a label that gives
  several files fails Bazel's own analysis check, the attribute taking a single file as the bundler
  attributes of rules_nodejs and rules_esbuild do, research R6) or `entry_points` (one or more;
  labels that give no file fail analysis with an English error naming `entry_points`),
  exactly one of the two, as rules_nodejs's bundler takes them (`entry_points` gives
  directory mode, FR-005; JavaScript or TypeScript files by extension: `.ts`, `.tsx`, `.mts`,
  `.cts`, `.js`, `.jsx`, `.mjs`, `.cjs`; any other extension fails analysis with an English
  error), the files
  they import (sources of any type a Bun loader handles, including `tsconfig.json`), and `deps`
  holding `bun_library` targets and the hub's `:node_modules/<package>` targets, transitively.
- **FR-003**: Bun MUST be able to load only the files the target and its `deps` declare: an import
  of any other file (a sibling, a `../` path, a workspace-root file, a source-tree `node_modules`,
  a hub package not in `deps`) MUST fail the build with Bun's module-not-found error, on every OS,
  sandboxed and with `--spawn_strategy=local`. A file that a declared file names by an absolute
  path, which Bun reads from the host's file system wherever it lies, MUST fail the build with an
  English error naming the target and the file, found among the inputs Bun's metafile lists, with
  `--spawn_strategy=local` and in Bazel's Linux sandbox (research G4, E71, approved 2026-12-01).
  Since Bun does not list the file a `tsconfig.json` or `jsconfig.json` `extends` among its
  inputs, the `extends` of every such file among the declared files and packages, and of each file
  such a chain extends among them, MUST be checked before Bun runs, a value naming a file outside
  them failing the build with an English error naming the target, the configuration file and the
  value (research E73); a configuration file with more than one top-level `extends` key MUST fail
  the build the same way, naming the target and the file, since the pinned Bun applies the first and
  a JSON parser the last (research E78). These configuration files MUST be read as a superset of
  what the pinned Bun could read, so that a difference can only fail a build: their names in any
  case, comments and white space as ECMAScript ends and skips them, keys in double or single quotes
  or bare, decoded as JavaScript strings, any key written with a backslash escape counting as a
  possible `extends`, and every top-level `extends` value found (research E79, E84, E86); where
  `Bun.JSONC.parse` reads a file, the two readings MUST find the same keys and `extends` value, or the
  build MUST fail naming the file. Two reads stay unchecked, because Bun lists neither, and the documentation
  MUST state them: a module whose every `import()` tree shaking removes, and a macro, a function a
  declared source imports with `with { type: "macro" }`, which Bun runs while it bundles, its result
  going into the outputs (research S18, E74): neither its module nor what it reads is checked, so
  the documentation MUST say that a macro must read only declared files and must not put a value of
  the machine that builds into the outputs. The rules do not disable macros, which bun.com documents
  as a bundler feature (S18), so as to run `bun build` as a user would (P3). npm packages
  MUST resolve as the pinned Bun resolves them in the layout `bun_binary` and `bun_test` use
  (features 003 and 006).
- **FR-004**: The target's outputs MUST be the files it declares, by mode (FR-005). In directory
  mode they are one directory, `<name>`, holding every file Bun writes under the target's output
  directory. In file mode they are the files FR-005 lists, which also states how the build fails for
  any other file Bun writes there. For `bun_compile` the output is the executable alone (FR-030);
  the files Bun writes beside it with the options in scope, `<outfile>.map` with a source map and,
  with `splitting` and a source map, a map per chunk (research E22, E56), are not outputs and are
  ignored, as
  bazel.build allows ("They may write other files, but anything not in outputs won't be available to
  consumers", research B3), since the executable runs without them (research R10, E56, E57;
  `compile:run_test` runs such executables); bun.com names `<outfile>.map` only for `--obfuscate`,
  and `--sourcemap=external`, with `--aot`, which are out of scope. A declared output Bun did not
  write MUST fail the build with an English error naming the target and that output: bazel.build
  states that "Actions must create all of their outputs" as the rule's duty (research B3) and
  documents no check that enforces it, so the rule checks it. Outputs MUST lie in the target's
  package, laid out as in the oracle run.
- **FR-005**: As in the bundler rules of rules_nodejs and rules_esbuild (research P1, P5), a target
  is in directory mode when it sets `output_dir = True`, gives `entry_points` or sets `splitting`,
  and otherwise, with one `entry_point`, in file mode (`output_dir = False`, the default). This
  requirement is the one statement of file mode's outputs and of the outcome of each file-mode
  import, which FR-004, FR-012, US2-5, the edge cases and the Key Entities refer to. In file mode it MUST declare its bundle `<name>.js` and, with `sourcemap` `linked` or
  `external`, the map `<name>.js.map`, the names those rules declare, which Bun writes into the
  package's output directory under the rule's own entry naming `<name>.[ext]`, the template holding
  the `[ext]` bun.com requires; that `[ext]` is `js` for the bundle is a form bun.com does not
  document, approved under constitution V at the analysis gate and reinstated, and that Bun names a
  CSS bundle by that template with `[ext]` `css` is a further undocumented form, approved by the
  user at the plan gate (2026-11-29); a canary pins both (research R5; Part 4, D2 (1)). A naming
  template, `root` or a target name holding `[` fails analysis with an English error naming the
  attribute and saying that directory mode accepts it. A target name holding `/`, which bazel.build
  allows (research B24), is accepted: its directories become subdirectories of the package's output
  directory, where the rule declares `<name>.js`, the map and the CSS bundle and Bun writes them
  under the same template (research R5, S1, E64). As those rules declare a CSS file on request
  (`output_css`, research P1, P5), the rule MUST take `output_css` (`bool`, default `False`): in
  file mode `True` declares the CSS bundle `<name>.css` beside the bundle, and in directory mode it
  fails analysis with an English error naming the attribute (research R5, E55). Any other file Bun
  writes into the output directory in file mode, at any depth below it, MUST fail the build with an
  English error naming the target and each such file, so that no file the bundle names is lost:
  bazel.build allows an action to write other files ("They may write other files, but anything not
  in outputs won't be available to consumers", research B3) but does not require that they be
  ignored (research R5, E53; Part 4, G2). For the CSS bundle of a CSS import without `output_css`
  the error names `<name>.css` and says that `output_css = True` declares it; for the files of any
  other import that makes Bun write a second file (a file the `file` loader copies, such as an
  image; a `.wasm` asset; a `.node` asset or an `html` import's `<name>.html` and
  `page-<hash>.js`, with `target` `bun` or `node`; a database with `embed: "true"`, with
  `target = "bun"`) it says that such imports need directory mode (research R5, E53, E58). With
  `target` `browser` or unset (Bun's default is `browser`) an `html` import fails with Bun's own
  error before Bun writes a file, and so do a `.node` import with `target = "browser"` and a database
  with `embed: "true"` with `target` `browser` or `node` (research E25, E41, E58). A `failures`
  fixture checks each of these imports with each `target` value named here. A file-mode target without a map file or CSS bundle provides its bundle as a single
  file that the `entry_point` attribute of `bun_binary` accepts as that attribute stands (exactly
  one file with an extension of FR-002), with no change to `bun_binary` (research R5); with a map or
  CSS bundle it provides all its files, as those rules do. A target in directory mode declares one
  directory holding every file Bun writes, accepts several entry points, `splitting`, the naming
  templates, `root` and every `sourcemap` value, and provides no single bundle file.
- **FR-006**: The paths Bun writes into the outputs (comments, source-map `sources`) MUST be those
  the oracle run writes (P1), so they contain no absolute path and no path of Bazel's internal
  layout that the oracle run does not have.
- **FR-007**: Two builds of the same target from the same inputs, in different output bases on the
  same OS, MUST produce byte-identical outputs; what a macro computes is the target's own code's
  (FR-003).
- **FR-008**: `bun_binary`, `bun_test` and `bun_library` MUST accept a directory produced by a rule
  (`ctx.actions.declare_directory`) in `data` (directly or through `deps`), copying it into the
  target's copy tree beside the other data, so a bundle target whose outputs are a directory can be
  used there. This replaces feature 002's G12 decision for produced directories. The same holds for
  the inputs of `bun_build` and `bun_compile`: a directory a rule produced among them (in `srcs`, or
  in a `bun_library` dep's `data`) MUST be copied into the private copy Bun reads, at its
  workspace-relative path. A checked-in source directory is not supported by any of these rules:
  bazel.build documents no way for a rule to detect one (research B17; Part 4, eighth analysis,
  finding C1), so its files are passed with `glob(["<dir>/**"])`, and the rules' documentation
  MUST say so. This is the only change to the behavior of existing rules (P4): as an entry point, a
  test file, a preload or a source (`srcs` of `bun_binary`, `bun_test` or `bun_library`, the last
  also when a `bun_build` or `bun_compile` has it in `deps`), a produced directory still fails
  analysis with an English error naming the target, the attribute and the directory.

#### Bundling options

- **FR-010**: The rule MUST expose, each as an attribute that is passed to Bun only when set (P2):
  `target` (`browser`, `bun`, `node`) and `format` (`esm`, `cjs`, `iife`).
  These two, `sourcemap` (FR-012) and `packages` (FR-014), whose values bun.com documents as a
  closed set, MUST accept only those values and `""` (unset), declared as the attribute's allowed
  values, as rules_nodejs's and rules_esbuild's bundlers declare `format` and `sourcemap`, so that
  Bazel rejects any other value with its own error naming the target, the attribute, the allowed
  values and the value when it loads the `BUILD` file, before analysis (research R6, S1, P1, P5,
  B30, E69).
- **FR-011**: The rule MUST expose full minification and each of whitespace, syntax and identifier
  minification.
- **FR-012**: The rule MUST expose `sourcemap` with the values `none`, `linked`, `external` and
  `inline`, each accepted in both modes, and no other (FR-010). Every map file Bun writes is an
  output: in directory mode in the output directory (FR-004), in file mode as FR-005 declares it.
  bun.com documents a map file "alongside each `*.js` bundle" and says of `linked` "Requires
  `--outdir` to be set", which the rule meets in both modes (research S1, E49, E52). How file mode
  writes its bundle, map and CSS bundle is research Part 4's G2, which records its history.
- **FR-013**: The rule MUST expose code splitting, which gives directory mode (FR-005), as in
  rules_nodejs's bundler; every chunk is in the output directory (FR-004).
- **FR-014**: The rule MUST expose external import patterns (with `*`) and keeping all packages
  external (`packages`, `external` or `bundle`, and no other value, FR-010).
- **FR-015**: The rule MUST expose `define` (identifier to value, the value as Bun parses it) and
  loader mappings (file extension to a loader). A loader value that bun.com documents as unavailable
  in the bundler MUST fail analysis with an English error naming `loader`, the value and the page:
  `dataurl`, `binary`, `base64`, `copy` and `empty` (bun.com/docs/bundler/esbuild: "The esbuild
  loaders `dataurl`, `binary`, `base64`, `copy`, and `empty` are not implemented") and `sh`
  (bun.com/docs/bundler/loaders: "not available in the bundler or in the runtime"); the pinned Bun
  accepts `dataurl`, `base64` and `sh` without a message (research S8, S11, E40). Each other loader
  that bun.com/docs/bundler/loaders documents is tested in the usage that page documents for it
  (its default extension, or the `type` import attribute, and the target it requires), with the
  outcome the rule gives: inlined, written into the output directory in directory mode,
  embedded by `bun_compile`, or, for an undocumented usage, the failure the rule reports (research
  R6, E28, E41). The further extensions that page lists among the file types the bundler supports by
  default, `.json5`, `.md` and `.markdown`, for which it has no section, are tested by default
  extension in `bun_build` and in `bun_compile`: inlined, the `.json5` as an object and the others
  as a string of HTML (research R6, E43). The mapping of another extension is claimed only for the
  loaders where the pinned Bun applies it as documented, not for `jsonc` or `sqlite`, nor for the
  undocumented loader names of `.json5` and `.md` (research R6, E28, E41, E43). `bun_compile`'s
  `loader` (FR-031) fails analysis for the same six values. The command line MUST NOT
  depend on the order in which the `BUILD` file lists the entries.
- **FR-016**: The rule MUST expose the entry, chunk and asset naming templates and the root that
  `[dir]` is relative to, for directory mode (FR-005). A template that would place an output outside
  the target's output directory (absolute, or holding a `..` segment) MUST fail analysis with an
  English error naming the attribute, and so MUST a root that is absolute or leaves the root of the
  target's repository (the workspace for the main repository), which would put the names of the
  directories above that root, such as a repository's canonical name, into the outputs' paths.
  Absolute means absolute on some execution platform, so as not to be portable: starting with `/`
  or `\`, or with an ASCII letter and `:` (a Windows drive), on every execution platform; any
  other `:` leaves a value relative. A
  root inside the target's repository that is not an ancestor of every entry point MUST fail
  analysis with an
  English error naming `root`, the root and the first entry point outside it: bun.com documents the
  root as "The root directory of the project", by default "the first common ancestor of all
  entrypoint files", and not where Bun writes the output of an entry point outside it, so the rule
  does not rely on that placement (research S1, R7, E59).
- **FR-017**: The rule MUST expose the public path.
- **FR-018**: The rule MUST expose environment-variable inlining with the values the target
  declares (name to literal value) and Bun's inlining modes (all declared variables, those with a
  prefix, none). A value MUST come only from the target: no variable of the shell or machine that
  runs Bazel MAY reach the bundle in any mode, on any OS, including the variables Bazel or the OS
  puts in an action's environment (for example `PATH`, `SYSTEMROOT`, `TMP`), apart from what a
  macro, the target's own code run while Bun bundles, puts there (FR-003). Changing a declared
  value that the mode (`env_mode`) selects MUST change the action's cache key; changing anything
  else in the invoking environment MUST NOT.
- **FR-019**: Options of `bun build` other than those in FR-010 to FR-018 and FR-031 MUST NOT be
  accepted in this feature (no free-form argument list), because an unlisted option can write an
  output or read an input the rule does not declare. The documentation MUST name the rule-owned
  options the rule always passes (P2).

#### Hermeticity and network

- **FR-020**: A `bunfig.toml` or `.env` file that the target does not declare, in the target's
  package, an ancestor directory or the workspace root, MUST NOT change the outputs. A declared one
  MUST NOT change them either: the rule passes its own `--config=<rule bunfig>` and `--no-env-file`,
  so Bun reads neither file, unlike a declared `tsconfig.json` or `package.json` (FR-021).
- **FR-021**: A `tsconfig.json` or `package.json` that the target does not declare, in an ancestor
  directory or the workspace root, MUST NOT change the outputs; a declared one MUST take effect as
  in the oracle run. If research finds no documented way to make Bun ignore an undeclared ancestor
  file when the action runs unsandboxed, work MUST stop and the gap MUST be reported at the plan
  gate (constitution V).
- **FR-022**: No action of the rules in this feature MAY need network access: Bun MUST NOT install
  packages and MUST NOT download an executable. Every test of this feature MUST pass on Linux and
  macOS with `--nosandbox_default_allow_network` (research B7), the flag that bazel-contrib's
  bazelrc-preset.bzl sets in this repository's `tools/preset.bazelrc`, which it generates, for every
  build of the root module (research P13), as the presets of rules_js and rules_ts set it (research
  P9); the actions carry no execution requirement for network of their own (research
  R14). The flag takes effect only in Bazel's Linux and macOS sandboxes (research B4, B21), and
  where they cannot run Bazel falls back to another strategy without failing (research B4), so the
  run that shows FR-022 MUST name the sandbox strategy, `--spawn_strategy=linux-sandbox` on Linux
  and `--spawn_strategy=darwin-sandbox` on macOS, in the root module and in `e2e/smoke`, so that
  Bazel fails at the start where that sandbox is not supported and fails any action it cannot run
  there (research B4, R14). On a Linux host whose unprivileged user namespaces are restricted, as
  Ubuntu's AppArmor restricts them on the GitHub-hosted Ubuntu runner, so that Bazel's Linux sandbox
  cannot run there (research E47, U1), the run first gives Bazel's `linux-sandbox` binary the
  AppArmor profile Ubuntu documents for such an application (research R14, U1–U3; gate item G3, approved at the plan gate on 2026-11-29).
  The run takes out of that strategy only bazel-lib's copy actions
  (`CopyFile`, `CopyDirectory`, `CopyToDirectory`), which declare `no-sandbox` and are not actions
  of this feature, by naming `local` for their mnemonics (research B7, B22, E46). On Windows no
  Bazel sandbox applies the flag: there FR-022 rests on the rules' own checks (Bun's install cache
  stays empty, the base executable is an input), network denial is unverified, and the
  documentation does not claim that the actions were denied the network (constitution II).

#### Standalone executables

- **FR-030**: The ruleset MUST provide a public executable rule `bun_compile` (named in research
  R1), loaded from `@rules_bun//bun:defs.bzl`, that runs `bun build --compile` in a build action
  with the execution platform's Bun and produces one executable as its executable output and only
  output (research R10), so `bazel run` runs it when it is built for the host platform. It MUST
  take exactly one entry point (one file with an extension of FR-002; a label that gives several
  files MUST fail analysis with an English error), and sources and `deps` as FR-002 and FR-003
  state. Several entry points, which
  bun.com documents with `--compile` for workers without saying which one runs, are out of scope
  (research Part 4, analysis gate, D2).
- **FR-031**: It MUST accept the bundling options of FR-010 to FR-018 that bun.com documents with
  `--compile` (research R10, S2: full and per-kind minification, `sourcemap`, `define`, `loader`,
  `asset_naming` and `splitting`, each shaped as on `bun_build`, `sourcemap` with the values
  FR-010 allows), the runtime autoload settings for
  `.env`, `bunfig.toml`, `tsconfig.json` and `package.json`, each defaulting to Bun's documented
  default and passed only through the flags bun.com documents, and two runtime options that bun.com
  documents with `--compile` and the pinned Bun applies: embedded runtime arguments (`exec_argv`,
  `--compile-exec-argv`, "available at runtime in `process.execArgv`") and the JIT policy
  (`jit_policy`, `--compile-jit-policy`; research R10, S2, E50). The `tsconfig.json` and
  `package.json` settings and the JIT policy are checked only by the build request and by oracle
  equality, since no test observes their effect at run time, and the documentation MUST describe
  them only as the flag each passes, with no claim about that effect (constitution II).
- **FR-032**: The executable's platform MUST be the Bazel target platform. Its base executable MUST
  be the pinned Bun for the target platform, from the `BUN_TARGET_TOOLCHAIN_TYPE` toolchain
  resolved for that platform, for each of the seven platforms of the pinned toolchains. Analysis
  for a target platform with no such toolchain MUST fail with an error naming the platform.
- **FR-033**: Bun MUST NOT download a base executable, for the host platform or any other. If
  research finds no documented way to give `bun build --compile` the base executable, work MUST
  stop and the gap MUST be reported at the plan gate (constitution V), not worked around.
- **FR-034**: An executable for a Windows target platform MUST have a name ending in `.exe`.
- **FR-035**: The `--windows-*` metadata options, `--bytecode` (and `--bytecode-order`, which needs
  it), embedding with `--asset`, and `--trim` and `--disallow-code-generation-from-strings`, which
  bun.com documents with `--compile` but the pinned Bun neither lists nor applies (research R10,
  E50), are out of scope; the documentation MUST say so.

#### Tests

- **FR-040**: Every behavior MUST be added test-first: the test is recorded failing for the
  expected reason before the implementation (the feature's `tdd-log.md`). The exceptions, recorded
  in research R15, are exactly the checks whose behavior already exists before their test can first
  run; each first run is recorded as green with its reason: (1) the two-output-base build of the
  hermeticity workspace (FR-007, SC-003) and its rebuild after `bazel clean` with a disk cache
  (SC-003), which can first run only once that workspace's targets build, which needs the options of
  US2, when the private copy and the action of US1 already give the behavior;
  (2) the oracle comparison of the 30,000- and 33,000-character `define` values on Linux and macOS
  (US5-3), which needs the `define` option of US2, when the driver of US1 already passes Bun's
  command line whole; (3) the check that a build importing a package the target does not provide
  prints no install-cache error beside Bun's module-not-found error (US3-5), which holds before the
  cache check exists because `bun build` does not install (research E12), while the cache check
  itself is recorded failing first in a driver test. (A fourth exception, for the `block-network`
  checks of SC-004, is withdrawn with those checks, research R14.) Checks the driver makes
  only on a Windows execution platform take the platform as a parameter, so they are recorded
  failing and then passing on Linux, and the Windows CI run confirms them.
- **FR-041**: Oracle tests MUST compare the outputs of every fixture of US1, US2 and US4 with the
  oracle run (P1): each declared file by bytes (a compiled executable through the SHA-256 of its
  bytes, which a build action writes, so that the test takes no executable as data; plan.md's CI
  disk budget), and in directory mode the directory's file set too
  (files the oracle run writes beyond a target's declared outputs, such as `<outfile>.map` beside an
  executable, are not compared, FR-004), for every documented value of every option in FR-010 to
  FR-018 and every one of the seven compile platforms. Since every compiled executable embeds the
  Bun runtime, `bun_compile` has two host fixtures that together set every attribute of FR-031, one
  of them also built for the seven platforms, and the flag each attribute value gives is checked in
  the build request at analysis time; `bun_build`'s fixtures show the bundling of the flags the two
  rules share (plan.md's CI disk budget; research R15, Part 6, "Compile test redesign (disk)"). The
  oracle run MUST use the pinned Bun from the registered toolchain and install packages without
  network (fixture archives or a loopback registry started inside the test, as feature 003's tests
  do). A difference MUST fail the test unless research lists it (P3).
- **FR-042**: A canary with a red mode (`RULES_BUN_CANARY_RED=1`) MUST pin each form of Bun's
  output or command line the rules rely on: at least every output location the rules predict at
  analysis time (the file-mode bundle, map and CSS bundle that the rule's entry naming
  `<name>.[ext]` gives, research Part 4, D2 (1); the `.exe` suffix), that a compiled executable runs
  without the files Bun writes beside it (with
  `splitting`, with `sourcemap`), and every flag form passed whose spelling bun.com and `--help`
  give differently (for example `--define`) or whose splitting the rule relies on
  (`--compile-exec-argv`). Each canary MUST fail in its red mode, naming the reliance.
- **FR-043**: The hermeticity tests of US3 MUST record the red state of each fixture (the oracle run
  or the rule without the protection changes its output) before the green state.
- **FR-044**: `e2e/smoke` MUST gain the example of US7 and keep consuming the ruleset with exactly
  the dependency versions it declares (constitution IV).
- **FR-045**: CI MUST run the tests of this feature on Linux, macOS and Windows, and the
  output-root-with-space job.

#### Public API and documentation

- **FR-050**: Changes to the public API MUST be additions only: existing symbols, attributes,
  defaults and generated targets keep their meaning, and the tests of features 001–007 pass
  unchanged except where FR-008 turns their directory-in-`data` analysis error into a passing case.
  Their test-support files (`BUILD` files and their comments, harnesses such as
  `bun/tests/integration/support/inner.ts`, generators such as
  `bun/tests/npm/registry/write_lockfiles.ts`) MAY gain additions, including backward-compatible
  changes to existing lines (an optional field or parameter whose absence keeps the existing
  behavior), as long as no existing assertion changes.
- **FR-051**: The documentation of each new rule MUST describe every attribute with Bun's default,
  the outputs and where they land, the rule-owned options (P2), the listed differences (P3), the
  limits, and the platforms its tests ran on (constitution II); `bun/defs.bzl` MUST show an example.
- **FR-052**: Every diagnostic the rules print MUST be English.

### Key Entities

- **Bundle target**: a `bun_build` target; its entry points, declared files, `deps`, options and
  inlining values determine its outputs and nothing else does.
- **Output set**: the files a target declares, named after it: in file mode those FR-005 lists; in
  directory mode the directory `<name>` holding every file Bun writes (bundles, chunks, CSS bundles,
  assets, source maps); for `bun_compile` the executable (FR-004).
- **Executable target**: a `bun_compile` target; built from one entry point for one Bazel target
  platform, embedding the pinned Bun of that platform.
- **Oracle run**: the pinned Bun's own `bun build` on the same files, options and packages, outside
  Bazel, defined in P1.
- **Canary**: a test pinning one Bun form the rules rely on, with a red mode that makes it fail.
- **Listed difference**: a difference from the oracle run that research records with its cause and
  the user approved (P3).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A consumer that already uses the `npm` extension bundles an entry point with one
  `load` statement and one rule declaration, with no change to `MODULE.bazel`.
- **SC-002**: For every documented value of every option in FR-010 to FR-018, and for each of the
  seven compile platforms, the oracle comparison reports 0 differences beyond the listed ones, on
  each CI OS where the fixture runs, and each `bun_compile` attribute value's build request holds
  exactly the flag that value gives (FR-041).
- **SC-003**: Every fixture's outputs equal the oracle run's byte for byte (an executable through
  the SHA-256 of its bytes, FR-041); the oracle run happens
  outside Bazel and holds no output-base path, so an output that depended on the output base would
  differ from it. The hermeticity fixtures, which the oracle comparison does not cover, give
  byte-identical outputs when built in two different output bases. A rebuild of the hermeticity
  fixtures, which carry no `no-cache` tag, after `bazel clean` with a disk cache runs 0 bundling or
  compile actions; the `compile` fixture `hello`, tagged `no-cache` so that its cross-compiled
  executables stay out of the disk cache (plan.md's CI disk budget), is rebuilt.
- **SC-004**: With `--nosandbox_default_allow_network`, the sandbox strategy named (`linux-sandbox`
  on Linux, `darwin-sandbox` on macOS) and only bazel-lib's copy actions (`CopyFile`,
  `CopyDirectory`, `CopyToDirectory`) given `local` (FR-022), 100% of this feature's tests pass
  on Linux and macOS, in the root module and in `e2e/smoke`; on every OS the Bun install cache that
  the tests point Bun at is empty after the build. The Bazel-in-Bazel tests carry `requires-network`
  for the inner Bazel's own fetch, as the existing ones do, which gives them the network on macOS;
  on Linux, `.bazelrc`'s `block-network` for every test takes precedence in the Linux sandbox, so
  their inner builds are offline there. The actions that show FR-022 are those of the fixture
  targets the outer Bazel builds (research R14).
- **SC-005**: Undeclared files, undeclared configuration files and the invoking environment change
  0 output bytes in the US3 fixtures, sandboxed and unsandboxed, on Linux, macOS and Windows.
- **SC-006**: 100% of the canaries pass with the pinned Bun and 100% fail in their red mode,
  each naming its reliance.
- **SC-007**: `e2e/smoke` passes `bazel test //...` on Linux, macOS and Windows in CI; the host
  executable prints its expected output on each.
- **SC-008**: Every public symbol and attribute that exists on `main` before this feature exists
  after it with the same default, and the tests of features 001–007 pass.

## Assumptions

- The toolchain version is the one the ruleset pins (Bun 1.4.4); registering the toolchain stays
  the consumer's job.
- The options the user listed are the scope. Other documented `bun build` options (`--watch`,
  `--app`, `--no-bundle`, `--metafile` as an option of the target (the rule passes its own to
  check what Bun read, FR-003), `--banner`, `--footer`, `--drop`, `--conditions`,
  `--keep-names`, `--css-chunking`, `--check`, the JSX and React options, `--bytecode`,
  `--bytecode-order`, `--asset`, the `--windows-*` metadata, and `--trim`,
  `--disallow-code-generation-from-strings` and `bun compile` (`--aot`), which bun.com documents
  for Bun 1.4.5 and the pinned 1.4.4 does not list, research E50) are out of scope and not accepted
  (FR-019, FR-035); a later feature can add any that writes only declared outputs.
- HTML entry points are out of scope (FR-002); CSS imported from JavaScript is in scope for
  `bun_build` in directory mode and, with `output_css`, in file mode (FR-005). For `bun_compile`
  bun.com says nothing about a CSS import, so the documentation claims nothing (research Part 4, D2
  (4), withdrawn).
- JSX settings come from a declared `tsconfig.json`, as bun.com says JSX is configured; the
  `react` package comes from the hub as in feature 003.
- `--compile` targets are the seven pinned platforms; `windows-arm64` is not pinned and is out of
  scope. `bun_compile` takes one entry point; several (workers) are out of scope. Code signing of
  macOS executables for distribution is the consumer's step, as bun.com documents it; tests run the
  host executable unsigned beyond what Bun itself does.
- Values for inlining are literal strings; Make-variable expansion and build stamping are out of
  scope.
- The rule's shape follows bazelbuild and bazel-contrib rulesets; a pattern from another ruleset
  (for example aspect-build/rules_esbuild) needs the user's approval, recorded in research
  (constitution V).
- The root module's tests may fetch fixture packages only through `npm.replace_package` archives
  checked into the repository; `e2e/smoke` may fetch packages from the public npm registry at fetch
  time, as today. No build action fetches anything.
