import { correctEstimate, type CorrectedEstimate } from "../../src/core/irt/correction.ts";
import { eapFromTotals, makeTotalsEap, type Quadrature } from "../../src/core/symmetry-span/eap.ts";
import { categoryProbs, makeGrid, type SetSizeItem } from "../../src/core/symmetry-span/gpcm.ts";
import { TABLE } from "./rule.ts";

/**
 * The exact correction table of the symmetry span task (#13). With the a_k
 * known, the EAP depends only on the per-set-size totals of model categories
 * (src/core/symmetry-span/eap.ts), each in 0..n·m_k. The probability of a
 * total at θ is the single-trial category distribution convolved n times, and
 * a vector of totals has the product of those probabilities. Every quantity
 * here — the table's mean and tail points, coverage, reliability and bias —
 * is a sum over all vectors, with no simulation.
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

/** Distribution of the sum of `n` independent draws from `p` (over 0..n·m). */
export function convolvePower(p: readonly number[], n: number): number[] {
  let out = [1];
  for (let r = 0; r < n; r++) {
    const next = new Array<number>(out.length + p.length - 1).fill(0);
    out.forEach((x, i) => p.forEach((y, j) => (next[i + j] = (next[i + j] as number) + x * y)));
    out = next;
  }
  return out;
}

/** Every vector of totals with its EAP, the vectors sorted by EAP once (the order does not depend on θ). */
export interface Enumeration {
  items: readonly SetSizeItem[];
  occurrences: number;
  /** Number of totals per item (n·m_k + 1). */
  radix: number[];
  /** totals[v·J + j]: total of item j in vector v, vectors in EAP order. */
  totals: Int32Array;
  eap: Float64Array;
}

export function enumerate(items: readonly SetSizeItem[], quadrature: Quadrature, occurrences: number): Enumeration {
  const J = items.length;
  const radix = items.map((i) => occurrences * i.b.length + 1);
  const count = radix.reduce((s, r) => s * r, 1);
  const engine = makeTotalsEap(items, quadrature);
  const counts = items.map(() => occurrences);
  const raw = new Int32Array(count * J);
  const eapRaw = new Float64Array(count);
  const t = new Array<number>(J).fill(0);
  for (let v = 0; v < count; v++) {
    let rest = v;
    for (let j = J - 1; j >= 0; j--) {
      t[j] = rest % (radix[j] as number);
      rest = Math.floor(rest / (radix[j] as number));
      raw[v * J + j] = t[j] as number;
    }
    eapRaw[v] = eapFromTotals(engine, t, counts);
  }
  const order = Array.from({ length: count }, (_, v) => v).sort((x, y) => (eapRaw[x] as number) - (eapRaw[y] as number) || x - y);
  const totals = new Int32Array(count * J);
  const eap = new Float64Array(count);
  order.forEach((v, i) => {
    eap[i] = eapRaw[v] as number;
    for (let j = 0; j < J; j++) totals[i * J + j] = raw[v * J + j] as number;
  });
  return { items, occurrences, radix, totals, eap };
}

/** The probability of every vector (in EAP order) at θ. */
export function vectorProbs(en: Enumeration, theta: number): Float64Array {
  const J = en.items.length;
  const dists = en.items.map((i) => convolvePower(categoryProbs(i.a, i.b, theta), en.occurrences));
  const out = new Float64Array(en.eap.length);
  for (let v = 0; v < out.length; v++) {
    let p = 1;
    for (let j = 0; j < J; j++) p *= (dists[j] as number[])[en.totals[v * J + j] as number] as number;
    out[v] = p;
  }
  return out;
}

/** Mean of the EAP and its tail points at θ: lower = smallest value with P(EAP ≤ v) > tail, upper = largest with P(EAP ≥ v) > tail. */
export function nodeSummary(en: Enumeration, probs: Float64Array, tail: number): { mean: number; lower: number; upper: number } {
  const { eap } = en;
  let mean = 0;
  for (let v = 0; v < eap.length; v++) mean += (probs[v] as number) * (eap[v] as number);
  let lower = NaN;
  let cum = 0;
  for (let v = 0; v < eap.length; v++) {
    cum += probs[v] as number;
    // Ties: the whole run of an equal value counts before comparing.
    if (v + 1 < eap.length && eap[v + 1] === eap[v]) continue;
    if (cum > tail) {
      lower = eap[v] as number;
      break;
    }
  }
  let upper = NaN;
  cum = 0;
  for (let v = eap.length - 1; v >= 0; v--) {
    cum += probs[v] as number;
    if (v > 0 && eap[v - 1] === eap[v]) continue;
    if (cum > tail) {
      upper = eap[v] as number;
      break;
    }
  }
  return { mean, lower, upper };
}

