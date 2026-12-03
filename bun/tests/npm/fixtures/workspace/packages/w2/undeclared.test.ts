// US4-1: a workspace member cannot import a package only another workspace
// package declares.

import { expect, test } from "bun:test";
import { spawnTarget } from "../../../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 42). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 261.34 /
// 627.89 / 124.01; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("w2 cannot import a, which only the root and w1 declare", async () => {
  const result = await spawnTarget("_main/bun/tests/npm/fixtures/workspace/packages/w2/undeclared");
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toMatch(/Cannot find package 'a'|a\/index\.js is not declared by this target/);
}, SPAWN_TIMEOUT_MS);
