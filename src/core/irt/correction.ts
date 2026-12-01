import type { CorrectionFile, CorrectionForm, Model } from "../data/schemas.ts";
import { formOrder, type FormItem } from "../session/form.ts";
import type { ItemParams } from "./types.ts";

/** Which bound a value reached, if any: it stands for "this or above" or "this or below". */
export type ScoreBound = "atOrAbove" | "atOrBelow" | null;

/** A value on the θ scale, and whether it stands for everything beyond it. */
export interface ThetaPoint {
  value: number;
  bound: ScoreBound;
}

/**
 * The corrected θ and its interval. The lower end is open (reaches down
 * without limit) exactly when its bound is `atOrBelow`, the upper end exactly
 * when its bound is `atOrAbove`.
 */
export interface CorrectedEstimate {
  theta: ThetaPoint;
  lo: ThetaPoint;
  hi: ThetaPoint;
}

/**
 * Value of the piecewise linear `curve` given at the nodes `theta`, at `t`.
 * Outside the nodes it keeps the end value.
 */
export function curveAt(curve: readonly number[], theta: readonly number[], t: number): number {
  const last = theta.length - 1;
  if (last < 0 || curve.length !== theta.length) throw new RangeError("the curve and its nodes differ in length");
  if (Number.isNaN(t)) return NaN;
  if (t <= (theta[0] as number)) return curve[0] as number;
  if (t >= (theta[last] as number)) return curve[last] as number;
  let k = 1;
  while ((theta[k] as number) < t) k += 1;
  const t0 = theta[k - 1] as number;
  const t1 = theta[k] as number;
  const y0 = curve[k - 1] as number;
  const y1 = curve[k] as number;
  if (t === t1) return y1;
  return y0 + ((t - t0) / (t1 - t0)) * (y1 - y0);
}

/**
 * Maps a session's EAP `eap` back through the form's simulated tables.
 *
 * θ* is the smallest θ whose mean EAP m(θ) (linear between nodes) reaches
 * `eap`; at or beyond the end values of m it is the end node with its bound.
 *
 * The interval inverts the 2.5% and 97.5% quantile curves ℓ and u, with ends
 * snapped outward to nodes: the upper end is the node after the last one with
 * ℓ ≤ eap, the lower end the node before the first one with u ≥ eap. When no
 * node has ℓ ≤ eap, everything is "at or below" the first node; when no node
 * has u ≥ eap, everything is "at or above" the last one.
 *
 * Throws on NaN; ±∞ fall in the two empty cases.
 */
export function correctEstimate(eap: number, form: Pick<CorrectionForm, "mean" | "lower" | "upper">, theta: readonly number[]): CorrectedEstimate {
  if (Number.isNaN(eap)) throw new RangeError("the EAP is NaN");
  const last = theta.length - 1;
  const { mean, lower, upper } = form;
  if (last < 1 || mean.length !== theta.length || lower.length !== theta.length || upper.length !== theta.length) {
    throw new RangeError("the correction tables and their nodes differ in length");
  }
  const first = theta[0] as number;
  const end = theta[last] as number;
  const below = (): ThetaPoint => ({ value: first, bound: "atOrBelow" });
  const above = (): ThetaPoint => ({ value: end, bound: "atOrAbove" });
  const at = (k: number): ThetaPoint => ({ value: theta[k] as number, bound: null });

  let point: ThetaPoint;
  if (eap <= (mean[0] as number)) {
    point = below();
  } else if (eap >= (mean[last] as number)) {
    point = above();
  } else {
    let k = 1;
    while ((mean[k] as number) < eap) k += 1;
    // mean[k − 1] < eap ≤ mean[k], so the segment is not flat.
    const m0 = mean[k - 1] as number;
    const m1 = mean[k] as number;
    const t0 = theta[k - 1] as number;
    const t1 = theta[k] as number;
    point = { value: eap === m1 ? t1 : t0 + ((eap - m0) / (m1 - m0)) * (t1 - t0), bound: null };
  }

  // Upper end: the last node with lower ≤ eap.
  let k = last;
  while (k >= 0 && (lower[k] as number) > eap) k -= 1;
  const hi = k < 0 ? below() : k === last ? above() : at(k + 1);

  // Lower end: the first node with upper ≥ eap.
  let i = 0;
  while (i <= last && (upper[i] as number) < eap) i += 1;
  const lo = i > last ? above() : i === 0 ? below() : at(i - 1);

  return { theta: point, lo, hi };
}

/** Session seeds whose form orders go into `inputsHash`: the ends and one more. */
export const FORM_ORDER_FINGERPRINT_SEEDS = [0, 1, 4294967295] as const;

/** The form order function, replaceable in tests. */
export type FormOrderFn = (items: readonly FormItem[], seed: number, blockSize: number) => string[];

const FNV64_OFFSET_HI = 0xcbf29ce4;
const FNV64_OFFSET_LO = 0x84222325;
/** The 64-bit FNV prime is 2^40 + 0x1b3. */
const FNV64_PRIME_LO = 0x1b3;

const hex8 = (word: number) => (word >>> 0).toString(16).padStart(8, "0");

/**
 * 64-bit FNV-1a over the UTF-8 bytes of `text`, computed in two 32-bit words,
 * as 16 hex digits. It detects drift and hand edits, not deliberate tampering.
 */
export function fnv1a64(text: string): string {
  let hi = FNV64_OFFSET_HI;
  let lo = FNV64_OFFSET_LO;
  for (const byte of new TextEncoder().encode(text)) {
    lo = (lo ^ byte) >>> 0;
    // (hi·2^32 + lo)·(2^40 + 0x1b3) mod 2^64. lo·0x1b3 < 2^41 stays exact.
    const low = lo * FNV64_PRIME_LO;
    const carry = Math.floor(low / 4294967296);
    hi = (Math.imul(hi, FNV64_PRIME_LO) + carry + Math.imul(lo, 256)) >>> 0;
    lo = low >>> 0;
  }
  return hex8(hi) + hex8(lo);
}

function byId(x: { id: string }, y: { id: string }): number {
  return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
}

/**
 * Hash of everything the correction tables depend on: every item's id and
 * parameters in id order, the quadrature, the form constants, and the form
 * orders of a few fixed seeds, so a change to `formOrder` or the generator
 * behind it changes the hash too. The bank size must be a multiple of
 * `blockSize`.
 */
export function correctionInputsHash(
  items: readonly ItemParams[],
  model: Pick<Model, "quadrature" | "form">,
  order: FormOrderFn = formOrder,
): string {
  const { quadrature, form } = model;
  const canonical = JSON.stringify([
    "correction-inputs-v1",
    [...items].sort(byId).map((i) => [i.id, i.a, i.b, i.c]),
    [quadrature.min, quadrature.max, quadrature.points],
    [form.blockSize, form.shortBlocks],
    FORM_ORDER_FINGERPRINT_SEEDS.map((seed) => order(items, seed, form.blockSize)),
  ]);
  return fnv1a64(canonical);
}

/** Hash of the tables themselves: the method constants, the nodes and both forms' curves. */
export function correctionTablesHash(file: Pick<CorrectionFile, "method" | "theta" | "forms">): string {
  const { seed, replications, tail } = file.method;
  const form = (f: CorrectionFile["forms"]["standard"]) => [f.items, f.mean, f.lower, f.upper];
  const canonical = JSON.stringify([
    "correction-tables-v1",
    [seed, replications, tail],
    file.theta,
    form(file.forms.standard),
    form(file.forms.short),
  ]);
  return fnv1a64(canonical);
}
