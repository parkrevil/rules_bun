// Canary C-PUBLICPATH (research E77, E81, E82, Part 5): pins what the pinned Bun prefixes with
// `--public-path`, as bun_build's `public_path` doc states it: an asset's path, with `--splitting` a
// chunk's path, and with `--sourcemap=linked` the map's path in the `//# sourceMappingURL=` comment,
// while an external import keeps its specifier. No rule behavior relies
// on it: the rule passes the value as one `--public-path`. When this fails, revisit the `public_path`
// doc.

import { describe, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bunBuild, expectForm, red, scratch, writeFiles } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 59). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 12.64 /
// 53.61 / 58.32; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ID = "C-PUBLICPATH";
const RELIANCE = "the public_path doc of bun_build: what Bun prefixes (research E77, E81, E82)";
const PREFIX = "https://cdn.example/";

const flip = red((value: boolean) => !value);

describe(ID, () => {
  test("--public-path prefixes an asset, a chunk and a linked map, not an external import", () => {
    const dir = scratch("c-publicpath");
    writeFiles(dir, {
      "a.ts": 'import logo from "./logo.svg";\nimport x from "ext-pkg";\nconst lazy = await import("./lazy.ts");\nconsole.log(logo, x, lazy.v);\n',
      "lazy.ts": "export const v = 1;\n",
      "logo.svg": "<svg/>",
    });
    const build = bunBuild(dir, [
      "a.ts",
      "--splitting",
      "--sourcemap=linked",
      "--external=ext-pkg",
      `--public-path=${PREFIX}`,
      "--outdir=out",
    ]);
    expectForm(ID, RELIANCE, "exit code", build.exitCode, 0);
    const bundle = readFileSync(join(dir, "out", "a.js"), "utf8");
    expectForm(ID, RELIANCE, "the asset's path is prefixed", /"https:\/\/cdn\.example\/logo-\w+\.svg"/.test(bundle), flip(true));
    expectForm(ID, RELIANCE, "the chunk's path is prefixed", /import\("https:\/\/cdn\.example\/lazy-\w+\.js"\)/.test(bundle), flip(true));
    expectForm(ID, RELIANCE, "the linked map's path is prefixed", bundle.includes(`//# sourceMappingURL=${PREFIX}a.js.map`), flip(true));
    expectForm(ID, RELIANCE, "the external import is prefixed", bundle.includes(`${PREFIX}ext-pkg`), flip(false));
    expectForm(ID, RELIANCE, "the external import keeps its specifier", bundle.includes('from "ext-pkg"'), flip(true));
  }, SPAWN_TIMEOUT_MS);
});
