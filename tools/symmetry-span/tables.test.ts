import { describe, expect, it } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import { eapFromScores, eapFromTotals, makeTotalsEap } from "../../src/core/symmetry-span/eap.ts";
import type { CorrectedEstimate, ScoreBound } from "../../src/core/irt/correction.ts";
import { categoryProbs, type SetSizeItem } from "../../src/core/symmetry-span/gpcm.ts";
import { biasAt, buildTable, convolvePower, correctedAll, coverageAt, covers, enumerate, midpoints, nodeSummary, roundDown, roundNearest, roundUp, tableNodes, vectorProbs, type Enumeration } from "./tables.ts";

const Q = { min: -6, max: 6, points: 121 };
const UNMERGED: SetSizeItem[] = [
  { k: 2, categoryOf: [0, 1, 2], a: 0.7, b: [-3.5, -2] },
  { k: 3, categoryOf: [0, 1, 2, 3], a: 0.62, b: [-3.1, -2, -2.8] },
  { k: 4, categoryOf: [0, 1, 2, 3, 4], a: 0.55, b: [-2.5, -1.9, -0.5, -2.3] },
  { k: 5, categoryOf: [0, 1, 2, 3, 4, 5], a: 0.4, b: [-1.6, -1.1, -0.5, 0.5, -1.6] },
];

describe("exact enumeration", () => {
  it("has 7 × 10 × 13 × 16 = 14,560 vectors without merging, and probabilities summing to 1 at every node", () => {
    const en = enumerate(UNMERGED, Q, 3);
    expect(en.eap.length).toBe(14560);
    for (const t of tableNodes()) expect(vectorProbs(en, t).reduce((s, p) => s + p, 0)).toBeCloseTo(1, 12);
    expect(tableNodes().length).toBe(81);
    expect(midpoints(tableNodes()).length).toBe(80);
    expect(midpoints([0, 0.1])).toEqual([0.05]);
  });

  it("convolves a distribution with itself", () => {
    const out = convolvePower([0.5, 0.5], 3);
    expect(out).toEqual([0.125, 0.375, 0.375, 0.125]);
  });

  it("equals brute force over every ordered score vector for set sizes 2 and 3", () => {
    const items = UNMERGED.slice(0, 2);
    const en = enumerate(items, Q, 3);
    const engine = makeTotalsEap(items, Q);
    for (const theta of [-2.5, -0.3, 0, 1.4]) {
      // Every ordered vector of 3 + 3 raw scores, with its probability and EAP.
      const pairs: { p: number; eap: number }[] = [];
      const p2 = categoryProbs(items[0]?.a as number, items[0]?.b as number[], theta);
      const p3 = categoryProbs(items[1]?.a as number, items[1]?.b as number[], theta);
      for (let v = 0; v < 3 ** 3 * 4 ** 3; v++) {
        let rest = v;
        const scores: { setSize: number; score: number }[] = [];
        let p = 1;
        for (let i = 0; i < 3; i++) {
          const s = rest % 3;
          rest = Math.floor(rest / 3);
          scores.push({ setSize: 2, score: s });
          p *= p2[s] as number;
        }
        for (let i = 0; i < 3; i++) {
          const s = rest % 4;
          rest = Math.floor(rest / 4);
          scores.push({ setSize: 3, score: s });
          p *= p3[s] as number;
        }
        pairs.push({ p, eap: eapFromScores(items, scores, Q, engine) });
      }
      const mean = pairs.reduce((s, x) => s + x.p * x.eap, 0);
      pairs.sort((x, y) => x.eap - y.eap);
      let cum = 0;
      let lower = NaN;
      for (const x of pairs) {
        cum += x.p;
        if (cum > 0.025 + 1e-12) {
          lower = x.eap;
          break;
        }
      }
      cum = 0;
      let upper = NaN;
      for (const x of [...pairs].reverse()) {
        cum += x.p;
        if (cum > 0.025 + 1e-12) {
          upper = x.eap;
          break;
        }
      }
      const s = nodeSummary(en, vectorProbs(en, theta), 0.025);
      expect(s.mean).toBeCloseTo(mean, 12);
      expect(s.lower).toBeCloseTo(lower, 12);
      expect(s.upper).toBeCloseTo(upper, 12);
    }
  });

  it("agrees with Monte Carlo sittings at θ = −2, 0, 2", () => {
    const en = enumerate(UNMERGED, Q, 3);
    const { table, raw } = buildTable(en);
    const corrected = correctedAll(en, table);
    const engine = makeTotalsEap(UNMERGED, Q);
    const N = 200_000;
    for (const theta of [-2, 0, 2]) {
      const rng = rngFor(1, `mc:${theta}`);
      const dists = UNMERGED.map((i) => categoryProbs(i.a, i.b, theta));
      let sum = 0;
      let sq = 0;
      let inside = 0;
      const k = Math.round((theta + 4) * 10);
      for (let r = 0; r < N; r++) {
        const totals = dists.map((p) => {
          let t = 0;
          for (let o = 0; o < 3; o++) {
            const u = rng();
            let x = 0;
            let c = p[0] as number;
            while (u >= c && x < p.length - 1) c += p[++x] as number;
            t += x;
          }
          return t;
        });
        const eap = eapFromTotals(engine, totals, [3, 3, 3, 3]);
        sum += eap;
        sq += eap * eap;
        if ((raw.lower[k] as number) <= eap && eap <= (raw.upper[k] as number)) inside++;
      }
      const mean = sum / N;
      const sd = Math.sqrt(sq / N - mean * mean);
      expect(Math.abs(mean - (raw.mean[k] as number))).toBeLessThan((4 * sd) / Math.sqrt(N));
      expect(inside / N).toBeGreaterThanOrEqual(0.95 - 3 * Math.sqrt((0.95 * 0.05) / N));
      expect(coverageAt(en, corrected, theta)).toBeGreaterThanOrEqual(0.95);
    }
    // About 2 s alone; a busy runner can pass the default 5 s.
  }, 30_000);

  it("A4 can fail: an identity table gives a bias above 0.10", () => {
    const en = enumerate(UNMERGED, Q, 3);
    const nodes = tableNodes();
    const identity = { theta: nodes, mean: nodes, lower: nodes, upper: nodes };
    const corrected = correctedAll(en, identity);
    expect(Math.max(...[-1, 0, 1].map((t) => Math.abs(biasAt(en, corrected, t))))).toBeGreaterThan(0.1);
  });
});

