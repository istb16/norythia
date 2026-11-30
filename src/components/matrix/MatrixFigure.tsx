import type { Cell } from "../../core/data/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { CellFigure } from "./CellFigure.tsx";
import styles from "./matrix.module.css";

export type MatrixFigureProps = {
  /** The eight given cells in row-major order; the bottom-right cell is left empty. */
  readonly cells: readonly Cell[];
  /** Position of the item in the test, used only for the accessible label. */
  readonly current: number;
};

/**
 * The 3×3 matrix. Its label states only the position and the layout: a
 * description of the figures would either give the answer away or
 * misdescribe the item.
 */
export function MatrixFigure({ cells, current }: MatrixFigureProps) {
  const t = useT();
  return (
    <div role="img" aria-label={t("test.matrixLabel", { current })} className={styles.matrix}>
      {cells.map((cell, i) => (
        <div key={i} className={styles.cell}>
          <CellFigure cell={cell} />
        </div>
      ))}
      <div className={`${styles.cell ?? ""} ${styles.empty ?? ""}`} data-empty="true" />
    </div>
  );
}
