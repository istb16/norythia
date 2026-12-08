import { describe, expect, it } from "vitest";
import { ACCEPTANCE, CONSTANT_BOUNDS, conditionMet, roundAcceptance, withinBound, type ConstantId } from "./acceptance.ts";

describe("conditions", () => {
  it("fixes the thresholds and directions of the plan", () => {
    expect(ACCEPTANCE).toEqual({
      A1: { threshold: 0.7, direction: "min" },
      A2: { threshold: 0.1, direction: "max" },
      A3: { threshold: 0.7, direction: "min" },
    });
  });

  it("A1 and A3: a value at the threshold is met, one just under is missed", () => {
    for (const id of ["A1", "A3"] as const) {
      expect(conditionMet({ id, value: 0.7 })).toBe(true);
      // Either side of the rounding half: just under 0.69995 rounds down to 0.6999 (missed), just over rounds up to 0.7 (met).
      expect(conditionMet({ id, value: 0.699949999 })).toBe(false);
      expect(conditionMet({ id, value: 0.699950001 })).toBe(true);
      expect(conditionMet({ id, value: 0.6999 })).toBe(false);
      expect(conditionMet({ id, value: 0.69994 })).toBe(false);
      expect(conditionMet({ id, value: 0.95 })).toBe(true);
      expect(conditionMet({ id, value: -0.2 })).toBe(false);
    }
  });

  it("A2: a value at the threshold is met, one just over is missed", () => {
    expect(conditionMet({ id: "A2", value: 0.1 })).toBe(true);
    expect(conditionMet({ id: "A2", value: 0.100049999 })).toBe(true);
    expect(conditionMet({ id: "A2", value: 0.100050001 })).toBe(false);
    expect(conditionMet({ id: "A2", value: 0.1001 })).toBe(false);
    expect(conditionMet({ id: "A2", value: 0 })).toBe(true);
  });

  it("rounds half away from zero", () => {
    // Only values clearly on either side of a half are pinned: a value written as an exact half is not exactly
    // representable, so which way it goes follows the double and is not part of the rule.
    expect(roundAcceptance(0.123449999)).toBe(0.1234);
    expect(roundAcceptance(0.123450001)).toBe(0.1235);
    expect(roundAcceptance(-0.123449999)).toBe(-0.1234);
    expect(roundAcceptance(-0.123450001)).toBe(-0.1235);
  });

  it("throws on a value that is not finite", () => {
    expect(() => conditionMet({ id: "A1", value: Number.NaN })).toThrow();
    expect(() => conditionMet({ id: "A2", value: Infinity })).toThrow();
  });
});

describe("constant bounds", () => {
  it("fixes the ranges of the plan", () => {
    expect(CONSTANT_BOUNDS).toEqual({
      accuracyMin: { min: 0.5, max: 0.95, integer: false },
      minStepMs: { min: 100, max: 400, integer: true },
      clockToleranceMs: { min: 500, max: 5000, integer: true },
      maxResponses: { min: 900, max: 900, integer: true },
    });
  });

  const cases: readonly (readonly [ConstantId, readonly number[], readonly number[]])[] = [
    ["accuracyMin", [0.5, 0.5001, 0.7, 0.9499, 0.95], [0.4999, 0.9501, 0.11, 1]],
    ["minStepMs", [100, 101, 250, 399, 400], [99, 401, 0, 100.5]],
    ["clockToleranceMs", [500, 501, 2000, 4999, 5000], [499, 5001, 0, 2000.5]],
    ["maxResponses", [900], [899, 901, 900.5]],
  ];

  it("accepts each constant at, and just inside, its ends, and rejects it just outside", () => {
    for (const [id, inside, outside] of cases) {
      for (const x of inside) expect(withinBound(id, x), `${id} ${x}`).toBe(true);
      for (const x of outside) expect(withinBound(id, x), `${id} ${x}`).toBe(false);
    }
  });

  it("rejects values that are not finite", () => {
    for (const id of Object.keys(CONSTANT_BOUNDS) as ConstantId[]) {
      for (const x of [Number.NaN, Infinity, -Infinity]) expect(withinBound(id, x)).toBe(false);
    }
  });
});
