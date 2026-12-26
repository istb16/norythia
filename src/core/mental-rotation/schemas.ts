import * as v from "valibot";
import { CorrectionFormSchema, manifestBaseEntries, ManifestFileName, versioned } from "../data/schemas.ts";
import { fnv1a64 } from "../irt/correction.ts";
import { ACCEPTANCE, conditionMet, MAX_FAILED_REFIT_SHARE, type ConditionId } from "./acceptance.ts";
import { BLOCK_IDS, BLOCK_MAX, type BlockId } from "./totals.ts";
import { achiral, canonical, connected, reflect } from "./figures.ts";
import type { Cube } from "./projection.ts";

/**
 * The data files of the mental rotation task (#13) under
 * `public/data/mental-rotation/`, written by `npm run gen:mental-rotation`
 * (tools/mental-rotation/generate.ts). Every object is strict and every
 * number finite. `checkMentalRotationFiles` adds the checks across files
 * (versions, hashes, the status recomputed with `conditionMet`); the
 * generator and the loader (`load.ts`) both call it. `experimental` is
 * derived, never stored.
 */

export const MROT_SCHEMA_VERSION = 1;

/** Version of the exact-table rule (with the figure margin); part of `inputsHash`. */
export const MROT_TABLE_RULE_VERSION = "mental-rotation-exact-margin-1";

export const MROT_REFERENCE_ID = "de-online-sample";

/** The forms: the pre-registered one and the short one added outside the pre-registration (#18). */
export const MROT_FORMS = ["standard", "short"] as const;
export type MrotForm = (typeof MROT_FORMS)[number];

/**
 * The short form's blocks (#18, owner's decision 2026-12-17): one block of
 * two alternatives and one of eight, both of the mixed type, outside the
 * pre-registration. The model file names them; the schema holds it to this list.
 */
export const MROT_SHORT_BLOCKS: readonly BlockId[] = Object.freeze(["2-mixed", "8-mixed"]);

/** The blocks `form` takes, in the item file's order. */
export function formBlockIds(form: MrotForm): readonly BlockId[] {
  return form === "short" ? MROT_SHORT_BLOCKS : BLOCK_IDS;
}

/**
 * The figures one sitting shows: as many as the source's sittings and as the
 * figure margin assumes (rule.ts `MARGIN.OWN_FIGURES`). The figure file may
 * hold more; each sitting draws this many from it (`content.ts`).
 */
export const MROT_SITTING_FIGURES = 12;

const Versioned = versioned(MROT_SCHEMA_VERSION);
const Finite = v.pipe(v.number(), v.finite());
const Positive = v.pipe(v.number(), v.finite(), v.gtValue(0));
const NonNegative = v.pipe(v.number(), v.finite(), v.minValue(0));
const Integer = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const PositiveInteger = Integer(1, Number.MAX_SAFE_INTEGER);
const NonNegativeInteger = Integer(0, Number.MAX_SAFE_INTEGER);
const Text = v.pipe(v.string(), v.minLength(1));
const Hash = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/));
const BlockIdSchema = v.picklist(BLOCK_IDS);

// Manifest

export const MrotManifestSchema = v.strictObject({
  ...manifestBaseEntries(MROT_SCHEMA_VERSION),
  files: v.strictObject({
    items: ManifestFileName,
    figures: ManifestFileName,
    model: ManifestFileName,
    scale: ManifestFileName,
    correction: ManifestFileName,
    status: ManifestFileName,
  }),
});
export type MrotManifest = v.InferOutput<typeof MrotManifestSchema>;

// Items

/** Whether `categoryOf` maps 0..BLOCK_MAX: starting at 0, never falling, stepping by at most 1, ending at m ≥ 1. */
export function validBlockMap(categoryOf: readonly number[], m: number): boolean {
  if (categoryOf.length !== BLOCK_MAX + 1 || categoryOf[0] !== 0 || m < 1 || categoryOf[BLOCK_MAX] !== m) return false;
  return categoryOf.every((c, i) => Number.isInteger(c) && (i === 0 || (c - (categoryOf[i - 1] as number) >= 0 && c - (categoryOf[i - 1] as number) <= 1)));
}

