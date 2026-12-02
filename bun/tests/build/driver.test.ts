// The checks of bun_build's driver (bun/private/build_driver.js; data-model.md "The private
// directory S", check order; contracts/public-api.md "Errors"), run on private directories the
// test lays out itself. Each check throws an Error whose message is the driver's English
// diagnostic, starting with the target's label.

import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

// The driver is a data file of this test, copied beside it: <copy tree>/_main/bun/private/.
const driver = await import(join(import.meta.dir, "..", "..", "private", "build_driver.js"));

const BIN = "bazel-out/k8-fastbuild/bin";

/** A fresh private directory `S` whose `root/` holds `files` (paths relative to `root/`). */
function privateDir(files: string[] = []): { S: string; root: string } {
  const S = mkdtempSync(join(process.env.TEST_TMPDIR!, "S-"));
  const root = join(S, "root");
  mkdirSync(root, { recursive: true });
  for (const file of files) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), "x");
  }
  return { S, root };
}

/** A file-mode request of the target `//p:<name>` declaring `<name>.js` and `extra` (e.g. `.css`). */
function fileRequest(name: string, extra: string[] = []) {
  const outputs = [".js", ...extra].map((ext) => [`${BIN}/p/${name}${ext}`, `/execroot/${BIN}/p/${name}${ext}`]);
  return { label: `//p:${name}`, mode: "file", outputs };
}

function directoryRequest(name: string) {
  return { label: `//p:${name}`, mode: "directory", outputs: [[`${BIN}/p/${name}`, `/execroot/${BIN}/p/${name}`]] };
}