const scale = 10 ** TABLE.DECIMALS;
export const roundNearest = (x: number) => Math.round(x * scale) / scale;
/**
 * The largest stored decimal at most `x`. `x * scale` can land just below an
 * integer (0.0003 · 10⁴ = 2.9999999999999996), so the step is checked both
 * ways against `x` itself.
 */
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

/** The rounded table: mean to the nearest stored decimal, lower down, upper up. */
export function buildTable(en: Enumeration, nodes: readonly number[] = tableNodes(), tail: number = TABLE.TAIL): { table: Table; raw: Table } {
  const rows = nodes.map((t) => nodeSummary(en, vectorProbs(en, t), tail));
  const raw = { theta: [...nodes], mean: rows.map((r) => r.mean), lower: rows.map((r) => r.lower), upper: rows.map((r) => r.upper) };
  for (const key of ["mean", "lower", "upper"] as const) {
    if (raw[key].some((x, i) => i > 0 && x < (raw[key][i - 1] as number))) throw new Error(`the exact ${key} curve falls somewhere; the enumeration is wrong`);
  }
  return { table: { theta: [...nodes], mean: raw.mean.map(roundNearest), lower: raw.lower.map(roundDown), upper: raw.upper.map(roundUp) }, raw };
}

/** The corrected estimate of every vector (in EAP order) under `table`. */
export function correctedAll(en: Enumeration, table: Table): CorrectedEstimate[] {
  return Array.from(en.eap, (e) => correctEstimate(e, table, table.theta));
}

/** Whether the interval of a corrected estimate covers θ (open ends cover everything beyond them). */
export function covers(c: CorrectedEstimate, theta: number): boolean {
  return (c.lo.bound === "atOrBelow" || c.lo.value <= theta) && (c.hi.bound === "atOrAbove" || theta <= c.hi.value);
}

/** Exact coverage of the table's interval at θ. */
export function coverageAt(en: Enumeration, corrected: readonly CorrectedEstimate[], theta: number): number {
  const p = vectorProbs(en, theta);
  let s = 0;
  corrected.forEach((c, v) => {
    if (covers(c, theta)) s += p[v] as number;
  });
  return s;
}

/** E[θ*] − θ at θ, exact. */
export function biasAt(en: Enumeration, corrected: readonly CorrectedEstimate[], theta: number): number {
  const p = vectorProbs(en, theta);
  let s = 0;
  corrected.forEach((c, v) => (s += (p[v] as number) * c.theta.value));
  return s - theta;
}

/**
 * Marginal reliability of θ*, error-variance form, θ ~ N(0, 1): exact over
 * vectors, with θ integrated on the pre-registered quadrature grid
 * (normalised N(0, 1) weights):
 *   1 − E[(θ* − θ)²] / Var(θ).
 * Also the shares of sittings with an open lower or upper interval end.
 */
export function marginal(en: Enumeration, corrected: readonly CorrectedEstimate[], quadrature: Quadrature): { reliability: number; openLower: number; openUpper: number; openEither: number } {
  const grid = makeGrid(quadrature.min, quadrature.max, quadrature.points);
  const raw = grid.map((t) => Math.exp(-0.5 * t * t));
  const total = raw.reduce((s, x) => s + x, 0);
  const w = raw.map((x) => x / total);
  let mse = 0;
  let m1 = 0;
  let m2 = 0;
  let openLower = 0;
  let openUpper = 0;
  let openEither = 0;
  grid.forEach((t, q) => {
    const wq = w[q] as number;
    m1 += wq * t;
    m2 += wq * t * t;
    const p = vectorProbs(en, t);
    corrected.forEach((c, v) => {
      const pv = wq * (p[v] as number);
      mse += pv * (c.theta.value - t) ** 2;
      const lo = c.lo.bound === "atOrBelow";
      const hi = c.hi.bound === "atOrAbove";
      if (lo) openLower += pv;
      if (hi) openUpper += pv;
      if (lo || hi) openEither += pv;
    });
  });
  return { reliability: 1 - mse / (m2 - m1 * m1), openLower, openUpper, openEither };
}
