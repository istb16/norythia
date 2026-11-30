import { mulberry32 } from "../items/generate.ts";
import { designRow } from "./calibration.ts";
import type { CellWeight } from "./cps.ts";
import { fitLatentRegression, type RegressionFit } from "./latent.ts";

/**
 * Post-stratification of the latent regression to US adults 18–64 (CPS 2022
 * age × education cells): μ_US = Σ w_c μ_c with μ_c = x_c′β, and
 * σ_US² = σ_w² + Σ w_c (μ_c − μ_US)².
 */

export interface UsMoments {
  mean: number;
  sd: number;
}

export function usMoments(fit: Pick<RegressionFit, "beta" | "sd">, weights: readonly CellWeight[]): UsMoments {
  const total = weights.reduce((s, c) => s + c.weight, 0);
  if (Math.abs(total - 1) > 1e-9) throw new Error(`cell weights sum to ${total}`);
  const cellMeans = weights.map((c) => designRow(c.band, c.level).reduce((s, x, j) => s + x * (fit.beta[j] as number), 0));
  const mean = weights.reduce((s, c, i) => s + c.weight * (cellMeans[i] as number), 0);
  const between = weights.reduce((s, c, i) => s + c.weight * ((cellMeans[i] as number) - mean) ** 2, 0);
  return { mean, sd: Math.sqrt(fit.sd * fit.sd + between) };
}

export interface BootstrapSample {
  /** Prior-free log-likelihoods of the subjects in the regression. */
  logLik: readonly (readonly number[])[];
  /** Their design rows (same order). */
  design: readonly (readonly number[])[];
  grid: readonly number[];
  weights: readonly CellWeight[];
  /** The full-sample fit; every draw starts from it. */
  fit: RegressionFit;
}

/** Tolerance of the warm-started refits. */
const BOOTSTRAP_TOLERANCE = 1e-8;

/**
 * Seeded subject bootstrap: B resamples with replacement, each refitted from
 * the full-sample fit. Returns the 2×2 sample covariance (n − 1) of the paired
 * draws of (μ_US, ln σ_US).
 */
export function bootstrapUs(sample: BootstrapSample, seed: number, draws: number): [[number, number], [number, number]] {
  if (!Number.isInteger(draws) || draws < 2) throw new Error("need at least two bootstrap draws");
  const rand = mulberry32(seed);
  const n = sample.logLik.length;
  const pairs: [number, number][] = [];
  for (let b = 0; b < draws; b++) {
    const pick = Array.from({ length: n }, () => Math.floor(rand() * n));
    const fit = fitLatentRegression(
      pick.map((i) => sample.logLik[i] as number[]),
      pick.map((i) => sample.design[i] as number[]),
      sample.grid,
      sample.fit,
      { tolerance: BOOTSTRAP_TOLERANCE },
    );
    const us = usMoments(fit, sample.weights);
    pairs.push([us.mean, Math.log(us.sd)]);
  }
  const mean = [0, 1].map((k) => pairs.reduce((s, p) => s + (p[k] as number), 0) / draws);
  const cov = (j: number, k: number) =>
    pairs.reduce((s, p) => s + ((p[j] as number) - (mean[j] as number)) * ((p[k] as number) - (mean[k] as number)), 0) /
    (draws - 1);
  return [
    [cov(0, 0), cov(0, 1)],
    [cov(1, 0), cov(1, 1)],
  ];
}
