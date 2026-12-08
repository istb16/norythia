import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import { categoryProbs } from "../../src/core/symmetry-span/gpcm.ts";
import { itemParams, logWeights, simulate, startParams, type Responses, type Shape } from "./estimate.ts";
import { bootstrapP, cdfDistance, checkH9, modelCorrelations, modelSumDistribution, observedCorrelations, observedSumDistribution, srmsr, sumCdfDistance } from "./fit.ts";
import { judge, statistics } from "./gof.ts";
import { SEEDS } from "./rule.ts";

/** Four persons, four binary blocks (worked by hand in the comments). */
const TINY: Responses = {
  n: 4,
  // b0 = 0,1,1,1; b1 = 0,1,0,1; b2 = 0,0,1,1; b3 = 0,0,1,1.
  cat: Uint8Array.from([0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1]),
};
const BINARY: Shape = { m: [1, 1, 1, 1] };

afterEach(() => {
  vi.restoreAllMocks();
});

describe("A1: the SRMSR of the six inter-block correlations (#13)", () => {
  it("computes the observed correlations of a hand-worked dataset", () => {
    // r(b0, b1) = 0.5 / √0.75; r(b0, b2) and r(b0, b3) likewise; r(b1, b2) = r(b1, b3) = 0; r(b2, b3) = 1.
    const r = 1 / Math.sqrt(3);
    const got = observedCorrelations(TINY, 4);
    [r, r, r, 0, 0, 1].forEach((want, i) => expect(got[i]).toBeCloseTo(want, 14));
  });

  it("is √(mean of the squared differences from the model's correlations)", () => {
    const params = startParams(BINARY);
    const obs = observedCorrelations(TINY, 4);
    const mod = modelCorrelations(BINARY, params);
    expect(mod).toHaveLength(6);
    // Equal items: every model correlation is the same.
    for (const x of mod) expect(x).toBeCloseTo(mod[0] as number, 14);
    const want = Math.sqrt(obs.reduce((s, x, i) => s + (x - (mod[i] as number)) ** 2, 0) / 6);
    expect(srmsr(BINARY, params, TINY)).toBeCloseTo(want, 14);
  });
});

/**
 * The model side of A1 and A2 by brute force: the joint probability of every
 * category vector, Σ_q w_q Π_j P_j(x_j | θ_q), enumerated on a small shape with
 * unequal items, then the moments and the sum distribution of that joint
 * distribution taken directly.
 */
describe("the model's correlations and sum distribution against an enumeration of the category vectors (#13)", () => {
  const shape: Shape = { m: [2, 1, 3] };
  const params = Float64Array.from([Math.log(1.6), -1.2, 0.4, Math.log(0.6), 0.8, Math.log(1.1), -0.3, 0.5, 1.9]);
  const grid = Array.from({ length: 41 }, (_, q) => -5 + q * 0.25);
  const joint = (() => {
    const w = Array.from(logWeights(grid), Math.exp);
    const items = shape.m.map((_, j) => itemParams(shape, params, j));
    const out: { x: number[]; p: number }[] = [];
    for (let x0 = 0; x0 <= 2; x0++) {
      for (let x1 = 0; x1 <= 1; x1++) {
        for (let x2 = 0; x2 <= 3; x2++) {
          const x = [x0, x1, x2];
          const p = grid.reduce((s, t, q) => s + (w[q] as number) * x.reduce((prod, xj, j) => prod * (categoryProbs((items[j] as { a: number }).a, (items[j] as { b: number[] }).b, t)[xj] as number), 1), 0);
          out.push({ x, p });
        }
      }
    }
    return out;
  })();
  const E = (f: (x: number[]) => number) => joint.reduce((s, { x, p }) => s + p * f(x), 0);

  it("the enumeration is a distribution", () => {
    expect(E(() => 1)).toBeCloseTo(1, 13);
  });

  it("modelCorrelations equals the correlations of the enumerated joint distribution", () => {
    const mean = [0, 1, 2].map((j) => E((x) => x[j] as number));
    const cov = (i: number, j: number) => E((x) => ((x[i] as number) - (mean[i] as number)) * ((x[j] as number) - (mean[j] as number)));
    const want = [
      [0, 1],
      [0, 2],
      [1, 2],
    ].map(([i, j]) => cov(i as number, j as number) / Math.sqrt(cov(i as number, i as number) * cov(j as number, j as number)));
    const got = modelCorrelations(shape, params, grid);
    expect(got).toHaveLength(3);
    want.forEach((r, k) => expect(got[k]).toBeCloseTo(r, 12));
    // Unequal items: the three correlations differ.
    expect(new Set(want.map((r) => r.toFixed(6))).size).toBe(3);
  });

  it("modelSumDistribution equals the distribution of the sum of the enumerated vectors", () => {
    const want = new Array<number>(7).fill(0);
    for (const { x, p } of joint) {
      const s = x.reduce((t, v) => t + v, 0);
      want[s] = (want[s] as number) + p;
    }
    const got = modelSumDistribution(shape, params, grid);
    expect(got).toHaveLength(7);
    want.forEach((p, s) => expect(got[s]).toBeCloseTo(p, 13));
  });

  it("srmsr and sumCdfDistance on data use these model values", () => {
    const data = simulate(shape, params, 500, rngFor(SEEDS.SEED, "mrot:test:enumeration"));
    const obs = observedCorrelations(data, 3);
    const mean = [0, 1, 2].map((j) => E((x) => x[j] as number));
    const cov = (i: number, j: number) => E((x) => ((x[i] as number) - (mean[i] as number)) * ((x[j] as number) - (mean[j] as number)));
    const mod = [cov(0, 1) / Math.sqrt(cov(0, 0) * cov(1, 1)), cov(0, 2) / Math.sqrt(cov(0, 0) * cov(2, 2)), cov(1, 2) / Math.sqrt(cov(1, 1) * cov(2, 2))];
    expect(srmsr(shape, params, data, grid)).toBeCloseTo(Math.sqrt(obs.reduce((s, r, i) => s + (r - (mod[i] as number)) ** 2, 0) / 3), 12);
    const sum = new Array<number>(7).fill(0);
    for (const { x, p } of joint) {
      const s = x.reduce((t, v) => t + v, 0);
      sum[s] = (sum[s] as number) + p;
    }
    expect(sumCdfDistance(shape, params, data, grid)).toBeCloseTo(cdfDistance(observedSumDistribution(shape, data), sum), 12);
  });
});

