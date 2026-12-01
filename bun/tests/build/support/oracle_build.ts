// The oracle run of the bun_build and bun_compile tests (spec P1, research R15): the pinned Bun's
// own `bun build` (`process.execPath`, the registered toolchain's Bun, constitution III) in a
// fresh directory laid out as the workspace, the fixture packages installed there by the pinned
// Bun's isolated install, with the rule-owned options but `--metafile`, which writes only a file
// outside the outputs and leaves them byte-identical (research E71), so its outputs are what the
// rules must write byte for byte.

import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { FIXTURE_PORT, startRegistry } from "../../support/npm_registry.ts";
import { rlocation, rlocationList } from "../../support/spawn.ts";

/** Where the oracle installs the fixture packages: the package holding the fixture `bun.lock`. */
export const FIXTURE_LOCKFILE_DIR = "bun/tests/build/fixtures";

const FIXTURE_FILES = ["package.json", "bun.lock"];
// The registry the fixture lockfile names: write_lockfiles.ts served it on FIXTURE_PORT.
const FIXTURE_REGISTRY = `http://127.0.0.1:${FIXTURE_PORT}`;
const ARCHIVES = "_main/bun/tests/npm/registry/archives";
const BUNFIG = "_main/bun/private/isolated_bunfig.toml";
// The files Bun reads from an ancestor of its working directory (research R4, C-ANCESTOR).
const ANCESTOR_FILES = ["node_modules", "package.json", "tsconfig.json", "jsconfig.json"];

export interface OracleOptions {
  /** Declared files, `[mirror path, rlocation path]`, copied as regular files. */
  files: [string, string][];
  /** Produced directories, `[mirror path, rlocation path]`, copied recursively as regular files. */
  trees?: [string, string][];
  /** Entry points, by mirror path, passed after `args`. */
  entries: string[];
  /** Every flag after `build`, the rule-owned `--outdir`, `--entry-naming` or `--outfile` included. */
  args: string[];
  /** Bun's environment besides the oracle's own variables. */
  env?: Record<string, string>;
  /** Bun's working directory relative to the workspace root; default the root. */
  cwd?: string;
}

export interface OracleResult {
  /** The directory `O` that stands for the workspace root. */
  dir: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  /** The `BUN_INSTALL_CACHE_DIR` Bun ran with, fresh and empty before the run. */
  cache: string;
}

let runs = 0;

function scratch(prefix: string): string {
  return mkdtempSync(join(process.env.TEST_TMPDIR!, `${prefix}-`));
}

function checkAncestors(dir: string): void {
  for (let parent = dirname(dir); ; parent = dirname(parent)) {
    for (const name of ANCESTOR_FILES) {
      const path = join(parent, name);
      if (existsSync(path)) {
        throw new Error(`oracle: ${path} lies in an ancestor of the oracle directory ${dir}, where Bun would read it (research R4)`);
      }
    }
    if (dirname(parent) === parent) return;
  }
}

function copyTo(source: string, target: string): void {
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}

function fixtureArchives(): string[] {
  return rlocationList(ARCHIVES)
    .filter((path) => path.endsWith(".tgz"))
    // A variant archive (`<store name>+<variant>`, pack.ts) is a second archive of a package
    // version, which the registry cannot publish next to the first.
    .filter((path) => !path.slice(path.lastIndexOf("@")).includes("+"))
    .map((path) => rlocation(path));
}

