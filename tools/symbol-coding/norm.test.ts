import { describe, expect, it } from "vitest";
import { normalCdf, normalQuantile } from "../../src/core/symbol-coding/normal.ts";
import { HardStop } from "./dataset.ts";
import { endBounds, Histogram } from "./ends.ts";
import { buildTable, checkH2, midRankZ, openShares, roundTable, zRun } from "./norm.ts";

// The norm table of rule.ts on hand cases.

const round = (z: number) => Math.round(z * 1e4) / 1e4;

describe("the mid-rank z", () => {
  // Counts: 2 at 1, 0 at 2, 4 at 3, 3 at 4, 1 at 5 (N = 10).
  const h = new Histogram([[1, 2], [2, 0], [3, 4], [4, 3], [5, 1]]);

  it("is Φ⁻¹((below + at / 2) / N), ties sharing one value", () => {
    expect(midRankZ(h, 1)).toBeCloseTo(normalQuantile(0.1), 12);
    expect(midRankZ(h, 3)).toBeCloseTo(normalQuantile(0.4), 12);
    expect(midRankZ(h, 4)).toBeCloseTo(normalQuantile(0.75), 12);
    expect(midRankZ(h, 5)).toBeCloseTo(normalQuantile(0.95), 12);
  });

  it("gives a score with a zero count the share below it", () => {
    expect(midRankZ(h, 2)).toBeCloseTo(normalQuantile(0.2), 12);
  });

  it("is infinite below and above every person, so x = 0 is never tabled", () => {
    expect(midRankZ(h, 0)).toBe(-Infinity);
    expect(midRankZ(h, 6)).toBe(Infinity);
  });

  it("rounds to 4 decimals half away from zero and never falls", () => {
    expect(roundTable(0.12345)).toBe(0.1235);
    expect(roundTable(-0.12345)).toBe(-0.1235);
    expect(Object.is(roundTable(-0.00001), 0)).toBe(true);
    expect(zRun(h, 1, 5)).toEqual([0.1, 0.2, 0.4, 0.75, 0.95].map((p) => round(normalQuantile(p))));
  });
});

describe("the table of a group", () => {
  it("holds every score strictly between the ends, a zero count included, with the end bounds of ends.ts", () => {
    const h = new Histogram([[3, 20], [4, 30], [5, 0], [6, 40], [7, 10]]);
    const t = buildTable(h, { floor: 3, ceiling: 7 });
    expect(t).toEqual({
      floor: 3,
      ceiling: 7,
      zLow: Math.ceil(normalQuantile(0.2) * 1e4) / 1e4,
      zHigh: Math.floor(normalQuantile(0.9) * 1e4) / 1e4,
      z: [round(normalQuantile(0.35)), round(normalQuantile(0.5)), round(normalQuantile(0.7))],
    });
    expect(t.z[1]).toBe(0);
    expect(openShares(h, { floor: 3, ceiling: 7 })).toEqual({ low: 0.2, high: 0.1 });
  });

  it("takes ±3 as the end bound when the end share lies beyond Φ(±3), and its own value inside", () => {
    // 1 of 1,000 at or below the floor: beyond Φ(−3) ≈ 0.00135.
    const far = new Histogram([[1, 1], [2, 998], [3, 1]]);
    expect(endBounds(far, { floor: 1, ceiling: 3 })).toEqual({ zLow: -3, zHigh: 3 });
    const near = new Histogram([[1, 5], [2, 990], [3, 5]]);
    const own = { zLow: Math.ceil(normalQuantile(0.005) * 1e4) / 1e4, zHigh: Math.floor(normalQuantile(0.995) * 1e4) / 1e4 };
    expect(endBounds(near, { floor: 1, ceiling: 3 })).toEqual(own);
    expect(own.zLow).toBeGreaterThan(-3);
    expect(normalCdf(-3)).toBeGreaterThan(0.001);
  });
});

describe("H2", () => {
  const h = new Histogram([[3, 20], [4, 30], [5, 0], [6, 40], [7, 10]]);
  const t = buildTable(h, { floor: 3, ceiling: 7 });
  const shares = openShares(h, { floor: 3, ceiling: 7 });
  const stop = (f: () => void) => {
    try {
      f();
    } catch (e) {
      expect(e).toBeInstanceOf(HardStop);
      return (e as HardStop).message;
    }
    throw new Error("no hard stop");
  };

  it("passes a usable table", () => {
    expect(() => checkH2("g", t, shares)).not.toThrow();
  });

  it("stops on a decreasing table", () => {
    expect(stop(() => checkH2("g", { ...t, z: [t.z[1] as number, t.z[0] as number, t.z[2] as number] }, shares))).toMatch(/^H2: g: .*decreases/);
  });

  it("stops on a tabled value beyond an end bound", () => {
    expect(stop(() => checkH2("g", { ...t, z: [t.zLow - 0.01, ...t.z.slice(1)] }, shares))).toMatch(/^H2: g: z at 4 .* lies outside/);
  });

  it("stops on a missing open end", () => {
    expect(stop(() => checkH2("g", t, { low: 0, high: shares.high }))).toMatch(/^H2: g: the open end below holds nobody/);
    expect(stop(() => checkH2("g", t, { low: shares.low, high: 0 }))).toMatch(/the open end above holds nobody/);
  });

  it("stops on an end bound beyond ±3", () => {
    expect(stop(() => checkH2("g", { ...t, zLow: -3.1 }, shares))).toMatch(/beyond the display bounds/);
  });
});