const BlockSchema = v.pipe(
  v.strictObject({
    id: BlockIdSchema,
    alternatives: v.picklist([2, 8]),
    type: v.picklist(["mixed", "paired"]),
    trials: v.picklist([24, 6]),
    creditPerTrial: v.picklist([1, 4]),
    categoryOf: v.array(NonNegativeInteger),
    a: Positive,
    b: v.pipe(v.array(Finite), v.minLength(1)),
  }),
  v.check((b) => b.id === `${b.alternatives}-${b.type}`, "id must be alternatives-type"),
  v.check((b) => b.trials * b.creditPerTrial === BLOCK_MAX, "trials × creditPerTrial must be the block maximum"),
  v.check((b) => (b.alternatives === 2) === (b.trials === 24 && b.creditPerTrial === 1), "2 alternatives go with 24 trials of 1 credit, 8 with 6 trials of 4"),
  v.check((b) => validBlockMap(b.categoryOf, b.b.length), "categoryOf must map 0..24, start at 0, never fall, step by at most 1 and end at m = b.length"),
);

export const MrotItemsSchema = v.strictObject({
  ...Versioned,
  blocks: v.pipe(
    v.array(BlockSchema),
    v.check((list) => list.map((b) => b.id).join() === BLOCK_IDS.join(), "blocks must be exactly the four block ids, each once, in order"),
  ),
  parameterSource: v.strictObject({
    dataset: v.literal("ds-010"),
    n: PositiveInteger,
    method: Text,
    license: v.literal("CC BY 4.0"),
    attribution: Text,
    changes: Text,
  }),
});
export type MrotItems = v.InferOutput<typeof MrotItemsSchema>;

// Figures

const CubeSchema = v.pipe(v.array(Integer(-100, 100)), v.length(3));
const asCubes = (cubes: readonly (readonly number[])[]) => cubes as unknown as readonly Cube[];

export const MrotFiguresSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    generator: v.strictObject({ version: Text, salt: v.literal("figures") }),
    figures: v.pipe(
      v.array(
        v.pipe(
          v.strictObject({ id: v.pipe(v.string(), v.regex(/^f[0-9]{2}$/)), cubes: v.pipe(v.array(CubeSchema), v.length(10)) }),
          v.check((f) => new Set(f.cubes.map((c) => c.join(","))).size === f.cubes.length, "a figure must not hold a cube twice"),
          v.check((f) => connected(asCubes(f.cubes)), "a figure's 10 cubes must be face-connected"),
        ),
      ),
      v.minLength(MROT_SITTING_FIGURES),
    ),
  }),
  v.check((f) => new Set(f.figures.map((x) => x.id)).size === f.figures.length, "figure ids must be distinct"),
  // A trial needs the mirrored alternative to differ from every rotation of the target, and the figures to differ from one another.
  v.check((f) => f.figures.every((x) => !achiral(asCubes(x.cubes))), "every figure must differ from its mirror image under every rotation"),
  v.check(
    (f) => new Set(f.figures.flatMap((x) => [canonical(asCubes(x.cubes)).key, canonical(reflect(asCubes(x.cubes))).key])).size === 2 * f.figures.length,
    "no figure may equal another figure or another figure's mirror image under a rotation",
  ),
);
export type MrotFigures = v.InferOutput<typeof MrotFiguresSchema>;

// Model

const Frequencies = v.array(v.strictObject({ key: Text, count: PositiveInteger }));
const Pooled = v.nullable(v.strictObject({ cells: PositiveInteger, count: PositiveInteger }));
const AngleScheme = v.strictObject({
  targetAngleSets: Frequencies,
  alternativeAngles: Frequencies,
  pairs: v.nullable(Frequencies),
  pairSets: v.nullable(Frequencies),
  pooled: v.strictObject({ targetAngleSets: Pooled, alternativeAngles: Pooled, pairs: Pooled, pairSets: Pooled }),
});

