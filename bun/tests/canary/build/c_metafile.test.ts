// Canary C-METAFILE (research Part 4, G4; Part 5; E71): pins the form of the `inputs` keys of the
// metafile that `bun build --metafile=<path>` writes, for a bundle and for `--compile`: each key is
// the path of a file Bun read, relative to Bun's working directory, with `/` separators and `..`
// segments for a file outside it, here a file a declared source imports by absolute path. bun.com
// documents the metafile and its `inputs` but not what a key is relative to; relying on this form
// is G4, approved on 2026-12-01. When this fails, revisit the driver's check that Bun read no file
// outside its private directory (G4).

import { describe, test } from "bun:test";
import { readFileSync, realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { bunBuild, expectForm, red, scratch, writeFiles } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 58). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 12.83 /
// 79.33 / 67.37; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ID = "C-METAFILE";
const RELIANCE = "G4: the driver's check that Bun read no file outside its private directory (research G4, E71)";

// The compile case writes an executable of about 100 MB. On a Windows CI runner such a compile
// alone took Bun 1.3 to 1.5 s (C-FLAGS), so the case gets more than Bun's default per-test
// timeout of 5 s, as C-FLAGS' compile case has.
const COMPILE_TIMEOUT_MS = 60_000;

// The keys of the layout below: the import by absolute path is the one outside the working directory.
const KEYS = ["../outside/far.ts", "app/lib.ts", "app/main.ts"];

/**
 * A fresh directory (its real path, as the driver's private directory is) holding `root/`, Bun's
 * working directory, with `app/main.ts` importing `./lib.ts` and, by absolute path, the file
 * `outside/far.ts` beside `root/`.
 */
function layout(): { dir: string; root: string } {
  const dir = realpathSync.native(scratch("c-metafile"));
  const far = join(dir, "outside", "far.ts").replaceAll("\\", "/");
  writeFiles(dir, {
    "outside/far.ts": 'export const far = "far";\n',
    "root/app/lib.ts": 'export const lib = "lib";\n',
    "root/app/main.ts": `import { lib } from "./lib.ts";\nimport { far } from ${JSON.stringify(far)};\nconsole.log(lib, far);\n`,
  });
  return { dir, root: join(dir, "root") };
}

/** The `inputs` keys of the metafile at `path`, sorted. */
function inputKeys(path: string): string[] {
  return Object.keys(JSON.parse(readFileSync(path, "utf8")).inputs).sort();
}

function check(what: string, observed: unknown, expected: unknown): void {
  expectForm(ID, RELIANCE, what, observed, red((value: unknown) => ["altered", value])(expected));
}

describe(ID, () => {
  test("bun build: the inputs keys are relative to the working directory, with / and .. segments", () => {
    const { dir, root } = layout();
    const metafile = join(dir, "meta.json");
    const build = bunBuild(root, ["--outdir=out", `--metafile=${metafile}`, "app/main.ts"]);
    check("exit code", build.exitCode, 0);
    check("the metafile's inputs keys", inputKeys(metafile), KEYS);
  }, SPAWN_TIMEOUT_MS);

  test(
    "bun build --compile: the inputs keys are relative to the working directory, with / and .. segments",
    () => {
      const { dir, root } = layout();
      const metafile = join(dir, "meta.json");
      const out = join(dir, "out");
      const build = bunBuild(root, [
        "--compile",
        `--compile-executable-path=${process.execPath}`,
        `--outfile=${join(out, process.platform === "win32" ? "app.exe" : "app")}`,
        `--metafile=${metafile}`,
        "app/main.ts",
      ]);
      rmSync(out, { recursive: true, force: true });
      check("exit code", build.exitCode, 0);
      check("the metafile's inputs keys", inputKeys(metafile), KEYS);
    },
    COMPILE_TIMEOUT_MS,
  );
});
