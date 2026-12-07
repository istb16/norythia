import { describe, expect, it } from "vitest";
import { eapFromScores, eapFromTotals, makeTotalsEap, posteriorFromTotals, sittingTotals } from "./eap.ts";
import { categoryLogProbs, categoryProbs, cumulativeThresholds, makeGrid, modelCategory, validCategoryMap, type SetSizeItem } from "./gpcm.ts";

/**
 * References written here and not shared with the app code: the posterior is
 * built from the raw formula P(X = x | θ) ∝ exp(Σ_{h≤x} a(θ − b_h)) by direct
 * products over the grid, with the thresholds kept in.
 */
function rawProb(a: number, b: readonly number[], theta: number, x: number): number {
  const num = (y: number) => {
    let s = 0;
    for (let h = 1; h <= y; h++) s += a * (theta - (b[h - 1] as number));
    return Math.exp(s);
  };
  let z = 0;
  for (let y = 0; y <= b.length; y++) z += num(y);
  return num(x) / z;
}

function bruteEap(items: readonly SetSizeItem[], trials: readonly { setSize: number; score: number }[], min: number, max: number, points: number): number {
  let num = 0;
  let den = 0;
  for (let q = 0; q < points; q++) {
    const t = min + ((max - min) * q) / (points - 1);
    let w = Math.exp(-0.5 * t * t);
    for (const trial of trials) {
      const item = items.find((i) => i.k === trial.setSize) as SetSizeItem;
      w *= rawProb(item.a, item.b, t, item.categoryOf[trial.score] as number);
    }
    num += w * t;
    den += w;
  }
  return num / den;
}

const UNMERGED: SetSizeItem[] = [
  { k: 2, categoryOf: [0, 1, 2], a: 1.3, b: [-2.1, -1.2] },
  { k: 3, categoryOf: [0, 1, 2, 3], a: 0.9, b: [-1.5, -0.4, 0.6] },
  { k: 4, categoryOf: [0, 1, 2, 3, 4], a: 0.8, b: [-0.9, -0.3, 0.4, 1.1] },
  { k: 5, categoryOf: [0, 1, 2, 3, 4, 5], a: 0.6, b: [-0.6, 0, 0.5, 1.1, 1.9] },
];
const MERGED: SetSizeItem[] = [
  { k: 2, categoryOf: [0, 0, 1], a: 1.1, b: [-1.4] },
  { k: 3, categoryOf: [0, 0, 1, 2], a: 0.95, b: [-0.8, 0.5] },
  { k: 4, categoryOf: [0, 0, 0, 1, 2], a: 0.7, b: [0.1, 1.2] },
  { k: 5, categoryOf: [0, 1, 1, 2, 3, 3], a: 0.5, b: [-0.3, 0.9, 2.2] },
];
const Q = { min: -6, max: 6, points: 121 };

function sittings(items: readonly SetSizeItem[], count: number): { setSize: number; score: number }[][] {
  let state = 7;
  const next = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  return Array.from({ length: count }, () =>
    [2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5].map((k) => ({ setSize: k, score: Math.floor(next() * (k + 1)) })),
  ).concat([items.flatMap((i) => [0, 0, 0].map(() => ({ setSize: i.k, score: 0 }))), items.flatMap((i) => [0, 0, 0].map(() => ({ setSize: i.k, score: i.k })))]);
}

describe("GPCM", () => {
  it("category probabilities follow the raw formula and sum to 1", () => {
    for (const item of [...UNMERGED, ...MERGED]) {
      for (const t of [-3, -0.4, 0, 1.7]) {
        const p = categoryProbs(item.a, item.b, t);
        expect(p.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 12);
        p.forEach((x, k) => expect(x).toBeCloseTo(rawProb(item.a, item.b, t, k), 12));
        expect(categoryLogProbs(item.a, item.b, t)[0]).toBeCloseTo(Math.log(p[0] as number), 12);
      }
    }
    expect(cumulativeThresholds([1, 2, 3])).toEqual([0, 1, 3, 6]);
    expect(makeGrid(-1, 1, 3)).toEqual([-1, 0, 1]);
  });

  it("checks category maps and raw scores", () => {
    expect(validCategoryMap(4, [0, 0, 0, 1, 2], 2)).toBe(true);
    expect(validCategoryMap(4, [0, 0, 2, 2, 2], 2)).toBe(false);
    expect(validCategoryMap(4, [1, 1, 1, 1, 2], 1)).toBe(false);
    expect(validCategoryMap(2, [0, 0, 0], 0)).toBe(false);
    expect(validCategoryMap(2, [0, 1], 1)).toBe(false);
    expect(validCategoryMap(3, [0, 1, 0, 1], 1)).toBe(false);
    expect(modelCategory(MERGED[3] as SetSizeItem, 2)).toBe(1);
    expect(() => modelCategory(MERGED[0] as SetSizeItem, 3)).toThrow(RangeError);
  });
});

