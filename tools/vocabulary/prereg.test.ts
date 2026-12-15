import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { markdownSection } from "../markdown-section.ts";

/**
 * The pre-registration pin of the English vocabulary task (#13). The method, the
 * acceptance conditions and the extract were fixed before any parameter,
 * reliability, fit statistic or table was computed; these hashes fail the
 * test on any later edit of them. Changing a hash here is a change of the
 * pre-registration and must be visible as such in review. Text is hashed as
 * UTF-8 with CRLF turned into LF, so a checkout with CRLF gives the same hash.
 */
const PINNED = {
  "tools/vocabulary/rule.ts": "24e09440aa46c5ba61c718b252a53c32fa5250ba7adbd8bb0a8f9dd70bd0d8dc",
  "src/core/vocabulary/acceptance.ts": "eebb2a27b734b5cdcd8d2477f0ceec3040025b19db88eb5801072e3cfe728711",
  "docs/reference/datasets/ds-012/words-responses.csv": "95c9f7d48352dbf6e03b444657265ae2545f0d5ca2a7201c129b8ee5e828bb55",
  "docs/reference/datasets/ds-012/words-items.csv": "8ec1f8bcaeb3725132e77432bc306437adb5612aacce8afed09a347e92fe7eeb",
  "docs/reference/datasets/ds-012/sample-totals.json": "eb2cdd77a5d56a936777a238158374095e0d0d149e1c293f255f7d9ca6fb0c1e",
  "docs/reference/datasets/ds-012/gate-record.json": "a1a401aa1b507fef037eaff2135ecce0e044d16223934e4acc88801e3488d13d",
  "docs/reference/research-notes.md#事前に決めた条件": "709c5fe07fb430a3f0959da25997d3932d84a5a6fc6df21ebb7fab0561117e79",
};

function readRoot(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

const SECTION_HEADING = "## 語彙の課題のパラメータ推定（#13）";
const CONDITIONS_HEADING = "### 事前に決めた条件";

/** Throws unless `text` has exactly one heading line, of any level, whose title is that of `heading`. */
function assertSingleHeading(text: string, heading: string): void {
  const title = heading.replace(/^#+ /, "");
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const count = (text.match(new RegExp(`^#{1,6}[ \\t]+${escaped}[ \\t]*$`, "gm")) ?? []).length;
  if (count !== 1) throw new Error(`the heading ${heading} appears ${count} times; it must appear exactly once`);
}

/**
 * The 事前に決めた条件 subsection of the #13 vocabulary section, heading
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
  it("rule.ts, acceptance.ts, the four ds-012 files and the 事前に決めた条件 subsection are unchanged", () => {
    expect(current()).toEqual(PINNED);
  });

  it("the subsection is the one of the vocabulary section and ends before the next heading", () => {
    const text = preregisteredConditions(readRoot("docs/reference/research-notes.md"));
    expect(text.startsWith("### 事前に決めた条件\n")).toBe(true);
    expect(text).toContain("`MODEL.GUESSING` = 0.25");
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
    // Inserted at the marker inside the vocabulary section (the same title also occurs in earlier sections).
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
