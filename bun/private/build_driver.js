// The driver of bun_build's one action (feature 008 research R2, R3, R5; data-model.md "The
// private directory S", "Bun's environment"). The execution platform's Bun runs it with the rule's
// --config= and --no-env-file, given the build request the rule wrote:
//
//   bun --config=<isolated_bunfig.toml> --no-env-file build_driver.js <name>.bun_build.json
//
// It copies every declared file as a regular file into a private directory S outside the
// execution root, at its workspace-relative ("mirror") path under S/root, lays out npm packages
// as the pinned Bun's isolated install does, checks the `extends` of the copied tsconfig.json and
// jsconfig.json files, runs `bun build` there with S/root as the working directory and its
// metafile at S/meta.json, checks what Bun read and wrote, and copies the declared outputs to the
// target's outputs. Every
// diagnostic is English and starts with the target's label; each check is an exported function
// that throws an Error whose message is the diagnostic.

import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, posix, relative, resolve, sep, win32 } from "node:path";

/** The line added to Bun's own diagnostics when it fails (contracts/public-api.md "Errors"). */
const PRIVATE_ROOT_NOTE =
  "bun build failed; Bun ran in a private copy of the declared files, so the paths it prints lie under that copy's root, which stands for the workspace root";

/** The target name of a request's label (`@@//pkg:name` -> `name`). */
function targetName(request) {
  return request.label.slice(request.label.lastIndexOf(":") + 1);
}

/**
 * The output directory Bun writes into, by mirror path: in file mode the package's output
 * directory `<bin dir>/<package>`, the bundle's path less `/<name>.js` (for a name holding "/" not
 * the bundle's parent, research R5, E64); in directory mode the declared directory itself.
 */
export function outputDirectory(request) {
  const first = request.outputs[0][0];
  if (request.mode !== "file") return first;
  const suffix = `/${targetName(request)}.js`;
  if (!first.endsWith(suffix)) throw new Error(`${request.label}: the request's bundle ${first} does not end in ${suffix}`);
  return first.slice(0, -suffix.length);
}

/** Bun's arguments after `build`: the request's, with the output placeholders replaced. */
export function bunArguments(request) {
  return request.arguments.map((argument) => {
    if (argument === "--outdir={outdir}") return `--outdir=${outputDirectory(request)}`;
    if (argument === "--outfile={outfile}") return `--outfile=${request.outputs[0][0]}`;
    if (argument === "--compile-executable-path={executable_path}") return `--compile-executable-path=${resolve(request.executable_path)}`;
    return argument;
  });
}

function copyFile(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}

/** Copies the files under `from` recursively as regular files, following links (research R3). */
function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    const source = join(from, name);
    if (statSync(source).isDirectory()) copyTree(source, join(to, name));
    else copyFile(source, join(to, name));
  }
}

/** A directory link `link` -> `target` (research R3): relative, or a junction on Windows. */
function directoryLink(link, target, platform) {
  mkdirSync(dirname(link), { recursive: true });
  if (platform === "win32") symlinkSync(target, link, "junction");
  else symlinkSync(relative(dirname(link), target), link, "dir");
}

/**
 * Lays out the request's files, produced directories, npm store entries and links under `root`.
 * Fails naming a checked-in source directory among the files, which the rules do not support and
 * Bazel passes as a file (feature 008 FR-008; research B17), and a link given two targets.
 */
export function layOut(request, root, platform) {
  for (const [mirror, path] of request.files) {
    if (statSync(path).isDirectory()) {
      throw new Error(
        `${mirror} is a checked-in source directory, which the rule does not support; pass its files with glob(["<dir>/**"])`,
      );
    }
    copyFile(path, join(root, mirror));
  }
  for (const [mirror, path] of request.trees) copyTree(path, join(root, mirror));
  // A link given twice is laid out once; one given two targets fails naming both (tasks.md T110).
  const linked = new Map();
  for (const [link, target] of request.links) {
    const to = join(root, target);
    const earlier = linked.get(link);
    if (earlier === to) continue;
    if (earlier !== undefined) throw new Error(`the npm layout links ${link} to both ${earlier} and ${to}`);
    linked.set(link, to);
    directoryLink(join(root, link), to, platform);
  }
}

