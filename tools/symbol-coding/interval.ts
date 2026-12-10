import { normalCdf } from "../../src/core/symbol-coding/normal.ts";
import { rawInterval } from "../../src/core/symbol-coding/table.ts";
import { HardStop } from "./dataset.ts";
import { H4 } from "./rule.ts";

/**
 * The coverage check H4 of rule.ts on raw counts: under the error model a
 * sitting's count is X = max(0, round(T + E)), E ~ N(0, SEM_raw²), and the
 * interval of a count x is [⌊x − h⌋ (not below 0), ⌈x + h⌉]. The exact
 * probability that the interval of X holds T is summed over every count with
 * a probability above double-precision noise. No table is involved.
 */

/** How far from T, in SEM_raw, the sum reaches; beyond it the normal tail is below 1e-30. */
const REACH = 12;

/** P(lo(X) ≤ T ≤ hi(X)) for a true count T ≥ 0. */
export function coverage(t: number, semRaw: number, halfWidth: number): number {
  if (!(t >= 0) || !(semRaw > 0)) throw new Error("coverage: T must be ≥ 0 and SEM_raw > 0");
  const top = Math.ceil(t + REACH * semRaw) + 1;
  const bottom = Math.max(0, Math.floor(t - REACH * semRaw) - 1);
  let covered = 0;
  for (let x = bottom; x <= top; x++) {
    const upper = normalCdf((x + 0.5 - t) / semRaw);
    const lower = x === 0 ? 0 : normalCdf((x - 0.5 - t) / semRaw);
    const { lo, hi } = rawInterval(x, halfWidth);
    if (lo <= t && t <= hi) covered += upper - lower;
  }
  return covered;
}

/** The true counts H4 checks: 0, `H4.STEP`, …, `H4.MAX`. */
export function h4Grid(): number[] {
  const n = Math.round(H4.MAX / H4.STEP);
  return Array.from({ length: n + 1 }, (_, i) => i * H4.STEP);
}

/** The lowest coverage on the grid and where it is; throws H4 when it is below `H4.MIN_COVERAGE`. */
export function checkH4(semRaw: number, halfWidth: number): { minCoverage: number; at: number } {
  let worst = { minCoverage: Infinity, at: Number.NaN };
  for (const t of h4Grid()) {
    const c = coverage(t, semRaw, halfWidth);
    if (c < worst.minCoverage) worst = { minCoverage: c, at: t };
  }
  if (!(worst.minCoverage >= H4.MIN_COVERAGE)) {
    throw new HardStop("H4", `the coverage of [lo, hi] is ${worst.minCoverage} at T = ${worst.at}, below ${H4.MIN_COVERAGE}`);
  }
  return worst;
}
