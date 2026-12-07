// The launcher's decision on the command line of the second Bun process
// (bun/private/command_line.js; feature 009 research R1-R3, data-model.md §1,
// contracts/command-line.md), called with the platform as a parameter and, for the run, with a
// replaced spawn, so that every outcome is checked on every OS. Expected lengths are computed here
// from data-model.md §1's definitions, never through the module.

import { describe, expect, test } from "bun:test";
import { join } from "node:path";

// The module is a data file of this test, copied beside it: <copy tree>/_main/bun/private/.
const commandLine = await import(join(import.meta.dir, "..", "..", "..", "private", "command_line.js"));

const LABEL = "//p:t";

/** The least length: no argument quoted, single spaces, the terminating null (data-model.md §1). */
function leastOf(args: string[]): number {
  return args.join(" ").length + 1;
}

/** The most length: every argument quoted, each `"` and `\` escaped (data-model.md §1). */
function mostOf(args: string[]): number {
  let sum = 0;
  for (const arg of args) sum += arg.length + 2 + [...arg].filter((ch) => ch === '"' || ch === "\\").length;
  return sum + Math.max(args.length - 1, 0) + 1;
}

// Least over 32,767 on every platform.
const OVER = ["bun", "a".repeat(32767)];
// Least and most within 32,767.
const WITHIN = ["bun", "test", "a b", 'c"d'];
// Least within 32,767, most over it: each argument holds a newline, or a vertical tab, and no
// space, so only quoting puts it over (2 more characters per argument).
const BAND_NEWLINE = ["bun", ...Array(8000).fill("x\n")];
const BAND_VTAB = ["bun", ...Array(8000).fill("x\v")];

// At the limit (T057): ["bun", <n characters, none quoted or escaped>] has least n + 5 and most
// n + 9. LEAST_* are at and one over the limit; MOST_* have most at and one over it, least within.
const LEAST_AT = ["bun", "a".repeat(32762)];
const LEAST_OVER = ["bun", "a".repeat(32763)];
const MOST_AT = ["bun", "a".repeat(32758)];
const MOST_OVER = ["bun", "a".repeat(32759)];

function note(args: string[]): string {
  return (
    `rules_bun: ${LABEL}: the command line of the second Bun process is ${leastOf(args)} characters long ` +
    `with no argument quoted and ${mostOf(args)} with every argument quoted and escaped, and Windows' limit ` +
    "is 32767 characters (CreateProcessW, the terminating null included); the limit may be why Bun failed"
  );
}

function refusal(args: string[]): string {
  return `${LABEL}: the command line of the second Bun process is at least ${leastOf(args)} characters long, over the limit of 32767`;
}

describe("commandLineBounds", () => {
  for (const [name, args, least, most] of [
    ["an empty argument", [""], 1, 3],
    ["a double quote", ['a"b'], 4, 7],
    ["a backslash", ["a\\b"], 4, 7],
    ["a space", ["a b"], 4, 6],
    ["a tab", ["a\tb"], 4, 6],
    ["a newline", ["a\nb"], 4, 6],
    ["a vertical tab", ["a\vb"], 4, 6],
    ["two arguments", ["bun", 'x"\\y'], 9, 15],
  ] as [string, string[], number, number][]) {
    test(`bounds ${name}`, () => {
      expect(commandLine.commandLineBounds(args)).toEqual({ least, most });
    });
  }
});

describe("checkCommandLine", () => {
  for (const platform of ["win32", "linux", "darwin"]) {
    test(`on ${platform}, a least length over the limit is refused, naming it and the limit`, () => {
      expect(() => commandLine.checkCommandLine(LABEL, OVER, platform)).toThrow(refusal(OVER));
    });
  }

  test("on win32, a most length within the limit is within", () => {
    expect(commandLine.checkCommandLine(LABEL, WITHIN, "win32")).toBe("within");
  });

  test("on win32, newline arguments within the limit unquoted and over it quoted are unknown", () => {
    expect(commandLine.checkCommandLine(LABEL, BAND_NEWLINE, "win32")).toBe("unknown");
  });

  test("on win32, vertical-tab arguments within the limit unquoted and over it quoted are unknown", () => {
    expect(commandLine.checkCommandLine(LABEL, BAND_VTAB, "win32")).toBe("unknown");
  });

  for (const platform of ["linux", "darwin"]) {
    test(`on ${platform}, a least length within the limit is within, whatever quoting would add`, () => {
      expect(commandLine.checkCommandLine(LABEL, BAND_NEWLINE, platform)).toBe("within");
    });
  }
});

const OPTIONS = { cwd: "/w", env: {}, stdin: "inherit", stdout: "inherit", stderr: "inherit" };

