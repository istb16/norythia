import { describe, expect, it } from "vitest";
import { categoryProbs } from "../../src/core/symmetry-span/gpcm.ts";
import { GRID, logWeights } from "./estimate.ts";
import { averageSlope, betweenFigureVariance, expectedShift, figureEffects, figureMargin, logitShift, type FigureCell } from "./figure-margin.ts";
import { DESIGN, MARGIN } from "./rule.ts";

/** Two conditions, three figures (worked by hand in the comments). */
const HAND: FigureCell[] = [
  { condition: "c1", figure: 1, units: 100, successes: 50 },
  { condition: "c1", figure: 2, units: 100, successes: 80 },
  { condition: "c1", figure: 3, units: 100, successes: 20 },
  { condition: "c2", figure: 1, units: 200, successes: 100 },
  { condition: "c2", figure: 2, units: 200, successes: 100 },
  { condition: "c2", figure: 3, units: 200, successes: 100 },
];

/** A full 48-cell table: figure effect e_m on the logit of a condition's base share. */
function fullTable(effect: (m: number) => number): FigureCell[] {
  return DESIGN.CONDITIONS.flatMap((condition, c) =>
    DESIGN.FIGURES.map((figure, k) => {
      const base = [1.2, 1.4, 0.3, 0.5][c] as number;
      const units = [1400, 1450, 2400, 2500][c] as number;
      const p = 1 / (1 + Math.exp(-(base + effect(k))));
      return { condition, figure, units, successes: Math.round(units * p) };
    }),
  );
}

