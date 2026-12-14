/**
 * Test setup (`setupFiles` of the unit config): jsdom has no layout and does
 * not implement `Element.scrollIntoView`, which `useFocusAndTitle` calls when
 * a screen moves to its next item. A no-op stands in for it, so screens render
 * as in a browser; tests of the call itself replace it with a spy. Files that
 * run in the `node` environment have no `Element` and are left as they are.
 */
if (typeof Element !== "undefined" && typeof Element.prototype.scrollIntoView !== "function") {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}

/**
 * jsdom has no canvas and reports "not implemented" for `getContext`; the
 * share image (#47) then shows no preview, as in a browser without a 2D
 * canvas. Tests of the drawing run in the real browser.
 */
if (typeof HTMLCanvasElement !== "undefined") {
  HTMLCanvasElement.prototype.getContext = function getContext() {
    return null;
  } as typeof HTMLCanvasElement.prototype.getContext;
}
