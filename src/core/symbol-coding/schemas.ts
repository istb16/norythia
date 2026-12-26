import * as v from "valibot";
import { ACCEPTANCE, conditionMet, withinBound, type ConditionId } from "./acceptance.ts";
import { difference, inFamily, LATTICE, maskOf, SEGMENTS_PER_GLYPH, type Mask, type Segment } from "./glyphs.ts";
import { halfWidthOf, PUBLISHED_RELIABILITY, reliabilityOf, semRawOf, tableProblems, type NormTable } from "./table.ts";

/**
 * The data files of the symbol coding task (#13) under
 * `public/data/symbol-coding/`, written by `npm run gen:symbol-coding`
 * (tools/symbol-coding/generate.ts). Every object is strict and every number
 * finite. The checks within a file recompute what can be recomputed (the
 * error from SD_ref, each reliability from SEM_raw and its robust SD, `met`
 * with `conditionMet`, `offered` from the reliability) and reject a table that
 * falls or leaves its end bounds; `checkSymbolCodingFiles` adds the versions
 * across files. The generator and, later, the loader both call it.
 * `experimental` is derived, never stored. The constants that equal
 * tools/symbol-coding/rule.ts are checked there by a tools test; this folder
 * imports nothing from tools/.
 */

export const SC_SCHEMA_VERSION = 1;
export const SC_REFERENCE_ID = "en-online-sample";
/** rule.ts `MODEL.SD_REF`. */
export const SC_SD_REF_SOURCE = "v1-within-band-robust-sd";
/** rule.ts `GENERATOR.COUNT` and `GENERATOR.MIN_DIFFERENCE`. */
export const GLYPH_COUNT = 9;
export const MIN_GLYPH_DIFFERENCE = 4;
/** rule.ts `AGE_BANDS.length`. */
export const AGE_BAND_COUNT = 6;

const MAX_DATA_VERSION_LENGTH = 64;

const Finite = v.pipe(v.number(), v.finite());
const Positive = v.pipe(v.number(), v.finite(), v.gtValue(0));
const Integer = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const PositiveInteger = Integer(1, Number.MAX_SAFE_INTEGER);
const NonNegativeInteger = Integer(0, Number.MAX_SAFE_INTEGER);
const Text = v.pipe(v.string(), v.minLength(1));
const FileName = v.pipe(v.string(), v.regex(/^[a-z0-9.-]+\.json$/));
const Versioned = {
  schemaVersion: v.literal(SC_SCHEMA_VERSION),
  dataVersion: v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_DATA_VERSION_LENGTH)),
};

// Manifest

export const ScManifestSchema = v.strictObject({
  ...Versioned,
  provisional: v.literal(true),
  files: v.strictObject({ glyphs: FileName, model: FileName, scale: FileName, status: FileName }),
});
export type ScManifest = v.InferOutput<typeof ScManifestSchema>;

// Glyphs

const Coordinate = Integer(0, LATTICE - 1);
const SegmentSchema = v.tuple([Coordinate, Coordinate, Coordinate, Coordinate]);

/** The mask of a glyph's segments, or null when they are not four distinct lattice segments. */
function maskOrNull(segments: readonly (readonly number[])[]): Mask | null {
  try {
    return maskOf(segments as readonly Segment[]);
  } catch {
    return null;
  }
}

/** Nine glyphs shown together: one draw of the generator. */
const GlyphSetSchema = v.pipe(
  v.array(v.strictObject({ id: v.pipe(v.string(), v.regex(/^g[1-9]$/)), segments: v.pipe(v.array(SegmentSchema), v.length(SEGMENTS_PER_GLYPH)) })),
  v.length(GLYPH_COUNT),
  v.check((set) => set.every((g, i) => g.id === `g${i + 1}`), "glyph ids must be g1 to g9 in order"),
  v.check((set) => set.every((g) => {
    const mask = maskOrNull(g.segments);
    return mask !== null && inFamily(mask);
  }), "every glyph must be four connected lattice segments spanning the box"),
  v.check((set) => {
    const masks = set.map((g) => maskOrNull(g.segments));
    if (masks.some((m) => m === null)) return true;
    return masks.every((a, i) => masks.every((b, j) => j <= i || difference(a as Mask, b as Mask) >= MIN_GLYPH_DIFFERENCE));
  }, `every two glyphs must differ in at least ${MIN_GLYPH_DIFFERENCE} segments under every symmetry`),
);

/**
 * `glyphs` is the pre-registered draw; `extraSets` are the further draws of
 * the same generator, added outside the pre-registration. A sitting shows one
 * set (`sittingGlyphs` in content.ts); glyphs of two sets are never mixed.
 */
