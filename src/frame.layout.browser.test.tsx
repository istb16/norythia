import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import "./styles/tokens.css";
import "./styles/global.css";
import { AppRoutes } from "./App.tsx";
import { Frame } from "./Frame.tsx";
import { SYMMETRY_SPAN_CORE } from "./core/symmetry-span/definition.ts";
import { SITTING_CASES, preloadScreens, renderScreen } from "./screens/testing.tsx";

/**
 * The sitting wrapper around the tests that do not fit their page to the
 * viewport (#20): their practice and test keep the document's scroll, with
 * the footer after the content, as before the matrix layout. The timed block
 * of mental rotation now fits its page as well, and is checked in
 * `screens/timedBlocks.layout.browser.test.tsx` (its practice opens the test
 * once a block has started, so it has no running state of its own here).
 */

beforeAll(() => preloadScreens());

beforeEach(() => {
  localStorage.clear();
});
afterEach(async () => {
  cleanup();
  window.history.replaceState(null, "", "/");
  await page.viewport(414, 896);
});

const CASES = SITTING_CASES.filter((c) => c.id === SYMMETRY_SPAN_CORE.id);

describe("other tests in the sitting wrapper at 320×640", () => {
  it("covers symmetry span", () => {
    expect(CASES.map((c) => c.id)).toEqual([SYMMETRY_SPAN_CORE.id]);
  });

  for (const c of CASES) {
    for (const path of [c.practice, c.test]) {
      it(`${path}: the document scrolls, not main, and the footer follows the content`, async () => {
        await page.viewport(320, 640);
        renderScreen(
          <Frame>
            <AppRoutes />
          </Frame>,
          { path, locale: "en", ...c.running(Date.now()) },
        );
        await expect.poll(() => document.querySelector("#main h1")).not.toBeNull();
        const main = document.getElementById("main") as HTMLElement;
        // The sitting wrapper holds the header and main.
        const wrapper = main.parentElement as HTMLElement;
        expect(wrapper.querySelector("header")).not.toBeNull();

        expect(getComputedStyle(main).overflowY).toBe("visible");
        expect(main.scrollHeight).toBeLessThanOrEqual(main.clientHeight + 1);
        expect(wrapper.getBoundingClientRect().height).toBeGreaterThanOrEqual(window.innerHeight - 0.5);
        const root = document.scrollingElement as HTMLElement;
        expect(root.scrollHeight).toBeGreaterThan(window.innerHeight);

        const footer = screen.getByRole("contentinfo").getBoundingClientRect();
        expect(footer.top).toBeGreaterThanOrEqual(main.getBoundingClientRect().bottom - 0.5);

        for (const svg of main.querySelectorAll("svg")) {
          const r = svg.getBoundingClientRect();
          expect(r.width).toBeGreaterThan(0);
          expect(r.height).toBeGreaterThan(0);
        }
      });
    }
  }
});
