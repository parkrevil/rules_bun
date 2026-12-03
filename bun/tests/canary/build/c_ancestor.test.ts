// Canary C-ANCESTOR (research Part 5, E9-E11, R4): pins that each of `node_modules`,
// `package.json`, `tsconfig.json` and `jsconfig.json` in an ancestor of Bun's working
// directory changes the bundle `bun build` writes, compared with the same build without it.
// The working directory itself never holds the file. When this fails, revisit the ancestor
// check's list (R4): a file that no longer takes effect can leave the list, and a new one
// that does must join it.

import { test } from "bun:test";
import { join } from "node:path";
import { bunBuild, expectForm, red, scratch, writeFiles, type Files } from "./support";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 52). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 21.61 /
// 60.92 / 110.59; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ID = "C-ANCESTOR";
const RELIANCE = "the ancestor check's list: node_modules, package.json, tsconfig.json, jsconfig.json (research R4)";

interface Bundle {
  exitCode: number;
  text: string;
}

/**
 * Builds `entry` (to standard output) from `<scratch>/work`, with `ancestor` written to
 * `<scratch>`, the parent of the working directory (none when empty).
 */
function bundle(work: Files, ancestor: Files, entry: string): Bundle {
  const root = scratch("ancestor");
  const cwd = join(root, "work");
  writeFiles(cwd, work);
  writeFiles(root, ancestor);
  const result = bunBuild(cwd, [entry]);
  return { exitCode: result.exitCode, text: result.stdout + result.stderr };
}

/** The bundle without and with the ancestor file, and whether they differ. */
function compare(work: Files, ancestor: Files, entry: string) {
  const without = bundle(work, {}, entry);
  const withFile = bundle(work, ancestor, entry);
  // Bun prints no absolute scratch path into a bundle (research E1-E3), so a plain
  // comparison holds; the scratch directories differ only in their random suffix.
  const differs = without.exitCode !== withFile.exitCode || without.text !== withFile.text;
  return { without, withFile, differs };
}

const alterBool = (expected: boolean) => !expected;

test("node_modules/leak in an ancestor resolves an import that fails without it", () => {
  const work = { "main.js": 'import leak from "leak";\nconsole.log(leak);\n' };
  const ancestor = {
    "node_modules/leak/package.json": '{"name":"leak","main":"index.js"}\n',
    "node_modules/leak/index.js": 'module.exports = "LEAKED_FROM_ANCESTOR";\n',
  };
  const { without, withFile, differs } = compare(work, ancestor, "main.js");
  expectForm(ID, RELIANCE, "the bundle changes with node_modules/leak in an ancestor", differs, red(alterBool)(true));
  expectForm(ID, RELIANCE, "without it the import of leak is unresolved", without.exitCode !== 0 && without.text.includes("Could not resolve"), red(alterBool)(true));
  expectForm(ID, RELIANCE, "with it the build succeeds and bundles leak", withFile.exitCode === 0 && withFile.text.includes("LEAKED_FROM_ANCESTOR"), red(alterBool)(true));
}, SPAWN_TIMEOUT_MS);

test("package.json in an ancestor changes the bundle", () => {
  const work = {
    "main.js": 'import "./side.js";\nconsole.log("main");\n',
    "side.js": 'console.log("side");\n',
  };
  const ancestor = { "package.json": '{ "type": "commonjs", "sideEffects": false }\n' };
  const { without, withFile, differs } = compare(work, ancestor, "main.js");
  expectForm(ID, RELIANCE, "the bundle changes with package.json in an ancestor", differs, red(alterBool)(true));
  expectForm(ID, RELIANCE, "without it side.js is plain code", without.text.includes("__commonJS(function"), red(alterBool)(false));
  expectForm(ID, RELIANCE, "with it side.js is wrapped as CommonJS", withFile.text.includes("__commonJS(function"), red(alterBool)(true));
}, SPAWN_TIMEOUT_MS);

test("tsconfig.json in an ancestor changes the bundle", () => {
  const work = { "main.tsx": "export default <div />;\n" };
  const ancestor = { "tsconfig.json": '{ "compilerOptions": { "jsx": "react-jsxdev", "jsxImportSource": "ancestor-jsx" } }\n' };
  const { withFile, differs } = compare(work, ancestor, "main.tsx");
  expectForm(ID, RELIANCE, "the bundle changes with tsconfig.json in an ancestor", differs, red(alterBool)(true));
  expectForm(ID, RELIANCE, "the ancestor's jsxImportSource is applied", withFile.text.includes("ancestor-jsx/jsx-dev-runtime"), red(alterBool)(true));
}, SPAWN_TIMEOUT_MS);

test("jsconfig.json in an ancestor changes the bundle", () => {
  const work = { "main.jsx": "export default <div />;\n" };
  const ancestor = { "jsconfig.json": '{ "compilerOptions": { "jsx": "react-jsxdev", "jsxImportSource": "ancestor-jsx" } }\n' };
  const { withFile, differs } = compare(work, ancestor, "main.jsx");
  expectForm(ID, RELIANCE, "the bundle changes with jsconfig.json in an ancestor", differs, red(alterBool)(true));
  expectForm(ID, RELIANCE, "the ancestor's jsxImportSource is applied", withFile.text.includes("ancestor-jsx/jsx-dev-runtime"), red(alterBool)(true));
}, SPAWN_TIMEOUT_MS);
