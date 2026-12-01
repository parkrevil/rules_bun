// A directory a rule produced that holds node_modules/, in the data of a bun_test and a bun_binary
// that have an npm dependency (FR-008; tasks.md T093): the launcher's stale-link check takes the
// directory's node_modules/ for declared, so each program runs and imports a file under it.

import { expect, test } from "bun:test";
import { join } from "node:path";
import { spawnTarget } from "../support/spawn.ts";

const DATA_NPM = join(import.meta.dir, "fixtures", "data_npm");

test("a bun_test with an npm dependency imports a file under node_modules/ of a produced directory in its data", async () => {
  const { embedded } = await import(join(DATA_NPM, "npm_dir", "node_modules", "embedded", "entry.js"));
  expect(embedded).toBe("embedded");
});

test("a bun_binary with an npm dependency runs with such a directory in its data", async () => {
  const result = await spawnTarget("_main/bun/tests/build/fixtures/data_npm/main");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(result.stdout).toEndWith(" embedded\n");
});
