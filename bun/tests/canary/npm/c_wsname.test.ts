// Canary C-WSNAME (FR-024, research L5): each workspaces value holds the
// member's name.

import { test } from "bun:test";
import { canaryFail, LOCKFILE_SOURCE, manifest, red, runInstall } from "./support.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 65). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 22.95 /
// 39.16 / 61.01; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

test("each workspaces value holds name", async () => {
  const { lock } = await runInstall(
    {
      "package.json": manifest({ name: "c-wsname", workspaces: ["packages/*"] }),
      "packages/w1/package.json": manifest({ name: "w1", version: "1.0.0" }),
    },
    // Red: the member is named differently.
    { alter: red({ files: (f) => ({ ...f, "packages/w1/package.json": manifest({ name: "renamed", version: "1.0.0" }) }) }) },
  );
  if (lock.workspaces[""]?.name !== "c-wsname" || lock.workspaces["packages/w1"]?.name !== "w1") {
    canaryFail("C-WSNAME", "workspaces[*].name", "read_lockfile in bun/private/lockfile.bzl", LOCKFILE_SOURCE, lock.workspaces);
  }
}, SPAWN_TIMEOUT_MS);
