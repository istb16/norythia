import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { markdownSection } from "../markdown-section.ts";

/**
 * The pre-registration pin of the symbol coding task (#13). The method, the
 * acceptance conditions and the extract were fixed before any norm table,
 * robust SD, reliability or condition value was computed; these hashes fail
 * the test on any later edit of them. Changing a hash here is a change of the
 * pre-registration: it needs the owner's review (CODEOWNERS) and a recorded
 * reason. Text is hashed as UTF-8 with CRLF turned into LF, so a checkout with
 * CRLF gives the same hash.
 */
const PINNED = {
  "tools/symbol-coding/rule.ts": "0970a6f8a704529a45f21cb9b39dd2b2dd96c5b2ae5334e58ce09253dd681dc2",
  "src/core/symbol-coding/acceptance.ts": "e87d7f7e6fd10fdd65b64f0808c815165028394815bb267369a5c131ed532823",
  "src/core/symbol-coding/glyphs.ts": "2a28282d5f7032510186e2b02bb382710641ceb775bd39d5f3e511a95b5e38a7",
  "src/core/symbol-coding/normal.ts": "add8f06932c53f7cde66c9a74cba2a2718022bb9441aac6295505688162a2199",
  "docs/reference/datasets/ds-011/sc-scores.csv": "649d0b786b16f8c2211a232046c48d0a7a31e0d23ddd1e35240fded9aebfd885",
  "docs/reference/datasets/ds-011/score-counts.json": "4bab27717d310b0e5fd37bdb4f2cb4e737165eb313d608283c2c9f193bacc5f1",
  "docs/reference/datasets/ds-011/sample-totals.json": "f805101a2017dd4425b9d45b4a3a55bac1c82d4304100ebd377a710a53acc408",
  "docs/reference/datasets/ds-011/gate-record.json": "2433d296bb4bba04946997b469d75ba065329acfb958ab6afb104d0ee3d79afd",
  "docs/reference/datasets/ds-011/linkage-gate.json": "3994c1e0e54552e4ecdc126d0d5ba84f8f743f98463d891786d95425af902469",
  "docs/reference/datasets/ds-011/battery50_norms.csv": "95b81996f054cb064b9b333ee6dc5fd3670ff77044fdd74e774bc5e270535b8e",
  "docs/reference/datasets/ds-011/battery39_norms.csv": "c9feac52598cdaead2ea7148f16490eced7d5979794e5ec0ea57e5e55a554821",
  "docs/reference/research-notes.md#事前に決めた条件": "a35c482e0715a8f435158848ad18b86c00f1e5ccba408eca528d991b7d30172f",
};

function readRoot(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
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
 * The 事前に決めた条件 subsection of the #13 symbol coding section, heading
 * line included. Both headings must appear exactly once, so an unchanged copy
 * placed before the real text cannot stand in for it.
 */
function preregisteredConditions(notes: string): string {
  assertSingleHeading(notes, SECTION_HEADING);
  const section = markdownSection(notes, SECTION_HEADING, true);
  assertSingleHeading(section, CONDITIONS_HEADING);
  return markdownSection(section, CONDITIONS_HEADING, true);
}

function current(read: (path: string) => string = readRoot): Record<keyof typeof PINNED, string> {
  const out = {} as Record<keyof typeof PINNED, string>;
  for (const key of Object.keys(PINNED) as (keyof typeof PINNED)[]) {
    out[key] = key.endsWith("#事前に決めた条件")
      ? sha256(preregisteredConditions(read("docs/reference/research-notes.md")))
      : sha256(read(key));
  }
  return out;
}

describe("pre-registration pin", () => {
  it("rule.ts, acceptance.ts, glyphs.ts, normal.ts, the seven ds-011 files and the 事前に決めた条件 subsection are unchanged", () => {
    expect(current()).toEqual(PINNED);
  });

  it("the subsection is the one of the symbol coding section and ends before the next heading", () => {
    const text = preregisteredConditions(readRoot("docs/reference/research-notes.md"));
    expect(text.startsWith("### 事前に決めた条件\n")).toBe(true);
    expect(text).toContain("`MAX_RESIDUAL_SINGLES` = 2");
    expect(text).toContain("`MODEL.SD_REF` = v1-within-band-robust-sd");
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
    // Inserted at the marker inside the symbol coding section (the same title also occurs in earlier sections).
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

  it("fails when any frozen file or the subsection changes by one character", () => {
    expect(current(readRoot)).toEqual(PINNED);
    for (const key of Object.keys(PINNED) as (keyof typeof PINNED)[]) {
      const path = key.split("#")[0] as string;
      // The subsection gets the character inside it, so the edit reaches what is hashed.
      const edit = (text: string) =>
        key.endsWith("#事前に決めた条件") ? text.replace("`MAX_RESIDUAL_SINGLES` = 2", "`MAX_RESIDUAL_SINGLES` = 3") : `${text} `;
      const changed = current((p) => (p === path ? edit(readRoot(p)) : readRoot(p)));
      expect(changed, key).not.toEqual(PINNED);
      expect(changed[key], key).not.toBe(PINNED[key]);
      for (const other of Object.keys(PINNED) as (keyof typeof PINNED)[]) {
        if (other.split("#")[0] !== path) expect(changed[other], `${key} → ${other}`).toBe(PINNED[other]);
      }
    }
  });
});
