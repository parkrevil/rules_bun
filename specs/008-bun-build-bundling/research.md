# Research: Bundling with `bun build`

**Feature**: `008-bun-build-bundling` | **Date**: 2026-11-27 | **Plan**: [plan.md](plan.md)

Part 1 records the sources read (constitution V), Part 2 what the pinned Bun 1.4.4 does when run
(experiments, Linux x64, the toolchain's own binaries from `bun/private/versions.bzl`; E30, E34–E36,
E46, E51, E55, E68 and E69 run the pinned Bazel 9.2.0; E47 reads a CI run), Part 3 the decisions, Part 4
the items that only the user can settle, at the plan gate and at the analysis gate, Part 5 the
reliances that canaries pin, Part 6 corrections to the spec, the redesign after the convention audit
of 2026-11-29, the rounds of its review, the twelfth to fifteenth analyses, the compile test
redesign of 2026-11-30, the sixteenth to eighteenth analyses and the eighteenth's follow-up.

## Part 1: Sources (read 2026-11-27)

Every bun.com page carries the banner "Install Bun v1.4.5"; the docs describe 1.4.5, the toolchain
is pinned at 1.4.4, so every form the rules depend on is also pinned against 1.4.4 by a canary
(Part 5).

### bun.com

| ID | URL | What it settles |
|---|---|---|
| S1 | https://bun.com/docs/bundler | CLI table and examples of every option in scope: `--target` ("One of `browser`, `bun`, or `node`", default `browser`; a Bun shebang makes the default `bun`), `--format` (`esm`; `cjs`, `iife` "experimental"), `--minify`, `--minify-whitespace`, `--minify-identifiers`, `--minify-syntax`, `--sourcemap` ("One of `linked`, `inline`, `external`, or `none`"), `--splitting`, `--external` (`--external '*'`), `--packages` (`external`/`bundle`), `--define` (example `--define STRING='"value"' --define nested.boolean=true`: `KEY=VALUE`), `--loader` (example `--loader .png:dataurl --loader .txt:file`), `--entry-naming`, `--chunk-naming`, `--asset-naming`, `--public-path`, `--env` (`--env inline`, `--env ACME_PUBLIC_*`, default `disable`), `--root`, `--outdir`, `--outfile`, `--compile`, `--compile-executable-path` ("Path to a Bun executable to use for cross-compilation instead of downloading"). Naming tokens: `[dir]` "The relative path from the project root to the parent directory of the source file", `[name]`, `[ext]` "The extension of the generated bundle", `[hash]` "A hash of the bundle contents". Root: "If unspecified, Bun uses the first common ancestor of all entrypoint files as the root." Sourcemap modes: `linked` writes `*.js.map` and a `//# sourceMappingURL` comment ("Requires `--outdir`"); `external` writes `*.js.map` and `//# debugId=`; `inline` appends a base64 data URL. Env: "Internally, this option uses `define` to inject environment variables into the bundle; `env` is a shorthand for specifying which ones"; `inline` converts "`process.env.FOO` references to string literals". JSX: "JSX configuration is handled via bunfig.toml or tsconfig.json". Silent on: symlinks, determinism, how `tsconfig.json`/`package.json` are found, whether `bun build` loads `.env`. Re-read 2026-11-29 (convention audit, Part 6): the CLI table's "Output & File Handling" lists `--outfile`, "Write output to a specific file", with no condition on `--compile`; `linked`: "A separate `*.js.map` file is created alongside each `*.js` bundle using a `//# sourceMappingURL` comment to link the two. Requires `--outdir` to be set."; `external`: "A separate `*.js.map` file is created alongside each `*.js` bundle without inserting a `//# sourceMappingURL` comment."; "The associated `*.js.map` sourcemap is a JSON file containing an equivalent `debugId` property." The page names `<outfile>.map` only for `--aot` with `--obfuscate`. Silent on `linked` and `external` with `--outfile` (E38; Part 4, G2). Re-read 2026-11-29 (review of the redesign, Part 6; https://bun.com/docs/cli/build redirects here): `--outdir`, "Output directory (used when building multiple entry points)"; section "Assets", "The bundler copies the referenced file as-is into `outdir` and resolves the import as a path to the file"; the loader table, `.css` "CSS files are bundled together into a single `.css` file in the output directory" and `.node` `.wasm` "the bundler treats them as assets". No text says what `--outfile` does when the build has a second output file, a CSS bundle or an asset (E38, E39; Part 4, D4). Re-read 2026-11-29 (third round of the review of the redesign, Part 6): the `sourcemap` table gives `external` as "A separate `*.js.map` file is created alongside each `*.js` bundle without inserting a `//# sourceMappingURL` comment", with no condition on `--outdir`, and only `linked` as "Requires `--outdir` to be set"; section "naming": "The `naming` field customizes the names and locations of the generated files. It accepts a template string. Bun uses the template for all bundles that correspond to entrypoints and replaces the following tokens with their values", the tokens `[name]`, `[ext]`, `[hash]` (and `[hash9]` to `[hash13]`) and `[dir]`; one entry point `./index.tsx` built with `--outdir ./out` gives `out/index.js` ("By default, the names of the generated bundles are based on the name of the associated entrypoint"), and the token table's row for `./index.tsx` has `[name]` `index` and `[ext]` `js`. Used by R5 (E48, E49; Part 4, G2). Re-read 2026-11-29 (fourth round of the review, Part 6): of a `naming` string, "When you provide a string for the `naming` field, Bun uses it only for bundles that correspond to entrypoints. The names of chunks and copied assets are not affected."; the token table gives `[ext]` as `js` for `./index.tsx` and `./nested/entry.ts` and has no row for another entry extension, a `format`, a `target` or a CSS bundle; `--obfuscate`, "With `--aot`: strip function names and source locations from the executable and write them to `<outfile>.map`", and `--sourcemap`, "With `--aot`, only `external` has an effect. It does what `--obfuscate` does", the only text on the page that names a file written beside an executable. Used by R5 (D2 (1), Part 4) and R10 (E52, E53, E56). Re-read 2026-11-29 (thirteenth analysis, finding K1, Part 6; the Markdown form https://bun.com/docs/bundler.md): section "root", "The root directory of the project.", with `bun build ./pages/a.tsx ./pages/b.tsx --outdir ./out --root .`; "If unspecified, Bun uses the first common ancestor of all entrypoint files as the root"; "The `pages` directory is the first common ancestor of the entrypoint files, so Bun treats it as the project root"; with `--root .` the bundles are `out/pages/index.js` and `out/pages/settings.js`; the CLI table's "Bundling Options", `--root`, "Root directory used when bundling multiple entry points"; section "files", "When all entrypoints are in the `files` map, Bun uses the current working directory as the root". In every example the root is an ancestor of the entry points; no text says where Bun writes the output of an entry point outside the root (E59). Used by R7. Re-read 2026-11-29 (fourteenth analysis, finding U1; the Markdown form): section "naming", "Customizes the generated file names. Defaults to `[dir]/[name].[ext]`."; "The `naming` field customizes the names and locations of the generated files"; `bun build ./index.tsx --outdir ./out --entry-naming 'files/[dir]/[name]-[hash].[ext]'`, which "would result in" `out/files/index-a1b2c3d4.js`: a `/` in the entry template places the bundle in a subdirectory of `--outdir`. Used by R5 (E64). Re-read 2026-11-30 (eighteenth analysis follow-up, Part 6; the Markdown form): the CLI table gives `--target` "Intended execution environment for the bundle. One of `browser`, `bun`, or `node`" (default `browser`), `--format` "Module format of the output bundle. One of `esm`, `cjs`, or `iife`" (default `esm`), `--sourcemap` "Generate source maps. One of `linked`, `inline`, `external`, or `none`" (default `none`) and `--packages` "How to treat dependencies: `external` or `bundle`" (default `bundle`), each a closed set, and `--env` "To inline variables matching a prefix, use a glob like `FOO_PUBLIC_*`" (default `disable`), an open one. Used by R6 (E16, E69). Re-read 2026-12-02 (fifth re-run of the final review, T096; the Markdown form): section `format`, "When you choose `"cjs"`, the default target changes from `"browser"` (esm) to `"node"` (cjs)"; section `target`, "If any entrypoint contains a Bun shebang (`#!/usr/bin/env bun`), the bundler defaults to `target: "bun"` instead of `"browser"`". The pinned Bun applies the second, also over an explicit `--target`, and not the first (E76); the `target` doc states what the pinned Bun does. |
| S2 | https://bun.com/docs/compiler/executables (https://bun.com/docs/bundler/executables: HTTP 404) | `bun build ./cli.ts --compile --outfile mycli`; cross-compile `--target` table (`bun-linux-x64`, `bun-linux-arm64`, `bun-windows-x64`, `bun-windows-arm64`, `bun-darwin-x64`, `bun-darwin-arm64`, `bun-linux-x64-musl`, `bun-linux-arm64-musl`); "if no .exe extension is provided, Bun adds it automatically for Windows executables"; runtime autoload: `.env` and `bunfig.toml` on, `tsconfig.json` and `package.json` off, flags `--no-compile-autoload-dotenv`, `--no-compile-autoload-bunfig`, `--compile-autoload-tsconfig`, `--compile-autoload-package-json`; `--windows-*` "you can't use these flags when cross-compiling" except `hideConsole`; macOS `codesign` as a user step; options shown with `--compile`: `--minify`, `--sourcemap`, `--bytecode`, `--define`, `--splitting` ("Use `--compile` with `--splitting` to create an executable that loads code-split chunks at runtime"), `--target`. Several entry points only for workers: "When you add multiple entrypoints to a standalone executable, Bun bundles each one separately into the executable" (`bun build --compile ./index.ts ./my-worker.ts --outfile myapp`). Silent on how another platform's executable is obtained, on network, on which of several entry points runs, and on a `.map` file beside the executable. Re-read 2026-11-29 (fifth analysis, finding U3; bun.com/docs/bundler/executables still HTTP 404): "To codesign a standalone executable on macOS (which fixes Gatekeeper warnings), use the `codesign` command"; "Codesign support requires Bun v1.2.4 or newer". Silent on whether `--compile` signs the executable itself. Re-read 2026-11-29 (eleventh analysis, finding G2): section "Embed assets & files", "Standalone executables can embed files directly into the binary", with "Use the `with { type: "file" }` import attribute to embed a file" and the steps "Embeds the data into the executable" and "Replaces the import with an internal path (prefixed with `/$bunfs/`)" (the `file` loader, which S8 makes the default of a `.png`); section "Full-stack executables", "Bun bundles the frontend assets (JavaScript, CSS, and so on) and embeds them into the executable", for an HTML entry; "The `--sourcemap` argument embeds a sourcemap compressed with zstd". Silent on a CSS file imported from JavaScript and on whether any file is written beside the executable (Part 4, D2 (4)). Re-read 2026-11-29 (convention audit, Part 6): the page is titled "Single-file executable"; its section "Code splitting": "Standalone executables support code splitting. Use `--compile` with `--splitting` to create an executable that loads code-split chunks at runtime."; "The `--sourcemap` argument embeds a sourcemap compressed with zstd, so that errors & stacktraces point to their original locations instead of the transpiled location. Bun decompresses & resolves the sourcemap automatically when an error occurs." No text says that `--compile` without `--aot` writes a `.map` file (E22, E37). Re-read 2026-11-29 (review of the redesign, Part 6): section "SQLite", "You can use `bun:sqlite` imports with `bun build --compile`. By default, Bun resolves the database relative to the current working directory of the process"; section "Embed SQLite databases", "To embed a SQLite database into the compiled executable, set `type: "sqlite"` in the import attribute and the `embed` attribute to `"true"`" (E41). Re-read 2026-11-29 (second round of the review of the redesign, Part 6), the options the page shows with `--compile` beyond those above: section "Embed assets & files", "Bun renames imported assets according to `--asset-naming` (default `[name]-[hash].[ext]`)", and section "Content hash", "By default, Bun appends a content hash to the name of each embedded file", "To keep the original name instead, configure asset naming", with `bun build --compile --asset-naming="[name].[ext]" ./index.ts`; section "Embed text as a string", "Use the `text` loader when you want the contents of a file as a string. `.txt` files use it by default. For other extensions, add `with { type: "text" }` or pass `--loader .md:text`"; section "Minification", a `Bun.build` call with `compile` and "granular control", `minify: { whitespace: true, syntax: true, identifiers: true }`, the JavaScript API's form of S1's `--minify-whitespace`, `--minify-syntax` and `--minify-identifiers`. Used by R10 (E44). Re-read 2026-11-29 (third round of the review, Part 6): section "Embedding runtime arguments", "**`--compile-exec-argv="args"`** - Embed runtime arguments, available at runtime in `process.execArgv`", with `bun build --compile --compile-exec-argv="--smol --user-agent=MyBot" ./app.ts --outfile myapp` and "`console.log(process.execArgv); // ["--smol", "--user-agent=MyBot"]`", and `execArgv?: string[]; // Runtime arguments (process.execArgv)` in the API reference; section "JIT policy", under "Deploying to production": "`--compile-jit-policy <n>` (`compile: { jitPolicy: n }` in `Bun.build`) starts the executable with JavaScriptCore's tier-up thresholds multiplied by `n`, so startup code stays in the interpreter longer. The default, `1`, is the normal JIT policy. The scale stays in effect until the program calls `Bun.unsafe.setJITPolicy(1)`", and `jitPolicy?: number; // JIT tier-up threshold scale at startup (default: 1 = normal)`. The page also shows `--disallow-code-generation-from-strings` (section "Turn off `eval` and `new Function`"), `--trim` ("`--trim` is experimental", section "Smaller executables") and `bun compile`, "short for `bun build --compile --aot`" ("Ahead-of-time compilation is experimental"). Used by R10 (E50). Re-read 2026-11-29 (thirteenth analysis, finding I1, Part 6; the Markdown form https://bun.com/docs/compiler/executables.md): section "Embed assets & files", `// After compilation: "/$bunfs/root/icon-a1b2c3d4.png" (internal path)` and "Replaces the import with an internal path (prefixed with `/$bunfs/`)"; section "Windows-specific flags" covers only the `--windows-*` metadata. The page gives no other prefix and does not say that a Windows executable uses another (S15, SRC4, E63). Used by R15 (`compile:run_test`). |
| S3 | https://bun.com/docs/runtime/bunfig | Local `bunfig.toml` "in your project root"; the global file is read only by package-manager commands; `env = false` disables `.env` loading; `[define]`, `[loader]`, JSX keys. `--config` names the file to read: "a file passed with `--config`", "A relative path in a flag (`--config`, `--cafile`, `--cache-dir`) is relative to the directory you run `bun` in", examples `bun --config=<path> lint` and `fmt` (re-read 2026-11-27 at the analysis gate). Silent on `bun build` reading it or honoring `--config`, and on upward search. Re-read 2026-11-29 (fourth round of the review, Part 6), `install.hoist`: "When using the `"isolated"` linker, Bun creates `node_modules/.bun/node_modules`. This fallback directory contains a symlink for every dependency name, or only for the names matching `install.hoistPattern` when one is set. The directory sits on the upward resolution path of every package in the store, so a package can still resolve dependencies it never declared ("phantom dependencies"). Set `hoist = false` to skip creating this directory entirely. An undeclared import from a store package then fails unless the imported package is linked at the project root `node_modules` (a direct dependency, a `publicHoistPattern` match, or a workspace package)." … "Default `true`." Used by R3 and LD-3 (E54). |
| S4 | https://bun.com/docs/runtime/environment-variables | `.env`, `.env.<NODE_ENV>`, `.env.local` loaded automatically; "Use `--no-env-file` to disable Bun's automatic `.env` file loading". Silent on `bun build`. |
| S5 | https://bun.com/docs/runtime/module-resolution | "if you import `from "foo"`, Bun scans up the file system for a `node_modules` directory containing the package `foo`"; `exports`, `imports`, `main`/`module`; `jsconfig.json` "in your project root". Silent on symlinks, `type`, `sideEffects`. |
| S6 | https://bun.com/docs/runtime/typescript | `compilerOptions.paths` and `jsx*` honored; silent on how `tsconfig.json` is found. |
| S7 | https://bun.com/docs/runtime/auto-install | Auto-install applies when "Bun finds no `node_modules` directory in the directory of the importing file or higher", during execution; silent on `bun build`. |
| S8 | https://bun.com/docs/bundler/loaders | Built-in loaders `js jsx ts tsx json jsonc toml yaml xml text napi sqlite html css sh file`; `file` is "Default for all unrecognized file types" and copies into `outdir` named by `naming.asset`; `css`: "combines all imported CSS files into a single `.css` file in the output directory". `dataurl`/`base64` appear in S1's example and S3's `[loader]` list only; S11 says Bun does not implement them. Re-read 2026-11-29 (review of the redesign, Part 6), the usage each loader's section documents: `js` "Default for `.cjs` and `.mjs`", `jsx` "Default for `.js` and `.jsx`", `ts` (`.ts`, `.mts`, `.cts`), `tsx`, `json`, `jsonc` ("Default for `.jsonc`"), `toml`, `yaml` (`.yaml`, `.yml`), `xml`, `text` (`.txt`, `.text`), each inlined "During bundling"; `napi`: "In the bundler, Bun handles `.node` files with the `file` loader"; `sqlite`: "Requires `with { "type": "sqlite" }` import attribute", "The `sqlite` loader is only supported when the target is `bun`", "By default, Bun does not bundle the database file on disk into the final output. The database file stays external to the bundle", and with `embed: "true"` "With a standalone executable, Bun embeds the database into the single-file executable. Otherwise, the database to embed is copied into the `outdir` with a hashed filename"; `html`: "Full-stack Build: When you run `bun build --target=bun server.ts` (where `server.ts` imports an HTML file), the import resolves to a manifest object"; `css`: "combines all imported CSS files into a single `.css` file in the output directory"; `sh`: "It's only supported when starting Bun itself, so it's not available in the bundler or in the runtime"; `file`: "In the bundler, Bun copies the file into `outdir` as-is". The page's list of the file types "the bundler and the runtime both support ... by default" also names `.json5`, `.md` and `.markdown`, which have no section there and no loader name on the page; since the second round of the review of the redesign (Part 6) the fixtures cover them by default extension (R6, E43). Silent on mapping another extension to `jsonc` or `sqlite` with `--loader` (E28, E41). |
| S9 | https://bun.com/docs/bundler/css | Silent on output names. Re-read 2026-11-29 (review of the redesign, Part 6): silent on `--outdir`, `--outfile` and where the CSS bundle is written (Part 4, D4). |
| S10 | https://bun.com/guides/runtime/codesign-macos-executable | Read 2026-11-29 (fifth analysis, finding U3). "Compile your executable using the `--compile` flag", then "Sign your executable using the `codesign` command" with a Developer ID identity and an optional `entitlements.plist` (`com.apple.security.cs.allow-jit` among its keys); signing is the user's step after the build, for Gatekeeper. Silent on what `--compile` itself writes into a macOS executable. |
| S11 | https://bun.com/docs/bundler/esbuild | Read 2026-11-29 (convention audit, Part 6). The CLI table's `--loader` row: "Bun supports a different set of built-in loaders than esbuild; see [loaders](/bundler/loaders). The esbuild loaders `dataurl`, `binary`, `base64`, `copy`, and `empty` are not implemented."; the JavaScript API table's `loader` row: "Bun does not implement the esbuild loaders `dataurl`, `binary`, `base64`, `copy`, and `empty`." Used by R6: the rule rejects these five loader values at analysis (and `sh`, S8). The CLI table's `--outfile` row says "No differences" from esbuild's flag and describes neither; it does not say what Bun does when a build with `--outfile` has a second output file (Part 4, D4). Re-read 2026-11-29 (second round of the review, Part 6): the page links to no page of esbuild's documentation (no `esbuild.github.io` URL on it), so esbuild's description of a build with `--outfile` (S13) is not material bun.com links to (constitution V); the "No differences" row points to it all the same (Part 4, D4). Re-read 2026-11-29 (fourth round of the review, Part 6): the JavaScript API table's `entryNames` row (`naming` or `naming.entry`), "Bun supports a `naming` key that can either be a string or an object. Uses the same templating syntax as esbuild, but you must include `[ext]` explicitly.", and the same sentence in the rows `assetNames` (`naming.asset`) and `chunkNames` (`naming.chunk`); the CLI table's `--entry-names` row, `--entry-naming`, "Renamed for consistency with naming in JS API". Used by R5: file mode's template is `<name>.[ext]` (D2 (1), Part 4). |
| S13 | https://esbuild.github.io/content-types/#css-from-js | esbuild's documentation, not bun.com's. Read 2026-11-29 (second round of the review, Part 6). Section "Import from JavaScript": "You can also import CSS from JavaScript. When you do this, esbuild will gather all CSS files referenced from a given entry point and bundle it into a sibling CSS output file next to the JavaScript output file for that JavaScript entry point. So if esbuild generates `app.js` it would also generate `app.css` containing all CSS files referenced by `app.js`." Not bun.com documentation under constitution V, since S11 does not link it; S11's `--outfile` row ("No differences") points to it. Used by Part 4, D4. |
| S12 | https://bun.com/docs/bundler/plugins | Read 2026-11-29 (convention audit, Part 6). `onResolve(constraints, callback: (args: { path: string; importer: string }) => …)`; "The second argument to `onResolve()` is a callback. Bun runs the callback for each module import it finds that matches the filter and namespace defined in the first argument." Silent on entry points and on the `kind` and `resolveDir` fields the pinned Bun passes (E36). |
| S14 | https://bun.com/docs/pm/isolated-installs | Read 2026-11-29 (fourth round of the review, Part 6). Section "Strict resolution with `install.hoist = false`": "By default, Bun creates `node_modules/.bun/node_modules`, a fallback directory with a symlink for every dependency name (the alias, for a package installed through an `npm:` alias). Because this directory is an ancestor of every store entry, a package in the store can resolve dependencies it never declared. Set `install.hoist = false` (or `hoist=false` in `.npmrc`, matching pnpm) to skip creating this directory. Undeclared imports then fail instead of depending on what else happens to be installed." Used by R3 and LD-3 (E54). |
| S15 | https://bun.com/llms-full.txt | Read 2026-11-29 (thirteenth analysis, finding I1, Part 6): the text of bun.com's documentation pages in one file (2,136,096 bytes), searched for the path a compiled executable gives its embedded files and modules. `/$bunfs/` appears only in S2's section "Embed assets & files" (`"/$bunfs/root/icon-a1b2c3d4.png"`, "prefixed with `/$bunfs/`"); no page holds `~BUN` or `B:/`, so bun.com does not document the form a Windows executable uses (SRC4, E63). Used by R15 (`compile:run_test`). |
| S16 | https://bun.com/reference/bun/JSONC/parse | Read 2026-12-02 (re-run final review, Part 6). `Bun.JSONC.parse(input: string): unknown`: "Parse a JSONC (JSON with Comments) string into a JavaScript value. Supports both single-line (`//`) and block comments (`/* ... */`), as well as trailing commas in objects and arrays." With S8's note, "Bun automatically uses the `jsonc` loader for `tsconfig.json`, `jsconfig.json`, `package.json`, and `bun.lock` files" (https://bun.com/docs/bundler/loaders, section `jsonc`, re-read the same day), the parser the driver's `extends` check reads those files with (E73). |
| S17 | https://bun.com/docs/runtime/utils | Read 2026-12-02 (re-run final review, Part 6). Section `Bun.resolveSync()`: "Resolves a file path or module specifier using Bun's internal module resolution algorithm. The first argument is the path to resolve, and the second argument is the \"root\". If nothing matches, it throws an `Error`."; `Bun.resolveSync("zod", "/path/to/project")` gives `/path/to/project/node_modules/zod/index.ts`. The driver's resolution of an `extends` value that names a package (TS1; E73). |
| S18 | https://bun.com/docs/bundler/macros (the Markdown form, https://bun.com/docs/bundler/macros.md) | Read 2026-12-02 (third re-run of the final review, Part 6). "Macros are JavaScript functions that run at bundle-time. Bun inlines their return values directly into your bundle."; `import { random } from "./random.ts" with { type: "macro" };` and `bun build ./cli.tsx`; "the function runs during bundling and Bun replaces the call (`random()`) with its result", "macros can safely perform privileged operations like reading from a database"; "You can disable macros entirely with the `--no-macros` flag" (`error: Macros are disabled`); "Bun does not let code inside `node_modules/**/*` invoke macros" (`error: For security reasons, macros cannot be run from node_modules.`), while "Your application code can still import macros from `node_modules` and invoke them". Silent on the metafile. Used by the rules' docs of what is not checked (E74) |
| S19 | https://bun.com/docs/runtime/child-process | Read 2026-12-02 (sixteenth re-run of the final review, Part 6). Section "Blocking API (`Bun.spawnSync()`)": it "returns a `SyncSubprocess` object", whose "`success` property ... indicates whether the process exited with a zero exit code"; the reference types give `exitCode: number` and `success: boolean`. The page documents no form for a process that does not start, so the driver, in the band where only quoting decides whether Bun's Windows command line fits, names the limit both when `Bun.spawnSync` throws and when Bun's run fails (R13; T123) |

### Bun's source at the pinned version

Read 2026-11-29 through the GitHub API at tag `bun-v1.4.4` (commit
`38afee6c84fcf48c0edb2466aa4b27d287a59c30`), the pinned toolchain's version
(`bun/private/versions.bzl`), to settle the fifth analysis's finding U3. GitHub's code search
(default branch, the same day) finds `"codesign"` run only by Bun's CI scripts and tests, never
under `src/`. Source is evidence of what the pinned Bun does, not documentation (constitution V): no
rule behavior relies on it, and the CI run on `macos-latest` is the test (constitution II). SRC4
re-reads SRC1's file, in the same copy, for the thirteenth analysis's finding I1; it too is
evidence only, and the first CI run on `windows-latest` is its test. SRC5 and SRC6, read 2026-12-02 in the same
copy (`38afee6c84fcf48c0edb2466aa4b27d287a59c30`, tag `bun-v1.4.4`), are evidence of how `readdir`
reports a directory link (E75), whose test is `driver_test`'s link cases on each OS's CI job.
SRC7–SRC9, read 2026-12-02 for T118, are evidence only since T123: the driver bounds Bun's Windows
command line between no quoting and full quoting and relies on no quoting rule (R13, E83).

| ID | URL | What it settles |
|---|---|---|
| SRC1 | https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/standalone_graph/StandaloneModuleGraph.rs | For a macOS `--compile` target (`match target.os { CompileTargetOs::Mac => … }`, chosen by the target, not by the host), Bun reads the base executable, puts the module graph into its `__BUN` section (`MachoFile::write_section`) and writes it with `macho_file.build_and_sign(…)`, then truncates the file to what was written ("codesign rejects bytes past the signature") and, on a host other than Windows, sets mode `0o755`. The file spawns no process: no `Command::new`, no spawn, no `codesign` invocation; `codesign` appears only in comments. |
| SRC2 | https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/exe_format/macho.rs | `build_and_sign`: when the executable is `CPU_TYPE_ARM64` and the feature flag `BUN_NO_CODESIGN_MACHO_BINARY` is not set (an environment variable, default false, `src/bun_core/env_var.rs` L321), Bun signs it in process with its own `MachoSigner` (SHA-256 page hashes in a code directory with flags `0x20002`, ad hoc and linker-signed); otherwise (`x86_64`) it writes the executable without signing it (`build`). No process is spawned. Bun's environment in the action holds only rule-owned variables (R8), so the flag is never set there. |
| SRC3 | https://github.com/oven-sh/bun/blob/bun-v1.4.4/test/bundler/compile-macho-codesign.test.ts | Bun's own test of "the ad-hoc signer" on an arm64 Mach-O template: it hashes the last partial page and ends the file at the signature. |
| SRC4 | https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/standalone_graph/StandaloneModuleGraph.rs | `BASE_PUBLIC_PATH` is `"B:/~BUN/"` under `#[cfg(windows)]` and `"/$bunfs/"` otherwise (L103–L106), after the comment "Special case for windows because of file URLs being invalid if they do not have a drive letter" (L94–L96); `target_base_public_path(target, suffix)` gives `B:/~BUN/root/` for a Windows compile target and `/$bunfs/root/` for any other (L151–L166), so the prefix an executable gives its embedded files follows the target it is compiled for, not the host. Used by R15 (`compile:run_test`) with E63. |
| SRC5 | https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/runtime/node/dir_iterator.rs | Read 2026-12-02 (fourth re-run of the final review, Part 6). The directory iterator behind `readdir`: on Linux and macOS an entry's kind is its `d_type`, `DT_LNK` giving `EntryKind::SymLink` and `DT_DIR` `EntryKind::Directory`; on Windows (L620–L634) `let islink = file_attributes & FILE_ATTRIBUTE_REPARSE_POINT != 0;` is tested before `FILE_ATTRIBUTE_DIRECTORY`, "We prioritize the \"sym_link\" kind over the \"directory\" kind", so a junction or a directory symlink is `SymLink`. Evidence of E75 |
| SRC6 | https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/runtime/node/node_fs.rs | Read 2026-12-02 (fourth re-run of the final review, Part 6). `readdir_with_entries` (L6421–L6467) gives a `Dirent` the iterator's kind, falling back to `lstatat`, which does not follow a link, only for `DT_UNKNOWN`; `readdir_with_entries_u16` (L6472–L6519), the Windows `Dirent` arm, uses the iterator's kind directly ("no lstatat fallback (NTFS never returns DT_UNKNOWN)"). So `Dirent.isDirectory()` is false for a directory link on every OS. Evidence of E75 |
| SRC7 | https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/spawn/process.rs | Read 2026-12-02 (fourteenth re-run of the final review, Part 6). `spawn_process_windows` (L1986–L2047) hands the argument list to libuv's `uv_spawn` (`uv_process_options.args = argv`) and sets `UV_PROCESS_WINDOWS_VERBATIM_ARGUMENTS` only when `windows.verbatim_arguments` is set, which `Bun.spawn`'s `windowsVerbatimArguments` option sets (`src/runtime/api/bun/js_bun_spawn_bindings.rs` L724–L726, L1137); the driver passes no such option. Evidence of E83 |
| SRC8 | https://github.com/oven-sh/bun/blob/bun-v1.4.4/scripts/build/deps/libuv.ts | Read 2026-12-02. The libuv Bun builds for Windows: `const LIBUV_COMMIT = "8023581113b276e7c1aee3f82da57ca0893faab1";`, "Tip of oven-sh/libuv's `bun` branch". Evidence of E83 |
| SRC9 | https://github.com/oven-sh/libuv/blob/8023581113b276e7c1aee3f82da57ca0893faab1/src/win/process.c | Read 2026-12-02, at SRC8's commit. `quote_cmd_arg` (L448–L518): an empty argument becomes `""`; one where `wcspbrk(source, L" \t\"")` finds no space, tab or double quote is copied as it is; one without a double quote or backslash is wrapped in quotes; any other is wrapped with each double quote escaped and each backslash before a double quote or at the end doubled. `make_program_args` (L521–L586) joins the quoted arguments with single spaces and ends them with a null. So a newline or vertical tab alone does not make libuv quote an argument. Evidence of E83 |

### bazel.build and reference rulesets

| ID | URL | What it settles |
|---|---|---|
| B1 | https://bazel.build/rules/lib/builtins/actions#declare_directory | "You must create an action that generates the directory"; "Only regular files and directories can be in the expanded contents of a declare_directory". `#declare_file`: "Files cannot be created outside of the current package". `#run`: `env` "values set in `env` will overwrite the default shell environment"; `use_default_shell_env`: "the default shell environment, which consists of a few OS-dependent variables" and the variables set with `--action_env` (read 2026-11-29); `execution_requirements` "See tags for useful keys"; `toolchain` "so that the action executes on the correct execution platform". Re-read 2026-11-29 (fourteenth analysis, finding U1), `#declare_file`: "If `sibling` is not specified, the file name is relative to the package directory", and its `filename`, "If no 'sibling' provided, path of the new file, relative to the current package"; a name holding `/` declares a file in a subdirectory of the package (R5, B24, E64). |
| B2 | https://bazel.build/reference/be/common-definitions#common.tags | `block-network` "blocks access to the external network from inside the sandbox"; keys of `execution_requirements` of Starlark actions are read the same way; `requires-network`; `no-sandbox`; `local`. Since the redesign of 2026-11-29 (Part 6) the rules set none of these keys: no reference ruleset sets `block-network` on its actions (convention audit), and FR-022 rests on B7's flag (R14). Re-read 2026-11-29 (review of the redesign): `requires-network` "allows access to the external network from inside the sandbox. This tag only has an effect if sandboxing is enabled."; `block-network` "In this case, only communication with localhost is allowed. This tag only has an effect if sandboxing is enabled."; `no-cache` "results in the action or test never being cached (locally or remotely)", the disk cache counting as a local cache. These keys served the first review round's positive control for R14, which the second round replaced by naming the sandbox strategy (Part 6); `no-sandbox`, "never being sandboxed", is the key bazel-lib's copy actions carry (B22). Re-read 2026-11-29 (fifteenth analysis, finding H1, Part 6): `no-cache` "results in the action or test never being cached (locally or remotely)", "for the purposes of this tag, the disk cache is considered a local cache, whereas the HTTP and gRPC caches are considered remote", and "Other caches, such as Skyframe or the persistent action cache, are not affected"; `no-remote-cache` leaves the disk cache in use. Used by the `compile` fixtures (tasks T059), whose executables then stay out of the CI disk caches (plan.md's CI disk budget). |
| B3 | https://bazel.build/extending/rules | "The set of input and output files must be known during the analysis phase"; "Actions must create all of their outputs"; output attributes and declared outputs. Re-read 2026-11-29 (convention audit, Part 6), the whole passage: "Actions must create all of their outputs. They may write other files, but anything not in outputs won't be available to consumers. All declared outputs must be written by some action." Used by R5 and R10: the driver copies the declared outputs and the other files Bun writes are ignored. The passage states a duty of the rule author; it does not say that Bazel checks it or how a missing output is reported, so the driver itself fails the build naming a declared output Bun did not write (R5; review of the redesign, Part 6). Re-read 2026-11-29 on the live page (fifth round of the review, Part 6), section "Output attributes": "Typically, output attributes are only used when a rule needs to create outputs with user-defined names which can't be based on the target name. If a rule has one output attribute, it is typically named `out` or `outs`. Output attributes are the preferred way of creating predeclared outputs, which can be specifically depended upon or requested at the command line."; section "Deprecated predeclared outputs", of the `outputs` parameter of `rule`: "Prefer using non-predeclared outputs and explicitly adding outputs to `DefaultInfo.files`. Use the rule target's label as input for rules which consume the output instead of a predeclared output's label." The second passage is written for the deprecated `outputs` parameter, not for output attributes, which the first calls the preferred way to predeclare an output; it states the preference the rules follow, and the first states when an output attribute is needed. Used by R5: the rules take no `output` attribute, declare their outputs with `ctx.actions.declare_file` (B1) and list them in `DefaultInfo.files`, and take `output_css` as a boolean. |
| B4 | https://bazel.build/docs/sandboxing | `processwrapper-sandbox` "builds a sandbox directory consisting of symlinks that point to the original"; Linux sandbox can block network; `local` "does not do any kind of sandboxing"; no Windows sandbox section. Re-read 2026-11-29 (review of the redesign): `linux-sandbox` "uses Linux Namespaces (User, Mount, PID, Network and IPC namespaces)", "Optionally, you can also prevent the action from accessing the network"; where the Linux or macOS sandbox cannot run, "Bazel automatically falls back to using processwrapper-sandbox (or local if no sandbox strategy is supported)". Re-read 2026-11-29 (second round of the review, Part 6): "If you want to prevent silent fallback and enforce a specific sandboxing strategy — such as to ensure consistent, reproducible CI checks across environments"; "Enforce OS-level sandboxing (e.g. `linux-sandbox`): Explicitly request the strategy by name, such as `--spawn_strategy=linux-sandbox` or `--spawn_strategy=worker,linux-sandbox`. This is useful when builds or tests strictly require kernel namespace features (such as network or mount isolation) and must not quietly degrade to `processwrapper-sandbox`. If the requested strategy is not supported on the host platform or environment, Bazel immediately errors out at the start of the build"; `darwin-sandbox` "is similar, but for macOS". Used by R14: after a fallback the flag would have no effect, so the run that shows FR-022 names the strategy. |
| B5 | https://bazel.build/extending/toolchains | `cfg = "target"` for "artifacts intended to be linked into or shipped with the final output"; "When an optional toolchain type cannot be resolved, analysis continues, and the result of `ctx.toolchains[...]` is `None`". |
| B6 | https://bazel.build/extending/platforms | target versus execution platform. |
| B7 | https://bazel.build/reference/command-line-reference | Read 2026-11-29 (fifth analysis, finding D2), the flag's entry: `--[no]sandbox_default_allow_network`, boolean, default `"true"`: "Allow network access by default for actions; this may not work with all sandboxing implementations."; tag `execution`. Used as `--nosandbox_default_allow_network` by the `network-denied` CI job since feature 002 (R14), and set for every build of the root module by `tools/preset.bazelrc` L162 (`common --nosandbox_default_allow_network`), which `.bazelrc` L1 imports, a file that bazel-contrib's bazelrc-preset.bzl generates, its preset setting the flag by default (P13; fifth round of the review, Part 6). The entry does not say which sandboxing implementations honor it; Bazel 9.2.0's source shows that only the Linux and macOS sandboxes (and the Docker one) do (B21). Since the redesign of 2026-11-29 (Part 6) the actions of the two rules carry no network key of their own: FR-022 is shown by running this feature's tests with this flag on Linux and macOS (R14), the flag bazel-contrib's bazelrc-preset.bzl sets (P13), as the presets of rules_js and rules_ts do (P9), while Bazel's own tests check the network by running sandboxed actions (B20). Re-read 2026-11-29 (ninth analysis, finding C1), `--modify_execution_info`: "Add or remove keys from an action's execution info based on action mnemonic. Applies only to actions which support execution info. Many common actions support execution info, e.g. Genrule, CppCompile, Javac, StarlarkAction, TestRunner"; its example `Genrule=+requires-x` "adds requires-x to the execution info for all Genrule actions". Keys such as `block-network` (B2) are thus a Starlark action's execution info, the field E30 reads (no longer read since the redesign, Part 6). Re-read 2026-11-29 (second round of the review, Part 6): `--strategy`, a `[name=]value1[,..,valueN]` assignment, "Specify how to distribute compilation of other spawn actions. Accepts a comma-separated list of strategies from highest to lowest priority. For each action Bazel picks the strategy with the highest priority that can execute the action. ... This flag overrides the values set by --spawn_strategy", "May be used multiple times"; `--[no]experimental_use_hermetic_linux_sandbox`, default `"false"`: "If set to true, do not mount root, only mount whats provided with sandbox_add_mount_pair. Input files will be hardlinked to the sandbox instead of symlinked to from the sandbox. If action input files are located on a filesystem different from the sandbox, then the input files will be copied instead. On Linux, the build fails if linux-sandbox is not supported on the machine." Used by R14 (`--strategy` for bazel-lib's copy actions, B22) and R3 (the hermetic sandbox, an alternative rejected). Re-read 2026-11-29 (fifteenth analysis, finding H1, Part 6): `--[no]incompatible_allow_tags_propagation`, default `"true"`: "If set to true, tags will be propagated from a target to the actions' execution requirements". Used by the `compile` fixtures' `no-cache` tag (B2; tasks T059). |
| P1 | https://raw.githubusercontent.com/bazel-contrib/rules_nodejs/5.x/packages/esbuild/esbuild.bzl | The bazelbuild-then-bazel-contrib bundler rule of rules_nodejs 5.x, the package `@bazel/esbuild`, which bazel-contrib removed in rules_nodejs 6.0.0; read at 5.8.5, the last 5.x release (status: the final check of the review, at the end of this row): `output_dir = attr.bool(default = False)` "If true, esbuild produces an output directory containing all output files"; `if ctx.attr.output_dir: js_out = ctx.actions.declare_directory("%s" % ctx.attr.name)`, else declared files for the bundle and its map; `fail("output_dir must be set to True when splitting is set to True")`; `entry_point`/`entry_points`, `define` as `string_dict`, `external` as `string_list`, `sourcemap`, `format`, `minify` attributes. Read again 2026-11-29 (convention audit, Part 6) at the tag `5.8.5`, https://github.com/bazel-contrib/rules_nodejs/blob/5.8.5/packages/esbuild/esbuild.bzl: L98–L100 `if ctx.attr.splitting: if not ctx.attr.output_dir: fail("output_dir must be set to True when splitting is set to True")`; L109–L130 `declare_directory` and `"outdir"` with `output_dir`, else `js_out = ctx.outputs.output`, `js_out_map = ctx.outputs.output_map` unless `sourcemap` is `inline`, and `args.update({"outfile": js_out.path})`; L447–L466, the `esbuild` macro: `if output_dir == True or entry_points or splitting == True:` it sets `output_dir = True`, else `output = "%s.js" % name` and `output_map = "%s.map" % output`. Several entry points need the directory; one entry point is one named file and its map; no naming template is parsed. Read again in full 2026-11-29 (third round of the review, Part 6), at `5.8.5`: the macro (L407–L478) takes the directory `if output_dir == True or entry_points or splitting == True:` (L447), `entry_points` being the rule's list attribute, so a target given `entry_points` gets a directory also for one entry point, and otherwise declares `output = "%s.js" % name` (L459) and, unless `sourcemap` is `inline`, `output_map = "%s.map" % output` (L463–L466); the rule's `entry_point` is "a shortcut for the `entry_points` attribute with a single entry" (L261–L268), and `helpers.bzl` L55–L58 fails with "Cannot specify both entry_point and entry_points" and "One of entry_point or entry_points must be specified"; an unset `sourcemap` gives a map (L90–L93, `"sourcemap": True`); file mode also declares `output_css` when it is set (L127–L128; L328–L334, "If your JS code contains import statements that import .css files, esbuild will place the content in a file next to the main output file, which you'll need to declare. If your output file is named 'foo.js', you should set this to 'foo.css'."); `DefaultInfo(files = …)` holds every output (L194–L197). The macro's `output` is a predeclared output, for which Bazel reports a source file of the same name (E51). Read again 2026-11-29 (fourth round of the review, Part 6), the raw file at `5.8.5` (SHA-256 `ce182be39bdd52b30ce3db0a3943653fe5246f5e66dbd7688a63b5c9cb4dbead`): L261–L268 `"entry_point": attr.label(allow_single_file = True, …)`, "This is a shortcut for the `entry_points` attribute with a single entry"; L328–L334 `"output_css": attr.output(mandatory = False, …)`, "Declare a .css file will be output next to output bundle. If your JS code contains import statements that import .css files, esbuild will place the content in a file next to the main output file, which you'll need to declare. If your output file is named 'foo.js', you should set this to 'foo.css'.", a file the user names, which file mode adds to its outputs (L127–L128) and the directory branch never writes; the macro (L407–L478) passes `output_css` through `**kwargs` and maps no boolean to a name. The attribute came with commit `c5ed4f8455ced58c2975cfb7f78ec458749c3ab9` (https://github.com/bazel-contrib/rules_nodejs/commit/c5ed4f8, "feat(esbuild): add output_css flag to esbuild() (#2545)", 2021-04-08), already an `attr.output`, whose test declares `output_css = "with_css.css"` for the target `with_css`. Read again 2026-11-29 (fifth round of the review, Part 6), the same raw file (the SHA-256 above) and https://raw.githubusercontent.com/bazel-contrib/rules_nodejs/5.8.5/packages/esbuild/launcher.js (SHA-256 `d137f06fbed05c6d5f6422f95e122ca57dc19317c406f806008fc323b52ffe22`; the value recorded in the fifth round was wrong, corrected in the final check of the review): L324–L327 `"output": attr.output(mandatory = False, doc = "Name of the output file when bundling")`, which the macro sets to `"%s.js" % name` unless the caller passes `output` (L459–L461), a user-named, predeclared output; the file has no attribute that declares further outputs for assets (no `out_dirs`); and neither the rule nor `launcher.js` (L95–L121: `esbuild.build(args)`, then the metafile) checks for a file esbuild wrote beyond the declared outputs. Read again 2026-11-29 (final check of the review, Part 6), its status: rules_nodejs v6.0.0's release notes (https://github.com/bazel-contrib/rules_nodejs/releases/tag/v6.0.0, published 2023-07-14) list "chore(6.0): remove @bazel/esbuild package" (`bazel-contrib/rules_nodejs#3640`, https://github.com/bazel-contrib/rules_nodejs/pull/3640, merged 2023-04-01); the README on `main` (https://github.com/bazel-contrib/rules_nodejs), section "6.0 Scope Reduction": "It has a greatly reduced scope from previous releases, as most of the code was unmaintained. See the 5.x branch for the prior state of the repo.", and for rules that use Node.js "we recommend [rules_js](https://github.com/aspect-build/rules_js)"; `packages/esbuild/esbuild.bzl` on `main` is 404 (GitHub's contents API, the raw URL and the blob URL), `packages/` there holding only `BUILD.bazel`, `README.md` and `runfiles`. 5.8.5 (2024-05-29) is the last release of the `5.x` branch, whose head is its release commit `fd7070c`. P1 is thus a ruleset bazel-contrib removed as unmaintained, read at its last release; its maintained successor is P5, whose README says "Same API as the `@bazel/esbuild` package, so it's easy to migrate." What this changes for the decisions resting on P1: Part 1's closing paragraph. Used by R5 and R6 (E55) and by Part 4, G2. Read again 2026-11-30 (eighteenth analysis follow-up, Part 6), the same raw file (SHA-256 above): L283–L284 `"format": attr.string(values = ["iife", "cjs", "esm", ""], …)`, L344–L346 `"platform": attr.string(default = "browser", values = ["node", "browser", "neutral", ""], …)` and L352–L353 `"sourcemap": attr.string(values = ["external", "inline", "both", ""], …)`: each string attribute whose values esbuild documents as a closed set lists them, with `""` for unset, so that Bazel rejects any other value. Used by R6 (B30, E69). |
| P2 | https://raw.githubusercontent.com/bazel-contrib/rules_go/master/docs/go/core/cross_compilation.md | "The simplest way to do this is by setting the `--platforms` flag on the command line": cross-compiling follows the target platform. |
| P3 | https://rules-python.readthedocs.io/en/latest/toolchains.html | Target toolchain type for "the interpreter binary that a program will use", exec-tools toolchain type for "tools ... used to build"; `py_zipapp_binary` outputs embed the target runtime. |
| B8 | https://bazel.build/extending/config | Read 2026-11-27 after the third analysis (finding C1). "1:2+ transitions are defined by returning a list of dictionaries in the transition implementation function"; "Outgoing edge transitions are activated by attaching a `transition` object (created by `transition()`) to an attribute's `cfg` parameter"; "Outgoing edge transitions can be 1:1 or 1:2+"; "When attaching a transition to an outgoing edge (regardless of whether the transition is a 1:1 or 1:2+ transition), `ctx.attr` is forced to be a list if it isn't already"; "If the transition is `1:2+` and sets custom keys, `ctx.split_attr` can be used to read individual deps for each key"; "Starlark transitions can also declare reads and writes on native build configuration options via a special prefix to the option name"; "explicit transitions on these types of flags will likely be replaced by transitioning on the target platform". Silent on `//command_line_option:platforms` by name (its example is `//command_line_option:cpu`) and on an allowlist; P4 shows the platforms option set by a bazel-contrib transition. Used by the compile oracle's transition rule `compile_for_platforms` (`bun/tests/build/compile/`). |
| B9 | https://bazel.build/rules/lib/builtins/actions#symlink | Read 2026-11-27 (C1). "Creates an action that writes a symlink in the file system"; "This function must be called with exactly one of `target_file` or `target_path` specified"; "When you use `target_file`, declare `output` with `declare_file()` or `declare_directory()` and match the type of `target_file`"; "This makes the symlink point to `target_file`"; "Bazel invalidates the output of this action whenever the target of the symlink or its contents change". Used by `consumers_test`'s `both_configs` (`bun/tests/build/support/configs.bzl`). |
| B10 | https://bazel.build/rules/lib/toplevel/attr#label | Read 2026-11-27 (C1). `cfg`: "It can be either `"exec"`, which indicates that the dependency is built for the `execution platform`, or `"target"`, which indicates that the dependency is build for the `target platform`"; "`"target"` has no semantic effect, so don't set it when `executable` is False". Used by `consumers_test`'s `both_configs` (`cfg = "exec"` on one attribute, no `cfg` on the other). Re-read 2026-11-29 (fourth round of the review, Part 6): `allow_single_file`, "This is similar to `allow_files`, with the restriction that the label must correspond to a single File. Access it through `ctx.file.<attribute_name>`." Used by R6: `bun_build`'s `entry_point`, as P1's and P5's (E55). |
| B11 | https://bazel.build/rules/lib/builtins/ctx | Read 2026-11-27 (C1). `target_platform_has_constraint`: "Returns true if the given constraint value is part of the current target platform"; `fragments`: "Allows access to configuration fragments in target configuration"; `split_attr`: "A struct to access the values of attributes with split configurations"; `bin_dir`: "The root corresponding to bin directory". Used by R10 (`bun_compile`'s `--target`), the compile oracle's transition rule and the oracle support's `bin_dir.bzl`. |
| B12 | https://bazel.build/rules/lib/fragments/platform | Read 2026-11-27 (C1). The platform fragment, "The platform configuration"; its `platform` field, "The current target platform". Used by R10 to name the platform in `bun_compile`'s analysis errors (the rule declares `fragments = ["platform"]`, as `bun_binary` does). |
| P4 | https://raw.githubusercontent.com/bazel-contrib/rules_go/master/go/private/rules/transition.bzl | Read 2026-11-27 (C1). rules_go's `go_cross_transition` lists `"//command_line_option:platforms"` among its inputs and outputs and sets `settings["//command_line_option:platforms"] = str(attr.platform)`: the bazel-contrib pattern for building a target for another platform, which the compile oracle's split transition follows. |
| B13 | https://github.com/bazel-contrib/bazel-lib/blob/v3.0.0/lib/private/copy_directory.bzl, exported by https://github.com/bazel-contrib/bazel-lib/blob/v3.0.0/lib/copy_directory.bzl | Read 2026-11-29 (sixth analysis, finding C2). bazel-contrib's bazel-lib at `v3.0.0`, the `bazel_lib` version `MODULE.bazel` declares; feature 003's research records it as https://github.com/bazel-contrib/bazel-lib/tree/v3.0.0 (its sources, R4, R5) and feature 002's as BL-copydir. The docstring of the public `copy_directory_bin_action(ctx, src, dst, copy_directory_bin, copy_directory_toolchain, hardlink, verbose, preserve_mtime)`: "Factory function that creates an action to copy a directory from src to dst using a tool binary"; "It is exposed as a public API so it can be used within other rule implementations"; `src` "The source directory to copy."; `dst` "The directory to copy to. Must be a TreeArtifact." The module's: "The rule uses a precompiled binary to perform the copy, so no shell is required". `copy_directory`'s `src`: "Can be a source directory or TreeArtifact"; its `hardlink` `"auto"`: "hardlinks are used if src is a tree artifact already in the output tree". `run.bzl` already calls it for store entries with the tool `ctx.toolchains["@bazel_lib//lib:copy_directory_toolchain_type"].copy_directory_info.bin` and `hardlink = "auto"` (feature 003); R11 calls it the same way, in `bun_binary`, `bun_test` and `bun_library`, for a directory another rule produced (a tree artifact) in `data`, with `dst` the declared directory `<name>.bun/<rlocation path>`. |
| B14 | https://github.com/bazelbuild/bazel-skylib/blob/1.9.0/docs/unittest_doc.md | Read 2026-11-29 (C2). bazelbuild's bazel-skylib at `1.9.0`, the `bazel_skylib` version `MODULE.bazel` declares. `analysistest.make`: "Creates an analysis test rule from its implementation function", "An analysis test verifies the behavior of a \"real\" rule target by examining and asserting on the providers given by the real target"; `expect_failure`: "If true, the analysis test will expect the target_under_test to fail. Assertions can be made on the underlying failure using asserts.expect_failure"; `config_settings`: "A dictionary of configuration settings to change for the target under test and its dependencies"; `asserts.expect_failure`: "Asserts that the target under test has failed with a given error message"; `analysistest.target_actions`: "Returns a list of actions registered by the target under test". Used by `build_test` as `bun/tests/run_test.bzl` and `bun/tests/target_toolchain_test.bzl` use it: analysis failures, `config_settings` setting `//command_line_option:platforms` and `//command_line_option:extra_toolchains` (`bun_compile`'s platform cases), and the request's write action (the reordered `define` and `loader` case, US2-7, and the changed selected `env` value, FR-018; B16). |
| B15 | https://github.com/bazelbuild/bazel-skylib/blob/1.9.0/docs/write_file_doc.md | Read 2026-11-29 (C2). `write_file`: "A rule that writes a UTF-8 encoded text file from user-specified contents"; "The rules generated by the macro do not use Bash or any other shell to write the file. Instead they use Starlark's built-in file writing action (ctx.actions.write)"; `out` "Path of the output file, relative to this package"; `content` "A list of strings. Lines of text, the contents of the file". Used by the `generated` fixture group, whose entry point `gen.ts` a rule produces. |
| B16 | https://bazel.build/rules/lib/builtins/Action | Read 2026-11-29 (C2). `content`: "For actions created by ctx.actions.write() or ctx.actions.expand_template(), the contents of the file to be written, if those contents can be computed during the analysis phase". The request is written with `ctx.actions.write` from analysis-time strings (R2), so `build_test`'s reordered `define` and `loader` case (US2-7) compares the `arguments` of two requests in their write actions' `content`; this use stands, and so does its case for FR-018 (final check of the review, Part 6): two directory-mode targets that differ only in the value of a variable `env_mode` selects give `arguments` that differ in exactly that variable's `--define=process.env.<NAME>=<JSON>`. Re-read 2026-11-29 (ninth analysis, finding C1): the page documents eight fields and no method, `args`, `argv`, `content`, `env` ("The 'fixed' environment variables for this action"), `inputs`, `mnemonic`, `outputs` and `substitutions`; none gives an action's execution requirements (there is no `execution_info`), so an `analysistest` cannot see `block-network` (R14; this part is moot since the redesign, Part 6, while `content` stays in use). |
| B17 | https://bazel.build/rules/lib/builtins/File | Read 2026-11-29 (eighth analysis, finding C1). `is_directory`: "Returns true if this is a directory"; it "reflects the type the file was declared as (i.e. ctx.actions.declare_directory), not its type on the filesystem". `is_source`: "Returns true if this is a source file, i.e. it is not generated." `short_path`: "The path of this file relative to its root, excluding configuration-specific fragments of the path". Silent on a checked-in directory used as a label: the page documents no way for a rule to detect one. R3, R11, `bun_build`, `bun_compile` and the FR-008 copies read `is_directory` only for what it documents, a directory a rule declared; a checked-in source directory is not supported (Part 4, eighth analysis, finding C1). |
| B18 | https://bazel.build/query/aquery | Read 2026-11-29 (ninth analysis, finding C1). "The default output format (`text`) is human-readable, use `proto`, `textproto`, or `jsonproto` for machine-readable format. The proto message is `analysis.ActionGraphContainer`."; `mnemonic`: "filter actions by mnemonic". Silent on `execution_info` and on every other field of the message, and links no definition of it. `bun/tests/integration/scale.test.ts` (feature 003) already reads this output, to count actions. Was used by R14, by the `block-network` checks of `build_failures_test` and `build_hermetic_test`, and by C-AQUERY; no longer used since the redesign (Part 6). |
| B19 | https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/protobuf/analysis_v2.proto | Read 2026-11-29 (ninth analysis, finding C1). The definition of `analysis.ActionGraphContainer` at Bazel 9.2.0, the pinned version (`.bazelversion`, `bazel_compatibility`, the integration tests' `@integration_bazel_*`): `message Action` holds `repeated KeyValuePair execution_info = 11;`, "Execution info for the action. Remote execution services may use this information to modify the execution environment, but actions will generally not be aware of it." Bazel's source, not its documentation: B18 names the message but does not link this file (constitution V), so reading the field rests on the user's approval of Part 4's ninth-analysis item C1, given at the gate of the tenth analysis and withdrawn as no longer needed on 2026-11-29 (Part 6): nothing reads the field. |
| P5 | https://github.com/aspect-build/rules_esbuild/blob/v0.28.0/esbuild/private/esbuild.bzl, https://github.com/aspect-build/rules_esbuild/blob/v0.28.0/esbuild/defs.bzl, https://github.com/aspect-build/rules_esbuild/blob/v0.28.0/esbuild/private/plugins/bazel-sandbox.js | Read 2026-11-29 (convention audit, Part 6), the latest release. `esbuild.bzl`: L97–L100 `output`, "Name of the output file when bundling"; L101–L108 `output_css`, "If your JS code contains import statements that import .css files, esbuild will place the content in a file next to the main output file, which you'll need to declare"; L124–L127 `output_dir`; L187–L194 `tsconfig`, "Default to an empty file with no configuration"; L294–L296 `fail("output_dir must be set to True when splitting is set to True")`; L310–L331 `declare_directory` with `output_dir`, else `ctx.outputs.output`, `output_map` and `"outfile"`. `defs.bzl` L52–L73: with `output_dir`, `entry_points` or `splitting` the macro sets `output_dir = True`, else `output = "%s.js" % name` and `output_map = "%s.map" % output`. `bazel-sandbox.js`: "Under Bazel, esbuild will follow symlinks out of the sandbox when the sandbox is enabled"; the plugin uses "a separate resolver to detect if the the resolution has left the execroot (which is the root of the sandbox when sandboxing is enabled) and patches the resolution back into the sandbox". Read again 2026-11-29 (third round of the review): `defs.bzl` L48 defaults `sourcemap` to `"linked"`, L52 `if output_dir or entry_points or splitting:` gives the directory, L65 `output = "%s.js" % name`, L71–L73 `output_map = "%s.map" % output` unless `inline`; `esbuild.bzl` L250 `desugar_entry_point_names`, L328–L329 `output_css` among file mode's outputs, L485–L487 `DefaultInfo(files = …)` of every output. Read again 2026-11-29 (fourth round of the review, Part 6), at `v0.28.0` (SHA-256 of the raw files: `esbuild.bzl` `34db084bd5b01fc3e7f6c7be88f3a79007f2f2d14c45250ce2368dc73bf6961f`, `defs.bzl` `c4c14057ed5820b1857b36387cb4819fdcc2b7d664b85d92872833c74bdefbe2`): `esbuild.bzl` L44–L45 `"entry_point": attr.label(allow_single_file = True, …)`; L101–L108 `"output_css": attr.output(mandatory = False, …)` with P1's text; `defs.bzl` (L9–L85) does not mention `output_css`, which reaches the rule through `**kwargs`; https://github.com/aspect-build/rules_esbuild/blob/v0.28.0/examples/css/BUILD.bazel L6–L17 declares `output_css = "with_css.css"` for the target `with_css`. Read again 2026-11-29 (fifth round of the review, Part 6), the same raw files (the SHA-256 values above) and https://github.com/aspect-build/rules_esbuild/blob/v0.28.0/esbuild/private/launcher.js (SHA-256 of the raw file `7fbb60b7c5ceae55a6680078a6b2b116900d60f58a037b16d21d9a07b51fca8a`; the value recorded in the fifth round was wrong, corrected in the final check of the review): `esbuild.bzl` L97–L100 `"output": attr.output(mandatory = False, doc = "Name of the output file when bundling")`, which `defs.bzl` L65–L67 sets to `"%s.js" % name` unless the caller passes `output`; L109–L123 `"out_dirs": attr.string_list(default = [], …)`, "Additional output directories to declare for this target. Use this when your esbuild config causes outputs to be written into subdirectories, for example when setting assetNames to a path like "assets/[name]-[hash]". Bazel requires all action outputs to be declared upfront; each entry becomes a declared directory (TreeArtifact) in the rule's DefaultInfo outputs."; L291–L292 `fail("out_dirs is not needed when output_dir = True; esbuild's output directory already captures all files")`; L333–L335 each entry `declare_directory(dir_name)` among the outputs, so in file mode beside the bundle. The earlier readings (convention audit; third and fourth rounds of the review) did not record `out_dirs`. Neither the rule nor `launcher.js` (L109–L145: `esbuild.build(args)`, then the metafile) checks for a file esbuild wrote beyond the declared outputs: a file outside them stays undeclared, without an error. Read again 2026-11-29 (final check of the review, Part 6): the README at v0.28.0 and on `main`, "Same API as the `@bazel/esbuild` package, so it's easy to migrate."; v0.28.0 (2026-11-02) is the latest release, and the repository is not archived: P5 is the maintained successor of P1's package, which bazel-contrib removed in rules_nodejs 6.0.0 (P1). `helpers.bzl` L39 and L41 fail with P1's "Cannot specify both entry_point and entry_points" and "One of entry_point or entry_points must be specified". Used by R5 and R6 (E55) and by Part 4, G2. Read again 2026-11-30 (eighteenth analysis follow-up, Part 6), the same raw files (the SHA-256 values above): `esbuild.bzl` L66–L67 `"format": attr.string(values = ["iife", "cjs", "esm", ""], …)`, L132–L134 `"platform": attr.string(default = "browser", values = ["node", "browser", "neutral", ""], …)`, L140–L141 `"sourcemap": attr.string(values = ["linked", "external", "inline", "both"], …)`, without `""`, since `defs.bzl` L48–L50 passes `sourcemap` only when it is not empty, and L210 the `values` of `log_level`: P1's form, kept by its maintained successor. Used by R6 (B30, E69). |
| P6 | https://github.com/aspect-build/rules_webpack/blob/v0.19.0/webpack/private/webpack_bundle.bzl | Read 2026-11-29 (convention audit). L69–L77 `_outs`: "Supply some labelled outputs in the common case of a single entry point"; with `output_dir` no named output, else `fail("Multiple entry points require that output_dir be set")` for more than one; L105–L106 `declare_directory(ctx.attr.name)` with `output_dir`. L78–L81 (third round of the review): the file-mode output is `out + ".js"`, `out` the name the `entry_points` dict gives the entry. |
| P7 | https://github.com/aspect-build/rules_rollup/blob/v2.0.1/rollup/private/rollup.bzl | Read 2026-11-29 (convention audit). L110–L126 `_rollup_outs`: with `output_dir` no named output, else `fail("Multiple entry points require that output_dir be set")` and `result[out] = out + ".js"`; L154–L156 `declare_directory(ctx.label.name)` with `output_dir`. L47–L60 (third round of the review): `_desugar_entry_point_names` returns `[name]` for `entry_point`, so L126 declares `<name>.js` and, for `sourcemap = "true"`, L127–L128 `<name>.js.map`. |
| P8 | https://github.com/aspect-build/rules_js/blob/v3.6.1/README.md, https://github.com/aspect-build/rules_js/blob/v3.6.1/docs/troubleshooting.md | Read 2026-11-29 (convention audit). README L153–L156: "We _always_ run JS tools with the working directory in Bazel's output tree. We can use a `pnpm`-style layout tool to create a `node_modules` under `bazel-out`, and all resolutions naturally work."; L164–L166: rule authors "must ensure that sources are copied there first". `troubleshooting.md` L143: "`js_run_devserver` runs the devserver in a custom sandbox under the OS temp directory", a `bazel run` tool, not a build action. |
| P9 | https://github.com/aspect-build/rules_js/blob/v3.6.1/tools/preset.bazelrc, https://github.com/aspect-build/rules_ts/blob/v3.10.1/tools/preset.bazelrc | Read 2026-11-29 (convention audit). rules_js L197–L202: "Don't allow network access for build actions in the sandbox by default. Avoids accidental non-hermeticity in actions/tests which depend on remote services. Developers should tag targets with `tags=["requires-network"]` to be explicit that they need network access." and `common --nosandbox_default_allow_network`; rules_ts L188 the same flag. Neither ruleset sets `block-network` on its actions (convention audit). |
| P11 | https://github.com/aspect-build/rules_js/blob/v3.6.1/js/private/js_binary.bzl, https://github.com/aspect-build/rules_js/blob/v3.6.1/js/private/js_binary.sh.tpl | Read 2026-11-29 (review of the redesign). `js_binary.bzl` L149–L161, the attribute `patch_node_fs` (default `True`): "Patch the to Node.js `fs` API (https://nodejs.org/api/fs.html) for this node program to prevent the program from following symlinks out of the execroot, runfiles and the sandbox. When enabled, `js_binary` patches the Node.js sync and async `fs` API functions `lstat`, `readlink`, `realpath`, `readdir` and `opendir` so that the node program being run cannot resolve symlinks out of the execroot and the runfiles tree."; L492–L495 turn it off on Windows ("Explicitly disable node fs patches on Windows"); `js_binary.sh.tpl` L294 loads the patch with `--require` into the Node process. A patch of the JavaScript `fs` module inside the tool's process (R3, E42). |
| P10 | https://github.com/bazel-contrib/rules_go/blob/v0.65.0/go/tools/builders/protoc.go | Read 2026-11-29 (convention audit). The builder that runs `protoc` for `go_proto_library`: L189–L199 an expected file the plugin did not create fails only with `-strict`; L206–L207 `case !f.expected:` does nothing, its message commented out (`//fmt.Fprintf(buf, "Unexpected output %v.\n", f.path)`): a file the action writes beyond the declared ones is ignored. Re-read 2026-11-29 (second round of the review, Part 6) in the release archive https://github.com/bazel-contrib/rules_go/archive/refs/tags/v0.65.0.tar.gz (SHA-256 `ef9e298a9a9d696fc23843b7158744bffdb594e0b84ef6d91ee3f40eed60d8f2`): L69–L77 "Output to a temporary folder and then move the contents into place below. This is to work around long file paths on Windows.", `ioutil.TempDir("", "go_proto")`, removed afterwards (`defer os.RemoveAll(tmpDir)`); L91 `protoc` writes into it (`--<plugin>_out=…:<tmpDir>`); L109–L111 `protoc` itself runs through `exec.Command` with no `Dir`, so in the action's working directory, the execution root (third round of the review); L137–L208 walk it, copy each expected file to its declared path (`copyGeneratedFile`) and leave the others ("Unwanted output", L172–L173). |
| P12 | https://github.com/bazel-contrib/rules_go/blob/v0.65.0/go/tools/builders/env.go, https://github.com/bazel-contrib/rules_go/blob/v0.65.0/go/tools/builders/cgo2.go, https://github.com/bazel-contrib/rules_go/blob/v0.65.0/go/tools/builders/compilepkg.go | Read 2026-11-29 (second round of the review, Part 6) in P10's release archive. The builders that rules_go's compile actions run: `env.go` L99–L120 `workDir()` "returns a path to a temporary work directory", `ioutil.TempDir("", "rules_go_work-")`, removed by `cleanup` unless the work directory is to be kept; `compilepkg.go` L176–L180 takes one per action (`goenv.workDir()`, `defer cleanup()`), as `nogo.go`, `stdliblist.go` and `cgo2.go` do; `cgo2.go` L271–L296 "If cgo sources are in different directories, gather them into a temporary directory so we can use -srcdir": `gatherSrcs` (L455–L481, "copies or links files listed in srcs into dir") into `<work dir>/cgosrcs`, by symbolic link and, on Windows, by copy (`copyOrLinkFile`, L518–L524), and L315 runs `cgo` with `-srcdir` there; `compilepkg.go` L332–L336 trims the work directory from the outputs (`trimPath = workDir + "=>;" + trimPath`). Read again 2026-11-29 (third round of the review, Part 6), which corrects the second round's reading of these files as a precedent for running a tool in a private directory: `env.go` L143–L155 `runCommand` builds `exec.Command(args[0], args[1:]...)` and sets no `Dir`, and no file of `go/tools/builders` at the tag sets `cmd.Dir` (only `filter_test.go` changes directory), so every tool runs in the action's working directory, the execution root; `compilepkg.go` L595–L603 builds the trim path from `os.Getwd()`; `cgo2.go` L148–L150 "Copy regular Go source files into the work directory so that we can use -trimpath=workDir", `gatherSrcs` (L455–L458: "This is needed to effectively use -trimpath with generated sources. It's also needed by cgo.") placing each file by its basename, renamed `<stem>_<n><ext>` on a clash (L459–L481); L271–L296 gather cgo sources into `<work dir>/cgosrcs` only "If cgo sources are in different directories", and otherwise pass their own directory as `-srcdir`. What this does and does not support: R3. |
| P13 | https://github.com/bazel-contrib/bazelrc-preset.bzl, release `v1.9.2` (https://github.com/bazel-contrib/bazelrc-preset.bzl/releases/download/v1.9.2/bazelrc-preset.bzl-v1.9.2.tar.gz, integrity `sha256-rxBT+1IkxphD6uVcEVls2amHIA+Utg7gNnl8mgIsnAw=`, the value the Bazel Central Registry's `source.json` of `bazelrc-preset.bzl` 1.9.2 records) | Read 2026-11-29 (fifth round of the review, Part 6). bazel-contrib's module that generates a `.bazelrc` preset, a dev dependency of this repository (`MODULE.bazel` L16, `bazel_dep(name = "bazelrc-preset.bzl", version = "1.9.2", dev_dependency = True)`), whose `bazelrc_preset(name = "preset")` (`tools/BUILD.bazel` L2–L4) writes `tools/preset.bazelrc` ("Generated by bazelrc-preset.bzl", L1), which `.bazelrc` L1 imports. The release's `flags.bzl` L330–L338: `"sandbox_default_allow_network": struct(default = False, …)`, "Don't allow network access for build actions in the sandbox by default. Avoids accidental non-hermeticity in actions/tests which depend on remote services. Developers should tag targets with `tags=["requires-network"]` to be explicit that they need network access."; `tools/preset.bazelrc` L157–L162 holds that text and `common --nosandbox_default_allow_network`. The source of this repository's network flag, bazel-contrib's, beside the presets of rules_js and rules_ts (P9). Used by R14 and B7. |
| B20 | https://github.com/bazelbuild/bazel/blob/9.2.0/src/test/shell/bazel/bazel_sandboxing_networking_test.sh | Read 2026-11-29 (convention audit). Bazel's own tests of network access run sandboxed actions and check what they reach: L170–L185 `test_sandbox_block_network_access` with `--experimental_sandbox_default_allow_network=false` (remote addresses not reached, loopback reached); L217–L231 `test_sandbox_network_access_with_block_network` with the tag `block-network`. Re-read 2026-11-29 (review of the redesign): L128–L139 `check_network_ok` builds a target and fails when the build fails, "could not access the network"; L143–L156 `check_network_not_ok` builds a target that tries the network and fails when that build succeeds, "trying to use network succeeded but should have failed", or when the target produced its output; the tests pair the two, so a denial is never read from an address that is unreachable anyway. Re-read 2026-11-29 (second round of the review, Part 6): `set_up` (L36–L43) pins the strategy for every test of the file, `add_to_bazelrc "build --spawn_strategy=sandboxed"` and `"build --genrule_strategy=sandboxed"`, and the checks of a remote address run only when the test's runner sets `REMOTE_NETWORK_ADDRESS` (L20–L24, L91–L123): the test reaches no public address of its own choosing. R14 follows it in pinning the strategy. Bazel's source, not its documentation: it shows how Bazel tests the effect, and no rule behavior relies on it. |
| B21 | https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/sandbox/LinuxSandboxedSpawnRunner.java, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/sandbox/DarwinSandboxedSpawnRunner.java, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/sandbox/ProcessWrapperSandboxedSpawnRunner.java, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/sandbox/WindowsSandboxedSpawnRunner.java, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/sandbox/SandboxOptions.java, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/actions/Spawns.java | Read 2026-11-29 (review of the redesign), at the pinned Bazel's tag. `SandboxOptions` L283–L292: `sandbox_default_allow_network`, default `true`, help "this may not work with all sandboxing implementations". `Spawns.requiresNetwork` L79–L88: `block-network` gives `false`, `requires-network` `true`, otherwise the flag's value. `LinuxSandboxedSpawnRunner` L302–L313: without network the action runs in a new network namespace (`setCreateNetworkNamespace`, `-n`, or `-N` with a loopback device, L554–L559). `DarwinSandboxedSpawnRunner` L227–L229 and L283–L287: without network the sandbox profile holds `(deny network*)`, then allows `network-inbound` on `localhost:*`, `network*` to `localhost:*` and to `unix-socket`. `ProcessWrapperSandboxedSpawnRunner` and `WindowsSandboxedSpawnRunner` read neither the flag nor the tags, and the `local` strategy runs no sandbox (B4): the flag has no effect there. Bazel's source, not its documentation: it settles where R14's flag takes effect, and no rule behavior relies on it. Read again 2026-11-29 (third round of the review, Part 6): `LinuxSandboxedSpawnRunner` L75 `private static final Map<Path, Boolean> isSupportedMap`, L83–L101 `isSupported` computing the answer once per `linux-sandbox` path and server, L103–L124 `computeIsSupported` running `linux-sandbox … /bin/true` and, when that fails, logging "Checking for linux sandbox support failed" and returning `false`, which is the silent fallback of B4; used by R14's CI step. |
| B22 | https://github.com/bazel-contrib/bazel-lib/blob/v3.0.0/lib/private/copy_common.bzl, https://github.com/bazel-contrib/bazel-lib/blob/v3.0.0/lib/private/copy_file.bzl, https://github.com/bazel-contrib/bazel-lib/blob/v3.0.0/lib/private/copy_directory.bzl, https://github.com/bazel-contrib/bazel-lib/blob/v3.0.0/lib/private/copy_to_directory.bzl | Read 2026-11-29 (second round of the review, Part 6), at the `bazel_lib` version `MODULE.bazel` declares (B13), the same files as the module's fetched copy. `copy_common.bzl` L3–L14: "Hints for Bazel spawn strategy", `COPY_EXECUTION_REQUIREMENTS = {"no-sandbox": "1"}`, "Sandboxing for this action is wasteful since there is a 1:1 mapping of input file/directory to output file/directory so little room for non-hermetic inputs to sneak in to the execution"; the actions that carry it: `CopyFile` (`copy_file.bzl` L85–L87), `CopyDirectory` (`copy_directory.bzl` L68–L70, the action of B13's `copy_directory_bin_action`) and `CopyToDirectory` (`copy_to_directory.bzl` L515–L517). No sandbox strategy runs a spawn with `no-sandbox` (B2), so a build that names only a sandbox strategy cannot run them (E46). Used by R14. |
| B23 | `bazelbuild/bazel#24081` (https://github.com/bazelbuild/bazel/issues/24081), `bazelbuild/bazel#26434` (https://github.com/bazelbuild/bazel/pull/26434), https://github.com/bazelbuild/bazel/blob/24c5dcfbbad098703e26dfb75085ed852e007b7d/docs/versions/9.2.0/docs/sandboxing.mdx (the 9.2.0 version of B4's page in Bazel's repository) | Read 2026-11-29 (third round of the review, Part 6). `bazelbuild/bazel#24081`, "Difficulties in using Linux-sandbox on Ubuntu 24", open: "It seems like the latest AppArmor profile for `unprivileged_userns` will block the `mount` operations by default", with `apparmor="DENIED" operation="mount" … profile="unprivileged_userns" … comm="linux-sandbox"`; the reporter's workaround is "to manually create a profile that matches the linux-sandbox binary", a profile with `flags=(unconfined)` and `userns,` for `…/install/*/linux-sandbox`; a maintainer replies that "The `linux-sandbox` binary, if given an AppArmor exception in whatever way, fully bypasses the change to AppArmor defaults that disallows unprivileged user namespaces" and that "we should probably just recommend disabling the new restriction entirely". `bazelbuild/bazel#26434`, "Use busybox workaround to run linux-sandbox on Ubuntu 24.04+", closed 2026-10-16 without being merged: "As of Ubuntu 24.04, unprivileged user namespaces can no longer be used by non-allowlisted programs. Since `linux-sandbox` uses these namespaces, Bazel silently falls back to the less hermetic `processwrapper-sandbox` on a default installation of Ubuntu 24.04"; its author, 2026-10-18: "the latest Ubuntu versions keep silently (apart from strategy being shown in progress messages) falling back to the processwrapper-sandbox". Bazel 9.2.0's sandboxing page, section "Deactivated namespaces": "On some platforms, such as Google Kubernetes Engine cluster nodes or Debian, user namespaces are deactivated by default due to security concerns", with `sudo sysctl kernel.unprivileged_userns_clone=1`; it does not mention AppArmor. Issues, not documentation: they explain E47, and no rule behavior relies on them. Used by R14. |
| B24 | https://bazel.build/concepts/labels | Read 2026-11-29 (fourteenth analysis, finding U1). "Target names must be composed entirely of characters drawn from the set `a`–`z`, `A`–`Z`, `0`–`9`, and the punctuation symbols" listed after it, `/` among them; "While it is common to use `/` in the name of a file target, avoid the use of `/` in the names of rules", since "The label `//foo/bar/wiz` is always a shorthand for `//foo/bar/wiz:wiz`", "it never refers to `//foo:bar/wiz`, even if that target exists"; "However, there are some situations where use of a slash is convenient, or sometimes even necessary." Names "must neither start nor end with a slash", nor "contain multiple consecutive slashes", and "up-level references (`..`) and current-directory references (`./`) are forbidden". A rule's target name may thus hold `/`, advised against but allowed. Used by R5: `bun_build` accepts such a name in file mode (E64). |
| B25 | https://bazel.build/reference/be/common-definitions#test.size, https://bazel.build/reference/test-encyclopedia | Read 2026-11-29 (fifteenth analysis, finding L2, Part 6). `size`: "Specifies a test target's "heaviness": how much time/resources it needs to run", one of `"enormous"`, `"large"`, `"medium"`, `"small"`, "default is `"medium"`"; "Bazel uses the size to determine a default timeout, which can be overridden using the `timeout` attribute": `medium` 5 minutes, `large` 15 minutes. The test encyclopedia: `large` implies the timeout `long`, "A "large" test with no explicit timeout setting will be allotted 900 seconds to run", `moderate`, `medium`'s, 300. Used by `c_filemode_test` (tasks T010), whose 576 builds are a long test. |
| B26 | https://bazel.build/remote/caching | Read 2026-11-29 (fifteenth analysis, finding H1, Part 6). "Each action has inputs, output names, a command line, and environment variables"; "The remote cache stores two types of data: The action cache, which is a map of action hashes to action result metadata. A content-addressable store (CAS) of output files."; "Bazel can use a directory on the file system as a remote cache" (`--disk_cache`), its size and age bounded only by `--experimental_disk_cache_gc_max_size` and `--experimental_disk_cache_gc_max_age`. Used by plan.md's CI disk budget and the digest action of tasks T060: an action with the same inputs, command line and environment is found in the cache, so the digest action, a function of the executable's bytes (E65), is cached; the disk cache holds each distinct output once more, on the runner's disk, and a copy whose bytes equal an executable's is one content in the CAS. |
| B27 | https://bazel.build/rules/testing | Read 2026-11-30 (compile test redesign, Part 6). Section "Testing rules": "Skylib has a test framework called unittest.bzl for checking the analysis-time behavior of rules", "Such tests are called "analysis tests" and are currently the best option for testing the inner workings of rules."; "Analysis tests are intended to be fairly small and lightweight", certain features being "restricted to verifying targets with a maximum number of transitive dependencies (currently 500)". Section "Verifying registered actions": "You may want to write tests which make assertions about the actions that your rule registers", through `analysistest.target_actions(env)`. Section "Verifying rule behavior under different flags": "Specifying `config_settings` overrides the values of the specified command line options", which "must be prefixed with a special placeholder value `//command_line_option:`". Section "Validating artifacts": "The most straightforward way to validate an artifact is to write a script and add a *_test target to your BUILD file", and "The specific artifacts you want to check should be data dependencies of this target". The page does not name `Action.content`, which B16 documents. Used by `build_test`'s `bun_compile` request cases (R15; tasks T063), which read the request's write action as `bun/tests/run_test.bzl`'s `_launch_config` reads the `FileWrite` action of `<name>.launch.json` with `json.decode(action.content)`, and set `//command_line_option:platforms` as `bun/tests/target_toolchain_test.bzl` does for each pinned platform; the executables that must run are validated the page's second way, by `compile:run_test` with them in `data`. |
| B28 | https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/protobuf/spawn.proto, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/runtime/commands/CleanCommand.java, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/exec/local/LocalSpawnRunner.java and B21's three sandbox runners | Read 2026-11-30 (seventeenth analysis, finding U1, Part 6), at the pinned Bazel's tag. `spawn.proto`, message `SpawnExec`, L163–L179: `string runner = 12`, "If the spawn did not hit a disk or remote cache, this will be the name of the runner, e.g. "remote", "linux-sandbox" or "worker"."; "If the spawn hit a disk or remote cache, this will be "disk cache hit" or "remote cache hit", respectively."; "Note that spawns whose owning action hits the persistent action cache are never reported at all."; `bool cache_hit = 13`. The runners' names, `getName()`: `LocalSpawnRunner` L120–L121 `"local"`, `LinuxSandboxedSpawnRunner` L386–L387 `"linux-sandbox"`, `ProcessWrapperSandboxedSpawnRunner` L112–L113 `"processwrapper-sandbox"`, `DarwinSandboxedSpawnRunner` L315–L316 `"darwin-sandbox"`. `CleanCommand.actuallyClean` (L215–L310) calls `env.getBlazeWorkspace().clearCaches()` (L227, its failure code `ACTION_CACHE_CLEAN_FAILURE`, L229) and, without `--expunge`, `resetEvaluator()` (L276) and deletes the trees below the output base's `execroot` only (L277–L290), so its `external/` stays. Bazel's source, not its documentation: it settles the fields and names the hermeticity test reads and what a clean discards (B29 is the documentation). Used by R15 and tasks T050, T064 (E68). |
| B29 | https://bazel.build/docs/user-manual, https://bazel.build/reference/command-line-reference, https://bazel.build/remote/cache-remote | Read 2026-11-30 (seventeenth analysis, finding U1, Part 6). The user manual, `clean`: "It deletes the output directories for all build configurations performed by this Bazel instance, or the entire working tree created by this Bazel instance, and resets internal caches. If executed without any command-line options, then the output directory for all configurations will be cleaned."; with `--expunge` "the clean command simply removes the entire output base tree" and "also stops the Bazel server". The command-line reference: `clean` "Removes output files and optionally stops the server."; `--spawn_strategy` "Specify how spawn actions are executed by default", "The default value is remote,worker,sandboxed,local."; `--execution_log_json_file` "Log the executed spawns into this file as newline-delimited JSON representations of SpawnExec protos, according to src/main/protobuf/spawn.proto."; `--[no]remote_accept_cached` "Whether to accept remotely cached action results." Remote caching, "The execution log contains records of actions executed during the build." The pages neither say whether an action's key holds the strategy nor name the action cache among the "internal caches"; B28 and E68 settle both. Used by R15 and tasks T050, T064. |
| B30 | https://bazel.build/rules/lib/toplevel/attr#string, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/packages/AttributeProvider.java, https://github.com/bazelbuild/bazel/blob/9.2.0/src/main/java/com/google/devtools/build/lib/packages/Attribute.java | Read 2026-11-30 (eighteenth analysis follow-up, Part 6). bazel.build, `attr.string(*, configurable=unbound, default='', doc=None, mandatory=False, values=[])`, `values`: "The list of allowed values for the attribute. An error is raised if any other value is given."; `attr.string_dict(allow_empty=True, *, configurable=unbound, default={}, doc=None, mandatory=False)` has no `values`. The page does not say when the error is raised. Bazel's source at the pinned tag (SHA-256 of the raw files: `AttributeProvider.java` `995e75ea72f98dfe3e69f3a2b4a95808f064dd66273f6ff15a49a9391c00b046`, `Attribute.java` `fbe208c37ad4ed88030f874fa6cd8bd5cf2f4aac63f9a01a4ff24ca499c9a6a4`): `AttributeProvider.populateDefinedRuleAttributeValues` (L196), which sets the values a rule instance is given, calls `checkAllowedValues` (L290) for each of them, and `checkAllowedValues` (L478–L497) reports `"%s: invalid value in '%s' attribute: %s"` (L489) on the rule instance for each value the attribute can take, every branch of a `select()` included; `Attribute.AllowedValueSet.getErrorReason` (L233–L237) gives `"has to be one of %s instead of '%s'"`, the values joined by `StringUtil.joinEnglishListSingleQuoted`. `populateDefaultRuleAttributeValues` (L304) does not call it: a default is not checked. Bazel's source, not its documentation: it shows when the check runs, which E69 observes; the rules rely only on the documented error. Used by R6, R15 and tasks T045, T046, T064, T067 (E69). |
| B31 | https://bazel.build/reference/be/general#starlark_doc_extract | Read 2026-12-02 (re-run final review, Part 6). `starlark_doc_extract` "extracts documentation for rules, functions (including macros), aspects, and providers defined or re-exported in a given .bzl or .scl file"; `deps`: "A list of targets wrapping the Starlark files which are load()-ed by `src`. These targets should under normal usage be `bzl_library` targets"; `src`: "A Starlark file from which to extract documentation". With `//bun/private:build` as its `deps` and `build.bzl` as its `src`, the pinned Bazel fails analysis for a loaded file the deps do not provide: `missing bzl_library targets for Starlark module(s) //bun/private:run.bzl` (tdd-log, T090), which bazel_lib's own `bzl_library` macro does for packages outside `private/` (its `bzl_library.bzl`, "ensuring that the sources list all their dependencies"). |
| B32 | https://github.com/bazelbuild/bazel-skylib/blob/main/docs/bzl_library.md, https://github.com/bazelbuild/bazel-skylib/blob/main/docs/build_test_doc.md | Read 2026-12-02 (re-run final review, Part 6). `bzl_library`'s `deps`: "List of other `bzl_library` or `filegroup` targets that are required by the Starlark files listed in `srcs`", which bazel_lib's drop-in replacement, used in `bun/private/BUILD.bazel`, keeps; `build_test`: a test that passes when its `targets` build. |

No pattern from outside bazelbuild and bazel-contrib is used for the rules; no approval under
constitution V is needed for the rule's shape. P1 is bazel-contrib's rules_nodejs at 5.8.5, the
last release of a package bazel-contrib removed in 6.0.0 because most of the code was unmaintained
(P1; final check of the review, Part 6). It stays a bazel-contrib pattern: constitution V names the
patterns of bazelbuild and bazel-contrib rulesets and asks for no maintained release, and the rules
load nothing from rules_nodejs, so they use no API of it. P5, the package's maintained successor,
has every point the rules take from P1: the choice of mode and the names `<name>.js` and
`<name>.js.map` (`defs.bzl` L52–L73), `entry_point` as `allow_single_file` (`esbuild.bzl` L44–L45),
`output_css` (L101–L108), `splitting` needing the directory (L294–L296) and the errors for both or
neither entry attribute (`helpers.bzl` L39–L41), so no decision rests on P1 alone. P5–P9 and P11
are aspect-build's: the convention audit (Part 6) reads them as evidence of what JavaScript
rulesets do, not as patterns, and where they agree with P1 (a directory for `output_dir`,
`entry_points` or `splitting`; otherwise one bundle `<name>.js` and its map) the rules follow P1, with these departures (R5). File mode's names
are not the user's: the rules take no `output` attribute, where P1 and P5 take one that their
macros default to `<name>.js` (P1 L324–L327, L459–L461; P5 `esbuild.bzl` L97–L100, `defs.bzl`
L65–L67), and they declare the outputs with `ctx.actions.declare_file` instead of predeclaring
them, so a target has no labels `:<name>.js`, `:<name>.js.map` or `:<name>.css` and consumers name
the target; bazel.build says "Typically, output attributes are only used when a rule needs to
create outputs with user-defined names which can't be based on the target name" and, of the
deprecated `outputs` parameter of `rule`, "Prefer using non-predeclared outputs and explicitly
adding outputs to `DefaultInfo.files`" (B3; fifth round of the review, Part 6). For the same reason
file mode's `output_css` is a boolean that declares `<name>.css`, where P1 and P5 take the name of
the file (R5; fourth round of the review, Part 6). File mode fails for a file Bun writes beyond its
declared ones, a check neither P1 nor P5 has, and P5's `out_dirs` is not followed (Part 4, G2;
fifth round). An unset `sourcemap` stays Bun's `none` (P2), where P1 defaults to a map and P5 to
`linked` (R5; Part 4, G2; third round of the review, Part 6). P10, P12, P13,
B20, B21, B22 and B23 are bazel-contrib's and bazelbuild's. bazel-lib (B13) is bazel-contrib's
and bazel-skylib (B14, B15) bazelbuild's, both existing dependencies. hermetic-launcher (approved
2026-10-01) is not used by the new rules. The CI step of R14 follows Ubuntu's documentation (U1–U3
below), for which no bazelbuild or bazel-contrib workflow has a counterpart (GH1); it is gate item
G3 (Part 4).

### Ubuntu and GitHub's runner images

Read 2026-11-29 (third round of the review of the redesign, Part 6), for the CI run that E47 records.

| ID | URL | What it settles |
|---|---|---|
| U1 | https://discourse.ubuntu.com/t/ubuntu-24-04-lts-noble-numbat-release-notes/39890 (read as https://discourse.ubuntu.com/raw/39890) | Ubuntu 24.04's release notes, section "Unprivileged user namespace restrictions": "In combination with the `apparmor` package, the Ubuntu kernel now restricts the use of unprivileged user namespaces. This affects all programs on the system that are unprivileged and unconfined. A default AppArmor profile is provided that allows the use of user namespaces for unprivileged and unconfined applications but will deny the subsequent use of any capabilities within the user namespace." The options it lists, in this order: "Confine your applications with an AppArmor profile. Because this can be potentially onerous, a new `unconfined` profile mode/flag has been added to AppArmor. This designates the profile to essentially act like the unconfined mode for AppArmor where an application is not restricted, and it allows additional permissions to be added, such as the `userns,` permission", with the example `abi <abi/4.0>,`, `include <tunables/global>`, `/opt/google/chrome/chrome flags=(unconfined) { userns, … }` in `/etc/apparmor.d/chrome`; launching the application without its own sandbox, "this is not recommended. Instead, use the `unconfined` profile mode described above instead"; and disabling the restriction on the whole system, `echo 0 \| sudo tee /proc/sys/kernel/apparmor_restrict_unprivileged_userns` or `kernel.apparmor_restrict_unprivileged_userns=0` in `/etc/sysctl.d/60-apparmor-namespace.conf`, each "similar to the previous behaviour, but it does not mitigate against kernel exploits that abuse the unprivileged user namespaces feature". Used by R14 (G3). |
| U2 | https://discourse.ubuntu.com/t/spec-unprivileged-user-namespace-restrictions-via-apparmor-in-ubuntu-23-10/37626 (read as https://discourse.ubuntu.com/raw/37626) | Ubuntu's specification of the restriction: "AppArmor policy is used to selectively control access to unprivileged user namespaces on a per applications basis, and then deny access to all other applications"; of a profile with the `unconfined` flag and the `userns` permission: "It is suggested that this approach will likely be the most appropriate for the majority of applications that legitimately require the use of unprivileged user namespaces, compared to a complete AppArmor profile", with the example `/usr/bin/flatpak flags=(unconfined) { allow userns create, }`. Used by R14 (G3). |
| U3 | https://documentation.ubuntu.com/security/security-features/privilege-restriction/apparmor/, https://documentation.ubuntu.com/security/security-features/security-features-overview/ | Ubuntu's security documentation: "AppArmor can deny unprivileged applications the use of user namespaces, preventing them from gaining additional capabilities and reducing kernel attack surface. Applications requiring unprivileged namespaces must be explicitly allowed by their AppArmor profile."; the overview's table lists "AppArmor unprivileged user namespace restrictions" as "kernel & userspace" for 24.04 LTS, 25.10, 26.04 LTS and the later releases, and not for 22.04 LTS. Used by R14 (G3). |
| GH1 | `actions/runner-images#10443` (https://github.com/actions/runner-images/issues/10443), `actions/runner-images#11489` (https://github.com/actions/runner-images/pull/11489), `actions/runner-images#14748` (https://github.com/actions/runner-images/issues/14748); GitHub's code search over the bazelbuild and bazel-contrib organizations | `#10443`, "ubuntu-24.04 Error during unshare(...): Operation not permitted", closed: a maintainer attributes the error to "the unprivileged user namespace (**unshare**) being restricted in the latest Ubuntu versions", and a later comment gives the workaround `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`. `#11489`, "[Ubuntu] Disable apparmor user namespace restrictions" in the image, closed unmerged on 2025-01-28 by a maintainer, "Workaround for that issue already provided": the image keeps Ubuntu's restriction. `#14748`: "`ubuntu-latest` label will use Ubuntu 26.04 in November 2026", rolled out from October 19 to November 19, 2026. The code search (2026-11-29) for `apparmor_restrict_unprivileged_userns`, `apparmor` and `unprivileged_userns` in both organizations, and for `linux-sandbox` and `"spawn_strategy=linux-sandbox"` in their workflows and `.bazelrc` files, finds Bazel's documentation, Bazel's own shell tests and unrelated files only: no workflow of theirs installs a profile, changes the sysctl or names `linux-sandbox`. Issues and a search, not documentation. Used by R14 (G3). |
| GH2 | https://docs.github.com/en/actions/reference/runners/github-hosted-runners | Read 2026-11-29 (fifteenth analysis, finding H1, Part 6). The standard runners for public repositories: `ubuntu-latest` 4 processors, 16 GB of memory and 14 GB of SSD storage; `windows-latest` the same; `macos-latest` 3 (M1), 7 GB and 14 GB; for private repositories 14 GB of storage as well. Used by plan.md's CI disk budget. |
| GH3 | https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching, https://github.com/bazel-contrib/setup-bazel | Read 2026-11-29 (fifteenth analysis, finding H1, Part 6). GitHub: "By default, the limit is 10 GB per repository"; beyond it "GitHub will save the new cache but will begin evicting caches until the total size is less than the repository limit", "deleting the caches in order of last access date, from oldest to most recent". bazel-contrib's setup-bazel, `disk-cache`: "Enable [`disk_cache`](https://bazel.build/remote/caching#disk-cache) and store it on GitHub based on contents of `BUILD` files", "You can also pass a string to use as a cache key to separate caches from different workflows"; `.github/workflows/ci.yaml` sets it on the `test`, `mod-compare`, `manifest-only` and `coverage` jobs. Used by plan.md's CI disk budget (the `no-cache` tag of tasks T059). |

### Microsoft

Read 2026-11-30 (seventeenth analysis, finding A1, Part 6).

| ID | URL | What it settles |
|---|---|---|
| W1 | https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessw | "CreateProcessW function (processthreadsapi.h)", parameter `lpCommandLine`: "The command line to be executed."; "The maximum length of this string is 32,767 characters, including the Unicode terminating null character. If *lpApplicationName* is **NULL**, the module name portion of *lpCommandLine* is limited to **MAX_PATH** characters." The same page feature 002 cites for `bun/private/launcher.js`, whose limit (L46–L48) and length (L68–L70) count that null. Used by R13 (US5-3). |

### TypeScript

Read 2026-12-02 (re-run final review, Part 6): the documentation of the `tsconfig.json` field
`extends`, which Bun reads (S6) without documenting how.

| ID | URL | What it settles |
|---|---|---|
| TS1 | https://www.typescriptlang.org/tsconfig/#extends | "The value of `extends` is a string which contains a path to another configuration file to inherit from. The path may use Node.js style resolution."; "All relative paths found in the configuration file will be resolved relative to the configuration file they originated in"; "circularity between configuration files is not allowed". The example `"extends": "./configs/base"` names `configs/base.json` without its extension. Used by the driver's `extends` check (E73) |
| TS2 | https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-0.html | Section "Supporting Multiple Configuration Files in `extends`": "Typescript 5.0 now allows the `extends` field to take multiple entries", `{ "extends": ["a", "b", "c"] }`; a package entry such as `"@tsconfig/strictest/tsconfig.json"`. Used by the driver's `extends` check, which checks each entry (E73) |

## Part 2: What the pinned Bun 1.4.4 does (experiments)

Run on 2026-11-27 with `bun` of `@bun_linux-x64` and, for `--compile`, the other six pinned
binaries fetched with `bazel fetch`. Each "E" row is the evidence behind a decision or a canary.

| ID | Experiment | Observed |
|---|---|---|
| E1 | `bun build pkg/a.ts --outdir=bazel-out/k8-fastbuild/bin/pkg/name --sourcemap=linked` in a directory holding `pkg/a.ts`, `pkg/sub/b.ts` | Writes `a.js`, `a.js.map`; comments `// pkg/sub/b.ts`, `// pkg/a.ts` (relative to the working directory); map `sources` `["../../../../../pkg/sub/b.ts", "../../../../../pkg/a.ts"]` (relative to the map); `//# debugId=` and `//# sourceMappingURL=a.js.map`. |
| E2 | Same files in two directories of different absolute depth | Byte-identical outputs, `debugId` included. |
| E3 | Working directory elsewhere, absolute entry path | Comments become `// ../X/pkg/sub/b.ts`: the working directory enters the bytes. |
| E4 | Entry point a symbolic link to a file elsewhere (what Bazel's sandboxes give an action, B4) | Bun follows the link: the bundle is written to `<outdir>/_.._/_.._/X/pkg/a.js`, outside the predicted place, and paths name the link target. A linked directory: paths name the link target. `bun --preserve-symlinks build` changes nothing. `--compile` of a linked entry gives different bytes than of the real file. |
| E5 | `__filename`, `__dirname` in a source, `--target` `browser` and `bun` | Inlined as absolute paths of the build machine (`var __filename = "/tmp/rb008/e1/O/pkg/a.ts"`); `import.meta.dir`, `.url`, `.path`, `.dirname`, `.filename` stay as written. |
| E6 | `bunfig.toml` with `[define]` in the working directory | Applied by `bun build`. `--config=<empty file>` (before or after `build`) replaces it. Run again on 2026-11-29 (sixth analysis, finding M2) with `preload = ["./leak.ts"]` beside the `[define]` and no `--config=`: the `[define]` is applied, while `leak.ts` neither runs (its `console.log` line is not printed) nor enters the bundle, so a bunfig `preload` shows nothing about whether `bun build` read the file. E31: Bun reads it only from its working directory, not from the entry's directory nor from an ancestor of the working directory. |
| E7 | `.env` with `X=dotenv` and `--env=inline` | `process.env.X` becomes `"dotenv"`; `--no-env-file` (before or after `build`) stops it. E31: Bun reads the `.env` only from its working directory, and without `--env` inlines nothing from it. |
| E8 | `X=shell NODE_ENV=production bun build` without `--env` | `process.env.NODE_ENV` becomes `"production"` (default `"development"`): Bun's process environment reaches the bundle without any option. `--env=inline` with `X=shell` and `--define=process.env.X="shell"` give the same line; `--define=process.env.NODE_ENV="production"` overrides the default. `process.env["X"]` and `import.meta.env?.X` stay as written in every case. `env -i bun build` works. |
| E9 | Ancestor directory with `tsconfig.json` (`jsx`, `jsxImportSource`) | Applied (`anc-jsx/jsx-dev-runtime`); an empty `{}` `tsconfig.json` nearer to the files shadows it. |
| E10 | Ancestor `package.json` with `"type": "commonjs"`, `"sideEffects": false` | Changes the bundle (CommonJS wrappers); a nearer `{}` `package.json` shadows it. |
| E11 | Ancestor `node_modules/leak` and an import of `leak` | Bundled (`// ../../node_modules/leak/index.js`); nothing stops the upward search (S5). |
| E12 | Import of a missing package, `BUN_INSTALL_CACHE_DIR` empty, with and without `--config` | `error: Could not resolve: "is-odd". Maybe you need to "bun install"?`; the cache stays empty: `bun build` does not auto-install. |
| E13 | Two entries `app/x/main.ts` (imports CSS, a PNG, a shared module, a dynamic import) and `app/y/index.mts` | `x/main.js`, `x/main.css`, `y/index.js`, `logo-<hash>.png` at the outdir root (`[dir]` relative to the common ancestor `app`); `--sourcemap=linked`/`external` add `x/main.js.map`, `y/index.js.map`; `--splitting` adds `lazy-<hash>.js` and `main-<hash>.js`; `--root=.` gives `app/x/main.js`; a `.mts` entry and `--format=cjs` or `--target=node` still give `index.js`; one entry gives `main.js` at the outdir root. |
| E14 | `--splitting --format=cjs` / `iife` | `error: Code splitting is currently only supported when format is set to "esm"`. |
| E15 | `--entry-naming=../[name].[ext]` | Writes `index.js` outside `--outdir`. `--root` that does not contain the entry: `_.._/y/index.js` inside `--outdir`. Two entries named alike without `[dir]`: build fails with a note to add `[hash]`. |
| E16 | `--define=A="x"` and `--define=A:"x"` | Same output: both forms accepted. `--loader=.png:dataurl` writes no file (what it inlines: E40); `--loader=.png:nope` fails `invalid loader "nope"`; `--target=bogus` fails with exit status 1, before Bun writes any file, printing nothing to stdout and to stderr exactly the line `error: Invalid Argument ''`, which names neither the flag nor the value: `--target bogus`, `--target=Bun` and `--target=` print the same line, the flag before or after the entry point, with `--outdir` or `--outfile`, where `--target=bun` builds (run 2026-11-30, eighteenth analysis, finding U1). `--public-path=https://cdn.example/` prefixes the asset URL and the `sourceMappingURL`. `--define=process.env.PUBLIC_API="https://api.example"`, a value holding `:` as in the contract's example, inlines `"https://api.example"` (run 2026-11-29, sixth analysis, finding M1): the value is everything after the first `=`. Run again 2026-11-30 (eighteenth analysis follow-up, Part 6), with `index.ts` importing `./dep.ts` and `--outdir`: each value S1 documents builds, `--target` `browser`, `bun` and `node`, `--format` `esm`, `cjs` and `iife`, `--sourcemap` `none`, `linked`, `external` and `inline`, and `--packages` `bundle` and `external`; other values fail with exit status 1 before Bun writes a file: `--format=bogus` (also `ESM` and an empty value) with `error: Invalid value for --format: "<v>". Must be 'esm', 'cjs', or 'iife'.`, `--sourcemap=bogus` (also `true`, `false` and `Linked`, and `bogus` with `--compile`) with `error: Invalid sourcemap setting: "<v>"`, `--packages=bogus` (also `External` and an empty value) with `error: Invalid packages setting: "<v>"`, and `--target=bun-linux-x64` without `--compile` with `error: Invalid Argument ''`. `--format=internal_bake_dev`, which bun.com does not document, builds, with `warn: --format=internal_bake_dev is for debugging only, and may experience breaking changes at any moment`; `--sourcemap=` with an empty value builds as `linked`. `bun build --help` lists `--target` `"browser", "bun" or "node"`, `--format` `"esm", "cjs" and "iife" are supported`, `--sourcemap` `'linked', 'inline', 'external', or 'none'` and `--packages` `"external", "bundle" is supported`. |
| E17 | `--compile` for the host without `--compile-executable-path`, network blocked (`unshare -rn`) | Works (Bun embeds itself). With `--target=bun-linux-x64 --compile-executable-path=<the same bun>` the bytes differ from that, so the rule always passes both. |
| E18 | `--compile --target=bun-linux-x64-musl` without `--compile-executable-path`, network blocked | `Failed to download 'bun-linux-x64-musl-v1.4.4': DNSResolveFailed`. With it: an ELF for `/lib/ld-musl-x86_64.so.1`, offline. |
| E19 | `--compile` for each of `bun-linux-x64`, `-arm64`, `-x64-musl`, `-arm64-musl`, `bun-darwin-x64`, `-arm64`, `bun-windows-x64`, each with its pinned binary, in two directories | All seven build offline; each pair is byte-identical. `bun-darwin-aarch64` is accepted as well as `bun-darwin-arm64`. Run on the Linux x64 host only; the macOS and Windows execution platforms are recorded by the CI runs on `macos-latest` and `windows-latest` (R15). |
| E20 | `--target=bun-windows-x64` with the Linux binary as `--compile-executable-path` | `Error initializing PE file: InvalidDOSSignature`: the target must match the binary. Omitting `--target` with a musl binary gives other bytes than passing it. |
| E21 | `--outfile=out/app.exe` and `--outfile=out/w2` for Windows | `app.exe` kept; `w2.exe` written (Bun appends `.exe`). |
| E22 | `--compile --sourcemap=<mode>` | `none`: the executable only; `inline`, `external`, `linked`: also `<outfile>.map` (`app.map`; `app.exe.map` for Windows). `--splitting`, CSS and a PNG are embedded (`/$bunfs/root/i-<hash>.png`); no other file. Two entry points are accepted; the first runs. |
| E23 | Isolated layout: `node_modules/.bun/a@1.0.0/node_modules/a` linked from `pkg/node_modules/a` | Comment `// node_modules/.bun/a@1.0.0/node_modules/a/index.js`; map source `../node_modules/.bun/a@1.0.0/node_modules/a/index.js`: Bun names the link target. |
| E24 | `--define=A=<v>` for values that are not JSON | `not json` and `x y` are inlined as strings (`console.log("not json")`), `foo.bar` as an expression (`console.log(foo.bar)`); `{` fails with `error: Expected "}" but found end of file` at `defines.json:1:1` and exit status 1. |
| E25 | Imports of `addon.node` and `mod.wasm` (a few arbitrary bytes each) | `--target=bun` and `node`: both copied as assets `addon-<hash>.node`, `mod-<hash>.wasm` at the outdir root; the bundle `__require`s the `.node` asset and holds the `.wasm` asset's path. `--target=browser`: `error: Loading .node files won't work in the browser. Make sure to set target to "bun" or "node"`. |
| E26 | Nearest `package.json` of a local module `side.ts` imported for its side effect only | `{"sideEffects": false}`: the bundle is unchanged (`side.ts` kept); `{"type": "commonjs"}`: `side.ts` is wrapped in `__commonJS`. |
| E27 | `.tsx` with JSX, no `tsconfig.json`, no `react` package | `error: Could not resolve: "react/jsx-dev-runtime"`; with `--packages=external` the bundle keeps `import { jsxDEV } from "react/jsx-dev-runtime"`, and with an ancestor `tsconfig.json` (`"jsx": "react-jsx"`, `"jsxImportSource": "leak"`) it imports `leak/jsx-dev-runtime`. |
| E28 | Redone 2026-11-29 (review of the redesign, Part 6) with non-empty inputs, replacing the run of 2026-11-27, whose empty or few-byte files showed nothing about most loaders (its `sqlite` result, "an empty file inlines `{}`", showed nothing about a database; `dataurl` and `base64` are now E40, `sh` E40, `sqlite` E41). For each other loader of S8, one entry importing a non-empty file in the usage S8 documents, its default extension (`data.mjs` for `js`, then `.jsx`, `.ts`, `.tsx`, `.json`, a `.jsonc` holding a comment and a trailing comma, `.toml`, `.yaml`, `.xml`, `.txt`, `style.css`, a valid PNG for `file`, `addon.node` for `napi`, `page.html` holding a `<script>` for `html`), and the same file under another extension mapped with `--loader=.x<loader>:<loader>`; `--outfile` and `--packages=external` for the loaders that inline, `--outdir` for the others; `--target` `browser` and `bun` | Default extensions: `js`, `jsx`, `ts`, `tsx`, `json`, `jsonc`, `toml`, `yaml`, `xml` and `text` inline the content with `--outfile` (`var data_json_default = { kind: "json-loader", n: 42 }`; the `.jsonc` comment and trailing comma dropped; `jsx` and `tsx` call `jsxDEV`, imported from `react/jsx-dev-runtime`). `css` writes `<entry>.css` beside the bundle and `file` an asset `logo-<hash>.png`, for both targets; `napi` with `--target=bun` copies `addon-<hash>.node` and `__require`s it, with `browser` it fails (E25); `html` with `--target=bun` writes `page-<hash>.js` and `page.html` and inlines the manifest object S8 describes, with `browser` it fails with `No matching export in "app/page.html" for import "default"`. A mapped extension is handled as the default one is (the same inlined value, or the same kind of file under the mapped extension) for each of these loaders except `jsonc`: `--loader=.xjsonc:jsonc` fails with `error: JSON does not support comments`, so that mapping does not take effect. |
| E29 | `--entry-naming` with an empty `[dir]` (one entry, or an entry at the first common ancestor) in the middle of the template | `out/[dir]/[name].[ext]` writes `out/main.js`; `a/[dir]/b/[name].[ext]` writes `a/b/main.js`; with entries `app/x/main.ts`, `app/y/index.ts`, `app/top.ts`, `out/[dir]/[name].[ext]` writes `out/x/main.js`, `out/y/index.js`, `out/top.js`: Bun drops an empty `[dir]` segment wherever it stands. |
| E30 | Bazel 9.2.0: `bazel aquery --output=jsonproto 'mnemonic("CanaryAction", //:blocked + //:open)'` in a workspace whose test rule registers one `ctx.actions.run` with `mnemonic = "CanaryAction"`, with `execution_requirements = {"block-network": ""}` for `//:blocked` and without it for `//:open` | The `actions` entry of `//:blocked` holds `"executionInfo": [{"key": "block-network"}]`, the empty value left out; that of `//:open` has no `executionInfo` key. An action names its target by `targetId`, which `targets[]` maps to a `label`. `--output=text` prints `ExecutionInfo: {block-network: ''}` for `//:blocked`. No longer used since the redesign (Part 6). |
| E31 | `.env` (`LEAK=dotenv`, `NODE_ENV=production`) and `bunfig.toml` (`[define]` `LEAKED = "\"bunfig\""`), each alone and both, either in `app/` beside the entry `app/main.ts` (which prints `process.env.NODE_ENV`, `process.env.LEAK` and `LEAKED`) or in its parent `W`; `bun build` and `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun>`, run with working directory `W` (entry `app/main.ts`) and `W/app` (entry `main.ts`), with and without `--env=inline` | Bun reads both files only from its working directory: run from `W/app`, the files in `app/` take effect and those in `W` do not; run from `W`, the files in `W` take effect and those in `app/` do not. The `bunfig.toml` `[define]` applies with or without `--env` (`LEAKED` becomes `"bunfig"`; the executable's bytes change). The `.env` changes neither the bundle nor the executable without `--env`: its `NODE_ENV=production` leaves `"development"`, unlike a `NODE_ENV` in Bun's process environment (E8); with `--env=inline` the bundle holds `"production"` and `"dotenv"` and the executable's bytes change, and `--no-env-file` undoes both. `--target=bun` and `node` give the same as the default `browser`. |
| E32 | `--compile --target=bun-windows-x64 --compile-executable-path=<pinned bun.exe> --outfile=out/app.exe` with `--sourcemap=external`, `linked`, `inline` and `none`; then `--outfile=out/w2 --sourcemap=external` | `external`, `linked`, `inline`: `app.exe` and `app.exe.map`; `none`: `app.exe` only. With `--outfile=out/w2`: `w2.exe` and `w2.map`, so the map is named after the `--outfile` given, not after the file Bun writes; `bun_compile` passes `<name>.exe` (R10) and so predicted `<name>.exe.map` (superseded: since the redesign no map is declared, R10, Part 6). |
| E33 | `--compile` of an entry importing `style.css` and `logo.png` (a PNG signature and ten bytes), without `--sourcemap`, for `--target=bun-linux-x64` with the pinned Linux Bun and for `--target=bun-windows-x64` with the pinned `bun.exe` | Only `<outfile>` is written (`assets`, `assets.exe`): no `.css` file and no asset file. The Linux executable runs and prints the PNG's import as `/$bunfs/root/logo-<hash>.png`, and its bytes hold `/$bunfs/root/assets.css`: Bun embeds both. |
| E34 | Bazel 9.2.0, the layout of rules_js and rules_esbuild (P5, P8), in a scratch workspace: rules that copy each source into the bin directory with an action, lay out packages under `bazel-bin/node_modules` (one store tree linked with `ctx.actions.symlink`, as rules_js links it, and one linked by a relative link, as Bun's isolated install links it), and run the pinned Bun in one action per target with working directory `bazel-out/k8-fastbuild/bin`, as `bun build app/c.tsx --outdir=app/<target> --sourcemap=external`; the workspace root holds an undeclared `package.json` (`"type": "commonjs"`, `"sideEffects": false`), `tsconfig.json` (`jsxFactory`, `paths` for `@alias/mod`), `bunfig.toml` (`preload`, `[define]`), `.env` and `node_modules/undeclared-pkg`; `bazel build --keep_going` with Bazel's default strategy, `linux-sandbox` | Bun follows the sandbox's links to the execution root's real files. Each target writes its bundle and map under `<outdir>/_.._/` (the segment nine times) `execroot/_main/bazel-out/k8-fastbuild/bin/app/` instead of `<outdir>/`; comments read `// ../../../../../../../../execroot/_main/bazel-out/k8-fastbuild/bin/app/side.ts` and map `sources` `../../../../../../../../../../execroot/_main/…`, paths outside the sandbox that the oracle run does not have; and the undeclared root `tsconfig.json`'s `paths` resolve `@alias/mod` to the workspace's own `leak_alias.ts` through `execroot/_main` (`// ../…/ws/leak_alias.ts`). `--preserve-symlinks` before or after `build`, and with `--preserve-symlinks-main`, give the same layout; `--config=<empty file>` and `--no-env-file` change none of it; `--tsconfig-override=<a {} file>` stops only the `paths` leak; a `{}` `package.json` at the bin root changes nothing. A declared `dapp/tsconfig.json` (`jsxFactory`, `paths`) and `dapp/package.json` (`"type": "commonjs"`) take effect (`DECLH`, `side2.js` wrapped in `__commonJS`), with the same execution-root paths in comments. With `--experimental_use_hermetic_linux_sandbox`, an experimental flag of the Linux sandbox and not Bazel's default, `//app:c_a` equals the oracle run's bytes. |
| E35 | E34's workspace and targets built with `--spawn_strategy=local`; outside Bazel, a `package.json` with `"type": "commonjs"` at `_main/` above Bun's working directory `_main/bazel-out/k8-fastbuild/bin`, at `_main/` above `_main/x/y/bin`, and as a link `_main/package.json` | Outputs land in `<outdir>/` with comments relative to the working directory, but Bun reaches the workspace's undeclared root files through `execroot/_main`, which links the workspace's top-level entries: `import u from "undeclared-pkg"` bundles `ws/node_modules/undeclared-pkg/index.js` (`// ../…/ws/node_modules/undeclared-pkg/index.js`), and the same command run in the execution root's bin directory applies the root `tsconfig.json`'s `jsxFactory` and `paths` (`LEAKH`, `leak_alias.ts`). Each of the three `package.json` layouts outside Bazel wraps `side2.js` in `__commonJS`. bun.com documents no option that stops the upward search for `package.json` and `node_modules` (S5, R4); `--tsconfig-override` replaces only the `tsconfig.json`. The driver's own Bun process, started in the execution root without `--config` and `--no-env-file`, read the root `.env` (its environment held `NODE_ENV=production` and `LEAK=dotenv`) and the root `bunfig.toml` (its `preload` ran). |
| E36 | E34's targets built by a driver that runs `Bun.build()` in its own process, working directory the bin directory, with an `onResolve({ filter: /.*/ })` plugin modeled on rules_esbuild's `bazel-sandbox` plugin (P5): it resolves each path with `Bun.resolveSync` and maps a result outside `bazel-out/<config>/bin/` back into the sandbox's bin directory; the same driver run outside Bazel; outside Bazel, a variant that leaves the entry point to Bun | Sandboxed, the outputs land in `<outdir>/` and equal the same plugin's run outside Bazel byte for byte (`//app:c_b_plugin`, `//dapp:d_b_plugin`, `//u:ub_plugin`), but only because the callback also runs for the entry point (`kind: "entry-point-build"`, `importer: ""`, `resolveDir: "."`) and the plugin reads `kind` and `resolveDir`: bun.com documents the callback's `path` and `importer`, for "each module import it finds" (S12), and nothing of entry points, `kind` or `resolveDir`. With the plugin, a declared `tsconfig.json`'s JSX settings take no effect (`jsxDEV` where the same build without a plugin writes `DECLH`), also when the `tsconfig` option names the file, and neither does a declared `package.json`'s `"type": "commonjs"` (`side2.js` not wrapped); the variant that leaves the entry point to Bun keeps the JSX settings and still drops `"type"`. Unsandboxed, `undeclared-pkg` resolves outside the bin directory and the plugin fails the build. |
| E37 | `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun> --outfile=out/<mode>/app d/app.ts`, where `d/thrower.ts` throws and `d/app.ts` prints the error's stack, for `--sourcemap` `none`, `external`, `linked` and `inline`, and `Bun.build({ entrypoints: ["d/app.ts"], compile: { target: "bun-linux-x64", outfile: "out/api/app", executablePath }, sourcemap: "external" })`; each executable run with `env -i` from another directory after the `<outfile>.map` Bun wrote beside it (E22) was deleted | `none`: `at thrower (/$bunfs/root/app:5:18)`. `external`, `linked`, `inline` and the API build: `at thrower (d/thrower.ts:5:13)`, `at main (d/app.ts:5:5)`: the executable maps its stack traces to the sources with the map it embeds (S2), without `<outfile>.map`. |
| E38 | `bun --config=<empty file> --no-env-file build app/main.ts --outfile=out/b/main.js` with `--sourcemap=inline`, `linked` (also with `--public-path=x`) and `external`; without `--sourcemap`, the same for an entry importing `style.css` and `logo.png`, one importing `style.css` only and one importing `logo.png` only | `inline`: `out/b/main.js` only. `external`: `error: cannot use an external source map without --outdir`, exit status 1. `linked`: exit status 0, but Bun writes `app/main.js` and `app/main.js.map` beside the entry, not at `--outfile`, the bundle ending in `//# sourceMappingURL=main.js.map` (`xmain.js.map` with the public path). CSS, alone or with the PNG: `error: Multiple files share the same output path` (`./main.js`, with the note "consider adding '[hash]' to make filenames unique"), exit status 1; PNG only: `error: cannot write multiple output files without an output directory`, exit status 1. The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E39 | E38's file-mode imports repeated on 2026-11-29 (review of the redesign, Part 6), and the same with `--outfile` for entries importing `addon.node` and `mod.wasm` (`--target=bun`), `note.xtxt` mapped with `--loader=.xtxt:file`, `page.html` (`--target=bun`), and a database with `with { type: "sqlite", embed: "true" }` (`--target=bun`, E41) | CSS, alone or with the PNG: `error: Multiple files share the same output path` (`./main.js`, the note "consider adding '[hash]' to make filenames unique"), as in E38; the PNG, the `.node`, the `.wasm`, the mapped `.xtxt` and the embedded database: `error: cannot write multiple output files without an output directory`; the HTML import: `error: Multiple files share the same output path` (`from input app/page.html`). Each exits with status 1 and writes no file, while the same command for an entry without such an import writes `out/<case>/main.js`. The empty `BUN_INSTALL_CACHE_DIR` stays empty. bun.com documents none of these failures (S1, S8, S9, S11; Part 4, D4). |
| E40 | An entry importing `data.xpng` (a valid PNG) with `--loader=.xpng:<l>` for each of `dataurl`, `binary`, `base64`, `copy` and `empty` (S11), with `--outfile` and with `--outdir`; an entry importing `data.xsh` with `--loader=.xsh:sh`; an entry importing `script.sh` (`echo hello from shell`) with no `--loader` | `dataurl`, `base64`: exit status 0 and `var data_default = "";` in both modes, the PNG's bytes nowhere and no message. `binary`, `copy`, `empty`: `error: invalid loader "<l>", expected one of:`, a list naming `jsx js ts tsx css file json jsonc toml wasm napi base64 dataurl text bunsh sqlite sqlite_embedded html yaml json5 md xml`, exit status 1. `--loader=.xsh:sh`: handled as the `file` loader, `data-<hash>.xsh` copied as an asset with `--outdir`, and `cannot write multiple output files without an output directory` with `--outfile`. `script.sh` by its default extension: `var script_default = "";`, exit status 0. |
| E41 | A SQLite database `my.db` (8,192 bytes, one table holding the row `sqlite-row`, written with the pinned Bun's `bun:sqlite`) imported with `with { type: "sqlite" }`, with `with { type: "sqlite", embed: "true" }`, as `my.xsqlite` with `--loader=.xsqlite:sqlite` and no attribute, and as `my.db` with no attribute; `bun build` with `--target` `bun`, `node` and the default `browser`, with `--outdir` and `--outfile`; `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun>`, each executable run with `env -i` from a directory holding no database | `type: "sqlite"` with `--target=bun`: the bundle keeps `import db from "./my.db" with { type: "sqlite" };` and the database stays outside the outputs, as S8 documents, with `--outfile` and `--outdir` alike and no absolute path; with `node` or `browser` the bundle keeps `import db from "./my.db";`, the attribute dropped; compiled, the executable fails at run time with `Cannot find module './my.db' from '/$bunfs/root/app'`, Bun resolving the database from the working directory (S2). `embed: "true"` with `--target=bun`: with `--outdir` the database is copied as `my-<hash>.db`, read with `import.meta.require("./my-<hash>.db", { type: "sqlite" }).db`; with `--outfile`, `cannot write multiple output files without an output directory` (E39); compiled, the executable holds `/$bunfs/root/my-<hash>.db` and prints `{ x: "sqlite-row" }` in the other directory; with `browser`, `error: To use the "sqlite" loader, set target to "bun"`. `--loader=.xsqlite:sqlite` without the attribute: the bundle holds `import.meta.require("<absolute path of the source>/my.xsqlite", { type: "sqlite" })`, and so does the executable, which opens the database at that path; with `browser`, the same error. `my.db` without the attribute: the `file` loader, an asset `my-<hash>.db`. |
| E42 | rules_js's `patch_node_fs` (P11) in a Bun process: a script run by the pinned Bun replaces `lstat`, `lstatSync`, `readlink`, `readlinkSync`, `realpath`, `realpathSync`, `readdir`, `readdirSync`, `opendir`, `opendirSync`, `stat` and `statSync` of `node:fs`, and the same functions of `fs.promises`, with functions that record the call and throw, then runs `Bun.build({ entrypoints: ["pkg/a.ts"], outdir: "out" })`, where `pkg/a.ts` is a link to `../real/a.ts`, which imports `./b` | The build succeeds with no call to a replaced function, follows the link and writes `out/_.._/real/a.js` (comments `// real/b.ts`, `// real/a.ts`), as in E4: Bun's bundler neither resolves nor reads through the JavaScript `fs` functions that rules_js's patch replaces. |
| E43 | An entry importing, by their default extensions, `c.json5` (a comment, a single-quoted string, a hexadecimal number, trailing commas), `doc.md` and `notes.markdown`; `bun build` with `--outfile` and with `--outdir`, `--target` `browser` and `bun`; the same files as `m.xjson5` and `m.xmd` with `--loader=.xjson5:json5 --loader=.xmd:md`; `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun>` of the first entry, run from another directory | Each build writes the bundle only and inlines each file: the `.json5` as an object (`var c_default = { kind: "json5-loader", n: 42, list: [1, 2] }`, the comment and trailing commas dropped), the `.md` and the `.markdown` as a string of HTML (`<h1>Title</h1>\n<p>hello <em>md</em> and <strong>bold</strong></p>\n`, `<ul>\n<li>item one</li>…`); the `browser` and `bun` bundles differ only in Bun's `// @bun` line. The mapped extensions give the same values, through the loader names `json5` and `md`, which bun.com does not document (S8; E40's list). The executable is the only file written and prints the same three values. |
| E44 | `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun>` with the options of S2's second-round re-read: an entry printing the import of `logo.png` with no `--asset-naming` and with `[name].[ext]`, `assets/[name].[ext]` and `../[name].[ext]`; an entry printing the import of `README.md` with `--loader=.md:text` and without it; an entry printing the import of `note.xtxt` with `--loader=.xtxt:file` and with each of the six loaders of R6; an entry holding a function with long names, a temporary and a dead branch, with each of `--minify-whitespace`, `--minify-syntax` and `--minify-identifiers`, the three together, and `--minify`; each executable run with `env -i` from another directory | Every build that succeeds writes `<outfile>` and nothing else. `--asset-naming` names the embedded asset: `/$bunfs/root/logo-18g3ga87.png` without it, `/$bunfs/root/logo.png`, `/$bunfs/root/assets/logo.png` and `/$bunfs/root/../logo.png`, no asset file written anywhere. `--loader=.md:text` prints the Markdown as written (`"# Readme\n\nraw *text*\n"`), without it Bun's `md` loader gives HTML (E43); `.xtxt:file` embeds `/$bunfs/root/note-wtd14pyw.xtxt`. Of R6's six: `dataurl` and `base64` exit with status 0 and the executable prints an empty line, `sh` embeds the file as `file` does, and `binary`, `copy` and `empty` fail with `error: invalid loader` and exit status 1, as E40 shows without `--compile`. Each kind of minification gives an executable with bytes of its own that prints `5`; the three together give the bytes of `--minify`; without `--compile` each flag changes the bundle as its name says (whitespace dropped; the temporary and the dead branch dropped; `function u(n, r)`). The empty install cache stays empty. |
| E45 | An entry importing `mod.wasm` and requiring `addon.node`, with `--outdir` and `--target` `node` and `bun`; entries importing `mod.wasm` (`--target` `bun` and `node`) and `page.html` (`--target=bun`) with `--outfile` | `--target=node`: `addon-h1fv52vp.node` and `mod-4swqeqke.wasm` beside `native.js`, which `__require`s the `.node` asset and holds the `.wasm` asset's path (`"./mod-4swqeqke.wasm"`): the same files as with `--target=bun` (E25). With `--outfile`, the `.wasm` imports fail with `error: cannot write multiple output files without an output directory` and the HTML import with `error: Multiple files share the same output path` (`from input app/page.html`), each with exit status 1 and no file written, as in E39. |
| E46 | Bazel 9.2.0 (`.bazelversion`) on a Linux x64 host (WSL2), on this branch's tree before the feature's code (`6c419eb` with the design files), in new output bases: `bazel test //... --spawn_strategy=linux-sandbox --nosandbox_default_allow_network --keep_going` in the root module and in `e2e/smoke`; then, in the same output bases, the same commands with `--strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local` | With `linux-sandbox` named alone: in the root module 361 tests pass, 135 of its 500 fail to build and 4 are skipped (incompatible with the host); in `e2e/smoke` 2 of 5 pass and 3 fail to build. Every build failure is a `CopyFile` (36,826 errors) or `CopyToDirectory` (100) spawn that "cannot be executed with any of the available strategies: [linux-sandbox]", bazel-lib's `no-sandbox` actions (B22). With the three copy mnemonics given `local`: in the root module 496 tests pass and 4 are skipped (the run's spawns: 37,006 `local`, which only the three copy mnemonics may use, and 137 `linux-sandbox`, beside the first run's 887); in `e2e/smoke` 5 of 5 pass. No other spawn needed a strategy other than `linux-sandbox`. |
| E47 | CI run 45844059685 (event `pull_request`, branch `007-close-006-followups`, head `6c419eb`, the commit this branch starts from; 2026-11-26; conclusion `success`), its job logs read with `gh api repos/<owner>/rules_bun/actions/jobs/<job>/logs` | `network-denied (.)` (job 139992985062): image `ubuntu-26.04` (runner image `ubuntu26/20261116.202`), `bazel test //... --nosandbox_default_allow_network` ending in `INFO: 72550 processes: 34881 internal, 37006 local, 1024 processwrapper-sandbox.`; `network-denied (e2e/smoke)` (139992984950): `ubuntu-26.04`, `INFO: 87 processes: 57 internal, 24 local, 8 processwrapper-sandbox.`; `test (ubuntu-latest, .)` (139992985278) and `manifest-only (.)` (139992984360, its first `bazel test`): the same summary as `network-denied (.)`; `coverage` (139992984789): `27 processes: 18 internal, 2 local, 6 processwrapper-sandbox, 1 worker.`; `test (ubuntu-latest, e2e/smoke)` (139992985113) and `manifest-only (e2e/smoke)` (139992985135): disk and action cache hits, `internal` and `local` spawns only; `test (macos-latest, .)` (139992985072): `macos-26-arm64`, `INFO: 72529 processes: 34875 internal, 1022 darwin-sandbox, 36994 local.` None of the seven Linux jobs read ran a spawn in the Linux sandbox, all on `ubuntu-26.04`, and no line of their logs says so other than the summaries (B4's fallback; B21, B23). The root module's 37,006 `local` spawns are as many as E46's, bazel-lib's `no-sandbox` copies (B22). |
| E48 | As E38: `pkg/a.ts` importing `./sub/b.ts`, `--outfile=bazel-out/k8-fastbuild/bin/pkg/app.js` (the target name `app`) with `sourcemap` unset, `none`, `inline`, `linked` and `external`, in two directories of different absolute depth; the package also holds a source `pkg/app.js` | Unset, `none`, `inline`: `bazel-out/k8-fastbuild/bin/pkg/app.js` only, byte-identical across the two directories, with comments relative to the working directory (`// pkg/sub/b.ts`); the inline map's `sources` are `["pkg/sub/b.ts", "pkg/a.ts"]`, relative to the working directory, not to the bundle. `external`: `error: cannot use an external source map without --outdir`, exit status 1. `linked`: exit status 0, but Bun writes `pkg/app.js` and `pkg/app.js.map` beside the entry, overwriting the source `pkg/app.js`, and nothing at `--outfile` (as E38). |
| E49 | The same files with `--outdir=bazel-out/k8-fastbuild/bin/pkg --entry-naming=app.js` and `sourcemap` unset, `none`, `inline`, `linked` and `external`, in the two directories; entries importing `style.css` (also with `--sourcemap=linked`), `logo.png`, both, `addon.node` and `mod.wasm` (`--target=bun`), `note.xtxt` with `--loader=.xtxt:file`, `page.html` (`--target=bun`) and a database `with { type: "sqlite", embed: "true" }` (`--target=bun`), also with the template `app.[ext]` and with none; an entry of each of the eight extensions of FR-002 with `--format` `esm`, `cjs` and `iife` and `--target` `browser`, `node` and `bun`, `--sourcemap=linked`; the templates `a[x].js`, `a[name].js` and `dist/app.js` | Unset, `none`, `inline`: `app.js` alone under the output directory; `linked`, `external`: `app.js` and `app.js.map`, the bundle ending in `//# debugId=<id>` and, for `linked`, `//# sourceMappingURL=app.js.map`; the map's `sources` are `["../../../../../pkg/sub/b.ts", "../../../../../pkg/a.ts"]`, relative to the map as in E1, and so are the inline map's; every file is byte-identical across the two directories; without a map the bundle equals E48's `--outfile` bundle byte for byte. CSS (alone, with the PNG, with `linked`) and HTML: `error: Multiple files share the same output path`, `./app.js` from `pkg/css.ts` twice (from `pkg/html.ts` and `pkg/page.html`), with the note "entry naming is './app.js', consider adding '[hash]' to make filenames unique", exit status 1, no file; with `app.[ext]` the CSS import writes `app.js` and `app.css`, with no template `css.js` and `css.css`. PNG, `.node`, `.wasm`, the mapped `.xtxt` and the embedded database: exit status 0, `app.js` and the asset beside it (`logo-2ms96h5b.png`, `addon-e5wbqyjx.node`, `mod-4swqeqke.wasm`, `note-6ymrnznx.xtxt`, `my-ts9fdkx5.db`). All 24 combinations of extension, format and target write `app.js` and `app.js.map`. `a[x].js` writes `a[x].js`, `a[name].js` writes `aa.js` (the token replaced), `dist/app.js` writes `dist/app.js`. The empty `BUN_INSTALL_CACHE_DIR` stays empty. (Corrected in the fourth round of the review: these runs wrote each case under `bazel-out/k8-fastbuild/bin/<case>/pkg`, one directory deeper than the command above, hence five `..`; with `--outdir=bazel-out/k8-fastbuild/bin/pkg` the map's `sources` start with four, E52.) |
| E50 | `bun build --help`; `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun> --outfile=out/<case>/app cli/app.ts` for an entry printing `process.execArgv`, its arguments and `typeof Bun.unsafe.setJITPolicy`: with no option, `--compile-exec-argv="--smol --user-agent=MyBot"`, `--compile-exec-argv=--smol`, `--compile-exec-argv=--smol --compile-exec-argv=--user-agent=X`, `--compile-exec-argv='--user-agent="My Bot" --smol'`, `--compile-exec-argv=` (empty), the first value with two spaces, `--compile-jit-policy=` `8`, `2`, `1.5`, `1`, `0.5`, `0`, `-1` and `abc`, `--compile-exec-argv=--smol --compile-jit-policy=8`, `--trim`, and `--disallow-code-generation-from-strings` (also for an entry printing `eval("1+1")`); in two directories of different depth, each executable run with `env -i` from another directory | `bun build --help` lists `--compile-exec-argv=<val>`, "Prepend arguments to the standalone executable's execArgv", and `--compile-jit-policy=<val>`, "JIT tier-up threshold scale the executable starts with (default 1 = normal; see Bun.unsafe.setJITPolicy)", and neither `--trim` nor `--disallow-code-generation-from-strings`, which `bun --help` does not list either. Each build that succeeds writes `out/<case>/app` and nothing else, byte-identical across the two directories. `process.execArgv` is `["--smol","--user-agent=MyBot"]`, `["--smol"]`, `["--user-agent=X"]` (the second flag replaces the first), `["--user-agent=\"My","Bot\"","--smol"]` (split at spaces, quotes kept), `[]` for the empty value, whose bytes are those of no option, and `["--smol","--user-agent=A"]` for two spaces; the program's own arguments follow as given. `--compile-jit-policy` `8`, `2` and `1.5` give executables with bytes of their own, `1` the bytes of no option; `0.5`, `0`, `-1` and `abc` fail with `error: Invalid value for --compile-jit-policy: "<v>". Must be a number >= 1`, exit status 1; `Bun.unsafe.setJITPolicy` is a function. `--trim` and `--disallow-code-generation-from-strings` exit with status 0 and give the bytes of no option, and `eval("1+1")` prints `2`. The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E51 | Bazel 9.2.0 in a scratch workspace: a rule declaring `ctx.label.name + ".js"` with `ctx.actions.declare_file`, its target `app` in a package whose source `app.js` is exported with `exports_files`, and an executable rule taking both into its runfiles; a rule whose `attr.output` is given `out = "app.js"`, target `app`, in a package with a source `app.js`, exported and not; `bazel info install_base` and a listing of that directory | The declared `app.js` builds with no message; the consumer's runfiles hold one `pkg/app.js`, the source file, and not the bundle, again with no message. The predeclared `app.js` fails at loading with `Error in pre: generated file 'app.js' in rule 'app' conflicts with existing source file` when the source is exported, and builds when it is not. `bazel info install_base` names `<output user root>/install/<hash>`, which holds the `linux-sandbox` executable (R14). |
| E52 | As E49, in the two directories, `--outdir=bazel-out/k8-fastbuild/bin/pkg --entry-naming=app.[ext]`, the template with the `[ext]` S11 requires, for an entry of each of the eight extensions of FR-002 importing `./sub/b.ts`, each with `--format` `esm`, `cjs` and `iife`, `--target` `browser`, `node` and `bun`, and `sourcemap` unset, `inline`, `linked` and `external` (288 builds); the 216 builds with `sourcemap` unset, `linked` or `external` again with E49's `--entry-naming=app.js` | Every build exits with status 0 and writes `app.js` alone (unset, `inline`) or `app.js` and `app.js.map` (`linked`, `external`), each file byte-identical across the two directories: `[ext]` is `js` for every extension, `format` and `target`. Against the template `app.js` the builds without a map are byte-identical; with a map only the `debugId` differs, in the bundle's `//# debugId=` comment and in the map, so the oracle run must pass the rule's template, as it does (R15). The map's `sources` are `["../../../../pkg/sub/b.ts", "../../../../pkg/e_ts.ts"]`, relative to the map. The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E53 | As E52 (`--entry-naming=app.[ext]`), entries importing: `style.css` (with `sourcemap` unset, `none`, `inline`, `linked` and `external`; with `--format` `cjs` and `iife`; with `--target` `bun` and `node`; with `--minify`); two CSS files; `style.css` from an entry of each of the eight extensions with each `format` and `target`, `sourcemap` unset and `linked` (144 builds); `style.css` and `logo.png`, also with `--asset-naming=zz-[name].[ext]`; `logo.png` (unset, `linked`); `page.html` (a module script `./client.ts`) with `--target` `bun`, `node`, `browser` and unset, and `bun` with `linked`; `addon.node` (`bun`, `node`), `mod.wasm` (`bun`), `note.xtxt` with `--loader=.xtxt:file` and a database with `embed: "true"` (`bun`); the CSS entry also with the templates `app.js`, `[name].[ext]` and `[name]-[hash].[ext]` | CSS: exit status 0, `app.js` and `app.css` (and `app.js.map` for `linked` and `external`; no map for the CSS) in every combination, byte-identical across the two directories, Bun's summary listing `app.js (entry point)` and `app.css (asset)`; with `--asset-naming=zz-[name].[ext]` the PNG is `zz-logo.png` and the CSS bundle still `app.css`; with the template `app.js`, `error: Multiple files share the same output path` (E49); `[name].[ext]` gives `css.js` and `css.css`, `[name]-[hash].[ext]` `css-42yrqxdh.js` and `css-zm0tq3q2.css`. The CSS bundle is named by the entry template, its `[ext]` `css`, not by the asset template. HTML with `bun` or `node`: exit status 0, `app.js`, `app.html` and `page-ch5vcx14.js`, each listed as `(entry point)`, with `linked` also `app.js.map` and `page-ch5vcx14.js.map`; with `browser` or no `--target`: `error: No matching export in "pkg/page.html" for import "default"`, exit status 1, no file. PNG, `.node`, `.wasm`, the mapped `.xtxt` and the database: exit status 0, `app.js` and the asset under its hashed name (`logo-2ms96h5b.png`, `addon-1kd3e1yf.node`, `mod-4swqeqke.wasm`, `note-8mb3nsv1.xtxt`, `my-ts9fdkx5.db`). The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E54 | A workspace `proj` whose members are `app`, depending on `phantom-user@1.0.0`, and `other`, depending on `b@1.0.0` (the archives of `bun/tests/npm/registry/archives/`, feature 003's; `phantom-user` requires `b` without declaring it), installed by the pinned Bun with `linker = "isolated"` from a loopback registry; then `bun --config=<empty file> --no-env-file build app/main.ts --outdir=out` for an entry that calls `phantom-user`; the same with `[install] hoist = false` | Default: `node_modules/.bun/node_modules/` holds the links `b` and `phantom-user`, `b` is linked only there and in `other/node_modules`, the root `node_modules` holding only `.bun`, and the build bundles `b`, exit status 0. With `hoist = false`: no `node_modules/.bun/node_modules`, and the build fails with `error: Could not resolve: "b". Maybe you need to "bun install"?` at `node_modules/.bun/phantom-user@1.0.0/node_modules/phantom-user/index.js:2:32`, exit status 1. The fallback of S3's `install.hoist` is what resolves the phantom import. |
| E55 | Bazel 9.2.0 started with `--nosystem_rc --nohome_rc` in a scratch workspace: a rule with `entry_point = attr.label(allow_single_file = True)` given one file and a `filegroup` of two files; a rule with an `attr.output` `output_css` whose implementation declares and writes only a directory, as P1's and P5's directory branch does | One file builds. The `filegroup`: `in entry_point attribute of single rule //pkg:two_files: '//pkg:two' must produce a single file`, at analysis. The unwritten `attr.output`: `The following files have no generating action: pkg/d.css`, at analysis: P1 and P5 fail analysis for `output_css` with `output_dir`. |
| E56 | As E50, `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun> --outfile=cout/app` for an entry with a dynamic import, with no option, `--sourcemap` `none`, `inline`, `linked` and `external`, `--splitting` alone and with each of `inline`, `linked` and `external`, `--minify` and `--asset-naming=[name].[ext]`; for entries importing `style.css` and `logo.png`, and a database with `embed: "true"`; each executable built with `--splitting` and a source map then copied alone into another directory and run with `env -i` | No option, `none`, `--splitting`, `--minify`, `--asset-naming`, the CSS and PNG entry and the database: `cout/app` alone. `inline`, `linked`, `external`: `cout/app` and `cout/app.map`. `--splitting` with a source map: `cout/app`, `cout/app.map` and `cout/lazy-4zxgept1.js.map`, the chunk's map, the chunk itself embedded. Each such executable, alone in another directory, prints `2` and exits with status 0. The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E57 | As E56, `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun> --outfile=cout/<case>/app` for `d/app.ts`, which calls `thrower` of `d/thrower.ts` (an `Error` thrown at L5:13) and prints the error's stack, with `--sourcemap` `inline`, `linked`, `external` and no `--sourcemap`; and for `d/split.ts`, which dynamically imports `d/lazy.ts` (exporting `two = 2` and a function that calls `thrower`) and prints `two` and the stack, with `--splitting` and each of `inline`, `linked` and `external`; each `app` copied alone into another directory and run with `env -i` | `inline`, `linked`, `external`: Bun writes `app` and `app.map`; alone, each executable prints `at thrower (d/thrower.ts:5:13)` and `at main (d/app.ts:4:5)` and exits with status 0. No `--sourcemap`: `app` only, the stack naming `/$bunfs/root/app:4:18`. `--splitting` with each map: Bun writes `app`, `app.map` and `lazy-hbsx5myk.js.map`; alone, each executable prints `2`, then `at thrower (d/thrower.ts:5:13)` and `at lazyThrow (d/lazy.ts:4:3)`, and exits with status 0. The executable maps its stack traces, the chunk's too, with the map it embeds and no file beside it. The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E58 | As E53 (`--outdir=out/<case> --entry-naming=app.[ext]`), entries importing `page.html` (a module script), requiring `addon.node`, importing `mod.wasm` and importing `my.db` `with { type: "sqlite", embed: "true" }`, each with `--target` unset, `browser`, `bun` and `node` (`mod.wasm`: unset and `bun`) | HTML: unset and `browser` fail with `error: No matching export in "pkg/page.html" for import "default"`, exit status 1, no file; `bun` and `node` write `app.js`, `app.html` and `page-ch5vcx14.js`. `.node`: unset and `browser` fail with `error: Loading .node files won't work in the browser. Make sure to set target to "bun" or "node"`, no file; `bun` and `node` write `app.js` and `addon-a2z4av03.node`. `.wasm`: unset and `bun` write `app.js` and `mod-4swqeqke.wasm`. Database: unset, `browser` and `node` fail with `error: To use the "sqlite" loader, set target to "bun"`, no file; `bun` writes `app.js` and `my-7mj8cmw9.db`. In file mode the driver's error therefore applies to an HTML or `.node` import with `target` `bun` or `node` and to the database with `bun`; with another `target` Bun's own error comes first. |
| E59 | Entries `app/x/main.ts` (imports `../shared.ts`, a valid `./logo.png` and, dynamically, `./lazy.ts`) and `app/y/index.mts` (imports `../shared.ts` and, dynamically, `../x/lazy.ts`), `--outdir=out/<case>`, with no `--root`, `--root=` (an empty value), `--root=.`, `--root=app`, `--root=app/y` (also with `--sourcemap=linked`, with the one entry `app/x/main.ts`, and with `--splitting --chunk-naming=[dir]/c-[name]-[hash].[ext] --asset-naming=[dir]/a-[name]-[hash].[ext]`), `--root=other` (an existing sibling of `app`), `--root=app/x/sub` (an existing directory below both entries), `--root=app/x/deep/deeper` and `--root=app/z` (no such directory), `--root=app/shared.ts` (a file), `--root=..`, `--root=../..` and `--root=/`; one entry `app/x/pic.ts` importing `../../assets/pic.png` with `--asset-naming=[dir]/[name]-[hash].[ext]`, without `--root` and with `--root=app/x`; file mode as the rule runs it (`--entry-naming=bundle.[ext]`) for an entry importing `./style.css`, with no `--root`, with `--root=app/y` (also with `--sourcemap=linked`) and with `--root=app/x/deep`; the files outside `out/<case>` listed before and after each run | `--root=` writes the files of no `--root` (`x/main.js`, `y/index.js`): an empty value is Bun's default root, the entries' first common ancestor, not the working directory, which `--root=.` gives (`app/x/main.js`, `app/y/index.js`). `--root=app/y`: `_.._/x/main.js` and `index.js`, byte-identical when run in a second directory; with `linked` also `_.._/x/main.js.map`, whose `sources` are `["../../app/x/lazy.ts", "../../app/shared.ts", "../../app/x/main.ts"]`, relative to `--outdir` (corrected in the fourteenth analysis: not to the map, whose directory lies two levels below `--outdir`, E64); the one entry: `_.._/x/main.js`; with `[dir]` in the chunk and asset templates, `_.._/x/c-lazy-<hash>.js`, `_.._/x/c-main-<hash>.js` and `_.._/x/a-logo-<hash>.png`. `--root=other`: `_.._/app/x/main.js`, `_.._/app/y/index.js`; `--root=app/x/sub`: `_.._/main.js`, `_.._/_.._/y/index.js`. The asset above the entry's directory, with `[dir]` in its template: `_.._/_.._/assets/pic-<hash>.png`, with or without `--root`. Bun writes one `_.._` segment for each level a path goes above the root, inside `--outdir`, and wrote no file outside `--outdir` in any case. A root that names no directory fails with `ENOENT opening root directory "app/x/deep/deeper"` (and `"app/z"`), a file with `ENOTDIR opening root directory "app/shared.ts"`, exit status 1, no file. `--root=..` writes `W/app/x/main.js` and `W/app/y/index.js`, the working directory's name in the outputs' paths; `--root=../..` also its parent's (`e59/W/app/x/main.js`); `--root=/` its whole absolute path. In file mode the root changes nothing: `bundle.js` and `bundle.css` (and `bundle.js.map` with `linked`), byte-identical to the run without `--root`; a root naming no directory fails as above. The PNG, whose default asset template has no `[dir]`, is `logo-<hash>.png` at the outdir root in every directory-mode case. |
| E60 | `bun build --compile --target=bun-linux-x64 --compile-executable-path=<pinned bun> --outfile=out/compiled cli/cli.ts`, `cli/cli.ts` importing `./side.ts` and printing `process.env.NODE_ENV`, `process.env.LEAK` and `LEAKED` (`no-LEAKED` when it is undefined), run from the root of a copy holding `bunfig.toml` (`[define]` `LEAKED = "\"bunfig\""`) and `.env` (`LEAK=dotenv`, `NODE_ENV=production`) and of a copy where both are empty: without `--config=` and `--no-env-file`, with and without `--env=inline`, and with them and no `--env`, as `bun_compile` runs it; T027's `tsconfig` sources (`tsconfig.json` with `paths` `@lib/*` and `"jsx": "react"`, `"jsxFactory": "h"`; `main.tsx` importing `@lib/util` and using JSX with a local `h`), and a variant without the `@lib/util` import, compiled with and without the `tsconfig.json`; T027's `package_json` sources (`{"type": "commonjs"}`; `main.ts` importing `./side.ts` for its side effect and `value` from `./lib.ts`) compiled and bundled with and without the `package.json`; an isolated layout without `node_modules/.bun/node_modules` (`node_modules/.bun/phantom-user@1.0.0/node_modules/phantom-user`, feature 003's package, linked from `app/node_modules/phantom-user`, no `b` anywhere) and `app/main.ts` calling `phantom-user`, compiled and bundled; each executable run alone | Without the rule's flags the files take effect: with `--env=inline` the two copies give other bytes and the executable of the first prints `["production","dotenv","bunfig"]`; without `--env` other bytes too, printing `["development",null,"bunfig"]` (the `[define]` applied, the `.env` not, E31). With `--config=<empty file> --no-env-file` the two copies give byte-identical executables, which print `["development",null,"no-LEAKED"]`, as every executable of the empty copy does. `tsconfig.json`: with it the executable is written and prints `util b:hi`; without it `error: Could not resolve: "@lib/util"` and `"react/jsx-dev-runtime"`, exit status 1, no file; the variant prints `util b:hi` with the file and fails on `react/jsx-dev-runtime` without it. `package.json`: both build, the executables' bytes differ and both print `side` and `42`; the bundle holds `__commonJS` with the file and not without it (E26). The phantom import fails with `error: Could not resolve: "b". Maybe you need to "bun install"?` at `phantom-user`'s `index.js:2:32`, exit status 1, for `--compile` as for `bun build` (E54). The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E61 | E59's two entries in directory mode with `--splitting --entry-naming=[dir]/e-[name]-[hash].[ext] --chunk-naming=c-[name]-[hash].[ext] --asset-naming=a/[name]-[hash].[ext]`, without and with `--public-path=https://cdn.example/`, and with it and `--sourcemap=linked` | Both write `x/e-main-<hash>.js`, `y/e-index-<hash>.js`, `c-lazy-<hash>.js`, `c-main-<hash>.js` and `a/logo-<hash>.png`. Without the public path the entry bundles name the PNG `"../a/logo-<hash>.png"` and the chunks `"../c-lazy-<hash>.js"`, relative to the importing file; with it `"https://cdn.example/a/logo-<hash>.png"` and `"https://cdn.example/c-lazy-<hash>.js"`, each file's path in the output directory after the prefix, as E16 shows for one asset; with `linked` every `//# sourceMappingURL=` has the prefix too (`https://cdn.example/x/e-main-<hash>.js.map`). |
| E62 | As E53 (`--outdir=<d> --entry-naming=bundle.[ext]`), an entry of each of the eight extensions of FR-002 importing `./sub/b.ts` and `./style.css`, with each `--format` (`esm`, `cjs`, `iife`), each `--target` (`browser`, `bun`, `node`) and `sourcemap` unset, `none`, `inline`, `linked` and `external` (360 builds) | Every build exits with status 0 and writes exactly `bundle.js` and `bundle.css`, and `bundle.js.map` for `linked` and `external`: no map for the CSS bundle with any `sourcemap` value, which E53 showed for one entry and, across extensions, `format` and `target`, for `sourcemap` unset and `linked`. The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E63 | `bun build --compile --compile-executable-path=<pinned binary of the target>` of `d/app.ts`, which calls `thrower` of `d/thrower.ts` (an `Error` thrown) and prints the error's stack, and of `logo.ts`, which prints its import of `./logo.png` (a PNG signature and ten bytes), with `--asset-naming=[name].[ext]`; each for `--target=bun-linux-x64` with the pinned Linux Bun (`--outfile=out/linux/app`, `out/linux/logo`) and for `--target=bun-windows-x64` with the pinned `bun.exe` of `@bun_windows-x64` (SHA-256 `cb1d8e6564e655e49d30cead359750a1cbbd12f42651caa4b62244d7bd93c244`; `--outfile=out/win/app.exe`, `out/win/logo.exe`); the Linux executables run alone; every output and both base executables searched for `/$bunfs/root/`, `B:/~BUN/root/` and `B:\~BUN\root\` followed by `app` or `logo` | Each build exits with status 0 and writes only its `--outfile`; the install cache stays empty. The Linux `app` prints `at thrower (/$bunfs/root/app:4:18)` and `logo` prints `/$bunfs/root/logo.png`. `app.exe` holds the module name `B:/~BUN/root/app.exe` and no `/$bunfs/root/app`; `logo.exe` holds `var logo_default = "B:/~BUN/root/logo.png";`, where the Linux `logo` holds `var logo_default = "/$bunfs/root/logo.png";`; no output holds `B:\~BUN\root\`, and neither base executable holds any of the searched strings followed by `app` or `logo`. A Windows executable thus names its embedded files and modules under `B:/~BUN/root/`, the compile target choosing the prefix (SRC4). It was not run (no Windows host here), so what it prints at run time is first shown by the Windows CI run. |
| E64 | `pkg/main.ts` importing `./sub/b.ts`, built with `--outdir=bazel-out/k8-fastbuild/bin/pkg --entry-naming=a/b.[ext]`, the rule's file-mode template for a target named `a/b`, with `sourcemap` unset, `none`, `inline`, `linked` and `external`; `pkg/css.ts` importing `./style.css` and `./sub/b.ts`, with `sourcemap` unset and `linked`; `pkg/png.ts` importing `./logo.png`; `--entry-naming=x/y/z.[ext]` with `linked`; for comparison `--entry-naming=b.[ext]` with `linked`, and directory mode (`--outdir=bazel-out/k8-fastbuild/bin/pkg/d`, no template) with the two entries `pkg/main.ts` and `pkg/sub/b.ts` and `linked`; every file of the working directory listed before and after each run | Each build exits with status 0. Unset, `none` and `inline` write `a/b.js` alone under `--outdir`; `linked` and `external` write `a/b.js` and `a/b.js.map`, the bundle ending in `//# debugId=<id>` and, for `linked`, `//# sourceMappingURL=b.js.map`; `x/y/z.[ext]` writes `x/y/z.js` and `x/y/z.js.map`. The CSS import writes `a/b.js` and `a/b.css` (Bun's summary listing `a/b.css (asset)`), with `linked` also `a/b.js.map` and no map for the CSS; the PNG import writes `a/b.js` and `logo-<hash>.png` at the top of `--outdir`, the bundle naming it `"../logo-<hash>.png"`. No other file appears in the working directory. Against `b.[ext]` the bundle and the map differ only in the `debugId` (as E52 found against `app.js`). The map's `sources` are `["../../../../pkg/sub/b.ts", "../../../../pkg/main.ts"]` for `a/b.js.map`, `x/y/z.js.map` and `b.js.map` alike: relative to `--outdir`, not to the map's own directory, as in directory mode, where `d/sub/b.js.map` has the five `..` of `d/main.js.map`. The empty `BUN_INSTALL_CACHE_DIR` stays empty. |
| E65 | (1) The size of each of the seven pinned binaries; `bun build --compile --target=<t> --compile-executable-path=<pinned binary of t> --outfile=out/hello-<platform>[.exe] ./hello.ts` for each of the seven targets, `hello.ts` importing `./lazy.ts` dynamically and printing its arguments; the `bun-linux-x64` build again with `--outfile` four directories deeper; `sha256.js <file> <digest file>` (tasks T060's script: `Bun.CryptoHasher("sha256")` over `Bun.file(path).stream()`, hex) run by the pinned Bun on both `bun-linux-x64` executables, and `sha256sum`. (2) `--root=. --outdir=bazel-out/k8-fastbuild/bin/bun/tests/build/fixtures/multi/multi_root_workspace bun/tests/build/fixtures/multi/app/x/main.ts bun/tests/build/fixtures/multi/app/y/index.mts` in a copy laid out at those paths, both entries importing `../shared.ts`. (3) `--outdir=out --entry-naming=app.[ext] bad.ts`, `bad.ts` holding `export const = ;`, with a file already in `BUN_INSTALL_CACHE_DIR`; then `app/main.ts`, importing a missing `./sibling.ts`, the same way | (1) Pinned binaries, in bytes: `linux-x64` 107,308,936, `linux-aarch64` 107,339,768, `linux-x64-musl` 100,902,216, `linux-aarch64-musl` 99,757,616, `darwin-x64` 98,168,288, `darwin-aarch64` 88,660,864, `windows-x64` 115,281,496 (717,419,184 together). Executables: `bun-linux-x64` 109,123,760, `bun-linux-arm64` 109,235,192, `bun-linux-x64-musl` 102,712,744, `bun-linux-arm64-musl` 101,653,608, `bun-darwin-x64` 98,168,288, `bun-darwin-arm64` 89,159,906, `bun-windows-x64` 115,271,680 (725,325,178 together); each build exits 0 in about 0.3 seconds, and the cache stays empty. The two `bun-linux-x64` executables, from two output directories and two runs, have the same SHA-256, `1c20afb45fc7c5bd374f2c02d5db25804825052f5573c27c414a11e72a4b623f`, which the script writes as 64 hex digits and a newline (65 bytes) in under 0.2 seconds for the 109 MB file, and `sha256sum` prints the same digest. (2) Exit 0; Bun writes `<outdir>/bun/tests/build/fixtures/multi/app/x/main.js` and `<outdir>/bun/tests/build/fixtures/multi/app/y/index.js` and nothing else. (3) Exit 1 and no output for each: `error: Expected identifier but found "="` and `error: This constant must be initialized`, each `at <absolute path of the copy>/bad.ts:1:14`, and `error: Could not resolve: "./sibling.ts"` `at <absolute path of the copy>/app/main.ts:1:8`; the file in the cache stays as it was. |
| E66 | The compile test redesign's fixtures (Part 6), each built in a copy laid out at the workspace paths and holding only its target's declared files: `bun/tests/build/fixtures/compile/hello.ts`, which imports `bundle-esm`, `./README.md`, `./logo.png`, `./my.db` `with { type: "sqlite", embed: "true" }` and `../multi/multi_dir/x/main.js` (a file of a produced directory), prints its arguments without `--exit=<n>` joined with `,`, `process.env.FROM_DOTENV`, `globalThis.PRELOADED`, `JSON.stringify(process.execArgv)`, a defined identifier and the five imports, then imports `./lazy.ts` dynamically (exporting `two = 2` and a function calling `thrower` of `./thrower.ts`, which throws), prints `two` and the error's stack, and exits with `<n>`; built with `--splitting --sourcemap=linked --loader=.md:text --asset-naming=[name].[ext] '--compile-exec-argv=--smol --user-agent=MyBot' --define=DEFINED="defined"` for each of the seven targets with that target's pinned binary, and for `bun-linux-x64` again with `--outfile` four directories deeper and with `--sourcemap` `inline`, `external` and `none` in place of `linked`. `hello_off.ts`, which imports `./side.ts` (it only prints `side`), `thrower`, `@lib/util`, `./c.json5`, `./doc.md`, `./notes.markdown` and the same produced-directory file, and prints `FROM_DOTENV`, `PRELOADED`, the imports and the stack of the error `thrower` throws, its directory holding a declared `tsconfig.json` (`paths` `@lib/*` to `./lib/*`) and `package.json` (`{"type": "commonjs"}`); built for `bun-linux-x64` with `--minify --sourcemap=inline --no-compile-autoload-dotenv --no-compile-autoload-bunfig --compile-autoload-tsconfig --compile-autoload-package-json --compile-jit-policy=8`, also with `--outfile` four directories deeper, without the `tsconfig.json` and without the `package.json`. Each Linux executable moved alone into a fresh directory holding `.env` (`FROM_DOTENV=yes`), `bunfig.toml` (a `preload` of a file setting `globalThis.PRELOADED = "preloaded"`), `tsconfig.json` and `package.json` (`{}`), and run there with an environment holding only `PATH`. For C-FLAGS, the host build of an entry printing `process.execArgv` with `--compile-exec-argv=--smol` followed by `'--compile-exec-argv=--user-agent="My Bot" --smol'`, run alone | Every build but the one without `tsconfig.json` exits 0 in about 0.2 seconds, and the empty `BUN_INSTALL_CACHE_DIR` stays empty. `hello` is 109,131,952 bytes for `bun-linux-x64`, 109,235,192 `bun-linux-arm64`, 102,720,936 `bun-linux-x64-musl`, 101,653,608 `bun-linux-arm64-musl`, 98,168,288 `bun-darwin-x64`, 89,159,906 `bun-darwin-arm64` and 115,283,456 `bun-windows-x64` (`hello.exe`), 725,353,338 together, as E65's `hello`; `hello_off` is 109,123,760. Beside each Bun writes `<outfile>.map` and, for `hello`, the chunk's map `lazy-<hash>.js.map` (E56). The deeper `--outfile` gives the same SHA-256 for each. Alone, `hello a b --exit=3` prints `a,b`, `yes`, `preloaded`, `["--smol","--user-agent=MyBot"]`, `defined`, the Markdown as written, `/$bunfs/root/logo.png`, `sqlite-row` (no database in the directory), the produced directory's and the package's values, `2` and a stack whose first frame is `at thrower (bun/tests/build/fixtures/compile/thrower.ts:2:13)`, and exits 3; `hello_off` prints `side`, `undefined` twice, `{"a":1,"b":"two"}`, `<h1>Doc</h1>`, `<p><em>notes</em></p>`, the `@lib/util` value, the produced directory's value and a stack naming `bun/tests/build/fixtures/compile/thrower.ts:2:13` (its function name minified), and exits 0. `--sourcemap` `inline` and `external` give the bytes of `linked`, and write the same files beside them; `none` gives other bytes. Without the `tsconfig.json` the build fails with `error: Could not resolve: "@lib/util"`, exit status 1, no file; without the `package.json` it gives other bytes (E26: `side.ts`, imported for its side effect, is wrapped in `__commonJS` with it). The C-FLAGS executable prints `["--user-agent=\"My","Bot\"","--smol"]`: the second flag replaced the first, its value split at spaces with the quotes kept, as E50 found for each form alone. |
| E67 | E66's `hello`, its sources in a copy laid out at the workspace paths as E66's, built with E66's flags and `--minify-whitespace --minify-syntax --minify-identifiers` for each of the seven targets with that target's pinned binary, and for `bun-linux-x64` again with `--outfile` four directories deeper, with `--sourcemap` `external`, `inline` and `none` in place of `linked`, with `--minify` in place of the three flags, and without them; the `bun-linux-x64` executables built with and without the three flags each copied alone into a fresh directory holding E66's run files (`.env`, `bunfig.toml` with its `preload`, and `tsconfig.json` and `package.json`, each `{}`) and run there as `hello a b --exit=3` with an environment holding only `PATH` | Every build exits 0 in 0.1–0.25 seconds, and each empty `BUN_INSTALL_CACHE_DIR` stays empty. With the three flags `hello` is 109,131,952 bytes for `bun-linux-x64`, 109,235,192 `bun-linux-arm64`, 102,720,936 `bun-linux-x64-musl`, 101,653,608 `bun-linux-arm64-musl`, 98,168,288 `bun-darwin-x64`, 89,159,906 `bun-darwin-arm64` and 115,282,432 `bun-windows-x64` (`hello.exe`), 725,352,314 together; beside each Bun writes `<outfile>.map` and the chunk's map `lazy-<hash>.js.map`, as in E66. For `bun-linux-x64` the deeper `--outfile` gives the same SHA-256, `0ef487ad42e1aeea8cea2767f30a427f80a1ece34139f0a418082e9192d25d0b`; `external` and `inline` give the bytes of `linked` and write the same files beside them, `none` other bytes and no file beside it; `--minify` gives the bytes of the three flags together, and the build without them other bytes (`c016635690e84e44fb5fe28d5419f11ff7d8e8a2a44b15715da58c1b7fa51161`). Alone, the executable with the three flags prints E66's lines: `a,b`, `yes`, `preloaded`, `["--smol","--user-agent=MyBot"]`, `defined`, the Markdown as written, `/$bunfs/root/logo.png`, `sqlite-row` (no database in the directory), the produced directory's and the package's values, `2` and a stack whose frames are `at o (bun/tests/build/fixtures/compile/thrower.ts:2:13)`, `at e (bun/tests/build/fixtures/compile/lazy.ts:4:3)` and `at bun/tests/build/fixtures/compile/hello.ts:23:8`, and exits 3; the executable without them prints the same lines with `at thrower (…)` and `at boom (…)` in those frames. With `minify_identifiers` the function names are shortened while the embedded map still names each source file, line and column. |
| E68 | Bazel 9.2.0 (`.bazelversion`) in a scratch workspace, started with `--nosystem_rc --nohome_rc` and a new `--output_user_root`, as the integration harness starts the inner Bazel: a Starlark rule whose one `ctx.actions.run_shell` action, mnemonic `BunBuild`, writes its output, and one target of it, `//:t`. In one server, `bazel build //:t` with an `--execution_log_json_file` of its own each: (1) the default strategy; (2) `--spawn_strategy=local`; (3) `--spawn_strategy=local --noremote_accept_cached`; `bazel clean`, (4) `--spawn_strategy=local`; `bazel clean`, (5) the default strategy; `bazel clean`, (6) the default strategy with `--disk_cache=<d>`; `bazel clean`, (7) `--spawn_strategy=local` with the same `--disk_cache`; the output base's `external/` listed before and after a clean; (8) without a clean, a second target `//:f`, whose `BunBuild` action exits 1, built with the default strategy and then with `--spawn_strategy=local` | (1) `2 processes: 1 internal, 1 linux-sandbox.`; the log's `BunBuild` spawn has `runner` `linux-sandbox`, `cacheHit` `false`. (2) and (3) `Build completed successfully, 1 total action`, no process line, and no `BunBuild` spawn in the log: neither the strategy nor `--noremote_accept_cached` makes the action run again. (4) `1 internal, 1 local`, `runner` `local`, `cacheHit` `false`. (5) and (6) `linux-sandbox`, `cacheHit` `false`. (7) `1 disk cache hit, 1 internal`, `runner` `disk cache hit`, `cacheHit` `true`. Each clean took under 0.2 seconds, and `external/` (`bazel_tools`, `platforms`, …) was the same after it. (8) Both builds fail with `BunBuild f.txt failed: (Exit 1)`, their logs holding a `BunBuild` spawn with `runner` `linux-sandbox` and then `local`: a failed action runs again in the second strategy. |
| E69 | Bazel 9.2.0 (`.bazelversion`) in a scratch workspace, started as E68's with `--nosystem_rc --nohome_rc` and a new `--output_user_root`: a Starlark rule `r` with `target = attr.string(values = ["browser", "bun", "node", ""])`, `sourcemap = attr.string(values = ["none", "linked", "external", "inline", ""])`, `format = attr.string(values = ["esm", "cjs", "iife"])` (no `""`) and a `label_list` `deps`; in the package `ok`, `r(name = "unset")`, `r(name = "empty", target = "", sourcemap = "")` and `r(name = "bun", target = "bun", sourcemap = "linked", format = "esm")`; in `bad`, `bad_target` (`target = "bogus"`), `good` (`target = "bun"`), `bad_sourcemap` (`sourcemap = "bogus"`) and `format_empty` (`format = ""`); in `dep`, `d` with `deps = ["//bad:good"]`; in `sel`, `sel` with `target = select({"//conditions:default": "bogus"})`. Built: `//ok:all`; `//bad:bad_target`; `//bad:good`, also with `--keep_going`; `//dep:d`; `//sel:sel` | `//ok:all` builds: an explicit `""` in the list passes, and `unset`'s default `""` of `format`, not in its list, is not checked. `//bad:bad_target` exits with status 1 before any target is analyzed, printing `ERROR: <workspace>/bad/BUILD.bazel:3:2: //bad:bad_target: invalid value in 'target' attribute: has to be one of 'browser', 'bun', 'node', or '' instead of 'bogus'`, the same line for `bad_sourcemap` (`has to be one of 'none', 'linked', 'external', 'inline', or '' instead of 'bogus'`) and for `format_empty` (`has to be one of 'esm', 'cjs', or 'iife' instead of ''`), then `ERROR: Skipping '//bad:bad_target': Error evaluating '//bad:bad_target': error loading package 'bad': Package 'bad' contains errors` and `INFO: 0 processes.`: every invalid value of the package is reported, whichever of its targets is built. `//bad:good`, whose own value is valid, fails the same way (with `--keep_going`: `errors encountered while analyzing target '//bad:good', it will not be built`); `//dep:d` fails analysis with `Target '//bad:good' contains an error and its package is in error and referenced by '//dep:d'`. `//sel:sel` fails as `bad_target` does, naming `//sel:sel`: a `select()` branch is checked when the package loads too. |
| E70 | The pinned `bun.exe` of `@bun_windows-x64` on a Windows host through WSL2 interop, `TMP` and `TEMP` an 8.3 short path (`C:\Users\<user>\AppData\Local\Temp\BUN008~1\LONGDI~1` for `…\bun008-shortname-check\longdirectoryname`, the form of GitHub's `C:\Users\RUNNER~1\AppData\Local\Temp`), 2026-11-30: `realpathSync` and `realpathSync.native` of `mkdtempSync(join(tmpdir(), "rules_bun_build-"))`; in a directory under each, `bun build main.js --outdir=out`, `main.js` requiring `pkg` and `node_modules/pkg` a junction to `node_modules/.bun/pkg@1.0.0/node_modules/pkg`; `build_driver.js` (`bun --config=bun/private/isolated_bunfig.toml --no-env-file build_driver.js bundle.bun_build.json`) on the request of `//bun/tests/build/fixtures/basic:bundle`, its files copied to the same relative paths, with `realpathSync` and with `realpathSync.native`; `bun build --compile --outfile=<dir>\x a.js` | `realpathSync` keeps `BUN008~1\LONGDI~1`; `realpathSync.native` gives `bun008-shortname-check\longdirectoryname`. Under the short form the package's comment is `// ../../../../../bun008-shortname-check/longdirectoryname/rules_bun_build-<x>/realpathSync/root/node_modules/.bun/pkg@1.0.0/node_modules/pkg/index.js`: Bun resolves the junction to the long form and writes it relative to its short working directory; under the long form it is `// node_modules/.bun/pkg@1.0.0/node_modules/pkg/index.js`. The driver with `realpathSync` writes a `bundle.js` of 2,421 bytes whose three package comments start `// ../../../../bun008-shortname-check/longdirectoryname/rules_bun_build-<x>/root/`, the form of CI run 46403946970's Windows `oracle_test` failures (`// ../../../../../../runneradmin/AppData/Lo…`); with `realpathSync.native`, 2,178 bytes, byte-identical to the Linux action's. `--compile --outfile=<dir>\x` exits 0 and writes `x.exe` (S2, E21). |
| E71 | The pinned Bun 1.4.4 (`bun --config=bun/private/isolated_bunfig.toml --no-env-file build …`, an environment of `PATH`, `TMPDIR`, `BUN_INSTALL_CACHE_DIR` and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`), working directory `S/root` of a scratch `S` laid out as R3's, 2026-11-30 (final review, finding A): `app/main.ts` importing a `.ts` and a `.png` by absolute path outside `S`, `./lib`, `./logo.png` and the package `foo` from `node_modules/foo`, built with `--outdir=out --metafile=<S>/meta.json`; a second copy whose root `tsconfig.json` `extends` an absolute path outside `S` (setting `jsx`, `jsxFactory` and a `paths` entry to an absolute file), whose `node_modules/bar/package.json` has an absolute `main`, and whose CSS `@import`s an absolute path; the first entry with `--compile --outfile=out/cli --metafile=…`; the second built with and without `--metafile`. Then the rule itself: three `bun_build` targets of an uncommitted probe package importing by absolute path a file under `/tmp`, an undeclared file of the workspace (`<workspace>/bun/tests/build/fixtures/lib/greet.ts`) and `/etc/hostname` (`with { type: "text" }`), built with `--spawn_strategy=local` and, after a change to each entry, `--spawn_strategy=linux-sandbox` | Every build exits 0 and bundles each outside file's content: `OUTSIDE-CONTENT`, the `.png` as an asset, `ALIASED-OUTSIDE` (the `paths` target), `BAR-MAIN-OUTSIDE` (the absolute `main`), the `@import`ed rule, and `OUTSIDE_FACTORY("div", null)` from the `extends`ed file. `meta.json`'s `inputs` keys are paths relative to the working directory with `/` separators, `..` segments for a file outside it: `app/main.ts`, `app/lib.ts`, `app/logo.png`, `node_modules/foo/index.js`, `../../outside/outside.ts`, `../../outside/pic.png`; the `paths` target, the `main` file and the `@import`ed CSS are inputs at `../../outside/…`; no `tsconfig.json` or `package.json` is an input, the `extends`ed file neither; `outputs` keys are relative to `--outdir` (`./main.js`). With `--compile` the metafile lists `app/main.ts` and `../../outside/outside.ts`. The outputs with and without `--metafile` are byte-identical (`diff -r` empty), and the metafile lies outside `--outdir`. The rule: with `local` all three bundles hold the outside file, each module comment a path relative to the private root (`// ../../<scratch>/outside.ts`, `// ../../../<workspace>/bun/tests/build/fixtures/lib/greet.ts`, `// ../../../etc/hostname`); with `linux-sandbox` the `/tmp` import fails with `error: Could not resolve` (Bazel's sandbox mounts its own `/tmp`), while the workspace file and `/etc/hostname` are bundled as with `local` |
| E72 | The pinned Bun 1.4.4 (`bun --config=<empty file> --no-env-file build …`, an environment of `TMPDIR`, `BUN_INSTALL_CACHE_DIR` and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`), working directory `S/root` of a scratch `S`, 2026-12-01 (T088), each build with `--metafile=<S>/<name>.json`: (a) `--outdir` with `target` unset, an entry importing `node:path`, `buffer`, `events`, `util` and `crypto`, a CSS file that `@import`s another and names a `.png` by `url()`, the `.png`, a `.json` and a `.txt`; (b) an entry importing `node:path`, `fs` and `node:buffer`, with `target` unset and with `--target=node`; (c) `--target=bun --splitting`, an entry importing `bun:sqlite`, `node:fs`, an embedded database (`with { type: "sqlite", embed: "true" }`), a `.txt` with `type: "file"` and, dynamically, a module; (d) the entry of (c) with `--compile --outfile=…`; (e) an HTML import with `--target=bun`, and the HTML file as the entry point; (f) a `.node` and a `.wasm` import with `--target=bun`. Then the rule with the driver's inputs check (T088): `bazel test //bun/tests/build/... //bun/tests/canary/build/... //bun/tests/npm/...` and `build_failures_test`, `build_hermetic_test` and `build_reproducible_test` | Each build exits 0. `inputs` lists each declared file at its path relative to the working directory (`app/browser.ts`, `app/style.css`, `app/more.css`, `app/logo.png`, `app/d.json`, `app/t.txt`; (c) and (d) `app/bunt.ts`, `app/lazy.ts`, `app/my.db`, `app/t.txt`; (e) `app/html.ts`, `app/page.html` and the page's CSS and script; (f) `app/a.node`, `app/m.wasm`), no key absolute or starting with `..`. The polyfills Bun bundles for `target` browser are keys `node:path`, `node:buffer`, `node:events`, `node:util`, `node:crypto` and `node:stream` (a) and `node:path`, `node:buffer` (b, `fs` giving none), not paths; with `--target=node` the entry alone; `bun:sqlite` and `node:fs` with `--target=bun` are no inputs. A `node:` key resolved against the working directory lies inside it, with `path.posix` and `path.win32` alike (`C:\r\root\node:path`), so the driver's check passes it. With the check every BunBuild and BunCompile action of those tests succeeds as before (`Executed 5 out of 438 tests: 437 tests pass and 1 was skipped.`, the other tests cached on outputs byte-identical to the previous ones), so no fixture's input lies outside `S/root` |
| E73 | The pinned Bun 1.4.4 (`bun --config=<empty file> --no-env-file build app/main.tsx --metafile=…`, an environment of `TMPDIR`, `BUN_INSTALL_CACHE_DIR` and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`), working directory `<scratch>/root`, 2026-12-02 (T089): `app/main.tsx` holding `console.log(<div />)`, and an `app/tsconfig.json` (or another file) whose `extends` names a configuration that sets `jsx` `react` and a distinct `jsxFactory`: (a) by absolute path outside `root`; (b) `../../outside/base.json`; (c) `./base` for `app/base.json`; (d) `pkg/tsconfig.json` with only `node_modules/pkg/tsconfig.json` present, (e) with only `app/pkg/tsconfig.json`, (f) with both; (g) `x/../../../outside/base.json`; (h) the array `["./a.json", <absolute path outside>]`; (i) `./mid.json`, which extends a file outside by absolute path; (j) an `app/jsconfig.json` and no `tsconfig.json`; (k) a root `tsconfig.json`; (l) the absolute form written with comments and a trailing comma. Then `node_modules/pkg/tsconfig.json` and `node_modules/.bun/pkg@1.0.0/node_modules/pkg/tsconfig.json` (linked from `node_modules/pkg`), each setting a `jsxFactory`, for a `.tsx` file of the package an entry imports. Then the rule with the driver's `extends` check: `bazel test //bun/tests/build/... //bun/tests/canary/build/... //bun/tests/integration:build_failures_test //bun/tests/integration:build_hermetic_test //bun/tests/integration:build_reproducible_test //bun/tests/npm/...` | (a), (b), (g), (i), (j), (k), (l): exit 0, the bundle calls the extended file's `jsxFactory` (`OUT_ABS("div", null)`, …), and `inputs` lists only `app/main.tsx`: Bun reads the extended file, through a chain, a `jsconfig.json` or JSONC, and does not list it. (c) and (d): Bun applies no extended file (`Could not resolve: "react/jsx-dev-runtime"`, its default JSX), so it neither adds `.json` nor resolves a package; (e), (f): it reads `app/pkg/tsconfig.json`: a string value is joined to the file's directory as a path whatever its form, and (g) so leaves the working directory. (h): Bun applies neither entry of an array. The package's own `tsconfig.json` sets the `jsxFactory` of its file in both layouts (`PKG_FACTORY("span", null)`), while the entry's keeps its own: Bun reads a `tsconfig.json` in `node_modules` too. bun.com documents none of this (S1, S6). The check (T089) therefore takes a value as Bun joins it and as TypeScript documents it (TS1, TS2: `.json` added, a package, each entry of an array), relying on neither, and scans every `tsconfig.json` and `jsconfig.json` under `S/root`, packages of the store included. With it every test above passes (`Executed 4 out of 439 tests: 438 tests pass and 1 was skipped.`, the others cached on identical outputs): no fixture's chain leaves `S/root` |
| E74 | The pinned Bun 1.4.4 (`bun --config=<empty file> --no-env-file build app/<entry>.ts --metafile=…`, an environment of only `TMPDIR`, `BUN_INSTALL_CACHE_DIR` and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`), working directory `<scratch>/root`, 2026-12-02 (T094): (a) an entry that imports, by absolute path, a macro outside `root` returning a string; (b) an entry that imports a declared macro `./reader.ts` reading, with `readFileSync`, a file outside `root` by absolute path; (c) a declared macro returning `os.homedir() + " " + os.hostname()`; (d) an entry importing a package `evil` under `root/node_modules` whose own code invokes a macro of the package; (e) an entry invoking that package's macro, `evil/m.js` with `type: "macro"`; (b) again with `--compile --outfile=…` | (a) exit 0, the bundle `console.log("FROM_OUTSIDE_MACRO")`, `inputs` `["app/abs.ts"]`; (b) exit 0, `console.log("SECRET_FROM_OUTSIDE")`, `inputs` `["app/rel.ts"]`, the macro module `app/reader.ts` absent too; (c) exit 0, `console.log("<home directory> <host name>")` with the machine's own values, from that emptied environment, `inputs` `["app/mach.ts"]`; (d) exit 1, `error: For security reasons, macros cannot be run from node_modules.`, as S18 documents; (e) exit 0, `console.log("EVIL_MACRO")`, `inputs` `["app/pkgmacro.ts"]`; with `--compile` exit 0, the executable holding `SECRET_FROM_OUTSIDE`, `inputs` `["app/rel.ts"]`. Bun runs a macro while it bundles and lists neither the macro's module nor what it reads, so neither the driver's inputs check (G4) nor its absolute-path check (R9) sees what a macro brings in; the rules document it (T094) and do not pass `--no-macros` (Part 6, "Third re-run of the final review") |
| E75 | The pinned Bun 1.4.4 on Linux, 2026-12-02 (T095): `readdirSync(dir, { withFileTypes: true })` of a directory holding a real directory and a `dir` symlink to a sibling, and of one holding a symlink to its grandparent; then `driver_test`'s two link cases (a link `app/loop` to the private root, and a link `app/tosib` to `sib/`, which holds a `tsconfig.json` extending a file outside) against `configFiles` changed, uncommitted, to take a link for a directory (`statSync(child).isDirectory()`), first without, then with the guard that listed each directory once by its real path; and SRC5, SRC6 | `b isDirectory=true isSymbolicLink=false`, `tosib isDirectory=false isSymbolicLink=true`, `up isDirectory=false isSymbolicLink=true`. Taking links for directories without the guard: `ELOOP: too many symbolic links encountered, stat '…/root/app/loop/app/loop/…'` and the config named twice (`Expected: 1`, `Received: 2`); with the guard the loop ends but the config is named once by the link's path, `app/tosib/tsconfig.json`. The source (SRC5, SRC6) gives a junction and a directory symlink the kind `SymLink` on Windows too, so `configFiles`, which descends only where `Dirent.isDirectory()` holds, never meets a link as a directory on any OS the pinned Bun runs on, and the guard T089 added after its gates could not be reached: it is removed (T095). Windows is shown by source here; `driver_test`'s link cases, with a junction there, run in the Windows CI jobs |
| E76 | The pinned Bun 1.4.4 (`bun --config=<empty file> --no-env-file build <entry> … --outfile=…`, an environment of `TMPDIR` and `BUN_INSTALL_CACHE_DIR` only), 2026-12-02 (T096, T098): an entry `main.ts` importing `node:path` and `node:fs` and reading `typeof Bun`, built with `--target` unset, `browser`, `node` and `bun`, each also with `--format=cjs`; the same source after a first line `#!/usr/bin/env bun` (`shebang.ts`) with `--target` unset, `browser`, `node` and `bun`, and with `--format=cjs` unset, `browser` and `bun`; then `bun build --outdir=out` with no entry point | `main.ts`: unset and `browser` give the same bytes (SHA-256 prefix `9132f4a1a3d14613`, 10,158 bytes, the browser polyfill of `node:path` included), `node` 148 bytes, `bun` 146; with `--format=cjs`, unset and `browser` give the same bytes (`3f8b3d69efa73702`, 10,173 bytes) and `node` other bytes (1,360): the default target stays `browser` with `cjs`, where S1 says it changes to `node`. `shebang.ts`: unset, `browser`, `node` and `bun` all give the same bytes (`cfd8287bab8a3f47`, 169 bytes, `#!/usr/bin/env bun` then `// @bun`, `import path from "path"`), and with `--format=cjs` unset, `browser` and `bun` the same (`e1dbace0bd1d72f1`): with a Bun shebang the pinned Bun builds for `bun` whatever `--target` says. No entry point: `error: Missing entrypoints. What would you like to bundle?`, exit 1. The rules state the defaults as the pinned Bun applies them (T096) and fail analysis for `entry_points` that give no file (T098) C-TARGET pins both target observations (T101). |
| E77 | The pinned Bun 1.4.4 (`bun --config=<empty file> --no-env-file build index.ts --outdir=out …`, an environment of `TMPDIR` and `BUN_INSTALL_CACHE_DIR` only), 2026-12-02 (T103): `index.ts` importing `./logo.svg` (the `file` loader) and logging it, built without `--public-path`, with `--public-path=https://cdn.example.com/` and with `--public-path=`; `bun build --help`; bun.com/docs/bundler.md, section `publicPath` and the CLI table | Without the flag, `var logo_default = "./logo-7cr55x2a.svg";`; with it, `"https://cdn.example.com/logo-7cr55x2a.svg"`; with an empty value the same as without. `--help`: `--public-path=<val>  A prefix to be appended to any import paths in bundled code`, with no default. bun.com: "By default these imports are relative" (an asset import gives `var logo = "./logo-a7305bdef.svg";`) and `publicPath: 'https://cdn.example.com/', // default is undefined`; the CLI table: "Prefix the bundler adds to import paths in bundled code". The `public_path` doc states that default (T103) |
| E78 | The pinned Bun 1.4.4 (`bun --config=<empty file> --no-env-file build app/main.tsx --metafile=…`, an environment of `TMPDIR` and `BUN_INSTALL_CACHE_DIR` only), 2026-12-02 (T107): `app/main.tsx` holding `console.log(<div />)`, a declared `app/local.json` setting `jsxFactory` `LOCAL_FACTORY`, a configuration outside the working directory setting `OUT_FACTORY`, and an `app/tsconfig.json` with two top-level `extends` keys: (a) the outside one, by absolute path, first; (b) the declared one first; (c) the first key written with a JSON escape for its `e`; (d) as (a) with comments, one holding `"extends": "./local.json"`, and a trailing comma; (e) as (a) in a `jsconfig.json`; then `Bun.JSONC.parse` and `JSON.parse` of `{"extends": "a", "extends": "b"}` and `Bun.JSONC.parse` of the escaped key | (a), (c), (d), (e): exit 0, `OUT_FACTORY("div", null)`; (b): `LOCAL_FACTORY("div", null)`; each `inputs` only `app/main.tsx`: Bun's configuration reader applies the first `extends` key, an escaped one included, and lists neither file. `Bun.JSONC.parse` and `JSON.parse` give `{"extends":"b"}`, the last, and the escaped key parses as `extends`. So the check that read `parsed.extends` passed (a), letting the outside file in; the driver now fails for more than one top-level `extends` key, found by a scan of the file's tokens (`topLevelKeys`), whichever comes first (T107) |
| E79 | The pinned Bun 1.4.4 (as E78), 2026-12-02 (T108, T109): an `app/tsconfig.json` (a) `{'extends': '<outside>', 'extends': './local.json'}`; (b) `{'extends': '<outside>'}`; (c) `{'extends': '<outside>', "extends": './local.json'}`; (d) `{extends: '<outside>'}` and `{extends: "<outside>"}`; (e) `{'extends': ['<outside>']}`; then a lone `app/TSConfig.json`, and a lone `app/JSCONFIG.JSON`, each `{"extends": "<outside>"}`; and `Bun.JSONC.parse` of `{'extends': 'a', 'extends': 'b'}`, `{extends: 'a'}` and `{'extends': ['a']}` | (a), (b), (c): exit 0, `OUT_FACTORY("div", null)`: Bun's configuration reader accepts single-quoted keys and strings and applies the first key. (d): exit 1, `error: Expected string but found "extends"`: it rejects a bare key. (e): no extended file applies (an array, as E73). `TSConfig.json` and `JSCONFIG.JSON` on Linux: `error: Cannot find tsconfig file "…/app/tsconfig.json"` (and `…/app/jsconfig.json`), then Bun's default JSX: Bun matches the name in the directory's listing without regard to case and then opens the lower-case path, which a case-sensitive file system does not have; on a case-insensitive one (macOS's and Windows' defaults) that open would find the file, not run here. `Bun.JSONC.parse`: `{"extends":"b"}`, the last key; for the bare key it throws `JSONC Parse error: Expected string but found "extends"`; `{"extends":["a"]}`. So the scan of E78, which took only double-quoted keys, missed (a) and (c), and the scan of names, which took them in lower case only, missed the other names. The driver now reads these files as a superset of what Bun could (T108, T109): any case of the names, keys in either quotes or bare, and every top-level `extends` value the scan finds checked beside `Bun.JSONC.parse`'s |
| E80 | The pinned Bun 1.4.4 (`bun --config=<empty file> --no-env-file build cli/cli.ts`, and `build --compile cli/cli.ts --outfile=…`), 2026-12-02 (T114): `cli/cli.ts` declaring `class Counter { count = 1; }`, in a directory whose root `tsconfig.json` sets `"useDefineForClassFields": false` beside `build_hermetic`'s `jsx` and `jsxImportSource`, and in one without it | With the file, the bundle emits `constructor() { this.count = 1; }`; without it, `count = 1;` as a field; the two executables differ too (`cmp`). The root `tsconfig.json` of `build_hermetic` sets only `jsx` and `jsxImportSource` before T114, which `cli/cli.ts`, holding no JSX, does not use, so its removal could not change `//cli:compiled`; with `useDefineForClassFields` and the class field it would |
| E81 | The pinned Bun 1.4.4 (`bun --config=<empty file> --no-env-file build …`, an environment of `TMPDIR` and `BUN_INSTALL_CACHE_DIR` only), 2026-12-02 (T115, T116): (a) entries `a.ts`, importing `./logo.svg`, `ext-pkg`, `./rel-ext.js` and, dynamically, `./lazy.ts`, and `b.ts`, importing `./lazy.ts` dynamically, built with `--splitting --external=ext-pkg --external=./rel-ext.js --outdir=out`, with and without `--public-path=https://cdn.example/`, and with `--external=*`; (b) `console.log(A)` built with `--define=A=<v>` for `"str"`, `true`, `1`, `{"a":1}`, `[1,2]`, `null`, `-1`, `undefined`, `'single'`, `not json`, `x y`, `foo`, `foo.bar`, `foo.bar.baz`, `1 + 2`, `"a" + "b"`, `foo()` and `a-b` | (a) With the prefix the asset is `"https://cdn.example/logo-7cr55x2a.svg"`, the chunk imports `from "https://cdn.example/a-<hash>.js"` and `import("https://cdn.example/lazy-<hash>.js")`, and the table Bun writes for its chunks names each bundle with the prefix (`["https://cdn.example/a.js",2]`); the externals stay `import x from "ext-pkg"` and `import y from "./rel-ext.js"`. Without it the same paths are `./…`. With `--external=*` every import stays as written, the asset and the chunk too, so nothing is prefixed. (b) JSON values are inlined as those values (`"str"`, `true`, `1`, `{ a: 1 }`, `[1, 2]`, `null`, `-1`), `'single'` as `"single"`; `foo`, `foo.bar`, `foo.bar.baz` and `undefined` as those expressions; a value starting with JSON as only that value: `1 + 2` gives `1`, `"a" + "b"` gives `"a"`; `not json`, `x y`, `foo()` and `a-b` as strings. The `public_path` doc claimed a prefix for external modules and the `define` doc an expression for any value that is not JSON; both now state these forms, which C-PUBLICPATH and C-DEFINE pin |
| E82 | The pinned Bun 1.4.4 (as E81), 2026-12-02 (T117): an entry importing `./logo.svg`, built with `--outdir=out --sourcemap=linked --public-path=https://cdn.example/` | `out/a.js` ends with `//# debugId=<id>` and `//# sourceMappingURL=https://cdn.example/a.js.map`; `out/a.js.map` and the asset are written: with `linked` the map's path in the comment is prefixed too, as E61 showed for directory mode and S1 documents ("You can customize the base URL in this comment with `--public-path`"). C-PUBLICPATH pins it since T117 |
| E83 | SRC7–SRC9, 2026-12-02 (T118), against the driver's `quoteWindowsArgument`, carried over from `launcher.js` | The driver quoted an argument holding `\n` or `\v` as the Microsoft C runtime's rules ask, where libuv, through which the pinned Bun spawns, quotes it only for a space, a tab, a double quote or an empty argument: for an argument with a newline or vertical tab and none of those, the driver counted two characters more than the command line Bun passes to `CreateProcessW`, and could fail a command line up to two characters within the limit (US5-3). For every other argument the counts agree: wrapped in quotes when libuv wraps it, with the same escapes. `driver_test`'s cases (an argument with `\n` and no space, with `\v`, with a space, with `\n` and a space, with a double quote, empty) pin libuv's counts; the driver now quotes as libuv does (T118). `launcher.js`'s `quoteWindowsArgument` has the same rule and the same overcount for `bun_binary` and `bun_test`, which spawn through `Bun.spawn` too; it belongs to an earlier feature and is reported, not changed Superseded on 2026-12-02 (T123): the driver no longer relies on any quoting rule, which constitution V forbids for this source-only knowledge; it bounds the command line's length between no quoting and full quoting (R13) |
| E84 | The pinned Bun 1.4.4 (as E78), 2026-12-02 (T119): an `app/tsconfig.json` (a) `{"e\x78tends": "<outside>", "extends": "./local.json"}`; (b) `{"e\x78tends": "<outside>"}`; (c) the first key written `e\u{78}tends`; (d) written `e\170tends` (octal); (e) a key broken by a line continuation; (f) `e\xtends`, a malformed `\x` | (a), (b): exit 0, `OUT_FACTORY("div", null)`: Bun's configuration reader decodes `\x` escapes in a key and applies the first key, while the driver's scan decoded only `\u` escapes and read `ex78tends`, missing the duplicate (`Bun.JSONC.parse` decodes it but keeps the last). (c)–(f): `error: Syntax Error`, exit 1: Bun rejects them. The driver now decodes a string as a JavaScript string literal does (`decodeEscape`: `\xHH`, `\uHHHH`, `\u{…}`, `\0` and legacy octal, the letter escapes, line continuations, any other character as itself) and, whatever Bun decodes, takes any key written with a backslash escape for a possible `extends`, so that a difference can only fail a build (T119) |
| E85 | The pinned Bun 1.4.4, 2026-12-02 (T121): `bun build --compile` of an entry importing `./logo.png`, for `bun-windows-x64` with the pinned `bun.exe` and `--asset-naming=[name].[ext]`, and for the host with `--compile-executable-path=<pinned bun>`; the output directory and the source directory listed after each, and the host executable run | Each output directory holds only the executable (`app.exe`, `app`), and no file is added beside the sources; the host executable prints `/$bunfs/root/logo-by76q83z.png`: Bun embeds the asset and writes no asset file, as `asset_naming`'s doc states. C-COMPILE's Windows case now builds such an entry and checks the output directory (T121) |
| E86 | The pinned Bun 1.4.4 (as E78), 2026-12-02 (T122): an `app/tsconfig.json` `{// c<T>"extends": "<outside>", "extends": "./local.json"}` with `<T>` a CR, U+2028 and U+2029; `{<NBSP>"extends":<NBSP>"<outside>"}`; a byte-order mark before `{"extends": "<outside>"}`; and `Bun.JSONC.parse` of each | Each builds with exit 0 and `OUT_FACTORY("div", null)`: Bun's reader ends a line comment at CR, U+2028 and U+2029, as ECMAScript does, and skips NBSP and a byte-order mark; `Bun.JSONC.parse` reads the same keys, giving `{"extends":"./local.json"}` for the three duplicates, the last key, and the outside value for the other two: in these cases it differs from Bun's reader only in keeping the last of two keys (E78). The driver's scan, which ended a line comment at LF only, saw no key after a CR, U+2028 or U+2029 comment. It now ends one at every ECMAScript line terminator, and, where `Bun.JSONC.parse` reads a file, fails the build when its keys or last `extends` value differ from the scan's, so that a difference between the two readers can only fail a build (T122) |
| E87 | The pinned Bun 1.4.4, 2026-12-02 (T125): `bun build --compile --compile-executable-path=<pinned bun>` of `d/app.ts` with `--sourcemap=external`, and of `d/split.ts`, which imports `./lazy.ts` dynamically, with `--splitting --sourcemap=external`, each output directory listed | The first holds `app` and `app.map`; the second `app`, `app.map` and `lazy-dvnvytqq.js.map`, and its executable, run, prints `2`: Bun writes the executable's map and a map per chunk beside it, as `bun_compile`'s doc states; C-COMPILE pins both listings since T125 |

E24–E29 were run on 2026-11-27 after the analyses, the same way, to settle findings E1, E7, M1 and
M5 of the analysis reports and a defect in the hermeticity workspace's JSX (its `bun_build`
targets). E28 was redone on 2026-11-29 (below).

E30 and E31 were run on 2026-11-29 for the ninth analysis's findings C1 and H1: E30 with Bazel
9.2.0 (`.bazelversion`), not Bun, in a scratch workspace, started with `--nosystem_rc --nohome_rc`
as the integration harness starts the inner Bazel (`bun/tests/integration/support/inner.ts`); E31
with the pinned Bun, in an environment holding only `TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR` and
`BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`.

E32 and E33 were run on 2026-11-29 for the eleventh analysis's finding G2, in a new scratch
directory, with the pinned Bun 1.4.4 of `@bun_linux-x64` (and `bun.exe` of `@bun_windows-x64` as
`--compile-executable-path` for the Windows target), `--config=<empty file>` and `--no-env-file`
before `build`, network blocked (`unshare -rn`), and an environment holding only `TMPDIR`, an
empty `BUN_INSTALL_CACHE_DIR`, which stayed empty, and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`.

E34–E38 were run on 2026-11-29 for the convention audit (Part 6), in new scratch directories, with
the pinned Bun 1.4.4 of `@bun_linux-x64` (SHA-256
`10702245766b225e70bbf6235fd6b47214fd94b4760d00ffaed8ab0df57ac235`). E34–E36 ran in a Bazel 9.2.0
workspace (`.bazelversion`) whose `MODULE.bazel` takes that binary with `new_local_repository`;
each action wrote a log of its working directory and its real path, its environment, Bun's
arguments and exit status, the callback arguments (E36) and the files it added under the bin
directory. The builds were `bazel build --keep_going --define=NONCE=<new value> <targets>`, the
nonce changing each action's environment so that every action ran: with Bazel's default strategy
(`linux-sandbox`, E34, E36), with `--spawn_strategy=local` (E35, E36), and with
`--experimental_use_hermetic_linux_sandbox --sandbox_add_mount_pair=/lib
--sandbox_add_mount_pair=/lib64 --sandbox_add_mount_pair=/usr` (E34's last sentence). The oracle
runs are the same Bun commands and `Bun.build()` calls outside Bazel, in a directory holding the same
files at their bin-relative paths and none of the root's undeclared files. E37 and E38 ran outside
Bazel as E32 and E33 did (`--config=<empty file>` and `--no-env-file` before `build`; E38 network
blocked with `unshare -rn`, the environment holding only `TMPDIR`, an empty
`BUN_INSTALL_CACHE_DIR` and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`).

E28 (redone) and E39–E42 were run on 2026-11-29 for the review of the redesign (Part 6), in a new
scratch directory, as E37 and E38 were: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256
above), `--config=<empty file>` and `--no-env-file` before `build` or before the script, network
blocked with `unshare -rn`, and an environment holding only `TMPDIR`, an empty
`BUN_INSTALL_CACHE_DIR`, which stayed empty, and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`. E41's
database was written by the same Bun, and its executables ran with `env -i`.

E43–E46 were run on 2026-11-29 for the second round of the review of the redesign (Part 6). E43–E45
ran in a new scratch directory as E39–E42 did: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256
above), `--config=<empty file>` and `--no-env-file` before `build`, network blocked with
`unshare -rn`, an environment holding only `TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR`, which stayed
empty, and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`, the executables run with `env -i` from another
directory. E46 ran the pinned Bazel 9.2.0 on the same host.

E47–E51 were run on 2026-11-29 for the third round of the review of the redesign (Part 6). E47
reads the job logs of a CI run with the authenticated `gh` CLI. E48–E50 ran in a new scratch
directory as E43–E45 did: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256 above),
`--config=<empty file>` and `--no-env-file` before `build`, network blocked with `unshare -rn`, an
environment holding only `TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR`, which stayed empty, and
`BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`, the executables run with `env -i` from another directory.
E51 ran the pinned Bazel 9.2.0 started with `--nosystem_rc --nohome_rc`.

E52–E56 were run on 2026-11-29 for the fourth round of the review of the redesign (Part 6). E52, E53
and E56 ran in a new scratch directory as E48–E50 did: the pinned Bun 1.4.4 of `@bun_linux-x64` (the
SHA-256 above), `--config=<empty file>` and `--no-env-file` before `build`, network blocked with
`unshare -rn`, an environment holding only `TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR`, which stayed
empty, and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`, E56's executables run with `env -i` from another
directory. E54's install reached only a loopback registry started for it, which served the two
archives; its builds ran with an empty `BUN_INSTALL_CACHE_DIR`, which stayed empty. E55 ran the
pinned Bazel 9.2.0 started with `--nosystem_rc --nohome_rc`.

E57 and E58 were run on 2026-11-29 for the fifth round of the review of the redesign (Part 6), in a
new scratch directory as E52, E53 and E56 were: the pinned Bun 1.4.4 of `@bun_linux-x64` (the
SHA-256 above), `--config=<empty file>` and `--no-env-file` before `build`, network blocked with
`unshare -rn`, an environment holding only `TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR`, which stayed
empty, and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`, E57's executables run with `env -i` from another
directory.

E59–E62 were run on 2026-11-29 for the twelfth analysis (Part 6), in a new scratch directory as E57
and E58 were: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256 above), `--config=<empty file>`
and `--no-env-file` before `build` except where E60 says otherwise, network blocked with
`unshare -rn`, an environment holding only `TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR`, which stayed
empty, and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`, E60's executables copied alone into another
directory and run there with an environment holding only `PATH`.

E63 was run on 2026-11-29 for the thirteenth analysis (Part 6), in a new scratch directory as
E59–E62 were: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256 above) and, as the Windows
target's `--compile-executable-path`, the pinned `bun.exe` of `@bun_windows-x64` (as in E33),
`--config=<empty file>` and `--no-env-file` before `build`, network blocked with `unshare -rn`, an
environment holding only `TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR`, which stayed empty, and
`BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`; the Linux executables copied into another directory and run
there with an environment holding only `PATH`.

E64 was run on 2026-11-29 for the fourteenth analysis (Part 6), in a new scratch directory as
E59–E63 were: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256 above, checked again),
`--config=<empty file>` and `--no-env-file` before `build`, network blocked with `unshare -rn`,
an environment holding only `TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR`, which stayed empty, and
`BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`.

E65 was run on 2026-11-29 for the fifteenth analysis (Part 6), in a new scratch directory as E59–E64
were: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256 above, checked again) and, as
`--compile-executable-path`, the pinned binaries of the seven `@bun_<platform>` repositories of
this host's output base, `--config=<empty file>` and `--no-env-file` before `build` or the script,
network blocked with `unshare -rn`; the builds with an environment holding only `TMPDIR`,
`BUN_INSTALL_CACHE_DIR` (empty, except the file (3) puts there) and
`BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`, the script with an empty environment. The output base's
own sizes (its `bazel-out` about 1 GB, its external repositories about 0.6 GB besides the pinned
binaries) were read with `du` on the same host.

E66 was run on 2026-11-30 for the compile test redesign (Part 6), in a new scratch directory as
E59–E65 were: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256 above, checked again) and, as
`--compile-executable-path`, the pinned binaries of the seven `@bun_<platform>` repositories of
this host's output base, `--config=<empty file>` and `--no-env-file` before `build`, network
blocked with `unshare -rn`, an environment holding only `TMPDIR`, an empty
`BUN_INSTALL_CACHE_DIR` and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`; `bundle-esm` was a plain
directory under `bun/tests/build/fixtures/node_modules/` standing for the hub's package, and the
produced directory a file at its path.

E67 was run on 2026-11-30 for the sixteenth analysis (Part 6), on a copy of E66's sources in a new
scratch directory, as E66 was: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256 above, checked
again) and, as `--compile-executable-path`, the pinned binaries of the seven `@bun_<platform>`
repositories of this host's output base, `--config=<empty file>` and `--no-env-file` before
`build`, network blocked with `unshare -rn`, an environment holding only `TMPDIR`, an empty
`BUN_INSTALL_CACHE_DIR` for each build and `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`.

E68 was run on 2026-11-30 for the seventeenth analysis (Part 6) with the pinned Bazel 9.2.0
(`.bazelversion`), not Bun, in a new scratch workspace started with `--nosystem_rc --nohome_rc`, as
the integration harness starts the inner Bazel (`bun/tests/integration/support/inner.ts`), in a new
output user root and with no `--disk_cache` but in its builds (6) and (7).

E16's `--target` runs were repeated on 2026-11-30 for the eighteenth analysis (Part 6), in a new
scratch directory as E59–E67 were: the pinned Bun 1.4.4 of `@bun_linux-x64` (the SHA-256 above,
checked again), one entry `index.ts` holding `console.log("hi");`, `--config=<empty file>` and
`--no-env-file` before `build`, network blocked with `unshare -rn`, an environment holding only
`TMPDIR`, an empty `BUN_INSTALL_CACHE_DIR`, which stayed empty, and
`BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`.

The eighteenth analysis's follow-up (Part 6) ran E16's value runs on 2026-11-30 the same way, in
another new scratch directory, and E69 with the pinned Bazel 9.2.0 (`.bazelversion`) as E68 was run,
in a new scratch workspace started with `--nosystem_rc --nohome_rc` and a new output user root, with
this host's repository cache.

## Part 3: Decisions

### R1. Two rules, named after Bun's command and mode

`bun_build` (bundles) and `bun_compile` (standalone executable), in `bun/private/build.bzl`, loaded
from `@rules_bun//bun:defs.bzl`. rules_nodejs names its rule after the tool (`esbuild`, P1) and
rules_go its executable rule `go_binary`; `bun_build` is the command bun.com documents (S1) and
`bun_compile` its `--compile` mode (S2), next to `bun_binary`, which already means "run with Bun".
Alternatives: `bun_bundle` (not a Bun term), one rule with `compile = True` (an executable rule
cannot be optional, and the attribute sets differ, FR-031).

### R2. One action per target: the toolchain's Bun runs a rule-owned driver

`ctx.actions.run(executable = <BUN_TOOLCHAIN_TYPE bun>, arguments = [args])`, where
`args = ctx.actions.args()` holds `--config=<isolated_bunfig.toml>`, `--no-env-file`,
`<build_driver.js>` and `<request.json>`, one `args.add` each;
`env = {"BUN_RUNTIME_TRANSPILER_CACHE_PATH": "0"}`, `toolchain = BUN_TOOLCHAIN_TYPE`, no
`execution_requirements` (R14), mnemonics `BunBuild` and `BunCompile`.
`BUN_TOOLCHAIN_TYPE` and `BUN_TARGET_TOOLCHAIN_TYPE` are feature 001's spec terms, not code: in
`build.bzl` they are the private constants
`_EXECUTION_TYPE = Label("//bun/toolchain:execution_type")` and
`_TARGET_TYPE = Label("//bun/toolchain:target_type")`, as `bun/private/npm_package.bzl` L9 and
`bun/private/run.bzl` L10 declare them (seventh analysis, finding C2). This
is the form `npm_replacement_check` already uses for `check_integrity.js`
(`bun/private/npm_package.bzl` L45–L56, `ctx.actions.args()` passed as `arguments = [args]`),
shell-free with `Args` (constitution VI; fifth analysis, finding D1) and with only the toolchain's
Bun (constitution III). The driver's own Bun process gets the rule bunfig as `--config=` and
`--no-env-file`, as Bun does inside the driver (R4): started without them in the execution root, it
read an undeclared root `.env` and `bunfig.toml` (E35). The request (data-model.md, "Build
request") is written with `ctx.actions.write`, so Bazel's own command line stays short on every OS.

A bare `ctx.actions.run` of `bun build` is not enough: E4 shows that the symbolic links Bazel's
sandboxes put in place of inputs (B4) move outputs outside `--outdir` and put the output base's
paths into bundles; E3 shows that the working directory enters comments; and the layout of
rules_js and rules_esbuild, the tool run in the bin directory, fails for Bun as E34–E36 show (R3).

### R3. Bun runs in a private copy laid out as the oracle's directory

The driver creates a private directory `S` with `mkdtemp` under the operating system's temporary
directory of the action (the sandbox's own in a sandbox), and under `S/root`:

- copies every declared file (sources, `deps` sources and data, entry points) as a regular file at
  its **mirror path**: the main repository's files at their workspace-relative path (`File.short_path`
  for source and generated files alike), another repository's at `external/<repository>/<path>`
  (no fixture covers a source from another repository other than npm packages, so the
  documentation does not describe it, constitution II);
- copies every directory a rule produced among those inputs (another target's `output_dir` in
  `srcs`, a `bun_library` dep's `data`; FR-008 makes such directories usable data) recursively as
  regular files at its mirror path, as npm store entries are copied; such a directory is a `File`
  whose `is_directory` is true, which "reflects the type the file was declared as (i.e.
  ctx.actions.declare_directory)" (B17). A checked-in source directory is not supported:
  bazel.build documents no way to detect one (B17), so no rule checks for it, and its files are
  passed with `glob(["<dir>/**"])` (FR-008; Part 4, eighth analysis, finding C1, which also drops
  the attribute-naming `check_no_directory` of the fifth analysis's finding L1);
- lays out npm packages as the pinned Bun's isolated install does (E23, feature 006 BC-11), under
  the directory of the instance's lockfile, where the oracle run installs them: each carried
  instance copied to `<lockfile dir>/node_modules/.bun/<store directory>/node_modules/<package>`
  (`<lockfile dir>` the mirror path of the package holding the hub's `bun.lock`, from the instance's
  `lockfile` label), each dependency edge a directory link beside it, each link record a link
  `<workspace package>/node_modules/<alias>`, a workspace member's link to its package's mirror
  (directory links; on Windows junctions, which need no privilege). Bun's isolated install also
  creates `node_modules/.bun/node_modules`, a fallback holding a link for every dependency name that
  "sits on the upward resolution path of every package in the store, so a package can still resolve
  dependencies it never declared" (`install.hoist`, default `true`, S3, S14); the private copy does
  not create it, as feature 006 does not for `bun_binary` (its intentional difference ID-3,
  `specs/006-bun-conformant-resolution/spec.md` L341–L344), and links only declared dependencies, so
  a bundled npm package that imports a package it does not declare, with the target's `deps` not
  providing that package, fails with Bun's module-not-found error where the oracle run's install
  resolves it through the fallback (E54; LD-3's extension, approved at the plan gate on 2026-11-29, Part 4; the
  `failures` fixture `phantom`; fourth and fifth rounds of the review, Part 6). Bun writes module
  comments and source-map `sources` relative to its working directory (E1, E23), so a store anywhere
  else would differ from the oracle's bytes; the fixtures' lockfile lies below the workspace root
  (`bun/tests/build/fixtures/bun.lock`), so the oracle tests catch a wrong store location (third
  analysis, finding H1). An instance that `store_layout` carries once for several hubs is laid out
  under each of their lockfile directories, as each install writes its own store;
- runs `bun --config=<rule bunfig> --no-env-file build <options> <entries>` with working directory
  `S/root` and, by mode, `--outdir=<bin dir>/<package>/<name>` (directory mode),
  `--outdir=<bin dir>/<package> --entry-naming=<name>.[ext]` (file mode, R5) or
  `--outfile=<bin dir>/<package>/<name>[.exe]` (`bun_compile`), where `<bin dir>` is the relative
  path `ctx.bin_dir.path`, so Bun writes under `S/root/<bin dir>/<package>/`: the path the target's
  outputs have relative to the workspace root, as P1 defines the oracle run;
- checks that each declared output exists where Bun was to write it, failing the build naming the
  one that does not, and in file mode fails naming any other file Bun wrote into the output
  directory (R5), then copies the declared outputs (file mode and `bun_compile`) or Bun's whole
  output directory (directory mode) to the target's outputs and removes `S`; any other file Bun
  wrote is ignored (B3).

Then the bytes match the oracle run's (E1, E2, E23): sources are regular files at the oracle's
relative paths, the working directory is the oracle's, and package paths are those of Bun's
isolated install. Copies cost time proportional to the input size; `bun_binary` already copies
the same files once per target.

`S`'s parent is the driver's `os.tmpdir()`, read from the environment Bazel gives the action; on
Windows it reads `TEMP` and `TMP`. `--action_env` does not reach that environment, since the action
does not use the default shell environment (R8, B1). A test that still sets `TMP` and `TEMP` through
`--action_env` (`build_hermetic_test`) sets them to a fresh, existing directory it
creates under its own temporary directory, whose ancestors hold none of R4's four files, so that
neither `mkdtemp` nor the ancestor check fails for a reason other than the one under test (fourth
analysis, finding U2). The driver takes `S = realpathSync.native(mkdtempSync(…))`, the operating
system's realpath: on macOS the temporary directory lies under `/var`, a link to `/private/var`, and
on Windows `TEMP` may hold an 8.3 short name (`RUNNER~1`), while Bun follows links (E4) and writes
the paths it resolves; `realpathSync` keeps an 8.3 short name, which `realpathSync.native` expands
(E70; CI run 46403946970's Windows jobs, T079); with `S` canonical, the copies, Bun's working directory and the absolute-path check (R9) name the same path
(fifth analysis, finding L10).

Why the rules do not use the layout of rules_js and rules_esbuild (constitution V; convention audit,
Part 6). rules_js runs every JavaScript tool "with the working directory in Bazel's output tree",
its sources copied there first (P8), and relies on Bazel's sandbox together with `patch_node_fs`, on
by default, which patches "the Node.js sync and async `fs` API functions `lstat`, `readlink`,
`realpath`, `readdir` and `opendir`" in the tool's process so that it "cannot resolve symlinks out
of the execroot and the runfiles tree" (P11, `js/private/js_binary.bzl` L149–L161 at v3.6.1, off on
Windows); rules_esbuild does the same and relies on Bazel's sandbox, patching esbuild's resolution
with its `bazel-sandbox` plugin because "esbuild will follow symlinks out of the sandbox when the
sandbox is enabled" (P5); rules_nodejs's bundler (P1) runs esbuild on the execution root's inputs.
For Bun that layout fails: in Bazel's default Linux sandbox Bun follows the sandbox's links, writes
its outputs outside `--outdir`, puts the execution root's real paths into comments and maps, and
resolves undeclared root files through `execroot/_main`, and `--preserve-symlinks` changes none of
it (E34); rules_js's `fs` patch does not carry over, because it replaces functions of Node's
JavaScript `fs` module, which Bun's bundler does not go through: with every function the patch
touches replaced by one that throws, `Bun.build` called none of them and still followed a link out
of its directory (E42), and the Bun counterpart of a resolution hook, a bundler plugin, is what E36
tested; a plugin modeled on rules_esbuild's reproduces the bytes only through callback behavior
bun.com does not document, and makes Bun ignore a declared `tsconfig.json`'s JSX settings and a
declared `package.json`'s `"type"` (E36, S12); without a sandbox, undeclared ancestor `package.json`
and `node_modules` take effect and bun.com documents no option that stops them (E35, R4).

The private copy has a partial precedent in bazel-contrib, rules_go's builders, read in the second
round of the review and stated precisely in the third (Part 6; P10, P12). They run every tool in
the action's working directory, the execution root: `runCommand` and the `protoc` call build an
`exec.Command` without `Dir` (`env.go` L143–L155, `protoc.go` L109–L111), and no builder sets one.
Each compile action takes a work directory under the operating system's temporary directory for
intermediate files (`workDir()`, `ioutil.TempDir("", "rules_go_work-")`, removed afterwards,
`env.go` L99–L120) and trims it from its outputs with the compiler's `-trimpath` (`compilepkg.go`
L332–L336). Inputs are staged there only where a tool needs them: Go sources, linked (copied on
Windows) by their basename "so that we can use -trimpath=workDir" (`cgo2.go` L148–L150,
L455–L481), and cgo sources, gathered into `<work dir>/cgosrcs` only "If cgo sources are in
different directories", for `cgo -srcdir` (L271–L296). The `protoc` builder has `protoc` write
into a temporary directory "to work around long file paths on Windows" and copies the expected
files out, ignoring the others (`protoc.go` L69–L77, L137–L208; P10). So rules_go supports a
per-action directory under the OS temporary directory, inputs staged there for a tool that needs
them in one place, and declared outputs copied out of it. It does not run a tool with such a
directory as its working directory, does not lay inputs out there at their workspace-relative
paths, copies them only on Windows, and uses the directory for `-trimpath`, cgo's single `-srcdir`
and Windows' path length, not to keep a tool from reading undeclared files. R3 goes beyond it
where Bun requires: the copies are regular files on every OS, at their mirror paths, since Bun
follows links and writes paths relative to its working directory (E1, E3, E4), and the copy is
Bun's working directory, which puts the execution root's undeclared files out of reach (E35). That
part is the ruleset's own design, as is the ancestor check (R4); both are what G1 approves.

Alternatives: Bazel copy actions into `<name>.bun/` as `bun_binary` does — rejected, E4: in a
sandbox those copies arrive as links again; a scratch tree artifact under `bazel-out` — rejected,
its ancestors include `execroot/_main/`, which links the workspace root's `package.json`,
`tsconfig.json` and `node_modules` (E9–E11) and would be cached as an output;
`--experimental_use_hermetic_linux_sandbox` — rejected: bazel.build documents that with it "Input
files will be hardlinked to the sandbox instead of symlinked to from the sandbox" (B7), and E34
records that it gives the oracle run's bytes, but the flag is experimental, applies to the Linux
sandbox only (on Linux "the build fails if linux-sandbox is not supported on the machine"), needs
mount pairs for the host's libraries (E34's `--sandbox_add_mount_pair`), and is a flag of the
consumer's command line or `.bazelrc`, which a ruleset cannot set for its consumers; on macOS, on
Windows and with `--spawn_strategy=local` it has no effect, and the links (B4, E4) or the undeclared
ancestor files (E35) remain (second round of the review, Part 6).

### R4. Undeclared ancestor files: unreachable, checked (FR-020, FR-021; gate item G1)

bun.com documents no option that makes Bun ignore an ancestor `tsconfig.json`, `jsconfig.json`,
`package.json` or `node_modules` (S1, S5, S6), and E9–E11 show that each changes the bundle. R3 puts
Bun's working directory and every input under `S`, outside the execution root, so the workspace's
files are not ancestors. Before Bun runs, the driver walks from `S` to the file system root and
fails the build with an English error naming the path when one of `node_modules`, `package.json`,
`tsconfig.json` or `jsconfig.json` exists there; Canary C-ANCESTOR pins that Bun reads each of the
four from an ancestor (its red mode names this check). `bunfig.toml` and `.env` take no effect
anywhere: `--config=` replaces the working directory's `bunfig.toml` (E6, canary C-CONFIG), the
global one is read by package-manager commands only (S3), and `--no-env-file` stops `.env` (E7). A
declared `bunfig.toml` or `.env` therefore takes no effect either, in the target and in the oracle
run, which passes the same rule-owned options; a declared root `bunfig.toml` and `.env` land in
Bun's working directory `S/root`, where Bun would read them without these options, and
`build_hermetic_test` checks that they take no effect (FR-020). bun.com documents
both options (S3, S4) but not that they apply to `bun build`; relying on them is approved under
constitution V at the analysis gate (Part 4, D1) and pinned by C-CONFIG.

This makes the undeclared files unreachable rather than ignored: FR-021's stop condition is met in
its letter, so the plan reports it as G1 (Part 4) and the work that depends on it waits for the
gate.

### R5. Outputs: one declared bundle by default, a directory on request (FR-004, FR-005)

As the bundler rules of rules_nodejs and rules_esbuild (P1 at 5.8.5, macro L447–L466; P5 at
v0.28.0, `defs.bzl` L52–L73), read in full in the third round of the review (Part 6): a target is
in **directory mode** when it sets `output_dir = True`, gives its entry points as `entry_points`, or
sets `splitting = True`, and then declares one directory `<name>` (`declare_directory`, B1);
otherwise, with one `entry_point`, it is in **file mode** and declares the bundle `<name>.js` and,
when `sourcemap` is `linked` or `external`, its map `<name>.js.map`: the names P1 and P5 declare
(`"%s.js" % name`, `"%s.map" % output`), as rules_rollup does and rules_webpack with a name of the
user's (P7, P6); none parses naming templates. `entry_point` and `entry_points` follow P1's
`desugar_entry_point_names` (P1, `helpers.bzl` L55–L58): setting both, or neither, fails analysis
with an English error naming the target and both attributes. `entry_points` gives directory mode
also for one entry point, as in P1 and P5. Outputs lie under the target's package, laid out as in
the oracle run (redesign after the convention audit, Part 6).

- **File mode** (gate item G2, Part 4, as re-decided in the third round of the review; its template
  corrected and `output_css` added in the fourth, Part 6): the driver passes `--outdir=<bin
  dir>/<package>` and `--entry-naming=<name>.[ext]`. bun.com documents `--outdir` with one entry
  point (`bun build ./index.tsx --outdir ./out` gives `out/index.js`) and the entry naming as "a
  template string" that "Bun uses ... for all bundles that correspond to entrypoints", replacing its
  tokens (S1), and requires the token `[ext]` in it: "you must include `[ext]` explicitly" (S11, for
  `naming.entry`, `naming.chunk` and `naming.asset`, whose CLI flags are "Renamed for consistency
  with naming in JS API"). S1 defines `[ext]` as "The extension of the generated bundle" and shows
  it as `js` only for `./index.tsx` and `./nested/entry.ts`. The rule relies on `[ext]` being `js`
  for the bundle of an entry of each of the eight extensions, every `format` and every `target`
  (E52), and on Bun writing the CSS bundle of a CSS import under the same template with `[ext]`
  `css` (E53), which S1 does not say either: it applies a `naming` string to "bundles that
  correspond to entrypoints" and says "The names of chunks and copied assets are not affected", and
  the pinned Bun lists the CSS bundle as `(asset)` while it names it by the entry template, not by
  the asset template (E53). Both are D2 (1), pinned by C-FILEMODE (Part 5), in two parts (fifth
  round of the review, Part 6): the first, `[ext]` = `js` for every entry extension, `format` and
  `target`, is the reliance the user approved at the analysis gate (E13), superseded by the redesign
  and reinstated in the fourth round of the review; the second, the CSS bundle named by the entry
  template with `[ext]` = `css`, was approved at the plan gate (2026-11-29; Part 4). A change in Bun
  fails the build: a declared file that Bun writes under another name is missing, which the driver
  reports naming it, and the file under the other name lies beyond the declared ones, which the
  driver reports too (below). With a map, this template changes only the `debugId` against the third
  round's `<name>.js` (E52), and the oracle run passes the same template (R15). A target name that
  holds `[` fails analysis in file mode, since Bun would replace a token in it (`a[name].js` writes
  `aa.js`, E49). A target name that holds `/`, which bazel.build allows while advising against it
  for rules (B24), is accepted in file mode (fourteenth analysis, finding U1): `declare_file` places
  `<name>.js`, `<name>.js.map` and `<name>.css` in the subdirectory of the package the name gives
  (B1), and Bun writes them there under the same `--outdir=<bin dir>/<package>` and
  `--entry-naming=<name>.[ext]`, a `/` in the entry template placing the bundle in a subdirectory as
  S1's `files/[dir]/[name]-[hash].[ext]` example does, while an asset stays at the top of `--outdir`
  (E64). So the driver's `{outdir}` in file mode is `<bin dir>/<package>`, not the bundle's parent,
  and its check for other files lists the output directory recursively. The map's `sources` are then
  relative to `--outdir`, not to the map's directory, as Bun writes every map below `--outdir`,
  directory mode's included (E64); the rule passes them on as the oracle run writes them (FR-006),
  and the documentation claims nothing about resolving them. `sourcemap` accepts all four values:
  `linked` and `external` write `<name>.js.map` beside the bundle ("A separate `*.js.map` file is
  created alongside each `*.js` bundle", S1;
  `linked` "Requires `--outdir` to be set", which file mode meets), the bundle ending in `//#
  debugId=` and, for `linked`, `//# sourceMappingURL=<name>.js.map` (E49, E52). Bun forces one
  difference from P1 and P5, which pass `--outfile`: with `--outfile` the pinned Bun rejects
  `external` ("cannot use an external source map without --outdir", which bun.com does not say of
  `external`), writes a `linked` bundle and map beside the entry point, overwriting a source of that
  name, and names an inline map's sources relative to the working directory where `--outdir` names
  them relative to the bundle, as every other map (E38, E48, E49). An unset `sourcemap` stays Bun's
  default `none` (P2), where P1 defaults to a map and P5 to `linked`. Naming templates
  (`entry_naming`, `chunk_naming`, `asset_naming`) and `root` fail analysis in file mode, naming the
  attribute and saying that directory mode (`entry_points`, `output_dir = True` or `splitting =
  True`) accepts them: the rule owns the entry naming there, and file mode declares only its named
  files.
  `output_css` (fourth round of the review). P1 and P5 declare the CSS file of a file-mode bundle on
  request, as an output the user names: "Declare a .css file will be output next to output bundle.
  If your JS code contains import statements that import .css files, esbuild will place the content
  in a file next to the main output file, which you'll need to declare. If your output file is named
  'foo.js', you should set this to 'foo.css'." (P1 L328–L334, P5 `esbuild.bzl` L101–L108), added to
  file mode's outputs only (P1 L127–L128, P5 L328–L329); their test and example name it `<name>.css`
  for the target `<name>` (`with_css.css`; P1, P5). Neither macro maps a boolean to a name at the
  tags read. File mode's bundle is always `<name>.js` here (the rules take no `output`), so the one
  name their documentation prescribes is `<name>.css`, which is where Bun writes the CSS bundle
  (E53): `bun_build` takes `output_css` as a boolean, default `False`, that declares `<name>.css`,
  since any other name would be a declared output Bun never writes, and bazel.build says that
  "Typically, output attributes are only used when a rule needs to create outputs with
  user-defined names which can't be based on the target name" (B3; fifth round of the review). With
  `output_css = True` the target declares `<name>.css` beside the bundle and its map (Bun writes no
  map for the CSS, E53), and a target that then imports no CSS fails with the driver's
  missing-output error naming `<name>.css`, where P1 and P5 leave the unwritten output to Bazel.
  With `output_css = False` a CSS import makes Bun write `<name>.css`, which the driver's check
  below fails, naming the file and saying to set `output_css = True`. In directory mode `output_css
  = True` fails analysis, naming the attribute and saying that the directory holds the CSS bundle:
  P1 and P5 then declare an output their directory branch never writes, which Bazel fails at
  analysis ("The following files have no generating action", E55), and the rule gives the same
  outcome with an English message of its own (`build_test`). Any other file Bun writes into file
  mode's output directory, at any depth (a name holding `/` puts the CSS bundle in a subdirectory,
  E64), fails the build with the driver's English error, naming the target and
  each file and saying what declares it: the CSS bundle without `output_css` (`output_css = True`);
  an HTML import's files, `<name>.html` and its script `page-<hash>.js` with `target` `bun` or
  `node` (E53; with `browser` or no `target`, Bun's default being `browser`, the import itself fails
  with Bun's `No matching export ... for import "default"`, E53, E58); a `file`-loader asset (a PNG,
  any extension mapped to `file`), a `.wasm` asset, a `.node` asset with `target` `bun` or `node`
  (with `browser` the import itself fails with Bun's `Loading .node files won't work in the
  browser`, E25, E58), or a database imported with `embed: "true"` with `target = "bun"` (with
  `browser` or `node` Bun's `To use the "sqlite" loader, set target to "bun"`, E41, E58), each under
  a hashed name (E53); each of these imports with each of these `target` values is a `failures`
  fixture (data-model.md; final check of the review, Part 6); directory mode for all of these but
  the CSS bundle. bun.com documents that Bun copies such files "into `outdir`"
  (S1, S8) and E53 shows it, so the driver, not an undocumented failure of Bun's, keeps a file-mode
  target from losing a file its bundle names (Part 4, G2; D4 withdrawn under it). Neither P1 nor P5
  has a check that fails on an undeclared file: P1's file mode declares `output_css` on request and
  leaves every other file undeclared, and P5's also offers `out_dirs`, directories the user names
  that file mode declares for assets an esbuild naming template puts in a subdirectory (P5
  `esbuild.bzl` L109–L123, L333–L335; `out_dirs` with `output_dir` fails, L291–L292), a file outside
  them staying undeclared without an error (fifth round of the review, Part 6). `out_dirs` is not
  adopted, a considered alternative of G2 (Part 4), although P5 is the maintained successor of P1's
  package, which bazel-contrib removed in rules_nodejs 6.0.0 (P1): directory mode already declares
  every file Bun writes, assets among them, so `out_dirs` would only add a second way to keep an
  asset, one that needs `asset_naming` in file mode (final check of the review, Part 6). bazel.build
  allows that without requiring it ("They may write other files, but anything not in outputs won't
  be available to consumers", B3), and such a file, unavailable to consumers, would leave a bundle
  that names it broken without an error. The check is the half of the exact-output check that the
  convention audit dropped (Part 6), kept for file mode only, the mode whose outputs are named
  files; directory mode captures every file Bun writes there (spec FR-004).
- **Directory mode**: the driver passes `--outdir=<bin dir>/<package>/<name>` and copies everything
  Bun wrote under it; regular files only (B1), which is all Bun writes.

Beyond these, the driver checks nothing about what Bun wrote: other files (for example under
`S/root` outside the output directory, which a naming template could reach, E15, though R7 rejects
such templates at analysis) are ignored, as bazel.build allows ("They may write other files, but
anything not in outputs won't be available to consumers", B3) and as rules_go's `protoc` builder
ignores unexpected files (P10). A declared output Bun did not write fails the build: once Bun has
exited with status 0, the driver checks that each declared output exists where Bun was to write it
(the bundle, its map and the CSS bundle, the output directory, the executable) and fails with an
English error naming the target and the missing output, before it copies anything. bazel.build
states this as the rule's duty ("Actions must create all of their outputs", "All declared outputs
must be written by some action", B3) and documents no check that enforces it, so the rules do not
leave it to Bazel (review of the redesign, Part 6). `driver_test` records both checks red before the
driver has them. `DefaultInfo.files` and the runfiles are all outputs, as in P1 and P5 (P1
L194–L197), so `data = [":bundle"]` gives consumers every file (US1-3).

Two further departures from P1 and P5 rest on bazel.build's text (B3; fifth round of the review,
Part 6). The rules take no `output` attribute: P1 and P5 take `output`, "Name of the output file
when bundling" (P1 L324–L327; P5 `esbuild.bzl` L97–L100), which their macros default to
`"%s.js" % name` and let the caller replace (P1 L459–L461; P5 `defs.bzl` L65–L67), while file
mode's names here are always `<name>.js`, `<name>.js.map` and `<name>.css`, and bazel.build says
"Typically, output attributes are only used when a rule needs to create outputs with user-defined
names which can't be based on the target name". And the outputs are not predeclared: the rules
declare them with `ctx.actions.declare_file` (B1) and list them in `DefaultInfo.files`, so a target
`web` has no labels `:web.js`, `:web.js.map` or `:web.css`, and consumers name `:web` (in `data`, or
as `bun_binary`'s `entry_point`), as bazel.build writes of the deprecated `outputs` parameter of
`rule`: "Prefer using non-predeclared outputs and explicitly adding outputs to `DefaultInfo.files`.
Use the rule target's label as input for rules which consume the output instead of a predeclared
output's label." The first passage is also why `output_css` is a boolean (above).

FR-005: a file-mode target whose `sourcemap` is unset, `none` or `inline`, without `output_css`, has
one output, `<name>.js`, and `bun_binary` accepts it as `entry_point` as it stands: the attribute is
`attr.label(allow_files = True)` and `_check_entry_point` (`bun/private/run.bzl` L136–L143) requires
exactly one file with one of the eight extensions of FR-002, which the bundle is (`consumers_test`'s
`serve`). With a map or the CSS bundle the target has two or three files, and that check rejects it
with its existing message, as it rejects a directory-mode target; such a bundle reaches a program
through `data`. So `bun_binary` needs no change and no provider; the private `BunBuildInfo` and the
change to `run.bzl` of the earlier design are dropped (review of the redesign, Part 6), and so is
the earlier copy of the target's other outputs as data (fifth analysis, finding E1).

The bundle `<name>.js` has the short path `<package>/<name>.js`, which a source file `<name>.js` of
the same package has too. Bazel reports that conflict for a predeclared output, as P1's macro
declares one ("generated file 'app.js' in rule 'app' conflicts with existing source file"), but not
for a file declared with `ctx.actions.declare_file`, as the rules declare theirs, and a target that
takes both into its runfiles gets the source file and not the bundle, with no message (E51). This
stays a recorded observation: no test of this feature covers it, so the documentation claims nothing
about it (constitution II; the third round's documentation duty is dropped in the fourth, Part 6).

### R6. Options map one-to-one to Bun's flags; unset is absent (FR-010–FR-019, P2)

data-model.md lists each attribute, its flag and its form. Strings default to `""` and booleans to
`False`, meaning "not passed". `define` and `loader` are passed sorted by key and `external` sorted
and de-duplicated, so the order in `BUILD` changes neither the command line nor the cache key
(FR-015). `--define=K=V` is bun.com's form (S1; the colon form also works, E16; canary C-FLAGS pins
the one passed, also for a value holding `:`, which Bun takes whole after the first `=`, E16). Values
from a closed set that bun.com documents are checked by Bazel (below); other values Bun validates
are not validated by the rule (US2-9: Bun's error, E16), with one exception, the loader values
below.

Enumerated values (eighteenth analysis follow-up, Part 6). An attribute whose values bun.com
documents as a closed set is an `attr.string` whose `values` are those values and `""`, the unset
value (P2), as P1 declares `format`, `platform` and `sourcemap` (`esbuild.bzl` L283–L284,
L344–L346, L352–L353) and P5 `format` and `platform` (L66–L67, L132–L134), each with `""` among
its values. Each list follows S1's CLI table, in its order, and `bun build --help` gives the same
values (E16): `target` `["browser", "bun", "node", ""]`, `format` `["esm", "cjs", "iife", ""]`, `sourcemap` `["linked", "inline",
"external", "none", ""]`, in `bun_build` and in `bun_compile`, and `packages` `["external",
"bundle", ""]`. Bazel rejects any other value with its own error naming the target, the attribute,
the allowed values and the value (B30), where the pinned Bun's message for `--target` names neither
the flag nor the value (`Invalid Argument ''`) and Bun accepts a `format` bun.com does not document
(`internal_bake_dev`, E16). bazel.build says only that "An error is raised if any other value is
given" (B30); the pinned Bazel raises it when it loads the `BUILD` file, before analysis, and puts
the whole package in error, so that every target in it fails and a target elsewhere that depends on
one fails analysis (E69). Such a case is therefore not a `build_test` case, whose targets under test
share the package `bun/tests/build/cases/`: `build_failures_test` builds it in a package that holds
only such cases (R15). `""` is listed so that the unset value can also be written out, as in P1's
and P5's lists; Bazel does not check a default (E69). The other string attributes keep their own
checks or none: `env_mode` takes `<PREFIX>*`, an open set, which the rule checks (R8); the naming
templates, `root` and `public_path` are templates and paths (R7); `jit_policy` is a number, which
Bun validates (E50); `loader` is a `string_dict`, which takes no `values` (B30), so the rule checks
the six values below and Bun the others (`invalid loader "nope"`, E16); `bun_compile`'s `--target`
is rule-owned, read from data-model.md's table, whose analysis error covers any other platform
(R10).

Loaders (FR-015; review of the redesign, Part 6). The `loader` attribute maps an extension to a
loader (`--loader=<.ext>:<loader>`, S1). Analysis fails, naming `loader`, the key, the value and the
bun.com page, for the six values bun.com documents as unavailable in the bundler: `dataurl`,
`binary`, `base64`, `copy` and `empty` ("The esbuild loaders `dataurl`, `binary`, `base64`, `copy`,
and `empty` are not implemented", bun.com/docs/bundler/esbuild, S11) and `sh` ("not available in the
bundler or in the runtime", bun.com/docs/bundler/loaders, S8). Bun's own check does not catch all of
them: the pinned Bun accepts `dataurl` and `base64` and inlines `""`, and takes `sh` as the `file`
loader, without a message, while it rejects `binary`, `copy` and `empty` as `invalid loader` (E40),
and does the same with `--compile` (E44); `bun_build` and `bun_compile` fail all six at analysis, so
the message names the page. The other loaders of S8 are each covered in the usage S8 documents for
them, with the outcome the rule gives (data-model.md, Fixtures, `loaders`; E28, E41):

- by default extension, inlined into the bundle, in file mode: `js` (`.mjs`), `jsx`, `ts`, `tsx`,
  `json`, `jsonc` (`.jsonc`), `toml`, `yaml`, `xml`, `text` (`.txt`); `jsx` and `tsx` with
  `packages = "external"`, so the JSX runtime import stays an import (E27);
- the further extensions S8 lists among the file types the bundler supports by default, without a
  section or a loader name: `.json5`, inlined as an object, and `.md` and `.markdown`, inlined as a
  string of HTML, in a file-mode `bun_build` target and in a `bun_compile` executable, which prints
  them (E43; second round of the review, Part 6);
- by default extension, writing further files, in directory mode (in file mode `css` writes
  `<name>.css`, an output with `output_css = True`, and the others fail with the driver's error,
  E53, R5): `css` (`.css`; also in file mode with `output_css`), `file` (`.png`), `napi` (`.node`,
  `target = "bun"`; with `browser` Bun's error, E25) and `html` (`.html`, `target = "bun"`, the
  full-stack build S8 describes; with `browser` Bun's error, E53);
- `sqlite`, by the import attribute S8 requires and `target = "bun"`: `with { type: "sqlite" }`
  keeps the import in the bundle and the database outside the outputs, as S8 documents, in file
  mode; `with { type: "sqlite", embed: "true" }` copies the database into the output directory
  under a hashed name (directory mode; in file mode the driver's error, E53), and in a `bun_compile`
  executable Bun embeds it (S2, S8), which the compile fixtures run; with `embed` and
  `target = "browser"`, Bun's error (E41).

The mapping form is claimed for the loaders where E28 shows it taking effect: a target maps another
extension to each of `js`, `jsx`, `ts`, `tsx`, `json`, `toml`, `yaml`, `xml`, `text`, `css`, `file`,
`napi` and `html`, and Bun handles the file as it handles the default extension (the same inlined
value, or the same kind of output file under the mapped extension). It is not claimed for `jsonc`,
where the pinned Bun parses the mapped file as JSON (`error: JSON does not support comments`, E28),
so the fixture uses the default `.jsonc`; nor for `sqlite`, which S8 documents only with the import
attribute: mapped, it writes the source's absolute path into the bundle, so the build fails with
R9's error naming the output (E41), which `build_failures_test` checks; nor for `.json5`, `.md` and
`.markdown`, for which S8 names no loader: the names the pinned Bun takes for them, `json5` and `md`
(E40, E43), are undocumented. In `bun_compile` the mapping is claimed for the usage S2 documents,
`.md` mapped to `text` (E44).

The rules' own analysis failures, each naming the attribute and value, are exactly these, for what
the command line cannot express, the outputs cannot be predicted from, or bun.com documents as
unavailable (fourth round of the review: the list is complete). In `bun_build`: both or neither of
`entry_point` and `entry_points`; in file mode a naming template, `root` or a target name holding
`[`; `output_css = True` in directory mode (R5; the earlier failures in file mode for several entry
points, `splitting` and `sourcemap` `linked` or `external` are gone with the third round of the
review, Part 6); an `env_mode` that is not `inline`, `disable` or `<PREFIX>*`, and `env_mode = "*"`,
an empty prefix (R8); a name in `env` that is not of ASCII letters, digits, `_` and `$` or starts with a digit (T124); a `define` key
`process.env.<NAME>` for a name `env_mode` selects (R8). In both rules: an entry point whose
extension is not one of the eight of FR-002; a `define` key holding `=`; a `loader` key not starting
with `.` or holding `:`; a `loader` value of the six above; R7's path checks. In `bun_compile` only:
an `entry_point` that is not exactly one file, with `_check_entry_point`'s wording; no target
toolchain for the target platform, or a platform outside data-model.md's table; an `exec_argv`
element that is empty or holds whitespace (R10). `bun_build`'s `entry_point` is
`attr.label(allow_single_file = True)`, as P1's and P5's (P1 L261–L262, P5 `esbuild.bzl` L44–L45),
so Bazel itself fails analysis for a label that gives several files ("the label must correspond to a
single File", B10; "'<label>' must produce a single file", E55), not the rule, which checks only the
file's extension; `bun_compile`'s keeps `bun_binary`'s shape (R10). Bazel's `values` check of
the enumerated attributes above is no analysis failure: it fails the package when Bazel loads it
(E69).

Rule-owned options, always passed and documented (P2, FR-019): `--config=<rule bunfig>`,
`--no-env-file`, `--outdir=<bin dir>/<package>` and `--entry-naming=<name>.[ext]` (file mode, R5) or
`--outdir=<bin dir>/<package>/<name>` (directory mode), and with `--compile`
`--outfile=<executable>`, `--target=<bun-…>` and `--compile-executable-path=<target Bun>` (R10);
in every mode `--metafile=<S>/meta.json`, which the driver appends, since only it knows `S`
(Part 4, G4; added 2026-12-01).

### R7. Naming and root stay inside the output directory (FR-016)

In `bun_build`, `entry_naming`, `chunk_naming`, `asset_naming` and `root` need directory mode
(`entry_points`, `output_dir = True` or `splitting = True`; R5; an analysis error in file mode,
where the rule passes its own `--entry-naming=<name>.[ext]`). In directory mode the templates fail
analysis when they are absolute (start with `/` or a drive letter) or hold a `..` segment (E15).
The root is bounded by the root of the target's repository: the workspace root for the main
repository, `external/<repository>` for another (corrected on 2026-12-02, T120: it had been bounded
by the workspace root only, so `../..` from a package of another repository gave `--root=external`
and output paths holding the repository's canonical name). A drive is an ASCII letter and `:`, and `\` counts as absolute too, on every execution platform,
since such a value is not portable; any other `:` leaves a value relative (corrected on 2026-12-02,
T099: any character before `:` had counted as a drive, so `1:[name].[ext]` failed analysis).
`bun_compile`'s `asset_naming` (R10) gets the same check: there Bun writes no asset file and names
the embedded asset by the template, and a `..` names one outside `/$bunfs/root/`
(`/$bunfs/root/../logo.png`, E44), which bun.com does not describe (second round of the review, Part
6). `root` is relative to the target's package (`.` is the package), joined to its mirror path and
normalized; it may hold `..` segments while it stays inside the root of the target's repository,
and fails analysis when it is absolute or leaves that root: the workspace root (the root of the
mirror) for the main repository, `external/<repository>` for another (since T120, FR-016). The default root is the first
common ancestor of the entry points' mirror paths (S1's term: the deepest directory that holds every
entry point; E13). E59 (twelfth analysis) shows what Bun does with other roots. A root above
`S/root` would put the names of `S`'s directories (`root`, `rules_bun_build-<random>`) into the
outputs' paths, and an absolute root the whole path of `S`, which is why such a root fails analysis.
A root that normalizes to the workspace root is passed as `--root=.`: `--root=` with an empty value
gives Bun's default root, not its working directory. The `multi` fixture `multi_root_workspace`
builds such a root and is compared with the oracle (E65; fifteenth analysis, finding M2).

A root must also be an ancestor of every entry point's mirror path, else analysis fails naming
`root`, the root's mirror path and the first entry outside it (thirteenth analysis, finding K1). A
root `r` is an ancestor of an entry `e` when `e` starts with `r/`; the workspace root, passed as
`--root=.`, is an ancestor of every entry. bun.com describes the root only as "The root directory of
the project", by default "the first common ancestor of all entrypoint files", and in every example
the root is above the entry points (S1). For an entry outside the root the pinned Bun writes the
output under `_.._` segments inside `--outdir`, one for each level its path goes above the root
(E59), a form bun.com does not document; the rule never reaches it instead of relying on it
(constitution V). The twelfth analysis had accepted such a root, with the `multi` fixture
`multi_root_sibling`; the thirteenth makes it the analysis failure that `build_test` checks, and the
fixture is gone. With every entry under the root, the root names a directory of the private copy, so
Bun's own errors for a root that names no directory or a file (`ENOENT` and `ENOTDIR opening root
directory "<root>"`, E59) cannot occur.

A chunk or asset whose template holds `[dir]` and whose source lies outside the root (a file above
the entries' common ancestor) gets `_.._` segments too, with or without `--root` (E59); bun.com's
`[dir]`, "The relative path from the project root to the parent directory of the source file", does
not cover that case. The rule predicts no such name and claims nothing about it: directory mode
copies whatever Bun wrote into the directory (R5), no fixture has such a source, and the
documentation states nothing about it. The rule predicts no file name from the templates or the
root, since the directory holds whatever Bun writes (R5); the template checks keep outputs inside
the target's directory, and the root checks keep the paths of `S` out of the outputs' paths and
every entry under the root. The file-mode prediction of `[dir]`, `[ext]` and the root, which C-NAMES
pinned, is gone with the redesign (Part 6).

### R8. Environment-variable inlining through `define` (FR-018; gate item LD-2)

Attributes: `env` (`string_dict`, name to literal value) and `env_mode` (Bun's `--env` value:
`"inline"`, `"<PREFIX>*"` or `"disable"`; unset is Bun's default `disable`). `env` is a
`string_dict` of environment variables, as `env` of `bun_binary` and `bun_test`
(`bun/private/run.bzl`) and the `env` of `ctx.actions.run` (B1); here the variables are inlined,
never put in Bun's environment. The mode has its own name because the public API only grows and an
attribute name cannot change after a release (fourth analysis, finding I1). The rule turns the
variables `env_mode` selects (all for `inline`, those starting with the prefix for `<PREFIX>*`, none
for `disable`) into `--define=process.env.<NAME>=<JSON string>`, sorted by name, and never passes
`--env` to Bun. bun.com documents that `--env` "uses `define`" (S1) and E8 shows the same output.
bun.com documents `<PREFIX>*` only with a prefix (S1: `--env ACME_PUBLIC_*`), so `env_mode = "*"`,
an empty prefix, fails analysis with a message saying to use `env_mode = "inline"` (fourth analysis,
finding A1). A `define` key `process.env.<NAME>` for a name `env_mode` selects would give Bun two
`--define` flags for one key, and bun.com does not say which one wins, so analysis fails naming
`define`, `env` and the key (fifth analysis, finding L2).

Bun's own process gets only rule-owned variables (data-model.md, "Bun's environment"): the private
`TMPDIR`/`TMP`/`TEMP` and `BUN_INSTALL_CACHE_DIR` under `S`, `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`,
and on a Windows execution platform `SYSTEMROOT` as the action received it. Without `--env` none of
them can be inlined, and E8 shows that a `NODE_ENV` in Bun's environment would reach the bundle
without any option, so no declared value enters it. The declared values `env_mode` selects are
in the request's `arguments`, an input of the action, hence in its cache key, which `build_test`
checks for a changed selected value (B16; final check of the review, Part 6); the invoking shell is
not part of the action's environment (`use_default_shell_env = False`, B1). The resulting difference from "the oracle run with exactly
those variables set" is LD-2 (Part 4).

### R9. Absolute paths in outputs fail the build (FR-006, FR-007; gate item LD-1)

E5: Bun writes `__filename` and `__dirname` as absolute paths, which would be `S`'s random path. The
driver searches every output (bundles and executables alike) for `S`'s absolute path, in its `/`
form and, on Windows, also with single `\` separators and with each `\` doubled, the form a
JavaScript string literal holds (`"C:\\…"`; fifth analysis, finding U1), and fails the build naming
the first file that holds it, so no output holds a path of the build machine. The oracle run writes
its own absolute path instead, which is LD-1. The check takes the platform as a parameter, which the
driver sets to `process.platform`, so `driver_test` records the Windows forms red and green on Linux
and the Windows CI run only confirms them (sixth analysis, finding H1).
The check's run over a `bun_compile` executable is `driver_test`'s compile-mode case, recorded red
before the driver handles mode `compile` (eleventh analysis, finding G1): it calls the driver's
`finishCompile`, which only compile mode adds, so its red is real (thirteenth analysis, finding I2).

### R10. `bun_compile`: the target platform's pinned Bun as base executable (FR-030–FR-035)

The rule declares `BUN_TOOLCHAIN_TYPE` (mandatory, execution platform) and
`config_common.toolchain_type(BUN_TARGET_TOOLCHAIN_TYPE, mandatory = False)` (B5), in code
`_EXECUTION_TYPE` and `_TARGET_TYPE` (R2). The target
toolchain's `bun` is an input of the action, as rules_python's zipapp embeds the target runtime
(P3) and as `bun_binary`'s Windows stub already takes its template from a target-platform toolchain
(`run.bzl`, `_windows_stub`). Cross-compiling follows `--platforms`, as rules_go does (P2).

- `--compile-executable-path=<that file>` always (S1; E17, E18: without it Bun downloads), and
  `--target=bun-<os>-<arch>[-musl]` from the target platform's constraints read with
  `ctx.target_platform_has_constraint` (B11; `@platforms//os:{linux,macos,windows}`,
  `@platforms//cpu:{x86_64,aarch64}`, `//bun/platforms/libc:musl`), giving the seven targets of S2
  that the pinned toolchains cover (data-model.md's table; E19; E20: the target must match the
  binary). `bun-windows-arm64`, S2's eighth, has no pinned Bun and is out of scope (spec
  Assumptions): Windows on `aarch64` fails analysis like any combination outside the table, also
  when a consumer registers its own target toolchain for it.
- No target toolchain, or a constraint combination outside data-model.md's table: analysis fails
  naming the platform (`_required_toolchain`, FR-032; the platform from
  `ctx.fragments.platform.platform`, B12). The toolchain is checked first, with
  `_required_toolchain`'s message, which names the toolchain type; then the table, before any field
  of the toolchain is read, with a message of its own saying that the platform is not one of the
  seven, so `build_test` tells the two apart: `freebsd_x64` without a target toolchain,
  `no_stub` (Windows on `aarch64`) with a test-only one registered (sixth analysis, finding M5).
- Output `<name>`, or `<name>.exe` for a Windows target platform, passed as `--outfile` so no suffix
  is left to Bun (E21; FR-034), and nothing else (redesign after the convention audit, Part 6). With
  `sourcemap` set, Bun embeds the map: "The `--sourcemap` argument embeds a sourcemap compressed
  with zstd, so that errors & stacktraces point to their original locations" (S2), and the
  executable alone maps its stack traces to the sources (E37; C-COMPILE). With the options in scope
  Bun writes beside the executable exactly these files: `<outfile>.map` for `sourcemap` `inline`,
  `linked` and `external`, and with `splitting` and a source map also a map per chunk,
  `<chunk>-<hash>.js.map` (E22, E32, E56); no other option writes a file (E44, E50, E56). bun.com
  names `<outfile>.map` only for `--obfuscate`, and for `--sourcemap=external`, with `--aot` (S1),
  both out of scope, and says that `--sourcemap` embeds the map (S2), so the rule declares none of
  these files (D2 (2) superseded, Part 4) and ignores them, as bazel.build allows (B3): the
  executable is one self-contained file that runs without them (E37, E56, E57; C-COMPILE), so no
  file it needs is lost (spec FR-004; fourth round of the review, Part 6). `compile:run_test` shows
  it for the rule's own executables, each the only output Bazel has of its target and so without the
  files Bun wrote beside it in the private directory (fifth round of the review, Part 6): the host
  fixture `hello` (`splitting = True`, `sourcemap = "linked"`), whose entry imports dynamically a
  module that calls a function of another module that throws, prints the imported value and a stack
  that names the thrown module's source file, and `hello_off` (`sourcemap = "inline"`), whose
  entry calls that function itself, prints such a stack (E57, E66). `external`, which gives the
  bytes of `linked` for the same inputs with the pinned Bun (E66), is covered by `build_test`'s
  request case and C-COMPILE's run of Bun's own such executable alone (E37; Part 5; compile test
  redesign, Part 6).
  bun.com documents embedding for a `file`-loader import (S2) and says nothing of a CSS file
  imported from JavaScript (E33), so the documentation claims nothing about CSS imports (D2 (4)
  withdrawn, Part 4). The driver applies the absolute-path check (R9) to the executable
  (`driver_test`'s compile-mode case; eleventh analysis, finding G1). `DefaultInfo(executable = …)`;
  the executable needs no launcher: it is one self-contained file that embeds its runtime and reads
  no runfiles, which constitution 2.3.1's principle VI exempts (Part 4, D3), as the outputs of
  `go_binary` and `cc_binary` have none.
- Accepted options: those S2 shows with `--compile` and that write only declared outputs, E44
  showing for each option the second round of the review added (Part 6) that Bun writes `<outfile>`
  and nothing else: `minify` and, shaped as `bun_build`'s, `minify_whitespace`, `minify_syntax` and
  `minify_identifiers` (S2 shows granular minification with `compile`, S1 gives the flags), `loader`
  (S2: "pass `--loader .md:text`"; the six values of R6 fail analysis as in `bun_build`),
  `asset_naming` (S2: "Bun renames imported assets according to `--asset-naming`"; Bun names the
  embedded asset by it, E44; R7's check), `sourcemap`, `define`, `splitting` (S2: "Use `--compile`
  with `--splitting` to create an executable that loads code-split chunks at runtime", the
  documented usage; S2 does not say where the chunks live, so the rule, which declares only the
  executable, relies on the executable running without the files Bun wrote beside it, an
  undocumented form: D2 (3), approved in Part 4, pinned by C-COMPILE, which runs such an executable
  on its own), and the four autoload settings as booleans defaulting to Bun's defaults, a flag
  passed only when the value differs (`--no-compile-autoload-dotenv`,
  `--no-compile-autoload-bunfig`, `--compile-autoload-tsconfig`, `--compile-autoload-package-json`).
  Since the third round of the review (Part 6), also the two runtime options S2 documents with
  `--compile` that the pinned Bun's `bun build --help` lists, each of which writes `<outfile>` and
  nothing else, deterministically (E50): `exec_argv` (`string_list`, default `[]`), "Embed runtime
  arguments, available at runtime in `process.execArgv`" (S2), passed when not empty as one
  `--compile-exec-argv=<the elements joined by single spaces>`, the form S2 shows
  (`--compile-exec-argv="--smol --user-agent=MyBot"` giving `["--smol", "--user-agent=MyBot"]`), in
  the order given; the pinned Bun splits the value at spaces, keeps quotes as characters, and lets a
  second `--compile-exec-argv` replace the first (E50, C-FLAGS), so an element that is empty or
  holds whitespace fails analysis naming `exec_argv` and the element; and `jit_policy` (`string`,
  default `""`), `--compile-jit-policy=<v>`, which "starts the executable with JavaScriptCore's
  tier-up thresholds multiplied by `n`", "The default, `1`, is the normal JIT policy" (S2), its value
  validated by Bun as other values are (R6; the pinned Bun: "Must be a number >= 1", E50). bun.com
  documents no way for a program to read the policy, so `jit_policy` is checked only by the build
  request (`build_test`) and by oracle equality (`hello_off` sets it) and documented only as the
  flag it passes, as `autoload_tsconfig` is (FR-031); `exec_argv` is also run, `hello` printing
  `process.execArgv`. S2 also shows
  `--disallow-code-generation-from-strings` and `--trim` ("experimental"): the pinned Bun 1.4.4
  lists neither, accepts both with `--compile` and writes the bytes it writes without them, and
  `eval` still works in such an executable (E50), so both are out of scope, as are
  `--bytecode-order`, which needs `--bytecode`, and `bun compile` (`--aot`, "experimental"), which
  the pinned Bun does not list. `--bytecode`, `--asset`, `--windows-*` are out (FR-035).
- One entry point (Part 4, D2): `entry_point`, an `attr.label` with `allow_files = True` as
  `bun_binary`'s, failing analysis with `_check_entry_point`'s wording (`bun/private/run.bzl`)
  unless it is exactly one file with one of the eight extensions of FR-002. E22 shows that Bun
  accepts several entry points and runs the first, but no bun.com text says which one runs (S2
  documents several only for workers), so the rule does not rely on it; workers are out of scope.
- Build-time configuration and packages, as for `bun_build` (twelfth analysis, finding H2): Bun
  runs in the same private copy with the same rule-owned `--config=` and `--no-env-file`, so a
  declared `bunfig.toml` or `.env` takes no effect and a declared `tsconfig.json` or `package.json`
  does, at build time, apart from the run-time `autoload_*` settings; and the copy links declared
  dependencies only, so a bundled package's phantom import fails (LD-3). E60 shows each with
  `--compile`; `bun_compile` has its own tests of them (`build_hermetic`'s `cli:compiled`, which
  declares the root `bunfig.toml` and `.env`; `compile:oracle_test`'s `hello_off`, which declares
  a `tsconfig.json` and a `package.json`, each shown to take effect by an oracle run without it,
  E66; `build_failures`' `cli:phantom`), so its documentation claims them on its own evidence
  (constitution II).

E19 shows the seven builds deterministic offline; macOS executables are tested by running the host
one on `macos-latest` (US4-6; `compile:run_test` and the `bazel run` of `hello` in the CI `test`
job), not signed by the rule (S2, S10). The pinned
Bun signs a `bun-darwin-arm64` executable itself, ad hoc and in process, and writes a
`bun-darwin-x64` one without signing it; it spawns no `codesign` (SRC1–SRC3), so the compile action
runs no host tool (constitution III; fifth analysis, finding U3). Signing for distribution stays the
consumer's step (S2, S10).

### R11. Produced directories in `data` of the existing rules (FR-008)

`check_no_directory` (`bun/private/library.bzl`) and its two calls, in `bun_library` and in
`_bun_run_impl` (`run.bzl`), are removed: a directory that `File.is_directory` reports is one a
rule declared (B17), and every such directory in `data` is now accepted, while a checked-in source
directory is not supported (FR-008; Part 4, eighth analysis, finding C1). Removing the check also
let a produced directory through where FR-008 accepts none, as an entry point, a test file, a
preload or a source: `bun_binary`'s and `bun_test`'s analysis then failed with Starlark's `key
... not found in dictionary` (the copy-tree lookup of the entry point, test file or preload) or
accepted it silently (`srcs`, a `bun_library` dep's `srcs`; final review, Part 6, finding B).
`library.bzl`'s `check_no_source_directory` (`srcs`, `preload`) and `check_no_dep_source_directory`
(the sources of each dep, also for `bun_build` and `bun_compile`) and `_check_entry_point`'s
`is_directory` test restore an English analysis error there, naming the attribute; `build_test`'s
`_DIRECTORY_FAILURES` cases use a produced directory with a source extension (`dir.js`,
`dir.test.ts`), which `allow_files` admits. `bun_binary`, `bun_test` and
`bun_library` copy a produced directory into the copy tree with bazel-lib's
`copy_directory_bin_action` (B13), as store entries are copied (`run.bzl`, `_package_layout`), at
its runfiles path; the launch configuration lists it in its own field, `data_directories`, apart
from the store directories: the load guard admits the files under each as it admits store entries,
and the stale-link check takes each, with every `node_modules` directory under it, for declared
(corrected on 2026-12-02, T093: it had walked into them and rejected their `node_modules` entries as
stale links, where this text said it did not see them; Part 6, "Third re-run of the final review").
Under `bazel coverage` the launcher maps a record of a file under such a copy to the file's path
under the produced directory's `File.path`, as it maps a declared copy to its original's, from the
launch configuration's `data_directory_originals` (added on 2026-12-02, T104: such a record had
failed the test with `names no declared file`).

### R12. Shared layout code

`run.bzl`'s instance collection, `_check_unique`, `_store_path` and link computation move to
`bun/private/store_layout.bzl`, which returns a description (instances with the directories of the
lockfiles they come from, store directories, edges, link records); `bun_binary` turns it into copy
and link actions as today, under its one `.store/`, and the driver into copies and links under each
lockfile directory of `S/root` (R3). Behavior of `bun_binary`/`bun_test` does not change; their
tests stay green unchanged.

### R13. Command-line limit on Windows (US5-3)

On a Windows execution platform (`process.platform` is `win32` in the driver), the driver builds
Bun's argument list and bounds the length of its command line: the least with no argument quoted,
the most with every argument quoted and each double quote and backslash escaped, no quoting rule
being documented (since T123; T118 had relied on libuv's `quote_cmd_arg`, known from source only,
SRC7–SRC9, E83, which constitution V forbids). It fails before Bun runs when the least length is
over 32,767 characters; when only the most is, Bun runs, and a failure, Bun's own or the process not
starting, names the limit as a possible cause, bun.com documenting no form for a process that does
not start (S19), so that a command line within the limit always reaches Bun (US5-3). It fails above 32,767 characters, Windows' limit, naming the
length and the limit; otherwise the list is passed whole. The limit is the operating system's:
Microsoft documents `CreateProcessW`'s `lpCommandLine`, "The command line to be executed.", with
"The maximum length of this string is 32,767 characters, including the Unicode terminating null
character." (W1), and `launcher.js` counts that null in the length it compares (L46–L48, L68–L70).
Bun's own run with such a command line meets the same limit on Windows, so this is no difference
from the oracle run (P3), only an English message in place of the operating system's. On Linux and
macOS the driver applies no such check: it passes whatever Bun accepts, and the target builds as the
oracle run does (`oracle_test`'s `define_30000` and `define_33000`). No listed difference is added
(lead's decision under the user's delegation, third analysis, finding H2).

The check is an exported function of the driver that takes the platform as a parameter; the driver
passes `process.platform`. `driver_test` calls it with `win32`, `linux` and `darwin` on every OS,
so its red and green are recorded on Linux, before any Windows run, and the Windows CI run
(`driver_test` there, and `build_failures`' `long_define` built on Windows) only confirms them
(sixth analysis, finding H1). Passing the command line whole on Linux and macOS exists from the
first driver on, before the `define` attribute can make one that long, so the oracle rows
`define_30000` and `define_33000` are among FR-040's exceptions (R15).

### R14. Network (FR-022)

No action of the two rules needs the network: R10 never lets Bun download, E12 shows `bun build`
does not auto-install, and the rule bunfig keeps `install.auto = "disable"`. The driver fails the
build when the private `BUN_INSTALL_CACHE_DIR` is not empty after Bun ran, whatever Bun's exit
status: on a failed run it checks the cache before passing Bun's error through, because `S` is
removed afterwards and a failed build is where an install attempt would show (SC-004 at the rule
level, US3-5).

The actions carry no execution requirement for network (redesign after the convention audit, Part
6): no reference ruleset sets `block-network` on its actions, bazel-contrib's bazelrc-preset.bzl
(P13) and rules_js's and rules_ts's presets (P9) deny the network to sandboxed actions with
`--nosandbox_default_allow_network`, and Bazel tests the effect by running sandboxed actions with
the network denied or allowed (B20). This repository already follows the presets: its
`tools/preset.bazelrc`, which bazelrc-preset.bzl generates (`MODULE.bazel` L16, `tools/BUILD.bazel`
L2–L4; P13; fifth round of the review, Part 6), sets `common --nosandbox_default_allow_network` at
L162, and `.bazelrc` L1 imports that file, so every build and test of
the root module runs with the flag, in every CI job and on every machine; no flag is added.
`e2e/smoke` has no `.bazelrc`; the `network-denied` job passes the flag there on its command line,
as it does today.

Where the flag takes effect (review of the redesign, Part 6). B7 says only that it "may not work
with all sandboxing implementations", and B2 that the network tags have an effect only "if
sandboxing is enabled". Bazel 9.2.0's source settles it (B21): the Linux sandbox runs such an action
in a new network namespace, and the macOS sandbox denies `network*` except `localhost` and Unix
sockets; the process-wrapper sandbox, to which Bazel "automatically falls back" where the Linux or
macOS sandbox cannot run (B4), the Windows sandbox and the `local` strategy ignore the flag.
FR-022's evidence is therefore scoped to Bazel's Linux and macOS sandboxes, and a run that fell back
to another strategy would pass every test while showing nothing.

Naming the strategy rules that out (second round of the review of the redesign, Part 6). bazel.build
documents how to prevent the fallback: "Explicitly request the strategy by name, such as
`--spawn_strategy=linux-sandbox`", and then "If the requested strategy is not supported on the host
platform or environment, Bazel immediately errors out at the start of the build" (B4). Bazel's own
networking test pins the strategy in its `set_up` and reaches a remote address only when its runner
names one (B20). So the `network-denied` CI job passes `--spawn_strategy=linux-sandbox` on
`ubuntu-latest` and `--spawn_strategy=darwin-sandbox` on `macos-latest`, in both of its folders, `.`
and `e2e/smoke`, together with `--nosandbox_default_allow_network` (from `tools/preset.bazelrc` L162
in the root module, on the command line in `e2e/smoke`). With a single strategy named, Bazel also
fails each spawn that strategy cannot run, instead of running it elsewhere: bazel-lib 3.0.0's copy
actions `CopyFile`, `CopyDirectory` and `CopyToDirectory` carry `no-sandbox` (B22), and on this
repository's tree as it stands 135 of the root module's 500 tests and 3 of `e2e/smoke`'s 5 fail to
build with "CopyFile spawn cannot be executed with any of the available strategies: [linux-sandbox]"
(E46). The job therefore also passes
`--strategy=CopyFile=local --strategy=CopyDirectory=local --strategy=CopyToDirectory=local`, the
per-mnemonic form that "overrides the values set by --spawn_strategy" (B7); with it every test
passes on Linux (E46). Those copies run unsandboxed, as bazel-lib declares them; they are
bazel-lib's actions, not this feature's, and copy declared inputs to declared outputs (B22). Every
other action and every test, the `BunBuild` and `BunCompile` actions among them, runs in the named
sandbox, or the build fails. The sandbox denies the network to all of them on Linux, and on macOS
to all but the tests tagged `requires-network`, which the macOS sandbox runs with the network
allowed (third round of the review, Part 6): `Spawns.requiresNetwork` (B21, L79–L88) gives a spawn
the network when it carries `requires-network` and not `block-network`, and the repository adds
`block-network` to every test on Linux only (`.bazelrc` L14,
`test:linux --modify_execution_info=TestRunner=+block-network`), so on macOS the Bazel-in-Bazel
tests, tagged `requires-network` (`bun/tests/integration/BUILD.bazel` L5–L9), run with the
network. No test target of its own is needed for this: the evidence is the job's command line and
its passing run. E46 ran on Linux only; the macOS leg, and the Linux leg on the GitHub-hosted
runner, are first shown by their CI run.

The Linux sandbox does not run on the GitHub-hosted Ubuntu runner today (third round of the review,
Part 6). In the last green `CI` run, 45844059685, the `network-denied` job's process summaries list
`processwrapper-sandbox` and `local` spawns and none of `linux-sandbox`, in the root module (`72550
processes: 34881 internal, 37006 local, 1024 processwrapper-sandbox`) and in `e2e/smoke` (`87
processes: 57 internal, 24 local, 8 processwrapper-sandbox`), on the image `ubuntu-26.04`, as in
every other Linux job of that run, while the macOS `test` job's summaries list `darwin-sandbox`
(E47): Bazel fell back without a message (B4; B21's `computeIsSupported`). The expected cause is
Ubuntu's restriction of unprivileged user namespaces, which Ubuntu applies since 24.04, through
AppArmor and the sysctl `kernel.apparmor_restrict_unprivileged_userns`, to every unconfined program
that no profile allows (U1), and lists for 26.04 LTS (U3): `linux-sandbox` creates user namespaces
(B4); `bazelbuild/bazel#24081` shows AppArmor's `unprivileged_userns` profile denying
`linux-sandbox`'s `mount`; a Bazel maintainer's pull request states that "Bazel silently falls back
to the less hermetic `processwrapper-sandbox` on a default installation of Ubuntu 24.04", and that
the latest Ubuntu versions still do (`bazelbuild/bazel#26434`, closed unmerged; B23); and the runner
image keeps Ubuntu's setting (`actions/runner-images#11489`, closed unmerged; GH1). Named there,
`linux-sandbox` would make Bazel fail at the start (B4), so the job needs a step before Bazel.

The step follows what Ubuntu documents as recommended for an application that needs unprivileged
user namespaces (U1–U3; gate item G3, Part 4). Ubuntu's release notes list first "Confine your
applications with an AppArmor profile", in the new `unconfined` mode with "the `userns,`
permission", and say of disabling the restriction for the whole system that it "does not mitigate
against kernel exploits that abuse the unprivileged user namespaces feature" (U1); Ubuntu's
specification suggests that profile "will likely be the most appropriate for the majority of
applications that legitimately require the use of unprivileged user namespaces" (U2); and Ubuntu's
security documentation says "Applications requiring unprivileged namespaces must be explicitly
allowed by their AppArmor profile" (U3). No bazelbuild or bazel-contrib workflow or `.bazelrc`
touches AppArmor or names `linux-sandbox` (GH1), so the reference rulesets do nothing else that a
document describes; the sysctl that a comment in `actions/runner-images#10443` gives, and a Bazel
maintainer's view in `bazelbuild/bazel#24081` that any exception for `linux-sandbox` bypasses the
restriction so that disabling it would be more honest, are not documentation, and Ubuntu's text
puts the system-wide switch after the profile. The step, on the Linux leg of the job only, in each
folder, after `setup-bazel` and before every other Bazel command:

```yaml
- if: runner.os == 'Linux'
  run: |
    sysctl kernel.apparmor_restrict_unprivileged_userns
    install_base="$(bazel info install_base)"
    printf 'abi <abi/4.0>,\ninclude <tunables/global>\n\n%s/linux-sandbox flags=(unconfined) {\n  userns,\n}\n' \
      "$install_base" | sudo tee /etc/apparmor.d/bazel-linux-sandbox
    sudo apparmor_parser -r /etc/apparmor.d/bazel-linux-sandbox
    bazel shutdown
```

The profile is U1's example for Google Chrome, attached to the `linux-sandbox` binary that Bazel
extracts into its install base (`bazel info install_base`, E51; the path `bazelbuild/bazel#24081`'s
profile matches). The step prints the sysctl's value, so that the run records the cause, and ends
with `bazel shutdown`, because Bazel 9.2.0 decides once per server whether `linux-sandbox` runs (a
static map keyed by the binary's path, filled by one trial run, B21): a server started before the
profile was loaded would keep the fallback. The proof is the first CI run of the job: it names
`linux-sandbox`, so it fails at the start if the step did not take effect, the check bazel.build
documents (B4); the job adds none of its own, since bazel.build documents no form of the process
summary. That run's summaries must list `linux-sandbox` spawns and no `processwrapper-sandbox`
spawn, and its record says so. The ordinary `test` jobs on `ubuntu-latest` get no such step, run in
the process-wrapper sandbox (E47) and show nothing about the network.

FR-022 is shown in the `network-denied` CI job, which has no disk cache, so every action runs there:
it runs `//...` on `ubuntu-latest` and gains `macos-latest`, which runs only this feature's tests in
the root module and `//bundle/...` in `e2e/smoke`, FR-022's scope (fifth analysis, finding R1), each
leg naming its sandbox strategy as above. The `BunBuild` and `BunCompile` actions that show it are
those of the fixture targets the outer Bazel builds (the oracle, consumer and compile tests). The
Bazel-in-Bazel tests (`build_failures_test`, `build_hermetic_test`, `build_reproducible_test`) carry
`requires-network` as `stale_link_test` does: the tag serves the inner Bazel's own fetch (its JVM
reaching the loopback registry on macOS; on Linux the repository's `.bazelrc` line
`test:linux --modify_execution_info=TestRunner=+block-network`, a setting of feature 003 and not of
these rules, takes precedence, so the tests reach only the loopback wherever the Linux sandbox runs
them: in the `network-denied` job once its Linux leg names `linux-sandbox` (above), and on a machine
whose Linux sandbox runs; not in CI today, where the process-wrapper sandbox ignores the key (E47,
B21), and not in the ordinary `test` jobs, which therefore show nothing about the network), so on
macOS their inner actions are not shown network-free (third analysis, finding M3); the inner Bazel
does not get the outer job's strategy flags.

A finding about feature 003, reported here and not fixed in this feature (third round of the
review, Part 6): `.bazelrc` L11–L14, `test:linux --modify_execution_info=TestRunner=+block-network`
with the comment "Tests reach only loopback on Linux (linux-sandbox), so the Bazel-in-Bazel tests'
inner builds are offline (research G5)", has had no effect in CI: the Linux jobs ran their tests in
the process-wrapper sandbox (E47), which reads neither the network flag nor the network keys (B21).
What the comment states holds where `linux-sandbox` runs, which this feature's `network-denied` job
shows in CI for the first time.

On Windows no Bazel sandbox applies the flag (B21), so nothing shows that an action there had no
network. What holds on Windows is the rule-level evidence: the driver's install-cache check passes
in the Windows CI run, `bun_compile` gets the base executable as an input through
`--compile-executable-path` (E17, E18), and `bun build` does not auto-install (E12). The
documentation says that the actions were shown network-free on Linux and macOS only (constitution
II).

Withdrawn with the redesign: the `block-network` key on both actions, the checks of
`build_failures_test` and `build_hermetic_test` that read it from aquery's `executionInfo` (E30;
ninth analysis, finding C1), canary C-AQUERY with its workspace `aquery_form`, and FR-040's fourth
exception (R15). The tenth analysis's approval of reading the field is withdrawn as no longer needed
(Part 4). Withdrawn in the second round of the review (Part 6): the first round's positive control,
a test-only rule run on two targets, one of them `requires-network`, and a test reading both, which
tried an outbound connection to a public address; naming the strategy replaces it.

### R15. Test design (FR-040–FR-045)

- Oracle tests (`bun/tests/build/oracle.test.ts`, a `bun_test`): each fixture target's outputs are
  compared with the oracle run, each declared file by bytes and a directory output's file set too
  (files the oracle writes beyond the declared outputs are not compared, R5, R10). The test performs
  the oracle run itself: it copies the fixture's files to `TEST_TMPDIR/O` at their mirror paths,
  installs packages with the pinned Bun from the fixture `bun.lock` offline against the loopback
  registry (`bun/tests/npm/conformance/ oracle.ts`, `bun/tests/support/npm_registry.ts`), and runs
  `process.execPath build` with the option list the test states for that fixture, written
  independently of the rule, plus the rule-owned options. For an `env` fixture the oracle passes
  Bun's own `--env=<mode>` (nothing when `env_mode` is unset), never the rule's
  `--define=process.env.…`, and its environment holds exactly the declared variables that mode
  selects (LD-2), so the comparison checks R8 against Bun's `--env` rather than against itself. The
  comparison is plain equality: LD-1 makes sources with absolute paths fail, so their fixtures are
  failure tests. One assertion goes beyond the comparison: `naming:templates`'s entry bundle names
  its PNG and its chunks with the public path before their paths in the directory (E16, E61; twelfth
  analysis, finding M3). The twelfth analysis's other one, that `multi_root_sibling`'s directory
  holds both bundles, went with that target (R7; thirteenth analysis, finding K1).
- Compile tests (`bun/tests/build/compile/`, fixtures in `bun/tests/build/fixtures/compile/`;
  compile test redesign, Part 6): every compiled executable embeds the Bun runtime, about 100 MB
  (E65, E66), so the tests compile as few executables as the requirements allow and show each option
  where the rule decides it. (1) Request: `build_test` checks, for each value of each `bun_compile`
  attribute, the flag the build request's `arguments` hold, and nothing for an unset attribute or a
  default value (P2), and, with `//command_line_option:platforms` set in `config_settings` to each
  of the seven platforms, `--target` from data-model.md's table, the request's `executable_path`
  from that platform's pinned Bun and the output `<name>` or `<name>.exe` (below, Request content).
  (2) Oracle: two host fixtures that together set every attribute, `hello` (`splitting`, `sourcemap
  = "linked"`, `minify_whitespace`, `minify_syntax` and `minify_identifiers`, `loader = {".md":
  "text"}`, `asset_naming = "[name].[ext]"`, `exec_argv`, `define`, the autoload defaults, a
  produced directory in `srcs`, an npm package in `deps`, a database imported with `embed: "true"`)
  and `hello_off` (`minify`, `sourcemap = "inline"`, the four autoload settings changed, `jit_policy
  = "8"`, a declared `tsconfig.json` and `package.json`, a produced directory in a `bun_library`
  dep's `data`, a `.json5`, a `.md` and a `.markdown` file by their default loaders), and `hello`
  for each of the seven platforms through a test-only rule with an outgoing 1:2+ transition on
  `//command_line_option:platforms` (B8, P4), read through `ctx.split_attr` (B11)
  (`bun/tests/platforms` has the musl ones already, and its existing `no_stub`, Windows on
  `aarch64`, serves the analysis failure). That rule reports, for each platform, each output's
  `File.root.path`, because each platform's configuration has its own bin directory, and the SHA-256
  of each output, which a build action writes (`sha256.js` run by the execution toolchain's Bun, as
  `npm_replacement_check` runs `check_integrity.js`); a second rule, `sha256_digests`, writes the
  two host fixtures' digests. The test compares each digest with the SHA-256 of the oracle's
  `--compile --target=… --compile-executable-path=<pinned binary of that platform> --outfile=<that
  root.path>/<short path>`, computed by the same function, and deletes each oracle executable once
  compared, so that its `data` holds no executable and its directory at most one (fifteenth
  analysis, finding H1; plan.md's CI disk budget). Feature 006's conformance test compares the
  oracle's install in the same way, with a summary of the ruleset's side
  (`@npm_fixture_results//:graphs.json`) rather than the ruleset's trees. For `hello_off` the test
  also runs the oracle without the declared `tsconfig.json`, which fails (`@lib/util` unresolved),
  and without the declared `package.json`, which writes other bytes, so that each declared file is
  shown to take effect, not only to match the oracle (FR-021; E60, E66). The host platform is
  derived from `process.arch` (`bun-linux-x64` or `bun-linux-arm64`; twelfth analysis, finding L2).
  FR-041 asks for every value and every platform, not their product: the seven platforms are
  compared with one fixture, every attribute is set in one of the two host fixtures, and each value
  is checked in the request, its bundling semantics by `bun_build`'s oracle fixtures, which pass the
  same flags through the same request builder, driver and private copy (Part 6, "Compile test
  redesign (disk)", says what this shows and what it does not). The oracle test runs on Linux (CI
  `ubuntu-latest`), where all seven binaries are fetched with their integrity. The transition target
  `all_platforms` carries no `target_compatible_with`: cross-compiling to the seven platforms is
  what `bun_compile` offers on every execution platform, so `bazel test //...` builds it on the
  macOS and Windows jobs too. `hello` carries `tags = ["no-cache"]`, so that the CI disk caches do
  not hold its six cross-compiled executables that no test copies (B2, B7, B26); `hello_off` carries
  none, `run_test`'s copy putting its bytes in the cache anyway. (3) Run: `compile:run_test` runs,
  on each OS, `hello` and `hello_off`, its `data` holding no other executable, each the only output
  Bazel has of its target, so without the files Bun wrote beside it. `hello` prints its arguments
  and exits with the code asked, the `.env` value and the bunfig `preload`'s marker of its working
  directory (autoload defaults, US4-5), `process.execArgv`, the defined value, the Markdown as
  written, `<P>logo.png`, the embedded database's row from a directory without the database, the
  produced directory's and the package's values, the dynamically imported value and a stack that
  names `thrower.ts`, its function names shortened by `minify_identifiers` (D2 (3); R10, E57, E67);
  `hello_off` prints neither the `.env` value nor the marker, the `.json5` object, the HTML of the
  `.md` and `.markdown` files, the `@lib/util` value, the produced directory's value and a stack
  that names `thrower.ts` (E66). Where an expected line names an embedded path (`hello`'s asset),
  the test chooses the prefix `<P>` by OS: `/$bunfs/root/` on Linux and macOS, as S2 documents it,
  and `B:/~BUN/root/` on Windows, which bun.com does not document (S15) and which the pinned
  `bun.exe` writes into a Windows executable (E63, SRC4); the first Windows CI run confirms it
  (thirteenth analysis, finding I1). E19 ran on Linux only; the CI runs on `macos-latest` and
  `windows-latest` are the record for the macOS and Windows execution platforms (sixth analysis,
  finding M3).
- Analysis failures: skylib `analysistest` (B14; `bun/tests/build/build_test.bzl`), as
  `run_test.bzl`, among them the six `loader` values R6 rejects, for `bun_build` and `bun_compile`,
  each message checked for the bun.com page it names, and R7's checks of `root`, a root that is not
  an ancestor of every entry among them (thirteenth analysis, finding K1).
- Request content (US2-7, FR-018): `build_test` also reads the request's write action
  (`analysistest.target_actions`, B14; `content`, B16). The `define, loader` group's reversed-order
  target gives the same `arguments` as its first target (US2-7), and two directory-mode `env`
  targets that differ only in the value of a variable `env_mode` selects give `arguments` that
  differ in exactly that variable's `--define=process.env.<NAME>=<JSON>` (FR-018; final check of the
  review, Part 6). The request is an input of the action (data-model.md, Build request). For
  `bun_compile` (compile test redesign, Part 6), `build_test` reads in the same way the requests of
  `manual` case targets, which analysis never builds: a target that sets nothing, whose
  `arguments` hold only the rule-owned options, and one target per value of each attribute, whose
  `arguments` hold the first's and, beyond them, exactly the flags data-model.md's "Passed as"
  column gives (`minify` and its three kinds; `sourcemap` `none`, `inline`, `linked` and
  `external`; `define`; `loader`; `asset_naming`; `splitting`; each autoload setting changed;
  `exec_argv`; `jit_policy`); and, through `config_settings` as
  `bun/tests/target_toolchain_test.bzl` sets `//command_line_option:platforms` (B14, B27), for each
  of the seven platforms `--target` from data-model.md's table, `executable_path` from that
  platform's pinned Bun and the output `<name>`, or `<name>.exe` for `windows_x64`.
- Build failures (FR-003, US1-5, US1-6, US2-9): a Bazel-in-Bazel workspace
  `bun/tests/integration/workspaces/build_failures/` whose targets fail to build, checked by
  `build_failures_test` (data-model.md, Fixtures, `failures`). The cases FR-003 names, an undeclared
  sibling, a `../` import, a workspace-root file, a source-tree `node_modules` and a hub package not
  in `deps`, are built twice, sandboxed and with `--spawn_strategy=local`, each run expecting Bun's
  module-not-found error naming the import, by the mechanism the hermeticity test below and
  `bun/tests/integration/source_node_modules.test.ts` (L58, `for (const strategy of [[],
  ["--spawn_strategy=local"]])`) already use: the strategy flag passed in the arguments of the
  harness's `Inner.run`. The other cases run with Bazel's default strategy. A package `cli/` of the
  same workspace holds the `bun_compile` target `phantom` (E60) and the five cases FR-003 names as
  `bun_compile` targets, each built twice as above (thirteenth analysis, finding C1), written with
  US4's tests and red with the load error naming `bun_compile` before the rule exists, as
  `build_hermetic`'s `cli/` is (twelfth analysis, finding H2). The targets written with US2's tests,
  each setting an attribute US2 adds, lie in a package `opts/` of their own, so that their load
  error before those attributes exist leaves `app/`, whose checks are green by then, loading
  (thirteenth analysis, finding I3). A target with a value outside an attribute's `values` (R6) puts
  its whole package in error when Bazel loads it (E69), so such targets lie in packages that hold
  only them: `values/`, written with US2's tests, and `cli_values/` for `bun_compile`, written with
  US4's; none can be a `build_test` case, whose package `bun/tests/build/cases/` holds every
  analysis case (eighteenth analysis follow-up).
- Network (FR-022, SC-004): no test target of its own; the `network-denied` CI job runs the tests
  on Linux and macOS with `--nosandbox_default_allow_network` and the sandbox strategy named, its
  Linux leg after the AppArmor step that lets `linux-sandbox` run on the GitHub-hosted runner (R14,
  G3).
- Hermeticity (US3): a Bazel-in-Bazel workspace `bun/tests/integration/workspaces/build_hermetic/`
  whose root and package hold an undeclared `.env`, `bunfig.toml` (`[define]`; a `preload` would
  show nothing, since `bun build` uses none, E6),
  `tsconfig.json` (`jsx`, `jsxImportSource`) and `package.json` (`type`, `sideEffects`; eleventh
  analysis, finding I5), built sandboxed and with `--spawn_strategy=local`, each after `bazel
  clean`, its execution log showing the `BunBuild` (`BunCompile`) spawns run, by `local` or, on
  Linux and macOS, by a sandbox runner: Bazel's action key does not hold the strategy, so in one
  session the second build without the clean runs no spawn, and a disk cache, which the harness does
  not pass, would answer the spawn after the clean (E68, B28; seventeenth analysis, finding U1);
  then twice with different shell variables, comparing outputs and the executed-action count; red
  record: oracle runs that read them, each `.env` and `bunfig.toml` in a run whose working directory
  is the directory holding it, since Bun reads both only from there, with `--env=inline` for a
  `.env`, from which Bun inlines nothing without `--env`, and the ancestor `tsconfig.json` and
  `package.json` in the run from the workspace root (E6–E10, E31; ninth analysis, finding H1). The
  shell variable, `SHELL_ONLY_VAR`, reaches the inner Bazel client through a per-run `env` of the
  harness's `Inner.run`: the session's environment drops every `RULES_BUN_*` name
  (`bun/tests/integration/support/inner.ts`). A `manual` probe in the workspace root, an action with
  `use_default_shell_env = True` (B1) that writes the variable's value, shows the value of each
  build before an unchanged `BunBuild` counts as evidence (eighth analysis, finding H2). The
  workspace's `bun_build` targets set `packages = "external"`, so the JSX runtime import stays an
  import and the undeclared `tsconfig.json` shows as `leak/jsx-dev-runtime` (E27). The `bun_compile`
  target `compiled`, which declares the root `bunfig.toml` and `.env` (E60; twelfth analysis,
  finding H2; one target since the compile test redesign, Part 6, where `declared_config` was a
  second), with an entry without JSX, lies in a package of its own, `cli/`, with its own undeclared
  `.env` and `bunfig.toml`; it is written with US4's tests, before the rule exists, so its checks
  are recorded failing with the load error naming `bun_compile`, while `app/`, a separate package,
  keeps loading (seventh analysis, finding F1).
- Reproducibility (US3-6, FR-007, SC-003; analysis finding E4, SC-003 reworded by the lead's
  decision under the user's delegation): every fixture's outputs are compared byte for byte with the
  oracle run (`oracle_test`, and `compile:oracle_test` through each executable's SHA-256), which runs outside Bazel and holds no
  output-base path; an output that depended on the output base would differ from the oracle's bytes,
  so the oracle comparison covers output-base independence for every fixture. The two-output-base
  build (`build_reproducible_test`) covers the targets of the hermeticity workspace, where the
  oracle comparison does not apply. With the same test's disk-cache rebuild it is FR-040's first
  exception (below): every `bun_build` target
  of that workspace sets `packages` and `env_mode` (E27), so the build can first run after US2's
  attributes exist, and by then R3's private directory already gives FR-007 and SC-003. No red state
  is possible, so its first run is recorded as green with this reason (fourth analysis, finding I3);
  a failure there is a defect of the private directory's design, fixed with that run as its red. The
  declared-configuration fixtures (the `tsconfig` and `package_json` groups) need only US1's
  attributes, so they are written and recorded red before the rule exists, as every test but the
  exceptions below.
- FR-040's exceptions (sixth analysis, finding H1): exactly the rows whose behavior already exists
  before their test can first run, each recorded green on its first run with its reason. (1) The
  two-output-base build of the hermeticity workspace and its disk-cache rebuild (SC-003), both in
  `build_reproducible_test`, above: the rebuild after `bazel clean` hits the disk cache for every
  `BunBuild` spawn as soon as US1's action exists, which carries no `execution_requirements` (R14)
  and is keyed by its inputs and the request that analysis writes, so it too first runs with US2's
  attributes and has no red state (fourteenth analysis, finding I3). (2)
  `oracle_test`'s rows `define_30000` and `define_33000` on Linux and macOS: they need US2's
  `define`, and from the first driver on, the driver already passes Bun's command line whole there
  (R13). (3) The assertion that `build_failures`' `undeclared_package` prints no install-cache error
  beside Bun's module-not-found error (US3-5): `bun build` does not install (E12) and the rule
  bunfig keeps `install.auto = "disable"` (R14), so no cache error can appear before the driver's
  cache check exists, whose own red is `driver_test`'s cache case; once the check exists, the
  assertion shows that the cache stayed empty on the failure path. A fourth exception, the
  `block-network` aquery entries, is withdrawn with those checks (R14; Part 6). No other row is
  recorded green first: the `bun_compile` checks of the hermeticity and reproducibility tests are
  written before the rule, so they are recorded failing with the load error naming `bun_compile`
  (seventh analysis, finding F1). The driver's Windows-only checks (the command-line limit, R13, and
  the `\` forms of the absolute-path check, R9) are not exceptions: they take the platform as a
  parameter, so `driver_test` records their red and green on Linux, and the Windows CI run confirms
  them.
- Canaries: Part 5.
- `e2e/smoke`: R16.

### R16. `e2e/smoke` example (US7)

`e2e/smoke/bundle/`: a `bun_build` whose `entry_point` is a TypeScript entry that imports `react`
(already in the smoke `bun.lock`, `//:node_modules/react`) with `sourcemap = "inline"`, in file
mode, so that its one output is `<name>.js` (R5; file mode accepts every `sourcemap` value since the
third round of the review, Part 4, G2; `linked` before the redesign, Part 6), a `bun_test` taking it
as `data` and importing it, and a `bun_compile` of one entry point for the host that a `bun_test`
spawns with the arguments `a b`, expecting the `a,b` it prints and exit status 0 (SC-007; eleventh
analysis, finding G4). `bundle/BUILD.bazel` loads only `@rules_bun//bun:defs.bzl` (US7-2). The
example asserts nothing about the smoke root's `bunfig.toml`, which holds only `preload` settings,
and `bun build` uses none (E6; sixth analysis, finding M2); `build_hermetic_test` covers undeclared
and declared `bunfig.toml` files and an undeclared `package.json`.

## Part 4: For the user at the plan and analysis gates

This part cites no task IDs. Its entries named tasks of the `tasks.md` of their date, which the
`tasks.md` generated on 2026-11-29 after the plan gate numbers anew, so that the IDs pointed at
other tasks there; the fifteenth analysis (finding L3, Part 6) replaced each by the canary, test or
file it meant. The live parts of the artifacts name tests, fixtures and canaries as well.

**Approved** (user, 2026-11-27, at the plan gate): G1, LD-1, LD-2 and LD-3 as stated below, LD-3
as it then stood: the paths that a hoisted lockfile's packages get in the isolated layout. Its
extension to a bundled package's phantom import, stated in the fourth round of the review, was not
part of that approval and was approved at the plan gate (2026-11-29; fifth round of the review, Part 6).
Re-submitted with the redesign after the convention audit (2026-11-29, Part 6): their mechanisms are
unchanged, and R3 now records why the layout of rules_js and rules_esbuild does not serve (E34–E36)
and, since the second round of the review, the partial bazel-contrib precedent of the private copy
(rules_go's builders, P10, P12), stated precisely in the third round: rules_go runs its tools in
the execution root, so running Bun in the private copy is the ruleset's own design (R3).

**Approved** (user, 2026-11-29): going back to re-plan as the convention audit proposed (Part 6).
**Submitted** (the lead, 2026-11-29) at the plan gate: the design that re-planning produced, the
redesign of Part 6 with the five rounds of its review. **Approved** (user, plan gate 2026-11-29): the
gate approved that redesigned plan as a whole. The entries below that the redesign marks
superseded, re-recorded, reinstated, corrected, withdrawn or decided on 2026-11-29 are the lead's
and stand as the plan gate answered; the items the gate called out for the user are those under
"Approved at the plan gate" below (fifth round of the review).

**Plan gate 2026-11-29** (user): approved the redesigned plan as a whole, including exactly the four
items it called out: **G2** (file-mode outputs written with `--outdir` and
`--entry-naming=<name>.[ext]`, `output_css`, the driver failing for any other file Bun writes
there), **G3** (the `network-denied` job's AppArmor step), **D2 (1)** in both parts (the `js` part,
reinstated; the CSS part, new) and **LD-3's extension** (a bundled package's phantom import). D4
stays withdrawn, G2 being approved.

**Approved** (user, 2026-11-27, at the analysis gate): D1 and D2 of the analysis report, as stated
at the end of this part, approved under constitution V as undocumented forms, each pinned by a
canary with a red mode (Part 5); D3 resolved by amending the constitution to 2.3.1.
**Superseded** (redesign after the convention audit, 2026-11-29, Part 6): D2 (1) and D2 (2). The
rules relied on neither any more: file mode predicted no name from Bun's naming tokens (it passed
`--outfile`; in the third round of the review `--entry-naming=<name>.js`, a template that holds no
token, R5), and `bun_compile` declares no map. C-NAMES and C-COMPILE's map checks are dropped. D1
stands. **Reinstated** (fourth round of the review, 2026-11-29, Part 6): D2 (1), for the reliance its
entry at the end of this part now states. bun.com requires a naming template to hold `[ext]` (S11),
so file mode passes `--entry-naming=<name>.[ext]` and relies on `[ext]` being `js` for the bundle
(E52) and on Bun naming the CSS bundle of a CSS import by that template with `[ext]` `css` (E53),
which C-FILEMODE pins with a red mode (Part 5). **Split** (fifth round of the review, 2026-11-29,
Part 6): only the first part is previously approved, the analysis gate's `[ext]` = `js` for every
entry extension, `format` and `target` (E13), reinstated. The second is new: bun.com says of a
naming string "The names of chunks and copied assets are not affected" (S1), and the pinned Bun
lists the CSS bundle as `(asset)` (E53); it was approved at the plan gate (2026-11-29). D2 (2) stays superseded.

**Approved** (user, 2026-11-29, at the gate of the fourth analysis, finding C1): D2 (3), as stated
at the end of this part, approved under constitution V as an undocumented form, pinned by C-COMPILE
with a red mode (Part 5). **Re-recorded** (2026-11-29, Part 6): `--compile --splitting` is the
usage S2 documents; `bun_compile` declares only the executable and no longer relies on Bun writing no
chunk file, and C-COMPILE checks that the executable runs on its own. **Corrected** (review of the
redesign, 2026-11-29): S2 documents the usage but not where the chunks live ("loads code-split
chunks at runtime"), so an executable that runs without the files Bun writes beside it is still an
undocumented form, and `bun_compile`, which declares only the executable, relies on it. D2 (3)
stands under this approval, pinned by C-COMPILE. The rules thus rely on three undocumented forms,
D1, D2 (1) as reinstated in the fourth round of the review (its CSS part approved at the plan gate, 2026-11-29), and
D2 (3), and on D4 (below) only under
G2's alternative (third and fourth rounds of the review, Part 6). The thirteenth analysis (Part 6,
finding K1) considered a fourth, the `_.._` segments under which Bun writes the output of an entry
point outside `root` (E59), which the twelfth analysis had the rule accept; the rule does not rely
on it, failing analysis for such a root (R7), so it is no item and the forms relied on stay three.

**Approved** (user, 2026-11-29, at the gate of the eighth analysis, finding C1): FR-008 no longer
requires that a checked-in source directory fail analysis, as stated at the end of this part.

**Approved** (user, 2026-11-29, at the gate of the tenth analysis, finding C1): the ninth analysis's
item C1, reading the `executionInfo` field of the pinned Bazel's aquery output, as stated at the end
of this part, approved under constitution V's second paragraph, pinned by C-AQUERY with a red mode
(Part 5). **Withdrawn** (2026-11-29, Part 6) as no longer needed: the actions carry no
`block-network`, so nothing reads aquery's `executionInfo`, and C-AQUERY and the checks are dropped.

**Withdrawn** (2026-11-29, Part 6), before the gate answered: D2 (4), pending since the eleventh
analysis (finding G2). `bun_compile` declares only the executable and ignores other files, and its
documentation claims nothing about a CSS file imported from JavaScript, so nothing relies on the
form.

**Decided** (the lead, under the user's delegation, 2026-11-29), approved at the plan gate
(2026-11-29): G2, as stated below, rewritten and re-decided in the third round
of the review of the redesign (2026-11-29): file mode now writes its bundle and map with `--outdir`
(R5); adjusted in the fourth round (2026-11-29): the template `<name>.[ext]`, which D2 (1) covers,
and `output_css` (R5).

**Withdrawn under G2 as re-decided** (third round of the review, 2026-11-29): D4, proposed by the
review of the redesign, as stated below. File mode no longer relies on Bun failing an import that
writes a second file: the driver fails for such a file (R5). D4 and its canary C-EXTRA come back
only if the user chooses G2's alternative, of which they are then part, not an item of their own
(fourth round of the review).

**Decided** (the lead, third round of the review, 2026-11-29), approved at the plan gate (2026-11-29): G3,
as stated below, the `network-denied` job's AppArmor step (R14).

**Approved at the plan gate** (user, 2026-11-29; the items as the fifth round of the review states
them, correcting the fourth round's three items): the plan gate approved the redesigned plan as a
whole, and the items it called out for the user, listed identically here, in the plan's "Items for the user at the
plan gate" and in quickstart.md's Prerequisites, are exactly four: **G2** (as adjusted in the fourth
round; P5's `out_dirs` recorded as a considered alternative in the fifth), **G3**, **D2 (1)** in two
parts (`[ext]` = `js`, approved at the analysis gate and reinstated; the CSS bundle named by the
entry template with `[ext]` = `css`, new), and **LD-3's extension** to a bundled package's phantom
import (new), were all four approved. D4 is no item of its own: it belongs to G2's alternative,
which the user did not choose, G2 being approved; D4 stays withdrawn. The `network-denied` job's `--strategy=CopyFile=local --strategy=CopyDirectory=local
--strategy=CopyToDirectory=local` is the lead's technical decision, the per-mnemonic `--strategy`
bazel.build documents (B7; B22, E46, R14), and no user item. Everything else in this part is
approved, superseded, withdrawn or re-recorded as stated.

The gate answered on 2026-11-29; what depends on these items may now be implemented (FR-021, P3).

**Approved** (user, 2026-11-30, finding C1 of the fifteenth analysis, Part 6): amending the
constitution to 2.4.0 through `speckit-constitution`. Principle V's second paragraph had allowed an
undocumented field of an upstream file format only, while D1, D2 (1) and D2 (3), approved above as
undocumented forms, are forms of Bun's command-line behavior and output. V now allows relying on
such a form under the same conditions as a field: a test pins it against output the pinned version
itself produced, an FR-028-style canary fails when that output changes, and `research.md` records
the form, the evidence and the user's approval. It names D1 (2026-11-27), D2 (1) (its `js` part
2026-11-27, its CSS part 2026-11-29) and D2 (3) (2026-11-29) as the first such approvals. Each
already meets the conditions: the evidence E6 and E7, E13, E52 and E53, and E22 (Part 2), the
canaries C-CONFIG, C-FILEMODE and C-COMPILE with their red modes (Part 5), and the approvals above.
The 2.4.0 amendment is uncommitted together with 2.3.1's (D3); nothing else changes for it.

**Analysis gate 2026-11-30** (user): approved the analysis gate after the eighteenth analysis, which
reported no CRITICAL or HIGH finding; its six MEDIUM and LOW findings and the follow-up on enumerated
attribute values were fixed before implementation (Part 6).

**Approved** (user, 2026-12-01, the gate of the final review): G4 below. The undocumented forms the
rules rely on under constitution V's second paragraph are now D1, D2 (1), D2 (3) and G4, each pinned
by a canary with a red mode (C-CONFIG, C-FILEMODE, C-COMPILE, C-METAFILE; Part 5).

- **G1 (FR-021, constitution V)**: bun.com documents no way to make `bun build` ignore an ancestor
  `tsconfig.json`, `jsconfig.json`, `package.json` or `node_modules`, and E9–E11 show each takes
  effect. The plan (R3, R4) makes them unreachable instead: Bun runs in a private directory outside
  the execution root, and the build fails naming the file when an ancestor of that directory holds
  one of the four. Approving G1 accepts this mechanism as meeting FR-020/FR-021, including that a
  machine whose temporary directory has such an ancestor (for example a `package.json` in the home
  directory above Windows' `%TEMP%`) gets that error instead of a build. Rejecting it stops US1–US3.
- **LD-1 (P3)**: a source that reads `__filename` or `__dirname` fails the build with an English
  error naming the output file that holds the private directory's absolute path (R9); the oracle
  run succeeds and writes its own absolute path.
- **LD-2 (P3)**: Bun's environment in the action holds no declared value (R8). A declared variable
  reaches the bundle only through `env_mode`; in particular a declared `NODE_ENV` not selected by
  `env_mode` leaves `process.env.NODE_ENV` at Bun's default `"development"`, where an oracle run
  with that variable in its environment writes its value. The oracle tests set only the selected
  variables.
- **LD-3 (P3)**: npm packages are laid out as the pinned Bun's isolated install lays them out (R3).
  For a `bun.lock` that Bun installs hoisted, comments and source-map paths of package modules name
  `node_modules/.bun/<store directory>/node_modules/<package>/…` where a hoisted install writes
  `node_modules/<package>/…`. `bun_binary` already gives every lockfile the isolated layout (feature
  006). Approved at the plan gate (2026-11-27) as stated so far.
  **Extension, approved at the plan gate (2026-11-29)** (stated in the fourth round of the review, called out in
  the fifth): the isolated install's fallback `node_modules/.bun/node_modules`, through which "a
  package can still resolve dependencies it never declared" (`install.hoist`, default `true`, S3,
  S14), is not laid out, as feature 006 does not lay it out for `bun_binary` (its intentional
  difference ID-3, `specs/006-bun-conformant-resolution/spec.md` L341–L344): a bundled npm package
  that imports a package it does not declare, with the target's `deps` not providing that package,
  fails with Bun's module-not-found error, where the oracle run's install resolves it (E54; the
  `failures` fixture `phantom`). bun.com/docs/runtime/bunfig, read again 2026-11-29: the fallback
  "sits on the upward resolution path of every package in the store, so a package can still resolve
  dependencies it never declared ("phantom dependencies"). Set hoist = false to skip creating this
  directory entirely. An undeclared import from a store package then fails unless the imported
  package is linked at the project root node_modules" (S3); E54 shows the oracle's build resolving
  the import through the fallback and failing without it. The approval of 2026-11-27 covered only
  the path differences above, and feature 006's ID-3 is a difference of `bun_binary`, so this
  difference of `bun_build` and `bun_compile` from the oracle is called out for the user (spec P3),
  not left to the approval of the redesigned plan as a whole. Approving it accepts that the two
  rules resolve a store package's imports as `bun_binary` does; rejecting it makes it a defect to
  design out before its fixtures (the plan's Phases): the fallback laid out for these rules alone,
  unlike `bun_binary`. Recommendation: approve.
- **G2 (FR-012, constitution V), decided by the lead under the user's delegation (2026-11-29),
  rewritten and re-decided in the third round of the review of the redesign and adjusted in the
  fourth (2026-11-29), approved at the plan gate (2026-11-29); a plan-gate item, not the eleventh
  analysis's finding G2**: how a file-mode target writes its bundle, its map and its CSS bundle.
  What bun.com documents (S1): `linked`, "A separate `*.js.map` file is created alongside each
  `*.js` bundle using a `//# sourceMappingURL` comment to link the two. Requires `--outdir` to be
  set."; `external`, "A separate `*.js.map` file is created alongside each `*.js` bundle without
  inserting a `//# sourceMappingURL` comment", with no condition on `--outdir`; `--outfile`, "Write
  output to a specific file"; `--outdir` for one entry point, `bun build ./index.tsx --outdir ./out`
  giving `out/index.js`, the bundle named by the entry naming "template string"; and of that
  template "you must include `[ext]` explicitly" (S11), `[ext]` being "The extension of the
  generated bundle", shown as `js` for `./index.tsx` and `./nested/entry.ts` only (S1). What the
  pinned Bun does: with `--outfile` it rejects `external` ("cannot use an external source map
  without --outdir"), which contradicts bun.com's text for `external`, and writes a `linked` bundle
  and map beside the entry point instead of at `--outfile`, overwriting a source file of that name
  (E38, E48); with `--outdir=<bin dir>/<package>` and the template `<name>.[ext]` it writes
  `<name>.js` and, for `linked` and `external`, `<name>.js.map`, byte-identical across directories,
  for every entry extension, `format` and `target` (E52, as E49 with `<name>.js`), and for a CSS
  import also `<name>.css` (E53). P1 and P5 declare `<name>.js` and `<name>.js.map` in file mode (P1
  L459–L466, P5 `defs.bzl` L65–L73), and the CSS file on request (`output_css`, P1 L127–L128 and
  L328–L334, P5 L101–L108 and L328–L329).
  The second round's decision: file mode passes `--outfile` and declares the bundle only, and
  `linked` and `external` fail analysis saying that they need `output_dir = True`; an import that
  makes Bun write a second file fails with Bun's error, an undocumented form (D4). That design has
  no map in file mode, unlike P1 and P5, relies on D4, and keeps a property of `--outfile`: an
  inline map names the sources relative to the working directory, not to the bundle (E48).
  **Decision** (third round, adjusted in the fourth): the `--outdir` route of S1. File mode passes
  `--outdir=<bin dir>/<package>` and `--entry-naming=<name>.[ext]`, the template holding the `[ext]`
  S11 requires (the third round's `<name>.js` did not), and declares `<name>.js`, for `linked` and
  `external` `<name>.js.map`, and with `output_css = True` `<name>.css`, as P1 and P5 declare them
  (R5); every `sourcemap` value is accepted in both modes. That `[ext]` is `js` for the bundle is
  D2 (1) as approved and reinstated, and that the CSS bundle is named by that template with `[ext]`
  `css` is its CSS part, approved at the plan gate on 2026-11-29 (E52, E53; C-FILEMODE; fifth round of the review). Its
  consequence: an import that makes Bun write another file now makes Bun write it, as S1 and S8
  document for `outdir` (E53). File mode declares the CSS bundle only on request, as P1 and P5 do,
  and declares no other file: an asset's name holds a content hash, P1 declares no further file, and
  P5 declares only the directories the user names in `out_dirs` (below; fifth round of the review).
  bazel.build allows an action to leave a file undeclared without requiring that it be ignored (B3),
  and an undeclared file, unavailable to consumers, would leave a bundle that names a stylesheet or
  an asset broken, so the driver fails the build naming each file Bun wrote into file mode's output
  directory beyond the declared ones and saying what declares it (`output_css = True` for the CSS
  bundle, directory mode for the others; R5). That check is the half of the exact-output check the
  convention audit dropped (Part 6), brought back for file mode only; neither P1 nor P5 has a check
  that fails on an undeclared file (P1, P5; fifth round of the review). Why: this route follows P1's
  and P5's file-mode outputs, the bundle, its map and on request the CSS file; D4 goes; no file the
  bundle names is lost, every file Bun writes being declared or failing the build; and it relies on
  one undocumented form, D2 (1), whose change in Bun fails the build (a declared output missing, a
  file beyond the declared ones). Approving G2 accepts the `--outdir` route with `output_css` and
  the driver's check. The alternative, `--outfile`, is the second round's design: no map and no CSS
  file in file mode, `linked` and `external` failing analysis, and D4 (below) with C-EXTRA, but no
  template, so no D2 (1). Considered and not adopted (fifth round of the review; its reason restated
  in the final check): P5's `out_dirs`, a list of directories that file mode declares beside the
  bundle for assets that an esbuild naming template writes into a subdirectory, failing with
  `output_dir` (P5 `esbuild.bzl` L109–L123, L291–L292, L333–L335). P5 is the maintained successor of
  P1's package, which bazel-contrib removed in rules_nodejs 6.0.0 (P1). Here `out_dirs` would mean
  accepting `asset_naming` in file mode and declaring the directory its template names. It is not
  adopted because directory mode already declares every file Bun writes, assets among them, so
  `out_dirs` would only add a second way to keep an asset; file mode keeps failing for an asset and
  names directory mode. Decided by the lead with bazel.build's text as the reason, and
  not items of their own (R5, B3): no user-named `output` attribute, where P1 and P5 take one (P1
  L324–L327, L459–L461; P5 `esbuild.bzl` L97–L100, `defs.bzl` L65–L67), and outputs declared with
  `ctx.actions.declare_file` instead of predeclared, so no labels `:<name>.js` or `:<name>.css`.
  Recommendation: approve the `--outdir` route.
- **D4 (constitution V), proposed by the review of the redesign (2026-11-29); withdrawn under G2 as
  re-decided in the third round of the review (2026-11-29); since the fourth round no item of its
  own but part of G2's alternative, `--outfile`, which the user chooses by rejecting G2**: with that
  alternative, in file mode the
  rule passes `--outfile` (S1) and declares only the bundle (R5 before the third round). An import
  that makes Bun write a second file (a CSS bundle; a `file`-loader asset, such as a PNG or any
  extension mapped to `file`; a `.node` or `.wasm` asset; an `html` import's further entries; a
  database imported with `embed: "true"`) makes the pinned Bun fail with exit status 1 and write no
  file: `error: Multiple files share the same output path` for CSS and HTML, `error: cannot write
  multiple output files without an output directory` for the others (E38, E39, E45). bun.com
  documents no such failure, and the documentation it points to describes the opposite (corrected in
  the second round of the review, Part 6). S1 gives `--outfile` as "Write output to a specific file"
  and `--outdir` as "Output directory (used when building multiple entry points)", and says that
  assets are copied "into `outdir`" and CSS bundled "into a single `.css` file in the output
  directory"; S8 says the same of CSS, `file` and an embedded database; S9 says nothing about output
  files; no bun.com page says what `--outfile` does when the build has a second output file. But S11
  says that Bun's `--outfile` has "No differences" from esbuild's, and esbuild documents for a CSS
  import that "if esbuild generates `app.js` it would also generate `app.css`" (S13), as
  rules_nodejs's bundler, bazel-contrib's, and rules_esbuild v0.28.0 declare `output_css` next to
  the main output in file mode (P1 L127–L128 and L328–L334; P5 L101–L108 and L318–L331), so D4
  departs from a bazel-contrib pattern, not only from rules_esbuild's (third round of the review):
  that of rules_nodejs 5.8.5, a package bazel-contrib removed in 6.0.0, which its maintained
  successor P5 keeps (final check of the review).
  So the documentation bun.com points to has Bun write the second file beside the bundle, while the
  pinned Bun fails the build. esbuild's text is not bun.com documentation under constitution V,
  since S11 does not link it, but it is the direction bun.com points, so a Bun release that followed
  it is the change to expect. The rules rely on the pinned behavior: the documentation says that
  such imports need `output_dir = True` and fail in file mode, and nothing else keeps a file-mode
  target from losing the second file. What breaks if Bun changes: a Bun that wrote the second file
  beside the bundle, as esbuild does, and exited 0 would give a file-mode target that builds, whose
  bundle names a stylesheet or an asset that is not among its outputs (the driver copies only the
  bundle and ignores other files, B3), so a consumer would get a bundle without its CSS or asset and
  no error, and the documentation would be wrong. Canary C-EXTRA pins the form for each kind of
  import above, each failing with its message and writing no file; in its red mode the canary
  expects the opposite, the build succeeding, so it fails naming D4 and file mode's statement that
  such imports need `output_dir = True`. Approving D4 accepts the reliance. Rejecting it needs
  another file-mode design: a driver check that Bun wrote no file besides the bundle, which works
  only with `--outdir`, where Bun writes the file instead of failing, and brings back the half of
  the exact-output check that the convention audit dropped (Part 6), which is G2's decision since
  the third round; or file-mode outputs declared for the second file, as P1 and P5 declare
  `output_css`, which also works only with `--outdir`: under `--outfile` the pinned Bun fails the
  whole build and writes no file (E38, E39, E45), so a declared CSS file would never be written
  (third round of the review).
- **G3 (constitution V; CI), decided by the lead in the third round of the review (2026-11-29), to
  be confirmed at the plan gate**: the Linux leg of the `network-denied` job installs, before Bazel
  runs, an AppArmor profile in Ubuntu's `unconfined` mode with the `userns,` permission for the
  `linux-sandbox` binary of Bazel's install base, then stops the Bazel server (R14). On the
  GitHub-hosted Ubuntu runner the Linux sandbox does not run today, and Bazel falls back to the
  process-wrapper sandbox, where the network flag has no effect (E47, B21); naming `linux-sandbox`,
  as FR-022 requires, would fail the job at the start (B4). The step follows Ubuntu's documented
  recommendation for an application that needs unprivileged user namespaces (U1–U3), not a
  bazelbuild or bazel-contrib pattern, since none of their workflows addresses this (GH1). It lets
  that binary, on the job's ephemeral runner, create the user namespaces the restriction denies to
  other programs, which a Bazel maintainer calls a full bypass of the restriction
  (`bazelbuild/bazel#24081`); the other route Ubuntu documents, the sysctl
  `kernel.apparmor_restrict_unprivileged_userns=0`, lifts the restriction for every program, and
  Ubuntu lists it after the profile, as not mitigating kernel exploits (U1). That the step works is
  shown first by the job's CI run, which fails at the start if it does not (B4) and whose process
  summaries then list `linux-sandbox` spawns. Approving G3 accepts the step; rejecting it leaves
  `--spawn_strategy=linux-sandbox` impossible on that runner, so FR-022's Linux evidence would need
  another runner or the sysctl. Recommendation: approve.

The analysis-gate items:

- **D1 (constitution V)**: `--config=<file>` and `--no-env-file` are global options of `bun`. The
  pinned Bun 1.4.4's `bun --help` lists `-c, --config=<val>  Specify path to Bun config file.
  Default $cwd/bunfig.toml` and `--no-env-file  Disable automatic loading of .env files`;
  bun.com/docs/runtime/environment-variables says "Use --no-env-file to disable Bun's automatic .env
  file loading" (S4), and bun.com/docs/runtime/bunfig documents `--config` (S3). No bun.com text
  says that either applies to `bun build`. E6 and E7 show that both do, and canary C-CONFIG pins it
  (Part 5). The rule passes both (R2, R4, R6), and the documentation's statement that `bunfig.toml`
  and `.env` files, declared or not, take no effect rests on this approval and on C-CONFIG.
- **D2 (constitution V)**: three output forms bun.com does not document, (1) and (2) approved at the
  analysis gate (2026-11-27), (3) at the gate of the fourth analysis (2026-11-29). (1) and (2) were
  superseded and (3) re-recorded by the redesign of 2026-11-29 (Part 6; the approvals above); (1) is
  reinstated by the fourth round of the review for the reliance stated here. (1) As approved:
  `[ext]` is `js` for every entry extension, `format` and `target` (E13); S1 says only "The
  extension of the generated bundle". Pinned by C-NAMES (dropped, Part 5). As reinstated
  (2026-11-29), in two
  parts (split in the fifth round of the review, Part 6). The `js` part, approved at the analysis
  gate and reinstated: with file mode's `--outdir=<bin dir>/<package>` and
  `--entry-naming=<name>.[ext]`, `[ext]` is `js` for the bundle of an entry of each of the eight
  extensions of FR-002, every `format` and every `target`, so that the bundle is `<name>.js` and its
  map `<name>.js.map` (E52), the reliance approved above for Bun's default template (E13). The CSS
  part, approved at the plan gate (2026-11-29): Bun writes the CSS bundle of a CSS import at `<name>.css`,
  naming it by the entry template with `[ext]` `css` (E53), where bun.com applies a naming string to
  "bundles that correspond to entrypoints" and says "The names of chunks and copied assets are not
  affected" (S1), and the pinned Bun lists the CSS bundle as `(asset)` (E53). bun.com requires `[ext]`
  in the template (S11) and shows it as `js` only for `./index.tsx` and `./nested/entry.ts` (S1). A
  change in Bun fails the build, not a consumer: a declared `<name>.js`, `<name>.js.map` or
  `<name>.css` that Bun writes under another name is missing (the driver's missing-output error),
  and the file it writes instead lies beyond the declared ones (the driver's file-mode error, R5).
  Pinned by C-FILEMODE, whose red mode fails naming D2 (1) (Part 5). Approving the CSS part accepts
  `output_css` as R5 designs it; rejecting it removes `output_css`, so that a CSS import in file
  mode fails with the driver's file-mode error naming directory mode, as an asset import does, and
  the `assets` group's file-mode CSS targets move to directory mode. Rejecting the `js` part leaves
  file mode no template bun.com accepts (S11), so it means G2's alternative. Recommendation: approve
  both; G2's route needs the `js` part, and the CSS part gives file mode P1's and P5's `output_css`
  under the name their documentation prescribes, a change in Bun failing the build, never a
  consumer. (2) `bun build --compile` writes `<outfile>.map` for `sourcemap` `inline`, `linked` and
  `external` (E22); S2 is silent and S1 describes `inline` as a data URL appended to the bundle.
  Pinned by C-COMPILE (Part 5). (3) `bun build --compile --splitting` embeds the code-split chunks in
  the executable and writes no chunk file (E22), so `bun_compile` with `splitting = True` declares
  no chunk output (R10); S2 says only that such an executable "loads code-split chunks at runtime",
  not where the chunks live. Pinned by C-COMPILE (Part 5), which asserts that only `<outfile>` is
  written and fails in its red mode (since the redesign: that the executable runs on its own, S2
  documenting the usage). Taking `splitting` out of `bun_compile` instead was not chosen: FR-031
  requires it, because S2 shows it with `--compile`. A further form the 2026-11-27 report named,
  that the first of several `--compile` entry points runs (E22), is not relied on: by the lead's
  decision under the user's delegation, `bun_compile` takes exactly one entry point (R10). bun.com
  documents several entry points with `--compile` only for workers and does not say which one runs
  (S2); several are not expressible, and workers are out of scope.
- **D2 (4) (constitution V), withdrawn on 2026-11-29 (Part 6); pending until then** (eleventh
  analysis, finding G2): `bun build --compile` of an entry that imports a CSS file writes no `.css`
  file: Bun embeds it in the executable (`/$bunfs/root/<entry>.css`, E33), as it embeds a PNG. S2
  documents the PNG's case, a `file` loader import ("Standalone executables can embed files directly
  into the binary"; S8 makes `file` the loader of a `.png`), and embedded CSS only for a full-stack
  executable built from an HTML entry ("Bun bundles the frontend assets (JavaScript, CSS, and so on)
  and embeds them into the executable"); no bun.com text says what `--compile` does with a CSS file
  imported from JavaScript. `bun_compile` declares no CSS or asset output (R10), and C-COMPILE
  (Part 5) pins the form with a red mode. Whatever the answer, the driver fails the build naming any
  file Bun writes beside the executable (its compile-mode check of that date, with its `driver_test`
  case), so a Bun that wrote a `.css` file would fail the build rather than lose an output; a
  rejection means that `bun_compile`'s documentation (its `doc` in `bun/private/build.bzl`) claims
  nothing about CSS imports. Since the withdrawal the driver no longer checks files
  beside the executable (R10), and the documentation claims nothing about CSS imports.
- **D3 (constitution VI)**: resolved by the PATCH amendment of the constitution to 2.3.1
  (2026-11-27): principle VI now states that an executable that a rule produces as one
  self-contained file, which embeds its runtime and reads no runfiles (the output of
  `bun build --compile`), needs no launcher, as the outputs of `go_binary` and `cc_binary` have
  none. `bun_compile` has no launcher (R10).
- **Eighth analysis, C1 (constitution V)**: the plan detected a checked-in source directory with
  `f.is_directory and f.is_source`, but bazel.build's `File` page says that `is_directory`
  "reflects the type the file was declared as (i.e. ctx.actions.declare_directory), not its type
  on the filesystem" and says nothing of a checked-in directory used as a label (B17), so the
  check would rely on undocumented behavior; no existing test covers it either (the tests of
  `copy_tree_test_suite` in `bun/tests/run_test.bzl` use only produced directories,
  `directory_fixture`). bazel.build documents no other way to detect one, so constitution V left
  dropping the requirement or amending the constitution; the user dropped it. A directory a rule
  produced (`ctx.actions.declare_directory`) is supported by `bun_binary`, `bun_test`,
  `bun_library`, `bun_build` and `bun_compile` (R3, R11); a checked-in source directory is not, and
  its files are passed with `glob(["<dir>/**"])`, as the rules' documentation says
  (contracts/public-api.md, "Documentation obligations").
  `check_no_directory` then has no use and is removed with its two calls (R11), and so
  is the fifth analysis's change that made it name the attribute (finding L1).
- **Ninth analysis, C1 (constitution V), approved at the gate of the tenth analysis; withdrawn on
  2026-11-29 as no longer needed (Part 6)**: SC-004 and
  R14 say that every `BunBuild` and `BunCompile` action carries `block-network`, and no test checks
  it; on macOS nothing else blocks the inner builds' network and Bun never tries it, so every test
  would pass without the tag.
  bazel.build documents no way to observe the tag: the `Action` object that `analysistest` reads
  has no field for execution requirements (B16), and the aquery page documents
  `--output=jsonproto` and its message `analysis.ActionGraphContainer` but none of the message's
  fields (B18). The field `execution_info` is defined in Bazel 9.2.0's `analysis_v2.proto` (B19),
  which the page does not link, and the pinned Bazel writes it as
  `"executionInfo": [{"key": "block-network"}]` for an action that declares the tag (E30).
  Constitution V's second paragraph allows reading a field of an upstream file format that the
  owner's documentation does not describe when a test pins it against output the pinned version
  produced, an FR-028-style canary fails when that output changes, and research records the
  field, the evidence and the user's approval. The plan does exactly that: the field is
  `Action.execution_info` of aquery's `--output=jsonproto`, the evidence E30;
  `build_failures_test` and `build_hermetic_test` read it for the `BunBuild`
  and `BunCompile` actions of their inner workspaces, and C-AQUERY (Part 5) pins its form
  with a red mode. The user approved it at the gate of the tenth analysis (2026-11-29), so those
  tasks add the checks, and SC-004's and R14's statement that every inner action carries the tag
  has a test (constitution II).

- **G4 (final review, finding A; submitted 2026-11-30, approved by the user on 2026-12-01)**: a declared file can
  name an undeclared file by absolute path (an import, a `tsconfig.json` `paths` entry or
  `extends`, a `package.json` field such as `main`, a CSS `@import`), and Bun reads it from the
  host's file system: the private copy (R3) keeps relative and bare-specifier resolution inside
  `S/root` but not an absolute path. With `--spawn_strategy=local` any such file reaches the
  outputs; in Bazel's Linux sandbox only `/tmp` is out of reach, the workspace and the rest of the
  file system staying readable (E71). The outputs then depend on a file that is not an input of the
  action, which FR-003 forbids, and neither `checkAncestors` (R4) nor `checkAbsolutePaths` (R9)
  sees it. bun.com documents one way to learn what Bun read: the metafile ("The metafile describes
  every input and output file", S1's section "metafile"; `--metafile=<path>` on the CLI;
  bun.com/reference/bun/BuildOutput/metafile: "`inputs`: every bundled source file"). It does not
  document what an `inputs` key is relative to: S1 types the keys as `[path: string]` only,
  bun.com/docs/bundler/esbuild maps esbuild's `--metafile` to Bun's without a note, and esbuild's
  own documentation says only "All paths in the metafile are relative by default" (esbuild.github.io/api,
  "Metafile"). The pinned Bun writes them relative to its working directory, with `/` separators
  and `..` segments for a file outside it (E71). Relying on that form needs the user's approval
  under constitution V's second paragraph, so work on finding A stopped here. Proposed if approved:
  the driver appends `--metafile=<S>/meta.json` (outside `S/root`, so no output; a rule-owned
  option the docs name, P2) to Bun's arguments in every mode, and after Bun succeeds fails, before
  the output checks, naming the target and every `inputs` key that resolves outside `S/root`;
  a canary C-METAFILE pins the form with a red mode (Part 5); `build_failures_test` gains, for
  `bun_build` and `bun_compile`, with `local` and `linux-sandbox`, an absolute import of an
  undeclared workspace file and of a file outside the workspace that the test creates outside
  `/tmp`, and `driver_test` the check itself. The approval would also cover `--metafile` with
  `--compile`, which S2 does not show (E71: it lists the same inputs). Not covered even then: a
  `tsconfig.json` `extends` naming an absolute path, which Bun reads but never lists among the
  inputs (E71), and a module whose every `import()` tree shaking removes, which bun.com says is
  absent from `inputs` (S1, "splitting") and whose content is not in the outputs. Until the user
  answers, the rules' docs state that the rule does not keep Bun from reading a file a declared
  file names by absolute path.
  **Approved** (user, 2026-12-01) as proposed, `--metafile` with `--compile` included: the rules
  rely on the pinned Bun's metafile `inputs` keys being paths relative to Bun's working directory,
  with `/` separators and `..` segments for a file outside it (E71), under constitution V's second
  paragraph, the fourth such form after D1, D2 (1) and D2 (3); the evidence is E71 and E72, the
  canary C-METAFILE with its red mode (Part 5), and this approval. The constitution, which names
  only the first approvals, is not amended for it. Implemented as T088: the driver's `checkInputs`
  after Bun exits 0 and before the output checks, a key outside `S/root` resolved with the
  platform's path rules (`path.win32` on Windows, so a key on another drive or an absolute key is
  outside), a missing metafile or one without an `inputs` object failing too; a `node:` key of a
  polyfill Bun bundles for `target` browser resolves inside `S/root` and passes (E72). The rules'
  docs now state the check and the two reads it does not cover. The first of them, a
  `tsconfig.json` `extends` naming an absolute path, is covered since T089 (2026-12-02, the re-run
  final review, Part 6): before Bun runs the driver checks the `extends` of every `tsconfig.json`
  and `jsconfig.json` under `S/root` as TypeScript documents the field and as the pinned Bun reads
  it (TS1, TS2, E73), relying on no further undocumented form; only the tree-shaken `import()`
  stays unchecked. A further read neither check sees was found on 2026-12-02 (T094; E74, S18): a
  macro runs while Bun bundles, and Bun lists neither its module nor what it reads among the
  inputs; the rules document it as not checked and leave macros enabled, as bun.com documents them.

## Part 5: Reliances and canaries (FR-042)

Each canary of a Bun form is a `bun_test` in `bun/tests/canary/build/` that runs the pinned Bun
(`process.execPath`) and fails, naming the reliance, under `RULES_BUN_CANARY_RED=1`. The redesign
after the convention audit (2026-11-29, Part 6) dropped C-NAMES, C-MAP and C-AQUERY, added
C-OUTFILE, and changed C-EXTRA and C-COMPILE; the dropped rows stay below, marked. The review of
the redesign (2026-11-29) records C-EXTRA's form as D4 and C-COMPILE's `--splitting` check as
D2 (3), both undocumented (Part 4). The third round of the review (2026-11-29) replaces C-OUTFILE
by C-FILEMODE, withdraws C-EXTRA with D4 under G2 as re-decided (both come back if the user chooses
G2's alternative), adds `--compile-exec-argv` to C-FLAGS, and corrects C-COMPILE's statement about
the network (Part 4, Part 6). The fourth round of the review (2026-11-29) changes C-FILEMODE to the
template `<name>.[ext]` and adds the CSS bundle; its red mode now names D2 (1), reinstated (Part 4).
The fifth round (2026-11-29) changes no canary: C-COMPILE pins Bun's forms outside the rules, and
the rule's own executables with a source map, or with `splitting` and a source map, are run without
the files Bun writes beside them by `compile:run_test` (R10, R15, E57). The compile test redesign
(2026-11-30, Part 6) narrows C-COMPILE's targets to the Windows one and the host's, the other five
being built the same way by `compile:oracle_test`'s oracle runs, and builds C-FLAGS's
`--compile-exec-argv` forms into one executable; the forms pinned and the red modes are unchanged.
The final review's finding A (2026-12-01) adds C-METAFILE for G4, approved (Part 4). The fifth re-run
of the final review (2026-12-02) adds C-TARGET, which backs the `target` doc's statement of Bun's
defaults (T101); no rule behavior relies on it, so it needs no approval. The twelfth re-run of the
review (2026-12-02) adds C-DEFINE and C-PUBLICPATH, which back the `define` and `public_path` docs
(T115, T116), as C-TARGET backs `target`'s.

| Canary | Pins | Rule behavior that depends on it |
|---|---|---|
| C-FILEMODE | `--outdir=<d> --entry-naming=<name>.[ext]` writes the bundle at `<d>/<name>.js` for an entry of each of the eight extensions of FR-002, `format` `esm`, `cjs` and `iife` and `target` `browser`, `bun` and `node`, and with `sourcemap` `linked` and `external` the map at `<d>/<name>.js.map`, a `linked` bundle ending in `//# sourceMappingURL=<name>.js.map`; an entry of each extension, `format` and `target` that imports a CSS file makes Bun write the CSS bundle at `<d>/<name>.css`, with no map for it, with `sourcemap` unset and each of its four values, and `<d>/<name>.js.map` only for `linked` and `external` (S1, S11; E52, E53, E62; beyond S1's `js` for `./index.tsx` and `./nested/entry.ts` undocumented: D2 (1), reinstated in the fourth round of the review, its `js` part approved at the analysis gate and its CSS part approved at the plan gate on 2026-11-29, Part 4); its red mode expects `<d>/<entry stem>.js` and `<d>/<entry stem>.css`, so it fails naming D2 (1), R5's file mode and `output_css` | File mode's declared bundle, map and CSS bundle (R5; Part 4, G2, D2 (1)); a change in Bun also fails the driver's missing-output and file-mode checks (R5) |
| C-OUTFILE | Dropped (third round of the review, Part 6): file mode passes `--outdir` and `--entry-naming` (G2); reinstated with C-EXTRA if the user chooses G2's alternative. It pinned `--outfile=<path>` with `sourcemap` unset, `none` or `inline` writing the bundle at `<path>` (S1, E38) | — |
| C-NAMES | Dropped (2026-11-29, Part 6): file mode predicts no name from Bun's naming. It pinned the default entry naming, an empty `[dir]` dropped (E29), `[ext]` = `js` (D2 (1), superseded) and `--root` (E13) | — |
| C-MAP | Dropped (2026-11-29, Part 6): it pinned `linked`/`external` writing `<bundle>.map` with `--outdir` (E13), which file mode no longer uses; the redesign's file mode accepted only `sourcemap` `none` and `inline` (superseded in the third round of the review: file mode accepts all four values and writes `<name>.js.map` with `--outdir`, which C-FILEMODE pins; Part 4, G2) | — |
| C-EXTRA | Withdrawn under G2 as re-decided (third round of the review, Part 6), with D4; reinstated with C-OUTFILE if the user chooses G2's alternative. It pinned: With `--outfile`, an import of a CSS file or an HTML file fails with `Multiple files share the same output path`, and an import of a PNG (the `file` loader), a `.node` file, a `.wasm` file or a database with `embed: "true"` fails with `cannot write multiple output files without an output directory`, each with exit status 1 and no file written (E38, E39, E45; undocumented, Part 4, D4, withdrawn, G2 being approved at the plan gate on 2026-11-29; the documentation bun.com points to, esbuild's, writes the CSS file beside the bundle, S11, S13); its red mode expects the builds to succeed, so it fails naming D4 | File mode declares no CSS or asset file; the documentation says such imports need `output_dir = True` and fail in file mode (R5). Before the redesign: the driver's error for extra files |
| C-SYMLINK | Bun follows a linked entry point: its bundle is not written where the link's own path puts it (`<outdir>/<stem>.js`) and its comments name the link target, not the link (E4; the pinned Bun writes that bundle under `_.._` segments, a form the canary does not assert, since no rule behavior depends on where a followed entry's output lands; thirteenth analysis, finding K1) | Copies as regular files in `S` (R3), so no entry Bun reads is a link |
| C-ANCESTOR | Each of `node_modules`, `package.json`, `tsconfig.json`, `jsconfig.json` in an ancestor of the working directory changes the bundle (E9–E11) | The ancestor check's list (R4) |
| C-CONFIG | `--config=<file>` replaces the working directory's `bunfig.toml` for `bun build`; `--no-env-file` stops `.env` for `bun build` (E6, E7; undocumented for `bun build`, approved at the analysis gate, Part 4, D1) | Rule-owned isolation options (R4) |
| C-ENV | `NODE_ENV` in Bun's environment reaches the bundle without `--env`; `--env=inline` with `X` set equals `--define=process.env.X=<JSON>` (E8) | Empty environment and inlining through `define` (R8) |
| C-FLAGS | `--define=K=V` and `--loader=.ext:loader` are accepted in that form (E16); a `--define` value holding `:` (`process.env.PUBLIC_API="https://api.example"`, the contract's example) is taken whole after the first `=`, where bun.com writes `KEY=VALUE` and `--help` `K:V` (E16; sixth analysis, finding M1); `--compile-exec-argv=<a> <b>` gives `process.execArgv` `[<a>, <b>]`, split at spaces with quotes kept as characters, as bun.com shows (`--compile-exec-argv="--smol --user-agent=MyBot"`, S2), and a second `--compile-exec-argv` replaces the first (E50; third round of the review), both shown by one executable built with `--compile-exec-argv=--smol` and then `--compile-exec-argv='--user-agent="My Bot" --smol'`, which prints `["--user-agent=\"My","Bot\"","--smol"]` (E66; compile test redesign, Part 6) | Flag forms passed (R6); `exec_argv` passed as one `--compile-exec-argv`, an empty element or one holding whitespace failing analysis (R10) |
| C-DIRNAME | `__filename`/`__dirname` are inlined as absolute paths (E5) | The absolute-path check (R9) |
| C-COMPILE | With `--compile-executable-path`, `--compile` for `bun-windows-x64` (the pinned `bun.exe`) and for the host's Linux target (`process.execPath`) succeeds and leaves an empty `BUN_INSTALL_CACHE_DIR` empty, as `compile:oracle_test`'s oracle runs show for all seven targets of R10 (compile test redesign, Part 6; before it, the canary built all seven) (the test runs without network wherever the Linux sandbox runs it, through `.bazelrc`'s `block-network` for `TestRunner`: in the `network-denied` job once its Linux leg names `linux-sandbox` (R14); not in the ordinary `test` jobs, whose process-wrapper sandbox ignores the key, E47; corrected in the third round of the review); `--outfile` ending in `.exe` is kept (E21); an executable built with `--sourcemap=external`, run without the files Bun wrote beside it, prints a stack trace that names the source file (S2, E37); one built with `--splitting` from an entry with a dynamic import runs without the files Bun wrote beside it (S2 documents the usage, not where the chunks live; undocumented, Part 4, D2 (3), approved). Dropped on 2026-11-29 (Part 6): the `<outfile>.map` checks (D2 (2), E22, E32) and that only `<outfile>` is written for `--splitting`, CSS and a PNG (E22, E33; D2 (4) withdrawn); since T121, the `bun-windows-x64` build's entry imports a PNG named by `--asset-naming`, and its output directory holds only `app.exe` (E85), the `asset_naming` doc's statement that Bun writes no asset file; since T125 the `--sourcemap=external` build's output directory holds `app` and `app.map`, and the `--splitting` build, now also with `--sourcemap=external`, `app`, `app.map` and a `lazy-<hash>.js.map` (E87), the files `bun_compile`'s doc names | Base executable, `.exe` output, and the executable as the only output with `sourcemap` and `splitting` (R10) |
| C-METAFILE | `bun build --metafile=<path>` writes `inputs` keys relative to Bun's working directory, with `/` separators and `..` segments for a file outside it: for an entry `app/main.ts` importing `./lib.ts` and, by absolute path, a file beside the working directory, the keys are exactly `../outside/far.ts`, `app/lib.ts` and `app/main.ts`, for a bundle (`--outdir`) and for `--compile` with `--compile-executable-path` (S1 documents the metafile and its `inputs`, not what a key is relative to; E71; undocumented, Part 4, G4, approved 2026-12-01); its red mode alters every expected value, so it fails naming G4 | The driver's check that Bun read no file outside its private directory: each key resolved against `S/root`, the build failing for one outside it (G4) |
| C-TARGET | `--format=cjs` with `--target` unset gives the bundle of `--target=browser`, not of `--target=node`, for an entry importing `node:path`; an entry that starts with `#!/usr/bin/env bun` gives with `--target` unset, `browser` and `node` the bundle of `--target=bun`, which differs from the source's `browser` bundle (E76; S1 gives `node` for `cjs` and documents the shebang default for an unset target only); its red mode negates each expected comparison, so it fails naming the `target` doc | No rule behavior: the rule passes no `--target` when `target` is unset; the `target` doc of `bun_build` states these defaults (T096, T101) |
| C-DEFINE | `--define=A=<v>` inlines `"str"`, `true` and `{"a":1}` as those JSON values, `1 + 2` as `1`, `foo.bar` as that expression, and `not json` and `foo()` as strings (E24, E81); its red mode alters each expected value, so it fails naming the `define` doc | No rule behavior: the rule passes each entry as one `--define`; the `define` doc of `bun_build` and `bun_compile` states these forms (T116) |
| C-PUBLICPATH | `--public-path=https://cdn.example/` with `--splitting`, `--sourcemap=linked` and `--external=ext-pkg` prefixes an asset's path, a chunk's import and the map's path in the `//# sourceMappingURL=` comment, while the external import keeps its specifier (E61, E77, E81, E82); its red mode negates each expected comparison, so it fails naming the `public_path` doc | No rule behavior: the rule passes the value as one `--public-path`; the `public_path` doc of `bun_build` states these forms (T115, T117) |
| C-AQUERY | Dropped (2026-11-29, Part 6), with the `block-network` checks it served: it pinned the `executionInfo` field of the pinned Bazel's `aquery --output=jsonproto` (E30, B19; Part 4, ninth analysis, C1, approval withdrawn) | — |

The redesign dropped FR-004's check of what Bun wrote (R5); the file-mode check of the third round
of the review lists the output directory with the driver's own file-system calls, so no form of
Bun's output is read for it.

## Part 6: Spec corrections found in research

Task IDs in this part (`T…`) refer to `tasks.md` as it stood on the date of each entry. Before the
twelfth analysis that is the earlier `tasks.md`, not the one generated on 2026-11-29 after the plan
gate, which numbers its tasks anew (an ID cited there, such as T063, T074 or T075, names another
task in it); the twelfth analysis below cites the regenerated file.

- The spec's Sources section says `--compile-executable-path` appears only in `bun build --help`.
  bun.com/docs/bundler's CLI table documents it (S1), so FR-033's stop condition does not apply;
  the spec's bullet now says so.
- FR-021's stop condition is met in its letter (no documented way to make Bun ignore the files);
  reported as G1 with the plan's mechanism instead of a stop.
- After the analysis (2026-11-27): `bun_compile` takes one entry point (FR-030, US4, Key Entities,
  Edge Cases, Assumptions; Part 4, D2). The colliding-outputs edge case fails at analysis in file
  mode and with Bun's error only with `output_dir = True` (finding F2). FR-033's parenthetical that
  `--compile-executable-path` appears only in `--help` is removed (F8; S1 documents it). The edge
  cases on `define` values that are not JSON (E24), `.node`/`.wasm` imports (E25) and two
  configurations now state what their tests check; `os`/`cpu`/`libc` variant selection is marked
  unverified and kept out of the documentation (finding E7). US3-2 names `SYSTEMROOT`, `TMP` and
  `TEMP`, as FR-018 does (finding E5). SC-003 and US3-6 no longer say that every fixture is built in
  two output bases: the oracle comparison covers the fixtures, the two-output-base build the
  hermeticity workspace (finding E4, R15).
- After the second analysis (2026-11-27): FR-020 states that a declared `bunfig.toml` or `.env`
  takes no effect either (finding C1, R4); FR-008 states that a produced directory among a
  `bun_build` or `bun_compile` target's inputs is copied into the mirror (finding M6, R3); US7's
  check on the Registry's platforms happens at publication, outside this feature (finding L6).
- After the third analysis (2026-11-27): FR-018 says that changing a declared value the mode
  selects changes the cache key (finding M1); US5-3 limits the command-line check to Windows
  execution platforms (finding H2, R13); SC-004 says what the `requires-network` tag of the
  Bazel-in-Bazel tests serves (finding M3, R14).
- After the fourth analysis (2026-11-29): the edge case on naming templates and the root states
  R7's rule, under which the root may hold `..` segments while it stays inside the workspace
  (finding I2); FR-018 names the mode `env_mode`, the attribute renamed from `env` so that `env` is
  the `string_dict` of variables, as on `bun_binary` and `bun_test` (finding I1, R8); FR-040
  records its one exception, the two-output-base build of the hermeticity workspace (finding I3,
  R15).
- After the fifth analysis (2026-11-29): US4-5 and FR-031 state that the `tsconfig.json` and
  `package.json` autoload settings of `bun_compile` are checked by oracle equality only, because
  bun.com describes them only as "runtime loading" of the file (S2), with no effect the run test
  can observe, and that the documentation describes them only as the flag each passes (finding U2;
  tasks T063, T075).
- After the sixth analysis (2026-11-29): US3-3 no longer names a `preload`, which `bun build` does
  not use (finding M2, E6); FR-040 names its exceptions, the rows whose behavior exists before their
  test can first run, and says that the driver's Windows-only checks are recorded red and green on
  Linux through a platform parameter (finding H1, R15); the edge case on a `.node` import with
  `target = "browser"` says that a failure test pins it (finding C1, E25).
- After the eighth analysis (2026-11-29): FR-008 and the edge case on produced directories no
  longer require that a checked-in source directory fail analysis; they state that a directory a
  rule produced is supported and a checked-in one is not, its files being passed with `glob`
  (finding C1; Part 4; B17).
- After the ninth analysis (2026-11-29): US3's Independent Test and US3-3 say that each undeclared
  `.env` and `bunfig.toml` changes the output of an oracle run whose working directory is the
  directory holding it, with `--env=inline` for a `.env`, since Bun reads both only from its
  working directory and inlines nothing from a `.env` without `--env` (finding H1, E31); FR-050 lets
  the test-support files of features 001–007 gain additions while no existing assertion changes
  (finding L1).
- After the eleventh analysis (2026-11-29): US7-2 says that the example's `BUILD.bazel`,
  `e2e/smoke/bundle/BUILD.bazel`, loads only `@rules_bun//bun:defs.bzl`: the existing
  `e2e/smoke/BUILD.bazel` loads `@bazel_skylib` rules and local `.bzl` files, and
  `extensions.bzl` is loaded from `MODULE.bazel` (finding I3; tasks T074); FR-040 names a fourth
  exception, the `block-network` aquery entries of targets added after the rule carries the tag
  (finding I2, R14, R15), withdrawn with the redesign below.

### Redesign after the convention audit (2026-11-29)

Before the plan gate was answered again, a convention audit compared the design with bazel.build,
bun.com and the reference rulesets at their release tags. What it found, with sources:

1. No reference ruleset fails on undeclared extra outputs. bazel.build/extending/rules (B3):
   "Actions must create all of their outputs. They may write other files, but anything not in
   outputs won't be available to consumers." rules_go's `protoc` builder ignores unexpected files
   (P10, L206–L207 at v0.65.0).
2. bun.com/docs/compiler/executables (S2): "The `--sourcemap` argument embeds a sourcemap compressed
   with zstd, so that errors & stacktraces point to their original locations". No text says that a
   `--compile` build without `--aot` writes a `.map` file.
3. `--compile --splitting` is documented usage on that "Single-file executable" page (S2): "Use
   `--compile` with `--splitting` to create an executable that loads code-split chunks at runtime."
4. The bundler rules declare one named output, and its map, in file mode and require `output_dir`
   for several entry points or splitting ("output_dir must be set to True when splitting is set to
   True"): rules_nodejs 5.8.5 (P1, L98–L100, L109–L130, L447–L466), rules_esbuild v0.28.0 (P5,
   `esbuild.bzl` L294–L296 and L310–L331, `defs.bzl` L52–L73), rules_webpack v0.19.0 (P6, L69–L77),
   rules_rollup v2.0.1 (P7, L110–L126). None parses naming templates.
5. A rule-owned configuration that shuts off discovery matches rules_esbuild's `tsconfig`, "Default
   to an empty file with no configuration" (P5, L187–L194), as the rule bunfig does for Bun (D1).
6. rules_js and rules_esbuild run their tools in Bazel's output tree, not in a private copy:
   rules_js runs tools "with the working directory in Bazel's output tree" (P8, README L153–L156),
   and rules_esbuild relies on the sandbox and its `bazel-sandbox` plugin (P5). (The audit stated
   this of every reference ruleset; the second round of the review below said that rules_go's
   builders run their tools in a per-action temporary directory, P10, P12, which overstated them:
   the third round corrects it, rules_go running its tools in the execution root and using a
   per-action work directory for intermediate files, R3.)
7. No reference ruleset sets `block-network`; the presets of rules_js and rules_ts set
   `--nosandbox_default_allow_network` (P9); Bazel tests the tag's effect by running sandboxed actions
   with the network denied or allowed (B20); aquery's `executionInfo` is undocumented (B18).
8. bun.com/docs/bundler/esbuild (S11): "The esbuild loaders `dataurl`, `binary`, `base64`, `copy`,
   and `empty` are not implemented."

Experiments E34–E36 ran the reference layout with the pinned Bun and Bazel; E37 and E38 test the
forms the redesign relies on. The user approved going back to re-plan as the audit proposed
(2026-11-29); the decisions below are the lead's (2026-11-29), approved by the user at the plan gate
(2026-11-29; Part 4), and with them what they changed:

1. The private copy (R3) and the ancestor check (R4, G1) stay. R3 records, as constitution V asks of
   a deviation from the reference pattern, why the layout of rules_js and rules_esbuild does not
   serve: E34 (default Linux sandbox), E35 (no sandbox) and E36 (a plugin modeled on rules_esbuild's).
   The driver's own Bun gets `--config=<rule bunfig>` and `--no-env-file` (R2, E35). Since the
   second round of the review, R3 also names the bazel-contrib precedent the private copy follows,
   rules_go's builders (P10, P12), a partial precedent as the third round states (below).
2. File mode (`output_dir = False`, R5): exactly one entry point, no `splitting`, no naming template
   and no `root` (analysis errors); Bun gets `--outfile` for the declared bundle `<name>/<entry
   stem>.js`, which S1 documents: "Write output to a specific file". Imports that make Bun write CSS
   or assets need `output_dir = True`: in file mode Bun fails them (E38), and the documentation says
   so (rules_esbuild instead declares `output_css` in file mode, P5; Part 4, D4). D2 (1) (`[ext]` =
   `js`) is superseded and C-NAMES dropped (Part 4, Part 5; D2 (1) reinstated in the fourth round,
   below). The map of a file-mode bundle: bun.com
   names an external map "A separate `*.js.map` file ... alongside each `*.js` bundle" (S1), but
   documents `linked` as "Requires `--outdir` to be set", and the pinned Bun rejects `external` with
   `--outfile` and writes a `linked` map beside the entry (E38). That is gate item G2 (Part 4),
   decided afterwards by the lead under the user's delegation, later approved at the plan gate (2026-11-29):
   file mode accepts `sourcemap` `none` and `inline`, and `linked` and `external` fail analysis
   saying that they need `output_dir = True`. The contract's example and the `e2e/smoke` example
   (R16) use `sourcemap = "inline"`. (Superseded in the third round of the review, below: the
   bundle is `<name>.js`, written with `--outdir` and `--entry-naming`, file mode accepts every
   `sourcemap` value, and G2 is re-decided.)
3. The exact-output check is dropped (R5, R10): the driver copies the declared outputs (file mode,
   `bun_compile`) or Bun's whole output directory (directory mode); other files are ignored, as
   bazel.build allows (B3); a missing declared output fails in Bazel (since the review below, in the
   driver, naming it, R5). LD-1 stays (R9). (Its extra-file half comes back for file mode only in the
   third round of the review, below, with G2 re-decided.)
4. `bun_compile` declares only the executable (R10). Bun embeds the source map, as S2 documents, and
   the executable alone maps stack traces to the sources (E37); `<outfile>.map` is not declared (D2
   (2) superseded). `splitting` stays as documented usage (S2); D2 (3) is re-recorded and its canary
   checks that the executable runs on its own (corrected by the review below: where the chunks live
   is undocumented, so D2 (3) remains an approved undocumented form, Part 4). For a CSS file
   imported from JavaScript the docs make no claim, so the documentation makes none either: D2 (4)
   is withdrawn.
5. `block-network` is removed from both actions, with the aquery `executionInfo` checks of
   `build_failures_test` and `build_hermetic_test`, C-AQUERY and its workspace `aquery_form`; the
   tenth analysis's approval is withdrawn as no longer needed (Part 4). FR-022 and SC-004 are shown
   by running this feature's tests with `--nosandbox_default_allow_network` (B7) on the Linux and
   macOS legs of the `network-denied` CI job (R14). FR-040's fourth exception goes with the checks
   (R15).
6. `dataurl` and `base64` are removed from the supported loaders (R6), citing S11 (the review below
   adds `binary`, `copy`, `empty` and `sh`).

Spec changes: FR-002, FR-004, FR-005, FR-012, FR-013, FR-015, FR-016, FR-022, FR-030, FR-040, FR-041
and FR-042; US1-2; US2's introduction, Independent Test and scenarios 3, 4, 5, 8 and 9; US3-5; US4-2
and a new US4-7; the edge cases on colliding outputs, naming and root, entries produced by another
rule, native addons, and two new ones on CSS and asset imports in file mode and on files written
beside a compiled executable; SC-004; Key Entities' output set; the Assumptions on CSS; a Sources
bullet for the re-read pages. data-model.md, contracts/public-api.md, quickstart.md (Prerequisites,
V1–V5, V7), plan.md (Summary, Technical Context, Constitution Check and its re-check, Project
Structure, Phases, Decisions) and the checklist's notes follow. The plan is re-submitted to the plan
gate, with G2, which the lead then decided under the user's delegation (Part 4): FR-005, FR-012,
US2-3 and US2-9 changed, and data-model.md, the contract's Errors, quickstart.md (Prerequisites,
V2, V3), plan.md and the checklist's notes follow.

### Review of the redesign (2026-11-29)

Two reviews of the redesigned artifacts found the defects below. Each fix was checked first against
the sources (Part 1) and the pinned Bun (Part 2).

1. That file mode fails for an import that writes a second file is not documented (S1, S8, S9,
   S11 re-read): it is D4 (Part 4), withdrawn later, G2 being approved at the plan gate (2026-11-29), pinned by C-EXTRA (E38, E39).
   The rules rely on three undocumented forms, D1, D2 (3) and D4, not one. (Superseded: the third
   round withdrew D4 under G2 as re-decided, and the fourth reinstated D2 (1); the rules rely on D1,
   D2 (1) and D2 (3), Part 4.)
2. `BunBuildInfo` and the change to `run.bzl` are dropped: `bun_binary`'s `_check_entry_point`
   already accepts a file-mode bundle, one `.js` file (R5).
3. In file mode any `root` fails analysis (R5, R7); the plan said that file mode needs a `root`
   containing every entry.
4. The six loader values bun.com documents as unavailable in the bundler, `dataurl`, `binary`,
   `base64`, `copy`, `empty` (S11) and `sh` (S8), fail analysis naming the page; `sh` is no
   longer a supported loader (R6, E40).
5. Each other loader is covered in the usage S8 documents, with the outcome the rule gives; E28 is
   redone with non-empty inputs, `sqlite` is E41, and the mapping form is not claimed for `jsonc`
   and `sqlite` (R6).
6. B16's `content` stays in use, by `build_test`'s cache-key case (US2-7); only its
   `block-network` part is moot.
7. `build_failures_test` builds FR-003's module-not-found cases sandboxed and with
   `--spawn_strategy=local` (R15).
8. A declared output Bun did not write fails in the driver, naming it: B3 states a duty and no
   check (R5).
9. The network flag comes from `tools/preset.bazelrc` L162; it takes effect only in Bazel's Linux
   and macOS sandboxes (B4, B21), so the run needs evidence that its actions ran there (R14: a
   positive control, after B20, which the second round below replaces by naming the strategy); on
   Windows only the rule-level evidence holds.
10. R3 names rules_js's `patch_node_fs` and why it does not carry over (P11, E42).
11. Stale text: R3's `--outdir` in every mode, the heading of the listed differences in
    data-model.md, the checklist's note on `--compile-executable-path`, the plan's re-check of the
    eleventh analysis (now marked superseded), and E30 (now marked no longer used).
12. Live references to task IDs of the stale `tasks.md` name the tests, fixtures, canaries and
    requirements they meant; the dated history keeps them, with a note at the top of Part 4, Part 6
    and the plan's re-checks.

Spec changes: P4, US2-5, US3-5, FR-004, FR-005, FR-008, FR-015, FR-022, SC-004, a Sources bullet,
the edge case on CSS and asset imports in file mode and a new one on `.sh` imports. data-model.md,
contracts/public-api.md, quickstart.md, plan.md and the checklist's notes follow.

#### Second round (2026-11-29)

A second pair of independent reviews found the defects below. Each fix was checked first against
the sources (Part 1: B4, B7, B20, B22, P5, P10, P12, S2, S8, S11, S13) and the pinned Bun and Bazel
(Part 2: E43–E46).

1. The network evidence named no strategy, so a run that fell back from the Linux or macOS sandbox
   needed the first round's positive control, which reached a public address. bazel.build documents
   naming the strategy instead, after which Bazel "immediately errors out" where the sandbox cannot
   run (B4), and Bazel's own networking test pins the strategy in its `set_up` (B20). The positive
   control is removed; the `network-denied` job names `linux-sandbox` on Linux and `darwin-sandbox`
   on macOS, in both folders, with `--nosandbox_default_allow_network` (R14). E46 found that the
   strategy named alone fails 135 of the root module's 500 tests and 3 of `e2e/smoke`'s 5 to build,
   because bazel-lib's copy actions carry `no-sandbox` (B22); the job therefore also gives
   `CopyFile`, `CopyDirectory` and `CopyToDirectory` the strategy `local` (B7), under which every
   test passed on Linux (E46). That addition is the lead's technical decision, beyond the decision
   the review gave: bazel.build documents the per-mnemonic `--strategy` (B7), so it is no item for
   the user (corrected in the fourth round, Part 4). On Windows network denial stays unverified.
2. D4's description said that no page describes `--outfile` with a second output file. S11 says
   Bun's `--outfile` has "No differences" from esbuild's, esbuild documents the CSS file written
   beside the bundle (S13), and rules_esbuild declares `output_css` in file mode (P5): the
   documentation bun.com points to has Bun write the second file, while the pinned Bun fails (E38,
   E39, E45). esbuild's text is not bun.com documentation under constitution V, since S11 does not
   link it, but it is the direction bun.com points; D4 relies on the pinned behavior, and C-EXTRA's
   red mode catches a change (Part 4, Part 5). R5 and the spec no longer cite rules_esbuild as
   documenting that such imports need `output_dir = True`: rules_esbuild supports them in file mode
   by declaring them, and the rules here require `output_dir = True` because the pinned Bun fails
   file mode.
3. R3, the audit's item 6 and the plan said that running a build tool in a private copy had no
   precedent among the reference rulesets. rules_go's builders do it (P10, P12): a per-action work
   directory under the OS temporary directory, sources gathered there, the tool run there, the work
   directory trimmed from the outputs, the expected files copied out. R3 now cites them as the
   bazel-contrib precedent. (Corrected in the third round, below: rules_go runs its tools in the
   execution root, not in the work directory.)
4. R3's alternatives add `--experimental_use_hermetic_linux_sandbox` (B7; E34 gives the oracle's
   bytes with it), rejected: experimental, Linux only, a consumer's flag, no effect on macOS, on
   Windows or with `local`.
5. bun.com's loaders page lists `.json5`, `.md` and `.markdown` among the file types the bundler
   supports by default (S8); the pinned Bun inlines the first as an object and the others as HTML
   (E43). The `loaders` fixtures and a `bun_compile` fixture, `inline_loaders`, cover them by
   default extension; no mapping is claimed, the loader names `json5` and `md` being undocumented
   (R6).
6. FR-031 asks for the bundling options bun.com documents with `--compile`, and S2 documents
   `--asset-naming`, `--loader` and granular minification there. `bun_compile` gains
   `minify_whitespace`, `minify_syntax`, `minify_identifiers`, `loader` and `asset_naming`, shaped
   as `bun_build`'s; E44 shows that each writes only the executable, as R10 requires. The six
   `loader` values of R6 fail analysis in both rules, and `asset_naming` takes R7's check (R7, R10,
   R15; data-model.md, the contract).
7. The redesign was recorded as decided by the user. The user approved going back to re-plan as the
   convention audit proposed (2026-11-29); the redesign is the lead's design submitted at the plan
   gate (Part 4, Part 6; the plan's Summary, Phases and Decisions; quickstart.md's Prerequisites).
8. G2 is to be confirmed at the plan gate (approved there, 2026-11-29), everywhere; the plan's Constitution Check had it as
   already confirmed.
9. The spec claims that file mode fails for `.wasm` and HTML imports, and that `.node` and `.wasm`
   imports are assets for `target` `bun` or `node`, but the fixtures tested neither the first two
   nor `node`. The `failures` fixtures and C-EXTRA now cover each kind of import D4 names (E39,
   E45), and the `assets` fixtures add `target = "node"` (E45). (Superseded in part: C-EXTRA was
   withdrawn in the third round, and since the fourth the `failures` fixtures expect the driver's
   file-mode error, the HTML fixture with `target = "bun"`, E53.)
10. Part 1 and the plan's Decisions said that file mode follows P1's shape with its map; file mode
    declares no map (G2). (Superseded in the third round: file mode declares `<name>.js.map` for
    `linked` and `external`, as P1 does.)
11. US2-9 names the six `loader` values that fail analysis instead of giving Bun's error (FR-015).
12. R15's compile oracle list omitted `sqlite_embed`; it names it and the fixtures of items 5 and 6.

Spec changes: a Sources bullet, US2-9, US3-5, the edge cases on native addons and on CSS and asset
imports in file mode, FR-005, FR-012, FR-015, FR-022, FR-031 and SC-004. data-model.md,
contracts/public-api.md, quickstart.md (Prerequisites, V3, V4, V7), plan.md and the checklist's
notes follow.

#### Third round (2026-11-29)

A third review round found the defects below. Its decisions were taken at the review; each was
checked first against the sources (Part 1: S1, S2, B4, B21, B23, P1, P5–P7, P10, P12, U1–U3, GH1)
and the pinned Bun and Bazel (Part 2: E47–E51).

1. The Linux sandbox does not run on the GitHub-hosted Ubuntu runner: in the last green CI run the
   Linux jobs used `processwrapper-sandbox` only, on `ubuntu-26.04` (E47), so the second round's
   `--spawn_strategy=linux-sandbox` would fail the `network-denied` job at the start (B4). The
   expected cause is Ubuntu's AppArmor restriction of unprivileged user namespaces (U1, U3;
   `bazelbuild/bazel#24081`, `bazelbuild/bazel#26434`, B23; GH1). The job's Linux leg gets the
   AppArmor profile Ubuntu documents as recommended (U1–U3) for Bazel's `linux-sandbox` binary,
   before Bazel runs and followed by `bazel shutdown` (B21); no bazelbuild or bazel-contrib workflow
   does anything here (GH1). The first CI run is the proof: the named strategy fails at the start
   if the step does not work (B4), and its summaries must list `linux-sandbox` spawns. New gate item
   G3 (R14, Part 4). Reported, not fixed: feature 003's `.bazelrc` L11–L14
   (`test:linux --modify_execution_info=TestRunner=+block-network`) has had no effect in CI, the
   process-wrapper sandbox ignoring it (B21); R14's statement that the Linux Bazel-in-Bazel tests run
   offline and C-COMPILE's that its test runs without network on Linux now say what holds once the
   `network-denied` job runs `linux-sandbox`, and that the ordinary `test` jobs show nothing about
   the network (R14, Part 5).
2. SC-004 and US3-5 did not state FR-022's exception for bazel-lib's copy actions
   (`--strategy=CopyFile=local`, `CopyDirectory`, `CopyToDirectory`); both now do, so the checklist's
   note on them holds.
3. `--compile-exec-argv` and `--compile-jit-policy` are documented with `--compile` (S2) and listed
   by the pinned Bun, and each writes only the executable, deterministically (E50), so R10's rule
   admits them: `bun_compile` gains `exec_argv` and `jit_policy` (R10; data-model.md; the contract;
   FR-031; the compile fixtures and oracle list, R15). `--trim` and
   `--disallow-code-generation-from-strings`, which S2 also shows, are out of scope: the pinned Bun
   lists neither and neither changes its output (E50; FR-035, Assumptions).
4. File mode follows P1 and P5: its bundle is `<name>.js`, not `<name>/<entry stem>.js` (P1 L459,
   P5 `defs.bzl` L65, P6 L81, P7 L126); directory mode comes from `output_dir`, `entry_points` or
   `splitting`, as their macros decide (P1 L447, P5 L52), with P1's pair `entry_point` and
   `entry_points` and its errors for both or neither (P1 `helpers.bzl` L55–L58); the analysis errors
   for several entry points and for `splitting` in file mode are gone, those for naming templates
   and `root` stay, and a target name holding `[` fails in file mode (E49). G2 is rewritten:
   bun.com documents `external` with no condition on `--outdir` and only `linked` with one, the
   pinned Bun contradicts the first (E38, E48), and bun.com documents the `--outdir` route for one
   entry point (S1), which E49 shows writing `<name>.js` and `<name>.js.map`. The lead re-decides G2
   for that route, the driver failing for any other file Bun writes in file mode, and D4 is
   withdrawn under it (R5, Part 4). D4's text now says that P1, bazel-contrib's, declares
   `output_css` as P5 does, and that declaring the second file works only with `--outdir`. Bazel
   reports a source file named like a predeclared output, as P1's, but not one named like the file
   the rules declare, and a runfiles tree that takes both keeps the source (E51): a documentation
   duty (R5; dropped in the fourth round, below, no test covering it).
5. rules_go's precedent was overstated (R3, P12, the plan): its builders run their tools in the
   execution root, take a per-action work directory for intermediate files and `-trimpath`, stage
   Go and cgo sources there where a tool needs them in one directory, and let `protoc` write into a
   temporary directory to work around Windows' path length (P10, P12). R3 states what that supports
   and what it does not; running Bun in the private copy is the ruleset's own design (G1).
6. R14 said that every test runs in the named sandbox with the network denied. On macOS the tests
   tagged `requires-network`, the Bazel-in-Bazel ones, run with the network, `block-network` being
   added on Linux only (`.bazelrc` L14; `Spawns.requiresNetwork`, B21); R14 says so.

The self-check across the artifacts that followed: the attribute lists, output names, error tables
and fixture lists of spec.md, data-model.md, the contract and quickstart.md match R5, R6, R7, R10
and R14; the canaries are eight (Part 5); the items that need the user are G2 and G3, and D4 only if
G2's alternative is chosen, listed in Part 4 and in the plan. (Superseded in the fourth round,
below: the plan gate approves the redesigned plan as a whole and calls out G2, G3 and D2 (1).)

Spec changes: a Sources bullet, US1-2, US1-4, US2's introduction, US2-3, US2-4, US2-5, US2-9,
US3-5, a new US4-8, the edge cases on colliding outputs, on naming and root and on CSS and asset
imports in file mode, a new edge case on a source file named like the bundle, FR-002, FR-004,
FR-005, FR-012, FR-013, FR-016, FR-022, FR-031, FR-035, FR-042, SC-004, Key Entities' output set
and the Assumptions. data-model.md, contracts/public-api.md, quickstart.md (Prerequisites, V2–V5,
V7), plan.md and the checklist's notes follow.

#### Fourth round (2026-11-29)

A fourth review round found the defects below; the lead decided each at the review. Each fix was
checked first against the sources (Part 1: S1, S3, S11, S14, B3, B10, P1, P5; feature 006's ID-3)
and the pinned Bun and Bazel (Part 2: E52–E56).

1. File mode's entry naming `<name>.js` held no `[ext]`, while bun.com requires one: "you must
   include `[ext]` explicitly" (S11, for `naming.entry`, `naming.chunk` and `naming.asset`). File
   mode now passes `--entry-naming=<name>.[ext]` (R5). The pinned Bun writes `<name>.js` and, for
   `linked` and `external`, `<name>.js.map` for every extension, `format` and `target`, only the
   `debugId` differing from the earlier template's (E52); a CSS import now makes it write
   `<name>.css` beside them, with exit status 0 (E53). Consequences:
   - (a) `bun_build` gains `output_css` (`bool`, default `False`, file mode only), after P1's and
     P5's `output_css`. They declare the CSS file as an `attr.output` the user names ("If your
     output file is named 'foo.js', you should set this to 'foo.css'") and add it to file mode's
     outputs (P1 L127–L128, L328–L334; P5 `esbuild.bzl` L101–L108, L328–L329); neither macro maps a
     boolean to `"%s.css" % name` at the tags read (P1's passes the attribute through, P5's
     `defs.bzl` does not mention it), and their test and example name the file `<name>.css` for the
     target `<name>` (P1's commit `c5ed4f8`, P5's `examples/css`). The bundle being always
     `<name>.js` here, the boolean declares that one name. With `output_css = True` the target
     declares `<name>.css`, and a target that imports no CSS fails with the driver's missing-output
     error; with `False` a CSS import fails with the driver's file-mode error naming `<name>.css`
     and `output_css`. `output_css` in directory mode fails analysis, the outcome P1 and P5 give
     through their unwritten output (E55), with an English message of the rule's (R5, R6;
     data-model.md; the contract).
   - (b) An HTML import (with `target` `bun` or `node`: `<name>.js`, `<name>.html` and
     `page-<hash>.js`) and an asset import (a hashed file) are caught by the driver's file-mode
     check, its message pointing to directory mode (E53). With `target = "browser"`, Bun's default,
     an HTML import fails with Bun's `No matching export in "<file>" for import "default"` (E53), so
     the `failures` HTML fixture sets `target = "bun"`.
   - (c) That `[ext]` is `js` for the eight entry extensions × formats × targets and `css` for the
     CSS bundle goes beyond bun.com's examples: S1 shows `js` for `./index.tsx` and
     `./nested/entry.ts` only, applies a naming string to "bundles that correspond to entrypoints"
     and says "The names of chunks and copied assets are not affected", and the pinned Bun lists the
     CSS bundle as `(asset)` (E53). It is the reliance D2 (1) covered, approved by the user at the
     analysis gate (2026-11-27) and marked superseded by the redesign. D2 (1) is reinstated for
     exactly this reliance (Part 4), a change in Bun failing the build through the driver's
     missing-output and file-mode checks, pinned by C-FILEMODE's red mode (Part 5), and the user
     sees it at the plan gate as reinstated, previously approved. (Corrected in the fifth round,
     below: only the `js` part was approved; the CSS bundle's name is new and pending.)
   - (d) The statements that file mode relies only on documented forms, or on a token-free template
     that S1 documents, are corrected (R5; Part 4, G2; the plan's Constitution Check and its
     re-check after the third round; data-model.md's output set; the spec's Sources and FR-005), and
     so is R5's statement that S1 says Bun names the CSS bundle with the entry naming template: S1
     does not say it; E53 shows it.
   - (e) `build_failures_test` no longer expects Bun's `Multiple files share the same output path`
     for CSS and HTML imports. The CSS fixture expects the driver's error naming `<name>.css` and
     `output_css`, the HTML fixture (`target = "bun"`) the driver's error naming `<name>.html` and
     `page-<hash>.js` and directory mode, and a new fixture with `output_css = True` and no CSS
     import the missing-output error; the oracle compares file-mode `output_css` targets (the
     `assets` group), and `build_test` checks `output_css` in directory mode (data-model.md,
     Fixtures).
2. FR-004 said "Other files Bun writes are not outputs and are ignored" while file mode fails on
   them. FR-004 now states each mode: directory mode captures every file Bun writes into its
   directory; file mode fails for any file beyond its declared ones, so that no file the bundle
   names is lost, B3 allowing other files without requiring that they be ignored; `bun_compile`
   declares only the executable and ignores what Bun writes beside it, which with the options in
   scope is `<outfile>.map` for a source map and, with `splitting` and a source map, a map per chunk
   (E56, a file neither E22 nor E44 had shown). bun.com names `<outfile>.map` only for
   `--obfuscate`, and `--sourcemap=external`, with `--aot` (S1), both out of scope, and the
   executable runs without these files (E56, C-COMPILE). R5, R10 and G2 cite FR-004 and B3
   accordingly (Part 4).
3. LD-3 and R3 did not say that the isolated install's fallback `node_modules/.bun/node_modules`
   (`install.hoist`, default `true`, S3, S14), through which a store package resolves a dependency
   it never declared, is not laid out, as feature 006 does not lay it out (ID-3). They now do (R3;
   Part 4, LD-3; data-model.md's listed differences): a bundled package's phantom import fails with
   Bun's module-not-found error where the oracle run's install resolves it, and without the fallback
   the pinned Bun fails the same way (E54). The `failures` fixture `phantom`, an entry importing
   feature 003's registry package `phantom-user`, which requires `b` without declaring it, with only
   `phantom-user` in `deps`, covers it, so the documentation states it (the contract). (Corrected in
   the fifth round, below: the 2026-11-27 approval of LD-3 did not cover this extension, which is
   pending at the plan gate.)
4. The documentation duty for a source file named like the bundle (E51) is dropped from the spec's
   edge cases, the contract and R5: no test covers it (constitution II). E51 stays a recorded
   observation.
5. `bun_build`'s `entry_point` is `attr.label(allow_single_file = True)`, as P1's and P5's (P1
   L261–L262; P5 `esbuild.bzl` L44–L45): Bazel fails analysis for a label of several files ("must
   produce a single file", B10, E55), so no `build_test` case of the rule's own is added.
   data-model.md, the contract's error table and R6, whose list of analysis failures claims to be
   complete, now agree, and R6 adds the check of an `env_mode` that is not `inline`, `disable` or
   `<PREFIX>*`, which data-model.md and the contract already named. `bun_compile` keeps
   `bun_binary`'s shape, `allow_files = True` with `_check_entry_point` (R10).
6. The `network-denied` job's `--strategy=CopyFile=local`, `CopyDirectory` and `CopyToDirectory` is
   the lead's technical decision, bazel.build documenting the per-mnemonic `--strategy` (B7), and no
   user item (the second round's item 1, corrected). The plan gate approves the redesigned plan as a
   whole; the items it calls out for the user are exactly G2, G3 and D2 (1), reinstated (Part 4; the
   plan's Summary, Phases, Decisions and "Items for the user at the plan gate"). D4 is part of G2's
   alternative. (Corrected in the fifth round, below: the items are four.)
7. Stale text is marked superseded or corrected: C-MAP's row (Part 5); the audit's item 6 on
   rules_go, the first round's item 1 and the second round's items 1, 9 and 10 (above), and the
   third round's self-check; "the two rounds" of the review in Part 4; E49's map `sources`, which
   its runs wrote one directory deeper than its command states (E52); the plan's re-checks after the
   convention audit and after the review of the redesign, its Decisions and its Phases; the
   checklist's notes of those iterations.

The self-check across the artifacts that followed: `output_css` has the same type, default, mode and
outputs in spec.md (US2, FR-005, the edge cases, Key Entities), data-model.md, the contract and
quickstart.md; the file-mode outputs are `<name>.js`, `<name>.js.map` for `linked` and `external`,
and `<name>.css` with `output_css`, everywhere; the rule-owned `--entry-naming=<name>.[ext]` is the
same in R3, R5, R6, R7, data-model.md, the contract and the plan; the analysis failures of R6,
data-model.md and the contract agree, and so do the driver's file-mode error cases; the `failures`,
`assets` and `mode` fixture lists match R5 and E53; the canaries are eight, C-FILEMODE pinning D2
(1); the items for the user are G2, G3 and D2 (1), listed in Part 4 and in the plan. (Superseded
in the fifth round, below.)

Spec changes: a Sources bullet, US2's introduction, US2-5, US2-9, the edge cases on file-mode
imports, on a source file named like the bundle (removed), on phantom imports (new) and on files
beside a compiled executable, FR-002, FR-004, FR-005, FR-012, FR-042, Key Entities' output set and
the Assumptions. data-model.md, contracts/public-api.md, quickstart.md (Prerequisites, V1, V3, V5),
plan.md and the checklist's notes follow.

#### Fifth round (2026-11-29)

A fifth review round found the defects below; its decisions were taken at the review, and each fix
was checked first against the sources (Part 1: S1 and S3 on the live pages, B3 on the live page, P1,
P5, P13; feature 006's ID-3) and the pinned Bun (Part 2: E57, E58).

1. The plan gate called out three items, and D2 (1) as previously approved as a whole. The analysis
   gate (2026-11-27) approved `[ext]` = `js` for every entry extension, `format` and `target`
   (Part 4, D2; E13); that Bun names a CSS import's bundle by the entry template with `[ext]` =
   `css` is new: bun.com says of a naming string "The names of chunks and copied assets are not
   affected" (S1), and the pinned Bun lists the CSS bundle as `(asset)` (E53). LD-3's extension, a
   bundled package's phantom import failing where the oracle's install resolves it through
   `install.hoist`'s fallback (S3, E54; feature 006's ID-3), was said to be covered by the approval
   of the redesigned plan as a whole, but the 2026-11-27 approval covered only the paths of a
   hoisted lockfile's packages, and spec P3 asks the user's approval for each listed difference.
   The plan gate now calls out exactly four items, G2, G3, D2 (1) in its two parts and LD-3's
   extension, listed identically in Part 4's "Pending at the plan gate", the plan's "Items for the
   user at the plan gate" (and its Summary and Phases) and quickstart.md's Prerequisites; spec
   FR-005 and the edge case on phantom imports refer to them; data-model.md's listed differences
   mark the extension pending; and the plan's statement that everything else recorded is approved,
   superseded, withdrawn or the lead's holds again (R5; Part 4, LD-3, G2, D2; Part 5, C-FILEMODE).
2. rules_esbuild v0.28.0 has `out_dirs` (P5 `esbuild.bzl` L109–L123, documented; L333–L335,
   declared as directories in file mode; L291–L292, failing with `output_dir`), which the earlier
   readings missed. R5, G2 and P5's row said or implied that P5 declares no file beyond
   `output_css`; they now say that P5 offers `out_dirs`, that P1, bazel-contrib's, has neither
   `out_dirs` nor a check for other files, and that neither has a check that fails on an
   undeclared file (their `launcher.js` at the tags read runs `esbuild.build` and writes the
   metafile, nothing more). Not adopted: directory mode already declares every file Bun writes,
   assets among them, and P1, the bazel-contrib reference, has no such attribute; G2 records it as
   a considered alternative, so the user sees it (Part 4; the plan's item 1). (Corrected in the
   final check below: P1 is a package bazel-contrib removed in rules_nodejs 6.0.0 and P5 its
   maintained successor, so P1's lacking the attribute is no reason against it; directory mode is.)
3. Two further departures from P1 are recorded with bazel.build's text as the reason (B3, re-read on
   the live page): no user-named `output` attribute (P1 L324–L327, macro L459–L461; P5
   `esbuild.bzl` L97–L100, `defs.bzl` L65–L67), since "Typically, output attributes are only used
   when a rule needs to create outputs with user-defined names which can't be based on the target
   name"; and outputs declared with `ctx.actions.declare_file` instead of predeclared, so no labels
   `:web.js` or `:web.css`, after "Prefer using non-predeclared outputs and explicitly adding outputs
   to `DefaultInfo.files`", which bazel.build writes of the deprecated `outputs` parameter of `rule`
   (B3 records that context). The first passage is also cited for `output_css` as a boolean (Part
   1's closing paragraph, R5, G2; the plan's Constitution Check and Decisions; the contract).
4. US2-5 said that an HTML or asset import in file mode fails with the rule's error. With
   `target = "browser"`, Bun's default, an HTML import fails with Bun's `No matching export in
   "pkg/page.html" for import "default"`, a `.node` import with `Loading .node files won't work in
   the browser`, and a database with `embed: "true"` with `To use the "sqlite" loader, set target to
   "bun"` for any `target` but `bun`; a `.wasm` import does not need a `target` (E25, E41, E58). The
   rule's error applies with `target` `bun` or `node`, the database with `bun`. US2-5, the edge case
   on file-mode imports, R5 and data-model.md's output set say so, and the `failures` fixtures for
   `.node` and the embedded database in file mode set `target = "bun"` (data-model.md;
   quickstart.md V3). (Extended in the final check below: each import with each `target` value the
   texts name is a `failures` fixture, and the texts name only those values.)
5. That a compiled executable runs without the files Bun writes beside it (`<outfile>.map`, and with
   `splitting` and a source map a map per chunk, E56) had no test of the rule: C-COMPILE runs the
   pinned Bun's executables outside the rules, for `external` and for `splitting` without a map. The
   `compile` fixtures now run the declared executables in `compile:run_test`, which already runs the
   host executables and several option targets (R15): `sourcemap_inline` and `sourcemap_linked`,
   whose shared entry prints the stack of an error thrown in an imported module, print a stack
   naming that module's source file, and the new `splitting_map` (`splitting = True`, `sourcemap =
   "linked"`) prints the dynamically imported value and such a stack; each executable is the only
   output Bazel has of its target, so it runs without the files Bun wrote beside it (E57 shows the
   pinned Bun's executables doing so). Chosen over extending C-COMPILE, because the claim is the
   rule's, that its one declared output suffices, and the canaries pin Bun's forms outside the rules
   (Part 5); `external` stays covered by `hello_map`'s byte equality with the oracle and C-COMPILE's
   run of such an executable alone (E37). R10, R15, the spec's US4-7, FR-004 and edge case,
   data-model.md's `compile` row, quickstart.md V4, the contract and the plan's Constitution Check
   say so.
6. The contract said that a file-mode target "without a map file" is `bun_binary`'s `entry_point`;
   with `output_css = True` it has two files, which `_check_entry_point` (`bun/private/run.bzl`
   L136–L143) rejects. It now says "without a map file or CSS bundle", as its Providers bullet does.
7. This repository's `--nosandbox_default_allow_network` comes from bazel-contrib's
   bazelrc-preset.bzl (`MODULE.bazel` L16; `tools/BUILD.bazel` L2–L4; `tools/preset.bazelrc` L1 and
   L157–L162; the release's `flags.bzl` L330–L338), now source P13. B7 and R14 cite it beside the
   presets of rules_js and rules_ts (P9), and so do the spec's FR-022, the plan and quickstart.md V7.

The self-check across the artifacts that followed: the four items for the user, G2, G3, D2 (1) in
its two parts and LD-3's extension, are the same in Part 4, the plan's Summary, Phases and "Items
for the user at the plan gate", and quickstart.md's Prerequisites, and spec FR-005, the phantom
edge case and data-model.md's listed differences mark the new parts; no live text calls D2 (1)
previously approved as a whole or says that the approval of the plan as a whole covers LD-3's
extension; `out_dirs` appears in P5's row, R5, G2 and the plan's item 1 as not adopted; the
statements that no reference ruleset has the file-mode check now say that neither P1 nor P5 has a
check that fails on an undeclared file; the compile run targets `sourcemap_inline`,
`sourcemap_linked` and `splitting_map` are the same in R10, R15, data-model.md, quickstart.md V4,
the spec and the contract; the `failures` fixtures for `.node` and the embedded database set
`target = "bun"` in data-model.md and quickstart.md V3; the contract's two statements on
`bun_binary`'s `entry_point` agree; the network flag's source is P13 in B7, R14, FR-022, the plan
and quickstart.md V7.

Spec changes: US2-5, US4-7, the edge cases on file-mode imports, phantom imports and files beside a
compiled executable, FR-004, FR-005 and FR-022. data-model.md, contracts/public-api.md,
quickstart.md (Prerequisites, V3, V4, V7), plan.md and the checklist's notes follow.

#### Final check (2026-11-29)

A final check of the artifacts found the four defects below, each of medium severity; each fix was
checked first against the sources (Part 1: P1 and P5, read again with GitHub's API and the raw files
at their tags; B14, B16) and the pinned Bun (Part 2: E58, whose runs were repeated with the pinned
Bun 1.4.4 and gave the same outcomes).

1. P1's status. bazel-contrib removed `@bazel/esbuild`, P1's package, in rules_nodejs 6.0.0
   (`bazel-contrib/rules_nodejs#3640`, "chore(6.0): remove @bazel/esbuild package", listed in
   v6.0.0's release notes); the README on `main` says that 6.0 reduced the scope "as most of the
   code was unmaintained" and recommends aspect-build's rules_js; `packages/esbuild/esbuild.bzl` on
   `main` is 404; 5.8.5 is the last release of the `5.x` branch (P1). rules_esbuild has the "Same
   API as the `@bazel/esbuild` package" and released v0.28.0 on 2026-11-02 (P5): P5 is the
   maintained successor. P1's row records the status; the places that called P1 "the bazel-contrib
   reference" (R5, G2, the fifth round's item 2, the plan's item 1 and its Constitution Check V) no
   longer do, and G2's reason for not adopting `out_dirs` stands on its own: directory mode already
   declares every file Bun writes, assets among them, so `out_dirs` would only add a second way to
   keep an asset, one that needs `asset_naming` in file mode. Every other place resting on P1 still
   holds with P1 read as a removed ruleset at its last release: the rule's shape needs no approval
   under constitution V, P1 staying a bazel-contrib pattern (the constitution asks for no maintained
   release) and every point taken from it being P5's too (Part 1's closing paragraph); the
   departures from P1 and P5 (no `output` attribute, outputs not predeclared, `output_css` as a
   boolean, an unset `sourcemap` staying `none`, the file-mode check) rest on bazel.build's text and
   on Bun, not on P1; D4, only under G2's alternative, departs from the pattern of 5.8.5, which P5
   keeps (Part 4, D4); R1's naming after the tool, R3's note that P1 runs esbuild on the execution
   root's inputs, R5's conflict of a predeclared output with a source file (E51) and the errors for
   both or neither entry attribute (also P5 `helpers.bzl` L39–L41) are facts about 5.8.5 and need no
   change.
2. Constitution II: US2-5, the edge case on file-mode imports, data-model.md's file-mode output set
   and `failures` row and quickstart.md V3 claimed outcomes that no fixture built: an HTML import
   with `target` `browser` or unset failing with Bun's `No matching export in "<file>" for import
   "default"`; HTML and `.node` imports in file mode with `target = "node"` failing with the
   driver's error for a file beyond the declared ones; an embedded database with `target = "node"`
   failing with Bun's `To use the "sqlite" loader, set target to "bun"`. E58 shows each outcome, and
   its repeated runs (entries importing `page.html`, requiring `addon.node` and importing `my.db`
   `with { type: "sqlite", embed: "true" }`, each with `--outdir`, `--entry-naming=app.[ext]` and
   `--target` unset, `browser`, `bun` and `node`) gave the same: HTML unset and `browser` exit
   status 1 with that error and no file, `node` `app.js`, `app.html` and `page-ch5vcx14.js`;
   `.node` with `node` `app.js` and `addon-<hash>.node`; the database with `node` exit status 1
   with that error and no file. The `failures` row gains these five fixtures, all in file mode, and
   puts the existing `.node` and embedded-database fixtures with `target = "browser"` in file mode
   too, so each claimed import and `target` value is a fixture of the mode the claim names. Two
   claims are narrowed to the fixtures: a database with `embed: "true"` fails with Bun's error with
   `target` `browser` or `node` (the earlier "any `target` but `bun`" included an unset `target`,
   which no fixture builds, though E58 shows it), and a `.node` import does with `target =
   "browser"` (R5; data-model.md's output set; the spec).
3. The SHA-256 values recorded in the fifth round for the two `launcher.js` files were wrong.
   Computed again from the copies read at the tags and from the raw files fetched again, which are
   identical: rules_nodejs 5.8.5 `packages/esbuild/launcher.js`
   `d137f06fbed05c6d5f6422f95e122ca57dc19317c406f806008fc323b52ffe22`, rules_esbuild v0.28.0
   `esbuild/private/launcher.js` `7fbb60b7c5ceae55a6680078a6b2b116900d60f58a037b16d21d9a07b51fca8a`
   (P1's and P5's rows). The values recorded for P1's `esbuild.bzl` and P5's `esbuild.bzl` and
   `defs.bzl` match.
4. FR-018's "Changing a declared value that the mode (`env_mode`) selects MUST change the action's
   cache key" had no test. `build_test` gains a case beside US2-7's: two directory-mode `env`
   targets with `env_mode = "PUBLIC_*"` that differ only in the value of `PUBLIC_URL`, whose
   requests' `arguments`, read from their write actions' `content` (B14, B16), differ in exactly
   `--define=process.env.PUBLIC_URL=<JSON>`; the request is an input of the action (data-model.md,
   Build request), so the action's cache key changes. R8 now says that only the values the mode
   selects enter the request (B14, B16, R8, R15; data-model.md's `env` row; spec US3-1;
   quickstart.md V6).

The self-check across the artifacts that followed: no live text calls P1 the bazel-contrib
reference or rests the rejection of `out_dirs` on P1; P1's row, P5's row, Part 1's closing
paragraph, R5, G2, D4 and the plan's Technical Context, Constitution Check V and item 1 agree on
P1's status; each file-mode import outcome that US2-5, the edge case, R5, data-model.md (output set,
`failures`) and quickstart.md V3 state names only `target` values a `failures` fixture builds;
FR-018's case is the same in B14, B16, R8, R15, data-model.md, the spec, quickstart.md V6 and the
plan. The four items for the user at the plan gate are unchanged: G2's decision and route are the
same, and its evidence now gives the rejection of `out_dirs` the directory-mode reason alone and
records P1 as a removed ruleset with P5 its maintained successor; G3, D2 (1) in its two parts and
LD-3's extension, and their evidence, are unchanged.

Spec changes: US2-5, US3-1 and the edge case on file-mode imports. data-model.md, quickstart.md
(V3, V6), plan.md and the checklist's notes follow.

#### Twelfth analysis (2026-11-29)

The analysis of the `tasks.md` generated after the plan gate found the defects below; each fix was
checked first against the code it cites (`BUILD.bazel` L5, `.bazelrc` L9, `stale_link`'s
`MODULE.bazel`) and, where it rests on Bun, against the pinned Bun 1.4.4 (E59–E62, Part 2). Task
IDs here are those of that `tasks.md`; none was added or renumbered.

1. H1. T024 expected `root = "../../../.."` from `bun/tests/build/cases`, a package of four
   segments, to fail as past the workspace root, while four `..` reach the workspace root, which R7
   accepts. The failing case now has five segments, and four are an accepted case. E59 shows that
   `--root=` with an empty value is Bun's default root, not the working directory, so the request
   holds `--root=.` for the workspace root (R7, data-model.md's `root` row, T024, T029), not the
   `--root=` with an empty mirror path the analysis suggested.
2. H2. The contract's documentation obligations named, for both rules, claims whose tests built
   only `bun_build` targets: declared `bunfig.toml` and `.env` taking no effect, declared
   `tsconfig.json` and `package.json` taking effect, and a bundled package's phantom import
   failing. `bun_compile` gains its own tests (E60): `cli:declared_config` in `build_hermetic`
   (T064), `tsconfig_declared` and `package_json_declared` compared with the oracle and with the
   oracle run without the declared file (T059, T061), and `cli:phantom` in a package `cli/` of
   `build_failures` (T064), each red with the load error naming `bun_compile` before the rule
   exists. The contract names the test for each rule, and T075 writes a claim into a rule's `doc`
   only where a test of that rule covers it (R10, R15).
3. M1. FR-016 asked that a root which would place an output outside the output directory fail
   analysis, and nothing checked or tested a root inside the workspace that is not an ancestor of
   every entry. E59: no root makes Bun write outside `--outdir`; such a root gives `_.._` segments
   inside it, and a root above the workspace root would put the names of `S`'s directories into
   the outputs' paths. So the rule adds no ancestor check (the decision taken for the case that Bun
   keeps every output inside the directory), FR-016 states which roots fail and that this one is
   accepted, and the `multi` fixture `multi_root_sibling` (T020) is compared with the oracle and
   asserted to hold both bundles (T021), red before the rule exists (R7; data-model.md; the
   contract's error table; T029).
4. M2. `output_css` and the file-mode check are built in US1 (T029, T030), but their integration
   fixtures came only in US2, where their one red would have been the unknown-attribute load error
   of other targets in the same package. `css_file` moves to T020, and `css_no_output_css`,
   `png_file`, `wasm_file` and `output_css_no_css` to T028, with `html_unset`, which sets no US2
   attribute either; each is red with the load error naming `bun_build` before T029.
5. M3. `public_path` was tested only with a linked map. T040's `templates` target sets it, and
   T043 asserts that the entry bundle names the PNG `https://cdn.example/a/logo-<hash>.png` and its
   chunks with the same prefix (E16, E61).
6. L1. C-FILEMODE's CSS loop covers `sourcemap` unset and each of its four values (E62; T011,
   Part 5).
7. L2–L8. T061 derives the host platform from `process.arch`, as T018 does; T049 checks gazelle's
   output for `probe.bzl`, whose `bzl_library` would load `@bazel_lib`, which the inner workspace
   does not declare, and excludes it if so; the plan's Project Structure lists
   `bun/tests/build/cases/`; US2-5 refers to the edge case on file-mode imports for each import's
   outcome instead of repeating it; the spec's Status says that the plan is approved, FR-001 and
   FR-030 no longer call the rule names working names (R1 settles them), FR-012 refers to G2
   (Part 4), which keeps its history, and FR-042 drops the clause on G2's alternative; Part 4's and
   Part 6's notes on task IDs say which `tasks.md` they mean; `oracleRun` checks the ancestors of
   its directory as T050 checks its marker (T009).

Spec changes: Status, FR-001, FR-012, FR-016, FR-030, FR-042, US2-5, and the edge cases on naming
and root and on phantom imports. data-model.md, contracts/public-api.md, quickstart.md, plan.md,
tasks.md and the checklist's notes follow.

#### Thirteenth analysis (2026-11-29)

The thirteenth analysis of `tasks.md` found the defects below; each fix was checked first against
the artifacts and, where it rests on Bun, against bun.com (S1, S2, S15, re-read), Bun's source at
the pinned tag (SRC4) and the pinned Bun 1.4.4 (E63, Part 2). Task IDs here are those of the current
`tasks.md`; none was added or renumbered.

1. K1. The twelfth analysis had `bun_build` accept a `root` that is not an ancestor of every entry
   point, Bun writing those entries' outputs under `_.._` segments inside `--outdir` (E59), a form
   bun.com does not document: re-read on bun.com/docs/bundler (S1), the root is "The root directory
   of the project", by default "the first common ancestor of all entrypoint files", the CLI table's
   `--root` is "Root directory used when bundling multiple entry points", and no text places an
   entry outside the root. The decision (the lead's, under constitution V's "undocumented behavior
   MUST NOT be relied on"): the rule does not rely on the placement, so no D5 is proposed. A `root`
   that is not an ancestor of every entry's mirror path fails analysis naming `root`, the root and
   the first entry outside it (FR-016, the edge case on the root, US2-9; R7; data-model.md's `root`
   row; the contract's error table and documentation obligations; T024's red cases, a sibling and a
   root below the entry's directory; T029's check). `multi_root_sibling` and its assertion are gone
   (T020, T021, R15, quickstart V1, data-model.md's `multi` row). Plan row V keeps three
   undocumented forms, D1, D2 (1) and D2 (3), and says why the `_.._` placement is not one (Part 4).
   With every entry under the root, Bun's `ENOENT` and `ENOTDIR` root errors cannot occur (R7). A
   chunk or asset whose template holds `[dir]` and whose source lies outside the root still gets
   `_.._` segments (E59); R7 records that the rule predicts no such name, no fixture has one and the
   documentation claims nothing about it. C-SYMLINK pins that Bun follows a linked entry, the reason
   R3 copies regular files, which still holds; its `_.._` path is no rule behavior, so T012 and Part
   5 assert only that the bundle is not where the link's path puts it and that its comments name the
   link target.
2. I1. T062 expected `/$bunfs/root/` on every OS. bun.com documents only that prefix (S2, re-read;
   S15: no page holds `~BUN` or `B:/`). Bun's source at the pinned tag gives `B:/~BUN/root/` for a
   Windows compile target (SRC4), and E63 shows the pinned `bun.exe` writing it into a Windows
   executable (`var logo_default = "B:/~BUN/root/logo.png";`, the module name
   `B:/~BUN/root/app.exe`). `run.test.ts` chooses the prefix per OS, `B:/~BUN/root/` on Windows,
   which the first Windows CI run confirms (T062, T079; data-model.md's `compile` row; quickstart
   V4; R15). The prefix is only a test's expected output, not a rule behavior, so it is no
   constitution V item.
3. I2. T065's compile-mode cases called `checkOutputsWritten` and `checkAbsolutePaths`, which T030
   and T055 implement for any file, so they could not be red before T068. They now call
   `finishCompile(request, S, platform)`, which only T068 exports, and assert its outcome (the
   missing executable, the executable copied alone, the private path in `/`, single-`\` and
   doubled-`\` form); the red is the missing export (T065, T068, the conventions, "Within Each User
   Story").
4. C1. FR-030 requires FR-003 of `bun_compile`, and only `cli:phantom` tested it. T064 adds the five
   FR-003 cases (undeclared sibling, `../` import, workspace-root file, source-tree `node_modules`,
   undeclared hub package) as `bun_compile` targets in `build_failures`' `cli/`, each built
   sandboxed and with `--spawn_strategy=local`, red with the load error naming `bun_compile`
   (data-model.md's `failures` row, quickstart V3, R15).
5. C2. FR-008's produced directory in a `bun_library` dep's `data` had no `bun_compile` test. T059
   adds `hello_tree_data` (`deps = [":tree_lib"]`, `tree_lib`'s `data` the directory), compared with
   the oracle by T061; the contract names `oracle_test`'s `dir_input:from_srcs` and
   `dir_input:from_data` and `compile:oracle_test`'s `hello_tree` and `hello_tree_data` for the
   claim, and T075 ties the `bun_compile` claim to them (data-model.md, quickstart V4, R15).
6. A1. T077 required the changed test-support files to change "by additions only", while T006 and
   T050 edit existing lines. It now checks what FR-050 forbids: no existing assertion changes (but
   T023's FR-008 cases), and every edit stays within the task that lists the file.
7. I3. T045's targets set attributes US2 adds and were in `build_failures`' `app/`, whose load error
   before T046 would have turned T028's green checks red. They move to a package `opts/` of their
   own, added to `--deleted_packages` (T045, T028's note, T064, the dependencies, data-model.md's
   `failures` row, R15).
8. U1. T029 now puts a produced directory in `trees` only, never in `files`, and both T029 and
   data-model.md's request table name the same sources: `srcs` and the `deps`' sources and data
   (T067 likewise).
9. U2. T059 gives `srcs` and `deps` for every target (`hello`'s `lazy.ts` and `bundle-esm`, the
   `sourcemap` values of `sourcemap_none`, `_inline` and `_linked`); T070 makes `define_30000` and
   `define_33000` directory-mode targets with the `define` group's two `entry_points`
   (data-model.md's `define, loader` row); T062 names the Windows paths, `<name>.exe` and the map
   `<name>.exe.map` it checks for (E22).
10. A2. SC-004 now says that `requires-network` gives the Bazel-in-Bazel tests the network on macOS,
   while on Linux `.bazelrc`'s `block-network` (L14) takes precedence in the Linux sandbox (R14).
11. D1. FR-005 is the one statement of file mode's outputs, the rule that any other file fails the
   build moving into it; FR-004, FR-012, the Key Entities' output set and US2's introduction refer
   to it.
12. T1. The request's mode value is `file` (data-model.md's request table, T021, T029, the
   conventions).

Spec changes: the sources list, US2's introduction, US2-9, the edge case on the root, FR-004,
FR-005, FR-012, FR-016, the Key Entities' output set and SC-004. data-model.md,
contracts/public-api.md, quickstart.md, plan.md (row V, the decision on `root`, a re-check),
tasks.md and the checklist's notes follow. No item needs the user's approval: K1 removes a reliance
instead of asking for one, and the other findings correct tests and wording.

#### Fourteenth analysis (2026-11-29)

The fourteenth analysis of `tasks.md` found no critical or high defect and the six below; each fix
was checked first against the artifacts and `.github/workflows/ci.yaml` and, where it rests on Bun
or Bazel, against bun.com (S1, re-read), bazel.build (B1, re-read; B24) and the pinned Bun 1.4.4
(E64, Part 2; its SHA-256 checked again). Task IDs here are those of the current `tasks.md`; none
was added or renumbered.

1. C1. FR-005 has `output_css = True` fail analysis in directory mode, which `output_dir`,
   `entry_points` and `splitting` each give; `build_test` covered only the first two. T044, which
   adds `splitting`, adds `entry_point` with `splitting = True` and `output_css = True`, failing
   naming `output_css` (data-model.md's `mode` row, quickstart V3).
2. U1. A Bazel target name may hold `/` (B24: allowed, though bazel.build advises against it for
   rules), and the tasks left open whether file mode's check for other files lists the output
   directory recursively. The decision (the lead's): file mode accepts such a name. E64 shows that
   `--entry-naming=a/b.[ext]` writes `a/b.js` (with `linked` or `external` also `a/b.js.map`, for
   a CSS import `a/b.css`) under `--outdir` and nothing else, an asset staying at the top of
   `--outdir`; bun.com documents a `/` in the entry template as a subdirectory (S1,
   `files/[dir]/[name]-[hash].[ext]`), and `declare_file` places the name relative to the package
   (B1), so no undocumented form is added. Two consequences: the driver's file-mode `{outdir}` is
   `<bin dir>/<package>`, which T030 had given as the bundle's parent, a different directory for
   such a name; and `checkFileModeFiles` lists the output directory recursively, since the CSS
   bundle of a CSS import without `output_css` lands in the name's subdirectory, which a listing of
   the top level misses (FR-005, R5; data-model.md's file mode, request table and check order; the
   contract's outputs; T030). T025 adds the red case of `web/app` with an extra `web/app.css`, and
   T020 the fixture `mode:nested/file`, which T021 compares with the oracle, so that the rule's
   `{outdir}` for such a name is tested end to end (quickstart V1, V3). E64 also shows that Bun
   writes the `sources` of a map below `--outdir` (the `/` name's, or directory mode's under
   `[dir]`) relative to `--outdir`, not to the map's directory; the rule passes them on as the
   oracle run writes them (FR-006), and the documentation claims nothing about resolving them. E59's
   row called such a map's `sources` relative to the map; it is corrected.
3. U2. After T057 the `network-denied` Linux legs run all of `//...` under `linux-sandbox`, and
   `.bazelrc`'s `block-network` (L14) takes effect in CI for the first time; only this host's run
   (E46) showed the existing tests passing so. T079 now stops for the user's decision when a test of
   features 001–007 fails there, changes neither that test, its feature's code nor the job, and
   does not start T080 until the user decides.
4. I1. The plan's lists of sources and experiments (Technical Context, Project Structure) name S15,
   SRC4, B24 and E59–E64.
5. I2. `conclusion` needs `mod-compare`, `coverage`, `windows-disk-cache` and `prek` besides the
   jobs the lists named (its `needs` in `.github/workflows/ci.yaml`); the plan's Testing line,
   US5's Independent Test, T079 and quickstart V10 name them.
6. I3. T053's first run, recorded green, also holds SC-003's disk-cache rebuild check, which no
   exception named. FR-040's exception (1) and R15 name it beside the two-output-base build: the
   rebuild hits the disk cache as soon as US1's action exists, which carries no
   `execution_requirements` (R14) and is keyed by its inputs and the request that analysis writes,
   so it too first runs with US2's attributes and has no red state (T053).

Spec changes: FR-005, FR-040 and the sources list. data-model.md, contracts/public-api.md,
quickstart.md, plan.md (Technical Context, Project Structure, a re-check), tasks.md and the
checklist's notes follow. No item needs the user's approval: U1 adds no undocumented form, the forms
relied on staying D1, D2 (1) and D2 (3), and the other findings correct tests and wording.

#### Fifteenth analysis (2026-11-29)

The fifteenth analysis of `tasks.md` found one critical, one high, two medium and three low
defects. Each fix below was checked first against the repository (`bun/private/run.bzl` L155–L174
and L609–L658, `bun/private/npm_package.bzl` L42–L56, `bun/private/check_integrity.js`, the
conformance test's `@npm_fixture_results//:graphs.json`, `.github/workflows/ci.yaml`, bazel-lib's
`copy_file.bzl` and `copy_common.bzl` in this host's output base), bazel.build (B2 and B7
re-read, B25, B26), GitHub's documentation and setup-bazel's (GH2, GH3) and the pinned Bun 1.4.4
(E65, Part 2). Task IDs here are those of the current `tasks.md`; none was added or renumbered.

1. C1 (constitution V): resolved on 2026-11-30. V's second paragraph excepted from "undocumented
   behavior MUST NOT be relied on" only a field of an upstream file format, while the three forms
   the rules rely on, D1, D2 (1) and D2 (3), are forms of Bun's command-line behavior and output
   (Part 4). The constitution was amended to 2.4.0 on 2026-11-30 with the user's approval: V's
   exception now covers such a form under the same conditions and names the three as its first
   approvals (Part 4). The rules, their canaries and the tasks do not change.
2. H1. CI disk was not budgeted. E65 measures the seven pinned binaries at 89–115 MB (717 MB
   together) and `hello` compiled for the seven targets at 725 MB, 109 MB for `bun-linux-x64`.
   `bun_test` copies each file of its `data` with bazel-lib's `copy_file_action`, coreutils' `cp`
   with no hard link (`run.bzl` L172), and puts the originals in its runfiles as well (L658), so
   `compile:oracle_test`'s `data` of 38 executables and the seven pinned binaries meant a 4.8 GB
   copy, and its oracle runs up to 4.1 GB more. The analysis's job list is corrected: `coverage`
   builds one test and `windows-disk-cache` only `//bun/tests/npm/...`, so neither builds these
   targets; `compile:run_test` runs twelve executables, which T062 now names, not about twenty.
   The design: (a) the test-only rules `compile_for_platforms` and `sha256_digests` write the
   SHA-256 of each executable with one shell-free action, the execution toolchain's Bun running
   `sha256.js` with `Args`, as `npm_replacement_check` runs `check_integrity.js` (constitution
   III, VI). The action carries no execution requirements and its output is a function of the
   executable's bytes (E65: equal digests from two directories and runs), so it is cached by its
   inputs as any action (B26). `compile:oracle_test` takes the digests, not the executables,
   computes the oracle executable's digest with the same function and deletes each oracle run once
   compared, as feature 006's conformance test compares the oracle's install with a summary of the
   ruleset's side (`graphs.json`) rather than the ruleset's trees. A SHA-256 match stands for byte
   equality; a mismatch names both digests instead of the first differing byte, as FR-041 now
   says. (b) `compile:run_test`'s `data` is exactly the twelve executables it runs. (c) The
   canaries' `runAlone` moves an executable instead of copying it and removes it after the run;
   C-COMPILE and T064's red records delete each executable once checked. (d) The `compile`
   fixtures carry `tags = ["no-cache"]`, which bazel.build propagates to their actions and which
   keeps them out of the disk cache only (B2, B7): `--disk_cache` stores each distinct output
   once more on the runner's disk (B26), and setup-bazel stores that cache in GitHub's Actions
   cache, 10 GB per repository (GH3), which three OS caches holding 3.8–5.0 GB of executables each
   would exceed; each executable rebuilds in about 0.3 seconds (E65). The estimate for the Linux
   root `test` job is 23.5 GB added before and 10.7 GB after, about 13 GB with the existing suite
   against the 14 GB GitHub documents (GH2); plan.md's Performance Goals give the table and the
   other jobs. The margin is about 1 GB, so T079 stops and reports a job that runs out of disk
   (T010, T018, T059–T062, T064, T068, T079, the conventions; data-model.md's `compile` row;
   quickstart V4; R15; spec FR-041, US4's Independent Test and SC-003).
3. M1. T051 needed a Bun run that exits 1 with a file in the cache, while the driver makes its own
   `S` and `bun build` does not install (E12). The run of Bun is now the exported
   `runBun(request, S, platform)`, which takes an `S` its caller has laid out, as
   `finishCompile` does: T051 lays out `S` with a file in `cache/` and an entry with a syntax
   error, for which the pinned Bun exits 1 and leaves the cache's file in place (E65), and expects
   the cache error first, then Bun's diagnostic, then the "bun build failed" line. Its red is the
   missing cache check, which T056 adds inside `runBun` (the conventions, T030, T051, T055, T056,
   T068; data-model.md's check order).
4. M2. The workspace root as `root`, passed as `--root=.`, the boundary value the documentation
   names, was only checked in the request by `build_test`. The `multi` fixture
   `multi_root_workspace` (`root = "../../../../.."` from `bun/tests/build/fixtures/multi`) is
   built and compared with the oracle; E65 shows the pinned Bun writing both entries under their
   workspace paths in `--outdir` (T020, T021; data-model.md's `multi` row; quickstart V1; R7; the
   contract's documentation obligations).
5. L1. T030 passed Bun's output through, while T056 and data-model.md's check order put the cache
   check before it. T030 now captures Bun's stdout and stderr and writes them after the checks,
   before a failed check's error or after the copy, so T056 adds its check without reworking T030.
6. L2. `c_filemode_test` runs 576 builds under the default `medium` size, 300 seconds; T010 makes
   it `large`, 900 seconds (B25).
7. L3. Parts 4 and 5 cite canaries, tests and files instead of the earlier `tasks.md`'s IDs, which
   pointed at other tasks in the current one (C-CONFIG, C-NAMES, C-COMPILE and C-AQUERY by name,
   the tests `build_failures_test` and `build_hermetic_test`, the documentation by its file);
   Part 4's note on task IDs says so.
8. X1, found while checking M1. The driver's line of T028 and T030 said that the paths Bun prints
   "are relative to the workspace root". E65 shows the pinned Bun naming a diagnostic's file by its
   absolute path inside the private copy, as data-model.md's check order and the contract's error
   table already describe it (`S/root` standing for the workspace root). The line now reads
   `<label>: bun build failed; Bun ran in a private copy of the declared files, so the paths it
   prints lie under that copy's root, which stands for the workspace root` (T028, T030).

Spec changes: FR-041, US4's Independent Test and SC-003. plan.md (Performance Goals, Technical
Context, Project Structure, a re-check), data-model.md, quickstart.md, contracts/public-api.md,
tasks.md and the checklist's notes follow. No item but C1 needs the user's approval: the digests,
the deletions and the `no-cache` tag are test design, and the other findings correct tasks and
wording.

### Compile test redesign (disk) (2026-11-30)

The fifteenth analysis's CI disk budget (finding H1) left this feature about 10.7 GB on the Linux
root `test` job, because each `bun_compile` fixture embedded the whole Bun runtime, about 100 MB
(E65), once per option value: 26 host fixtures, `hello` and `hello_map` for the seven platforms,
twelve copies in `compile:run_test` and 38 oracle executables. The user found this unacceptable
(2026-11-30). The redesign below compiles as few executables as the requirements allow; the rules,
their reliances and the listed differences do not change. Each principle was checked first against
bazel.build (B14, B16, B26, B27) and the repository's own tests.

1. Option forwarding is shown without building an executable. What the rule does with a
   `bun_compile` attribute is decided at analysis time: the attribute becomes a flag in the build
   request, which `ctx.actions.write` writes from analysis-time strings (R2; data-model.md, Build
   request) and whose `arguments` the driver passes to Bun as they stand, the `{outfile}`
   placeholder replaced (tasks T030, T068). bazel.build calls analysis tests "currently the best
   option for testing the inner workings of rules", documents assertions on "the actions that your rule registers" and on a target analyzed
   with other flags through `config_settings` (B27), and gives a write action's contents as
   `Action.content` (B16); bazel-skylib's `analysistest` is the framework (B14). The repository
   already reads a write action's JSON so (`bun/tests/run_test.bzl`, `_launch_config`), analyzes
   for each pinned platform through `config_settings` (`bun/tests/target_toolchain_test.bzl`), and
   `build_test` reads `bun_build`'s requests (US2-7, FR-018). `build_test` therefore gains a
   `manual` case target per value of each `bun_compile` attribute and an analysis per platform
   (R15, Request content; tasks T063), about twenty analyses and no executable; `manual` keeps
   `bazel test //...` from building them, as `bun/tests/run_test.bzl`'s targets under test are.

   For a value `v` of a `bun_compile` attribute, the tests together show: (a) the request's
   `arguments` hold exactly `v`'s flag as data-model.md writes it, and nothing for an unset
   attribute (P2), by the request case; (b) the same flag, from the same request builder, which
   `bun_compile` shares with `bun_build` for `srcs`, `deps` and the bundling options (tasks T067),
   through the same driver and private copy, gives `bun_build` the pinned Bun's own bytes for every
   documented value, by `bun_build`'s oracle fixtures (FR-041); (c) the compile path (the driver's
   compile mode, the target toolchain's Bun as `--compile-executable-path`, `--outfile`, the copy of
   the executable alone) gives the pinned Bun's own executable for requests that carry every
   `bun_compile` attribute between them, `hello` for each of the seven platforms and `hello` and
   `hello_off` on the host, by the compile oracle (`hello` setting the three granular minification
   flags since the sixteenth analysis, finding H1, E67); (d) the pinned Bun writes the same
   executable for the same files and arguments in any directory (E19, E50, E65, E66). From (a)–(d),
   the rule's executable for `v` is the oracle's: its arguments are the oracle's, and the path that
   carries them is shown faithful.

   They do not show: (i) byte equality observed for a value only in a combination no fixture
   compiles (`minify_whitespace` alone, the three granular flags being compiled only together, in
   `hello`; `sourcemap = "none"`; `splitting` without a map; the platforms other than the host with
   `hello_off`'s options): it follows from (a)–(d), and would fail only if Bun's `--compile` output
   for that flag depended on something besides the files and arguments, which E44, E50 and E66 did
   not show; (ii) that a flag has its documented effect inside an executable, which is Bun's
   behavior and which the rule does not claim beyond passing the flag (FR-031), except where
   `compile:run_test` runs it; (iii) run-time behavior of `jit_policy`, `autoload_tsconfig` and
   `autoload_package_json`, which bun.com gives no way to observe and which stay documented only as
   flags (FR-031), and of `sourcemap` `external` and `none` through the rule's own executable: the
   pinned Bun writes `external` byte-identical to `linked` (E66), which `hello` runs, and C-COMPILE
   runs Bun's own `external` executable alone (E37); `none` embeds no map, and no run is claimed for
   it.
2. Executables are built and run only for behavior visible at run time and specific to `--compile`,
   two host fixtures setting several attributes each, every printed line depending on one of them
   (E66). `hello`, with the autoload defaults: its arguments and exit code and the runtime running
   alone (US4-1, US4-6), the `.env` value and the bunfig `preload`'s marker (US4-5),
   `process.execArgv` (`exec_argv`, US4-8), the defined value (`define`), `<P>logo.png`
   (`asset_naming`, and the Windows prefix, E63), the Markdown as written (`loader` `.md:text`), the
   database's row from a directory without it (`embed: "true"`, S2, S8), the values of a produced
   directory in `srcs` and of an npm package (FR-008), and the dynamically imported value and a
   stack naming `thrower.ts` (`splitting` with `sourcemap = "linked"`, the chunk embedded and the
   maps Bun writes beside the executable not needed; D2 (3), E56, E57). `hello` also sets
   `minify_whitespace`, `minify_syntax` and `minify_identifiers` (sixteenth analysis, finding H1),
   which print no line of their own: the oracle comparison shows them, and the stack still names
   `thrower.ts` with its function names shortened, through the embedded map (E67). `hello_off`:
   neither the `.env` value nor the marker (`autoload_dotenv` and `autoload_bunfig` off, US4-5), the
   `.json5` object and the HTML of the `.md` and `.markdown` files (default loaders, E43), a stack
   naming `thrower.ts` (`sourcemap = "inline"`, with `minify`), the value of `@lib/util` through the
   declared `tsconfig.json` (FR-021), and a produced directory in a `bun_library` dep's `data`
   (FR-008). Two fixtures are needed because a `.md` file cannot be `text` and the default loader in
   one target, and the autoload settings, fixed in the executable, show their defaults in one and
   each changed value in the other. A failed line names its attribute: `hello`'s `execArgv` line is
   `exec_argv`'s, its asset line `asset_naming`'s, `hello_off`'s first two lines the two autoload
   settings'. bun.com says of every `sourcemap` value only that "The `--sourcemap` argument embeds a
   sourcemap" (S2), and the spec asks that an executable with a source map run alone and name the
   sources (US4-7): `linked` and `inline` are run, `external` is covered as in 1 (iii).
3. Oracle comparison (FR-041): `hello` for the seven platforms (`all_platforms`) and `hello` and
   `hello_off` on the host (`host_digests`), nine digests compared with nine oracle runs, the
   executables `run_test` runs among them; `hello_off`'s oracle runs without its `tsconfig.json`
   (which fails and writes no file) and without its `package.json` (other bytes) show the declared
   files taking effect (FR-021, E66), so the oracle writes ten executables, one at a time (sixteenth
   analysis, finding L1). The oracle runs also check that the empty `BUN_INSTALL_CACHE_DIR` stays
   empty for each target.
4. Cross-compiling (FR-034, US4-2, US4-3): one fixture, `hello`, for each platform, seven
   executables of 725 MB, as many bytes as E65's plain `hello` (the runtime dominates), so the
   fixture that sets the most attributes serves at no cost; `hello_map` is dropped (`external` as
   in 1 (iii)); the Windows one is `hello.exe`.
5. Canaries and Bazel-in-Bazel tests. C-COMPILE builds three executables instead of nine: for
   `bun-windows-x64` (the `.exe` kept, the base executable, the empty cache), so that its `data` is
   the pinned `bun.exe` alone, 115 MB instead of the seven binaries' 717 MB, and, for the host with
   `process.execPath` as C-FLAGS already builds it, `--sourcemap=external` and `--splitting`, each
   run alone. The other five targets are compiled the same way by `compile:oracle_test`'s oracle
   runs (3) and by the rule's `all_platforms` builds, offline in the `network-denied` job (R14).
   C-FLAGS builds one executable for `--compile-exec-argv` instead of three: the second of two
   flags, holding a quoted value with a space, shows the replacement and the splitting at once
   (E66). `build_hermetic`'s `cli/` keeps one target, `compiled`, which declares the root
   `bunfig.toml` and `.env` (`declared_config`'s role) and leaves `cli/`'s own `.env` and
   `bunfig.toml` and the root's `package.json` additions undeclared (the root `tsconfig.json` sets
   only JSX, which `cli.ts` does not use, so `compiled` shows nothing about it; sixteenth analysis,
   finding L4); it is compared with its build in a copy without the undeclared files whose root
   `bunfig.toml` and `.env` are empty. A difference no longer says whether a declared or an
   undeclared file took effect; the red records still show each file's own effect, and they lose the
   two pairs for the root `.env` and `bunfig.toml` as undeclared files, which the declared pair
   replaces (Bun reads both only from its working directory, E31, where the target now declares
   them). `build_reproducible` builds `//cli:compiled` alone, one executable per output base and one
   in the disk cache.
6. Disk measures kept where they still pay: the digests (`compile:oracle_test`'s `data` would
   otherwise copy nine executables, about 1 GB); deleting each oracle and canary executable once
   checked and each red-record pair once compared; `no-cache` on `hello` alone, whose six
   cross-compiled executables no test copies (about 0.6 GB per OS of the Actions cache, GH3), while
   `hello_off`'s bytes reach the disk cache through `run_test`'s copy whatever its tags (B26).
   Nothing is added.

Executables, before and after: host fixtures 26 and 2; cross-compiled 14 and 7; written by the
oracle 38 and 10; copied by `run_test` 12 and 2; pinned binaries copied by `c_compile_test` 7 and 1;
written by C-COMPILE 9 and 3 and by C-FLAGS 3 and 1; `bun_compile` in the Bazel-in-Bazel tests 22
and 13 (red records 12 and 8, `build_hermetic`'s builds 4 and 2, `build_reproducible`'s 6 and 3).
The Linux root `test` job needs about 4.0 GB for this feature instead of 10.7 GB; plan.md's
Performance Goals give each job.

| Removed | Its coverage now |
|---|---|
| `hello_map` (seven platforms) | `sourcemap = "external"`: request case, C-COMPILE's run alone, E66; the seven platforms: `hello` |
| `minify`, `minify_whitespace`, `minify_syntax`, `minify_identifiers` | request cases; `bun_build`'s `minify` oracle fixtures; `minify` in `hello_off`'s oracle comparison; the three granular flags together in `hello` (oracle for the host and the seven platforms, run; sixteenth analysis, finding H1, E67) |
| `define`, `splitting` | request cases; `hello` (oracle, run) |
| `hello_no_dotenv`, `hello_no_bunfig` | request cases; `hello_off` (oracle, run) |
| `hello_tsconfig`, `hello_package_json`, `jit_policy` | request cases; `hello_off`'s oracle comparison |
| `sourcemap_none` | request case; the Windows prefix its stack showed is shown by `hello`'s asset line |
| `sourcemap_inline` | request case; `hello_off` (oracle, run) |
| `sourcemap_linked`, `splitting_map` | request cases; `hello` (oracle, run) |
| `hello_tree`, `hello_tree_data` | `hello` (`srcs`) and `hello_off` (a `bun_library` dep's `data`) |
| `loader_text`, `asset_naming`, `exec_argv`, `sqlite_embed` | request cases; `hello` (oracle, run) |
| `inline_loaders` | `hello_off` (oracle, run) |
| `tsconfig_declared`, `package_json_declared` | `hello_off`'s declared files, the oracle run without each (E66) |
| C-COMPILE's five other targets | `compile:oracle_test`'s oracle runs with the cache check; `all_platforms` |
| C-FLAGS's other two `--compile-exec-argv` executables | its one executable (E66) |
| `cli:declared_config`, with its copy build, two output bases and cache entry | `cli:compiled`, which declares the root `bunfig.toml` and `.env` |

Spec changes: FR-031, FR-041, SC-002, US4's Independent Test and scenarios 5, 7 and 8. plan.md
(Technical Context, Performance Goals, Constitution Check row II and a re-check, decisions),
data-model.md, quickstart.md V4 and V6, contracts/public-api.md, tasks.md (the header, the
conventions, T010, T016, T018, T059–T064, T075, T079) and the checklist's notes follow. No item
needs the user's approval: it is test design, every requirement keeps a test, and no rule behavior,
reliance or listed difference changes. FR-041 and SC-002 now accept, for `bun_compile`, an
attribute value checked in the request instead of a fixture of its own, which the report to the
user names.

### Sixteenth analysis (2026-11-30)

The sixteenth analysis of `tasks.md`, after the compile test redesign, found no critical defect,
one high, one medium and four low. Each fix below was checked first against the artifacts and, for
H1, against the pinned Bun 1.4.4 (E67, Part 2). Task IDs here are those of the current `tasks.md`;
none was added or renumbered.

1. H1. FR-041, US4's Independent Test, plan.md (Performance Goals, Constitution Check row II, the
   compile test redesign's re-check, Decisions), data-model.md, R15 and T059 said that `hello` and
   `hello_off` together set every `bun_compile` attribute, while neither set
   `minify_whitespace`, `minify_syntax` or `minify_identifiers` (the compile test redesign's
   table and its item 1 (i) admitted it), so FR-041's requirement was not met as written. `hello`
   now sets all three to `True`: no executable is added, and its builds for the seven platforms
   carry them too. E67 shows the pinned Bun compiling `hello` so for the seven targets, 725 MB
   together as before, the same SHA-256 from a deeper `--outfile`, `external` and `inline` still
   byte-identical to `linked`, other bytes than without the three flags, and the host executable,
   run alone from a directory holding E66's run files, printing every line E66's did. Its stack
   still names `thrower.ts` through the embedded map, but with its function names shortened
   (`at o (bun/tests/build/fixtures/compile/thrower.ts:2:13)` where E66 printed `at thrower`), so
   T062 checks the file, not the function name. The three flags print no line of their own; the
   oracle comparison shows them. The claims of FR-041, US4's Independent Test, plan.md and
   data-model.md are now true as written; T059, T062, data-model.md's `compile` row, R15 and the
   compile test redesign's items 1 and 2 and its table name the three flags.
2. M1. plan.md's Phases item 6 still read "compile oracle for seven platforms and, on the host,
   every option value", which predates the compile test redesign. It now names `build_test`'s
   request cases, the compile oracle's `hello` and `hello_off` on the host and `hello` for the
   seven platforms, and `compile:run_test`.
3. L1. The compile oracle writes ten executables, not nine: `hello` for the seven platforms,
   `hello` and `hello_off` on the host, and `hello_off` without its `package.json`; without its
   `tsconfig.json` the build fails and writes none (E66). Each is deleted once compared, so the disk
   figure does not change (plan.md's disk table; the compile test redesign's item 3 and its totals).
4. L2. T062 gives the run directory's `tsconfig.json` and `package.json` as `{}`, as E66 and E67
   ran them; `hello_off` loads both at run time (`autoload_tsconfig` and `autoload_package_json`
   `True`).
5. L3. The two compile tests are named by their labels, `compile:run_test` and
   `compile:oracle_test`, everywhere; `compile/run_test` (27 times) and `compile/oracle_test`
   (twice) are gone from spec.md, plan.md, data-model.md, research.md, tasks.md and the contract.
6. L4. T064 and the compile test redesign's item 5 counted the root `tsconfig.json` among the
   undeclared files `//cli:compiled` shows to take no effect. That file sets only JSX and `cli.ts`
   has none, so no red record can show its effect and the claim showed nothing; it is dropped. The
   contract makes no such claim for `bun_compile`.

Spec changes: only the label form of L3; FR-041 and US4's Independent Test are true as written once
`hello` sets the three flags. plan.md (Performance Goals, Phases, a re-check), data-model.md,
tasks.md (the header, T059, T062, T064), research.md (E67, R15, the compile test redesign) and the
contract follow. No item needs the user's approval: three attributes set on an existing fixture are
test design, and the other findings correct wording.

### Seventeenth analysis (2026-11-30)

The seventeenth analysis of `tasks.md` found no critical defect, one high and one low. Each fix
below was checked first: U1 against the pinned Bazel 9.2.0 (E68, Part 2), its source (B28),
bazel.build (B29) and the integration harness (`bun/tests/integration/support/inner.ts`,
`bins.test.ts`, `source_node_modules.test.ts`); A1 against Microsoft's documentation (W1). Task IDs
here are those of the current `tasks.md`; none was added or renumbered.

1. U1. `build_hermetic`'s targets were built twice in one inner Bazel session, with the default
   strategy and then with `--spawn_strategy=local`. `Inner` keeps one output user root and one
   server across its `run` calls, and Bazel's action key does not hold the strategy, so the second
   build was an action-cache hit: E68 (2) shows it with no process and no `BunBuild` spawn, and
   `spawn.proto` says that such spawns "are never reported at all" (B28). SC-005's unsandboxed case,
   and FR-020's and FR-021's, thus had no test on Linux and macOS. `source_node_modules.test.ts` L58
   runs both strategies in one session without this defect only because its tests fail and failed
   actions are not cached; T028's and T064's FR-003 cases, which also fail, are sound for the same
   reason (E68 (8)). Of the ways to make each leg execute, `bazel clean` is the cheapest that works:
   it "resets internal caches" and deletes the output directories (B29), and Bazel 9.2.0 clears the
   action cache, resets its evaluator and deletes only `execroot`, keeping the external repositories
   (B28), in under 0.2 seconds on E68's workspace. A second `--output_base` would start a second
   server and extract the repositories again; `--noremote_accept_cached` concerns remotely cached
   results (B29) and leaves the action-cache hit (E68 (3)); a disk cache would answer the spawn
   after a clean (`disk cache hit`, E68 (7)), and the harness passes none. T050 and T064 now start
   each leg with `Inner.run(["clean"])`, which `bins.test.ts` L225 already runs, read each leg's
   outputs before the next clean, and check in each leg's execution log that a `BunBuild` (T064:
   `BunCompile`) spawn of each target ran, `cacheHit` `false`, its `runner` `local` in the local leg
   and, on Linux and macOS, one of `linux-sandbox`, `processwrapper-sandbox` and `darwin-sandbox` in
   the default leg (B28; the GitHub-hosted Ubuntu runner falls back to `processwrapper-sandbox`,
   E47); on Windows, where this feature claims no sandbox (R14), that runner is printed, not
   checked. The log is parsed with `disk_cache_check.ts`'s `parseStream`, the test reading `runner`
   itself, so that file does not change (T077). The two shell-variable builds keep no clean between
   them. The spawn checks guard the test's own legs, not a rule behavior, so they add no red row;
   E68 (2) shows the check failing without the clean. R15 (Hermeticity) and quickstart.md V6 say the
   same. plan.md's disk budget does not change: a clean deletes a leg's outputs before the next leg
   writes them, so the workspace holds one `compiled` at a time, as the budget's row for
   `build_hermetic`'s inner builds counts; the time added is one more run of the legs' actions, each
   Bun run well under a second (E65, E66).
2. A1. US5-3 and R13 said that Bun's own run with a command line over 32,767 characters fails on
   Windows too, citing nothing. Microsoft documents that limit for `CreateProcessW`'s
   `lpCommandLine`, the terminating null included (W1), the limit and count
   `bun/private/launcher.js` already applies (L46–L48, L68–L70). R13 now quotes it and calls the
   limit the operating system's, which the oracle run meets as the rule's does; US5-3 names it and
   cites R13.

Spec changes: US5-3 names the operating system's limit (A1). tasks.md (T050, T064), research.md (W1,
B28, B29, E68, R13, R15) and quickstart.md (V6) follow; plan.md, data-model.md and the contract do
not change. No item needs the user's approval: running each strategy leg anew is test design, and A1
adds a source.

### Eighteenth analysis (2026-11-30)

The eighteenth analysis of `tasks.md` found no critical or high defect, one medium and five low.
Each fix below was checked first: U1 against the pinned Bun 1.4.4 (E16, Part 2), A1 against T053,
T059 and T064, I3 against T006, T050, T077 and constitution I, the others against the artifacts.
Task IDs here are those of the current `tasks.md`; none was added or renumbered.

1. U1. `bad_target` (`target = "bogus"`) was the one `failures` fixture with no expected message:
   E16 recorded only that the run fails, so T045 could not check US2-9's "fails with Bun's error".
   The pinned Bun, run again offline as E59–E67 were, exits with status 1 before it writes a file
   and prints to stderr exactly `error: Invalid Argument ''`, which names neither the flag nor the
   value: `--target bogus`, `--target=Bun` and `--target=` print the same line, the flag before or
   after the entry point, with `--outdir` or `--outfile` (E16). T045 now expects `Invalid Argument
   ''` and, since that line names no target, the driver's "bun build failed" line with the target's
   label; data-model.md's `failures` row names the message. The rule still leaves `target` to Bun
   (R6): the value is Bun's to validate, and the driver's line names the failing target. The
   follow-up below supersedes this: Bazel checks `target` against its `values`.
2. A1. SC-003's "a rebuild after `bazel clean` with a disk cache runs 0 bundling or compile actions"
   named no targets, while the `compile` fixture `hello` carries `no-cache` (T059; B2, B7), so its
   compile actions run again after a clean in the root module. T053 tests the claim on
   `build_hermetic`'s targets, `//cli:compiled` among them (T064), none of which carries that tag.
   SC-003 now limits the sentence to the hermeticity fixtures and says that `hello` is rebuilt.
3. I1. plan.md's list of upstream sources and its line for `research.md` stopped at B27, E66 and the
   fifteenth analysis. They now name B28, B29, W1, E67 and E68 and the sixteenth to eighteenth
   analyses, and plan.md gains a re-check after the seventeenth and the eighteenth analyses, each
   finding the principles unchanged.
4. I2. The revision log in `tasks.md`'s header ended at the sixteenth analysis though T050 and T064
   cite the seventeenth. It now records the seventeenth (T050, T064) and the eighteenth (T045).
5. I3. FR-050 let test-support files "gain additions", while T077 says that T006's destination
   field and T050's per-run `env` of `Inner.run` "change existing lines, which FR-050 allows". Both
   are optional, their absence keeping the existing behavior (T006: existing projects keep
   `bun/tests/npm/fixtures/<project>/`; T050: merged over the session's environment for that run
   only). FR-050 now allows "additions, including backward-compatible changes to existing lines (an
   optional field or parameter whose absence keeps the existing behavior)", still with no existing
   assertion changing. Constitution I puts these files outside the public API, which "MAY change in
   any release", so FR-050 stays the stricter rule and conflicts with neither.
6. D1. The outcome of each file-mode import was stated in full in the edge case on file-mode
   imports and in data-model.md (the output set's item 4 and the `failures` row), and the files
   Bun writes beside a compiled executable in FR-004, that edge case and data-model.md's `bun_compile`
   output. FR-005 now holds the full statement of each import's outcome by `target` value (the
   driver's error naming `<name>.css` and `output_css`, or each file and directory mode, and the
   imports Bun fails first), which it calls the one statement of file mode, and FR-004 keeps the
   files beside an executable, now citing E22 and E56 for them; US2-5, the two edge cases, the edge
   case on native addons and data-model.md refer to them, data-model.md's `failures` row listing
   the fixtures without their outcomes.

Spec changes: SC-003 (A1), FR-050 (I3), FR-004, FR-005, US2-5 and the edge cases (D1). tasks.md (the
header, T045), plan.md (the sources, the documentation tree, two re-checks), data-model.md (the
`bun_compile` output, the output set's item 4, the `failures` row) and research.md (E16) follow;
quickstart.md and the contract do not change. No item needs the user's approval: U1 records Bun's
message, and the other findings correct wording.

### Eighteenth analysis follow-up (2026-11-30)

The eighteenth analysis's U1 left `target` to Bun, whose message for a bad value, `error: Invalid
Argument ''`, names neither the flag nor the value (E16). The lead decided to follow the bundlers of
rules_nodejs and rules_esbuild (P1, P5), which declare each string attribute with a closed set of
values as `attr.string(values = [...])`. Each change below was checked first: the value lists
against bun.com (S1, re-read) and the pinned Bun 1.4.4 (E16), the API against bazel.build and the
pinned Bazel 9.2.0's source (B30), and Bazel's behavior with the pinned Bazel (E69). Task IDs here
are those of the current `tasks.md`; none was added or renumbered.

1. Attributes. Of the string attributes of `bun_build` and `bun_compile`, four take values that
   bun.com documents as a closed set in S1's CLI table: `target` (`browser`, `bun`, `node`),
   `format` (`esm`, `cjs`, `iife`), `sourcemap` (`linked`, `inline`, `external`, `none`; in both
   rules) and `packages` (`external`, `bundle`). Each is now `attr.string(values = [...])` with
   those values, in S1's order, and `""`, the unset value (P2), as P1 lists `""` for `format`,
   `platform` and `sourcemap` and P5 for `format` and `platform` (R6). The pinned Bun builds with
   each listed value, fails for others with its own message (`Invalid value for --format`, `Invalid
   sourcemap setting`, `Invalid packages setting`, and for `--target` `Invalid Argument ''`), and
   accepts one `format` bun.com does not document, `internal_bake_dev` (E16). The other string
   attributes do not change: `env_mode` takes `<PREFIX>*`, an open set the rule checks (R8); the
   naming templates, `root` and `public_path` are open; `jit_policy` is a number Bun validates
   (E50); `loader` is a `string_dict`, which takes no `values` (B30), so the rule's check of six
   values and Bun's `invalid loader` stay; `bun_compile`'s `--target` is rule-owned, from
   data-model.md's table, whose analysis error already covers any other platform (R10).
2. When Bazel checks. bazel.build says only that "An error is raised if any other value is given"
   (B30). The pinned Bazel raises it when it loads the package, before analysis, with a line naming
   the target, the attribute, the allowed values and the value (`//bad:bad_target: invalid value in
   'target' attribute: has to be one of 'browser', 'bun', 'node', or '' instead of 'bogus'`); the
   whole package is then in error, every target of it failing and a target elsewhere that depends on
   one failing analysis; every branch of a `select()` is checked, a default is not (E69). The
   failure is thus no analysis failure, and no such case can be in `build_test`, whose targets under
   test share the package `bun/tests/build/cases/`: one of them would put that package in error and
   fail every `build_test` case and the root module's `bazel test //...`. The cases stay in
   `build_failures_test`, in packages of the inner workspace that hold only them (R15).
3. Tests and tasks. `bad_target` leaves `opts/` for a new package `values/` of `build_failures`, in
   `--deleted_packages`, beside `bad_format`, `bad_sourcemap` and `bad_packages`, each setting one
   of the four attributes to `"bogus"`; `build_failures_test` expects for each a failed build with
   Bazel's line, the allowed values written from data-model.md, and no "bun build failed" line,
   since no action runs (T045). Before T046 the package fails with the unknown-attribute load error,
   T045's red. T064 adds the package `cli_values/` with the `bun_compile` target `bad_sourcemap`,
   red with the load error naming `bun_compile` until T067, apart from `cli/` and `values/` so that
   its load error turns no other package's checks red. T046 and T067 declare the `values`.

Spec changes: FR-010, FR-012, FR-014 and FR-031 name the values and Bazel's check, US2-9 gives
Bazel's error for these four attributes and Bun's for the other values Bun rejects, and the Sources
list records S1, B30, P1 and P5. research.md (the header, S1, P1, P5, B30, E16, E69, R6, R15 and the
eighteenth analysis's U1), data-model.md (the four `bun_build` rows, `bun_compile`'s `sourcemap`,
the `failures` row), the contract (Errors, documentation obligations), tasks.md (the header, T028,
T045, T046, T064, T067, the dependencies), plan.md (the sources, the documentation tree, a re-check)
and quickstart.md (V3) follow. No item needs the user's approval: `values` is bazel.build's
documented API, used as P1, bazel-contrib's, and P5 use it; the rules rely only on the documented
error, and where and how the pinned Bazel raises it (E69) decides only where the test cases live and
what they expect.

### Final review (2026-11-30)

The workflow's final reviews of the branch (one Codex review, three Claude reviews) found four
defects, A to D. Task IDs are those of `tasks.md`'s Phase 14.

- **B (code; T085).** Removing `check_no_directory` (R11) let a produced directory through where
  FR-008 accepts none. A directory with a source extension, which `allow_files` admits
  (`bun_build(name = "app.js", output_dir = True)`), as `bun_binary`'s `entry_point` or among
  `bun_test`'s `srcs` or `preload` crashed analysis with Starlark's `key "…" not found in
  dictionary` (`run.bzl`'s lookup of the entry point's, test file's or preload's copy, which
  `_copy_tree` keeps among the directories), and one in `bun_binary`'s `srcs` or a `bun_library`'s
  `srcs` was accepted silently. `build_test`'s `binary_of_directory` passed only because
  `multi_dir` has no extension. Fix: `library.bzl`'s `check_no_source_directory` (`srcs`, `preload`)
  and `check_no_dep_source_directory` (each dep's sources; `bun_binary`, `bun_test`, `bun_build`,
  `bun_compile`) and `_check_entry_point`'s `is_directory` test fail analysis in English, naming
  the attribute, as main's `check_no_directory` failed for any directory among `bun_binary`'s and
  `bun_test`'s files (R11). `bun_library` itself does not check its `srcs`, as on main, so a
  `bun_library` alone keeps its behavior (FR-050); its consumers fail. `build_test`'s
  `_DIRECTORY_FAILURES` (`dir.js`, `dir.test.ts` in `bun/tests/build/cases/`) and
  `compile_deps_directory` cover each place.
- **C (constitution II; T086).** The docs of both rules say "npm packages get the isolated layout,
  also for a lockfile Bun installs hoisted" (LD-3), but every lockfile of the rules' tests had
  `"configVersion": 1`. Feature 006's `bun/tests/npm/fixtures/hoisted/` (`"configVersion": 0`, hub
  `npm_hoisted`, package `b@1.0.0`) now also holds `:bundle` (`bun_build`, `sourcemap = "linked"`)
  and `:compile` (`bun_compile`, `manual`, analyzed only, plan.md's CI disk budget), each with
  `deps = [":node_modules/b"]`, beside the lockfile, which is an ancestor of the entry point as
  FR-003's resolution needs. `hoisted_test` checks that `:bundle`'s source map names
  `bun/tests/npm/fixtures/hoisted/node_modules/.bun/b@1.0.0/node_modules/b/index.js` and that the
  bundle works; `build_test`'s `hoisted_bundle` and `hoisted_compile` check each request's store
  entry `…/node_modules/.bun/b@1.0.0/node_modules/b`, its link `…/node_modules/b`, and no tree at
  `…/node_modules/b`. The behavior predates the tests, so their red was recorded against the rule
  with `_inputs` changed, uncommitted, to lay the package out hoisted (`<lockfile
  dir>/node_modules/b`, no link).
- **D (FR-051; T087).** Eight attribute docs said only "Bun's own default applies" or "Bun's own
  template applies", where FR-051 asks for Bun's default. Checked on 2026-11-30 against S1's CLI
  table (the Markdown form, its `ParamField` `default` values) and the pinned Bun's `bun build
  --help`: `--target` `browser` (S1; the `target` section adds that an entry point with a Bun
  shebang makes the default `bun`, and the `format` section that `cjs` makes it `node`; `--help`
  gives none), `--format` `esm` (S1; `--help`: "Defaults to "esm", or "cjs" with --bytecode",
  `--bytecode` being out of scope), `--sourcemap` `none` (S1; `--help` gives none), `--packages`
  `bundle` (both), `--entry-naming` `[dir]/[name].[ext]`, `--chunk-naming` and `--asset-naming`
  `[name]-[hash].[ext]` (both; S2 for `--asset-naming` with `--compile`), `--env` `disable` (both).
  `jit_policy`'s doc also gains the default S2 gives, `1`, without a claim about its effect (FR-031).
  The docs state each as bun.com's; the rule's part, passing no flag when the attribute is unset, is
  what `build_test`'s request cases check. No behavior changes, so no test is added or recorded red.
- **A (Codex, high; T088, done 2026-12-01).** An absolute import in a declared source bundles an undeclared
  host file: the private copy changes where relative paths and bare specifiers resolve, not what
  Bun may read (E71). The documented way to see what Bun read is the metafile, whose input paths'
  base bun.com does not document; relying on it is gate item G4 (Part 4), proposed with its design,
  tests and remaining limits and not implemented, as constitution V requires. Until then the docs of
  `bun_build` and `bun_compile` state the limit instead of the claim that undeclared files leave the
  executable unchanged without exception. The user approved G4 on 2026-12-01 (Part 4); T088
  implemented it as proposed: the driver passes `--metafile=<S>/meta.json` and fails a build whose
  Bun read a file outside `S/root`, C-METAFILE pins the form, `driver_test` and
  `build_failures_test` cover the check, and the docs state it with its two limits.

### Re-run final review (2026-12-02)

The workflow's final reviews, run again after T088 (one Codex review, one Claude review), found
three defects. Task IDs are those of `tasks.md`'s Phase 15.

- **Codex, high (code; T089).** Bun reads the file a `tsconfig.json` `extends` without listing it
  among the metafile's inputs (E71), so a declared `tsconfig.json` whose `extends` names a file
  outside the private copy still changed the outputs while the build passed, and changing that file
  would not invalidate the action. The probes of E73 show how the pinned Bun reads the field: a
  string value joined to the configuration file's directory as a path, whatever its form, without
  `.json` added or a package resolved, an array ignored, through chains, in `jsconfig.json` and in
  a package's own `tsconfig.json` under `node_modules`; bun.com documents none of it (S6).
  TypeScript documents the field (TS1, TS2). Fix: before Bun runs, `checkConfigs` reads every
  `tsconfig.json` and `jsconfig.json` under `S/root` with `Bun.JSONC.parse` (S16; one it cannot
  parse is left to Bun) and follows each `extends` value (a string, or each string of an array)
  through the files it names inside `S/root`, each once; a value fails the build, naming the
  target, the configuration file and the value, when it names a file outside `S/root` as Bun joins
  it, with `.json` added, or, for a value neither relative nor absolute, as the package
  `Bun.resolveSync` finds from the file's directory (S17; an unresolved one does not fail). The
  check takes every reading, so it relies on no undocumented form (constitution V). Tests:
  `driver_test`'s `checkConfigs`, `extendsTargets` (with `win32`) and `main` cases and
  `build_failures_test`'s `abs_tsconfig` for `bun_build` and `bun_compile`, each recorded red
  first. G4's first unchecked read is now covered (Part 4); the tree-shaken `import()` stays
  documented as not checked.
- **Claude (build; T090).** `bzl_library(name = "build")` in `bun/private/BUILD.bazel` did not list
  `:run`, which `build.bzl` loads, where bazel-skylib documents `deps` as the libraries the
  sources require (B32). Fix: `:run` added; `//bun/tests/build:build_bzl_library_test` builds a
  `starlark_doc_extract` of `build.bzl` with `//bun/private:build` as its `deps` (B31), which
  failed with `missing bzl_library targets for Starlark module(s) //bun/private:run.bzl` before the
  fix (`build.bzl` is exported to `//bun/tests` for it). The other `bzl_library` targets of
  `bun/private` and `bun` were compared with their files' `load` statements: only
  `//bun/private:lockfile` lacks one, `:bun_install_types`, and `lockfile.bzl` is not a file of
  this feature, so it is reported, not fixed (`npm_repositories.bzl`'s `{bzl}` and `{run_bzl}` are
  `load` lines of the text it generates, not its own).
- **Claude (spec; T091).** `spec.md`'s status still read "Planned (the plan gate approved the plan
  on 2026-11-29)". The specs of features 001 to 007, each finished, keep the template's `Draft`
  (`.specify/templates/spec-template.md`), so it now reads `Draft`.

### CI run 46674187728 (2026-12-02)

The CI run of `be58e0c` (T088), the first since T085. Task IDs are those of `tasks.md`'s Phase 16.

- **driver_test on Windows (test; T092).** The four Windows jobs of the root module failed only
  `driver_test`'s case "checkInputs > names every input outside S/root: under S beside root, and
  an absolute key": it laid out `S/root` in the host's temporary directory (`D:\…` on Windows) but
  passed the platform `linux`, so `path.posix` resolved the Windows root as a relative path. The
  driver is not at fault. Fix: the case passes `process.platform` and expects each key resolved
  against the root; the `win32` case, on a Windows root written as text, stays. Reading T089's
  `checkConfigs` cases for the same fault found another: their layout wrote the directory beside
  the root into JSON unescaped, which on Windows is no JSON (`Bun.JSONC.parse` throws `JSONC Parse
  error: Syntax Error` on `{"extends":"D:\_bazel\…\outside/base.json"}` with the pinned Bun), so the
  driver would skip the file and four cases would fail; the layout now writes that path with `/`.
- **Confirmations.** Every other job passed: `test` on `ubuntu-latest` and `macos-latest`,
  `network-denied` on both, `manifest-only`, `coverage`, `windows-disk-cache`, `prek` and every
  `e2e/smoke` job. The Windows root jobs ran every other test of the module, so C-METAFILE and
  `build_failures_test`'s T088 cases (`local`) passed on Windows on x86_64 as on macOS: the pinned
  Bun writes the metafile's `inputs` keys with `/` separators and `..` segments there too. The logs
  hold no case lines (`--test_output=errors`), so whether `network-denied`'s Linux leg ran the
  `linux-sandbox` cases or skipped them is not shown. T089 to T091 came after this run.

### Third re-run of the final review (2026-12-02)

The workflow's final reviews, run a third time after T092 (one Codex review, one Claude review),
found two defects. Task IDs are those of `tasks.md`'s Phase 17.

- **Codex, medium (code; T093).** A `bun_binary` or `bun_test` with an npm dependency and, in its
  data, a directory a rule produced that holds `node_modules/` failed before its program ran:
  `declaredSet` admits the directory's files through its prefix (R11), but `staleLink` walked
  into the directory and took each entry of its `node_modules/` for a link an earlier build left
  behind, its message recommending `bazel clean`, which cannot help. R11 said the check did not see
  such directories. Fix: `staleLink` takes each of `config.data_directories` for declared, does
  not walk into it, and takes the directories under a `node_modules/` that hold one for holders, as
  it does for a declared copy; the `node_modules/` directories outside declared trees are checked as
  before. Test: `//bun/tests/build:data_npm_test`, a `bun_test` with `bundle-esm` in `deps` and, in
  `data`, `//bun/tests/build/fixtures/data_npm:npm_dir`, a `bun_build` whose directory holds
  `node_modules/embedded/entry.js`, and the `bun_binary` `:main`, which imports both; recorded red
  first. `stale_link_test` still rejects a stale link, and a copy of a data directory that an
  earlier build declared and the target no longer does is still rejected (tdd-log, T093).
- **Claude (docs; T094).** A declared source can import a macro (`with { type: "macro" }`), which
  Bun runs while it bundles; Bun lists neither the macro's module nor what it reads among the
  metafile's inputs, so a macro can bring any file it can reach, or a value of the machine, into
  the outputs, which the inputs check (G4) and the absolute-path check (R9) do not see (E74). The
  review named `--no-macros` as a fix. The lead decided against it: macros are a bundler feature
  bun.com documents (S18), the rules run `bun build` as a user would (P3), and code a build runs is
  the sandbox's to confine, as for Bazel's own actions that run a user's code. Fix: the docs of
  both rules state that a macro is not checked and that it must read only declared files and must
  not put a value of the machine that builds into the outputs; spec FR-003, FR-007 and FR-018, the
  contract and data-model name the exception. No behavior changes, so no test: the statement is a
  limit, not a claim of behavior (constitution II), and E74 is its evidence.

### Fourth re-run of the final review (2026-12-02)

The workflow's final reviews, run a fourth time after T094: the Codex review approved, the Claude
review found one minor defect. Task IDs are those of `tasks.md`'s Phase 18.

- **Claude, minor (code and test; T095).** `configFiles`, the `extends` check's scan of
  `S/root` (T089), listed each directory once by its real path, a guard added after T089's gates
  "in case a link were reported as a directory", which no test covered (constitution II). The
  pinned Bun's `readdir` reports a directory link as a link on Linux and macOS (`DT_LNK`) and, by
  its source, on Windows, a junction included (SRC5, SRC6, E75), and the scan descends only into an
  entry `Dirent.isDirectory()` names, so the guard could not be reached on any OS the pinned Bun
  runs on: it is removed. `driver_test` gains two cases with a directory link, a junction on
  Windows (which needs no privilege) and a `dir` symlink elsewhere: one to an ancestor inside the
  private root, where the scan ends, and one to a sibling holding a `tsconfig.json` that extends a
  file outside, named once by its own path. Their red is against `configFiles` changed, uncommitted,
  to take a link for a directory: without the guard the first fails with `ELOOP` and the second
  names the config twice; with it the second still names the config by the link's path.

### Fifth re-run of the final review (2026-12-02)

The workflow's final reviews, run a fifth time after T095 (one Codex review, one Claude review),
found five defects. Task IDs are those of `tasks.md`'s Phase 19.

- **Claude (docs; T096).** `target`'s doc gave `node` as Bun's default with `format = "cjs"`, as
  S1 says; the pinned Bun builds for `browser` there, and with a Bun shebang it builds for `bun`
  whatever `--target` says (E76). Fix: the doc states what the pinned Bun does; S1's entry records
  the difference. The rule passes no `--target` when `target` is unset, as `build_test` checks;
  the doc's statement of Bun's default has E76 as its evidence, as T087's had bun.com and `--help`.
  T101 adds canary C-TARGET (Part 5), which pins both observations, so the doc's statement has a
  test (constitution II).
- **Claude (docs; T097).** The file-mode doc said that HTML, `.node` and embedded-database imports
  fail with the rule's error naming each file; with some `target` values Bun fails first with its
  own error, as FR-005 and `build_failures_test`'s `BUN_FIRST` and `html_unset` cases state. Fix:
  the doc gives the split FR-005 gives.
- **Claude (code; T098).** `_entry_files` took `entry_points` as set by counting labels, so labels
  that give no file (an empty `filegroup`) passed analysis and Bun failed with `Missing
  entrypoints` (E76). Fix: analysis fails in English naming `entry_points` and the labels;
  `build_test`'s `entries_empty`, recorded red first.
- **Claude (code; T099).** `_is_absolute` took any value whose second character is `:` for a
  Windows drive, so `1:[name].[ext]` failed analysis on every platform. Fix: a drive is an ASCII
  letter and `:`, still on every execution platform, since such a value is not portable (R7);
  `build_test`'s `entry_naming_digit_colon` and `compile_asset_naming_colon` (red first),
  `entry_naming_name_colon`, `entry_naming_drive_letter` and `root_drive`.
- **Codex, medium (code; T100).** With an npm dependency and a produced data directory that is
  itself a scope directory under `node_modules/` (`node_modules/@scope`), `staleLink` expanded the
  scope before checking whether it is declared and took `@scope/embedded` for a stale link. Fix: a
  declared entry of a `node_modules/` directory is skipped before a scope is expanded;
  `data_npm_test` gains the fixture `//bun/tests/build/fixtures/data_npm:node_modules/@scope`,
  recorded red first, and `stale_link_test` still rejects a stale link.

### Sixth re-run of the final review (2026-12-02)

The workflow's final reviews, run a sixth time after T101: the Codex review approved, the Claude
review found two defects. Task IDs are those of `tasks.md`'s Phase 20.

- **Claude (test; T102).** `_entry_files` and `_compile_entry` reject a directory a rule produced
  as `bun_build`'s `entry_point` or `entry_points` and `bun_compile`'s `entry_point` (FR-008), and
  no test covered the rejection: `_DIRECTORY_FAILURES` had the entry-point case for `bun_binary`
  only. Fix: `build_test`'s `build_entry_point_directory`, `build_entry_points_directory` and
  `compile_entry_point_directory`, each with the produced directory `dir.js`, which passes the
  extension check, recorded red against the rule with both `is_directory` branches removed,
  uncommitted; `bun_build`'s doc and the contract name the case.
- **Claude, nit (docs; T103).** `public_path`'s doc said only "Unset by default." Fix: it states
  Bun's default, no prefix, the paths staying relative, as bun.com documents and the pinned Bun
  does (E77); docs only.

### Seventh re-run of the final review (2026-12-02)

The workflow's final reviews, run a seventh time after T103 (one Codex review, one Claude review),
found three defects. Task IDs are those of `tasks.md`'s Phase 21.

- **Codex, medium (code; T104).** A `bun_test` that imports a file of a directory a rule produced
  in its data failed under `bazel coverage`: the launch configuration lists such directories in
  `data_directories` apart from `copies`, and `rewriteCoverage` mapped records through `copies`
  only, so Bun's record `SF:_main/bun/tests/build/fixtures/multi/multi_dir/x/main.js` named no
  declared file. Fix: `run.bzl` writes `data_directory_originals`, each directory's place in the
  copy tree and its original's `File.path`, and the launcher maps a record under the copy to the
  file's path under that original (`bazel-out/<configuration>/bin/…/multi_dir/x/main.js`), the
  copy taken at the copy-tree root, as `declaredSet` takes it (the runfiles tree expands a tree
  artifact into a directory of its own, so the real path of the copy's runfile is not the copy's).
  Test: `//bun/tests/build:dir_data_coverage_test`, which runs the manual
  `dir_data_coverage_target_test` with `COVERAGE_DIR`, as `coverage_spawn_test` does, recorded red
  first; `bazel coverage` of that target passes.
- **Claude (test; T105).** The template and root checks of FR-016 had no case for `chunk_naming`
  absolute or with `..`, `bun_build`'s `asset_naming` absolute, a value starting with `\` and a
  `..\` segment. Fix: `build_test` cases for each, expecting the check's own message, which
  `root_absolute` and `root_drive` now expect too, since the ancestor check's message also named
  the value; their red is against `_check_template` and `_root_argument`'s absolute test bypassed,
  uncommitted.
- **Claude (code; T106).** A failure while the driver lays out the private copy did not start with
  the target's label, against the driver's own statement, and a checked-in source directory among
  the files, which the rules do not support and Bazel passes as a file (B17), ended in the pinned
  Bun's `ENOTSUP: operation not supported on socket, copyfile …` on Linux. Fix: `layOut` fails for
  such a directory naming it and `glob(["<dir>/**"])`, and `main` starts any layout failure with
  the label; `driver_test` cases, recorded red first.

### Eighth re-run of the final review (2026-12-02)

The workflow's final reviews, run an eighth time after T106: the Codex review approved, the Claude
review found one defect. Task IDs are those of `tasks.md`'s Phase 22.

- **Claude (code; T107).** `checkConfigs` read a configuration file's `extends` from
  `Bun.JSONC.parse`, which keeps the last of two top-level `extends` keys, while the pinned Bun's
  configuration reader applies the first (E78): `{"extends": "<outside>", "extends": "./local.json"}`
  passed the check and Bun extended the outside file. The lead's decision: such a file is
  ambiguous, since tools disagree on which key wins, so the build fails naming the target and the
  file whichever key comes first. Fix: `topLevelKeys`, a scan of the file's tokens that skips line
  and block comments, decodes each string's escapes (a key written with a JSON escape for its `e`
  counts) and counts nesting (a nested `extends` does not), and `checkConfigs` fails for a count
  above one before it names files outside. Tests: `driver_test`'s three duplicate cases (the
  outside key first, the declared one first, an escaped first key) and a case of a nested key,
  comments and a string holding `extends` that passes, and `build_failures_test`'s `dup_tsconfig`
  for `bun_build` with `local`, each recorded red first.

### Ninth re-run of the final review (2026-12-02)

The workflow's final reviews, run a ninth time after T107: the Codex review approved, the Claude
review found two forms in which the driver's reading of a configuration file differed from the
pinned Bun's (E79). Task IDs are those of `tasks.md`'s Phase 23. The lead's decision: the driver no
longer emulates Bun's reader; it reads these files as a superset of what Bun could read, so that a
difference can only fail a build, never pass one.

- **Claude (code; T108).** `topLevelKeys` counted only double-quoted keys, while Bun's reader and
  `Bun.JSONC.parse` accept single quotes: `{'extends': '<outside>', 'extends': './local.json'}` and
  the mixed form passed, the check reading the last key and Bun applying the first. Fix:
  `topLevelEntries`, on a scan of tokens (`jsoncTokens`) that takes strings in double or single
  quotes, escapes decoded, and bare words, counts every top-level key named `extends` in any of
  these forms, and gives the strings of each one's value (a string, or the strings of an array);
  `checkConfigs` checks those values beside `Bun.JSONC.parse`'s, also when `Bun.JSONC.parse` rejects
  the file, and fails for more than one key as before.
- **Claude (code; T109).** `configFiles` matched `tsconfig.json` and `jsconfig.json` in lower case
  only, while the pinned Bun matches the name without regard to case (E79), so on a
  case-insensitive file system a `TSConfig.json` would be read and not checked. Fix: the names are
  matched in any case, on every platform.
- Tests: `driver_test`'s duplicate cases in single quotes, mixed quotes, with a bare key and with a
  single-quoted escaped key, outside values in single quotes, under a bare key and in a single-quoted
  array, and `TSConfig.json` and `JSCONFIG.JSON` with an outside `extends`; the seven that the
  earlier scan let through were recorded red first, and the existing cases pass unchanged.

### Tenth re-run of the final review (2026-12-02)

The workflow's final reviews, run a tenth time after T109 (one Codex review, one Claude review),
found three defects. Task IDs are those of `tasks.md`'s Phase 24.

- **Codex, medium (code; T110).** Two hubs whose lockfiles lie in one Bazel package, both carrying
  an equivalent package with a dependency, gave one store entry two lockfiles (`store_layout`,
  R12), and `_inputs` mapped both to the same `node_modules/.bun`, so the request named each tree
  and each of the entry's links twice; the driver failed copying the tree a second time
  (`EACCES: permission denied, copyfile …`, the first copy being read-only) or, past that, linking
  (`EEXIST`). Fix: `_inputs` takes each store root once; the driver lays out a link given twice
  once and fails, naming both, for a link given two targets. Tests: the fixture
  `//bun/tests/build/fixtures/two_hubs`, with the hubs `npm_two_hubs_one` and `npm_two_hubs_two`
  (`one.lock` and `two.lock` in one package, the second's member `sub`), its `bundle` built by
  `bazel test //...`; `build_test`'s `two_hubs_bundle` and `two_hubs_compile`, every `layout_test`
  now checking that no tree or link is named twice; and `driver_test`'s two `layOut` cases, each
  recorded red first.
- **Claude (test; T111).** `dir_data_test` listed `multi:multi_dir` in its own `data` as well as
  through `dir_data_lib`, so its case of an import through a `bun_library` dep's data passed without
  that path. Fix: the direct entry is dropped; with `dir_data_lib` removed from `deps`, uncommitted,
  the case now fails, where before its inputs, and so its cached result, were the same either way.
- **Claude (test comment; T112).** `build_test.bzl`'s comment said that targets differing only in
  the order of their entries have equal requests "and so the cache keys"; the test compares the
  requests' `arguments`, and the requests differ in label and outputs. Fix: the comment says what
  the test compares.

### Eleventh re-run of the final review (2026-12-02)

The workflow's final reviews, run an eleventh time after T112: the Claude review found two gaps in
tested claims; the Codex review did not run (its usage limit). Task IDs are those of `tasks.md`'s
Phase 25.

- **Claude (docs; T113).** The "**Files read by absolute path.**" docs said both checks were tested
  on Linux on x86_64 with `local` and `linux-sandbox`. `build_failures_test`'s `local` cases are
  never skipped and `build_failures_test` is compatible with every OS, and CI run 46725576555 (head
  `ef8e8a5`, which holds T088 and T089's cases) succeeded in every job: `test (ubuntu-latest, .)`
  (job 142922797509, `Testing //bun/tests/integration:build_failures_test; 24s disk-cache,
  processwrapper-sandbox`, `629 tests pass and 4 were skipped`), `test (macos-latest, .)` (142922797654,
  `626 tests pass and 7 were skipped`, no `FAILED` line) and `test (windows-latest, .)` (142922797333,
  `Testing //bun/tests/integration:build_failures_test; 20s local, disk-cache`, `624 tests pass and 9
  were skipped`); in CI run 46754856295 (head `5351b94`, which adds T107's `dup_tsconfig`) the three
  `test` jobs succeeded too, one other job still running when read. The `linux-sandbox` cases ran
  in local runs on Linux on x86_64 (tdd-log, T088, T089); in CI's `test` job, whose tests run in the
  process-wrapper sandbox without the AppArmor step, the inner Bazel can have no `linux-sandbox`
  strategy, the runner restricting unprivileged user namespaces (U1–U3;
  `kernel.apparmor_restrict_unprivileged_userns = 1`, tdd-log T079), so the test skips them there, an
  inference the logs do not show; whether `network-denied`'s Linux leg ran them its logs do not show
  either (`--test_output=errors` prints no case of a passing test). Fix: both docs name `local` in CI on the
  three platforms and `linux-sandbox` in local runs only, and the contract the same.
- **Claude (test; T114).** `build_hermetic_test` listed the root `tsconfig.json` among
  `CLI_UNDECLARED`, but it set only `jsx` and `jsxImportSource`, which `cli/cli.ts` does not use,
  so the `//cli:compiled` legs could not fail for it (E80). Fix: the root `tsconfig.json` also sets
  `useDefineForClassFields: false` and `cli/cli.ts` declares a class field; a red record of the
  pinned Bun's own `bun build` of `cli/cli.ts` with and without the file (a bundle, so that the
  compile tests' disk and time stay as they are; the executable embeds that bundle, and E80 shows
  the executables differ too). With the driver changed, uncommitted, to copy the execution root's
  `tsconfig.json` into the private copy, the `local` leg now fails (`local strategy: //cli:compiled
  equals the clean copy's`), where with the earlier `cli/cli.ts` it passed.

### Twelfth re-run of the final review (2026-12-02)

The workflow's final reviews, run a twelfth time after T114: the Claude review found two errors in
the docs; the Codex review did not run (its usage limit). Task IDs are those of `tasks.md`'s
Phase 26.

- **Claude (docs; T115).** `public_path`'s doc said Bun adds the prefix to the paths of other
  output files "and of external modules"; the pinned Bun leaves an external import as written, and
  E77 had built only an asset. E81 shows what it prefixes: an asset's path and, with `--splitting`,
  each chunk's, the table it writes for its chunks naming each bundle with the prefix too. Fix: the
  doc and data-model state that, and canary C-PUBLICPATH pins it, so the statement has a test.
- **Claude (docs; T116).** `define`'s doc said Bun parses a value "as JSON or else as an
  expression", while E24 and the `define_not_json` fixture show `not json` inlined as a string, and
  `1 + 2` gives `1` (E81). Fix: the doc, spec's edge case and data-model state the forms E24 and
  E81 show, and canary C-DEFINE pins them: the oracle fixtures compare the rule's output with Bun's
  own, which shows that the rule passes the value as Bun reads it but not what Bun makes of it.

### Thirteenth re-run of the final review (2026-12-02)

The workflow's final reviews, run a thirteenth time after T116, found one omission in the docs.
Task IDs are those of `tasks.md`'s Phase 27.

- **Claude, nit (docs; T117).** `public_path`'s doc, since T115, named an asset's and a chunk's path
  as what Bun prefixes, but with `sourcemap = "linked"` Bun prefixes the map's path in the
  `//# sourceMappingURL=` comment too (spec's P1 summary, E61, E82; the oracle fixtures
  `sourcemap:file_linked_public` and `dir_linked_public` compare it with Bun's own output). Fix: the
  doc and data-model name it, and C-PUBLICPATH, whose build now also passes `--sourcemap=linked`,
  checks the comment.

### Fourteenth re-run of the final review (2026-12-02)

The workflow's final reviews, run a fourteenth time after T117, found one defect, with medium
confidence. Task IDs are those of `tasks.md`'s Phase 28.

- **Claude (code; T118).** The driver counted quotes around an argument holding a newline or a
  vertical tab when it measured Bun's Windows command line, as the Microsoft C runtime's rules ask,
  while the pinned Bun spawns through libuv (SRC7, SRC8), whose `quote_cmd_arg` quotes only an empty
  argument or one with a space, a tab or a double quote (SRC9). So an argument with a newline and no
  space was counted two characters long (E83), and a command line within two characters of the
  limit could fail where Bun would run it (US5-3). Fix: `quoteWindowsArgument` quotes as libuv does;
  `driver_test`'s six cases, the two of a newline and a vertical tab recorded red first.
  `launcher.js` has the same rule and overcount; it belongs to an earlier feature and is reported,
  not changed.

### Fifteenth re-run of the final review (2026-12-02)

The workflow's final reviews, run a fifteenth time after T118: the Codex review approved, the
Claude review found one confirmed defect and two minor ones. Task IDs are those of `tasks.md`'s
Phase 29.

- **Claude, confirmed (code; T119).** The driver's scan decoded `\uXXXX` in a key but made any other
  escape its bare letter, so `{"e\x78tends": <outside>, "extends": "./local.json"}` showed it one
  `extends`, while the pinned Bun decodes `\x` and applies the first key (E84). The lead's decision,
  to end the escape-by-escape emulation: the scan decodes a string as a JavaScript string literal
  does (`decodeEscape`, by hand) and takes any key written with a backslash escape for a possible
  `extends`, two such keys failing as duplicates and each one's value checked as an `extends`
  value. Tests: `driver_test`'s cases of the `\x`, `\u{…}` and octal duplicates and of an escaped key of
  another name beside `extends`, recorded red first, and of a lone escaped key with an outside value
  and of one with an inside value, which pass.
- **Claude (code; T120).** `root` was bounded by the workspace root, so for a target of another
  repository, whose package's mirror path is `external/<repository>/<package>`, `../..` gave
  `--root=external`, and output paths then held the repository's canonical name. Fix: the root is
  bounded by the root of the target's own repository (`root_mirror_path`); with no local repository
  fixture of `bun_build` targets in this module, `build_test`'s unit test
  `root_mirror_path` covers an external repository's package paths, recorded red first.
- **Claude (test; T121).** `asset_naming`'s doc says that with `bun_compile` Bun writes no asset
  file, which no test checked. Fix: C-COMPILE's Windows case, whose build it already makes, imports
  a PNG named by `--asset-naming` and checks that the output directory holds only `app.exe` (E85),
  with no further build and no further disk.

### Sixteenth re-run of the final review (2026-12-02)

The workflow's final reviews, run a sixteenth time after T119–T121: the Codex review found one
high defect, the Claude review one constitution V finding and two minor ones. Task IDs are those of
`tasks.md`'s Phase 30.

- **Codex, high (code; T122).** The scan ended a `//` comment at LF only, while the pinned Bun also
  ends one at CR, U+2028 and U+2029 (E86), so `{// c<CR>"extends": <outside>, "extends":
  "./local.json"}` showed the scan one `extends` and passed. The lead's decision: the scan ends a
  line comment at every ECMAScript line terminator, and, where `Bun.JSONC.parse` reads a file, which
  for the cases of E86 reads as Bun's reader does but for keeping the last of two keys, the scan's
  top-level keys, taken once each, and its last `extends` value must equal the parse's, or the
  build fails naming the file ("the rule reads <config> differently from Bun"), so that any other
  difference between the two readers fails a build. Tests: `driver_test`'s CR, U+2028 and U+2029
  duplicate cases and two forced disagreements (a `parse` replaced in the test), and
  `build_failures_test`'s `cr_tsconfig` (`bun_build`, local), recorded red first.
- **Claude, constitution V (code; T123).** The Windows command-line check counted Bun's command line
  as libuv's `quote_cmd_arg` quotes it, known only from source (SRC7–SRC9), which this file's own
  Bun-source paragraph says no rule behavior relies on. The lead's decision: the driver bounds the
  length between no quoting and every argument quoted with each double quote and backslash escaped;
  it fails before Bun runs when the least length is over 32,767 characters, runs Bun when the most
  is within it, and otherwise runs Bun and, on a failure or a process that does not start, names
  the limit as a possible cause beside Bun's output (S19, W1). A command line within the limit always
  reaches Bun (US5-3). Tests: `driver_test`'s bounds, the three outcomes of `checkCommandLine` and
  `runBun` with a replaced spawn that throws or fails, recorded red first; `define_30000` and the
  Windows `define_33000` failure keep passing.
- **Claude (doc; T124).** The `env` doc and error said "JavaScript identifiers" while the rule
  accepts ASCII letters, digits, `_` and `$`, not starting with a digit. Fix: both say exactly that;
  `build_test`'s `env_name_non_ascii` (`ÉTAT`) and `env_name` check the message, recorded red first.
- **Claude, constitution II (test; T125).** `bun_compile`'s doc says Bun writes `<outfile>.map`
  beside the executable and, with `splitting` and a source map, a map per chunk, which no test
  checked. Fix: C-COMPILE's existing `--sourcemap=external` build lists its output directory, and its
  existing `--splitting` build, now also with `--sourcemap=external`, lists its own (E87), with no
  further build and no further disk; recorded green and in its red mode.

### Seventeenth re-run of the final review (2026-12-02)

The workflow's final reviews, run a seventeenth time after T122–T125: the Codex review approved, the
Claude review found no code defect and one stale statement. Task IDs are those of `tasks.md`'s
Phase 31.

- **Claude (doc; T126).** Spec's edge case on naming templates said `root` may hold `..` segments
  while it stays inside the workspace and fails only when it leaves the workspace, as did the
  contract's parenthesis, while FR-016 and the rule since T120 bound it by the root of the target's
  repository (`root_mirror_path`), so a root of `..` at another repository's top-level package
  fails analysis. Fix: the edge case, the contract, R7, plan.md's `root` paragraph, FR-016's
  ancestor sentence and `_root_argument`'s docstring name the root of the target's repository; the
  older records of Part 6 and of Phase 4's tasks keep their wording. Docs only; `build_test`'s unit test
  `root_mirror_path` is the test.
