import type { ReactNode } from "react";
import styles from "./ui.module.css";

export type ProgressProps = {
  /** Accessible name of the bar. */
  readonly label: string;
  /** Visible text, for example "Question 3 (up to 16)". */
  readonly text: string;
  readonly value: number;
  readonly max: number;
  /** Shown at the other end of the text's row, for example the trial number beside the time left. */
  readonly detail?: ReactNode;
};

/** Progress through the test on a native `<progress>`. */
export function Progress({ label, text, value, max, detail }: ProgressProps) {
  return (
    <div className={styles.meter}>
      <div className={styles.meterRow}>
        <span>{text}</span>
        {detail}
      </div>
      <progress className={styles.meterBar} aria-label={label} value={value} max={max} />
    </div>
  );
}
