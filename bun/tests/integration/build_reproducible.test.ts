// bun_build is reproducible (FR-007, US3-6, SC-003; quickstart V8): every target of the
// hermeticity workspace but its probe, built under two output bases, gives byte-identical outputs
// holding neither output base nor the workspace's path; and with one --disk_cache, a rebuild after
// `bazel clean` takes every BunBuild spawn from the cache.

import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { rlocation } from "../support/spawn.ts";
import { parseStream } from "./disk_cache_check.ts";
import { Inner, INNER_TIMEOUT } from "./support/inner.ts";

const ARCHIVES = ["bundle-esm@1.0.0", "bundle-dep@1.0.0", "bundle-cjs@1.0.0", "phantom-user@1.0.0", "b@1.0.0"].map((p) =>
  rlocation(`_main/bun/tests/npm/registry/archives/${p}.tgz`),
);
const NAMES = ["env_inline", "env_shell", "env_disable", "env_unset", "declared_config"];
const LABELS = NAMES.map((name) => `//app:${name}`);

// Two inner workspaces, so two output bases and two workspace paths.
const first = new Inner("build_hermetic", { npmArchives: ARCHIVES });
const second = new Inner("build_hermetic", { npmArchives: ARCHIVES });
afterAll(async () => {
  await first.close();
  await second.close();
});

async function outputs(inner: Inner, flags: string[] = []): Promise<Record<string, Uint8Array>> {
  const built = await inner.run(["build", ...LABELS, ...flags]);
  expect(built.exitCode, built.stdout + built.stderr).toBe(0);
  const bin = (await inner.run(["info", "bazel-bin"])).stdout.trim();
  return Object.fromEntries(NAMES.map((name) => [name, new Uint8Array(readFileSync(join(bin, "app", `${name}.js`)))]));
}

test(
  "two output bases give the same bytes, holding neither output base nor the workspace's path",
  async () => {
    const a = await outputs(first);
    const b = await outputs(second);
    const paths = [await first.outputBase(), await second.outputBase(), first.dir, second.dir];
    for (const name of NAMES) {
      expect(Buffer.from(b[name]).equals(Buffer.from(a[name])), `//app:${name} differs between the output bases`).toBe(true);
      const text = new TextDecoder().decode(a[name]);
      for (const path of paths) {
        expect(text, `//app:${name} holds ${path}`).not.toContain(path);
        expect(text, `//app:${name} holds ${path}`).not.toContain(path.replaceAll("\\", "/"));
      }
    }
  },
  INNER_TIMEOUT,
);

test(
  "a rebuild after bazel clean takes every BunBuild spawn from the disk cache",
  async () => {
    const cache = mkdtempSync(join(process.env.TEST_TMPDIR!, "disk-cache-"));
    await outputs(first, [`--disk_cache=${cache}`]);
    const clean = await first.run(["clean"]);
    expect(clean.exitCode, clean.stderr).toBe(0);
    const log = join(mkdtempSync(join(process.env.TEST_TMPDIR!, "log-")), "exec.json");
    await outputs(first, [`--disk_cache=${cache}`, `--execution_log_json_file=${log}`]);
    const spawns = parseStream(readFileSync(log, "utf8")).filter((s) => s.mnemonic === "BunBuild");
    expect(spawns.map((s) => s.targetLabel?.replace(/^@@/, "")).sort()).toEqual([...LABELS].sort());
    for (const spawn of spawns) expect(spawn.cacheHit, `${spawn.targetLabel} was not a cache hit`).toBe(true);
  },
  INNER_TIMEOUT,
);

// //cli:compiled (US4): the executable of bun_compile.

const EXE = process.platform === "win32" ? "compiled.exe" : "compiled";

async function compiled(inner: Inner, flags: string[] = []): Promise<Buffer> {
  const built = await inner.run(["build", "//cli:compiled", ...flags]);
  expect(built.exitCode, built.stdout + built.stderr).toBe(0);
  const bin = (await inner.run(["info", "bazel-bin"])).stdout.trim();
  return readFileSync(join(bin, "cli", EXE));
}

test(
  "two output bases give the same executable, holding neither output base nor the workspace's path",
  async () => {
    const a = await compiled(first);
    const b = await compiled(second);
    expect(b.equals(a), "//cli:compiled differs between the output bases").toBe(true);
    const paths = [await first.outputBase(), await second.outputBase(), first.dir, second.dir];
    for (const path of paths) {
      expect(a.includes(path), `//cli:compiled holds ${path}`).toBe(false);
      expect(a.includes(path.replaceAll("\\", "/")), `//cli:compiled holds ${path}`).toBe(false);
    }
  },
  INNER_TIMEOUT,
);

test(
  "a rebuild of //cli:compiled after bazel clean takes its BunCompile spawn from the disk cache",
  async () => {
    const cache = mkdtempSync(join(process.env.TEST_TMPDIR!, "disk-cache-"));
    await compiled(first, [`--disk_cache=${cache}`]);
    const clean = await first.run(["clean"]);
    expect(clean.exitCode, clean.stderr).toBe(0);
    const log = join(mkdtempSync(join(process.env.TEST_TMPDIR!, "log-")), "exec.json");
    await compiled(first, [`--disk_cache=${cache}`, `--execution_log_json_file=${log}`]);
    const spawns = parseStream(readFileSync(log, "utf8")).filter((s) => s.mnemonic === "BunCompile");
    expect(spawns.map((s) => s.targetLabel?.replace(/^@@/, ""))).toEqual(["//cli:compiled"]);
    expect(spawns[0].cacheHit, "//cli:compiled was not a cache hit").toBe(true);
  },
  INNER_TIMEOUT,
);
