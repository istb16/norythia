import { posteriorFromTotals, makeTotalsEap, type Quadrature } from "../symmetry-span/eap.ts";
import { categoryProbs } from "../symmetry-span/gpcm.ts";
import type { BlockItem } from "./totals.ts";

/**
 * The exact-table helpers of the mental rotation task (#13). With one
 * occurrence per block and the a_c known, the EAP depends on a sitting only
 * through its vector of block categories (and in fact only through
 * Σ_c a_c·category_c). Every vector is enumerated once with its EAP; the
 * probability of a vector at θ is the product of the blocks' category
 * probabilities. The figure margin mixes these probabilities over a shift
 * Δ ~ N(0, σ_Δ²) on equally spaced points. No simulation anywhere.
 */

/** Every vector of block categories with its EAP, sorted by EAP once (the order does not depend on θ). */
export interface Enumeration {
  readonly items: readonly Pick<BlockItem, "a" | "b">[];
  /** Number of categories per block (m_c + 1). */
  readonly radix: readonly number[];
  /** cats[v·J + j]: block j's category in vector v, vectors in EAP order. */
  readonly cats: Uint8Array;
  readonly eap: Float64Array;
}

export function enumerateVectors(items: readonly Pick<BlockItem, "a" | "b">[], quadrature: Quadrature): Enumeration {
  const J = items.length;
  const radix = items.map((i) => i.b.length + 1);
  const count = radix.reduce((s, r) => s * r, 1);
  const engine = makeTotalsEap(items, quadrature);
  const ones = items.map(() => 1);
  const raw = new Uint8Array(count * J);
  const eapRaw = new Float64Array(count);
  const t = new Array<number>(J).fill(0);
  for (let v = 0; v < count; v++) {
    let rest = v;
    for (let j = J - 1; j >= 0; j--) {
      t[j] = rest % (radix[j] as number);
      rest = Math.floor(rest / (radix[j] as number));
      raw[v * J + j] = t[j] as number;
    }
    eapRaw[v] = posteriorFromTotals(engine, t, ones).mean;
  }
  const order = Array.from({ length: count }, (_, v) => v).sort((x, y) => (eapRaw[x] as number) - (eapRaw[y] as number) || x - y);
  const cats = new Uint8Array(count * J);
  const eap = new Float64Array(count);
  order.forEach((v, i) => {
    eap[i] = eapRaw[v] as number;
    for (let j = 0; j < J; j++) cats[i * J + j] = raw[v * J + j] as number;
  });
  return { items, radix, cats, eap };
}

/** The probability of every vector (in EAP order) at θ, added into `out` with weight `w`. */
export function addVectorProbs(en: Enumeration, theta: number, w: number, out: Float64Array): void {
  const J = en.items.length;
  const dists = en.items.map((i) => Float64Array.from(categoryProbs(i.a, i.b, theta)));
  const { cats } = en;
  if (J === 4) {
    const [d0, d1, d2, d3] = dists as [Float64Array, Float64Array, Float64Array, Float64Array];
    for (let v = 0, k = 0; v < out.length; v++, k += 4) {
      out[v] = (out[v] as number) + w * (d0[cats[k] as number] as number) * (d1[cats[k + 1] as number] as number) * (d2[cats[k + 2] as number] as number) * (d3[cats[k + 3] as number] as number);
    }
    return;
  }
  for (let v = 0; v < out.length; v++) {
    let p = w;
    for (let j = 0; j < J; j++) p *= (dists[j] as Float64Array)[cats[v * J + j] as number] as number;
    out[v] = (out[v] as number) + p;
  }
}

/** The probability of every vector (in EAP order) at θ. */
export function vectorProbs(en: Enumeration, theta: number): Float64Array {
  const out = new Float64Array(en.eap.length);
  addVectorProbs(en, theta, 1, out);
  return out;
}

/** The figure-shift mixture: `points` equally spaced shifts across ±spanSd·σ with normalised N(0, σ²) weights; σ = 0 is the single shift 0. */
export interface Mixture {
  readonly shifts: readonly number[];
  readonly weights: readonly number[];
}

export function shiftMixture(sigma: number, points: number, spanSd: number): Mixture {
  if (!(sigma >= 0) || !Number.isFinite(sigma)) throw new RangeError(`σ_Δ ${sigma} must be finite and at least 0`);
  if (sigma === 0) return { shifts: [0], weights: [1] };
  if (!Number.isInteger(points) || points < 2) throw new RangeError("a mixture needs at least two points");
  const shifts = Array.from({ length: points }, (_, k) => -spanSd * sigma + (2 * spanSd * sigma * k) / (points - 1));
  const raw = shifts.map((d) => Math.exp(-0.5 * (d / sigma) ** 2));
  const total = raw.reduce((s, x) => s + x, 0);
  return { shifts, weights: raw.map((x) => x / total) };
}

/** The vector probabilities when the data arise at θ + Δ with Δ from the mixture. */
export function mixedProbs(en: Enumeration, theta: number, mixture: Mixture): Float64Array {
  const out = new Float64Array(en.eap.length);
  mixture.shifts.forEach((d, k) => addVectorProbs(en, theta + d, mixture.weights[k] as number, out));
  return out;
}

/** The mean EAP under `probs`. */
export function meanEap(en: Enumeration, probs: Float64Array): number {
  let mean = 0;
  for (let v = 0; v < en.eap.length; v++) mean += (probs[v] as number) * (en.eap[v] as number);
  return mean;
}

/** Tail points of the EAP under `probs`: lower = smallest value with P(EAP ≤ v) > tail, upper = largest with P(EAP ≥ v) > tail. */
export function tailPoints(en: Enumeration, probs: Float64Array, tail: number): { lower: number; upper: number } {
  const { eap } = en;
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
  return { lower, upper };
}
