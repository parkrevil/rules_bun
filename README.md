# Bun rules for [Bazel](https://bazel.build)

rules_bun builds, runs, tests and bundles [Bun](https://bun.com) projects with Bazel. Bazel
downloads Bun and checks it against a pinned integrity, so builds and tests need no Bun installed,
and it reads your `bun.lock`: the npm packages a target needs are fetched and checked against the
integrity the lockfile records. Dependencies still change with `bun install`, as before.

## Installation

rules_bun has no release yet and is not in the [Bazel Central Registry](https://registry.bazel.build).
Until it is, depend on a commit in `MODULE.bazel`:

```starlark
bazel_dep(name = "rules_bun")
git_override(
    module_name = "rules_bun",
    commit = "<commit>",
    remote = "https://github.com/parkrevil/rules_bun.git",
)
```

An override only takes effect in the root module, so every root module that ends up depending on
rules_bun has to repeat it. Once rules_bun is released, `bazel_dep(name = "rules_bun", version =
"<version>")` replaces both. rules_bun needs Bazel 9.2.0 or newer.

## Getting started

For a project with `package.json` and `bun.lock` at the root of the Bazel workspace.

`MODULE.bazel`: the Bun toolchain, which your module registers, and the npm packages of
`bun.lock`:

```starlark
bun = use_extension("@rules_bun//bun:extensions.bzl", "bun")
bun.toolchain(bun_version = "1.4.4")
use_repo(bun, "bun_toolchains")

register_toolchains("@bun_toolchains//:all")

npm = use_extension("@rules_bun//bun:extensions.bzl", "npm")
npm.translate_lock(bun_lock = "//:bun.lock")
use_repo(npm, "npm")
```

`REPO.bazel`, so that Bazel does not read the `node_modules` directory a local `bun install`
leaves in the source tree:

```starlark
ignore_directories(["**/node_modules"])
```

`BUILD.bazel`:

```starlark
load("@npm//:defs.bzl", "npm_link_all_packages")
load("@rules_bun//bun:defs.bzl", "bun_binary", "bun_library", "bun_test")

npm_link_all_packages()

bun_library(
    name = "greet",
    srcs = ["greet.ts"],
    # A dependency your package.json declares.
    deps = [":node_modules/is-odd"],
)

bun_binary(
    name = "app",
    entry_point = "main.ts",
    data = ["message.txt"],
    deps = [":greet"],
)

bun_test(
    name = "greet_test",
    srcs = ["greet.test.ts"],
    deps = [":greet"],
)
```

`bazel run //:app` runs the program and `bazel test //:greet_test` runs `bun test` on it.

`bun_binary` and `bun_test` run copies of the files they declare (`entry_point`, `srcs`, `data`,
`deps`, and `bun_test`'s `preload`), so importing an undeclared file next to a declared one fails with Bun's
module-not-found error, and a load guard refuses a module reached outside the copies. The guard is
a check, not isolation: plain file reads (`Bun.file`, `fs`), Workers, child processes and
`Bun.build` are not covered, and a guard error the code catches does not fail the run.

When `package.json` and `bun.lock` disagree on dependencies, workspace members, catalogs or
overrides, Bazel stops and asks you to run `bun install` and commit `bun.lock`.

## Rules

All load from `@rules_bun//bun:defs.bzl`.

| Rule | What it does |
| --- | --- |
| `bun_library` | Sources and their data files, for other targets to use through `deps` |
| `bun_binary` | A program; `bazel run` runs it |
| `bun_test` | Tests, run with `bun test` |
| `bun_build` | A bundle from `bun build`: `<name>.js` (with `.js.map` or `.css` as set), or the directory `<name>` with `entry_points`, `splitting` or `output_dir` |
| `bun_compile` | A standalone executable from `bun build --compile`: `<name>`, or `<name>.exe` for Windows |

```starlark
load("@rules_bun//bun:defs.bzl", "bun_build", "bun_compile")

bun_build(
    name = "web",
    entry_point = "web.tsx",
    sourcemap = "inline",
    deps = [":node_modules/react"],
)

bun_compile(
    name = "cli",
    entry_point = "cli.ts",
)
```

## npm packages

`npm_link_all_packages()` creates `:node_modules/<package>` in its Bazel package for each
dependency that directory's `package.json` declares. In a workspace, call it in the `BUILD.bazel`
of each member too.

A dependency on a member, by `workspace:` or by a version range on its name, links to a target you
write in the member's package, named `pkg` (or what
`workspace_target_name` sets): a `bun_library` with the member's sources and its `package.json` in
`data`, visible to every package that links it. A `bun_binary` or `bun_test` that uses a package
linking a member must have the member's `pkg` among its `deps`, directly or through a
`bun_library`.

Where this differs from `bun install`:

- No lifecycle script runs.
- Packages are linked for the target platform, not for the machine that runs Bun; which variant a
  `bun_build` or `bun_compile` bundle gets is not verified.
- Only declared dependencies resolve: Bun's hoisted fallback is not reproduced.
- Packages from `file:`, `git+`, `github:` or tarball URLs, patched packages and packages without
  integrity are not fetched; a target that needs one fails analysis naming the package and the
  reason.
- Credentials come only from Bazel's downloader (`--credential_helper`, `.netrc`). A URL with
  user information in `bun.lock` or in the `package.json` fields rules_bun reads fails, except a
  user name alone in an `ssh://` or `git+ssh://` URL; a secret in a URL's path or query is not
  detected.
- `bunfig.toml` is not read.

For a private registry, pass `npmrc = "//:.npmrc"` to `npm.translate_lock`: only its `registry`
and `@<scope>:registry` keys are read, and a registry URL in it with user information fails.

The `npm` extension's documentation lists the rest, with the lockfiles rules_bun refuses.

## Toolchain

rules_bun records the integrity of Bun 1.4.2 and 1.4.4. For another version, give `integrity` to
`bun.toolchain`, one Subresource Integrity value per platform your builds use. Every module
may request a version; the highest one requested is used. Only the root module may give a toolchain
another `name`, for a second Bun.

Bun is available for Linux (x64 and arm64, glibc and musl), macOS (x64 and arm64) and Windows
(x64). On Linux the glibc Bun is used unless the platform carries
`@rules_bun//bun/platforms/libc:musl`.

A rule of your own that runs Bun in a build action declares `BUN_TOOLCHAIN_TYPE` from
`@rules_bun//bun:defs.bzl` and reads the executable from `BunInfo`; one that ships Bun to run on
the target platform, as `bun_binary` does, uses `BUN_TARGET_TOOLCHAIN_TYPE`. The docstring of
`defs.bzl` shows how.

## Tested platforms and limits

CI runs `bazel test //...` in the root and in [`e2e/smoke`](e2e/smoke), a module that uses
rules_bun only through its public API, with Bazel 9.2.0 and Bun 1.4.4 on GitHub Actions'
`ubuntu-latest` (Linux x64, glibc), `macos-latest` (macOS arm64) and `windows-latest` (Windows
x64); a test limited to some operating systems runs only on those. No test runs on Linux arm64, on
musl or on macOS x64.

On every OS, a `bun_binary` or `bun_test` run whose command line for Bun, counted without quoting
in UTF-16 code units with its terminating null, exceeds 32,767 fails before that Bun process
starts. On Windows, one that only quoting pushes over the limit is still attempted.

On Linux and macOS, `bun_binary` and `bun_test` start through a Bash launcher, which needs
`/usr/bin/env`, `bash` and the common utilities the Bash runfiles library calls; a set
`BUN_OPTIONS` fails the run before Bun starts. On Windows they start through a
[hermetic-launcher](https://github.com/hermeticbuild/hermetic-launcher) stub, which needs no Bash
and has these limits:

- An argument containing `"` does not arrive unchanged, and of many arguments fewer arrive
  ([#80](https://github.com/hermeticbuild/hermetic-launcher/issues/80) reports a cut past 128).
- An inherited `BUN_OPTIONS` reaches the Bun process that starts the target
  ([#78](https://github.com/hermeticbuild/hermetic-launcher/issues/78)), and that process may read
  a `bunfig.toml` of the working directory
  ([#81](https://github.com/hermeticbuild/hermetic-launcher/issues/81), not verified).
- A target whose runfiles path of `<name>.launch.json` is longer than 256 bytes fails analysis.

npm packages on Windows need long-path support (`LongPathsEnabled`): store paths reach 369
characters there, and without it they are untested.

## API documentation

`@rules_bun//bun:defs.bzl` and `extensions.bzl` give an overview; each rule, extension and
attribute carries its full documentation, with outputs and limits, in its `doc` string under
[`bun/private/`](bun/private). The release workflow is set up to attach what
`starlark_doc_extract` extracts from the public `.bzl` files as
`rules_bun-<tag>.docs.tar.gz`, linked as `docs_url` for registry.bazel.build to render; no
release has run it yet.

## License

[Apache License 2.0](LICENSE)
