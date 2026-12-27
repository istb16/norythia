import { useCallback, useEffect, useRef, useState } from "react";

/** How often the elapsed time is written to storage. */
export const SAVE_INTERVAL_MS = 2000;

/** How often the display is refreshed. */
const TICK_MS = 250;

/** When the clock was started: the device clock and the page's own, which only runs forward. */
type Start = { readonly wall: number; readonly mono: number };

const startNow = (): Start => ({ wall: Date.now(), mono: performance.now() });

/** Milliseconds since `start`, by whichever clock says more: a device clock set back neither stops nor gives back time. */
function since(start: Start): number {
  return Math.max(Date.now() - start.wall, Math.floor(performance.now() - start.mono));
}

export type ItemTimerOptions = {
  readonly limitMs: number;
  /**
   * Time already spent on this item as the session holds it now. The timer
   * starts from it and moves up to it whenever it rises above the timer's own
   * time (for example when another tab saved more); it never moves down.
   */
  readonly savedElapsedMs: number;
  /** Persists the elapsed time; called every 2 s, on `pagehide` and on unmount. */
  readonly onSave: (elapsedMs: number) => void;
  /** Called once when the limit is reached. */
  readonly onExpire: () => void;
};

export type ItemTimer = {
  readonly elapsedMs: number;
  /** Elapsed time right now, capped at the limit. */
  readonly getElapsed: () => number;
  /**
   * Stops the clock for good and returns the elapsed time, capped at the
   * limit. After this the timer neither expires nor saves, so the caller owns
   * the item's outcome. Returns null if the item was already finished.
   */
  readonly finish: () => number | null;
};

/**
 * The per-item clock. It runs from the saved elapsed time, so a reload
 * continues where it stopped, and it never runs behind a higher saved time.
 * It runs only while mounted: while the page is closed or another route is
 * shown the clock does not run. Mount one per item (key the component by item id).
 */
export function useItemTimer({ limitMs, savedElapsedMs, onSave, onExpire }: ItemTimerOptions): ItemTimer {
  const baseMs = useRef(savedElapsedMs);
  const [elapsedMs, setElapsedMs] = useState(Math.min(savedElapsedMs, limitMs));
  const startedAt = useRef<Start | null>(null);
  const finished = useRef(false);
  const onSaveRef = useRef(onSave);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onSaveRef.current = onSave;
    onExpireRef.current = onExpire;
  });

  const getElapsed = useCallback(() => {
    const at = startedAt.current;
    const running = at === null ? 0 : since(at);
    return Math.min(limitMs, baseMs.current + running);
  }, [limitMs]);

  const finish = useCallback(() => {
    if (finished.current) return null;
    finished.current = true;
    return getElapsed();
  }, [getElapsed]);

  useEffect(() => {
    startedAt.current = startNow();

    const tick = () => {
      if (finished.current) return;
      const now = getElapsed();
      setElapsedMs(now);
      if (now >= limitMs) {
        finished.current = true;
        onExpireRef.current();
      }
    };
    const save = () => {
      if (!finished.current) onSaveRef.current(getElapsed());
    };

    const tickId = window.setInterval(tick, TICK_MS);
    const saveId = window.setInterval(save, SAVE_INTERVAL_MS);
    window.addEventListener("pagehide", save);
    return () => {
      window.clearInterval(tickId);
      window.clearInterval(saveId);
      window.removeEventListener("pagehide", save);
      // Leaving the route (or the item being replaced by another tab) keeps
      // the time spent so far; an answered or expired item is not saved again.
      save();
    };
  }, [getElapsed, limitMs]);

  // Another tab may have spent longer on this item. Rebase upward only, so
  // the time spent never goes backwards.
  useEffect(() => {
    if (finished.current || savedElapsedMs <= getElapsed()) return;
    baseMs.current = savedElapsedMs;
    startedAt.current = startNow();
    setElapsedMs(Math.min(savedElapsedMs, limitMs));
  }, [savedElapsedMs, getElapsed, limitMs]);

  return { elapsedMs, getElapsed, finish };
}