export const MrotModelSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    quadrature: v.pipe(
      v.strictObject({ min: Finite, max: Finite, points: Integer(2, 10001) }),
      v.check((q) => q.min < q.max, "quadrature.min must be below max"),
    ),
    blockSeconds: PositiveInteger,
    minCell: PositiveInteger,
    orderScheme: v.strictObject({
      orders: v.pipe(v.array(v.strictObject({ order: v.pipe(v.array(BlockIdSchema), v.length(4)), count: PositiveInteger })), v.minLength(1)),
      pooled: Pooled,
    }),
    angleScheme: v.strictObject({ "2-mixed": AngleScheme, "2-paired": AngleScheme, "8-mixed": AngleScheme, "8-paired": AngleScheme }),
    figureScheme: v.strictObject({ "2": v.literal("each-twice"), "8": v.literal("distinct") }),
    selectRule: v.picklist(["auto", "confirm"]),
    rotationAxis: v.literal("vertical"),
    layout: v.strictObject({ target: v.literal("left"), rows2: Integer(1, 4), rows8: Integer(1, 4), pairs: v.literal("adjacent") }),
    practice: v.strictObject({ trials: PositiveInteger, feedback: v.literal("selected-correct"), timed: v.boolean() }),
    estimatedMinutes: PositiveInteger,
    /** The short form (#18): its blocks and the design estimate of its minutes. */
    short: v.strictObject({
      blocks: v.pipe(
        v.array(v.picklist(BLOCK_IDS)),
        v.check((ids) => ids.join() === MROT_SHORT_BLOCKS.join(), "short.blocks must be the short form's blocks"),
      ),
      estimatedMinutes: PositiveInteger,
    }),
    minStepMs: PositiveInteger,
    clockToleranceMs: PositiveInteger,
    conditions: v.strictObject({ attemptedAccuracy: v.strictObject({ min: v.pipe(Finite, v.gtValue(0), v.ltValue(1)) }) }),
  }),
  v.check(
    (m) => m.orderScheme.orders.every((o) => [...o.order].sort().join() === [...BLOCK_IDS].sort().join()),
    "every order must be a permutation of the four block ids",
  ),
  v.check((m) => new Set(m.orderScheme.orders.map((o) => o.order.join())).size === m.orderScheme.orders.length, "orders must be distinct"),
  v.check((m) => m.orderScheme.orders.every((o) => o.count >= m.minCell), "every order count must be at least minCell"),
  v.check(
    (m) =>
      Object.values(m.angleScheme).every((a) =>
        [a.targetAngleSets, a.alternativeAngles, a.pairs ?? [], a.pairSets ?? []].every((list) => list.every((x) => x.count >= m.minCell)),
      ),
    "every angle count must be at least minCell",
  ),
);
export type MrotModel = v.InferOutput<typeof MrotModelSchema>;

// Scale

export const MrotScaleSchema = v.strictObject({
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
          id: v.literal(MROT_REFERENCE_ID),
          n: PositiveInteger,
          women: NonNegativeInteger,
          men: NonNegativeInteger,
          ageMin: Integer(0, 150),
          ageMax: Integer(0, 150),
          dataset: v.literal("ds-010"),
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
        v.check((r) => r.women + r.men === r.n, "women + men must be n"),
      ),
    }),
  ),
});
export type MrotScale = v.InferOutput<typeof MrotScaleSchema>;

// Correction

export const MrotCorrectionSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    method: v.strictObject({
      exact: v.literal(true),
      tail: v.pipe(Finite, v.gtValue(0), v.ltValue(0.5)),
      figureMargin: v.strictObject({ sdTheta: NonNegative, sourceFigures: PositiveInteger, ownFigures: PositiveInteger, points: PositiveInteger }),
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
  v.check((c) => MROT_FORMS.every((form) => c.forms[form].mean.length === c.theta.length), "every curve must have one value per theta node"),
);
export type MrotCorrection = v.InferOutput<typeof MrotCorrectionSchema>;

// Status

const Refits = v.pipe(
  v.strictObject({ total: PositiveInteger, failed: Integer(0, Number.MAX_SAFE_INTEGER) }),
  v.check((r) => r.failed <= r.total, "refits.failed must be in 0..total"),
);
const FitCondition = (id: "A1" | "A2") =>
  v.strictObject({ id: v.literal(id), value: Finite, threshold: Finite, direction: v.picklist(["min", "max"]), refits: Refits, maxFailedShare: Finite, met: v.boolean() });
const ValueCondition = (id: "A3" | "A4") => v.strictObject({ id: v.literal(id), value: Finite, threshold: Finite, direction: v.picklist(["min", "max"]), met: v.boolean() });

export const MrotStatusSchema = v.pipe(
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
        if (!Number.isInteger(total) || total < 1 || !Number.isInteger(failed) || failed < 0 || failed > total) return true;
        return c.met === conditionMet({ id: c.id, value: c.value, refits: c.refits });
      }),
    "every met must equal conditionMet",
  ),
);
export type MrotStatus = v.InferOutput<typeof MrotStatusSchema>;

/** The task is experimental when any condition is not met. */
export function experimental(status: Pick<MrotStatus, "conditions">): boolean {
  return status.conditions.some((c) => !c.met);
}

/** The missed conditions, in order. */
export function missedConditions(status: Pick<MrotStatus, "conditions">): ConditionId[] {
  return status.conditions.filter((c) => !c.met).map((c) => c.id);
}

/** The blocks of the item file that `form` takes, in the file's order. */
export function formBlocks(items: Pick<MrotItems, "blocks">, form: MrotForm = "standard"): MrotItems["blocks"] {
  const ids = formBlockIds(form);
  return items.blocks.filter((b) => ids.includes(b.id));
}

