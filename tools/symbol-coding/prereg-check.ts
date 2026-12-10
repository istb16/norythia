import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { markdownSection } from "../markdown-section.ts";
import { gitReader } from "../symmetry-span/prereg-check.ts";

export type Reader = (path: string) => string;

/**
 * The pre-registration lock of the symbol coding task (#13). `prereg.json`
 * holds the merge commit of the pre-registration; this check compares each
 * frozen file (the files `prereg.test.ts` pins), and the 「事前に決めた条件」
 * subsection of the symbol coding section of the research notes, with its
 * text at that commit and fails on any difference. The generator runs it
 * before it computes anything, and CI runs it as
 * `node tools/symbol-coding/prereg-check.ts` (the checkout fetches the whole
 * history). Text is compared with CRLF turned into LF. The file list and the
 * headings are this task's own; only `gitReader` is shared.
 */

const ROOT = new URL("../../", import.meta.url);
const NOTES = "docs/reference/research-notes.md";

/** The frozen files, as paths from the repository root: the same list as the hashes of `prereg.test.ts`. */
export const FROZEN_FILES: readonly string[] = Object.freeze([
  "tools/symbol-coding/rule.ts",
  "src/core/symbol-coding/acceptance.ts",
  "src/core/symbol-coding/glyphs.ts",
  "src/core/symbol-coding/normal.ts",
  "docs/reference/datasets/ds-011/sc-scores.csv",
  "docs/reference/datasets/ds-011/score-counts.json",
  "docs/reference/datasets/ds-011/sample-totals.json",
  "docs/reference/datasets/ds-011/gate-record.json",
  "docs/reference/datasets/ds-011/linkage-gate.json",
  "docs/reference/datasets/ds-011/battery50_norms.csv",
  "docs/reference/datasets/ds-011/battery39_norms.csv",
]);

/** The pre-registration commit recorded in `prereg.json`. */
export function preregCommit(url: URL = new URL("./prereg.json", import.meta.url)): string {
  const parsed = JSON.parse(readFileSync(url, "utf8")) as { commit?: unknown };
  if (typeof parsed.commit !== "string" || !/^[0-9a-f]{40}$/.test(parsed.commit)) {
    throw new Error("prereg.json has no full commit SHA");
  }
  return parsed.commit;
}

const SECTION_HEADING = "## 符号置換課題の基準の推定（#13）";
const CONDITIONS_HEADING = "### 事前に決めた条件";

/** Throws unless `text` has exactly one heading line, of any level, whose title is that of `heading`. */
function assertSingleHeading(text: string, heading: string): void {
  const title = heading.replace(/^#+ /, "");
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const count = (text.match(new RegExp(`^#{1,6}[ \\t]+${escaped}[ \\t]*$`, "gm")) ?? []).length;
  if (count !== 1) throw new Error(`the heading ${heading} appears ${count} times; it must appear exactly once`);
}

/**
 * The 「事前に決めた条件」 subsection of the symbol coding section, heading
 * line included. Both headings must appear exactly once (the section's in the
 * notes, the subsection's in the section), so an unchanged copy placed before
 * the real text cannot stand in for it.
 */
export function preregisteredConditions(notes: string): string {
  const text = notes.replace(/\r\n/g, "\n");
  assertSingleHeading(text, SECTION_HEADING);
  const section = markdownSection(text, SECTION_HEADING, true);
  assertSingleHeading(section, CONDITIONS_HEADING);
  return markdownSection(section, CONDITIONS_HEADING, true);
}

const readCurrent: Reader = (path) => readFileSync(new URL(path, ROOT), "utf8");

/**
 * Differences between the frozen texts now and at the pre-registration
 * commit. An empty list means the lock holds. `current` and `atCommit` are
 * replaceable for the tests.
 */
export function preregProblems(commit: string = preregCommit(), current: Reader = readCurrent, atCommit: Reader = gitReader(commit)): string[] {
  const lf = (text: string) => text.replace(/\r\n/g, "\n");
  const out: string[] = [];
  const compare = (name: string, now: () => string, then: () => string) => {
    try {
      if (lf(now()) !== lf(then())) out.push(`${name} differs from ${commit}`);
    } catch (error) {
      out.push(`${name}: ${(error as Error).message}`);
    }
  };
  for (const path of FROZEN_FILES) compare(path, () => current(path), () => atCommit(path));
  compare(
    `${NOTES}#事前に決めた条件`,
    () => preregisteredConditions(current(NOTES)),
    () => preregisteredConditions(atCommit(NOTES)),
  );
  return out;
}

/** Throws when the lock does not hold; the generator calls this before any computation. */
export function assertPrereg(): void {
  const problems = preregProblems();
  if (problems.length > 0) {
    throw new Error(`the pre-registration lock fails; nothing was computed\n${problems.join("\n")}`);
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = preregProblems();
  if (problems.length > 0) {
    for (const line of problems) console.error(line);
    console.error("the pre-registration lock fails");
    process.exit(1);
  }
  console.log(`the frozen files and the 事前に決めた条件 subsection equal those of ${preregCommit()}`);
}
