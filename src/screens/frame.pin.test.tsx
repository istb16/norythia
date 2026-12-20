// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App.tsx";
import { RESULT_TTL_MS } from "../config.ts";
import { PREFS_KEY, SESSION_KEY, recordCompletion, utcDay } from "../core/session/storage.ts";
import type { Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { PINS } from "./frame.pins.ts";
import { MATRIX_ONLY, MIXED, finishedSession, savedSession, shippedData, preloadScreens } from "./testing.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

/**
 * The DOM of the top page and the result screen as the app rendered it before
 * the test registry existed. With only the matrix test registered, nothing a
 * taker sees may change.
 */

const NOW = Date.UTC(2026, 11, 2, 12);

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const CATALOG = { ja, en } as const;

/**
 * The top page without its explanation and end entry (#19): they load on
 * demand, so whether they have arrived depends on what ran before; they have
 * their own tests.
 */
function withoutGuide(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelector("[data-top-guide]")?.remove();
  copy.querySelector("[data-top-end]")?.remove();
  return copy.innerHTML;
}

async function renderApp(path: string, locale: Locale) {
  localStorage.setItem(PREFS_KEY, JSON.stringify({ locale }));
  window.history.replaceState(null, "", path);
  const data = shippedData();
  const view = render(<App loadData={() => Promise.resolve(data)} tests={MATRIX_ONLY} />);
  await screen.findByRole("heading", { level: 1 });
  return view;
}

type Scenario = (locale: Locale) => Promise<string>;

const SCENARIOS: Readonly<Record<string, Scenario>> = {
  "top idle": async (locale) => withoutGuide((await renderApp("/", locale)).container),
  "top in progress": async (locale) => {
    savedSession(shippedData(), 12345);
    return withoutGuide((await renderApp("/", locale)).container);
  },
  "top finished": async (locale) => {
    finishedSession(shippedData(), 12345, "standard", MIXED);
    return withoutGuide((await renderApp("/", locale)).container);
  },
  "top idle with a recent completion": async (locale) => {
    recordCompletion(utcDay(NOW) - 3, "short", NOW);
    return withoutGuide((await renderApp("/", locale)).container);
  },
  "top session discarded": async (locale) => {
    const session = savedSession(shippedData(), 12345);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, dataVersion: "older" }));
    return withoutGuide((await renderApp("/", locale)).container);
  },
  "top result expired": async (locale) => {
    const short = finishedSession(shippedData(), 5, "short", MIXED);
    const { container } = await renderApp("/result", locale);
    vi.setSystemTime(short.updatedAt + RESULT_TTL_MS);
    const label = CATALOG[locale]["result.extend.begin"].replace("{count}", "40");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: label }));
    });
    await screen.findByRole("heading", { level: 1, name: CATALOG[locale]["std.hero.title"] });
    return withoutGuide(container);
  },
  "result standard": async (locale) => {
    finishedSession(shippedData(), 12345, "standard", MIXED);
    return (await renderApp("/result", locale)).container.innerHTML;
  },
  "result short with the continue section": async (locale) => {
    finishedSession(shippedData(), 5, "short", MIXED);
    return (await renderApp("/result", locale)).container.innerHTML;
  },
};

/**
 * React's `useId` values come from a per-process counter, so they depend on
 * what rendered earlier in the file. Only their pairing matters (a label's
 * `for` and its control's `id`), so each distinct value is numbered by its
 * first appearance.
 */
function normalizeIds(html: string): string {
  const seen = new Map<string, number>();
  return html.replace(/_r_[0-9a-z]+_/g, (id) => {
    let n = seen.get(id);
    if (n === undefined) {
      n = seen.size;
      seen.set(id, n);
    }
    return `:id${n}:`;
  });
}

describe("normalizeIds", () => {
  it("keeps the pairing and drops the counter", () => {
    const a = '<label for="_r_a_"></label><select id="_r_a_" aria-describedby="_r_b_"></select>';
    const b = '<label for="_r_1f_"></label><select id="_r_1f_" aria-describedby="_r_2_"></select>';
    expect(normalizeIds(a)).toBe(normalizeIds(b));
    expect(normalizeIds(a)).toBe('<label for=":id0:"></label><select id=":id0:" aria-describedby=":id1:"></select>');
    // A broken pairing still shows.
    expect(normalizeIds('<label for="_r_a_"></label><select id="_r_b_">')).not.toBe(normalizeIds(a));
  });
});

/**
 * The footer's version line follows `package.json` and changes with every
 * release, so it is compared as a placeholder; everything around it stays
 * pinned.
 */
function normalizeVersion(html: string): string {
  return html.replace(/(<p class="[^"]*" data-app-version="true">)[^<]*(<\/p>)/g, "$1:version:$2");
}

describe("normalizeVersion", () => {
  it("drops only the version line's text", () => {
    const a = '<p class="_version_x" data-app-version="true">版 0.6.2</p><p>0.6.2</p>';
    const b = '<p class="_version_x" data-app-version="true">版 0.7.0</p><p>0.6.2</p>';
    expect(normalizeVersion(a)).toBe(normalizeVersion(b));
    expect(normalizeVersion(a)).toBe('<p class="_version_x" data-app-version="true">:version:</p><p>0.6.2</p>');
    // The line itself must still be there.
    expect(normalizeVersion("<p>0.6.2</p>")).not.toBe(normalizeVersion(a));
  });
});

const CASES = Object.keys(SCENARIOS).flatMap((name) => (["ja", "en"] as const).map((locale) => [name, locale] as const));

describe("pinned DOM with only the matrix test", () => {
  it.each(CASES)("%s (%s)", async (name, locale) => {
    const scenario = SCENARIOS[name];
    if (!scenario) throw new Error(name);
    const html = await scenario(locale);
    const pinned = PINS[`${name} (${locale})`];
    if (pinned === undefined) throw new Error(`no pin for ${name} (${locale})`);
    expect(normalizeVersion(normalizeIds(html))).toBe(normalizeVersion(normalizeIds(pinned)));
  });
});
