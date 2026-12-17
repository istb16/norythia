import * as v from "valibot";
import { manifestBaseEntries, ManifestFileName, versioned } from "../data/schemas.ts";
import { fnv1a64 } from "../irt/correction.ts";
import { ACCEPTANCE, conditionMet, MAX_FAILED_REFIT_SHARE, type ConditionId } from "./acceptance.ts";

/**
 * The data files of the English vocabulary task (#13) under
 * `public/data/vocabulary/`, written by `npm run gen:vocabulary`
 * (tools/vocabulary/generate.ts). Every object is strict and every number
 * finite. `checkVocabularyFiles` adds the checks across files (versions, both
 * correction hashes recomputed with `vocabInputsHash` and `vocabTablesHash`,
 * which the generator calls too, the status recomputed with `conditionMet`);
 * the loader (`load.ts`) calls it. `experimental` is derived, never stored.
 * The constants that equal tools/vocabulary/rule.ts are checked there by a
 * tools test; this folder imports nothing from tools/.
 */

export const VOCAB_SCHEMA_VERSION = 1;
/** rule.ts `METHOD_VERSION`: part of `inputsHash`. */
export const VOCAB_METHOD_VERSION = "vocabulary-3pl-fixed-c-1";
/** rule.ts `SCALE.REFERENCE_ID`. */
export const VOCAB_REFERENCE_ID = "uk-online-sample";
/** rule.ts `MODEL.GUESSING`. */
export const VOCAB_GUESSING = 0.25;
/** rule.ts `ITEMS.TARGETS.length`. */
export const VOCAB_ITEM_COUNT = 30;
/** Options per item. */
export const VOCAB_OPTION_COUNT = 4;

/** The forms: the pre-registered one and the short one added outside the pre-registration (#18). */
export const VOCAB_FORMS = ["standard", "short"] as const;
export type VocabForm = (typeof VOCAB_FORMS)[number];

/**
 * The short form's words (#18, owner's decision 2026-12-17): the odd-numbered
 * words of the fixed order (the 1st, 3rd, …, 29th), as 0-based positions,
 * outside the pre-registration. Keeping every other word keeps the spread of
 * difficulty of the fixed order. The model file names them; the schema holds
 * it to this list.
 */
export const VOCAB_SHORT_INDEXES: readonly number[] = Object.freeze(Array.from({ length: VOCAB_ITEM_COUNT / 2 }, (_, k) => 2 * k));

/** The positions in the fixed order of the words `form` takes. */
export function formIndexes(form: VocabForm): readonly number[] {
  return form === "short" ? VOCAB_SHORT_INDEXES : Array.from({ length: VOCAB_ITEM_COUNT }, (_, i) => i);
}

/** The words `form` takes, in the fixed order. */
export function formWords<T>(items: { readonly items: readonly T[] }, form: VocabForm = "standard"): T[] {
  return form === "short" ? VOCAB_SHORT_INDEXES.flatMap((i) => (items.items[i] === undefined ? [] : [items.items[i] as T])) : [...items.items];
}
/** rule.ts `PRACTICE.TARGETS.length`. */
export const VOCAB_PRACTICE_COUNT = 2;

const Versioned = versioned(VOCAB_SCHEMA_VERSION);
const Finite = v.pipe(v.number(), v.finite());
const Positive = v.pipe(v.number(), v.finite(), v.gtValue(0));
const NonNegative = v.pipe(v.number(), v.finite(), v.minValue(0));
const Integer = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const PositiveInteger = Integer(1, Number.MAX_SAFE_INTEGER);
const NonNegativeInteger = Integer(0, Number.MAX_SAFE_INTEGER);
const Text = v.pipe(v.string(), v.minLength(1));
const Word = v.pipe(v.string(), v.minLength(1), v.maxLength(64));
const Hash = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/));

// Manifest

export const VocabManifestSchema = v.strictObject({
  ...manifestBaseEntries(VOCAB_SCHEMA_VERSION),
  files: v.strictObject({
    items: ManifestFileName,
    model: ManifestFileName,
    scale: ManifestFileName,
    correction: ManifestFileName,
    status: ManifestFileName,
  }),
});
export type VocabManifest = v.InferOutput<typeof VocabManifestSchema>;

// Items

