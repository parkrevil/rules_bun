// Consumers of a bun_build bundle (US1-3, US1-4, FR-005): a bun_test imports the file-mode
// bundle from its data, a bun_binary runs it as its entry point, and the same target built in the
// target and the exec configuration in one build gives two bundles at different paths, each
// working (spec Edge Cases).

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnTarget } from "../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 27). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 263.30 /
// 625.40 / 129.27; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("a bun_test imports the bundle from its data", async () => {
  const bundle = await import(join(import.meta.dir, "fixtures", "basic", "bundle.js"));
  expect(bundle.greeting()).toBe("hello world 4");
});

test("a bun_binary runs the bundle as its entry point", async () => {
  const result = await spawnTarget("_main/bun/tests/build/fixtures/basic/serve");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(result.stdout).toBe("basic: hello world 4\n");
}, SPAWN_TIMEOUT_MS);

test("the bundle built in the target and the exec configuration lies at two paths and works in each", async () => {
  const dir = join(import.meta.dir, "basic_both_configs");
  const paths = JSON.parse(readFileSync(join(dir, "paths.json"), "utf8")) as Record<string, string>;
  expect(paths.target).not.toBe(paths.exec);
  for (const config of ["target", "exec"]) {
    const bundle = await import(join(dir, `${config}.js`));
    expect(bundle.greeting(), config).toBe("hello world 4");
  }
});

test("a file-mode linked map lies beside its bundle, with the sources the oracle writes", async () => {
  const dir = join(import.meta.dir, "fixtures", "sourcemap");
  const bundle = readFileSync(join(dir, "file_linked.js"), "utf8");
  expect(bundle.trimEnd().split("\n").pop()).toBe("//# sourceMappingURL=file_linked.js.map");
  const map = JSON.parse(readFileSync(join(dir, "file_linked.js.map"), "utf8")) as { sources: string[] };
  // Relative to the output directory <bin dir>/<package>, as the oracle writes them (data-model.md,
  // sourcemap row; research E64): no absolute path, one source per declared module.
  expect(map.sources.every((source) => source.startsWith("../"))).toBe(true);
  expect(map.sources.map((source) => source.replace(/^(\.\.\/)+/, "")).sort()).toEqual([
    "bun/tests/build/fixtures/sourcemap/main.ts",
    "bun/tests/build/fixtures/sourcemap/sub/b.ts",
  ]);
});

test("a bundle with external packages runs with the packages in deps", async () => {
  const result = await spawnTarget("_main/bun/tests/build/fixtures/external/run_external");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(result.stdout).toBe("external: hello world 4\n");
}, SPAWN_TIMEOUT_MS);

test("a bundle with external packages fails without them, naming the package", async () => {
  const result = await spawnTarget("_main/bun/tests/build/fixtures/external/run_external_nodeps");
  expect(result.exitCode).not.toBe(0);
  expect(result.stdout + result.stderr).toContain("bundle-esm");
}, SPAWN_TIMEOUT_MS);
