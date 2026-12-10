import { describe, expect, it } from "vitest";
import { normalCdf } from "../../src/core/symbol-coding/normal.ts";
import { position, read, type Position } from "../../src/core/symbol-coding/table.ts";
import { HardStop } from "./dataset.ts";
import { compute } from "./generate.ts";
import { checkH4, coverage, h4Grid } from "./interval.ts";
import { H4 } from "./rule.ts";

// H4 on the raw counts, and the interval read through every table built from the committed data.

describe("the coverage of the raw interval", () => {
  it("is the probability that the interval of max(0, round(T + E)) holds T, on a hand case", () => {
    // SEM 1, h 0.5: x covers T exactly when ⌊x − 0.5⌋ ≤ T ≤ ⌈x + 0.5⌉, i.e. x ∈ {T − 1, T, T + 1} for a whole T ≥ 1.
    const t = 5;
    const expected = normalCdf(1.5) - normalCdf(-1.5);
    expect(coverage(t, 1, 0.5)).toBeCloseTo(expected, 12);
    // At T = 0 every count from 0 to 1 holds it; x = 0 takes the whole mass below 0.5.
    expect(coverage(0, 1, 0.5)).toBeCloseTo(normalCdf(1.5), 12);
  });

  it("is at least 0.95 on the grid with h = 1.96 × SEM + 0.5, near 0 included", () => {
    for (const sem of [1, 2, 3.7665, 6]) {
      const h = 1.96 * sem + 0.5;
      const { minCoverage } = checkH4(sem, h);
      expect(minCoverage, String(sem)).toBeGreaterThanOrEqual(H4.MIN_COVERAGE);
      for (const t of [0, 0.25, 0.5, 1]) expect(coverage(t, sem, h)).toBeGreaterThanOrEqual(H4.MIN_COVERAGE);
    }
  });

  it("can fail: without the 0.5 the coverage falls below 0.95 on the same grid (SEM 1), and so does a narrower h at the shipped SEM", () => {
    expect(() => checkH4(1, 1.96)).toThrow(HardStop);
    expect(() => checkH4(1, 1.96)).toThrow(/^H4: /);
    const sem = compute().error.semRaw;
    expect(() => checkH4(sem, 1.96 * sem - 0.5)).toThrow(/^H4: /);
  });

  it("checks the grid 0, 0.25, …, 150", () => {
    const grid = h4Grid();
    expect(grid.length).toBe(601);
    expect(grid[1]).toBe(0.25);
    expect(grid.at(-1)).toBe(150);
  });
});

describe("the interval through the committed tables", () => {
  const c = compute();
  const tables = [c.pooled, ...c.bands];
  const order = (p: Position) => ({ low: 0, value: 1, high: 2 })[p.kind];
  const atMost = (a: Position, b: Position) => a.z <= b.z && order(a) <= order(b);

  it("orders z(lo) ≤ z(x) ≤ z(hi) for every count from 0 to ten past the ceiling, in the pooled and every band table", () => {
    const h = c.error.halfWidth;
    for (const g of tables) {
      for (let x = 0; x <= g.table.ceiling + 10; x++) {
        const r = read(g.table, x, h);
        expect(atMost(r.lo, r.value) && atMost(r.value, r.hi), `${g.name} at ${x}`).toBe(true);
      }
    }
  });

  it("gives interval ends equal to an independent lookup of lo and hi in the same table, and other ends in another table", () => {
    const h = c.error.halfWidth;
    const lookup = (t: (typeof tables)[number]["table"], x: number): Position =>
      x <= t.floor ? { kind: "low", z: t.zLow } : x >= t.ceiling ? { kind: "high", z: t.zHigh } : { kind: "value", z: t.z[x - t.floor - 1] as number };
    for (const g of tables) {
      for (const x of [0, 15, 30, 45, 60, 75, 120]) {
        const r = read(g.table, x, h);
        expect(r.lo).toEqual(lookup(g.table, Math.max(0, Math.floor(x - h))));
        expect(r.hi).toEqual(lookup(g.table, Math.ceil(x + h)));
      }
    }
    // The 18–29 and the 70–90 tables differ: the same count reads differently.
    const young = c.bands[0]?.table;
    const old = c.bands[5]?.table;
    if (young === undefined || old === undefined) throw new Error("no bands");
    expect(read(young, 45, h).value).not.toEqual(read(old, 45, h).value);
    expect(position(old, 45).z).toBeGreaterThan(position(young, 45).z);
  });
});
