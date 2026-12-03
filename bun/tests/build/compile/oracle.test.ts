// Oracle equality of bun_compile (FR-034, FR-041, US4-2, US4-3; research R10, R15): each
// executable equals, through the SHA-256 of its bytes, what the pinned Bun's own
// `bun build --compile` writes with the same files, options and base executable: `hello` for the
// seven platforms, `hello` and `hello_off` for the host. Each oracle build leaves its empty
// BUN_INSTALL_CACHE_DIR empty (FR-033). One oracle executable exists at a time.

import { expect, test } from "bun:test";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { rlocation } from "../../support/spawn.ts";
import { oracleRun } from "../support/oracle_build.ts";
import { sha256 } from "./sha256.js";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 32). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 580.71 /
// n/a (incompatible) / n/a (incompatible); five times the slowest, at least 5,000 ms, rounded up
// to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const PACKAGE = "bun/tests/build/fixtures/compile";
const files = (...names: string[]): [string, string][] => names.map((n) => [`${PACKAGE}/${n}`, `_main/${PACKAGE}/${n}`]);
const TREES: [string, string][] = [["bun/tests/build/fixtures/multi/multi_dir", "_main/bun/tests/build/fixtures/multi/multi_dir"]];

// data-model.md, "Target platform → --target", and the pinned Bun of each platform.
const PLATFORMS: Record<string, [string, string]> = {
  linux_x64: ["bun-linux-x64", "+bun+bun_linux-x64/bun"],
  linux_aarch64: ["bun-linux-arm64", "+bun+bun_linux-aarch64/bun"],
  linux_x64_musl: ["bun-linux-x64-musl", "+bun+bun_linux-x64-musl/bun"],
  linux_aarch64_musl: ["bun-linux-arm64-musl", "+bun+bun_linux-aarch64-musl/bun"],
  darwin_x64: ["bun-darwin-x64", "+bun+bun_darwin-x64/bun"],
  darwin_aarch64: ["bun-darwin-arm64", "+bun+bun_darwin-aarch64/bun"],
  windows_x64: ["bun-windows-x64", "+bun+bun_windows-x64/bun.exe"],
};

interface Fixture {
  files: [string, string][];
  entry: string;
  // data-model.md's "Passed as" column for the attributes the target sets.
  flags: string[];
}

const HELLO: Fixture = {
  files: files("hello.ts", "lazy.ts", "thrower.ts", "README.md", "logo.png", "my.db"),
  entry: `${PACKAGE}/hello.ts`,
  flags: [
    "--minify-whitespace",
    "--minify-syntax",
    "--minify-identifiers",
    "--sourcemap=linked",
    "--splitting",
    '--define=DEFINED="defined"',
    "--loader=.md:text",
    "--asset-naming=[name].[ext]",
    "--compile-exec-argv=--smol --user-agent=MyBot",
  ],
};

const HELLO_OFF_FILES = ["hello_off.ts", "side.ts", "thrower.ts", "lib/util.ts", "tsconfig.json", "package.json", "c.json5", "doc.md", "notes.markdown"];
const HELLO_OFF: Fixture = {
  files: files(...HELLO_OFF_FILES),
  entry: `${PACKAGE}/hello_off.ts`,
  flags: [
    "--minify",
    "--sourcemap=inline",
    "--no-compile-autoload-dotenv",
    "--no-compile-autoload-bunfig",
    "--compile-autoload-tsconfig",
    "--compile-autoload-package-json",
    "--compile-jit-policy=8",
  ],
};

interface Listed {
  short_path: string;
  root: string;
  digest: string;
}

