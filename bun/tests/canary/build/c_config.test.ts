// Canary C-CONFIG (research Part 5, E6, E7, R4, D1): pins that `bun build` reads the working
// directory's `bunfig.toml` (`[define]`) and `.env` (inlined by `--env=inline`), that
// `--config=<empty file>` before `build` replaces the `bunfig.toml`, and that `--no-env-file`
// before `build` stops the `.env`. Both are undocumented for `bun build`. When this fails,
// revisit the rule-owned `--config=` and `--no-env-file` of bun_build and bun_compile (R4, D1).

import { expect, test } from "bun:test";
import { bunBuild, emptyConfigFile, expectForm, red, scratch, writeFiles } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 53). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 11.64 /
// 60.78 / 104.22; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ID = "C-CONFIG";
const RELIANCE = "D1: the rule-owned --config= and --no-env-file (research R4)";

/** `bun build <args>` in `cwd` with `before` ahead of `build`, in the environment `bunBuild` gives. */
function buildWith(cwd: string, before: string[], args: string[]): string {
  const tmp = scratch("tmp");
  const environment: Record<string, string> = {
    TMPDIR: tmp,
    TMP: tmp,
    TEMP: tmp,
    BUN_INSTALL_CACHE_DIR: scratch("cache"),
  };
  if (process.platform === "win32" && process.env.SYSTEMROOT) environment.SYSTEMROOT = process.env.SYSTEMROOT;
  const result = Bun.spawnSync([process.execPath, ...before, "build", ...args], {
    cwd,
    env: environment,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  return result.stdout.toString();
}

const defineFiles = {
  "bunfig.toml": '[define]\nDEFINED = "\\"from-bunfig\\""\n',
  "main.ts": "declare const DEFINED: string;\nconsole.log(DEFINED);\n",
};
const envFiles = {
  ".env": "X=dotenv\n",
  "main.ts": "console.log(process.env.X);\n",
};

test("the working directory's bunfig.toml [define] takes effect without --config", () => {
  const cwd = scratch("define");
  writeFiles(cwd, defineFiles);
  const result = bunBuild(cwd, ["main.ts"], {}, { isolate: false });
  expect(result.exitCode, result.stderr).toBe(0);
  expectForm(ID, RELIANCE, "the bundle holds the defined value", result.stdout.includes('"from-bunfig"'), red((v: boolean) => !v)(true));
}, SPAWN_TIMEOUT_MS);

test("--config=<empty file> before build replaces the bunfig.toml", () => {
  const cwd = scratch("define-empty");
  writeFiles(cwd, defineFiles);
  const stdout = buildWith(cwd, [`--config=${emptyConfigFile()}`], ["main.ts"]);
  expectForm(ID, RELIANCE, "the bundle holds the defined value", stdout.includes('"from-bunfig"'), red((v: boolean) => !v)(false));
}, SPAWN_TIMEOUT_MS);

test(".env X=dotenv is inlined under --env=inline", () => {
  const cwd = scratch("env");
  writeFiles(cwd, envFiles);
  const result = bunBuild(cwd, ["main.ts", "--env=inline"], {}, { isolate: false });
  expect(result.exitCode, result.stderr).toBe(0);
  expectForm(ID, RELIANCE, "the bundle holds the .env value", result.stdout.includes('"dotenv"'), red((v: boolean) => !v)(true));
}, SPAWN_TIMEOUT_MS);

test("--no-env-file before build stops the .env", () => {
  const cwd = scratch("env-off");
  writeFiles(cwd, envFiles);
  const stdout = buildWith(cwd, ["--no-env-file"], ["main.ts", "--env=inline"]);
  expectForm(ID, RELIANCE, "the bundle holds the .env value", stdout.includes('"dotenv"'), red((v: boolean) => !v)(false));
}, SPAWN_TIMEOUT_MS);
