import { makeGrid } from "../../src/core/symmetry-span/gpcm.ts";
import type { Rng } from "../../src/core/irt/types.ts";
import { MODEL } from "./rule.ts";

/**
 * The pre-registered estimator of the mental rotation task (#13): a GPCM per
 * block (the four blocks are the four items, one response each) with
 * θ ~ N(0, 1), fitted by marginal maximum a posteriori with Bock–Aitkin EM on
 * the grid `MODEL.GRID_*`, unconstrained in (ln a, b). The symmetry span's
 * estimator, held as this task's own (its module reads the symmetry span's
 * rule.ts and is not imported).
 *
 * Parameters are one flat vector: for each block j (item order), ln a_j and
 * then b_j1..b_jm. The E-step computes each person's posterior over the grid;
 * the M-step maximises, item by item, the expected complete-data
 * log-likelihood plus the log prior with damped Newton steps. EM stops when
 * the largest parameter change between cycles is below `MODEL.EM_TOL`. The
 * gradient of the penalised marginal log-likelihood is the gradient of the
 * expected complete-data log-likelihood at the current posterior (Fisher's
 * identity); the Hessian is its central difference with step
 * `MODEL.HESSIAN_STEP`. Log-likelihood values leave out the constants of the
 * normal densities.
 */

/** The model categories per item: m_j for each block in item order. */
export interface Shape {
  readonly m: readonly number[];
}

/** Responses in model categories: cat[p·J + j] is person p's category on block j (J = shape.m.length). */
export interface Responses {
  readonly n: number;
  readonly cat: Uint8Array;
}

export interface Prior {
  readonly lnAMean: number;
  readonly lnASd: number;
  readonly bMean: number;
  readonly bSd: number;
}

export const PRIOR: Prior = Object.freeze({
  lnAMean: MODEL.LN_A_PRIOR_MEAN,
  lnASd: MODEL.LN_A_PRIOR_SD,
  bMean: MODEL.B_PRIOR_MEAN,
  bSd: MODEL.B_PRIOR_SD,
});

export const GRID: readonly number[] = Object.freeze(makeGrid(MODEL.GRID_MIN, MODEL.GRID_MAX, MODEL.GRID_POINTS));

/** log of the N(0, 1) weights on the grid, normalised to sum to 1. */
export function logWeights(grid: readonly number[] = GRID): Float64Array {
  const raw = grid.map((t) => -0.5 * t * t);
  const peak = Math.max(...raw);
  const s = raw.reduce((acc, l) => acc + Math.exp(l - peak), 0);
  return Float64Array.from(raw, (l) => l - peak - Math.log(s));
}

/** Offset of each item's ln a in the parameter vector, and the vector's length. */
export function offsets(shape: Shape): { at: number[]; size: number } {
  const at: number[] = [];
  let size = 0;
  for (const m of shape.m) {
    at.push(size);
    size += 1 + m;
  }
  return { at, size };
}

/** The pre-registered start: a = `MODEL.START_A`, thresholds evenly spaced on [START_B_MIN, START_B_MAX]. */
export function startParams(shape: Shape): Float64Array {
  const { at, size } = offsets(shape);
  const out = new Float64Array(size);
  shape.m.forEach((m, j) => {
    const o = at[j] as number;
    out[o] = Math.log(MODEL.START_A);
    for (let h = 0; h < m; h++) {
      out[o + 1 + h] = m === 1 ? MODEL.START_B_SINGLE : MODEL.START_B_MIN + ((MODEL.START_B_MAX - MODEL.START_B_MIN) * h) / (m - 1);
    }
  });
  return out;
}

