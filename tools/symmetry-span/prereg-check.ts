import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { markdownSection } from "../markdown-section.ts";

/**
 * The pre-registration lock of the symmetry span task (#13). `prereg.json`
 * holds the merge commit of the pre-registration; this check compares each
 * frozen file, and the 「事前に決めた条件」 subsection of the research notes,
 * with its text at that commit and fails on any difference. The estimate, the
 * generator and the calibration run it before they compute anything, and CI
 * runs it as `node tools/symmetry-span/prereg-check.ts` (the checkout fetches
 * the whole history). Text is compared with CRLF turned into LF.
 */

const ROOT = new URL("../../", import.meta.url);
const NOTES = "docs/reference/research-notes.md";

/** The frozen files, as paths from the repository root. */
export const FROZEN_FILES: readonly string[] = Object.freeze([
  "tools/symmetry-span/rule.ts",
  "src/core/symmetry-span/acceptance.ts",
  "docs/reference/datasets/ds-009/symspan-trials.csv",
]);

/** The pre-registration commit recorded in `prereg.json`. */
export function preregCommit(url: URL = new URL("./prereg.json", import.meta.url)): string {
  const parsed = JSON.parse(readFileSync(url, "utf8")) as { commit?: unknown };
  if (typeof parsed.commit !== "string" || !/^[0-9a-f]{40}$/.test(parsed.commit)) {
    throw new Error("prereg.json has no full commit SHA");
  }
  return parsed.commit;
}

const SECTION_HEADING = "## 対称スパン課題のパラメータ推定（#13）";
const CONDITIONS_HEADING = "### 事前に決めた条件";

/** Throws unless `text` has exactly one heading line, of any level, whose title is that of `heading`. */
function assertSingleHeading(text: string, heading: string): void {
  const title = heading.replace(/^#+ /, "");
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const count = (text.match(new RegExp(`^#{1,6}[ \\t]+${escaped}[ \\t]*$`, "gm")) ?? []).length;
  if (count !== 1) throw new Error(`the heading ${heading} appears ${count} times; it must appear exactly once`);
}

/**
 * The 「事前に決めた条件」 subsection of the symmetry span section, heading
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

export type Reader = (path: string) => string;

const readCurrent: Reader = (path) => readFileSync(new URL(path, ROOT), "utf8");

/** `git show <commit>:<path>`; throws when git cannot find the commit or the file. */
export function gitReader(commit: string, cwd: string = fileURLToPath(ROOT)): Reader {
  return (path) => {
    const run = spawnSync("git", ["show", `${commit}:${path}`], { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (run.status !== 0) throw new Error(`git show ${commit}:${path} failed (${run.error?.message ?? run.stderr.trim()}); fetch that commit`);
    return run.stdout;
  };
}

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

/** Throws when the lock does not hold; the tools call this before any computation. */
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