/** The files under `dir`, by path relative to it with "/" separators, at every depth. */
function listFiles(dir) {
  const found = [];
  const visit = (path, prefix) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const child = join(path, entry.name);
      if (statSync(child).isDirectory()) visit(child, `${prefix}${entry.name}/`);
      else found.push(`${prefix}${entry.name}`);
    }
  };
  visit(dir, "");
  return found.sort();
}

/**
 * Fails naming each declared output Bun did not write where it was to write it (research R5):
 * a file in file and compile mode, the output directory in directory mode.
 */
export function checkOutputsWritten(request, root) {
  const missing = request.outputs
    .map(([mirror]) => mirror)
    .filter((mirror) => {
      const path = join(root, mirror);
      if (!existsSync(path)) return true;
      return request.mode === "directory" ? !statSync(path).isDirectory() : !statSync(path).isFile();
    });
  if (missing.length === 0) return;
  const css = request.mode === "file" ? `${outputDirectory(request)}/${targetName(request)}.css` : undefined;
  const lines = missing.map((mirror) =>
    mirror === css
      ? `${mirror}, which output_css = True declares; Bun writes it only for an entry point that imports CSS`
      : mirror,
  );
  throw new Error(`${request.label}: Bun did not write the declared output ${lines.join("; nor ")}`);
}

/**
 * In file mode, fails naming each file Bun wrote into the output directory, at any depth, beyond
 * the declared bundle, map and CSS bundle (research R5, E53, E64); the directory is listed with
 * the driver's own file-system calls. Outside file mode it checks nothing: other files Bun writes
 * are ignored (research B3).
 */
export function checkFileModeFiles(request, root) {
  if (request.mode !== "file") return;
  const outdir = outputDirectory(request);
  const dir = join(root, outdir);
  if (!existsSync(dir)) return;
  const declared = new Set(request.outputs.map(([mirror]) => mirror));
  const extra = listFiles(dir)
    .map((file) => `${outdir}/${file}`)
    .filter((mirror) => !declared.has(mirror));
  if (extra.length === 0) return;
  const css = `${outdir}/${targetName(request)}.css`;
  const reasons = [];
  if (extra.includes(css)) reasons.push(`set output_css = True to declare the CSS bundle ${css}`);
  if (extra.some((mirror) => mirror !== css)) {
    reasons.push("imports that make Bun write further files (assets, HTML, .node, .wasm, embedded databases) need directory mode (output_dir = True)");
  }
  throw new Error(`${request.label}: in file mode Bun wrote files the target does not declare: ${extra.join(", ")}; ${reasons.join("; ")}`);
}

/** The files Bun reads from an ancestor of its working directory (research R4, C-ANCESTOR). */
const ANCESTOR_FILES = ["node_modules", "package.json", "tsconfig.json", "jsconfig.json"];

/**
 * Fails naming the first path where an ancestor of `dir` holds `node_modules`, `package.json`,
 * `tsconfig.json` or `jsconfig.json`, which Bun would read for a build in `dir` (research R4, G1).
 */
export function checkAncestors(dir) {
  for (let parent = dirname(dir); ; parent = dirname(parent)) {
    for (const name of ANCESTOR_FILES) {
      const path = join(parent, name);
      if (existsSync(path)) {
        throw new Error(
          `the private directory ${dir} lies below ${path}, which Bun would read for the build; ` +
            "give the action a temporary directory (TMPDIR, or TMP and TEMP on Windows) without such an ancestor",
        );
      }
    }
    if (dirname(parent) === parent) return;
  }
}

/** The forms an absolute path takes in an output: with "/", and on Windows with single and doubled "\\". */
function pathForms(path, platform) {
  const slashed = path.replaceAll("\\", "/");
  if (platform !== "win32") return [slashed];
  const native = slashed.replaceAll("/", "\\");
  return [slashed, native, native.replaceAll("\\", "\\\\")];
}

/**
 * Fails naming the first of `files` whose bytes hold one of `paths`, the private directory's
 * absolute paths, in "/" form and, for `win32`, with single and doubled "\\" (research R9, LD-1).
 */
