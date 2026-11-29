import { b } from "./sub/b.ts";

export function answer() {
  return b * 2;
}

console.log("sourcemap", answer());
