import { describe, expect, it } from "vitest";
import type { NormGroup, NormReference, Norms, ReferenceId } from "../data/schemas.ts";
import type { CorrectedEstimate, ScoreBound } from "../irt/correction.ts";
import { Z_95 } from "../irt/eap.ts";
import {
  defaultReference,
  estimateNormed,
  groupFor,
  referenceById,
  sensitivity,
  showsDeviation,
  withoutAllowance,
  type NormedEstimate,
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

/** A corrected estimate with the given ends and flags. */
function corrected(
  theta: number,
  lo: number,
  hi: number,
  bounds: { theta?: ScoreBound; lo?: ScoreBound; hi?: ScoreBound } = {},
): CorrectedEstimate {
  return {
    theta: { value: theta, bound: bounds.theta ?? null },
    lo: { value: lo, bound: bounds.lo ?? null },
    hi: { value: hi, bound: bounds.hi ?? null },
  };
}

/** A zero-width interval: only the group's uncertainty is left. */
const point = (theta: number) => corrected(theta, theta, theta);

/** The old symmetric interval θ ± 1.96·se. */
const symmetric = (theta: number, se: number) => corrected(theta, theta - Z_95 * se, theta + Z_95 * se);

/** The old formula: Var(z) = (se² + meanSe²)/σ² + z²·sdRelSe² + 2z·corr·meanSe·sdRelSe/σ. */
function oldZSe(theta: number, se: number, group: NormGroup): number {
  const z = (theta - group.mean) / group.sd;
  return Math.sqrt(
    Math.max(
      0,
      (se ** 2 + group.meanSe ** 2) / group.sd ** 2 +
        z ** 2 * group.sdRelSe ** 2 +
        (2 * z * group.corr * group.meanSe * group.sdRelSe) / group.sd,
    ),
  );
}

/** Every shown score is a finite integer, and the ends are ordered. */
function expectShowable(result: NormedEstimate) {
  expect(Number.isNaN(result.z)).toBe(false);
  expect(Number.isNaN(result.zLo)).toBe(false);
  expect(Number.isNaN(result.zHi)).toBe(false);
  expect(result.zLo).toBeLessThanOrEqual(result.z);
  expect(result.z).toBeLessThanOrEqual(result.zHi);
  for (const score of [result.iq, result.deviation]) {
    for (const p of [score.lo, score.value, score.hi]) {
      expect(Number.isInteger(p.value)).toBe(true);
    }
    expect(score.lo.value).toBeLessThanOrEqual(score.value.value);
    expect(score.value.value).toBeLessThanOrEqual(score.hi.value);
  }
}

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
      const result = estimateNormed(point(theta), group, NORMS);
      expect(result.iq.value).toEqual({ value: iq, bound: null });
      expect(result.deviation.value).toEqual({ value: deviation, bound: null });
    }
    expect(estimateNormed(point(0.5), group, NORMS).z).toBe(0);
  });

  it("combines each side of θ's interval with the group's uncertainty (hand values)", () => {
    // Japanese group: μ 0.5, σ 0.8, meanSe 0.3, sdRelSe 0.1, corr 0.4. θ* 1.3 in [0.9, 2.1].
    const result = estimateNormed(corrected(1.3, 0.9, 2.1), JP.overall, NORMS);
    // z = 1; V_n = 0.09/0.64 + 0.01 + 2·0.4·0.3·0.1/0.8 = 0.180625.
    const vn = 0.180625;
    expect(result.z).toBeCloseTo(1, 12);
    expect(result.z - result.zLo).toBeCloseTo(Math.sqrt(0.5 ** 2 + Z_95 ** 2 * vn), 12);
    expect(result.zHi - result.z).toBeCloseTo(Math.sqrt(1 + Z_95 ** 2 * vn), 12);
    expect(result.z - result.zLo).toBeCloseTo(0.9715, 4);
    expect(result.zHi - result.z).toBeCloseTo(1.3015, 4);
    expect(result.iq).toEqual({
      value: { value: 115, bound: null },
      lo: { value: 100, bound: null },
      hi: { value: 135, bound: null },
    });
    // The lopsided θ interval gives a lopsided score interval.
    expect(result.zHi - result.z).toBeGreaterThan(result.z - result.zLo);
  });

  it("a symmetric θ interval gives the old normal interval", () => {
    for (const [theta, se, group] of [
      [-0.3, 0.4, JP.overall],
      [0.4, 0.3, US.overall],
      [0.7, 0.5, JP.ageGroups[4] ?? JP.overall],
      [0, 0, US.overall],
    ] as const) {
      const result = estimateNormed(symmetric(theta, se), group, NORMS);
      const zSe = oldZSe(theta, se, group);
      expect(result.zHi - result.z).toBeCloseTo(Z_95 * zSe, 12);
      expect(result.z - result.zLo).toBeCloseTo(Z_95 * zSe, 12);
      expect(result.iq.lo.value).toBe(Math.round(100 + 15 * (result.z - Z_95 * zSe)));
      expect(result.iq.hi.value).toBe(Math.round(100 + 15 * (result.z + Z_95 * zSe)));
      expect(result.deviation.lo.value).toBe(Math.round(50 + 10 * (result.z - Z_95 * zSe)));
      expect(result.deviation.hi.value).toBe(Math.round(50 + 10 * (result.z + Z_95 * zSe)));
    }
    // Hand value of the old formula: (0.16 + 0.09)/0.64 + 0.01 − 2·0.4·0.3·0.1/0.8 = 0.370625.
    expect(oldZSe(-0.3, 0.4, JP.overall)).toBeCloseTo(Math.sqrt(0.370625), 12);
    // The correlation term matters: without it the interval is wider for negative z.
    const withCorr = estimateNormed(symmetric(-0.3, 0.4), JP.overall, NORMS);
    const noCorr = estimateNormed(symmetric(-0.3, 0.4), { ...JP.overall, corr: 0 }, NORMS);
    expect(noCorr.zHi - noCorr.z).toBeGreaterThan(withCorr.zHi - withCorr.z);
  });

  it("an open end gives an infinite z end and a flagged score; the finite end keeps the group's uncertainty", () => {
    const group = JP.overall;
    const vn = 0.180625; // at z = 1, as above
    const openLow = estimateNormed(corrected(1.3, -4, 2.1, { lo: "atOrBelow" }), group, NORMS);
    expect(openLow.zLo).toBe(-Infinity);
    expect(openLow.zHi - openLow.z).toBeCloseTo(Math.sqrt(1 + Z_95 ** 2 * vn), 12);
    expect(openLow.iq.lo).toEqual({ value: 55, bound: "atOrBelow" });
    expect(openLow.deviation.lo).toEqual({ value: 20, bound: "atOrBelow" });
    expect(openLow.iq.hi).toEqual({ value: 135, bound: null });
    expectShowable(openLow);

    const openHigh = estimateNormed(corrected(1.3, 0.9, 4, { hi: "atOrAbove" }), group, NORMS);
    expect(openHigh.zHi).toBe(Infinity);
    expect(openHigh.z - openHigh.zLo).toBeCloseTo(Math.sqrt(0.25 + Z_95 ** 2 * vn), 12);
    expect(openHigh.iq.hi).toEqual({ value: 145, bound: "atOrAbove" });
    expect(openHigh.iq.lo).toEqual({ value: 100, bound: null });
    expectShowable(openHigh);

    const both = estimateNormed(corrected(1.3, -4, 4, { lo: "atOrBelow", hi: "atOrAbove" }), group, NORMS);
    expect(both.zLo).toBe(-Infinity);
    expect(both.zHi).toBe(Infinity);
    expect(both.iq.lo).toEqual({ value: 55, bound: "atOrBelow" });
    expect(both.iq.hi).toEqual({ value: 145, bound: "atOrAbove" });
    expectShowable(both);
  });

  it("the two empty-set results are flagged throughout, with the group's uncertainty on the finite end", () => {
    const group = exact(0, 1);
    const withError: NormGroup = { mean: 0, sd: 1, meanSe: 0.3, sdRelSe: 0.1, corr: 0.4 };
    // Everything at or below θ_0 = −4: lower end open, upper end at −4 with distance 0.
    const below = corrected(-4, -4, -4, { theta: "atOrBelow", lo: "atOrBelow", hi: "atOrBelow" });
    const low = estimateNormed(below, group, NORMS);
    expect(low.zLo).toBe(-Infinity);
    expect(low.zHi).toBe(-4);
    expect(low.iq).toEqual({
      value: { value: 55, bound: "atOrBelow" },
      lo: { value: 55, bound: "atOrBelow" },
      hi: { value: 55, bound: "atOrBelow" },
    });
    expectShowable(low);
    const lowError = estimateNormed(below, withError, NORMS);
    // V_n at z = −4: 0.09 + 16·0.01 − 8·0.4·0.3·0.1 = 0.154.
    expect(lowError.zHi - lowError.z).toBeCloseTo(Z_95 * Math.sqrt(0.154), 12);
    expectShowable(lowError);

    // Everything at or above θ_K = 4: upper end open, lower end at 4 with distance 0.
    const above = corrected(4, 4, 4, { theta: "atOrAbove", lo: "atOrAbove", hi: "atOrAbove" });
    const high = estimateNormed(above, group, NORMS);
    expect(high.zHi).toBe(Infinity);
    expect(high.zLo).toBe(4);
    expect(high.iq).toEqual({
      value: { value: 145, bound: "atOrAbove" },
      lo: { value: 145, bound: "atOrAbove" },
      hi: { value: 145, bound: "atOrAbove" },
    });
    expectShowable(high);
    const highError = estimateNormed(above, withError, NORMS);
    // V_n at z = 4: 0.09 + 0.16 + 0.096 = 0.346.
    expect(highError.z - highError.zLo).toBeCloseTo(Z_95 * Math.sqrt(0.346), 12);
    expectShowable(highError);
  });

  it("never returns NaN at corr = -1", () => {
    // V_n = (meanSe/sd − z·sdRelSe)² here, which is 0 at z = 1; the floor keeps rounding noise out of the sqrt.
    const group: NormGroup = { mean: 0.3, sd: 0.3, meanSe: 0.3, sdRelSe: 1, corr: -1 };
    for (const theta of [0.6, 0.6 + 1e-9, 0.6 - 1e-9, -2, 3]) {
      expectShowable(estimateNormed(point(theta), group, NORMS));
    }
  });

  it("floors a rounding-induced negative variance at zero", () => {
    // Unfloored, the variance here is about -2.2e-16.
    const group: NormGroup = { mean: 0.3, sd: 0.1, meanSe: 0.1, sdRelSe: 0.4, corr: -1 };
    const result = estimateNormed(point(0.5499999999), group, NORMS);
    expect(result.zHi - result.z).toBe(0);
    expect(result.z - result.zLo).toBe(0);
    expectShowable(result);
  });

  it("rounding", () => {
    const group = exact(0, 1);
    // 107.5 and 52.5 are exact ties and round up.
    expect(estimateNormed(point(0.5), group, NORMS).iq.value.value).toBe(108);
    expect(estimateNormed(point(0.25), group, NORMS).deviation.value.value).toBe(53);
    expect(estimateNormed(point(-0.5), group, NORMS).iq.value.value).toBe(93);

    // z = 0.1 ± 1.96·0.3: IQ 92.68–110.32, deviation 45.12–56.88.
    const result = estimateNormed(symmetric(0.1, 0.3), group, NORMS);
    expect(result.iq.lo.value).toBe(93);
    expect(result.iq.value.value).toBe(102);
    expect(result.iq.hi.value).toBe(110);
    expect(result.deviation.lo.value).toBe(45);
    expect(result.deviation.value.value).toBe(51);
    expect(result.deviation.hi.value).toBe(57);
  });

  it("clamping", () => {
    const group = exact(0, 1);
    const at = (theta: number) => estimateNormed(point(theta), group, NORMS);

    expect(at(3).iq.value).toEqual({ value: 145, bound: "atOrAbove" });
    expect(at(3).deviation.value).toEqual({ value: 80, bound: "atOrAbove" });
    expect(at(3.5).iq.value).toEqual({ value: 145, bound: "atOrAbove" });
    expect(at(2.99).iq.value.bound).toBeNull();

    expect(at(-3).iq.value).toEqual({ value: 55, bound: "atOrBelow" });
    expect(at(-3).deviation.value).toEqual({ value: 20, bound: "atOrBelow" });
    expect(at(-3.5).iq.value).toEqual({ value: 55, bound: "atOrBelow" });
    expect(at(-2.99).iq.value.bound).toBeNull();

    // Interval ends are clamped on their own.
    const wide = estimateNormed(symmetric(2, 1), group, NORMS);
    expect(wide.iq.value.bound).toBeNull();
    expect(wide.iq.hi).toEqual({ value: 145, bound: "atOrAbove" });
    expect(wide.iq.lo.bound).toBeNull();
  });

  it("extreme θ", () => {
    for (const theta of [-3, 3]) {
      expectShowable(estimateNormed(symmetric(theta, 0.6), JP.overall, NORMS));
    }
    const high = estimateNormed(symmetric(3, 0.6), JP.overall, NORMS);
    expect(high.iq.value).toEqual({ value: 145, bound: "atOrAbove" });
    expect(high.iq.hi).toEqual({ value: 145, bound: "atOrAbove" });
    const low = estimateNormed(symmetric(-3, 0.6), JP.overall, NORMS);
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
    // US group: mean −0.1, sd 1.03, meanSe 0.1581, sdRelSe 0.04, corr 0.0316. Symmetric θ interval 0.4 ± 1.96·0.3.
    const result = estimateNormed(symmetric(0.4, 0.3), US.overall, NORMS);
    const z = 0.5 / 1.03;
    const variance = (0.09 + 0.1581 ** 2) / 1.03 ** 2 + z ** 2 * 0.04 ** 2 + (2 * z * 0.0316 * 0.1581 * 0.04) / 1.03;
    expect(result.z).toBeCloseTo(0.485437, 6);
    expect(result.zHi - result.z).toBeCloseTo(Z_95 * Math.sqrt(variance), 12);
    // √variance ≈ 0.3301: IQ 100 + 15·0.4854 = 107.28, interval 107.28 ∓ 15·1.96·0.3301 = 97.58 to 116.99.
    expect(Math.sqrt(variance)).toBeCloseTo(0.3301, 4);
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
  const estimate = corrected(1.3, 0.9, 2.1);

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

  it("hand values on the Japanese group, with the allowance taken out of the error", () => {
    // meanSe 0.3 and δ 0.3 leave meanSe' = 0 and corr' = 0, so V_n = z²·0.01.
    const jp = sensitivity(estimate, JP.overall, 0.3, NORMS);
    // Mean lower (μ 0.2): z = 1.375, V_n = 0.01890625.
    expect(jp.meanLower.z).toBeCloseTo(1.375, 12);
    expect(jp.meanLower.z - jp.meanLower.zLo).toBeCloseTo(Math.sqrt(0.25 + Z_95 ** 2 * 0.01890625), 12);
    expect(jp.meanLower.zHi - jp.meanLower.z).toBeCloseTo(Math.sqrt(1 + Z_95 ** 2 * 0.01890625), 12);
    expect(jp.meanLower.z - jp.meanLower.zLo).toBeCloseTo(0.568, 3);
    expect(jp.meanLower.zHi - jp.meanLower.z).toBeCloseTo(1.0357, 4);
    expect([jp.meanLower.iq.value.value, jp.meanLower.iq.lo.value, jp.meanLower.iq.hi.value]).toEqual([121, 112, 136]);
    // Mean higher (μ 0.8): z = 0.625, V_n = 0.00390625.
    expect(jp.meanHigher.z).toBeCloseTo(0.625, 12);
    expect(jp.meanHigher.z - jp.meanHigher.zLo).toBeCloseTo(0.5148, 4);
    expect(jp.meanHigher.zHi - jp.meanHigher.z).toBeCloseTo(1.0075, 4);
    expect([jp.meanHigher.iq.value.value, jp.meanHigher.iq.lo.value, jp.meanHigher.iq.hi.value]).toEqual([109, 102, 124]);
  });

  it("US: the shifted error keeps meanSe' and corr'", () => {
    const meanSe = Math.sqrt(0.1581 ** 2 - 0.15 ** 2);
    const corr = (0.0316 * 0.1581) / meanSe;
    const us = sensitivity(symmetric(0.9, 0.4), US.overall, 0.15, NORMS);
    const usZ = (0.9 - (-0.1 - 0.15)) / 1.03;
    const variance = (0.16 + meanSe ** 2) / 1.03 ** 2 + usZ ** 2 * 0.04 ** 2 + (2 * usZ * corr * meanSe * 0.04) / 1.03;
    expect(us.meanLower.z).toBeCloseTo(usZ, 12);
    expect(us.meanLower.zHi - us.meanLower.z).toBeCloseTo(Z_95 * Math.sqrt(variance), 12);
  });

  it("works on an age band", () => {
    const band = groupFor(JP, "16-24");
    expect(band).toMatchObject({ mean: 0.7, sd: 0.75, meanSe: 0.32 });
    const result = sensitivity(symmetric(0.9, 0.4), band, 0.3, NORMS);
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
      expect(shifted.zHi - shifted.z).toBeCloseTo(Z_95 * Math.sqrt(variance), 12);
    }
  });

  it("with an open end: finite or flagged, and ordered", () => {
    for (const est of [
      corrected(1.3, -4, 2.1, { lo: "atOrBelow" }),
      corrected(1.3, 0.9, 4, { hi: "atOrAbove" }),
      corrected(4, 4, 4, { theta: "atOrAbove", lo: "atOrAbove", hi: "atOrAbove" }),
      corrected(-4, -4, -4, { theta: "atOrBelow", lo: "atOrBelow", hi: "atOrBelow" }),
    ]) {
      for (const group of [JP.overall, US.overall]) {
        const result = sensitivity(est, group, 0.3, NORMS);
        for (const shifted of [result.meanLower, result.meanHigher]) {
          expectShowable(shifted);
          if (est.lo.bound === "atOrBelow") expect(shifted.iq.lo.bound).toBe("atOrBelow");
          if (est.hi.bound === "atOrAbove") expect(shifted.iq.hi.bound).toBe("atOrAbove");
        }
      }
    }
  });

  it("never yields NaN when δ exceeds meanSe", () => {
    // Not loadable data (the schema requires meanSe ≥ allowance); called directly.
    const group: NormGroup = { mean: 0.2, sd: 0.9, meanSe: 0.1, sdRelSe: 0.05, corr: -0.6 };
    expect(withoutAllowance(group, 0.3)).toMatchObject({ meanSe: 0, corr: 0 });
    const result = sensitivity(symmetric(0.5, 0.3), group, 0.3, NORMS);
    for (const shifted of [result.meanLower, result.meanHigher]) expectShowable(shifted);
  });
});
