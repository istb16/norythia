import * as v from "valibot";

/** Version of the JSON layout. Every data file carries it. */
export const SCHEMA_VERSION = 1;

/** File names listed in the manifest must match this before they are fetched. */
export const FILE_NAME_PATTERN = /^[a-z0-9.-]+\.json$/;

export const SHAPES = ["circle", "square", "triangle", "cross", "arrow"] as const;
export const SIZES = ["s", "m", "l"] as const;
export const FILLS = ["outline", "hatch", "solid"] as const;
export const TONES = ["ink", "accent", "warm"] as const;
export const RULES = [
  "progression-count",
  "progression-rotation",
  "progression-size",
  "distribution-shape",
  "distribution-fill",
  "overlay-xor",
  "overlay-and",
  "overlay-or",
] as const;

/** Number of line segments an overlay layer can draw (indices 0..SEGMENT_COUNT-1). */
export const SEGMENT_COUNT = 8;
export const CELL_COUNT = 8;
export const OPTION_COUNT = 8;

const Versioned = {
  schemaVersion: v.literal(SCHEMA_VERSION),
  dataVersion: v.pipe(v.string(), v.minLength(1)),
};

const FileName = v.pipe(v.string(), v.regex(FILE_NAME_PATTERN));

const Integer = (min: number, max: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));

const Localized = v.strictObject({
  ja: v.pipe(v.string(), v.minLength(1)),
  en: v.pipe(v.string(), v.minLength(1)),
});

// Manifest

export const ManifestSchema = v.strictObject({
  ...Versioned,
  provisional: v.literal(true),
  files: v.strictObject({
    items: FileName,
    practice: FileName,
    model: FileName,
    scale: FileName,
    resultTexts: FileName,
  }),
});
export type Manifest = v.InferOutput<typeof ManifestSchema>;
export type DataFileKey = keyof Manifest["files"];

// Items

export const FigureLayerSchema = v.strictObject({
  shape: v.picklist(SHAPES),
  count: Integer(1, 4),
  rotation: v.pipe(
    Integer(0, 315),
    v.check((r) => r % 45 === 0, "rotation must be a multiple of 45"),
  ),
  size: v.picklist(SIZES),
  fill: v.picklist(FILLS),
  tone: v.picklist(TONES),
  slot: Integer(0, 8),
});
export type FigureLayer = v.InferOutput<typeof FigureLayerSchema>;

export const SegmentLayerSchema = v.strictObject({
  segments: v.pipe(
    v.array(Integer(0, SEGMENT_COUNT - 1)),
    v.minLength(1),
    v.check(
      (s) => s.every((n, i) => i === 0 || (s[i - 1] ?? -1) < n),
      "segments must be sorted and unique",
    ),
  ),
});
export type SegmentLayer = v.InferOutput<typeof SegmentLayerSchema>;

export const LayerSchema = v.union([FigureLayerSchema, SegmentLayerSchema]);
export type Layer = v.InferOutput<typeof LayerSchema>;

export const CellSchema = v.strictObject({
  layers: v.pipe(v.array(LayerSchema), v.minLength(1)),
});
export type Cell = v.InferOutput<typeof CellSchema>;

export function isFigureLayer(layer: Layer): layer is FigureLayer {
  return "shape" in layer;
}

/**
 * Within one item the tone must be a function of the fill, so a colour
 * difference always comes with a fill difference (WCAG 1.4.1).
 */
export function toneFollowsFill(cells: readonly Cell[]): boolean {
  const toneByFill = new Map<string, string>();
  for (const cell of cells) {
    for (const layer of cell.layers) {
      if (!isFigureLayer(layer)) continue;
      const seen = toneByFill.get(layer.fill);
      if (seen === undefined) {
        toneByFill.set(layer.fill, layer.tone);
      } else if (seen !== layer.tone) {
        return false;
      }
    }
  }
  return true;
}

const itemEntries = {
  id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
  rules: v.pipe(v.array(v.picklist(RULES)), v.minLength(1), v.maxLength(3)),
  cells: v.pipe(v.array(CellSchema), v.length(CELL_COUNT)),
  options: v.pipe(v.array(CellSchema), v.length(OPTION_COUNT)),
  answerIndex: Integer(0, OPTION_COUNT - 1),
  a: v.pipe(v.number(), v.finite(), v.gtValue(0)),
  b: v.pipe(v.number(), v.finite(), v.minValue(-2), v.maxValue(2)),
  provisional: v.literal(true),
};