export function checkAbsolutePaths(label, files, paths, platform) {
  const forms = [...new Set(paths.flatMap((path) => pathForms(path, platform)))].map((form) => Buffer.from(form));
  for (const file of files) {
    const bytes = readFileSync(file);
    const found = forms.find((form) => bytes.includes(form));
    if (found === undefined) continue;
    let shown = file;
    for (const path of paths) {
      const root = join(path, "root") + sep;
      if (file.startsWith(root)) shown = file.slice(root.length).split(sep).join("/");
    }
    throw new Error(
      `${label}: the output ${shown} holds ${found.toString()}, the absolute path of the private directory Bun ran in, ` +
        "as __filename, __dirname or an embedded source path writes it; such an output would depend on the machine that built it (LD-1)",
    );
  }
}

/** The metafile Bun writes, in `S` beside `S/root`, so never an output (research G4). */
function metafilePath(S) {
  return join(S, "meta.json");
}

/** The path functions of `platform`: `path.win32` for `win32`, `path.posix` otherwise. */
function pathOf(platform) {
  return platform === "win32" ? win32 : posix;
}

/** Whether `file`, an absolute path, lies outside `root`: the relative path leaves it or is absolute (another drive). */
function outsideRoot(path, root, file) {
  const rel = path.relative(root, file);
  return rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
}

/**
 * Fails naming the target and every file Bun read from outside `root`, its working directory: each
 * `inputs` key of Bun's metafile `metafile` is resolved against `root` and is outside it when the
 * relative path from `root` leaves it or is absolute (another drive on `win32`). The pinned Bun
 * writes each key relative to its working directory, with "/" separators and ".." segments for a
 * file outside it (research G4, E71, C-METAFILE); a key such as `node:path`, a polyfill Bun bundles
 * for target browser, resolves inside `root` (E72). A missing metafile, or one without an `inputs`
 * object, fails as well, so that a change in Bun's form fails the build instead of passing it.
 */
export function checkInputs(label, metafile, root, platform) {
  const path = pathOf(platform);
  const unreadable = (why) =>
    new Error(
      `${label}: ${why}; the rule reads the metafile's "inputs" object to check that Bun read only the declared files`,
    );
  if (!existsSync(metafile)) throw unreadable(`Bun exited with status 0 but wrote no metafile at ${metafile}`);
  let meta;
  try {
    meta = JSON.parse(readFileSync(metafile, "utf8"));
  } catch (error) {
    throw unreadable(`Bun's metafile ${metafile} is not JSON (${error.message})`);
  }
  const inputs = meta === null || typeof meta !== "object" ? undefined : meta.inputs;
  if (inputs === null || typeof inputs !== "object" || Array.isArray(inputs)) {
    throw unreadable(`Bun's metafile ${metafile} has no "inputs" object`);
  }
  const outside = [];
  for (const key of Object.keys(inputs)) {
    const file = path.resolve(root, key);
    if (outsideRoot(path, root, file)) outside.push(file);
  }
  if (outside.length === 0) return;
  throw new Error(
    `${label}: Bun read files outside its private copy of the declared files: ${outside.join(", ")}. ` +
      "A declared file names each by absolute path (an import, a tsconfig.json paths entry, a package.json field such as main, a CSS @import), " +
      "so it is not an input of the action; declare it and name it by a relative path or a package name",
  );
}

/**
 * The configuration files whose `extends` Bun follows (research E73), by name in lower case: the
 * pinned Bun looks a name up without regard to case (research E79), so the scan matches any case.
 */
const CONFIG_NAMES = ["tsconfig.json", "jsconfig.json"];

/**
 * The tsconfig.json and jsconfig.json files under `root`, at any depth, not through links: the
 * pinned Bun's `readdir` reports a directory link as a link, not a directory, on every OS, a Windows
 * junction included (research E75), so a link to an ancestor does not loop and a file is found by
 * its own path only.
 */
function configFiles(root) {
  const found = [];
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const child = join(dir, entry.name);
      if (entry.isDirectory()) visit(child);
      else if (entry.isFile() && CONFIG_NAMES.includes(entry.name.toLowerCase())) found.push(child);
    }
  };
  visit(root);
  return found.sort();
}

/** The file `Bun.resolveSync` resolves `specifier` to from `dir` (bun.com/docs/runtime/utils), or undefined. */
function resolveModule(specifier, dir) {
  try {
    return Bun.resolveSync(specifier, dir);
  } catch {
    return undefined;
  }
}

