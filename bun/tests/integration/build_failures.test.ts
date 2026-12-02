// The builds bun_build refuses (FR-003, US1-5, US1-6; research R15, LD-3, E54, E58): Bun runs in a
// private copy of the declared files, so an undeclared import, a source node_modules directory and
// a package that is not in deps fail with Bun's own "Could not resolve", with the default strategy
// and with --spawn_strategy=local; in file mode, a file Bun writes beyond the declared outputs, or
// a declared CSS output it does not write, fails the build naming the target (tasks.md T028). A file
// a declared source imports by absolute path, or a declared tsconfig.json extends by one, fails the
// build naming it (research G4, E71, E73).

import { afterAll, expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { rlocation } from "../support/spawn.ts";
import { Inner, INNER_TIMEOUT } from "./support/inner.ts";

const ARCHIVES = ["bundle-esm@1.0.0", "bundle-dep@1.0.0", "bundle-cjs@1.0.0", "phantom-user@1.0.0", "b@1.0.0"].map((p) =>
  rlocation(`_main/bun/tests/npm/registry/archives/${p}.tgz`),
);

const inner = new Inner("build_failures", { npmArchives: ARCHIVES });
afterAll(() => inner.close());

// The label as the inner Bazel prints it: "@@//app:x" or "//app:x".
const label = (target: string) => `(?:@@)?//app:${target}`;

const DRIVER_LINE =
  ": bun build failed; Bun ran in a private copy of the declared files, so the paths it prints lie under that copy's root, which stands for the workspace root";

async function build(target: string, strategy: string[] = []): Promise<string> {
  const result = await inner.run(["build", `//app:${target}`, ...strategy]);
  const output = (result.stdout + result.stderr).replaceAll("\\", "/");
  console.log(output.split("\n").filter((l) => /error|could not|bun build|did not|mode|output_css|outside/i.test(l)).join("\n"));
  expect(result.exitCode, output).not.toBe(0);
  return output;
}

function expectDriverLine(output: string, target: string) {
  const escaped = DRIVER_LINE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  expect(output).toMatch(new RegExp(`${label(target)}${escaped}`));
}

const STRATEGIES: [string, string[]][] = [
  ["default strategy", []],
  ["local strategy", ["--spawn_strategy=local"]],
];

// Target, the import Bun cannot resolve.
const UNRESOLVED: [string, string][] = [
  ["undeclared_sibling", "./sibling.ts"],
  ["parent_import", "../outside.ts"],
  ["root_file", "../root_file.ts"],
  ["source_node_modules", "leak"],
  ["undeclared_package", "bundle-cjs"],
];

for (const [target, specifier] of UNRESOLVED) {
  for (const [name, strategy] of STRATEGIES) {
    test(
      `${target}, ${name}: Bun cannot resolve "${specifier}"`,
      async () => {
        const output = await build(target, strategy);
        expect(output).toContain(`Could not resolve: "${specifier}"`);
        // bun build does not install, so no install-cache error comes beside Bun's own (FR-040, E12).
        if (target === "undeclared_package") expect(output).not.toContain("install cache");
        expectDriverLine(output, target);
      },
      INNER_TIMEOUT,
    );
  }
}

test(
  "syntax_error: Bun's diagnostic names the file",
  async () => {
    const output = await build("syntax_error");
    expect(output).toContain("syntax_error.ts");
    expect(output).toMatch(/error: /);
    expectDriverLine(output, "syntax_error");
  },
  INNER_TIMEOUT,
);

test(
  "phantom: a package that requires b without declaring it does not resolve b (E54)",
  async () => {
    const output = await build("phantom");
    expect(output).toContain('Could not resolve: "b"');
    expectDriverLine(output, "phantom");
  },
  INNER_TIMEOUT,
);

test(
  "html_unset: an HTML import with target unset fails on the default export (E58)",
  async () => {
    const output = await build("html_unset");
    expect(output).toMatch(/No matching export in "[^"]*page\.html" for import "default"/);
    expectDriverLine(output, "html_unset");
  },
  INNER_TIMEOUT,
);

test(
  "css_no_output_css: the CSS Bun wrote needs output_css = True",
  async () => {
    const output = await build("css_no_output_css");
    expect(output).toMatch(new RegExp(label("css_no_output_css")));
    expect(output).toContain("css_no_output_css.css");
    expect(output).toContain("output_css = True");
  },
  INNER_TIMEOUT,
);

for (const [target, extension] of [
  ["png_file", "png"],
  ["wasm_file", "wasm"],
]) {
  test(
    `${target}: the ${extension} file Bun wrote needs directory mode (E58)`,
    async () => {
      const output = await build(target);
      expect(output).toMatch(new RegExp(label(target)));
      // The driver names the file by its path in the package's output directory.
      expect(output).toMatch(new RegExp(`/bin/app/[\\w.-]+\\.${extension}`));
      expect(output).toContain("directory mode");
    },
    INNER_TIMEOUT,
  );
}

test(
  "output_css_no_css: the declared CSS output Bun did not write is an error",
  async () => {
    const output = await build("output_css_no_css");
    expect(output).toMatch(new RegExp(label("output_css_no_css")));
    expect(output).toContain("output_css_no_css.css");
    expect(output).toContain("did not write");
  },
  INNER_TIMEOUT,
);

// The output holds the private directory's absolute path: the driver fails the build naming the
// target and the output file (LD-1; research R9, E5, E41).
for (const [target, why] of [
  ["dirname", "the entry reads __dirname"],
  ["xsqlite", "file mode writes the sqlite source's absolute path (E41)"],
]) {
  test(
    `${target}: ${why}, so the output holds an absolute path`,
    async () => {
      const output = await build(target);
      expect(output).toMatch(new RegExp(label(target)));
      expect(output).toMatch(new RegExp(`/bin/app/${target}\\.js`));
      expect(output).toContain("absolute path");
    },
    INNER_TIMEOUT,
  );
}

// The targets of US2's tests (US2-5, US2-9; research R5, E14, E15, E16, E24, E25, E41, E53, E58):
// each sets an attribute US2 adds, in the package //opts, apart from //app, so that their load
// error before those attributes exist leaves //app loading.

const optsLabel = (target: string) => `(?:@@)?//opts:${target}`;

async function buildOpts(target: string): Promise<string> {
  const result = await inner.run(["build", `//opts:${target}`]);
  const output = (result.stdout + result.stderr).replaceAll("\\", "/");
  console.log(output.split("\n").filter((l) => /error|could not|bun build|did not|mode|output_css|outside/i.test(l)).join("\n"));
  expect(result.exitCode, output).not.toBe(0);
  return output;
}

function expectOptsDriverLine(output: string, target: string) {
  const escaped = DRIVER_LINE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  expect(output).toMatch(new RegExp(`${optsLabel(target)}${escaped}`));
}

// File mode, Bun writes a file beyond the declared outputs: the driver fails naming the target and
// each such file, and says directory mode (E25, E41, E53, E58).
const UNDECLARED: [string, string[]][] = [
  ["html_bun", ["html_bun\\.html", "page-\\w+\\.js"]],
  ["html_node", ["html_node\\.html", "page-\\w+\\.js"]],
  ["txt_file", ["notes-\\w+\\.txt"]],
  ["node_bun", ["addon-\\w+\\.node"]],
  ["node_node", ["addon-\\w+\\.node"]],
  ["db_embed_bun", ["my-\\w+\\.db"]],
];

for (const [target, files] of UNDECLARED) {
  test(
    `${target}: the files Bun wrote beyond the declared ones fail the build and need directory mode`,
    async () => {
      const output = await buildOpts(target);
      expect(output).toMatch(new RegExp(`${optsLabel(target)}: in file mode Bun wrote files the target does not declare`));
      for (const file of files) expect(output).toMatch(new RegExp(`/bin/opts/${file}`));
      expect(output).toContain("directory mode (output_dir = True)");
    },
    INNER_TIMEOUT,
  );
}

// Bun fails before it writes a file, so the driver adds only its own line (E58).
const BUN_FIRST: [string, RegExp][] = [
  ["html_browser", /No matching export in "[^"]*page\.html" for import "default"/],
  ["node_browser", /Loading \.node files won't work in the browser/],
  ["db_embed_browser", /To use the "sqlite" loader, set target to "bun"/],
  ["db_embed_node", /To use the "sqlite" loader, set target to "bun"/],
  ["collision", /Multiple files share the same output path[\s\S]*consider adding '\[hash\]' to make filenames unique/],
  ["bad_loader", /invalid loader "nope"/],
  ["split_cjs", /Code splitting is currently only supported when format is set to "esm"/],
  ["split_iife", /Code splitting is currently only supported when format is set to "esm"/],
  ["bad_define", /Expected "\}" but found end of file/],
];

for (const [target, message] of BUN_FIRST) {
  test(
    `${target}: Bun's own error, with the driver's line`,
    async () => {
      const output = await buildOpts(target);
      expect(output).toMatch(message);
      expectOptsDriverLine(output, target);
      expect(output).not.toContain("in file mode Bun wrote files");
    },
    INNER_TIMEOUT,
  );
}

// A value outside an attribute's `values` puts the whole package in error when Bazel loads it, so
// no action runs (R6, E69). Bazel joins the values with commas and "or" before the last.
const VALUES: [string, string][] = [
  ["target", "'browser', 'bun', 'node', or ''"],
  ["format", "'esm', 'cjs', 'iife', or ''"],
  ["sourcemap", "'linked', 'inline', 'external', 'none', or ''"],
  ["packages", "'external', 'bundle', or ''"],
];

for (const [attribute, allowed] of VALUES) {
  test(
    `bad_${attribute}: Bazel rejects the value when it loads the package`,
    async () => {
      const result = await inner.run(["build", `//values:bad_${attribute}`]);
      const output = (result.stdout + result.stderr).replaceAll("\\", "/");
      console.log(output.split("\n").filter((l) => /invalid value|error/i.test(l)).join("\n"));
      expect(result.exitCode, output).not.toBe(0);
      expect(output).toContain(`//values:bad_${attribute}: invalid value in '${attribute}' attribute: has to be one of ${allowed} instead of 'bogus'`);
      expect(output).not.toContain("bun build failed");
    },
    INNER_TIMEOUT,
  );
}

// bun_compile (US4; research R15, E54, E60): the same refusals, in the package //cli, apart from
// //app, //opts and //values so that their load error before bun_compile exists leaves those loading.

const cliLabel = (target: string) => `(?:@@)?//cli:${target}`;

async function buildCli(target: string, strategy: string[] = []): Promise<string> {
  const result = await inner.run(["build", `//cli:${target}`, ...strategy]);
  const output = (result.stdout + result.stderr).replaceAll("\\", "/");
  console.log(output.split("\n").filter((l) => /error|could not|bun build|did not|mode|outside/i.test(l)).join("\n"));
  expect(result.exitCode, output).not.toBe(0);
  return output;
}

function expectCliDriverLine(output: string, target: string) {
  const escaped = DRIVER_LINE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  expect(output).toMatch(new RegExp(`${cliLabel(target)}${escaped}`));
}

for (const [target, specifier] of UNRESOLVED) {
  for (const [name, strategy] of STRATEGIES) {
    test(
      `bun_compile ${target}, ${name}: Bun cannot resolve "${specifier}"`,
      async () => {
        const output = await buildCli(target, strategy);
        expect(output).toContain(`Could not resolve: "${specifier}"`);
        if (target === "undeclared_package") expect(output).not.toContain("install cache");
        expectCliDriverLine(output, target);
      },
      INNER_TIMEOUT,
    );
  }
}

test(
  "bun_compile phantom: a package that requires b without declaring it does not resolve b (E54)",
  async () => {
    const output = await buildCli("phantom");
    expect(output).toContain('Could not resolve: "b"');
    expectCliDriverLine(output, "phantom");
  },
  INNER_TIMEOUT,
);

test(
  "bun_compile bad_sourcemap: Bazel rejects the value when it loads the package",
  async () => {
    const result = await inner.run(["build", "//cli_values:bad_sourcemap"]);
    const output = (result.stdout + result.stderr).replaceAll("\\", "/");
    console.log(output.split("\n").filter((l) => /invalid value|error/i.test(l)).join("\n"));
    expect(result.exitCode, output).not.toBe(0);
    expect(output).toContain(
      "//cli_values:bad_sourcemap: invalid value in 'sourcemap' attribute: has to be one of 'linked', 'inline', 'external', 'none', or '' instead of 'bogus'",
    );
    expect(output).not.toContain("bun build failed");
  },
  INNER_TIMEOUT,
);

test.skipIf(process.platform !== "win32")(
  "long_define: on Windows Bun's command line is over the limit and the driver names it (R13)",
  async () => {
    const output = await build("long_define");
    expect(output).toMatch(new RegExp(label("long_define")));
    expect(output).toContain("32,767");
  },
  INNER_TIMEOUT,
);

// A declared source that imports by absolute path a file the target does not declare (finding A;
// research G4, E71): Bun reads it from the host's file system and succeeds, and the driver then
// fails the build, naming the target and the file, which it finds among the inputs of Bun's
// metafile. The absolute paths exist only at test time, so the test writes the entry points: each
// imports either sibling.ts, an undeclared file of its package in the inner workspace, or a file the
// test writes beside the inner workspace, under TEST_TMPDIR, not under /tmp, which Bazel's Linux
// sandbox replaces with a directory of its own (E71). Each builds with --spawn_strategy=local and,
// on Linux where the inner Bazel has the strategy, --spawn_strategy=linux-sandbox.

const OUTSIDE = join(inner.root, "outside", "abs_outside.ts");
mkdirSync(dirname(OUTSIDE), { recursive: true });
writeFileSync(OUTSIDE, 'export const outside = "abs-outside";\n');

/** The path of a file as an import specifier, with "/" separators. */
const specifier = (path: string) => JSON.stringify(path.replaceAll("\\", "/"));

// Target, the binding it imports, the file it imports by absolute path in a package, and that
// file's path as the driver names it, from the inner root's directory on.
const ABSOLUTE: [string, string, (pkg: string) => string, (pkg: string) => string][] = [
  ["abs_workspace", "sibling", (pkg) => join(inner.dir, pkg, "sibling.ts"), (pkg) => `${basename(inner.root)}/w/${pkg}/sibling.ts`],
  ["abs_outside", "outside", () => OUTSIDE, () => `${basename(inner.root)}/outside/abs_outside.ts`],
];

for (const pkg of ["app", "cli"]) {
  for (const [target, binding, imported] of ABSOLUTE) {
    const source = `import { ${binding} } from ${specifier(imported(pkg))};\nconsole.log(${binding});\n`;
    writeFileSync(join(inner.dir, pkg, `${target}.ts`), source);
  }
}

/**
 * Whether the inner Bazel has the linux-sandbox strategy: Bazel registers it only where its Linux
 * sandbox works, and rejects a strategy it did not register before it loads a package.
 */
async function hasLinuxSandbox(): Promise<boolean> {
  if (process.platform !== "linux") return false;
  const result = await inner.run(["build", "--nobuild", "--spawn_strategy=linux-sandbox", "//app:syntax_error.ts"]);
  if (result.exitCode === 0) return true;
  const output = result.stdout + result.stderr;
  if (output.includes("'linux-sandbox' was requested for explicit default strategies but no strategy with that identifier was registered")) {
    console.log("The linux-sandbox cases are skipped: the inner Bazel has no linux-sandbox strategy on this machine.");
    return false;
  }
  throw new Error(`the inner Bazel's probe of linux-sandbox failed:\n${output}`);
}

const LINUX_SANDBOX = await hasLinuxSandbox();

const ABSOLUTE_STRATEGIES: [string, string[], boolean][] = [
  ["local strategy", ["--spawn_strategy=local"], false],
  ["linux-sandbox", ["--spawn_strategy=linux-sandbox"], !LINUX_SANDBOX],
];

for (const [rule, pkg, run, pkgLabel] of [
  ["bun_build", "app", build, label],
  ["bun_compile", "cli", buildCli, cliLabel],
] as [string, string, (target: string, strategy: string[]) => Promise<string>, (target: string) => string][]) {
  for (const [target, , , named] of ABSOLUTE) {
    for (const [name, strategy, skip] of ABSOLUTE_STRATEGIES) {
      test.skipIf(skip)(
        `${rule} ${target}, ${name}: the file imported by absolute path fails the build, named`,
        async () => {
          const output = await run(target, strategy);
          expect(output).toMatch(new RegExp(`${pkgLabel(target)}: Bun read files outside its private copy of the declared files: `));
          expect(output).toContain(named(pkg));
          // Bun succeeded: the driver's line for Bun's own failure is absent.
          expect(output).not.toContain(DRIVER_LINE);
        },
        INNER_TIMEOUT,
      );
    }
  }
}

// A declared tsconfig.json whose extends names, by absolute path, a config beside the inner
// workspace that sets jsxFactory (finding A, the re-run final review; research G4, E71, E73): Bun
// reads that config, and its jsxFactory reaches the output, but does not list it among the
// metafile's inputs, so the driver fails the build before Bun runs, naming the target, the declared
// config and the extends value. The test writes the declared config, since the absolute path exists
// only at test time.

const OUTSIDE_BASE = join(inner.root, "outside", "tsconfig.base.json");
writeFileSync(OUTSIDE_BASE, `${JSON.stringify({ compilerOptions: { jsx: "react", jsxFactory: "OUTSIDE_FACTORY" } })}\n`);
for (const pkg of ["app", "cli"]) {
  const config = { extends: OUTSIDE_BASE.replaceAll("\\", "/") };
  writeFileSync(join(inner.dir, pkg, "abs_tsconfig", "tsconfig.json"), `${JSON.stringify(config)}\n`);
}

for (const [rule, pkg, run, pkgLabel] of [
  ["bun_build", "app", build, label],
  ["bun_compile", "cli", buildCli, cliLabel],
] as [string, string, (target: string, strategy: string[]) => Promise<string>, (target: string) => string][]) {
  for (const [name, strategy, skip] of ABSOLUTE_STRATEGIES) {
    test.skipIf(skip)(
      `${rule} abs_tsconfig, ${name}: a declared tsconfig.json extending a config outside fails the build, named`,
      async () => {
        const output = await run("abs_tsconfig", strategy);
        expect(output).toMatch(new RegExp(`${pkgLabel("abs_tsconfig")}: `));
        expect(output).toContain(`${pkg}/abs_tsconfig/tsconfig.json extends "`);
        expect(output).toContain(`${basename(inner.root)}/outside/tsconfig.base.json`);
        // The driver fails before Bun runs: no line for Bun's own failure.
        expect(output).not.toContain(DRIVER_LINE);
      },
      INNER_TIMEOUT,
    );
  }
}

// A declared tsconfig.json with two top-level "extends" keys, the first naming by absolute path the
// config beside the inner workspace: the pinned Bun applies the first, a JSON parser the last, so
// the driver fails the build before Bun runs, naming the target and the config (research E78;
// tasks.md T107). The test writes the config, since the absolute path exists only at test time.

writeFileSync(
  join(inner.dir, "app", "dup_tsconfig", "tsconfig.json"),
  `{"extends": ${JSON.stringify(OUTSIDE_BASE.replaceAll("\\", "/"))}, "extends": "./local.json"}\n`,
);

test(
  'bun_build dup_tsconfig, local strategy: a declared tsconfig.json with two "extends" keys fails the build, named',
  async () => {
    const output = await build("dup_tsconfig", ["--spawn_strategy=local"]);
    expect(output).toMatch(new RegExp(`${label("dup_tsconfig")}: `));
    expect(output).toContain('app/dup_tsconfig/tsconfig.json holds 2 top-level "extends" keys');
    expect(output).not.toContain(DRIVER_LINE);
  },
  INNER_TIMEOUT,
);

// A declared tsconfig.json whose line comment a CR ends, then two top-level "extends" keys, the first
// naming by absolute path the config beside the inner workspace: the pinned Bun ends the comment at
// the CR and applies the first key, so the driver, reading the comment as Bun does, fails the build
// (research E86; tasks.md T122).

writeFileSync(
  join(inner.dir, "app", "cr_tsconfig", "tsconfig.json"),
  `{// a comment\r"extends": ${JSON.stringify(OUTSIDE_BASE.replaceAll("\\", "/"))}, "extends": "./local.json"}\n`,
);

test(
  "bun_build cr_tsconfig, local strategy: a line comment ended by a CR before two \"extends\" keys fails the build, named",
  async () => {
    const output = await build("cr_tsconfig", ["--spawn_strategy=local"]);
    expect(output).toMatch(new RegExp(`${label("cr_tsconfig")}: `));
    expect(output).toContain('app/cr_tsconfig/tsconfig.json holds 2 top-level "extends" keys');
    expect(output).not.toContain(DRIVER_LINE);
  },
  INNER_TIMEOUT,
);
