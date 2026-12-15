import { describe, expect, it } from "vitest";
import { bootstrapP, summedScoreProbs } from "./fit.ts";
import { buildTable, midpoints, roundDown, roundUp, scoreEap, tableNodes, tailPoints } from "./tables.ts";

const ITEMS = Array.from({ length: 8 }, (_, j) => ({ a: 1 + 0.1 * j, b: -1.5 + 0.4 * j }));

describe("summed-score tables", () => {
  it("Lord–Wingersky gives a distribution over 0..J", () => {
    const d = summedScoreProbs([0.3, 0.6, 0.9]);
    expect(d).toHaveLength(4);
    expect(d.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
    expect(d[0]).toBeCloseTo(0.7 * 0.4 * 0.1, 12);
    expect(d[3]).toBeCloseTo(0.3 * 0.6 * 0.9, 12);
  });

  it("has 81 nodes and 80 midpoints", () => {
    expect(tableNodes()).toHaveLength(81);
    expect(midpoints(tableNodes())).toHaveLength(80);
  });

  it("gives an increasing EAP by score and monotone rounded curves", () => {
    const eap = scoreEap(ITEMS);
    expect(eap).toHaveLength(9);
    const { table } = buildTable(ITEMS, eap);
    for (const key of ["mean", "lower", "upper"] as const) {
      expect(table[key].every((v, i) => i === 0 || v >= (table[key][i - 1] as number))).toBe(true);
    }
    expect(table.lower.every((v, i) => v <= (table.upper[i] as number))).toBe(true);
  });

  it("takes the tail points past the tail mass from each end", () => {
    expect(tailPoints([0, 1, 2], [0.02, 0.5, 0.48], 0.025)).toEqual({ lower: 1, upper: 2 });
    expect(tailPoints([0, 1, 2], [0.03, 0.95, 0.02], 0.025)).toEqual({ lower: 0, upper: 1 });
  });

  it("rounds outward and counts the bootstrap p over successful refits", () => {
    expect(roundDown(0.12345)).toBe(0.1234);
    expect(roundUp(0.12341)).toBe(0.1235);
    expect(roundDown(0.1234)).toBe(0.1234);
    expect(bootstrapP(0.5, [0.1, 0.6, null, 0.5])).toBe(3 / 4);
  });
});
