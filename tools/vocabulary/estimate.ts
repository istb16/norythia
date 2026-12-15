import type { Rng } from "../../src/core/irt/types.ts";
import { MODEL } from "./rule.ts";

/**
 * The pre-registered estimator of the English vocabulary task (#13): a 3PL
 * with the guessing parameter fixed at `MODEL.GUESSING` for each of the 30
 * items, θ ~ N(0, 1) in the reference sample and N(μ₁, σ₁²) in the free
 * sample, fitted by marginal maximum a posteriori with Bock–Aitkin EM on the
 * grid `MODEL.GRID_*`, unconstrained in (ln a, b). Missing cells (the
 * experiment 1 responses to Interdiction) are left out of the likelihood.
 *
 * Parameters are one flat vector: ln a_j and b_j for each item in item order,
 * then μ₁ and ln σ₁. On the grid, each group's weight at θ_q is the normal
 * density times the grid step, so the group M-step (the weighted mean and SD
 * of the free sample's posterior weights) maximises the expected
 * complete-data log-likelihood exactly. The item M-step maximises it plus the
 * log prior with damped Fisher-scoring steps. EM stops when the largest
 * parameter change between cycles is below `MODEL.EM_TOL`. The gradient of
 * the penalised marginal log-likelihood is that of the expected complete-data
 * log-likelihood at the current posterior (Fisher's identity); the Hessian is
 * its central difference with step `MODEL.HESSIAN_STEP`. Log-likelihood
 * values leave out the constants of the normal prior densities.
 */

/** Sample index of each person: 0 = the free sample (experiment 1), 1 = the reference sample (experiment 2). */
export const FREE = 0;
export const REFERENCE = 1;

