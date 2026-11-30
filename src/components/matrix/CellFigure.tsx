import { useId } from "react";
import type { Cell } from "../../core/data/schemas.ts";
import styles from "./matrix.module.css";
import { CELL_SIZE, hatchIds, HatchDefs, renderLayer } from "./shapes.tsx";

/** React ids may contain characters that are awkward inside `url(#…)`. */
function safeId(id: string): string {
  return `cf${id.replace(/[^A-Za-z0-9_-]/g, "")}`;
}

export type CellFigureProps = {
  readonly cell: Cell;
};

/**
 * One cell of an item as a decorative SVG. The surrounding figure or option
 * carries the accessible name, so the drawing itself is hidden from
 * assistive technology.
 */
export function CellFigure({ cell }: CellFigureProps) {
  const ids = hatchIds(safeId(useId()));
  return (
    <svg
      className={styles.cellSvg}
      viewBox={`0 0 ${CELL_SIZE} ${CELL_SIZE}`}
      aria-hidden="true"
      focusable="false"
    >
      <HatchDefs ids={ids} />
      <rect width={CELL_SIZE} height={CELL_SIZE} className={styles.paperFill} />
      {cell.layers.map((layer, i) => renderLayer(layer, i, ids))}
    </svg>
  );
}