export const ScGlyphsSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    generator: v.strictObject({ version: Text, salt: Text }),
    glyphs: GlyphSetSchema,
    extraSets: v.array(v.strictObject({ salt: Text, glyphs: GlyphSetSchema })),
  }),
  v.check((f) => new Set([f.generator.salt, ...f.extraSets.map((s) => s.salt)]).size === f.extraSets.length + 1, "every glyph set must have its own salt"),
);
export type ScGlyphs = v.InferOutput<typeof ScGlyphsSchema>;

// Model

export const ScModelSchema = v.strictObject({
  ...Versioned,
  blockSeconds: PositiveInteger,
  practiceTrials: PositiveInteger,
  maxResponses: v.pipe(v.number(), v.check((n) => withinBound("maxResponses", n), "maxResponses must lie inside its frozen bound")),
  estimatedMinutes: PositiveInteger,
  minStepMs: v.pipe(v.number(), v.check((n) => withinBound("minStepMs", n), "minStepMs must lie inside its frozen bound")),
  clockToleranceMs: v.pipe(v.number(), v.check((n) => withinBound("clockToleranceMs", n), "clockToleranceMs must lie inside its frozen bound")),
  conditions: v.strictObject({
    accuracy: v.strictObject({
      min: v.pipe(v.number(), v.check((n) => withinBound("accuracyMin", n), "conditions.accuracy.min must lie inside its frozen bound")),
    }),
  }),
});
export type ScModel = v.InferOutput<typeof ScModelSchema>;

// Scale

const TableSchema = v.strictObject({
  floor: NonNegativeInteger,
  ceiling: PositiveInteger,
  zLow: Finite,
  zHigh: Finite,
  z: v.array(Finite),
});
const Reliability = v.strictObject({ robustSd: Positive, value: Finite });

const AgeBandSchema = v.pipe(
  v.strictObject({
    id: Integer(1, AGE_BAND_COUNT),
    ageMin: Integer(0, 150),
    ageMax: Integer(0, 150),
    n: PositiveInteger,
    offered: v.boolean(),
    table: TableSchema,
    reliability: Reliability,
  }),
  v.check((b) => b.ageMin <= b.ageMax, "a band's ageMin must not be above its ageMax"),
  v.check((b) => b.offered === b.reliability.value > 0, "offered must be false exactly when the band's reliability is not above 0"),
);

const CountryCounts = v.strictObject({ US: NonNegativeInteger, CA: NonNegativeInteger, AU: NonNegativeInteger, NZ: NonNegativeInteger });

/** Every problem of the pooled table and the band tables, each named by its group ("pooled", "band 1" …). */
function normsTableProblems(n: {
  readonly display: { readonly zMin: number; readonly zMax: number };
  readonly table: NormTable;
  readonly ageBands: readonly { readonly table: NormTable }[];
}): string[] {
  const groups: [string, NormTable][] = [["pooled", n.table], ...n.ageBands.map((b, i): [string, NormTable] => [`band ${i + 1}`, b.table])];
  return groups.flatMap(([name, t]) => tableProblems(t, n.display).map((p) => `${name}: ${p}`));
}

const NormsSchema = v.pipe(
  v.strictObject({
    status: v.literal("estimated"),
    scores: v.strictObject({ iq: v.strictObject({ mean: Finite, sd: Positive }) }),
    display: v.pipe(
      v.strictObject({ zMin: Finite, zMax: Finite }),
      v.check((d) => d.zMin < d.zMax, "display.zMin must be below zMax"),
    ),
    table: TableSchema,
    error: v.strictObject({
      published: v.literal(PUBLISHED_RELIABILITY),
      sdRef: Positive,
      sdRefSource: v.literal(SC_SD_REF_SOURCE),
      semRaw: Positive,
      halfWidth: Positive,
    }),
    reliability: Reliability,
    reference: v.pipe(
      v.strictObject({
        id: v.literal(SC_REFERENCE_ID),
        n: PositiveInteger,
        women: NonNegativeInteger,
        men: NonNegativeInteger,
        genderMissing: NonNegativeInteger,
        ageMin: Integer(0, 150),
        ageMax: Integer(0, 150),
        ageMedian: Finite,
        countries: CountryCounts,
        dataset: v.literal("ds-011"),
        allowance: v.literal(0),
      }),
      v.check((r) => r.ageMin < r.ageMax && r.ageMin <= r.ageMedian && r.ageMedian <= r.ageMax, "the reference ages must be ordered"),
      v.check((r) => r.women + r.men + r.genderMissing === r.n, "women + men + genderMissing must be n"),
      v.check((r) => Object.values(r.countries).reduce((s, c) => s + c, 0) === r.n, "the country counts must sum to n"),
    ),
    ageBands: v.pipe(v.array(AgeBandSchema), v.length(AGE_BAND_COUNT)),
  }),
  v.check(
    (n) => normsTableProblems(n).length === 0,
    (issue) => `every table must be non-decreasing and lie between its end bounds, and those within the display bounds: ${normsTableProblems(issue.input).join("; ")}`,
  ),
  v.check((n) => n.error.semRaw === semRawOf(n.error.sdRef, n.error.published), "semRaw must equal sdRef × √(1 − published)"),
  v.check((n) => n.error.halfWidth === halfWidthOf(n.error.semRaw), "halfWidth must equal Z_CRIT × semRaw + ROUNDING"),
  v.check(
    (n) => [n.reliability, ...n.ageBands.map((b) => b.reliability)].every((r) => r.value === reliabilityOf(n.error.semRaw, r.robustSd)),
    "every reliability must equal 1 − (semRaw / robustSd)²",
  ),
  v.check((n) => n.ageBands.every((b, i) => b.id === i + 1), "the age bands must be 1 to 6 in order"),
  v.check(
    (n) =>
      n.ageBands[0]?.ageMin === n.reference.ageMin &&
      n.ageBands.at(-1)?.ageMax === n.reference.ageMax &&
      n.ageBands.every((b, i) => i === 0 || b.ageMin === (n.ageBands[i - 1] as { ageMax: number }).ageMax + 1),
    "the age bands must be ascending, must not overlap and must cover ageMin to ageMax exactly",
  ),
  v.check((n) => n.ageBands.reduce((s, b) => s + b.n, 0) === n.reference.n, "the band sizes must sum to the reference n"),
);

