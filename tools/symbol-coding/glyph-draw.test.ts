import { describe, expect, it } from "vitest";
import { canonical, canonicalForms, difference, exclusionMasks, inFamily, isConnected, orientations, segmentsOf, spansBox, type Exclusion } from "../../src/core/symbol-coding/glyphs.ts";
import { HardStop } from "./dataset.ts";
import { checkH5, drawGlyphs, drawSalt, glyphEntries, parseReview, readReview, reviewSheet, saltAt, type Review } from "./glyph-draw.ts";
import { GENERATOR, GLYPH_EXCLUSIONS, SEEDS } from "./rule.ts";

const entry = (salt: string, reason = "looks like a letter") => ({ salt, glyphs: glyphEntries(drawGlyphs(salt)).map((g) => g.segments), reason });

describe("the glyph draw", () => {
  it("names the salts glyphs, glyphs:1, glyphs:2, …", () => {
    expect([0, 1, 2, 10].map(saltAt)).toEqual(["glyphs", "glyphs:1", "glyphs:2", "glyphs:10"]);
    expect(SEEDS.GLYPHS).toBe("glyphs");
  });

  it("takes nine connected glyphs spanning the box, each pair at least four segments apart under all eight symmetries", () => {
    for (const salt of ["glyphs", "glyphs:1", "glyphs:2", "glyphs:3"]) {
      const masks = drawGlyphs(salt);
      expect(masks).toHaveLength(GENERATOR.COUNT);
      for (const m of masks) {
        expect(inFamily(m) && isConnected(m) && spansBox(m)).toBe(true);
        expect(canonical(m)).toBe(m);
      }
      for (let a = 0; a < masks.length; a++) {
        for (let b = a + 1; b < masks.length; b++) {
          for (const image of orientations(masks[b] as number)) {
            const apart = difference(masks[a] as number, image);
            expect(apart).toBeGreaterThanOrEqual(GENERATOR.MIN_DIFFERENCE);
          }
        }
      }
    }
  });

  it("takes no glyph on the exclusion list in any orientation", () => {
    const excluded = exclusionMasks(GLYPH_EXCLUSIONS);
    for (const salt of ["glyphs", "glyphs:1", "glyphs:2"]) {
      for (const m of drawGlyphs(salt)) for (const image of orientations(m)) expect(excluded.has(canonical(image))).toBe(false);
    }
  });

  it("is reproducible and differs between salts", () => {
    expect(drawGlyphs("glyphs")).toEqual(drawGlyphs("glyphs"));
    expect(drawGlyphs("glyphs:1")).not.toEqual(drawGlyphs("glyphs"));
  });

  it("stops when fewer than nine eligible forms can be taken", () => {
    // Every form but five excluded: too few remain.
    const keep = new Set(drawGlyphs("glyphs").slice(0, 5));
    const list: Exclusion[] = [];
    for (const m of canonicalForms()) if (!keep.has(m)) list.push({ segments: segmentsOf(m), resembles: "x" });
    expect(() => drawGlyphs("glyphs", list)).toThrow(HardStop);
    expect(() => drawGlyphs("glyphs", list)).toThrow(/takes 5 glyphs, fewer than 9/);
  });
});

describe("the review file and H5", () => {
  it("draws with the first salt not rejected", () => {
    expect(drawSalt({ rejected: [], accepted: null, extra: [] })).toBe("glyphs");
    expect(drawSalt({ rejected: [entry("glyphs"), entry("glyphs:1")], accepted: null, extra: [] })).toBe("glyphs:2");
  });

  it("passes when the accepted salt is that salt", () => {
    expect(checkH5({ rejected: [entry("glyphs"), entry("glyphs:1")], accepted: "glyphs:2", extra: [] })).toBe("glyphs:2");
    expect(checkH5({ rejected: [], accepted: "glyphs", extra: [] })).toBe("glyphs");
  });

  it("stops on accepted null, an accepted salt that is not the first unrejected one, and a gap in the rejected sequence", () => {
    expect(() => checkH5({ rejected: [], accepted: null, extra: [] })).toThrow(/^H5: no draw is accepted/);
    expect(() => checkH5({ rejected: [entry("glyphs")], accepted: "glyphs", extra: [] })).toThrow(/^H5: the accepted salt glyphs is not glyphs:1/);
    expect(() => checkH5({ rejected: [entry("glyphs")], accepted: "glyphs:2", extra: [] })).toThrow(/^H5: the accepted salt/);
    expect(() => checkH5({ rejected: [entry("glyphs"), entry("glyphs:2")], accepted: "glyphs:3", extra: [] })).toThrow(/^H5: rejected draw 2 is glyphs:2, not glyphs:1/);
  });

  it("stops on a rejected entry that does not hold the glyphs its salt draws", () => {
    const wrong = { ...entry("glyphs"), glyphs: entry("glyphs:1").glyphs };
    expect(() => drawSalt({ rejected: [wrong], accepted: null, extra: [] })).toThrow(/^H5: rejected draw glyphs does not hold/);
  });

  it("stops on an extra salt that is the accepted one, a rejected one or listed twice", () => {
    expect(checkH5({ rejected: [], accepted: "glyphs", extra: ["glyphs:2", "glyphs:1"] })).toBe("glyphs");
    expect(() => checkH5({ rejected: [entry("glyphs")], accepted: "glyphs:1", extra: ["glyphs:1"] })).toThrow(/^H5: the extra salt glyphs:1/);
    expect(() => checkH5({ rejected: [entry("glyphs"), entry("glyphs:1")], accepted: "glyphs:2", extra: ["glyphs:1"] })).toThrow(/^H5: the extra salt/);
    expect(() => checkH5({ rejected: [], accepted: "glyphs", extra: ["glyphs:1", "glyphs:1"] })).toThrow(/^H5: the extra salt/);
  });

  it("stops after ten rejected draws", () => {
    const ten = Array.from({ length: SEEDS.MAX_REJECTED_DRAWS }, (_, i) => entry(saltAt(i)));
    expect(() => drawSalt({ rejected: ten, accepted: null, extra: [] })).toThrow(/^H5: 10 draws were rejected/);
    expect(drawSalt({ rejected: ten.slice(0, 9), accepted: null, extra: [] })).toBe("glyphs:9");
  });

  it("reads the committed review file: the first draw accepted by the owner (2026-12-09), nothing rejected", () => {
    expect(readReview()).toEqual({ rejected: [], accepted: "glyphs", extra: [1, 2, 3, 4, 5, 6, 7].map(saltAt) });
    expect(checkH5(readReview())).toBe("glyphs");
  });

  it("rejects a review file of another shape", () => {
    expect(() => parseReview("{")).toThrow(/^H5: glyph-review.json is not JSON/);
    expect(() => parseReview('{"rejected":[],"accepted":null,"note":1}')).toThrow(/^H5: /);
    expect(() => parseReview('{"rejected":[{"salt":"glyphs","glyphs":[],"reason":""}],"accepted":null}')).toThrow(/^H5: /);
  });

  it("writes a review sheet with the salt, the nine glyphs and their eight orientations", () => {
    const review: Review = { rejected: [], accepted: null, extra: [] };
    const html = reviewSheet("glyphs", drawGlyphs("glyphs"), review);
    expect(html).toContain("<code>glyphs</code>");
    expect(html.match(/class="card"/g)).toHaveLength(9);
    expect(html.match(/<figcaption>恒等<\/figcaption>/g)).toHaveLength(9);
    expect(html.match(/<svg /g)).toHaveLength(9 + 9 * 8 + 9);
  });
});

