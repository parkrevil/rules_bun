// US1-7: a package cannot load a package it does not declare, even one the
// target itself declares; here no source-tree node_modules exists.

import { expect, test } from "bun:test";
import { spawnTarget } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 37). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 248.83 /
// 597.15 / 151.14; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("a phantom import fails with module-not-found", async () => {
  const result = await spawnTarget("_main/bun/tests/npm/fixtures/basic/phantom");
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toMatch(/Cannot find (package|module) 'b'/);
}, SPAWN_TIMEOUT_MS);
