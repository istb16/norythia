// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { SYMMETRY_SPAN } from "../battery/symmetry-span.tsx";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import manifestJson from "../../public/data/composite/manifest.json";
import modelJson from "../../public/data/composite/model.v1.json";
import { RunNext } from "../App.tsx";
import { newRun, readRun, saveRun, withBegun, type Run } from "../core/battery/run.ts";
import { utcDay } from "../core/battery/store.ts";
import { playScode } from "../core/symbol-coding/testing.ts";
import { playSspan } from "../core/symmetry-span/testing.ts";
import type { BaseSession } from "../core/battery/types.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { BatteryScreen } from "./BatteryScreen.tsx";
import { CombinedScreen } from "./CombinedScreen.tsx";
import { resetCompositeData } from "./combined/CompositeCard.tsx";
import {
  finishedSession,
  mrotSlot,
  preloadScreens,
  renderScreen,
  scodeShippedData,
  scodeSlot,
  shippedData,
  sspanShippedData,
  sspanSlot,
  vocabSlot,
} from "./testing.tsx";
import type { Session } from "../core/session/engine.ts";
import type { Locale } from "../i18n/index.ts";

beforeAll(async () => {
  await preloadScreens();
});

const NOW = Date.UTC(2026, 11, 17, 12);
const COMPOSITE: Record<string, unknown> = { "/data/composite/manifest.json": manifestJson, "/data/composite/model.v1.json": modelJson };