/** The trials of the form: the sum of its blocks' trials. */
export function formLength(items: Pick<MrotItems, "blocks">, form: MrotForm = "standard"): number {
  return formBlocks(items, form).reduce((s, b) => s + b.trials, 0);
}

/** The design estimate of the form's minutes. */
export function formMinutes(model: Pick<MrotModel, "estimatedMinutes" | "short">, form: MrotForm = "standard"): number {
  return form === "short" ? model.short.estimatedMinutes : model.estimatedMinutes;
}

// Hashes

/** Hash of everything the exact tables depend on: the items, the quadrature, the nodes, the tail and the figure margin. */
export function mrotInputsHash(
  items: Pick<MrotItems, "blocks">,
  model: Pick<MrotModel, "quadrature">,
  nodes: { min: number; max: number; step: number },
  tail: number,
  margin: { sdTheta: number; sourceFigures: number; ownFigures: number; points: number },
): string {
  return fnv1a64(
    JSON.stringify([
      "mental-rotation-correction-inputs-v1",
      items.blocks.map((b) => [b.id, b.categoryOf, b.a, b.b]),
      [model.quadrature.min, model.quadrature.max, model.quadrature.points],
      [nodes.min, nodes.max, nodes.step],
      tail,
      [margin.sdTheta, margin.sourceFigures, margin.ownFigures, margin.points],
      MROT_TABLE_RULE_VERSION,
      MROT_SHORT_BLOCKS,
    ]),
  );
}

/** Hash of the tables themselves. */
export function mrotTablesHash(file: Pick<MrotCorrection, "method" | "theta" | "forms">): string {
  const forms = MROT_FORMS.map((form) => {
    const f = file.forms[form];
    return [f.items, f.mean, f.lower, f.upper];
  });
  return fnv1a64(JSON.stringify(["mental-rotation-correction-tables-v2", file.method.tail, file.theta, forms]));
}

/** The node grid of the tables recovered from the file. */
export function nodeSpec(theta: readonly number[]): { min: number; max: number; step: number } {
  const min = theta[0] as number;
  const max = theta[theta.length - 1] as number;
  return { min, max, step: Math.round(((max - min) / (theta.length - 1)) * 1e6) / 1e6 };
}

// Across files

export interface MrotFiles {
  manifest: unknown;
  items: unknown;
  figures: unknown;
  model: unknown;
  scale: unknown;
  correction: unknown;
  status: unknown;
}

export interface MrotData {
  manifest: MrotManifest;
  items: MrotItems;
  figures: MrotFigures;
  model: MrotModel;
  scale: MrotScale;
  correction: MrotCorrection;
  status: MrotStatus;
}

/**
 * Parses every file and checks them together: the versions equal the
 * manifest's, the table's form has `formLength` trials, both correction
 * hashes match values recomputed from the loaded files, and the table's nodes
 * reach the norm group's display bounds. Throws with the first problem.
 */
export function checkMentalRotationFiles(files: MrotFiles): MrotData {
  const parse = <T>(name: string, schema: v.GenericSchema<unknown, T>, value: unknown): T => {
    const result = v.safeParse(schema, value);
    if (!result.success) throw new Error(`${name}: ${result.issues.map((i) => i.message).join("; ")}`);
    return result.output;
  };
  const data: MrotData = {
    manifest: parse("manifest", MrotManifestSchema, files.manifest),
    items: parse("items", MrotItemsSchema, files.items),
    figures: parse("figures", MrotFiguresSchema, files.figures),
    model: parse("model", MrotModelSchema, files.model),
    scale: parse("scale", MrotScaleSchema, files.scale),
    correction: parse("correction", MrotCorrectionSchema, files.correction),
    status: parse("status", MrotStatusSchema, files.status),
  };
  for (const key of ["items", "figures", "model", "scale", "correction", "status"] as const) {
    if (data[key].dataVersion !== data.manifest.dataVersion) throw new Error(`${key}: dataVersion ${data[key].dataVersion} differs from the manifest's`);
  }
  const { correction, items, model, scale } = data;
  for (const form of MROT_FORMS) {
    const trials = formLength(items, form);
    if (correction.forms[form].items !== trials) throw new Error(`correction: the ${form} form has ${correction.forms[form].items} trials, not ${trials}`);
  }
  const inputs = mrotInputsHash(items, model, nodeSpec(correction.theta), correction.method.tail, correction.method.figureMargin);
  if (inputs !== correction.method.inputsHash) throw new Error("correction: inputsHash does not match the items, model and figure margin");
  if (mrotTablesHash(correction) !== correction.method.tablesHash) throw new Error("correction: tablesHash does not match the tables");
  // A falling curve is rejected by the shared CorrectionFormSchema inside parse.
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
