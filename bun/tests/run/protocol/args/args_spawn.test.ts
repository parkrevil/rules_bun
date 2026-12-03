import { expect, test } from "bun:test";
import { spawnTarget } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 17). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 418.13 /
// 728.24 / 319.98; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("runtime arguments reach bun test", async () => {
  const result = await spawnTarget("_main/bun/tests/run/protocol/args/slow_test", { args: ["--timeout=50"] });
  expect(result.exitCode).not.toBe(0);
  expect(result.stdout + result.stderr).toContain("timed out");
}, SPAWN_TIMEOUT_MS);

test("without a timeout argument the test passes", async () => {
  const result = await spawnTarget("_main/bun/tests/run/protocol/args/slow_test");
  expect(result.exitCode).toBe(0);
}, SPAWN_TIMEOUT_MS);
