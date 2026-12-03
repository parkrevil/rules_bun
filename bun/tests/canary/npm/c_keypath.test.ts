// Canary C-KEYPATH (FR-024, research L8): a packages key is the path in Bun's
// hoisted tree: `c/b` is b as resolved under c, `w1/q` is q as resolved in
// workspace w1 (keyed by its package name), and a scoped package nested under a
// scoped package joins the two names with "/".

import { test } from "bun:test";
import { canaryFail, keysOf, LOCKFILE_SOURCE, manifest, red, runInstall } from "./support.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 84). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 80.66 /
// 256.58 / 118.70; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const READER = "split_key in bun/private/lockfile.bzl and _find_resolution in bun/private/bun_lockfile.bzl";

test("keys encode the hoisted tree", async () => {
  const { lock } = await runInstall(
    {
      "package.json": manifest({
        name: "c-keypath",
        workspaces: ["packages/*"],
        dependencies: { b: "1.0.0", c: "1.0.0", q: "1.0.0", "@scope/dep": "1.0.0", "@scope/dep-user": "1.0.0" },
      }),
      "packages/w1/package.json": manifest({ name: "w1", version: "1.0.0", dependencies: { q: "2.0.0" } }),
    },
    // Red: the root takes b@2.0.0, so c's b is hoisted.
    { alter: red({ files: (f) => ({ ...f, "package.json": f["package.json"].replace('"b": "1.0.0"', '"b": "2.0.0"') }) }) },
  );
  const expected = { "b@2.0.0": ["c/b"], "q@2.0.0": ["w1/q"], "@scope/dep@2.0.0": ["@scope/dep-user/@scope/dep"] };
  for (const [spec, keys] of Object.entries(expected)) {
    const actual = keysOf(lock, spec);
    if (JSON.stringify(actual) !== JSON.stringify(keys)) {
      canaryFail("C-KEYPATH", "packages key paths", READER, LOCKFILE_SOURCE, { spec, actual });
    }
  }
}, SPAWN_TIMEOUT_MS);
