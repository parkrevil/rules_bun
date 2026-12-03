// The launcher writes its start time to the file RULES_BUN_LAUNCH_TIMESTAMP
// names (test-only, FR-037), so launcher start can be measured up to a
// program's first line.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 21). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 258.65 /
// 473.30 / 133.31; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("the launcher writes its start time before the program runs", async () => {
  const file = join(process.env.TEST_TMPDIR!, "launch-timestamp");
  const result = await spawnTarget("_main/bun/tests/run/timestamp/elapsed", {
    env: { RULES_BUN_LAUNCH_TIMESTAMP: file },
  });
  expect(result.exitCode, result.stderr).toBe(0);
  expect(readFileSync(file, "utf8")).toMatch(/^\d+$/);
  expect(Number(result.stdout.trim())).toBeGreaterThanOrEqual(0);
}, SPAWN_TIMEOUT_MS);