describe("A2: the largest distance between the cumulative distributions of the summed category (#13)", () => {
  it("is the largest absolute difference of the running sums", () => {
    // Cumulative: 0.25, 0.25, 0.5, 0.75, 1 against 0.1, 0.3, 0.6, 0.8, 1.
    expect(cdfDistance([0.25, 0, 0.25, 0.25, 0.25], [0.1, 0.2, 0.3, 0.2, 0.2])).toBeCloseTo(0.15, 14);
  });

  it("observes the sums of the hand-worked dataset: 0, 2, 3 and 4", () => {
    expect(observedSumDistribution(BINARY, TINY)).toEqual([0.25, 0, 0.25, 0.25, 0.25]);
  });

  it("takes the model's distribution of the sum under N(0, 1), which sums to 1", () => {
    const params = startParams(BINARY);
    const dist = modelSumDistribution(BINARY, params);
    expect(dist).toHaveLength(5);
    expect(dist.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 12);
    // Symmetric items at b = 0: the distribution of the sum is symmetric.
    expect(dist[0]).toBeCloseTo(dist[4] as number, 12);
    expect(sumCdfDistance(BINARY, params, TINY)).toBeCloseTo(cdfDistance(observedSumDistribution(BINARY, TINY), dist), 14);
  });

  it("judging A2 calls this task's distance and no exchangeability statistic", () => {
    const shape: Shape = { m: [3, 3, 2, 2] };
    const data = simulate(shape, startParams(shape), 300, rngFor(SEEDS.SEED, "mrot:test:spy"));
    const distance = vi.spyOn(statistics, "distance");
    const a1 = vi.spyOn(statistics, "srmsr");
    const judged = judge(shape, data);
    expect(judged.failure).toBe(null);
    expect(distance).toHaveBeenCalledTimes(1);
    expect(a1).toHaveBeenCalledTimes(1);
    expect(judged.distance).toBe(distance.mock.results[0]?.value);
    for (const file of ["./gof.ts", "./fit.ts", "./tasks.ts", "./estimates.ts", "./calibration.ts"]) {
      const source = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(source).not.toMatch(/\bexchangeability\s*\(/);
      expect(source).not.toMatch(/import[^;]*\bexchangeability\b/);
    }
  });
});

describe("zero variance and the bootstrap p (#13)", () => {
  it("H9 stops on a block whose category is the same for every person", () => {
    expect(() => checkH9(TINY)).not.toThrow();
    const flat: Responses = { n: 3, cat: Uint8Array.from([1, 0, 2, 2, 0, 1, 1, 2, 0, 1, 0, 2]) };
    expect(() => checkH9(flat)).toThrow(/^H9: block 8-paired has one model category for every person/);
  });

  it("a bootstrap dataset with a constant block is a failed refit and is not refitted", () => {
    const flat: Responses = { n: 4, cat: Uint8Array.from([0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1]) };
    const distance = vi.spyOn(statistics, "distance");
    expect(judge(BINARY, flat)).toEqual({ failure: "zero-variance", srmsr: null, distance: null, params: null });
    expect(distance).not.toHaveBeenCalled();
  });

  it("p = (1 + #{T_b ≥ T_obs}) / (B + 1) over the replicates that exist", () => {
    expect(bootstrapP(0.5, [0.1, 0.6, 0.5, null, 0.2])).toBe((1 + 2) / (4 + 1));
    expect(bootstrapP(1, [null, null])).toBe(1);
  });
});
