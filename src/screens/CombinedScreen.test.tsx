// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { SYMMETRY_SPAN } from "../battery/symmetry-span.tsx";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import manifestJson from "../../public/data/composite/manifest.json";
import modelJson from "../../public/data/composite/model.v1.json";
import { Frame } from "../Frame.tsx";
import { RunAdvance, RunContext, RunNext } from "./run/RunFrame.tsx";
import { RESULT_DAYS } from "../config.ts";
import { newRun, readRun, saveRun, withBegun, type Run } from "../core/battery/run.ts";
import { utcDay } from "../core/battery/store.ts";
import { playMrot } from "../core/mental-rotation/testing.ts";
import { playScode } from "../core/symbol-coding/testing.ts";
import { playVocab } from "../core/vocabulary/testing.ts";
import { playSspan } from "../core/symmetry-span/testing.ts";
import type { BaseSession } from "../core/battery/types.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { SspanStartScreen } from "./symmetry-span/SspanStartScreen.tsx";
import { StartScreen } from "./StartScreen.tsx";
import { MrotStartScreen } from "./mental-rotation/MrotStartScreen.tsx";
import { ScodeStartScreen } from "./symbol-coding/ScodeStartScreen.tsx";
import { VocabStartScreen } from "./vocabulary/VocabStartScreen.tsx";
import { CombinedScreen } from "./CombinedScreen.tsx";
import { TASK_LINES } from "./TopScreen.tsx";
import { resetCompositeData } from "./combined/CompositeCard.tsx";
import {
  finishedSession,
  mrotShippedData,
  mrotSlot,
  preloadScreens,
  renderScreen,
  scodeShippedData,
  scodeSlot,
  shippedData,
  sspanShippedData,
  sspanSlot,
  vocabShippedData,
  vocabSlot,
} from "./testing.tsx";
import type { Session } from "../core/session/engine.ts";
import { format, type Locale } from "../i18n/index.ts";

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

type Finished = {
  readonly matrix: Session;
  readonly sspan: BaseSession;
  readonly mrot: BaseSession;
  readonly scode: BaseSession;
  readonly vocab: BaseSession;
};

/** Every task finished, each in its short form where it has one (#18). */
function finishedAll(): Finished {
  const done = { completedDay: utcDay(NOW), updatedAt: NOW };
  return {
    matrix: finishedSession(shippedData(), 7, "short"),
    sspan: { ...playSspan(sspanShippedData(), 11, NOW - 3_600_000), ...done },
    mrot: { ...playMrot(mrotShippedData(), 12, NOW - 3_600_000, { form: "short", blocks: 2 }), ...done },
    scode: { ...playScode(scodeShippedData(), 13, NOW - 3_600_000, { responses: 50 }), ...done },
    vocab: { ...playVocab(vocabShippedData(), 14, NOW - 3_600_000, { form: "short" }), ...done },
  };
}

function render(ui: React.ReactNode, options: { readonly path?: string; readonly sessions?: Partial<Finished>; readonly locale?: Locale } = {}) {
  const s = options.sessions ?? {};
  return renderScreen(ui, {
    path: options.path ?? "/combined",
    session: s.matrix ?? null,
    locale: options.locale ?? "en",
    others: [
      sspanSlot(sspanShippedData(), s.sspan ?? null),
      mrotSlot(mrotShippedData(), s.mrot ?? null),
      scodeSlot(scodeShippedData(), s.scode ?? null),
      vocabSlot(vocabShippedData(), s.vocab ?? null),
    ],
  });
}

function combinedRun(sessions: Partial<Finished>): Run {
  let run = newRun(NOW - 60_000, true);
  if (sessions.matrix) run = withBegun(run, "matrix", sessions.matrix, NOW - 50_000);
  if (sessions.sspan) run = withBegun(run, "symmetry-span", sessions.sspan, NOW - 40_000);
  if (sessions.mrot) run = withBegun(run, "mental-rotation", sessions.mrot, NOW - 35_000);
  if (sessions.scode) run = withBegun(run, "symbol-coding", sessions.scode, NOW - 30_000);
  if (sessions.vocab) run = withBegun(run, "vocabulary", sessions.vocab, NOW - 25_000);
  return run;
}

