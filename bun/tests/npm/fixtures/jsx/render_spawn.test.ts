// The JSX program fails when the markup differs (US1-2).

import { expect, test } from "bun:test";
import { spawnTarget } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 35). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 335.45 /
// 647.10 / 210.82; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("render exits non-zero naming the mismatch when other markup is expected", async () => {
  const result = await spawnTarget("_main/bun/tests/npm/fixtures/jsx/render", { args: ["<p>other</p>"] });
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toContain("markup mismatch");
}, SPAWN_TIMEOUT_MS);
