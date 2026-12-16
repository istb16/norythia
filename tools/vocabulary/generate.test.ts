import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { conditionMet } from "../../src/core/vocabulary/acceptance.ts";
import {
  VOCAB_GUESSING,
  VOCAB_ITEM_COUNT,
  VOCAB_METHOD_VERSION,
  VOCAB_OPTION_COUNT,
  VOCAB_PRACTICE_COUNT,
  VOCAB_REFERENCE_ID,
} from "../../src/core/vocabulary/schemas.ts";
import { generate, OUT_DIR, PRACTICE_ITEMS, RECORD_URL } from "./generate.ts";
import { ITEMS, METHOD_VERSION, MODEL, PRACTICE, SCALE } from "./rule.ts";

const committed = (url: URL) => readFileSync(url, "utf8").replace(/\r\n/g, "\n");

describe("public/data/vocabulary (gen:vocabulary)", () => {
  const out = generate();

  it("equals the committed files and record", () => {
    for (const [name, text] of Object.entries(out.files)) expect(committed(new URL(name, OUT_DIR)), name).toBe(text);
    expect(committed(RECORD_URL)).toBe(out.record);
  });

  it("states each condition with the verdict of conditionMet", () => {
    const status = JSON.parse(out.files["status.v1.json"] as string) as { conditions: { id: "A1" | "A2" | "A3" | "A4"; value: number; refits?: { total: number; failed: number }; met: boolean }[] };
    expect(status.conditions.map((c) => c.id)).toEqual(["A1", "A2", "A3", "A4"]);
    for (const c of status.conditions) {
      const input = c.id === "A1" || c.id === "A2" ? { id: c.id, value: c.value, refits: c.refits as { total: number; failed: number } } : { id: c.id, value: c.value };
      expect(c.met, c.id).toBe(conditionMet(input));
    }
  });
});

describe("the app's copies of the rule's constants (src/core/vocabulary/schemas.ts)", () => {
  it("equal rule.ts", () => {
    expect(VOCAB_METHOD_VERSION).toBe(METHOD_VERSION);
    expect(VOCAB_GUESSING).toBe(MODEL.GUESSING);
    expect(VOCAB_REFERENCE_ID).toBe(SCALE.REFERENCE_ID);
    expect(VOCAB_ITEM_COUNT).toBe(ITEMS.TARGETS.length);
    expect(VOCAB_PRACTICE_COUNT).toBe(PRACTICE.TARGETS.length);
    expect(PRACTICE_ITEMS.map((p) => p.target)).toEqual([...PRACTICE.TARGETS]);
    for (const p of PRACTICE_ITEMS) expect(p.options).toHaveLength(VOCAB_OPTION_COUNT);
  });
});
