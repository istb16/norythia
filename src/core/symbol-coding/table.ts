/**
 * The norm tables of the symbol coding task (#13) and the reading of a count
 * through them, shared by the generator (tools/symbol-coding/) and, later,
 * the app. A count x is looked up in a group's table; the interval is built
 * in raw points around x and its two ends are looked up in the same table.
 * Nothing here fits or estimates; the constants equal those of
 * tools/symbol-coding/rule.ts (`MODEL`), which a tools test checks.
 */

/**
 * The interval's half-width h = `Z_CRIT` × SEM_raw + `ROUNDING` (rule.ts
 * `MODEL.Z_CRIT`, `MODEL.ROUNDING`), and the published retest correlation
 * SEM_raw is transported from (`MODEL.PUBLISHED`).
 */
export const INTERVAL = Object.freeze({ Z_CRIT: 1.96, ROUNDING: 0.5 });
export const PUBLISHED_RELIABILITY = 0.738;

/**
 * A group's table: `z[i]` is the z of the count `floor + 1 + i`, for every
 * integer strictly between `floor` and `ceiling`. A count at or below `floor`
 * (and 0) reads as "`zLow` or below", one at or above `ceiling` as "`zHigh`
 * or above".
 */
export type NormTable = {
  readonly floor: number;
  readonly ceiling: number;
  readonly zLow: number;
  readonly zHigh: number;
  readonly z: readonly number[];
};

/** Where a count falls in a table: an open end with its bound, or a tabled value. */
export type Position = { readonly kind: "low" | "value" | "high"; readonly z: number };

/** The table position of a whole count x ≥ 0. */
export function position(table: NormTable, x: number): Position {
  if (!Number.isInteger(x) || x < 0) throw new Error(`position: ${x} is not a count`);
  if (x <= table.floor) return { kind: "low", z: table.zLow };
  if (x >= table.ceiling) return { kind: "high", z: table.zHigh };
  const z = table.z[x - table.floor - 1];
  if (z === undefined) throw new Error(`position: the table has no value for ${x}`);
  return { kind: "value", z };
}

/** SEM_raw = SD_ref × √(1 − published). */
export function semRawOf(sdRef: number, published: number = PUBLISHED_RELIABILITY): number {
  return sdRef * Math.sqrt(1 - published);
}

/** h = `INTERVAL.Z_CRIT` × SEM_raw + `INTERVAL.ROUNDING`. */
export function halfWidthOf(semRaw: number): number {
  return INTERVAL.Z_CRIT * semRaw + INTERVAL.ROUNDING;
}

/** ρ = 1 − (SEM_raw / S)², the share of a group's raw-score spread S that the error leaves. */
export function reliabilityOf(semRaw: number, robustSd: number): number {
  return 1 - (semRaw / robustSd) ** 2;
}

/** The raw interval of a count: lo = ⌊x − h⌋ (not below 0), hi = ⌈x + h⌉. */
export function rawInterval(x: number, halfWidth: number): { readonly lo: number; readonly hi: number } {
  if (!Number.isInteger(x) || x < 0) throw new Error(`rawInterval: ${x} is not a count`);
  return { lo: Math.max(0, Math.floor(x - halfWidth)), hi: Math.ceil(x + halfWidth) };
}

/**
 * The value and the interval of a count in one table: the interval's ends are
 * the table positions of lo and hi. `bothOpen` is true when both ends fall in
 * the same open end, so the table does not resolve the count.
 */
export function read(table: NormTable, x: number, halfWidth: number): { value: Position; lo: Position; hi: Position; bothOpen: boolean } {
  const { lo, hi } = rawInterval(x, halfWidth);
  const l = position(table, lo);
  const h = position(table, hi);
  return { value: position(table, x), lo: l, hi: h, bothOpen: l.kind === h.kind && l.kind !== "value" };
}

/**
 * What is wrong with a table: a length other than ceiling − floor − 1 (at
 * least 1), a value that is not finite, a decreasing step, a value outside
 * [zLow, zHigh], or end bounds outside [zMin, zMax] or not below each other.
 * An empty list means the table is usable.
 */
export function tableProblems(table: NormTable, display: { readonly zMin: number; readonly zMax: number }): string[] {
  const out: string[] = [];
  const { floor, ceiling, zLow, zHigh, z } = table;
  if (!Number.isInteger(floor) || !Number.isInteger(ceiling) || floor < 0) out.push("floor and ceiling must be whole counts");
  if (z.length < 1 || z.length !== ceiling - floor - 1) out.push(`the table holds ${z.length} values, not ceiling − floor − 1 = ${ceiling - floor - 1}`);
  if (!Number.isFinite(zLow) || !Number.isFinite(zHigh) || !(zLow < zHigh)) out.push("zLow must be below zHigh, both finite");
  if (zLow < display.zMin || zHigh > display.zMax) out.push("the end bounds lie beyond the display bounds");
  z.forEach((value, i) => {
    if (!Number.isFinite(value)) out.push(`z at ${floor + 1 + i} is not finite`);
    else if (value < zLow || value > zHigh) out.push(`z at ${floor + 1 + i} (${value}) lies outside [${zLow}, ${zHigh}]`);
    if (i > 0 && value < (z[i - 1] as number)) out.push(`z decreases at ${floor + 1 + i}`);
  });
  return out;
}
