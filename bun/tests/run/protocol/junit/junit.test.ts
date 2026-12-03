import { expect, test } from "bun:test";
import { join } from "node:path";
import { spawnTarget, testCaseNames } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 20). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 256.27 /
// 603.62 / 157.02; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("XML_OUTPUT_FILE receives a JUnit report with every test", async () => {
  const report = join(process.env.TEST_TMPDIR!, "junit.xml");
  const result = await spawnTarget("_main/bun/tests/run/protocol/junit/math_test", {
    env: { XML_OUTPUT_FILE: report },
  });
  expect(result.exitCode).toBe(0);
  expect(testCaseNames(report).sort()).toEqual(["adds", "other", "subtracts"]);
}, SPAWN_TIMEOUT_MS);
