import * as v from "valibot";

/** Version of the JSON layout. Every data file carries it. */
export const SCHEMA_VERSION = 1;

/** Longest data version a test's files (and so its saved sessions) may carry. */
export const MAX_DATA_VERSION_LENGTH = 64;

/** File names listed in the manifest must match this before they are fetched. */
export const FILE_NAME_PATTERN = /^[a-z0-9.-]+\.json$/;

export const SHAPES = ["circle", "square", "triangle", "cross", "arrow"] as const;
/** `xs` is for items with several elements; `s`, `m` and `l` for single-element items. */
export const SIZES = ["xs", "s", "m", "l"] as const;
export const FILLS = ["outline", "hatch", "solid"] as const;
export const TONES = ["ink", "accent", "warm"] as const;
export const DISTRACTOR_TYPES = ["md", "pd"] as const;

export const CELL_COUNT = 8;
export const OPTION_COUNT = 4;
/** Largest lattice coordinate. A centre lies at 12.5·(1 + n) in the 100×100 cell. */
export const LATTICE_MAX = 6;
export const MAX_ELEMENTS = 4;

/** The version entries every data file of a test carries, for that test's schema version. */
export function versioned<const N extends number>(schemaVersion: N) {
  return {
    schemaVersion: v.literal(schemaVersion),
    dataVersion: v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_DATA_VERSION_LENGTH)),
  };
}

const Versioned = versioned(SCHEMA_VERSION);

const FileName = v.pipe(v.string(), v.regex(FILE_NAME_PATTERN));

/**
 * The entries every test's manifest starts with. A test adds its `files`
 * object; the directory comes from the test's definition, so file names
 * stay slash-free.
 */
export function manifestBaseEntries<const N extends number>(schemaVersion: N) {
  return { ...versioned(schemaVersion), provisional: v.literal(true) };
}

/** A file name listed in a manifest. */
export const ManifestFileName = FileName;

const Integer = (min: number, max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));

// Manifest

export const ManifestSchema = v.strictObject({
  ...manifestBaseEntries(SCHEMA_VERSION),
  files: v.strictObject({
    items: FileName,
    practice: FileName,
    model: FileName,
    scale: FileName,
    correction: FileName,
  }),
});
export type Manifest = v.InferOutput<typeof ManifestSchema>;
export type DataFileKey = keyof Manifest["files"];

// Items

export const FigureLayerSchema = v.strictObject({
  shape: v.picklist(SHAPES),
  size: v.picklist(SIZES),
  fill: v.picklist(FILLS),
  tone: v.picklist(TONES),
  x: Integer(0, LATTICE_MAX),
  y: Integer(0, LATTICE_MAX),
});
export type FigureLayer = v.InferOutput<typeof FigureLayerSchema>;

/** Every layer is one figure (one element of the item's structure). */
export const LayerSchema = FigureLayerSchema;
export type Layer = FigureLayer;

export const CellSchema = v.strictObject({
  layers: v.pipe(v.array(LayerSchema), v.minLength(1), v.maxLength(MAX_ELEMENTS)),
});
export type Cell = v.InferOutput<typeof CellSchema>;

/**
 * Within one item the tone must be a function of the fill, so a colour
 * difference always comes with a fill difference (WCAG 1.4.1).
 */
export function toneFollowsFill(cells: readonly Cell[]): boolean {
  const toneByFill = new Map<string, string>();
  for (const layer of cells.flatMap((cell) => cell.layers)) {
    const seen = toneByFill.get(layer.fill);
    if (seen === undefined) {
      toneByFill.set(layer.fill, layer.tone);
    } else if (seen !== layer.tone) {
      return false;
    }
  }
  return true;
}

const Code = Integer(0, 2);

/**
 * How each attribute of one element changes over the matrix, following the
 * MaRs-IB structure codes: 0 constant, 1 along one axis, 2 along both.
 */
export const ElementCodesSchema = v.strictObject({
  color: Code,
  shape: Code,
  posTri: Code,
  posRow: Code,
  posCol: Code,
  size: Code,
});
export type ElementCodes = v.InferOutput<typeof ElementCodesSchema>;
export type Attribute = keyof ElementCodes;

