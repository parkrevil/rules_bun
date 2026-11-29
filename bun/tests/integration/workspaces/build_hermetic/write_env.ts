// Writes SHELL_ONLY_VAR, or nothing when it is unset, to the path given as the first argument.
import { writeFileSync } from "node:fs";

writeFileSync(process.argv[2], process.env.SHELL_ONLY_VAR ?? "");
