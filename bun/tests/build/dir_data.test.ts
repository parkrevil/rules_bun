// A directory a rule produced, in data (FR-008, research R11): bun_library and bun_binary copy it
// with its files into the copy tree, and the load guard admits the files under it.

import { expect, test } from "bun:test";
import { join } from "node:path";
import { spawnTarget } from "../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 29). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 239.33 /
// 373.31 / 139.70; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("a bun_test imports a file of a produced directory in a bun_library dep's data", async () => {
  const main = await import(join(import.meta.dir, "fixtures", "multi", "multi_dir", "x", "main.js"));
  expect(main.x).toBe("x shared");
});

test("a bun_binary imports a file of a produced directory in its data", async () => {
  const result = await spawnTarget("_main/bun/tests/build/dir_data_bin");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(result.stdout).toBe("x shared\n");
}, SPAWN_TIMEOUT_MS);
