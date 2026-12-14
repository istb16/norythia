// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RESULT_TTL_MS } from "../config.ts";
import type { LoadedData } from "../core/data/load.ts";
import { extendSession } from "../core/session/engine.ts";
import type { Norms, ReferenceId } from "../core/data/schemas.ts";
import { normsFixture, normsFixtureWith } from "../core/norms/testing.ts";
import { findCatalogViolations, findShortFormsWithoutNaming, REFERENCE_NAMES } from "../i18n/claims.ts";
import { format, type Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { useAppState } from "./AppState.tsx";
import { TopScreen } from "./TopScreen.tsx";
import { HISTORY_KEY, SESSION_KEY, recordCompletion, utcDay } from "../core/session/storage.ts";
import { MATRIX_ONLY, finishedSession, renderScreen, savedSession, shippedData } from "./testing.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const CATALOG = { ja, en } as const;

function withNorms(norms: Norms | null): LoadedData {
  const data = shippedData();
  return { ...data, scale: { ...data.scale, norms } };
}

function noteText(locale: Locale, norms: Norms | null): string | null {
  const { container } = renderScreen(<TopScreen />, { path: "/", data: withNorms(norms), locale });
  const text = container.querySelector("[data-norm-note]")?.textContent ?? null;
  cleanup();
  return text;
}

describe("TopScreen entries", () => {
  it("offers both versions with counts and minutes from the data", () => {
    renderScreen(<TopScreen />, { path: "/" });
    const standard = screen.getByRole("link", { name: en["top.start"] });
    const short = screen.getByRole("link", { name: en["top.startShort"] });
    expect(standard.getAttribute("href")).toBe("/start");
    expect(short.getAttribute("href")).toBe("/start/short");
    const note = (link: HTMLElement) =>
      document.getElementById(link.getAttribute("aria-describedby") ?? "")?.textContent ?? null;
    expect(note(standard)).toBe("Standard: 64 items, at most 32 minutes of answering");
    expect(note(short)).toBe("Short: 24 items, at most 12 minutes of answering");
    expect(screen.getByText(en["top.form.compare"])).toBeTruthy();
  });

  it("follows a modified shortItems", () => {
    const data = shippedData();
    const two = { ...data, model: { ...data.model, cat: { ...data.model.cat, shortItems: 16 } } };
    renderScreen(<TopScreen />, { path: "/", data: two, locale: "ja" });
    expect(screen.getByText("短縮版: 全 16 問、回答時間は最大 8 分")).toBeTruthy();
    expect(screen.getByText("通常版: 全 64 問、回答時間は最大 32 分")).toBeTruthy();
  });

  it("shows the expired-result notice when the flag is set", () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 1, 12) });
    try {
      const data = shippedData();
      const short = finishedSession(data, 5, "short");
      renderScreen(
        <>
          <ExtendButton />
          <TopScreen />
        </>,
        { path: "/", data, session: short },
      );
      expect(screen.queryByText(en["notice.resultExpired"])).toBeNull();
      vi.setSystemTime(short.updatedAt + RESULT_TTL_MS);
      fireEvent.click(screen.getByRole("button", { name: "Extend" }));
      expect(screen.getByRole("status").textContent).toBe(en["notice.resultExpired"]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("TopScreen discard", () => {
  it("removes the unfinished session and keeps the completion date record", () => {
    const data = shippedData();
    const session = savedSession(data);
    recordCompletion(utcDay(Date.now()), "short", Date.now());
    const record = localStorage.getItem(HISTORY_KEY);
    expect(record).not.toBeNull();
    // The one-test layout, where the discard button stands alone.
    renderScreen(<TopScreen />, { path: "/", data, session, tests: MATRIX_ONLY });
    expect(screen.getByText(en["top.resume.body"])).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: en["top.resume.discard"] }));
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem(HISTORY_KEY)).toBe(record);
    expect(screen.queryByText(en["top.resume.body"])).toBeNull();
  });
});

describe("TopScreen privacy statement", () => {
  it("states once that nothing is sent to a server, with no retention or delete copy", () => {
    const data = shippedData();
    for (const session of [null, finishedSession(data)]) {
      const label = session ? "finished" : "none";
      const { container } = renderScreen(<TopScreen />, { path: "/", data, session });
      expect(screen.getAllByText(en["top.intro"]), label).toHaveLength(1);
      expect(container.textContent?.match(/server/g), label).toHaveLength(1);
      expect(container.textContent, label).not.toMatch(/delete|24 hours|1 hour|shared device/i);
      expect(screen.queryByRole("button", { name: en["common.deleteData"] }), label).toBeNull();
      cleanup();
      localStorage.clear();

      const ja = renderScreen(<TopScreen />, { path: "/", data, session, locale: "ja" });
      expect(ja.container.textContent?.match(/サーバー/g), label).toHaveLength(1);
      cleanup();
      localStorage.clear();
    }
  });
});

