/**
 * Statistics for the validation analysis (#49): the normal distribution,
 * multiple-testing corrections and the detectable difference of the
 * pre-registered rule.
 */

/**
 * Complementary error function, Chebyshev fit with fractional error below
 * 1.2e-7 everywhere (Press et al., Numerical Recipes, `erfcc`).
 */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

/** Standard normal distribution function Φ. */
export function normalCdf(x: number): number {
  return 0.5 * erfc(-x / Math.SQRT2);
}

/** Two-sided p-value of a standard normal statistic: 2(1 − Φ(|z|)). */
export function twoSidedP(z: number): number {
  return erfc(Math.abs(z) / Math.SQRT2);
}

const A = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
const B = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
const C = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
const D = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];

function poly(c: readonly number[], x: number): number {
  return c.reduce((s, k) => s * x + k, 0);
}

/** Φ⁻¹(p) for 0 < p < 1 (Acklam's rational approximation with one Halley step). */
export function normalQuantile(p: number): number {
  if (!(p > 0 && p < 1)) throw new Error(`normalQuantile: p must be in (0, 1), got ${p}`);
  const low = 0.02425;
  let x: number;
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = poly(C, q) / (poly(D, q) * q + 1);
  } else if (p > 1 - low) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -poly(C, q) / (poly(D, q) * q + 1);
  } else {
    const q = p - 0.5;
    const r = q * q;
    x = (poly(A, r) * q) / (poly(B, r) * r + 1);
  }
  const e = normalCdf(x) - p;
  const u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
  return x - u / (1 + (x * u) / 2);
}

export interface BhResult {
  /** Rejected or not, in the input order. */
  rejected: boolean[];
  /** The final number of rejections k. */
  k: number;
}

/**
 * Benjamini–Hochberg step-up at level q over all of `ps` (m = ps.length): k is
 * the largest r with p₍ᵣ₎ ≤ r·q/m, and the k smallest p-values are rejected.
 */
export function benjaminiHochberg(ps: readonly number[], q: number): BhResult {
  const m = ps.length;
  const sorted = [...ps].sort((x, y) => x - y);
  let k = 0;
  sorted.forEach((p, i) => {
    if (p <= ((i + 1) * q) / m) k = i + 1;
  });
  const cut = k === 0 ? -Infinity : (sorted[k - 1] as number);
  return { rejected: ps.map((p) => k > 0 && p <= cut), k };
}

/** Holm-adjusted p-values, in the input order (report only). */
export function holmAdjusted(ps: readonly number[]): number[] {
  const m = ps.length;
  const order = ps.map((p, i) => [p, i] as const).sort((x, y) => x[0] - y[0]);
  const out = new Array<number>(m).fill(1);
  let running = 0;
  order.forEach(([p, i], rank) => {
    running = Math.max(running, Math.min(1, (m - rank) * p));
    out[i] = running;
  });
  return out;
}

/** |z| a unit needs to be rejected when BH ends with k rejections among m: Φ⁻¹(1 − k·q/(2m)). */
export function zNeeded(m: number, q: number, k: number): number {
  return normalQuantile(1 - (k * q) / (2 * m));
}

/**
 * Smallest observed |D| that BH can reject with k final rejections among m
 * tested units, at the largest possible standard error 0.5/√n.
 */
export function detectable(n: number, m: number, q: number, k: number): number {
  return (zNeeded(m, q, k) * 0.5) / Math.sqrt(n);
}
