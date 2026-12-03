// US1-5: a package the lockfile lists but the target does not reach cannot be
// imported.

import { expect, test } from "bun:test";
import { spawnTarget } from "../../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 40). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 238.99 /
// 630.56 / 137.15; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("importing a package the target does not depend on fails", async () => {
  const result = await spawnTarget("_main/bun/tests/npm/fixtures/basic/undeclared/undeclared");
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toMatch(/Cannot find package 'c'|c\/index\.js is not declared by this target/);
}, SPAWN_TIMEOUT_MS);
