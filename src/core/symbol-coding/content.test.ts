import { describe, expect, it } from "vitest";
import { DIGITS, digitAt, digitOfKey, glyphSetCount, mapping, practiceDigits, sequence, sittingGlyphs } from "./content.ts";
import { scodeShippedFiles } from "./testing.ts";

const SEEDS = Array.from({ length: 300 }, (_, i) => (i * 2_654_435_761) >>> 0);

describe("the content of a sitting", () => {
  it("shows one whole glyph set, the same for the same seed, each set about equally often", () => {
    const { glyphs } = scodeShippedFiles();
    const sets = [glyphs.glyphs, ...glyphs.extraSets.map((s) => s.glyphs)];
    expect(glyphSetCount(glyphs)).toBe(8);
    const counts = sets.map(() => 0);
    const n = 4000;
    for (let seed = 1; seed <= n; seed++) {
      const at = sets.indexOf(sittingGlyphs(glyphs, seed));
      counts[at] = (counts[at] ?? 0) + 1;
      if (seed <= 50) expect(sittingGlyphs(glyphs, seed)).toBe(sets[at]);
    }
    const p = 1 / sets.length;
    for (const c of counts) expect(Math.abs(c - n * p)).toBeLessThan(4 * Math.sqrt(n * p * (1 - p)));
    // Without further sets every sitting shows the first.
    for (const seed of SEEDS) expect(sittingGlyphs({ ...glyphs, extraSets: [] }, seed)).toBe(glyphs.glyphs);
  });

  it("maps the nine digits to a permutation of the nine glyphs, for every seed", () => {
    for (const seed of SEEDS) {
      const m = mapping(seed);
      expect([...m].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      expect(mapping(seed)).toEqual(m);
    }
    // Different seeds give different mappings.
    expect(new Set(SEEDS.map((s) => mapping(s).join())).size).toBeGreaterThan(200);
  });

  it("draws digits 1–9 with no immediate repeat, past 900 draws, with stable prefixes", () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const long = sequence(seed, 1200);
      expect(long).toHaveLength(1200);
      for (let i = 0; i < long.length; i++) {
        expect(DIGITS).toContain(long[i]);
        if (i > 0) expect(long[i]).not.toBe(long[i - 1]);
      }
      expect(sequence(seed, 901)).toEqual(long.slice(0, 901));
      expect(digitAt(seed, 950)).toBe(long[950]);
    }
  });

  it("does not depend on how the sequence was asked for", () => {
    const seed = 4242;
    const stepwise = Array.from({ length: 300 }, (_, i) => digitAt(seed, i));
    expect(sequence(seed + 1, 1000)).toHaveLength(1000);
    expect(sequence(seed, 300)).toEqual(stepwise);
  });

  it("uses every digit about equally often", () => {
    const counts = new Map<number, number>();
    for (const d of sequence(99, 9000)) counts.set(d, (counts.get(d) ?? 0) + 1);
    for (const d of DIGITS) expect(counts.get(d)).toBeGreaterThan(850);
  });

  it("gives the practice one trial per digit under the test's own mapping", () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const digits = practiceDigits(seed);
      expect([...digits].sort()).toEqual([...DIGITS]);
      // The practice shows each digit's glyph through the same mapping, so all nine glyphs appear once.
      expect(digits.map((d) => mapping(seed)[d - 1]).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    }
  });

  it("pins the outputs of one seed", () => {
    expect({ mapping: mapping(12345), practice: practiceDigits(12345), sequence: sequence(12345, 12) }).toMatchInlineSnapshot(`
      {
        "mapping": [
          7,
          0,
          2,
          6,
          1,
          4,
          3,
          8,
          5,
        ],
        "practice": [
          1,
          9,
          5,
          4,
          3,
          8,
          7,
          6,
          2,
        ],
        "sequence": [
          1,
          3,
          4,
          1,
          5,
          7,
          3,
          7,
          9,
          6,
          4,
          8,
        ],
      }
    `);
  });
});

describe("digitOfKey", () => {
  it("takes the top-row and numpad digits by key", () => {
    for (const d of DIGITS) {
      expect(digitOfKey({ key: String(d), code: `Digit${d}` })).toBe(d);
      expect(digitOfKey({ key: String(d), code: `Numpad${d}` })).toBe(d);
    }
  });

  it("takes the full-width digits as the same digits", () => {
    expect(digitOfKey({ key: "１" })).toBe(1);
    expect(digitOfKey({ key: "５" })).toBe(5);
    expect(digitOfKey({ key: "９" })).toBe(9);
    expect(digitOfKey({ key: "０" })).toBeNull();
  });

  it("takes the physical key while an input method is composing", () => {
    expect(digitOfKey({ key: "Process", code: "Digit3" })).toBe(3);
    expect(digitOfKey({ key: "Process", code: "Numpad3" })).toBe(3);
    expect(digitOfKey({ key: "3", code: "Numpad7", isComposing: true })).toBe(7);
    expect(digitOfKey({ key: "Process", code: "KeyA" })).toBeNull();
    expect(digitOfKey({ key: "Process", code: "Digit0" })).toBeNull();
  });

  it("ignores key repeat, modifiers, 0, a shifted digit and every other key", () => {
    expect(digitOfKey({ key: "3", repeat: true })).toBeNull();
    expect(digitOfKey({ key: "3", ctrlKey: true })).toBeNull();
    expect(digitOfKey({ key: "3", altKey: true })).toBeNull();
    expect(digitOfKey({ key: "3", metaKey: true })).toBeNull();
    expect(digitOfKey({ key: "0" })).toBeNull();
    // Shift+3 on a US layout yields "#", which is not a digit.
    expect(digitOfKey({ key: "#", code: "Digit3" })).toBeNull();
    for (const key of ["a", "Enter", " ", "Tab", "Backspace", "12", "ArrowUp"]) expect(digitOfKey({ key })).toBeNull();
  });
});
