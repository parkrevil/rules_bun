import { expect, test } from "bun:test";
import { spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 23). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 265.52 /
// 661.42 / 281.92; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const CASES: string[][] = [[""], ["a b"], ["", "a b", ""], ["--config=z"], ["--config=z", "x"]];

for (const args of CASES) {
  test(`arguments ${JSON.stringify(args)} arrive unchanged`, async () => {
    const result = await spawnTarget("_main/bun/tests/run/args/echo", { args });
    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({ argv: args, main: true });
  }, SPAWN_TIMEOUT_MS);
}

for (const args of [["--", "x"], ["--"]]) {
  test(`a leading "--" in ${JSON.stringify(args)} fails with an English error`, async () => {
    const result = await spawnTarget("_main/bun/tests/run/args/echo", { args });
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain('"--" as the first program argument');
    expect(result.stderr).toContain("Bun 1.4.4 drops");
  }, SPAWN_TIMEOUT_MS);
}
