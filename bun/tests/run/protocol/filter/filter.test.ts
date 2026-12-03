import { expect, test } from "bun:test";
import { join } from "node:path";
import { spawnTarget, testCaseNames } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 14). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 263.77 /
// 546.50 / 119.07; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const MATH = "_main/bun/tests/run/protocol/junit/math_test";

test("a filter with describe labels runs only the named test", async () => {
  const report = join(process.env.TEST_TMPDIR!, "describe.xml");
  const result = await spawnTarget(MATH, {
    env: { TESTBRIDGE_TEST_ONLY: "Math ops adds", XML_OUTPUT_FILE: report },
  });
  expect(result.exitCode).toBe(0);
  expect(testCaseNames(report)).toEqual(["adds"]);
}, SPAWN_TIMEOUT_MS);

test("a filter that matches no test fails and runs nothing", async () => {
  const report = join(process.env.TEST_TMPDIR!, "nomatch.xml");
  const result = await spawnTarget(MATH, {
    env: { TESTBRIDGE_TEST_ONLY: "nomatch", XML_OUTPUT_FILE: report },
  });
  expect(result.exitCode).toBe(1);
  expect(testCaseNames(report)).toEqual([]);
}, SPAWN_TIMEOUT_MS);
