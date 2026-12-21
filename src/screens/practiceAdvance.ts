import { useEffect, useRef } from "react";

/**
 * How long a correct practice answer stays on screen before the practice moves
 * on by itself. It is a UI constant, not a measurement value: nothing is timed
 * or scored in practice, and the delay starts after the answer was recorded.
 */
export const PRACTICE_ADVANCE_MS = 1200;

/**
 * Calls `onAdvance` once `PRACTICE_ADVANCE_MS` after `active` turns true (and
 * not at all if it turns false or the component unmounts first). `key` restarts
 * the wait for a new item.
 */
export function useAutoAdvance(active: boolean, onAdvance: () => void, key: unknown = null): void {
  const latest = useRef(onAdvance);
  useEffect(() => {
    latest.current = onAdvance;
  });
  useEffect(() => {
    if (!active) return undefined;
    const id = setTimeout(() => latest.current(), PRACTICE_ADVANCE_MS);
    return () => clearTimeout(id);
  }, [active, key]);
}
