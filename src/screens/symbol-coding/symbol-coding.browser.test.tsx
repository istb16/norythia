import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "../../styles/tokens.css";
import "../../styles/global.css";
import { AppRoutes } from "../../App.tsx";
import { Shell } from "../../components/layout/Shell.tsx";
import { saveStoredSession, utcDay } from "../../core/battery/store.ts";
import { digitAt } from "../../core/symbol-coding/content.ts";
import { SCODE_ID, SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { blockLimitMs, finishPractice, startBlock, startScodeSession, type ScodeSession } from "../../core/symbol-coding/engine.ts";
import { playScode } from "../../core/symbol-coding/testing.ts";
import { sessionKey } from "../../core/battery/keys.ts";
import { format } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { renderScreen, scodeShippedData, scodeSlot, preloadScreens } from "../testing.tsx";
import { scodePaths } from "./paths.ts";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

declare module "vitest/browser" {
  interface BrowserCommands {
    setColorScheme: (scheme: "light" | "dark") => Promise<void>;
  }
}

const data = scodeShippedData();
const SEED = 2718;
const LIMIT = blockLimitMs(data.model);

function renderAt(path: string, session: ScodeSession, options: { shell?: boolean } = {}) {
  saveStoredSession(SYMBOL_CODING_CORE, session, Date.now());
  const routes = options.shell ? (
    <Shell>
      <AppRoutes />
    </Shell>
  ) : (
    <AppRoutes />
  );
  return renderScreen(routes, { path, locale: "en", others: [scodeSlot(data, session)] });
}

const running = () => startBlock(finishPractice(startScodeSession(data.manifest.dataVersion, SEED, Date.now())), data.model, Date.now());
const stored = (): ScodeSession | null => {
  const raw = localStorage.getItem(sessionKey(SCODE_ID));
  return raw === null ? null : (JSON.parse(raw) as ScodeSession);
};

beforeEach(() => {
  localStorage.clear();
});
afterEach(async () => {
  cleanup();
  await commands.setColorScheme("light");
  await page.viewport(414, 896);
});

describe("timed part in a real browser", () => {
  it("records digits typed on the keyboard and pressed on the keypad from the keyboard, and ignores other keys", async () => {
    renderAt(scodePaths.test, running());
    await expect.poll(() => document.querySelector("[data-keypad]")).not.toBeNull();
    await userEvent.keyboard(String(digitAt(SEED, 0)));
    await userEvent.keyboard("a");
    await expect.poll(() => stored()?.block?.responses.length).toBe(1);
    expect(stored()?.block?.responses[0]).toMatchObject({ digit: digitAt(SEED, 0), via: "k" });
    // A keypad button reached and pressed from the keyboard counts as the keypad; the key press itself is not read twice.
    const second = digitAt(SEED, 1);
    const button = within(screen.getByRole("group", { name: en["scode.trial.keypad"] })).getByRole("button", { name: String(second) });
    for (let i = 0; i < 20 && document.activeElement !== button; i++) await userEvent.tab();
    expect(document.activeElement).toBe(button);
    // Reached with Tab, so the keyboard focus ring applies; read it as values before the press.
    const { outlineStyle, outlineWidth } = getComputedStyle(button);
    expect(outlineStyle).not.toBe("none");
    expect(Number.parseFloat(outlineWidth)).toBeGreaterThan(0);
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => stored()?.block?.responses.length).toBe(2);
    expect(stored()?.block?.responses[1]).toMatchObject({ digit: second, via: "p" });
  });
});

describe("layout in a real browser", () => {
  it("keeps the key in one row on a 320 px wide screen, without sideways scrolling, and gives the keypad touch-sized buttons", async () => {
    await page.viewport(320, 640);
    const { container } = renderAt(scodePaths.test, running());
    await expect.poll(() => container.querySelectorAll("[data-legend-digit]").length).toBe(9);
    const items = [...container.querySelectorAll("[data-legend-digit]")];
    const tops = new Set(items.map((item) => Math.round(item.getBoundingClientRect().top)));
    expect(tops.size).toBe(1);
    for (const item of items) {
      const r = item.getBoundingClientRect();
      expect(r.width).toBeGreaterThan(0);
      expect(r.right).toBeLessThanOrEqual(320);
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
    for (const key of container.querySelectorAll("[data-key]")) {
      const r = key.getBoundingClientRect();
      expect(r.width).toBeGreaterThanOrEqual(44);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
    const target = container.querySelector("[data-target] svg")?.getBoundingClientRect();
    expect(target?.width).toBeGreaterThan(0);
  });

  it("keeps the asked symbol and the whole keypad on a 320 by 640 screen", async () => {
    await page.viewport(320, 640);
    // Inside the site's header and footer, as in the app.
    const { container } = renderAt(scodePaths.test, running(), { shell: true });
    await expect.poll(() => container.querySelectorAll("[data-key]").length).toBe(9);
    const keys = [...container.querySelectorAll("[data-key]")];
    const bottom = Math.max(...keys.map((key) => key.getBoundingClientRect().bottom));
    expect(bottom).toBeLessThanOrEqual(window.innerHeight);
    const hint = container.querySelector("[data-keypad] ~ p")?.getBoundingClientRect();
    expect(hint?.bottom).toBeLessThanOrEqual(window.innerHeight);
    const target = container.querySelector("[data-target] svg")?.getBoundingClientRect();
    expect(target?.width).toBeGreaterThan(0);
    expect(target?.bottom).toBeLessThanOrEqual(window.innerHeight);
  });

  it("paints the symbols the same in both colour schemes, ink on paper", async () => {
    await commands.setColorScheme("light");
    const { container } = renderAt(scodePaths.test, running());
    await expect.poll(() => container.querySelectorAll("svg[data-glyph]").length).toBe(10);
    const paints = () =>
      [...container.querySelectorAll("svg[data-glyph] line, svg[data-glyph] rect")].map((el) => {
        const style = getComputedStyle(el);
        return `${el.tagName}|${style.fill}|${style.stroke}`;
      });
    const light = paints();
    const line = getComputedStyle(container.querySelector("svg[data-glyph] line") as Element).stroke;
    const paper = getComputedStyle(container.querySelector("svg[data-glyph] rect") as Element).fill;
    expect(line).not.toBe(paper);
    await commands.setColorScheme("dark");
    expect(window.matchMedia("(prefers-color-scheme: dark)").matches).toBe(true);
    expect(paints()).toEqual(light);
  });
});

describe("details in a real browser", () => {
  it("chooses an age band from the keyboard and shows its row", async () => {
    const now = Date.now();
    const session: ScodeSession = { ...playScode(data, SEED, now - 10 * LIMIT, { responses: 50 }), updatedAt: now, completedDay: utcDay(now) };
    renderAt(scodePaths.details, session);
    const select = (await screen.findByRole("combobox", { name: en["scode.details.band.label"] })) as HTMLSelectElement;
    select.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => select.value).toBe("1");
    const band = data.scale.norms?.ageBands[0];
    await expect
      .poll(() => document.querySelector("[data-band-row]")?.textContent ?? "")
      .toContain(format(en["scode.details.band.rowHeading"], { ageMin: band?.ageMin ?? 0, ageMax: band?.ageMax ?? 0 }));
  });
});
