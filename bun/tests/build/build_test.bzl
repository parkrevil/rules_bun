"""Analysis tests of `bun_build` and `bun_compile` (feature 008; research B14, B16, B27).

The targets under test are `manual` targets of `//bun/tests/build/cases`. Failure cases check the
analysis error's text; request cases read the build request the rule writes (the `FileWrite`
action of `<name>.bun_build.json`, whose `content` holds it, research B16); output cases check
`DefaultInfo.files`. Expected flags are written from data-model.md's "Passed as" column, never read
from `build.bzl`.
"""

load("@bazel_skylib//lib:unittest.bzl", "analysistest", "asserts", "unittest")
load("//bun/private:build.bzl", "root_mirror_path")

_CASES = "//bun/tests/build/cases:"

def _failure_test_impl(ctx):
    env = analysistest.begin(ctx)
    for message in ctx.attr.messages:
        asserts.expect_failure(env, message)
    return analysistest.end(env)

failure_test = analysistest.make(
    _failure_test_impl,
    expect_failure = True,
    attrs = {"messages": attr.string_list(doc = "Substrings the analysis error must hold.")},
)

def request_of(env, name):
    """The decoded build request of the target under test, from the action that writes it.

    Args:
        env: The analysis test environment.
        name: The target name; the request is `<name>.bun_build.json`.

    Returns:
        The request as a dict, or `None` when no action writes it.
    """
    for action in analysistest.target_actions(env):
        if action.mnemonic == "FileWrite" and [o for o in action.outputs.to_list() if o.basename == name + ".bun_build.json"]:
            return json.decode(action.content)
    return None

def _request_test_impl(ctx):
    env = analysistest.begin(ctx)
    target = analysistest.target_under_test(env)
    request = request_of(env, target.label.name)
    asserts.true(env, request != None, "no build request <name>.bun_build.json is written")
    if request:
        for flag in ctx.attr.flags:
            asserts.true(env, flag in request["arguments"], "the request's arguments lack {}: {}".format(flag, request["arguments"]))
    return analysistest.end(env)

request_test = analysistest.make(
    _request_test_impl,
    attrs = {"flags": attr.string_list(doc = "Arguments the request must hold.")},
)

def _outputs_test_impl(ctx):
    env = analysistest.begin(ctx)
    files = analysistest.target_under_test(env)[DefaultInfo].files.to_list()
    asserts.equals(env, ctx.attr.files, [f.short_path for f in files], "DefaultInfo.files")
    asserts.equals(env, [ctx.attr.directory] * len(files), [f.is_directory for f in files], "whether each output is a directory")
    return analysistest.end(env)

outputs_test = analysistest.make(
    _outputs_test_impl,
    attrs = {
        "directory": attr.bool(doc = "Whether every output is a directory."),
        "files": attr.string_list(doc = "The short paths of `DefaultInfo.files`, in order."),
    },
)

def _arguments_test_impl(ctx):
    env = analysistest.begin(ctx)
    request = request_of(env, analysistest.target_under_test(env).label.name)
    asserts.true(env, request != None, "no build request <name>.bun_build.json is written")
    if request:
        asserts.equals(env, ctx.attr.arguments, request["arguments"], "the request's arguments")
    return analysistest.end(env)

arguments_test = analysistest.make(
    _arguments_test_impl,
    attrs = {"arguments": attr.string_list(doc = "The request's exact `arguments`.")},
)