beforeEach(() => {
  localStorage.clear();
  resetCompositeData();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubGlobal("fetch", (input: string) => {
    const body = COMPOSITE[input];
    return Promise.resolve(body === undefined ? new Response("", { status: 404 }) : new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } }));
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

type Finished = { readonly matrix: Session; readonly sspan: BaseSession; readonly scode: BaseSession };

function finishedThree(): Finished {
  const sspanData = sspanShippedData();
  const scodeData = scodeShippedData();
  return {
    matrix: finishedSession(shippedData(), 7, "short"),
    sspan: { ...playSspan(sspanData, 11, NOW - 3_600_000), completedDay: utcDay(NOW), updatedAt: NOW },
    scode: { ...playScode(scodeData, 13, NOW - 3_600_000, { responses: 50 }), completedDay: utcDay(NOW), updatedAt: NOW },
  };
}

function render(ui: React.ReactNode, options: { readonly path?: string; readonly sessions?: Partial<Finished>; readonly locale?: Locale } = {}) {
  const s = options.sessions ?? {};
  return renderScreen(ui, {
    path: options.path ?? "/combined",
    session: s.matrix ?? null,
    locale: options.locale ?? "en",
    others: [sspanSlot(sspanShippedData(), s.sspan ?? null), mrotSlot(), scodeSlot(scodeShippedData(), s.scode ?? null), vocabSlot()],
  });
}

function combinedRun(sessions: Partial<Finished>): Run {
  let run = newRun(NOW - 60_000, "combined");
  if (sessions.matrix) run = withBegun(run, "matrix", sessions.matrix, NOW - 50_000);
  if (sessions.sspan) run = withBegun(run, "symmetry-span", sessions.sspan, NOW - 40_000);
  if (sessions.scode) run = withBegun(run, "symbol-coding", sessions.scode, NOW - 30_000);
  return run;
}

describe("the combined mode (#18)", () => {
  it("before it begins: its three tasks' time, and a start that records the combined plan", () => {
    render(<CombinedScreen />);
    expect(screen.getByRole("heading", { level: 1, name: en["combined.title"] })).toBeTruthy();
    expect(document.querySelector("[data-run-minutes]")?.textContent).toBe(en["combined.minutes"].replace("{minutes}", "24"));
    act(() => fireEvent.click(screen.getByRole("button", { name: en["run.start"] })));
    expect(readRun()).toMatchObject({ plan: "combined", tests: {} });
    const rows = [...document.querySelectorAll("[data-run-row]")].map((row) => row.getAttribute("data-run-row"));
    expect(rows).toEqual(["matrix", "symmetry-span", "symbol-coding"]);
  });

  it("leads to the short form of a task that has one (#18)", () => {
    const { matrix } = finishedThree();
    saveRun(combinedRun({ matrix }));
    render(<CombinedScreen />, { sessions: { matrix } });
    const row = within(document.querySelector('[data-run-row="symmetry-span"]') as HTMLElement);
    expect(row.getByRole("link", { name: en["run.step.start"] }).getAttribute("href")).toBe(SYMMETRY_SPAN.roles.shortStartPath);
    expect(SYMMETRY_SPAN.roles.shortStartPath).toBe("/symmetry-span/start/short");
  });

  it("offers only the short form of the figural task", () => {
    saveRun(newRun(NOW, "combined"));
    render(<CombinedScreen />);
    const row = within(document.querySelector('[data-run-row="matrix"]') as HTMLElement);
    expect(row.getByRole("link", { name: en["top.startShort"] }).getAttribute("href")).toBe("/start/short");
    expect(row.queryByRole("link", { name: en["top.start"] })).toBeNull();
  });

  it("a run of every task is named here instead of rows, and the other way round", () => {
    saveRun(newRun(NOW));
    const { unmount } = render(<CombinedScreen />);
    expect(screen.getByText(en["combined.other.all"])).toBeTruthy();
    expect(document.querySelector("[data-run-row]")).toBeNull();
    expect(screen.getByRole("link", { name: en["run.top.continue"] }).getAttribute("href")).toBe("/battery");
    unmount();
    saveRun(newRun(NOW, "combined"));
    render(<BatteryScreen />, { path: "/battery" });
    expect(screen.getByText(en["run.other.combined"])).toBeTruthy();
    expect(screen.getByRole("link", { name: en["run.top.continue"] }).getAttribute("href")).toBe("/combined");
  });

  it("once the three tasks are finished: the composite with its interval, assumptions and notes", async () => {
    const sessions = finishedThree();
    saveRun({ ...combinedRun(sessions), finishedAt: NOW - 30_000 });
    await act(async () => {
      render(<CombinedScreen />, { sessions });
    });
    expect(screen.getByRole("heading", { level: 1, name: en["combined.summaryTitle"] })).toBeTruthy();
    const card = await screen.findByRole("region", { name: en["composite.heading"] });
    expect(within(card).getByText(en["composite.iq"])).toBeTruthy();
    expect(within(card).queryByText(en["composite.deviation"])).toBeNull();
    expect(card.querySelector('[data-norm="iq"]')?.textContent).toMatch(/interval/);
    expect(within(card).getByText(en["composite.experimental"])).toBeTruthy();
    expect(card.querySelector("[data-composite-assumptions]")?.textContent).toContain("0.4");
  });

  it("the Japanese display adds the deviation-style value", async () => {
    const sessions = finishedThree();
    saveRun({ ...combinedRun(sessions), finishedAt: NOW - 30_000 });
    await act(async () => {
      render(<CombinedScreen />, { sessions, locale: "ja" });
    });
    const card = await screen.findByRole("region", { name: ja["composite.heading"] });
    expect(within(card).getByText(ja["composite.deviation"])).toBeTruthy();
  });

  it("a composite whose data cannot load leaves a note and the tasks' values", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 404 })));
    const sessions = finishedThree();
    saveRun({ ...combinedRun(sessions), finishedAt: NOW - 30_000 });
    await act(async () => {
      render(<CombinedScreen />, { sessions });
    });
    expect(await screen.findByText(en["composite.loadFailed"])).toBeTruthy();
    expect(document.querySelectorAll("[data-run-row]")).toHaveLength(3);
  });

  it("the next-task bar on a result page leads back to the combined mode", () => {
    const sessions = finishedThree();
    saveRun(combinedRun({ matrix: sessions.matrix }));
    render(<RunNext />, { path: "/result", sessions: { matrix: sessions.matrix } });
    const nav = screen.getByRole("navigation", { name: en["run.next.label"] });
    expect(nav.getAttribute("data-run-next")).toBe("symmetry-span");
    expect(within(nav).getByRole("link", { name: en["combined.next.link"] }).getAttribute("href")).toBe("/combined");
  });
});
