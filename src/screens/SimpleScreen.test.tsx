// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App.tsx";
import { RunAdvance, RunContext } from "./run/RunFrame.tsx";
import { newRun, readRun, saveRun, withBegun } from "../core/battery/run.ts";
import { RESULT_TTL_MS } from "../config.ts";
import { defaultReference, estimateNormed } from "../core/norms/norms.ts";
import { computeResult, type Session } from "../core/session/engine.ts";
import { findCatalogViolations } from "../i18n/claims.ts";
import { format, type Locale } from "../i18n/index.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { CombinedScreen } from "./CombinedScreen.tsx";
import { SimpleScreen } from "./SimpleScreen.tsx";
import { StartScreen } from "./StartScreen.tsx";
import { finishedSession, preloadScreens, renderScreen, retakeSession, savedSession, shippedData } from "./testing.tsx";

beforeAll(() => preloadScreens());

const NOW = Date.UTC(2026, 11, 25, 12);
const CATALOG = { ja, en } as const;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** The figural task's short form finished within the simple mode's run. */
function finishedRun(): Session {
  const matrix = finishedSession(shippedData(), 7, "short");
  saveRun({ ...withBegun(newRun(NOW - 60_000, true, "simple"), "matrix", matrix, NOW - 50_000), finishedAt: NOW });
  return matrix;
}

function renderDone(locale: Locale = "en") {
  const session = finishedRun();
  renderScreen(<SimpleScreen />, { path: "/simple", session, locale });
  return document.querySelector("[data-simple-result]") as HTMLElement;
}