def _layout_test_impl(ctx):
    env = analysistest.begin(ctx)
    request = request_of(env, analysistest.target_under_test(env).label.name)
    asserts.true(env, request != None, "no build request <name>.bun_build.json is written")
    if request:
        trees = [mirror for mirror, _ in request["trees"]]

        # Each tree and link once: the driver copies and links each entry it is given (T110).
        asserts.equals(env, len(trees), len({t: True for t in trees}), "the request's trees hold a duplicate: {}".format(trees))
        links = [" -> ".join(link) for link in request["links"]]
        asserts.equals(env, len(links), len({link: True for link in links}), "the request's links hold a duplicate: {}".format(links))
        for tree in ctx.attr.trees:
            asserts.true(env, tree in trees, "the request's trees lack {}: {}".format(tree, trees))
        for absent in ctx.attr.absent:
            asserts.false(env, absent in trees, "the request's trees hold {}: {}".format(absent, trees))
        for link in ctx.attr.links:
            asserts.true(env, link.split(" -> ") in request["links"], "the request's links lack {}: {}".format(link, request["links"]))
    return analysistest.end(env)

_LAYOUT_ATTRS = {
    "absent": attr.string_list(doc = "Mirror paths no tree of the request may have."),
    "links": attr.string_list(doc = "Links the request must hold, each `<link> -> <target>`."),
    "trees": attr.string_list(doc = "Mirror paths of trees the request must hold."),
}

layout_test = analysistest.make(_layout_test_impl, attrs = _LAYOUT_ATTRS)

def _platform_settings(platform, extra_toolchains = []):
    settings = {"//command_line_option:platforms": [str(Label("//bun/tests/platforms:" + platform))]}
    if extra_toolchains:
        settings["//command_line_option:extra_toolchains"] = extra_toolchains
    return settings

def _compile_failure_test(platform, extra_toolchains = []):
    return analysistest.make(
        _failure_test_impl,
        expect_failure = True,
        attrs = {"messages": attr.string_list(doc = "Substrings the analysis error must hold.")},
        config_settings = _platform_settings(platform, extra_toolchains),
    )

# Each is a module-level global, as analysistest.make requires of rules with config_settings.
compile_failure_test = _compile_failure_test("linux_x64")
compile_no_stub_failure_test = _compile_failure_test(
    "no_stub",
    [str(Label("//bun/tests/build:no_stub_target_toolchain"))],
)
compile_freebsd_failure_test = _compile_failure_test("freebsd_x64")

compile_layout_test = analysistest.make(
    _layout_test_impl,
    attrs = _LAYOUT_ATTRS,
    config_settings = _platform_settings("linux_x64"),
)

compile_arguments_test = analysistest.make(
    _arguments_test_impl,
    attrs = {"arguments": attr.string_list(doc = "The request's exact `arguments`.")},
    config_settings = _platform_settings("linux_x64"),
)

def _compile_outputs_test(platform):
    return analysistest.make(
        _outputs_test_impl,
        attrs = {
            "directory": attr.bool(doc = "Whether every output is a directory."),
            "files": attr.string_list(doc = "The short paths of `DefaultInfo.files`, in order."),
        },
        config_settings = _platform_settings(platform),
    )

compile_outputs_linux_test = _compile_outputs_test("linux_x64")
compile_outputs_windows_test = _compile_outputs_test("windows_x64")

def _compile_platform_test_impl(ctx):
    env = analysistest.begin(ctx)
    request = request_of(env, analysistest.target_under_test(env).label.name)
    asserts.true(env, request != None, "no build request <name>.bun_build.json is written")
    if request:
        asserts.equals(env, "compile", request["mode"], "the request's mode")
        arguments = request["arguments"]
        asserts.true(env, "--target=" + ctx.attr.target in arguments, "the request's arguments lack --target={}: {}".format(ctx.attr.target, arguments))
        asserts.true(env, request["executable_path"].endswith(ctx.attr.executable_suffix), "executable_path {} does not end with {}".format(request["executable_path"], ctx.attr.executable_suffix))
        asserts.true(env, len(request["outputs"]) == 1, "outputs: {}".format(request["outputs"]))
        if len(request["outputs"]) == 1:
            asserts.true(env, request["outputs"][0][0].endswith(ctx.attr.output_suffix), "outputs[0][0] {} does not end with {}".format(request["outputs"][0][0], ctx.attr.output_suffix))
    return analysistest.end(env)

