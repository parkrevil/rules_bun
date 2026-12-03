import { expect, test } from "bun:test";
import { spawnTarget } from "../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 1). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 248.89 /
// 504.11 / 130.59; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("a failing bun_test exits non-zero and names the failing test", async () => {
  const result = await spawnTarget("_main/bun/tests/run/failing_test");
  expect(result.exitCode).not.toBe(0);
  expect(result.stdout + result.stderr).toContain("fails on purpose");
}, SPAWN_TIMEOUT_MS);
