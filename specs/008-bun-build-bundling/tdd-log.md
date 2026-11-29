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
| T011 | `//bun/tests/canary/build:c_filemode_test` | `bazel test //bun/tests/canary/build:c_filemode_test` | linux-x64 (WSL2) | green | `PASSED` (16 tests, 576 builds) |
| T011 | `//bun/tests/canary/build:c_filemode_test` | `bazel test //bun/tests/canary/build:c_filemode_test --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | 16 of 16 fail: `C-FILEMODE: Bun's form changed, revisit D2 (1): file mode's --entry-naming=<name>.[ext] gives <name>.js, ...` |
| T012 | `//bun/tests/canary/build:c_symlink_test` | `bazel test //bun/tests/canary/build:c_symlink_test` | linux-x64 (WSL2) | green | `PASSED` (4 tests) |
| T012 | `//bun/tests/canary/build:c_symlink_test` | `bazel test //bun/tests/canary/build:c_symlink_test --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | 4 of 4 fail: `C-SYMLINK: Bun's form changed, revisit copies as regular files in the private directory (research R3); ...` |
| T013 | `//bun/tests/canary/build:c_ancestor_test` | `bazel test //bun/tests/canary/build:c_ancestor_test` | linux-x64 (WSL2) | green | `PASSED` (4 tests) |
| T013 | `//bun/tests/canary/build:c_ancestor_test` | `bazel test //bun/tests/canary/build:c_ancestor_test --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | 4 of 4 fail: `C-ANCESTOR: Bun's form changed, revisit the ancestor check's list: node_modules, package.json, tsconfig.json, jsconfig.json (research R4); ...` |
| T014 | `//bun/tests/canary/build:c_config_test` | `bazel test //bun/tests/canary/build:c_config_test` | linux-x64 (WSL2) | green | `PASSED` (4 tests) |
| T014 | `//bun/tests/canary/build:c_config_test` | `bazel test //bun/tests/canary/build:c_config_test --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | 4 of 4 fail: `C-CONFIG: Bun's form changed, revisit D1: the rule-owned --config= and --no-env-file (research R4); ...` |
| T015 | `//bun/tests/canary/build:c_env_test` | `bazel test //bun/tests/canary/build:c_env_test` | linux-x64 (WSL2) | green | `PASSED` (2 tests) |
| T015 | `//bun/tests/canary/build:c_env_test` | `bazel test //bun/tests/canary/build:c_env_test --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | 2 of 2 fail: `C-ENV: Bun's form changed, revisit Bun's empty environment and inlining through define (research R8); ...` |
| T016 | `//bun/tests/canary/build:c_flags_test` | `bazel test //bun/tests/canary/build:c_flags_test` | linux-x64 (WSL2) | green | `PASSED` (4 tests) |
| T016 | `//bun/tests/canary/build:c_flags_test` | `bazel test //bun/tests/canary/build:c_flags_test --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | 4 of 4 fail: `C-FLAGS: Bun's form changed, revisit the flag forms the rules pass, and exec_argv as one --compile-exec-argv ... (research R6, R10); ...` |
| T017 | `//bun/tests/canary/build:c_dirname_test` | `bazel test //bun/tests/canary/build:c_dirname_test` | linux-x64 (WSL2) | green | `PASSED` (2 tests) |
| T017 | `//bun/tests/canary/build:c_dirname_test` | `bazel test //bun/tests/canary/build:c_dirname_test --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | 2 of 2 fail: `C-DIRNAME: Bun's form changed, revisit the absolute-path check, LD-1 (research R9); ...` |
| T018 | `//bun/tests/canary/build:c_compile_test` | `bazel test //bun/tests/canary/build:c_compile_test` | linux-x64 (WSL2) | green | `PASSED` (3 tests) |
| T018 | `//bun/tests/canary/build:c_compile_test` | `bazel test //bun/tests/canary/build:c_compile_test --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | 3 of 3 fail: `C-COMPILE: Bun's form changed, revisit bun_compile's base executable, its .exe output, and the executable as its only output with sourcemap and splitting (research R10); ...` |
| T019 | `//bun/tests/canary/build:all` | `bazel test //bun/tests/canary/build:all` | linux-x64 (WSL2) | green | `Executed 8 out of 8 tests: 8 tests pass.` |
| T019 | `//bun/tests/canary/build:all` | `bazel test //bun/tests/canary/build:all --test_env=RULES_BUN_CANARY_RED=1` | linux-x64 (WSL2) | red (red mode) | `Executed 8 out of 8 tests: 8 fail locally.`; each failure starts with its canary ID |
| T021 | `//bun/tests/build:oracle_test` | `bazel test //bun/tests/build:oracle_test` | linux-x64 (WSL2) | red | `Error: file '//bun:defs.bzl' does not contain symbol 'bun_build'` (fixture packages) |
| T022 | `//bun/tests/build:consumers_test` | `bazel test //bun/tests/build:consumers_test` | linux-x64 (WSL2) | red | `Error: file '//bun:defs.bzl' does not contain symbol 'bun_build'`; `no such target '//bun/tests/build/fixtures/basic:serve'` |
| T023 | `//bun/tests/build:dir_data_test` | `bazel test //bun/tests/build:dir_data_test` | linux-x64 (WSL2) | red | `Error: file '//bun:defs.bzl' does not contain symbol 'bun_build'`; `no such target '//bun/tests/build/fixtures/multi:multi_dir'` |
| T023 | `//bun/tests:copy_tree` | `bazel test //bun/tests:copy_tree` | linux-x64 (WSL2) | red | `Error in fail: @@//bun/tests:copy_tree_directory_library: data holds the directory bun/tests/copy_tree_directory; directories in data are not supported` |
| T024 | `//bun/tests/build:build_test` | `bazel test //bun/tests/build:build_test` | linux-x64 (WSL2) | red | `Error: file '//bun:defs.bzl' does not contain symbol 'bun_build'` (`//bun/tests/build/cases`) |
| T025 | `//bun/tests/build:driver_test` | `bazel test //bun/tests/build:driver_test` | linux-x64 (WSL2) | red | `no such target '//bun/private:build_driver.js'` |
| T026 | `//bun/tests/build:oracle_test` (rows `dir_input:from_srcs`, `dir_input:from_data`) | `bazel test //bun/tests/build:oracle_test` | linux-x64 (WSL2) | red | `Error: file '//bun:defs.bzl' does not contain symbol 'bun_build'` |
| T027 | `//bun/tests/build:oracle_test` (rows `tsconfig:declared`, `package_json:declared`, `package_json:undeclared`; the `__commonJS` assertion) | `bazel test //bun/tests/build:oracle_test` | linux-x64 (WSL2) | red | `Error: file '//bun:defs.bzl' does not contain symbol 'bun_build'` |
| T028 | `//bun/tests/integration:build_failures_test` | `bazel test //bun/tests/integration:build_failures_test` | linux-x64 (WSL2) | red | 17 of 17 fail; inner build: `Error: file '@rules_bun//bun:defs.bzl' does not contain symbol 'bun_build'` |
| T032 | `//bun/tests/build:oracle_test` (15 rows, T021, T026, T027) | `bazel test //bun/tests/build:oracle_test` | linux-x64 (WSL2) | green | `16 pass, 0 fail`; a temporary `--minify` on `basic:bundle`'s oracle row fails it (`differs from the oracle at byte 4`), reverted |
| T032 | `//bun/tests/build:consumers_test` | `bazel test //bun/tests/build:consumers_test` and with `--noenable_runfiles` | linux-x64 (WSL2) | green | `PASSED` both |
| T032 | `//bun/tests/build:dir_data_test` | `bazel test //bun/tests/build:dir_data_test` | linux-x64 (WSL2) | green | `PASSED` |
| T032 | `//bun/tests/build:build_test` (19 cases) | `bazel test //bun/tests/build:build_test` | linux-x64 (WSL2) | green | `19 tests pass` (two expectation typos of T024 fixed first: Bazel's `must produce a single file` names the filegroup, not the target; `file_mode_css`'s output names) |
| T032 | `//bun/tests/build:driver_test` | `bazel test //bun/tests/build:driver_test` | linux-x64 (WSL2) | green | `PASSED` |
| T032 | `//bun/tests:copy_tree` | `bazel test //bun/tests:copy_tree` | linux-x64 (WSL2) | green | 4 of 4 `PASSED` |
| T032 | `//bun/tests/integration:build_failures_test` | `bazel test //bun/tests/integration:build_failures_test` | linux-x64 (WSL2) | green | 17 pass, e.g. `@@//app:png_file: in file mode Bun wrote files the target does not declare: bazel-out/k8-fastbuild/bin/app/pixel-j0aysx36.png; ... need directory mode (output_dir = True)` |
| T032 | `//bun/tests/build/fixtures/basic:serve` | `bazel run //bun/tests/build/fixtures/basic:serve` | linux-x64 (WSL2) | green | `basic: hello world 4` |
| T032 | `//...` (root) | `bazel test //...` | linux-x64 (WSL2) | green | `Executed 145 out of 532 tests: 528 tests pass and 4 were skipped.` |
| T043 | `//bun/tests/build:oracle_test` (rows of T033–T042 and `mode:entry_splitting`; the `naming:templates` assertion) | `bazel test //bun/tests/build:oracle_test` | linux-x64 (WSL2) | red | `//bun/tests/build/fixtures/mode:entry_splitting: no such attribute 'splitting' in 'bun_build' rule`, `//bun/tests/build/fixtures/loaders:loader_tsx: no such attribute 'packages' in 'bun_build' rule`, ... |
| T043 | `//bun/tests/build:consumers_test` (`file_linked`'s map, `run_external`, `run_external_nodeps`) | `bazel test //bun/tests/build:consumers_test` | linux-x64 (WSL2) | red | `//bun/tests/build/fixtures/external:external_exact: no such attribute 'external' in 'bun_build' rule` |
| T044 | `//bun/tests/build:build_test` (US2 cases) | `bazel test //bun/tests/build:build_test` | linux-x64 (WSL2) | red | `//bun/tests/build/fixtures/env:url_a: no such attribute 'env_mode' in 'bun_build' rule`; the `cases` package: `no such attribute 'entry_naming' in 'bun_build' rule` |
| T045 | `//bun/tests/integration:build_failures_test` (`opts/`, `values/`) | `bazel test //bun/tests/integration:build_failures_test` | linux-x64 (WSL2) | red | 17 pass (T028's `app/`), 19 fail: `//opts:html_bun: no such attribute 'target' in 'bun_build' rule` |
| T048 | `//bun/tests/build:oracle_test` | `bazel test //bun/tests/build:oracle_test` | linux-x64 (WSL2) | green | 99 pass, 0 fail (every US1 and US2 row and the `naming:templates` assertion) |
| T048 | `//bun/tests/build:build_test` | `bazel test //bun/tests/build:build_test` | linux-x64 (WSL2) | green | `Executed 30 out of 49 tests: 49 tests pass.` |
| T048 | `//bun/tests/build:consumers_test` | `bazel test //bun/tests/build:consumers_test` | linux-x64 (WSL2) | green | 6 pass |
| T048 | `//bun/tests/integration:build_failures_test` | `bazel test //bun/tests/integration:build_failures_test` | linux-x64 (WSL2) | green | 36 pass, 0 fail |
| T048 | `//bun/tests/build/fixtures/external:run_external` | `bazel run //bun/tests/build/fixtures/external:run_external` | linux-x64 (WSL2) | green | `external: hello world 4` |
