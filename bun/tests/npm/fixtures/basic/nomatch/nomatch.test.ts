import { expect, test } from "bun:test";
import { spawnTarget } from "../../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 39). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 236.36 /
// 495.77 / 186.79; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("nomatch finds no optional package on this platform", async () => {
  const result = await spawnTarget("_main/bun/tests/npm/fixtures/basic/nomatch/nomatch");
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toContain("nomatch: no optional package matches this platform");
}, SPAWN_TIMEOUT_MS);