describe("the simple mode (owner's decision 2026-12-25)", () => {
  it("before the run: the items and time, the two checks and one start, which leads to the 24-item form", () => {
    renderScreen(<SimpleScreen />, { path: "/simple" });
    expect(screen.getByRole("heading", { level: 1, name: en["std.simple.title"] })).toBeTruthy();
    expect(document.querySelector("[data-run-minutes]")?.textContent).toBe(format(en["std.simple.lead"], { count: 24, minutes: 8 }));
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    act(() => fireEvent.click(screen.getByRole("button", { name: en["std.run.begin"] })));
    expect(readRun()).toMatchObject({ plan: "simple", consentedAt: NOW, tests: {} });
    expect(window.location.pathname).toBe("/start/short");
  });

  it("its task's start page is the short one, without a place among tasks", () => {
    saveRun(newRun(NOW, true, "simple"));
    renderScreen(
      <>
        <RunContext />
        <StartScreen mode="short" />
      </>,
      { path: "/start/short" },
    );
    expect(document.querySelector("[data-simple-start]")).not.toBeNull();
    expect(document.querySelector("[data-run-context]")).toBeNull();
  });

  it("stopping it is worded for its one task, and says what stays only while answers exist", () => {
    saveRun(newRun(NOW, true, "simple"));
    renderScreen(<SimpleScreen />, { path: "/simple" });
    const note = format(en["std.simple.end.note"], { sessionHours: 24 });
    expect(screen.getByRole("button", { name: en["std.simple.end"] })).toBeTruthy();
    expect(screen.queryByText(note)).toBeNull();
    cleanup();
    const session = savedSession(shippedData(), 7, "short");
    saveRun(withBegun(newRun(NOW, true, "simple"), "matrix", session, NOW));
    renderScreen(<SimpleScreen />, { path: "/simple", session });
    expect(screen.getByText(note)).toBeTruthy();
    expect(screen.queryByText(en["run.end.note"])).toBeNull();
  });

  it("the finished task leads to the simple mode's result", () => {
    const session = finishedRun();
    renderScreen(<RunAdvance />, { path: "/combined/next", session });
    expect(window.location.pathname).toBe("/simple");
  });

  it("shows the value of the task's own result, with its interval, and shares the values alone", () => {
    for (const locale of ["en", "ja"] as const) {
      const card = renderDone(locale);
      const data = shippedData();
      const norms = data.scale.norms;
      const corrected = computeResult(finishedSession(data, 7, "short"), data).corrected;
      if (!norms || !corrected) throw new Error("the shipped scale has norms");
      const { iq, deviation } = estimateNormed(corrected, defaultReference(norms, locale).overall, norms);
      const catalog = CATALOG[locale];
      expect(card.querySelector('[data-composite-value="iq"]')?.textContent, locale).toContain(String(iq.value.value));
      expect(card.querySelector('[data-composite-value="iq"]')?.textContent, locale).toContain(String(iq.lo.value));
      expect(card.querySelector('[data-composite-value="deviation"]') !== null, locale).toBe(locale === "ja");
      const text = (within(card).getByRole("textbox") as HTMLTextAreaElement).value;
      expect(text).toContain(`${catalog["std.result.iq"]} `);
      expect(text).not.toMatch(/[()（）]/);
      expect(card.querySelector("[data-composite-share]")?.innerHTML, "the image names the figural task alone").not.toContain(catalog["std.share.image.title"]);
      if (locale === "ja") expect(text).toContain(String(deviation.value.value));
      const blocks = [...card.querySelectorAll("p, h3")].map((el) => el.textContent ?? "");
      expect(findCatalogViolations(blocks.map((b) => ["std.block", b] as const)), locale).toEqual([]);
      cleanup();
    }
  });

  it("says why the interval is rough in the same plain sentences as the normal mode", () => {
    const session = retakeSession(shippedData(), 7, "short");
    saveRun({ ...withBegun(newRun(NOW - 60_000, true, "simple"), "matrix", session, NOW - 50_000), finishedAt: NOW });
    renderScreen(<SimpleScreen />, { path: "/simple", session });
    expect([...document.querySelectorAll("[data-composite-outside]")].map((p) => p.textContent)).toEqual([en["std.result.reason.retake"]]);
  });

  it("goes on to the normal mode with the other tasks only, keeping the figural one", () => {
    const card = renderDone();
    const more = card.querySelector("[data-simple-more]") as HTMLElement;
    // 7 + 10 + 5 + 4 minutes, to the nearest 5: every task but the figural one.
    expect(more.textContent).toContain(format(en["std.simple.more.body"], { count: 4, minutes: 25 }));
    const before = readRun();
    act(() => fireEvent.click(within(more).getByRole("button", { name: en["std.simple.more.start"] })));
    expect(readRun()).toMatchObject({ plan: "combined", finishedAt: null, consentedAt: before?.consentedAt, tests: before?.tests });
  });

  it("the button leads straight to the next task's start page through the app's routes", async () => {
    const session = finishedRun();
    renderScreen(<AppRoutes />, { path: "/simple", session });
    const button = await screen.findByRole("button", { name: en["std.simple.more.start"] });
    await act(async () => {
      fireEvent.click(button);
      await Promise.resolve();
    });
    expect(window.location.pathname).toBe("/symmetry-span/start/short");
  });

  it("once the run has ended there is nothing to keep: the normal mode begins from its own page", () => {
    const card = renderDone();
    vi.setSystemTime(NOW + RESULT_TTL_MS);
    act(() => fireEvent.click(within(card).getByRole("button", { name: en["std.simple.more.start"] })));
    expect(readRun()?.plan).not.toBe("combined");
    expect(window.location.pathname).toBe("/combined");
  });

  it("each mode's page leads to the other's while the run is of that mode", () => {
    saveRun(newRun(NOW, true, "simple"));
    renderScreen(<CombinedScreen />, { path: "/combined" });
    expect(window.location.pathname).toBe("/simple");
    cleanup();
    saveRun(newRun(NOW, true, "combined"));
    renderScreen(<SimpleScreen />, { path: "/simple" });
    expect(window.location.pathname).toBe("/combined");
  });
});
