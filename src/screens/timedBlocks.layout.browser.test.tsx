import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { AppRoutes, Frame } from "../App.tsx";
import { saveStoredSession } from "../core/battery/store.ts";
import { blockContent } from "../core/mental-rotation/content.ts";
import { MENTAL_ROTATION_CORE } from "../core/mental-rotation/definition.ts";
import { startBlock as startMrotBlock, startMrotSession, type MrotSession } from "../core/mental-rotation/engine.ts";
import { SYMBOL_CODING_CORE } from "../core/symbol-coding/definition.ts";
import { finishPractice, startBlock as startScodeBlock, startScodeSession, type ScodeSession } from "../core/symbol-coding/engine.ts";
import type { Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { mrotShippedData, mrotSlot, preloadScreens, renderScreen, scodeShippedData, scodeSlot } from "./testing.tsx";
import { mrotPaths } from "./mental-rotation/paths.ts";
import { scodePaths } from "./symbol-coding/paths.ts";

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
