// Imports bundle-esm, which two hubs whose lockfiles share this package both carry (tasks.md T110).
import { greet } from "bundle-esm";

console.log(greet("two hubs"));
