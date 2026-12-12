import { useEffect, useMemo } from "react";
import type { Cell } from "../../core/data/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { modalOpen } from "../ui/ConfirmDialog.tsx";
import { CellFigure } from "./CellFigure.tsx";
import styles from "./matrix.module.css";

export type OptionGridProps = {
  /** Options in item-bank order. */
  readonly options: readonly Cell[];
  /** Display order as bank indices (from `optionOrder`). Defaults to bank order. */
  readonly order?: readonly number[];
  /** The chosen bank index, or null. */
  readonly value: number | null;
  readonly onChange: (optionIndex: number) => void;
  /** Called on Enter while an option is chosen. */
  readonly onConfirm?: () => void;
  /** Radio group name; must be unique on the page. */
  readonly name: string;
  readonly disabled?: boolean;
  /**
   * The bank index of the right answer, shown after a practice answer: that
   * option gets `data-correct`, an accent border and a text mark. The test
   * never passes it.
   */
  readonly revealIndex?: number;
  /** Added to the fieldset, so a screen can place it in its own grid. */
  readonly className?: string;
};

/** Keys typed into these elements are left to the element. */
function ownsKeys(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLInputElement) return target.type !== "radio";
  return (
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLButtonElement ||
    target instanceof HTMLAnchorElement
  );
}

/**
 * The answer options as a native radio group, so arrow keys work. A digit
 * from 1 to the number of options chooses the option at that display
 * position and Enter confirms. The value reported is always the bank index,
 * never the display position.
 */
export function OptionGrid({
  options,
  order,
  value,
  onChange,
  onConfirm,
  name,
  disabled = false,
  revealIndex,
  className,
}: OptionGridProps) {
  const t = useT();
  const display = useMemo(() => order ?? options.map((_, i) => i), [order, options]);

  useEffect(() => {
    if (disabled) return undefined;
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (ownsKeys(event.target) || modalOpen()) return;
      const position = /^[1-9]$/.test(event.key) ? Number(event.key) : 0;
      if (position >= 1 && position <= display.length) {
        const optionIndex = display[position - 1];
        if (optionIndex === undefined) return;
        event.preventDefault();
        onChange(optionIndex);
        return;
      }
      if (event.key === "Enter" && value !== null && onConfirm) {
        event.preventDefault();
        onConfirm();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [disabled, display, onChange, onConfirm, value]);

  return (
    <fieldset className={[styles.options, className].filter(Boolean).join(" ")} disabled={disabled}>
      <legend className={styles.legend}>{t("test.optionsLegend")}</legend>
      <div className={styles.optionList}>
        {display.map((optionIndex, position) => {
          const cell = options[optionIndex];
          if (!cell) return null;
          const n = position + 1;
          const correct = revealIndex === optionIndex;
          return (
            <label
              key={optionIndex}
              className={correct ? `${styles.option ?? ""} ${styles.correct ?? ""}` : styles.option}
              data-correct={correct ? "true" : undefined}
            >
              <input
                type="radio"
                className={styles.radio}
                name={name}
                value={optionIndex}
                checked={value === optionIndex}
                onChange={() => onChange(optionIndex)}
                aria-label={t("test.option", { n })}
              />
              <span className={styles.optionNumber} aria-hidden="true">
                {n}
              </span>
              <span className={styles.cell}>
                <CellFigure cell={cell} />
              </span>
              {correct && <span className={styles.correctMark}>{t("practice.correctMark")}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
