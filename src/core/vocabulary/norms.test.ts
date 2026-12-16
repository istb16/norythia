import { describe, expect, it } from "vitest";
import type { CorrectedEstimate } from "../irt/correction.ts";
import { estimateNormed } from "../norms/norms.ts";
import { normedIq } from "./norms.ts";
import type { VocabNorms } from "./schemas.ts";
import { vocabShippedFiles } from "./testing.ts";

const norms = vocabShippedFiles().scale.norms as VocabNorms;

const point = (value: number, bound: "atOrAbove" | "atOrBelow" | null = null) => ({ value, bound });

describe("normedIq", () => {
  it("equals the shared estimateNormed for the one score this task shows", () => {
    const cases: CorrectedEstimate[] = [
      { theta: point(0.3), lo: point(-0.5), hi: point(1.1) },
      { theta: point(-4, "atOrBelow"), lo: point(-4, "atOrBelow"), hi: point(-2.1) },
      { theta: point(2.5), lo: point(1.6), hi: point(4, "atOrAbove") },
    ];
    for (const estimate of cases) {
      const shared = estimateNormed(estimate, norms.reference.overall, { ...norms, scores: { ...norms.scores, deviation: { mean: 50, sd: 10 } } } as never);
      const own = normedIq(estimate, norms);
      expect(own.z).toBe(shared.z);
      expect({ value: own.value, lo: own.lo, hi: own.hi }).toEqual({ value: shared.iq.value, lo: shared.iq.lo, hi: shared.iq.hi });
    }
  });

  it("maps the reference mean to the scale mean and opens the ends past the display bounds", () => {
    const { mean, sd } = norms.reference.overall;
    const atMean = normedIq({ theta: point(mean), lo: point(mean - 0.5), hi: point(mean + 0.5) }, norms);
    expect(atMean.value).toEqual({ value: norms.scores.iq.mean, bound: null });
    const high = normedIq({ theta: point(mean + 4 * sd), lo: point(mean + 3.5 * sd), hi: point(4, "atOrAbove") }, norms);
    expect(high.value.bound).toBe("atOrAbove");
    expect(high.hi.bound).toBe("atOrAbove");
  });
});
