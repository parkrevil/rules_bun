// Canary C-TARGET (research E76, Part 5): pins the two defaults of `--target` that bun_build's
// `target` doc states as the pinned Bun applies them: with `--target` unset and `--format=cjs` the
// bundle is the `--target=browser` one, not the `--target=node` one bun.com gives for `cjs`
// (research S1); and an entry point that starts with a Bun shebang (`#!/usr/bin/env bun`) is
// bundled for `bun` whatever `--target` says. No rule behavior relies on either: the rule passes
// no `--target` when `target` is unset. When this fails, revisit the `target` doc of bun_build.

import { describe, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bunBuild, expectForm, red, scratch, writeFiles } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 60). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 47.31 /
// 203.11 / 266.47; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ID = "C-TARGET";
const RELIANCE = "the target doc of bun_build: browser when unset, also with format = \"cjs\", and bun for a Bun shebang whatever target says (research E76)";

// An entry whose bundle differs by target: `node:path` is a polyfill for browser only.
const SOURCE = 'import path from "node:path";\nconsole.log(path.join("a", "b"), typeof Bun);\n';

/** The bundle `bun build` writes for `entry` with `args`, in a fresh directory holding the entries. */
function bundle(entry: string, args: string[]): string {
  const dir = scratch("c-target");
  writeFiles(dir, { "main.ts": SOURCE, "shebang.ts": `#!/usr/bin/env bun\n${SOURCE}` });
  const build = bunBuild(dir, [entry, ...args, "--outfile=out.js"]);
  expectForm(ID, RELIANCE, `exit code of bun build ${entry} ${args.join(" ")}`, build.exitCode, 0);
  return readFileSync(join(dir, "out.js"), "utf8");
}

const flip = red((value: boolean) => !value);

describe(ID, () => {
  test("--format=cjs with --target unset bundles as --target=browser, not as --target=node", () => {
    const unset = bundle("main.ts", ["--format=cjs"]);
    expectForm(ID, RELIANCE, "unset equals --target=browser", unset === bundle("main.ts", ["--format=cjs", "--target=browser"]), flip(true));
    expectForm(ID, RELIANCE, "unset equals --target=node", unset === bundle("main.ts", ["--format=cjs", "--target=node"]), flip(false));
  }, SPAWN_TIMEOUT_MS);

  test("an entry with a Bun shebang bundles for bun with --target unset, browser or node", () => {
    const bun = bundle("shebang.ts", ["--target=bun"]);
    for (const args of [[], ["--target=browser"], ["--target=node"]]) {
      const label = args.length === 0 ? "unset" : args[0];
      expectForm(ID, RELIANCE, `${label} equals --target=bun`, bundle("shebang.ts", args) === bun, flip(true));
    }
    expectForm(ID, RELIANCE, "a Bun shebang bundle differs from the browser bundle of the same source", bun === bundle("main.ts", ["--target=browser"]), flip(false));
  }, SPAWN_TIMEOUT_MS);
});