def _compile_platform_test(platform):
    return analysistest.make(
        _compile_platform_test_impl,
        attrs = {
            "executable_suffix": attr.string(doc = "How the path of the target platform's pinned Bun ends."),
            "output_suffix": attr.string(doc = "How the executable's path ends."),
            "target": attr.string(doc = "The expected value of `--target=`."),
        },
        config_settings = _platform_settings(platform),
    )

compile_platform_linux_x64_test = _compile_platform_test("linux_x64")
compile_platform_linux_aarch64_test = _compile_platform_test("linux_aarch64")
compile_platform_linux_x64_musl_test = _compile_platform_test("linux_x64_musl")
compile_platform_linux_aarch64_musl_test = _compile_platform_test("linux_aarch64_musl")
compile_platform_darwin_x64_test = _compile_platform_test("darwin_x64")
compile_platform_darwin_aarch64_test = _compile_platform_test("darwin_aarch64")
compile_platform_windows_x64_test = _compile_platform_test("windows_x64")

# Platform -> (test rule, --target, the pinned Bun's file, the executable's name) (data-model.md
# "Target platform -> --target"; research R10).
_COMPILE_PLATFORMS = {
    "darwin_aarch64": (compile_platform_darwin_aarch64_test, "bun-darwin-arm64", "+bun+bun_darwin-aarch64/bun", "compile_base"),
    "darwin_x64": (compile_platform_darwin_x64_test, "bun-darwin-x64", "+bun+bun_darwin-x64/bun", "compile_base"),
    "linux_aarch64": (compile_platform_linux_aarch64_test, "bun-linux-arm64", "+bun+bun_linux-aarch64/bun", "compile_base"),
    "linux_aarch64_musl": (compile_platform_linux_aarch64_musl_test, "bun-linux-arm64-musl", "+bun+bun_linux-aarch64-musl/bun", "compile_base"),
    "linux_x64": (compile_platform_linux_x64_test, "bun-linux-x64", "+bun+bun_linux-x64/bun", "compile_base"),
    "linux_x64_musl": (compile_platform_linux_x64_musl_test, "bun-linux-x64-musl", "+bun+bun_linux-x64-musl/bun", "compile_base"),
    "windows_x64": (compile_platform_windows_x64_test, "bun-windows-x64", "+bun+bun_windows-x64/bun.exe", "compile_base.exe"),
}

_EXTENSIONS = ".ts .tsx .mts .cts .js .jsx .mjs .cjs"
_PKG = "bun/tests/build/cases/"