export const StructureSchema = v.strictObject({
  elements: v.pipe(v.array(ElementCodesSchema), v.minLength(1), v.maxLength(MAX_ELEMENTS)),
});
export type Structure = v.InferOutput<typeof StructureSchema>;

export const ItemSourceSchema = v.strictObject({
  /** Structure (item) number in the dataset. */
  template: Integer(1, 1000),
  distractor: v.picklist(DISTRACTOR_TYPES),
  /** `item_id` of the dataset rows whose parameters were averaged. */
  cloneIds: v.pipe(v.array(Integer(1, 100000)), v.minLength(1)),
});
export type ItemSource = v.InferOutput<typeof ItemSourceSchema>;
export type DistractorType = ItemSource["distractor"];

const matrixEntries = {
  id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
  structure: StructureSchema,
  cells: v.pipe(v.array(CellSchema), v.length(CELL_COUNT)),
  options: v.pipe(v.array(CellSchema), v.length(OPTION_COUNT)),
  answerIndex: Integer(0, OPTION_COUNT - 1),
};

const fillToneCheck = <T extends { cells: Cell[]; options: Cell[] }>() =>
  v.check<T, string>(
    (item) => toneFollowsFill([...item.cells, ...item.options]),
    "tone must be determined by fill within an item",
  );

/** Every cell and option draws one layer per element of the structure. */
export function layersMatchStructure(item: { structure: Structure; cells: readonly Cell[]; options: readonly Cell[] }): boolean {
  const count = item.structure.elements.length;
  return [...item.cells, ...item.options].every((cell) => cell.layers.length === count);
}

const layerCountCheck = <T extends { structure: Structure; cells: Cell[]; options: Cell[] }>() =>
  v.check<T, string>(layersMatchStructure, "every cell must have one layer per structure element");

const ItemObjectSchema = v.strictObject({
  ...matrixEntries,
  source: ItemSourceSchema,
  a: v.pipe(v.number(), v.finite(), v.gtValue(0)),
  b: v.pipe(v.number(), v.finite(), v.minValue(-4), v.maxValue(4)),
  c: v.pipe(v.number(), v.finite(), v.minValue(0), v.ltValue(1)),
  provisional: v.literal(true),
});
export const ItemSchema = v.pipe(
  ItemObjectSchema,
  fillToneCheck<v.InferOutput<typeof ItemObjectSchema>>(),
  layerCountCheck<v.InferOutput<typeof ItemObjectSchema>>(),
);
export type Item = v.InferOutput<typeof ItemSchema>;

/** Practice items are not scored, so they carry no parameters. */
const PracticeObjectSchema = v.strictObject({
  ...matrixEntries,
  explainKey: v.pipe(v.string(), v.regex(/^practice\.explain\.p\d+$/)),
});
export const PracticeItemSchema = v.pipe(
  PracticeObjectSchema,
  fillToneCheck<v.InferOutput<typeof PracticeObjectSchema>>(),
  layerCountCheck<v.InferOutput<typeof PracticeObjectSchema>>(),
);
export type PracticeItem = v.InferOutput<typeof PracticeItemSchema>;

const uniqueIds = <T extends { id: string }>() =>
  v.check<T[], string>(
    (list) => new Set(list.map((i) => i.id)).size === list.length,
    "item ids must be unique",
  );

/** Where the item parameters come from, with the dataset's licence text. */
export const ParameterSourceSchema = v.strictObject({
  dataset: v.pipe(v.string(), v.regex(/^ds-\d{3}$/)),
  doi: v.pipe(v.string(), v.regex(/^10\.\d{4,9}\/\S+$/)),
  model: v.literal("3PL"),
  applied: v.literal("approximate"),
  license: v.pipe(v.string(), v.minLength(1)),
});
export type ParameterSource = v.InferOutput<typeof ParameterSourceSchema>;

