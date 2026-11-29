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
  /** An OS (`process.platform`) where the target is incompatible and the row is skipped. */
  skipOn?: string;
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

// US2: the bundling options (FR-010–FR-018), each value of each option as data-model.md's
// "Passed as" column writes it.

function file(target: string, paths: string[], entry: string, options: string[], outputs?: string[]): Fixture {
  return { target, mode: "file", files: files(...paths), entries: entries(entry), options, outputs };
}

function directory(target: string, paths: string[], entryPaths: string[], options: string[], env?: Record<string, string>): Fixture {
  return { target, mode: "directory", files: files(...paths), entries: entries(...entryPaths), options, env };
}

const FORMATS: Fixture[] = ["browser", "bun", "node"].flatMap((target) =>
  ["esm", "cjs", "iife"].map((format) =>
    file(`formats:${target}_${format}`, ["formats/main.ts", "formats/local.ts"], "formats/main.ts", [
      `--target=${target}`,
      `--format=${format}`,
    ]),
  ),
);

const MINIFY_FLAGS: Record<string, string[]> = {
  plain: [],
  minify: ["--minify"],
  whitespace: ["--minify-whitespace"],
  syntax: ["--minify-syntax"],
  identifiers: ["--minify-identifiers"],
  whitespace_syntax: ["--minify-whitespace", "--minify-syntax"],
  whitespace_identifiers: ["--minify-whitespace", "--minify-identifiers"],
  syntax_identifiers: ["--minify-syntax", "--minify-identifiers"],
  whitespace_syntax_identifiers: ["--minify-whitespace", "--minify-syntax", "--minify-identifiers"],
};
const MINIFY: Fixture[] = Object.entries(MINIFY_FLAGS).map(([name, flags]) =>
  file(`minify:${name}`, ["minify/main.ts"], "minify/main.ts", flags),
);

const SOURCEMAP_FILES = ["sourcemap/main.ts", "sourcemap/sub/b.ts"];
const PUBLIC_PATH = "--public-path=https://cdn.example/";
const SOURCEMAP: Fixture[] = [
  file("sourcemap:file_none", SOURCEMAP_FILES, "sourcemap/main.ts", ["--sourcemap=none"]),
  file("sourcemap:file_linked", SOURCEMAP_FILES, "sourcemap/main.ts", ["--sourcemap=linked"], [".js", ".js.map"]),
  file("sourcemap:file_external", SOURCEMAP_FILES, "sourcemap/main.ts", ["--sourcemap=external"], [".js", ".js.map"]),
  file("sourcemap:file_inline", SOURCEMAP_FILES, "sourcemap/main.ts", ["--sourcemap=inline"]),
  file("sourcemap:file_linked_public", SOURCEMAP_FILES, "sourcemap/main.ts", ["--sourcemap=linked", PUBLIC_PATH], [".js", ".js.map"]),
  directory("sourcemap:dir_none", SOURCEMAP_FILES, ["sourcemap/main.ts"], ["--sourcemap=none"]),
  directory("sourcemap:dir_linked", SOURCEMAP_FILES, ["sourcemap/main.ts"], ["--sourcemap=linked"]),
  directory("sourcemap:dir_external", SOURCEMAP_FILES, ["sourcemap/main.ts"], ["--sourcemap=external"]),
  directory("sourcemap:dir_inline", SOURCEMAP_FILES, ["sourcemap/main.ts"], ["--sourcemap=inline"]),
  directory("sourcemap:dir_linked_public", SOURCEMAP_FILES, ["sourcemap/main.ts"], ["--sourcemap=linked", PUBLIC_PATH]),
];

const SPLITTING: Fixture[] = [
  directory(
    "splitting:split",
    ["splitting/a.ts", "splitting/b.ts", "splitting/shared.ts", "splitting/lazy.ts"],
    ["splitting/a.ts", "splitting/b.ts"],
    ["--splitting"],
  ),
  directory("mode:entry_splitting", ["mode/main.ts"], ["mode/main.ts"], ["--splitting"]),
];

