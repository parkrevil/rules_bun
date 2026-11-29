import { shared } from "./shared.ts";

export const a = `a:${shared()}`;
export const loadLazy = async () => (await import("./lazy.ts")).lazy();
console.log(a);
