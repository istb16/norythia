import type { Structure } from "../../../src/core/data/schemas.ts";
import { cloneMean, templates } from "../dataset.ts";
import { CANDIDATE_SPECS } from "./specs.ts";

/**
 * A rough forecast of difficulty for the candidates that share the bank's
 * structure codes: least squares over the 64 ds-001 structures. It only
 * checks that the set leans easy. It is never a parameter of an item.
 */

function features({ elements }: Structure): number[] {
  const codes = elements.map((e) => Object.values(e).filter((c) => c !== 0));
  const changing = codes.filter((c) => c.length > 0).length;
  const count = (code: number) => codes.flat().filter((c) => c === code).length;
  return [
    1,
    changing,
    elements.length - changing,
    count(1),
    count(2),
    elements.filter((e) => e.color !== 0).length / changing,
    elements.filter((e) => e.posTri + e.posRow + e.posCol > 0).length,
  ];
}

const dot = (x: readonly number[], w: readonly number[]) => x.reduce((s, v, i) => s + v * (w[i] as number), 0);

/** Solves the normal equations by Gauss-Jordan elimination with pivoting. */
function leastSquares(rows: readonly number[][], y: readonly number[]): number[] {
  const p = rows[0]?.length ?? 0;
  const m = Array.from({ length: p }, (_, i) => [
    ...Array.from({ length: p }, (_, j) => rows.reduce((s, r) => s + (r[i] as number) * (r[j] as number), 0)),
    rows.reduce((s, r, k) => s + (r[i] as number) * (y[k] as number), 0),
  ]);
  for (let i = 0; i < p; i += 1) {
    let pivot = i;
    for (let k = i + 1; k < p; k += 1) if (Math.abs(m[k]?.[i] as number) > Math.abs(m[pivot]?.[i] as number)) pivot = k;
    [m[i], m[pivot]] = [m[pivot] as number[], m[i] as number[]];
    const top = m[i] as number[];
    const lead = top[i] as number;
    if (Math.abs(lead) < 1e-9) throw new Error("forecast: features are collinear");
    for (let k = 0; k < p; k += 1) {
      if (k === i) continue;
      const row = m[k] as number[];
      const factor = (row[i] as number) / lead;
      for (let j = i; j <= p; j += 1) row[j] = (row[j] as number) - factor * (top[j] as number);
    }
  }
  return m.map((row, i) => (row[p] as number) / (row[i] as number));
}

export const median = (list: readonly number[]): number => {
  const s = [...list].sort((a, b) => a - b);
  return ((s[Math.floor((s.length - 1) / 2)] as number) + (s[Math.ceil((s.length - 1) / 2)] as number)) / 2;
};

export interface Forecast {
  /** Leave-one-structure-out R² and root mean square error on ds-001. */
  r2: number;
  rmse: number;
  /** Median of the mean MD and PD difficulty of the 64 structures. */
  bankMedian: number;
  candidates: { structure: number; b: number }[];
}

export function forecast(): Forecast {
  const bank = templates();
  const x = bank.map((t) => features(t));
  const y = bank.map(({ template }) => (cloneMean(template, "md").b + cloneMean(template, "pd").b) / 2);
  const mean = y.reduce((s, v) => s + v, 0) / y.length;
  let error = 0;
  y.forEach((value, i) => {
    const w = leastSquares(x.filter((_, k) => k !== i), y.filter((_, k) => k !== i));
    error += (value - dot(x[i] as number[], w)) ** 2;
  });
  const weights = leastSquares(x, y);
  return {
    r2: 1 - error / y.reduce((s, v) => s + (v - mean) ** 2, 0),
    rmse: Math.sqrt(error / y.length),
    bankMedian: median(y),
    candidates: CANDIDATE_SPECS.flatMap(({ structure, rule }) =>
      rule.kind === "elements" ? [{ structure, b: dot(features(rule), weights) }] : [],
    ),
  };
}
