// Canary C17 (FR-009, FR-010): pins that the toolchain's Bun drops a `--`
// directly after the entry point and keeps one that is not first, when run as
// the launcher runs a bun_binary (`--no-env-file`, an absolute entry point).
// When this fails, revisit the launcher's refusal of a leading `--`
// (bun/private/launcher.js, bun_binary doc).

import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 50). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 9.58 /
// 27.50 / 37.46; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const MESSAGE = "revisit the launcher's refusal of a leading `--` (bun/private/launcher.js, bun_binary doc)";

// RULES_BUN_CANARY_RED=1 alters the expectation, so the canary is seen failing
// (the convention of bun/tests/canary/npm/support.ts).
const RED = Boolean(process.env.RULES_BUN_CANARY_RED);

const cases: [string, string[], string][] = [
  ["a -- directly after the entry point is dropped", ["--", "x"], RED ? '["--","x"]' : '["x"]'],
  ["a -- after another argument is kept", ["a", "--", "b"], '["a","--","b"]'],
];

for (const [name, args, expected] of cases) {
  test(name, () => {
    const dir = mkdtempSync(join(process.env.TEST_TMPDIR!, "c17-"));
    const script = join(dir, "args.js");
    writeFileSync(script, "console.log(JSON.stringify(process.argv.slice(2)));\n");
    const result = Bun.spawnSync([process.execPath, "--no-env-file", script, ...args], { cwd: dir });
    const observed = { stdout: result.stdout.toString().trim(), exitCode: result.exitCode };
    expect(observed, `${MESSAGE}; observed ${JSON.stringify(observed)}`).toEqual({ stdout: expected, exitCode: 0 });
  }, SPAWN_TIMEOUT_MS);
}
