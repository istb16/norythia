import type { NormedScore, ScorePoint } from "../norms/norms.ts";
import type { ScNorms } from "./schemas.ts";
import { read, type NormTable, type Position } from "./table.ts";

/**
 * The values of a count against a norm table (#13): the table position of the
 * count (z), the positions of the interval's raw ends lo and hi in the same
 * table, and the estimated IQ of each, 100 + 15 z with the ends mapped the
 * same way. There is no EAP and no correction table. An open end ("z_low or
 * below", "z_high or above") stays an open end: its IQ carries the bound. The
 * pooled table gives the default value; an age band's table, with the same lo
 * and hi, gives the band's value (Q2).
 */
export interface ScodeReading {
  readonly z: Position;
  readonly zLo: Position;
  readonly zHi: Position;
  readonly iq: NormedScore;
  /** Both interval ends fall in the same open end: the table does not resolve the count. */
  readonly bothOpen: boolean;
}

/** The IQ-style value of a table position. */
export function iqOfPosition(position: Position, norms: Pick<ScNorms, "scores">): ScorePoint {
  const { mean, sd } = norms.scores.iq;
  const value = mean + sd * position.z;
  if (position.kind === "low") return { value, bound: "atOrBelow" };
  if (position.kind === "high") return { value, bound: "atOrAbove" };
  return { value, bound: null };
}

/** The reading of a count `x` in `table`, with the interval half-width of the norms. */
export function readCount(norms: Pick<ScNorms, "scores" | "error">, table: NormTable, x: number): ScodeReading {
  const r = read(table, x, norms.error.halfWidth);
  return {
    z: r.value,
    zLo: r.lo,
    zHi: r.hi,
    iq: { value: iqOfPosition(r.value, norms), lo: iqOfPosition(r.lo, norms), hi: iqOfPosition(r.hi, norms) },
    bothOpen: r.bothOpen,
  };
}

/** The pooled reading (the default value). */
export function pooledReading(norms: ScNorms, x: number): ScodeReading {
  return readCount(norms, norms.table, x);
}

/** The age bands a person may choose: those offered (ρ_b > 0). */
export function offeredBands(norms: Pick<ScNorms, "ageBands">): ScNorms["ageBands"] {
  return norms.ageBands.filter((b) => b.offered);
}

/** The reading of `x` against an offered age band, or null for a band that is not offered or unknown. */
export function bandReading(norms: ScNorms, bandId: number, x: number): ScodeReading | null {
  const band = norms.ageBands.find((b) => b.id === bandId);
  if (!band || !band.offered) return null;
  return readCount(norms, band.table, x);
}
