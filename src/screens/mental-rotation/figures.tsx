import { useMemo } from "react";
import { drawFigure, type Cube, type Shade } from "../../core/mental-rotation/projection.ts";
import styles from "./mental-rotation.module.css";

/** The class of each face axis: one `--item-*` token each, the same in both colour schemes. */
const SHADE_CLASS: Readonly<Record<Shade, string | undefined>> = {
  x: styles.faceX,
  y: styles.faceY,
  z: styles.faceZ,
};

/**
 * The half-width of a square view that holds the figure at every angle: the
 * farthest cube corner from the centre of the cubes. A turn about the vertical
 * axis and the orthographic projection never move a point farther than that,
 * so every view of one figure (turned, mirrored) has the same scale.
 */
function radiusOf(cubes: readonly Cube[]): number {
  const n = cubes.length;
  const m = [0, 1, 2].map((k) => cubes.reduce((s, c) => s + (c[k] as number), 0) / n) as [number, number, number];
  let r = 0;
  for (const c of cubes) {
    const d = Math.hypot(Math.abs(c[0] - m[0]) + 0.5, Math.abs(c[1] - m[1]) + 0.5, Math.abs(c[2] - m[2]) + 0.5);
    r = Math.max(r, d);
  }
  return Math.ceil(r * 100) / 100 + 0.1;
}

export type CubeFigureProps = {
  readonly cubes: readonly (readonly number[])[];
  /** The angle about the vertical axis, in degrees. */
  readonly angle: number;
  /** True for the mirror image. */
  readonly mirrored: boolean;
  /** The accessible name; without one the drawing is hidden from assistive technology. */
  readonly label?: string;
};

/**
 * A figure of joined cubes drawn with SVG `polygon` attributes only (no
 * `style`): faces painted far to near, each shaded by its axis with an
 * `--item-*` token, edges in ink.
 */
export function CubeFigure({ cubes, angle, mirrored, label }: CubeFigureProps) {
  const polygons = useMemo(() => drawFigure(cubes as unknown as readonly Cube[], angle, mirrored), [cubes, angle, mirrored]);
  const r = useMemo(() => radiusOf(cubes as unknown as readonly Cube[]), [cubes]);
  const view = `${-r} ${-r} ${2 * r} ${2 * r}`;
  const a11y = label === undefined ? { "aria-hidden": true as const } : { role: "img", "aria-label": label };
  return (
    <svg className={styles.figure} viewBox={view} data-figure data-angle={angle} data-mirrored={mirrored} {...a11y}>
      <rect className={styles.paper} x={-r} y={-r} width={2 * r} height={2 * r} />
      {polygons.map((p, i) => (
        <polygon key={i} className={SHADE_CLASS[p.shade]} points={p.points} strokeWidth={0.04} strokeLinejoin="round" />
      ))}
    </svg>
  );
}