/** The tail points by their definition, over the distinct EAP values: lower = smallest v with P(EAP ≤ v) > tail, upper = largest v with P(EAP ≥ v) > tail. */
function tailsByDefinition(eap: readonly number[], probs: readonly number[], tail: number): { lower: number; upper: number } {
  const values = [...new Set(eap)].sort((x, y) => x - y);
  const mass = values.map((x) => eap.reduce((s, e, v) => (e === x ? s + (probs[v] as number) : s), 0));
  let lower = NaN;
  let cum = 0;
  for (let i = 0; i < values.length; i++) {
    cum += mass[i] as number;
    if (cum > tail) {
      lower = values[i] as number;
      break;
    }
  }
  let upper = NaN;
  cum = 0;
  for (let i = values.length - 1; i >= 0; i--) {
    cum += mass[i] as number;
    if (cum > tail) {
      upper = values[i] as number;
      break;
    }
  }
  return { lower, upper };
}

/** An enumeration with only the EAPs set (nodeSummary reads nothing else). */
const tiedEnumeration = (eap: readonly number[]): Enumeration => ({ items: [], occurrences: 0, radix: [], totals: new Int32Array(0), eap: Float64Array.from(eap) });

describe("tail points with tied EAPs", () => {
  // Masses in 64ths and the tail 4/64, so every partial sum is exact.
  const tail = 4 / 64;
  const eap = [-1, 0, 0, 0, 0.5, 0.5, 2];
  const at = (weights: number[]) => nodeSummary(tiedEnumeration(eap), Float64Array.from(weights, (w) => w / 64), tail);

  it("takes the tied value when the tail is passed inside its run", () => {
    // Lower: 2, 3, then 4 (not above the tail) in the middle of the run of 0, 5 at its end.
    expect(at([2, 1, 1, 1, 20, 30, 9])).toMatchObject({ lower: 0, upper: 2 });
    // Upper: 2 at 2, then 3 and 4 in the run of 0.5, 5 at the end of the run of 0.
    expect(at([30, 1, 1, 1, 1, 1, 2])).toMatchObject({ lower: -1, upper: 0 });
  });

  it("moves past a run whose total only reaches the tail", () => {
    // Lower: 2 + 1 + 1 + 0 = 4 at the end of the run of 0, not above 4/64.
    expect(at([2, 1, 1, 0, 30, 20, 10]).lower).toBe(0.5);
    // Upper: 2 + 1 + 1 = 4 at the end of the run of 0.5 (from the top), not above.
    expect(at([40, 10, 5, 3, 1, 1, 2]).upper).toBe(0);
  });

  it("handles runs at both ends of the order and a single value", () => {
    expect(nodeSummary(tiedEnumeration([0, 0, 1, 1]), Float64Array.from([1, 4, 4, 1], (w) => w / 10), 0.25)).toMatchObject({ lower: 0, upper: 1 });
    expect(nodeSummary(tiedEnumeration([3, 3, 3]), Float64Array.from([0.25, 0.25, 0.5]), 0.025)).toMatchObject({ mean: 3, lower: 3, upper: 3 });
  });

  it("equals the definition on random enumerations full of ties", () => {
    const rng = rngFor(7, "ties");
    for (let r = 0; r < 300; r++) {
      const length = 1 + Math.floor(rng() * 12);
      const values = Array.from({ length }, () => Math.floor(rng() * 4) / 2).sort((x, y) => x - y);
      const weights = values.map(() => Math.floor(rng() * 8));
      // Masses in 1/2^k (the remainder on the last entry), so every partial sum is exact.
      const total = weights.reduce((s, w) => s + w, 0);
      const unit = 2 ** Math.max(1, Math.ceil(Math.log2(total + 1)));
      weights[weights.length - 1] = (weights[weights.length - 1] as number) + unit - total;
      const probs = weights.map((w) => w / unit);
      const t = Math.floor(rng() * unit) / unit;
      const s = nodeSummary(tiedEnumeration(values), Float64Array.from(probs), t);
      expect({ lower: s.lower, upper: s.upper }, `values ${values} weights ${weights} tail ${t}`).toEqual(tailsByDefinition(values, probs, t));
    }
  });

  it("equals brute force with merged categories and equal slopes, where whole runs of vectors tie", () => {
    // Size 2: raw 0 and 1 merged; size 3: raw 1 and 2 merged. Equal slopes make the EAP a function of the summed categories.
    const items: SetSizeItem[] = [
      { k: 2, categoryOf: [0, 0, 1], a: 0.6, b: [-1.2] },
      { k: 3, categoryOf: [0, 1, 1, 2], a: 0.6, b: [-1.5, 0.4] },
    ];
    const en = enumerate(items, Q, 3);
    expect(en.radix).toEqual([4, 7]);
    const engine = makeTotalsEap(items, Q);
    for (const theta of [-2, -0.5, 0.3, 1.7]) {
      // Every ordered vector of raw scores; a category's probability is split evenly over its raw scores.
      const [r2, r3] = items.map((item) => {
        const p = categoryProbs(item.a, item.b, theta);
        return item.categoryOf.map((c) => (p[c] as number) / item.categoryOf.filter((d) => d === c).length);
      }) as [number[], number[]];
      const eaps: number[] = [];
      const probs: number[] = [];
      for (let v = 0; v < 3 ** 3 * 4 ** 3; v++) {
        let rest = v;
        const scores: { setSize: number; score: number }[] = [];
        let p = 1;
        for (let i = 0; i < 3; i++) {
          const s = rest % 3;
          rest = Math.floor(rest / 3);
          scores.push({ setSize: 2, score: s });
          p *= r2[s] as number;
        }
        for (let i = 0; i < 3; i++) {
          const s = rest % 4;
          rest = Math.floor(rest / 4);
          scores.push({ setSize: 3, score: s });
          p *= r3[s] as number;
        }
        eaps.push(eapFromScores(items, scores, Q, engine));
        probs.push(p);
      }
      const expected = tailsByDefinition(eaps, probs, 0.025);
      const s = nodeSummary(en, vectorProbs(en, theta), 0.025);
      expect(s.mean).toBeCloseTo(eaps.reduce((m, e, v) => m + e * (probs[v] as number), 0), 12);
      expect(s.lower).toBeCloseTo(expected.lower, 12);
      expect(s.upper).toBeCloseTo(expected.upper, 12);
    }
  });
});

