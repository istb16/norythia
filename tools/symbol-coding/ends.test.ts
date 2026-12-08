import { describe, expect, it } from "vitest";
import { normalCdf } from "../../src/core/symbol-coding/normal.ts";
import {
  bandPooledRobustSd,
  codeScore,
  endBounds,
  g8Group,
  groupEnds,
  Histogram,
  isQuantileCell,
  medianScore,
  quantile,
  quantileCells,
  robustSd,
  robustSdFromCells,
  startEnds,
  widen,
} from "./ends.ts";

const h = (cells: readonly (readonly [number, number])[]) => new Histogram(cells);

describe("Histogram", () => {
  it("counts below, at and above a score, zeros included", () => {
    const x = h([[2, 3], [4, 5], [5, 2]]);
    expect([x.min, x.max, x.n]).toEqual([2, 5, 10]);
    expect([x.at(3), x.at(4), x.at(9)]).toEqual([0, 5, 0]);
    expect([x.below(4), x.atOrBelow(4), x.atOrAbove(4), x.atOrBelow(1), x.atOrAbove(9)]).toEqual([3, 8, 7, 0, 0]);
    expect(x.midRank(4)).toBeCloseTo((3 + 2.5) / 10, 15);
    expect(x.cells()).toEqual([[2, 3], [3, 0], [4, 5], [5, 2]]);
  });

  it("refuses an empty group and cells that are not whole", () => {
    expect(() => h([])).toThrow();
    expect(() => h([[1.5, 2]])).toThrow();
    expect(() => h([[1, -1]])).toThrow();
  });
});

describe("the quantile of the robust SD", () => {
  it("spreads each score over [x − 0.5, x + 0.5], unlike the nearest-rank and the linear rules", () => {
    // Scores 10 ×2, 11 ×5, 12 ×3 (N = 10). p = 0.5: x = 11, Q = 10.5 + (5 − 2) / 5 = 11.1.
    const x = h([[10, 2], [11, 5], [12, 3]]);
    expect(quantile(x, 0.5)).toEqual({ x: 11, q: 11.1 });
    // p = 0.15: x = 10, Q = 9.5 + 1.5 / 2 = 10.25 (nearest rank gives 10; linear between ranks gives 10).
    expect(quantile(x, 0.15).q).toBeCloseTo(10.25, 12);
    // p = 0.8413: x = 12, Q = 11.5 + (8.413 − 7) / 3.
    expect(quantile(x, 0.8413).q).toBeCloseTo(11.5 + 1.413 / 3, 12);
    expect(medianScore(x)).toBe(11);
    expect(() => quantile(x, 0)).toThrow();
  });
});

describe("the robust SD and SD_ref", () => {
  // Band A, N = 1000: 10 ×100, 11 ×200, 12 ×400, 13 ×200, 14 ×100.
  //   p·N = 158.7 → x = 11, Q = 10.5 + 58.7 / 200 = 10.7935; p·N = 841.3 → x = 13, Q = 12.5 + 141.3 / 200 = 13.2065; S = 1.2065.
  // Band B, N = 500: 20 ×50, 22 ×100, 24 ×200, 26 ×100, 28 ×50.
  //   p·N = 79.35 → x = 22, Q = 21.5 + 29.35 / 100 = 21.7935; p·N = 420.65 → x = 26, Q = 25.5 + 70.65 / 100 = 26.2065; S = 2.2065.
  // SD_ref = √((1000 × 1.2065² + 500 × 2.2065²) / 1500) = √(3889.963375 / 1500).
  const a = h([[10, 100], [11, 200], [12, 400], [13, 200], [14, 100]]);
  const b = h([[20, 50], [22, 100], [24, 200], [26, 100], [28, 50]]);

  it("reads the two quantile cells of a group", () => {
    expect(quantileCells(a)).toEqual({ n: 1000, low: { x: 11, below: 100, at: 200 }, high: { x: 13, below: 700, at: 200 } });
    expect(quantileCells(b)).toEqual({ n: 500, low: { x: 22, below: 50, at: 100 }, high: { x: 26, below: 350, at: 100 } });
  });

  it("gives the robust SD of each band by hand", () => {
    expect(robustSd(a)).toBeCloseTo(1.2065, 12);
    expect(robustSd(b)).toBeCloseTo(2.2065, 12);
  });

  it("pools the band variances weighted by size, not the pooled group's spread and not the plain mean", () => {
    const sdRef = bandPooledRobustSd([quantileCells(a), quantileCells(b)]);
    expect(sdRef).toBeCloseTo(Math.sqrt(3889.963375 / 1500), 12);
    expect(sdRef).toBeCloseTo(1.610375, 6);
    expect(sdRef).not.toBeCloseTo((1.2065 + 2.2065) / 2, 3);
    const pooled = h([...a.cells(), ...b.cells()]);
    expect(robustSd(pooled)).toBeGreaterThan(sdRef + 1);
  });

  it("refuses cells that are not the group's quantile cells", () => {
    const cells = quantileCells(a);
    expect(isQuantileCell(1000, 0.1587, { x: 10, below: 0, at: 100 })).toBe(false);
    expect(() => robustSdFromCells({ ...cells, low: { x: 12, below: 300, at: 400 } })).toThrow(/quantile cells/);
    expect(() => robustSdFromCells({ ...cells, high: { ...cells.high, at: 0 } })).toThrow(/quantile cells/);
    expect(() => bandPooledRobustSd([])).toThrow(/no band/);
  });
});