/** Responses: x[p·J + j] is 1, 0 or −1 (missing); group[p] is FREE or REFERENCE. */
export interface Responses {
  readonly n: number;
  readonly J: number;
  readonly x: Int8Array;
  readonly group: Uint8Array;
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

/** Evenly spaced grid, ends included. */
export function makeGrid(min: number, max: number, points: number): number[] {
  return Array.from({ length: points }, (_, i) => min + ((max - min) * i) / (points - 1));
}

export const GRID: readonly number[] = Object.freeze(makeGrid(MODEL.GRID_MIN, MODEL.GRID_MAX, MODEL.GRID_POINTS));

const C = MODEL.GUESSING;
const LOG_SQRT_2PI = 0.5 * Math.log(2 * Math.PI);

/** Index of μ₁ in the parameter vector (ln σ₁ follows). */
export const groupOffset = (J: number) => 2 * J;
export const paramCount = (J: number) => 2 * J + 2;

/** log of the group weights on the grid: log φ((θ − μ)/σ) − log σ + log Δ. */
export function logGroupWeights(mean: number, sd: number, grid: readonly number[] = GRID): Float64Array {
  const step = (grid[grid.length - 1] as number - (grid[0] as number)) / (grid.length - 1);
  const ls = Math.log(sd);
  return Float64Array.from(grid, (t) => -0.5 * ((t - mean) / sd) ** 2 - LOG_SQRT_2PI - ls + Math.log(step));
}

export function startParams(J: number): Float64Array {
  const p = new Float64Array(paramCount(J));
  for (let j = 0; j < J; j++) {
    p[2 * j] = Math.log(MODEL.START_A);
    p[2 * j + 1] = MODEL.START_B;
  }
  p[2 * J] = MODEL.START_MEAN;
  p[2 * J + 1] = Math.log(MODEL.START_SD);
  return p;
}

/** A restart: ln a ~ U[RESTART_LN_A_MIN, MAX], b ~ U[RESTART_B_MIN, MAX] item by item; the group at its start values. */
export function restartParams(J: number, rng: Rng): Float64Array {
  const p = startParams(J);
  for (let j = 0; j < J; j++) {
    p[2 * j] = MODEL.RESTART_LN_A_MIN + rng() * (MODEL.RESTART_LN_A_MAX - MODEL.RESTART_LN_A_MIN);
    p[2 * j + 1] = MODEL.RESTART_B_MIN + rng() * (MODEL.RESTART_B_MAX - MODEL.RESTART_B_MIN);
  }
  return p;
}

/** P(correct | θ) for a, b with the fixed guessing parameter. */
export function prob(a: number, b: number, theta: number): number {
  return C + (1 - C) / (1 + Math.exp(-a * (theta - b)));
}

/**
 * 1 − `prob`, computed without the subtraction: for a large a(θ − b) the
 * difference 1 − P rounds to 0 in double precision and its logarithm becomes
 * −∞, which stopped EM on some simulated datasets in the first run.
 */
export function qprob(a: number, b: number, theta: number): number {
  return (1 - C) / (1 + Math.exp(a * (theta - b)));
}

export interface Problem {
  readonly data: Responses;
  readonly grid: readonly number[];
  readonly prior: Prior | null;
}

export function makeProblem(data: Responses, prior: Prior | null = PRIOR, grid: readonly number[] = GRID): Problem {
  return { data, grid, prior };
}

export interface EStep {
  /** Penalised marginal log-likelihood without the item prior. */
  logLik: number;
  /** Expected number of persons answering item j at node q (index j·Q + q) and of correct answers. */
  n: Float64Array;
  r: Float64Array;
  /** Posterior weight of the free sample at each node. */
  w: Float64Array;
}

/** The E-step at `params`. */
export function eStep(problem: Problem, params: ArrayLike<number>): EStep {
  const { data, grid } = problem;
  const { n: N, J, x, group } = data;
  const Q = grid.length;
  const lp = new Float64Array(J * Q);
  const lq = new Float64Array(J * Q);
  for (let j = 0; j < J; j++) {
    const a = Math.exp(params[2 * j] as number);
    const b = params[2 * j + 1] as number;
    for (let q = 0; q < Q; q++) {
      lp[j * Q + q] = Math.log(prob(a, b, grid[q] as number));
      lq[j * Q + q] = Math.log(qprob(a, b, grid[q] as number));
    }
  }
  const lw = [
    logGroupWeights(params[2 * J] as number, Math.exp(params[2 * J + 1] as number), grid),
    logGroupWeights(0, 1, grid),
  ];
  const nCount = new Float64Array(J * Q);
  const rCount = new Float64Array(J * Q);
  const w = new Float64Array(Q);
  const post = new Float64Array(Q);
  let logLik = 0;
  for (let p = 0; p < N; p++) {
    const g = lw[group[p] as number] as Float64Array;
    post.set(g);
    for (let j = 0; j < J; j++) {
      const v = x[p * J + j] as number;
      if (v < 0) continue;
      const t = v === 1 ? lp : lq;
      const o = j * Q;
      for (let q = 0; q < Q; q++) post[q] = (post[q] as number) + (t[o + q] as number);
    }
    let peak = -Infinity;
    for (let q = 0; q < Q; q++) if ((post[q] as number) > peak) peak = post[q] as number;
    let s = 0;
    for (let q = 0; q < Q; q++) {
      const e = Math.exp((post[q] as number) - peak);
      post[q] = e;
      s += e;
    }
    logLik += peak + Math.log(s);
    for (let q = 0; q < Q; q++) post[q] = (post[q] as number) / s;
    if (group[p] === FREE) for (let q = 0; q < Q; q++) w[q] = (w[q] as number) + (post[q] as number);
    for (let j = 0; j < J; j++) {
      const v = x[p * J + j] as number;
      if (v < 0) continue;
      const o = j * Q;
      for (let q = 0; q < Q; q++) {
        nCount[o + q] = (nCount[o + q] as number) + (post[q] as number);
        if (v === 1) rCount[o + q] = (rCount[o + q] as number) + (post[q] as number);
      }
    }
  }
  return { logLik, n: nCount, r: rCount, w };
}

function itemLogPrior(prior: Prior | null, lnA: number, b: number): number {
  if (!prior) return 0;
  return -0.5 * ((lnA - prior.lnAMean) / prior.lnASd) ** 2 - 0.5 * ((b - prior.bMean) / prior.bSd) ** 2;
}

export function logPrior(problem: Pick<Problem, "data" | "prior">, params: ArrayLike<number>): number {
  let s = 0;
  for (let j = 0; j < problem.data.J; j++) s += itemLogPrior(problem.prior, params[2 * j] as number, params[2 * j + 1] as number);
  return s;
}

/** The penalised marginal log-likelihood. */
export function objective(problem: Problem, params: ArrayLike<number>): number {
  return eStep(problem, params).logLik + logPrior(problem, params);
}

/**
 * Item j's expected complete-data log-likelihood plus log prior at (ln a, b),
 * its gradient and its expected information (Fisher scoring, prior included).
 */
export function itemQ(problem: Pick<Problem, "grid" | "prior">, j: number, e: Pick<EStep, "n" | "r">, lnA: number, b: number): { value: number; grad: [number, number]; info: [number, number, number] } {
  const { grid, prior } = problem;
  const Q = grid.length;
  const a = Math.exp(lnA);
  let value = 0;
  let g0 = 0;
  let g1 = 0;
  let i00 = 0;
  let i01 = 0;
  let i11 = 0;
  for (let q = 0; q < Q; q++) {
    const nq = e.n[j * Q + q] as number;
    if (nq === 0) continue;
    const rq = e.r[j * Q + q] as number;
    const z = a * ((grid[q] as number) - b);
    const s = 1 / (1 + Math.exp(-z));
    const t = 1 / (1 + Math.exp(z));
    const P = C + (1 - C) * s;
    const R = (1 - C) * t;
    const dP = (1 - C) * s * t;
    value += rq * Math.log(P) + (nq - rq) * Math.log(R);
    const dl = (rq / P - (nq - rq) / R) * dP;
    const dz0 = z;
    const dz1 = -a;
    g0 += dl * dz0;
    g1 += dl * dz1;
    const inf = (nq * dP * dP) / (P * R);
    i00 += inf * dz0 * dz0;
    i01 += inf * dz0 * dz1;
    i11 += inf * dz1 * dz1;
  }
  if (prior) {
    value += itemLogPrior(prior, lnA, b);
    g0 -= (lnA - prior.lnAMean) / prior.lnASd ** 2;
    g1 -= (b - prior.bMean) / prior.bSd ** 2;
    i00 += 1 / prior.lnASd ** 2;
    i11 += 1 / prior.bSd ** 2;
  }
  return { value, grad: [g0, g1], info: [i00, i01, i11] };
}

const M_STEP_ITERATIONS = 50;
const M_STEP_TOL = 1e-12;

function mStepItem(problem: Problem, j: number, e: EStep, lnA0: number, b0: number): [number, number] {
  let lnA = lnA0;
  let b = b0;
  let cur = itemQ(problem, j, e, lnA, b);
  for (let it = 0; it < M_STEP_ITERATIONS; it++) {
    const [i00, i01, i11] = cur.info;
    const det = i00 * i11 - i01 * i01;
    let d0: number;
    let d1: number;
    if (det > 0 && i00 > 0) {
      d0 = (i11 * cur.grad[0] - i01 * cur.grad[1]) / det;
      d1 = (i00 * cur.grad[1] - i01 * cur.grad[0]) / det;
    } else {
      d0 = cur.grad[0] * 1e-3;
      d1 = cur.grad[1] * 1e-3;
    }
    let scale = 1;
    let next = cur;
    let tA = lnA;
    let tB = b;
    for (let half = 0; half < 40; half++) {
      tA = lnA + scale * d0;
      tB = b + scale * d1;
      next = itemQ(problem, j, e, tA, tB);
      if (next.value >= cur.value - 1e-12 * Math.abs(cur.value)) break;
      scale /= 2;
    }
    const move = Math.max(Math.abs(tA - lnA), Math.abs(tB - b));
    lnA = tA;
    b = tB;
    cur = next;
    if (move < M_STEP_TOL) break;
  }
  return [lnA, b];
}

/** One EM cycle: the E-step at `params`, then every item's M-step and the free group's moments. */
export function emCycle(problem: Problem, params: Float64Array): { next: Float64Array; logLik: number } {
  const e = eStep(problem, params);
  const J = problem.data.J;
  const next = new Float64Array(params.length);
  for (let j = 0; j < J; j++) {
    const [lnA, b] = mStepItem(problem, j, e, params[2 * j] as number, params[2 * j + 1] as number);
    next[2 * j] = lnA;
    next[2 * j + 1] = b;
  }
  const { grid } = problem;
  let s0 = 0;
  let s1 = 0;
  for (let q = 0; q < grid.length; q++) {
    s0 += e.w[q] as number;
    s1 += (e.w[q] as number) * (grid[q] as number);
  }
  if (!(s0 > 0)) {
    // No person of the free sample: its distribution stays where it is.
    next[2 * J] = params[2 * J] as number;
    next[2 * J + 1] = params[2 * J + 1] as number;
    return { next, logLik: e.logLik };
  }
  const mean = s1 / s0;
  let s2 = 0;
  for (let q = 0; q < grid.length; q++) s2 += (e.w[q] as number) * ((grid[q] as number) - mean) ** 2;
  next[2 * J] = mean;
  next[2 * J + 1] = 0.5 * Math.log(s2 / s0);
  return { next, logLik: e.logLik };
}

/** Gradient of the penalised marginal log-likelihood at `params` (Fisher's identity). */
export function gradient(problem: Problem, params: ArrayLike<number>): Float64Array {
  const e = eStep(problem, params);
  const J = problem.data.J;
  const out = new Float64Array(paramCount(J));
  for (let j = 0; j < J; j++) {
    const g = itemQ(problem, j, e, params[2 * j] as number, params[2 * j + 1] as number).grad;
    out[2 * j] = g[0];
    out[2 * j + 1] = g[1];
  }
  const mean = params[2 * J] as number;
  const sd = Math.exp(params[2 * J + 1] as number);
  let gm = 0;
  let gs = 0;
  problem.grid.forEach((t, q) => {
    const u = (t - mean) / sd;
    gm += (e.w[q] as number) * (u / sd);
    gs += (e.w[q] as number) * (u * u - 1);
  });
  out[2 * J] = gm;
  out[2 * J + 1] = gs;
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

/** Cholesky factor of a symmetric positive-definite matrix, or null. */
export function cholesky(a: readonly ArrayLike<number>[]): Float64Array[] | null {
  const n = a.length;
  const l = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let k = 0; k <= i; k++) {
      let s = (a[i] as ArrayLike<number>)[k] as number;
      for (let m = 0; m < k; m++) s -= ((l[i] as Float64Array)[m] as number) * ((l[k] as Float64Array)[m] as number);
      if (i === k) {
        if (!(s > 0)) return null;
        (l[i] as Float64Array)[i] = Math.sqrt(s);
      } else {
        (l[i] as Float64Array)[k] = s / ((l[k] as Float64Array)[k] as number);
      }
    }
  }
  return l;
}

