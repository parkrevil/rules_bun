// The fixture targets of bun_build that oracle_test compares with the oracle run (FR-041,
// data-model.md "Fixtures"). Each row's options are written from data-model.md's "Passed as"
// column, never read from build.bzl; the rule-owned --outdir and --entry-naming are derived
// from the row's mode, package and name in oracle.test.ts.

/** The package all fixture groups lie under. */
export const FIXTURES = "bun/tests/build/fixtures";

export interface Fixture {
  /** `<group package>:<name>` relative to FIXTURES, e.g. `basic:bundle`. */
  target: string;
  /** File mode (`<name>.js` and the declared map and CSS bundle) or one output directory. */
  mode: "file" | "directory";
  /** File mode: the declared outputs' suffixes after `<name>`, `.js` first. */
  outputs?: string[];
  /** Declared files, `[mirror path, rlocation path]`. */
  files: [string, string][];
  /** Produced directories among the inputs, `[mirror path, rlocation path]`. */
  trees?: [string, string][];
  /** Entry points, by mirror path, in BUILD order. */
  entries: string[];
  /** The options after the rule-owned arguments, as data-model.md's "Passed as" column writes them. */
  options: string[];
  /** The oracle's environment (the env group passes Bun's own `--env` with these, research R15). */
  env?: Record<string, string>;
}

/** Declared files of the fixture tree, by path relative to FIXTURES. */
export function files(...paths: string[]): [string, string][] {
  return paths.map((path) => [`${FIXTURES}/${path}`, `_main/${FIXTURES}/${path}`]);
}

/** Mirror paths of entry points, by path relative to FIXTURES. */
export function entries(...paths: string[]): string[] {
  return paths.map((path) => `${FIXTURES}/${path}`);
}

/** The package of a fixture row, relative to the workspace root. */
export function packageOf(fixture: Fixture): string {
  return `${FIXTURES}/${fixture.target.slice(0, fixture.target.indexOf(":"))}`;
}

/** The target name of a fixture row. */
export function nameOf(fixture: Fixture): string {
  return fixture.target.slice(fixture.target.indexOf(":") + 1);
}

const MULTI = files("multi/app/x/main.ts", "multi/app/y/index.mts", "multi/app/shared.ts");
const MULTI_ENTRIES = entries("multi/app/x/main.ts", "multi/app/y/index.mts");
const MULTI_DIR: [string, string][] = [[`${FIXTURES}/multi/multi_dir`, `_main/${FIXTURES}/multi/multi_dir`]];

export const ROWS: Fixture[] = [
  // basic (US1-1, FR-001)
  {
    target: "basic:bundle",
    mode: "file",
    files: files("basic/main.ts", "lib/greet.ts"),
    entries: entries("basic/main.ts"),
    options: [],
  },
  // mode (research R5): output_dir, entry_points with one entry, a file-mode name holding "/"
  { target: "mode:dir_flag", mode: "directory", files: files("mode/main.ts"), entries: entries("mode/main.ts"), options: [] },
  { target: "mode:dir_list", mode: "directory", files: files("mode/main.ts"), entries: entries("mode/main.ts"), options: [] },
  { target: "mode:nested/file", mode: "file", files: files("mode/main.ts"), entries: entries("mode/main.ts"), options: [] },
  // multi (FR-016, research R7, E13, E59)
  { target: "multi:multi_dir", mode: "directory", files: MULTI, entries: MULTI_ENTRIES, options: [] },
  {
    target: "multi:multi_root",
    mode: "directory",
    files: MULTI,
    entries: MULTI_ENTRIES,
    options: [`--root=${FIXTURES}/multi`],
  },
  // The workspace root as root: `--root=.` (data-model.md, `root` row).
  { target: "multi:multi_root_workspace", mode: "directory", files: MULTI, entries: MULTI_ENTRIES, options: ["--root=."] },
  // generated: an entry a rule wrote, and an entry of another package
  {
    target: "generated:gen",
    mode: "file",
    files: files("generated/gen.ts"),
    entries: entries("generated/gen.ts"),
    options: [],
  },
  {
    target: "generated:other_pkg",
    mode: "file",
    files: files("lib/entry.ts"),
    entries: entries("lib/entry.ts"),
    options: [],
  },
  // assets: a CSS import in file mode with output_css (research R5, E53)
  {
    target: "assets:css_file",
    mode: "file",
    outputs: [".js", ".css"],
    files: files("assets/css.ts", "assets/style.css"),
    entries: entries("assets/css.ts"),
    options: [],
  },
  // dir_input: a file of a produced directory through srcs and through a bun_library's data (FR-008)
  {
    target: "dir_input:from_srcs",
    mode: "file",
    files: files("dir_input/main.ts"),
    trees: MULTI_DIR,
    entries: entries("dir_input/main.ts"),
    options: [],
  },
  {
    target: "dir_input:from_data",
    mode: "file",
    files: files("dir_input/main.ts"),
    trees: MULTI_DIR,
    entries: entries("dir_input/main.ts"),
    options: [],
  },
  // tsconfig and package_json: declared configuration files take effect (FR-021, US3-4)
  {
    target: "tsconfig:declared",
    mode: "file",
    files: files("tsconfig/main.tsx", "tsconfig/tsconfig.json", "tsconfig/lib/util.ts"),
    entries: entries("tsconfig/main.tsx"),
    options: [],
  },
  {
    target: "package_json:declared",
    mode: "file",
    files: files("package_json/main.ts", "package_json/package.json", "package_json/side.ts", "package_json/lib.ts"),
    entries: entries("package_json/main.ts"),
    options: [],
  },
  {
    target: "package_json:undeclared",
    mode: "file",
    files: files("package_json/main.ts", "package_json/side.ts", "package_json/lib.ts"),
    entries: entries("package_json/main.ts"),
    options: [],
  },
];
