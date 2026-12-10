import { describe, expect, it } from "vitest";
import { halfWidthOf, position, rawInterval, read, reliabilityOf, semRawOf, tableProblems, type NormTable } from "./table.ts";

const DISPLAY = { zMin: -3, zMax: 3 };
const TABLE: NormTable = { floor: 2, ceiling: 7, zLow: -2.5, zHigh: 2.6, z: [-1.5, -0.4, 0.3, 1.2] };

describe("position", () => {
  it("reads x = 0 and every count at or below the floor as the lower open end", () => {
    for (const x of [0, 1, 2]) expect(position(TABLE, x)).toEqual({ kind: "low", z: -2.5 });
  });

  it("reads the tabled counts strictly between the ends", () => {
    expect([3, 4, 5, 6].map((x) => position(TABLE, x))).toEqual([-1.5, -0.4, 0.3, 1.2].map((z) => ({ kind: "value", z })));
  });

  it("reads every count at or above the ceiling as the upper open end", () => {
    for (const x of [7, 8, 500]) expect(position(TABLE, x)).toEqual({ kind: "high", z: 2.6 });
  });

  it("rejects a count that is not a whole number of at least 0", () => {
    for (const x of [-1, 2.5, Number.NaN]) expect(() => position(TABLE, x)).toThrow(/not a count/);
  });
});

describe("the raw interval", () => {
  it("rounds outward and holds lo at 0", () => {
    expect(rawInterval(10, 2.3)).toEqual({ lo: 7, hi: 13 });
    expect(rawInterval(10, 2)).toEqual({ lo: 8, hi: 12 });
    expect(rawInterval(1, 2.3)).toEqual({ lo: 0, hi: 4 });
    expect(rawInterval(0, 7.9)).toEqual({ lo: 0, hi: 8 });
  });

  it("rejects a count that is not a whole number of at least 0", () => {
    for (const x of [-1, 2.5, Number.NaN]) expect(() => rawInterval(x, 2)).toThrow(/^rawInterval: .* is not a count$/);
  });

  it("reads both ends in the same table, open ends with their bounds", () => {
    expect(read(TABLE, 4, 1.2)).toEqual({ value: { kind: "value", z: -0.4 }, lo: { kind: "low", z: -2.5 }, hi: { kind: "value", z: 1.2 }, bothOpen: false });
    expect(read(TABLE, 9, 1.2)).toEqual({ value: { kind: "high", z: 2.6 }, lo: { kind: "high", z: 2.6 }, hi: { kind: "high", z: 2.6 }, bothOpen: true });
    expect(read(TABLE, 0, 1.2).bothOpen).toBe(true);
  });

  it("gives other ends in another table for the same count", () => {
    const other: NormTable = { floor: 0, ceiling: 4, zLow: -2, zHigh: 2, z: [-1, 0, 1] };
    const a = read(TABLE, 4, 1.2);
    const b = read(other, 4, 1.2);
    expect(b.lo).toEqual(position(other, 2));
    expect(b.hi).toEqual(position(other, 6));
    expect(b.lo).not.toEqual(a.lo);
    expect(b.value).not.toEqual(a.value);
  });
});

describe("the error and the reliability", () => {
  it("transports SEM_raw and h from SD_ref", () => {
    expect(semRawOf(10, 0.75)).toBeCloseTo(5, 12);
    expect(halfWidthOf(5)).toBeCloseTo(10.3, 12);
    expect(reliabilityOf(5, 10)).toBeCloseTo(0.75, 12);
    // S × √(1 − ρ) is SEM_raw again.
    expect(10 * Math.sqrt(1 - reliabilityOf(5, 10))).toBeCloseTo(5, 12);
    expect(reliabilityOf(5, 5)).toBe(0);
    expect(reliabilityOf(5, 4)).toBeLessThan(0);
  });
});

describe("tableProblems", () => {
  it("accepts a usable table", () => {
    expect(tableProblems(TABLE, DISPLAY)).toEqual([]);
  });

  it("finds a decreasing step, a value beyond an end bound, a wrong length and bounds beyond the display", () => {
    expect(tableProblems({ ...TABLE, z: [-1.5, -0.4, -0.5, 1.2] }, DISPLAY)).toEqual(["z decreases at 5"]);
    expect(tableProblems({ ...TABLE, z: [-2.6, -0.4, 0.3, 1.2] }, DISPLAY)).toEqual(["z at 3 (-2.6) lies outside [-2.5, 2.6]"]);
    expect(tableProblems({ ...TABLE, z: [-1.5, -0.4, 0.3] }, DISPLAY)[0]).toMatch(/holds 3 values/);
    expect(tableProblems({ ...TABLE, zHigh: 3.1 }, DISPLAY)).toEqual(["the end bounds lie beyond the display bounds"]);
    expect(tableProblems({ ...TABLE, z: [-1.5, Number.NaN, 0.3, 1.2] }, DISPLAY)[0]).toMatch(/not finite/);
  });

  it("finds an empty table, end bounds that are not ordered or lie below the display, and ends that are not whole counts", () => {
    expect(tableProblems({ ...TABLE, ceiling: 3, z: [] }, DISPLAY)).toEqual(["the table holds 0 values, not ceiling − floor − 1 = 0"]);
    expect(tableProblems({ floor: 2, ceiling: 4, zLow: 0.5, zHigh: 0.5, z: [0.5] }, DISPLAY)).toEqual(["zLow must be below zHigh, both finite"]);
    expect(tableProblems({ ...TABLE, zLow: -3.1 }, DISPLAY)).toEqual(["the end bounds lie beyond the display bounds"]);
    expect(tableProblems({ ...TABLE, floor: 2.5, ceiling: 7.5 }, DISPLAY)).toEqual(["floor and ceiling must be whole counts"]);
    expect(tableProblems({ ...TABLE, floor: -1, ceiling: 4 }, DISPLAY)).toEqual(["floor and ceiling must be whole counts"]);
  });
});
