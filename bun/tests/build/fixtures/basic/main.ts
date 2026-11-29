import cjs from "bundle-cjs";
import { greet as esmGreet } from "bundle-esm";
import { greet as libGreet } from "../lib/greet.ts";

// esmGreet("") is "hello ", so word is "hello"; libGreet(word) is "hello world";
// cjs.double(2) is 4.
export function greeting(): string {
  const word = esmGreet("").trim();
  return `${libGreet(word)} ${cjs.double(2)}`;
}

if (import.meta.main) {
  console.log(`basic: ${greeting()}`);
}
