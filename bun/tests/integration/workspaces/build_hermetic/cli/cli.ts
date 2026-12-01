// Reads the variables of the action's and the shell's environment and of the undeclared
// configuration files, imports a module for its side effect only (feature 008 US4), and declares a
// class field, which the undeclared root tsconfig.json's useDefineForClassFields would emit as an
// assignment in the constructor (tasks.md T114).
import "./side.ts";

class Counter {
  count = 1;
}

declare const LEAKED: string | undefined;

const leaked = typeof LEAKED === "undefined" ? "not defined" : LEAKED;

console.log(
  JSON.stringify({
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    USERPROFILE: process.env.USERPROFILE,
    SYSTEMROOT: process.env.SYSTEMROOT,
    TMP: process.env.TMP,
    TEMP: process.env.TEMP,
    SHELL_ONLY_VAR: process.env.SHELL_ONLY_VAR,
    NODE_ENV: process.env.NODE_ENV,
    LEAK: process.env.LEAK,
    LEAKED: leaked,
    COUNT: new Counter().count,
  }),
);
