import { expect, test } from "bun:test";
import { join } from "node:path";

test("the compiled executable runs with its arguments (SC-007)", () => {
  const executable = join(import.meta.dir, process.platform === "win32" ? "hello.exe" : "hello");
  const result = Bun.spawnSync([executable, "a", "b"], { stdout: "pipe", stderr: "pipe" });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  expect(result.stdout.toString()).toBe("a,b\n");
});
