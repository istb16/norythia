import { correctEstimate, type CorrectedEstimate } from "../../src/core/irt/correction.ts";
import { HardStop } from "./dataset.ts";
import { GRID, prob } from "./estimate.ts";
import { summedScoreProbs } from "./fit.ts";
import { TABLE } from "./rule.ts";

/**
 * The summed-score EAP of the vocabulary task (#13), its exact correction
 * table, coverage (H7), reliability (A3) and bias (A4). The shown θ is the
 * EAP of the summed score over the 30 items under θ ~ N(0, 1) on the grid
 * (normalised weights); at each true θ the distribution of the summed score
 * is exact (Lord–Wingersky), so every quantity is a sum over the 31 scores.
 */

export interface ItemParams {
  readonly a: number;
  readonly b: number;
}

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
/** The largest stored decimal at most `x`. */
export function roundDown(x: number): number {
  let k = Math.floor(x * scale);
  if ((k + 1) / scale <= x) k += 1;
  if (k / scale > x) k -= 1;
  return k / scale;
}
/** The smallest stored decimal at least `x`. */
export function roundUp(x: number): number {
  let k = Math.ceil(x * scale);
  if ((k - 1) / scale >= x) k -= 1;
  if (k / scale < x) k += 1;
  return k / scale;
}

/** P(S = s | θ) for s = 0..J. */
export function scoreProbs(items: readonly ItemParams[], theta: number): Float64Array {
  return summedScoreProbs(items.map((i) => prob(i.a, i.b, theta)));
}

/** Normalised N(0, 1) weights on the grid. */
export function priorWeights(grid: readonly number[] = GRID): number[] {
  const raw = grid.map((t) => Math.exp(-0.5 * t * t));
  const s = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / s);
}

/** EAP of θ for each summed score s = 0..J; strictly increasing, or it throws. */
export function scoreEap(items: readonly ItemParams[], grid: readonly number[] = GRID): number[] {
  const w = priorWeights(grid);
  const num = new Float64Array(items.length + 1);
  const den = new Float64Array(items.length + 1);
  grid.forEach((t, q) => {
    const d = scoreProbs(items, t);
    for (let s = 0; s < d.length; s++) {
      num[s] = (num[s] as number) + (w[q] as number) * (d[s] as number) * t;
      den[s] = (den[s] as number) + (w[q] as number) * (d[s] as number);
    }
  });
  const eap = Array.from(num, (v, s) => v / (den[s] as number));
  if (eap.some((e, s) => s > 0 && !(e > (eap[s - 1] as number)))) throw new Error("the summed-score EAP does not increase with the score");
  return eap;
}

export interface Table {
  theta: number[];
  mean: number[];
  lower: number[];
  upper: number[];
}

/** The `tail` points of the EAP at θ (the EAP values increase with the score). */
export function tailPoints(eap: readonly number[], probs: ArrayLike<number>, tail: number): { lower: number; upper: number } {
  let lower = Number.NaN;
  let cum = 0;
  for (let s = 0; s < eap.length; s++) {
    cum += probs[s] as number;
    if (cum > tail) {
      lower = eap[s] as number;
      break;
    }
  }
  let upper = Number.NaN;
  cum = 0;
  for (let s = eap.length - 1; s >= 0; s--) {
    cum += probs[s] as number;
    if (cum > tail) {
      upper = eap[s] as number;
      break;
    }
  }
  return { lower, upper };
}

/** The rounded table: the mean EAP to the nearest stored decimal, the tail points down and up. */
export function buildTable(items: readonly ItemParams[], eap: readonly number[], nodes: readonly number[] = tableNodes(), tail: number = TABLE.TAIL): { table: Table; raw: Table } {
  const mean: number[] = [];
  const lower: number[] = [];
  const upper: number[] = [];
  for (const t of nodes) {
    const p = scoreProbs(items, t);
    mean.push(eap.reduce((s, e, k) => s + e * (p[k] as number), 0));
    const tp = tailPoints(eap, p, tail);
    lower.push(tp.lower);
    upper.push(tp.upper);
  }
  const raw = { theta: [...nodes], mean, lower, upper };
  for (const key of ["mean", "lower", "upper"] as const) {
    if (raw[key].some((v, i) => i > 0 && v < (raw[key][i - 1] as number))) throw new Error(`the exact ${key} curve falls somewhere`);
  }
  return { table: { theta: [...nodes], mean: mean.map(roundNearest), lower: lower.map(roundDown), upper: upper.map(roundUp) }, raw };
}

