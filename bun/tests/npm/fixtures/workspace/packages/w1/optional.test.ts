// US4-6: w1's optional dependency native-linux-x64 (os linux, cpu x64) is
// carried on Linux x64 only; elsewhere importing it fails with Bun's
// module-not-found error.

import { expect, test } from "bun:test";
import { spawnTarget } from "../../../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 43). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 251.80 /
// 470.01 / 169.28; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("the optional dependency loads only on its platform", async () => {
  const result = await spawnTarget("_main/bun/tests/npm/fixtures/workspace/packages/w1/optional");
  if (process.platform === "linux" && process.arch === "x64") {
    expect(result.stderr).toBe("");
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("native-linux-x64\n");
  } else {
    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain("Cannot find package 'native-linux-x64'");
  }
}, SPAWN_TIMEOUT_MS);
