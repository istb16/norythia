import * as v from "valibot";
import { CorrectionFormSchema, manifestBaseEntries, ManifestFileName, versioned } from "../data/schemas.ts";
import { fnv1a64 } from "../irt/correction.ts";
import { ACCEPTANCE, conditionMet, MAX_FAILED_REFIT_SHARE, type ConditionId } from "./acceptance.ts";
import { validCategoryMap } from "./gpcm.ts";

/**
 * The data files of the symmetry span task (#13) under
 * `public/data/symmetry-span/`, written by `npm run gen:symmetry-span`
 * (tools/symmetry-span/generate.ts). Every object is strict and every number
 * finite. `checkSymmetrySpanFiles` adds the checks across files (versions,
 * hashes, the status recomputed with `conditionMet`); the generator and the
 * future loader both call it. `experimental` is derived, never stored.
 * The design (set sizes, trials per set size, grid, pattern size) is read
 * from the files, not written here: the schemas check ranges and how the
 * values fit together, and the form length is derived (`formLength`).
 */

export const SSPAN_SCHEMA_VERSION = 1;

/** Version of the exact-table rule; part of `inputsHash`. */
export const SSPAN_TABLE_RULE_VERSION = "symmetry-span-exact-1";

/** The forms: the pre-registered one and the short one added outside the pre-registration (#18). */
export const SSPAN_FORMS = ["standard", "short"] as const;
export type SspanForm = (typeof SSPAN_FORMS)[number];

const Versioned = versioned(SSPAN_SCHEMA_VERSION);
const Finite = v.pipe(v.number(), v.finite());
const Positive = v.pipe(v.number(), v.finite(), v.gtValue(0));
const NonNegative = v.pipe(v.number(), v.finite(), v.minValue(0));
const Integer = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const PositiveInteger = Integer(1, Number.MAX_SAFE_INTEGER);
const NonNegativeInteger = Integer(0, Number.MAX_SAFE_INTEGER);
const Text = v.pipe(v.string(), v.minLength(1));
const Hash = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/));

// Manifest

export const SspanManifestSchema = v.strictObject({
  ...manifestBaseEntries(SSPAN_SCHEMA_VERSION),
  files: v.strictObject({
    items: ManifestFileName,
    model: ManifestFileName,
    scale: ManifestFileName,
    correction: ManifestFileName,
    status: ManifestFileName,
  }),
});
export type SspanManifest = v.InferOutput<typeof SspanManifestSchema>;

// Items

const SetSizeSchema = v.pipe(
  v.strictObject({
    k: PositiveInteger,
    categoryOf: v.array(NonNegativeInteger),
    a: Positive,
    b: v.pipe(v.array(Finite), v.minLength(1)),
  }),
  v.check((s) => validCategoryMap(s.k, s.categoryOf, s.b.length), "categoryOf must start at 0, never fall, step by at most 1 and end at m = b.length"),
);

export const SspanItemsSchema = v.strictObject({
  ...Versioned,
  setSizes: v.pipe(
    v.array(SetSizeSchema),
    v.minLength(1, "there must be at least one set size"),
    v.check((list) => list.every((s, i) => i === 0 || (list[i - 1] as { k: number }).k < s.k), "set sizes must be strictly increasing"),
  ),
  parameterSource: v.strictObject({
    dataset: v.literal("ds-009"),
    session: v.literal("online"),
    n: PositiveInteger,
    method: Text,
    license: Text,
    attribution: Text,
    changes: Text,
  }),
});
export type SspanItems = v.InferOutput<typeof SspanItemsSchema>;

// Model

export const TRIAL_ORDERS = ["fixed", "blocked", "shuffled"] as const;

/** How many times each value occurs in a list. */
function occurrences(list: readonly number[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const x of list) out.set(x, (out.get(x) ?? 0) + 1);
  return out;
}

/** The distinct values of a list, ascending. */
const distinct = (list: readonly number[]) => [...new Set(list)].sort((a, b) => a - b);

/**
 * Whether a left half exists whose every row mixes black and white (1..half − 1
 * black cells per row) with a total in `minBlackHalf`..`maxBlackHalf`. Without
 * one, the pattern generator would redraw forever. The bounds must be ordered
 * too: reversed bounds can each overlap size..size·(half − 1) and still admit
 * no total.
 */
export function patternAdmitsLeftHalf(p: { readonly size: number; readonly minBlackHalf: number; readonly maxBlackHalf: number }): boolean {
  const half = p.size / 2;
  return half >= 2 && p.minBlackHalf <= p.maxBlackHalf && p.maxBlackHalf >= p.size && p.minBlackHalf <= p.size * (half - 1);
}

