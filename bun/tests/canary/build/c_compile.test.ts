// Canary C-COMPILE (research R10, E17-E22, E37, E56, E57, E66; Part 4, D2 (3)): pins three forms of
// `bun build --compile` with `--compile-executable-path`: the pinned `bun.exe` as the base executable
// of a `bun-windows-x64` build whose `--outfile` ends in `.exe` (kept as named), its entry importing a
// PNG named by `--asset-naming`, of which Bun writes no file (E85, T121); an executable built
// for the host's Linux target with `--sourcemap=external`, which run alone, without the `app.map` Bun
// wrote beside it, prints a stack naming the source file; and one built with `--splitting` and
// `--sourcemap=external` from an entry with a dynamic import, which run alone prints the export and
// exits 0. Each build leaves its
// empty `BUN_INSTALL_CACHE_DIR` empty. Since T125 the files Bun writes beside an executable built with
// a source map are pinned too, `app.map` and, with `--splitting`, a map per chunk, which
// bun_compile's doc names; the rule ignores them (research E87). When this fails, revisit bun_compile's base executable, its .exe output name, the
// one-file output with `sourcemap` and `splitting` (research R10) and `asset_naming`'s doc.

import { afterEach, describe, test } from "bun:test";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { rlocation } from "../../support/spawn";
import { bunBuild, expectForm, red, runAlone, scratch, writeFiles } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 61). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 398.38 /
// n/a (incompatible) / n/a (incompatible); five times the slowest, at least 5,000 ms, rounded up to
// a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ID = "C-COMPILE";
const RELIANCE =
  "bun_compile's base executable, its .exe output, the executable as its only output with sourcemap and splitting (research R10), and asset_naming's doc that Bun writes no asset file (E85)";

const SOURCES = {
  "d/thrower.ts": `export function thrower() {
  throw new Error("boom");
}
`,
  "d/app.ts": `import { thrower } from "./thrower.ts";
try {
  thrower();
} catch (error) {
  console.log((error as Error).stack);
}
`,
  "d/split.ts": `const lazy = await import("./lazy.ts");
console.log(lazy.two);
`,
  "d/lazy.ts": "export const two = 2;\n",
  "d/asset.ts": 'import logo from "./logo.png";\nconsole.log(logo);\n',
  "d/logo.png": "PNG",
};

function hostTarget(): string {
  if (process.arch === "x64") return "bun-linux-x64";
  if (process.arch === "arm64") return "bun-linux-arm64";
  throw new Error(`${ID}: unsupported host architecture ${process.arch}; the canary knows x64 and arm64`);
}

function check(what: string, observed: unknown, expected: unknown): void {
  expectForm(ID, RELIANCE, what, observed, red((value: unknown) => ["altered", value])(expected));
}

// Output directories, removed after each test so that a failed check leaves no executable behind.
const outputs: string[] = [];

function output(prefix: string): string {
  const dir = scratch(prefix);
  outputs.push(dir);
  return dir;
}

function sources(): string {
  const dir = scratch("c-compile-src");
  writeFiles(dir, SOURCES);
  return dir;
}

describe(ID, () => {
  afterEach(() => {
    for (const dir of outputs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  // Its entry imports a PNG named by --asset-naming: Bun embeds the asset and writes no file for it,
  // as bun_compile's asset_naming doc states (research E85; tasks.md T121).
  test("--compile for bun-windows-x64 with the pinned bun.exe keeps the .exe outfile as named and writes no asset file", () => {
    const out = output("c-compile-win");
    const build = bunBuild(sources(), [
      "--compile",
      "--target=bun-windows-x64",
      `--compile-executable-path=${rlocation("+bun+bun_windows-x64/bun.exe")}`,
      "--asset-naming=[name].[ext]",
      `--outfile=${join(out, "app.exe")}`,
      "d/asset.ts",
    ]);
    const exists = existsSync(join(out, "app.exe"));
    const files = readdirSync(out);
    rmSync(out, { recursive: true, force: true });
    check("exit code", build.exitCode, 0);
    check("app.exe exists", exists, true);
    check("the files in the output directory", files, ["app.exe"]);
    check("files in the empty BUN_INSTALL_CACHE_DIR", readdirSync(build.cache), []);
  }, SPAWN_TIMEOUT_MS);

  test("an executable built with --sourcemap=external names the source file in its stack run alone", () => {
    const out = output("c-compile-map");
    const build = bunBuild(sources(), [
      "--compile",
      `--target=${hostTarget()}`,
      `--compile-executable-path=${process.execPath}`,
      "--sourcemap=external",
      `--outfile=${join(out, "app")}`,
      "d/app.ts",
    ]);
    check("exit code", build.exitCode, 0);
    check("files in the empty BUN_INSTALL_CACHE_DIR", readdirSync(build.cache), []);
    // Bun writes the map beside the executable, which bun_compile's doc names and ignores (E87; T125).
    check("the files Bun wrote", readdirSync(out).sort(), ["app", "app.map"]);
    const run = runAlone(join(out, "app"));
    check("exit code of the run", run.exitCode, 0);
    check("the stack names d/thrower.ts", (run.stdout + run.stderr).includes("d/thrower.ts"), true);
  }, SPAWN_TIMEOUT_MS);

  test("an executable built with --splitting and a source map prints the export of its dynamic import run alone", () => {
    const out = output("c-compile-split");
    const build = bunBuild(sources(), [
      "--compile",
      `--target=${hostTarget()}`,
      `--compile-executable-path=${process.execPath}`,
      "--splitting",
      "--sourcemap=external",
      `--outfile=${join(out, "app")}`,
      "d/split.ts",
    ]);
    check("exit code", build.exitCode, 0);
    check("files in the empty BUN_INSTALL_CACHE_DIR", readdirSync(build.cache), []);
    // Bun writes the executable's map and a map per chunk beside it, which bun_compile's doc names
    // and ignores (E87; T125).
    const written = readdirSync(out).sort();
    check("the files Bun wrote", written.map((name) => name.replace(/^lazy-\w+\.js\.map$/, "lazy-<hash>.js.map")), [
      "app",
      "app.map",
      "lazy-<hash>.js.map",
    ]);
    const run = runAlone(join(out, "app"));
    check("exit code of the run", run.exitCode, 0);
    check("stdout of the run", run.stdout.trim(), "2");
  }, SPAWN_TIMEOUT_MS);
});