/** Each (template, distractor) pair appears at most once in the bank. */
export function uniqueTemplatePairs(list: readonly { source: Pick<ItemSource, "template" | "distractor"> }[]): boolean {
  return new Set(list.map((i) => `${i.source.template}:${i.source.distractor}`)).size === list.length;
}

export const ItemsFileSchema = v.strictObject({
  ...Versioned,
  parameterSource: ParameterSourceSchema,
  items: v.pipe(
    v.array(ItemSchema),
    v.minLength(1),
    uniqueIds<Item>(),
    v.check<Item[], string>(uniqueTemplatePairs, "each (template, distractor) pair must be unique"),
  ),
});
export type ItemsFile = v.InferOutput<typeof ItemsFileSchema>;

export const PracticeFileSchema = v.strictObject({
  ...Versioned,
  items: v.pipe(v.array(PracticeItemSchema), v.minLength(1), uniqueIds<PracticeItem>()),
});
export type PracticeFile = v.InferOutput<typeof PracticeFileSchema>;

// Model constants

export const ModelSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    quadrature: v.strictObject({
      min: v.pipe(v.number(), v.finite()),
      max: v.pipe(v.number(), v.finite()),
      points: Integer(3, 1001),
    }),
    cat: v.strictObject({
      /**
       * Items of the short version, which ends after the first `shortItems`
       * items of the same adaptive selection. It must be below the bank's
       * structure count (the standard version's length).
       */
      shortItems: Integer(1, 1000),
      /** Number of top-ranked candidates the randomesque draw chooses among. */
      topK: Integer(1, 1000),
    }),
    timing: v.pipe(
      v.strictObject({
        itemSeconds: Integer(1, 3600),
        warningSeconds: Integer(1, 3600),
      }),
      v.check((t) => t.warningSeconds < t.itemSeconds, "warningSeconds must be below itemSeconds"),
    ),
    /**
     * Administration conditions (docs/design/administration-conditions.md).
     * `count` of `of` items is a share of the form: the threshold for n items
     * is ceil(n·count/of).
     */
    conditions: v.strictObject({
      /** Answers (not timeouts) given in under `seconds`. */
      rapid: v.pipe(
        v.strictObject({ seconds: Integer(1, 3600), count: Integer(1, 1000), of: Integer(1, 1000) }),
        v.check((r) => r.count <= r.of, "conditions.rapid.count must not exceed of"),
      ),
      /** Timed-out items. */
      unanswered: v.pipe(
        v.strictObject({ count: Integer(1, 1000), of: Integer(1, 1000) }),
        v.check((u) => u.count <= u.of, "conditions.unanswered.count must not exceed of"),
      ),
      /** Bound on the chance of a run of one display position under uniform positions. */
      samePosition: v.strictObject({
        maxFalseFlag: v.pipe(v.number(), v.finite(), v.gtValue(0), v.ltValue(1)),
      }),
    }),
  }),
  v.check((m) => m.quadrature.min < m.quadrature.max, "quadrature.min must be below max"),
  v.check(
    (m) => m.conditions.rapid.seconds < m.timing.itemSeconds,
    "conditions.rapid.seconds must be below timing.itemSeconds",
  ),
);
export type Model = v.InferOutput<typeof ModelSchema>;

// Scale

const Finite = v.pipe(v.number(), v.finite());
const Positive = v.pipe(v.number(), v.finite(), v.gtValue(0));
const NonNegative = v.pipe(v.number(), v.finite(), v.minValue(0));
const Age = Integer(0, 130);
const Count = Integer(0, 100_000_000);
const Year = Integer(1900, 2100);
const DatasetId = v.pipe(v.string(), v.regex(/^ds-\d{3}$/));

/**
 * A reference group on the θ scale: its mean and SD, the standard error of the
 * mean, the standard error of ln(SD), and the correlation of those two errors.
 */
const normGroupEntries = {
  mean: Finite,
  sd: Positive,
  meanSe: NonNegative,
  sdRelSe: NonNegative,
  corr: v.pipe(v.number(), v.finite(), v.minValue(-1), v.maxValue(1)),
};
export const NormGroupSchema = v.strictObject(normGroupEntries);
export type NormGroup = v.InferOutput<typeof NormGroupSchema>;