# Name -> substrings of the analysis error (contracts/public-api.md "Errors"; research R5, R7).
_FAILURES = {
    "asset_naming_file": ["asset_naming_file", "asset_naming", "directory mode"],
    "asset_naming_parent": ["asset_naming_parent", "asset_naming", "../[name].[ext]"],
    "chunk_naming_file": ["chunk_naming_file", "chunk_naming", "directory mode"],
    # The checks of FR-016, each with the check's own message (tasks.md T105).
    "chunk_naming_absolute": ["chunk_naming_absolute", "chunk_naming", "/x/[name].[ext]", "a naming template must be a relative path inside the output directory"],
    "chunk_naming_parent": ["chunk_naming_parent", "chunk_naming", "../[name].[ext]", "a naming template must be a relative path inside the output directory"],
    "asset_naming_absolute": ["asset_naming_absolute", "asset_naming", "/x/[name].[ext]", "a naming template must be a relative path inside the output directory"],
    "entry_naming_backslash": ["entry_naming_backslash", "entry_naming", "\\x\\[name].[ext]", "a naming template must be a relative path inside the output directory"],
    "entry_naming_parent_backslash": ["entry_naming_parent_backslash", "entry_naming", "..\\[name].[ext]", "a naming template must be a relative path inside the output directory"],
    "root_backslash": ["root_backslash", "root", "\\x", "the root must be a path relative to the target's package"],
    "define_env_conflict": ["define_env_conflict", "define", "env", "process.env.PUBLIC_A"],
    "define_equals": ["define_equals", "define", "A=B"],
    "entry_naming_absolute": ["entry_naming_absolute", "entry_naming", "/x/[name].[ext]"],
    "entry_naming_drive": ["entry_naming_drive", "entry_naming", "C:/x/[name].[ext]"],
    "entry_naming_drive_letter": ["entry_naming_drive_letter", "entry_naming", "C:[name].[ext]"],
    "entry_naming_file": ["entry_naming_file", "entry_naming", "directory mode"],
    "entry_naming_parent": ["entry_naming_parent", "entry_naming", "../[name].[ext]"],
    "env_mode_everything": ["env_mode_everything", "env_mode", "everything"],
    "env_mode_star": ["env_mode_star", "env_mode", "env_mode = \"inline\""],
    "env_name": ["env_name", "env", "1A", "ASCII letters, digits, _ and $, not starting with a digit"],
    "env_name_non_ascii": ["env_name_non_ascii", "env", "ÉTAT", "ASCII letters, digits, _ and $, not starting with a digit"],
    "loader_colon": ["loader_colon", "loader", ".t:x"],
    "loader_no_dot": ["loader_no_dot", "loader", "txt"],
    "splitting_css": ["splitting_css", "output_css", "the directory holds the CSS bundle"],
    "loader_value_dataurl": ["loader_value_dataurl", "loader", "dataurl", "bun.com/docs/bundler/esbuild"],
    "loader_value_binary": ["loader_value_binary", "loader", "binary", "bun.com/docs/bundler/esbuild"],
    "loader_value_base64": ["loader_value_base64", "loader", "base64", "bun.com/docs/bundler/esbuild"],
    "loader_value_copy": ["loader_value_copy", "loader", "copy", "bun.com/docs/bundler/esbuild"],
    "loader_value_empty": ["loader_value_empty", "loader", "empty", "bun.com/docs/bundler/esbuild"],
    "loader_value_sh": ["loader_value_sh", "loader", "sh", "bun.com/docs/bundler/loaders"],
    "both_entries": ["both_entries", "entry_point", "entry_points"],
    "css_entry_points": ["css_entry_points", "output_css", "the directory holds the CSS bundle"],
    "css_output_dir": ["css_output_dir", "output_css", "the directory holds the CSS bundle"],
    "entries_css": ["entries_css", "entry_points", _PKG + "main.css", _EXTENSIONS],
    "entries_empty": ["entries_empty", "entry_points", "//bun/tests/build/cases:no_files", "no file"],
    "entry_css": ["entry_css", "entry_point", _PKG + "main.css", _EXTENSIONS],
    # Bazel's own check of allow_single_file names the label of the two files (research B10, E55).
    "entry_two_files": ["//bun/tests/build/cases:two_files", "must produce a single file"],
    "file_root": ["file_root", "root", "directory mode"],
    "no_entry": ["no_entry", "entry_point", "entry_points"],
    "root_absolute": ["root_absolute", "root", "/x", "the root must be a path relative to the target's package"],
    "root_drive": ["root_drive", "root", "c:/x", "the root must be a path relative to the target's package"],
    "root_below": ["root_below", "root", _PKG + "x/sub", _PKG + "x/a.ts"],
    "root_outside": ["root_outside", "root", "../../../../.."],
    "root_sibling": ["root_sibling", "root", _PKG + "y", _PKG + "x/a.ts"],
    "web[x]": ["web[x]", "directory mode"],
}

