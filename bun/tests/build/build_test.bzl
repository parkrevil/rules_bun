"""Analysis tests of `bun_build` and `bun_compile` (feature 008; research B14, B16, B27).

The targets under test are `manual` targets of `//bun/tests/build/cases`. Failure cases check the
analysis error's text; request cases read the build request the rule writes (the `FileWrite`
action of `<name>.bun_build.json`, whose `content` holds it, research B16); output cases check
`DefaultInfo.files`. Expected flags are written from data-model.md's "Passed as" column, never read
from `build.bzl`.
"""

load("@bazel_skylib//lib:unittest.bzl", "analysistest", "asserts")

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

_EXTENSIONS = ".ts .tsx .mts .cts .js .jsx .mjs .cjs"
_PKG = "bun/tests/build/cases/"

# Name -> substrings of the analysis error (contracts/public-api.md "Errors"; research R5, R7).
_FAILURES = {
    "both_entries": ["both_entries", "entry_point", "entry_points"],
    "css_entry_points": ["css_entry_points", "output_css", "the directory holds the CSS bundle"],
    "css_output_dir": ["css_output_dir", "output_css", "the directory holds the CSS bundle"],
    "entries_css": ["entries_css", "entry_points", _PKG + "main.css", _EXTENSIONS],
    "entry_css": ["entry_css", "entry_point", _PKG + "main.css", _EXTENSIONS],
    # Bazel's own check of allow_single_file names the label of the two files (research B10, E55).
    "entry_two_files": ["//bun/tests/build/cases:two_files", "must produce a single file"],
    "file_root": ["file_root", "root", "directory mode"],
    "no_entry": ["no_entry", "entry_point", "entry_points"],
    "root_absolute": ["root_absolute", "root", "/x"],
    "root_below": ["root_below", "root", _PKG + "x/sub", _PKG + "x/a.ts"],
    "root_outside": ["root_outside", "root", "../../../../.."],
    "root_sibling": ["root_sibling", "root", _PKG + "y", _PKG + "x/a.ts"],
    "web[x]": ["web[x]", "directory mode"],
}

# Name -> flags the build request holds (research R7, E59).
_REQUESTS = {
    "root_inside": ["--root=bun/tests"],
    "root_workspace": ["--root=."],
}

# Name -> (short paths of DefaultInfo.files, whether they are directories) (research R5).
_OUTPUTS = {
    "directory_mode": ([_PKG + "directory_mode"], True),
    "file_mode": ([_PKG + "file_mode.js"], False),
    "file_mode_css": ([_PKG + "file_mode_css.js", _PKG + "file_mode_css.css"], False),
}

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

    # bun_binary's entry_point check still rejects a directory (research R5).
    failure_test(
        name = _test_name(name, "binary_of_directory"),
        target_under_test = _CASES + "binary_of_directory",
        messages = ["entry_point must be exactly one file with one of the extensions"],
    )
    tests.append(_test_name(name, "binary_of_directory"))
    native.test_suite(name = name, tests = [":" + t for t in tests])