function message(f: () => void): string {
  try {
    f();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("the check passed where it should fail");
}

describe("checkOutputsWritten", () => {
  test("fails naming the target and a declared bundle Bun did not write", () => {
    const { root } = privateDir([]);
    const text = message(() => driver.checkOutputsWritten(fileRequest("app"), root));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(`${BIN}/p/app.js`);
  });

  test("fails naming the CSS bundle of an output_css request Bun did not write", () => {
    const { root } = privateDir([`${BIN}/p/app.js`]);
    const text = message(() => driver.checkOutputsWritten(fileRequest("app", [".css"]), root));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(`${BIN}/p/app.css`);
    expect(text).not.toContain(`${BIN}/p/app.js`);
  });

  test("fails naming the output directory of a directory-mode request Bun did not write", () => {
    const { root } = privateDir([]);
    const text = message(() => driver.checkOutputsWritten(directoryRequest("web"), root));
    expect(text).toStartWith("//p:web: ");
    expect(text).toContain(`${BIN}/p/web`);
  });

  test("passes when every declared output exists", () => {
    const { root } = privateDir([`${BIN}/p/app.js`, `${BIN}/p/app.css`, `${BIN}/p/web/main.js`]);
    driver.checkOutputsWritten(fileRequest("app", [".css"]), root);
    driver.checkOutputsWritten(directoryRequest("web"), root);
  });
});

describe("checkFileModeFiles", () => {
  test("fails for a CSS bundle the target does not declare, naming it and output_css = True", () => {
    const { root } = privateDir([`${BIN}/p/app.js`, `${BIN}/p/app.css`]);
    const text = message(() => driver.checkFileModeFiles(fileRequest("app"), root));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(`${BIN}/p/app.css`);
    expect(text).toContain("output_css = True");
  });

  test("fails for an asset Bun wrote, naming it and directory mode", () => {
    const { root } = privateDir([`${BIN}/p/app.js`, `${BIN}/p/logo-a1b2c3d4.png`]);
    const text = message(() => driver.checkFileModeFiles(fileRequest("app"), root));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(`${BIN}/p/logo-a1b2c3d4.png`);
    expect(text).toContain("directory mode");
  });

  test("names every file beyond the declared ones", () => {
    const { root } = privateDir([`${BIN}/p/app.js`, `${BIN}/p/logo-a1b2c3d4.png`, `${BIN}/p/page-e5f6.js`, `${BIN}/p/app.css`]);
    const text = message(() => driver.checkFileModeFiles(fileRequest("app"), root));
    for (const file of ["logo-a1b2c3d4.png", "page-e5f6.js", "app.css"]) expect(text).toContain(`${BIN}/p/${file}`);
  });

  test("passes for exactly the declared files", () => {
    const { root } = privateDir([`${BIN}/p/app.js`, `${BIN}/p/app.js.map`, `${BIN}/p/app.css`]);
    driver.checkFileModeFiles(fileRequest("app", [".js.map", ".css"]), root);
  });

  test("lists the output directory at every depth for a target named web/app", () => {
    // The bundle of a name holding "/" lies in a subdirectory of the package's output directory.
    const css = privateDir([`${BIN}/p/web/app.js`, `${BIN}/p/web/app.css`]);
    const text = message(() => driver.checkFileModeFiles(fileRequest("web/app"), css.root));
    expect(text).toStartWith("//p:web/app: ");
    expect(text).toContain(`${BIN}/p/web/app.css`);
    expect(text).toContain("output_css = True");

    const png = privateDir([`${BIN}/p/web/app.js`, `${BIN}/p/logo-a1b2c3d4.png`]);
    const pngText = message(() => driver.checkFileModeFiles(fileRequest("web/app"), png.root));
    expect(pngText).toContain(`${BIN}/p/logo-a1b2c3d4.png`);
    expect(pngText).toContain("directory mode");

    driver.checkFileModeFiles(fileRequest("web/app"), privateDir([`${BIN}/p/web/app.js`]).root);
  });

  test("in directory mode a file under S/root outside the output directory is ignored", () => {
    const { root } = privateDir([`${BIN}/p/web/main.js`, `${BIN}/p/stray.js`, "elsewhere.txt"]);
    driver.checkOutputsWritten(directoryRequest("web"), root);
    driver.checkFileModeFiles(directoryRequest("web"), root);
  });
});

/** A fresh temporary directory of the test. */
function tmpDir(): string {
  return mkdtempSync(join(process.env.TEST_TMPDIR!, "t-"));
}

/** Writes `text` to `path`, creating its directory. */
function write(path: string, text: string | Uint8Array): string {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return path;
}

describe("checkAncestors", () => {
  /** `S` = <tmp>/parent/x/S, the ancestor `<tmp>/parent` holding what `place` puts there. */
  function ancestors(place?: (parent: string) => void): string {
    const parent = join(tmpDir(), "parent");
    const S = join(parent, "x", "S");
    mkdirSync(S, { recursive: true });
    place?.(parent);
    return S;
  }

  for (const name of ["package.json", "tsconfig.json", "jsconfig.json"]) {
    test(`fails naming the path of a ${name} in an ancestor`, () => {
      let path = "";
      const S = ancestors((parent) => (path = write(join(parent, name), "{}")));
      expect(message(() => driver.checkAncestors(S))).toContain(path);
    });
  }

  test("fails naming the path of a node_modules directory in an ancestor", () => {
    let path = "";
    const S = ancestors((parent) => {
      path = join(parent, "node_modules");
      mkdirSync(path);
    });
    expect(message(() => driver.checkAncestors(S))).toContain(path);
  });

  test("passes when no ancestor holds one of them", () => {
    driver.checkAncestors(ancestors());
  });
});

describe("checkAbsolutePaths", () => {
  const WINDOWS = "C:\\Users\\r\\AppData\\Local\\Temp\\rules_bun_build-abc";

  test("fails naming the first output holding S's path in / form", () => {
    const S = privateDir().S;
    const file = write(join(tmpDir(), "app.js"), `// ${S}/root/app.ts\n`);
    const text = message(() => driver.checkAbsolutePaths("//p:app", [file], [S], process.platform));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(file);
  });

  test("passes a file without the path", () => {
    const S = privateDir().S;
    const file = write(join(tmpDir(), "app.js"), "console.log(1);\n");
    driver.checkAbsolutePaths("//p:app", [file], [S], process.platform);
  });

  test("names the first of several files holding it", () => {
    const S = privateDir().S;
    const dir = tmpDir();
    const clean = write(join(dir, "a.js"), "1");
    const first = write(join(dir, "b.js"), `${S}/x`);
    const second = write(join(dir, "c.js"), `${S}/y`);
    const text = message(() => driver.checkAbsolutePaths("//p:app", [clean, first, second], [S], process.platform));
    expect(text).toContain(first);
    expect(text).not.toContain(second);
  });

  test("on win32 fails for the / form of a Windows path", () => {
    const file = write(join(tmpDir(), "a.js"), `// ${WINDOWS.replaceAll("\\", "/")}/root\n`);
    const text = message(() => driver.checkAbsolutePaths("//p:app", [file], [WINDOWS], "win32"));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(file);
  });

  test("on win32 fails for the single-backslash form", () => {
    const file = write(join(tmpDir(), "a.js"), `// ${WINDOWS}\\root\n`);
    const text = message(() => driver.checkAbsolutePaths("//p:app", [file], [WINDOWS], "win32"));
    expect(text).toContain(file);
  });

  test("on win32 fails for the form with each backslash doubled", () => {
    const file = write(join(tmpDir(), "a.js"), `var p = "${WINDOWS.replaceAll("\\", "\\\\")}";\n`);
    const text = message(() => driver.checkAbsolutePaths("//p:app", [file], [WINDOWS], "win32"));
    expect(text).toContain(file);
  });

  test("on win32 passes a file without any form", () => {
    const file = write(join(tmpDir(), "a.js"), "console.log(1);\n");
    driver.checkAbsolutePaths("//p:app", [file], [WINDOWS], "win32");
  });
});

describe("checkCache", () => {
  test("fails naming the cache directory when it holds a file", () => {
    const cache = join(tmpDir(), "cache");
    write(join(cache, "entry"), "x");
    const text = message(() => driver.checkCache("//p:app", cache));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(cache);
  });

  test("passes when it is empty", () => {
    const cache = join(tmpDir(), "cache");
    mkdirSync(cache);
    driver.checkCache("//p:app", cache);
  });
});

describe("runBun", () => {
  test("checks the cache before reporting Bun's failure, then Bun's output, then the driver's line", () => {
    const S = tmpDir();
    mkdirSync(join(S, "tmp"));
    write(join(S, "cache", "entry"), "x");
    write(join(S, "root", "bad.ts"), "export const = ;\n");
    const config = write(join(tmpDir(), "bunfig.toml"), "");
    const request = {
      label: "//p:bad",
      mode: "file",
      arguments: ["--outdir={outdir}", "--entry-naming=bad.[ext]", "bad.ts"],
      outputs: [["out/bad.js", join(tmpDir(), "bad.js")]],
      config,
    };
    const text = message(() => driver.runBun(request, S, process.platform));
    const cache = text.indexOf(join(S, "cache"));
    const bun = text.indexOf("bad.ts");
    const line = text.indexOf("//p:bad: bun build failed");
    expect(cache).toBeGreaterThanOrEqual(0);
    expect(bun).toBeGreaterThan(cache);
    expect(line).toBeGreaterThan(bun);
  });
});

describe("finishCompile", () => {
  const BINARY = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x00, 0x01, 0xff, 0xfe, 0x00, 0x80]);

  /** A compile request declaring `app`, and a private directory `S` whose `root/` holds `files`. */
  function compileCase(files: (S: string) => Record<string, Buffer> = () => ({})) {
    const { S, root } = privateDir([]);
    for (const [name, bytes] of Object.entries(files(S))) {
      write(join(root, BIN, "p", name), bytes);
    }
    const declared = join(tmpDir(), "out", BIN, "p", "app");
    const request = { label: "//p:app", mode: "compile", outputs: [[`${BIN}/p/app`, declared]] };
    return { S, root, declared, request };
  }

  /** `BINARY`, NUL bytes, `text`, NUL bytes, `BINARY`. */
  function around(text: string): Buffer {
    return Buffer.concat([BINARY, Buffer.from(`\0\0${text}\0`), BINARY]);
  }

  test("fails naming the executable Bun did not write", () => {
    const { S, request } = compileCase();
    const text = message(() => driver.finishCompile(request, S, process.platform));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(`${BIN}/p/app`);
  });

  test("copies the executable alone, ignoring any other file Bun wrote", () => {
    const { S, root, declared, request } = compileCase(() => ({ app: BINARY, "app.map": Buffer.from("{}") }));
    driver.finishCompile(request, S, process.platform);
    expect(readdirSync(dirname(declared))).toEqual(["app"]);
    expect(readFileSync(declared).equals(readFileSync(join(root, BIN, "p", "app")))).toBe(true);
  });

  test("fails naming the executable whose bytes hold the path of S", () => {
    const { S, request } = compileCase((S) => ({ app: around(`${S}/root`) }));
    const text = message(() => driver.finishCompile(request, S, process.platform));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain("app");
  });

  test("on win32 fails for the single-backslash form of the path of S", () => {
    const { S, request } = compileCase((S) => ({ app: around(`${S.replaceAll("/", "\\")}\\root`) }));
    const text = message(() => driver.finishCompile(request, S, "win32"));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain("app");
  });

  test("on win32 fails for the form of the path of S with each backslash doubled", () => {
    const { S, request } = compileCase((S) => ({ app: around(S.replaceAll("/", "\\\\")) }));
    const text = message(() => driver.finishCompile(request, S, "win32"));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain("app");
  });
});

