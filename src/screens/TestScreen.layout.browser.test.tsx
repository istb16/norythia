import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { AppRoutes } from "../App.tsx";
import { Frame } from "../Frame.tsx";
import type { Session } from "../core/session/engine.ts";
import { saveSession } from "../core/session/storage.ts";
import { format, type Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { MATRIX_ONLY, preloadScreens, renderScreen, savedSession, shippedData } from "./testing.tsx";

/**
 * The matrix test's layout in a real browser, inside the frame as in the app:
 * at a phone's size the matrix, the options, the seconds left and the answer
 * button fit in the viewport, and wider viewports put the options beside the
 * matrix. jsdom has no layout, so none of this can be checked there.
 */

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
    setTouch: (enabled: boolean) => Promise<void>;
  }
}

beforeAll(() => preloadScreens(MATRIX_ONLY));

beforeEach(() => {
  localStorage.clear();
});
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
  await commands.setColorScheme("light");
  await commands.setTouch(false);
  await page.viewport(414, 896);
});

const CATALOG = { ja, en } as const;

function renderTest(locale: Locale, session?: Session) {
  const data = shippedData();
  const own = session ?? savedSession(data);
  saveSession(own, Date.now());
  return renderScreen(
    <Frame>
      <AppRoutes />
    </Frame>,
    { path: "/test", locale, data, session: own, tests: MATRIX_ONLY },
  );
}

const matrix = () => screen.getByRole("img");
const options = () => screen.getAllByRole("radio").map((radio) => radio.closest("label") as HTMLElement);
const heading = () => screen.getByRole("heading", { level: 1 });
const main = () => document.getElementById("main") as HTMLElement;
const footer = () => screen.getByRole("contentinfo");

function submit(locale: Locale): HTMLElement {
  return screen.getByRole("button", { name: CATALOG[locale]["test.submit"] });
}

/** The "N seconds left" text, found from the catalog's own pattern. */
function secondsLeft(locale: Locale): HTMLElement {
  const [before = "", after = ""] = CATALOG[locale]["test.timer.remaining"].split("{seconds}");
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return screen.getByText(new RegExp(`^${escape(before)}\\d+${escape(after)}$`));
}

function hint(locale: Locale): HTMLElement {
  return screen.getByText(format(CATALOG[locale]["test.keyboardHint"], { count: 4 }));
}

/** True when the element's box lies inside the viewport (half a pixel of rounding allowed). */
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

function expectContained(locale: Locale): void {
  for (const [name, element] of [
    ["matrix", matrix()],
    ["seconds left", secondsLeft(locale)],
    ["answer button", submit(locale)],
    ...options().map((option, i) => [`option ${i + 1}`, option] as const),
  ] as const) {
    expect(inViewport(element), `${name} inside ${window.innerWidth}×${window.innerHeight}`).toBe(true);
  }
  expect(window.scrollY).toBe(0);
  expect(document.scrollingElement?.scrollTop ?? 0).toBe(0);
}

async function answerOne(locale: Locale): Promise<void> {
  const before = heading().textContent;
  await userEvent.click(options()[0] as HTMLElement);
  await userEvent.click(submit(locale));
  await expect.poll(() => heading().textContent).not.toBe(before);
}

function px(value: string): number {
  return Number.parseFloat(value);
}

const ITEM_TOKENS = ["--item-paper", "--item-ink", "--item-accent", "--item-warm"];

function itemPaints(): string[] {
  const root = getComputedStyle(document.documentElement);
  const cell = matrix().querySelector("div") as HTMLElement;
  return [
    ...ITEM_TOKENS.map((name) => root.getPropertyValue(name).trim().toLowerCase()),
    getComputedStyle(matrix()).backgroundColor,
    getComputedStyle(cell).backgroundColor,
  ];
}

