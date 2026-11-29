import cjs from "bundle-cjs";
import { greet } from "bundle-esm";
import { local } from "./local.ts";

console.log(`${greet("formats")} ${cjs.double(21)} ${local()}`);