/** A restart: ln a uniform on [RESTART_LN_A_MIN, MAX], b uniform on [RESTART_B_MIN, MAX], drawn in vector order. */
export function restartParams(shape: Shape, rng: Rng): Float64Array {
  const { at, size } = offsets(shape);
  const out = new Float64Array(size);
  shape.m.forEach((m, j) => {
    const o = at[j] as number;
    out[o] = MODEL.RESTART_LN_A_MIN + (MODEL.RESTART_LN_A_MAX - MODEL.RESTART_LN_A_MIN) * rng();
    for (let h = 0; h < m; h++) out[o + 1 + h] = MODEL.RESTART_B_MIN + (MODEL.RESTART_B_MAX - MODEL.RESTART_B_MIN) * rng();
  });
  return out;
}

/** a and b of item j from the vector. */
export function itemParams(shape: Shape, params: ArrayLike<number>, j: number): { a: number; b: number[] } {
  const o = offsets(shape).at[j] as number;
  const m = shape.m[j] as number;
  return { a: Math.exp(params[o] as number), b: Array.from({ length: m }, (_, h) => params[o + 1 + h] as number) };
}

/** Responses from raw block scores (rows in item order) mapped through each block's `categoryOf`. */
export function toResponses(rows: readonly (readonly number[])[], maps: readonly (readonly number[])[]): Responses {
  const J = maps.length;
  const cat = new Uint8Array(rows.length * J);
  rows.forEach((scores, p) => {
    if (scores.length !== J) throw new Error(`row ${p} has ${scores.length} block scores, not ${J}`);
    scores.forEach((s, j) => {
      const c = (maps[j] as readonly number[])[s];
      if (c === undefined) throw new Error(`row ${p}: score ${s} has no category on block ${j}`);
      cat[p * J + j] = c;
    });
  });
  return { n: rows.length, cat };
}

/** Index of the first category of each item in the global category list, and the list's length. */
function categoryOffsets(shape: Shape): { at: number[]; size: number } {
  const at: number[] = [];
  let size = 0;
  for (const m of shape.m) {
    at.push(size);
    size += m + 1;
  }
  return { at, size };
}

/** A prepared problem: the data with persons of equal patterns pooled, its shape, and the grid. */
export interface Problem {
  readonly shape: Shape;
  readonly data: Responses;
  readonly grid: readonly number[];
  readonly logW: Float64Array;
  /** Distinct response patterns as global category indices (pattern·J + j), and how many persons have each. */
  readonly patterns: Int32Array;
  readonly weights: Float64Array;
  readonly cats: { at: number[]; size: number };
  readonly prior: Prior | null;
}