describe("the standard mode, the estimated IQ test (#18)", () => {
  it("before the run: one line, the two checks for the whole run and one start (owner's decision 2026-12-21)", () => {
    render(<CombinedScreen />);
    expect(screen.getByRole("heading", { level: 1, name: en["std.run.title"] })).toBeTruthy();
    expect(document.querySelector("[data-run-minutes]")?.textContent).toBe(format(en["std.run.lead"], { count: 5, minutes: 35, sessionHours: 24 }));
    // The tasks are on the top page and in the run; here there is only the start (2026-12-25).
    expect(document.querySelectorAll("[data-run-row]")).toHaveLength(0);
    expect(document.querySelector("[data-run-conditions]")?.textContent).toBe(en["std.run.conditions"]);
    // Nothing is stored yet, and there is no run to end.
    expect(readRun()).toBeNull();
    expect(document.querySelectorAll("[data-run-start]")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: en["run.end"] })).toBeNull();
    const begin = document.querySelector("[data-run-begin]") as HTMLElement;
    const button = within(begin).getByRole("button", { name: en["std.run.begin"] }) as HTMLButtonElement;
    expect(button.className).toContain("large");
    expect(button.disabled).toBe(true);
    act(() => fireEvent.click(within(begin).getByRole("checkbox", { name: en["start.consent.adult"] })));
    expect(button.disabled).toBe(true);
    act(() => fireEvent.click(within(begin).getByRole("checkbox", { name: en["std.consent.unaided"] })));
    expect(button.disabled).toBe(false);
    const push = vi.spyOn(window.history, "pushState");
    act(() => fireEvent.click(button));
    // Replaced: the run comes back to this page at its end, so the history does not hold it twice.
    expect(push).not.toHaveBeenCalled();
    push.mockRestore();
    expect(readRun()).toMatchObject({ plan: "combined", consentedAt: NOW, tests: {} });
    // Straight to the figural task's standard form (the code's short form).
    expect(window.location.pathname).toBe("/start/short");
  });

  it("offers no start while a task is in progress outside the run", () => {
    const { matrix } = finishedAll();
    render(<CombinedScreen />, { sessions: { matrix: { ...matrix, status: "in-progress" } as Session } });
    expect(document.querySelector("[data-run-begin]")).toBeNull();
    expect(screen.getByText(en["run.top.busy"])).toBeTruthy();
  });

  it("each row's picture, and the bar of tasks done from the start (2026-12-18)", () => {
    saveRun(newRun(NOW, true));
    const { unmount } = render(<CombinedScreen />);
    expect(document.querySelector("[data-run-progress]")?.textContent).toBe(format(en["std.run.progress"], { done: 0, total: 5 }));
    unmount();

    const { matrix, sspan } = finishedAll();
    saveRun(combinedRun({ matrix, sspan }));
    render(<CombinedScreen />, { sessions: { matrix, sspan } });
    const bar = document.querySelector("[data-run-progress]") as HTMLElement;
    expect(bar.textContent).toBe(format(en["std.run.progress"], { done: 2, total: 5 }));
    const progress = within(bar).getByRole("progressbar", { name: en["std.run.progressLabel"] }) as HTMLProgressElement;
    expect([progress.value, progress.max]).toEqual([2, 5]);
    for (const row of document.querySelectorAll("[data-run-row]")) expect(row.querySelector(`[data-top-art="task-${row.getAttribute("data-run-row") ?? ""}"]`)).toBeTruthy();
  });

  it("in the Japanese display takes the four tasks shown there: about 30 minutes, no vocabulary", () => {
    render(<CombinedScreen />, { locale: "ja" });
    expect(document.querySelector("[data-run-minutes]")?.textContent).toBe(format(ja["std.run.lead"], { count: 4, minutes: 30, sessionHours: 24 }));
    cleanup();
    saveRun(newRun(NOW, true));
    render(<CombinedScreen />, { locale: "ja" });
    expect(document.querySelectorAll("[data-run-row]")).toHaveLength(4);
    expect(document.querySelector('[data-run-row="vocabulary"]')).toBeNull();
    expect(document.body.textContent).not.toContain(ja["test.vocabulary.name"]);
  });

  it("leads to the short form of a task that has one (#18)", () => {
    const { matrix } = finishedAll();
    saveRun(combinedRun({ matrix }));
    render(<CombinedScreen />, { sessions: { matrix } });
    const row = within(document.querySelector('[data-run-row="symmetry-span"]') as HTMLElement);
    expect(row.getByRole("link", { name: en["run.step.start"] }).getAttribute("href")).toBe(SYMMETRY_SPAN.roles.shortStartPath);
    expect(SYMMETRY_SPAN.roles.shortStartPath).toBe("/symmetry-span/start/short");
  });

  it("offers only the standard form of the figural task (the code's short form), without naming it (2026-12-20)", () => {
    saveRun(newRun(NOW, true));
    render(<CombinedScreen />);
    const row = within(document.querySelector('[data-run-row="matrix"]') as HTMLElement);
    expect(row.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([[en["run.step.start"], "/start/short"]]);
    expect(row.queryByText(en["form.short.name"], { exact: false })).toBeNull();
  });

  it("once every task is finished: the composite large, with its interval, each task's value and the way to its Standard form", async () => {
    const sessions = finishedAll();
    saveRun({ ...combinedRun(sessions), finishedAt: NOW - 30_000 });
    await act(async () => {
      render(<CombinedScreen />, { sessions });
    });
    expect(screen.getByRole("heading", { level: 1, name: en["std.run.doneTitle"] })).toBeTruthy();
    const card = await screen.findByRole("region", { name: en["std.result.iq"] });
    const iq = card.querySelector('[data-composite-value="iq"]') as HTMLElement;
    expect(iq.textContent).toMatch(/About 95% interval|Rough interval/);
    expect(card.querySelector('[data-composite-value="deviation"]')).toBeNull();
    // The value on its line: the display's two ends, the band from the interval's low end to its high end, and the dot inside it.
    const line = iq.querySelector('[data-composite-line="iq"]') as SVGSVGElement;
    expect(line.getAttribute("aria-hidden")).toBe("true");
    expect([...line.querySelectorAll("text")].map((t) => t.textContent)).toEqual(["55", "145"]);
    const band = line.querySelector("[data-composite-band]") as SVGRectElement;
    const dot = Number(line.querySelector("[data-composite-dot]")?.getAttribute("cx"));
    const lo = Number(band.getAttribute("x"));
    expect(dot).toBeGreaterThanOrEqual(lo);
    expect(dot).toBeLessThanOrEqual(lo + Number(band.getAttribute("width")));
    // Each task's value and links; the Standard form starts at the task's own start path.
    const tasks = [...card.querySelectorAll("[data-composite-task]")].map((li) => li.getAttribute("data-composite-task"));
    expect(tasks).toEqual(["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"]);
    const sspan = within(card.querySelector('[data-composite-task="symmetry-span"]') as HTMLElement);
    expect(sspan.getByRole("link", { name: `${en["std.result.standard"]} ${en["test.symmetrySpan.name"]}` }).getAttribute("href")).toBe("/symmetry-span/start");
    expect(sspan.getByRole("link", { name: `${en["std.result.details"]} ${en["test.symmetrySpan.name"]}` }).getAttribute("href")).toBe("/symmetry-span/result");
    // A task with no shorter form was already taken in full: no longer form to offer, only its result.
    const offered = [...card.querySelectorAll("[data-composite-task]")]
      .filter((li) => li.querySelector("[data-composite-standard]"))
      .map((li) => li.getAttribute("data-composite-task"));
    expect(offered).toEqual(["matrix", "symmetry-span", "mental-rotation", "vocabulary"]);
    const scode = within(card.querySelector('[data-composite-task="symbol-coding"]') as HTMLElement);
    expect(scode.getByRole("link", { name: `${en["std.result.details"]} ${en["test.symbolCoding.name"]}` }).getAttribute("href")).toBe("/symbol-coding/result");
    // The names, assumptions and limits are one step away, in the details.
    const more = card.querySelector("[data-composite-method]") as HTMLElement;
    // Each task's value is folded, below sharing (2026-12-25).
    expect((card.querySelector("[data-composite-tasks]") as HTMLDetailsElement).open).toBe(false);
    expect(within(more).getByText(en["composite.iq"])).toBeTruthy();
    expect(more.querySelector("[data-composite-assumptions]")?.textContent).toContain("0.4");
    expect(within(more).getByText(en["composite.experimental"])).toBeTruthy();
    // Each task counts with the weight of the form taken: here the symmetry span and symbol coding tasks' standard forms, the others' short ones.
    const w = modelJson.weights;
    const used = {
      matrix: w.matrix.short,
      "symmetry-span": w["symmetry-span"].standard,
      "mental-rotation": w["mental-rotation"].short,
      "symbol-coding": w["symbol-coding"].standard,
      vocabulary: w.vocabulary.short,
    };
    for (const [id, weight] of Object.entries(used)) {
      expect(more.querySelector(`[data-composite-weight="${id}"]`)?.textContent, id).toContain(`: ${weight.toFixed(1)}`);
    }
    // Sharing: the post text carries the composite as the card shows it, with the link to X's post screen and the image.
    const share = within(card.querySelector("[data-composite-share]") as HTMLElement);
    const text = (share.getByRole("textbox", { name: en["result.share.textLabel"] }) as HTMLTextAreaElement).value;
    const big = (iq.querySelector("p:nth-of-type(2)") as HTMLElement).textContent ?? "";
    expect(text.split("\n")[0]).toBe(en["std.share.line"]);
    expect(text).toContain(`${en["std.result.iq"]} ${big}`);
    expect(text).toContain(en["std.share.caution"]);
    expect(share.getByRole("link", { name: new RegExp(en["result.share.open"]) }).getAttribute("href")).toContain("https://x.com/intent/tweet?text=");
    expect(share.getByRole("button", { name: en["result.share.image.save"] })).toBeTruthy();
  });

  it("a task taken in its other form counts with that form's weight (2026-12-22)", async () => {
    const done = { completedDay: utcDay(NOW), updatedAt: NOW };
    const sessions: Finished = {
      ...finishedAll(),
      matrix: finishedSession(shippedData(), 7, "standard"),
      sspan: { ...playSspan(sspanShippedData(), 11, NOW - 3_600_000, undefined, undefined, undefined, "short"), ...done },
      mrot: { ...playMrot(mrotShippedData(), 12, NOW - 3_600_000), ...done },
      vocab: { ...playVocab(vocabShippedData(), 14, NOW - 3_600_000), ...done },
    };
    saveRun({ ...combinedRun(sessions), finishedAt: NOW - 30_000 });
    await act(async () => {
      render(<CombinedScreen />, { sessions });
    });
    const card = await screen.findByRole("region", { name: en["std.result.iq"] });
    const w = modelJson.weights;
    const used = { matrix: w.matrix.standard, "symmetry-span": w["symmetry-span"].short, "mental-rotation": w["mental-rotation"].standard, vocabulary: w.vocabulary.standard };
    for (const [id, weight] of Object.entries(used)) {
      expect(card.querySelector(`[data-composite-weight="${id}"]`)?.textContent, id).toContain(`: ${weight.toFixed(1)}`);
    }
  });

  it("the Japanese display adds the deviation-style value, from the four tasks shown there", async () => {
    const all = finishedAll();
    const sessions = { matrix: all.matrix, sspan: all.sspan, mrot: all.mrot, scode: all.scode };
    saveRun({ ...combinedRun(sessions), finishedAt: NOW - 30_000 });
    await act(async () => {
      render(<CombinedScreen />, { sessions, locale: "ja" });
    });
    const card = await screen.findByRole("region", { name: ja["std.result.iq"] });
    expect(card.querySelector('[data-composite-value="deviation"]')?.textContent).toContain(ja["std.result.deviation"]);
    expect(card.querySelectorAll("[data-composite-task]")).toHaveLength(4);
  });

  it("a composite whose data cannot load leaves a note and the tasks' values", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 404 })));
    const sessions = finishedAll();
    saveRun({ ...combinedRun(sessions), finishedAt: NOW - 30_000 });
    await act(async () => {
      render(<CombinedScreen />, { sessions });
    });
    expect(await screen.findByText(en["composite.loadFailed"])).toBeTruthy();
    expect(document.querySelectorAll("[data-composite-failed-task]")).toHaveLength(5);
    expect(document.querySelector("[data-run-row]")).toBeNull();
  });

  it("the next-task bar on a result page leads straight to the next task's start", () => {
    const sessions = finishedAll();
    saveRun(combinedRun({ matrix: sessions.matrix }));
    render(<RunNext />, { path: "/result", sessions: { matrix: sessions.matrix } });
    const nav = screen.getByRole("navigation", { name: en["std.next.label"] });
    expect(nav.getAttribute("data-run-next")).toBe("symmetry-span");
    expect(nav.textContent).toContain(format(en["std.next.body"], { name: en["test.symmetrySpan.name"] }));
    expect(within(nav).getByRole("link", { name: en["std.next.link"] }).getAttribute("href")).toBe("/symmetry-span/start/short");
  });

  it("a task finished in the run leads straight on: the next task's start, then the composite (owner's decision 2026-12-21)", () => {
    const sessions = finishedAll();
    saveRun(combinedRun({ matrix: sessions.matrix }));
    const first = render(<RunAdvance />, { path: "/combined/next", sessions: { matrix: sessions.matrix } });
    expect(window.location.pathname).toBe("/symmetry-span/start/short");
    first.unmount();
    // The Japanese display skips the vocabulary task: the last of its four leads to the composite.
    const four = { matrix: sessions.matrix, sspan: sessions.sspan, mrot: sessions.mrot, scode: sessions.scode };
    saveRun(combinedRun(four));
    const second = render(<RunAdvance />, { path: "/combined/next", sessions: four, locale: "ja" });
    expect(window.location.pathname).toBe("/combined");
    second.unmount();
    // Without a run: the run's page.
    localStorage.clear();
    render(<RunAdvance />, { path: "/combined/next" });
    expect(window.location.pathname).toBe("/combined");
  });

  it("a next task already in progress in the run is continued on its test page, never restarted from its start (#18)", () => {
    const sessions = finishedAll();
    const sspan = { ...sessions.sspan, status: "in-progress" } as BaseSession;
    saveRun(combinedRun({ matrix: sessions.matrix, sspan }));
    const bar = render(<RunNext />, { path: "/result", sessions: { matrix: sessions.matrix, sspan } });
    const nav = screen.getByRole("navigation", { name: en["std.next.label"] });
    expect(within(nav).getByRole("link", { name: en["std.next.link"] }).getAttribute("href")).toBe(SYMMETRY_SPAN.roles.testPath);
    bar.unmount();
    render(<RunAdvance />, { path: "/combined/next", sessions: { matrix: sessions.matrix, sspan } });
    expect(window.location.pathname).toBe(SYMMETRY_SPAN.roles.testPath);
  });

  it("the composite page offers no way to end the run", async () => {
    const sessions = finishedAll();
    saveRun({ ...combinedRun(sessions), finishedAt: NOW - 30_000 });
    await act(async () => {
      render(<CombinedScreen />, { sessions });
    });
    expect(screen.queryByRole("button", { name: en["run.end"] })).toBeNull();
  });

  it("a task's start page within the run is short, with its notices folded (2026-12-25)", () => {
    saveRun(newRun(NOW, true));
    const starts = [
      [<StartScreen key="m" mode="short" />, "/start/short", "std.task.matrix", "start.notice.vision"],
      [<SspanStartScreen key="s" form="short" />, "/symmetry-span/start/short", "std.task.symmetrySpan", "sspan.start.notice.vision"],
      [<MrotStartScreen key="r" form="short" />, "/mental-rotation/start/short", "std.task.mentalRotation", "mrot.start.notice.vision"],
      [<ScodeStartScreen key="c" />, "/symbol-coding/start", "std.task.symbolCoding", "scode.start.notice.vision"],
      [<VocabStartScreen key="v" form="short" />, "/vocabulary/start/short", "std.task.vocabulary", "vocab.start.notice.language"],
    ] as const;
    for (const [ui, path, title, notice] of starts) {
      const { unmount } = render(ui, { path });
      expect(screen.getByRole("heading", { level: 1, name: en[title] })).toBeTruthy();
      expect(document.querySelectorAll("[data-simple-points] li").length, path).toBeLessThanOrEqual(3);
      expect(document.body.textContent).not.toMatch(/\{\w+\}/);
      const details = document.querySelector("[data-simple-details]") as HTMLDetailsElement;
      expect(details.open).toBe(false);
      expect(details.textContent).toContain(en[notice]);
      act(() => fireEvent.click(screen.getByRole("button", { name: en["std.start.begin"] })));
      expect(window.location.pathname).toMatch(/practice$/);
      unmount();
    }
  });

  it("a task's start page within the run does not ask for the checks again", () => {
    saveRun(newRun(NOW, true));
    const first = render(<SspanStartScreen form="short" />, { path: "/symmetry-span/start/short" });
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect((screen.getByRole("button", { name: en["std.start.begin"] }) as HTMLButtonElement).disabled).toBe(false);
    first.unmount();
    // The figural task's start no longer names its form within the run.
    const second = render(<StartScreen mode="short" />, { path: "/start/short" });
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(document.body.textContent).not.toContain(en["form.short.name"]);
    second.unmount();
    // Its Detailed form, started while the run is open, keeps the full page: it names itself and recalls the checks.
    const detailed = render(<StartScreen mode="standard" />, { path: "/start" });
    expect(document.querySelector("[data-simple-start]")).toBeNull();
    expect(document.querySelector("[data-consent-covered]")?.textContent).toBe(en["std.consent.covered"]);
    expect(document.querySelector("[data-environment]")).not.toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(document.body.textContent).toContain(en["form.standard.name"]);
    detailed.unmount();
    // Once the run's last task is finished, a start page (a Detailed form from the composite, a retake) asks again.
    saveRun({ ...newRun(NOW - 60_000, true), finishedAt: NOW - 30_000 });
    const after = render(<StartScreen mode="standard" />, { path: "/start" });
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(document.querySelector("[data-consent-covered]")).toBeNull();
    after.unmount();
    // A run begun before the checks were given once (no consentedAt) still asks on each start page.
    saveRun(newRun(NOW));
    render(<SspanStartScreen form="short" />, { path: "/symmetry-span/start/short" });
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  });

  it("each row says in one line what the task asks, with its standard form's time, adding up to the total (2026-12-21)", () => {
    saveRun(newRun(NOW, true));
    render(<CombinedScreen />);
    let sum = 0;
    for (const row of document.querySelectorAll("[data-run-row]")) {
      const id = row.getAttribute("data-run-row") ?? "";
      const about = row.querySelector("[data-run-row-about]")?.textContent ?? "";
      const line = TASK_LINES[id];
      expect(line, id).toBeDefined();
      const match = /(\d+)/.exec(about);
      expect(match, id).not.toBeNull();
      const minutes = Number(match?.[1]);
      expect(about, id).toBe(format(en["std.row.about"], { line: en[line ?? "std.task.matrix"], minutes }));
      sum += minutes;
    }
    expect(sum).toBe(34);
  });

  it("says in one plain sentence why the interval is rough: answers given with the on-screen buttons", async () => {
    const all = finishedAll();
    const scode = { ...playScode(scodeShippedData(), 13, NOW - 3_600_000, { responses: 50, via: () => "p" }), completedDay: utcDay(NOW), updatedAt: NOW };
    const sessions = { ...all, scode };
    saveRun({ ...combinedRun(sessions), finishedAt: NOW });
    render(<CombinedScreen />, { sessions });
    await screen.findByText(en["std.result.reason.buttons"]);
    expect([...document.querySelectorAll("[data-composite-outside]")].map((p) => p.getAttribute("data-composite-outside"))).toEqual(["buttons"]);
  });

  it("the finished run says how long the result stays, and asks before going back to choose a mode", async () => {
    const sessions = finishedAll();
    saveRun({ ...combinedRun(sessions), finishedAt: NOW });
    // The value card loads on demand; the page answers clicks once it is there.
    await act(async () => {
      render(
        <Frame>
          <CombinedScreen />
        </Frame>,
        { sessions },
      );
    });
    const kept = document.querySelector("[data-result-kept]") as HTMLElement;
    expect(kept.textContent).toContain(format(en["result.kept.body"], { resultDays: RESULT_DAYS }));
    expect(within(kept).getByRole("button", { name: en["common.deleteData"] })).toBeTruthy();
    const again = document.querySelector("[data-run-again]") as HTMLElement;
    fireEvent.click(within(again).getAllByRole("button", { name: en["std.run.again"] })[0] as HTMLElement);
    expect(readRun()).not.toBeNull();
    const dialog = within(again).getByRole("dialog");
    expect(dialog.textContent).toContain(en["std.run.again.body"]);
    act(() => fireEvent.click(within(dialog).getByRole("button", { name: en["std.run.again"] })));
    expect(readRun()).toBeNull();
    expect(window.location.pathname).toBe("/");
    await act(async () => Promise.resolve());
  });

  it("a task's start page says which of the run's tasks it is, with the way back to the list (2026-12-21)", () => {
    // No run: nothing.
    const first = render(<RunContext />, { path: "/symmetry-span/start/short" });
    expect(document.querySelector("[data-run-context]")).toBeNull();
    first.unmount();

    const { matrix } = finishedAll();
    saveRun(combinedRun({ matrix }));
    const second = render(<RunContext />, { path: "/symmetry-span/start/short", sessions: { matrix } });
    const nav = screen.getByRole("navigation", { name: en["std.next.label"] });
    expect(nav.getAttribute("data-run-context")).toBe("symmetry-span");
    expect(nav.textContent).toContain(format(en["std.context.left"], { done: 1, total: 5, minutes: 25 }));
    expect(within(nav).getByRole("link", { name: en["std.context.back"] }).getAttribute("href")).toBe("/combined");
    second.unmount();

    // The Japanese display counts the four tasks shown there.
    const third = render(<RunContext />, { path: "/symbol-coding/start", sessions: { matrix }, locale: "ja" });
    expect(document.querySelector("[data-run-context]")?.textContent).toContain(format(ja["std.context.left"], { done: 1, total: 4, minutes: 20 }));
    third.unmount();

    // A finished task's start (its longer form) and a page that is not a start show nothing.
    const fourth = render(<RunContext />, { path: "/start", sessions: { matrix } });
    expect(document.querySelector("[data-run-context]")).toBeNull();
    fourth.unmount();
    render(<RunContext />, { path: "/combined", sessions: { matrix } });
    expect(document.querySelector("[data-run-context]")).toBeNull();
  });
});
