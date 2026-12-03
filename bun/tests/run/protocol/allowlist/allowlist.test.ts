import { expect, test } from "bun:test";
import { spawnTarget } from "../../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 16). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 238.64 /
// 742.27 / 125.07; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const TARGET = "_main/bun/tests/run/protocol/allowlist/target_test";

const ALLOWED = [
  "--timeout=5000",
  "--rerun-each=1",
  "--retry=0",
  "--concurrent",
  "--randomize",
  "--seed=1",
  "--bail",
  "--bail=1",
  "--max-concurrency=2",
  "--todo",
  "--isolate",
  "--smol",
  "--conditions=x",
  "--prefer-offline",
  "--frozen-lockfile",
];

const REJECTED = [
  "x.test.ts",
  "--",
  "-talpha",
  "-uts",
  "-r./x.ts",
  "--path-ignore-patterns=x",
  "--changed",
  "--test-name-pattern=x",
  "--reporter=junit",
  "--dots",
  "--coverage",
  "--shard=1/1",
  "-u",
  "--update-snapshots",
  "--env-file=x",
  "--preload=x",
  "--config=x",
  "--parallel",
  "--no-isolate",
  "--watch",
  "--inspect",
  "--define=a:b",
  "--loader=.js:text",
  "--tsconfig-override=x",
  "--timings",
];

for (const arg of ALLOWED) {
  test(`allowed argument ${arg} is accepted`, async () => {
    const result = await spawnTarget(TARGET, { args: [arg] });
    expect(result.stderr).not.toContain("is not allowed");
    expect(result.exitCode).toBe(0);
  }, SPAWN_TIMEOUT_MS);
}

for (const arg of REJECTED) {
  test(`argument ${arg} is rejected with an English error naming it`, async () => {
    const result = await spawnTarget(TARGET, { args: [arg] });
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain(`bun_test argument ${JSON.stringify(arg)} is not allowed`);
  }, SPAWN_TIMEOUT_MS);
}