export function makeProblem(shape: Shape, data: Responses, prior: Prior | null = PRIOR, grid: readonly number[] = GRID): Problem {
  const J = shape.m.length;
  if (data.cat.length !== data.n * J) throw new Error(`the responses hold ${data.cat.length} values, not ${data.n} × ${J}`);
  const cats = categoryOffsets(shape);
  const count = new Map<string, number>();
  const first = new Map<string, number>();
  for (let p = 0; p < data.n; p++) {
    for (let j = 0; j < J; j++) {
      const c = data.cat[p * J + j] as number;
      if (c > (shape.m[j] as number)) throw new Error(`category ${c} is above ${shape.m[j]}`);
    }
    const k = data.cat.subarray(p * J, p * J + J).join(",");
    if (!count.has(k)) first.set(k, p);
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const keys = [...count.keys()].sort((x, y) => (first.get(x) as number) - (first.get(y) as number));
  const patterns = new Int32Array(keys.length * J);
  const weights = new Float64Array(keys.length);
  keys.forEach((k, i) => {
    const p = first.get(k) as number;
    for (let j = 0; j < J; j++) patterns[i * J + j] = (cats.at[j] as number) + (data.cat[p * J + j] as number);
    weights[i] = count.get(k) as number;
  });
  return { shape, data, grid, logW: logWeights(grid), patterns, weights, cats, prior };
}

/** log P(x | θ_q) of every global category x at every node, laid out [x][q]. */
export function logProbTable(problem: Pick<Problem, "shape" | "grid" | "cats">, params: ArrayLike<number>): Float64Array {
  const { shape, grid, cats } = problem;
  const Q = grid.length;
  const out = new Float64Array(cats.size * Q);
  const { at } = offsets(shape);
  shape.m.forEach((m, j) => {
    const o = at[j] as number;
    const a = Math.exp(params[o] as number);
    const c0 = cats.at[j] as number;
    const u = new Float64Array(m + 1);
    for (let q = 0; q < Q; q++) {
      const t = grid[q] as number;
      let B = 0;
      let peak = -Infinity;
      for (let x = 0; x <= m; x++) {
        if (x > 0) B += params[o + x] as number;
        u[x] = a * (x * t - B);
        if ((u[x] as number) > peak) peak = u[x] as number;
      }
      let s = 0;
      for (let x = 0; x <= m; x++) s += Math.exp((u[x] as number) - peak);
      const z = peak + Math.log(s);
      for (let x = 0; x <= m; x++) out[(c0 + x) * Q + q] = (u[x] as number) - z;
    }
  });
  return out;
}

export interface EStep {
  /** Marginal log-likelihood of the data (no prior). */
  logLik: number;
  /** Expected counts r[x][q] of every global category at every node. */
  r: Float64Array;
}

/** The E-step: posteriors of every pattern over the grid, weighted by its persons and summed into expected counts. */
export function eStep(problem: Problem, params: ArrayLike<number>, wantCounts = true): EStep {
  const { grid, logW, patterns, weights, cats } = problem;
  const J = problem.shape.m.length;
  const Q = grid.length;
  const lp = logProbTable(problem, params);
  const r = new Float64Array(wantCounts ? cats.size * Q : 0);
  const L = new Float64Array(Q);
  let logLik = 0;
  for (let i = 0; i < weights.length; i++) {
    L.set(logW);
    for (let j = 0; j < J; j++) {
      const base = (patterns[i * J + j] as number) * Q;
      for (let q = 0; q < Q; q++) L[q] = (L[q] as number) + (lp[base + q] as number);
    }
    let peak = -Infinity;
    for (let q = 0; q < Q; q++) if ((L[q] as number) > peak) peak = L[q] as number;
    let s = 0;
    for (let q = 0; q < Q; q++) {
      const w = Math.exp((L[q] as number) - peak);
      L[q] = w;
      s += w;
    }
    const w = weights[i] as number;
    logLik += w * (peak + Math.log(s));
    if (!wantCounts) continue;
    const c = w / s;
    for (let j = 0; j < J; j++) {
      const base = (patterns[i * J + j] as number) * Q;
      for (let q = 0; q < Q; q++) r[base + q] = (r[base + q] as number) + c * (L[q] as number);
    }
  }
  return { logLik, r };
}

/** The log prior of the parameters (constants left out), or 0 without a prior. */
export function logPrior(problem: Pick<Problem, "shape" | "prior">, params: ArrayLike<number>): number {
  const { shape, prior } = problem;
  if (!prior) return 0;
  const { at } = offsets(shape);
  let s = 0;
  shape.m.forEach((m, j) => {
    const o = at[j] as number;
    s -= ((params[o] as number) - prior.lnAMean) ** 2 / (2 * prior.lnASd ** 2);
    for (let h = 1; h <= m; h++) s -= ((params[o + h] as number) - prior.bMean) ** 2 / (2 * prior.bSd ** 2);
  });
  return s;
}

/** The penalised marginal log-likelihood (the marginal log-likelihood without a prior). */
export function objective(problem: Problem, params: ArrayLike<number>): number {
  return eStep(problem, params, false).logLik + logPrior(problem, params);
}

/**
 * The expected complete-data log-likelihood of item j plus its log prior, with
 * gradient and Hessian in (ln a, b_1..b_m). `r` is the global expected-count
 * table, `eta` the item's (ln a, b).
 */
export function itemQ(problem: Pick<Problem, "shape" | "grid" | "cats" | "prior">, j: number, r: Float64Array, eta: ArrayLike<number>): { value: number; grad: Float64Array; hess: Float64Array[] } {
  const { grid, cats, prior } = problem;
  const Q = grid.length;
  const m = problem.shape.m[j] as number;
  const d = m + 1;
  const c0 = cats.at[j] as number;
  const a = Math.exp(eta[0] as number);
  const grad = new Float64Array(d);
  const hess = Array.from({ length: d }, () => new Float64Array(d));
  const u = new Float64Array(m + 1);
  const P = new Float64Array(m + 1);
  const Ed = new Float64Array(d);
  const gs = new Float64Array(d);
  let value = 0;
  for (let q = 0; q < Q; q++) {
    const t = grid[q] as number;
    let B = 0;
    let peak = -Infinity;
    for (let x = 0; x <= m; x++) {
      if (x > 0) B += eta[x] as number;
      u[x] = a * (x * t - B);
      if ((u[x] as number) > peak) peak = u[x] as number;
    }
    let s = 0;
    for (let x = 0; x <= m; x++) {
      P[x] = Math.exp((u[x] as number) - peak);
      s += P[x] as number;
    }
    const z = peak + Math.log(s);
    let N = 0;
    for (let x = 0; x <= m; x++) {
      P[x] = (P[x] as number) / s;
      const rx = r[(c0 + x) * Q + q] as number;
      N += rx;
      value += rx * ((u[x] as number) - z);
    }
    if (N === 0) continue;
    // d_x = (u_x, −a·1[x≥1], …, −a·1[x≥m]); E d and Σ r_x d_x − N E d.
    Ed.fill(0);
    gs.fill(0);
    for (let x = 0; x <= m; x++) {
      const rx = r[(c0 + x) * Q + q] as number;
      const px = P[x] as number;
      Ed[0] = (Ed[0] as number) + px * (u[x] as number);
      gs[0] = (gs[0] as number) + rx * (u[x] as number);
      for (let h = 1; h <= x; h++) {
        Ed[h] = (Ed[h] as number) - px * a;
        gs[h] = (gs[h] as number) - rx * a;
      }
    }
    for (let i = 0; i < d; i++) gs[i] = (gs[i] as number) - N * (Ed[i] as number);
    for (let i = 0; i < d; i++) grad[i] = (grad[i] as number) + (gs[i] as number);
    // Hessian: the second derivatives of u_x give a matrix built from gs; minus N·Cov(d).
    (hess[0] as Float64Array)[0] = ((hess[0] as Float64Array)[0] as number) + (gs[0] as number);
    for (let h = 1; h < d; h++) {
      (hess[0] as Float64Array)[h] = ((hess[0] as Float64Array)[h] as number) + (gs[h] as number);
      (hess[h] as Float64Array)[0] = ((hess[h] as Float64Array)[0] as number) + (gs[h] as number);
    }
    for (let x = 0; x <= m; x++) {
      const px = P[x] as number;
      if (px === 0) continue;
      for (let i = 0; i < d; i++) {
        const di = i === 0 ? (u[x] as number) : i <= x ? -a : 0;
        if (di === 0) continue;
        const row = hess[i] as Float64Array;
        for (let k = 0; k < d; k++) {
          const dk = k === 0 ? (u[x] as number) : k <= x ? -a : 0;
          row[k] = (row[k] as number) - N * px * di * dk;
        }
      }
    }
    for (let i = 0; i < d; i++) {
      const row = hess[i] as Float64Array;
      for (let k = 0; k < d; k++) row[k] = (row[k] as number) + N * (Ed[i] as number) * (Ed[k] as number);
    }
  }
  if (prior) {
    value -= ((eta[0] as number) - prior.lnAMean) ** 2 / (2 * prior.lnASd ** 2);
    grad[0] = (grad[0] as number) - ((eta[0] as number) - prior.lnAMean) / prior.lnASd ** 2;
    (hess[0] as Float64Array)[0] = ((hess[0] as Float64Array)[0] as number) - 1 / prior.lnASd ** 2;
    for (let h = 1; h < d; h++) {
      value -= ((eta[h] as number) - prior.bMean) ** 2 / (2 * prior.bSd ** 2);
      grad[h] = (grad[h] as number) - ((eta[h] as number) - prior.bMean) / prior.bSd ** 2;
      (hess[h] as Float64Array)[h] = ((hess[h] as Float64Array)[h] as number) - 1 / prior.bSd ** 2;
    }
  }
  return { value, grad, hess };
}

/** Cholesky factor of a symmetric matrix, or null when it is not positive definite. */
export function cholesky(a: readonly ArrayLike<number>[]): Float64Array[] | null {
  const n = a.length;
  const l = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = (a[i] as ArrayLike<number>)[j] as number;
      for (let k = 0; k < j; k++) s -= ((l[i] as Float64Array)[k] as number) * ((l[j] as Float64Array)[k] as number);
      if (i === j) {
        if (!(s > 0) || !Number.isFinite(s)) return null;
        (l[i] as Float64Array)[i] = Math.sqrt(s);
      } else {
        (l[i] as Float64Array)[j] = s / ((l[j] as Float64Array)[j] as number);
      }
    }
  }
  return l;
}

