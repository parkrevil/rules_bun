// Canary C-ENV (FR-018, research Part 5, E8, R8): pins that a NODE_ENV in Bun's process
// environment reaches `process.env.NODE_ENV` in the bundle without `--env`, while without it the
// bundle holds "development", and that `--env=inline` with a variable in Bun's environment gives
// the same bundle bytes as `--define=process.env.<NAME>=<JSON>`. When this fails, revisit
// bun_build's empty environment for Bun and its inlining of environment variables through
// `define` (R8).

import { describe, test } from "bun:test";
import { join } from "node:path";
import { bunBuild, expectForm, red, scratch, writeFiles } from "./support";

const ID = "C-ENV";
const RELIANCE = "Bun's empty environment and inlining through define (research R8)";

function project(): string {
  const dir = scratch("c-env");
  writeFiles(dir, {
    "main.ts": 'console.log(process.env.NODE_ENV, process.env.X);\n',
  });
  return dir;
}

function bundle(dir: string, args: string[], env: Record<string, string> = {}): string {
  const result = bunBuild(dir, [join(dir, "main.ts"), ...args], env);
  expectForm(ID, RELIANCE, `bun build ${args.join(" ")} exit code`, result.exitCode, 0);
  return result.stdout;
}

describe("environment in the bundle", () => {
  test("a NODE_ENV in Bun's environment reaches the bundle without --env", () => {
    const dir = project();
    const without = bundle(dir, []);
    const withEnv = bundle(dir, [], { NODE_ENV: "production" });
    expectForm(ID, RELIANCE, "NODE_ENV absent from Bun's environment", without.includes('"development"'), red((v: boolean) => !v)(true));
    expectForm(ID, RELIANCE, "NODE_ENV=production in Bun's environment", withEnv.includes('"production"') && !withEnv.includes('"development"'), red((v: boolean) => !v)(true));
  });

  test("--env=inline with X in Bun's environment equals --define=process.env.X", () => {
    const dir = project();
    const inlined = bundle(dir, ["--env=inline"], { X: "shell" });
    const defined = bundle(dir, ['--define=process.env.X="shell"']);
    expectForm(ID, RELIANCE, "bundle holds the value", inlined.includes('"shell"'), red((v: boolean) => !v)(true));
    expectForm(ID, RELIANCE, "--env=inline bytes against --define bytes", inlined, red((s: string) => s + "\u0000")(defined));
  });
});
