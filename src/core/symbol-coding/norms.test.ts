import { describe, expect, it } from "vitest";
import { bandReading, iqOfPosition, offeredBands, pooledReading, readCount } from "./norms.ts";
import type { ScNorms } from "./schemas.ts";
import { position, rawInterval } from "./table.ts";
import { scodeShippedFiles } from "./testing.ts";

const data = scodeShippedFiles();
const shipped = data.scale.norms as ScNorms;

/** A fixture where the pooled table and band 6's table give clearly different z for the same count. */
function fixture(): ScNorms {
  const linear = (floor: number, ceiling: number, zLow: number, zHigh: number) => {
    const n = ceiling - floor - 1;
    return { floor, ceiling, zLow, zHigh, z: Array.from({ length: n }, (_, i) => Math.round((zLow + ((zHigh - zLow) * (i + 1)) / (n + 1)) * 1e4) / 1e4) };
  };
  return {
    ...shipped,
    table: linear(10, 90, -2.9, 2.9),
    error: { ...shipped.error, halfWidth: 8 },
    ageBands: shipped.ageBands.map((b) => (b.id === 6 ? { ...b, table: linear(3, 54, -2.9, 2.9) } : b)),
  };
}

describe("reading a count", () => {
  it("maps a tabled z to 100 + 15 z, and an open end to its bound", () => {
    expect(iqOfPosition({ kind: "value", z: 0.5 }, shipped)).toEqual({ value: 107.5, bound: null });
    expect(iqOfPosition({ kind: "low", z: -2.9 }, shipped)).toEqual({ value: 100 - 15 * 2.9, bound: "atOrBelow" });
    expect(iqOfPosition({ kind: "high", z: 2.9 }, shipped)).toEqual({ value: 100 + 15 * 2.9, bound: "atOrAbove" });
  });

  it("takes the interval ends from lo and hi in the same table", () => {
    const n = fixture();
    const x = 50;
    const { lo, hi } = rawInterval(x, n.error.halfWidth);
    expect([lo, hi]).toEqual([42, 58]);
    const r = pooledReading(n, x);
    expect(r.z).toEqual(position(n.table, x));
    expect(r.zLo).toEqual(position(n.table, lo));
    expect(r.zHi).toEqual(position(n.table, hi));
    expect(r.iq.value.value).toBeCloseTo(100 + 15 * (position(n.table, x).z), 10);
  });

  it("gives the band value and both ends from the band's table, different from the pooled ones, and leaves the pooled reading as it was", () => {
    const n = fixture();
    const x = 40;
    const before = pooledReading(n, x);
    const band = bandReading(n, 6, x);
    if (!band) throw new Error("band 6 is offered");
    const t = n.ageBands[5]!.table;
    // Hand-computed from the band's linear table: z(x) = −2.9 + 5.8 (x − 3) / 51.
    const z = (c: number) => Math.round((-2.9 + (5.8 * (c - 3)) / 51) * 1e4) / 1e4;
    expect(band.z).toEqual({ kind: "value", z: z(40) });
    expect(band.zLo).toEqual({ kind: "value", z: z(32) });
    expect(band.zHi).toEqual({ kind: "value", z: z(48) });
    expect(t.floor).toBe(3);
    expect(band.z.z).not.toBe(before.z.z);
    expect(band.iq.lo.value).not.toBe(before.iq.lo.value);
    expect(pooledReading(n, x)).toEqual(before);
  });

  it("shows the band's open ends for a count below its floor or above its ceiling, while the pooled value is ordinary", () => {
    const n = fixture();
    expect(pooledReading(n, 60).z.kind).toBe("value");
    const high = bandReading(n, 6, 60);
    expect(high?.z).toEqual({ kind: "high", z: 2.9 });
    expect(high?.iq.value.bound).toBe("atOrAbove");
    const low = bandReading({ ...n, ageBands: n.ageBands.map((b) => (b.id === 1 ? { ...b, table: { ...b.table, floor: 17 } } : b)) }, 1, 15);
    expect(low?.z.kind).toBe("low");
    expect(pooledReading(n, 15).z.kind).toBe("value");
  });

  it("marks a count far above the band's ceiling as both ends open, with an ordinary pooled interval", () => {
    const n = fixture();
    const band = bandReading(n, 6, 70);
    expect(band?.bothOpen).toBe(true);
    expect(band?.zLo.kind).toBe("high");
    const pooled = pooledReading(n, 70);
    expect(pooled.bothOpen).toBe(false);
    expect([pooled.zLo.kind, pooled.zHi.kind]).toEqual(["value", "value"]);
  });

  it("offers only bands with a positive reliability, and reads nothing for a band not offered", () => {
    const n = fixture();
    const withHidden: ScNorms = { ...n, ageBands: n.ageBands.map((b) => (b.id === 5 ? { ...b, offered: false } : b)) };
    expect(offeredBands(withHidden).map((b) => b.id)).toEqual([1, 2, 3, 4, 6]);
    expect(bandReading(withHidden, 5, 40)).toBeNull();
    expect(bandReading(withHidden, 9, 40)).toBeNull();
    expect(offeredBands(shipped)).toHaveLength(6);
  });

  it("orders the ends on every shipped table for every count up to ten past the ceiling", () => {
    const rank = (p: { kind: string; z: number }) => (p.kind === "low" ? -10 + p.z : p.kind === "high" ? 10 + p.z : p.z);
    for (const table of [shipped.table, ...shipped.ageBands.map((b) => b.table)]) {
      for (let x = 0; x <= table.ceiling + 10; x++) {
        const r = readCount(shipped, table, x);
        expect(rank(r.zLo)).toBeLessThanOrEqual(rank(r.z));
        expect(rank(r.z)).toBeLessThanOrEqual(rank(r.zHi));
      }
    }
  });
});
