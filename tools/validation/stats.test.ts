import { describe, expect, it } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import {
  benjaminiHochberg,
  bootstrap,
  correlation,
  cronbachAlpha,
  detectable,
  disattenuate,
  fisherInterval,
  holmAdjusted,
  mean,
  normalCdf,
  normalQuantile,
  pearson,
  quantile,
  twoSidedP,
  variance,
  zNeeded,
} from "./stats.ts";

describe("normal distribution", () => {
  it("Φ matches known values", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 7);
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021, 6);
    expect(normalCdf(-1)).toBeCloseTo(0.1586553, 6);
    expect(normalCdf(-3)).toBeCloseTo(0.0013499, 6);
    expect(twoSidedP(1.96)).toBeCloseTo(0.0499958, 6);
    expect(twoSidedP(-1.96)).toBe(twoSidedP(1.96));
  });

  it("Φ⁻¹ matches known values and inverts Φ", () => {
    expect(normalQuantile(0.5)).toBeCloseTo(0, 6);
    expect(normalQuantile(0.975)).toBeCloseTo(1.959964, 5);
    expect(normalQuantile(0.001)).toBeCloseTo(-3.090232, 5);
    expect(normalQuantile(1 - 1e-6)).toBeCloseTo(4.753424, 4);
    for (const x of [-4, -2.5, -0.3, 0.7, 2, 3.5]) expect(normalQuantile(normalCdf(x))).toBeCloseTo(x, 5);
    expect(() => normalQuantile(0)).toThrow();
    expect(() => normalQuantile(1)).toThrow();
  });
});

describe("benjaminiHochberg", () => {
  it("step-up: two p-values of 0.001 among m = 84 at q = 0.05 are both rejected", () => {
    const ps = [1, 0.001, ...Array.from({ length: 81 }, () => 1), 0.001];
    expect(ps).toHaveLength(84);
    expect(0.001).toBeGreaterThan(0.05 / 84);
    const { rejected, k } = benjaminiHochberg(ps, 0.05);
    expect(k).toBe(2);
    expect(rejected.filter(Boolean)).toHaveLength(2);
    expect(rejected[1]).toBe(true);
    expect(rejected[83]).toBe(true);
  });

  it("rejects all of the k smallest, including one above its own i·q/m", () => {
    // m = 4, q = 0.1: thresholds 0.025, 0.05, 0.075, 0.1. 0.04 > 0.025 and
    // 0.06 > 0.05, but 0.07 ≤ 0.075, so k = 3 and all three are rejected.
    const { rejected, k } = benjaminiHochberg([0.06, 0.5, 0.04, 0.07], 0.1);
    expect(k).toBe(3);
    expect(rejected).toEqual([true, false, true, true]);
  });

  it("rejects nothing when no r qualifies", () => {
    expect(benjaminiHochberg([0.5, 0.6, 0.9], 0.1)).toEqual({ rejected: [false, false, false], k: 0 });
    expect(benjaminiHochberg([], 0.1)).toEqual({ rejected: [], k: 0 });
  });

  it("can reject more than Holm", () => {
    const ps = [0.01, 0.02, 0.03, 0.04];
    expect(benjaminiHochberg(ps, 0.05).rejected).toEqual([true, true, true, true]);
    expect(holmAdjusted(ps).map((p) => p <= 0.05)).toEqual([true, false, false, false]);
  });
});

describe("holmAdjusted", () => {
  it("matches a hand-worked vector", () => {
    const adjusted = holmAdjusted([0.01, 0.04, 0.03, 0.005]);
    // Sorted 0.005, 0.01, 0.03, 0.04 → 4·0.005, 3·0.01, 2·0.03, max(0.06, 1·0.04).
    [0.03, 0.06, 0.06, 0.02].forEach((p, i) => expect(adjusted[i]).toBeCloseTo(p, 10));
    expect(holmAdjusted([0.6, 0.9])).toEqual([1, 1]);
  });
});

describe("detectable", () => {
  it("detectable(100, 84, 0.05, 1) ≈ 0.172", () => {
    expect(detectable(100, 84, 0.05, 1)).toBeCloseTo(0.172, 3);
    expect(zNeeded(84, 0.05, 1)).toBeCloseTo(3.4338, 3);
  });

  it("reproduces the illustrative table of the plan to its printed digits (its 3.44 is 3.434)", () => {
    const rows: [number, number, number, number, number][] = [
      [0.05, 1, 3.44, 0.172, 0.14],
      [0.05, 5, 2.97, 0.149, 0.121],
      [0.05, 10, 2.75, 0.138, 0.112],
      [0.1, 1, 3.24, 0.162, 0.132],
      [0.1, 5, 2.75, 0.138, 0.112],
      [0.1, 10, 2.52, 0.126, 0.103],
    ];
    for (const [q, k, z, n100, n150] of rows) {
      expect(Math.abs(zNeeded(84, q, k) - z), `${q} ${k}`).toBeLessThanOrEqual(0.01);
      expect(Math.abs(detectable(100, 84, q, k) - n100), `${q} ${k}`).toBeLessThanOrEqual(0.001);
      expect(Math.abs(detectable(150, 84, q, k) - n150), `${q} ${k}`).toBeLessThanOrEqual(0.001);
    }
  });
});