describe("the end coding", () => {
  /** A group of 10 000 with a body of 500 per point on 30..49 and the given extra tail cells. */
  const body = (extra: readonly (readonly [number, number])[] = []) => {
    const cells = new Map<number, number>();
    for (let x = 30; x < 50; x++) cells.set(x, 500);
    for (const [x, c] of extra) cells.set(x, (cells.get(x) ?? 0) + c);
    return h([...cells.entries()]);
  };

  it("starts at the scores whose mid-rank shares straddle Φ(∓3)", () => {
    // 10 at 20 and 10 at 60 (N = 10 020). Mid-rank shares: 20 → 0.0005, 21 → 0.0015 (10 at 21 as well).
    const x = body([[20, 10], [21, 10], [60, 10], [59, 10]]);
    expect(startEnds(x)).toEqual({ floor: 20, ceiling: 60 });
    expect(x.midRank(20)).toBeLessThanOrEqual(normalCdf(-3));
    expect(x.midRank(21)).toBeGreaterThan(normalCdf(-3));
  });

  it("takes a score with no one as an end when its mid-rank share qualifies", () => {
    // Nobody scores 21..29: their mid-rank share is 10/10 020 ≤ Φ(−3), so the floor is 29 and holds the same 10 people.
    const x = body([[20, 10], [60, 10]]);
    expect(startEnds(x)).toEqual({ floor: 29, ceiling: 50 });
    expect(x.atOrBelow(29)).toBe(10);
  });

  it("has no floor when even the lowest score's mid-rank share is above Φ(−3)", () => {
    expect(startEnds(h([[1, 50], [2, 50]]))).toEqual({ floor: null, ceiling: null });
  });

  it("widens past a cell of 9 just inside an end", () => {
    const x = body([[20, 10], [21, 9], [60, 10]]);
    expect(groupEnds(x).floor).toBe(21);
  });

  it("moves one point more when the coded end cell holds 9", () => {
    // 3 at 18 and 6 at 19: the largest small cell is 19, holding 9 at or below; it moves to 30, whose cell holds 500.
    const x = body([[18, 3], [19, 6], [60, 10]]);
    expect(widen(x, { floor: 18, ceiling: 60 })).toEqual({ floor: 30, ceiling: 60 });
  });

  it("does not move for a cell of 10", () => {
    const x = body([[20, 10], [21, 10], [59, 10], [60, 10]]);
    expect(groupEnds(x)).toEqual({ floor: 20, ceiling: 60 });
  });

  it("mirrors the rule at the ceiling", () => {
    const x = body([[20, 10], [59, 9], [60, 10]]);
    expect(groupEnds(x).ceiling).toBe(59);
  });

  it("leaves no cell of 1 to 9 between the ends, or at an end", () => {
    const x = body([[15, 1], [17, 2], [20, 7], [22, 9], [25, 30], [55, 4], [56, 1], [61, 12]]);
    const e = groupEnds(x);
    const ends = { floor: e.floor as number, ceiling: e.ceiling as number };
    expect(x.atOrBelow(ends.floor)).toBeGreaterThanOrEqual(10);
    expect(x.atOrAbove(ends.ceiling)).toBeGreaterThanOrEqual(10);
    for (let s = ends.floor + 1; s < ends.ceiling; s++) expect(x.at(s) === 0 || x.at(s) >= 10).toBe(true);
  });

  it("v1 tails: with no start a side stays null unless a small cell lies on it", () => {
    const x = body([[20, 3]]);
    expect(widen(x, { floor: null, ceiling: null })).toEqual({ floor: 30, ceiling: null });
  });

  it("writes scores at or beyond an end as the end", () => {
    const ends = { floor: 10, ceiling: 20 };
    expect([5, 10, 11, 19, 20, 132].map((s) => codeScore(s, ends))).toEqual([10, 10, 11, 19, 20, 20]);
  });
});

describe("the end bounds and G8", () => {
  it("clamps at ±3 and rounds inward otherwise", () => {
    const wide = new Histogram([[1, 1], [2, 9998], [3, 1]]);
    expect(endBounds(wide, { floor: 1, ceiling: 3 })).toEqual({ zLow: -3, zHigh: 3 });
    // 2% at or below the floor: Φ⁻¹(0.02) = −2.05375 → −2.0537 (rounded up); 98% below the ceiling → 2.0537 (rounded down).
    const narrow = new Histogram([[1, 2], [2, 96], [3, 2]]);
    expect(endBounds(narrow, { floor: 1, ceiling: 3 })).toEqual({ zLow: -2.0537, zHigh: 2.0537 });
  });

  it("fails a group whose end bound is inside 2.5, or without an end, and passes a wide one", () => {
    const narrow = new Histogram([[1, 2], [2, 48], [3, 48], [4, 2]]);
    expect(g8Group(narrow, { floor: 1, ceiling: 4 }).passed).toBe(false);
    expect(g8Group(narrow, { floor: null, ceiling: 4 })).toMatchObject({ passed: false, zLow: null });
    const cells: [number, number][] = [[10, 10]];
    for (let x = 11; x < 30; x++) cells.push([x, 300]);
    cells.push([30, 10]);
    const wide = new Histogram(cells);
    expect(g8Group(wide, groupEnds(wide))).toMatchObject({ floor: 10, ceiling: 30, passed: true });
  });

  it("fails when a robust-SD quantile falls in an end cell", () => {
    const x = new Histogram([[1, 5000], [2, 5000]]);
    expect(g8Group(x, { floor: 1, ceiling: 2 }).passed).toBe(false);
  });
});
