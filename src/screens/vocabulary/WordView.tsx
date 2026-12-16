import { useId, useRef } from "react";
import type { VocabQuestion } from "../../core/vocabulary/schemas.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { useFocusOnShow } from "../symmetry-span/TrialRun.tsx";
import styles from "./vocabulary.module.css";

export type WordViewProps = {
  readonly word: VocabQuestion;
  /** Practice only: the option chosen, after which the closest word is shown and the options no longer respond. */
  readonly revealed?: number | null;
  /** Changes with every word: the focus moves to the first option. */
  readonly wordKey: string;
  readonly onChoose: (option: number) => void;
};

/** The text under an option once the closest word is shown, or null. */
function revealKey(option: number, answer: number, chosen: number): MessageKey | null {
  if (option === answer) return "vocab.trial.answer";
  return option === chosen ? "vocab.trial.chosen" : null;
}

/**
 * One word: the word above, and its options side by side (wrapping on a
 * narrow screen), each a native button in tab order, chosen with a click,
 * Enter or Space. The words are English in every display language, so they
 * carry `lang="en"` (the notes around them follow the page). In practice the closest word is then marked with a
 * thick outline and text, never colour alone.
 */
export function WordView({ word, revealed = null, wordKey, onChoose }: WordViewProps) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const instructionId = useId();
  const reveal = revealed !== null;
  useFocusOnShow(root, "[data-option]", !reveal, wordKey);
  const answer = word.options.indexOf(word.answer);

  return (
    <div className={styles.stage} ref={root} data-word-key={wordKey}>
      <p id={instructionId}>{t("vocab.trial.instruction")}</p>
      <p className={styles.word} lang="en" data-word>
        {word.target}
      </p>
      <div className={styles.options} role="group" aria-label={t("vocab.trial.options")} aria-describedby={instructionId} data-options>
        {word.options.map((option, i) => {
          const note = reveal ? revealKey(i, answer, revealed) : null;
          const classes = [styles.option, reveal && i === answer ? styles.answer : "", reveal ? styles.revealed : ""].filter(Boolean).join(" ");
          return (
            <button
              key={option}
              type="button"
              className={classes}
              aria-disabled={reveal}
              data-option={i}
              data-reveal={note ?? undefined}
              onClick={() => {
                if (!reveal) onChoose(i);
              }}
            >
              <span lang="en">{option}</span>
              {note && <span className={styles.note}>{t(note)}</span>}
            </button>
          );
        })}
      </div>
      {!reveal && <p className={styles.hint}>{t("vocab.trial.hint")}</p>}
    </div>
  );
}
