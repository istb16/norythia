/**
 * Statistics for the validation analysis (#49): the normal distribution,
 * multiple-testing corrections and the detectable difference of the
 * pre-registered rule; correlation, reliability and the bootstrap of the
 * report.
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

// Correlation, reliability and the bootstrap (report only)

/** Normal quantile of the 95% intervals of the report. */
export const Z_95 = 1.96;

export function mean(xs: readonly number[]): number {
  if (xs.length === 0) throw new Error("mean of no values");
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

/** Population variance (divides by n). */
export function variance(xs: readonly number[]): number {
  const m = mean(xs);
  return xs.reduce((s, x) => s + (x - m) * (x - m), 0) / xs.length;
}

/** Pearson's r. */
export function pearson(xs: readonly number[], ys: readonly number[]): number {
  if (xs.length !== ys.length || xs.length < 2) throw new Error("pearson: need two paired samples of length ≥ 2");
  const [mx, my] = [mean(xs), mean(ys)];
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  xs.forEach((x, i) => {
    const dx = x - mx;
    const dy = (ys[i] as number) - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  });
  if (!(sxx > 0 && syy > 0)) throw new Error("pearson: a variable is constant");
  return sxy / Math.sqrt(sxx * syy);
}

export interface Interval {
  estimate: number;
  lo: number;
  hi: number;
}

/** Fisher-z interval of r: tanh(atanh(r) ± z/√(n − 3)). */
export function fisherInterval(r: number, n: number, z = Z_95): Interval {
  if (n <= 3) throw new Error("fisherInterval: n must exceed 3");
  const centre = Math.atanh(r);
  const half = z / Math.sqrt(n - 3);
  return { estimate: r, lo: Math.tanh(centre - half), hi: Math.tanh(centre + half) };
}

/** Pearson's r with its Fisher-z interval. */
export function correlation(xs: readonly number[], ys: readonly number[], z = Z_95): Interval & { n: number } {
  return { ...fisherInterval(pearson(xs, ys), xs.length, z), n: xs.length };
}

/** Cronbach's α of a persons × items score matrix (population variances). */
export function cronbachAlpha(scores: readonly (readonly number[])[]): number {
  const k = scores[0]?.length ?? 0;
  if (scores.length < 2 || k < 2 || scores.some((row) => row.length !== k)) {
    throw new Error("cronbachAlpha: need at least 2 persons and 2 items in a full matrix");
  }
  const itemVariance = Array.from({ length: k }, (_, j) => variance(scores.map((row) => row[j] as number)));
  const totalVariance = variance(scores.map((row) => row.reduce((s, x) => s + x, 0)));
  if (!(totalVariance > 0)) throw new Error("cronbachAlpha: the total score is constant");
  return (k / (k - 1)) * (1 - itemVariance.reduce((s, v) => s + v, 0) / totalVariance);
}

/** r corrected for the unreliability of both measures: r / √(relX·relY). Indicative only. */
export function disattenuate(r: number, relX: number, relY: number): number {
  if (!(relX > 0 && relY > 0)) throw new Error("disattenuate: reliabilities must be positive");
  return r / Math.sqrt(relX * relY);
}

/** Quantile of sorted values with linear interpolation between order statistics (type 7). */
export function quantile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) throw new Error("quantile of no values");
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  const x = sorted[lo] as number;
  return x + (h - lo) * ((sorted[hi] as number) - x);
}

export interface BootstrapOptions {
  reps: number;
  /** Replicate r draws its n indices from `rngFor(r)`. */
  rngFor: (r: number) => () => number;
  /** Coverage of the percentile interval. */
  level?: number;
}

/**
 * Percentile bootstrap over n units: each replicate resamples n indices with
 * replacement and evaluates `statistic` on them. The estimate is the statistic
 * on the original indices 0…n−1.
 */
export function bootstrap(n: number, statistic: (indices: readonly number[]) => number, options: BootstrapOptions): Interval {
  const level = options.level ?? 0.95;
  const original = Array.from({ length: n }, (_, i) => i);
  const values: number[] = [];
  for (let r = 0; r < options.reps; r++) {
    const rng = options.rngFor(r);
    values.push(statistic(original.map(() => Math.min(n - 1, Math.floor(rng() * n)))));
  }
  values.sort((x, y) => x - y);
  const tail = (1 - level) / 2;
  return { estimate: statistic(original), lo: quantile(values, tail), hi: quantile(values, 1 - tail) };
}
