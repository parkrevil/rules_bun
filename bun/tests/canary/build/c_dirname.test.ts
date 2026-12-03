// Canary C-DIRNAME (research Part 5, E5, R9; listed difference LD-1): pins that `bun build`
// inlines `__filename` and `__dirname` as the absolute paths of the build machine's entry and
// its directory, for `--target=browser` and `--target=bun`. When this fails, revisit the
// absolute-path check, LD-1 (research R9).

import { describe, test } from "bun:test";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { bunBuild, expectForm, red, scratch, tree, writeFiles } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 55). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 11.55 /
// 24.65 / 129.09; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const RELIANCE = "the absolute-path check, LD-1 (research R9)";

/** The forms a path takes in a bundle: with `/` and, on Windows, with `\` single or doubled. */
function forms(path: string): string[] {
  const slash = path.replaceAll("\\", "/");
  if (process.platform !== "win32") return [slash];
  return [slash, path, path.replaceAll("\\", "\\\\")];
}

describe("__filename and __dirname are inlined as absolute paths", () => {
  for (const target of ["browser", "bun"]) {
    test(`--target=${target}: the bundle holds the entry's path and its directory's path`, () => {
      const dir = realpathSync(scratch("dirname"));
      writeFiles(dir, { "pkg/a.ts": "console.log(__filename, __dirname);\n" });

      const result = bunBuild(dir, ["pkg/a.ts", `--target=${target}`, "--outdir", "out"]);
      expectForm("C-DIRNAME", RELIANCE, "exit code", result.exitCode, red<number>((v) => v + 1)(0));
      const files = tree(join(dir, "out"));
      expectForm("C-DIRNAME", RELIANCE, "output files", files, red<string[]>((v) => [...v, "x"])(["a.js"]));

      const bundle = readFileSync(join(dir, "out", "a.js"), "utf8");
      const holds = (path: string) => forms(path).some((form) => bundle.includes(form));
      expectForm(
        "C-DIRNAME",
        RELIANCE,
        "the bundle holds the entry's absolute path",
        holds(join(dir, "pkg", "a.ts")),
        red<boolean>((v) => !v)(true),
      );
      expectForm(
        "C-DIRNAME",
        RELIANCE,
        "the bundle holds the entry directory's absolute path",
        holds(join(dir, "pkg")),
        red<boolean>((v) => !v)(true),
      );
    }, SPAWN_TIMEOUT_MS);
  }
});
