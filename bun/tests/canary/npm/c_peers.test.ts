// Canary C-PEERS (FR-024, research L14, E1; feature 006 L30): slot 2 holds
// `peerDependencies` (npm ranges as the manifest writes them) and `optionalPeers`
// (an array of names), and a package installed with two peer resolutions has one
// entry.

import { test } from "bun:test";
import { canaryFail, keysOf, LOCKFILE_SOURCE, manifest, red, runInstall } from "./support.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 89). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 46.04 /
// 133.00 / 187.32; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const READER = "read_lockfile in bun/private/lockfile.bzl, _parse_append_dependencies in bun/private/bun_lockfile.bzl and build_store in bun/private/bun_isolated_store.bzl";

test("peers, optional peers, and one entry for two peer resolutions", async () => {
  const { lock } = await runInstall(
    {
      "package.json": manifest({ name: "c-peers", workspaces: ["packages/*"], dependencies: { p: "1.0.0", q: "1.0.0" } }),
      "packages/w1/package.json": manifest({ name: "w1", version: "1.0.0", dependencies: { p: "1.0.0", q: "2.0.0" } }),
    },
    // Red: the registry publishes r as a required peer.
    {
      alter: red({
        packument: (name, doc) => {
          if (name === "p") delete doc.versions["1.0.0"].peerDependenciesMeta;
          return doc;
        },
      }),
    },
  );
  const info = lock.packages.p?.[2];
  if (JSON.stringify(info?.peerDependencies) !== JSON.stringify({ q: "^1.0.0 || ^2.0.0", r: "^1.0.0" })) {
    canaryFail("C-PEERS", "info peerDependencies", READER, LOCKFILE_SOURCE, info);
  }
  if (JSON.stringify(info?.optionalPeers) !== JSON.stringify(["r"])) {
    canaryFail("C-PEERS", "info optionalPeers", READER, LOCKFILE_SOURCE, info);
  }
  const entries = keysOf(lock, "p@1.0.0");
  if (entries.length !== 1) canaryFail("C-PEERS", "one entry per peer-resolved package", READER, LOCKFILE_SOURCE, entries);
}, SPAWN_TIMEOUT_MS);

test("info peer ranges are written as the manifest writes them", async () => {
  const { lock } = await runInstall({ "package.json": manifest({ name: "c-peers-ranges", dependencies: { q: "1.0.0", "range-user": "1.0.0" } }) }, {
    // Red: the registry publishes range-user's peer ranges as exact versions.
    alter: red({
      packument: (name, doc) => {
        if (name === "range-user") doc.versions["1.0.0"].peerDependencies = { q: "1.0.0", state: "1.0.0" };
        return doc;
      },
    }),
  });
  const info = lock.packages["range-user"]?.[2];
  if (JSON.stringify(info?.peerDependencies) !== JSON.stringify({ q: ">=1.0.0 <3.0.0", state: "1.0.x" })) {
    canaryFail("C-PEERS", "info peerDependencies ranges", "parse_query in bun/private/bun_semver.bzl", LOCKFILE_SOURCE, info);
  }
}, SPAWN_TIMEOUT_MS);
