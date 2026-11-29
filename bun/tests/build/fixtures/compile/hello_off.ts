// The bun_compile fixture `hello_off` (data-model.md, `compile` row): the autoload settings off
// for .env and bunfig.toml, a declared tsconfig.json (paths) and package.json ("type"), the default
// loaders of .json5, .md and .markdown, and a produced directory in a bun_library dep's data.
import "./side.ts";
import { thrower } from "./thrower.ts";
import { util } from "@lib/util";
import c from "./c.json5";
import doc from "./doc.md";
import notes from "./notes.markdown";
import { x } from "../multi/multi_dir/x/main.js";

declare global {
  var PRELOADED: string | undefined;
}

console.log(String(process.env.FROM_DOTENV));
console.log(String(globalThis.PRELOADED));
console.log(JSON.stringify(c));
console.log(String(doc).trimEnd());
console.log(String(notes).trimEnd());
console.log(util);
console.log(x);
try {
  thrower();
} catch (error) {
  console.log(String((error as Error).stack));
}
