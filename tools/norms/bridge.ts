/**
 * From the US adult distribution on the θ scale to the Japanese adult one
 * (chain steps 7–8). The PIAAC statistics v̄ (ds-006, 3-domain mean) are
 *   g  = (m_JP − m_US)/s_US,   r = s_JP/s_US,
 *   d_a = (m_a − m_JP)/s_JP,   q_a = s_a/s_JP   for each Japanese age band a.
 * Then μ_JP = μ_US + g·σ_US, σ_JP = r·σ_US, μ_a = μ_JP + d_a·σ_JP, σ_a = q_a·σ_JP.
 *
 * Uncertainty: p = (μ_US, ln σ_US, v̄) has covariance
 * blockdiag(Σ_US + δ² on μ_US, S_dom + S_samp); each group's (μ, ln σ) gets
 * J Σ_p Jᵀ with the analytic Jacobian J.
 *
 * δ enters only Var(μ_US), and every group's mean has derivative 1 with
 * respect to μ_US while every ln σ has derivative 0, so each group gets δ² on
 * the variance of its mean and nothing else. The US reference (`usReference`)
 * is the same treatment with an identity Jacobian and its own δ:
 *   meanSe = √(Σ_US[0][0] + δ²), sdRelSe = √Σ_US[1][1],
 *   corr = Σ_US[0][1]/(meanSe·sdRelSe).
 */

export type Matrix = number[][];

export interface UsDistribution {
  mean: number;
  sd: number;
}

export interface Moments {
  mean: number;
  sd: number;
}

export interface NormMoments {
  overall: Moments;
  bands: Moments[];
}

/** Number of age bands encoded in a statistics vector of length 2 + 2B. */
export function bandCount(vbar: readonly number[]): number {
  const bands = (vbar.length - 2) / 2;
  if (!Number.isInteger(bands) || bands < 1) throw new Error(`statistics vector has length ${vbar.length}`);
  return bands;
}

function at(v: readonly number[], i: number): number {
  const x = v[i];
  if (x === undefined || !Number.isFinite(x)) throw new Error(`statistic ${i} is missing`);
  return x;
}

export function normMoments(us: UsDistribution, vbar: readonly number[]): NormMoments {
  const bands = bandCount(vbar);
  const g = at(vbar, 0);
  const r = at(vbar, 1);
  const overall = { mean: us.mean + g * us.sd, sd: r * us.sd };
  return {
    overall,
    bands: Array.from({ length: bands }, (_, a) => ({
      mean: overall.mean + at(vbar, 2 + a) * overall.sd,
      sd: at(vbar, 2 + bands + a) * overall.sd,
    })),
  };
}

/**
 * ∂(μ_g, ln σ_g)/∂p for the whole population (first) and each band, with
 * p = (μ_US, ln σ_US, v̄₁ … v̄ₖ). Each entry is a 2 × (2 + k) matrix.
 */
export function jacobian(us: UsDistribution, vbar: readonly number[]): Matrix[] {
  const bands = bandCount(vbar);
  const size = 2 + vbar.length;
  const g = at(vbar, 0);
  const r = at(vbar, 1);
  const s = us.sd;
  const row = () => new Array<number>(size).fill(0);

  const overallMean = row();
  overallMean[0] = 1;
  overallMean[1] = g * s;
  overallMean[2] = s;
  const overallLogSd = row();
  overallLogSd[1] = 1;
  overallLogSd[3] = 1 / r;
  const out: Matrix[] = [[overallMean, overallLogSd]];

  for (let a = 0; a < bands; a++) {
    const d = at(vbar, 2 + a);
    const q = at(vbar, 2 + bands + a);
    const mean = row();
    mean[0] = 1;
    mean[1] = s * (g + d * r);
    mean[2] = s;
    mean[3] = d * s;
    mean[4 + a] = r * s;
    const logSd = row();
    logSd[1] = 1;
    logSd[3] = 1 / r;
    logSd[4 + bands + a] = 1 / q;
    out.push([mean, logSd]);
  }
  return out;
}

function checkSquare(m: Matrix, n: number, name: string): void {
  if (m.length !== n || m.some((row) => row.length !== n || row.some((x) => !Number.isFinite(x)))) {
    throw new Error(`${name} is not ${n}×${n}`);
  }
}