describe("EAP", () => {
  it("matches a brute-force posterior built from the raw formula, without and with merged categories", () => {
    for (const items of [UNMERGED, MERGED]) {
      for (const trials of sittings(items, 25)) {
        expect(eapFromScores(items, trials, Q)).toBeCloseTo(bruteEap(items, trials, Q.min, Q.max, Q.points), 10);
      }
    }
  });

  it("gives the hand-computed value for two trials on a three-point grid", () => {
    // One item: a = 1, b = [0] (two categories); scores 1 and 0; grid −1, 0, 1.
    // P(1|θ) = e^θ/(1 + e^θ). Weights ∝ φ(θ)·P(1|θ)·P(0|θ) = φ(θ)·e^θ/(1 + e^θ)².
    // e^θ/(1 + e^θ)² is the same at −1 and 1, and φ is symmetric, so the EAP is 0.
    const item: SetSizeItem = { k: 2, categoryOf: [0, 0, 1], a: 1, b: [0] };
    const grid = { min: -1, max: 1, points: 3 };
    expect(eapFromScores([item], [{ setSize: 2, score: 2 }, { setSize: 2, score: 0 }], grid)).toBeCloseTo(0, 14);
    // Scores 1 and 1: weights ∝ φ(θ)·e^{2θ}/(1 + e^θ)². At θ = ±1: e^{−1/2}·e^{±2}/(1 + e^{±1})²; at 0: 1/4.
    const w = (t: number) => Math.exp(-0.5 * t * t) * (Math.exp(2 * t) / (1 + Math.exp(t)) ** 2);
    const expected = (w(1) - w(-1)) / (w(-1) + w(0) + w(1));
    // w(1) = 0.6065·7.389/13.826 = 0.3242, w(−1) = 0.6065·0.1353/1.8711 = 0.0439, w(0) = 0.25.
    expect(expected).toBeCloseTo(0.4535, 4);
    expect(eapFromScores([item], [{ setSize: 2, score: 2 }, { setSize: 2, score: 2 }], grid)).toBeCloseTo(expected, 14);
  });

  it("depends only on the per-set-size totals", () => {
    const engine = makeTotalsEap(UNMERGED, Q);
    const of = (scores2: number[]) => [
      ...scores2.map((score) => ({ setSize: 2, score })),
      ...[1, 2, 2].map((score) => ({ setSize: 3, score })),
      ...[0, 4, 1].map((score) => ({ setSize: 4, score })),
      ...[3, 3, 0].map((score) => ({ setSize: 5, score })),
    ];
    const a = eapFromScores(UNMERGED, of([0, 2, 2]), Q, engine);
    const b = eapFromScores(UNMERGED, of([1, 1, 2]), Q, engine);
    const c = eapFromScores(UNMERGED, of([2, 2, 0]), Q, engine);
    expect(a).toBe(b);
    expect(a).toBe(c);
    expect(sittingTotals(UNMERGED, of([0, 2, 2]))).toEqual({ totals: [4, 5, 5, 6], counts: [3, 3, 3, 3] });
    expect(eapFromTotals(engine, [4, 5, 5, 6], [3, 3, 3, 3])).toBe(a);
    const post = posteriorFromTotals(engine, [4, 5, 5, 6], [3, 3, 3, 3]);
    expect(post.mean).toBe(a);
    expect(post.sd).toBeGreaterThan(0);
  });

  it("rejects a score outside 0..k and a set size without an item", () => {
    expect(() => eapFromScores(UNMERGED, [{ setSize: 2, score: 3 }], Q)).toThrow(RangeError);
    expect(() => eapFromScores(UNMERGED, [{ setSize: 6, score: 0 }], Q)).toThrow(RangeError);
  });
});