export const ScScaleSchema = v.strictObject({
  ...Versioned,
  method: Text,
  type: v.literal("rank-z"),
  normed: v.literal(false),
  norms: v.nullable(NormsSchema),
});
export type ScScale = v.InferOutput<typeof ScScaleSchema>;
export type ScNorms = NonNullable<ScScale["norms"]>;

// Status

const ConditionSchema = (id: ConditionId) =>
  v.strictObject({ id: v.literal(id), value: Finite, threshold: Finite, direction: v.picklist(["min", "max"]), met: v.boolean() });

export const ScStatusSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    conditions: v.array(v.union([ConditionSchema("A1"), ConditionSchema("A2"), ConditionSchema("A3")])),
  }),
  v.check((s) => s.conditions.map((c) => c.id).join() === "A1,A2,A3", "conditions must be exactly A1, A2, A3 in order"),
  v.check(
    (s) => s.conditions.every((c) => c.threshold === ACCEPTANCE[c.id].threshold && c.direction === ACCEPTANCE[c.id].direction),
    "every threshold and direction must equal acceptance.ts",
  ),
  v.check((s) => s.conditions.every((c) => c.met === conditionMet({ id: c.id, value: c.value })), "every met must equal conditionMet"),
);
export type ScStatus = v.InferOutput<typeof ScStatusSchema>;

/** The task is experimental when any condition is not met. */
export function experimental(status: Pick<ScStatus, "conditions">): boolean {
  return status.conditions.some((c) => !c.met);
}

/** The missed conditions, in order. */
export function missedConditions(status: Pick<ScStatus, "conditions">): ConditionId[] {
  return status.conditions.filter((c) => !c.met).map((c) => c.id);
}

// Across files

export interface ScFiles {
  manifest: unknown;
  glyphs: unknown;
  model: unknown;
  scale: unknown;
  status: unknown;
}

export interface ScData {
  manifest: ScManifest;
  glyphs: ScGlyphs;
  model: ScModel;
  scale: ScScale;
  status: ScStatus;
}

/** Parses every file and checks that each file's `dataVersion` is the manifest's. Throws with the first problem. */
export function checkSymbolCodingFiles(files: ScFiles): ScData {
  const parse = <T>(name: string, schema: v.GenericSchema<unknown, T>, value: unknown): T => {
    const result = v.safeParse(schema, value);
    if (!result.success) throw new Error(`${name}: ${result.issues.map((i) => i.message).join("; ")}`);
    return result.output;
  };
  const data: ScData = {
    manifest: parse("manifest", ScManifestSchema, files.manifest),
    glyphs: parse("glyphs", ScGlyphsSchema, files.glyphs),
    model: parse("model", ScModelSchema, files.model),
    scale: parse("scale", ScScaleSchema, files.scale),
    status: parse("status", ScStatusSchema, files.status),
  };
  for (const key of ["glyphs", "model", "scale", "status"] as const) {
    if (data[key].dataVersion !== data.manifest.dataVersion) throw new Error(`${key}: dataVersion ${data[key].dataVersion} differs from the manifest's`);
  }
  return data;
}
