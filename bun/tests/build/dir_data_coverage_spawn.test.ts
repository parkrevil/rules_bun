// Coverage of a bun_test that imports a file of a produced directory in its data (FR-008; tasks.md
// T104), run with COVERAGE_DIR as `bazel coverage` runs it: the launcher maps the record of the
// file's copy to the file under the produced directory's path, as it maps a declared copy to its
// original's path.

import { expect, test } from "bun:test";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnTarget } from "../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 30). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 238.30 /
// 1344.81 / 120.80; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 10_000;

test("the record of a produced directory's file names it under the directory's path", async () => {
  const dir = join(process.env.TEST_TMPDIR!, "coverage");
  mkdirSync(dir, { recursive: true });
  const result = await spawnTarget("_main/bun/tests/build/dir_data_coverage_target_test", {
    env: { COVERAGE_DIR: dir },
  });
  expect(result.exitCode, result.stderr).toBe(0);

  const files = readdirSync(dir);
  expect(files.length).toBe(1);
  const records = readFileSync(join(dir, files[0]), "utf8")
    .split("\n")
    .filter((line) => line.startsWith("SF:"));
  const directoryFile = /^SF:bazel-out\/[^/]+\/bin\/bun\/tests\/build\/fixtures\/multi\/multi_dir\/x\/main\.js$/;
  expect(records.some((record) => directoryFile.test(record)), records.join("\n")).toBe(true);
  expect(records.filter((record) => record.includes("launcher.js") || record.includes(".bun/"))).toEqual([]);
}, SPAWN_TIMEOUT_MS);
