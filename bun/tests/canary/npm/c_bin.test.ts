// Canary C-BIN (FR-024, research L16): `bin` is written as a string or an
// object as the manifest writes it; `directories.bin` is written as `binDir`,
// not `bin`.

import { test } from "bun:test";
import { canaryFail, LOCKFILE_SOURCE, manifest, red, runInstall } from "./support.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 88). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 25.09 /
// 94.58 / 135.76; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const READER = "_bin in bun/private/lockfile.bzl";

test("bin forms and binDir", async () => {
  const { lock } = await runInstall(
    { "package.json": manifest({ name: "c-bin", dependencies: { "single-bin": "1.0.0", "@scope/s": "1.0.0", dirbin: "1.0.0" } }) },
    // Red: the registry publishes single-bin's bin as an object.
    {
      alter: red({
        packument: (name, doc) => {
          if (name === "single-bin") doc.versions["1.0.0"].bin = { "single-bin": "cli.ts" };
          return doc;
        },
      }),
    },
  );
  const single = lock.packages["single-bin"]?.[2];
  const scoped = lock.packages["@scope/s"]?.[2];
  const dir = lock.packages.dirbin?.[2];
  if (single?.bin !== "cli.ts") canaryFail("C-BIN", "info bin (string)", READER, LOCKFILE_SOURCE, single);
  if (JSON.stringify(scoped?.bin) !== JSON.stringify({ "s-tool": "bin/tool.js", "s-other": "bin/other.mjs" })) {
    canaryFail("C-BIN", "info bin (object)", READER, LOCKFILE_SOURCE, scoped);
  }
  if (dir?.binDir !== "bin" || "bin" in (dir ?? {})) canaryFail("C-BIN", "info binDir", READER, LOCKFILE_SOURCE, dir);
}, SPAWN_TIMEOUT_MS);