/** Solves L Lᵀ x = b. */
export function choleskySolve(l: readonly Float64Array[], b: ArrayLike<number>): Float64Array {
  const n = l.length;
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = b[i] as number;
    for (let k = 0; k < i; k++) s -= ((l[i] as Float64Array)[k] as number) * (y[k] as number);
    y[i] = s / ((l[i] as Float64Array)[i] as number);
  }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i] as number;
    for (let k = i + 1; k < n; k++) s -= ((l[k] as Float64Array)[i] as number) * (x[k] as number);
    x[i] = s / ((l[i] as Float64Array)[i] as number);
  }
  return x;
}

/** Inverse of a positive-definite matrix from its Cholesky factor. */
export function choleskyInverse(l: readonly Float64Array[]): Float64Array[] {
  const n = l.length;
  return Array.from({ length: n }, (_, i) => {
    const e = new Float64Array(n);
    e[i] = 1;
    return choleskySolve(l, e);
  });
}

/** Newton iterations of one M-step for item j (damped and backtracked so the value never falls). */
const M_STEP_ITERATIONS = 50;
const M_STEP_TOL = 1e-12;

function mStepItem(problem: Problem, j: number, r: Float64Array, eta0: Float64Array): Float64Array {
  let eta = eta0;
  let cur = itemQ(problem, j, r, eta);
  for (let it = 0; it < M_STEP_ITERATIONS; it++) {
    const d = eta.length;
    let step: Float64Array | null = null;
    for (let lambda = 0; step === null; lambda = lambda === 0 ? 1e-6 : lambda * 10) {
      const neg = cur.hess.map((row, i) => Float64Array.from(row, (v, k) => -v + (i === k ? lambda : 0)));
      const l = cholesky(neg);
      if (l) step = choleskySolve(l, cur.grad);
      if (lambda > 1e12) step = Float64Array.from(cur.grad, (g) => g * 1e-3);
    }
    let scale = 1;
    let next = cur;
    let trial = eta;
    for (let half = 0; half < 40; half++) {
      trial = Float64Array.from(eta, (v, i) => v + scale * (step[i] as number));
      next = itemQ(problem, j, r, trial);
      if (next.value >= cur.value - 1e-12 * Math.abs(cur.value)) break;
      scale /= 2;
    }
    let move = 0;
    for (let i = 0; i < d; i++) move = Math.max(move, Math.abs((trial[i] as number) - (eta[i] as number)));
    eta = trial;
    cur = next;
    if (move < M_STEP_TOL) break;
  }
  return eta;
}

