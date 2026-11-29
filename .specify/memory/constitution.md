# rules_bun Constitution

## Core Principles

### I. Public API Boundary

The public API is `bun/*.bzl`, `//bun/toolchain:execution_type`, `//bun/toolchain:target_type`, and
the libc constraint `//bun/platforms/libc:libc` with its values `:unconstrained` (the default),
`:glibc` and `:musl`, laid out as rules_js's public `@aspect_rules_js//platforms/libc` because
Bazel's `@platforms` has no libc constraint.
`execution_type` is resolved against the execution platform, for rules that run Bun in build
actions; `target_type` is resolved against the target platform, for rules whose programs run there,
and consumers MAY register their own toolchains for either, as rules-template, rules_python and
rules_js allow for their runtime toolchain types. The targets and `.bzl` symbols that the ruleset's
module extensions generate for a consumer, under the naming rules the extension's documentation
states, are public API as well, as rules_js makes its generated `node_modules` targets.
Implementation MUST live in `bun/private/`, tests in `bun/tests/` and `e2e/smoke/`. Anything outside
the public API MAY change in any release, so it MUST NOT be documented as usable by consumers.

### II. Tested Claims

Every behavior change MUST add or update a test in `bun/tests/` or `e2e/smoke/`. Documentation,
specs, and reports MUST claim only behavior a test covers, and MUST name the platforms the test
actually ran on. Behavior that no test covers is reported as unverified, never as working.

### III. Pinned, Verified Downloads

Repository rules MUST download an exact version and verify it with an `integrity` value taken from
the upstream checksum file or, for a registry package, from the integrity the registry published, as
the consumer's lockfile records it (as rules_js verifies pnpm-lock.yaml entries). They MUST NOT
detect, probe, or run host-installed tools, and build actions MUST run only tools that come from a
registered toolchain. This is what makes a build reproducible on a machine that is not the author's.

### IV. Minimum Dependency Versions

Minimal version selection turns every `bazel_dep` version into a requirement on consumers.
A `bazel_dep` without `dev_dependency = True` MUST declare the lowest version the ruleset works
with, and MUST be raised only when a change needs the newer version. `e2e/smoke` consumes the
ruleset with exactly those declared versions and MUST keep passing.

### V. Supported APIs Only

Rules MUST follow bazel.build documentation and the patterns of bazelbuild and bazel-contrib
rulesets, and the source URLs MUST be recorded in the feature's `research.md`. Deprecated APIs are
forbidden. Every API MUST be used as its documentation specifies; undocumented behavior MUST NOT be
relied on. Feature detection for an API that every Bazel version in `bazel_compatibility` provides
is forbidden. When no supported API does the job, work stops and the gap is reported instead of
worked around.

Material an upstream owner's documentation links to as the description of a format or behavior
(for example a release blog post the docs point to) counts as that owner's documentation. A field
of an upstream file format that this material does not describe MAY be read, and a form of an
upstream tool's output or command-line behavior that it does not describe MAY be relied on, only
when a test pins it against output the pinned upstream version itself produced, an FR-028-style
canary fails when that output changes, and the feature's `research.md` records the field or form,
the evidence and the user's approval; the first such approval, on 2026-10-18, covers `bun.lock`.
The first approvals of such forms are feature 008's: D1, `--config=` and `--no-env-file` applying
to `bun build` (2026-11-27); D2 (1), the `[ext]` of the entry naming template being `js` for the
bundle (2026-11-27) and `css` for the CSS bundle of a CSS import (2026-11-29); and D2 (3), an
executable built with `bun build --compile --splitting` running with its code-split chunks
embedded (2026-11-29).

A pattern or dependency from outside bazelbuild and bazel-contrib MAY be used only when the user
approved it, and the feature's `research.md` MUST record its source, the approval, and why no
bazelbuild or bazel-contrib pattern serves. Its own documentation then counts as the documentation
it is used by. Approved so far: hermeticbuild/hermetic-launcher (BCR module `hermetic_launcher`),
the shell-free launcher aspect-build/rules_js uses, approved on 2026-10-01 for launching programs
and tests; since v2.0.0 it is the Windows launcher only.

### VI. Shell-Free Actions; Launchers as the Reference Rulesets Build Them

Build actions MUST run tools with `ctx.actions.run` and `Args`; `ctx.actions.run_shell` is
forbidden. Executable and test rules the ruleset provides to consumers MUST launch as the
bazelbuild and bazel-contrib rulesets do: on Linux and macOS through a generated shell launcher
that finds its files with Bazel's runfiles library for Bash, as rules_python's bootstrap does, and
on Windows, where Bash is not guaranteed, through a native launcher (see V), so that no Windows
build or run requires Bash. This repository's own tests that need a launcher MUST use a
purpose-made rule from bazel-skylib or the ruleset's own executable and test rules.
The launcher requirement covers programs that need an interpreter or runfiles at run time. An
executable that a rule produces as one self-contained file, which embeds its runtime and reads no
runfiles (the output of `bun build --compile`), is itself the program Bazel runs and needs no
launcher, as the outputs of `go_binary` and `cc_binary` have none.

### VII. Releases Come From Tags

A release version exists only as a git tag. `MODULE.bazel` MUST NOT declare a `version`; the
registry's copy, which `publish-to-bcr` patches from the tag, is the source of truth.

Choosing the version is an editorial act and MUST NOT be delegated to a tool. Minimal version
selection assumes every new version of a module is backwards compatible, and `compatibility_level`
is deprecated, so a published version cannot afterwards be corrected by any mechanism. The only
defence against a break that the version does not announce is a build failure that states the
migration path, and a breaking change MUST ship with one.

A release tag MUST be `vMAJOR.MINOR.PATCH`: exactly three numeric segments, no prerelease or build
metadata. Bazel accepts looser formats, but `release.yaml` triggers only on `v*.*.*` and
`publish-to-bcr` derives the version by stripping the `v`.

The registry is add-only, so a published version MUST NOT be re-cut. A defect is fixed forward in a
new version; a version that must no longer be used is yanked in `metadata.json` with a reason,
except the latest version, which is deprecated instead.

A tag MUST NOT be cut from a commit whose `CI` run did not succeed. Nothing enforces this: the
release build runs `bazel test //...` for the root module on Linux only, while `.bcr/presubmit.yml`
runs `e2e/smoke` on debian11, macos, ubuntu2204 and windows, so an untested platform fails in the
registry instead.

## Governance

This constitution governs every change in this repository, including changes made outside the Spec
Kit workflow. `AGENTS.md` holds the workflow; this file holds the rules the workflow enforces.

Amendments MUST go through `speckit-constitution` and carry a version bump: MAJOR for removing or
redefining a principle, MINOR for adding one or materially expanding guidance, PATCH for
clarifications. Every plan records its Constitution Check, `speckit-analyze` treats a conflict with
a MUST principle as critical, and such a conflict blocks the change until either the change or this
constitution is amended.

**Version**: 2.4.0 | **Ratified**: 2026-09-20 | **Last Amended**: 2026-11-30
