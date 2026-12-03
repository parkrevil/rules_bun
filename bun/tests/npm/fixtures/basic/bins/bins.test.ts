// US6-1: a package's bin entries run as programs, with their arguments.

import { expect, test } from "bun:test";
import { spawnTarget } from "../../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 38). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 238.68 /
// 585.74 / 129.11; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const BASIC = "_main/bun/tests/npm/fixtures/basic/node_modules";

test("a string bin runs with its arguments", async () => {
  const result = await spawnTarget(`${BASIC}/single-bin/bin/single-bin`, { args: ["x", "a b"] });
  expect(result.stderr).toBe("");
  expect(result.exitCode).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual(["x", "a b"]);
}, SPAWN_TIMEOUT_MS);

test("a bin of a scoped package's object bin runs with its arguments", async () => {
  const result = await spawnTarget(`${BASIC}/@scope/s/bin/s-tool`, { args: ["y"] });
  expect(result.stderr).toBe("");
  expect(result.exitCode).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual({ bin: "s-tool", args: ["y"] });
}, SPAWN_TIMEOUT_MS);
