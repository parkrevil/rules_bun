import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { rlocation, spawnTarget } from "../../support/spawn.ts";

// bun:test's per-test timeout for the tests below that start Bun (feature 009 research R7, Part 4
// row 10). Slowest in the timing job of CI run 47181159208, Linux / macOS / Windows (ms): 250.05 /
// 589.59 / 145.83; five times the slowest, at least 5,000 ms, rounded up to a multiple of 5,000 ms.
const SPAWN_TIMEOUT_MS = 5_000;

// A local npm registry serving rules-bun-fixture-pkg 1.0.0 (the checked-in
// tarball, made with `bun pm pack` in registry/rules-bun-fixture-pkg).
const NAME = "rules-bun-fixture-pkg";
const TARBALL = readFileSync(rlocation(`_main/bun/tests/run/isolation/registry/${NAME}-1.0.0.tgz`));
const INTEGRITY = `sha512-${new Bun.CryptoHasher("sha512").update(TARBALL).digest("base64")}`;

let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === `/${NAME}`) {
        return Response.json({
          name: NAME,
          "dist-tags": { latest: "1.0.0" },
          versions: {
            "1.0.0": {
              name: NAME,
              version: "1.0.0",
              main: "index.js",
              dist: { tarball: `${server.url}${NAME}/-/${NAME}-1.0.0.tgz`, integrity: INTEGRITY },
            },
          },
        });
      }
      if (path === `/${NAME}/-/${NAME}-1.0.0.tgz`) return new Response(TARBALL);
      return new Response("not found", { status: 404 });
    },
  });
});

afterAll(() => server.stop(true));

for (const target of ["imports_package", "imports_package_test"]) {
  test(`${target} does not install a missing package`, async () => {
    const root = mkdtempSync(join(process.env.TEST_TMPDIR!, `${target}-`));
    const cache = join(root, "cache");
    const cwd = join(root, "cwd");
    mkdirSync(cache);
    mkdirSync(cwd);
    const result = await spawnTarget(`_main/bun/tests/run/isolation/${target}`, {
      cwd,
      env: { BUN_CONFIG_REGISTRY: server.url.href, BUN_INSTALL_CACHE_DIR: cache },
    });
    expect(result.exitCode).not.toBe(0);
    expect(result.stdout + result.stderr).toMatch(new RegExp(`Cannot find (?:module|package) ['"]${NAME}['"]`));
    expect(readdirSync(cache)).toEqual([]);
  }, SPAWN_TIMEOUT_MS);
}
