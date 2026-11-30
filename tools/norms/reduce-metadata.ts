import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Column reduction of the calibration sample's `metadata.tsv` (mars-irt
 * `03_Calibration/data/metadata.tsv`, commit 04eecda). Only the three columns
 * the norms generator needs are kept; free-text, gender, ethnicity, race and
 * screen columns never enter the repository. See ds-004/NOTICE.md.
 *
 * Usage: node tools/norms/reduce-metadata.ts <path to metadata.tsv>
 */
export const OUTPUT_FILE = new URL(
  "../../docs/reference/datasets/ds-004/metadata-reduced.tsv",
  import.meta.url,
);

/** Header of the upstream file, in order. Anything else is rejected. */
export const SOURCE_COLUMNS = [
  "subject",
  "screen_resolution",
  "total_time",
  "image_load",
  "age",
  "gender-categorical",
  "gender-free-response",
  "ethnicity",
  "race",
  "education",
  "free-response",
] as const;

export const KEPT_COLUMNS = ["subject", "age", "education"] as const;

/** Every `education` value the upstream file uses. */
export const EDUCATION_VALUES = [
  "Less than high school",
  "High school",
  "Some college",
  "Associate degree",
  "Bachelor degree",
  "Master degree or higher",
  "Rather not say",
] as const;

/** Random 24-character study codes (not Prolific IDs, which are hexadecimal). */
const SUBJECT_PATTERN = /^[0-9a-z]{24}$/;
/** Age is a whole number of years or left empty by the respondent. */
const AGE_PATTERN = /^(?:[0-9]{1,3})?$/;

/** Reduces the TSV text to `subject`, `age` and `education` (LF, trailing newline). */
export function reduceMetadataText(text: string): string {
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === "") lines.pop();
  const [headerLine, ...rows] = lines;
  const header = (headerLine ?? "").split("\t");
  if (header.join("\t") !== SOURCE_COLUMNS.join("\t")) {
    throw new Error(`unexpected metadata header: ${header.join(", ")}`);
  }
  const index = KEPT_COLUMNS.map((c) => SOURCE_COLUMNS.indexOf(c));
  const education = new Set<string>(EDUCATION_VALUES);
  const seen = new Set<string>();
  const out = [KEPT_COLUMNS.join("\t")];
  rows.forEach((line, i) => {
    const fields = line.split("\t");
    if (fields.length !== SOURCE_COLUMNS.length) {
      throw new Error(`row ${i + 2}: expected ${SOURCE_COLUMNS.length} fields, got ${fields.length}`);
    }
    const [subject, age, edu] = index.map((k) => fields[k] ?? "") as [string, string, string];
    if (!SUBJECT_PATTERN.test(subject)) throw new Error(`row ${i + 2}: unexpected subject ${subject}`);
    if (seen.has(subject)) throw new Error(`row ${i + 2}: duplicate subject ${subject}`);
    seen.add(subject);
    if (!AGE_PATTERN.test(age)) throw new Error(`row ${i + 2}: unexpected age ${age}`);
    if (!education.has(edu)) throw new Error(`row ${i + 2}: unknown education ${edu}`);
    out.push([subject, age, edu].join("\t"));
  });
  return `${out.join("\n")}\n`;
}

/** Reads the upstream file at `path` and writes `metadata-reduced.tsv` into ds-004. */
export function reduceMetadata(path: string, output: URL | string = OUTPUT_FILE): string {
  const reduced = reduceMetadataText(readFileSync(path, "utf8"));
  writeFileSync(output, reduced);
  return reduced;
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (path === undefined) throw new Error("usage: node tools/norms/reduce-metadata.ts <metadata.tsv>");
  const reduced = reduceMetadata(path);
  console.log(`wrote docs/reference/datasets/ds-004/metadata-reduced.tsv (${reduced.split("\n").length - 2} rows)`);
}