/**
 * The files an `extends` value of a configuration file in `dir` can name, as absolute paths: the
 * value resolved against `dir` as a path, as the pinned Bun reads a string value whatever its form
 * (research E73), and the same with `.json` appended when it does not end in `.json`, as
 * TypeScript tries (research TS1); for a value that is neither relative (`./`, `../`) nor
 * absolute, also the module `resolve(value, dir)` finds, TypeScript's Node.js-style resolution of a
 * package (TS1), when it finds one.
 */
export function extendsTargets(dir, value, platform, resolve = resolveModule) {
  const path = pathOf(platform);
  const joined = path.resolve(dir, value);
  const targets = [joined];
  if (!joined.endsWith(".json")) targets.push(`${joined}.json`);
  const slashed = platform === "win32" ? value.replaceAll("\\", "/") : value;
  const relative = slashed === "." || slashed === ".." || slashed.startsWith("./") || slashed.startsWith("../");
  if (!relative && !path.isAbsolute(value)) {
    const found = resolve(value, dir);
    if (typeof found === "string" && path.isAbsolute(found)) targets.push(path.resolve(found));
  }
  return [...new Set(targets)];
}

/** The characters a JavaScript string's \ escape makes into themselves, for the escapes with a letter. */
const LETTER_ESCAPES = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" };

/** The line terminators after which a \ continues a JavaScript string on the next line. */
const LINE_TERMINATORS = ["\n", "\r", String.fromCharCode(0x2028), String.fromCharCode(0x2029)];

/**
 * The escape that starts with the \ at `text[at]`, decoded as a JavaScript string literal decodes it,
 * by hand: `\xHH`, `\uHHHH`, `\u{H…}`, `\0` and legacy octal escapes, `\b \f \n \r \t \v`, a line
 * continuation as nothing, and any other character as itself, also after a malformed escape
 * (research E84). Returns the decoded text and the index after the escape.
 */
function decodeEscape(text, at) {
  const c = text[at + 1];
  if (c === undefined) return ["", at + 1];
  if (c === "x") {
    const hex = text.slice(at + 2, at + 4);
    if (/^[0-9a-fA-F]{2}$/.test(hex)) return [String.fromCharCode(Number.parseInt(hex, 16)), at + 4];
    return ["x", at + 2];
  }
  if (c === "u") {
    if (text[at + 2] === "{") {
      const close = text.indexOf("}", at + 3);
      const hex = close === -1 ? "" : text.slice(at + 3, close);
      const code = /^[0-9a-fA-F]+$/.test(hex) ? Number.parseInt(hex, 16) : Number.NaN;
      if (code <= 0x10ffff) return [String.fromCodePoint(code), close + 1];
      return ["u", at + 2];
    }
    const hex = text.slice(at + 2, at + 6);
    if (/^[0-9a-fA-F]{4}$/.test(hex)) return [String.fromCharCode(Number.parseInt(hex, 16)), at + 6];
    return ["u", at + 2];
  }
  const octal = /^(?:[0-3][0-7]{0,2}|[4-7][0-7]?)/.exec(text.slice(at + 1, at + 4));
  if (octal) return [String.fromCharCode(Number.parseInt(octal[0], 8)), at + 1 + octal[0].length];
  if (c === "\r" && text[at + 2] === "\n") return ["", at + 3];
  if (LINE_TERMINATORS.includes(c)) return ["", at + 2];
  return [LETTER_ESCAPES[c] ?? c, at + 2];
}

/**
 * The tokens of the JSONC text `text`, for the scan of its top-level keys (research E78, E79, E84):
 * a string in double or single quotes, its escapes decoded as a JavaScript string's
 * (`decodeEscape`); a bare word, a run of characters that are no space, quote, comma, colon or
 * bracket; and the punctuation `{ } [ ] , :`. A string or bare word written with a backslash is
 * marked `escaped`. Line and block comments and anything else are skipped.
 */
