import { describe, expect, it } from "vitest";
import { estimateEap, makeGrid } from "../irt/eap.ts";
import { rngFor } from "../irt/rng.ts";
import { formParamsDigest, seriesTablesHash } from "./hash.ts";
import { countEap, makeCountScorer, seriesItemParams } from "./score.ts";

const QUADRATURE = { min: -4, max: 4, points: 81 };

describe("series scoring", () => {
  it("has a = σ_p, b = b_m/σ_p to the given decimals and the guessing value", () => {
    const p = seriesItemParams(-2.6, 1.67, 4, 0.25);
    expect(p.a).toBe(Math.sqrt(1.67));
    expect(p.b).toBe(Math.round((-2.6 / Math.sqrt(1.67)) * 1e4) / 1e4);
    expect(p.c).toBe(0.25);
  });

  it("gives the EAP and SD of estimateEap on the same responses", () => {
    const params = [-2.6, -0.4, 0.02, 1.85].map((b) => seriesItemParams(b, 1.67, 4, 0.25));
    const scorer = makeCountScorer(QUADRATURE, params);
    const grid = makeGrid(QUADRATURE);
    for (let r = 0; r < 50; r++) {
      const rng = rngFor(7, r);
      const k = 1 + Math.floor(rng() * 6);
      const presented = params.map(() => k);
      const correct = params.map(() => Math.floor(rng() * (k + 1)));
      const responses = params.flatMap((p, j) =>
        Array.from({ length: k }, (_, i) => ({ itemId: `m${j}-${i}`, ...p, correct: i < (correct[j] ?? 0) })),
      );
      const want = estimateEap(grid, responses);
      const got = countEap(scorer, correct, presented);
      expect(got.theta).toBeCloseTo(want.theta, 10);
      expect(got.se).toBeCloseTo(want.se, 10);
    }
  });

  it("counts unanswered items as wrong", () => {
    const params = [seriesItemParams(0, 1.67, 4, 0.25)];
    const scorer = makeCountScorer(QUADRATURE, params);
    const all = countEap(scorer, [2], [3]);
    const oneMore = countEap(scorer, [2], [4]);
    expect(oneMore.theta).toBeLessThan(all.theta);
    // An unanswered item scores exactly as one more wrong answer would.
    const grid = makeGrid(QUADRATURE);
    const p = params[0] ?? { a: NaN, b: NaN, c: NaN };
    const want = estimateEap(grid, [0, 1, 2, 3].map((i) => ({ itemId: `i${i}`, ...p, correct: i < 2 })));
    expect(oneMore.theta).toBeCloseTo(want.theta, 10);
    expect(oneMore.se).toBeCloseTo(want.se, 10);
  });

  it("gives the prior on an empty form", () => {
    const scorer = makeCountScorer(QUADRATURE, [seriesItemParams(0, 1.67, 4, 0.25)]);
    const prior = countEap(scorer, [0], [0]);
    expect(prior.theta).toBeCloseTo(0, 12);
    // N(0, 1) cut at ±4 on 81 nodes.
    expect(prior.se).toBeCloseTo(1, 2);
  });

  it("rejects counts that do not fit the scorer or each other", () => {
    const scorer = makeCountScorer(QUADRATURE, [seriesItemParams(0, 1.67, 4, 0.25), seriesItemParams(1, 1.67, 4, 0.25)]);
    expect(() => countEap(scorer, [3, 0], [2, 2])).toThrow(RangeError);
    expect(() => countEap(scorer, [-1, 0], [2, 2])).toThrow(RangeError);
    expect(() => countEap(scorer, [1.5, 0], [2, 2])).toThrow(RangeError);
    expect(() => countEap(scorer, [1, 0], [2.5, 2])).toThrow(RangeError);
    expect(() => countEap(scorer, [1, 0], [2, NaN])).toThrow(RangeError);
    // One count list per model of the scorer: neither fewer nor more.
    expect(() => countEap(scorer, [1], [2])).toThrow(RangeError);
    expect(() => countEap(scorer, [1, 0, 0], [2, 2, 2])).toThrow(RangeError);
    expect(() => countEap(scorer, [1, 0], [2, 2])).not.toThrow();
  });

  it("digests ignore order but follow every parameter and table value", () => {
    const a = { a: 1.2, b: -0.5, c: 0.25 };
    const b = { a: 1.2, b: 0.5, c: 0.25 };
    expect(formParamsDigest([a, b])).toBe(formParamsDigest([b, a]));
    expect(formParamsDigest([a, b])).not.toBe(formParamsDigest([a, a]));
    const table = { items: 22, theta: [-1, 0, 1], mean: [-1, 0, 1], lower: [-2, -1, 0], upper: [0, 1, 2] };
    const method = { seed: 1, replications: 10, tail: 0.025 };
    expect(seriesTablesHash(method, table)).toBe(seriesTablesHash(method, structuredClone(table)));
    expect(seriesTablesHash(method, { ...table, upper: [0, 1, 2.0001] })).not.toBe(seriesTablesHash(method, table));
    expect(seriesTablesHash({ ...method, replications: 11 }, table)).not.toBe(seriesTablesHash(method, table));
  });
});
