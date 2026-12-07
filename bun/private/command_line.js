// The launcher's decision on the command line of the second Bun process, and the spawn of that
// process. No side effect on import: launcher.js imports it from main() only, and
// command_line_test imports it with the platform as a parameter (feature 009 research R1).

// CreateProcessW limits a command line to 32,767 characters, including the terminating null
// (feature 008 research W1); the launcher applies the limit on every OS.
export const MAX_COMMAND_LINE = 32767;

/**
 * The least and the most length, in UTF-16 code units with the terminating null, of the command
 * line built from `args`: the least with no argument quoted and single spaces, the most with every
 * argument quoted and each double quote and backslash escaped. Only the least relies on no quoting
 * rule, since quoting only adds characters. The most is the most a command line needs for
 * Microsoft's documented parsing of C command-line arguments to read each argument back unchanged;
 * a library that quotes more would only skip the band note, never refuse or block a run (feature
 * 009 research R1, R2). On Linux and macOS the least is the length.
 */
export function commandLineBounds(args) {
  const least = args.join(" ").length + 1;
  const escapes = (arg) => arg.match(/["\\]/g)?.length ?? 0;
  const most = args.reduce((sum, arg) => sum + arg.length + 2 + escapes(arg), 0) + Math.max(args.length - 1, 0) + 1;
  return { least, most };
}

/**
 * Throws, naming the least length and the limit, when even the least length of the command line
 * is over the limit, on every platform; otherwise returns `"unknown"` on Windows when the most
 * length is over it, where the quoting of the library that starts Bun decides, and `"within"`
 * (feature 009 research R2).
 */
export function checkCommandLine(label, args, platform) {
  const { least, most } = commandLineBounds(args);
  if (least > MAX_COMMAND_LINE) {
    throw new Error(
      `${label}: the command line of the second Bun process is at least ${least} characters long, ` +
        `over the limit of ${MAX_COMMAND_LINE}`,
    );
  }
  return platform === "win32" && most > MAX_COMMAND_LINE ? "unknown" : "within";
}

/**
 * Starts the second Bun process with `spawn(args, options)` and resolves its `{ exitCode,
 * signalCode }`. Within the limit, a spawn that throws or an `exited` that rejects propagates. In
 * the band (`"unknown"`), a spawn that throws or an `exited` that rejects means Bun did not start:
 * it reports the band note and the error, and resolves exit status 1; a non-zero exit or a signal
 * reports the note after Bun's own output and keeps the status (feature 009 research R2;
 * bun.com documents no form for a process that does not start, feature 008 research S19).
 */
export async function runSecondProcess(label, args, options, platform, spawn = Bun.spawn, report = console.error) {
  if (checkCommandLine(label, args, platform) === "within") {
    const child = spawn(args, options);
    const exitCode = await child.exited;
    return { exitCode, signalCode: child.signalCode };
  }
  const { least, most } = commandLineBounds(args);
  const note =
    `rules_bun: ${label}: the command line of the second Bun process is ${least} characters long ` +
    `with no argument quoted and ${most} with every argument quoted and escaped, and Windows' limit ` +
    `is ${MAX_COMMAND_LINE} characters (CreateProcessW, the terminating null included); the limit may be why Bun failed`;
  let child;
  let exitCode;
  try {
    child = spawn(args, options);
    exitCode = await child.exited;
  } catch (error) {
    report(`${note}: ${error instanceof Error ? error.message : String(error)}`);
    return { exitCode: 1, signalCode: null };
  }
  if (exitCode !== 0 || child.signalCode !== null) report(note);
  return { exitCode, signalCode: child.signalCode };
}
