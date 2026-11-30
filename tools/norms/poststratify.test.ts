import { describe, expect, it } from "vitest";
import { logLikelihood, makeGrid } from "../../src/core/irt/eap.ts";
import { logP } from "../../src/core/irt/model.ts";
import { mulberry32 } from "../items/generate.ts";
import { designRow } from "./calibration.ts";
import { EDUCATION_LEVELS, US_AGE_BANDS, type CellWeight } from "./cps.ts";
import { fitLatentRegression } from "./latent.ts";
import { bootstrapUs, usMoments, type BootstrapSample } from "./poststratify.ts";

describe("usMoments", () => {
  it("2×2 fixture", () => {
    // Coefficients: intercept 0.1, age 25–34 −0.2, bachelor +0.3; all others 0.
    const beta = designRow("18-24", "highSchoolOrLess").map(() => 0);
    beta[0] = 0.1;
    beta[1] = -0.2;
    beta[8] = 0.3;
    expect(designRow("25-34", "bachelor")).toEqual([1, 1, 0, 0, 0, 0, 0, 0, 1, 0]);
    const weights: CellWeight[] = [
      { band: "18-24", level: "highSchoolOrLess", weight: 0.4 }, // μ_c = 0.1
      { band: "18-24", level: "bachelor", weight: 0.1 }, // 0.4
      { band: "25-34", level: "highSchoolOrLess", weight: 0.3 }, // −0.1
      { band: "25-34", level: "bachelor", weight: 0.2 }, // 0.2
    ];
    const us = usMoments({ beta, sd: 0.5 }, weights);
    // μ = 0.04 + 0.04 − 0.03 + 0.04 = 0.09
    expect(us.mean).toBeCloseTo(0.09, 12);
    // between = 0.4·0.01² + 0.1·0.31² + 0.3·0.19² + 0.2·0.11² = 0.0229; σ² = 0.25 + 0.0229
    expect(us.sd * us.sd).toBeCloseTo(0.2729, 12);
  });

  it("rejects weights that do not sum to 1", () => {
    expect(() => usMoments({ beta: new Array(9).fill(0), sd: 1 }, [{ band: "18-24", level: "bachelor", weight: 0.5 }])).toThrow(
      /sum/,
    );
  });
});

function smallSample(): BootstrapSample {
  const grid = makeGrid({ min: -4, max: 4, points: 41 });
  const rand = mulberry32(7);
  // Every age band × education cell, 12 subjects each.
  const cells = US_AGE_BANDS.flatMap((b) => EDUCATION_LEVELS.map((level) => ({ band: b.id, level })));
  const logLik: number[][] = [];
  const design: number[][] = [];
  for (let i = 0; i < 12 * cells.length; i++) {
    const { band, level } = cells[i % cells.length] as (typeof cells)[number];
    const theta = 2 * rand() - 1;
    const responses = Array.from({ length: 8 }, (_, k) => {
      const item = { a: 1.2, b: -1 + k / 4, c: 0.25 };
      return { itemId: String(k), ...item, correct: rand() < Math.exp(logP(theta, item.a, item.b, item.c)) };
    });
    logLik.push(logLikelihood(grid, responses));
    design.push(designRow(band, level));
  }
  const weights: CellWeight[] = cells.map(({ band, level }) => ({ band, level, weight: 1 / cells.length }));
  const fit = fitLatentRegression(logLik, design, grid);
  return { logLik, design, grid, weights, fit };
}

describe("bootstrapUs", () => {
  it("seeded bootstrap", { timeout: 60_000 }, () => {
    const sample = smallSample();
    const first = bootstrapUs(sample, 11, 12);
    const second = bootstrapUs(sample, 11, 12);
    const other = bootstrapUs(sample, 12, 12);
    expect(second).toEqual(first);
    expect(other).not.toEqual(first);
    expect(first[0][0]).toBeGreaterThan(0);
    expect(first[1][1]).toBeGreaterThan(0);
    expect(first[0][1]).toBe(first[1][0]);
  });

  it("needs at least two draws", () => {
    const sample = smallSample();
    expect(() => bootstrapUs(sample, 11, 1)).toThrow(/at least two/);
    expect(() => bootstrapUs(sample, 11, 0)).toThrow(/at least two/);
    expect(() => bootstrapUs(sample, 11, 2.5)).toThrow(/at least two/);
  });
});
