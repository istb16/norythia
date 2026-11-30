import { describe, expect, it } from "vitest";
import type { NormGroup } from "../data/schemas.ts";
import { Z_95 } from "../irt/eap.ts";
import { estimateNormed, groupFor, sensitivity } from "./norms.ts";
import { normsFixture } from "./testing.ts";

const NORMS = normsFixture();

/** A group with no uncertainty of its own. */
const exact = (mean: number, sd: number): NormGroup => ({ mean, sd, meanSe: 0, sdRelSe: 0, corr: 0 });

describe("estimateNormed", () => {
  it("z and scores", () => {
    const group = exact(0.5, 0.8);
    const cases: [number, number, number][] = [
      [0.5, 100, 50],
      [0.5 + 0.8, 115, 60],
      [0.5 - 0.8, 85, 40],
      [0.5 - 1.6, 70, 30],
    ];
    for (const [theta, iq, deviation] of cases) {
      const result = estimateNormed({ theta, se: 0 }, group, NORMS);
      expect(result.iq.value).toEqual({ value: iq, bound: null });
      expect(result.deviation.value).toEqual({ value: deviation, bound: null });
    }
    expect(estimateNormed({ theta: 0.5, se: 0 }, group, NORMS).z).toBe(0);
  });

  it("interval", () => {
    const group = NORMS.overall;
    const theta = -0.3;
    const se = 0.4;
    const result = estimateNormed({ theta, se }, group, NORMS);

    const z = (theta - group.mean) / group.sd;
    const variance =
      (se ** 2 + group.meanSe ** 2) / group.sd ** 2 +
      z ** 2 * group.sdRelSe ** 2 +
      (2 * z * group.corr * group.meanSe * group.sdRelSe) / group.sd;
    expect(result.z).toBeCloseTo(-1, 12);
    expect(result.zSe).toBeCloseTo(Math.sqrt(variance), 12);
    // Hand value: (0.16 + 0.09)/0.64 + 0.01 − 2·0.4·0.3·0.1/0.8 = 0.370625.
    expect(result.zSe).toBeCloseTo(Math.sqrt(0.370625), 12);

    // The correlation term matters: without it the interval is wider for negative z.
    const uncorrelated = estimateNormed({ theta, se }, { ...group, corr: 0 }, NORMS);
    expect(uncorrelated.zSe).toBeGreaterThan(result.zSe);

    expect(result.iq.lo.value).toBe(Math.round(100 + 15 * (result.z - Z_95 * result.zSe)));
    expect(result.iq.hi.value).toBe(Math.round(100 + 15 * (result.z + Z_95 * result.zSe)));
    expect(result.deviation.lo.value).toBe(Math.round(50 + 10 * (result.z - Z_95 * result.zSe)));
    expect(result.deviation.hi.value).toBe(Math.round(50 + 10 * (result.z + Z_95 * result.zSe)));

    for (const score of [result.iq, result.deviation]) {
      expect(score.lo.value).toBeLessThan(score.value.value);
      expect(score.value.value).toBeLessThan(score.hi.value);
    }
  });

  it("never returns a negative or NaN standard error at corr = -1", () => {
    // Var(z) = (meanSe/sd − z·sdRelSe)² here, which is 0 at z = 1; the clamp keeps rounding noise out of the sqrt.
    const group: NormGroup = { mean: 0.3, sd: 0.3, meanSe: 0.3, sdRelSe: 1, corr: -1 };
    for (const theta of [0.6, 0.6 + 1e-9, 0.6 - 1e-9, -2, 3]) {
      const result = estimateNormed({ theta, se: 0 }, group, NORMS);
      expect(Number.isFinite(result.zSe)).toBe(true);
      expect(result.zSe).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(result.iq.lo.value)).toBe(true);
      expect(Number.isFinite(result.iq.hi.value)).toBe(true);
    }
  });

  it("clamps a rounding-induced negative variance to zero", () => {
    // Unclamped, the variance here is about -2.2e-16.
    const group: NormGroup = { mean: 0.3, sd: 0.1, meanSe: 0.1, sdRelSe: 0.4, corr: -1 };
    const result = estimateNormed({ theta: 0.5499999999, se: 0 }, group, NORMS);
    expect(result.zSe).toBe(0);
    expect(Number.isFinite(result.iq.lo.value)).toBe(true);
    expect(Number.isFinite(result.iq.hi.value)).toBe(true);
    expect(Number.isFinite(result.deviation.lo.value)).toBe(true);
    expect(Number.isFinite(result.deviation.hi.value)).toBe(true);
  });

  it("rounding", () => {
    const group = exact(0, 1);
    // 107.5 and 52.5 are exact ties and round up.
    expect(estimateNormed({ theta: 0.5, se: 0 }, group, NORMS).iq.value.value).toBe(108);
    expect(estimateNormed({ theta: 0.25, se: 0 }, group, NORMS).deviation.value.value).toBe(53);
    expect(estimateNormed({ theta: -0.5, se: 0 }, group, NORMS).iq.value.value).toBe(93);

    // z = 0.1 ± 1.96·0.3: IQ 92.68–110.32, deviation 45.12–56.88.
    const result = estimateNormed({ theta: 0.1, se: 0.3 }, group, NORMS);
    expect(result.iq.lo.value).toBe(93);
    expect(result.iq.value.value).toBe(102);
    expect(result.iq.hi.value).toBe(110);
    expect(result.deviation.lo.value).toBe(45);
    expect(result.deviation.value.value).toBe(51);
    expect(result.deviation.hi.value).toBe(57);
  });

  it("clamping", () => {
    const group = exact(0, 1);
    const at = (theta: number) => estimateNormed({ theta, se: 0 }, group, NORMS);

    expect(at(3).iq.value).toEqual({ value: 145, bound: "atOrAbove" });
    expect(at(3).deviation.value).toEqual({ value: 80, bound: "atOrAbove" });
    expect(at(3.5).iq.value).toEqual({ value: 145, bound: "atOrAbove" });
    expect(at(2.99).iq.value.bound).toBeNull();

    expect(at(-3).iq.value).toEqual({ value: 55, bound: "atOrBelow" });
    expect(at(-3).deviation.value).toEqual({ value: 20, bound: "atOrBelow" });
    expect(at(-3.5).iq.value).toEqual({ value: 55, bound: "atOrBelow" });
    expect(at(-2.99).iq.value.bound).toBeNull();

    // Interval ends are clamped on their own.
    const wide = estimateNormed({ theta: 2, se: 1 }, group, NORMS);
    expect(wide.iq.value.bound).toBeNull();
    expect(wide.iq.hi).toEqual({ value: 145, bound: "atOrAbove" });
    expect(wide.iq.lo.bound).toBeNull();
  });

  it("extreme θ", () => {
    for (const theta of [-3, 3]) {
      const result = estimateNormed({ theta, se: 0.6 }, NORMS.overall, NORMS);
      expect(Number.isFinite(result.z)).toBe(true);
      expect(Number.isFinite(result.zSe)).toBe(true);
      for (const score of [result.iq, result.deviation]) {
        for (const point of [score.lo, score.value, score.hi]) {
          expect(Number.isInteger(point.value)).toBe(true);
        }
      }
    }
    const high = estimateNormed({ theta: 3, se: 0.6 }, NORMS.overall, NORMS);
    expect(high.iq.value).toEqual({ value: 145, bound: "atOrAbove" });
    expect(high.iq.hi).toEqual({ value: 145, bound: "atOrAbove" });
    const low = estimateNormed({ theta: -3, se: 0.6 }, NORMS.overall, NORMS);
    expect(low.iq.value).toEqual({ value: 55, bound: "atOrBelow" });
    expect(low.deviation.lo).toEqual({ value: 20, bound: "atOrBelow" });
  });
});

describe("groupFor", () => {
  it("returns the band or the whole population", () => {
    for (const band of NORMS.ageGroups) {
      expect(groupFor(NORMS, band.id)).toBe(band);
    }
    expect(groupFor(NORMS, null)).toBe(NORMS.overall);
    expect(groupFor(NORMS, "66-99")).toBe(NORMS.overall);
    expect(groupFor(NORMS, "")).toBe(NORMS.overall);
  });
});

describe("sensitivity", () => {
  it("shifting the mean by ±δ moves z by ∓δ/σ", () => {
    const estimate = { theta: 0.9, se: 0.4 };
    const base = estimateNormed(estimate, NORMS.overall, NORMS);
    const result = sensitivity(estimate, NORMS);
    const step = NORMS.chain.selectionAllowance / NORMS.overall.sd;

    expect(result.allowance).toBe(NORMS.chain.selectionAllowance);
    expect(result.usMeanLower.z - base.z).toBeCloseTo(step, 12);
    expect(result.usMeanHigher.z - base.z).toBeCloseTo(-step, 12);
    expect(result.usMeanLower.iq.value.value).toBeGreaterThan(base.iq.value.value);
    expect(result.usMeanHigher.iq.value.value).toBeLessThan(base.iq.value.value);
  });
});
