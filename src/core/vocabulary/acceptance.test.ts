import { describe, expect, it } from "vitest";
import {
  ACCEPTANCE_DECIMALS as SPAN_ACCEPTANCE_DECIMALS,
  roundAcceptance,
} from "../symmetry-span/acceptance.ts";
import {
  ACCEPTANCE,
  ACCEPTANCE_DECIMALS,
  conditionMet,
  MAX_FAILED_REFIT_SHARE,
  type ConditionInput,
} from "./acceptance.ts";

const UNIT = 10 ** -ACCEPTANCE_DECIMALS;
const clean = { total: 1000, failed: 0 };

function deeplyFrozen(x: unknown): boolean {
  if (typeof x !== "object" || x === null) return true;
  return Object.isFrozen(x) && Object.values(x).every(deeplyFrozen);
}

describe("pre-registered acceptance constants", () => {
  it("have the pre-registered literal values and are frozen", () => {
    expect(ACCEPTANCE).toEqual({
      A1: { threshold: 0.05, direction: "min" },
      A2: { threshold: 0.05, direction: "min" },
      A3: { threshold: 0.7, direction: "min" },
      A4: { threshold: 0.1, direction: "max" },
    });
    expect(MAX_FAILED_REFIT_SHARE).toBe(0.01);
    expect(ACCEPTANCE_DECIMALS).toBe(4);
    expect(deeplyFrozen(ACCEPTANCE)).toBe(true);
  });

  it("round with the shared rounding at the same number of decimals", () => {
    expect(ACCEPTANCE_DECIMALS).toBe(SPAN_ACCEPTANCE_DECIMALS);
    expect(roundAcceptance(0.69996)).toBe(0.7);
  });
});

describe("conditionMet", () => {
  const at = (id: "A1" | "A2" | "A3" | "A4", value: number): ConditionInput =>
    id === "A1" || id === "A2" ? { id, value, refits: clean } : { id, value };

  it("meets a value exactly at each threshold", () => {
    expect(conditionMet(at("A1", 0.05))).toBe(true);
    expect(conditionMet(at("A2", 0.05))).toBe(true);
    expect(conditionMet(at("A3", 0.7))).toBe(true);
    expect(conditionMet(at("A4", 0.1))).toBe(true);
  });

  it("misses one rounding unit to the wrong side", () => {
    expect(conditionMet(at("A1", 0.05 - UNIT))).toBe(false);
    expect(conditionMet(at("A2", 0.05 - UNIT))).toBe(false);
    expect(conditionMet(at("A3", 0.7 - UNIT))).toBe(false);
    expect(conditionMet(at("A3", 0.6999))).toBe(false);
    expect(conditionMet(at("A4", 0.1 + UNIT))).toBe(false);
  });

  it("meets one rounding unit to the right side", () => {
    expect(conditionMet(at("A1", 0.05 + UNIT))).toBe(true);
    expect(conditionMet(at("A2", 0.05 + UNIT))).toBe(true);
    expect(conditionMet(at("A3", 0.7 + UNIT))).toBe(true);
    expect(conditionMet(at("A4", 0.1 - UNIT))).toBe(true);
  });

  it("compares the value rounded to four decimals", () => {
    expect(conditionMet(at("A3", 0.69996))).toBe(true);
    expect(conditionMet(at("A3", 0.69994))).toBe(false);
    expect(conditionMet(at("A4", 0.10004))).toBe(true);
    expect(conditionMet(at("A4", 0.10006))).toBe(false);
    expect(conditionMet(at("A2", 0.04996))).toBe(true);
    expect(conditionMet(at("A2", 0.04994))).toBe(false);
  });

  it("misses A1/A2 with a passing p when more than 1% of refits failed", () => {
    for (const id of ["A1", "A2"] as const) {
      expect(conditionMet({ id, value: 0.5, refits: { total: 1000, failed: 11 } })).toBe(false);
      expect(conditionMet({ id, value: 0.5, refits: { total: 99, failed: 1 } })).toBe(false);
    }
  });

  it("meets A1/A2 with a failed share of exactly 1%", () => {
    for (const id of ["A1", "A2"] as const) {
      expect(conditionMet({ id, value: 0.5, refits: { total: 1000, failed: 10 } })).toBe(true);
      expect(conditionMet({ id, value: 0.05, refits: { total: 100, failed: 1 } })).toBe(true);
    }
  });

  it("misses A1/A2 with a failing p even when no refit failed", () => {
    expect(conditionMet({ id: "A1", value: 0.001, refits: clean })).toBe(false);
    expect(conditionMet({ id: "A2", value: 0.049, refits: clean })).toBe(false);
  });

  it("takes the threshold from the constants, not from the input", () => {
    const edited = { id: "A3", value: 0.6, threshold: 0.5, direction: "min" } as ConditionInput;
    expect(conditionMet(edited)).toBe(false);
  });

  it("throws on a value that is not finite or on malformed refit counts", () => {
    expect(() => conditionMet({ id: "A3", value: Number.NaN })).toThrow(/A3/);
    expect(() => conditionMet({ id: "A4", value: Number.POSITIVE_INFINITY })).toThrow(/A4/);
    expect(() => conditionMet({ id: "A1", value: 0.5, refits: { total: 0, failed: 0 } })).toThrow(/total/);
    expect(() => conditionMet({ id: "A1", value: 0.5, refits: { total: 10.5, failed: 0 } })).toThrow(/total/);
    expect(() => conditionMet({ id: "A2", value: 0.5, refits: { total: 10, failed: 11 } })).toThrow(/failed/);
    expect(() => conditionMet({ id: "A2", value: 0.5, refits: { total: 10, failed: -1 } })).toThrow(/failed/);
  });
});
