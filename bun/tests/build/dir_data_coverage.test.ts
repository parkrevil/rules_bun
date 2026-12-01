// Imports a file of the produced directory multi_dir through a bun_library dep's data (FR-008);
// run with COVERAGE_DIR by dir_data_coverage_test (tasks.md T104).

import { expect, test } from "bun:test";
import { join } from "node:path";

test("imports a file of a produced directory in a bun_library dep's data", async () => {
  const main = await import(join(import.meta.dir, "fixtures", "multi", "multi_dir", "x", "main.js"));
  expect(main.x).toBe("x shared");
});