describe("checkCommandLine", () => {
  // Windows' limit of a command line, with its terminating null (research R13, W1).
  const LIMIT = 32767;

  test("on win32 fails for a command line whose least length is over the limit, naming it and the limit", () => {
    const args = ["x".repeat(LIMIT)];
    const text = message(() => driver.checkCommandLine("//p:app", args, "win32"));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(String(LIMIT + 1));
    expect(text).toContain("32,767");
  });

  test("on win32 passes a command line just under the limit whole, its quoting unknown", () => {
    expect(driver.checkCommandLine("//p:app", ["x".repeat(LIMIT - 1)], "win32")).toBe("unknown");
  });

  // No quoting rule of the library that spawns Bun is relied on (constitution V; tasks.md T123): a
  // command line that only quoting could take over the limit reaches Bun.
  test("on win32 passes a command line that only quoting could take over the limit", () => {
    expect(driver.checkCommandLine("//p:app", [`${"x".repeat(LIMIT - 3)} `], "win32")).toBe("unknown");
  });

  test("on win32 passes a short command line, within the limit however quoted", () => {
    expect(driver.checkCommandLine("//p:app", ["bun", "build", 'a "b" c'], "win32")).toBe("within");
  });

  // The least length leaves every argument unquoted; the most quotes each and escapes each double
  // quote and backslash (research R13; tasks.md T123).
  for (const [args, least, most] of [
    [["a\nb"], 4, 6],
    [['a"b'], 4, 7],
    [["a\\b"], 4, 7],
    [[""], 1, 3],
    [["a", "b c"], 6, 10],
  ] as [string[], number, number][]) {
    test(`bounds the length of ${JSON.stringify(args)} between ${least} and ${most}`, () => {
      expect(driver.commandLineBounds(args)).toEqual({ least, most });
    });
  }

  for (const platform of ["linux", "darwin"]) {
    test(`on ${platform} passes the same over-long command line`, () => {
      expect(driver.checkCommandLine("//p:app", ["x".repeat(2 * LIMIT)], platform)).toBe("within");
    });
  }
});