/** The inverse of L Lᵀ from its Cholesky factor. */
export function choleskyInverse(l: readonly Float64Array[]): Float64Array[] {
  const n = l.length;
  const inv = Array.from({ length: n }, () => new Float64Array(n));
  for (let c = 0; c < n; c++) {
    const y = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let s = i === c ? 1 : 0;
      for (let m = 0; m < i; m++) s -= ((l[i] as Float64Array)[m] as number) * (y[m] as number);
      y[i] = s / ((l[i] as Float64Array)[i] as number);
    }
    for (let i = n - 1; i >= 0; i--) {
      let s = y[i] as number;
      for (let m = i + 1; m < n; m++) s -= ((l[m] as Float64Array)[i] as number) * ((inv[m] as Float64Array)[c] as number);
      (inv[i] as Float64Array)[c] = s / ((l[i] as Float64Array)[i] as number);
    }
  }
  return inv;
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
  let params = options.start ?? startParams(problem.data.J);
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
  for (const v of g) gradMax = Math.max(gradMax, Math.abs(v));
  return { params, converged, iterations, value: objective(problem, params), gradMax: Number.isFinite(gradMax) ? gradMax : Infinity };
}

/** H2 holds: EM converged and the largest absolute gradient is at most `MODEL.GRADIENT_TOL`. */
export function passesH2(fit: Pick<Fit, "converged" | "gradMax">): boolean {
  return fit.converged && fit.gradMax <= MODEL.GRADIENT_TOL;
}