function jsoncTokens(text) {
  const tokens = [];
  const bare = /[^\s"',:[\]{}/]/;
  for (let i = 0; i < text.length; ) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/") {
      // A line comment ends at any ECMAScript line terminator, as the pinned Bun ends it (E86).
      let end = i + 2;
      while (end < text.length && !LINE_TERMINATORS.includes(text[end])) end += 1;
      i = end;
    } else if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 2;
    } else if (c === '"' || c === "'") {
      let value = "";
      let escaped = false;
      let j = i + 1;
      while (j < text.length && text[j] !== c) {
        if (text[j] !== "\\") {
          value += text[j];
          j += 1;
        } else {
          escaped = true;
          const [decoded, next] = decodeEscape(text, j);
          value += decoded;
          j = next;
        }
      }
      tokens.push({ type: "string", value, escaped });
      i = j + 1;
    } else if ("{}[],:".includes(c)) {
      tokens.push({ type: c });
      i += 1;
    } else if (bare.test(c)) {
      let j = i;
      while (j < text.length && bare.test(text[j])) j += 1;
      tokens.push({ type: "bare", value: text.slice(i, j), escaped: text.slice(i, j).includes("\\") });
      i = j;
    } else {
      i += 1;
    }
  }
  return tokens;
}

/**
 * The entries of the top-level object of the JSONC text `text`, in order, each its key, decoded,
 * and the strings of its value: the value itself when it is a string, the strings directly in it
 * when it is an array, none otherwise (research E78, E79). A key counts in double or single quotes,
 * which the pinned Bun accepts, and bare, which it rejects, so that the scan finds every key Bun could
 * read; a key of a nested object, a comment or a string value naming a key does not count. An entry
 * whose key was written with a backslash is marked `escaped` (research E84). Empty when the text
 * does not start with an object.
 */
export function topLevelEntries(text) {
  const tokens = jsoncTokens(text);
  const entries = [];
  if (tokens[0]?.type !== "{") return entries;
  let depth = 0;
  let expectKey = false;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (depth === 1 && expectKey && (token.type === "string" || token.type === "bare")) {
      expectKey = false;
      const strings = [];
      if (tokens[i + 1]?.type === ":") {
        const value = tokens[i + 2];
        if (value?.type === "string") strings.push(value.value);
        if (value?.type === "[") {
          let nested = 0;
          for (let k = i + 3; k < tokens.length; k += 1) {
            const element = tokens[k];
            if (element.type === "{" || element.type === "[") nested += 1;
            else if ((element.type === "}" || element.type === "]") && nested-- === 0) break;
            else if (nested === 0 && element.type === "string") strings.push(element.value);
          }
        }
      }
      entries.push({ key: token.value, strings, escaped: token.escaped === true });
    } else if (token.type === "{" || token.type === "[") {
      depth += 1;
      if (depth === 1) expectKey = true;
    } else if (token.type === "}" || token.type === "]") {
      depth -= 1;
    } else if (token.type === "," && depth === 1) {
      expectKey = true;
    }
  }
  return entries;
}

/** `Bun.JSONC.parse` (research S16), which reads a configuration file as the pinned Bun does (E86). */
function jsoncParse(text) {
  return Bun.JSONC.parse(text);
}

/** The strings of an `extends` value: the value when a string, the strings directly in it when an array. */
function extendsStrings(value) {
  if (typeof value === "string") return [value];
  return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
}

/**
 * How the scan's reading of a configuration file differs from `parsed`, the object
 * `Bun.JSONC.parse` read from it, or undefined: their top-level keys, the scan's taken once each, and
 * their last `extends` values must be the same (research E86; tasks.md T122).
 */
function readingDifference(entries, parsed) {
  const scannedKeys = [...new Set(entries.map((entry) => entry.key))].sort();
  const parsedKeys = Object.keys(parsed).sort();
  if (JSON.stringify(scannedKeys) !== JSON.stringify(parsedKeys)) {
    return `its scan finds the top-level keys ${JSON.stringify(scannedKeys)}, Bun.JSONC.parse ${JSON.stringify(parsedKeys)}`;
  }
  const last = entries.filter((entry) => entry.key === "extends").at(-1);
  const scannedValue = last ? last.strings : [];
  const parsedValue = extendsStrings(parsed.extends);
  if (JSON.stringify(scannedValue) !== JSON.stringify(parsedValue)) {
    return `its scan reads the "extends" value ${JSON.stringify(scannedValue)}, Bun.JSONC.parse ${JSON.stringify(parsedValue)}`;
  }
  return undefined;
}

