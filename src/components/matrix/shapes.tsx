import type { ReactNode } from "react";
import {
  isFigureLayer,
  TONES,
  type FigureLayer,
  type Layer,
  type SegmentLayer,
} from "../../core/data/schemas.ts";
import styles from "./matrix.module.css";

/**
 * Item figures are drawn in a 100×100 cell. All geometry is computed here
 * from the layer data only, so the same cell always gives the same markup.
 * Colours come from the `--item-*` tokens through CSS classes.
 */
export const CELL_SIZE = 100;

type Tone = FigureLayer["tone"];
type Shape = FigureLayer["shape"];

const STROKE_WIDTH = 3;
const SEGMENT_STROKE_WIDTH = 4;

/** Radius of a single figure for each size. */
const RADIUS: Record<FigureLayer["size"], number> = { s: 13, m: 19, l: 25 };

/** Several copies are drawn smaller and spread around the anchor. */
const MULTI_SCALE = 0.55;
const MULTI_SPREAD = 0.6;

/** Offsets for 1 to 4 copies, in units of the spread distance. */
const ARRANGEMENT: Readonly<Record<number, ReadonlyArray<readonly [number, number]>>> = {
  1: [[0, 0]],
  2: [
    [-1, 0],
    [1, 0],
  ],
  3: [
    [0, -1],
    [-1, 0.8],
    [1, 0.8],
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
};

/** Slot centres on a 3×3 grid inside the cell; slot 4 is the centre. */
function slotCentre(slot: number): [number, number] {
  const step = CELL_SIZE / 4;
  return [step * (1 + (slot % 3)), step * (1 + Math.floor(slot / 3))];
}

/** Rounds so that markup does not depend on floating-point noise. */
function n(value: number): number {
  return Math.round(value * 100) / 100 + 0;
}

function points(list: ReadonlyArray<readonly [number, number]>, r: number): string {
  return list.map(([x, y]) => `${n(x * r)},${n(y * r)}`).join(" ");
}

const TRIANGLE = [
  [0, -1],
  [0.866, 0.5],
  [-0.866, 0.5],
] as const;

const CROSS_ARM = 0.3;
const CROSS = [
  [-CROSS_ARM, -1],
  [CROSS_ARM, -1],
  [CROSS_ARM, -CROSS_ARM],
  [1, -CROSS_ARM],
  [1, CROSS_ARM],
  [CROSS_ARM, CROSS_ARM],
  [CROSS_ARM, 1],
  [-CROSS_ARM, 1],
  [-CROSS_ARM, CROSS_ARM],
  [-1, CROSS_ARM],
  [-1, -CROSS_ARM],
  [-CROSS_ARM, -CROSS_ARM],
] as const;

/** Points up at rotation 0. */
const ARROW = [
  [0, -1],
  [0.7, -0.1],
  [0.25, -0.1],
  [0.25, 1],
  [-0.25, 1],
  [-0.25, -0.1],
  [-0.7, -0.1],
] as const;

const SQUARE_HALF = 0.85;

/** One shape centred on the origin. */
function shapeElement(shape: Shape, r: number, paint: ShapePaint): ReactNode {
  switch (shape) {
    case "circle":
      return <circle r={n(r)} {...paint} />;
    case "square":
      return (
        <rect
          x={n(-r * SQUARE_HALF)}
          y={n(-r * SQUARE_HALF)}
          width={n(2 * r * SQUARE_HALF)}
          height={n(2 * r * SQUARE_HALF)}
          {...paint}
        />
      );
    case "triangle":
      return <polygon points={points(TRIANGLE, r)} {...paint} />;
    case "cross":
      return <polygon points={points(CROSS, r)} {...paint} />;
    case "arrow":
      return <polygon points={points(ARROW, r)} {...paint} />;
  }
}

type ShapePaint = {
  className: string | undefined;
  fill?: string;
  strokeWidth: number;
  strokeLinejoin: "round";
};

/** Pattern ids for the hatch fill, one per tone. */
export type HatchIds = Readonly<Record<Tone, string>>;

export function hatchIds(prefix: string): HatchIds {
  return {
    ink: `${prefix}-hatch-ink`,
    accent: `${prefix}-hatch-accent`,
    warm: `${prefix}-hatch-warm`,
  };
}

const STROKE_CLASS: Record<Tone, string | undefined> = {
  ink: styles.strokeInk,
  accent: styles.strokeAccent,
  warm: styles.strokeWarm,
};

const SOLID_CLASS: Record<Tone, string | undefined> = {
  ink: styles.solidInk,
  accent: styles.solidAccent,
  warm: styles.solidWarm,
};

function classes(...names: Array<string | undefined>): string | undefined {
  const list = names.filter((name): name is string => Boolean(name));
  return list.length > 0 ? list.join(" ") : undefined;
}

function paintFor(layer: FigureLayer, hatch: HatchIds): ShapePaint {
  const base = { strokeWidth: STROKE_WIDTH, strokeLinejoin: "round" as const };
  switch (layer.fill) {
    case "outline":
      return { ...base, className: classes(styles.paperFill, STROKE_CLASS[layer.tone]) };
    case "hatch":
      return {
        ...base,
        className: STROKE_CLASS[layer.tone],
        fill: `url(#${hatch[layer.tone]})`,
      };
    case "solid":
      return { ...base, className: classes(SOLID_CLASS[layer.tone], STROKE_CLASS[layer.tone]) };
  }
}

const HATCH_SPACING = 6;

/** Diagonal hatch patterns for every tone. Place once inside each `<svg>`. */
export function HatchDefs({ ids }: { readonly ids: HatchIds }) {
  return (
    <defs>
      {TONES.map((tone) => (
        <pattern
          key={tone}
          id={ids[tone]}
          width={HATCH_SPACING}
          height={HATCH_SPACING}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={HATCH_SPACING} height={HATCH_SPACING} className={styles.paperFill} />
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={HATCH_SPACING}
            strokeWidth={2}
            className={STROKE_CLASS[tone]}
          />
        </pattern>
      ))}
    </defs>
  );
}

/**
 * Eight line segments on a fixed frame: 0 top, 1 right, 2 bottom, 3 left,
 * 4 and 5 the diagonals, 6 the vertical and 7 the horizontal midline.
 */
const FRAME_MIN = 20;
const FRAME_MAX = 80;
const FRAME_MID = 50;
export const SEGMENT_LINES: ReadonlyArray<readonly [number, number, number, number]> = [
  [FRAME_MIN, FRAME_MIN, FRAME_MAX, FRAME_MIN],
  [FRAME_MAX, FRAME_MIN, FRAME_MAX, FRAME_MAX],
  [FRAME_MIN, FRAME_MAX, FRAME_MAX, FRAME_MAX],
  [FRAME_MIN, FRAME_MIN, FRAME_MIN, FRAME_MAX],
  [FRAME_MIN, FRAME_MIN, FRAME_MAX, FRAME_MAX],
  [FRAME_MAX, FRAME_MIN, FRAME_MIN, FRAME_MAX],
  [FRAME_MID, FRAME_MIN, FRAME_MID, FRAME_MAX],
  [FRAME_MIN, FRAME_MID, FRAME_MAX, FRAME_MID],
];

function renderSegments(layer: SegmentLayer, key: string | number): ReactNode {
  return (
    <g key={key} className={styles.strokeInk} strokeWidth={SEGMENT_STROKE_WIDTH} strokeLinecap="round">
      {layer.segments.map((index) => {
        const line = SEGMENT_LINES[index];
        if (!line) return null;
        const [x1, y1, x2, y2] = line;
        return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
    </g>
  );
}

function renderFigure(layer: FigureLayer, key: string | number, hatch: HatchIds): ReactNode {
  const [cx, cy] = slotCentre(layer.slot);
  const single = layer.count === 1;
  const r = RADIUS[layer.size] * (single ? 1 : MULTI_SCALE);
  const spread = RADIUS[layer.size] * MULTI_SPREAD;
  const paint = paintFor(layer, hatch);
  return (
    <g key={key}>
      {(ARRANGEMENT[layer.count] ?? []).map(([dx, dy], i) => (
        <g
          key={i}
          transform={`translate(${n(cx + dx * spread)} ${n(cy + dy * spread)}) rotate(${layer.rotation})`}
        >
          {shapeElement(layer.shape, r, paint)}
        </g>
      ))}
    </g>
  );
}

/** Draws one layer of a cell. `hatch` names the patterns from `HatchDefs`. */
export function renderLayer(layer: Layer, key: string | number, hatch: HatchIds): ReactNode {
  return isFigureLayer(layer) ? renderFigure(layer, key, hatch) : renderSegments(layer, key);
}
