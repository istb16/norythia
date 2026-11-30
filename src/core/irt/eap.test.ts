import { describe, expect, it } from "vitest";
import { Z_95, estimateEap, logLikelihood, makeGrid, posterior } from "./eap.ts";
import { logistic } from "./model.ts";
import type { ScoredResponse } from "./types.ts";

const GRID = makeGrid({ min: -4, max: 4, points: 81 });

function resp(itemId: string, b: number, correct: boolean, a = 1, c = 0): ScoredResponse {
  return { itemId, a, b, c, correct };
}

/** Composite Simpson's rule on [lo, hi] with `nodes` (odd) nodes. */
function simpson(f: (x: number) => number, lo: number, hi: number, nodes: number): number {
  const n = nodes - 1;
  const h = (hi - lo) / n;
  let sum = f(lo) + f(hi);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 1 ? 4 : 2) * f(lo + i * h);
  }
  return (sum * h) / 3;
}

const phi = (x: number) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);

/** Expectation under N(0, 1) by Simpson integration on 4001 nodes over [−8, 8]. */
function normalExpectation(f: (x: number) => number): number {
  return simpson((x) => f(x) * phi(x), -8, 8, 4001);
}

/** Independent posterior mean and SD by Simpson integration. */
function referenceEap(responses: readonly ScoredResponse[]): { mean: number; sd: number } {
  const likelihood = (x: number) =>
    responses.reduce((acc, r) => {
      const p = r.c + (1 - r.c) * logistic(r.a * (x - r.b));
      return acc * (r.correct ? p : 1 - p);
    }, 1);
  const z = normalExpectation(likelihood);
  const mean = normalExpectation((x) => x * likelihood(x)) / z;
  const second = normalExpectation((x) => x * x * likelihood(x)) / z;
  return { mean, sd: Math.sqrt(second - mean * mean) };
}