/** One EM cycle: the E-step at `params`, then every item's M-step. */
export function emCycle(problem: Problem, params: Float64Array): { next: Float64Array; logLik: number } {
  const { r, logLik } = eStep(problem, params);
  const { at } = offsets(problem.shape);
  const next = new Float64Array(params.length);
  problem.shape.m.forEach((m, j) => {
    const o = at[j] as number;
    next.set(mStepItem(problem, j, r, params.slice(o, o + 1 + m)), o);
  });
  return { next, logLik };
}

/** Gradient of the penalised marginal log-likelihood at `params` (Fisher's identity). */
export function gradient(problem: Problem, params: ArrayLike<number>): Float64Array {
  const { r } = eStep(problem, params);
  const { at, size } = offsets(problem.shape);
  const out = new Float64Array(size);
  problem.shape.m.forEach((m, j) => {
    const o = at[j] as number;
    out.set(itemQ(problem, j, r, Array.prototype.slice.call(params, o, o + 1 + m) as number[]).grad, o);
  });
  return out;
}

/** Central-difference Hessian of the penalised marginal log-likelihood from the gradient, symmetrised. */
export function hessian(problem: Problem, params: ArrayLike<number>, step: number = MODEL.HESSIAN_STEP): Float64Array[] {
  const n = params.length;
  const cols = Array.from({ length: n }, (_, i) => {
    const up = Float64Array.from(params);
    const down = Float64Array.from(params);
    up[i] = (up[i] as number) + step;
    down[i] = (down[i] as number) - step;
    const gu = gradient(problem, up);
    const gd = gradient(problem, down);
    return Float64Array.from(gu, (g, k) => (g - (gd[k] as number)) / (2 * step));
  });
  return Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, k) => ((cols[i] as Float64Array)[k] as number + ((cols[k] as Float64Array)[i] as number)) / 2));
}