async function run(command: string[], cwd: string, env: Record<string, string | undefined>) {
  const child = Bun.spawn(command, { cwd, env, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { exitCode, stdout, stderr };
}

/**
 * Installs the fixture packages in `O/bun/tests/build/fixtures/` with the command, flags and
 * environment of `installWithBun` (bun/tests/npm/conformance/oracle.ts): an isolated, frozen,
 * offline install with an empty cache against the loopback registry. The registry listens on a
 * port the operating system chooses (Bun.serve's `port: 0`), and `dir`'s copy of the lockfile
 * names it in place of FIXTURE_REGISTRY: FIXTURE_PORT is conformance_test's, and where tests share
 * the loopback interface (`--spawn_strategy=local`, Windows) a second registry on it fails.
 */
async function install(dir: string): Promise<void> {
  const registry = startRegistry({ archives: fixtureArchives() });
  try {
    const lockfile = join(dir, "bun.lock");
    writeFileSync(lockfile, readFileSync(lockfile, "utf8").replaceAll(FIXTURE_REGISTRY, registry.url));
    const cache = scratch("oracle-install-cache");
    const args = ["install", "--frozen-lockfile", "--ignore-scripts", "--linker", "isolated", `--registry=${registry.url}`];
    const result = await run([process.execPath, ...args], dir, {
      ...process.env,
      BUN_INSTALL_CACHE_DIR: cache,
      BUN_CONFIG_REGISTRY: registry.url,
      NO_COLOR: "1",
    });
    if (result.exitCode !== 0) {
      throw new Error(`oracle: bun ${args.join(" ")} failed in ${dir} with exit ${result.exitCode}:\n${result.stdout}${result.stderr}`);
    }
  } finally {
    registry.stop();
  }
}

/**
 * Runs the oracle: a fresh `TEST_TMPDIR/O-<n>` that stands for the workspace root, checked to have
 * no ancestor holding a file Bun would read, holding the declared files and produced directories at
 * their mirror paths and the fixture packages installed under `bun/tests/build/fixtures/`, where
 * `process.execPath --config=<copy of the rule bunfig> --no-env-file build <args> <entries>` runs
 * with working directory `O` (or `O/<cwd>`) and an environment holding only `env`, fresh `TMPDIR`,
 * `TMP`, `TEMP` and `BUN_INSTALL_CACHE_DIR` outside `O`, `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0` and,
 * on Windows, `SYSTEMROOT` (data-model.md, "Bun's environment").
 */
export async function oracleRun(options: OracleOptions): Promise<OracleResult> {
  runs += 1;
  const dir = join(process.env.TEST_TMPDIR!, `O-${runs}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  checkAncestors(dir);

  for (const [mirror, path] of options.files) copyTo(rlocation(path), join(dir, mirror));
  for (const [mirror, tree] of options.trees ?? []) {
    const source = rlocation(tree);
    for (const path of filesUnder(source)) copyTo(join(source, path), join(dir, mirror, path));
  }

  const declared = new Map(options.files);
  const fixtures = join(dir, FIXTURE_LOCKFILE_DIR);
  for (const name of FIXTURE_FILES) copyTo(rlocation(`_main/${FIXTURE_LOCKFILE_DIR}/${name}`), join(fixtures, name));
  await install(fixtures);
  for (const name of FIXTURE_FILES) {
    const path = declared.get(`${FIXTURE_LOCKFILE_DIR}/${name}`);
    if (path === undefined) rmSync(join(fixtures, name));
    else copyTo(rlocation(path), join(fixtures, name));
  }

  const config = join(scratch("oracle-config"), "isolated_bunfig.toml");
  copyFileSync(rlocation(BUNFIG), config);
  const tmp = scratch("oracle-tmp");
  const cache = scratch("oracle-cache");
  const env: Record<string, string> = {
    ...options.env,
    TMPDIR: tmp,
    TMP: tmp,
    TEMP: tmp,
    BUN_INSTALL_CACHE_DIR: cache,
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
  };
  if (process.platform === "win32" && process.env.SYSTEMROOT) env.SYSTEMROOT = process.env.SYSTEMROOT;
  const cwd = options.cwd ? join(dir, options.cwd) : dir;
  const result = await run(
    [process.execPath, `--config=${config}`, "--no-env-file", "build", ...options.args, ...options.entries],
    cwd,
    env,
  );
  return { dir, ...result, cache };
}

/** The files under `dir`, links followed: paths relative to it with `/` separators, sorted. */
function filesUnder(dir: string): string[] {
  const found: string[] = [];
  const visit = (path: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const child = join(path, entry.name);
      if (statSync(child).isDirectory()) visit(child);
      else found.push(relative(dir, child).split(sep).join("/"));
    }
  };
  visit(dir);
  return found.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** The files under `dir`: relative path with `/` separators -> bytes, sorted by path. */
export function treeOf(dir: string): Map<string, Uint8Array> {
  return new Map(filesUnder(dir).map((path) => [path, new Uint8Array(readFileSync(join(dir, path)))]));
}

/**
 * The files of the produced directory at the rlocation path `rlocationDir`, as `treeOf` gives
 * them. Where Bazel stages no runfiles directory (`--noenable_runfiles`, Windows' default, and
 * `--nobuild_runfile_links` without a sandbox), the runfiles manifest lists a produced directory as
 * one entry, the directory itself, and none of its files, so they are read from that directory.
 */
export function runfilesTreeOf(rlocationDir: string): Map<string, Uint8Array> {
  return treeOf(rlocation(rlocationDir));
}

function firstDifference(a: Uint8Array, b: Uint8Array): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return a.length === b.length ? -1 : n;
}

function context(bytes: Uint8Array, offset: number): string {
  return JSON.stringify(new TextDecoder().decode(bytes.subarray(Math.max(0, offset - 40), offset + 40)));
}

function compareBytes(fixture: string, what: string, expected: Uint8Array, actual: Uint8Array): void {
  const offset = firstDifference(expected, actual);
  if (offset < 0) return;
  throw new Error(
    `${fixture}: ${what} differs from the oracle at byte ${offset} (oracle ${expected.length} bytes, rule ${actual.length} bytes); oracle ${context(expected, offset)}, rule ${context(actual, offset)}`,
  );
}

/** Compares each `[expected path, actual path]` byte for byte; throws naming the fixture and the first difference. */
export function compareFiles(fixture: string, pairs: [string, string][]): void {
  for (const [expected, actual] of pairs) {
    if (!existsSync(expected)) throw new Error(`${fixture}: the oracle wrote no ${expected}`);
    if (!existsSync(actual)) throw new Error(`${fixture}: the rule's output ${actual} does not exist`);
    compareBytes(fixture, actual, new Uint8Array(readFileSync(expected)), new Uint8Array(readFileSync(actual)));
  }
}

/**
 * Compares two trees (a directory path or a `treeOf` map) file by file; throws naming the fixture
 * and the files present on one side only, or the first file and byte offset that differ.
 */
export function compareTrees(fixture: string, expected: string | Map<string, Uint8Array>, actual: string | Map<string, Uint8Array>): void {
  const want = typeof expected === "string" ? treeOf(expected) : expected;
  const got = typeof actual === "string" ? treeOf(actual) : actual;
  const onlyOracle = [...want.keys()].filter((path) => !got.has(path));
  const onlyRule = [...got.keys()].filter((path) => !want.has(path));
  if (onlyOracle.length || onlyRule.length) {
    throw new Error(
      `${fixture}: the trees differ: only the oracle wrote ${JSON.stringify(onlyOracle)}, only the rule wrote ${JSON.stringify(onlyRule)}`,
    );
  }
  for (const [path, bytes] of want) compareBytes(fixture, path, bytes, got.get(path)!);
}
