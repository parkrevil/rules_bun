// Canary C-FLAGS (FR-042): pins the flag forms the rules pass to `bun build`: `--define=K=V`
// and `--loader=.ext:loader` (research E16), a `--define` value holding `:` taken whole after
// the first `=` (E16), and `--compile-exec-argv=<a> <b>` giving `process.execArgv` `[<a>, <b>]`
// split at spaces with the quotes kept, a second `--compile-exec-argv` replacing the first
// (E50, E66). When this fails, revisit how bun_build and bun_compile spell their flags (R6) and
// how bun_compile passes exec_argv, as one --compile-exec-argv whose elements hold no
// whitespace (R10).

import { describe, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bunBuild, expectForm, red, runAlone, scratch, writeFiles } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 57). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 12.13 /
// 40.67 / 75.68; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ID = "C-FLAGS";
const RELIANCE =
  "the flag forms the rules pass, and exec_argv as one --compile-exec-argv whose elements hold no whitespace (research R6, R10)";

// The compile case builds an executable from the pinned Bun and runs it. On a Windows CI runner
// such a compile alone took Bun 1.3 to 1.5 s (CI run 46412174461), while the same job's bundle
// builds varied fivefold (C-FILEMODE), so the case can outlast Bun's default per-test timeout of
// 5 s, which kills the running build. 60 s keeps it well inside the 300 s Bazel timeout of a
// medium test.
const COMPILE_TIMEOUT_MS = 60_000;

const failStatus = red((v: number) => v + 1);
const failFlag = red((v: boolean) => !v);

function build(files: Record<string, string>, args: string[]): { out: string; exitCode: number } {
  const dir = scratch("flags");
  writeFiles(dir, files);
  const result = bunBuild(dir, [...args, "--outfile=out.js", "main.ts"]);
  return { out: result.exitCode === 0 ? readFileSync(join(dir, "out.js"), "utf8") : "", exitCode: result.exitCode };
}

describe(ID, () => {
  test("--define=K=V inlines the value", () => {
    const { out, exitCode } = build({ "main.ts": "console.log(FLAG);\n" }, ["--define=FLAG=true"]);
    expectForm(ID, RELIANCE, "exit status", exitCode, failStatus(0));
    expectForm(ID, RELIANCE, "--define=FLAG=true inlines true", out.includes("console.log(true)"), failFlag(true));
  }, SPAWN_TIMEOUT_MS);

  test("--define=K=V takes a value holding a colon whole after the first =", () => {
    const { out, exitCode } = build({ "main.ts": "console.log(process.env.PUBLIC_API);\n" }, [
      '--define=process.env.PUBLIC_API="https://api.example"',
    ]);
    expectForm(ID, RELIANCE, "exit status", exitCode, failStatus(0));
    expectForm(
      ID,
      RELIANCE,
      "--define=process.env.PUBLIC_API=... inlines the whole URL",
      out.includes('console.log("https://api.example")'),
      failFlag(true),
    );
  }, SPAWN_TIMEOUT_MS);

  test("--loader=.ext:loader makes an imported file a string", () => {
    const { out, exitCode } = build(
      { "main.ts": 'import data from "./x.data";\nconsole.log(typeof data, data);\n', "x.data": "payload-text" },
      ["--loader=.data:text"],
    );
    expectForm(ID, RELIANCE, "exit status", exitCode, failStatus(0));
    expectForm(ID, RELIANCE, "--loader=.data:text inlines the file as a string", out.includes('"payload-text"'), failFlag(true));
  }, SPAWN_TIMEOUT_MS);

  test("a second --compile-exec-argv replaces the first and its value splits at spaces, quotes kept", () => {
    const dir = scratch("flags-compile");
    writeFiles(dir, { "app.ts": "console.log(JSON.stringify(process.execArgv));\n" });
    const executable = join(dir, process.platform === "win32" ? "app.exe" : "app");
    const result = bunBuild(dir, [
      "--compile",
      `--compile-executable-path=${process.execPath}`,
      `--outfile=${executable}`,
      "--compile-exec-argv=--smol",
      '--compile-exec-argv=--user-agent="My Bot" --smol',
      "app.ts",
    ]);
    expectForm(ID, RELIANCE, "exit status of the compile build", result.exitCode, failStatus(0));
    const run = runAlone(executable);
    expectForm(ID, RELIANCE, "exit status of the executable", run.exitCode, failStatus(0));
    expectForm(
      ID,
      RELIANCE,
      "process.execArgv of the executable",
      run.stdout.trim(),
      red((v: string) => `${v}!`)('["--user-agent=\\"My","Bot\\"","--smol"]'),
    );
  }, COMPILE_TIMEOUT_MS);
});