/** Continues the session, as the result screen's button does. */
function ExtendButton() {
  const { data, session, commitSession } = useAppState();
  return (
    <button type="button" onClick={() => session && commitSession(extendSession(session, data, Date.now()))}>
      Extend
    </button>
  );
}

describe("TopScreen norm note", () => {
  it("is shown with a link to /sources when the scale has norms", () => {
    const { container } = renderScreen(<TopScreen />, { path: "/", data: withNorms(normsFixture()) });
    const note = container.querySelector("[data-norm-note]");
    expect(note?.textContent).toContain(en["norm.top.note"]);
    expect(screen.getByRole("link", { name: en["norm.top.link"] }).getAttribute("href")).toBe("/sources");
  });

  it("note", () => {
    const cases: readonly [Locale, readonly ReferenceId[], ReferenceId][] = [
      ["ja", ["jp", "us"], "jp"],
      ["en", ["jp", "us"], "us"],
      ["ja", ["us"], "us"],
      ["en", ["jp"], "jp"],
      ["ja", ["jp"], "jp"],
    ];
    for (const [locale, ids, expected] of cases) {
      const label = `${locale} ${ids.join("+")}`;
      const catalog = CATALOG[locale];
      const name = REFERENCE_NAMES[locale][expected];
      const text = noteText(locale, normsFixtureWith(ids)) ?? "";
      expect(text, label).toContain(catalog["norm.top.note"]);
      // The default reference of the display language is named.
      expect(text, label).toContain(format(catalog["norm.top.default"], { reference: name }));
      // The switch sentence only with two references.
      expect(text.includes(catalog["norm.top.switch"]), label).toBe(ids.length > 1);
      // The deviation sentence only in ja with the Japanese reference.
      const deviation = format(catalog["norm.top.deviation"], { reference: name });
      expect(text.includes(deviation), label).toBe(locale === "ja" && expected === "jp");
      expect(text, label).not.toMatch(/\{\w+\}/);
      if (!(locale === "ja" && expected === "jp")) expect(text, label).not.toMatch(/偏差値|deviation score/);
    }
  });

  it("note joins the sentences in order with the catalog separator", () => {
    const cases: readonly [Locale, readonly ReferenceId[], string][] = [
      [
        "ja",
        ["jp", "us"],
        ja["norm.top.note"] +
          format(ja["norm.top.default"], { reference: REFERENCE_NAMES.ja.jp }) +
          ja["norm.top.switch"] +
          format(ja["norm.top.deviation"], { reference: REFERENCE_NAMES.ja.jp }) +
          ja["norm.top.link"],
      ],
      [
        "en",
        ["jp", "us"],
        [
          en["norm.top.note"],
          format(en["norm.top.default"], { reference: REFERENCE_NAMES.en.us }),
          en["norm.top.switch"],
          en["norm.top.link"],
        ].join(" "),
      ],
      [
        "en",
        ["jp"],
        [
          en["norm.top.note"],
          format(en["norm.top.default"], { reference: REFERENCE_NAMES.en.jp }),
          en["norm.top.link"],
        ].join(" "),
      ],
    ];
    for (const [locale, ids, expected] of cases) {
      const text = noteText(locale, normsFixtureWith(ids));
      expect(text, `${locale} ${ids.join("+")}`).toBe(expected);
      // The combined paragraph passes the wording check of a general estimate text.
      expect(findCatalogViolations([["norm.top.note", text ?? ""]]), locale).toEqual([]);
      expect(findShortFormsWithoutNaming(text ?? ""), locale).toEqual([]);
    }
  });

  it("is absent when the scale has no norms", () => {
    for (const locale of ["ja", "en"] as const) {
      expect(noteText(locale, null)).toBeNull();
    }
    renderScreen(<TopScreen />, { path: "/", data: withNorms(null) });
    expect(screen.queryByText(en["norm.top.link"])).toBeNull();
  });
});