/** A replaced spawn whose child's `exited` is `exited()` and whose `signalCode` is `signalCode`. */
function exitsWith(exited: () => Promise<number>, signalCode: string | null = null) {
  return () => ({ exited: exited(), signalCode });
}

function throwing(message: string) {
  return () => {
    throw new Error(message);
  };
}

/** Runs `runSecondProcess` and returns its result, or its rejection, with what it reported. */
async function run(args: string[], platform: string, spawn: () => unknown) {
  const reports: string[] = [];
  const outcome = await commandLine
    .runSecondProcess(LABEL, args, OPTIONS, platform, spawn, (line: string) => reports.push(line))
    .then(
      (result: unknown) => ({ result }),
      (error: unknown) => ({ error }),
    );
  return { ...outcome, reports };
}

describe("runSecondProcess", () => {
  test("on win32 in the band, a spawn that throws reports the note and the error, and exits 1", async () => {
    expect(await run(BAND_NEWLINE, "win32", throwing("spawn failed"))).toEqual({
      result: { exitCode: 1, signalCode: null },
      reports: [`${note(BAND_NEWLINE)}: spawn failed`],
    });
  });

  test("on win32 in the band, an exited that rejects reports the note and the error, and exits 1", async () => {
    expect(await run(BAND_NEWLINE, "win32", exitsWith(() => Promise.reject(new Error("no process"))))).toEqual({
      result: { exitCode: 1, signalCode: null },
      reports: [`${note(BAND_NEWLINE)}: no process`],
    });
  });

  test("on win32 in the band, exit 0 reports nothing", async () => {
    expect(await run(BAND_NEWLINE, "win32", exitsWith(() => Promise.resolve(0)))).toEqual({
      result: { exitCode: 0, signalCode: null },
      reports: [],
    });
  });

  test("on win32 in the band, a non-zero exit reports the note and keeps the status", async () => {
    expect(await run(BAND_NEWLINE, "win32", exitsWith(() => Promise.resolve(3)))).toEqual({
      result: { exitCode: 3, signalCode: null },
      reports: [note(BAND_NEWLINE)],
    });
  });

  test("on win32 in the band, a signal reports the note and keeps the signal", async () => {
    expect(await run(BAND_NEWLINE, "win32", exitsWith(() => Promise.resolve(143), "SIGTERM"))).toEqual({
      result: { exitCode: 143, signalCode: "SIGTERM" },
      reports: [note(BAND_NEWLINE)],
    });
  });

  test("on win32 within the limit, a non-zero exit reports nothing", async () => {
    expect(await run(WITHIN, "win32", exitsWith(() => Promise.resolve(3)))).toEqual({
      result: { exitCode: 3, signalCode: null },
      reports: [],
    });
  });

  test("on linux, the band's arguments exit non-zero without a note", async () => {
    expect(await run(BAND_NEWLINE, "linux", exitsWith(() => Promise.resolve(3)))).toEqual({
      result: { exitCode: 3, signalCode: null },
      reports: [],
    });
  });

  test("on win32 within the limit, a spawn that throws rejects with its error unchanged", async () => {
    const error = new Error("spawn failed");
    const outcome = await run(WITHIN, "win32", () => {
      throw error;
    });
    expect(outcome.reports).toEqual([]);
    expect((outcome as { error?: unknown }).error).toBe(error);
  });
});

describe("at the limit", () => {
  test("the boundary arguments have the lengths they are named for", () => {
    expect([leastOf(LEAST_AT), leastOf(LEAST_OVER), mostOf(MOST_AT), mostOf(MOST_OVER)]).toEqual([
      32767, 32768, 32767, 32768,
    ]);
    expect([leastOf(MOST_AT), leastOf(MOST_OVER)].every((least) => least <= 32767)).toBe(true);
  });

  for (const platform of ["win32", "linux"]) {
    test(`on ${platform}, a least length of 32,767 starts Bun`, async () => {
      expect(await run(LEAST_AT, platform, exitsWith(() => Promise.resolve(0)))).toEqual({
        result: { exitCode: 0, signalCode: null },
        reports: [],
      });
    });

    test(`on ${platform}, a least length of 32,768 is refused`, () => {
      expect(() => commandLine.checkCommandLine(LABEL, LEAST_OVER, platform)).toThrow(refusal(LEAST_OVER));
    });
  }

  test("on win32, a most length of 32,767 adds no note when Bun fails", async () => {
    expect(await run(MOST_AT, "win32", exitsWith(() => Promise.resolve(3)))).toEqual({
      result: { exitCode: 3, signalCode: null },
      reports: [],
    });
  });

  test("on win32, a most length of 32,768 adds the note when Bun fails", async () => {
    expect(await run(MOST_OVER, "win32", exitsWith(() => Promise.resolve(3)))).toEqual({
      result: { exitCode: 3, signalCode: null },
      reports: [note(MOST_OVER)],
    });
  });
});