export const AgeGroupSchema = v.pipe(
  v.strictObject({
    id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
    ageMin: Age,
    ageMax: Age,
    ...normGroupEntries,
  }),
  v.check((g) => g.ageMin <= g.ageMax, "ageMin must not exceed ageMax"),
);
export type AgeGroup = v.InferOutput<typeof AgeGroupSchema>;

const ScoreDefinitionSchema = v.strictObject({ mean: Finite, sd: Positive });

const BridgeSummarySchema = v.strictObject({ mean: Finite, domainSd: NonNegative, se: NonNegative });

const CalibrationChainSchema = v.pipe(
  v.strictObject({
    dataset: DatasetId,
    recruited: Count,
    excluded: Count,
    n: Count,
    marginalMean: Finite,
    marginalSd: Positive,
  }),
  v.check((c) => c.recruited - c.excluded === c.n, "n must equal recruited minus excluded"),
);

const UsChainSchema = v.pipe(
  v.strictObject({
    dataset: DatasetId,
    year: Year,
    ageMin: Age,
    ageMax: Age,
    ...normGroupEntries,
  }),
  v.check((u) => u.ageMin < u.ageMax, "ageMin must be below ageMax"),
);

const BridgeChainSchema = v.strictObject({
  dataset: DatasetId,
  year: Year,
  domains: v.pipe(
    v.array(v.strictObject({ id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)), gap: Finite, sdRatio: Positive })),
    v.minLength(1),
    v.check((list) => new Set(list.map((d) => d.id)).size === list.length, "domain ids must be unique"),
  ),
  gap: BridgeSummarySchema,
  sdRatio: v.strictObject({ mean: Positive, domainSd: NonNegative, se: NonNegative }),
});

/**
 * Age bands must be listed from youngest to oldest, follow each other without
 * gaps or overlaps, and together span exactly the population's age range.
 */
export function ageBandsCoverPopulation(
  population: { ageMin: number; ageMax: number },
  bands: readonly { ageMin: number; ageMax: number }[],
): boolean {
  if (bands.length === 0) return false;
  if (bands[0]?.ageMin !== population.ageMin) return false;
  if (bands[bands.length - 1]?.ageMax !== population.ageMax) return false;
  return bands.every((band, i) => i === 0 || band.ageMin === (bands[i - 1]?.ageMax ?? NaN) + 1);
}

/** Reference populations a scale may carry. Each id is its country code in lower case. */
export const REFERENCE_IDS = ["jp", "us"] as const;
export type ReferenceId = (typeof REFERENCE_IDS)[number];
const REFERENCE_COUNTRIES = ["JP", "US"] as const;

/**
 * Slack for numbers written with 4 decimals. It covers rounding only: a US
 * `meanSe` built with an allowance that differs from the stored one by more
 * than about 0.0003 θ is rejected; a smaller difference cannot be detected.
 */
export const ROUNDING_TOLERANCE = 2e-4;
/** Allowances are written as given, so their sums must hold up to float noise. */
const ALLOWANCE_TOLERANCE = 1e-9;

/**
 * One reference population. `allowance` (δ, θ units) is the unvalidated
 * margin already contained in every group's `meanSe` (as δ² on the variance
 * of the mean), so no group may have a smaller `meanSe`. `ageGroups` may be
 * empty; when present they must span the population.
 */