/** A word and its options: distinct options, the answer one of them. */
const QuestionEntries = {
  target: Word,
  options: v.pipe(v.array(Word), v.length(VOCAB_OPTION_COUNT)),
  answer: Word,
};
/** Distinct options, the answer one of them, and the word not among them. */
function questionOk(q: { readonly target: string; readonly options: readonly string[]; readonly answer: string }): boolean {
  return new Set(q.options).size === q.options.length && q.options.includes(q.answer) && !q.options.includes(q.target);
}
const QUESTION_MESSAGE = "a word's options must be distinct, hold the answer and not the word itself";

const ItemSchema = v.pipe(v.strictObject({ ...QuestionEntries, a: Positive, b: Finite }), v.check((q) => questionOk(q), QUESTION_MESSAGE));
const PracticeSchema = v.pipe(v.strictObject(QuestionEntries), v.check((q) => questionOk(q), QUESTION_MESSAGE));

export const VocabItemsSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    guessing: v.literal(VOCAB_GUESSING),
    items: v.pipe(v.array(ItemSchema), v.length(VOCAB_ITEM_COUNT)),
    practice: v.pipe(v.array(PracticeSchema), v.length(VOCAB_PRACTICE_COUNT)),
    parameterSource: v.strictObject({
      dataset: v.literal("ds-012"),
      n: PositiveInteger,
      method: v.literal(VOCAB_METHOD_VERSION),
      license: v.literal("CC BY 4.0"),
      attribution: Text,
      changes: Text,
    }),
  }),
  v.check((f) => new Set([...f.items, ...f.practice].map((q) => q.target)).size === f.items.length + f.practice.length, "every word must appear once"),
);
export type VocabItems = v.InferOutput<typeof VocabItemsSchema>;
export type VocabQuestion = Pick<VocabItems["items"][number], "target" | "options" | "answer">;

/** The index of a question's answer among its options. */
export function answerIndex(question: VocabQuestion): number {
  return question.options.indexOf(question.answer);
}

// Model

export const VocabModelSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    quadrature: v.pipe(
      v.strictObject({ min: Finite, max: Finite, points: Integer(2, 10001) }),
      v.check((q) => q.min < q.max, "quadrature.min must be below max"),
    ),
    scoring: v.literal("summed-score-eap"),
    itemOrder: v.literal("fixed"),
    optionOrder: v.literal("fixed"),
    fixationMs: PositiveInteger,
    deadlineMs: PositiveInteger,
    countdownShownMs: PositiveInteger,
    layout: v.literal("horizontal"),
    practice: v.strictObject({ feedback: v.literal("correct-option"), timed: v.literal(false) }),
    conditions: v.strictObject({
      maxTimeoutShare: v.pipe(Finite, v.minValue(0), v.ltValue(1)),
      minMeanRtMs: PositiveInteger,
    }),
    estimatedMinutes: PositiveInteger,
    /** The short form (#18): its words' positions and the design estimate of its minutes. */
    short: v.strictObject({
      indexes: v.pipe(
        v.array(v.number()),
        v.check((list) => list.join() === VOCAB_SHORT_INDEXES.join(), "short.indexes must be the short form's words"),
      ),
      estimatedMinutes: PositiveInteger,
    }),
  }),
  v.check((m) => m.countdownShownMs <= m.deadlineMs, "countdownShownMs must not exceed deadlineMs"),
  v.check((m) => m.conditions.minMeanRtMs < m.deadlineMs, "conditions.minMeanRtMs must be below deadlineMs"),
);
export type VocabModel = v.InferOutput<typeof VocabModelSchema>;

// Scale

export const VocabScaleSchema = v.strictObject({
  ...Versioned,
  type: v.literal("theta"),
  normed: v.literal(false),
  norms: v.nullable(
    v.strictObject({
      status: v.literal("estimated"),
      scores: v.strictObject({ iq: v.strictObject({ mean: Finite, sd: Positive }) }),
      display: v.pipe(
        v.strictObject({ zMin: Finite, zMax: Finite }),
        v.check((d) => d.zMin < d.zMax, "display.zMin must be below zMax"),
      ),
      reference: v.pipe(
        v.strictObject({
          id: v.literal(VOCAB_REFERENCE_ID),
          n: PositiveInteger,
          women: NonNegativeInteger,
          men: NonNegativeInteger,
          ageMin: Integer(0, 150),
          ageMax: Integer(0, 150),
          dataset: v.literal("ds-012"),
          allowance: v.literal(0),
          overall: v.strictObject({
            mean: Finite,
            sd: Positive,
            meanSe: NonNegative,
            sdRelSe: NonNegative,
            corr: v.pipe(Finite, v.minValue(-1), v.maxValue(1)),
          }),
        }),
        v.check((r) => r.ageMin < r.ageMax, "ageMin must be below ageMax"),
        // The source reports one person with no answer and one missing, so women + men may fall short of n.
        v.check((r) => r.women + r.men <= r.n, "women + men must not exceed n"),
      ),
    }),
  ),
});
export type VocabScale = v.InferOutput<typeof VocabScaleSchema>;
export type VocabNorms = NonNullable<VocabScale["norms"]>;

