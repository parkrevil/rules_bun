import { expect, test } from "bun:test";
import { spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 7). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 239.89 /
// 522.43 / 168.56; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("a guard error the program catches does not fail the run", async () => {
  const result = await spawnTarget("_main/bun/tests/run/guard/caught");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(result.stdout).toBe("caught\n");
}, SPAWN_TIMEOUT_MS);
