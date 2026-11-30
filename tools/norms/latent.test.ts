import { describe, expect, it } from "vitest";
import { logLikelihood, makeGrid } from "../../src/core/irt/eap.ts";
import { logP } from "../../src/core/irt/model.ts";
import type { ScoredResponse } from "../../src/core/irt/types.ts";
import { mulberry32 } from "../items/generate.ts";
import { fitLatentRegression, fitMarginal, solveSpd, standardEaps } from "./latent.ts";

const grid = makeGrid({ min: -4, max: 4, points: 81 });

/** 16 items in the range of ds-001: a = 1.3, c = 0.25, difficulties spread over −2.5..2.5. */
const ITEMS = Array.from({ length: 16 }, (_, i) => ({ a: 1.3, b: -2.5 + (5 * i) / 15, c: 0.25 }));

function normal(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/** N = 2,000; two groups with means 0.2 and −0.3 (β = [0.2, −0.5]) and σ_w = 0.8. */
function simulate() {
  const rand = mulberry32(2026);
  const beta = [0.2, -0.5];
  const sd = 0.8;
  const design: number[][] = [];
  const logLik: number[][] = [];
  for (let i = 0; i < 2000; i++) {
    const x = [1, i % 2];
    const theta = (beta[0] as number) + (beta[1] as number) * (x[1] as number) + sd * normal(rand);
    const responses: ScoredResponse[] = ITEMS.map((item, k) => ({
      itemId: String(k),
      ...item,
      correct: rand() < Math.exp(logP(theta, item.a, item.b, item.c)),
    }));
    design.push(x);
    logLik.push(logLikelihood(grid, responses));
  }
  return { design, logLik };
}

const sample = simulate();
const fit = fitLatentRegression(sample.logLik, sample.design, grid);

describe("fitLatentRegression", () => {
  it("recovers σ ≠ 1", () => {
    expect(Math.abs(fit.sd - 0.8)).toBeLessThanOrEqual(0.05);
    const group0 = fit.beta[0] as number;
    const group1 = group0 + (fit.beta[1] as number);
    expect(Math.abs(group0 - 0.2)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(group1 - -0.3)).toBeLessThanOrEqual(0.1);
  });

  it("not shrunk", () => {
    const eaps = standardEaps(sample.logLik, grid);
    const mean = eaps.reduce((s, x) => s + x, 0) / eaps.length;
    const eapSd = Math.sqrt(eaps.reduce((s, x) => s + (x - mean) ** 2, 0) / eaps.length);
    const marginal = fitMarginal(sample.logLik, grid);
    expect(marginal.sd - eapSd).toBeGreaterThanOrEqual(0.1);
  });

  it("throws when EM does not converge within the iteration limit", () => {
    expect(() => fitLatentRegression(sample.logLik, sample.design, grid, undefined, { maxIterations: 1 })).toThrow(
      /did not converge in 1 iterations/,
    );
  });

  it("warm start converges to the same fit", () => {
    const again = fitLatentRegression(sample.logLik, sample.design, grid, { beta: [0, 0], sd: 2 });
    again.beta.forEach((b, j) => expect(b).toBeCloseTo(fit.beta[j] as number, 6));
    expect(again.sd).toBeCloseTo(fit.sd, 6);
  });
});

describe("no prior in the likelihood", () => {
  it("a subject with no responses has a flat likelihood and leaves the fit unchanged", () => {
    const flat = logLikelihood(grid, []);
    expect(flat).toHaveLength(grid.length);
    expect(flat.every((x) => x === 0)).toBe(true);
    const base = fitMarginal(sample.logLik, grid);
    const padded = fitMarginal([...sample.logLik, flat, flat, flat], grid);
    expect(padded.mean).toBeCloseTo(base.mean, 6);
    expect(padded.sd).toBeCloseTo(base.sd, 6);
  });
});

describe("solveSpd", () => {
  it("solves a small system and rejects a singular one", () => {
    expect(solveSpd([[4, 2], [2, 3]], [2, 1]).map((x) => Number(x.toFixed(12)))).toEqual([0.5, 0]);
    expect(() => solveSpd([[1, 1], [1, 1]], [1, 1])).toThrow(/singular/);
  });
});
