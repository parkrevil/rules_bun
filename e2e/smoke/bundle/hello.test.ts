import { expect, test } from "bun:test";
import { join } from "node:path";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 97). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 6.69 /
// 98.95 / 443.57; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("the compiled executable runs with its arguments (SC-007)", () => {
  const executable = join(import.meta.dir, process.platform === "win32" ? "hello.exe" : "hello");
  const result = Bun.spawnSync([executable, "a", "b"], { stdout: "pipe", stderr: "pipe" });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  expect(result.stdout.toString()).toBe("a,b\n");
}, SPAWN_TIMEOUT_MS);
