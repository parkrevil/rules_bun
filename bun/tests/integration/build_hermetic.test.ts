// bun_build is hermetic (FR-006, FR-018, FR-020, FR-021, US3-1–US3-4, SC-005; research R3, R4,
// R8, R15): undeclared .env, bunfig.toml, tsconfig.json and package.json of the inner workspace
// and the invoking environment change no output, sandboxed and with --spawn_strategy=local.
// First the red records (FR-043): the pinned Bun's own bun build, run where it reads each of
// those files, gives other bytes with it than without it (research E6–E10, E26, E27, E31).

import { afterAll, expect, test } from "bun:test";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { rlocation } from "../support/spawn.ts";
import { parseStream, type SpawnExec } from "./disk_cache_check.ts";
import { Inner, INNER_TIMEOUT } from "./support/inner.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 96). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 133.23 /
// 350.01 / 955.46; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

const ARCHIVES = ["bundle-esm@1.0.0", "bundle-dep@1.0.0", "bundle-cjs@1.0.0", "phantom-user@1.0.0", "b@1.0.0"].map((p) =>
  rlocation(`_main/bun/tests/npm/registry/archives/${p}.tgz`),
);

const ENV_TARGETS = ["env_inline", "env_shell", "env_disable", "env_unset"];
const TARGETS = [...ENV_TARGETS, "declared_config"];
const LABELS = TARGETS.map((name) => `//app:${name}`);
// Every variable main.tsx reads from the action's or the shell's environment.
const VARIABLES = ["PATH", "HOME", "USERPROFILE", "SYSTEMROOT", "TMP", "TEMP", "SHELL_ONLY_VAR"];
const UNDECLARED = [".env", "bunfig.toml", "tsconfig.json", "app/.env", "app/bunfig.toml"];
const SANDBOX_RUNNERS = ["linux-sandbox", "processwrapper-sandbox", "darwin-sandbox"];

const inner = new Inner("build_hermetic", { npmArchives: ARCHIVES });
afterAll(() => inner.close());

const TMP = process.env.TEST_TMPDIR!;

/** The files Bun reads from an ancestor of its working directory (research R4). */
function ancestorHolding(dir: string): string | undefined {
  for (let parent = dirname(dir); ; parent = dirname(parent)) {
    for (const name of ["node_modules", "package.json", "tsconfig.json", "jsconfig.json"]) {
      if (existsSync(join(parent, name))) return join(parent, name);
    }
    if (dirname(parent) === parent) return undefined;
  }
}

// A fresh, existing directory under TEST_TMPDIR that the inner build gets as TMP, TEMP and, on
// Linux and macOS, SYSTEMROOT, through --action_env (research R3).
const marker = mkdtempSync(join(TMP, "marker-"));
const ACTION_ENV = [
  `--action_env=TMP=${marker}`,
  `--action_env=TEMP=${marker}`,
  ...(process.platform === "win32" ? [] : [`--action_env=SYSTEMROOT=${marker}`]),
];

