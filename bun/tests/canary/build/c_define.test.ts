// Canary C-DEFINE (research E24, E81, Part 5): pins how the pinned Bun reads a `--define` value,
// as bun_build's and bun_compile's `define` doc states it: a JSON value as that value, a value that
// starts with one as only that leading value (`1 + 2` gives `1`), a name or a chain of names joined
// by `.` as that expression, and other text as a string. No rule behavior relies on it: the rule
// passes each entry as one `--define`. When this fails, revisit the `define` doc.

import { describe, test } from "bun:test";
import { bunBuild, expectForm, red, scratch, writeFiles } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 54). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 12.93 /
// 40.45 / 71.39; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ID = "C-DEFINE";
const RELIANCE = "the define doc of bun_build and bun_compile: how Bun reads a --define value (research E24, E81)";

/** The argument of `console.log(A)` in the bundle of an entry built with `--define=A=<value>`. */
function inlined(value: string): string {
  const dir = scratch("c-define");
  writeFiles(dir, { "main.ts": "declare const A: unknown;\nconsole.log(A);\n" });
  const build = bunBuild(dir, ["main.ts", `--define=A=${value}`]);
  expectForm(ID, RELIANCE, `exit code with --define=A=${value}`, build.exitCode, 0);
  const line = build.stdout.split("\n").find((l) => l.startsWith("console.log(")) ?? "";
  return line.slice("console.log(".length, -");".length);
}

const alter = red((value: string) => `altered ${value}`);

describe(ID, () => {
  for (const [value, expected] of [
    ['"str"', '"str"'],
    ["true", "true"],
    ['{"a":1}', "{ a: 1 }"],
    ["1 + 2", "1"],
    ["foo.bar", "foo.bar"],
    ["not json", '"not json"'],
    ["foo()", '"foo()"'],
  ]) {
    test(`--define=A=${value} inlines ${expected}`, () => {
      expectForm(ID, RELIANCE, `the inlined value of ${value}`, inlined(value), alter(expected));
    }, SPAWN_TIMEOUT_MS);
  }
});