// Correction

const nonDecreasing = (list: readonly number[]) => list.every((x, i) => i === 0 || (list[i - 1] ?? x) <= x);
const Curve = v.pipe(
  v.array(Finite),
  v.check((list: number[]) => nonDecreasing(list), "a curve must be non-decreasing"),
  v.check((list) => (list[0] ?? 0) < (list[list.length - 1] ?? 0), "a curve's first value must be below its last"),
);

/** One form's table: its words, the summed-score EAP for each score 0..words, and the three curves. */
const FormTable = (words: number) =>
  v.pipe(
    v.strictObject({
      items: v.literal(words),
      scoreEap: v.pipe(
        v.array(Finite),
        v.length(words + 1),
        v.check((list) => list.every((x, i) => i === 0 || (list[i - 1] ?? x) < x), "scoreEap must be strictly increasing"),
      ),
      mean: Curve,
      lower: Curve,
      upper: Curve,
    }),
    v.check((f) => f.mean.every((m, k) => (f.lower[k] ?? NaN) <= m && m <= (f.upper[k] ?? NaN)), "lower ≤ mean ≤ upper must hold at every node"),
  );

export const VocabCorrectionSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    method: v.strictObject({
      exact: v.literal(true),
      scoring: v.literal("summed-score-eap"),
      tail: v.pipe(Finite, v.gtValue(0), v.ltValue(0.5)),
      inputsHash: Hash,
      tablesHash: Hash,
    }),
    theta: v.pipe(
      v.array(Finite),
      v.minLength(2),
      v.check((list) => list.every((x, i) => i === 0 || (list[i - 1] ?? x) < x), "theta must be strictly increasing"),
    ),
    forms: v.strictObject({ standard: FormTable(VOCAB_ITEM_COUNT), short: FormTable(VOCAB_SHORT_INDEXES.length) }),
  }),
  v.check(
    (c) => VOCAB_FORMS.every((form) => [c.forms[form].mean, c.forms[form].lower, c.forms[form].upper].every((curve) => curve.length === c.theta.length)),
    "every curve must have one value per theta node",
  ),
);
export type VocabFormTable = VocabCorrection["forms"]["standard"];
export type VocabCorrection = v.InferOutput<typeof VocabCorrectionSchema>;

// Status

const Refits = v.pipe(
  v.strictObject({ total: PositiveInteger, failed: NonNegativeInteger }),
  v.check((r) => r.failed <= r.total, "refits.failed must be in 0..total"),
);
const FitCondition = (id: "A1" | "A2") =>
  v.strictObject({ id: v.literal(id), value: Finite, threshold: Finite, direction: v.picklist(["min", "max"]), refits: Refits, maxFailedShare: Finite, met: v.boolean() });
const ValueCondition = (id: "A3" | "A4") => v.strictObject({ id: v.literal(id), value: Finite, threshold: Finite, direction: v.picklist(["min", "max"]), met: v.boolean() });

export const VocabStatusSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    conditions: v.array(v.union([FitCondition("A1"), FitCondition("A2"), ValueCondition("A3"), ValueCondition("A4")])),
  }),
  v.check((s) => s.conditions.map((c) => c.id).join() === "A1,A2,A3,A4", "conditions must be exactly A1, A2, A3, A4 in order"),
  v.check(
    (s) => s.conditions.every((c) => c.threshold === ACCEPTANCE[c.id].threshold && c.direction === ACCEPTANCE[c.id].direction),
    "every threshold and direction must equal acceptance.ts",
  ),
  v.check((s) => s.conditions.every((c) => !("maxFailedShare" in c) || c.maxFailedShare === MAX_FAILED_REFIT_SHARE), "maxFailedShare must equal acceptance.ts"),
  v.check(
    (s) =>
      s.conditions.every((c) => {
        if (!("refits" in c)) return c.met === conditionMet({ id: c.id, value: c.value });
        const { total, failed } = c.refits;
        // Malformed counts are reported by the Refits schema; do not let conditionMet throw here.
        if (!Number.isInteger(total) || total < 1 || !Number.isInteger(failed) || failed < 0 || failed > total) return true;
        return c.met === conditionMet({ id: c.id, value: c.value, refits: c.refits });
      }),
    "every met must equal conditionMet",
  ),
);
export type VocabStatus = v.InferOutput<typeof VocabStatusSchema>;

