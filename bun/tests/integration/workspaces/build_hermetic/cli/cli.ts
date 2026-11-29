// Reads the variables of the action's and the shell's environment and of the undeclared
// configuration files, and imports a module for its side effect only (feature 008 US4).
import "./side.ts";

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
  }),
);
