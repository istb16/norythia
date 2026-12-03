import { describe, expect, it } from "vitest";
import { rngFor } from "../../src/core/irt/rng.ts";
import { readQMatrix } from "./dataset.ts";
import { designRow } from "./difficulty.ts";
import { CHI2_1_95, RULE_BOUNDS, checkD3, fitReml, goldenMax, linspace, naiveAnovaTau2, remlLogLik, table8Data, tauUpperBound, type RemlData } from "./reml.ts";
import { REML, SCORED_MODELS } from "./rule.ts";
import { normal } from "./simulate.ts";

/** Synthetic data on the real Q rows of models 3–13: `perModel` items each, true β = the negated published weights. */
function synthetic(seed: number, tau: number, sigma: number, perModel: number): RemlData {
  const q = readQMatrix();
  const beta = [-5.32, -0.37, 1.83, 2.25, 3.09, 4.28];
  const rng = rngFor(seed, "synthetic");
  const data: { y: number[]; x: number[][]; group: number[] } = { y: [], x: [], group: [] };
  SCORED_MODELS.forEach((model, g) => {
    const row = designRow(q.get(model) ?? { AOS: 0, PS: 0, CF: 0, NPCP: 0, PCP: 0 });
    const u = tau * normal(rng);
    for (let i = 0; i < perModel; i++) {
      data.y.push(row.reduce((s, x, k) => s + x * (beta[k] ?? 0), 0) + u + sigma * normal(rng));
      data.x.push(row);
      data.group.push(g);
    }
  });
  return data;
}

