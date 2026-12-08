import { correctEstimate, type CorrectedEstimate } from "../../src/core/irt/correction.ts";
import { makeGrid } from "../../src/core/symmetry-span/gpcm.ts";
import { addVectorProbs, meanEap, mixedProbs, tailPoints, vectorProbs, type Enumeration, type Mixture } from "../../src/core/mental-rotation/exact.ts";
import type { Quadrature } from "../../src/core/symmetry-span/eap.ts";
import { HardStop } from "./dataset.ts";
import { TABLE } from "./rule.ts";

/**
 * The exact correction table of the mental rotation task (#13), its coverage
 * (H7), reliability (A3) and bias (A4). The mean curve is the mean EAP at
 * Δ = 0; the lower and upper curves are the `TABLE.TAIL` points of the EAP
 * when the data arise at θ + Δ with Δ from the figure-margin mixture.
 * Coverage (H7) is taken under the same mixture; reliability and bias use
 * Δ = 0, since the figures are the same for everyone (the margin is common to
 * all persons). Every quantity is a sum over all category vectors.
 */

/** The true-θ nodes of the table, ends included. */
export function tableNodes(min: number = TABLE.THETA_MIN, max: number = TABLE.THETA_MAX, step: number = TABLE.THETA_STEP): number[] {
  const steps = Math.round((max - min) / step);
  return Array.from({ length: steps + 1 }, (_, i) => Math.round((min + i * step) * 1e10) / 1e10);
}

/** The midpoints between consecutive nodes. */
export function midpoints(nodes: readonly number[]): number[] {
  return nodes.slice(1).map((t, i) => Math.round(((nodes[i] as number) + t) * 0.5 * 1e10) / 1e10);
}

const scale = 10 ** TABLE.DECIMALS;
export const roundNearest = (x: number) => Math.round(x * scale) / scale;
/** The largest stored decimal at most `x` (the step is checked both ways against `x` itself). */
export function roundDown(x: number): number {
  let k = Math.floor(x * scale);
  if ((k + 1) / scale <= x) k += 1;
  if (k / scale > x) k -= 1;
  return k / scale;
}
/** The smallest stored decimal at least `x`; the mirror of `roundDown`. */
export function roundUp(x: number): number {
  let k = Math.ceil(x * scale);
  if ((k - 1) / scale >= x) k -= 1;
  if (k / scale < x) k += 1;
  return k / scale;
}

export interface Table {
  theta: number[];
  mean: number[];
  lower: number[];
  upper: number[];
}

/** The rounded table: the mean at Δ = 0 to the nearest stored decimal, the mixed tail points down and up. */
export function buildTable(en: Enumeration, mixture: Mixture, nodes: readonly number[] = tableNodes(), tail: number = TABLE.TAIL): { table: Table; raw: Table } {
  const mean: number[] = [];
  const lower: number[] = [];
  const upper: number[] = [];
  for (const t of nodes) {
    mean.push(meanEap(en, vectorProbs(en, t)));
    const tp = tailPoints(en, mixedProbs(en, t, mixture), tail);
    lower.push(tp.lower);
    upper.push(tp.upper);
  }
  const raw = { theta: [...nodes], mean, lower, upper };
  for (const key of ["mean", "lower", "upper"] as const) {
    if (raw[key].some((x, i) => i > 0 && x < (raw[key][i - 1] as number))) throw new Error(`the exact ${key} curve falls somewhere; the enumeration is wrong`);
  }
  return { table: { theta: [...nodes], mean: mean.map(roundNearest), lower: lower.map(roundDown), upper: upper.map(roundUp) }, raw };
}

/** The corrected estimate of every vector (in EAP order) under `table`. */
export function correctedAll(en: Enumeration, table: Table): CorrectedEstimate[] {
  return Array.from(en.eap, (e) => correctEstimate(e, table, table.theta));
}

