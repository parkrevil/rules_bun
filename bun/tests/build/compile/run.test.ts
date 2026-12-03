// bun_compile's executables run as their target's only output (US4-1, US4-5–US4-8; research R10,
// R15, E37, E41, E43, E44, E50, E57, E63, E66): `hello` and `hello_off` are run from a fresh
// working directory holding a .env, a bunfig.toml with a preload, a tsconfig.json and a
// package.json, and no database; each printed line shows one attribute.

import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { rlocationList, spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 33). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 21.43 /
// 362.08 / 66.26; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const PACKAGE = "_main/bun/tests/build/fixtures/compile";
// The prefix of an embedded path: bun.com documents /$bunfs/ (research S2, E37, E44); the pinned
// bun.exe writes B:/~BUN/root/ into a Windows executable, which bun.com does not document
// (research S15, SRC4, E63).
const P = process.platform === "win32" ? "B:/~BUN/root/" : "/$bunfs/root/";

/** A fresh working directory with the files the autoload settings would read. */
function runDirectory(): string {
  const dir = mkdtempSync(join(process.env.TEST_TMPDIR!, "run-"));
  writeFileSync(join(dir, ".env"), "FROM_DOTENV=yes\n");
  writeFileSync(join(dir, "preload.ts"), 'globalThis.PRELOADED = "preloaded";\n');
  writeFileSync(join(dir, "bunfig.toml"), 'preload = ["./preload.ts"]\n');
  writeFileSync(join(dir, "tsconfig.json"), "{}\n");
  writeFileSync(join(dir, "package.json"), "{}\n");
  return dir;
}

test("each executable is its target's only output: no map lies beside it (research E22)", () => {
  const files = rlocationList(PACKAGE).map((path) => path.slice(PACKAGE.length + 1));
  for (const name of ["hello", "hello_off"]) {
    for (const map of [`${name}.map`, `${name}.exe.map`, `${name}.js.map`]) expect(files).not.toContain(map);
  }
});

test("hello runs from a directory without the database and shows each attribute", async () => {
  const result = await spawnTarget(`${PACKAGE}/hello`, { args: ["a", "b", "--exit=3"], cwd: runDirectory() });
  const lines = result.stdout.split("\n");
  expect(result.exitCode, `the exit code --exit=3 asks: ${result.stderr}`).toBe(3);
  expect(lines[0], "its arguments").toBe("a,b");
  expect(lines[1], "autoload_dotenv's default reads the .env").toBe("yes");
  expect(lines[2], "autoload_bunfig's default runs the bunfig preload").toBe("preloaded");
  expect(lines[3], "exec_argv").toBe('["--smol","--user-agent=MyBot"]');
  expect(lines[4], "define").toBe("defined");
  expect(result.stdout, "loader .md: text, the Markdown as written").toContain("# Hello\n\nThe README, embedded as text.\n");
  expect(lines, "asset_naming [name].[ext] names the embedded PNG").toContain(`${P}logo.png`);
  expect(lines, "the embedded database, read from a directory without it").toContain("sqlite-row");
  expect(lines, "a file of a produced directory in srcs (FR-008)").toContain("x shared");
  expect(lines, "bundle-esm from deps").toContain("hello compile");
  const two = lines.indexOf("2");
  expect(two, "splitting: the dynamically imported lazy.ts").toBeGreaterThan(0);
  expect(lines.slice(two + 1).join("\n"), "sourcemap linked: the stack names the source file").toContain("thrower.ts");
}, SPAWN_TIMEOUT_MS);

test("hello_off runs with the autoload settings off and shows each attribute", async () => {
  const result = await spawnTarget(`${PACKAGE}/hello_off`, { cwd: runDirectory() });
  const lines = result.stdout.split("\n");
  expect(result.exitCode, result.stderr).toBe(0);
  expect(lines[0], "the side effect of side.ts").toBe("side");
  expect(lines[1], "autoload_dotenv = False").toBe("undefined");
  expect(lines[2], "autoload_bunfig = False").toBe("undefined");
  expect(lines[3], "the .json5 default loader").toBe('{"name":"json5","n":16}');
  expect(result.stdout, "the .md default loader gives HTML").toContain("<h1>Doc</h1>");
  expect(result.stdout, "the .markdown default loader gives HTML").toContain("<h1>Notes</h1>");
  expect(lines, "the declared tsconfig.json's paths").toContain("util");
  expect(lines, "a file of a produced directory in a bun_library dep's data (FR-008)").toContain("x shared");
  expect(result.stdout, "sourcemap inline: the stack names the source file").toContain("thrower.ts");
}, SPAWN_TIMEOUT_MS);
