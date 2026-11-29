// Helpers for the canaries of the Bun forms bun_build and bun_compile rely on (FR-042,
// research Part 5): each canary runs the pinned Bun (`process.execPath`) in a fresh
// directory under TEST_TMPDIR and checks one form; under RULES_BUN_CANARY_RED=1 every
// expected form is altered, so every check fails naming the reliance.

import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";

export type Files = Record<string, string | Uint8Array>;

export interface BuildResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  /** The `BUN_INSTALL_CACHE_DIR` Bun ran with, fresh and empty before the run. */
  cache: string;
}

export interface BuildOptions {
  /**
   * Pass `--config=<empty file>` and `--no-env-file` before `build`, as the rules do
   * (default true). A canary that pins those options itself passes false.
   */
  isolate?: boolean;
}

/** A fresh directory under TEST_TMPDIR. */
export function scratch(prefix: string): string {
  return mkdtempSync(join(process.env.TEST_TMPDIR!, `${prefix}-`));
}

/** Writes `files`, by path relative to `dir`, creating their directories. */
export function writeFiles(dir: string, files: Files): void {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
}

let emptyConfig: string | undefined;

/** The path of an empty configuration file, the form of `--config=` the rules pass. */
export function emptyConfigFile(): string {
  if (emptyConfig === undefined) {
    emptyConfig = join(scratch("config"), "empty.toml");
    writeFileSync(emptyConfig, "");
  }
  return emptyConfig;
}

/**
 * Runs `bun build <args>` with the pinned Bun in `cwd`, with `--config=<empty file>` and
 * `--no-env-file` before `build` unless `options.isolate` is false. Bun's environment holds
 * only `env`, fresh `TMPDIR`, `TMP`, `TEMP` and `BUN_INSTALL_CACHE_DIR` and, on Windows,
 * `SYSTEMROOT`, as the driver gives it (data-model.md, "Bun's environment").
 */
export function bunBuild(
  cwd: string,
  args: string[],
  env: Record<string, string> = {},
  options: BuildOptions = {},
): BuildResult {
  const tmp = scratch("tmp");
  const cache = scratch("cache");
  const environment: Record<string, string> = { ...env, TMPDIR: tmp, TMP: tmp, TEMP: tmp, BUN_INSTALL_CACHE_DIR: cache };
  if (process.platform === "win32" && process.env.SYSTEMROOT) environment.SYSTEMROOT = process.env.SYSTEMROOT;
  const isolation = options.isolate === false ? [] : [`--config=${emptyConfigFile()}`, "--no-env-file"];
  const result = Bun.spawnSync([process.execPath, ...isolation, "build", ...args], {
    cwd,
    env: environment,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  return { exitCode: result.exitCode, stdout: result.stdout.toString(), stderr: result.stderr.toString(), cache };
}

/** The files under `dir`, by path relative to it with `/` separators, sorted. */
export function tree(dir: string): string[] {
  const found: string[] = [];
  const visit = (path: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const child = join(path, entry.name);
      if (entry.isDirectory()) visit(child);
      else found.push(relative(dir, child).split(sep).join("/"));
    }
  };
  visit(dir);
  return found.sort();
}

export interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/**
 * Moves `executable` alone into a fresh directory (a rename, not a copy), runs it there with
 * `args` and an environment holding only `PATH` and, on Windows, `SYSTEMROOT`, and then removes
 * that directory with the executable, so a canary holds at most one executable at a time.
 */
export function runAlone(executable: string, args: string[] = []): RunResult {
  const dir = scratch("alone");
  const moved = join(dir, basename(executable));
  renameSync(executable, moved);
  try {
    const env: Record<string, string> = { PATH: process.env.PATH ?? "" };
    if (process.platform === "win32" && process.env.SYSTEMROOT) env.SYSTEMROOT = process.env.SYSTEMROOT;
    const result = Bun.spawnSync([moved, ...args], { cwd: dir, env, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    return { exitCode: result.exitCode, stdout: result.stdout.toString(), stderr: result.stderr.toString() };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The alteration of an expected form that records a canary's red (FR-042): `alter` when
 * RULES_BUN_CANARY_RED is set (`bazel test --test_env=RULES_BUN_CANARY_RED=1
 * //bun/tests/canary/build:all`), otherwise the identity.
 */
export function red<T>(alter: (expected: T) => T): (expected: T) => T {
  return process.env.RULES_BUN_CANARY_RED ? alter : (expected) => expected;
}

/**
 * Fails, naming the canary and the rule behavior that relies on the form (research Part 5's
 * last column), unless `observed` equals `expected` (compared as JSON).
 */
export function expectForm(id: string, reliance: string, what: string, observed: unknown, expected: unknown): void {
  if (JSON.stringify(observed) === JSON.stringify(expected)) return;
  throw new Error(
    `${id}: Bun's form changed, revisit ${reliance}; ${what}: expected ${JSON.stringify(expected)}, observed ${JSON.stringify(observed)}`,
  );
}