# Name -> substrings of the analysis error for a directory a rule produced, named with a source
# extension, where FR-008 accepts no directory: an entry point, a test file, a preload or a source,
# also of a bun_library in deps (data is where it is accepted).
_DIRECTORY_FAILURES = {
    "binary_of_js_directory": ["entry_point must be exactly one file with one of the extensions", _PKG + "dir.js"],
    "binary_srcs_directory": ["binary_srcs_directory", "srcs", _PKG + "dir.js", "data"],
    "binary_deps_directory": ["binary_deps_directory", "deps", "//bun/tests/build/cases:lib_of_directory", _PKG + "dir.js", "data"],
    "test_srcs_directory": ["test_srcs_directory", "srcs", _PKG + "dir.test.ts", "data"],
    "test_preload_directory": ["test_preload_directory", "preload", _PKG + "dir.js", "data"],
    "test_deps_directory": ["test_deps_directory", "deps", "//bun/tests/build/cases:lib_of_directory", _PKG + "dir.js", "data"],
    "build_deps_directory": ["build_deps_directory", "deps", "//bun/tests/build/cases:lib_of_directory", _PKG + "dir.js", "data"],
    "build_entry_point_directory": ["build_entry_point_directory", "entry_point", _PKG + "dir.js", "an entry point must be a file"],
    "build_entry_points_directory": ["build_entry_points_directory", "entry_points", _PKG + "dir.js", "an entry point must be a file"],
}

# Name -> flags the build request holds (research R7, E59).
_REQUESTS = {
    "root_inside": ["--root=bun/tests"],
    "root_workspace": ["--root=."],

    # A ":" that does not follow a lone ASCII letter is no Windows drive (tasks.md T099).
    "entry_naming_digit_colon": ["--entry-naming=1:[name].[ext]"],
    "entry_naming_name_colon": ["--entry-naming=[name]:x"],

    # `disable` selects no name, so the define key does not collide with an env name (research R8).
    "define_env_disabled": [],
}

# Name -> (short paths of DefaultInfo.files, whether they are directories) (research R5).
_OUTPUTS = {
    "directory_mode": ([_PKG + "directory_mode"], True),
    "file_mode": ([_PKG + "file_mode.js"], False),
    "file_mode_css": ([_PKG + "file_mode_css.js", _PKG + "file_mode_css.css"], False),
    "splitting_file": ([_PKG + "splitting_file"], True),
}

_COMPILE_BASE = ["--compile", "--target=bun-linux-x64", "--compile-executable-path={executable_path}", "--outfile={outfile}"]
_COMPILE_ENTRY = _PKG + "main.ts"

def _compile_arguments(*flags):
    return _COMPILE_BASE + list(flags) + [_COMPILE_ENTRY]

# Name -> substrings of the analysis error of a bun_compile for linux_x64 (research R6, R7, R10).
_COMPILE_FAILURES = {
    "compile_deps_directory": ["compile_deps_directory", "deps", "//bun/tests/build/cases:lib_of_directory", _PKG + "dir.js", "data"],
    "compile_entry_css": ["entry_point", "main.css"],
    "compile_entry_two_files": ["entry_point", "one.ts", "two.ts"],
    "compile_entry_point_directory": ["compile_entry_point_directory", "entry_point", "exactly one file", _PKG + "dir.js"],
    "compile_loader_value_dataurl": ["loader", "dataurl", "bun.com/docs/bundler/esbuild"],
    "compile_loader_value_binary": ["loader", "binary", "bun.com/docs/bundler/esbuild"],
    "compile_loader_value_base64": ["loader", "base64", "bun.com/docs/bundler/esbuild"],
    "compile_loader_value_copy": ["loader", "copy", "bun.com/docs/bundler/esbuild"],
    "compile_loader_value_empty": ["loader", "empty", "bun.com/docs/bundler/esbuild"],
    "compile_loader_value_sh": ["loader", "sh", "bun.com/docs/bundler/loaders"],
    "compile_exec_argv_space": ["exec_argv", "--user-agent=My Bot"],
    "compile_exec_argv_empty": ["exec_argv"],
    "compile_asset_naming_absolute": ["asset_naming", "/x/[name].[ext]"],
    "compile_asset_naming_parent": ["asset_naming", "../[name].[ext]"],
}

