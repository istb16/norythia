/**
 * The pre-registered specification of the number-series item generator (#13).
 * Written before any item was generated; the generator (a later change) reads
 * this file and changes nothing in it. The rules follow the item-model
 * descriptions of Loe et al. (2018) Table 2 (ds-008 `item-models.csv`); the
 * `numGen` code is not used. The wording is in docs/reference/research-notes.md,
 * 「数列の課題（#13）」の「事前に決めた条件」. This file is one of the frozen
 * files of `prereg.ts`.
 */

/** Version of the specification, written to the generated item file. */
export const GEN_RULE_VERSION = "series-gen-1";

/** An inclusive integer range. */
export interface Range {
  readonly min: number;
  readonly max: number;
}

const range = (min: number, max: number): Range => Object.freeze({ min, max });
const list = <T>(...xs: T[]): readonly T[] => Object.freeze(xs);

/**
 * Every item: every shown term and every answer is an integer in
 * [TERM_MIN, TERM_MAX]; the blanks are the last one or two terms; no two
 * items share a shown sequence; no item equals a Table 2 sample item
 * (shown terms and answer).
 */
export const COMMON = Object.freeze({
  TERM_MIN: 1,
  TERM_MAX: 9999,
});

/**
 * Bank: PER_MODEL accepted items per scored model (132 in all). For each
 * model the full parameter domain is enumerated in the order of the fields
 * below, permuted with `rngFor(SEEDS.BANK, "domain:" + model)` (rule.ts), and
 * the first PER_MODEL candidates that pass every check are kept. Fewer than
 * PER_MODEL stops the generator (G1); no domain is widened. Practice items
 * (models 1 and 2) are one each, drawn the same way.
 */
export const BANK = Object.freeze({
  PER_MODEL: 12,
  PRACTICE_PER_MODEL: 1,
  OPTIONS: 4,
  /**
   * Correct position: each of the OPTIONS positions POSITION_REPEATS times per
   * model, assigned by a shuffle with `rngFor(SEEDS.BANK, "position:" + model)`.
   */
  POSITION_REPEATS: 3,
});

/**
 * A model-1 sub-sequence: constant step, start = step × multiple.
 * A model-3 sub-sequence: one operation with a constant coefficient. For "+"
 * and "×" the first term is in ANCHOR; for "−" and "÷" the last term (the
 * last answer of that sub-sequence) is in ANCHOR, so every term stays in range.
 */
const MODEL_1 = Object.freeze({ step: list(1, 10, 100), startMultiple: range(1, 9) });
const MODEL_3 = Object.freeze({
  operations: list("+", "-", "×", "÷"),
  difference: range(2, 12),
  ratio: list(2, 3),
  anchor: range(1, 20),
});
const MODEL_6 = Object.freeze({ firstDifference: range(1, 6), increment: range(1, 4), start: range(1, 10) });

/**
 * Parameter domains per item model. `shown` terms are displayed, the next
 * `blanks` terms are asked. Interleaved models alternate their two
 * sub-sequences term by term starting with the first; `bothOrders` puts each
 * eligible sub-sequence first in turn; `differ` requires the two
 * sub-sequences not to be identical.
 */
export const MODELS = Object.freeze({
  1: Object.freeze({ rule: "constant-step", shown: 4, blanks: 1, ...MODEL_1 }),
  2: Object.freeze({
    rule: "two-clusters",
    shown: 5,
    blanks: 1,
    /** v1 v1 v1 v2 v2 (v2): two distinct values, first cluster v1. */
    value: range(1, 99),
    clusterSize: 3,
  }),
  3: Object.freeze({ rule: "one-operation", shown: 5, blanks: 1, ...MODEL_3 }),
  4: Object.freeze({
    rule: "interleaved",
    shown: 6,
    blanks: 2,
    first: list("model-1"),
    second: list("model-1"),
    bothOrders: false,
    /** The two sub-sequences differ in step or start. */
    differ: true,
  }),
  5: Object.freeze({
    rule: "interleaved",
    shown: 6,
    blanks: 2,
    /** At least one sub-sequence from model 3, the other from model 1 or 3. */
    first: list("model-3"),
    second: list("model-1", "model-3"),
    bothOrders: true,
    differ: true,
  }),
  6: Object.freeze({ rule: "arithmetic-differences", shown: 5, blanks: 1, ...MODEL_6 }),
  7: Object.freeze({
    rule: "add-then-multiply",
    shown: 5,
    blanks: 1,
    /** x → (x + p)·q. */
    p: range(1, 4),
    q: list(2, 3),
    start: range(1, 5),
  }),
  8: Object.freeze({
    rule: "pairs",
    shown: 5,
    blanks: 1,
    /** a1 a1+d a2 a2+d a3 (a3+d). */
    difference: range(2, 9),
    /** a1, a2, a3 distinct, and in shown order neither arithmetic (2·a2 = a1 + a3) nor geometric (a2² = a1·a3). */
    pairStart: range(1, 300),
  }),
  9: Object.freeze({
    rule: "two-term-sum",
    shown: 6,
    blanks: 1,
    /** x1, x2 each in the range; x_n = x_{n−1} + x_{n−2}. */
    seed: range(1, 9),
  }),
  10: Object.freeze({
    rule: "interleaved",
    shown: 8,
    blanks: 2,
    /** One sub-sequence from model 6, the other from model 1 or an additive ("+" or "−") model 3. */
    first: list("model-6"),
    second: list("model-1", "model-3-additive"),
    bothOrders: true,
    differ: true,
  }),
  11: Object.freeze({
    rule: "alternating",
    shown: 6,
    blanks: 2,
    /** +d, ×r, +d, ×r, … starting with +d (Table 2 example). */
    difference: range(2, 9),
    ratio: list(2, 3),
    start: range(1, 6),
  }),
  12: Object.freeze({
    rule: "pattern-s1-s2-s2",
    shown: 8,
    blanks: 2,
    /** S1 S2 S2 S1 S2 S2 S1 S2 (S2) (S1). S1 starts at 1, S2 at its own step (Table 2 example). */
    s1Step: range(1, 3),
    s1Start: 1,
    s2Step: range(5, 30),
    s2Start: "step",
  }),
  13: Object.freeze({
    rule: "pattern-s1-pair-partner",
    shown: 8,
    blanks: 2,
    /** S1 a1 a1+d S1 a2 a2+d S1 a3 (a3+d) (S1). S1 starts at 1 (Table 2 example). */
    s1Step: range(1, 3),
    s1Start: 1,
    difference: range(2, 9),
    /** As in model 8: distinct, neither arithmetic nor geometric in shown order. */
    pairStart: range(10, 300),
  }),
});