/** Runs the oracle for `fixture` on `platform`; returns its exit status, output and executable's digest. */
async function oracleDigest(fixture: Fixture, platform: string, root: string, name: string) {
  const [target, pinned] = PLATFORMS[platform];
  const outfile = `${root}/${PACKAGE}/${name}`;
  const result = await oracleRun({
    files: fixture.files,
    trees: TREES,
    entries: [fixture.entry],
    args: ["--compile", `--target=${target}`, `--compile-executable-path=${rlocation(pinned)}`, `--outfile=${outfile}`, ...fixture.flags],
  });
  try {
    const cache = readdirSync(result.cache);
    if (result.exitCode !== 0) return { exitCode: result.exitCode, output: result.stdout + result.stderr, cache, digest: "" };
    return { exitCode: 0, output: result.stdout + result.stderr, cache, digest: await sha256(join(result.dir, outfile)) };
  } finally {
    rmSync(result.dir, { recursive: true, force: true });
  }
}

function digestOf(entry: Listed): string {
  return readFileSync(rlocation(entry.digest), "utf8").trim();
}

const allPlatforms = JSON.parse(readFileSync(rlocation("_main/bun/tests/build/compile/all_platforms.json"), "utf8")) as Record<string, Listed[]>;
const host = JSON.parse(readFileSync(rlocation("_main/bun/tests/build/compile/host_digests.json"), "utf8")) as Listed[];

function hostPlatform(): string {
  if (process.arch === "x64") return "linux_x64";
  if (process.arch === "arm64") return "linux_aarch64";
  throw new Error(`compile:oracle_test runs on Linux x64 and arm64, not on ${process.arch}`);
}

for (const platform of Object.keys(PLATFORMS)) {
  test(`hello for ${platform} equals the oracle`, async () => {
    const [entry] = allPlatforms[platform];
    const name = platform === "windows_x64" ? "hello.exe" : "hello";
    expect(entry.short_path).toBe(`${PACKAGE}/${name}`);
    const oracle = await oracleDigest(HELLO, platform, entry.root, name);
    expect(oracle.exitCode, oracle.output).toBe(0);
    expect(oracle.cache, `${platform}: the oracle wrote to its install cache`).toEqual([]);
    expect(oracle.digest, `hello for ${platform}: oracle ${oracle.digest}, rule ${digestOf(entry)}`).toBe(digestOf(entry));
  }, SPAWN_TIMEOUT_MS);
}

for (const [name, fixture] of [
  ["hello", HELLO],
  ["hello_off", HELLO_OFF],
] as [string, Fixture][]) {
  test(`${name} for the host equals the oracle`, async () => {
    const entry = host.find((e) => e.short_path === `${PACKAGE}/${name}`)!;
    expect(entry, `${name} is not in host_digests.json`).toBeDefined();
    const oracle = await oracleDigest(fixture, hostPlatform(), entry.root, name);
    expect(oracle.exitCode, oracle.output).toBe(0);
    expect(oracle.cache).toEqual([]);
    expect(oracle.digest, `${name}: oracle ${oracle.digest}, rule ${digestOf(entry)}`).toBe(digestOf(entry));
  }, SPAWN_TIMEOUT_MS);
}

test("hello_off's declared tsconfig.json and package.json take effect (FR-021, research E60, E66)", async () => {
  const entry = host.find((e) => e.short_path === `${PACKAGE}/hello_off`)!;
  const withoutTsconfig = { ...HELLO_OFF, files: files(...HELLO_OFF_FILES.filter((f) => f !== "tsconfig.json")) };
  const noPaths = await oracleDigest(withoutTsconfig, hostPlatform(), entry.root, "hello_off");
  expect(noPaths.exitCode).not.toBe(0);
  expect(noPaths.output).toContain("@lib/util");
  const withoutPackageJson = { ...HELLO_OFF, files: files(...HELLO_OFF_FILES.filter((f) => f !== "package.json")) };
  const plain = await oracleDigest(withoutPackageJson, hostPlatform(), entry.root, "hello_off");
  expect(plain.exitCode, plain.output).toBe(0);
  expect(plain.digest).not.toBe(digestOf(entry));
}, SPAWN_TIMEOUT_MS);
