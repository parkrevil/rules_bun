// Canary C-OSCPU (FR-024, research L15): `os` and `cpu` are written as a string
// for one value and an array for several. Bun 1.4.4 writes `libc` beside them,
// which canary C-LIBC pins (feature 004 research R11).

import { test } from "bun:test";
import { canaryFail, LOCKFILE_SOURCE, manifest, red, runInstall } from "./support.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 75). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 27.50 /
// 66.12 / 66.66; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const READER = "_entry in bun/private/lockfile.bzl and _meta in bun/private/bun_lockfile.bzl";

test("os and cpu forms", async () => {
  const { lock } = await runInstall(
    { "package.json": manifest({ name: "c-oscpu", optionalDependencies: { "native-linux-x64": "1.0.0", "multi-os": "1.0.0" } }) },
    // Red: the registry publishes native-linux-x64 for two CPUs.
    {
      alter: red({
        packument: (name, doc) => {
          if (name === "native-linux-x64") doc.versions["1.0.0"].cpu = ["x64", "arm64"];
          return doc;
        },
      }),
    },
  );
  const one = lock.packages["native-linux-x64"]?.[2];
  const many = lock.packages["multi-os"]?.[2];
  if (one?.os !== "linux" || one?.cpu !== "x64") {
    canaryFail("C-OSCPU", "info os and cpu (one value)", READER, LOCKFILE_SOURCE, one);
  }
  if (JSON.stringify(many?.os) !== JSON.stringify(["linux", "darwin"]) || JSON.stringify(many?.cpu) !== JSON.stringify(["x64", "arm64"])) {
    canaryFail("C-OSCPU", "info os and cpu (several values)", READER, LOCKFILE_SOURCE, many);
  }
}, SPAWN_TIMEOUT_MS);