/** H3 holds: σ₁ is positive and finite. */
export function passesH3(params: ArrayLike<number>, J: number): boolean {
  const sd = Math.exp(params[2 * J + 1] as number);
  return Number.isFinite(sd) && sd > 0;
}

/** The Hessian, whether it is negative definite (H4), and the SEs from its inverse when it is. */
export function curvature(problem: Problem, params: Float64Array): { negativeDefinite: boolean; se: Float64Array | null } {
  const h = hessian(problem, params);
  const l = cholesky(h.map((row) => Float64Array.from(row, (v) => -v)));
  if (!l) return { negativeDefinite: false, se: null };
  const inv = choleskyInverse(l);
  return { negativeDefinite: true, se: Float64Array.from(inv, (row, i) => Math.sqrt(row[i] as number)) };
}

/** Box–Muller from two uniforms. */
export function normal(rng: Rng): number {
  const u = 1 - rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * How a simulated dataset departs from the model: none; A1, items in odd and
 * even positions (1-based) on two abilities with correlation ρ; A2, the
 * standardised θ = (k − χ²_k)/√(2k) instead of a normal one. Each group keeps
 * its mean and SD.
 */
export type Misfit = { kind: "none" } | { kind: "A1"; correlation: number } | { kind: "A2"; df: number };

/**
 * A dataset of the same persons (group and missing cells) simulated from
 * `params`. For each person in order: the standard ability draw(s), then one
 * uniform per item in item order (also for a missing cell, which stays
 * missing).
 */
export function simulate(data: Responses, params: ArrayLike<number>, rng: Rng, misfit: Misfit = { kind: "none" }): Responses {
  const { n, J } = data;
  const x = new Int8Array(n * J);
  const mean1 = params[2 * J] as number;
  const sd1 = Math.exp(params[2 * J + 1] as number);
  for (let p = 0; p < n; p++) {
    let z1: number;
    let z2: number;
    if (misfit.kind === "A2") {
      let chi = 0;
      for (let k = 0; k < misfit.df; k++) chi += normal(rng) ** 2;
      z1 = (misfit.df - chi) / Math.sqrt(2 * misfit.df);
      z2 = z1;
    } else {
      z1 = normal(rng);
      z2 = z1;
      if (misfit.kind === "A1") z2 = misfit.correlation * z1 + Math.sqrt(1 - misfit.correlation ** 2) * normal(rng);
    }
    const free = data.group[p] === FREE;
    const m = free ? mean1 : 0;
    const s = free ? sd1 : 1;
    for (let j = 0; j < J; j++) {
      const theta = m + s * (j % 2 === 0 ? z1 : z2);
      const u = rng();
      if ((data.x[p * J + j] as number) < 0) {
        x[p * J + j] = -1;
        continue;
      }
      x[p * J + j] = u < prob(Math.exp(params[2 * j] as number), params[2 * j + 1] as number, theta) ? 1 : 0;
    }
  }
  return { n, J, x, group: data.group };
}

/**
 * The first item without variance among the persons who answered it together
 * with some other item (every pair's respondents), or null. With the
 * experiment 1 Interdiction cells missing, this is an item constant overall
 * or constant within the reference sample. The pre-registration defined zero
 * variance over all observed responses only; the pair rule was added before
 * any A1/A2 value was seen, because A1's φ needs both items of a pair to vary
 * among the pair's respondents (docs/reference/research-notes.md).
 */
export function zeroVarianceItem(data: Responses): number | null {
  const { n, J, x } = data;
  for (let j = 0; j < J; j++) {
    for (let k = 0; k < J; k++) {
      if (k === j) continue;
      let seen = -1;
      let varies = false;
      for (let p = 0; p < n; p++) {
        const v = x[p * J + j] as number;
        if (v < 0 || (x[p * J + k] as number) < 0) continue;
        if (seen < 0) seen = v;
        else if (v !== seen) {
          varies = true;
          break;
        }
      }
      if (!varies) return j;
    }
  }
  return null;
}
