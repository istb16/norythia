import { describe, expect, it } from "vitest";
import type { NormGroup, NormReference, Norms, ReferenceId } from "../data/schemas.ts";
import { Z_95 } from "../irt/eap.ts";
import {
  defaultReference,
  estimateNormed,
  groupFor,
  referenceById,
  sensitivity,
  showsDeviation,
  withoutAllowance,
} from "./norms.ts";
import { normsFixture, normsFixtureWith } from "./testing.ts";

function reference(norms: Norms, id: ReferenceId): NormReference {
  const found = referenceById(norms, id);
  if (!found) throw new Error(`fixture needs the ${id} reference`);
  return found;
}

const NORMS = normsFixture();
const JP = reference(NORMS, "jp");
const US = reference(NORMS, "us");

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
    const group = JP.overall;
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
      const result = estimateNormed({ theta, se: 0.6 }, JP.overall, NORMS);
      expect(Number.isFinite(result.z)).toBe(true);
      expect(Number.isFinite(result.zSe)).toBe(true);
      for (const score of [result.iq, result.deviation]) {
        for (const point of [score.lo, score.value, score.hi]) {
          expect(Number.isInteger(point.value)).toBe(true);
        }
      }
    }
    const high = estimateNormed({ theta: 3, se: 0.6 }, JP.overall, NORMS);
    expect(high.iq.value).toEqual({ value: 145, bound: "atOrAbove" });
    expect(high.iq.hi).toEqual({ value: 145, bound: "atOrAbove" });
    const low = estimateNormed({ theta: -3, se: 0.6 }, JP.overall, NORMS);
    expect(low.iq.value).toEqual({ value: 55, bound: "atOrBelow" });
    expect(low.deviation.lo).toEqual({ value: 20, bound: "atOrBelow" });
  });
});

describe("references", () => {
  it("finds a reference by id", () => {
    expect(referenceById(NORMS, "jp")?.population.country).toBe("JP");
    expect(referenceById(NORMS, "us")?.population.country).toBe("US");
    expect(referenceById(normsFixtureWith(["jp"]), "us")).toBeUndefined();
  });

  it("default reference per locale", () => {
    expect(defaultReference(NORMS, "ja")).toBe(JP);
    expect(defaultReference(NORMS, "en")).toBe(US);
  });

  it("default reference falls back to the first reference", () => {
    const norms = normsFixture();
    norms.references.reverse();
    // A dangling id is rejected by the schema; the lookup still returns a reference.
    const dangling = { ...normsFixtureWith(["jp"]), defaultReference: { ja: "jp", en: "us" } } satisfies Norms;
    expect(defaultReference(dangling, "en").id).toBe("jp");
    expect(defaultReference(dangling, "ja").id).toBe("jp");
    const usOnly = { ...normsFixtureWith(["us"]), defaultReference: { ja: "jp", en: "us" } } satisfies Norms;
    expect(defaultReference(usOnly, "ja").id).toBe("us");
    expect(defaultReference(norms, "ja").id).toBe("jp");
  });

  it("showsDeviation only for ja + JP", () => {
    expect(showsDeviation(JP, "ja")).toBe(true);
    expect(showsDeviation(JP, "en")).toBe(false);
    expect(showsDeviation(US, "ja")).toBe(false);
    expect(showsDeviation(US, "en")).toBe(false);
  });

  it("US reference conversion and interval", () => {
    // US group: mean −0.1, sd 1.03, meanSe 0.1581, sdRelSe 0.04, corr 0.0316.
    const result = estimateNormed({ theta: 0.4, se: 0.3 }, US.overall, NORMS);
    const z = 0.5 / 1.03;
    const variance = (0.09 + 0.1581 ** 2) / 1.03 ** 2 + z ** 2 * 0.04 ** 2 + (2 * z * 0.0316 * 0.1581 * 0.04) / 1.03;
    expect(result.z).toBeCloseTo(0.485437, 6);
    expect(result.zSe).toBeCloseTo(Math.sqrt(variance), 12);
    // zSe ≈ 0.3301: IQ 100 + 15·0.4854 = 107.28, interval 107.28 ∓ 15·1.96·0.3301 = 97.58 to 116.99.
    expect(result.zSe).toBeCloseTo(0.3301, 4);
    expect(result.iq.value).toEqual({ value: 107, bound: null });
    expect(result.iq.lo).toEqual({ value: 98, bound: null });
    expect(result.iq.hi).toEqual({ value: 117, bound: null });
  });
});

describe("groupFor", () => {
  it("returns the band or the whole population", () => {
    for (const band of JP.ageGroups) {
      expect(groupFor(JP, band.id)).toBe(band);
    }
    expect(groupFor(JP, null)).toBe(JP.overall);
    expect(groupFor(JP, "66-99")).toBe(JP.overall);
    expect(groupFor(JP, "")).toBe(JP.overall);
  });

  it("returns overall for a reference without bands or an unknown id", () => {
    expect(US.ageGroups).toHaveLength(0);
    expect(groupFor(US, null)).toBe(US.overall);
    expect(groupFor(US, "16-24")).toBe(US.overall);
    expect(groupFor(US, "unknown")).toBe(US.overall);
  });
});

