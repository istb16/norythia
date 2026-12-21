import { useT } from "../../i18n/index.ts";
import styles from "./ui.module.css";

export type TimerProps = {
  readonly limitMs: number;
  readonly elapsedMs: number;
  /** Elapsed time from which the warning is shown and announced. */
  readonly warnAfterMs: number;
  /** Added to the wrapper, so a screen can place the timer's parts in its own grid. */
  readonly className?: string;
};

export function remainingSeconds(limitMs: number, elapsedMs: number): number {
  return Math.max(0, Math.ceil((limitMs - elapsedMs) / 1000));
}

/**
 * The announcement for the live region: empty before `warnAfterMs`, then the
 * seconds left at the warning (`limitMs − warnAfterMs`). The value does not
 * change after that, so a screen reader hears it once and is not interrupted
 * every second, even when the item resumes after the warning point.
 */
export function announcementSeconds(limitMs: number, warnAfterMs: number, elapsedMs: number): number | null {
  if (elapsedMs < warnAfterMs) return null;
  return remainingSeconds(limitMs, warnAfterMs);
}

/** Remaining time on a native `<progress>`, a text warning and a polite live region. */
export function Timer({ limitMs, elapsedMs, warnAfterMs, className }: TimerProps) {
  const t = useT();
  const remaining = remainingSeconds(limitMs, elapsedMs);
  const announce = announcementSeconds(limitMs, warnAfterMs, elapsedMs);
  const limitSeconds = Math.ceil(limitMs / 1000);
  return (
    <div className={[styles.meter, className].filter(Boolean).join(" ")}>
      <div className={styles.meterRow}>
        <span>{t("test.timer.label")}</span>
        <span>{t("test.timer.remaining", { seconds: remaining })}</span>
      </div>
      <progress
        className={styles.meterBar}
        aria-label={t("test.timer.label")}
        value={remaining}
        max={limitSeconds}
      />
      {/* Always laid out, so showing it never moves the matrix and the options;
          hidden with `visibility`, which also keeps it out of the accessibility tree. */}
      <p
        className={announce === null ? `${styles.timerWarning} ${styles.timerWarningPending}` : styles.timerWarning}
        data-timer-warning={announce === null ? "pending" : "shown"}
        aria-hidden={announce === null ? true : undefined}
      >
        {t("test.timer.warning")}
      </p>
      <TimeAnnouncement limitMs={limitMs} elapsedMs={elapsedMs} warnAfterMs={warnAfterMs} />
    </div>
  );
}

/**
 * The time left before the end of a timed block, from which the block
 * screens without a warning point in their data (mental rotation, symbol
 * coding) announce it once. This is a screen-reader cue only: it is not a
 * measurement value, is not stored, and changes neither scoring nor timing.
 */
export const BLOCK_WARNING_LEFT_MS = 15_000;

export type TimeAnnouncementProps = {
  readonly limitMs: number;
  readonly elapsedMs: number;
  /** Elapsed time from which the time left is announced. */
  readonly warnAfterMs: number;
};

/**
 * The polite live region of `Timer` alone, for screens that show the time
 * left with `Progress` or their own text. It announces the seconds left once
 * at the warning point (see `announcementSeconds`), never every second. Keep
 * it mounted for the whole timed part, so the region exists before it fills.
 */
export function TimeAnnouncement({ limitMs, elapsedMs, warnAfterMs }: TimeAnnouncementProps) {
  const t = useT();
  const announce = announcementSeconds(limitMs, Math.max(0, warnAfterMs), elapsedMs);
  return (
    <div className={styles.visuallyHidden} aria-live="polite" aria-atomic="true" data-live="timer">
      {announce === null ? "" : t("test.timer.announce", { seconds: announce })}
    </div>
  );
}
