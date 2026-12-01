// A directory a rule produced that holds node_modules/, and one that is a scope directory under
// node_modules/ itself, in the data of a bun_test and a bun_binary that have an npm dependency
// (FR-008; tasks.md T093, T100): the launcher's stale-link check takes each for declared, so each
// program runs and imports a file under it.

import { expect, test } from "bun:test";
import { join } from "node:path";
import { spawnTarget } from "../support/spawn.ts";

const DATA_NPM = join(import.meta.dir, "fixtures", "data_npm");

test("a bun_test with an npm dependency imports a file under node_modules/ of a produced directory in its data", async () => {
  const { embedded } = await import(join(DATA_NPM, "npm_dir", "node_modules", "embedded", "entry.js"));
  expect(embedded).toBe("embedded");
});

test("a bun_test with an npm dependency imports a file of a produced scope directory under node_modules/", async () => {
  const { embedded } = await import(join(DATA_NPM, "node_modules", "@scope", "embedded", "entry.js"));
  expect(embedded).toBe("embedded");
});

test("a bun_binary with an npm dependency runs with such a directory in its data", async () => {
  const result = await spawnTarget("_main/bun/tests/build/fixtures/data_npm/main");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(result.stdout).toEndWith(" embedded embedded\n");
});
