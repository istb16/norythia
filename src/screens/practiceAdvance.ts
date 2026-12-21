import { useEffect, useRef } from "react";

/**
 * How long a correct practice answer stays on screen before the practice moves
 * on by itself. It is a UI constant, not a measurement value: nothing is timed
 * or scored in practice, and the delay starts after the answer was recorded.
 */
export const PRACTICE_ADVANCE_MS = 1200;

/** How recent a pointer press must be for the answer to count as given by pointer. */
const POINTER_WINDOW_MS = 1500;

let lastPointerDown = Number.NEGATIVE_INFINITY;

// One listener for the page, in the capture phase so a handler that stops the
// event cannot hide it. A key press forgets the pointer: an answer given from
// the keyboard (or by a screen reader, which sends no pointer press) never
// moves on by itself, so the result is heard and the focus stays on the page.
if (typeof document !== "undefined") {
  document.addEventListener(
    "pointerdown",
    () => {
      lastPointerDown = performance.now();
    },
    true,
  );
  document.addEventListener(
    "keydown",
    () => {
      lastPointerDown = Number.NEGATIVE_INFINITY;
    },
    true,
  );
}

/** True when the answer just given came from a pointer press (mouse, pen or touch), not from the keyboard. */
function answeredByPointer(): boolean {
  return performance.now() - lastPointerDown <= POINTER_WINDOW_MS;
}

/**
 * Calls `onAdvance` once `PRACTICE_ADVANCE_MS` after `active` turns true (and
 * not at all if it turns false or the component unmounts first), but only when
 * the answer was given by pointer; otherwise the practice waits for its
 * button. `key` restarts the wait for a new item.
 */
export function useAutoAdvance(active: boolean, onAdvance: () => void, key: unknown = null): void {
  const latest = useRef(onAdvance);
  useEffect(() => {
    latest.current = onAdvance;
  });
  useEffect(() => {
    if (!active || !answeredByPointer()) return undefined;
    const id = setTimeout(() => latest.current(), PRACTICE_ADVANCE_MS);
    return () => clearTimeout(id);
  }, [active, key]);
}
