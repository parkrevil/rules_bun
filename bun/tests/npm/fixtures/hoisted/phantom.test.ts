// US1-7 on a lockfile with configVersion 0: rules_bun lays packages out
// isolated whatever the lockfile was written for, so a phantom import fails.

import { expect, test } from "bun:test";
import { spawnTarget } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 34). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 231.61 /
// 577.86 / 230.40; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("a phantom import fails with module-not-found on a hoisted lockfile", async () => {
  const result = await spawnTarget("_main/bun/tests/npm/fixtures/hoisted/phantom");
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toMatch(/Cannot find (package|module) 'b'/);
}, SPAWN_TIMEOUT_MS);
