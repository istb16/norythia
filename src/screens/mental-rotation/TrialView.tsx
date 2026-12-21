import { useId, useRef } from "react";
import { Button } from "../../components/ui/Button.tsx";
import { correctCount, selectedOf, selectionCount, type TrialContent } from "../../core/mental-rotation/content.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { useFocusOnShow } from "../symmetry-span/TrialRun.tsx";
import { CubeFigure } from "./figures.tsx";
import styles from "./mental-rotation.module.css";

export type TrialViewProps = {
  readonly cubes: readonly (readonly number[])[];
  readonly trial: TrialContent;
  /** The block's kind: the number of alternatives and their arrangement. */
  readonly block: { readonly alternatives: number; readonly type: "mixed" | "paired" };
  /** The number of rows the alternatives are laid out in. */
  readonly rows: number;
  /** The selections, as a bit string in display order. */
  readonly selected: string;
  /** Shows right and wrong under the alternatives (practice only); the alternatives can no longer be changed. */
  readonly reveal: boolean;
  /** Changes with every trial: the focus moves to the first alternative. */
  readonly trialKey: string;
  readonly onToggle: (alternative: number) => void;
  readonly onConfirm: () => void;
};

/** The text under an alternative once right and wrong are shown, or null. */
function revealKey(selected: boolean, mirrored: boolean): MessageKey | null {
  if (selected) return mirrored ? "mrot.trial.wrong" : "mrot.trial.correct";
  return mirrored ? null : "mrot.trial.correctMissed";
}

/**
 * One trial: the model figure on the left and the alternatives in rows on
 * the right, each a native toggle button (`aria-pressed`) in tab order, chosen
 * with Enter or Space. A selected alternative has a thick outline and a mark,
 * and right and wrong are shown with text, so no state is told by colour
 * alone. Paired alternatives stay next to each other in the same row.
 */
export function TrialView({ cubes, trial, block, rows, selected, reveal, trialKey, onToggle, onConfirm }: TrialViewProps) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const instructionId = useId();
  useFocusOnShow(root, "[data-alternative]", !reveal, trialKey);
  const needed = correctCount(block);
  const bits = selectedOf(selected.padEnd(trial.alternatives.length, "0"));
  const perRow = Math.ceil(trial.alternatives.length / Math.max(1, rows));
  const rowList = Array.from({ length: Math.ceil(trial.alternatives.length / perRow) }, (_, r) =>
    trial.alternatives.map((a, i) => ({ a, i })).slice(r * perRow, (r + 1) * perRow),
  );
  const groupSize = block.type === "paired" ? 2 : 1;

  return (
    <div className={styles.stage} ref={root} data-trial={trialKey}>
      <p id={instructionId}>{t("mrot.trial.instruction", { correct: needed })}</p>
      <div className={styles.trial}>
        <div className={styles.target} data-target>
          {/* The stage and its box let the timed block size the figure to the height left on a phone. */}
          <div className={styles.targetStage}>
            <div className={styles.targetBox}>
              <CubeFigure cubes={cubes} angle={trial.target} mirrored={false} label={t("mrot.trial.target")} />
            </div>
          </div>
          <p className={styles.caption} aria-hidden="true">
            {t("mrot.trial.target")}
          </p>
        </div>
        <div className={styles.alternatives} role="group" aria-label={t("mrot.trial.alternatives")} aria-describedby={instructionId}>
          {rowList.map((row, r) => {
            const groups = Array.from({ length: Math.ceil(row.length / groupSize) }, (_, g) => row.slice(g * groupSize, (g + 1) * groupSize));
            return (
              <div key={r} className={styles.row}>
                {groups.map((group, g) => (
                  <div key={g} className={groupSize > 1 ? styles.pair : styles.single} data-pair={groupSize > 1 ? "" : undefined}>
                    {group.map(({ a, i }) => {
                      const on = bits[i] === true;
                      const note = reveal ? revealKey(on, a.mirrored) : null;
                      const classes = [styles.alternative, on ? styles.selected : "", note ? styles.revealed : ""].filter(Boolean).join(" ");
                      return (
                        <button
                          key={i}
                          type="button"
                          className={classes}
                          aria-pressed={on}
                          aria-disabled={reveal}
                          aria-label={t("mrot.trial.alternative", { n: i + 1 })}
                          data-alternative={i}
                          data-reveal={note ?? undefined}
                          onClick={() => {
                            if (!reveal) onToggle(i);
                          }}
                        >
                          <CubeFigure cubes={cubes} angle={a.angle} mirrored={a.mirrored} />
                          {on && (
                            <span className={styles.mark} aria-hidden="true">
                              ✓
                            </span>
                          )}
                          {note && <span className={styles.note}>{t(note)}</span>}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      {!reveal && (
        <>
          <div className={styles.actions}>
            <p className={styles.count} data-count>
              {t("mrot.trial.count", { count: selectionCount(selected), needed })}
            </p>
            <Button onClick={onConfirm}>{t("mrot.trial.confirm")}</Button>
          </div>
          <p className={styles.hint}>{t("mrot.trial.hint")}</p>
        </>
      )}
    </div>
  );
}