describe("runBun on win32 with a command line whose quoting decides whether it fits", () => {
  /** A private directory and a request whose one argument holds 20,000 double quotes: unquoted within the limit, quoted over it. */
  function bandRequest() {
    const S = tmpDir();
    mkdirSync(join(S, "tmp"));
    mkdirSync(join(S, "cache"));
    mkdirSync(join(S, "root"));
    const config = write(join(tmpDir(), "bunfig.toml"), "");
    return { S, request: { label: "//p:app", mode: "file", arguments: [`--define=A=${'"'.repeat(20000)}`, "x.ts"], outputs: [], config } };
  }

  test("names the limit as a possible cause when Bun does not start", () => {
    const { S, request } = bandRequest();
    const spawn = () => {
      throw new Error("the process did not start");
    };
    const text = message(() => driver.runBun(request, S, "win32", spawn));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain("32,767");
    expect(text).toContain("the process did not start");
  });

  test("names the limit as a possible cause beside Bun's output when Bun fails", () => {
    const { S, request } = bandRequest();
    const spawn = () => ({ exitCode: 1, stdout: Buffer.from(""), stderr: Buffer.from("Bun's own error\n") });
    const text = message(() => driver.runBun(request, S, "win32", spawn));
    expect(text).toContain("Bun's own error");
    expect(text).toContain("bun build failed");
    expect(text).toContain("32,767");
  });
});

describe("layOut", () => {
  /** A request with no files or trees and `links`, mirror path pairs under the private root. */
  function linkRequest(links: [string, string][]) {
    return { label: "//p:app", files: [], trees: [], links };
  }

  // An identical link given twice is laid out once; two targets for one link fail naming both
  // (tasks.md T110).
  test("lays out a link given twice once", () => {
    const { root } = privateDir(["node_modules/.bun/b@1.0.0/node_modules/b/index.js"]);
    const link: [string, string] = ["node_modules/.bun/a@1.0.0/node_modules/b", "node_modules/.bun/b@1.0.0/node_modules/b"];
    driver.layOut(linkRequest([link, link]), root, process.platform);
    expect(readdirSync(join(root, "node_modules/.bun/a@1.0.0/node_modules/b"))).toEqual(["index.js"]);
  });

  test("fails naming the link and both targets when a link is given two targets", () => {
    const { root } = privateDir(["x/index.js", "y/index.js"]);
    const text = message(() =>
      driver.layOut(linkRequest([["node_modules/l", "x"], ["node_modules/l", "y"]]), root, process.platform),
    );
    expect(text).toContain("node_modules/l");
    expect(text).toContain(join(root, "x"));
    expect(text).toContain(join(root, "y"));
  });
});

describe("checkInputs", () => {
  // A private root on a Windows execution platform, for path arithmetic only.
  const WINDOWS_ROOT = "C:\\Users\\r\\AppData\\Local\\Temp\\rules_bun_build-abc\\root";

  /** Bun's metafile in a fresh directory, `inputs` keyed by `keys` as `--metafile=` writes it (research E71). */
  function metafile(keys: string[]): string {
    const inputs = Object.fromEntries(keys.map((key) => [key, { bytes: 1, imports: [] }]));
    return write(join(tmpDir(), "meta.json"), JSON.stringify({ inputs, outputs: {} }));
  }

  test("fails naming the target and an input outside S/root, as the path it resolves to", () => {
    const { root } = privateDir();
    const text = message(() =>
      driver.checkInputs("//p:app", metafile(["app/main.ts", "../../outside/far.ts"]), root, process.platform),
    );
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(resolve(root, "../../outside/far.ts"));
    expect(text).not.toContain("main.ts");
  });

  test("names every input outside S/root: under S beside root, and an absolute key", () => {
    const { S, root } = privateDir();
    // The host's own platform: S/root is a real directory of this host (on Windows a drive path).
    const outside = ["../tmp/x.ts", "/etc/hostname"];
    const text = message(() => driver.checkInputs("//p:app", metafile([...outside, "app/lib.ts"]), root, process.platform));
    expect(text).toContain(join(S, "tmp", "x.ts"));
    for (const key of outside) expect(text).toContain(resolve(root, key));
    expect(text).not.toContain("lib.ts");
  });

  test("passes inputs inside S/root: sources, a package of the store, a name starting with .., Bun's node: modules", () => {
    const { root } = privateDir();
    const keys = [
      "app/main.ts",
      "node_modules/.bun/foo@1.0.0/node_modules/foo/index.js",
      "..lib/x.ts",
      // The polyfills Bun bundles for target browser (research E72).
      "node:path",
    ];
    driver.checkInputs("//p:app", metafile(keys), root, process.platform);
  });

  test("on win32 fails for a key on another drive, an absolute key and a .. key with \\, naming each", () => {
    const keys = ["D:/x/far.ts", "C:\\Windows\\far.ts", "..\\..\\outside\\far.ts", "app\\main.ts", "app/lib.ts"];
    const text = message(() => driver.checkInputs("//p:app", metafile(keys), WINDOWS_ROOT, "win32"));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain("D:\\x\\far.ts");
    expect(text).toContain("C:\\Windows\\far.ts");
    expect(text).toContain("C:\\Users\\r\\AppData\\Local\\Temp\\outside\\far.ts");
    expect(text).not.toContain("main.ts");
    expect(text).not.toContain("lib.ts");
  });

  test("fails naming the metafile when Bun wrote none", () => {
    const { root } = privateDir();
    const missing = join(tmpDir(), "meta.json");
    const text = message(() => driver.checkInputs("//p:app", missing, root, process.platform));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain(missing);
  });

  for (const [what, content] of [
    ["is not JSON", "{"],
    ["has no inputs", '{"outputs":{}}'],
    ["has inputs that are not an object", '{"inputs":["app/main.ts"],"outputs":{}}'],
  ]) {
    test(`fails naming the metafile when it ${what}`, () => {
      const { root } = privateDir();
      const path = write(join(tmpDir(), "meta.json"), content);
      const text = message(() => driver.checkInputs("//p:app", path, root, process.platform));
      expect(text).toStartWith("//p:app: ");
      expect(text).toContain(path);
      expect(text).toContain("inputs");
    });
  }
});

