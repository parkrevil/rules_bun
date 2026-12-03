import { expect, test } from "bun:test";
import { executable, rlocation, spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 25). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 236.11 /
// 637.95 / 219.58; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const MISSING = "Cannot find module './undeclared.ts'";

// Bazel's runfiles manifest only, without the runfiles directory. Bazel names it
// after the executable, which is `<name>.exe` on Windows.
function manifestOnly(target: string) {
  const manifest = rlocation(`${executable(`_main/bun/tests/run/tree/${target}`)}.runfiles_manifest`);
  return { env: { RUNFILES_DIR: undefined, RUNFILES_MANIFEST_FILE: manifest } };
}

test("an undeclared sibling file cannot be imported", async () => {
  const result = await spawnTarget("_main/bun/tests/run/tree/sibling");
  expect(result.exitCode).not.toBe(0);
  expect(result.stdout).not.toContain("undeclared");
  expect(result.stderr).toContain(MISSING);
}, SPAWN_TIMEOUT_MS);

test("an undeclared sibling file cannot be imported through the manifest", async () => {
  const result = await spawnTarget("_main/bun/tests/run/tree/sibling", manifestOnly("sibling"));
  expect(result.exitCode).not.toBe(0);
  expect(result.stdout).not.toContain("undeclared");
  expect(result.stderr).toContain(MISSING);
}, SPAWN_TIMEOUT_MS);

test("a test cannot import an undeclared sibling file", async () => {
  const result = await spawnTarget("_main/bun/tests/run/tree/sibling_test");
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toContain(MISSING);
}, SPAWN_TIMEOUT_MS);

test("a test cannot import an undeclared sibling file through the manifest", async () => {
  const result = await spawnTarget("_main/bun/tests/run/tree/sibling_test", manifestOnly("sibling_test"));
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toContain(MISSING);
}, SPAWN_TIMEOUT_MS);
