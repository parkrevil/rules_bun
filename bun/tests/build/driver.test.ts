// The checks of bun_build's driver (bun/private/build_driver.js; data-model.md "The private
// directory S", check order; contracts/public-api.md "Errors"), run on private directories the
// test lays out itself. Each check throws an Error whose message is the driver's English
// diagnostic, starting with the target's label.

import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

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
