import type { ReactNode } from "react";
import { TONES, type FigureLayer, type Layer } from "../../core/data/schemas.ts";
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

/** Radius of a figure for each size. `xs` fits the 4×4 grid of multi-element items. */
const RADIUS: Record<FigureLayer["size"], number> = { xs: 10, s: 13, m: 19, l: 25 };

/** Lattice step: coordinates 0..6 put centres at 12.5, 25, …, 87.5. */
const LATTICE_STEP = CELL_SIZE / 8;

function latticeCentre(n: number): number {
  return LATTICE_STEP * (1 + n);
}

/** Centre of a figure and the radius it covers, stroke included. */
export interface FigureBounds {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

export function figureBounds(layer: FigureLayer): FigureBounds {
  return {
    cx: latticeCentre(layer.x),
    cy: latticeCentre(layer.y),
    r: RADIUS[layer.size] + STROKE_WIDTH / 2,
  };
}

/**
 * Width of the narrowest part of a figure's interior (cross arm, arrow shaft,
 * triangle's inscribed circle), with the outline taken off both sides.
 */
export function narrowestInside(layer: FigureLayer): number {
  const r = RADIUS[layer.size];
  const widths: Record<Shape, number> = {
    circle: 2 * r,
    square: 2 * r * SQUARE_HALF,
    triangle: r, // diameter of the inscribed circle (inradius r / 2)
    cross: 2 * r * CROSS_ARM,
    arrow: 2 * r * ARROW_SHAFT,
  };
  return widths[layer.shape] - STROKE_WIDTH;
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

const CROSS_ARM = 0.4;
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

const ARROW_SHAFT = 0.35;

/** Points up. */
const ARROW = [
  [0, -1],
  [0.7, -0.1],
  [ARROW_SHAFT, -0.1],
  [ARROW_SHAFT, 1],
  [-ARROW_SHAFT, 1],
  [-ARROW_SHAFT, -0.1],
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

export const HATCH_SPACING = 4;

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

function renderFigure(layer: FigureLayer, key: string | number, hatch: HatchIds): ReactNode {
  const { cx, cy } = figureBounds(layer);
  return (
    <g key={key} transform={`translate(${n(cx)} ${n(cy)})`}>
      {shapeElement(layer.shape, RADIUS[layer.size], paintFor(layer, hatch))}
    </g>
  );
}

/** Draws one layer (one figure) of a cell. `hatch` names the patterns from `HatchDefs`. */
export function renderLayer(layer: Layer, key: string | number, hatch: HatchIds): ReactNode {
  return renderFigure(layer, key, hatch);
}
