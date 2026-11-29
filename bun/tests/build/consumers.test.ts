// Consumers of a bun_build bundle (US1-3, US1-4, FR-005): a bun_test imports the file-mode
// bundle from its data, a bun_binary runs it as its entry point, and the same target built in the
// target and the exec configuration in one build gives two bundles at different paths, each
// working (spec Edge Cases).

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnTarget } from "../support/spawn.ts";

test("a bun_test imports the bundle from its data", async () => {
  const bundle = await import(join(import.meta.dir, "fixtures", "basic", "bundle.js"));
  expect(bundle.greeting()).toBe("hello world 4");
});

test("a bun_binary runs the bundle as its entry point", async () => {
  const result = await spawnTarget("_main/bun/tests/build/fixtures/basic/serve");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(result.stdout).toBe("basic: hello world 4\n");
});

test("the bundle built in the target and the exec configuration lies at two paths and works in each", async () => {
  const dir = join(import.meta.dir, "basic_both_configs");
  const paths = JSON.parse(readFileSync(join(dir, "paths.json"), "utf8")) as Record<string, string>;
  expect(paths.target).not.toBe(paths.exec);
  for (const config of ["target", "exec"]) {
    const bundle = await import(join(dir, `${config}.js`));
    expect(bundle.greeting(), config).toBe("hello world 4");
  }
});
