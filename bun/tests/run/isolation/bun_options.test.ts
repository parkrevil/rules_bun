import { expect, test } from "bun:test";
import { rlocation, spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 11). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 19.47 /
// 35.00 / 69.61; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("BUN_OPTIONS fails the launch before the program runs", async () => {
  const result = await spawnTarget("_main/bun/tests/run/isolation/probe", { env: { BUN_OPTIONS: "--define=X:1" } });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("BUN_OPTIONS");
  expect(result.stdout).toBe("");
}, SPAWN_TIMEOUT_MS);

test("BUN_OPTIONS fails a bun_test before the tests run", async () => {
  const result = await spawnTarget("_main/bun/tests/run/isolation/probe_test", {
    env: { BUN_OPTIONS: "--define=X:1" },
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("BUN_OPTIONS");
  expect(result.stderr).not.toContain("probe.test.ts");
}, SPAWN_TIMEOUT_MS);

test("launcher.js itself rejects BUN_OPTIONS before it reads the launch configuration", () => {
  const result = Bun.spawnSync(
    [process.execPath, rlocation("_main/bun/private/launcher.js"), "missing.launch.json"],
    { env: { ...process.env, BUN_OPTIONS: "--define=X:1" } },
  );
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain("rules_bun: BUN_OPTIONS is set");
}, SPAWN_TIMEOUT_MS);