/**
 * Before Bun runs, fails naming the target and, for each, the configuration file (relative to
 * `root`) and its `extends` value, when a value of the `extends` of a tsconfig.json or jsconfig.json
 * under `root`, or of a file such a chain extends inside `root`, names a file outside `root`,
 * whether or not it exists: Bun reads an extended file without listing it among its metafile's
 * inputs (research E71, E73). `extends` is a string or, since TypeScript 5.0, an array of strings
 * (research TS1, TS2). The values checked are a superset of those the pinned Bun could read, so that
 * a difference between its reading and the driver's can only fail a build (research E78, E79): the
 * `extends` of `Bun.JSONC.parse`'s result, as Bun reads these files as JSONC (research S8, S16),
 * and the value of every top-level `extends` key `topLevelEntries` finds, in either quotes or bare,
 * also when `Bun.JSONC.parse` rejects the file. A chain is followed through files inside `root`,
 * each once. A file with more than one top-level `extends` key fails as well, before the files
 * outside are named: the pinned Bun applies the first and `Bun.JSONC.parse` keeps the last, so
 * which file it extends is ambiguous (research E78). Where `Bun.JSONC.parse` (`parse`, replaced in
 * tests) reads a file, the scan's top-level keys and last `extends` value must be its own, or the
 * build fails naming the file, so that a difference between the two readers can only fail a build
 * (research E86).
 */
export function checkConfigs(label, root, platform, resolve = resolveModule, parse = jsoncParse) {
  const path = pathOf(platform);
  const pending = configFiles(root);
  const seen = new Set();
  const outside = [];
  const ambiguous = [];
  const differences = [];
  while (pending.length > 0) {
    const config = pending.shift();
    if (seen.has(config)) continue;
    seen.add(config);
    const name = path.relative(root, config).split(path.sep).join("/");
    const text = readFileSync(config, "utf8");
    let parsed;
    try {
      parsed = parse(text);
    } catch {
      parsed = undefined;
    }
    const entries = topLevelEntries(text);
    // Where Bun.JSONC.parse reads the file, the scan must read it alike, or the build fails, so that a
    // difference between the two readers can only fail a build (research E86; tasks.md T122).
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const difference = readingDifference(entries, parsed);
      if (difference !== undefined) differences.push(`the rule reads ${name} differently from Bun: ${difference}`);
    }
    // A key written with a backslash may be "extends" as some reader decodes it, so it counts as one
    // and its value is checked (research E84; tasks.md T119).
    const scanned = entries.filter((entry) => entry.key === "extends" || entry.escaped);
    if (scanned.length > 1) {
      const note = scanned.some((entry) => entry.escaped) ? " (a key written with a backslash escape counts as one)" : "";
      ambiguous.push(`${name} holds ${scanned.length} top-level "extends" keys${note}`);
    }
    const value = parsed !== null && typeof parsed === "object" ? parsed.extends : undefined;
    const parsedValues = extendsStrings(value);
    const values = [...new Set([...parsedValues, ...scanned.flatMap((entry) => entry.strings)])];
    for (const v of values) {
      const targets = extendsTargets(path.dirname(config), v, platform, resolve);
      const escaped = targets.find((target) => outsideRoot(path, root, target));
      if (escaped !== undefined) {
        outside.push(`${name} extends ${JSON.stringify(v)}, which names ${escaped}`);
        continue;
      }
      for (const target of targets) {
        if (existsSync(target) && statSync(target).isFile()) pending.push(target);
      }
    }
  }
  if (ambiguous.length > 0) {
    throw new Error(
      `${label}: ${ambiguous.join("; ")}; the pinned Bun applies the first and a JSON parser the last, ` +
        'so which file a configuration file extends is ambiguous; keep one "extends"',
    );
  }
  if (differences.length > 0) {
    throw new Error(
      `${label}: ${differences.join("; ")}. The rule's scan of a configuration file and Bun.JSONC.parse, ` +
        "which reads it as the pinned Bun does, must read the same keys and extends value",
    );
  }
  if (outside.length === 0) return;
  throw new Error(
    `${label}: a configuration file extends a file outside the private copy of the declared files: ${outside.join("; ")}. ` +
      "Bun reads an extended file without listing it among the files it read, so it is not an input of the action; " +
      "declare it and name it by a relative path",
  );
}