describe("TopScreen hero and guide (#19)", () => {
  /** The guide, once its chunk has loaded. */
  async function guide(): Promise<HTMLElement> {
    return (await screen.findByRole("heading", { level: 2, name: en["guide.abilities.heading"] })).closest("[data-top-guide]") as HTMLElement;
  }

  it("names how many tasks there are and which, from the registry", () => {
    const four = renderScreen(<TopScreen />, { path: "/" });
    const points = four.container.querySelector("[data-top-points]");
    expect(points?.textContent).toContain(format(en["top.point.tests"], { count: 4 }));
    for (const name of [en["test.matrix.name"], en["test.symmetrySpan.name"], en["test.mentalRotation.name"], en["test.symbolCoding.name"]]) {
      expect(points?.textContent).toContain(name);
    }
    expect(points?.querySelectorAll("li")).toHaveLength(3);
    cleanup();

    const one = renderScreen(<TopScreen />, { path: "/", tests: MATRIX_ONLY, locale: "ja" });
    const jaPoints = one.container.querySelector("[data-top-points]")?.textContent ?? "";
    expect(jaPoints).toContain(format(ja["top.point.tests"], { count: 1 }));
    expect(jaPoints).not.toContain(ja["test.symmetrySpan.name"]);
  });

  it("loads the guide with an ability line and an example for each registered test", async () => {
    renderScreen(<TopScreen />, { path: "/" });
    const root = await guide();
    expect([...root.querySelectorAll("[data-ability]")].map((li) => li.getAttribute("data-ability"))).toEqual([
      "matrix",
      "symmetry-span",
      "mental-rotation",
      "symbol-coding",
    ]);
    expect([...root.querySelectorAll("[data-guide-example]")].map((el) => el.getAttribute("data-guide-example"))).toEqual([
      "matrix",
      "symmetry-span",
      "mental-rotation",
      "symbol-coding",
    ]);
    expect(root.textContent).toContain(en["guide.examples.note"]);
    // The guide adds no links or buttons; the entries above stay the only controls.
    expect(root.querySelectorAll("a, button")).toHaveLength(0);
  });

  it("with the matrix test alone: its ability, the fluid reasoning panels and its example only", async () => {
    renderScreen(<TopScreen />, { path: "/", tests: MATRIX_ONLY });
    const root = await guide();
    expect(root.querySelectorAll("[data-ability]")).toHaveLength(1);
    expect(root.querySelector('[data-guide-figure="gf"]')).not.toBeNull();
    expect([...root.querySelectorAll("[data-guide-example]")].map((el) => el.getAttribute("data-guide-example"))).toEqual(["matrix"]);
  });

  it("gives every figure an accessible name, and hides only decorative drawings", async () => {
    for (const locale of ["en", "ja"] as const) {
      renderScreen(<TopScreen />, { path: "/", locale });
      const root = await screen.findByRole("heading", { level: 2, name: CATALOG[locale]["guide.abilities.heading"] }).then((h) => h.closest("[data-top-guide]") as HTMLElement);
      const figures = [...root.querySelectorAll("[data-guide-figure]")];
      expect(figures.map((f) => f.getAttribute("data-guide-figure")).sort()).toEqual(["gf", "matrix", "pattern", "recall", "square"]);
      for (const svg of root.querySelectorAll("svg")) {
        const named = svg.getAttribute("role") === "img" && (svg.getAttribute("aria-label") ?? "").length > 0;
        const insideNamed = svg.closest('[role="img"][aria-label]') !== null;
        expect(named || insideNamed || svg.getAttribute("aria-hidden") === "true", svg.outerHTML.slice(0, 80)).toBe(true);
        if (!named && !insideNamed) expect(svg.closest('[role="img"]')).toBeNull();
      }
      for (const el of root.querySelectorAll('[role="img"]')) {
        expect(el.getAttribute("aria-label") ?? "", locale).not.toMatch(/\{\w+\}|^$/);
      }
      // The rotation figures and the coding symbols are named.
      expect(root.querySelectorAll('[data-rotation] [role="img"]')).toHaveLength(3);
      expect(root.querySelectorAll('[data-guide-example="symbol-coding"] [role="img"]')).toHaveLength(4);
      cleanup();
    }
  });

  it("draws the span example's grid from the task's data", async () => {
    const { sspanShippedData, sspanSlot } = await import("./testing.tsx");
    const data = sspanShippedData();
    const wide = { ...data, model: { ...data.model, grid: { rows: 3, cols: 5 } } };
    renderScreen(<TopScreen />, { path: "/", others: [sspanSlot(wide)], tests: undefined });
    const root = await guide();
    const grid = root.querySelector('[data-guide-figure="square"]');
    expect(grid?.getAttribute("viewBox")).toBe("0 0 5 3");
    expect(root.querySelector('[data-guide-example="symmetry-span"]')?.textContent).toContain(format(en["guide.example.span.body"], { rows: 3, cols: 5 }));
  });

  it("passes the wording checks as one block per language", async () => {
    for (const locale of ["en", "ja"] as const) {
      renderScreen(<TopScreen />, { path: "/", locale });
      const root = await screen.findByRole("heading", { level: 2, name: CATALOG[locale]["guide.abilities.heading"] }).then((h) => h.closest("[data-top-guide]") as HTMLElement);
      expect(findCatalogViolations([["guide.block", root.textContent ?? ""]])).toEqual([]);
      expect(findShortFormsWithoutNaming(root.textContent ?? "")).toEqual([]);
      cleanup();
    }
  });
});