describe("REML fit", () => {
  it("golden-section search finds the maximum of a smooth function", () => {
    const best = goldenMax((x) => -((x - 1.234) ** 2), 0, 3, 1e-9);
    expect(best.x).toBeCloseTo(1.234, 8);
  });

  it("equals the ANOVA estimates on a hand-worked balanced one-way example", () => {
    // Four groups of three, intercept only.
    const groups = [
      [1, 2, 3],
      [4, 6, 8],
      [0, 1, 2],
      [7, 9, 8],
    ];
    const data: RemlData = {
      y: groups.flat(),
      x: groups.flat().map(() => [1]),
      group: groups.flatMap((g, j) => g.map(() => j)),
    };
    // Group means 2, 6, 1, 8; grand mean 4.25.
    // SSW = 2 + 8 + 2 + 2 = 14 on 8 df; SSB = 3·(5.0625 + 3.0625 + 10.5625 + 14.0625) = 98.25 on 3 df.
    const msw = 14 / 8;
    const msb = 98.25 / 3;
    // τ ≈ 3.2 lies above the rule's search range, so this example searches a wider one.
    const fit = fitReml(data, { tauMin: 0, tauMax: 10, sigmaMin: 0.05, sigmaMax: 10, tauTol: 1e-9, sigmaTol: 1e-10 });
    expect(fit.sigmaW ** 2).toBeCloseTo(msw, 6);
    expect(fit.tau ** 2).toBeCloseTo((msb - msw) / 3, 5);
    expect(fit.beta[0]).toBeCloseTo(4.25, 6);
  });

  it("recovers known τ and σ_w from synthetic data on the real Q rows, and exceeds the naive ANOVA", () => {
    const tau = 0.8;
    const sigma = 0.5;
    const fits = Array.from({ length: 100 }, (_, s) => {
      const data = synthetic(s, tau, sigma, 200);
      return { fit: fitReml(data), naive: naiveAnovaTau2(data) };
    });
    const meanTau2 = fits.reduce((a, f) => a + f.fit.tau ** 2, 0) / fits.length;
    const meanSigma = fits.reduce((a, f) => a + f.fit.sigmaW, 0) / fits.length;
    const meanNaive = fits.reduce((a, f) => a + f.naive, 0) / fits.length;
    expect(meanSigma).toBeCloseTo(sigma, 2);
    expect(Math.abs(meanTau2 - tau ** 2)).toBeLessThan(0.2 * tau ** 2);
    // Ten between-model degrees of freedom understate τ² when six fixed effects were fitted to eight rows.
    expect(meanTau2).toBeGreaterThan(meanNaive);
    expect(Math.abs(meanNaive - tau ** 2)).toBeGreaterThan(Math.abs(meanTau2 - tau ** 2));
  });

  it("D3 stops on a σ_w at its search bound", () => {
    // Every item of a model has the same value: σ_w goes to its lower bound.
    const data = synthetic(1, 0.5, 0, 4);
    const fit = fitReml(data);
    const d3 = checkD3(data, fit);
    expect(d3.problems.some((p) => p.includes("lower bound"))).toBe(true);
  });

  it("D3 stops on a σ_w or a τ at its upper bound, and on an optimum below the grid", () => {
    // Intercept only, four groups of three: group means equal (τ̂ = 0) or far apart, spread wide or narrow.
    const oneWay = (groups: number[][]): RemlData => ({
      y: groups.flat(),
      x: groups.flat().map(() => [1]),
      group: groups.flatMap((g, j) => g.map(() => j)),
    });
    const wide = oneWay([
      [-10, 0, 10],
      [-9, 1, 11],
      [-11, -1, 9],
      [-10, 0, 10],
    ]);
    const wideFit = fitReml(wide);
    const wideD3 = checkD3(wide, wideFit);
    // (Against a bound the search stops just inside it, so the grid clause may fail too.)
    expect(wideD3.problems).toContain(`σ_w ${wideFit.sigmaW} is at the upper bound ${REML.SIGMA_W_MAX}`);
    expect(wideD3.problems.filter((p) => p.includes("bound"))).toHaveLength(1);

    // Group means 0, 6, −3, 3 (between-group SD near 3.9) with a within spread of 0.5.
    const apart = oneWay([
      [0, 0.5, 1],
      [6, 6.5, 7],
      [-3, -2.5, -2],
      [3, 3.5, 4],
    ]);
    const apartFit = fitReml(apart);
    const apartD3 = checkD3(apart, apartFit);
    expect(apartD3.problems).toContain(`τ ${apartFit.tau} is at the upper bound ${REML.TAU_MAX}`);
    expect(apartD3.problems.filter((p) => p.includes("bound"))).toHaveLength(1);

    const data = table8Data();
    const fit = fitReml(data);
    const { gridMax } = checkD3(data, fit);
    const low = checkD3(data, { ...fit, logLik: gridMax - 10 * REML.GRID_TOL });
    expect(low.problems).toHaveLength(1);
    expect(low.problems[0]).toMatch(/^the optimum .* is below the grid maximum/);
    // Exactly at the tolerance it holds.
    expect(checkD3(data, { ...fit, logLik: gridMax - REML.GRID_TOL }).problems).toEqual([]);
  });

  it("reports τ at 0 without stopping", () => {
    // Every group has the same values: no between-group variance.
    const groups = [
      [1, 2, 3],
      [1, 2, 3],
      [1, 2, 3],
      [1, 2, 3],
    ];
    const data: RemlData = { y: groups.flat(), x: groups.flat().map(() => [1]), group: groups.flatMap((g, j) => g.map(() => j)) };
    const fit = fitReml(data);
    const d3 = checkD3(data, fit);
    expect(fit.tau).toBeLessThan(REML.BOUND_MARGIN);
    // With τ = 0, σ_w² is the pooled residual variance: 8 on 12 − 1 df.
    expect(fit.sigmaW).toBeCloseTo(Math.sqrt(8 / 11), 6);
    expect(d3.tauAtZero).toBe(true);
    expect(d3.problems).toEqual([]);
    expect(checkD3(table8Data(), fitReml(table8Data())).tauAtZero).toBe(false);
  });

  it("returns the search bound with atBound when the drop is not reached below it", () => {
    const data = table8Data();
    const fit = fitReml(data);
    const tauMax = fit.tau + 0.01;
    expect(tauUpperBound(data, fit, { ...RULE_BOUNDS, tauMax })).toEqual({ tau: tauMax, atBound: true });
    expect(tauUpperBound(data, fit).atBound).toBe(false);
  });

  it("throws on a rank-deficient design and on a group with no rows", () => {
    const y = [1, 2, 3, 4, 5, 6];
    expect(() => fitReml({ y, x: y.map(() => [1, 1]), group: [0, 0, 0, 1, 1, 1] })).toThrow(/rank deficient/);
    expect(() => fitReml({ y, x: y.map(() => [1]), group: [0, 0, 0, 2, 2, 2] })).toThrow(/a group has no rows/);
  });

  it("the Table 8 fit is inside the bounds and at the top of the check grid", () => {
    const data = table8Data();
    expect(data.y).toHaveLength(49);
    const fit = fitReml(data);
    const d3 = checkD3(data, fit);
    expect(d3.problems).toEqual([]);
    expect(fit.logLik).toBeGreaterThanOrEqual(d3.gridMax - REML.GRID_TOL);
    for (const tau of linspace(0, 3, 7)) {
      for (const sigma of linspace(REML.SIGMA_W_MIN, REML.SIGMA_W_MAX, 50)) {
        expect(remlLogLik(data, tau, sigma)).toBeLessThanOrEqual(fit.logLik + 1e-9);
      }
    }
    const upper = tauUpperBound(data, fit);
    expect(upper.tau).toBeGreaterThan(fit.tau);
    if (!upper.atBound) {
      const p = Math.max(...linspace(REML.SIGMA_W_MIN, REML.SIGMA_W_MAX, 2000).map((s) => remlLogLik(data, upper.tau, s)));
      expect(2 * (fit.logLik - p)).toBeCloseTo(CHI2_1_95, 3);
    }
  });
});
