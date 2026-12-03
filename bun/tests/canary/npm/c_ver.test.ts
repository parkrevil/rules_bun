// Canary C-VER (FR-024, research L2, G7): Bun 1.4.4 writes lockfileVersion 2 for
// a plain install and 3 for a scoped override.

import { test } from "bun:test";
import { canaryFail, LOCKFILE_SOURCE, manifest, red, runInstall } from "./support.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 74). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 28.24 /
// 132.92 / 131.65; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ACCESS = "lockfileVersion";
const READER = "SUPPORTED_VERSIONS and read_lockfile in bun/private/lockfile.bzl";

test("a plain install writes lockfileVersion 2", async () => {
  const { lock } = await runInstall({ "package.json": manifest({ name: "c-ver", dependencies: { a: "1.0.0" } }) });
  if (lock.lockfileVersion !== 2) canaryFail("C-VER", ACCESS, READER, LOCKFILE_SOURCE, lock.lockfileVersion);
}, SPAWN_TIMEOUT_MS);

test("a scoped override writes lockfileVersion 3", async () => {
  const { lock } = await runInstall(
    { "package.json": manifest({ name: "c-ver", dependencies: { a: "1.0.0" }, overrides: { "a>b": "2.0.0" } }) },
    // Red: a flat override instead of the scoped one.
    { alter: red({ files: (f) => ({ ...f, "package.json": f["package.json"].replace('"a>b"', '"b"') }) }) },
  );
  if (lock.lockfileVersion !== 3) canaryFail("C-VER", ACCESS, READER, LOCKFILE_SOURCE, lock.lockfileVersion);
}, SPAWN_TIMEOUT_MS);
