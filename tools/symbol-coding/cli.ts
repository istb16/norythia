import { runGenerate } from "./generate.ts";

// Usage:
//   node tools/symbol-coding/cli.ts                    (npm run gen:symbol-coding)
//   node tools/symbol-coding/cli.ts --check            (npm run gen:symbol-coding -- --check)
//   node tools/symbol-coding/cli.ts --preview <file>   (npm run gen:symbol-coding -- --preview <file>)
// Every run checks the pre-registration lock (#13) before it computes
// anything. A hard stop (H1–H5) exits non-zero, names its id and writes
// nothing. With --check, the run recomputes and compares with the committed
// files instead of writing. With --preview, the run draws the glyphs with the
// first salt not rejected in glyph-review.json, writes the review sheet to
// <file> (outside the repository), prints every computed value and writes
// nothing else.
const args = process.argv.slice(2);
const check = args.includes("--check");
const at = args.indexOf("--preview");
const preview = at >= 0 ? args[at + 1] : undefined;
const known = new Set(["--check", "--preview", ...(preview === undefined ? [] : [preview])]);
if ((at >= 0 && (preview === undefined || preview.startsWith("--"))) || (check && at >= 0) || args.some((a) => !known.has(a))) {
  console.error("usage: node tools/symbol-coding/cli.ts [--check | --preview <file outside the repository>]");
  process.exit(2);
}
process.exitCode = runGenerate({ check, ...(preview === undefined ? {} : { preview }) });