/** An allowance δ is a non-negative SD; squaring would hide a sign error. */
function checkAllowance(allowance: number): void {
  if (!Number.isFinite(allowance) || allowance < 0) {
    throw new Error(`allowance must be a finite number ≥ 0, got ${allowance}`);
  }
}

/** blockdiag(usCov + allowance² on μ_US, vCov). */
export function inputCovariance(usCov: Matrix, vCov: Matrix, allowance: number): Matrix {
  checkSquare(usCov, 2, "US covariance");
  checkAllowance(allowance);
  const k = vCov.length;
  checkSquare(vCov, k, "statistics covariance");
  const n = 2 + k;
  const out: Matrix = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) (out[i] as number[])[j] = usCov[i]?.[j] as number;
  (out[0] as number[])[0] = (usCov[0]?.[0] as number) + allowance * allowance;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) (out[2 + i] as number[])[2 + j] = vCov[i]?.[j] as number;
  return out;
}

/** J Σ Jᵀ. */
export function propagate(j: Matrix, sigma: Matrix): Matrix {
  const js = j.map((row) => sigma[0]?.map((_, c) => row.reduce((s, x, k) => s + x * (sigma[k]?.[c] as number), 0)) ?? []);
  return js.map((row) => j.map((other) => row.reduce((s, x, k) => s + x * (other[k] as number), 0)));
}

export interface Group {
  mean: number;
  sd: number;
  /** SD of the mean's error. */
  meanSe: number;
  /** SD of ln(sd)'s error. */
  sdRelSe: number;
  /** Correlation of the two errors (0 when either is 0). */
  corr: number;
}

export function groupFromCovariance(moments: Moments, cov: Matrix): Group {
  const meanSe = Math.sqrt(Math.max(0, cov[0]?.[0] as number));
  const sdRelSe = Math.sqrt(Math.max(0, cov[1]?.[1] as number));
  const corr = meanSe > 0 && sdRelSe > 0 ? Math.max(-1, Math.min(1, (cov[0]?.[1] as number) / (meanSe * sdRelSe))) : 0;
  return { mean: moments.mean, sd: moments.sd, meanSe, sdRelSe, corr };
}

/**
 * The US adult reference: `us` with the covariance of (μ_US, ln σ_US), and
 * the allowance δ added as δ² to the variance of the mean only.
 */
export function usReference(us: UsDistribution, usCov: Matrix, allowance: number): Group {
  checkSquare(usCov, 2, "US covariance");
  checkAllowance(allowance);
  const c00 = usCov[0]?.[0] as number;
  const c01 = usCov[0]?.[1] as number;
  const c11 = usCov[1]?.[1] as number;
  return groupFromCovariance(us, [
    [c00 + allowance * allowance, c01],
    [c01, c11],
  ]);
}

export interface BridgeInput {
  /** Statistic labels in vector order. */
  statistics: readonly string[];
  /** v̄: the mean of the per-domain vectors. */
  centre: readonly number[];
  /** S_dom: sample covariance of the per-domain vectors (n − 1). */
  domainCovariance: Matrix;
  /** S_samp: sampling covariance of v̄. */
  samplingCovariance: Matrix;
}

export interface JapanNorms {
  overall: Group;
  bands: Group[];
}

/**
 * Japanese adult norms on the θ scale with first-order joint uncertainty.
 * `usCov` is the covariance of (μ_US, ln σ_US); `allowance` (δ) is added as
 * δ² to the variance of μ_US only.
 */
export function japanNorms(us: UsDistribution, usCov: Matrix, input: BridgeInput, allowance: number): JapanNorms {
  const k = input.centre.length;
  if (input.statistics.length !== k) throw new Error("statistic labels and centre differ in length");
  checkSquare(input.domainCovariance, k, "domain covariance");
  checkSquare(input.samplingCovariance, k, "sampling covariance");
  const vCov = input.domainCovariance.map((row, i) => row.map((x, j) => x + (input.samplingCovariance[i]?.[j] as number)));
  const sigma = inputCovariance(usCov, vCov, allowance);
  const moments = normMoments(us, input.centre);
  const [overall, ...bands] = jacobian(us, input.centre).map((j) => propagate(j, sigma));
  return {
    overall: groupFromCovariance(moments.overall, overall as Matrix),
    bands: bands.map((cov, a) => groupFromCovariance(moments.bands[a] as Moments, cov)),
  };
}