/** The corrected estimate of every summed score under `table`. */
export function correctedAll(eap: readonly number[], table: Table): CorrectedEstimate[] {
  return eap.map((e) => correctEstimate(e, table, table.theta));
}

/** Whether the interval of a corrected estimate covers θ (open ends cover everything beyond them). */
export function covers(c: CorrectedEstimate, theta: number): boolean {
  return (c.lo.bound === "atOrBelow" || c.lo.value <= theta) && (c.hi.bound === "atOrAbove" || theta <= c.hi.value);
}

/** Exact coverage of the interval at true θ. */
export function coverageAt(items: readonly ItemParams[], corrected: readonly CorrectedEstimate[], theta: number): number {
  const p = scoreProbs(items, theta);
  return corrected.reduce((s, c, k) => s + (covers(c, theta) ? (p[k] as number) : 0), 0);
}

/** E[θ*] − θ at θ, exact. */
export function biasAt(items: readonly ItemParams[], corrected: readonly CorrectedEstimate[], theta: number): number {
  const p = scoreProbs(items, theta);
  return corrected.reduce((s, c, k) => s + (p[k] as number) * c.theta.value, 0) - theta;
}

/**
 * Marginal reliability of θ*, error-variance form, θ ~ N(0, 1) on the grid
 * (normalised weights): 1 − E[(θ* − θ)²] / Var(θ). Also the shares of
 * sittings with an open lower or upper interval end, and the shares at the
 * lowest and the highest score.
 */
export function marginal(items: readonly ItemParams[], corrected: readonly CorrectedEstimate[], grid: readonly number[] = GRID): { reliability: number; openLower: number; openUpper: number; openEither: number; floor: number; ceiling: number } {
  const w = priorWeights(grid);
  let m1 = 0;
  let m2 = 0;
  let mse = 0;
  const p0 = new Float64Array(corrected.length);
  grid.forEach((t, q) => {
    const wq = w[q] as number;
    m1 += wq * t;
    m2 += wq * t * t;
    const p = scoreProbs(items, t);
    corrected.forEach((c, k) => {
      mse += wq * (p[k] as number) * (c.theta.value - t) ** 2;
      p0[k] = (p0[k] as number) + wq * (p[k] as number);
    });
  });
  let openLower = 0;
  let openUpper = 0;
  let openEither = 0;
  corrected.forEach((c, k) => {
    const lo = c.lo.bound === "atOrBelow";
    const hi = c.hi.bound === "atOrAbove";
    if (lo) openLower += p0[k] as number;
    if (hi) openUpper += p0[k] as number;
    if (lo || hi) openEither += p0[k] as number;
  });
  return { reliability: 1 - mse / (m2 - m1 * m1), openLower, openUpper, openEither, floor: p0[0] as number, ceiling: p0[corrected.length - 1] as number };
}

/** H7: every coverage, rounded to `TABLE.DECIMALS`, is at least `TABLE.MIN_COVERAGE`; returns the smallest row. */
export function checkH7(rows: readonly { theta: number; coverage: number }[]): { theta: number; coverage: number } {
  const worst = rows.reduce((a, b) => (b.coverage < a.coverage ? b : a));
  if (roundNearest(worst.coverage) < TABLE.MIN_COVERAGE) {
    throw new HardStop("H7", `exact coverage ${roundNearest(worst.coverage)} at θ ${worst.theta} is below ${TABLE.MIN_COVERAGE}`);
  }
  return worst;
}
