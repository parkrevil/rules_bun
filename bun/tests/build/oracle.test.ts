// Oracle equality of bun_build (FR-041, spec P1, research R15): each fixture target's declared
// outputs equal, byte for byte, what the pinned Bun's own `bun build` writes with the same files
// at the same workspace-relative paths, the fixture packages installed by Bun's isolated install
// under bun/tests/build/fixtures/, and the rule-owned options. The oracle run holds no output-base
// path, so an output that depended on the output base would fail here too (SC-003).

import { describe, expect, test } from "bun:test";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { rlocation } from "../support/spawn.ts";
import { compareFiles, compareTrees, oracleRun, runfilesTreeOf } from "./support/oracle_build.ts";
import { type Fixture, nameOf, packageOf, ROWS } from "./fixtures.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 31). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 56.19 /
// 472.48 / 166.44; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const BIN = readFileSync(rlocation("_main/bun/tests/build/support/bin_dir.txt"), "utf8").trim();

/** The arguments the rule passes before the options: the outdir and, in file mode, the entry template. */
function ruleOwned(fixture: Fixture): string[] {
  const outdir = `${BIN}/${packageOf(fixture)}`;
  return fixture.mode === "file"
    ? [`--outdir=${outdir}`, `--entry-naming=${nameOf(fixture)}.[ext]`]
    : [`--outdir=${outdir}/${nameOf(fixture)}`];
}

/** Runs the oracle for a row and compares its outputs with the rule's; returns the rule's outputs' paths. */
async function check(fixture: Fixture): Promise<string[]> {
  const oracle = await oracleRun({
    files: fixture.files,
    trees: fixture.trees,
    entries: fixture.entries,
    args: [...ruleOwned(fixture), ...fixture.options],
    env: fixture.env,
  });
  try {
    expect(oracle.exitCode, `${fixture.target}: the oracle run failed:\n${oracle.stdout}${oracle.stderr}`).toBe(0);
    const written = join(oracle.dir, BIN, packageOf(fixture));
    const name = nameOf(fixture);
    if (fixture.mode === "directory") {
      compareTrees(fixture.target, join(written, name), runfilesTreeOf(`_main/${packageOf(fixture)}/${name}`));
      return [];
    }
    const pairs: [string, string][] = (fixture.outputs ?? [".js"]).map((suffix) => [
      join(written, `${name}${suffix}`),
      rlocation(`_main/${packageOf(fixture)}/${name}${suffix}`),
    ]);
    compareFiles(fixture.target, pairs);
    return pairs.map(([, actual]) => actual);
  } finally {
    rmSync(oracle.dir, { recursive: true, force: true });
  }
}

describe("bun_build equals the oracle", () => {
  for (const fixture of ROWS) {
    test.skipIf(fixture.skipOn === process.platform)(fixture.target, async () => {
      await check(fixture);
    }, SPAWN_TIMEOUT_MS);
  }
});

test("a declared package.json takes effect, not only matches the oracle (FR-021, E26)", () => {
  const bundle = (name: string) => readFileSync(rlocation(`_main/bun/tests/build/fixtures/package_json/${name}.js`), "utf8");
  expect(bundle("declared")).toContain("__commonJS");
  expect(bundle("undeclared")).not.toContain("__commonJS");
});

test("naming:templates names the PNG and the chunks under the public path (FR-016, FR-017, research E16, E61)", () => {
  const tree = runfilesTreeOf("_main/bun/tests/build/fixtures/naming/templates");
  const paths = [...tree.keys()];
  const logo = paths.find((path) => /^a\/logo-[\w]+\.png$/.test(path));
  expect(logo, `no a/logo-<hash>.png in ${JSON.stringify(paths)}`).toBeDefined();
  const home = paths.find((path) => /^pages\/e-home-[\w]+\.js$/.test(path));
  expect(home, `no pages/e-home-<hash>.js in ${JSON.stringify(paths)}`).toBeDefined();
  const text = new TextDecoder().decode(tree.get(home!)!);
  expect(text).toContain(`"https://cdn.example/${logo}"`);
  expect(text).toMatch(/"https:\/\/cdn\.example\/c-[\w-]+\.js"/);
});
