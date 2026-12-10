import { LATTICE } from "../../core/symbol-coding/glyphs.ts";
import styles from "./symbol-coding.module.css";

/** The margin around the lattice, in lattice units, so the round line ends stay inside the paper. */
const MARGIN = 0.5;
const SIZE = LATTICE - 1 + 2 * MARGIN;
const VIEW = `${-MARGIN} ${-MARGIN} ${SIZE} ${SIZE}`;

export type GlyphProps = {
  readonly segments: readonly (readonly number[])[];
  /** The accessible name; without one the drawing is hidden from assistive technology. */
  readonly label?: string;
};

/**
 * One symbol drawn with SVG `line` attributes only (no `style`): its lattice
 * segments in `--item-ink` on `--item-paper`, the same in both colour schemes.
 */
export function Glyph({ segments, label }: GlyphProps) {
  const a11y = label === undefined ? { "aria-hidden": true as const } : { role: "img", "aria-label": label };
  return (
    <svg className={styles.glyph} viewBox={VIEW} data-glyph {...a11y}>
      <rect className={styles.paper} x={-MARGIN} y={-MARGIN} width={SIZE} height={SIZE} />
      {segments.map(([x1, y1, x2, y2], i) => (
        <line key={i} className={styles.stroke} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={0.2} strokeLinecap="round" />
      ))}
    </svg>
  );
}