export interface Fit {
  params: Float64Array;
  /** EM stopped by `MODEL.EM_TOL` within `MODEL.EM_MAX_ITER` cycles. */
  converged: boolean;
  iterations: number;
  /** Penalised marginal log-likelihood at `params`. */
  value: number;
  /** Largest absolute gradient at `params`. */
  gradMax: number;
}

export interface FitOptions {
  start?: Float64Array;
  tol?: number;
  maxIter?: number;
}

/** Runs EM from the start until the largest parameter change is below the tolerance. */
export function fitEm(problem: Problem, options: FitOptions = {}): Fit {
  const tol = options.tol ?? MODEL.EM_TOL;
  const maxIter = options.maxIter ?? MODEL.EM_MAX_ITER;
  let params = options.start ?? startParams(problem.shape);
  let converged = false;
  let iterations = 0;
  for (let it = 1; it <= maxIter; it++) {
    const { next } = emCycle(problem, params);
    iterations = it;
    let change = 0;
    for (let i = 0; i < next.length; i++) change = Math.max(change, Math.abs((next[i] as number) - (params[i] as number)));
    params = next;
    if (!Number.isFinite(change)) break;
    if (change < tol) {
      converged = true;
      break;
    }
  }
  const g = gradient(problem, params);
  let gradMax = 0;
  for (const x of g) gradMax = Math.max(gradMax, Math.abs(x));
  return { params, converged, iterations, value: objective(problem, params), gradMax: Number.isFinite(gradMax) ? gradMax : Infinity };
}

/** H2 holds: EM converged and the largest absolute gradient is at most `MODEL.GRADIENT_TOL`. */
export function passesH2(fit: Pick<Fit, "converged" | "gradMax">): boolean {
  return fit.converged && fit.gradMax <= MODEL.GRADIENT_TOL;
}

