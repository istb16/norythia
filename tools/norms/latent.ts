/**
 * Marginal maximum likelihood for the calibration sample's θ distribution,
 * by EM on a fixed grid. Inputs are prior-free log-likelihoods per subject
 * (one value per grid node), so no prior is applied twice.
 */

export interface FitOptions {
  /** Stop when no parameter moves by more than this between iterations. */
  tolerance?: number;
  maxIterations?: number;
}

const DEFAULT_TOLERANCE = 1e-10;
const DEFAULT_MAX_ITERATIONS = 20_000;

/** Likelihoods scaled by each subject's peak, so exp never underflows for every node. */
function scaledLikelihoods(logLik: readonly (readonly number[])[], points: number): Float64Array[] {
  return logLik.map((row) => {
    if (row.length !== points) throw new Error(`likelihood has ${row.length} nodes, grid has ${points}`);
    const peak = Math.max(...row);
    return Float64Array.from(row, (l) => Math.exp(l - peak));
  });
}

interface Moments {
  mean: number;
  variance: number;
}

/** Posterior mean and variance of one subject under N(mean, sd²) on the grid. */
function posteriorMoments(lik: Float64Array, grid: readonly number[], mean: number, sd: number): Moments {
  let total = 0;
  let first = 0;
  let second = 0;
  for (let k = 0; k < grid.length; k++) {
    const theta = grid[k] as number;
    const z = (theta - mean) / sd;
    const w = (lik[k] as number) * Math.exp(-0.5 * z * z);
    total += w;
    first += w * theta;
    second += w * theta * theta;
  }
  if (!(total > 0)) throw new Error("posterior has no mass on the grid");
  const m = first / total;
  return { mean: m, variance: Math.max(0, second / total - m * m) };
}

export interface MarginalFit {
  mean: number;
  sd: number;
  iterations: number;
}

/** θ ~ N(μ, σ²) with no covariates. */
export function fitMarginal(
  logLik: readonly (readonly number[])[],
  grid: readonly number[],
  options: FitOptions = {},
): MarginalFit {
  const fit = fitLatentRegression(
    logLik,
    logLik.map(() => [1]),
    grid,
    undefined,
    options,
  );
  return { mean: fit.beta[0] as number, sd: fit.sd, iterations: fit.iterations };
}

export interface RegressionFit {
  /** Coefficients in the column order of the design. */
  beta: number[];
  /** Residual SD σ_w. */
  sd: number;
  iterations: number;
}

/** Solves the symmetric positive-definite system A x = b (Cholesky). */
export function solveSpd(a: readonly (readonly number[])[], b: readonly number[]): number[] {
  const n = b.length;
  const l: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = a[i]?.[j] as number;
      for (let k = 0; k < j; k++) s -= (l[i]?.[k] as number) * (l[j]?.[k] as number);
      if (i === j) {
        if (!(s > 1e-12)) throw new Error("design matrix is singular");
        (l[i] as number[])[i] = Math.sqrt(s);
      } else {
        (l[i] as number[])[j] = s / (l[j]?.[j] as number);
      }
    }
  }
  const y = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let s = b[i] as number;
    for (let k = 0; k < i; k++) s -= (l[i]?.[k] as number) * (y[k] as number);
    y[i] = s / (l[i]?.[i] as number);
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i] as number;
    for (let k = i + 1; k < n; k++) s -= (l[k]?.[i] as number) * (x[k] as number);
    x[i] = s / (l[i]?.[i] as number);
  }
  return x;
}

const dot = (x: readonly number[], y: readonly number[]) => x.reduce((s, v, i) => s + v * (y[i] as number), 0);

/**
 * θᵢ ~ N(xᵢ′β, σ_w²) by EM. E-step: posterior mean mᵢ and variance vᵢ under
 * the current prior. M-step: β by least squares of mᵢ on x; σ_w² is the mean
 * of vᵢ + (mᵢ − xᵢ′β)². `start` warm-starts the iterations.
 */
export function fitLatentRegression(
  logLik: readonly (readonly number[])[],
  design: readonly (readonly number[])[],
  grid: readonly number[],
  start?: { beta: readonly number[]; sd: number },
  options: FitOptions = {},
): RegressionFit {
  const n = logLik.length;
  if (design.length !== n || n === 0) throw new Error("design and likelihoods differ in length");
  const p = design[0]?.length ?? 0;
  const tolerance = options.tolerance ?? DEFAULT_TOLERANCE;
  const maxIterations = options.maxIterations ?? DEFAULT_MAX_ITERATIONS;
  const lik = scaledLikelihoods(logLik, grid.length);

  const xtx = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => design.reduce((s, x) => s + (x[i] as number) * (x[j] as number), 0)),
  );

  let beta = start ? [...start.beta] : [0, ...new Array<number>(p - 1).fill(0)];
  let sd = start?.sd ?? 1;
  if (beta.length !== p) throw new Error("start has the wrong number of coefficients");

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    const post = lik.map((l, i) => posteriorMoments(l, grid, dot(design[i] as number[], beta), sd));
    const xtm = Array.from({ length: p }, (_, j) =>
      post.reduce((s, m, i) => s + (design[i]?.[j] as number) * m.mean, 0),
    );
    const nextBeta = solveSpd(xtx, xtm);
    let ss = 0;
    post.forEach((m, i) => {
      const r = m.mean - dot(design[i] as number[], nextBeta);
      ss += m.variance + r * r;
    });
    const nextSd = Math.sqrt(ss / n);
    const change = Math.max(Math.abs(nextSd - sd), ...nextBeta.map((b, j) => Math.abs(b - (beta[j] as number))));
    beta = nextBeta;
    sd = nextSd;
    if (change < tolerance) return { beta, sd, iterations: iteration };
  }
  throw new Error(`EM did not converge in ${maxIterations} iterations`);
}

/** Per-subject EAPs under N(0, 1), for comparison with the fitted spread. */
export function standardEaps(logLik: readonly (readonly number[])[], grid: readonly number[]): number[] {
  return scaledLikelihoods(logLik, grid.length).map((l) => posteriorMoments(l, grid, 0, 1).mean);
}