/** The task is experimental when any condition is not met. */
export function experimental(status: Pick<VocabStatus, "conditions">): boolean {
  return status.conditions.some((c) => !c.met);
}

/** The missed conditions, in order. */
export function missedConditions(status: Pick<VocabStatus, "conditions">): ConditionId[] {
  return status.conditions.filter((c) => !c.met).map((c) => c.id);
}

// Hashes

/**
 * Hash of everything the tables depend on: the method version, the guessing
 * value and every item's word and parameters, in order. The generator writes
 * it with this function, so the two cannot disagree.
 */
export function vocabInputsHash(method: string, guessing: number, items: readonly { readonly target: string; readonly a: number; readonly b: number }[]): string {
  return fnv1a64(JSON.stringify({ method, guessing, items: items.map((i) => [i.target, i.a, i.b]), short: VOCAB_SHORT_INDEXES }));
}

/** Hash of the tables themselves: the nodes and, for each form, the summed-score EAP and the three curves. */
export function vocabTablesHash(tables: Pick<VocabCorrection, "theta" | "forms">): string {
  const forms = VOCAB_FORMS.map((form) => {
    const f = tables.forms[form];
    return [form, f.items, f.scoreEap, f.mean, f.lower, f.upper];
  });
  return fnv1a64(JSON.stringify({ version: 2, theta: tables.theta, forms }));
}

// Across files

export interface VocabFiles {
  manifest: unknown;
  items: unknown;
  model: unknown;
  scale: unknown;
  correction: unknown;
  status: unknown;
}

export interface VocabData {
  manifest: VocabManifest;
  items: VocabItems;
  model: VocabModel;
  scale: VocabScale;
  correction: VocabCorrection;
  status: VocabStatus;
}

/**
 * Parses every file and checks them together: the versions equal the
 * manifest's, both correction hashes match values recomputed from the loaded
 * files, and the table's nodes reach the norm group's display bounds. Throws
 * with the first problem.
 */
export function checkVocabularyFiles(files: VocabFiles): VocabData {
  const parse = <T>(name: string, schema: v.GenericSchema<unknown, T>, value: unknown): T => {
    const result = v.safeParse(schema, value);
    if (!result.success) throw new Error(`${name}: ${result.issues.map((i) => i.message).join("; ")}`);
    return result.output;
  };
  const data: VocabData = {
    manifest: parse("manifest", VocabManifestSchema, files.manifest),
    items: parse("items", VocabItemsSchema, files.items),
    model: parse("model", VocabModelSchema, files.model),
    scale: parse("scale", VocabScaleSchema, files.scale),
    correction: parse("correction", VocabCorrectionSchema, files.correction),
    status: parse("status", VocabStatusSchema, files.status),
  };
  for (const key of ["items", "model", "scale", "correction", "status"] as const) {
    if (data[key].dataVersion !== data.manifest.dataVersion) throw new Error(`${key}: dataVersion ${data[key].dataVersion} differs from the manifest's`);
  }
  const { correction, items, scale } = data;
  if (vocabInputsHash(items.parameterSource.method, items.guessing, items.items) !== correction.method.inputsHash) {
    throw new Error("correction: inputsHash does not match the items");
  }
  if (vocabTablesHash(correction) !== correction.method.tablesHash) throw new Error("correction: tablesHash does not match the tables");
  if (scale.norms) {
    const { mean, sd } = scale.norms.reference.overall;
    const lo = mean + scale.norms.display.zMin * sd;
    const hi = mean + scale.norms.display.zMax * sd;
    if ((correction.theta[0] as number) > lo || (correction.theta[correction.theta.length - 1] as number) < hi) {
      throw new Error("correction: the nodes do not reach the display bounds of the norm group");
    }
  }
  return data;
}