/** Whether the interval of a corrected estimate covers θ (open ends cover everything beyond them). */
export function covers(c: CorrectedEstimate, theta: number): boolean {
  return (c.lo.bound === "atOrBelow" || c.lo.value <= theta) && (c.hi.bound === "atOrAbove" || theta <= c.hi.value);
}

/** Exact coverage of the table's interval at true θ when the data arise at θ + Δ, Δ from the mixture. */
export function coverageAt(en: Enumeration, corrected: readonly CorrectedEstimate[], theta: number, mixture: Mixture): number {
  const p = mixedProbs(en, theta, mixture);
  let s = 0;
  corrected.forEach((c, v) => {
    if (covers(c, theta)) s += p[v] as number;
  });
  return s;
}

/** E[θ*] − θ at θ and Δ = 0, exact. */
export function biasAt(en: Enumeration, corrected: readonly CorrectedEstimate[], theta: number): number {
  const p = vectorProbs(en, theta);
  let s = 0;
  corrected.forEach((c, v) => (s += (p[v] as number) * c.theta.value));
  return s - theta;
}

/**
 * Marginal reliability of θ* at Δ = 0, error-variance form, θ ~ N(0, 1) on
 * the quadrature grid (normalised weights): 1 − E[(θ* − θ)²] / Var(θ). Also
 * the shares of sittings with an open lower or upper interval end.
 */
export function marginal(en: Enumeration, corrected: readonly CorrectedEstimate[], quadrature: Quadrature): { reliability: number; openLower: number; openUpper: number; openEither: number } {
  const grid = makeGrid(quadrature.min, quadrature.max, quadrature.points);
  const raw = grid.map((t) => Math.exp(-0.5 * t * t));
  const total = raw.reduce((s, x) => s + x, 0);
  const w = raw.map((x) => x / total);
  let m1 = 0;
  let m2 = 0;
  grid.forEach((t, q) => {
    m1 += (w[q] as number) * t;
    m2 += (w[q] as number) * t * t;
  });
  // Σ_q w_q P(v | θ_q) (θ* − θ_q)² = Σ_v θ*² P̄(v) − 2 θ* Σ_q w_q θ_q P(v | θ_q) + Σ_q w_q θ_q² P(v | θ_q).
  const p0 = new Float64Array(en.eap.length);
  const p1 = new Float64Array(en.eap.length);
  const p2 = new Float64Array(en.eap.length);
  grid.forEach((t, q) => {
    const wq = w[q] as number;
    addVectorProbs(en, t, wq, p0);
    addVectorProbs(en, t, wq * t, p1);
    addVectorProbs(en, t, wq * t * t, p2);
  });
  let mse = 0;
  let openLower = 0;
  let openUpper = 0;
  let openEither = 0;
  corrected.forEach((c, v) => {
    const s = c.theta.value;
    mse += s * s * (p0[v] as number) - 2 * s * (p1[v] as number) + (p2[v] as number);
    const lo = c.lo.bound === "atOrBelow";
    const hi = c.hi.bound === "atOrAbove";
    if (lo) openLower += p0[v] as number;
    if (hi) openUpper += p0[v] as number;
    if (lo || hi) openEither += p0[v] as number;
  });
  return { reliability: 1 - mse / (m2 - m1 * m1), openLower, openUpper, openEither };
}

/** H7: every coverage, rounded to `TABLE.DECIMALS`, is at least `TABLE.MIN_COVERAGE`; returns the smallest row. */
export function checkH7(rows: readonly { theta: number; coverage: number }[]): { theta: number; coverage: number } {
  const worst = rows.reduce((a, b) => (b.coverage < a.coverage ? b : a));
  if (roundNearest(worst.coverage) < TABLE.MIN_COVERAGE) {
    throw new HardStop("H7", `exact coverage ${roundNearest(worst.coverage)} at θ ${worst.theta} is below ${TABLE.MIN_COVERAGE}`);
  }
  return worst;
}
