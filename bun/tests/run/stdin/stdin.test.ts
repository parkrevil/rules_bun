import { expect, test } from "bun:test";
import { spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 3). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 307.62 /
// 548.22 / 149.83; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("the program reads its standard input", async () => {
  const result = await spawnTarget("_main/bun/tests/run/stdin/cat", { stdin: "ping\n" });
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toBe("ping\n");
}, SPAWN_TIMEOUT_MS);