const ASSETS: Fixture[] = [
  directory(
    "assets:assets_dir",
    ["assets/assets.ts", "assets/logo.png", "assets/notes.txt", "assets/style.css"],
    ["assets/assets.ts"],
    ["--loader=.txt:file"],
  ),
  directory("assets:native_bun", ["assets/native.ts", "assets/addon.node", "assets/mod.wasm"], ["assets/native.ts"], ["--target=bun"]),
  directory("assets:native_node", ["assets/native.ts", "assets/addon.node", "assets/mod.wasm"], ["assets/native.ts"], ["--target=node"]),
  file("assets:css_file_linked", ["assets/css.ts", "assets/style.css"], "assets/css.ts", ["--sourcemap=linked"], [".js", ".css", ".js.map"]),
];

const EXTERNAL: Fixture[] = [
  file("external:external_exact", ["external/main.ts"], "external/main.ts", ["--external=bundle-cjs"]),
  file("external:external_wildcard", ["external/main.ts"], "external/main.ts", ["--external=bundle-*"]),
  file("external:packages_external", ["external/main.ts"], "external/main.ts", ["--packages=external"]),
  file("external:packages_bundle", ["external/main.ts"], "external/main.ts", ["--packages=bundle"]),
];

const DEFINE_FILES = ["define/main.ts", "define/other.ts", "define/x.data", "define/y.cfg"];
const DEFINE_ENTRIES = ["define/main.ts", "define/other.ts"];
const DEFINE: Fixture[] = [
  directory("define:define_a", DEFINE_FILES, DEFINE_ENTRIES, ['--define=A="x"', "--define=nested.flag=true"]),
  directory("define:define_b", DEFINE_FILES, DEFINE_ENTRIES, ['--define=A="x"', "--define=nested.flag=true"]),
  directory("define:loader_a", DEFINE_FILES, DEFINE_ENTRIES, ["--loader=.cfg:json", "--loader=.data:text"]),
  directory("define:loader_b", DEFINE_FILES, DEFINE_ENTRIES, ["--loader=.cfg:json", "--loader=.data:text"]),
  // Values that are not JSON (research E24).
  directory("define:define_not_json", DEFINE_FILES, DEFINE_ENTRIES, ["--define=A=not json", "--define=B=foo.bar"]),
  // A JSON string literal of 30,000 characters, and of 33,000, over Windows' command-line limit
  // (research R13): the rule passes it whole on Linux and macOS.
  directory("define:define_30000", DEFINE_FILES, DEFINE_ENTRIES, [`--define=A="${"a".repeat(29998)}"`]),
  { ...directory("define:define_33000", DEFINE_FILES, DEFINE_ENTRIES, [`--define=A="${"a".repeat(32998)}"`]), skipOn: "win32" },
];

const NAMING: Fixture[] = [
  directory(
    "naming:templates",
    ["naming/pages/home.ts", "naming/admin/panel.ts", "naming/shared.ts", "naming/logo.png"],
    ["naming/pages/home.ts", "naming/admin/panel.ts"],
    [
      "--splitting",
      "--entry-naming=[dir]/e-[name]-[hash].[ext]",
      "--chunk-naming=c-[name]-[hash].[ext]",
      "--asset-naming=a/[name]-[hash].[ext]",
      PUBLIC_PATH,
    ],
  ),
];

