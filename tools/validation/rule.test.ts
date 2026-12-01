import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RULE } from "./rule.ts";

/** The 「事前に決めた基準」 subsection of the #49 section of the research notes. */
function preregisteredText(): string {
  const notes = readFileSync(new URL("../../docs/reference/research-notes.md", import.meta.url), "utf8").replace(
    /\r\n/g,
    "\n",
  );
  const section = notes.split(/^## /m).find((s) => s.startsWith("検証調査のデータでの確認（#49）"));
  if (!section) throw new Error("research notes: #49 section not found");
  const sub = section.split(/^### /m).find((s) => s.startsWith("事前に決めた基準"));
  if (!sub) throw new Error("research notes: 事前に決めた基準 not found");
  return sub;
}

describe("RULE", () => {
  // A guard against accidental edits only: the rule is frozen by the commit
  // that added it before any analysis existed.
  it("has the pre-registered literal values", () => {
    expect(RULE).toEqual({ MIN_RESPONSES: 30, EFFECT_MIN: 0.1, FDR_Q: 0.1, CI_Z: 1.96 });
    expect(Object.isFrozen(RULE)).toBe(true);
  });

  it("equals the constants written in the research notes", () => {
    const written = Object.fromEntries(
      [...preregisteredText().matchAll(/^- `([A-Z_]+)` = ([0-9.]+)$/gm)].map((m) => [m[1], Number(m[2])]),
    );
    expect(written).toEqual({ ...RULE });
  });
});