# Name -> the request's exact arguments for linux_x64 (data-model.md "Passed as").
_COMPILE_ARGUMENTS = {
    "compile_base": _compile_arguments(),
    "compile_defaults": _compile_arguments(),
    "compile_minify": _compile_arguments("--minify"),
    "compile_minify_whitespace": _compile_arguments("--minify-whitespace"),
    "compile_minify_syntax": _compile_arguments("--minify-syntax"),
    "compile_minify_identifiers": _compile_arguments("--minify-identifiers"),
    "compile_sourcemap_none": _compile_arguments("--sourcemap=none"),
    "compile_sourcemap_inline": _compile_arguments("--sourcemap=inline"),
    "compile_sourcemap_linked": _compile_arguments("--sourcemap=linked"),
    "compile_sourcemap_external": _compile_arguments("--sourcemap=external"),
    "compile_define": _compile_arguments("--define=A=1", "--define=B=\"b\""),
    "compile_loader": _compile_arguments("--loader=.md:text"),
    "compile_asset_naming": _compile_arguments("--asset-naming=[name].[ext]"),
    "compile_asset_naming_colon": _compile_arguments("--asset-naming=1:[name].[ext]"),
    "compile_splitting": _compile_arguments("--splitting"),
    "compile_no_dotenv": _compile_arguments("--no-compile-autoload-dotenv"),
    "compile_no_bunfig": _compile_arguments("--no-compile-autoload-bunfig"),
    "compile_tsconfig": _compile_arguments("--compile-autoload-tsconfig"),
    "compile_package_json": _compile_arguments("--compile-autoload-package-json"),
    "compile_exec_argv": _compile_arguments("--compile-exec-argv=--smol --user-agent=MyBot"),
    "compile_jit_policy": _compile_arguments("--compile-jit-policy=8"),
}

_FIXTURES = "//bun/tests/build/fixtures/"

# The value of PUBLIC_A in bun/tests/build/fixtures/env/BUILD.bazel, as JSON.
_PUBLIC_A = json.encode("say \"hi\"\né")

# Target -> the request's exact arguments (data-model.md "Passed as"; flags sorted by key). Targets
# that differ only in the order of their `define`, `loader` or `env` entries share one list: their
# requests' `arguments` are equal, which is what the test compares (US2-7, FR-018); the requests
# also hold each target's label and outputs, which differ. The url pair differs in exactly one
# define (FR-018).
_ARGUMENTS = {
    "define/define_a": ["--outdir={outdir}", "--define=A=\"x\"", "--define=nested.flag=true", "bun/tests/build/fixtures/define/main.ts", "bun/tests/build/fixtures/define/other.ts"],
    "define/define_b": ["--outdir={outdir}", "--define=A=\"x\"", "--define=nested.flag=true", "bun/tests/build/fixtures/define/main.ts", "bun/tests/build/fixtures/define/other.ts"],
    "define/loader_a": ["--outdir={outdir}", "--loader=.cfg:json", "--loader=.data:text", "bun/tests/build/fixtures/define/main.ts", "bun/tests/build/fixtures/define/other.ts"],
    "define/loader_b": ["--outdir={outdir}", "--loader=.cfg:json", "--loader=.data:text", "bun/tests/build/fixtures/define/main.ts", "bun/tests/build/fixtures/define/other.ts"],
    "env/url_a": ["--outdir={outdir}", "--define=process.env.PUBLIC_A=" + _PUBLIC_A, "--define=process.env.PUBLIC_B=\"b\"", "--define=process.env.PUBLIC_UNUSED=\"u\"", "--define=process.env.PUBLIC_URL=\"https://a.example\"", "bun/tests/build/fixtures/env/main.ts"],
    "env/url_b": ["--outdir={outdir}", "--define=process.env.PUBLIC_A=" + _PUBLIC_A, "--define=process.env.PUBLIC_B=\"b\"", "--define=process.env.PUBLIC_UNUSED=\"u\"", "--define=process.env.PUBLIC_URL=\"https://b.example\"", "bun/tests/build/fixtures/env/main.ts"],
}

