import { expect, test } from "bun:test";
import { spawnTarget } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 36). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 240.17 /
// 1033.71 / 114.80; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000
// ms.
const SPAWN_TIMEOUT_MS = 10_000;

test("a package does not resolve outside the package that links it", async () => {
  const result = await spawnTarget("_main/bun/tests/npm/fixtures/scope_sibling/main");
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toMatch(/Cannot find (package|module) 'a'/);
}, SPAWN_TIMEOUT_MS);