describe("the figure margin (#13, Q5)", () => {
  it("û and Cov(û) of a hand-worked table, centring included", () => {
    const { u, cov, pHat } = figureEffects(HAND, ["c1", "c2"], [1, 2, 3]);
    expect(pHat).toEqual([
      [0.5, 0.8, 0.2],
      [0.5, 0.5, 0.5],
    ]);
    // ℓ_c1 = 0, ln 4, −ln 4 (mean 0); ℓ_c2 = 0, 0, 0: û = 0, ln 4 / 2, −ln 4 / 2.
    expect(u[0]).toBeCloseTo(0, 14);
    expect(u[1]).toBeCloseTo(Math.log(4) / 2, 14);
    expect(u[2]).toBeCloseTo(-Math.log(4) / 2, 14);
    // v = 1/(u p(1 − p)): c1 0.04, 0.0625, 0.0625; c2 0.02 each. Var û_1 = ¼ Σ_c (4v_c1 + v_c2 + v_c3)/9.
    expect((cov[0] as number[])[0]).toBeCloseTo(0.01125, 14);
    expect((cov[1] as number[])[1]).toBeCloseTo(0.013125, 14);
    expect((cov[2] as number[])[2]).toBeCloseTo(0.013125, 14);
    // Cov(û_1, û_2) = ¼ Σ_c (−2v_c1 − 2v_c2 + v_c3)/9.
    expect((cov[0] as number[])[1]).toBeCloseTo(-0.005625, 14);
    expect((cov[1] as number[])[0]).toBeCloseTo(-0.005625, 14);
  });

  it("τ̂² is (Σû² − tr Cov(û)) / (K − 1), not Σû²/(K − 1) minus the mean squared SE", () => {
    const { u, cov } = figureEffects(HAND, ["c1", "c2"], [1, 2, 3]);
    const ss = 2 * (Math.log(4) / 2) ** 2;
    const want = (ss - 0.0375) / 2;
    const other = ss / 2 - 0.0375 / 3;
    expect(betweenFigureVariance(u, cov, 3)).toBeCloseTo(want, 14);
    expect(Math.abs(want - other)).toBeGreaterThan(1e-3);
    // Never below 0.
    expect(betweenFigureVariance([0, 0, 0], cov, 3)).toBe(0);
  });

  it("d = √(τ̂²(1/12 + 1/12)) with the frozen counts", () => {
    expect(MARGIN.SOURCE_FIGURES).toBe(12);
    expect(MARGIN.OWN_FIGURES).toBe(12);
    expect(logitShift(0.06)).toBeCloseTo(Math.sqrt(0.06 / 6), 14);
  });

  it("ΔE and D on a two-block hand case, and σ_Δ = ΔE / D end to end", () => {
    const cells: FigureCell[] = [
      { condition: "a", figure: 1, units: 100, successes: 50 },
      { condition: "a", figure: 2, units: 200, successes: 100 },
      { condition: "b", figure: 1, units: 600, successes: 300 },
    ];
    // p̄ = 0.5 for both; U = 300/10 and 600/10; ΔE = 90 (logistic(0.4) − 0.5).
    const shift = expectedShift(cells, 10, 0.4, ["a", "b"]);
    expect(shift.U).toEqual([30, 60]);
    expect(shift.pBar).toEqual([0.5, 0.5]);
    expect(shift.deltaE).toBeCloseTo(90 * (1 / (1 + Math.exp(-0.4)) - 0.5), 12);
    // Two binary items: dE/dθ = a·P(1 − P).
    const items = [
      { a: 1, b: [0] },
      { a: 2, b: [0.5] },
    ];
    const w = Array.from(logWeights(GRID), Math.exp);
    const want = GRID.reduce((s, t, q) => s + (w[q] as number) * items.reduce((r, { a, b }) => {
      const p = (categoryProbs(a, b, t)[1] as number);
      return r + a * p * (1 - p);
    }, 0), 0);
    expect(averageSlope(items)).toBeCloseTo(want, 14);

    const table = fullTable((k) => [0.3, -0.2, 0.1, -0.4, 0.25, 0, -0.1, 0.35, -0.3, 0.05, 0.2, -0.25][k] as number);
    const blocks = [
      { a: 1.1, b: [-1, 0, 1] },
      { a: 0.9, b: [-0.5, 0.5] },
      { a: 1.3, b: [0] },
      { a: 0.8, b: [-1, 1] },
    ];
    const m = figureMargin(table, 838, blocks);
    expect(m.tau2).toBeGreaterThan(0);
    expect(m.d).toBeCloseTo(logitShift(m.tau2), 14);
    expect(m.deltaE).toBeCloseTo(expectedShift(table, 838, m.d).deltaE, 14);
    expect(m.D).toBeCloseTo(averageSlope(blocks), 14);
    expect(m.sigmaDelta).toBe(m.deltaE / m.D);
  });

  it("τ̂² = 0 passes H8 with σ_Δ = 0", () => {
    const m = figureMargin(fullTable(() => 0), 838, [{ a: 1, b: [0] }]);
    expect(m.tau2).toBe(0);
    expect(m.d).toBe(0);
    expect(m.sigmaDelta).toBe(0);
  });

  it("H8 stops on a cell share of 0 or 1", () => {
    for (const successes of [0, 1400]) {
      const table = fullTable(() => 0).map((c, i) => (i === 0 ? { ...c, successes } : c));
      expect(() => figureMargin(table, 838, [{ a: 1, b: [0] }])).toThrow(/^H8: p̂ of 2-mixed figure 2 is [01], not strictly between 0 and 1/);
    }
  });

  it("H8 stops on D ≤ 0: no items, or a slope too flat to register", () => {
    const table = fullTable((k) => [0.3, -0.2, 0.1, -0.4, 0.25, 0, -0.1, 0.35, -0.3, 0.05, 0.2, -0.25][k] as number);
    expect(() => figureMargin(table, 838, [])).toThrow(/^H8: D = 0 is not positive/);
    // A flat item: a = 0 gives dE/dθ = 0 everywhere.
    expect(averageSlope([{ a: 0, b: [0] }])).toBe(0);
    expect(() => figureMargin(table, 838, [{ a: 0, b: [0] }])).toThrow(/^H8: D = 0 is not positive/);
  });

  it("H8 stops on a σ_Δ that is not finite", () => {
    // n = 0 makes U_c infinite, so ΔE (and σ_Δ) is infinite once τ̂² > 0.
    const table = fullTable((k) => [0.3, -0.2, 0.1, -0.4, 0.25, 0, -0.1, 0.35, -0.3, 0.05, 0.2, -0.25][k] as number);
    expect(() => figureMargin(table, 0, [{ a: 1, b: [0] }])).toThrow(/^H8: σ_Δ = Infinity is not finite/);
  });

  it("refuses a table with a missing figure cell", () => {
    const table = fullTable(() => 0);
    const missing = table.filter((c) => !(c.condition === DESIGN.CONDITIONS[1] && c.figure === DESIGN.FIGURES[3]));
    expect(() => figureEffects(missing)).toThrow(new RegExp(`^no figure cell for ${DESIGN.CONDITIONS[1]} ${DESIGN.FIGURES[3]}$`));
    expect(() => figureMargin(missing, 838, [{ a: 1, b: [0] }])).toThrow(/no figure cell/);
  });
});
