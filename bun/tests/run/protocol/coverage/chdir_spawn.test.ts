import { expect, test } from "bun:test";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnTarget } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 19). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 274.68 /
// 575.34 / 148.20; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("a coverage record that names no declared file fails the test and writes no .dat", async () => {
  const dir = join(process.env.TEST_TMPDIR!, "coverage");
  mkdirSync(dir, { recursive: true });
  const result = await spawnTarget("_main/bun/tests/run/protocol/coverage/coverage_chdir_target_test", {
    env: { COVERAGE_DIR: dir },
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toMatch(
    /\/\/bun\/tests\/run\/protocol\/coverage:coverage_chdir_target_test: coverage record SF:\S.* names no declared file/,
  );
  expect(readdirSync(dir)).toEqual([]);
}, SPAWN_TIMEOUT_MS);
