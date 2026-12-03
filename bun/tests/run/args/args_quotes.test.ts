import { expect, test } from "bun:test";
import { spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 24). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 248.21 /
// 519.69 / n/a (incompatible); five times the slowest, at least 5,000 ms, rounded up to a multiple
// of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

// Not run on Windows: the hermetic-launcher stub splits arguments containing `"`
// there (hermeticbuild/hermetic-launcher#80, G1).
test("arguments containing quotes arrive unchanged", async () => {
  const args = ['"q"', 'a"b', 'a\\"b'];
  const result = await spawnTarget("_main/bun/tests/run/args/echo", { args });
  expect(result.exitCode).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual({ argv: args, main: true });
}, SPAWN_TIMEOUT_MS);
