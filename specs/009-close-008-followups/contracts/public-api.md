# Contract: Public API (constitution I)

No rule, attribute, provider, `.bzl` symbol, toolchain type, platform constraint or generated
target is added, removed or changed (FR-021).

## What a consumer observes

| | `main` | This feature |
|---|---|---|
| `bun_binary`/`bun_test` on Windows, command line within 32,767 characters unquoted but over it as the Microsoft C runtime quotes it | fails before Bun starts (exit 1, length and limit named) | **BC-1**: not refused before Bun starts; whether Windows then starts Bun depends on the quoting of the library that starts it, which no test covers (research R3, R4) |
| The same run when Bun does not start, or fails | — | **BC-2**: also prints the band note naming both lengths and the limit as a possible cause; exit status unchanged (Bun's, or 1 when Bun did not start) |
| Command line over 32,767 characters unquoted, any OS | fails before Bun starts | unchanged (message says "at least N characters", which `command_line_test` asserts) |
| Linux and macOS, any command line within 32,767 characters unquoted | runs | unchanged |
| Everything else `bun_binary`/`bun_test` accept and do (arguments, environment, working directory, guard and its limit, exit and signal forwarding, coverage) | — | unchanged (FR-005) |
| Runfiles of every `bun_binary`/`bun_test` | `launcher.js`, the launch config, … | plus `bun/private/command_line.js` (private file; not documented as usable) |

## Documentation

`run.bzl`'s shared Limits paragraph of `bun_binary` and `bun_test` changes as research R4 states,
naming the platforms the tests ran on (`length_test`, `command_line_test`: Linux, macOS, Windows CI
runners). No other doc string changes.

## BUILD visibility (not public API)

`bun/BUILD.bazel` and `bun/private/BUILD.bazel` export their `.bzl` files to
`//bun/tests:__subpackages__` only (research R6). Each also calls `bzl_inventory`
(`bun/private/bzl_inventory.bzl`), which declares a `testonly` target `bzl_libraries` visible to
`//bun/tests:__subpackages__` only (research R6 "Inventory", T052). Consumers see no new visible
target.
`//bun/private:lockfile` gains a dep; its `srcs` and loads are unchanged.
