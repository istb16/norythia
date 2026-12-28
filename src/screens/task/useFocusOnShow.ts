import { useEffect, type RefObject } from "react";

/**
 * Moves focus to the first element of `ref` matching `selector` whenever
 * `active` turns on or `key` changes. The answer buttons are replaced between
 * stages, which would drop focus to the document; the move is deferred one
 * microtask so it lands after the page's own focus reset to its heading.
 * With `preventScroll` the page stays where it is.
 */
export function useFocusOnShow(
  ref: RefObject<HTMLElement | null>,
  selector: string,
  active: boolean,
  key: unknown = null,
  preventScroll = false,
): void {
  useEffect(() => {
    if (!active) return undefined;
    let live = true;
    void Promise.resolve().then(() => {
      if (live) ref.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll });
    });
    return () => {
      live = false;
    };
  }, [ref, selector, active, key, preventScroll]);
}
