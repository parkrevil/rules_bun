// Reads the variables of the action's and the shell's environment and of the undeclared
// configuration files, uses JSX (an undeclared tsconfig.json would change its runtime) and imports
// a module for its side effect only (an undeclared package.json would change how it is wrapped).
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

export const element = <div>hermetic</div>;