export const NormReferenceSchema = v.pipe(
  v.strictObject({
    id: v.picklist(REFERENCE_IDS),
    population: v.pipe(
      v.strictObject({ country: v.picklist(REFERENCE_COUNTRIES), ageMin: Age, ageMax: Age }),
      v.check((p) => p.ageMin < p.ageMax, "ageMin must be below ageMax"),
    ),
    allowance: NonNegative,
    overall: NormGroupSchema,
    ageGroups: v.pipe(
      v.array(AgeGroupSchema),
      v.check((list) => new Set(list.map((g) => g.id)).size === list.length, "age group ids must be unique"),
    ),
  }),
  v.check((r) => r.population.country === r.id.toUpperCase(), "population.country must match the reference id"),
  v.check(
    (r) => r.ageGroups.length === 0 || ageBandsCoverPopulation(r.population, r.ageGroups),
    "age groups must be ordered, contiguous and span the population",
  ),
  v.check(
    (r) => [r.overall, ...r.ageGroups].every((g) => g.meanSe >= r.allowance - ROUNDING_TOLERANCE),
    "every group's meanSe must contain the allowance",
  ),
);
export type NormReference = v.InferOutput<typeof NormReferenceSchema>;

const ReferenceIdSchema = v.picklist(REFERENCE_IDS);

type NormsShape = {
  references: NormReference[];
  defaultReference: { ja: ReferenceId; en: ReferenceId };
  chain: {
    us: v.InferOutput<typeof UsChainSchema>;
    allowances: { selection: number; transfer: number };
  };
};

const findReference = (n: NormsShape, id: ReferenceId) => n.references.find((r) => r.id === id);

/** The stored allowances are their parts: US = selection, JP = selection + transfer. */
function allowancesTie(n: NormsShape): boolean {
  const { selection, transfer } = n.chain.allowances;
  const us = findReference(n, "us");
  const jp = findReference(n, "jp");
  if (us && Math.abs(us.allowance - selection) > ALLOWANCE_TOLERANCE) return false;
  if (jp && Math.abs(jp.allowance - (selection + transfer)) > ALLOWANCE_TOLERANCE) return false;
  return true;
}

/**
 * The US reference is `chain.us` with its allowance added as δ² to the
 * variance of the mean; the covariance of the two errors is unchanged.
 */
function usReferenceTies(n: NormsShape): boolean {
  const us = findReference(n, "us");
  if (!us) return true;
  const raw = n.chain.us;
  const g = us.overall;
  if (us.population.ageMin !== raw.ageMin || us.population.ageMax !== raw.ageMax) return false;
  if (g.mean !== raw.mean || g.sd !== raw.sd || g.sdRelSe !== raw.sdRelSe) return false;
  const meanSe = Math.sqrt(raw.meanSe * raw.meanSe + us.allowance * us.allowance);
  if (Math.abs(g.meanSe - meanSe) > ROUNDING_TOLERANCE) return false;
  return Math.abs(g.corr * g.meanSe - raw.corr * raw.meanSe) <= ROUNDING_TOLERANCE;
}

/**
 * Estimated reference values relative to one or more adult populations. All
 * means and SDs are in θ units; `scores` turns z into the displayed scores.
 * `defaultReference` names the reference shown first for each display
 * language. `chain.us` is the US step of the chain without any allowance.
 */
export const NormsSchema = v.pipe(
  v.strictObject({
    status: v.literal("estimated"),
    scores: v.strictObject({ iq: ScoreDefinitionSchema, deviation: ScoreDefinitionSchema }),
    display: v.pipe(
      v.strictObject({ zMin: Finite, zMax: Finite }),
      v.check((d) => d.zMin < d.zMax, "zMin must be below zMax"),
    ),
    references: v.pipe(
      v.array(NormReferenceSchema),
      v.minLength(1),
      v.check((list) => new Set(list.map((r) => r.id)).size === list.length, "reference ids must be unique"),
    ),
    defaultReference: v.strictObject({ ja: ReferenceIdSchema, en: ReferenceIdSchema }),
    chain: v.strictObject({
      calibration: CalibrationChainSchema,
      us: UsChainSchema,
      bridge: BridgeChainSchema,
      allowances: v.strictObject({ selection: NonNegative, transfer: NonNegative }),
    }),
    attribution: v.pipe(v.string(), v.minLength(1)),
  }),
  v.check(
    (n) => Object.values(n.defaultReference).every((id) => findReference(n, id) !== undefined),
    "every default reference must exist",
  ),
  v.check((n) => allowancesTie(n), "reference allowances must match chain.allowances"),
  v.check((n) => usReferenceTies(n), "the US reference must follow chain.us and its allowance"),
);
export type Norms = v.InferOutput<typeof NormsSchema>;

