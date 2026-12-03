import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawnTarget, testCaseNames } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 15). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 492.52 /
// 993.76 / 249.16; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

// bun:test's per-test timeout for the test below that runs four shards (feature 009 research R7,
// Part 4 row 15). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms):
// 958.75 / 2133.37 / 433.81; five times the slowest, at least 5,000 ms, rounded up to a multiple of
// 5,000 ms.
const FOUR_SHARDS_TIMEOUT_MS = 15_000;

const TARGET = "_main/bun/tests/run/protocol/shard/shard_target_test";
const ALL = ["a one", "a two", "b one", "b two", "c one", "c two"];

async function runShard(total: number, index: number, label: string, filter?: string) {
  const dir = process.env.TEST_TMPDIR!;
  const report = join(dir, `${label}-${index}.xml`);
  const status = join(dir, `${label}-${index}.status`);
  const result = await spawnTarget(TARGET, {
    env: {
      TEST_TOTAL_SHARDS: String(total),
      TEST_SHARD_INDEX: String(index),
      TEST_SHARD_STATUS_FILE: status,
      XML_OUTPUT_FILE: report,
      TESTBRIDGE_TEST_ONLY: filter,
    },
  });
  return { ...result, ran: testCaseNames(report), status: existsSync(status) };
}

test("two shards together run every test exactly once", async () => {
  const first = await runShard(2, 0, "two");
  const second = await runShard(2, 1, "two");
  expect(first.exitCode).toBe(0);
  expect(second.exitCode).toBe(0);
  expect([...first.ran, ...second.ran].sort()).toEqual(ALL);
  expect(first.status).toBe(true);
  expect(second.status).toBe(true);
}, SPAWN_TIMEOUT_MS);

test("a shard that gets no file passes", async () => {
  const runs = [];
  for (let index = 0; index < 4; index++) runs.push(await runShard(4, index, "four"));
  const empty = runs.filter((r) => r.ran.length === 0);
  expect(empty.length).toBe(1);
  expect(empty[0].exitCode).toBe(0);
  expect(runs.flatMap((r) => r.ran).sort()).toEqual(ALL);
}, FOUR_SHARDS_TIMEOUT_MS);

for (const index of [0, 1]) {
  test(`filtering shard ${index} of a sharded bun_test fails with an English error`, async () => {
    const result = await runShard(2, index, "filtered", "a one");
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("filtering a sharded bun_test is not supported");
    expect(result.ran).toEqual([]);
    expect(result.status).toBe(false);
  }, SPAWN_TIMEOUT_MS);
}
