import { expect, test } from "bun:test";
import { spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 22). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 228.45 /
// 399.02 / 185.86; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("bazel run passes on the program's exit code", async () => {
  const result = await spawnTarget("_main/bun/tests/run/exit/exit3");
  expect(result.exitCode).toBe(3);
}, SPAWN_TIMEOUT_MS);
