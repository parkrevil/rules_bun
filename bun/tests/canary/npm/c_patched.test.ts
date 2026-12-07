// Canary C-PATCHED (FR-010, research L20, R13): `bun patch --commit` writes
// `patchedDependencies` keyed `name@version`, which unsupported_reason matches
// against each entry's name and version, each value a string (the patch path),
// which read_lockfile checks as Bun's loader does (feature 006 T099).

import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startRegistry } from "../../support/npm_registry.ts";
import { rlocation } from "../../support/spawn.ts";
import { canaryFail, LOCKFILE_SOURCE, manifest, red } from "./support.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 78). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 33.76 /
// 2932.93 / 217.97. On macOS bun:test cut it at its default 5,000 ms in CI runs 45844059685
// (5002.40 ms), 46418835839 (5000.68 ms) and 47181159208 (job 144520503105, both attempts: 5005.24
// and 5005.00 ms). How long a cut run would have taken is unknown beyond the cut: its printed
// duration is only a lower bound, so the slowest macOS duration is at least 5005.24 ms. Five times
// that bound, rounded up to a multiple of 5,000 ms, is 30,000 ms, six times the 5,000 ms at which
// those runs were cut; whether it is five times their real duration is unverified. The evidence
// that it suffices is feature 009 SC-004: 30 of 30 runs on macOS and on Windows passed, the
// slowest in 1.5 s (CI run 47191372903, under the 15,000 ms of then).
const SPAWN_TIMEOUT_MS = 30_000;

const ACCESS = "patchedDependencies";
const READER = "read_lockfile in bun/private/lockfile.bzl and unsupported_reason in bun/private/resolve.bzl";

test("bun patch --commit writes patchedDependencies keyed name@version", async () => {
  const registry = startRegistry({
    archives: ["q@1.0.0", "r@1.0.0"].map((p) => rlocation(`_main/bun/tests/npm/registry/archives/${p}.tgz`)),
  });
  try {
    const dir = mkdtempSync(join(process.env.TEST_TMPDIR!, "c-patched-"));
    let files = { "package.json": manifest({ name: "c-patched", dependencies: { r: "1.0.0" } }) };
    // Red: the project depends on q instead, so q is the package patched.
    const alter = red({ files: (f) => ({ "package.json": f["package.json"].replace('"r"', '"q"') }) });
    if (alter?.files) files = alter.files(files);
    writeFileSync(join(dir, "package.json"), files["package.json"]);
    const name = Object.keys(JSON.parse(files["package.json"]).dependencies)[0];
    const env = {
      ...process.env,
      BUN_CONFIG_REGISTRY: registry.url,
      BUN_INSTALL_CACHE_DIR: mkdtempSync(join(process.env.TEST_TMPDIR!, "c-patched-cache-")),
      NO_COLOR: "1",
    };
    // Asynchronous: the loopback registry runs in this process.
    const bun = async (...args: string[]) => {
      const child = Bun.spawn([process.execPath, ...args], { cwd: dir, env, stdout: "pipe", stderr: "pipe" });
      const [stderr, exitCode] = await Promise.all([new Response(child.stderr).text(), child.exited]);
      expect(exitCode, `bun ${args.join(" ")}: ${stderr}`).toBe(0);
    };
    await bun("install", `--registry=${registry.url}`);
    await bun("patch", name);
    writeFileSync(join(dir, "node_modules", name, "index.js"), "module.exports = 'patched';\n");
    await bun("patch", "--commit", `node_modules/${name}`);
    const lock = Bun.JSONC.parse(readFileSync(join(dir, "bun.lock"), "utf8")) as Record<string, any>;
    const keys = Object.keys(lock.patchedDependencies ?? {});
    if (JSON.stringify(keys) !== JSON.stringify(["r@1.0.0"])) canaryFail("C-PATCHED", ACCESS, READER, LOCKFILE_SOURCE, keys);
    const values = Object.values(lock.patchedDependencies ?? {}).map((value) => typeof value);
    if (JSON.stringify(values) !== JSON.stringify(["string"])) canaryFail("C-PATCHED", ACCESS, READER, LOCKFILE_SOURCE, values);
  } finally {
    registry.stop();
  }
}, SPAWN_TIMEOUT_MS);
