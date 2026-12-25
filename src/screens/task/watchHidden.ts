import type { RefObject } from "react";

/**
 * Calls `onHidden` each time the page is hidden, until the returned function
 * is called. `unloading` is set while the page unloads: browsers then report
 * the page as hidden, but the next page counts that reload when it first sees
 * what is being timed. The caller holds it, so it outlives one watch.
 */
export function watchHidden(unloading: RefObject<boolean>, onHidden: () => void): () => void {
  const onVisibility = () => {
    if (document.visibilityState === "hidden" && !unloading.current) onHidden();
  };
  const onPageHide = () => {
    unloading.current = true;
  };
  // A page restored from the back/forward cache was hidden meanwhile and is not read again: count it here.
  const onPageShow = (event: PageTransitionEvent) => {
    if (!unloading.current) return;
    unloading.current = false;
    if (event.persisted) onHidden();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  return () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
  };
}
