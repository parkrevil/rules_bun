// Canary C-FILEMODE (D2 (1), research R5, Part 5; experiments E52, E53, E62): pins that
// `bun build --outdir=<d> --entry-naming=<name>.[ext]` names the outputs of one entry after the
// template instead of the entry's stem: `<d>/<name>.js`, with `sourcemap` `linked` or `external`
// also `<d>/<name>.js.map` (the `linked` bundle ending in `//# sourceMappingURL=<name>.js.map`)
// and, when the entry imports CSS, `<d>/<name>.css` with no map for it. 576 builds: for each of
// the eight extensions of FR-002, `format` and `target`, 3 without CSS (`sourcemap` unset,
// `linked`, `external`) and 5 with CSS (unset, `none`, `inline`, `linked`, `external`).
// When this fails, revisit bun_build's file mode: the `--entry-naming` template the rule
// passes, the outputs it declares (`<name>.js`, `<name>.js.map`, and `<name>.css` with
// `output_css`) and the oracle run that builds them.

import { test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bunBuild, expectForm, red, scratch, tree, writeFiles } from "./support";

const ID = "C-FILEMODE";
const RELIANCE =
  "D2 (1): file mode's --entry-naming=<name>.[ext] gives <name>.js, <name>.js.map and, with output_css, <name>.css (research R5)";

const EXTENSIONS = ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"];
const FORMATS = ["esm", "cjs", "iife"];
const TARGETS = ["browser", "bun", "node"];
const NAME = "bundle";

// A test runs 27 or 45 builds. On a Windows CI runner one build took up to about 180 ms (CI run
// 46412174461: 27 builds in 4864 ms), so 45 builds outlast Bun's default per-test timeout of 5 s,
// which kills the running build. 50 s per test leaves over six times that, and the 16 tests'
// 800 s stay inside the 900 s Bazel timeout of a large test.
const TEST_TIMEOUT_MS = 50_000;

// The red mode expects the entry's stem instead of the template's name.
const stem = (files: string[]) => files.map((file) => file.replace(`${NAME}.`, "e."));
const status = (code: number) => code + 1;
const lastLine = (line: string) => line.replace(`${NAME}.js.map`, "e.js.map");

function build(extension: string, format: string, target: string, sourcemap: string | undefined, css: boolean) {
  const dir = scratch("filemode");
  const out = join(dir, "out");
  writeFiles(dir, {
    [`e.${extension}`]:
      (css ? 'import "./style.css";\n' : "") + 'import { b } from "./sub/b.ts";\nconsole.log(b);\n',
    "sub/b.ts": "export const b: number = 1;\n",
    "style.css": "body { color: red; }\n",
  });
  const args = [`e.${extension}`, `--outdir=${out}`, `--entry-naming=${NAME}.[ext]`, `--format=${format}`, `--target=${target}`];
  if (sourcemap !== undefined) args.push(`--sourcemap=${sourcemap}`);
  const result = bunBuild(dir, args);
  return { result, out, files: tree(out) };
}

function check(extension: string, sourcemaps: (string | undefined)[], css: boolean) {
  for (const format of FORMATS) {
    for (const target of TARGETS) {
      for (const sourcemap of sourcemaps) {
        const label = `e.${extension} ${css ? "with CSS " : ""}--format=${format} --target=${target} --sourcemap=${sourcemap ?? "(unset)"}`;
        const { result, out, files } = build(extension, format, target, sourcemap, css);
        expectForm(ID, RELIANCE, `${label}: exit status`, result.exitCode, red(status)(0));
        const expected = [`${NAME}.js`];
        if (css) expected.push(`${NAME}.css`);
        if (sourcemap === "linked" || sourcemap === "external") expected.push(`${NAME}.js.map`);
        expectForm(ID, RELIANCE, `${label}: files written`, files, red(stem)(expected.sort()));
        if (sourcemap === "linked") {
          const last = readFileSync(join(out, `${NAME}.js`), "utf8").trimEnd().split("\n").pop();
          expectForm(ID, RELIANCE, `${label}: last line of ${NAME}.js`, last, red(lastLine)(`//# sourceMappingURL=${NAME}.js.map`));
        }
      }
    }
  }
}

for (const extension of EXTENSIONS) {
  test(`--entry-naming=${NAME}.[ext] writes ${NAME}.js (and its map) for e.${extension}`, () => {
    check(extension, [undefined, "linked", "external"], false);
  }, TEST_TIMEOUT_MS);
  test(`--entry-naming=${NAME}.[ext] writes ${NAME}.css beside ${NAME}.js for e.${extension} importing CSS`, () => {
    check(extension, [undefined, "none", "inline", "linked", "external"], true);
  }, TEST_TIMEOUT_MS);
}
