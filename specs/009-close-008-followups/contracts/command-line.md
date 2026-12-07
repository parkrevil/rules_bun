# Contract: `bun/private/command_line.js` (internal; research R1–R3)

An ES module with no side effect on import. `launcher.js` loads it with
`await import(pathToFileURL(rlocation(config.command_line)).href)` inside `main()` only, its
runfiles path written into the launch config by `run.bzl` from `_command_line` (research R1, T055). Not public API (constitution I); this
contract binds `launcher.js` and `command_line_test`.

## Exports

```text
MAX_COMMAND_LINE = 32767

commandLineBounds(args: string[]) -> { least: number, most: number }
  least = args.join(" ").length + 1
  most  = Σ (arg.length + 2 + count of '"' and '\' in arg) + max(args.length − 1, 0) + 1

checkCommandLine(label: string, args: string[], platform: string) -> "within" | "unknown"
  throws Error(REFUSAL)  when least > MAX_COMMAND_LINE, on every platform
  returns "unknown"      when platform === "win32" and most > MAX_COMMAND_LINE
  returns "within"       otherwise

runSecondProcess(label, args, options, platform, spawn = Bun.spawn, report = console.error)
  -> Promise<{ exitCode: number | null, signalCode: string | null }>
  fit = checkCommandLine(label, args, platform)          // the caller has already refused "over"
  "within":  child = spawn(args, options); await child.exited; return its codes
             (a throwing spawn or a rejecting exited propagates unchanged, as on main)
  "unknown": try { child = spawn(args, options); await child.exited }
             on a throw or a rejection -> report(`rules_bun: ${NOTE}: ${error.message}`);
                                          return { exitCode: 1, signalCode: null }   // FR-003's status
             if exitCode !== 0 or signalCode !== null -> report(`rules_bun: ${NOTE}`)
             return its codes
```

`least` relies on no quoting rule: quoting only adds characters. `most` is the most a command line
needs for Microsoft's documented parsing of C command-line arguments (research MS1) to read each
argument back unchanged; a library that quotes more than that only skips the band `NOTE`, never
refuses or blocks a run (research R1, R2).

`args` is `[process.execPath, ...argv]`, exactly the list `launcher.js` spawns on `main`;
`options` is `main`'s `{ cwd, env, stdin: "inherit", stdout: "inherit", stderr: "inherit" }`.

## Messages (English)

- `REFUSAL`: `<label>: the command line of the second Bun process is at least <least> characters
  long, over the limit of 32767` — printed by the launcher's `fail()` as `rules_bun: <REFUSAL>`,
  exit 1. Keeps `length_test`'s `/<label>: .*\b\d{5,}\b.*\b32767\b/`. On `main` it reads "is
  <length> characters long" (FR-001). `command_line_test` asserts `at least <least> characters
  long` on `win32`, `linux` and `darwin`, red against the moved message (tasks T015).
- `NOTE`: `<label>: the command line of the second Bun process is <least> characters long with no
  argument quoted and <most> with every argument quoted and escaped, and Windows' limit is 32767
  characters (CreateProcessW, the terminating null included); the limit may be why Bun failed`. It
  does not say who quotes: the library that starts Bun does, and how is not known (`public-api.md`
  BC-1, research R3). Until T069 it read "<least> to <most> characters long as Windows quotes its
  arguments".

## Launcher use

```text
const { checkCommandLine, runSecondProcess } = await import(pathToFileURL(rlocation(config.command_line)).href);
try { checkCommandLine(label, args, process.platform) } catch (e) { fail(e.message) }
const result = await runSecondProcess(label, args, options, process.platform)  // a rejection: unchanged
coverage rewrite (unchanged)
signal -> exit 128 + n; else exit(exitCode)                                    // unchanged
```

The launcher has no band handling of its own. In the band, `runSecondProcess` reports a failed start
and resolves exit status 1 itself (FR-003), so `command_line_test` covers that status with a
replaced spawn, a spawn that throws and an `exited` that rejects alike (research R2); a rejection is
one of them outside the band and propagates as on `main`. When Bun did not start, the coverage step
finds no `lcov.info` and writes an empty report, as it does today for any run that leaves none. The
observable outcomes are data-model.md §1's tables.

## Comments

`command_line.js` cites W1 (research Part 1 of feature 008) for the limit and this feature's R1 for
the bounds; neither file cites WIN-argv (FR-004).