describe("rounding of the table", () => {
  it("keeps every value that already has four decimals, negatives included", () => {
    const moved: number[] = [];
    for (let i = -60000; i <= 60000; i++) {
      const x = i / 1e4;
      if (roundDown(x) !== x || roundUp(x) !== x) moved.push(x);
    }
    // 0.0003 · 10⁴ = 2.9999999999999996: without the upward check, roundDown(0.0003) was 0.0002.
    expect(moved).toEqual([]);
    expect(roundDown(0.0003)).toBe(0.0003);
    expect(roundUp(-0.0003)).toBe(-0.0003);
    expect(roundDown(1.4947)).toBe(1.4947);
    expect(roundUp(1.4947)).toBe(1.4947);
  });

  it("rounds down and up between decimals, on both sides of zero", () => {
    expect(roundDown(1.00005)).toBe(1);
    expect(roundUp(1.00005)).toBe(1.0001);
    expect(roundDown(-1.00005)).toBe(-1.0001);
    expect(roundUp(-1.00005)).toBe(-1);
    expect(roundDown(-0.00001)).toBe(-0.0001);
    expect(roundUp(-0.00001) === 0).toBe(true);
    expect(roundNearest(1.23456)).toBe(1.2346);
    const rng = rngFor(7, "rounding");
    for (let r = 0; r < 10_000; r++) {
      const x = (rng() - 0.5) * 12;
      const down = roundDown(x);
      const up = roundUp(x);
      expect(down <= x && x <= up).toBe(true);
      expect(Math.round(down * 1e4) / 1e4).toBe(down);
      expect(Math.round(up * 1e4) / 1e4).toBe(up);
      expect((Math.round(down * 1e4) + 1) / 1e4 > x).toBe(true);
      expect((Math.round(up * 1e4) - 1) / 1e4 < x).toBe(true);
    }
  });
});