describe("checkConfigs", () => {
  /**
   * A private root holding `files` (path relative to root -> text, `<outside>` standing for the
   * directory beside it), and that directory's path with "/" separators, as a JSON string can hold
   * it unescaped on every OS.
   */
  function layout(files: Record<string, string>): { root: string; outside: string } {
    const { S, root } = privateDir();
    const outside = join(S, "outside").replaceAll("\\", "/");
    for (const [name, text] of Object.entries(files)) write(join(root, name), text.replaceAll("<outside>", outside));
    return { root, outside };
  }

  const extend = (value: unknown) => JSON.stringify({ extends: value });

  test("fails naming the target, the config and an absolute extends outside S/root", () => {
    const { root, outside } = layout({ "app/tsconfig.json": extend("<outside>/base.json") });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain("app/tsconfig.json");
    expect(text).toContain(JSON.stringify(`${outside}/base.json`));
  });

  test("fails for a relative extends leaving S/root", () => {
    const { root } = layout({ "app/tsconfig.json": extend("../../outside/base.json") });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform));
    expect(text).toContain("app/tsconfig.json");
    expect(text).toContain('"../../outside/base.json"');
  });

  test("fails for a value Bun joins as a path though it does not start with . (research E73)", () => {
    const { root } = layout({ "app/tsconfig.json": extend("x/../../../outside/base.json") });
    expect(message(() => driver.checkConfigs("//p:app", root, process.platform))).toContain('"x/../../../outside/base.json"');
  });

  test("checks each value of the array form and names only the one outside", () => {
    const { root } = layout({
      "app/a.json": "{}",
      "app/tsconfig.json": extend(["./a.json", "<outside>/b.json"]),
    });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform));
    expect(text).toContain("/b.json");
    expect(text).not.toContain('"./a.json"');
  });

  test("follows an extends chain inside S/root, through any file name, to the value that leaves it", () => {
    const { root } = layout({
      "app/tsconfig.json": extend("./base/tsconfig.base.json"),
      "app/base/tsconfig.base.json": extend("./shared"),
      "app/base/shared.json": extend("../../../outside/base.json"),
    });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform));
    expect(text).toContain("app/base/shared.json");
    expect(text).toContain('"../../../outside/base.json"');
    expect(text).not.toContain("app/tsconfig.json extends");
  });

  test("follows a package specifier to the file Bun.resolveSync finds, and checks its extends", () => {
    const { root } = layout({
      "node_modules/pkg/package.json": '{"name": "pkg", "version": "1.0.0"}',
      "node_modules/pkg/base.json": extend("<outside>/base.json"),
      "app/tsconfig.json": extend("pkg/base.json"),
    });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform));
    expect(text).toContain("node_modules/pkg/base.json");
  });

  test("passes a package specifier that does not resolve", () => {
    const { root } = layout({ "app/tsconfig.json": extend("rules-bun-no-such-package/tsconfig.json") });
    driver.checkConfigs("//p:app", root, process.platform);
  });

  test("ends on a cycle of configs inside S/root", () => {
    const { root } = layout({
      "app/tsconfig.json": extend("./other.json"),
      "app/other.json": extend("./tsconfig.json"),
    });
    driver.checkConfigs("//p:app", root, process.platform);
  });

  test("passes configs whose chains stay inside S/root, and a config Bun's JSONC parser rejects", () => {
    const { root } = layout({
      "tsconfig.json": '{ "compilerOptions": { "jsx": "react" } }',
      "app/tsconfig.json": extend("../tsconfig.json"),
      "lib/jsconfig.json": extend("./base"),
      "lib/base.json": "{}",
      "bad/tsconfig.json": '{ "extends": ',
    });
    driver.checkConfigs("//p:app", root, process.platform);
  });

  test("reads a jsconfig.json as JSONC, with comments and trailing commas, in a package of the store", () => {
    const { root } = layout({
      "node_modules/.bun/q@1.0.0/node_modules/q/jsconfig.json": '{\n  // the base\n  "extends": "<outside>/base.json", /* c */\n}\n',
    });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform));
    expect(text).toContain("node_modules/.bun/q@1.0.0/node_modules/q/jsconfig.json");
  });

  // More than one top-level "extends" key: the pinned Bun applies the first, Bun.JSONC.parse and
  // JSON.parse keep the last, so the config is ambiguous and fails, whichever comes first
  // (research E78; tasks.md T107). The keys are compared decoded; nested keys, comments and strings
  // holding "extends" do not count.
  const ESCAPED_EXTENDS = "\\" + "u0065xtends";

  for (const [what, text] of [
    ["the outside one first", '{"extends": "<outside>/base.json", "extends": "./local.json"}'],
    ["the inside one first", '{"extends": "./local.json", "extends": "<outside>/base.json"}'],
    ["the first spelled with a JSON escape", `{"${ESCAPED_EXTENDS}": "<outside>/base.json", "extends": "./local.json"}`],
  ]) {
    test(`fails naming the config of a duplicate "extends" key, ${what}`, () => {
      const { root } = layout({ "app/tsconfig.json": text, "app/local.json": "{}" });
      const message_ = message(() => driver.checkConfigs("//p:app", root, process.platform));
      expect(message_).toStartWith("//p:app: ");
      expect(message_).toContain('app/tsconfig.json holds 2 top-level "extends" keys');
    });
  }

  // The scan is a superset of what the pinned Bun reads (research E79): keys and strings in single
  // quotes, which Bun and Bun.JSONC.parse accept, and bare keys, which Bun rejects, count too, and
  // every top-level "extends" value the scan finds is checked (tasks.md T108).
  for (const [what, text] of [
    ["in single quotes", "{'extends': '<outside>/base.json', 'extends': './local.json'}"],
    ["in mixed quotes", "{'extends': '<outside>/base.json', \"extends\": './local.json'}"],
    ["one a bare key", "{extends: '<outside>/base.json', 'extends': './local.json'}"],
    ["the first in single quotes with a JSON escape", `{'${ESCAPED_EXTENDS}': '<outside>/base.json', 'extends': './local.json'}`],
  ]) {
    test(`fails naming the config of a duplicate "extends" key ${what}`, () => {
      const { root } = layout({ "app/tsconfig.json": text, "app/local.json": "{}" });
      expect(message(() => driver.checkConfigs("//p:app", root, process.platform))).toContain(
        'app/tsconfig.json holds 2 top-level "extends" keys',
      );
    });
  }

  for (const [what, text] of [
    ["in single quotes", "{'extends': '<outside>/base.json'}"],
    ["under a bare key, which Bun's reader rejects", "{extends: '<outside>/base.json'}"],
    ["in an array in single quotes", "{'extends': ['./local.json', '<outside>/base.json']}"],
  ]) {
    test(`fails for an "extends" value outside S/root ${what}`, () => {
      const { root } = layout({ "app/tsconfig.json": text, "app/local.json": "{}" });
      const text_ = message(() => driver.checkConfigs("//p:app", root, process.platform));
      expect(text_).toContain("app/tsconfig.json extends");
      expect(text_).toContain("/base.json");
    });
  }

  // Keys are decoded with JavaScript's string escapes, and a key written with any backslash counts as
  // a possible "extends", its value checked as one: the pinned Bun reads \x escapes in a key
  // (research E84; tasks.md T119).
  const BS = "\\";
  for (const [what, text] of [
    ["the first written with \\x", `{"e${BS}x78tends": "<outside>/base.json", "extends": "./local.json"}`],
    ["the first written with \\u{...}", `{"e${BS}u{78}tends": "<outside>/base.json", "extends": "./local.json"}`],
    ["the first written with an octal escape", `{"e${BS}170tends": "<outside>/base.json", "extends": "./local.json"}`],
    ["one an escaped key of another name", `{"comp${BS}x69lerOptions": "./local.json", "extends": "./local.json"}`],
  ]) {
    test(`fails naming the config of a duplicate "extends" key, ${what}`, () => {
      const { root } = layout({ "app/tsconfig.json": text, "app/local.json": "{}" });
      expect(message(() => driver.checkConfigs("//p:app", root, process.platform))).toContain(
        'app/tsconfig.json holds 2 top-level "extends" keys',
      );
    });
  }

  test("checks the value of a lone key written with an escape, whatever its name", () => {
    const { root } = layout({ "app/tsconfig.json": `{"e${BS}x78tends": "<outside>/base.json"}` });
    expect(message(() => driver.checkConfigs("//p:app", root, process.platform))).toContain("app/tsconfig.json extends");
  });

  test("passes a lone key of another name written with an escape whose value stays inside", () => {
    const { root } = layout({ "app/tsconfig.json": `{"comp${BS}x69lerOptions": "./local.json"}`, "app/local.json": "{}" });
    driver.checkConfigs("//p:app", root, process.platform);
  });

  // A line comment ends at every ECMAScript line terminator, LF, CR, U+2028 and U+2029, as the
  // pinned Bun's reader ends it (research E86; tasks.md T122).
  for (const [what, terminator] of [
    ["CR", "\r"],
    ["U+2028", String.fromCharCode(0x2028)],
    ["U+2029", String.fromCharCode(0x2029)],
  ]) {
    test(`fails naming the config of a duplicate "extends" key after a line comment ended by ${what}`, () => {
      const text = `{// a comment${terminator}"extends": "<outside>/base.json", "extends": "./local.json"}`;
      const { root } = layout({ "app/tsconfig.json": text, "app/local.json": "{}" });
      expect(message(() => driver.checkConfigs("//p:app", root, process.platform))).toContain(
        'app/tsconfig.json holds 2 top-level "extends" keys',
      );
    });
  }

  // When Bun.JSONC.parse reads a config, the scan's keys and last "extends" value must be its own, or
  // the build fails: a difference between the two readers only fails a build (tasks.md T122).
  test("fails naming the config when Bun.JSONC.parse reads another extends value than the scan", () => {
    const { root } = layout({ "app/tsconfig.json": '{"extends": "./local.json"}', "app/local.json": "{}" });
    const parse = () => ({ extends: "./other.json" });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform, undefined, parse));
    expect(text).toStartWith("//p:app: ");
    expect(text).toContain("the rule reads app/tsconfig.json differently from Bun");
  });

  test("fails naming the config when Bun.JSONC.parse reads other top-level keys than the scan", () => {
    const { root } = layout({ "app/tsconfig.json": '{"extends": "./local.json"}', "app/local.json": "{}" });
    const parse = () => ({ extends: "./local.json", compilerOptions: {} });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform, undefined, parse));
    expect(text).toContain("the rule reads app/tsconfig.json differently from Bun");
  });

  // The pinned Bun looks a config's name up without regard to case (research E79; tasks.md T109).
  for (const name of ["TSConfig.json", "JSCONFIG.JSON"]) {
    test(`fails for an "extends" outside S/root in a config named ${name}`, () => {
      const { root } = layout({ [`app/${name}`]: '{"extends": "<outside>/base.json"}' });
      expect(message(() => driver.checkConfigs("//p:app", root, process.platform))).toContain(`app/${name} extends`);
    });
  }

  test('passes a nested "extends", comments and a string holding "extends" beside one top-level key', () => {
    const { root } = layout({
      "app/tsconfig.json": [
        "{",
        '  // "extends": "<outside>/a.json",',
        '  /* "extends": "<outside>/b.json", */',
        '  "compilerOptions": { "extends": "x", "paths": { "extends": ["y"] } },',
        '  "description": "a \\"extends\\": key",',
        '  "extends": "./local.json",',
        "}",
      ].join("\n"),
      "app/local.json": "{}",
    });
    driver.checkConfigs("//p:app", root, process.platform);
  });

  /** A directory link at `path` to `target`: a junction on Windows, which needs no privilege; a symlink elsewhere. */
  function dirLink(target: string, path: string): void {
    mkdirSync(dirname(path), { recursive: true });
    symlinkSync(target, path, process.platform === "win32" ? "junction" : "dir");
  }

  // The scan does not follow a directory link, which the pinned Bun's readdir reports as a link on
  // every OS, a Windows junction included (research E75): a link to an ancestor does not loop, and a
  // config reached through a link to its directory is named once, by its own path.
  test("ends on a directory link to an ancestor inside S/root", () => {
    const { root } = layout({ "app/tsconfig.json": extend("./base.json"), "app/base.json": "{}" });
    dirLink(root, join(root, "app", "loop"));
    driver.checkConfigs("//p:app", root, process.platform);
  });

  test("names a config once, not again through a directory link to its directory", () => {
    const { root } = layout({ "sib/tsconfig.json": extend("<outside>/base.json") });
    dirLink(join(root, "sib"), join(root, "app", "tosib"));
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform));
    expect(text.split("sib/tsconfig.json extends").length - 1).toBe(1);
    expect(text).not.toContain("tosib");
  });

  test("names every config and value outside S/root", () => {
    const { root } = layout({
      "a/tsconfig.json": extend("/etc/a.json"),
      "b/tsconfig.json": extend("../../b.json"),
    });
    const text = message(() => driver.checkConfigs("//p:app", root, process.platform));
    expect(text).toContain('a/tsconfig.json extends "/etc/a.json"');
    expect(text).toContain('b/tsconfig.json extends "../../b.json"');
  });
});

