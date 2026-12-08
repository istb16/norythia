import { categoryProbs } from "../../src/core/symmetry-span/gpcm.ts";
import { HardStop } from "./dataset.ts";
import { GRID, logWeights } from "./estimate.ts";
import { DESIGN, MARGIN } from "./rule.ts";

/**
 * The figure margin of the mental rotation task (#13, Q5), as pre-registered:
 *   p̂_cm = successes / units per (condition c, figure m), ℓ_cm = logit p̂_cm;
 *   û_m = mean over the conditions of (ℓ_cm − ℓ̄_c), ℓ̄_c the mean of ℓ over
 *   the figures of condition c; Cov(û) by the delta method from the binomial
 *   variances 1/(u·p̂(1 − p̂)), centring included;
 *   τ̂² = max(0, (Σû_m² − tr Cov(û)) / (`MARGIN.SOURCE_FIGURES` − 1));
 *   d = √(τ̂²(1/`MARGIN.SOURCE_FIGURES` + 1/`MARGIN.OWN_FIGURES`));
 *   ΔE = Σ_c U_c [logistic(logit p̄_c + d) − p̄_c], U_c the mean completed
 *   units per block and p̄_c the pooled success share of condition c;
 *   D = ∫ dE[Σ_c category_c | θ]/dθ φ(θ) dθ on the estimation grid, where
 *   dE[X | θ]/dθ = a·Var(X | θ) for a GPCM item;
 *   σ_Δ = ΔE / D.
 * H8 stops on a p̂ of 0 or 1, D ≤ 0 or a σ_Δ that is not finite; τ̂² = 0
 * gives σ_Δ = 0.
 */

export interface FigureCell {
  readonly condition: string;
  readonly figure: number;
  readonly units: number;
  readonly successes: number;
}

const logit = (p: number) => Math.log(p / (1 - p));
const logistic = (x: number) => 1 / (1 + Math.exp(-x));

/** û, Cov(û) and the cell shares; H8 on a share of 0 or 1. Conditions and figures in the order given. */
export function figureEffects(
  cells: readonly FigureCell[],
  conditions: readonly string[] = DESIGN.CONDITIONS,
  figures: readonly number[] = DESIGN.FIGURES,
): { u: number[]; cov: number[][]; pHat: number[][] } {
  const C = conditions.length;
  const K = figures.length;
  const cell = (c: string, m: number) => {
    const x = cells.find((y) => y.condition === c && y.figure === m);
    if (!x) throw new Error(`no figure cell for ${c} ${m}`);
    return x;
  };
  const pHat = conditions.map((c) => figures.map((m) => cell(c, m).successes / cell(c, m).units));
  pHat.forEach((row, ci) =>
    row.forEach((p, mi) => {
      if (!(p > 0 && p < 1)) throw new HardStop("H8", `p̂ of ${conditions[ci]} figure ${figures[mi]} is ${p}, not strictly between 0 and 1`);
    }),
  );
  const l = pHat.map((row) => row.map(logit));
  const v = conditions.map((c, ci) => figures.map((m, mi) => 1 / (cell(c, m).units * ((pHat[ci] as number[])[mi] as number) * (1 - ((pHat[ci] as number[])[mi] as number)))));
  const lbar = l.map((row) => row.reduce((s, x) => s + x, 0) / K);
  const u = figures.map((_, mi) => l.reduce((s, row, ci) => s + ((row[mi] as number) - (lbar[ci] as number)), 0) / C);
  // û_m = Σ_c Σ_k (1/C)(δ_mk − 1/K) ℓ_ck, with the ℓ_ck independent.
  const coef = (m: number, k: number) => ((m === k ? 1 : 0) - 1 / K) / C;
  const cov = figures.map((_, m) =>
    figures.map((__, k) => {
      let s = 0;
      for (let ci = 0; ci < C; ci++) for (let j = 0; j < K; j++) s += coef(m, j) * coef(k, j) * ((v[ci] as number[])[j] as number);
      return s;
    }),
  );
  return { u, cov, pHat };
}