describe("coverage of an interval", () => {
  const point = (value: number, bound: ScoreBound = null) => ({ value, bound });
  const interval = (lo: ReturnType<typeof point>, hi: ReturnType<typeof point>): CorrectedEstimate => ({ theta: point(0), lo, hi });

  it("covers a closed interval with its ends and nothing outside", () => {
    const c = interval(point(-0.5), point(1));
    expect([-0.6, -0.5, 0, 1, 1.1].map((t) => covers(c, t))).toEqual([false, true, true, true, false]);
  });

  it("an open lower end covers everything below, and the upper end still limits", () => {
    const c = interval(point(-0.5, "atOrBelow"), point(1));
    expect([-100, -0.6, 1, 1.1].map((t) => covers(c, t))).toEqual([true, true, true, false]);
  });

  it("an open upper end covers everything above, and the lower end still limits", () => {
    const c = interval(point(-0.5), point(1, "atOrAbove"));
    expect([-0.6, -0.5, 1.1, 100].map((t) => covers(c, t))).toEqual([false, true, true, true]);
  });

  it("both ends open cover every θ", () => {
    const c = interval(point(2, "atOrBelow"), point(-2, "atOrAbove"));
    expect([-100, 0, 100].map((t) => covers(c, t))).toEqual([true, true, true]);
  });
});
