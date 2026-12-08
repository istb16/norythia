import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { markdownSection } from "../markdown-section.ts";

/**
 * The pre-registration pin of the mental rotation task (#13). The method, the
 * acceptance conditions and the extract were fixed before any parameter,
 * reliability, fit statistic or table was computed; these hashes fail the
 * test on any later edit of them. Changing a hash here is a change of the
 * pre-registration and must be visible as such in review. Text is hashed as
 * UTF-8 with CRLF turned into LF, so a checkout with CRLF gives the same hash.
 */
const PINNED = {
  "tools/mental-rotation/rule.ts": "936c7a0264239d92c5aec80d69a9c28e4e8794596d27cfbb4aafb76ad8af2e5d",
  "src/core/mental-rotation/acceptance.ts": "34b000b9e04a9afe1a933c36fa5a9fe6be218a30a5c031ba0fc78c8032543153",
  "docs/reference/datasets/ds-010/mr-scores.csv": "8bd3f134684138697223a384ab37e8af2291d3f51aa5c7298f7276c2121d4d88",
  "docs/reference/datasets/ds-010/figure-cells.json": "b967a9366402d1587d3c23067a143eaef4b482ba1112f73c662646f05b893308",
  "docs/reference/datasets/ds-010/design-summary.json": "a64a906be2080c0269eabf7ba189e95c1ebeac7ec77478c333007429b968e34e",
  "docs/reference/datasets/ds-010/sample-totals.json": "0d288b4b2c1696a2441e4ffd2ed45c3dfa963f48458d0a07091e864defdc2c26",
  "docs/reference/datasets/ds-010/gate-record.json": "a9efef5fd233dfec247669c2722c936d0374f7c0ff28d3d3b6157cab62b236b0",
  "docs/reference/research-notes.md#事前に決めた条件": "f3ababed9ff0c25047e7c4bc8452516bf609878419694cf333000505160dac4c",
};

function readRoot(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

const SECTION_HEADING = "## 心的回転課題のパラメータ推定（#13）";
const CONDITIONS_HEADING = "### 事前に決めた条件";

/** Throws unless `text` has exactly one heading line, of any level, whose title is that of `heading`. */
function assertSingleHeading(text: string, heading: string): void {
  const title = heading.replace(/^#+ /, "");
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const count = (text.match(new RegExp(`^#{1,6}[ \\t]+${escaped}[ \\t]*$`, "gm")) ?? []).length;
  if (count !== 1) throw new Error(`the heading ${heading} appears ${count} times; it must appear exactly once`);
}

/**
 * The 事前に決めた条件 subsection of the #13 mental rotation section, heading
 * line included. Both headings must appear exactly once, so an unchanged copy
 * placed before the real text cannot stand in for it.
 */
function preregisteredConditions(notes: string): string {
  assertSingleHeading(notes, SECTION_HEADING);
  const section = markdownSection(notes, SECTION_HEADING, true);
  assertSingleHeading(section, CONDITIONS_HEADING);
  return markdownSection(section, CONDITIONS_HEADING, true);
}

function current(): Record<keyof typeof PINNED, string> {
  const out = {} as Record<keyof typeof PINNED, string>;
  for (const key of Object.keys(PINNED) as (keyof typeof PINNED)[]) {
    out[key] = key.endsWith("#事前に決めた条件")
      ? sha256(preregisteredConditions(readRoot("docs/reference/research-notes.md")))
      : sha256(readRoot(key));
  }
  return out;
}

describe("pre-registration pin", () => {
  it("rule.ts, acceptance.ts, the five ds-010 files and the 事前に決めた条件 subsection are unchanged", () => {
    expect(current()).toEqual(PINNED);
  });

  it("the subsection is the one of the mental rotation section and ends before the next heading", () => {
    const text = preregisteredConditions(readRoot("docs/reference/research-notes.md"));
    expect(text.startsWith("### 事前に決めた条件\n")).toBe(true);
    expect(text).toContain("`MAX_MATCHABLE_SHARE` = 1");
    expect(text).toContain("**変えていないことの確かめ方**");
    expect(text).not.toMatch(/\n#{1,3} /);
  });

  it("fails when the 事前に決めた条件 heading appears twice in the section, even at another level", () => {
    const notes = readRoot("docs/reference/research-notes.md");
    const subsection = preregisteredConditions(notes);
    const marker = "### 方法\n";
    const start = notes.indexOf(SECTION_HEADING);
    const at = notes.indexOf(marker, start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(at).toBeGreaterThan(start);
    expect(at).toBeLessThan(notes.indexOf(CONDITIONS_HEADING, start));
    // Inserted at the marker inside the mental rotation section (the same title also occurs in earlier sections).
    const insert = (text: string) => `${notes.slice(0, at)}${text}${notes.slice(at)}`;
    expect(() => preregisteredConditions(insert(`${subsection}\n`))).toThrow(/### 事前に決めた条件 appears 2 times/);
    expect(() => preregisteredConditions(insert("#### 事前に決めた条件\n\n"))).toThrow(/appears 2 times/);
  });

  it("fails when the section heading appears twice in the notes", () => {
    const notes = readRoot("docs/reference/research-notes.md");
    const copy = `${SECTION_HEADING}\n\n${preregisteredConditions(notes)}\n`;
    const next = "## 呼称の基準の根拠（#10）\n";
    expect(notes).toContain(next);
    expect(() => preregisteredConditions(notes.replace(next, `${copy}\n${next}`))).toThrow(/appears 2 times/);
  });
});