/**
 * θ is reported on its own scale; `normed` stays false because nothing is
 * standardised. `norms` holds estimated reference values, or null when none
 * are shipped.
 */
export const ScaleSchema = v.strictObject({
  ...Versioned,
  type: v.literal("theta"),
  normed: v.literal(false),
  norms: v.nullable(NormsSchema),
});
export type Scale = v.InferOutput<typeof ScaleSchema>;

// Correction of the EAP per form

/** Hashes in the correction file: 16 lower-case hex digits. */
export const CORRECTION_HASH_PATTERN = /^[0-9a-f]{16}$/;

const CorrectionHash = v.pipe(v.string(), v.regex(CORRECTION_HASH_PATTERN));
const PositiveInteger = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(Number.MAX_SAFE_INTEGER));

const nonDecreasing = (list: readonly number[]) => list.every((x, i) => i === 0 || (list[i - 1] ?? x) <= x);

/** A curve over the true-θ nodes: never falling, and rising overall. */
const CorrectionCurve = v.pipe(
  v.array(Finite),
  v.check((list: number[]) => nonDecreasing(list), "a curve must be non-decreasing"),
  v.check((list) => (list[0] ?? 0) < (list[list.length - 1] ?? 0), "a curve's first value must be below its last"),
);

/**
 * The simulated distribution of the EAP at each true-θ node for one form:
 * its mean and its lower and upper `tail` quantiles. `items` is the form's
 * item count.
 */
export const CorrectionFormSchema = v.pipe(
  v.strictObject({
    items: PositiveInteger,
    mean: CorrectionCurve,
    lower: CorrectionCurve,
    upper: CorrectionCurve,
  }),
  v.check(
    (f) => f.mean.length === f.lower.length && f.mean.length === f.upper.length,
    "the three curves must have the same length",
  ),
  v.check(
    (f) => f.mean.every((m, k) => (f.lower[k] ?? NaN) <= m && m <= (f.upper[k] ?? NaN)),
    "lower ≤ mean ≤ upper must hold at every node",
  ),
);
export type CorrectionForm = v.InferOutput<typeof CorrectionFormSchema>;

/**
 * Per-form tables for correcting the EAP's pull towards the prior mean,
 * generated by `tools/correction/`. `inputsHash` ties the tables to the items
 * and model they were simulated with; `tablesHash` to their own content.
 */
export const CorrectionFileSchema = v.pipe(
  v.strictObject({
    ...Versioned,
    method: v.strictObject({
      seed: Integer(0, 4294967295),
      replications: PositiveInteger,
      tail: v.pipe(v.number(), v.finite(), v.gtValue(0), v.ltValue(0.5)),
      inputsHash: CorrectionHash,
      tablesHash: CorrectionHash,
    }),
    theta: v.pipe(
      v.array(Finite),
      v.minLength(2),
      v.check((list) => list.every((x, i) => i === 0 || (list[i - 1] ?? x) < x), "theta must be strictly increasing"),
    ),
    forms: v.strictObject({ standard: CorrectionFormSchema, short: CorrectionFormSchema }),
  }),
  v.check(
    (c) => Object.values(c.forms).every((f) => f.mean.length === c.theta.length),
    "every curve must have one value per theta node",
  ),
);
export type CorrectionFile = v.InferOutput<typeof CorrectionFileSchema>;

export const DATA_FILE_SCHEMAS = {
  items: ItemsFileSchema,
  practice: PracticeFileSchema,
  model: ModelSchema,
  scale: ScaleSchema,
  correction: CorrectionFileSchema,
} as const;

/** The matrix test's files, validated and checked against one another (`loadAllData`). */
export interface LoadedData {
  manifest: Manifest;
  items: ItemsFile;
  practice: PracticeFile;
  model: Model;
  scale: Scale;
  correction: CorrectionFile;
}
