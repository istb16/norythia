import { describe, expect, it } from "vitest";
import { information, logistic, logP, logQ, probability } from "./model.ts";

describe("model", () => {
  it("2PL values when c = 0", () => {
    expect(probability(0.7, 1.3, 0.7, 0)).toBe(0.5);
    expect(probability(-1.2, 2, -1.2, 0)).toBe(0.5);
    expect(Math.abs(probability(1.5, 1, 0.5, 0) - 0.7310586)).toBeLessThan(1e-7);
    for (const a of [0.5, 1, 2.5]) {
      expect(information(0.3, a, 0.3, 0)).toBeCloseTo((a * a) / 4, 12);
    }
  });

  it("3PL probability", () => {
    expect(probability(0.5, 1.2, 0.5, 0.25)).toBe(0.625);
    expect(Math.abs(probability(1.5, 1.2, 0.5, 0.25) - 0.82639)).toBeLessThan(1e-5);
    // The lower asymptote is c.
    expect(probability(-40, 1.2, 0.5, 0.25)).toBeCloseTo(0.25, 12);
    expect(probability(40, 1.2, 0.5, 0.25)).toBeCloseTo(1, 12);
    for (let theta = -6; theta <= 6; theta += 0.5) {
      expect(probability(theta, 1.2, 0.5, 0.25)).toBeGreaterThan(0.25);
    }
  });

  it("monotonic and stable", () => {
    for (const c of [0, 0.25]) {
      let previous = -Infinity;
      for (let theta = -6; theta <= 6; theta += 0.25) {
        const p = probability(theta, 1.2, 0.4, c);
        expect(p).toBeGreaterThan(previous);
        previous = p;
      }
    }

    for (const c of [0, 0.25]) {
      for (const theta of [-50, -40, 40, 50]) {
        const values = [
          logistic(theta),
          logP(theta, 1, 0, c),
          logQ(theta, 1, 0, c),
          probability(theta, 1, 0, c),
          information(theta, 1, 0, c),
        ];
        for (const v of values) {
          expect(Number.isFinite(v)).toBe(true);
        }
      }
    }
    expect(logP(-50, 1, 0, 0)).toBeCloseTo(-50, 10);
    expect(logQ(50, 1, 0, 0)).toBeCloseTo(-50, 10);
    expect(logP(-50, 1, 0, 0.25)).toBeCloseTo(Math.log(0.25), 10);
    expect(logQ(50, 1, 0, 0.25)).toBeCloseTo(Math.log(0.75) - 50, 10);
  });

  it("logP/logQ", () => {
    for (const c of [0, 0.25]) {
      for (const theta of [-2, 0, 0.5, 2]) {
        const p = probability(theta, 1.2, 0.5, c);
        expect(Math.abs(logP(theta, 1.2, 0.5, c) - Math.log(p))).toBeLessThan(1e-12);
        expect(Math.abs(logQ(theta, 1.2, 0.5, c) - Math.log(1 - p))).toBeLessThan(1e-12);
      }
    }
  });

  it("information", () => {
    expect(information(0.5, 1.2, 0.5, 0.25)).toBeCloseTo(0.216, 12);

    // Fisher information of a binary item is P′² / (P·Q). P′ comes from a
    // central difference of `probability`, independent of `information`.
    const h = 1e-5;
    for (const [a, b, c] of [
      [1.2, 0.5, 0.25],
      [0.8, -1, 0.25],
      [2, 1.5, 0.2],
      [1, 0, 0],
    ] as const) {
      for (const theta of [-3, -1.5, -0.2, 0.5, 1, 2.5]) {
        const p = probability(theta, a, b, c);
        const slope = (probability(theta + h, a, b, c) - probability(theta - h, a, b, c)) / (2 * h);
        const expected = (slope * slope) / (p * (1 - p));
        expect(Math.abs(information(theta, a, b, c) - expected)).toBeLessThan(1e-6);
      }
    }
  });
});
