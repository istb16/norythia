import { describe, expect, it } from "vitest";
import { information } from "./model.ts";
import { rngFor } from "./rng.ts";
import { selectNextItem } from "./select.ts";
import type { CatConfig, ItemParams } from "./types.ts";

const CFG: CatConfig = {
  quadrature: { min: -4, max: 4, points: 81 },
  selection: { topK: 3, maxSameRule: 2 },
  stopping: { minItems: 10, maxItems: 16, seTarget: 0.4 },
};

const TOP1: CatConfig = { ...CFG, selection: { ...CFG.selection, topK: 1 } };

function item(id: string, b: number, rule: string, a = 1): ItemParams {
  return { id, a, b, rules: [rule] };
}

const BANK: ItemParams[] = [
  item("i01", -1.8, "count"),
  item("i02", -1.1, "rotation"),
  item("i03", -0.4, "size"),
  item("i04", 0.1, "shape"),
  item("i05", 0.5, "fill"),
  item("i06", 0.9, "xor"),
  item("i07", 1.4, "and"),
  item("i08", 2.0, "or", 1.6),
];

function topIds(items: readonly ItemParams[], theta: number, k: number): string[] {
  return [...items]
    .sort((x, y) => information(theta, y.a, y.b) - information(theta, x.a, x.b))
    .slice(0, k)
    .map((x) => x.id);
}

describe("select", () => {
  it("max information", () => {
    expect(selectNextItem(BANK, [], 0, TOP1, rngFor(1, 0))?.id).toBe("i04");
    expect(selectNextItem(BANK, ["i04"], 0, TOP1, rngFor(1, 1))?.id).toBe("i03");
    // At θ = 1.3 the steeper i08 (a = 1.6) outranks the closer i07 (a = 1).
    expect(selectNextItem(BANK, ["i04", "i03"], 1.3, TOP1, rngFor(1, 2))?.id).toBe("i08");
    expect(selectNextItem(BANK, ["i04", "i03", "i08"], 1.3, TOP1, rngFor(1, 3))?.id).toBe("i07");
    expect(selectNextItem(BANK, BANK.map((x) => x.id), 0, TOP1, rngFor(1, 3))).toBeNull();
  });

  it("top-3 only", () => {
    const administered = ["i04"];
    const theta = 0.3;
    const unused = BANK.filter((x) => !administered.includes(x.id));
    const top3 = topIds(unused, theta, 3);
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const picked = selectNextItem(BANK, administered, theta, CFG, rngFor(seed, 1));
      expect(picked).not.toBeNull();
      expect(top3).toContain(picked?.id);
      seen.add(picked?.id ?? "");
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("tie-break and seed", () => {
    const tied = [item("t2", -0.5, "count"), item("t1", 0.5, "size"), item("t3", 1.5, "fill")];
    expect(Math.abs(information(0, 1, 0.5) - information(0, 1, -0.5))).toBeLessThanOrEqual(1e-9);
    expect(selectNextItem(tied, [], 0, TOP1, rngFor(5, 0))?.id).toBe("t1");
    expect(selectNextItem([...tied].reverse(), [], 0, TOP1, rngFor(5, 0))?.id).toBe("t1");

    const run = (seed: number): string[] => {
      const administered: string[] = [];
      for (let step = 0; step < BANK.length; step++) {
        const theta = -1 + step * 0.3;
        const next = selectNextItem(BANK, administered, theta, CFG, rngFor(seed, step));
        if (!next) break;
        administered.push(next.id);
      }
      return administered;
    };
    expect(run(123)).toEqual(run(123));
    expect(run(123)).toHaveLength(BANK.length);
    expect(new Set(run(123)).size).toBe(BANK.length);
  });

  it("content constraint", () => {
    const bank = [
      item("a1", -2.5, "rotation"),
      item("a2", 2.5, "rotation"),
      item("r1", 0.0, "rotation"),
      item("r2", 0.1, "rotation"),
      item("r3", -0.1, "rotation"),
      item("s1", 1.2, "size"),
      item("c1", -1.4, "count"),
    ];
    const administered = ["a1", "a2"];
    const unused = bank.filter((x) => !administered.includes(x.id));
    expect(topIds(unused, 0, 3).sort()).toEqual(["r1", "r2", "r3"]);
    for (let seed = 0; seed < 50; seed++) {
      const picked = selectNextItem(bank, administered, 0, CFG, rngFor(seed, 2));
      expect(picked?.rules[0]).not.toBe("rotation");
    }

    // Two in a row of different rules do not trigger the constraint.
    expect(selectNextItem(bank, ["c1", "a1"], 0, TOP1, rngFor(1, 2))?.id).toBe("r1");

    const onlyRotation = bank.filter((x) => x.rules[0] === "rotation");
    const picked = selectNextItem(onlyRotation, administered, 0, CFG, rngFor(9, 2));
    expect(picked?.rules[0]).toBe("rotation");
  });
});
