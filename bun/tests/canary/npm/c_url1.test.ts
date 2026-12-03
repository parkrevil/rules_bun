// Canary C-URL1 (FR-024, research L10, E2, E4): Bun 1.4.4 writes slot 1 as ""
// when the manifest's tarball is under https://registry.npmjs.org/, and the
// full URL otherwise.

import { test } from "bun:test";
import { canaryFail, LOCKFILE_SOURCE, manifest, red, runInstall } from "./support.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 69). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 24.10 /
// 42.15 / 105.32; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const READER = "the URL of an empty slot, package_url in bun/private/npmrc.bzl";
const files = { "package.json": manifest({ name: "c-url1", dependencies: { "@scope/s": "1.0.0" } }) };

test("slot 1 is empty for a tarball under the default registry", async () => {
  const { lock } = await runInstall(files, {
    lockfileOnly: true,
    registry: { tarballBase: "https://registry.npmjs.org" },
    // Red: the manifest's tarball is on another host.
    alter: red({ packument: (_name, doc) => JSON.parse(JSON.stringify(doc).replaceAll("https://registry.npmjs.org", "https://example.com")) }),
  });
  const slot = lock.packages["@scope/s"]?.[1];
  if (slot !== "") canaryFail("C-URL1", "npm entry slot 1 (writer)", READER, LOCKFILE_SOURCE, slot);
}, SPAWN_TIMEOUT_MS);

test("slot 1 is the full URL for a tarball elsewhere", async () => {
  const { lock, url } = await runInstall(files, { lockfileOnly: true });
  const slot = lock.packages["@scope/s"]?.[1];
  if (slot !== `${url}/@scope/s/-/s-1.0.0.tgz`) canaryFail("C-URL1", "npm entry slot 1 (writer)", READER, LOCKFILE_SOURCE, slot);
}, SPAWN_TIMEOUT_MS);