/** The Hessian, whether it is negative definite (H4), and the SEs from its inverse when it is. */
export function curvature(problem: Problem, params: Float64Array): { hessian: Float64Array[]; negativeDefinite: boolean; se: Float64Array | null } {
  const h = hessian(problem, params);
  const l = cholesky(h.map((row) => Float64Array.from(row, (v) => -v)));
  if (!l) return { hessian: h, negativeDefinite: false, se: null };
  const inv = choleskyInverse(l);
  return { hessian: h, negativeDefinite: true, se: Float64Array.from(inv, (row, i) => Math.sqrt(row[i] as number)) };
}

/** Box–Muller from two uniforms. */
export function normal(rng: Rng): number {
  const u = 1 - rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** A misfitting design of the power check, or none. */
export type Misfit =
  | { readonly kind: "none" }
  /** θ = (df − χ²_df) / √(2·df). */
  | { readonly kind: "A2"; readonly df: number }
  /** The items in `second` load on a second ability correlated `correlation` with the first. */
  | { readonly kind: "A1"; readonly second: readonly number[]; readonly correlation: number };

/** Category probabilities of a GPCM item at θ, in a reused buffer. */
function categoryProbsInto(a: number, b: readonly number[], theta: number, u: Float64Array): void {
  const m = b.length;
  let B = 0;
  let peak = -Infinity;
  for (let x = 0; x <= m; x++) {
    if (x > 0) B += b[x - 1] as number;
    u[x] = a * (x * theta - B);
    if ((u[x] as number) > peak) peak = u[x] as number;
  }
  let s = 0;
  for (let x = 0; x <= m; x++) {
    u[x] = Math.exp((u[x] as number) - peak);
    s += u[x] as number;
  }
  for (let x = 0; x <= m; x++) u[x] = (u[x] as number) / s;
}

/**
 * Simulates `n` persons from the model. Per person, in this order: the
 * ability draws (none and A1: one normal, and for A1 a second one, the second
 * ability being ρ·z₁ + √(1 − ρ²)·z₂; A2: `df` normals, θ = (df − Σz²)/√(2·df)),
 * then one uniform per block in item order, turned into a category by the
 * cumulative probabilities.
 */
export function simulate(shape: Shape, params: ArrayLike<number>, n: number, rng: Rng, misfit: Misfit = { kind: "none" }): Responses {
  const J = shape.m.length;
  const items = shape.m.map((_, j) => itemParams(shape, params, j));
  const cat = new Uint8Array(n * J);
  const u = new Float64Array(Math.max(...shape.m) + 1);
  for (let p = 0; p < n; p++) {
    let theta1: number;
    let theta2: number;
    if (misfit.kind === "A2") {
      let chi = 0;
      for (let k = 0; k < misfit.df; k++) chi += normal(rng) ** 2;
      theta1 = (misfit.df - chi) / Math.sqrt(2 * misfit.df);
      theta2 = theta1;
    } else {
      theta1 = normal(rng);
      theta2 = misfit.kind === "A1" ? misfit.correlation * theta1 + Math.sqrt(1 - misfit.correlation ** 2) * normal(rng) : theta1;
    }
    for (let j = 0; j < J; j++) {
      const { a, b } = items[j] as { a: number; b: number[] };
      const theta = misfit.kind === "A1" && misfit.second.includes(j) ? theta2 : theta1;
      categoryProbsInto(a, b, theta, u);
      const v = rng();
      let x = 0;
      let c = u[0] as number;
      while (v >= c && x < b.length) {
        x += 1;
        c += u[x] as number;
      }
      cat[p * J + j] = x;
    }
  }
  return { n, cat };
}

/** Whether some block's model category is the same for every person (exactly, on the integer categories). */
export function zeroVarianceBlock(data: Responses, J: number): number | null {
  for (let j = 0; j < J; j++) {
    let varies = false;
    for (let p = 1; p < data.n && !varies; p++) varies = data.cat[p * J + j] !== data.cat[j];
    if (!varies) return j;
  }
  return null;
}
