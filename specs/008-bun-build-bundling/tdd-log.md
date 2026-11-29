# TDD Log: Feature 008

Every behavior's test is recorded here failing for the expected reason before the change that makes
it pass (FR-040). Its three exceptions (research R15) are each recorded green on their first run with
the reason: T053's first run, T070's `define_30000` and `define_33000` rows on Linux and macOS, and
T052's assertion on `undeclared_package`. Each hermeticity fixture's red state is recorded before its
green (FR-043), and each canary is recorded green and then failing in its red mode
(`RULES_BUN_CANARY_RED=1`). A red that fails for a reason other than the one under test (a typo, a
missing `load`) does not count: the test is fixed and run again.

| Task | Target | Command | Platform | Result | Excerpt |
|---|---|---|---|---|---|
| T003 | `//...` (root, 500 tests) | `bazel test //...` | linux-x64 (WSL2) | green | `Executed 0 out of 500 tests: 496 tests pass and 4 were skipped.` |
| T003 | `//...` (`e2e/smoke`, 5 tests) | `cd e2e/smoke && bazel test //...` | linux-x64 (WSL2) | green | `Executed 0 out of 5 tests: 5 tests pass.` |
| T004 | `//bun/tests/...` (499 tests) | `bazel test //bun/tests/...` | linux-x64 (WSL2) | green | `Executed 21 out of 499 tests: 495 tests pass and 4 were skipped.`; `git diff main --diff-filter=M -- bun/tests` empty |
| T007 | `//bun/tests/build/fixtures:all` | `bazel build //bun/tests/build/fixtures:all` | linux-x64 (WSL2) | green | `Build completed successfully`; targets `node_modules/bundle-cjs`, `node_modules/bundle-esm` |
