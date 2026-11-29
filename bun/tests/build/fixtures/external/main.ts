import { greet } from "bundle-esm";
import cjs from "bundle-cjs";

console.log(`external: ${greet("world")} ${cjs.double(2)}`);
