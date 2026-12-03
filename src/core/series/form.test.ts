import { describe, expect, it } from "vitest";
import { cycleOrder, drawSlots, formModels, formSlots } from "./form.ts";

const CYCLE = [4, 3, 6, 7, 5, 9, 11, 8, 10, 12, 13];

describe("series form rule", () => {
  it("orders a cycle by ascending b, ties by model number", () => {
    expect(
      cycleOrder([
        { model: 7, b: -1 },
        { model: 3, b: 0.5 },
        { model: 6, b: -1 },
        { model: 4, b: -2 },
      ]),
    ).toEqual([4, 6, 7, 3]);
  });

  it("repeats the cycle k times", () => {
    expect(formModels([1, 2, 3], 2)).toEqual([1, 2, 3, 1, 2, 3]);
    expect(() => formModels([1], 0)).toThrow();
  });

  it("gives each model k distinct items, in cycle order, the same for the same seed", () => {
    for (const k of [2, 3, 4, 5, 6]) {
      for (const seed of [0, 1, 4294967295, 123456]) {
        const form = formSlots(seed, CYCLE, 12, k);
        expect(form).toHaveLength(11 * k);
        expect(form.map((s) => s.model)).toEqual(formModels(CYCLE, k));
        for (const model of CYCLE) {
          const slots = form.filter((s) => s.model === model).map((s) => s.slot);
          expect(slots).toHaveLength(k);
          expect(new Set(slots).size).toBe(k);
          expect(slots.every((s) => Number.isInteger(s) && s >= 0 && s < 12)).toBe(true);
          expect(slots).toEqual(drawSlots(seed, model, 12).slice(0, k));
        }
        expect(formSlots(seed, CYCLE, 12, k)).toEqual(form);
      }
    }
  });

  it("draws differently for different seeds and refuses k above the bank", () => {
    expect(formSlots(1, CYCLE, 12, 6)).not.toEqual(formSlots(2, CYCLE, 12, 6));
    expect(() => formSlots(1, CYCLE, 12, 13)).toThrow();
  });
});