export const SspanModelSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    quadrature: v.pipe(
      v.strictObject({ min: Finite, max: Finite, points: Integer(2, 10001) }),
      v.check((q) => q.min < q.max, "quadrature.min must be below max"),
    ),
    occurrencesPerSetSize: PositiveInteger,
    trialOrder: v.picklist(TRIAL_ORDERS),
    fixedOrder: v.optional(v.pipe(v.array(PositiveInteger), v.minLength(1))),
    squaresDistinct: v.boolean(),
    allowBlank: v.boolean(),
    recallRepeats: v.boolean(),
    grid: v.strictObject({ rows: Integer(1, 100), cols: Integer(1, 100) }),
    pattern: v.pipe(
      v.strictObject({
        size: v.pipe(Integer(2, 1000), v.check((n) => n % 2 === 0, "pattern.size must be even")),
        blackProbability: v.pipe(Finite, v.gtValue(0), v.ltValue(1)),
        minBlackHalf: NonNegativeInteger,
        maxBlackHalf: NonNegativeInteger,
        asymPairs: v.pipe(v.array(PositiveInteger), v.minLength(1)),
        symmetricShare: v.pipe(Finite, v.gtValue(0), v.ltValue(1)),
      }),
      v.check((p) => p.minBlackHalf <= p.maxBlackHalf, "pattern bounds must be ordered"),
      v.check((p) => p.maxBlackHalf <= (p.size * p.size) / 2, "pattern.maxBlackHalf must fit in half of the pattern"),
      v.check((p) => p.asymPairs.every((x) => x <= (p.size * p.size) / 2), "pattern.asymPairs must fit in half of the pattern"),
      v.check((p) => patternAdmitsLeftHalf(p),"pattern must admit a left half whose rows all mix black and white within the black bounds"),
    ),
    timing: v.strictObject({ squareMs: PositiveInteger, gapMs: Integer(0, 60000) }),
    practice: v.strictObject({
      squareSetSizes: v.pipe(v.array(PositiveInteger), v.minLength(1)),
      judgments: Integer(2, 1000),
      combinedTrials: PositiveInteger,
      combinedSetSize: PositiveInteger,
      feedback: v.literal("practice"),
    }),
    estimatedMinutes: PositiveInteger,
    /**
     * The short form (#18, owner's decision 2026-12-17): fewer trials of the
     * same set sizes, outside the pre-registration. Scored with the same items
     * and its own exact table.
     */
    short: v.strictObject({
      occurrencesPerSetSize: PositiveInteger,
      fixedOrder: v.optional(v.pipe(v.array(PositiveInteger), v.minLength(1))),
      estimatedMinutes: PositiveInteger,
    }),
    processingLimit: v.pipe(
      v.strictObject({
        sdMultiplier: Positive,
        sdKind: v.picklist(["sample", "population"]),
        practiceJudgments: Integer(2, 1000),
        minMs: PositiveInteger,
        maxMs: PositiveInteger,
      }),
      v.check((p) => p.minMs < p.maxMs, "processingLimit.minMs must be below maxMs"),
    ),
    conditions: v.strictObject({
      processing: v.strictObject({ minAccuracy: v.pipe(Finite, v.minValue(0.5), v.maxValue(0.95)) }),
    }),
  }),
  v.check((m) => (m.trialOrder === "fixed") === (m.fixedOrder !== undefined), "fixedOrder must be present exactly when trialOrder is fixed"),
  v.check(
    (m) => m.fixedOrder === undefined || [...occurrences(m.fixedOrder).values()].every((count) => count === m.occurrencesPerSetSize),
    "fixedOrder must hold each set size occurrencesPerSetSize times",
  ),
  v.check((m) => m.short.occurrencesPerSetSize < m.occurrencesPerSetSize, "the short form must have fewer occurrences per set size"),
  v.check((m) => (m.trialOrder === "fixed") === (m.short.fixedOrder !== undefined), "short.fixedOrder must be present exactly when trialOrder is fixed"),
  v.check(
    (m) => m.short.fixedOrder === undefined || [...occurrences(m.short.fixedOrder).values()].every((count) => count === m.short.occurrencesPerSetSize),
    "short.fixedOrder must hold each set size short.occurrencesPerSetSize times",
  ),
  v.check(
    (m) => m.short.fixedOrder === undefined || m.fixedOrder === undefined || distinct(m.short.fixedOrder).join() === distinct(m.fixedOrder).join(),
    "short.fixedOrder must hold the same set sizes as fixedOrder",
  ),
  v.check(
    (m) => !m.squaresDistinct || [...(m.fixedOrder ?? []), ...m.practice.squareSetSizes, m.practice.combinedSetSize].every((k) => k <= m.grid.rows * m.grid.cols),
    "with distinct squares, every set size must fit in the grid",
  ),
);
export type SspanModel = v.InferOutput<typeof SspanModelSchema>;