const fillToneCheck = <T extends { cells: Cell[]; options: Cell[] }>() =>
  v.check<T, string>(
    (item) => toneFollowsFill([...item.cells, ...item.options]),
    "tone must be determined by fill within an item",
  );

const ItemObjectSchema = v.strictObject(itemEntries);
export const ItemSchema = v.pipe(
  ItemObjectSchema,
  fillToneCheck<v.InferOutput<typeof ItemObjectSchema>>(),
);
export type Item = v.InferOutput<typeof ItemSchema>;
export type RuleId = Item["rules"][number];

const PracticeObjectSchema = v.strictObject({
  ...itemEntries,
  explainKey: v.pipe(v.string(), v.regex(/^practice\.explain\.p\d+$/)),
});
export const PracticeItemSchema = v.pipe(
  PracticeObjectSchema,
  fillToneCheck<v.InferOutput<typeof PracticeObjectSchema>>(),
);
export type PracticeItem = v.InferOutput<typeof PracticeItemSchema>;

const uniqueIds = <T extends { id: string }>() =>
  v.check<T[], string>(
    (list) => new Set(list.map((i) => i.id)).size === list.length,
    "item ids must be unique",
  );

export const ItemsFileSchema = v.strictObject({
  ...Versioned,
  items: v.pipe(v.array(ItemSchema), v.minLength(1), uniqueIds<Item>()),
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
    selection: v.strictObject({
      topK: Integer(1, 100),
      maxSameRule: Integer(1, 100),
    }),
    stopping: v.pipe(
      v.strictObject({
        minItems: Integer(1, 1000),
        maxItems: Integer(1, 1000),
        seTarget: v.pipe(v.number(), v.finite(), v.gtValue(0)),
      }),
      v.check((s) => s.minItems <= s.maxItems, "minItems must not exceed maxItems"),
    ),
    timing: v.strictObject({
      itemSeconds: Integer(1, 3600),
    }),
  }),
  v.check((m) => m.quadrature.min < m.quadrature.max, "quadrature.min must be below max"),
);
export type Model = v.InferOutput<typeof ModelSchema>;

// Scale

export const BandSchema = v.strictObject({
  band: Integer(1, 5),
  /** Inclusive lower bound; null for the lowest band. */
  min: v.nullable(v.pipe(v.number(), v.finite())),
  /** Exclusive upper bound; null for the highest band. */
  max: v.nullable(v.pipe(v.number(), v.finite())),
});
export type Band = v.InferOutput<typeof BandSchema>;

export const ScaleSchema = v.strictObject({
  ...Versioned,
  type: v.literal("theta"),
  normed: v.literal(false),
  bands: v.pipe(
    v.array(BandSchema),
    v.length(5),
    v.check(
      (bands) =>
        bands.every((b, i) => {
          if (b.band !== i + 1) return false;
          if ((i === 0) !== (b.min === null)) return false;
          if ((i === bands.length - 1) !== (b.max === null)) return false;
          if (b.min !== null && b.max !== null && b.min >= b.max) return false;
          return i === 0 || bands[i - 1]?.max === b.min;
        }),
      "bands must be numbered 1..5 and contiguous",
    ),
  ),
  norms: v.null(),
});
export type Scale = v.InferOutput<typeof ScaleSchema>;

// Result texts

export const ResultTextsSchema = v.strictObject({
  ...Versioned,
  bands: v.pipe(
    v.array(
      v.strictObject({
        band: Integer(1, 5),
        heading: Localized,
        body: Localized,
      }),
    ),
    v.length(5),
    v.check((list) => list.every((t, i) => t.band === i + 1), "bands must be numbered 1..5"),
  ),
});
export type ResultTexts = v.InferOutput<typeof ResultTextsSchema>;

export const DATA_FILE_SCHEMAS = {
  items: ItemsFileSchema,
  practice: PracticeFileSchema,
  model: ModelSchema,
  scale: ScaleSchema,
  resultTexts: ResultTextsSchema,
} as const;
