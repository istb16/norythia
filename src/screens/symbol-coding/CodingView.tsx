import { DIGITS } from "../../core/symbol-coding/content.ts";
import type { ScGlyphs } from "../../core/symbol-coding/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { Glyph } from "./Glyph.tsx";
import styles from "./symbol-coding.module.css";

export type CodingViewProps = {
  readonly glyphs: ScGlyphs["glyphs"];
  /** The glyph index of each digit: the glyph of digit d is `glyphs[order[d − 1]]`. */
  readonly order: readonly number[];
  /** The digit whose symbol is asked, or null when none is shown. */
  readonly asked: number | null;
  /** A key that changes with every symbol shown, so a repeated symbol is announced again. */
  readonly askedKey: string;
  readonly onDigit: (digit: number) => void;
  readonly disabled?: boolean;
};

/**
 * The key of digits and symbols in one row, the symbol to answer, and the
 * on-screen digits. Keyboard digits are handled by the screen; the buttons
 * call `onDigit` as well.
 */
export function CodingView({ glyphs, order, asked, askedKey, onDigit, disabled = false }: CodingViewProps) {
  const t = useT();
  const glyphOf = (digit: number) => glyphs[order[digit - 1] ?? -1];
  const target = asked === null ? undefined : glyphOf(asked);
  return (
    <div className={styles.stage}>
      <section aria-label={t("scode.trial.legend")}>
        {/* `list-style: none` drops the list role in Safari with VoiceOver: state it. */}
        {/* eslint-disable-next-line jsx-a11y-x/no-redundant-roles */}
        <ol className={styles.legend} role="list" data-legend>
          {DIGITS.map((digit) => {
            const glyph = glyphOf(digit);
            return (
              <li key={digit} className={styles.legendItem} data-legend-digit={digit}>
                <p className={styles.legendDigit} aria-hidden="true">
                  {digit}
                </p>
                {glyph && <Glyph segments={glyph.segments} label={t("scode.trial.legendItem", { digit })} />}
              </li>
            );
          })}
        </ol>
      </section>
      <div className={styles.prompt}>
        <p className={styles.caption}>{t("scode.trial.prompt")}</p>
        <div className={styles.target} data-target={askedKey}>
          {target && <Glyph key={askedKey} segments={target.segments} label={t("scode.trial.symbol")} />}
        </div>
      </div>
      <div role="group" aria-label={t("scode.trial.keypad")} className={styles.keypad} data-keypad>
        {DIGITS.map((digit) => (
          <button key={digit} type="button" className={styles.key} disabled={disabled} onClick={() => onDigit(digit)} data-key={digit}>
            {digit}
          </button>
        ))}
      </div>
      <p className={styles.hint}>{t("scode.trial.hint")}</p>
    </div>
  );
}