describe("extendsTargets", () => {
  const DIR = "C:\\Users\\r\\Temp\\rules_bun_build-abc\\root\\app";
  const none = () => undefined;

  test("on win32 resolves a drive path, a path with \\ and a rooted path against the config's directory", () => {
    expect(driver.extendsTargets(DIR, "D:/x/base.json", "win32", none)).toEqual(["D:\\x\\base.json"]);
    expect(driver.extendsTargets(DIR, "..\\..\\outside\\base.json", "win32", none)).toEqual([
      "C:\\Users\\r\\Temp\\rules_bun_build-abc\\outside\\base.json",
    ]);
    expect(driver.extendsTargets(DIR, "\\base.json", "win32", none)).toEqual(["C:\\base.json"]);
  });

  test("adds .json to a value without it, as TypeScript tries", () => {
    expect(driver.extendsTargets("/r/app", "./base", "linux", none)).toEqual(["/r/app/base", "/r/app/base.json"]);
  });

  test("adds the module a package specifier resolves to, only for a value neither relative nor absolute", () => {
    const resolveModule = () => "/r/node_modules/pkg/base.json";
    expect(driver.extendsTargets("/r/app", "pkg/base.json", "linux", resolveModule)).toEqual([
      "/r/app/pkg/base.json",
      "/r/node_modules/pkg/base.json",
    ]);
    expect(driver.extendsTargets("/r/app", "./pkg/base.json", "linux", resolveModule)).toEqual(["/r/app/pkg/base.json"]);
    expect(driver.extendsTargets("/r/app", "/abs/base.json", "linux", resolveModule)).toEqual(["/abs/base.json"]);
  });
});