describe("matrix test layout at a phone's size", () => {
  for (const locale of ["ja", "en"] as const) {
    it(`375×667 (${locale}): the item fits on the first and the next item`, async () => {
      await page.viewport(375, 667);
      renderTest(locale);
      await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
      expect(heading().textContent).toBe(format(CATALOG[locale]["test.progress"], { current: 1, max: 64 }));
      expectContained(locale);

      await answerOne(locale);
      expect(heading().textContent).toBe(format(CATALOG[locale]["test.progress"], { current: 2, max: 64 }));
      expectContained(locale);
    });
  }

  it("320×640: the item fits and each option is at least a touch target wide", async () => {
    await page.viewport(320, 640);
    renderTest("ja");
    await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
    expectContained("ja");
    const target = px(getComputedStyle(document.documentElement).getPropertyValue("--touch-target"));
    expect(target).toBeGreaterThan(0);
    for (const option of options()) expect(option.getBoundingClientRect().width).toBeGreaterThanOrEqual(target);
  });

  for (const [width, height] of [
    [360, 640],
    [1280, 800],
  ] as const) {
    it(`${width}×${height}: the progress in the heading stays on one line beside the time left`, async () => {
      await page.viewport(width, height);
      const data = shippedData();
      renderTest("ja", savedSession(data));
      await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
      const lineHeight = px(getComputedStyle(heading()).lineHeight);
      expect(heading().getBoundingClientRect().height).toBeLessThan(lineHeight * 1.5);
      expectContained("ja");
    });
  }

  it("375×667: the warning appears without moving the matrix or the options", async () => {
    await page.viewport(375, 667);
    const data = shippedData();
    // Just before the warning point, so it appears within a second.
    renderTest("en", { ...savedSession(data), currentElapsedMs: data.model.timing.warningSeconds * 1000 - 500 });
    const boxes = () =>
      [matrix(), ...options()].map((el) => {
        const r = el.getBoundingClientRect();
        return [r.top, r.left, r.width, r.height];
      });
    const shown = () => document.querySelector("[data-timer-warning]")?.getAttribute("data-timer-warning");
    expect(shown()).toBe("pending");
    const before = boxes();
    await expect.poll(shown, { timeout: 3000 }).toBe("shown");
    expect(boxes()).toEqual(before);
    expectContained("en");
  });

  it("375×400: too short to fit, the matrix stays at its floor, main scrolls and the footer stays below it", async () => {
    await page.viewport(375, 400);
    renderTest("en");
    await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
    const rem = px(getComputedStyle(document.documentElement).fontSize);
    const box = matrix().getBoundingClientRect();
    expect(Math.abs(box.height - 12 * rem)).toBeLessThanOrEqual(1);
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
    expect(main().scrollHeight).toBeGreaterThan(main().clientHeight);
    expect(getComputedStyle(main()).overflowY).toBe("auto");
    expect(footer().getBoundingClientRect().top).toBeGreaterThanOrEqual(main().getBoundingClientRect().bottom - 0.5);
    // Everything stays reachable inside main: the answer button scrolls into it.
    main().scrollTop = main().scrollHeight;
    const button = submit("en").getBoundingClientRect();
    expect(button.bottom).toBeLessThanOrEqual(main().getBoundingClientRect().bottom + 0.5);
  });
});

describe("matrix test layout on wider viewports", () => {
  for (const [width, height] of [
    [667, 375],
    [768, 1024],
    [1024, 768],
  ] as const) {
    it(`${width}×${height}: the options sit to the right of the matrix`, async () => {
      await page.viewport(width, height);
      renderTest("en");
      await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
      const right = matrix().getBoundingClientRect().right;
      for (const option of options()) expect(option.getBoundingClientRect().left).toBeGreaterThanOrEqual(right);
      expect(inViewport(matrix())).toBe(true);
    });
  }

  it("768×1024: the options are 2×2 in the right column", async () => {
    await page.viewport(768, 1024);
    renderTest("en");
    await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
    const tops = new Set(options().map((o) => Math.round(o.getBoundingClientRect().top)));
    expect(tops.size).toBe(2);
  });

  it("667×375: the options stay in one row when the viewport is short", async () => {
    await page.viewport(667, 375);
    renderTest("en");
    await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
    const tops = new Set(options().map((o) => Math.round(o.getBoundingClientRect().top)));
    expect(tops.size).toBe(1);
  });
});

describe("matrix test focus and scroll", () => {
  it("with main scrolled down, an answer focuses the heading and brings the matrix's top into view", async () => {
    await page.viewport(375, 400);
    renderTest("en");
    await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
    await userEvent.click(options()[0] as HTMLElement);
    main().scrollTop = main().scrollHeight;
    expect(matrix().getBoundingClientRect().top).toBeLessThan(main().getBoundingClientRect().top);
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    const focus = vi.spyOn(HTMLElement.prototype, "focus");

    await userEvent.click(submit("en"));
    await expect.poll(() => heading().textContent).toBe(format(en["test.progress"], { current: 2, max: 64 }));
    await expect.poll(() => document.activeElement).toBe(heading());

    const top = matrix().getBoundingClientRect().top;
    expect(top).toBeGreaterThanOrEqual(main().getBoundingClientRect().top - 0.5);
    expect(top).toBeLessThan(window.innerHeight);
    expect(window.scrollY).toBe(0);
    const onHeading = focus.mock.calls.filter((_, i) => focus.mock.contexts[i] === heading());
    expect(onHeading).toEqual([[{ preventScroll: true }]]);
    expect(scroll.mock.calls).toEqual([[{ block: "nearest" }]]);
    expect((scroll.mock.contexts[0] as Element).contains(matrix())).toBe(true);
  });
});

describe("matrix test keyboard hint", () => {
  it("shows with a fine pointer that hovers", async () => {
    await page.viewport(375, 667);
    expect(window.matchMedia("(hover: hover) and (pointer: fine)").matches).toBe(true);
    renderTest("en");
    expect(getComputedStyle(hint("en")).display).not.toBe("none");
  });

  it("is hidden on a touch screen", async () => {
    await page.viewport(375, 667);
    await commands.setTouch(true);
    expect(window.matchMedia("(hover: none)").matches).toBe(true);
    renderTest("en");
    expect(getComputedStyle(hint("en")).display).toBe("none");
    expectContained("en");
  });
});

describe("matrix test layout in the dark scheme", () => {
  it("375×667 still fits, and the item paints are the light scheme's", async () => {
    await page.viewport(375, 667);
    renderTest("ja");
    await expect.poll(() => matrix().getBoundingClientRect().height).toBeGreaterThan(0);
    const light = itemPaints();
    await commands.setColorScheme("dark");
    expect(window.matchMedia("(prefers-color-scheme: dark)").matches).toBe(true);
    expectContained("ja");
    expect(itemPaints()).toEqual(light);
    expect(light.every((v) => v !== "")).toBe(true);
  });
});
