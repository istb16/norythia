import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { AppRoutes } from "../App.tsx";
import { Frame } from "../Frame.tsx";
import { saveSession } from "../core/session/storage.ts";
import { type Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { MATRIX_ONLY, preloadScreens, renderScreen, savedSession, shippedData } from "./testing.tsx";

/**
 * The matrix practice's layout in a real browser, inside the frame: after an
 * answer the feedback, the next step and the marked right option are in view.
 */

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
  }
}

beforeAll(() => preloadScreens(MATRIX_ONLY));

beforeEach(() => {
  localStorage.clear();
});
afterEach(async () => {
  cleanup();
  window.history.replaceState(null, "", "/");
  await commands.setColorScheme("light");
  await page.viewport(414, 896);
});

const CATALOG = { ja, en } as const;

function renderPractice(locale: Locale) {
  const data = shippedData();
  const session = savedSession(data);
  saveSession(session, Date.now());
  renderScreen(
    <Frame>
      <AppRoutes />
    </Frame>,
    { path: "/practice", locale, data, session, tests: MATRIX_ONLY },
  );
  return data;
}

const options = () => screen.getAllByRole("radio").map((radio) => radio.closest("label") as HTMLElement);
const marked = () => document.querySelector<HTMLElement>("[data-correct]");

function inViewport(element: Element): boolean {
  const r = element.getBoundingClientRect();
  return (
    r.width > 0 &&
    r.height > 0 &&
    r.top >= -0.5 &&
    r.left >= -0.5 &&
    r.bottom <= window.innerHeight + 0.5 &&
    r.right <= window.innerWidth + 0.5
  );
}

/** Answers the current practice item with a wrong option, so the longest feedback shows. */
async function answerWrong(locale: Locale, answerIndex: number): Promise<void> {
  const wrong = (answerIndex + 1) % 4;
  await userEvent.click(options()[wrong] as HTMLElement);
  await userEvent.click(screen.getByRole("button", { name: CATALOG[locale]["practice.submit"] }));
  await expect.poll(marked).not.toBeNull();
}

describe("matrix practice after an answer", () => {
  for (const [width, height] of [
    [375, 667],
    [667, 375],
    [768, 1024],
    [1024, 768],
  ] as const) {
    for (const locale of ["ja", "en"] as const) {
      it(`${width}×${height} (${locale}): the feedback, "Next" and the marked option are in view`, async () => {
        await page.viewport(width, height);
        const data = renderPractice(locale);
        const [first] = data.practice.items;
        if (!first) throw new Error("practice items missing");
        await answerWrong(locale, first.answerIndex);

        const feedback = document.querySelector(`[data-feedback="${first.id}"]`) as HTMLElement;
        const next = screen.getByRole("button", { name: CATALOG[locale]["practice.next"] });
        await expect.poll(() => inViewport(next)).toBe(true);
        expect(inViewport(feedback), "feedback").toBe(true);
        expect(inViewport(marked() as HTMLElement), "marked option").toBe(true);
        expect(marked()?.textContent).toContain(CATALOG[locale]["practice.correctMark"]);
      });
    }
  }
});

it("1280×800: the last item's feedback stays near the matrix and is not squeezed by the note beside it", async () => {
  await page.viewport(1280, 800);
  const data = renderPractice("ja");
  for (const [i, item] of data.practice.items.entries()) {
    await answerWrong("ja", item.answerIndex);
    if (i < data.practice.items.length - 1) await userEvent.click(screen.getByRole("button", { name: ja["practice.next"] }));
  }
  const last = data.practice.items.at(-1);
  const feedback = (document.querySelector(`[data-feedback="${last?.id}"]`) as HTMLElement).getBoundingClientRect();
  const matrix = (document.querySelector('[role="img"]') as HTMLElement).getBoundingClientRect();
  const toTest = screen.getByRole("button", { name: ja["practice.toTest"] });
  await expect.poll(() => inViewport(toTest)).toBe(true);
  expect(feedback.width).toBeGreaterThan(toTest.getBoundingClientRect().width * 2);
  expect(feedback.top - matrix.bottom).toBeLessThan(120);
});

describe("matrix practice in both schemes", () => {
  for (const scheme of ["light", "dark"] as const) {
    it(`${scheme}: the marked option's border differs from the others'`, async () => {
      await commands.setColorScheme(scheme);
      expect(window.matchMedia(`(prefers-color-scheme: ${scheme})`).matches).toBe(true);
      await page.viewport(375, 667);
      const data = renderPractice("en");
      const [first] = data.practice.items;
      if (!first) throw new Error("practice items missing");
      await answerWrong("en", first.answerIndex);
      const right = marked() as HTMLElement;
      const other = options().find((option) => option !== right) as HTMLElement;
      expect(getComputedStyle(right).borderTopColor).not.toBe(getComputedStyle(other).borderTopColor);
      expect(getComputedStyle(right).opacity).toBe("1");
    });
  }
});