describe("eap", () => {
  it("grid", () => {
    expect(GRID).toHaveLength(81);
    expect(GRID[0]).toBe(-4);
    expect(GRID[40]).toBe(0);
    expect(GRID[80]).toBe(4);
    for (let i = 0; i < 81; i++) {
      expect((GRID[i] ?? NaN) + (GRID[80 - i] ?? NaN)).toBe(0);
    }
    const weights = posterior(GRID, [resp("i01", 0.5, true)]);
    expect(weights.reduce((acc, w) => acc + w, 0)).toBeCloseTo(1, 14);
  });

  it("prior only", () => {
    const est = estimateEap(GRID, []);
    expect(Math.abs(est.theta)).toBeLessThan(1e-12);
    expect(Math.abs(est.se - 1)).toBeLessThan(2e-3);
  });

  it("symmetry", () => {
    for (const a of [0.7, 1, 2]) {
      const right = estimateEap(GRID, [resp("i01", 0, true, a)]);
      const wrong = estimateEap(GRID, [resp("i01", 0, false, a)]);
      expect(right.theta).toBeGreaterThan(0);
      expect(right.theta).toBeCloseTo(-wrong.theta, 12);
      expect(right.se).toBeCloseTo(wrong.se, 12);
    }
  });

  it("monotonic in score", () => {
    const bs = [-1.5, -0.5, 0, 0.8, 1.7];
    for (let mask = 0; mask < 1 << bs.length; mask++) {
      const base = bs.map((b, i) => resp(`i${i}`, b, (mask & (1 << i)) !== 0));
      const baseTheta = estimateEap(GRID, base).theta;
      for (let i = 0; i < bs.length; i++) {
        if ((mask & (1 << i)) !== 0) continue;
        const flipped = base.map((r, j) => (j === i ? { ...r, correct: true } : r));
        expect(estimateEap(GRID, flipped).theta).toBeGreaterThanOrEqual(baseTheta);
      }
    }
  });

  it("order independence", () => {
    const responses = [
      resp("i07", 1.2, true, 1.4),
      resp("i02", -0.4, false, 0.8),
      resp("i15", 0.3, true, 1, 0.25),
      resp("i11", -1.9, true, 2.1, 0.25),
      resp("i04", 0.9, false, 1.1),
    ];
    const reference = estimateEap(GRID, responses);
    const permute = (list: ScoredResponse[]): ScoredResponse[][] =>
      list.length <= 1
        ? [list]
        : list.flatMap((head, i) =>
            permute([...list.slice(0, i), ...list.slice(i + 1)]).map((tail) => [head, ...tail]),
          );
    const perms = permute(responses);
    expect(perms).toHaveLength(120);
    for (const perm of perms) {
      const est = estimateEap(GRID, perm);
      expect(Object.is(est.theta, reference.theta)).toBe(true);
      expect(Object.is(est.se, reference.se)).toBe(true);
    }
  });

  it("reference cross-check", () => {
    // Stein's identity for Z ~ N(0, 1): E[Z g(Z)] = E[g'(Z)]. With g = σ,
    // g' = σ(1 − σ), so both sides must agree. This checks the reference
    // integrator itself before it is used to check the estimator.
    const lhs = normalExpectation((x) => x * logistic(x));
    const rhs = normalExpectation((x) => logistic(x) * (1 - logistic(x)));
    expect(Math.abs(lhs - rhs)).toBeLessThan(1e-10);

    const patterns: ScoredResponse[][] = [
      [resp("i01", 0, true)],
      [resp("i01", -1, true), resp("i02", 0, false), resp("i03", 1, true, 1.5)],
      [resp("i01", -2, true, 0.6), resp("i02", -0.5, true), resp("i03", 0.5, false, 1.8), resp("i04", 2, false)],
      Array.from({ length: 16 }, (_, i) => resp(`i${i}`, -2 + (4 * i) / 15, i % 3 !== 0)),
    ];
    for (const responses of patterns) {
      const est = estimateEap(GRID, responses);
      const ref = referenceEap(responses);
      expect(Math.abs(est.theta - ref.mean)).toBeLessThan(1e-3);
      expect(Math.abs(est.se - ref.sd)).toBeLessThan(1e-3);
    }
  });

  it("3PL posterior", () => {
    const pattern = [
      resp("i01", -1.2, true, 1.4, 0.25),
      resp("i02", -0.3, true, 0.9, 0.25),
      resp("i03", 0.4, false, 1.1, 0.25),
      resp("i04", 0.9, true, 1.6, 0.25),
      resp("i05", 1.7, false, 0.8, 0.25),
    ];

    // Literal computed once by a standalone script that sums the same
    // 81-point grid with the 3PL written out by hand.
    const est = estimateEap(GRID, pattern);
    expect(Math.abs(est.theta - 0.1171164243061422)).toBeLessThan(1e-6);
    expect(Math.abs(est.se - 0.8225149857016044)).toBeLessThan(1e-6);

    // Guessing changes the estimate.
    const twoPl = estimateEap(GRID, pattern.map((r) => ({ ...r, c: 0 })));
    expect(Math.abs(est.theta - twoPl.theta)).toBeGreaterThan(0.01);

    const patterns: ScoredResponse[][] = [
      pattern,
      [resp("i01", 0, true, 1, 0.25)],
      [resp("i01", -1, false, 1.2, 0.25), resp("i02", 0.5, true, 1.5, 0.2), resp("i03", 1, false, 0.7, 0.25)],
      Array.from({ length: 16 }, (_, i) => resp(`i${i}`, -2 + (4 * i) / 15, i % 3 !== 0, 1.2, 0.25)),
    ];
    for (const responses of patterns) {
      const e = estimateEap(GRID, responses);
      const ref = referenceEap(responses);
      expect(Math.abs(e.theta - ref.mean)).toBeLessThan(1e-3);
      expect(Math.abs(e.se - ref.sd)).toBeLessThan(1e-3);
    }

    const reversed = estimateEap(GRID, [...pattern].reverse());
    expect(Object.is(reversed.theta, est.theta)).toBe(true);
    expect(Object.is(reversed.se, est.se)).toBe(true);
  });

  it("likelihood has no prior", () => {
    expect(logLikelihood(GRID, [])).toEqual(GRID.map(() => 0));
    const one = logLikelihood(GRID, [resp("i01", 0.4, true, 1.3, 0.25)]);
    GRID.forEach((theta, i) => {
      expect(one[i]).toBeCloseTo(Math.log(0.25 + 0.75 * logistic(1.3 * (theta - 0.4))), 12);
    });
  });

  it("posterior unchanged", () => {
    const patterns: ScoredResponse[][] = [
      [],
      [resp("i01", 0.5, true)],
      [
        resp("i07", 1.2, true, 1.4),
        resp("i02", -0.4, false, 0.8),
        resp("i15", 0.3, true, 1, 0.25),
        resp("i11", -1.9, true, 2.1, 0.25),
      ],
    ];
    for (const responses of patterns) {
      const ll = logLikelihood(GRID, responses);
      const logWeights = GRID.map((theta, i) => (ll[i] ?? NaN) - 0.5 * theta * theta);
      const peak = Math.max(...logWeights);
      const raw = logWeights.map((lw) => Math.exp(lw - peak));
      const total = raw.reduce((acc, w) => acc + w, 0);
      expect(posterior(GRID, responses)).toEqual(raw.map((w) => w / total));
    }
  });

  it("interval", () => {
    const responses = [resp("i01", -0.5, true), resp("i02", 0.5, false), resp("i03", 0, true)];
    const est = estimateEap(GRID, responses);
    expect(Z_95).toBe(1.96);
    expect(est.lo).toBe(Math.max(-4, est.theta - 1.96 * est.se));
    expect(est.hi).toBe(Math.min(4, est.theta + 1.96 * est.se));
    expect(est.lo).toBeGreaterThan(-4);
    expect(est.hi).toBeLessThan(4);
  });

  it("interval clamp", () => {
    const high = estimateEap(
      GRID,
      Array.from({ length: 16 }, (_, i) => resp(`i${i}`, 3.0, true, 2.5)),
    );
    expect(high.theta + 1.96 * high.se).toBeGreaterThan(4);
    expect(high.hi).toBe(4);
    expect(high.lo).toBeLessThan(high.hi);
    expect(high.theta).toBeLessThanOrEqual(4);

    const low = estimateEap(
      GRID,
      Array.from({ length: 16 }, (_, i) => resp(`i${i}`, -3.0, false, 2.5)),
    );
    expect(low.theta - 1.96 * low.se).toBeLessThan(-4);
    expect(low.lo).toBe(-4);
    expect(low.lo).toBeLessThan(low.hi);
    expect(low.theta).toBeGreaterThanOrEqual(-4);
  });
});
