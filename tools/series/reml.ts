import { readDifficulties, readQMatrix } from "./dataset.ts";
import { designRow } from "./difficulty.ts";
import { REML, SCORED_MODELS } from "./rule.ts";

/**
 * REML fit of y_i = X_i·β + u_g(i) + e_i with u_g ~ N(0, τ²) and e ~ N(0, σ_w²)
 * (#13): the variance components of the item-prediction error. V is block
 * diagonal with compound-symmetry blocks, so V⁻¹ and log|V| are computed per
 * group in closed form.
 */
export interface RemlData {
  y: readonly number[];
  /** Design rows, all the same length p. */
  x: readonly (readonly number[])[];
  /** Group index of each row (0..G−1). */
  group: readonly number[];
}

export interface RemlBounds {
  tauMin: number;
  tauMax: number;
  sigmaMin: number;
  sigmaMax: number;
  tauTol: number;
  sigmaTol: number;
}

export const RULE_BOUNDS: RemlBounds = Object.freeze({
  tauMin: REML.TAU_MIN,
  tauMax: REML.TAU_MAX,
  sigmaMin: REML.SIGMA_W_MIN,
  sigmaMax: REML.SIGMA_W_MAX,
  tauTol: REML.TAU_TOL,
  sigmaTol: REML.SIGMA_W_TOL,
});

/** Lower-triangular Cholesky factor of a symmetric positive definite matrix, or null. */
function cholesky(a: readonly (readonly number[])[]): number[][] | null {
  const n = a.length;
  const l = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = a[i]?.[j] ?? NaN;
      for (let k = 0; k < j; k++) s -= (l[i]?.[k] ?? 0) * (l[j]?.[k] ?? 0);
      if (i === j) {
        if (!(s > 0)) return null;
        (l[i] as number[])[i] = Math.sqrt(s);
      } else {
        (l[i] as number[])[j] = s / (l[j]?.[j] ?? NaN);
      }
    }
  }
  return l;
}

/** Solves L·Lᵀ·x = b. */
function cholSolve(l: readonly (readonly number[])[], b: readonly number[]): number[] {
  const n = l.length;
  const z = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let s = b[i] ?? NaN;
    for (let k = 0; k < i; k++) s -= (l[i]?.[k] ?? 0) * (z[k] ?? 0);
    z[i] = s / (l[i]?.[i] ?? NaN);
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = z[i] ?? NaN;
    for (let k = i + 1; k < n; k++) s -= (l[k]?.[i] ?? 0) * (x[k] ?? 0);
    x[i] = s / (l[i]?.[i] ?? NaN);
  }
  return x;
}

interface Groups {
  p: number;
  n: number;
  sizes: number[];
  /** Per group: XᵀX, Xᵀ1, Xᵀy, 1ᵀy, yᵀy. */
  xx: number[][][];
  x1: number[][];
  xy: number[][];
  y1: number[];
  yy: number[];
}

function groupSums(data: RemlData): Groups {
  const p = data.x[0]?.length ?? 0;
  const g = Math.max(...data.group) + 1;
  const zeros = () => new Array<number>(p).fill(0);
  const out: Groups = {
    p,
    n: data.y.length,
    sizes: new Array<number>(g).fill(0),
    xx: Array.from({ length: g }, () => Array.from({ length: p }, zeros)),
    x1: Array.from({ length: g }, zeros),
    xy: Array.from({ length: g }, zeros),
    y1: new Array<number>(g).fill(0),
    yy: new Array<number>(g).fill(0),
  };
  data.y.forEach((y, i) => {
    const j = data.group[i] ?? -1;
    const x = data.x[i] ?? [];
    if (x.length !== p || j < 0) throw new Error(`row ${i}: bad design row or group`);
    out.sizes[j] = (out.sizes[j] ?? 0) + 1;
    out.y1[j] = (out.y1[j] ?? 0) + y;
    out.yy[j] = (out.yy[j] ?? 0) + y * y;
    for (let a = 0; a < p; a++) {
      const xa = x[a] ?? NaN;
      (out.x1[j] as number[])[a] = (out.x1[j]?.[a] ?? 0) + xa;
      (out.xy[j] as number[])[a] = (out.xy[j]?.[a] ?? 0) + xa * y;
      for (let b = 0; b < p; b++) (out.xx[j]?.[a] as number[])[b] = (out.xx[j]?.[a]?.[b] ?? 0) + xa * (x[b] ?? NaN);
    }
  });
  if (out.sizes.some((s) => s === 0)) throw new Error("a group has no rows");
  return out;
}

interface Gls {
  logLik: number;
  beta: number[];
}

