/**
 * The pre-registered drift rule of the validation analysis (#49). Fixed before
 * any per-item accuracy, ability or correlation on ds-007 was computed, and not
 * changed afterwards. The wording and reasons are in
 * docs/reference/research-notes.md, 「検証調査のデータでの確認（#49）」の
 * 「事前に決めた基準」.
 */
export const RULE = Object.freeze({
  /** A unit with fewer analysed responses is listed as not tested and is not counted in m. */
  MIN_RESPONSES: 30,
  /** Smallest |O − E| (unrounded) that can be flagged. */
  EFFECT_MIN: 0.1,
  /** Benjamini–Hochberg level, applied per family over its tested units. */
  FDR_Q: 0.1,
  /** Normal quantile of the report-only interval D ± CI_Z·SE. */
  CI_Z: 1.96,
});

export type Rule = typeof RULE;
