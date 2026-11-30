// bun_build on a lockfile with configVersion 0, the setting of Bun's hoisted installs (feature 008,
// LD-3): the package b gets the isolated layout, so the source map names its store entry
// node_modules/.bun/b@1.0.0/node_modules/b under the lockfile's directory, where a hoisted install
// writes node_modules/b.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const DIR = join(import.meta.dir, "..", "npm", "fixtures", "hoisted");

test("a package of a hoisted lockfile is bundled from its isolated store entry", () => {
  const map = JSON.parse(readFileSync(join(DIR, "bundle.js.map"), "utf8")) as { sources: string[] };
  expect(map.sources.map((source) => source.replace(/^(\.\.\/)+/, "")).sort()).toEqual([
    "bun/tests/npm/fixtures/hoisted/bundle_main.ts",
    "bun/tests/npm/fixtures/hoisted/node_modules/.bun/b@1.0.0/node_modules/b/index.js",
  ]);
});

test("the bundle of a hoisted lockfile's package works", async () => {
  const bundle = await import(join(DIR, "bundle.js"));
  expect(bundle.value).toBe("b@1.0.0");
});