/** REML log-likelihood (without the constant) and the GLS β at (τ, σ). */
function evaluate(s: Groups, tau: number, sigma: number): Gls {
  const t2 = tau * tau;
  const s2 = sigma * sigma;
  const { p } = s;
  const a = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b = new Array<number>(p).fill(0);
  let yVy = 0;
  let logDetV = 0;
  s.sizes.forEach((n, j) => {
    const gamma = t2 / (s2 + n * t2);
    logDetV += n * Math.log(s2) + Math.log1p((n * t2) / s2);
    const x1 = s.x1[j] ?? [];
    const y1 = s.y1[j] ?? 0;
    yVy += ((s.yy[j] ?? 0) - gamma * y1 * y1) / s2;
    for (let r = 0; r < p; r++) {
      b[r] = (b[r] ?? 0) + ((s.xy[j]?.[r] ?? 0) - gamma * (x1[r] ?? 0) * y1) / s2;
      for (let c = 0; c < p; c++) {
        (a[r] as number[])[c] = (a[r]?.[c] ?? 0) + ((s.xx[j]?.[r]?.[c] ?? 0) - gamma * (x1[r] ?? 0) * (x1[c] ?? 0)) / s2;
      }
    }
  });
  const l = cholesky(a);
  if (!l) throw new Error("XᵀV⁻¹X is not positive definite (the design is rank deficient)");
  const beta = cholSolve(l, b);
  const logDetA = 2 * l.reduce((acc, row, i) => acc + Math.log(row[i] ?? NaN), 0);
  const quad = yVy - beta.reduce((acc, x, i) => acc + x * (b[i] ?? NaN), 0);
  return { logLik: -0.5 * (logDetV + logDetA + quad), beta };
}

