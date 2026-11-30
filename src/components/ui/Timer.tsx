import { useT } from "../../i18n/index.ts";
import styles from "./ui.module.css";

/** Remaining seconds at which screen readers are told the time. */
export const ANNOUNCE_AT_SECONDS = [30, 10] as const;

export type TimerProps = {
  readonly limitMs: number;
  readonly elapsedMs: number;
};

export function remainingSeconds(limitMs: number, elapsedMs: number): number {
  return Math.max(0, Math.ceil((limitMs - elapsedMs) / 1000));
}

/**
 * The announcement for the live region: empty until 30 s remain, then the
 * 30 s message until 10 s remain, then the 10 s message. The region changes
 * only at those two moments, so a screen reader is not interrupted every
 * second.
 */
export function announcementSeconds(remaining: number): number | null {
  let result: number | null = null;
  for (const at of ANNOUNCE_AT_SECONDS) {
    if (remaining <= at) result = at;
  }
  return result;
}

/** Remaining time on a native `<progress>`, with a polite live region. */
export function Timer({ limitMs, elapsedMs }: TimerProps) {
  const t = useT();
  const remaining = remainingSeconds(limitMs, elapsedMs);
  const announce = announcementSeconds(remaining);
  const limitSeconds = Math.ceil(limitMs / 1000);
  return (
    <div className={styles.meter}>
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
      <div className={styles.visuallyHidden} aria-live="polite" aria-atomic="true" data-live="timer">
        {announce === null ? "" : t("test.timer.announce", { seconds: announce })}
      </div>
    </div>
  );
}
