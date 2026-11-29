import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("the bundle exports React's version and ends in an inline source map", async () => {
  const path = join(import.meta.dir, "web.js");
  const web = await import(path);
  expect(web.version).toBe("19.2.0");
  const last = readFileSync(path, "utf8").trimEnd().split("\n").pop();
  expect(last).toStartWith("//# sourceMappingURL=data:");
});