// Scale

export const SSPAN_REFERENCE_ID = "pl-young-adults";

export const SspanScaleSchema = v.strictObject({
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
          id: v.literal(SSPAN_REFERENCE_ID),
          n: PositiveInteger,
          ageMin: Integer(0, 150),
          ageMax: Integer(0, 150),
          dataset: v.literal("ds-009"),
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
      ),
    }),
  ),
});
export type SspanScale = v.InferOutput<typeof SspanScaleSchema>;

// Correction

export const SspanCorrectionSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    method: v.strictObject({
      exact: v.literal(true),
      tail: v.pipe(Finite, v.gtValue(0), v.ltValue(0.5)),
      inputsHash: Hash,
      tablesHash: Hash,
    }),
    theta: v.pipe(
      v.array(Finite),
      v.minLength(2),
      v.check((list) => list.every((x, i) => i === 0 || (list[i - 1] ?? x) < x), "theta must be strictly increasing"),
    ),
    forms: v.strictObject({ standard: CorrectionFormSchema, short: CorrectionFormSchema }),
  }),
  v.check(
    (c) => SSPAN_FORMS.every((form) => c.forms[form].mean.length === c.theta.length),
    "every curve must have one value per theta node",
  ),
);
export type SspanCorrection = v.InferOutput<typeof SspanCorrectionSchema>;

// Status

const Refits = v.pipe(
  v.strictObject({ total: PositiveInteger, failed: Integer(0, Number.MAX_SAFE_INTEGER) }),
  v.check((r) => r.failed <= r.total, "refits.failed must be in 0..total"),
);
const FitCondition = (id: "A1" | "A2") =>
  v.strictObject({ id: v.literal(id), value: Finite, threshold: Finite, direction: v.picklist(["min", "max"]), refits: Refits, maxFailedShare: Finite, met: v.boolean() });
const ValueCondition = (id: "A3" | "A4") => v.strictObject({ id: v.literal(id), value: Finite, threshold: Finite, direction: v.picklist(["min", "max"]), met: v.boolean() });

export const SspanStatusSchema = v.pipe(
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
        // A refit count the refits rule rejects is reported by that rule; conditionMet would throw on it.
        const { total, failed } = c.refits;
        if (!Number.isInteger(total) || total < 1 || !Number.isInteger(failed) || failed < 0 || failed > total) return true;
        return c.met === conditionMet({ id: c.id, value: c.value, refits: c.refits });
      }),
    "every met must equal conditionMet",
  ),
);
export type SspanStatus = v.InferOutput<typeof SspanStatusSchema>;

/** The task is experimental when any condition is not met. */
export function experimental(status: Pick<SspanStatus, "conditions">): boolean {
  return status.conditions.some((c) => !c.met);
}

/** The missed conditions, in order. */
export function missedConditions(status: Pick<SspanStatus, "conditions">): ConditionId[] {
  return status.conditions.filter((c) => !c.met).map((c) => c.id);
}

type FormParts = Pick<SspanModel, "occurrencesPerSetSize" | "fixedOrder" | "estimatedMinutes" | "short">;

/** The model as `form` uses it: the short form's occurrences, fixed order and minutes in place of the standard's. */
export function formModel<M extends FormParts>(model: M, form: SspanForm): M {
  if (form === "standard") return model;
  const { occurrencesPerSetSize, fixedOrder, estimatedMinutes } = model.short;
  return { ...model, occurrencesPerSetSize, fixedOrder, estimatedMinutes };
}

/** The trials of the form: each set size of the items `occurrencesPerSetSize` times (the short form's for "short"). */
export function formLength(items: Pick<SspanItems, "setSizes">, model: Pick<SspanModel, "occurrencesPerSetSize"> & Partial<Pick<SspanModel, "short">>, form: SspanForm = "standard"): number {
  const occurrences = form === "short" && model.short ? model.short.occurrencesPerSetSize : model.occurrencesPerSetSize;
  return items.setSizes.length * occurrences;
}

// Hashes

