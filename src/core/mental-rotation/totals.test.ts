import { describe, expect, it } from "vitest";
import { categoryProbs } from "../symmetry-span/gpcm.ts";
import { BLOCK_IDS, BLOCK_MAX, blockCategory, blockTotals, eapFromBlockScores, makeBlockEap, posteriorFromBlockScores, type BlockItem } from "./totals.ts";

const QUAD = { min: -6, max: 6, points: 121 };
const identity = Array.from({ length: BLOCK_MAX + 1 }, (_, s) => Math.min(s, 3));

/** Two 2-alternative blocks with different parameters and maps, and two 8-alternative blocks. */
const ITEMS: BlockItem[] = [
  { id: "2-mixed", categoryOf: identity, a: 1.6, b: [-1.5, -0.2, 0.9] },
  { id: "2-paired", categoryOf: Array.from({ length: BLOCK_MAX + 1 }, (_, s) => (s < 12 ? 0 : 1)), a: 0.5, b: [0.4] },
  { id: "8-mixed", categoryOf: identity, a: 1, b: [-0.5, 0, 0.5] },
  { id: "8-paired", categoryOf: identity, a: 1.2, b: [0.1, 0.2, 0.3] },
];

/** The posterior written out directly: N(0, 1) prior times the product of the blocks' category probabilities on the grid. */
function bruteForce(items: readonly BlockItem[], scores: Record<string, number>): { mean: number; sd: number } {
  const grid = Array.from({ length: QUAD.points }, (_, i) => QUAD.min + ((QUAD.max - QUAD.min) * i) / (QUAD.points - 1));
  const w = grid.map((t) => Math.exp(-0.5 * t * t) * items.reduce((p, item) => p * (categoryProbs(item.a, item.b, t)[item.categoryOf[scores[item.id] as number] as number] as number), 1));
  const total = w.reduce((s, x) => s + x, 0);
  const mean = grid.reduce((s, t, i) => s + t * (w[i] as number), 0) / total;
  const second = grid.reduce((s, t, i) => s + t * t * (w[i] as number), 0) / total;
  return { mean, sd: Math.sqrt(second - mean * mean) };
}

describe("per-block totals (#13)", () => {
  it("has the four block ids in item order, each 0..24", () => {
    expect(BLOCK_IDS).toEqual(["2-mixed", "2-paired", "8-mixed", "8-paired"]);
    expect(BLOCK_MAX).toBe(24);
  });

  it("maps each block's score through its own categoryOf, found by id", () => {
    const scores = { "2-mixed": 2, "2-paired": 13, "8-mixed": 24, "8-paired": 0 };
    expect(blockTotals(ITEMS, scores)).toEqual({ totals: [2, 1, 3, 0], counts: [1, 1, 1, 1] });
    // The order of the keys does not matter; the ids do.
    expect(blockTotals(ITEMS, { "8-paired": 0, "8-mixed": 24, "2-paired": 13, "2-mixed": 2 })).toEqual({ totals: [2, 1, 3, 0], counts: [1, 1, 1, 1] });
  });

  it("matches a brute-force posterior, and swapping the 2-mixed and 2-paired scores changes the EAP", () => {
    const engine = makeBlockEap(ITEMS, QUAD);
    const a = { "2-mixed": 3, "2-paired": 13, "8-mixed": 1, "8-paired": 2 };
    const b = { "2-mixed": 13, "2-paired": 3, "8-mixed": 1, "8-paired": 2 };
    for (const scores of [a, b]) {
      const got = posteriorFromBlockScores(engine, ITEMS, scores);
      const want = bruteForce(ITEMS, scores);
      expect(got.mean).toBeCloseTo(want.mean, 12);
      expect(got.sd).toBeCloseTo(want.sd, 12);
    }
    expect(Math.abs(eapFromBlockScores(engine, ITEMS, a) - eapFromBlockScores(engine, ITEMS, b))).toBeGreaterThan(0.05);
  });

  it("each score reaches its own block's parameters: a change of 2-paired's a moves only sittings that vary on 2-paired", () => {
    const changed = ITEMS.map((i) => (i.id === "2-paired" ? { ...i, a: 2.5 } : i));
    const base = { "2-mixed": 3, "2-paired": 0, "8-mixed": 1, "8-paired": 2 };
    const e0 = makeBlockEap(ITEMS, QUAD);
    const e1 = makeBlockEap(changed, QUAD);
    expect(eapFromBlockScores(e1, changed, base)).not.toBeCloseTo(eapFromBlockScores(e0, ITEMS, base), 6);
    expect(eapFromBlockScores(e1, changed, base)).toBeCloseTo(bruteForce(changed, base).mean, 12);
  });

  it("rejects a missing block, an unknown block and a score outside 0..24", () => {
    expect(() => blockTotals(ITEMS, { "2-mixed": 1, "2-paired": 1, "8-mixed": 1 })).toThrow(/no score for block 8-paired/);
    expect(() => blockTotals(ITEMS.slice(0, 3), { "2-mixed": 1, "2-paired": 1, "8-mixed": 1, "8-paired": 1 })).toThrow(/no item for block 8-paired/);
    for (const score of [25, -1, 1.5]) expect(() => blockCategory(ITEMS[0] as BlockItem, score)).toThrow(new RangeError(`block 2-mixed: score ${score} is not in 0..24`));
    // A score in 0..24 past the end of a truncated map is refused, not mapped to undefined, and the message names the map.
    expect(() => blockCategory({ id: "2-mixed", categoryOf: [0, 1] }, 5)).toThrow(new RangeError("block 2-mixed: categoryOf has only 2 entries, none for score 5"));
    expect(blockCategory({ id: "2-mixed", categoryOf: [0, 1] }, 1)).toBe(1);
  });
});
