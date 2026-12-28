import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { commands, page } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { Frame } from "../Frame.tsx";
import { en } from "../i18n/messages/en.ts";
import { GuideScreen } from "./GuideScreen.tsx";
import { renderScreen } from "./testing.tsx";
import { TopScreen } from "./TopScreen.tsx";

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
  }
}

/**
 * The top page's hero and the explanation page (#19, moved to `/guide` in
 * #18) in a real layout: nothing wider than a phone screen, every figure
 * drawn with a size, and the figures' paper the same in both colour schemes.
 */

beforeEach(() => localStorage.clear());
afterEach(async () => {
  cleanup();
  await commands.setColorScheme("light");
  await page.viewport(414, 896);
});

/** The top page in the frame; the root's horizontal overflow and the hero mark's box are checked by the caller. */
function renderTop(): void {
  renderScreen(
    <Frame>
      <TopScreen />
    </Frame>,
    { path: "/", locale: "en" },
  );
}

async function renderGuide(): Promise<HTMLElement> {
  renderScreen(
    <Frame>
      <GuideScreen />
    </Frame>,
    { path: "/guide", locale: "en" },
  );
  const heading = await screen.findByRole("heading", { level: 2, name: en["guide.examples.heading"] });
  return heading.closest("[data-top-guide]") as HTMLElement;
}

describe("top page layout", () => {
  for (const [width, height] of [
    [320, 640],
    [375, 667],
    [1024, 768],
  ] as const) {
    it(`${width}×${height}: no horizontal overflow, and every figure has a size inside the page`, async () => {
      await page.viewport(width, height);
      renderTop();
      const root = document.scrollingElement as HTMLElement;
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
      const mark = (document.querySelector("[data-hero-mark]") as SVGElement).getBoundingClientRect();
      expect(mark.width).toBeGreaterThan(10);
      expect(mark.right).toBeLessThanOrEqual((document.getElementById("main") as HTMLElement).getBoundingClientRect().right + 0.5);
      cleanup();

      const guide = await renderGuide();
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
      const main = (document.getElementById("main") as HTMLElement).getBoundingClientRect();
      const figures = [...document.querySelectorAll("[data-top-guide] svg")];
      expect(figures.length).toBeGreaterThan(20);
      for (const svg of figures) {
        const box = svg.getBoundingClientRect();
        const label = svg.getAttribute("data-guide-figure") ?? svg.getAttribute("aria-label") ?? svg.tagName;
        expect(box.width, label).toBeGreaterThan(10);
        expect(box.height, label).toBeGreaterThan(10);
        expect(box.right, label).toBeLessThanOrEqual(main.right + 0.5);
      }
      // The four options of the figural example stay on one row.
      const options = [...guide.querySelectorAll('[data-guide-example="matrix"] ul[aria-label] > li')].map((li) => li.getBoundingClientRect().top);
      expect(new Set(options.map(Math.round)).size).toBe(1);
    });
  }

  it("keeps the figures' paper and ink the same in dark mode", async () => {
    const paint = async () => {
      const guide = await renderGuide();
      const cell = guide.querySelector('[data-guide-example="matrix"] [role="img"] > div') as HTMLElement;
      const pattern = guide.querySelector('[data-guide-figure="pattern"] rect') as SVGElement;
      const values = [getComputedStyle(cell).backgroundColor, getComputedStyle(pattern).fill];
      cleanup();
      return values;
    };
    const light = await paint();
    await commands.setColorScheme("dark");
    const dark = await paint();
    expect(dark).toEqual(light);
  });
});