// Loaders in the usage bun.com/docs/bundler/loaders documents (research R6, E28, E41, E43):
// name, imported files, file or directory mode, further flags.
const LOADER_TABLE: [string, string[], "file" | "directory", string[]][] = [
  ["js", ["data.mjs"], "file", []],
  ["jsx", ["data.jsx"], "file", ["--packages=external"]],
  ["ts", ["data.ts"], "file", []],
  ["tsx", ["data.tsx"], "file", ["--packages=external"]],
  ["json", ["data.json"], "file", []],
  ["jsonc", ["data.jsonc"], "file", []],
  ["toml", ["data.toml"], "file", []],
  ["yaml", ["data.yaml"], "file", []],
  ["xml", ["data.xml"], "file", []],
  ["text", ["data.txt"], "file", []],
  ["json5", ["data.json5"], "file", []],
  ["md", ["data.md"], "file", []],
  ["markdown", ["data.markdown"], "file", []],
  ["css", ["style.css"], "directory", []],
  ["file", ["logo.png"], "directory", []],
  ["napi", ["addon.node"], "directory", ["--target=bun"]],
  ["html", ["page.html", "page.ts"], "directory", ["--target=bun"]],
  ["sqlite", ["my.db"], "file", ["--target=bun"]],
  ["sqlite_embed", ["my.db"], "directory", ["--target=bun"]],
];
// Mapped extensions where the mapping takes effect as documented (none for jsonc, sqlite,
// .json5, .md and .markdown).
const MAPPED_TABLE: [string, string[], "file" | "directory", string[]][] = [
  ["js", ["data.xjs"], "file", []],
  ["jsx", ["data.xjsx"], "file", ["--packages=external"]],
  ["ts", ["data.xts"], "file", []],
  ["tsx", ["data.xtsx"], "file", ["--packages=external"]],
  ["json", ["data.xjson"], "file", []],
  ["toml", ["data.xtoml"], "file", []],
  ["yaml", ["data.xyaml"], "file", []],
  ["xml", ["data.xxml"], "file", []],
  ["text", ["data.xtext"], "file", []],
  ["css", ["style.xcss"], "directory", []],
  ["file", ["logo.xfile"], "directory", []],
  ["napi", ["addon.xnapi"], "directory", ["--target=bun"]],
  ["html", ["page.xhtml", "page.ts"], "directory", ["--target=bun"]],
];

function loaderRow(target: string, entry: string, imported: string[], mode: "file" | "directory", options: string[]): Fixture {
  const paths = [entry, ...imported].map((path) => `loaders/${path}`);
  return mode === "file"
    ? file(`loaders:${target}`, paths, `loaders/${entry}`, options)
    : directory(`loaders:${target}`, paths, [`loaders/${entry}`], options);
}

const LOADERS: Fixture[] = [
  ...LOADER_TABLE.map(([name, imported, mode, options]) => loaderRow(`loader_${name}`, `use_${name}.ts`, imported, mode, options)),
  ...MAPPED_TABLE.map(([name, imported, mode, options]) =>
    loaderRow(`mapped_${name}`, `use_mapped_${name}.ts`, imported, mode, [...options, `--loader=.${imported[0].split(".").pop()}:${name}`]),
  ),
];

// env: the oracle passes Bun's own --env=<mode> with exactly the declared variables that mode
// selects in its environment, never the rule's --define=process.env.… (research R15, LD-2).
const ENV_ALL: Record<string, string> = {
  PUBLIC_A: 'say "hi"\né',
  PUBLIC_B: "b",
  PUBLIC_URL: "https://api.example",
  PUBLIC_UNUSED: "u",
  OTHER: "o",
};
const publicOf = (env: Record<string, string>) => Object.fromEntries(Object.entries(env).filter(([name]) => name.startsWith("PUBLIC_")));
const ENV: Fixture[] = [
  { ...file("env:env_inline", ["env/main.ts"], "env/main.ts", ["--env=inline"]), env: ENV_ALL },
  { ...file("env:env_prefix", ["env/main.ts"], "env/main.ts", ["--env=PUBLIC_*"]), env: publicOf(ENV_ALL) },
  { ...file("env:env_disable", ["env/main.ts"], "env/main.ts", ["--env=disable"]), env: {} },
  file("env:env_unset", ["env/main.ts"], "env/main.ts", []),
  directory("env:url_a", ["env/main.ts"], ["env/main.ts"], ["--env=PUBLIC_*"], publicOf({ ...ENV_ALL, PUBLIC_URL: "https://a.example" })),
  directory("env:url_b", ["env/main.ts"], ["env/main.ts"], ["--env=PUBLIC_*"], publicOf({ ...ENV_ALL, PUBLIC_URL: "https://b.example" })),
];

ROWS.push(...FORMATS, ...MINIFY, ...SOURCEMAP, ...SPLITTING, ...ASSETS, ...EXTERNAL, ...DEFINE, ...NAMING, ...LOADERS, ...ENV);
