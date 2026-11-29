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

const ID = "C-FLAGS";
const RELIANCE =
  "the flag forms the rules pass, and exec_argv as one --compile-exec-argv whose elements hold no whitespace (research R6, R10)";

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
  });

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
  });

  test("--loader=.ext:loader makes an imported file a string", () => {
    const { out, exitCode } = build(
      { "main.ts": 'import data from "./x.data";\nconsole.log(typeof data, data);\n', "x.data": "payload-text" },
      ["--loader=.data:text"],
    );
    expectForm(ID, RELIANCE, "exit status", exitCode, failStatus(0));
    expectForm(ID, RELIANCE, "--loader=.data:text inlines the file as a string", out.includes('"payload-text"'), failFlag(true));
  });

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
  });
});
