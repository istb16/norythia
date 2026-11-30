import { describe, expect, it } from "vitest";
import { SOURCE_STEPS, SOURCES } from "./sources.ts";

const ALLOWED_KEYS = new Set(["id", "authors", "year", "title", "venue", "doi", "url", "usedFor"]);

describe("sources", () => {
  it("entry shape", () => {
    const ids = new Set<string>();
    for (const entry of SOURCES) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.id.trim()).not.toBe("");
      expect(entry.authors.trim()).not.toBe("");
      expect(entry.title.trim()).not.toBe("");
      expect(entry.venue.trim()).not.toBe("");
      expect(String(entry.year)).toMatch(/^\d{4}$/);
      const hasDoi = typeof entry.doi === "string" && entry.doi.trim() !== "";
      const hasUrl = typeof entry.url === "string" && entry.url.startsWith("https://");
      expect(hasDoi || hasUrl).toBe(true);
      expect(entry.usedFor.length).toBeGreaterThan(0);
      for (const step of entry.usedFor) {
        expect(SOURCE_STEPS).toContain(step);
      }
      for (const key of Object.keys(entry)) {
        expect(ALLOWED_KEYS.has(key)).toBe(true);
      }
    }
  });

  it("disallowed absent", () => {
    const pattern = /ICAR|International Cognitive Ability Resource/i;
    for (const entry of SOURCES) {
      for (const value of Object.values(entry)) {
        const text = Array.isArray(value) ? value.join(" ") : String(value);
        expect(text).not.toMatch(pattern);
      }
    }
  });
});
