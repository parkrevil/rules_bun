import { expect, test } from "bun:test";
import { spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 2). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 357.55 /
// 461.48 / 317.41; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("a command line longer than 32,767 characters fails before Bun starts", async () => {
  const result = await spawnTarget("_main/bun/tests/run/length/long_cmdline_test");
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toMatch(/\/\/bun\/tests\/run\/length:long_cmdline_test: .*\b\d{5,}\b.*\b32767\b/);
}, SPAWN_TIMEOUT_MS);
