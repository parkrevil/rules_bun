// A directory a rule produced, in data (FR-008, research R11): bun_library and bun_binary copy it
// with its files into the copy tree, and the load guard admits the files under it.

import { expect, test } from "bun:test";
import { join } from "node:path";
import { spawnTarget } from "../support/spawn.ts";

test("a bun_test imports a file of a produced directory in a bun_library dep's data", async () => {
  const main = await import(join(import.meta.dir, "fixtures", "multi", "multi_dir", "x", "main.js"));
  expect(main.x).toBe("x shared");
});

test("a bun_binary imports a file of a produced directory in its data", async () => {
  const result = await spawnTarget("_main/bun/tests/build/dir_data_bin");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(result.stdout).toBe("x shared\n");
});