describe("correlation", () => {
  it("Pearson's r on a hand-worked pair", () => {
    // x = 1..4, y = 2, 1, 4, 3: Σdxdy = 3, Σdx² = Σdy² = 5, r = 0.6.
    expect(pearson([1, 2, 3, 4], [2, 1, 4, 3])).toBeCloseTo(0.6, 12);
    expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1, 12);
    expect(() => pearson([1, 1, 1], [1, 2, 3])).toThrow();
  });

  it("Fisher-z: r = 0.5 with n = 103 gives (0.339, 0.632)", () => {
    const { lo, hi, estimate } = fisherInterval(0.5, 103);
    expect(estimate).toBe(0.5);
    expect(lo).toBeCloseTo(0.339, 3);
    expect(hi).toBeCloseTo(0.632, 3);
    const c = correlation([1, 2, 3, 4], [2, 1, 4, 3]);
    expect(c.n).toBe(4);
    expect(c.estimate).toBeCloseTo(0.6, 12);
    expect(() => fisherInterval(0.5, 3)).toThrow();
  });

  it("disattenuation: 0.5 / √(0.8 × 0.5) = 0.791", () => {
    expect(disattenuate(0.5, 0.8, 0.5)).toBeCloseTo(0.791, 3);
    expect(() => disattenuate(0.5, 0, 0.5)).toThrow();
  });
});

describe("cronbachAlpha", () => {
  it("matches a hand-worked matrix", () => {
    // Item variances (population): 0.1875, 0.25, 0.1875, sum 0.625.
    // Totals 3, 2, 1, 0: variance 1.25. α = 3/2 · (1 − 0.625/1.25) = 0.75.
    const scores = [
      [1, 1, 1],
      [1, 1, 0],
      [1, 0, 0],
      [0, 0, 0],
    ];
    expect(cronbachAlpha(scores)).toBeCloseTo(0.75, 12);
    expect(mean([1, 2, 3])).toBe(2);
    expect(variance([1, 2, 3])).toBeCloseTo(2 / 3, 12);
    expect(() => cronbachAlpha([[1, 0]])).toThrow();
    expect(() => cronbachAlpha([[1], [0]])).toThrow();
  });
});

describe("bootstrap", () => {
  const data = [0.2, 0.9, 0.4, 0.7, 0.1, 0.5];
  const meanOf = (idx: readonly number[]) => mean(idx.map((i) => data[i] as number));
  const rngs = (name: string) => (r: number) => rngFor(492026, `boot:${name}:${r}`);

  it("the same seed gives identical output, another seed a different one", () => {
    const first = bootstrap(data.length, meanOf, { reps: 200, rngFor: rngs("x") });
    expect(bootstrap(data.length, meanOf, { reps: 200, rngFor: rngs("x") })).toEqual(first);
    expect(bootstrap(data.length, meanOf, { reps: 200, rngFor: rngs("y") })).not.toEqual(first);
    expect(first.estimate).toBeCloseTo(mean(data), 12);
    expect(first.lo).toBeLessThan(first.estimate);
    expect(first.hi).toBeGreaterThan(first.estimate);
  });

  it("a constant sample gives a zero-width interval", () => {
    const constant = (idx: readonly number[]) => mean(idx.map(() => 3));
    expect(bootstrap(5, constant, { reps: 100, rngFor: rngs("c") })).toEqual({ estimate: 3, lo: 3, hi: 3 });
  });

  it("known answer: the mean of the two values 0 and 1 resamples to 0, 0.5 or 1", () => {
    const two = [0, 1];
    const result = bootstrap(2, (idx) => mean(idx.map((i) => two[i] as number)), { reps: 2000, rngFor: rngs("two") });
    expect(result).toEqual({ estimate: 0.5, lo: 0, hi: 1 });
  });

  it("quantile interpolates between order statistics", () => {
    expect(quantile([0, 10], 0.25)).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([7], 0.975)).toBe(7);
  });
});
