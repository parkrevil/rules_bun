import { expect, test } from "bun:test";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnTarget } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 18). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 246.11 /
// 1472.58 / 112.05; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000
// ms.
const SPAWN_TIMEOUT_MS = 10_000;

test("COVERAGE_DIR receives one bunlcov_<uuid>.dat naming the source by its path", async () => {
  const dir = join(process.env.TEST_TMPDIR!, "coverage");
  mkdirSync(dir, { recursive: true });
  const result = await spawnTarget("_main/bun/tests/run/protocol/coverage/coverage_target_test", {
    env: { COVERAGE_DIR: dir },
  });
  expect(result.exitCode).toBe(0);

  const files = readdirSync(dir);
  expect(files.length).toBe(1);
  expect(files[0]).toMatch(/^bunlcov_[0-9a-f-]{36}\.dat$/);

  const records = readFileSync(join(dir, files[0]), "utf8")
    .split("\n")
    .filter((line) => line.startsWith("SF:"));
  expect(records).toContain("SF:bun/tests/run/protocol/coverage/covered.ts");
  expect(records.filter((r) => r.includes("launcher.js") || r.includes(".bun/"))).toEqual([]);
}, SPAWN_TIMEOUT_MS);
