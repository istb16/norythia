import { describe, expect, it } from "vitest";
import { information, logistic, logP, logQ, probability } from "./model.ts";

describe("model", () => {
  it("probability known values", () => {
    expect(probability(0.7, 1.3, 0.7)).toBe(0.5);
    expect(probability(-1.2, 2, -1.2)).toBe(0.5);
    expect(Math.abs(probability(1.5, 1, 0.5) - 0.7310586)).toBeLessThan(1e-7);
    for (const a of [0.5, 1, 2.5]) {
      expect(information(0.3, a, 0.3)).toBeCloseTo((a * a) / 4, 12);
    }
  });

  it("monotonic and stable", () => {
    let previous = -Infinity;
    for (let theta = -6; theta <= 6; theta += 0.25) {
      const p = probability(theta, 1.2, 0.4);
      expect(p).toBeGreaterThan(previous);
      previous = p;
    }

    for (const z of [-50, 50]) {
      const values = [logistic(z), logP(z, 1, 0), logQ(z, 1, 0), probability(z, 1, 0), information(z, 1, 0)];
      for (const v of values) {
        expect(Number.isFinite(v)).toBe(true);
      }
    }
    expect(logP(-50, 1, 0)).toBeCloseTo(-50, 10);
    expect(logQ(50, 1, 0)).toBeCloseTo(-50, 10);
    expect(Math.exp(logP(0.8, 1.1, -0.3))).toBeCloseTo(probability(0.8, 1.1, -0.3), 14);
    expect(Math.exp(logQ(0.8, 1.1, -0.3))).toBeCloseTo(1 - probability(0.8, 1.1, -0.3), 14);
  });
});
