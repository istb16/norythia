import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "../../styles/tokens.css";
import "../../styles/global.css";
import { AppRoutes } from "../../App.tsx";
import { sessionKey } from "../../core/battery/keys.ts";
import { saveStoredSession } from "../../core/battery/store.ts";
import { VOCAB_ID, VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { finishPractice, showWord, startTest, startVocabSession, type VocabSession } from "../../core/vocabulary/engine.ts";
import { preloadScreens, renderScreen, vocabShippedData, vocabSlot } from "../testing.tsx";
import { vocabPaths } from "./paths.ts";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
  }
}

const data = vocabShippedData();
const SEED = 2718;

function renderAt(path: string, session: VocabSession) {
  saveStoredSession(VOCABULARY_CORE, session, Date.now());
  return renderScreen(<AppRoutes />, { path, locale: "en", others: [vocabSlot(data, session)] });
}

/** A sitting with the first word shown now, as after a reload. */
const shown = () => showWord(startTest(finishPractice(startVocabSession(data.manifest.dataVersion, SEED, Date.now()))), data, Date.now());
const stored = (): VocabSession | null => {
  const raw = localStorage.getItem(sessionKey(VOCAB_ID));
  return raw === null ? null : (JSON.parse(raw) as VocabSession);
};
const optionButtons = () => [...document.querySelectorAll<HTMLButtonElement>("[data-option]")];

beforeEach(() => {
  localStorage.clear();
});
afterEach(async () => {
  cleanup();
  await commands.setColorScheme("light");
  await page.viewport(414, 896);
});

describe("a word in a real browser", () => {
  it("puts the focus on the first option, moves with Tab, and records the option chosen with Enter", async () => {
    renderAt(vocabPaths.test, shown());
    await expect.poll(() => document.activeElement?.getAttribute("data-option")).toBe("0");
    await userEvent.tab();
    expect(document.activeElement?.getAttribute("data-option")).toBe("1");
    const { outlineStyle } = getComputedStyle(document.activeElement as Element);
    expect(outlineStyle).not.toBe("none");
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => stored()?.responses.length).toBe(1);
    expect(stored()?.responses[0]?.choice).toBe(1);
  });

  it("lays the options side by side on a wide screen and wraps them on a narrow one", async () => {
    await page.viewport(1280, 800);
    renderAt(vocabPaths.test, shown());
    await expect.poll(() => optionButtons().length).toBe(4);
    const tops = () => new Set(optionButtons().map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(tops().size).toBe(1);
    await page.viewport(320, 640);
    await expect.poll(() => tops().size).toBeGreaterThan(1);
    // Nothing runs off the screen.
    for (const button of optionButtons()) expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(320);
  });

  it("draws the word and the options in the same colours in light and dark mode", async () => {
    renderAt(vocabPaths.test, shown());
    await expect.poll(() => document.querySelector("[data-word]")).not.toBeNull();
    const colours = () => {
      const word = getComputedStyle(document.querySelector("[data-word]") as Element);
      const option = getComputedStyle(optionButtons()[0] as Element);
      return [word.color, word.backgroundColor, option.color, option.backgroundColor];
    };
    const light = colours();
    await commands.setColorScheme("dark");
    expect(colours()).toEqual(light);
  });
});
