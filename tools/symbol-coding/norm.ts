import { normalQuantile } from "../../src/core/symbol-coding/normal.ts";
import { tableProblems, type NormTable } from "../../src/core/symbol-coding/table.ts";
import { HardStop } from "./dataset.ts";
import { endBounds, Histogram } from "./ends.ts";
import { MODEL, SCALE } from "./rule.ts";

/**
 * The norm tables of rule.ts (`MODEL.TABLE_DECIMALS`): for a group's counts,
 * z(x) = Φ⁻¹((count below x + half the count at x) / N), rounded to 4
 * decimals half away from zero and made non-decreasing, for every integer
 * strictly between the group's floor and ceiling, a zero count included. The
 * end bounds are those of ends.ts. Nothing is fitted.
 */

const SCALE_4 = 10 ** MODEL.TABLE_DECIMALS;

/** Rounds to `MODEL.TABLE_DECIMALS` decimals, half away from zero. */
export function roundTable(z: number): number {
  return (Math.sign(z) * Math.round(Number((Math.abs(z) * SCALE_4).toFixed(6)))) / SCALE_4 || 0;
}

/** The unrounded mid-rank z of x in a group; ±Infinity where the mid-rank share is 0 or 1. */
export function midRankZ(h: Histogram, x: number): number {
  const p = h.midRank(x);
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  return normalQuantile(p);
}

/** The rounded, non-decreasing z of every integer from `from` to `to` (both included). */
export function zRun(h: Histogram, from: number, to: number): number[] {
  const out: number[] = [];
  let previous = -Infinity;
  for (let x = from; x <= to; x++) {
    const z = Math.max(previous, roundTable(midRankZ(h, x)));
    out.push(z);
    previous = z;
  }
  return out;
}

/** The table of a group with its coded ends. */
export function buildTable(h: Histogram, ends: { readonly floor: number; readonly ceiling: number }): NormTable {
  const { zLow, zHigh } = endBounds(h, ends);
  return { floor: ends.floor, ceiling: ends.ceiling, zLow, zHigh, z: zRun(h, ends.floor + 1, ends.ceiling - 1) };
}

/** The shares of a group at its two open ends. */
export function openShares(h: Histogram, ends: { readonly floor: number; readonly ceiling: number }): { low: number; high: number } {
  return { low: h.atOrBelow(ends.floor) / h.n, high: h.atOrAbove(ends.ceiling) / h.n };
}

export const DISPLAY = Object.freeze({ zMin: SCALE.Z_MIN, zMax: SCALE.Z_MAX });

/**
 * H2 for one table: finite and non-decreasing, every value between the two
 * end bounds, both open ends hold people, and no end bound beyond ±3.
 */
export function checkH2(name: string, table: NormTable, shares: { readonly low: number; readonly high: number }): void {
  const problems = tableProblems(table, DISPLAY);
  if (!(shares.low > 0)) problems.push("the open end below holds nobody");
  if (!(shares.high > 0)) problems.push("the open end above holds nobody");
  if (problems.length > 0) throw new HardStop("H2", `${name}: ${problems.join("; ")}`);
}