/** The sub-sequence domains named in `MODELS` (a sub-sequence has shown/2 shown terms and one blank). */
export const SUBSEQUENCES = Object.freeze({
  "model-1": MODEL_1,
  "model-3": MODEL_3,
  "model-3-additive": Object.freeze({ ...MODEL_3, operations: list("+", "-") }),
  "model-6": MODEL_6,
});

/**
 * Features derived from the rule object alone, for the check against the
 * Q-matrix (Table 4) of each item's model.
 */
export const FEATURES = Object.freeze({
  AOS: "one coherent series where each term depends on its predecessor",
  PS: "interleaved sub-sequences",
  CF: "groups: pairs, triads, or a two-predecessor chain",
  NPCP: "a constant-coefficient arithmetic operation",
  PCP: "an evolving coefficient or serially combined operations",
});

/**
 * Ambiguity checker: a candidate is rejected when any family below fits all
 * shown terms and gives a continuation different from the key. A family fits
 * only when the shown terms number at least its free parameters (starting
 * values included) plus EXTRA_TERMS; under a period, each sub-sequence is
 * fitted on its own and must meet the same rule.
 */
export const AMBIGUITY = Object.freeze({
  EXTRA_TERMS: 2,
  /** Every generator family of models 1–13, with these wider bounds (starts are fixed by the shown terms). */
  GENERATOR_FAMILIES: list(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13),
  /** Additive coefficients (steps, d, p, first differences): −STEP_MAX..STEP_MAX. */
  STEP_MAX: 1000,
  /** Multiplicative coefficients (r, q). */
  RATIO: range(2, 10),
  /** Increments of the differences (model 6 family): −INCREMENT_MAX..INCREMENT_MAX. */
  INCREMENT_MAX: 50,
  /** Within-pair differences (models 8 and 13 families): −PAIR_DIFFERENCE_MAX..PAIR_DIFFERENCE_MAX. */
  PAIR_DIFFERENCE_MAX: 100,
  /** Polynomials in the term index. */
  POLYNOMIAL_DEGREES: list(0, 1, 2, 3),
  /** x_n = p·x_{n−1} + q·x_{n−2} + r. */
  RECURRENCE_P: range(-5, 5),
  RECURRENCE_Q: range(-5, 5),
  RECURRENCE_R: range(-20, 20),
  /** The polynomial and recurrence families are also applied to each sub-sequence of these periods. */
  PERIODS: list(2, 3),
  /** Free parameters per family, starting values included. Interleaved families add their sub-sequences'. */
  FREE_PARAMETERS: Object.freeze({
    "constant-step": 2,
    "two-clusters": 2,
    "one-operation": 2,
    "arithmetic-differences": 3,
    "add-then-multiply": 3,
    pairs: 4,
    "two-term-sum": 2,
    alternating: 3,
    "pattern-s1-s2-s2": 4,
    "pattern-s1-pair-partner": 6,
    /** Degree + 1. */
    polynomial: "degree+1",
    recurrence: 5,
  }),
});

/**
 * Wrong options: the first three distinct valid values from this priority
 * list (valid: an integer in [TERM_MIN, TERM_MAX] that is not the key). Each
 * blank's candidates are computed from the shown terms and the keys of the
 * earlier blanks. "other-subsequence-rule" applies only to the models with
 * PS = 1 in Table 4 (4, 5, 10, 12, 13). For two-blank items the three wrong
 * tuples are, in order: TWO_BLANK_ORDER, each wrong blank taking that blank's
 * first valid candidate.
 */
export const WRONG_OPTIONS = Object.freeze({
  PRIORITY: list(
    /** Continue with the previous difference held constant. */
    "previous-difference",
    /** Apply the other sub-sequence's rule. */
    "other-subsequence-rule",
    /** Key plus, then minus, the last step coefficient. */
    "key-plus-minus-last-coefficient",
    /** Key + 1, then key − 1. */
    "key-plus-minus-1",
    /** Key + 10, then key − 10. */
    "key-plus-minus-10",
  ),
  OTHER_SUBSEQUENCE_MODELS: list(4, 5, 10, 12, 13),
  TWO_BLANK_ORDER: list("first-wrong", "second-wrong", "both-wrong"),
});
