// The bun_compile fixture `hello` (data-model.md, `compile` row): each printed line depends on one
// attribute, so a run of the executable shows each (compile:run_test) and the oracle comparison
// shows the bytes (compile:oracle_test).
import { greet } from "bundle-esm";
import readme from "./README.md";
import logo from "./logo.png";
import db from "./my.db" with { type: "sqlite", embed: "true" };
import { x } from "../multi/multi_dir/x/main.js";

declare const DEFINED: string;
declare global {
  var PRELOADED: string | undefined;
}

const args = process.argv.slice(2);
const exit = args.find((arg) => arg.startsWith("--exit="));
console.log(args.filter((arg) => arg !== exit).join(","));
console.log(String(process.env.FROM_DOTENV));
console.log(String(globalThis.PRELOADED));
console.log(JSON.stringify(process.execArgv));
console.log(DEFINED);
console.log(readme.trimEnd());
console.log(logo);
console.log((db.query("SELECT v FROM t").get() as { v: string }).v);
console.log(x);
console.log(greet("compile"));

const lazy = await import("./lazy.ts");
console.log(lazy.two);
console.log(lazy.stack());
process.exit(exit ? Number(exit.slice("--exit=".length)) : 0);
