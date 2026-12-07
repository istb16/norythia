import { describe, expect, it } from "vitest";
import { bootstrapP, exchangeability, inDataset, modelCorrelations, observedCorrelations, srmsr, ZeroVarianceStop } from "./fit.ts";
import type { Responses } from "./estimate.ts";

/** Three persons, three trials of one item with m = 2 (occurrences 1–3). */
const tiny: Responses = {
  n: 3,
  itemOf: [0, 0, 0],
  occurrenceOf: [0, 1, 2],
  cat: Uint8Array.from([0, 1, 2, 1, 1, 2, 2, 2, 2]),
};

describe("fit statistics", () => {
  it("computes the observed correlations by hand", () => {
    // Trial 1: 0, 1, 2; trial 2: 1, 1, 2; trial 3: 2, 2, 2 (no variance).
    expect(() => observedCorrelations(tiny)).toThrow(/trial 3 has no variance/);
    const two: Responses = { ...tiny, itemOf: [0, 0], occurrenceOf: [0, 1], cat: Uint8Array.from([0, 1, 1, 1, 2, 2]) };
    // x = (0, 1, 2), y = (1, 1, 2): dx = (−1, 0, 1), dy = (−1/3, −1/3, 2/3); r = 1/√(2·2/3) = 0.8660.
    expect(observedCorrelations(two)[0]).toBeCloseTo(Math.sqrt(3) / 2, 12);
  });

  it("stops on a constant trial exactly, also where its floating-point mean is not exact", () => {
    // 60 persons: trial 1 always category 2, trial 2 varying. Summed as 2/60 sixty times, the mean of
    // trial 1 is not exactly 2, so its deviations were not 0 and the pair came out with r near 1.
    const n = 60;
    const cat = Uint8Array.from({ length: 2 * n }, (_, i) => (i % 2 === 0 ? 2 : (i >> 1) % 3));
    const data: Responses = { n, itemOf: [0, 0], occurrenceOf: [0, 1], cat };
    expect(() => observedCorrelations(data)).toThrow(ZeroVarianceStop);
    expect(() => observedCorrelations(data)).toThrow(/^trial 1 has no variance; the pre-registration does not define this case$/);
    expect(() => srmsr({ m: [2] }, [0, -1, 1], data)).toThrow(ZeroVarianceStop);
  });

  it("inDataset names the dataset in a stop, and lets other errors through unchanged", () => {
    const stop = (() => {
      try {
        inDataset("the dataset with salt \"gof:7\"", () => {
          throw new ZeroVarianceStop(4);
        });
      } catch (e) {
        return e;
      }
    })() as ZeroVarianceStop;
    expect(stop).toBeInstanceOf(ZeroVarianceStop);
    expect(stop).toMatchObject({ name: "ZeroVarianceStop", trial: 4, dataset: "the dataset with salt \"gof:7\"" });
    expect(stop.message).toBe("trial 4 has no variance in the dataset with salt \"gof:7\"; the pre-registration does not define this case");
    // An inner name is kept.
    expect(() => inDataset("outer", () => inDataset("inner", () => {
      throw new ZeroVarianceStop(1);
    }))).toThrow(/in inner;/);
    const other = new Error("other");
    expect(() => inDataset("x", () => {
      throw other;
    })).toThrow(other);
    expect(inDataset("x", () => 5)).toBe(5);
  });

  it("computes A2's statistic by hand", () => {
    // Means per occurrence: 1, 4/3, 2; their variance (divisor 3) = 2/9 − … : mean 13/9;
    // deviations −4/9, −1/9, 5/9; squares sum 42/81; /3 = 14/81; / m² = 14/324.
    expect(exchangeability({ m: [2] }, tiny)).toBeCloseTo(14 / 324, 12);
  });

  it("gives an SRMSR of 0 when the data equal the model's correlations, and the hand value otherwise", () => {
    const shape = { m: [1, 1] };
    const params = [0, 0, 0, 0];
    const model = modelCorrelations(shape, params, [0, 1]);
    // Two identical 2PL items: the implied correlation is positive and below 1.
    expect(model[0]).toBeGreaterThan(0);
    expect(model[0]).toBeLessThan(1);
    const data: Responses = { n: 4, itemOf: [0, 1], occurrenceOf: [0, 0], cat: Uint8Array.from([0, 0, 1, 1, 0, 1, 1, 0]) };
    // Observed r = 0 here, so SRMSR = |0 − r_model|.
    expect(observedCorrelations(data)[0]).toBeCloseTo(0, 12);
    expect(srmsr(shape, params, data)).toBeCloseTo(model[0] as number, 12);
  });

  it("p counts ties as at least as large and leaves failed refits out", () => {
    expect(bootstrapP(0.5, [0.1, 0.5, 0.9, null])).toBeCloseTo(3 / 4, 12);
    expect(bootstrapP(1, [0.1, 0.2])).toBeCloseTo(1 / 3, 12);
    expect(bootstrapP(1, [])).toBe(1);
  });
});
