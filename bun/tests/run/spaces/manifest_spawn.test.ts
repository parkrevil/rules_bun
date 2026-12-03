import { expect, test } from "bun:test";
import { executable, rlocation, spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 8). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 153.13 /
// 292.44 / 139.42; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("paths with a space resolve through the runfiles manifest only", async () => {
  // Bazel names the manifest after the executable, which is `<name>.exe` on Windows.
  const manifest = rlocation(`${executable("_main/bun/tests/run/spaces/spaces_test")}.runfiles_manifest`);
  const result = await spawnTarget("_main/bun/tests/run/spaces/spaces_test", {
    env: { RUNFILES_DIR: undefined, RUNFILES_MANIFEST_FILE: manifest },
  });
  expect(result.stderr).not.toContain("is not in the runfiles manifest");
  expect(result.exitCode).toBe(0);
  expect(result.stdout + result.stderr).toContain("manifest assertion ran");
}, SPAWN_TIMEOUT_MS);