/** Golden-section search for the maximum of `f` on [lo, hi], to an interval shorter than `tol`. */
export function goldenMax(f: (x: number) => number, lo: number, hi: number, tol: number): { x: number; value: number } {
  const r = (Math.sqrt(5) - 1) / 2;
  let a = lo;
  let b = hi;
  let c = b - r * (b - a);
  let d = a + r * (b - a);
  let fc = f(c);
  let fd = f(d);
  while (b - a > tol) {
    if (fc >= fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - r * (b - a);
      fc = f(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + r * (b - a);
      fd = f(d);
    }
  }
  const x = (a + b) / 2;
  return { x, value: f(x) };
}

export interface RemlFit {
  tau: number;
  sigmaW: number;
  logLik: number;
  /** GLS β at the optimum (difficulty scale). */
  beta: number[];
}

/** Profile of τ: the largest log-likelihood over σ, and where it is. */
export function profile(s: Groups, tau: number, bounds: RemlBounds): { sigma: number; logLik: number } {
  const best = goldenMax((sigma) => evaluate(s, tau, sigma).logLik, bounds.sigmaMin, bounds.sigmaMax, bounds.sigmaTol);
  return { sigma: best.x, logLik: best.value };
}

/** Nested golden-section search: outer on τ, inner on σ_w. */
export function fitReml(data: RemlData, bounds: RemlBounds = RULE_BOUNDS): RemlFit {
  const s = groupSums(data);
  const outer = goldenMax((tau) => profile(s, tau, bounds).logLik, bounds.tauMin, bounds.tauMax, bounds.tauTol);
  const inner = profile(s, outer.x, bounds);
  const at = evaluate(s, outer.x, inner.sigma);
  return { tau: outer.x, sigmaW: inner.sigma, logLik: at.logLik, beta: at.beta };
}

/** The REML log-likelihood at (τ, σ). */
export function remlLogLik(data: RemlData, tau: number, sigma: number): number {
  return evaluate(groupSums(data), tau, sigma).logLik;
}

/** Points from `min` to `max`, ends included. */
export function linspace(min: number, max: number, points: number): number[] {
  return Array.from({ length: points }, (_, i) => (min * (points - 1 - i) + max * i) / (points - 1));
}

export interface D3Check {
  /** Largest log-likelihood over the check grid. */
  gridMax: number;
  problems: string[];
  /** τ̂ is at (within the margin of) 0: allowed and reported. */
  tauAtZero: boolean;
}

/** D3: the bound margins and the grid tolerance. */
export function checkD3(data: RemlData, fit: RemlFit): D3Check {
  const s = groupSums(data);
  let gridMax = -Infinity;
  for (const tau of linspace(REML.TAU_MIN, REML.TAU_MAX, REML.GRID_TAU)) {
    for (const sigma of linspace(REML.SIGMA_W_MIN, REML.SIGMA_W_MAX, REML.GRID_SIGMA_W)) {
      gridMax = Math.max(gridMax, evaluate(s, tau, sigma).logLik);
    }
  }
  const problems: string[] = [];
  if (!(fit.sigmaW - REML.SIGMA_W_MIN > REML.BOUND_MARGIN)) problems.push(`σ_w ${fit.sigmaW} is at the lower bound ${REML.SIGMA_W_MIN}`);
  if (!(REML.SIGMA_W_MAX - fit.sigmaW > REML.BOUND_MARGIN)) problems.push(`σ_w ${fit.sigmaW} is at the upper bound ${REML.SIGMA_W_MAX}`);
  if (!(REML.TAU_MAX - fit.tau > REML.BOUND_MARGIN)) problems.push(`τ ${fit.tau} is at the upper bound ${REML.TAU_MAX}`);
  if (!(fit.logLik >= gridMax - REML.GRID_TOL)) problems.push(`the optimum ${fit.logLik} is below the grid maximum ${gridMax}`);
  return { gridMax, problems, tauAtZero: !(fit.tau - REML.TAU_MIN > REML.BOUND_MARGIN) };
}

/** χ² quantile with 1 degree of freedom at 0.95, for the report-only profile bound. */
export const CHI2_1_95 = 3.841458820694124;

/**
 * Report only: the upper end of the 95% profile-likelihood interval of τ, the
 * τ above τ̂ where 2·(ℓ(τ̂, σ̂) − max_σ ℓ(τ, σ)) = χ²₁(0.95), by bisection to
 * `bounds.tauTol`. When the drop is not reached by `bounds.tauMax`, returns
 * that bound with `atBound`.
 */
export function tauUpperBound(data: RemlData, fit: RemlFit, bounds: RemlBounds = RULE_BOUNDS): { tau: number; atBound: boolean } {
  const s = groupSums(data);
  const drop = (tau: number) => 2 * (fit.logLik - profile(s, tau, bounds).logLik) - CHI2_1_95;
  if (drop(bounds.tauMax) < 0) return { tau: bounds.tauMax, atBound: true };
  let lo = fit.tau;
  let hi = bounds.tauMax;
  while (hi - lo > bounds.tauTol) {
    const mid = (lo + hi) / 2;
    if (drop(mid) < 0) lo = mid;
    else hi = mid;
  }
  return { tau: (lo + hi) / 2, atBound: false };
}

/**
 * For comparison in the tests: the one-way ANOVA estimate of τ² on the OLS
 * residuals with G − 1 between-group degrees of freedom, which ignores that
 * the fixed effects were fitted to the group rows. Floored at 0.
 */
export function naiveAnovaTau2(data: RemlData): number {
  const s = groupSums(data);
  // OLS: τ = 0, any σ.
  const { beta } = evaluate(s, 0, 1);
  const resid = data.y.map((y, i) => y - (data.x[i] ?? []).reduce((acc, x, k) => acc + x * (beta[k] ?? NaN), 0));
  const g = s.sizes.length;
  const sums = new Array<number>(g).fill(0);
  resid.forEach((r, i) => (sums[data.group[i] ?? 0] = (sums[data.group[i] ?? 0] ?? 0) + r));
  const means = sums.map((x, j) => x / (s.sizes[j] ?? NaN));
  const grand = resid.reduce((a, r) => a + r, 0) / s.n;
  const ssb = s.sizes.reduce((acc, n, j) => acc + n * ((means[j] ?? NaN) - grand) ** 2, 0);
  const ssw = resid.reduce((acc, r, i) => acc + (r - (means[data.group[i] ?? 0] ?? NaN)) ** 2, 0);
  const msb = ssb / (g - 1);
  const msw = ssw / (s.n - g);
  const n0 = (s.n - s.sizes.reduce((a, n) => a + n * n, 0) / s.n) / (g - 1);
  return Math.max(0, (msb - msw) / n0);
}

/** The Table 8 Rasch column with the design rows of its models and the model groups (models 3–13). */
export function table8Data(items = readDifficulties(), qMatrix = readQMatrix()): RemlData {
  return {
    y: items.map((i) => i.rasch),
    x: items.map((i) => {
      const q = qMatrix.get(i.model);
      if (!q) throw new Error(`no Q row for model ${i.model}`);
      return designRow(q);
    }),
    group: items.map((i) => {
      const g = SCORED_MODELS.indexOf(i.model);
      if (g < 0) throw new Error(`item ${i.item} has model ${i.model}, not a scored model`);
      return g;
    }),
  };
}

/** Rounds to the stored decimals of τ and σ_w. */
export function roundComponent(x: number): number {
  const scale = 10 ** REML.DECIMALS;
  return Math.round(x * scale) / scale;
}