describe("withoutAllowance", () => {
  it("takes δ² out of the mean's variance and keeps the covariance", () => {
    const group = withoutAllowance(US.overall, 0.15);
    const meanSe = Math.sqrt(0.1581 ** 2 - 0.15 ** 2);
    expect(group.meanSe).toBeCloseTo(meanSe, 12);
    expect(group.meanSe).toBeCloseTo(0.05, 3);
    expect(group.corr * group.meanSe).toBeCloseTo(0.0316 * 0.1581, 12);
    expect(group).toMatchObject({ mean: -0.1, sd: 1.03, sdRelSe: 0.04 });
    expect(withoutAllowance(US.overall, 0)).toEqual(US.overall);
  });

  it("keeps the band fields", () => {
    const band = JP.ageGroups[0];
    if (!band) throw new Error("fixture needs the band");
    expect(withoutAllowance(band, 0.3)).toMatchObject({ id: "16-24", ageMin: 16, ageMax: 24 });
  });
});

describe("sensitivity", () => {
  const estimate = { theta: 0.9, se: 0.4 };

  it("uses the given allowance and moves z by ∓δ/σ", () => {
    for (const [group, allowance] of [
      [US.overall, 0.15],
      [JP.overall, 0.3],
    ] as const) {
      const base = estimateNormed(estimate, group, NORMS);
      const result = sensitivity(estimate, group, allowance, NORMS);
      const step = allowance / group.sd;
      expect(result.allowance).toBe(allowance);
      expect(result.meanLower.z - base.z).toBeCloseTo(step, 12);
      expect(result.meanHigher.z - base.z).toBeCloseTo(-step, 12);
      expect(result.meanLower.iq.value.value).toBeGreaterThan(base.iq.value.value);
      expect(result.meanHigher.iq.value.value).toBeLessThan(base.iq.value.value);
    }
  });

  it("removes the allowance from the shifted error", () => {
    // Japanese whole population: meanSe 0.3 and δ 0.3 leave no error on the mean.
    const jp = sensitivity(estimate, JP.overall, 0.3, NORMS);
    const jpZ = (0.9 - (0.5 - 0.3)) / 0.8;
    // Var(z) = se²/σ² + z²·sdRelSe² with meanSe' = 0 and corr' = 0.
    expect(jp.meanLower.z).toBeCloseTo(jpZ, 12);
    expect(jp.meanLower.zSe).toBeCloseTo(Math.sqrt(0.16 / 0.64 + jpZ ** 2 * 0.01), 12);

    // US: meanSe 0.1581 and δ 0.15 leave meanSe' ≈ 0.05 with corr' = corr·0.1581/meanSe'.
    const meanSe = Math.sqrt(0.1581 ** 2 - 0.15 ** 2);
    const corr = (0.0316 * 0.1581) / meanSe;
    const us = sensitivity(estimate, US.overall, 0.15, NORMS);
    const usZ = (0.9 - (-0.1 - 0.15)) / 1.03;
    const variance = (0.16 + meanSe ** 2) / 1.03 ** 2 + usZ ** 2 * 0.04 ** 2 + (2 * usZ * corr * meanSe * 0.04) / 1.03;
    expect(us.meanLower.z).toBeCloseTo(usZ, 12);
    expect(us.meanLower.zSe).toBeCloseTo(Math.sqrt(variance), 12);

    for (const [result, group] of [
      [jp, JP.overall],
      [us, US.overall],
    ] as const) {
      const main = estimateNormed(estimate, group, NORMS);
      expect(result.meanLower.zSe).toBeLessThan(main.zSe);
      expect(result.meanHigher.zSe).toBeLessThan(main.zSe);
    }
  });

  it("works on an age band", () => {
    const band = groupFor(JP, "16-24");
    expect(band).toMatchObject({ mean: 0.7, sd: 0.75, meanSe: 0.32 });
    const result = sensitivity(estimate, band, 0.3, NORMS);
    const meanSe = Math.sqrt(0.32 ** 2 - 0.3 ** 2);
    // 0.35·0.32/meanSe is just above 1 for these made-up numbers, so it is clamped.
    const corr = Math.min(1, (0.35 * 0.32) / meanSe);
    expect(corr).toBe(1);
    for (const [shifted, mean] of [
      [result.meanLower, 0.4],
      [result.meanHigher, 1.0],
    ] as const) {
      const z = (0.9 - mean) / 0.75;
      const variance = (0.16 + meanSe ** 2) / 0.75 ** 2 + z ** 2 * 0.12 ** 2 + (2 * z * corr * meanSe * 0.12) / 0.75;
      expect(shifted.z).toBeCloseTo(z, 12);
      expect(shifted.zSe).toBeCloseTo(Math.sqrt(variance), 12);
    }
  });

  it("never yields NaN when δ exceeds meanSe", () => {
    // Not loadable data (the schema requires meanSe ≥ allowance); called directly.
    const group: NormGroup = { mean: 0.2, sd: 0.9, meanSe: 0.1, sdRelSe: 0.05, corr: -0.6 };
    expect(withoutAllowance(group, 0.3)).toMatchObject({ meanSe: 0, corr: 0 });
    const result = sensitivity({ theta: 0.5, se: 0.3 }, group, 0.3, NORMS);
    for (const shifted of [result.meanLower, result.meanHigher]) {
      expect(Number.isFinite(shifted.z)).toBe(true);
      expect(Number.isFinite(shifted.zSe)).toBe(true);
      for (const point of [shifted.iq.lo, shifted.iq.value, shifted.iq.hi]) expect(Number.isFinite(point.value)).toBe(true);
    }
  });
});
