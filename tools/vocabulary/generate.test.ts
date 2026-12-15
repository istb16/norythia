import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { conditionMet } from "../../src/core/vocabulary/acceptance.ts";
import { generate, OUT_DIR, RECORD_URL } from "./generate.ts";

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