/** τ̂² = max(0, (Σû² − tr Cov(û)) / (`MARGIN.SOURCE_FIGURES` − 1)). */
export function betweenFigureVariance(u: readonly number[], cov: readonly (readonly number[])[], sourceFigures: number = MARGIN.SOURCE_FIGURES): number {
  if (u.length !== sourceFigures) throw new RangeError(`${u.length} figure effects, not ${sourceFigures}`);
  const ss = u.reduce((s, x) => s + x * x, 0);
  const trace = cov.reduce((s, row, i) => s + (row[i] as number), 0);
  return Math.max(0, (ss - trace) / (sourceFigures - 1));
}

/** d = √(τ̂²(1/SOURCE_FIGURES + 1/OWN_FIGURES)). */
export function logitShift(tau2: number): number {
  return Math.sqrt(tau2 * (1 / MARGIN.SOURCE_FIGURES + 1 / MARGIN.OWN_FIGURES));
}

/** ΔE = Σ_c U_c [logistic(logit p̄_c + d) − p̄_c], with U_c = Σ_m units / n and p̄_c = Σ successes / Σ units. */
export function expectedShift(cells: readonly FigureCell[], n: number, d: number, conditions: readonly string[] = DESIGN.CONDITIONS): { deltaE: number; U: number[]; pBar: number[] } {
  const U: number[] = [];
  const pBar: number[] = [];
  let deltaE = 0;
  for (const c of conditions) {
    const own = cells.filter((x) => x.condition === c);
    const units = own.reduce((s, x) => s + x.units, 0);
    const successes = own.reduce((s, x) => s + x.successes, 0);
    const p = successes / units;
    U.push(units / n);
    pBar.push(p);
    // logistic(logit p) is p; in floating point it can miss by 1e-16, which would make σ_Δ slightly negative at d = 0.
    deltaE += d === 0 ? 0 : (units / n) * (logistic(logit(p) + d) - p);
  }
  return { deltaE, U, pBar };
}

/** D = Σ_q w_q Σ_c a_c Var(category_c | θ_q), w the normalised N(0, 1) weights on the grid. */
export function averageSlope(items: readonly { a: number; b: readonly number[] }[], grid: readonly number[] = GRID): number {
  const w = Array.from(logWeights(grid), Math.exp);
  let D = 0;
  grid.forEach((t, q) => {
    for (const { a, b } of items) {
      const p = categoryProbs(a, b, t);
      let m1 = 0;
      let m2 = 0;
      p.forEach((px, x) => {
        m1 += px * x;
        m2 += px * x * x;
      });
      D += (w[q] as number) * a * (m2 - m1 * m1);
    }
  });
  return D;
}

export interface Margin {
  /** Report only: the figure effects and their covariance. */
  u: number[];
  cov: number[][];
  tau2: number;
  d: number;
  deltaE: number;
  U: number[];
  pBar: number[];
  D: number;
  sigmaDelta: number;
}

/** The whole margin from the figure cells, the number of selected persons and the fitted items; H8 as pre-registered. */
export function figureMargin(cells: readonly FigureCell[], n: number, items: readonly { a: number; b: readonly number[] }[], grid: readonly number[] = GRID): Margin {
  const { u, cov } = figureEffects(cells);
  const tau2 = betweenFigureVariance(u, cov);
  const d = logitShift(tau2);
  const { deltaE, U, pBar } = expectedShift(cells, n, d);
  const D = averageSlope(items, grid);
  if (!(D > 0)) throw new HardStop("H8", `D = ${D} is not positive`);
  const sigmaDelta = deltaE / D;
  if (!Number.isFinite(sigmaDelta)) throw new HardStop("H8", `σ_Δ = ${sigmaDelta} is not finite`);
  return { u, cov, tau2, d, deltaE, U, pBar, D, sigmaDelta };
}