def _root_mirror_path_test_impl(ctx):
    env = unittest.begin(ctx)

    # The main repository: bounded by the workspace root (FR-016).
    asserts.equals(env, "bun/tests", root_mirror_path("", "bun/tests/build/cases", "../.."))
    asserts.equals(env, "", root_mirror_path("", "bun/tests/build/cases", "../../../.."))
    asserts.equals(env, None, root_mirror_path("", "bun/tests/build/cases", "../../../../.."))

    # An external repository: bounded by that repository's root, so that no output path holds its
    # canonical name (tasks.md T120).
    asserts.equals(env, "external/foo+/a/c", root_mirror_path("foo+", "a/b", "../c"))
    asserts.equals(env, "external/foo+", root_mirror_path("foo+", "pkg", ".."))
    asserts.equals(env, None, root_mirror_path("foo+", "pkg", "../.."))
    asserts.equals(env, None, root_mirror_path("foo+", "", ".."))
    return unittest.end(env)

root_mirror_path_test = unittest.make(_root_mirror_path_test_impl)

def _test_name(name, case):
    return "{}_{}_test".format(name, case.replace("[", "_").replace("]", "_").replace("/", "_"))

def build_test_suite(name):
    """The analysis tests of `bun_build`.

    Args:
        name: Name of the test suite and prefix of its tests.
    """
    tests = []
    for case, messages in _FAILURES.items():
        failure_test(name = _test_name(name, case), target_under_test = _CASES + case, messages = messages)
        tests.append(_test_name(name, case))
    for case, flags in _REQUESTS.items():
        request_test(name = _test_name(name, case), target_under_test = _CASES + case, flags = flags)
        tests.append(_test_name(name, case))
    for case, (files, directory) in _OUTPUTS.items():
        outputs_test(name = _test_name(name, case), target_under_test = _CASES + case, files = files, directory = directory)
        tests.append(_test_name(name, case))

    for case, arguments in _ARGUMENTS.items():
        package, target = case.split("/")
        arguments_test(name = _test_name(name, target), target_under_test = _FIXTURES + package + ":" + target, arguments = arguments)
        tests.append(_test_name(name, target))

    for case, messages in _COMPILE_FAILURES.items():
        compile_failure_test(name = _test_name(name, case), target_under_test = _CASES + case, messages = messages)
        tests.append(_test_name(name, case))
    for case, arguments in _COMPILE_ARGUMENTS.items():
        compile_arguments_test(name = _test_name(name, case), target_under_test = _CASES + case, arguments = arguments)
        tests.append(_test_name(name, case))

    # A platform outside the seven fails with the table's message although a toolchain is registered
    # for it; one without a toolchain fails with the missing-toolchain message (research R10).
    compile_no_stub_failure_test(
        name = _test_name(name, "compile_no_stub"),
        target_under_test = _CASES + "compile_base",
        messages = ["no_stub", "not one of the seven"],
    )
    compile_freebsd_failure_test(
        name = _test_name(name, "compile_freebsd_x64"),
        target_under_test = _CASES + "compile_base",
        messages = ["no toolchain of type", "//bun/toolchain:target_type", "freebsd_x64"],
    )
    tests.extend([_test_name(name, "compile_no_stub"), _test_name(name, "compile_freebsd_x64")])

    # The executable is the only output: <name>, or <name>.exe for Windows (FR-034).
    compile_outputs_linux_test(name = _test_name(name, "compile_outputs_linux"), target_under_test = _CASES + "compile_base", files = [_PKG + "compile_base"], directory = False)
    compile_outputs_windows_test(name = _test_name(name, "compile_outputs_windows"), target_under_test = _CASES + "compile_base", files = [_PKG + "compile_base.exe"], directory = False)
    tests.extend([_test_name(name, "compile_outputs_linux"), _test_name(name, "compile_outputs_windows")])

    for platform, (test_rule, target, executable, output) in _COMPILE_PLATFORMS.items():
        test_rule(
            name = _test_name(name, "compile_platform_" + platform),
            target_under_test = _CASES + "compile_base",
            target = target,
            executable_suffix = executable,
            output_suffix = "/" + _PKG + output,
        )
        tests.append(_test_name(name, "compile_platform_" + platform))

    # A bun_binary's entry_point of two files (a bundle and its map) is rejected as a directory is.
    failure_test(
        name = _test_name(name, "binary_of_sourcemap_files"),
        target_under_test = _CASES + "binary_of_sourcemap_files",
        messages = ["entry_point must be exactly one file with one of the extensions"],
    )
    tests.append(_test_name(name, "binary_of_sourcemap_files"))

    # bun_binary's entry_point check still rejects a directory (research R5).
    failure_test(
        name = _test_name(name, "binary_of_directory"),
        target_under_test = _CASES + "binary_of_directory",
        messages = ["entry_point must be exactly one file with one of the extensions"],
    )
    tests.append(_test_name(name, "binary_of_directory"))

    # Two hubs whose lockfiles lie in one package carry one bundle-esm, whose store root both name:
    # each tree and link once (tasks.md T110).
    two_hubs = "bun/tests/build/fixtures/two_hubs/node_modules/"
    two_hubs_layout = {
        "links": [
            two_hubs + ".bun/bundle-esm@1.0.0/node_modules/bundle-dep -> " + two_hubs + ".bun/bundle-dep@1.0.0/node_modules/bundle-dep",
            two_hubs + "bundle-esm -> " + two_hubs + ".bun/bundle-esm@1.0.0/node_modules/bundle-esm",
            "bun/tests/build/fixtures/two_hubs/sub/node_modules/bundle-esm -> " + two_hubs + ".bun/bundle-esm@1.0.0/node_modules/bundle-esm",
        ],
        "trees": [
            two_hubs + ".bun/bundle-dep@1.0.0/node_modules/bundle-dep",
            two_hubs + ".bun/bundle-esm@1.0.0/node_modules/bundle-esm",
        ],
    }
    layout_test(name = _test_name(name, "two_hubs_bundle"), target_under_test = "//bun/tests/build/fixtures/two_hubs:bundle", **two_hubs_layout)
    compile_layout_test(name = _test_name(name, "two_hubs_compile"), target_under_test = "//bun/tests/build/fixtures/two_hubs:compiled", **two_hubs_layout)
    tests.extend([_test_name(name, "two_hubs_bundle"), _test_name(name, "two_hubs_compile")])

    # A lockfile Bun installs hoisted (configVersion 0): its package b is laid out as Bun's isolated
    # install lays it out, under the lockfile's directory (LD-3; research R3).
    hoisted = "bun/tests/npm/fixtures/hoisted/node_modules/"
    hoisted_layout = {
        "absent": [hoisted + "b"],
        "links": [hoisted + "b -> " + hoisted + ".bun/b@1.0.0/node_modules/b"],
        "trees": [hoisted + ".bun/b@1.0.0/node_modules/b"],
    }
    layout_test(name = _test_name(name, "hoisted_bundle"), target_under_test = "//bun/tests/npm/fixtures/hoisted:bundle", **hoisted_layout)
    compile_layout_test(name = _test_name(name, "hoisted_compile"), target_under_test = "//bun/tests/npm/fixtures/hoisted:compile", **hoisted_layout)
    tests.extend([_test_name(name, "hoisted_bundle"), _test_name(name, "hoisted_compile")])

    # A produced directory named with a source extension is rejected where FR-008 accepts none.
    for case, messages in _DIRECTORY_FAILURES.items():
        failure_test(name = _test_name(name, case), target_under_test = _CASES + case, messages = messages)
        tests.append(_test_name(name, case))
    root_mirror_path_test(name = _test_name(name, "root_mirror_path"))
    tests.append(_test_name(name, "root_mirror_path"))
    native.test_suite(name = name, tests = [":" + t for t in tests])
