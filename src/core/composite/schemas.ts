import * as v from "valibot";
import { manifestBaseEntries, ManifestFileName, versioned } from "../data/schemas.ts";

/**
 * The data of the approximate composite (#18, owner's decision 2026-12-17)
 * under `public/data/composite/`, written by hand. The assumptions are fixed
 * here before any value is seen: the tasks combined, one intercorrelation ρ
 * for every pair with its sensitivity range, and τ, the assumed spread of each
 * task's reference population around the population the composite speaks
 * about (in that reference's SDs). They are assumptions the owner chose, not
 * values from a source. The weights (owner's decision 2026-12-22) count a task
 * with a larger expected error for less; they are fixed per task and form,
 * from the recorded reliabilities (`tools/composite-weights.test.ts`), never
 * from a person's answers.
 */

export const COMPOSITE_SCHEMA_VERSION = 1;

/** The ids a composite may combine. */
export const COMPOSITE_TEST_IDS = ["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"] as const;
export type CompositeTestId = (typeof COMPOSITE_TEST_IDS)[number];

const Weight = v.pipe(v.number(), v.finite(), v.gtValue(0), v.maxValue(2));
const TwoForms = v.strictObject({ standard: Weight, short: Weight });

/** Each task's weight in the composite, by the form taken. */
const WeightsSchema = v.strictObject({
  matrix: TwoForms,
  "symmetry-span": TwoForms,
  "mental-rotation": TwoForms,
  "symbol-coding": v.strictObject({ standard: Weight }),
  vocabulary: TwoForms,
} satisfies Record<CompositeTestId, unknown>);

const Correlation = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(0.95));

export const CompositeManifestSchema = v.strictObject({
  ...manifestBaseEntries(COMPOSITE_SCHEMA_VERSION),
  files: v.strictObject({ model: ManifestFileName }),
});
export type CompositeManifest = v.InferOutput<typeof CompositeManifestSchema>;

export const CompositeModelSchema = v.pipe(
  v.strictObject({
    ...versioned(COMPOSITE_SCHEMA_VERSION),
    components: v.pipe(
      v.array(v.picklist(COMPOSITE_TEST_IDS)),
      v.minLength(2),
      v.check((ids) => new Set(ids).size === ids.length, "components repeat"),
    ),
    weights: WeightsSchema,
    rho: Correlation,
    rhoRange: v.tuple([Correlation, Correlation]),
    tau: v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1)),
  }),
  v.check((m) => m.rhoRange[0] <= m.rho && m.rho <= m.rhoRange[1], "rho outside its range"),
);
export type CompositeModel = v.InferOutput<typeof CompositeModelSchema>;

export interface CompositeData {
  readonly manifest: CompositeManifest;
  readonly model: CompositeModel;
}
