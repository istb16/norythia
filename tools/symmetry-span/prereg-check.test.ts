import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { describe, expect, it } from "vitest";
import { FROZEN_FILES, gitReader, preregCommit, preregisteredConditions, preregProblems } from "./prereg-check.ts";

/** The merge commit before the pre-registration (#58), where the frozen files did not exist. */
const BEFORE_PREREG = "44de21e";

const readRoot = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

describe("symmetry span pre-registration lock (#13)", () => {
  it("records the merge commit of the pre-registration", () => {
    expect(preregCommit()).toBe("88511ec1f9c0ce0a0c2ff9884122f74678f75f1a");
  });

  it("passes on this branch: the frozen files and the subsection equal those of the commit", () => {
    expect(preregProblems()).toEqual([]);
  });

  it("fails on an altered rule.ts, even by one byte", () => {
    const altered = (path: string) => (path === "tools/symmetry-span/rule.ts" ? `${readRoot(path)} ` : readRoot(path));
    expect(preregProblems(preregCommit(), altered)).toEqual([`tools/symmetry-span/rule.ts differs from ${preregCommit()}`]);
  });

  it("fails on an altered 事前に決めた条件 subsection, and not on edits elsewhere in the notes", () => {
    const notes = "docs/reference/research-notes.md";
    const outside = (path: string) => (path === notes ? readRoot(path).replace("## 呼称の基準の根拠（#10）", "## 呼称の基準の根拠（#10）\n\n追記。") : readRoot(path));
    expect(preregProblems(preregCommit(), outside)).toEqual([]);
    const inside = (path: string) => (path === notes ? readRoot(path).replace("`MODEL.EM_TOL` = 1e-8", "`MODEL.EM_TOL` = 1e-6") : readRoot(path));
    expect(preregProblems(preregCommit(), inside)).toEqual([`${notes}#事前に決めた条件 differs from ${preregCommit()}`]);
    expect(preregisteredConditions(readRoot(notes)).startsWith("### 事前に決めた条件\n")).toBe(true);
  });

  it("fails when the 事前に決めた条件 heading appears twice, so a copy placed first cannot stand in for the real text", () => {
    const notes = "docs/reference/research-notes.md";
    const text = readRoot(notes).replace(/\r\n/g, "\n");
    const subsection = preregisteredConditions(text);
    // An unchanged copy before the real subsection, and the real one changed.
    // The mental rotation section has a subsection of the same name; the copy goes into the first one, which must be the symmetry span's.
    const marker = "### 元の手順の確認\n";
    const spanStart = text.indexOf("## 対称スパン課題のパラメータ推定（#13）\n");
    expect(spanStart).toBeGreaterThanOrEqual(0);
    const nextSection = text.slice(spanStart + 1).search(/\n## /);
    expect(nextSection).toBeGreaterThanOrEqual(0);
    const spanEnd = spanStart + nextSection + 1;
    expect(text.slice(spanStart, spanEnd).split(marker).length).toBe(2);
    expect(text.indexOf(marker)).toBeGreaterThan(spanStart);
    expect(text.indexOf(marker)).toBeLessThan(spanEnd);
    const doubled = text.replace(marker, `${subsection}\n${marker}`).replace("`MODEL.EM_TOL` = 1e-8", "`MODEL.EM_TOL` = 1e-6");
    expect(() => preregisteredConditions(doubled)).toThrow(/### 事前に決めた条件 appears 2 times/);
    const current = (path: string) => (path === notes ? doubled : readRoot(path));
    expect(preregProblems(preregCommit(), current)).toEqual([expect.stringMatching(/#事前に決めた条件: the heading ### 事前に決めた条件 appears 2 times/)]);
    // A copy at another heading level counts as well.
    expect(() => preregisteredConditions(text.replace(marker, `#### 事前に決めた条件\n\n${marker}`))).toThrow(/appears 2 times/);
  });

  it("fails when the symmetry span section heading appears twice in the notes", () => {
    const text = readRoot("docs/reference/research-notes.md").replace(/\r\n/g, "\n");
    const heading = "## 対称スパン課題のパラメータ推定（#13）";
    const copy = `${heading}\n\n${preregisteredConditions(text)}\n`;
    expect(() => preregisteredConditions(text.replace("## 数列の課題（#13）\n", `${copy}\n## 数列の課題（#13）\n`))).toThrow(/appears 2 times/);
  });

  it("CODEOWNERS gives the owner every file that can switch the lock off, itself included", () => {
    const rules = readRoot(".github/CODEOWNERS")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "" && !line.startsWith("#"))
      .map((line) => line.split(/\s+/));
    const owned = (path: string) =>
      rules.some(([pattern, ...owners]) => {
        const p = (pattern as string).replace(/^\//, "");
        const hit = p.endsWith("/") ? path.startsWith(p) : path === p;
        return hit && owners.includes("@istb16");
      });
    const imports = [...readRoot("tools/symmetry-span/prereg-check.ts").matchAll(/from "(\.[^"]+)"/g)].map((m) => posix.join("tools/symmetry-span", m[1] as string));
    expect(imports).toContain("tools/markdown-section.ts");
    const required = [
      ".github/CODEOWNERS",
      ".github/workflows/ci.yml",
      "package.json",
      // The test runner configs decide whether the task's tests run at all.
      "vite.config.ts",
      "vitest.slow.config.ts",
      ...imports,
      ...FROZEN_FILES,
      // Every file of the task's tools: the lock, its tests, and the commands that decide whether it runs (skipLock).
      ...readdirSync(new URL("./", import.meta.url)).map((name) => `tools/symmetry-span/${name}`),
    ];
    expect(required.filter((path) => !owned(path))).toEqual([]);
  });

  it("fails against a commit without the frozen files", () => {
    const problems = preregProblems(BEFORE_PREREG, undefined, gitReader(BEFORE_PREREG));
    expect(problems.length).toBe(FROZEN_FILES.length + 1);
    expect(problems[0]).toMatch(/git show 44de21e:tools\/symmetry-span\/rule\.ts failed/);
  });
});
