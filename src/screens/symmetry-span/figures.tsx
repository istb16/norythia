import { useRef, useState, type KeyboardEvent } from "react";
import type { Pattern } from "../../core/symmetry-span/content.ts";
import { BLANK } from "../../core/symmetry-span/engine.ts";
import { useT } from "../../i18n/index.ts";
import styles from "./symmetry-span.module.css";

/** An `size` × `size` black-and-white pattern drawn with SVG `rect` attributes only. */
export function PatternFigure({ pattern }: { readonly pattern: Pattern }) {
  const t = useT();
  const { size, cells } = pattern;
  return (
    <svg
      className={styles.figure}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={t("sspan.trial.patternLabel", { size })}
      data-pattern
      shapeRendering="crispEdges"
    >
      <rect className={styles.paper} x={0} y={0} width={size} height={size} />
      {cells.map((black, i) =>
        black ? <rect key={i} className={styles.ink} x={i % size} y={Math.floor(i / size)} width={1} height={1} /> : null,
      )}
    </svg>
  );
}

/** The grid with at most one filled cell (`square`, or none during the gap). */
export function SquareGrid({ rows, cols, square }: { readonly rows: number; readonly cols: number; readonly square: number | null }) {
  const t = useT();
  const lines = [];
  for (let r = 1; r < rows; r++) lines.push(<line key={`r${r}`} className={styles.line} x1={0} y1={r} x2={cols} y2={r} strokeWidth={0.04} />);
  for (let c = 1; c < cols; c++) lines.push(<line key={`c${c}`} className={styles.line} x1={c} y1={0} x2={c} y2={rows} strokeWidth={0.04} />);
  return (
    <svg
      className={styles.figure}
      viewBox={`0 0 ${cols} ${rows}`}
      role="img"
      aria-label={t(square === null ? "sspan.trial.gridEmpty" : "sspan.trial.gridSquare", { rows, cols })}
      data-grid
      data-square={square ?? ""}
    >
      <rect className={styles.paper} x={0} y={0} width={cols} height={rows} />
      {square !== null && (
        <rect className={styles.square} x={square % cols} y={Math.floor(square / cols)} width={1} height={1} data-filled />
      )}
      {lines}
      <rect className={styles.line} x={0} y={0} width={cols} height={rows} strokeWidth={0.08} />
    </svg>
  );
}

export type RecallGridProps = {
  readonly rows: number;
  readonly cols: number;
  /** The cells chosen so far, in order (`BLANK` for a skipped position). */
  readonly chosen: readonly number[];
  /** False once every position is filled. */
  readonly canChoose: boolean;
  /** False when a cell may be chosen only once per recall. */
  readonly repeats: boolean;
  /** The id of the instruction shown with the grid. */
  readonly describedBy?: string;
  readonly onChoose: (cell: number) => void;
};

/**
 * The recall grid: one native button per cell in rows, with a visible focus
 * ring. The grid is one tab stop (roving tabindex); arrow keys move the focus
 * within it (Home and End to the row's ends), and Enter or Space chooses the
 * focused cell. A chosen cell shows the positions it was chosen at.
 */
export function RecallGrid({ rows, cols, chosen, canChoose, repeats, describedBy, onChoose }: RecallGridProps) {
  const t = useT();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [focus, setFocus] = useState(0);

  function move(event: KeyboardEvent<HTMLButtonElement>, cell: number) {
    const r = Math.floor(cell / cols);
    const c = cell % cols;
    const target: Record<string, number | undefined> = {
      ArrowUp: r > 0 ? cell - cols : undefined,
      ArrowDown: r < rows - 1 ? cell + cols : undefined,
      ArrowLeft: c > 0 ? cell - 1 : undefined,
      ArrowRight: c < cols - 1 ? cell + 1 : undefined,
      Home: r * cols,
      End: r * cols + cols - 1,
    };
    if (!Object.hasOwn(target, event.key)) return;
    event.preventDefault();
    const next = target[event.key];
    if (next === undefined) return;
    setFocus(next);
    refs.current[next]?.focus();
  }

  return (
    <div className={styles.recall} role="group" aria-label={t("sspan.trial.recall.gridLabel", { rows, cols })} aria-describedby={describedBy} data-recall>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className={styles.row}>
          {Array.from({ length: cols }, (_, c) => {
            const cell = r * cols + c;
            const orders = chosen.flatMap((x, i) => (x === cell ? [i + 1] : []));
            const taken = orders.length > 0;
            const disabled = !canChoose || (!repeats && taken);
            const name = taken
              ? t("sspan.trial.recall.cellChosen", { row: r + 1, col: c + 1, order: orders.join(", ") })
              : t("sspan.trial.recall.cell", { row: r + 1, col: c + 1 });
            return (
              <button
                key={cell}
                ref={(el) => {
                  refs.current[cell] = el;
                }}
                type="button"
                className={[styles.cell, taken ? styles.chosen : ""].filter(Boolean).join(" ")}
                tabIndex={cell === focus ? 0 : -1}
                aria-label={name}
                aria-disabled={disabled}
                data-cell={cell}
                onFocus={() => setFocus(cell)}
                onKeyDown={(event) => move(event, cell)}
                onClick={() => {
                  if (!disabled) onChoose(cell);
                }}
              >
                <span className={styles.order} aria-hidden="true">
                  {orders.join(", ")}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** The recalled cells padded with blanks to `length`. */
export function padRecall(chosen: readonly number[], length: number): number[] {
  return Array.from({ length }, (_, i) => chosen[i] ?? BLANK);
}
