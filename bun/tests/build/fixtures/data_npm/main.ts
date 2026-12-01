// Imports an npm dependency and a file under node_modules/ of each produced directory in the
// binary's data: npm_dir, which holds node_modules/, and node_modules/@scope, a scope directory
// itself (FR-008; tasks.md T093, T100).
import { greet } from "bundle-esm";
import { embedded } from "./npm_dir/node_modules/embedded/entry.js";
import { embedded as scoped } from "./node_modules/@scope/embedded/entry.js";

console.log(greet(embedded), scoped);