/** Fails naming `cacheDir` when it holds anything: `bun build` is not to install (research R14). */
export function checkCache(label, cacheDir) {
  if (readdirSync(cacheDir).length === 0) return;
  throw new Error(`${label}: Bun wrote to its install cache ${cacheDir}; bun build must not install packages`);
}

// CreateProcessW limits a command line to 32,767 characters, including the terminating null
// (research R13, W1).
const MAX_COMMAND_LINE = 32767;

/**
 * The least and the most length, in UTF-16 code units with the terminating null, that the Windows
 * command line built from `args` can have, whatever quoting the library that spawns Bun applies:
 * the least with no argument quoted, the most with every argument quoted and each double quote and
 * backslash escaped. No quoting rule is relied on, none being documented (research R13; tasks.md
 * T123).
 */
export function commandLineBounds(args) {
  const least = args.join(" ").length + 1;
  const escapes = (arg) => arg.match(/["\\]/g)?.length ?? 0;
  const most = args.reduce((sum, arg) => sum + arg.length + 2 + escapes(arg), 0) + Math.max(args.length - 1, 0) + 1;
  return { least, most };
}

/**
 * On a Windows execution platform, fails before Bun runs, naming the length and the limit, when
 * even the least length of Bun's command line is over 32,767 characters; otherwise returns
 * `"within"` when the most length is within the limit and `"unknown"` when quoting decides, where
 * Bun runs and a failure names the limit as a possible cause (`runBun`), so that a command line
 * within the limit always reaches Bun (US5-3). On every other platform it returns `"within"`.
 */
export function checkCommandLine(label, args, platform) {
  if (platform !== "win32") return "within";
  const { least, most } = commandLineBounds(args);
  if (least > MAX_COMMAND_LINE) {
    throw new Error(
      `${label}: Bun's command line is at least ${least} characters long, over Windows' limit of 32,767 characters ` +
        "(CreateProcessW, the terminating null included); shorten the target's define, env or loader values",
    );
  }
  return most <= MAX_COMMAND_LINE ? "within" : "unknown";
}

/** Bun's environment: exactly data-model.md's table, nothing of the action's but SYSTEMROOT on Windows. */
function bunEnvironment(S, platform) {
  const tmp = join(S, "tmp");
  const env = {
    TMPDIR: tmp,
    TMP: tmp,
    TEMP: tmp,
    BUN_INSTALL_CACHE_DIR: join(S, "cache"),
    BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0",
  };
  if (platform === "win32" && process.env.SYSTEMROOT !== undefined) env.SYSTEMROOT = process.env.SYSTEMROOT;
  return env;
}

/**
 * Runs `bun --config=<config> --no-env-file build <arguments> --metafile=<S>/meta.json` with
 * working directory `S/root`, in an `S` its caller has laid out, with Bun's stdout and stderr
 * captured. On a non-zero exit it
 * throws an Error holding Bun's captured output and the line that `S/root` stands for the
 * workspace root; otherwise it returns the captured output, which the driver writes after the
 * checks that follow. As soon as Bun exits, whatever its status, it checks that Bun's install
 * cache `S/cache` stayed empty; that error comes first in the message it throws. On a Windows
 * execution platform, when quoting decides whether Bun's command line fits (`checkCommandLine`),
 * a failure, Bun's own or `spawn` throwing, also names the limit as a possible cause: bun.com
 * documents `Bun.spawnSync`'s result, `exitCode` and `success`, but not how a process that does
 * not start shows, so both are covered (research R13, S19; tasks.md T123).
 */
export function runBun(request, S, platform, spawn = Bun.spawnSync) {
  const command = [
    process.execPath,
    `--config=${resolve(request.config)}`,
    "--no-env-file",
    "build",
    ...bunArguments(request),
    `--metafile=${metafilePath(S)}`,
  ];
  const fit = checkCommandLine(request.label, command, platform);
  let limitNote = "";
  if (fit === "unknown") {
    const { least, most } = commandLineBounds(command);
    limitNote =
      `${request.label}: Bun's command line is ${least} to ${most} characters long as Windows quotes its arguments, ` +
      "and Windows' limit is 32,767 characters (CreateProcessW, the terminating null included); the limit may be why Bun failed";
  }
  let result;
  try {
    result = spawn(command, {
      cwd: join(S, "root"),
      env: bunEnvironment(S, platform),
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    });
  } catch (error) {
    if (limitNote) throw new Error(`${limitNote}: ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }
  const output = { stdout: result.stdout.toString(), stderr: result.stderr.toString() };
  let cacheError = "";
  try {
    checkCache(request.label, join(S, "cache"));
  } catch (error) {
    cacheError = `${error.message}\n`;
  }
  if (result.exitCode !== 0) {
    throw new Error(`${cacheError}${output.stdout}${output.stderr}${request.label}: ${PRIVATE_ROOT_NOTE}${limitNote ? `\n${limitNote}` : ""}`);
  }
  if (cacheError) throw new Error(`${cacheError}${output.stdout}${output.stderr}`.trimEnd());
  return output;
}

/** The files of the declared outputs under `root`: every file of the directory in directory mode. */
function outputFiles(request, root) {
  return request.outputs.flatMap(([mirror]) =>
    request.mode === "directory" ? listFiles(join(root, mirror)).map((file) => join(root, mirror, file)) : [join(root, mirror)],
  );
}

/** Copies the declared outputs, and nothing else, from `S/root` to the target's outputs. */
function copyOutputs(request, root) {
  for (const [mirror, path] of request.outputs) {
    if (request.mode === "directory") copyTree(join(root, mirror), path);
    else copyFile(join(root, mirror), path);
  }
}

/**
 * Completes compile mode (research R10): fails for an executable Bun did not write or one that
 * holds the private directory's absolute path (`paths`, by default `S`), then copies the executable
 * alone to the declared output, with its mode, ignoring any other file Bun wrote (research B3).
 */
export function finishCompile(request, S, platform, paths = [S]) {
  const root = join(S, "root");
  checkOutputsWritten(request, root);
  const [[mirror, path]] = request.outputs;
  checkAbsolutePaths(request.label, [join(root, mirror)], paths, platform);
  copyFile(join(root, mirror), path);
  chmodSync(path, statSync(join(root, mirror)).mode);
}

function writeOutput(output) {
  if (output.stdout) process.stdout.write(output.stdout);
  if (output.stderr) process.stderr.write(output.stderr);
}

/**
 * Runs one build request: lays out S, checks the `extends` of its configuration files, runs Bun,
 * checks what Bun read (its metafile's inputs) and then the outputs, and copies them; removes S.
 */
export function main(requestPath, platform = process.platform) {
  const request = JSON.parse(readFileSync(requestPath, "utf8"));
  // Canonical, so that /var -> /private/var or an 8.3 short name does not make Bun's working
  // directory and S's paths disagree (research R3). The operating system's realpath, since on
  // Windows only it expands an 8.3 short name (`RUNNER~1`) as Bun does when it follows a junction
  // (research E70).
  const created = mkdtempSync(join(tmpdir(), "rules_bun_build-"));
  const S = realpathSync.native(created);
  try {
    try {
      checkAncestors(S);
    } catch (error) {
      throw new Error(`${request.label}: ${error.message}`);
    }
    for (const dir of ["tmp", "cache", "root"]) mkdirSync(join(S, dir));
    const root = join(S, "root");
    try {
      layOut(request, root, platform);
    } catch (error) {
      throw new Error(`${request.label}: ${error.message}`);
    }
    checkConfigs(request.label, root, platform);
    const output = runBun(request, S, platform);
    if (request.mode === "compile") {
      try {
        checkInputs(request.label, metafilePath(S), root, platform);
        finishCompile(request, S, platform, [...new Set([S, created])]);
      } catch (error) {
        writeOutput(output);
        throw error;
      }
      writeOutput(output);
      return;
    }
    try {
      checkInputs(request.label, metafilePath(S), root, platform);
      checkOutputsWritten(request, root);
      checkFileModeFiles(request, root);
      checkAbsolutePaths(request.label, outputFiles(request, root), [...new Set([S, created])], platform);
    } catch (error) {
      writeOutput(output);
      throw error;
    }
    copyOutputs(request, root);
    writeOutput(output);
  } finally {
    rmSync(S, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  try {
    main(process.argv[2]);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
}
