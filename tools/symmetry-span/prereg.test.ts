import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { markdownSection } from "../markdown-section.ts";

/**
 * The pre-registration pin of the symmetry span task (#13). The method, the
 * acceptance conditions and the extract were fixed before any value was
 * computed from the trial data; these hashes fail the test on any later edit
 * of them. Changing a hash here is a change of the pre-registration and must
 * be visible as such in review. Text is hashed as UTF-8 with CRLF turned into
 * LF, so a checkout with CRLF gives the same hash.
 */
const PINNED = {
  "tools/symmetry-span/rule.ts": "7d64e08df70e767f5caec00e8916dd18e410e92dbe1dec3a8eb72eb189555ce2",
  "src/core/symmetry-span/acceptance.ts": "ccf58a6066b768cbf663ca374df24f1884a943cc8107d7607b732406f19e2d3a",
  "docs/reference/datasets/ds-009/symspan-trials.csv": "8d38e03a0b285214b412e26fd129c201c60f3006e902dd852d218c724760adcf",
  "docs/reference/research-notes.md#事前に決めた条件": "1aebc849102a5a952cdf8e20c8c94879e8547c9c1c949b93bb28b13bb3d91930",
};

function readRoot(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** The 事前に決めた条件 subsection of the #13 symmetry span section, heading line included. */
function preregisteredConditions(notes: string): string {
  const section = markdownSection(notes, "## 対称スパン課題のパラメータ推定（#13）", true);
  return markdownSection(section, "### 事前に決めた条件", true);
}

describe("pre-registration pin", () => {
  it("rule.ts, acceptance.ts, the extract and the 事前に決めた条件 subsection are unchanged", () => {
    expect({
      "tools/symmetry-span/rule.ts": sha256(readRoot("tools/symmetry-span/rule.ts")),
      "src/core/symmetry-span/acceptance.ts": sha256(readRoot("src/core/symmetry-span/acceptance.ts")),
      "docs/reference/datasets/ds-009/symspan-trials.csv": sha256(readRoot("docs/reference/datasets/ds-009/symspan-trials.csv")),
      "docs/reference/research-notes.md#事前に決めた条件": sha256(
        preregisteredConditions(readRoot("docs/reference/research-notes.md")),
      ),
    }).toEqual(PINNED);
  });

  it("the subsection is the one of the symmetry span section and ends before the next heading", () => {
    const text = preregisteredConditions(readRoot("docs/reference/research-notes.md"));
    expect(text.startsWith("### 事前に決めた条件\n")).toBe(true);
    expect(text).toContain("`DATASET.SHA256`");
    expect(text).toContain("**変えていないことの確かめ方**");
    expect(text).not.toMatch(/\n#{1,3} /);
  });
});
