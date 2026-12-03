import { fnv1a64 } from "../irt/correction.ts";
import type { SeriesItemParams } from "./score.ts";

/**
 * Digests of the number-series form and table (#13). Like `fnv1a64`, they
 * detect drift and hand edits, not deliberate tampering.
 */

/** Digest of the multiset of (a, b, c) over a form's positions: order does not matter. */
export function formParamsDigest(params: readonly SeriesItemParams[]): string {
  const rows = params.map((p) => [p.a, p.b, p.c] as const).sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  return fnv1a64(JSON.stringify(["series-form-params-v1", rows]));
}

/** The table of one form length: nodes, item count and the three curves. */
export interface SeriesTable {
  items: number;
  theta: number[];
  mean: number[];
  lower: number[];
  upper: number[];
}

/** Digest of a table and the method constants it was made with. */
export function seriesTablesHash(method: { seed: number; replications: number; tail: number }, table: SeriesTable): string {
  return fnv1a64(
    JSON.stringify([
      "series-tables-v1",
      [method.seed, method.replications, method.tail],
      table.theta,
      [table.items, table.mean, table.lower, table.upper],
    ]),
  );
}