/** The package.json of the workspace without its additions "type" and "sideEffects". */
function plainManifest(text: string): string {
  const manifest = JSON.parse(text);
  delete manifest.type;
  delete manifest.sideEffects;
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** A copy of the inner workspace's files under TEST_TMPDIR, edited by `edit`. */
function copyWorkspace(edit: (dir: string) => void = () => {}): string {
  const dir = join(mkdtempSync(join(TMP, "copy-")), "w");
  // Not the convenience links bazel-* a build left in the workspace.
  cpSync(inner.dir, dir, { recursive: true, filter: (source) => !source.startsWith(join(inner.dir, "bazel-")) });
  edit(dir);
  return dir;
}

/** A copy without the undeclared files, its package.json without the additions. */
function cleanCopy(): string {
  return copyWorkspace((dir) => {
    for (const file of UNDECLARED) rmSync(join(dir, file), { force: true });
    writeFileSync(join(dir, "package.json"), plainManifest(readFileSync(join(dir, "package.json"), "utf8")));
  });
}

/**
 * The pinned Bun's own `bun build <args>` in `cwd`, without the rule's --config= and --no-env-file,
 * with an environment holding only `env` and fresh TMPDIR, TMP, TEMP and BUN_INSTALL_CACHE_DIR.
 */
function bunBuild(cwd: string, args: string[], env: Record<string, string> = {}): string {
  const tmp = mkdtempSync(join(TMP, "tmp-"));
  const environment: Record<string, string> = {
    ...env,
    TMPDIR: tmp,
    TMP: tmp,
    TEMP: tmp,
    BUN_INSTALL_CACHE_DIR: mkdtempSync(join(TMP, "cache-")),
  };
  if (process.platform === "win32" && process.env.SYSTEMROOT) environment.SYSTEMROOT = process.env.SYSTEMROOT;
  const result = Bun.spawnSync([process.execPath, "build", ...args], { cwd, env: environment, stdout: "pipe", stderr: "pipe" });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  return result.stdout.toString();
}

// Red records (FR-043): where Bun reads each undeclared file, it changes the bundle.
const RED: [string, (dir: string) => void, string, string[]][] = [
  ["the root tsconfig.json", (dir) => rmSync(join(dir, "tsconfig.json")), ".", ["app/main.tsx"]],
  // The entry //cli:compiled embeds: its class field changes with the root tsconfig.json's
  // useDefineForClassFields. A bundle, not an executable, keeps the compile tests' disk and time as
  // they are; the executable embeds this bundle (tasks.md T114).
  ["the root tsconfig.json, for cli/cli.ts", (dir) => rmSync(join(dir, "tsconfig.json")), ".", ["cli/cli.ts"]],
  [
    'the root package.json\'s "type" and "sideEffects"',
    (dir) => writeFileSync(join(dir, "package.json"), plainManifest(readFileSync(join(dir, "package.json"), "utf8"))),
    ".",
    ["app/main.tsx"],
  ],
  ["the root .env", (dir) => rmSync(join(dir, ".env")), ".", ["app/main.tsx", "--env=inline"]],
  ["the root bunfig.toml", (dir) => rmSync(join(dir, "bunfig.toml")), ".", ["app/main.tsx"]],
  ["app/.env", (dir) => rmSync(join(dir, "app/.env")), "app", ["main.tsx", "--env=inline"]],
  ["app/bunfig.toml", (dir) => rmSync(join(dir, "app/bunfig.toml")), "app", ["main.tsx"]],
];

// The control of the red records: the same files bundled in two directories give the same bytes,
// so a difference below comes from the file, not from the directory.
test("control: the pinned Bun's own bun build of the same files in two directories is identical", () => {
  for (const cwd of [".", "app"]) {
    const args = ["--packages=external", cwd === "." ? "app/main.tsx" : "main.tsx"];
    expect(bunBuild(join(copyWorkspace(), cwd), args)).toBe(bunBuild(join(copyWorkspace(), cwd), args));
  }
}, SPAWN_TIMEOUT_MS);

for (const [what, remove, cwd, args] of RED) {
  test(`red record: the pinned Bun's own bun build reads ${what}`, () => {
    const withFile = bunBuild(join(copyWorkspace(), cwd), ["--packages=external", ...args]);
    const without = bunBuild(join(copyWorkspace(remove), cwd), ["--packages=external", ...args]);
    expect(withFile).not.toBe(without);
    if (args.includes("--env=inline")) {
      expect(withFile).toContain('"dotenv"');
      expect(withFile).toContain('"production"');
    }
  }, SPAWN_TIMEOUT_MS);
}

test("red record: Bun's own environment reaches its bundle (research E8)", () => {
  const dir = cleanCopy();
  const args = ["--packages=external", "app/main.tsx"];
  const shell = bunBuild(dir, [...args, "--env=SHELL_*"], { SHELL_ONLY_VAR: "shell" });
  expect(shell).toContain('"shell"');
  expect(bunBuild(dir, [...args, "--env=SHELL_*"])).not.toContain('"shell"');
  const production = bunBuild(dir, args, { NODE_ENV: "production" });
  expect(production).toContain('"production"');
  expect(bunBuild(dir, args)).not.toContain('"production"');
}, SPAWN_TIMEOUT_MS);

test("red record: the declared root bunfig.toml and .env take effect in Bun's own run (FR-020)", () => {
  const dir = join(mkdtempSync(join(TMP, "declared-")), "w");
  for (const file of ["app/main.tsx", "app/side.ts", "bunfig.toml", ".env"]) cpSync(join(inner.dir, file), join(dir, file));
  const bundle = bunBuild(dir, ["--packages=external", "--env=inline", "app/main.tsx"]);
  for (const value of ['"bunfig"', '"dotenv"', '"production"']) expect(bundle).toContain(value);
}, SPAWN_TIMEOUT_MS);

// bun_compile (US4; research R15, E31, E54, E60, E68): the same, for the executable of
// `bun build --compile`. Each executable is about 100 MB, so each pair is deleted once compared.

const CLI_UNDECLARED = [...UNDECLARED, "cli/.env", "cli/bunfig.toml"];
const EXE = process.platform === "win32" ? "compiled.exe" : "compiled";

// Each case below compiles two executables. On the macOS runner of CI run 46418835839's
// network-denied job such a pair took Bun 2.3 to 4.2 s, and two cases outlasted Bun's default
// per-test timeout of 5 s, which kills the running compile (exit status null). 60 s per case, as
// C-FLAGS' compile case has, keeps the five cases' 300 s well inside the 3600 s Bazel timeout of
// an enormous test.
const COMPILE_TIMEOUT_MS = 60_000;

/**
 * The bytes of the executable of the pinned Bun's own `bun build --compile <args>` in `cwd`. For a
 * Windows executable the `--outfile` ends in `.exe`, which Bun would otherwise add (research S2,
 * E21).
 */
function bunCompile(cwd: string, args: string[], env: Record<string, string> = {}): Buffer {
  const out = join(mkdtempSync(join(TMP, "exe-")), process.platform === "win32" ? "x.exe" : "x");
  bunBuild(cwd, ["--compile", `--outfile=${out}`, ...args], env);
  const bytes = readFileSync(out);
  rmSync(dirname(out), { recursive: true, force: true });
  return bytes;
}

/** Whether the executables differ; the pair is gone once compared. */
function compileDiffers(withDir: string, withoutDir: string, args: string[]): boolean {
  const withFile = bunCompile(withDir, args);
  const without = bunCompile(withoutDir, args);
  return !withFile.equals(without);
}

const RED_COMPILE: [string, (dir: string) => void, string, string[]][] = [
  [
    'the root package.json\'s "type" and "sideEffects"',
    (dir) => writeFileSync(join(dir, "package.json"), plainManifest(readFileSync(join(dir, "package.json"), "utf8"))),
    ".",
    ["cli/cli.ts"],
  ],
  ["cli/.env", (dir) => rmSync(join(dir, "cli/.env")), "cli", ["--env=inline", "cli.ts"]],
  ["cli/bunfig.toml", (dir) => rmSync(join(dir, "cli/bunfig.toml")), "cli", ["cli.ts"]],
];

// The control of the red records: the same files compiled in two directories give the same bytes
// (research E19), so a difference below comes from the file, not from the directory.
test(
  "control: the pinned Bun's own bun build --compile of the same files in two directories is identical",
  () => {
    expect(compileDiffers(join(copyWorkspace(), "."), join(copyWorkspace(), "."), ["cli/cli.ts"])).toBe(false);
  },
  COMPILE_TIMEOUT_MS,
);

for (const [what, remove, cwd, args] of RED_COMPILE) {
  test(
    `red record: the pinned Bun's own bun build --compile reads ${what}`,
    () => {
      expect(compileDiffers(join(copyWorkspace(), cwd), join(copyWorkspace(remove), cwd), args)).toBe(true);
    },
    COMPILE_TIMEOUT_MS,
  );
}

test("red record: the declared root bunfig.toml and .env take effect in Bun's own compile (E60)", () => {
  const files = ["cli/cli.ts", "cli/side.ts", "bunfig.toml", ".env"];
  const declared = join(mkdtempSync(join(TMP, "declared-")), "w");
  const empty = join(mkdtempSync(join(TMP, "declared-")), "w");
  for (const file of files) {
    cpSync(join(inner.dir, file), join(declared, file), { recursive: true });
    cpSync(join(inner.dir, file), join(empty, file), { recursive: true });
  }
  for (const file of ["bunfig.toml", ".env"]) writeFileSync(join(empty, file), "");
  expect(compileDiffers(declared, empty, ["--env=inline", "cli/cli.ts"])).toBe(true);
}, COMPILE_TIMEOUT_MS);

// The checks.

async function bazelBin(target: Inner): Promise<string> {
  const result = await target.run(["info", "bazel-bin"]);
  expect(result.exitCode, result.stderr).toBe(0);
  return result.stdout.trim();
}

/** Builds `labels` with an execution log; returns the spawns and each target's bundle text. */
async function build(target: Inner, labels: string[], flags: string[], env: Record<string, string | undefined> = {}) {
  const log = join(mkdtempSync(join(TMP, "log-")), "exec.json");
  const result = await target.run(["build", ...labels, ...ACTION_ENV, `--execution_log_json_file=${log}`, ...flags], { env });
  expect(result.exitCode, result.stdout + result.stderr).toBe(0);
  const bin = await bazelBin(target);
  const bundles: Record<string, string> = {};
  for (const label of labels.filter((l) => l.startsWith("//app:"))) {
    const name = label.slice("//app:".length);
    bundles[name] = readFileSync(join(bin, "app", `${name}.js`), "utf8");
  }
  return { spawns: parseStream(readFileSync(log, "utf8")) as (SpawnExec & { runner?: string })[], bundles };
}

function bunBuildSpawns(spawns: (SpawnExec & { runner?: string })[], name: string) {
  return spawns.filter((s) => s.mnemonic === "BunBuild" && (s.targetLabel ?? "").endsWith(`//app:${name}`));
}

/**
 * Each variable stays a process.env read in every bundle, and no bundle holds the shell's value
 * of one (the inner Bazel's environment is this test's), the action's (`marker`), `shell`, or a
 * value of the undeclared .env or bunfig.toml.
 */
function expectHermetic(bundles: Record<string, string>, shell: string) {
  const values = VARIABLES.map((name) => process.env[name]).filter((v): v is string => v !== undefined && v.length > 3);
  for (const [name, bundle] of Object.entries(bundles)) {
    for (const variable of VARIABLES) expect(bundle, `${name} reads process.env.${variable}`).toContain(`process.env.${variable}`);
    for (const value of [...values, marker, shell, "dotenv", "bunfig"]) expect(bundle, `${name} holds ${value}`).not.toContain(value);
  }
}

let reference: Record<string, string> = {};

test(
  "the env_* targets of a copy without the undeclared files are the reference",
  async () => {
    expect(ancestorHolding(marker), "an ancestor of the marker holds a file Bun reads").toBeUndefined();
    const clean = new Inner("build_hermetic", { npmArchives: ARCHIVES });
    try {
      for (const file of UNDECLARED) rmSync(join(clean.dir, file), { force: true });
      writeFileSync(join(clean.dir, "package.json"), plainManifest(readFileSync(join(clean.dir, "package.json"), "utf8")));
      reference = (await build(clean, ENV_TARGETS.map((n) => `//app:${n}`), [])).bundles;
    } finally {
      await clean.close();
    }
    expect(Object.keys(reference).sort()).toEqual([...ENV_TARGETS].sort());
  },
  INNER_TIMEOUT,
);

for (const [leg, flags] of [
  ["default strategy", []],
  ["local strategy", ["--spawn_strategy=local"]],
] as [string, string[]][]) {
  test(
    `${leg}: the undeclared files and the environment change no output`,
    async () => {
      // Bazel's action key does not hold the strategy, so each leg starts clean (research E68).
      const clean = await inner.run(["clean"]);
      expect(clean.exitCode, clean.stderr).toBe(0);
      const { spawns, bundles } = await build(inner, LABELS, flags, { SHELL_ONLY_VAR: "shell-value-of-the-leg" });
      for (const name of TARGETS) {
        const found = bunBuildSpawns(spawns, name);
        expect(found.length, `${leg}: BunBuild spawns of //app:${name}`).toBe(1);
        expect(found[0].cacheHit ?? false).toBe(false);
        const runner = found[0].runner ?? "";
        console.log(`${leg}: //app:${name} ran with ${runner}`);
        if (flags.length > 0) expect(runner).toBe("local");
        else if (process.platform !== "win32") expect(SANDBOX_RUNNERS).toContain(runner);
      }
      for (const name of ENV_TARGETS) expect(bundles[name], `${leg}: //app:${name} equals the clean copy's`).toBe(reference[name]);
      expectHermetic(bundles, "shell-value-of-the-leg");
      expect(bundles.declared_config).toContain('"development"');
    },
    INNER_TIMEOUT,
  );
}

test(
  "a changed shell variable reaches the inner Bazel but reruns no BunBuild action",
  async () => {
    const first = await build(inner, [...LABELS, "//:shell_env", "//cli:compiled"], ["--action_env=SHELL_ONLY_VAR"], { SHELL_ONLY_VAR: "first-shell-value" });
    const bin = await bazelBin(inner);
    expect(readFileSync(join(bin, "shell_env.txt"), "utf8")).toBe("first-shell-value");
    const second = await build(inner, [...LABELS, "//:shell_env", "//cli:compiled"], ["--action_env=SHELL_ONLY_VAR"], { SHELL_ONLY_VAR: "second-shell-value" });
    expect(readFileSync(join(bin, "shell_env.txt"), "utf8")).toBe("second-shell-value");
    expect(second.spawns.filter((s) => s.mnemonic === "ShellEnvProbe").length).toBe(1);
    expect(second.spawns.filter((s) => s.mnemonic === "BunBuild").length).toBe(0);
    expect(second.spawns.filter((s) => s.mnemonic === "BunCompile").length).toBe(0);
    expect(second.bundles).toEqual(first.bundles);
    for (const bundle of Object.values(second.bundles)) {
      expect(bundle).not.toContain("first-shell-value");
      expect(bundle).not.toContain("second-shell-value");
    }
  },
  INNER_TIMEOUT,
);

// //cli:compiled (US4): built in legs of its own, its executable equals the build of a clean copy
// whose root bunfig.toml and .env are empty files, so neither the undeclared nor the declared
// files take effect (E60).

/** Builds `//cli:compiled` with an execution log; returns its spawns and its executable's bytes. */
async function buildCompiled(target: Inner, flags: string[], env: Record<string, string | undefined> = {}) {
  const log = join(mkdtempSync(join(TMP, "log-")), "exec.json");
  const result = await target.run(["build", "//cli:compiled", ...ACTION_ENV, `--execution_log_json_file=${log}`, ...flags], { env });
  expect(result.exitCode, result.stdout + result.stderr).toBe(0);
  const bytes = readFileSync(join(await bazelBin(target), "cli", EXE));
  return { spawns: parseStream(readFileSync(log, "utf8")) as (SpawnExec & { runner?: string })[], bytes };
}

let compiledReference: Buffer | undefined;

test(
  "//cli:compiled of a copy without the undeclared files, its root bunfig.toml and .env empty, is the reference",
  async () => {
    const clean = new Inner("build_hermetic", { npmArchives: ARCHIVES });
    try {
      for (const file of CLI_UNDECLARED) rmSync(join(clean.dir, file), { force: true });
      for (const file of ["bunfig.toml", ".env"]) writeFileSync(join(clean.dir, file), "");
      writeFileSync(join(clean.dir, "package.json"), plainManifest(readFileSync(join(clean.dir, "package.json"), "utf8")));
      compiledReference = (await buildCompiled(clean, [])).bytes;
    } finally {
      await clean.close();
    }
    expect(compiledReference.length).toBeGreaterThan(0);
  },
  INNER_TIMEOUT,
);

for (const [leg, flags] of [
  ["default strategy", []],
  ["local strategy", ["--spawn_strategy=local"]],
] as [string, string[]][]) {
  test(
    `${leg}: the undeclared files and the environment change no executable of //cli:compiled`,
    async () => {
      // Bazel's action key does not hold the strategy, so each leg starts clean (research E68).
      const clean = await inner.run(["clean"]);
      expect(clean.exitCode, clean.stderr).toBe(0);
      const { spawns, bytes } = await buildCompiled(inner, flags, { SHELL_ONLY_VAR: "shell-value-of-the-leg" });
      const found = spawns.filter((s) => s.mnemonic === "BunCompile" && (s.targetLabel ?? "").endsWith("//cli:compiled"));
      expect(found.length, `${leg}: BunCompile spawns of //cli:compiled`).toBe(1);
      expect(found[0].cacheHit ?? false).toBe(false);
      const runner = found[0].runner ?? "";
      console.log(`${leg}: //cli:compiled ran with ${runner}`);
      if (flags.length > 0) expect(runner).toBe("local");
      else if (process.platform !== "win32") expect(SANDBOX_RUNNERS).toContain(runner);
      expect(compiledReference, "the reference test ran").toBeDefined();
      expect(bytes.equals(compiledReference!), `${leg}: //cli:compiled equals the clean copy's`).toBe(true);
    },
    INNER_TIMEOUT,
  );
}
