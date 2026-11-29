// The SHA-256 of a file as lowercase hex, read as a stream, which compile:oracle_test compares
// for each executable instead of the executable itself (plan.md's disk budget; research R15). As a
// program, run by the execution platform's Bun in a build action as check_integrity.js is:
//
//   bun sha256.js <file> <digest file>
//
// it writes the digest and a newline.

/** The SHA-256 of the file at `path`, as lowercase hex. */
export async function sha256(path) {
  const hasher = new Bun.CryptoHasher("sha256");
  for await (const chunk of Bun.file(path).stream()) hasher.update(chunk);
  return hasher.digest("hex");
}

if (import.meta.main) {
  const [file, out] = process.argv.slice(2);
  await Bun.write(out, `${await sha256(file)}\n`);
}