describe("main", () => {
  /**
   * A file-mode request of `//p:abs` whose entry `p/abs.ts` holds `source`, declaring also `extra`
   * (mirror path -> text) and `raw` (mirror path -> path as given), and the declared bundle's path.
   */
  function request(
    source: string,
    extra: Record<string, string> = {},
    raw: [string, string][] = [],
  ): { path: string; bundle: string } {
    const dir = tmpDir();
    const bundle = join(dir, "out", "abs.js");
    const body = {
      label: "//p:abs",
      mode: "file",
      arguments: ["--outdir={outdir}", "--entry-naming=abs.[ext]", "p/abs.ts"],
      outputs: [[`${BIN}/p/abs.js`, bundle]],
      files: [
        ["p/abs.ts", write(join(dir, "src", "abs.ts"), source)],
        ...Object.entries(extra).map(([mirror, text]) => [mirror, write(join(dir, "src", mirror), text)]),
        ...raw,
      ],
      trees: [],
      links: [],
      config: write(join(dir, "bunfig.toml"), ""),
    };
    return { path: write(join(dir, "abs.bun_build.json"), JSON.stringify(body)), bundle };
  }

  test("fails naming a file a declared source imports by absolute path, and copies no output", () => {
    const far = realpathSync.native(write(join(tmpDir(), "outside", "far.ts"), 'export const far = "far";\n'));
    const { path, bundle } = request(`import { far } from ${JSON.stringify(far.replaceAll("\\", "/"))};\nconsole.log(far);\n`);
    const text = message(() => driver.main(path));
    expect(text).toStartWith("//p:abs: ");
    expect(text).toContain(far);
    expect(existsSync(bundle)).toBe(false);
  });

  test("fails before Bun runs for a declared tsconfig.json that extends a file outside, naming both", () => {
    const base = realpathSync.native(write(join(tmpDir(), "outside", "base.json"), '{ "compilerOptions": {} }'));
    const value = base.replaceAll("\\", "/");
    const { path, bundle } = request("console.log(1);\n", { "p/tsconfig.json": JSON.stringify({ extends: value }) });
    const text = message(() => driver.main(path));
    expect(text).toStartWith("//p:abs: ");
    expect(text).toContain(`p/tsconfig.json extends ${JSON.stringify(value)}`);
    expect(text).not.toContain("bun build failed");
    expect(existsSync(bundle)).toBe(false);
  });

  // The layout's failures start with the target's label, as every diagnostic of the driver does
  // (tasks.md T106).
  test("fails, naming the target and the directory, for a checked-in source directory among the files", () => {
    const directory = join(tmpDir(), "assets");
    write(join(directory, "a.txt"), "a");
    const { path, bundle } = request("console.log(1);\n", {}, [["p/assets", directory]]);
    const text = message(() => driver.main(path));
    expect(text).toStartWith("//p:abs: ");
    expect(text).toContain("p/assets");
    expect(text).toContain("checked-in source directory");
    expect(text).toContain('glob(["<dir>/**"])');
    expect(existsSync(bundle)).toBe(false);
  });

  test("starts any other layout failure with the target's label, keeping its message", () => {
    const missing = join(tmpDir(), "missing.ts");
    const { path } = request("console.log(1);\n", {}, [["p/missing.ts", missing]]);
    const text = message(() => driver.main(path));
    expect(text).toStartWith("//p:abs: ");
    expect(text).toContain("ENOENT");
    expect(text).toContain("missing.ts");
  });

  test("builds an entry whose imports stay inside the private directory", () => {
    const { path, bundle } = request('const x: string = "inside";\nconsole.log(x);\n');
    driver.main(path);
    expect(readFileSync(bundle, "utf8")).toContain('"inside"');
  });
});
