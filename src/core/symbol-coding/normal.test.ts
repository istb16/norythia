import { describe, expect, it } from "vitest";
import { normalCdf, normalQuantile } from "./normal.ts";

// Reference values of Φ to 16 significant digits (standard tables).
const PHI: readonly (readonly [number, number])[] = [
  [-3, 0.0013498980316300946],
  [-2.5, 0.006209665325776132],
  [-1.96, 0.024997895148220435],
  [-1, 0.15865525393145707],
  [0, 0.5],
  [0.5, 0.6914624612740131],
  [1, 0.8413447460685429],
  [3, 0.9986501019683699],
  [-6, 9.865876450376946e-10],
];

describe("normalCdf", () => {
  it("matches reference values to 1e-14", () => {
    for (const [x, p] of PHI) expect(Math.abs(normalCdf(x) - p), `Φ(${x})`).toBeLessThan(1e-14);
  });

  it("is symmetric and monotone", () => {
    for (let x = -8; x <= 8; x += 0.37) {
      expect(normalCdf(x) + normalCdf(-x)).toBeCloseTo(1, 14);
      expect(normalCdf(x + 0.01)).toBeGreaterThan(normalCdf(x));
    }
    expect(normalCdf(-40)).toBe(0);
    expect(normalCdf(40)).toBe(1);
  });

  it("matches reference values in the continued-fraction tail (|x| ≥ 7.07) to a relative 2e-8", () => {
    // The tail branch is exact in absolute terms (far below 1e-14) and to about 1e-8 relative near its start.
    const TAIL: readonly (readonly [number, number])[] = [
      [-8, 6.22096057427178e-16],
      [-10, 7.61985302416053e-24],
      [-37, 5.72557122252458e-300],
    ];
    for (const [x, p] of TAIL) {
      expect(Math.abs(normalCdf(x) / p - 1), `Φ(${x})`).toBeLessThan(2e-8);
      expect(Math.abs((1 - normalCdf(-x)) - p), `1 − Φ(${-x})`).toBeLessThan(1e-15);
    }
  });

  it("cuts the tail to 0 and 1 just beyond |x| = 37", () => {
    expect(normalCdf(-37)).toBeGreaterThan(0);
    expect(normalCdf(-37.0001)).toBe(0);
    expect(normalCdf(37.0001)).toBe(1);
  });

  it("rejects NaN", () => {
    expect(() => normalCdf(Number.NaN)).toThrow();
  });
});

describe("normalQuantile", () => {
  it("inverts the reference values", () => {
    for (const [x, p] of PHI) expect(Math.abs(normalQuantile(p) - x), `Φ⁻¹(${p})`).toBeLessThan(p < 1e-6 ? 1e-9 : 1e-12);
  });

  it("inverts reference values in the far tail, p near 1e-15 and below", () => {
    expect(Math.abs(normalQuantile(6.22096057427178e-16) + 8)).toBeLessThan(1e-8);
    expect(Math.abs(normalQuantile(7.61985302416053e-24) + 10)).toBeLessThan(1e-8);
    expect(Math.abs(normalCdf(normalQuantile(1e-15)) / 1e-15 - 1)).toBeLessThan(1e-12);
  });

  it("inverts the upper tail, where 1 − tail loses digits", () => {
    expect(Math.abs(normalQuantile(1 - 1e-9) - 5.997807015)).toBeLessThan(1e-6);
    expect(Math.abs(normalQuantile(1 - 1e-12) - 7.034483825)).toBeLessThan(1e-3);
  });

  it("is antisymmetric: Φ⁻¹(p) = −Φ⁻¹(1 − p)", () => {
    for (const p of [0.001, 0.0013499, 0.02, 0.3]) {
      expect(normalQuantile(p)).toBeCloseTo(-normalQuantile(1 - p), 9);
    }
    expect(normalQuantile(0.9986501)).toBeCloseTo(-normalQuantile(1 - 0.9986501), 9);
    expect(normalQuantile(0.9986501)).toBeCloseTo(3, 3);
  });

  it("round-trips across the range used by the tables", () => {
    for (let x = -5; x <= 5; x += 0.013) expect(normalQuantile(normalCdf(x))).toBeCloseTo(x, 10);
  });

  it("rejects p outside (0, 1)", () => {
    for (const p of [0, 1, -0.1, 1.1, Number.NaN]) expect(() => normalQuantile(p)).toThrow();
  });
});
