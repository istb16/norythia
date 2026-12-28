import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { AppRoutes } from "../App.tsx";
import { Frame } from "../Frame.tsx";
import { saveStoredSession } from "../core/battery/store.ts";
import { blockContent } from "../core/mental-rotation/content.ts";
import { MENTAL_ROTATION_CORE } from "../core/mental-rotation/definition.ts";
import { startBlock as startMrotBlock, startMrotSession, type MrotSession } from "../core/mental-rotation/engine.ts";
import { SYMBOL_CODING_CORE } from "../core/symbol-coding/definition.ts";
import { finishPractice, startBlock as startScodeBlock, startScodeSession, type ScodeSession } from "../core/symbol-coding/engine.ts";
import { SYMMETRY_SPAN_CORE } from "../core/symmetry-span/definition.ts";
import { startSspanSession, withProcessingLimit } from "../core/symmetry-span/engine.ts";
import type { Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { mrotShippedData, mrotSlot, preloadScreens, renderScreen, scodeShippedData, scodeSlot, sspanShippedData, sspanSlot } from "./testing.tsx";
import { mrotPaths } from "./mental-rotation/paths.ts";
import { scodePaths } from "./symbol-coding/paths.ts";
import { sspanPaths } from "./symmetry-span/paths.ts";

/**
 * The timed blocks of mental rotation and symbol coding in a real browser,
 * inside the frame as in the app: at a phone's size the time left and the
 * controls that answer stay in the viewport while the block runs, so nobody
 * has to scroll against the clock. jsdom has no layout, so this cannot be
 * checked there.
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

const CATALOG = { ja, en } as const;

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

function expectContained(parts: readonly (readonly [string, Element])[]): void {
  for (const [name, element] of parts) {
    expect(inViewport(element), `${name} inside ${window.innerWidth}×${window.innerHeight}`).toBe(true);
  }
  expect(window.scrollY).toBe(0);
}

const timeLeft = (label: string) => screen.getByRole("progressbar", { name: label });

const mrotData = mrotShippedData();

/** A seed whose first block has `alternatives` alternatives. */
function mrotSeed(alternatives: number): number {
  for (let seed = 1; seed < 10_000; seed++) if (blockContent(mrotData, seed, 0).alternatives === alternatives) return seed;
  throw new Error(`no seed opens with ${alternatives} alternatives`);
}

function renderMrot(locale: Locale, alternatives: number) {
  const now = Date.now();
  const session: MrotSession = startMrotBlock(startMrotSession(mrotData.manifest.dataVersion, mrotSeed(alternatives), now), mrotData, now);
  saveStoredSession(MENTAL_ROTATION_CORE, session, now);
  return renderScreen(
    <Frame>
      <AppRoutes />
    </Frame>,
    { path: mrotPaths.test, locale, others: [mrotSlot(mrotData, session)] },
  );
}

const scodeData = scodeShippedData();

function renderScode(locale: Locale) {
  const now = Date.now();
  const session: ScodeSession = startScodeBlock(finishPractice(startScodeSession(scodeData.manifest.dataVersion, 31, now)), scodeData.model, now);
  saveStoredSession(SYMBOL_CODING_CORE, session, now);
  return renderScreen(
    <Frame>
      <AppRoutes />
    </Frame>,
    { path: scodePaths.test, locale, others: [scodeSlot(scodeData, session)] },
  );
}

describe("timed blocks at a phone's size", () => {
  for (const locale of ["ja", "en"] as const) {
    for (const alternatives of [8, 2]) {
      it(`mental rotation, ${alternatives} alternatives, 375×667 (${locale}): the time left, the figures and Confirm fit`, async () => {
        await page.viewport(375, 667);
        renderMrot(locale, alternatives);
        await expect.poll(() => document.querySelectorAll("[data-alternative]").length).toBe(alternatives);
        const target = document.querySelector("[data-target]") as Element;
        await expect.poll(() => target.getBoundingClientRect().height).toBeGreaterThan(0);
        expectContained([
          ["time left", timeLeft(CATALOG[locale]["mrot.test.timer"])],
          ["target", target],
          ["confirm", screen.getByRole("button", { name: CATALOG[locale]["mrot.trial.confirm"] })],
          ...[...document.querySelectorAll("[data-alternative]")].map((el, i) => [`alternative ${i + 1}`, el] as const),
        ]);
        // The time left stays above the figures.
        expect(timeLeft(CATALOG[locale]["mrot.test.timer"]).getBoundingClientRect().bottom).toBeLessThanOrEqual(target.getBoundingClientRect().top);
      });
    }

    it(`symbol coding, 375×667 (${locale}): the time left, the key, the asked symbol and the keypad fit`, async () => {
      await page.viewport(375, 667);
      renderScode(locale);
      await expect.poll(() => document.querySelector("[data-keypad]")).not.toBeNull();
      const keypad = document.querySelector("[data-keypad]") as Element;
      expectContained([
        ["time left", timeLeft(CATALOG[locale]["scode.test.timer"])],
        ["key", document.querySelector("[data-legend]") as Element],
        ...[...keypad.querySelectorAll("button")].map((el) => [`keypad ${el.textContent}`, el] as const),
      ]);
    });
  }
});

describe("a mental rotation block before it starts", () => {
  it("the start page draws the example figures", async () => {
    await page.viewport(375, 667);
    renderScreen(
      <Frame>
        <AppRoutes />
      </Frame>,
      { path: mrotPaths.start, locale: "ja", others: [mrotSlot(mrotData, null)] },
    );
    await expect.poll(() => document.querySelectorAll("[data-rotation] [data-figure]").length).toBe(3);
    for (const figure of document.querySelectorAll("[data-rotation] [data-figure]")) expect(figure.getBoundingClientRect().height).toBeGreaterThan(60);
  });

  for (const [width, height] of [
    [1280, 1000],
    [375, 667],
  ] as const) {
    it(`${width}×${height}: the parts stay together at the top, with the button above the footer`, async () => {
      await page.viewport(width, height);
      const now = Date.now();
      const session = startMrotSession(mrotData.manifest.dataVersion, 1, now);
      saveStoredSession(MENTAL_ROTATION_CORE, session, now);
      renderScreen(
        <Frame>
          <AppRoutes />
        </Frame>,
        { path: mrotPaths.test, locale: "ja", others: [mrotSlot(mrotData, session)] },
      );
      await expect.poll(() => document.querySelector("[data-ready]")).not.toBeNull();
      const ready = document.querySelector("[data-ready]") as Element;
      const box = (element: Element) => element.getBoundingClientRect();
      // Nothing between the heading and the button is spread over the height of the page.
      const title = screen.getByRole("heading", { level: 1 });
      expect(box(ready).top - box(title).bottom).toBeLessThan(100);
      const parts = [...ready.children];
      parts.slice(1).forEach((part, i) => expect(box(part).top - box(parts[i] as Element).bottom).toBeLessThan(40));
      expect(box(ready).bottom - box(screen.getByRole("button", { name: ja["mrot.test.begin"] })).bottom).toBeLessThan(40);
      expect(box(screen.getByRole("button", { name: ja["mrot.test.begin"] })).bottom).toBeLessThan(box(document.querySelector("footer") as Element).top);
      expect(inViewport(screen.getByRole("button", { name: ja["mrot.test.begin"] }))).toBe(true);
    });
  }
});

const sspanData = sspanShippedData();

/** A symmetry span sitting on its practice, or on the test with the practice over. */
function renderSspan(locale: Locale, path: string) {
  const now = Date.now();
  const begun = startSspanSession(sspanData.manifest.dataVersion, 5, now, false, "short");
  // The deadline is the longest one, so a slow run of this test still answers in time.
  const session = path === sspanPaths.test ? withProcessingLimit(begun, sspanData.model.processingLimit.maxMs) : begun;
  saveStoredSession(SYMMETRY_SPAN_CORE, session, now);
  return renderScreen(
    <Frame>
      <AppRoutes />
    </Frame>,
    { path, locale, others: [sspanSlot(sspanData, session)] },
  );
}

describe("a symmetry span trial at a phone's size", () => {
  for (const locale of ["ja", "en"] as const) {
    for (const [width, height] of [
      [390, 664],
      [375, 667],
      [360, 640],
    ] as const) {
      it(`${width}×${height} (${locale}): the judgment's answers, then the grid and Submit of recall, fit`, { timeout: 15_000 }, async () => {
        await page.viewport(width, height);
        const text = CATALOG[locale];
        renderSspan(locale, sspanPaths.test);
        await expect.poll(() => screen.queryByRole("button", { name: text["sspan.test.begin"] })).not.toBeNull();
        screen.getByRole("button", { name: text["sspan.test.begin"] }).click();
        for (let i = 0; i < 2; i++) {
          await expect.poll(() => document.querySelector("[data-stage=judge]"), { timeout: 4000 }).not.toBeNull();
          const yes = screen.getByRole("button", { name: text["sspan.trial.yes"] });
          expectContained([
            ["pattern", document.querySelector("[data-pattern]") as Element],
            ["yes", yes],
            ["no", screen.getByRole("button", { name: text["sspan.trial.no"] })],
          ]);
          yes.click();
          await expect.poll(() => document.querySelector("[data-stage=judge]")).toBeNull();
        }
        await expect.poll(() => document.querySelector("[data-recall]"), { timeout: 4000 }).not.toBeNull();
        expectContained([
          ["grid", document.querySelector("[data-recall]") as Element],
          ["submit", screen.getByRole("button", { name: text["sspan.trial.recall.submit"] })],
        ]);
      });
    }

    it(`practice, 390×664 (${locale}): the grid and Submit of recall fit`, { timeout: 15_000 }, async () => {
      await page.viewport(390, 664);
      const text = CATALOG[locale];
      renderSspan(locale, sspanPaths.practice);
      await expect.poll(() => screen.queryByRole("button", { name: text["sspan.practice.start"] })).not.toBeNull();
      screen.getByRole("button", { name: text["sspan.practice.start"] }).click();
      await expect.poll(() => document.querySelector("[data-recall]"), { timeout: 6000 }).not.toBeNull();
      expectContained([
        ["grid", document.querySelector("[data-recall]") as Element],
        ["submit", screen.getByRole("button", { name: text["sspan.trial.recall.submit"] })],
      ]);
    });
  }
});

describe("mental rotation practice at a phone's size", () => {
  for (const locale of ["ja", "en"] as const) {
    it(`390×664 (${locale}): the figures and Confirm fit`, async () => {
      await page.viewport(390, 664);
      const now = Date.now();
      const session = startMrotSession(mrotData.manifest.dataVersion, 1, now);
      saveStoredSession(MENTAL_ROTATION_CORE, session, now);
      renderScreen(
        <Frame>
          <AppRoutes />
        </Frame>,
        { path: mrotPaths.practice, locale, others: [mrotSlot(mrotData, session)] },
      );
      await expect.poll(() => document.querySelector("[data-alternative]")).not.toBeNull();
      expectContained([
        ["target", document.querySelector("[data-target]") as Element],
        ["confirm", screen.getByRole("button", { name: CATALOG[locale]["mrot.trial.confirm"] })],
      ]);
    });
  }
});
