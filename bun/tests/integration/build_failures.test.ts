// The builds bun_build refuses (FR-003, US1-5, US1-6; research R15, LD-3, E54, E58): Bun runs in a
// private copy of the declared files, so an undeclared import, a source node_modules directory and
// a package that is not in deps fail with Bun's own "Could not resolve", with the default strategy
// and with --spawn_strategy=local; in file mode, a file Bun writes beyond the declared outputs, or
// a declared CSS output it does not write, fails the build naming the target (tasks.md T028).

import { afterAll, expect, test } from "bun:test";
import { rlocation } from "../support/spawn.ts";
import { Inner, INNER_TIMEOUT } from "./support/inner.ts";

const ARCHIVES = ["bundle-esm@1.0.0", "bundle-dep@1.0.0", "bundle-cjs@1.0.0", "phantom-user@1.0.0", "b@1.0.0"].map((p) =>
  rlocation(`_main/bun/tests/npm/registry/archives/${p}.tgz`),
);

const inner = new Inner("build_failures", { npmArchives: ARCHIVES });
afterAll(() => inner.close());

// The label as the inner Bazel prints it: "@@//app:x" or "//app:x".
const label = (target: string) => `(?:@@)?//app:${target}`;

const DRIVER_LINE =
  ": bun build failed; Bun ran in a private copy of the declared files, so the paths it prints lie under that copy's root, which stands for the workspace root";

async function build(target: string, strategy: string[] = []): Promise<string> {
  const result = await inner.run(["build", `//app:${target}`, ...strategy]);
  const output = (result.stdout + result.stderr).replaceAll("\\", "/");
  console.log(output.split("\n").filter((l) => /error|could not|bun build|did not|mode|output_css/i.test(l)).join("\n"));
  expect(result.exitCode, output).not.toBe(0);
  return output;
}

function expectDriverLine(output: string, target: string) {
  const escaped = DRIVER_LINE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  expect(output).toMatch(new RegExp(`${label(target)}${escaped}`));
}

const STRATEGIES: [string, string[]][] = [
  ["default strategy", []],
  ["local strategy", ["--spawn_strategy=local"]],
];

// Target, the import Bun cannot resolve.
const UNRESOLVED: [string, string][] = [
  ["undeclared_sibling", "./sibling.ts"],
  ["parent_import", "../outside.ts"],
  ["root_file", "../root_file.ts"],
  ["source_node_modules", "leak"],
  ["undeclared_package", "bundle-cjs"],
];

for (const [target, specifier] of UNRESOLVED) {
  for (const [name, strategy] of STRATEGIES) {
    test(
      `${target}, ${name}: Bun cannot resolve "${specifier}"`,
      async () => {
        const output = await build(target, strategy);
        expect(output).toContain(`Could not resolve: "${specifier}"`);
        expectDriverLine(output, target);
      },
      INNER_TIMEOUT,
    );
  }
}

test(
  "syntax_error: Bun's diagnostic names the file",
  async () => {
    const output = await build("syntax_error");
    expect(output).toContain("syntax_error.ts");
    expect(output).toMatch(/error: /);
    expectDriverLine(output, "syntax_error");
  },
  INNER_TIMEOUT,
);

test(
  "phantom: a package that requires b without declaring it does not resolve b (E54)",
  async () => {
    const output = await build("phantom");
    expect(output).toContain('Could not resolve: "b"');
    expectDriverLine(output, "phantom");
  },
  INNER_TIMEOUT,
);

test(
  "html_unset: an HTML import with target unset fails on the default export (E58)",
  async () => {
    const output = await build("html_unset");
    expect(output).toMatch(/No matching export in "[^"]*page\.html" for import "default"/);
    expectDriverLine(output, "html_unset");
  },
  INNER_TIMEOUT,
);

test(
  "css_no_output_css: the CSS Bun wrote needs output_css = True",
  async () => {
    const output = await build("css_no_output_css");
    expect(output).toMatch(new RegExp(label("css_no_output_css")));
    expect(output).toContain("css_no_output_css.css");
    expect(output).toContain("output_css = True");
  },
  INNER_TIMEOUT,
);

for (const [target, extension] of [
  ["png_file", "png"],
  ["wasm_file", "wasm"],
]) {
  test(
    `${target}: the ${extension} file Bun wrote needs directory mode (E58)`,
    async () => {
      const output = await build(target);
      expect(output).toMatch(new RegExp(label(target)));
      // The driver names the file by its path in the package's output directory.
      expect(output).toMatch(new RegExp(`/bin/app/[\\w.-]+\\.${extension}`));
      expect(output).toContain("directory mode");
    },
    INNER_TIMEOUT,
  );
}

test(
  "output_css_no_css: the declared CSS output Bun did not write is an error",
  async () => {
    const output = await build("output_css_no_css");
    expect(output).toMatch(new RegExp(label("output_css_no_css")));
    expect(output).toContain("output_css_no_css.css");
    expect(output).toContain("did not write");
  },
  INNER_TIMEOUT,
);
