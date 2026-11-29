// Canary C-SYMLINK (research E4, thirteenth analysis finding K1): pins that `bun build` follows an
// entry point that is a symbolic link to a file elsewhere: with `--outdir=<d>` no bundle is written
// at `<d>/<stem>.js`, where the link's own path puts it, exactly one bundle (one `.js` file) is
// written elsewhere under `<d>`, and its `// <path>` module comment names the link target, not the
// link. The `_.._` segments the pinned Bun writes that bundle under are not asserted: no rule
// behavior depends on where a followed entry's output lands. When this fails, revisit R3 (the
// private directory holds copies as regular files, so no entry Bun reads is a link).

import { beforeAll, describe, test } from "bun:test";
import { existsSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";

import { bunBuild, expectForm, red, scratch, tree, writeFiles } from "./support";

const ID = "C-SYMLINK";
const RELIANCE = "copies as regular files in the private directory (research R3)";

const alterNumber = red((n: number) => n + 1);
const alterBoolean = red((b: boolean) => !b);

describe("a linked entry point", () => {
  let outdir: string;
  let bundles: string[];
  let exitCode: number;

  beforeAll(() => {
    const root = scratch("symlink");
    // The link and its target differ in name and directory.
    writeFiles(root, { "real/origin/target.ts": "export const value = 1;\nconsole.log(value);\n", "work/.keep": "" });
    symlinkSync(join(root, "real", "origin", "target.ts"), join(root, "work", "entry_link.ts"));
    outdir = join(root, "work", "out");
    const result = bunBuild(join(root, "work"), ["entry_link.ts", `--outdir=${outdir}`]);
    exitCode = result.exitCode;
    bundles = tree(outdir).filter((file) => file.endsWith(".js"));
  });

  test("the build succeeds", () => {
    expectForm(ID, RELIANCE, "exit code of bun build", exitCode, alterNumber(0));
  });

  test("no bundle is at the link's own place <outdir>/<stem>.js", () => {
    expectForm(ID, RELIANCE, "bundle at <outdir>/entry_link.js exists", existsSync(join(outdir, "entry_link.js")), alterBoolean(false));
  });

  test("exactly one .js bundle is elsewhere under the outdir", () => {
    expectForm(ID, RELIANCE, "number of .js files under the outdir", bundles.length, alterNumber(1));
  });

  test("the bundle's module comments name the link target, not the link", () => {
    const comments =
      bundles.length === 1
        ? readFileSync(join(outdir, bundles[0]), "utf8")
            .split("\n")
            .filter((line) => line.startsWith("// "))
        : [];
    expectForm(ID, RELIANCE, "a module comment names target.ts", comments.some((line) => line.endsWith("target.ts")), alterBoolean(true));
    expectForm(ID, RELIANCE, "a module comment names entry_link.ts", comments.some((line) => line.includes("entry_link")), alterBoolean(false));
  });
});