/** Hash of everything the exact tables depend on. */
export function sspanInputsHash(items: Pick<SspanItems, "setSizes">, model: Pick<SspanModel, "quadrature" | "occurrencesPerSetSize" | "short">, nodes: { min: number; max: number; step: number }, tail: number): string {
  return fnv1a64(
    JSON.stringify([
      "symmetry-span-correction-inputs-v1",
      items.setSizes.map((s) => [s.k, s.categoryOf, s.a, s.b]),
      [model.quadrature.min, model.quadrature.max, model.quadrature.points],
      model.occurrencesPerSetSize,
      model.short.occurrencesPerSetSize,
      [nodes.min, nodes.max, nodes.step],
      tail,
      SSPAN_TABLE_RULE_VERSION,
    ]),
  );
}

/** Hash of the tables themselves. */
export function sspanTablesHash(file: Pick<SspanCorrection, "method" | "theta" | "forms">): string {
  const forms = SSPAN_FORMS.map((form) => {
    const f = file.forms[form];
    return [f.items, f.mean, f.lower, f.upper];
  });
  return fnv1a64(JSON.stringify(["symmetry-span-correction-tables-v2", file.method.tail, file.theta, forms]));
}

/** The node grid of the tables recovered from the file, for `sspanInputsHash`. */
export function nodeSpec(theta: readonly number[]): { min: number; max: number; step: number } {
  const min = theta[0] as number;
  const max = theta[theta.length - 1] as number;
  return { min, max, step: Math.round(((max - min) / (theta.length - 1)) * 1e6) / 1e6 };
}

// Across files

export interface SspanFiles {
  manifest: unknown;
  items: unknown;
  model: unknown;
  scale: unknown;
  correction: unknown;
  status: unknown;
}

export interface SspanData {
  manifest: SspanManifest;
  items: SspanItems;
  model: SspanModel;
  scale: SspanScale;
  correction: SspanCorrection;
  status: SspanStatus;
}

/**
 * Parses every file and checks them together: the versions equal the
 * manifest's, the model's fixed order holds exactly the items' set sizes, the
 * table's form has `formLength` trials, both correction hashes match values
 * recomputed from the loaded files, and the table's nodes reach the norm
 * group's display bounds. Throws with the first problem.
 */
export function checkSymmetrySpanFiles(files: SspanFiles): SspanData {
  const parse = <T>(name: string, schema: v.GenericSchema<unknown, T>, value: unknown): T => {
    const result = v.safeParse(schema, value);
    if (!result.success) throw new Error(`${name}: ${result.issues.map((i) => i.message).join("; ")}`);
    return result.output;
  };
  const data: SspanData = {
    manifest: parse("manifest", SspanManifestSchema, files.manifest),
    items: parse("items", SspanItemsSchema, files.items),
    model: parse("model", SspanModelSchema, files.model),
    scale: parse("scale", SspanScaleSchema, files.scale),
    correction: parse("correction", SspanCorrectionSchema, files.correction),
    status: parse("status", SspanStatusSchema, files.status),
  };
  for (const key of ["items", "model", "scale", "correction", "status"] as const) {
    if (data[key].dataVersion !== data.manifest.dataVersion) throw new Error(`${key}: dataVersion ${data[key].dataVersion} differs from the manifest's`);
  }
  const { correction, items, model, scale } = data;
  const sizes = items.setSizes.map((s) => s.k);
  if (model.fixedOrder && distinct(model.fixedOrder).join() !== sizes.join()) {
    throw new Error(`model: fixedOrder holds set sizes ${distinct(model.fixedOrder).join(", ")}, the items ${sizes.join(", ")}`);
  }
  const cells = model.grid.rows * model.grid.cols;
  const tooLarge = sizes.filter((k) => k > cells);
  if (model.squaresDistinct && tooLarge.length > 0) {
    throw new Error(`items: with distinct squares, set size ${tooLarge.join(", ")} does not fit in the ${cells} cells of the grid`);
  }
  for (const form of SSPAN_FORMS) {
    const trials = formLength(items, model, form);
    if (correction.forms[form].items !== trials) {
      throw new Error(`correction: the ${form} form has ${correction.forms[form].items} trials, not ${trials}`);
    }
  }
  const inputs = sspanInputsHash(items, model, nodeSpec(correction.theta), correction.method.tail);
  if (inputs !== correction.method.inputsHash) throw new Error("correction: inputsHash does not match the items and model");
  if (sspanTablesHash(correction) !== correction.method.tablesHash) throw new Error("correction: tablesHash does not match the tables");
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
