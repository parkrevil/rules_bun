// Imports an npm dependency and a file under node_modules/ of the produced directory npm_dir in the
// binary's data (FR-008; tasks.md T093).
import { greet } from "bundle-esm";
import { embedded } from "./npm_dir/node_modules/embedded/entry.js";

console.log(greet(embedded));
