import { halfWidthOf, reliabilityOf, semRawOf } from "../../src/core/symbol-coding/table.ts";
import { HardStop } from "./dataset.ts";
import { bandPooledRobustSd, robustSd, type Histogram, type QuantileCells } from "./ends.ts";
import { MODEL } from "./rule.ts";

/**
 * The error model and the raw-score reliabilities of rule.ts (`MODEL`):
 * SD_ref is the within-band robust SD of v1 (`MODEL.SD_REF`), SEM_raw =
 * SD_ref × √(1 − `MODEL.PUBLISHED`), h = `MODEL.Z_CRIT` × SEM_raw +
 * `MODEL.ROUNDING`, and ρ = 1 − (SEM_raw / S)² for the pooled group and each
 * age band, S the group's robust SD. These are ratios of raw-score spreads,
 * not reliabilities of the shown z.
 */

export type ErrorModel = { readonly sdRef: number; readonly semRaw: number; readonly halfWidth: number };

/** SD_ref, SEM_raw and h from the v1 band quantile cells. */
export function errorModel(v1Bands: readonly QuantileCells[]): ErrorModel {
  const sdRef = bandPooledRobustSd(v1Bands);
  const semRaw = semRawOf(sdRef, MODEL.PUBLISHED);
  return { sdRef, semRaw, halfWidth: halfWidthOf(semRaw) };
}

export type GroupReliability = { readonly robustSd: number; readonly value: number };

export function groupReliability(h: Histogram, semRaw: number): GroupReliability {
  const s = robustSd(h);
  return { robustSd: s, value: reliabilityOf(semRaw, s) };
}

/**
 * What A1 compares, bounded from the cell positions alone (as the notes
 * state before any value was computed): each quantile lies within ±0.5 of its
 * cell's score, so S_b,v1 ≤ (high cell − low cell + 1) / 2 and
 * S_G ≥ (high cell − low cell − 1) / 2. When the bound of SD_ref is not above
 * the bound of S_G, SD_ref / S_G ≤ 1, so ρ_G ≥ `MODEL.PUBLISHED` and A1 is met
 * whatever the counts inside the cells.
 */
export function a1FromCellPositions(v1Bands: readonly QuantileCells[], pooled: QuantileCells): { sdRefUpper: number; sGLower: number; rhoGLower: number; known: boolean } {
  let weighted = 0;
  let n = 0;
  for (const b of v1Bands) {
    weighted += b.n * ((b.high.x - b.low.x + 1) / 2) ** 2;
    n += b.n;
  }
  const sdRefUpper = Math.sqrt(weighted / n);
  const sGLower = (pooled.high.x - pooled.low.x - 1) / 2;
  const rhoGLower = 1 - (1 - MODEL.PUBLISHED) * (sdRefUpper / sGLower) ** 2;
  return { sdRefUpper, sGLower, rhoGLower, known: sdRefUpper <= sGLower };
}

/** H3: SD_ref, S_G and every S_b positive and finite; ρ_G strictly between 0 and 1. */
export function checkH3(sdRef: number, pooled: GroupReliability, bands: readonly GroupReliability[]): void {
  const positive = (x: number) => Number.isFinite(x) && x > 0;
  if (!positive(sdRef)) throw new HardStop("H3", `SD_ref ${sdRef} is not positive and finite`);
  if (!positive(pooled.robustSd)) throw new HardStop("H3", `S_G ${pooled.robustSd} is not positive and finite`);
  bands.forEach((b, i) => {
    if (!positive(b.robustSd)) throw new HardStop("H3", `S_b of band ${i + 1} (${b.robustSd}) is not positive and finite`);
  });
  if (!(pooled.value > 0 && pooled.value < 1)) throw new HardStop("H3", `ρ_G ${pooled.value} is not in (0, 1)`);
}
