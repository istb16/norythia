// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../../App.tsx";
import { MENTAL_ROTATION } from "../../battery/mental-rotation.tsx";
import { TESTS } from "../../battery/registry.ts";
import { RETAKE_DAYS } from "../../config.ts";
import { historyKey, sessionKey } from "../../core/battery/keys.ts";
import { loadStoredSession, purgeStored, recordCompletionOf, saveStoredSession, utcDay } from "../../core/battery/store.ts";
import { isOutsideClaim } from "../../core/mental-rotation/conditions.ts";
import { blockContent, correctCount, practiceContent, type TrialContent } from "../../core/mental-rotation/content.ts";
import { MENTAL_ROTATION_CORE, MROT_ID } from "../../core/mental-rotation/definition.ts";
import { blockLimitMs, computeMrotResult, MROT_FORMS, startBlock, startMrotSession, type MrotSession } from "../../core/mental-rotation/engine.ts";
import { experimental, formLength, type MrotData } from "../../core/mental-rotation/schemas.ts";
import { PERFECT, playMrot, WRONG, type TrialPlay } from "../../core/mental-rotation/testing.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../../core/share/share.ts";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { startScodeSession } from "../../core/symbol-coding/engine.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { startVocabSession } from "../../core/vocabulary/engine.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { BLOCK_WARNING_LEFT_MS } from "../../components/ui/Timer.tsx";
import { format, type Translate } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import { formatDecimal, formatPercent, formatScoreBound } from "../format.ts";
import { SourcesScreen } from "../SourcesScreen.tsx";
import { mrotShippedData, mrotSlot, renderScreen, scodeShippedData, sspanSlot, preloadScreens, vocabShippedData } from "../testing.tsx";
import { mrotPaths } from "./paths.ts";
import { MrotDetailsScreen } from "./MrotDetailsScreen.tsx";
import { PRACTICE_ADVANCE_MS } from "../practiceAdvance.ts";
import { MrotPracticeScreen } from "./MrotPracticeScreen.tsx";
import { MrotResultScreen } from "./MrotResultScreen.tsx";
import { iqOf, thetaShare } from "../task/thetaResult.ts";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

const NOW = Date.UTC(2026, 11, 8, 12);
const SEED = 777;
const KEY = sessionKey(MROT_ID);
const data = mrotShippedData();
const LIMIT = blockLimitMs(data.model);
const TRIALS = formLength(data.items);
const MAX_SCORE = data.items.blocks.reduce((s, b) => s + b.trials * b.creditPerTrial, 0);

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "visibilityState");
  vi.useRealTimers();
});

/** Saves `session` and renders the routes at `path` with it as the stored state. */
function renderAt(path: string, session: MrotSession | null, options: { data?: MrotData; locale?: "en" | "ja" } = {}) {
  const d = options.data ?? data;
  if (session) saveStoredSession(MENTAL_ROTATION_CORE, session, Date.now());
  return renderScreen(<AppRoutes />, { path, others: [sspanSlot(), mrotSlot(d, session)], ...(options.locale ? { locale: options.locale } : {}) });
}

function stored(): MrotSession | null {
  const raw = localStorage.getItem(KEY);
  return raw === null ? null : (JSON.parse(raw) as MrotSession);
}

/** A mouse press: the pointer press, then the click (practice moves on by itself only after a pointer answer). */
const press = (element: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(element);
    fireEvent.click(element);
  });
const click = (name: string) => press(screen.getByRole("button", { name }));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const alternative = (i: number) => screen.getByRole("button", { name: format(en["mrot.trial.alternative"], { n: i + 1 }) });
const select = (indexes: readonly number[]) => {
  for (const i of indexes) press(alternative(i));
};
const correctOf = (trial: TrialContent) => trial.alternatives.flatMap((a, i) => (a.mirrored ? [] : [i]));

/** A finished sitting played well before now, so every stored time is in the past. */
const done = (play: TrialPlay = PERFECT, options: { trials?: number; stepMs?: number } = {}): MrotSession => ({
  ...playMrot(data, SEED, NOW - 10 * LIMIT, { play, ...options }),
  updatedAt: NOW,
  completedDay: utcDay(NOW),
});

describe("start", () => {
  it("needs both consents, shows the environment sentence, states the device limit, and begins a session at practice", () => {
    const { container } = renderAt(mrotPaths.start, null);
    expect(container.querySelector('[data-notice="mrot.start.notice.device"]')?.textContent).toBe(en["mrot.start.notice.device"]);
    const begin = screen.getByRole("button", { name: en["mrot.start.begin"] }) as HTMLButtonElement;
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(2);
    expect(screen.queryByRole("checkbox", { name: /quiet place/ })).toBeNull();
    expect(screen.getByText(en["start.environment"]).nextElementSibling?.contains(begin)).toBe(true);
    expect(begin.disabled).toBe(true);
    act(() => fireEvent.click(boxes[0]!));
    expect(begin.disabled).toBe(true);
    act(() => fireEvent.click(boxes[0]!));
    act(() => fireEvent.click(boxes[1]!));
    expect(begin.disabled).toBe(true);
    act(() => fireEvent.click(boxes[0]!));
    expect(begin.disabled).toBe(false);
    click(en["mrot.start.begin"]);
    expect(window.location.pathname).toBe(mrotPaths.practice);
    expect(stored()).toMatchObject({ blocks: [], current: { block: 0, phase: "ready" }, retake: false });
  });

  it("fills the length and the time limit from the data", () => {
    const { container } = renderAt(mrotPaths.start, null);
    const blocks = container.querySelector('[data-notice="mrot.start.notice.blocks"]')?.textContent;
    expect(blocks).toBe(format(en["mrot.start.notice.blocks"], { blocks: data.items.blocks.length, count: TRIALS, blockSeconds: LIMIT / 1000 }));
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });
});

describe("short form (#18)", () => {
  it("its start says it is the short form with its block and trial counts, and begins a short sitting", () => {
    const { container } = renderAt(mrotPaths.startShort, null);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["mrot.start.titleShort"]);
    expect(container.querySelector("[data-form-short]")?.textContent).toBe(en["task.start.short"]);
    expect(container.querySelector('[data-notice="mrot.start.notice.blocks"]')?.textContent).toBe(
      format(en["mrot.start.notice.blocks"], { blocks: 2, count: formLength(data.items, "short"), blockSeconds: LIMIT / 1000 }),
    );
    expect(container.querySelector('[data-notice="mrot.start.notice.duration"]')?.textContent).toBe(format(en["mrot.start.notice.duration"], { minutes: data.model.short.estimatedMinutes }));
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    click(en["mrot.start.begin"]);
    expect(window.location.pathname).toBe(mrotPaths.practice);
    expect(stored()?.form).toBe("short");
  });

  it("the test screen counts two blocks, and the result names the form with the short form's score range", () => {
    const begun = startMrotSession(data.manifest.dataVersion, SEED, NOW, false, "short");
    const { container, unmount } = renderAt(mrotPaths.test, begun);
    expect(container.textContent).toContain(format(en["mrot.test.progress"], { current: 1, max: 2 }));
    unmount();
    localStorage.clear();
    const finished = { ...playMrot(data, SEED, NOW, { form: "short" }), completedDay: utcDay(NOW) };
    const result = renderAt(mrotPaths.result, finished);
    expect(result.container.querySelector('[data-form="short"]')?.textContent).toBe(format(en["task.form.taken"], { version: en["form.short.name"] }));
    const max = data.items.blocks.filter((b) => b.id === "2-mixed" || b.id === "8-mixed").reduce((sum, b) => sum + b.trials * b.creditPerTrial, 0);
    expect(result.container.querySelector("[data-selections]")?.textContent).toContain(String(max));
    expect(MROT_FORMS).toEqual(["standard", "short"]);
    expect(MENTAL_ROTATION.roles.shortStartPath).toBe(mrotPaths.startShort);
  });
});

describe("retake", () => {
  const begin = () => {
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    click(en["mrot.start.begin"]);
  };

  it("a record of finishing this task marks the start screen and the session as a retake", () => {
    expect(recordCompletionOf(MENTAL_ROTATION_CORE, utcDay(NOW), MROT_FORMS[0], NOW)).toBe(true);
    renderAt(mrotPaths.start, null);
    expect(document.querySelector("[data-retake-notice]")).not.toBeNull();
    begin();
    expect(stored()?.retake).toBe(true);
  });

  it("a record of another task only does not", () => {
    expect(recordCompletionOf(MATRIX_CORE, utcDay(NOW), "standard", NOW)).toBe(true);
    expect(recordCompletionOf(SYMMETRY_SPAN_CORE, utcDay(NOW), "standard", NOW)).toBe(true);
    renderAt(mrotPaths.start, null);
    expect(document.querySelector("[data-retake-notice]")).toBeNull();
    begin();
    expect(stored()?.retake).toBe(false);
  });
});

describe("practice", () => {
  const practice = practiceContent(data, SEED, data.model.practice.trials);

  it("runs the untimed trials with right and wrong in text, and changes nothing stored", () => {
    const session = startMrotSession(data.manifest.dataVersion, SEED, NOW);
    renderAt(mrotPaths.practice, session);
    const before = localStorage.getItem(KEY);
    expect(practice).toHaveLength(data.model.practice.trials);
    expect(new Set(practice.map((b) => b.id)).size).toBe(practice.length);
    practice.forEach((block, i) => {
      const trial = block.trials[0] as TrialContent;
      expect(screen.getByText(format(en["mrot.practice.progress"], { current: i + 1, total: practice.length }))).toBeTruthy();
      // The first trial is answered with one mirrored alternative, the others correctly.
      const wrong = trial.alternatives.findIndex((a) => a.mirrored);
      const picks = i === 0 ? [wrong] : correctOf(trial);
      select(picks);
      for (const p of picks) expect(alternative(p).getAttribute("aria-pressed")).toBe("true");
      advance(60_000);
      click(en["mrot.trial.confirm"]);
      const score = i === 0 ? 0 : correctCount(block);
      expect(screen.getByRole("status").textContent).toBe(
        format(en["mrot.practice.feedback"], { selected: picks.length, correct: score, needed: correctCount(block) }),
      );
      const reveal = [...document.querySelectorAll("[data-reveal]")].map((b) => b.getAttribute("data-reveal"));
      if (i === 0) expect(reveal).toEqual(expect.arrayContaining(["mrot.trial.wrong", "mrot.trial.correctMissed"]));
      else expect(reveal.every((r) => r === "mrot.trial.correct")).toBe(true);
      expect(screen.getAllByText(i === 0 ? en["mrot.trial.wrong"] : en["mrot.trial.correct"]).length).toBeGreaterThan(0);
      click(en["mrot.practice.next"]);
    });
    // Straight to the test's ready screen, with no page in between (2026-12-25).
    expect(localStorage.getItem(KEY)).toBe(before);
    expect(window.location.pathname).toBe(mrotPaths.test);
  });

  it("moves on by itself after a fully right answer and waits after a wrong one", () => {
    renderAt(mrotPaths.practice, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    const progress = (i: number) => screen.queryByText(format(en["mrot.practice.progress"], { current: i, total: practice.length }));
    const first = practice[0]?.trials[0] as TrialContent;
    select([first.alternatives.findIndex((a) => a.mirrored)]);
    click(en["mrot.trial.confirm"]);
    advance(PRACTICE_ADVANCE_MS * 5);
    expect(progress(1)).toBeTruthy();
    click(en["mrot.practice.next"]);
    const second = practice[1]?.trials[0] as TrialContent;
    select(correctOf(second));
    click(en["mrot.trial.confirm"]);
    advance(PRACTICE_ADVANCE_MS - 1);
    expect(progress(2)).toBeTruthy();
    advance(1);
    expect(progress(3) !== null || window.location.pathname === mrotPaths.test).toBe(true);
    expect(screen.queryByRole("button", { name: en["mrot.practice.next"] })).toBeNull();
  });

  it("does not select more alternatives than are correct", () => {
    renderAt(mrotPaths.practice, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    const trial = practice[0]?.trials[0] as TrialContent;
    const all = trial.alternatives.map((_, i) => i);
    select(all);
    const pressed = all.filter((i) => alternative(i).getAttribute("aria-pressed") === "true");
    expect(pressed).toHaveLength(correctCount({ alternatives: trial.alternatives.length }));
    // Unselecting frees a place.
    select([pressed[0] as number]);
    expect(alternative(pressed[0] as number).getAttribute("aria-pressed")).toBe("false");
  });

  it("goes to the test once a block has started, so going back during a block does not reopen practice (#75)", () => {
    const running = startBlock(startMrotSession(data.manifest.dataVersion, SEED, NOW - 5_000), data, NOW - 5_000);
    renderAt(mrotPaths.practice, running);
    expect(window.location.pathname).toBe(mrotPaths.test);
    const block = stored()?.blocks[0];
    // The block goes on: same start and deadline, no answer lost.
    expect(block).toMatchObject({ startedAt: running.blocks[0]?.startedAt, deadlineAt: running.blocks[0]?.deadlineAt, trials: [] });
  });
});

describe("figures", () => {
  it("draws the target and every alternative as SVG polygons with classes only", () => {
    const session = startBlock(startMrotSession(data.manifest.dataVersion, SEED, NOW), data, NOW);
    const { container } = renderAt(mrotPaths.test, session);
    const content = blockContent(data, SEED, 0);
    const svgs = container.querySelectorAll("svg[data-figure]");
    expect(svgs).toHaveLength(1 + content.alternatives);
    for (const svg of svgs) {
      expect(svg.querySelectorAll("polygon").length).toBeGreaterThan(0);
      for (const el of svg.querySelectorAll("*")) {
        expect(el.hasAttribute("style")).toBe(false);
        expect(el.hasAttribute("fill")).toBe(false);
      }
    }
    expect(screen.getByRole("img", { name: en["mrot.trial.target"] })).toBeTruthy();
    expect(container.querySelectorAll("[data-alternative]")).toHaveLength(content.alternatives);
  });

  it("keeps the pairs of a paired block side by side", () => {
    const position = [0, 1, 2, 3].find((p) => blockContent(data, SEED, p).id === "8-paired") as number;
    let session = startMrotSession(data.manifest.dataVersion, SEED, NOW - 10 * LIMIT);
    for (let b = 0; b < position; b++) session = { ...playMrot(data, SEED, NOW - 10 * LIMIT, { blocks: b + 1 }) };
    session = startBlock(session, data, NOW);
    const { container } = renderAt(mrotPaths.test, session);
    const pairs = container.querySelectorAll("[data-pair]");
    expect(pairs).toHaveLength(4);
    for (const pair of pairs) expect(pair.querySelectorAll("[data-alternative]")).toHaveLength(2);
  });
});

describe("test screen", () => {
  const begin = () => click(en["mrot.test.begin"]);
  const first = blockContent(data, SEED, 0);

  it("starts a block, stores its times once, and records a trial with its time", () => {
    renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    expect(screen.getByText(format(en["mrot.test.ready"], {
      trials: first.trials.length,
      alternatives: first.alternatives,
      correct: correctCount(first),
      blockSeconds: LIMIT / 1000,
    }))).toBeTruthy();
    begin();
    const block = stored()?.blocks[0];
    expect(block).toMatchObject({ index: 0, id: first.id, startedAt: NOW, deadlineAt: NOW + LIMIT, hidden: 0, clock: 0, trials: [] });
    advance(1500);
    select(correctOf(first.trials[0] as TrialContent));
    click(en["mrot.trial.confirm"]);
    const after = stored()?.blocks[0];
    expect(after?.trials).toHaveLength(1);
    expect(after?.trials[0]?.atMs).toBe(1500);
    expect(after?.startedAt).toBe(NOW);
    expect(after?.hidden).toBe(0);
    expect(after?.clock).toBe(0);
    const timer = screen.getByRole("progressbar", { name: en["mrot.test.timer"] }) as HTMLProgressElement;
    expect(timer.max).toBe(LIMIT);
  });

  it("moves the focus to the first alternative of the next trial after Confirm", async () => {
    renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    begin();
    await act(async () => {
      await Promise.resolve();
    });
    advance(1500);
    select(correctOf(first.trials[0] as TrialContent));
    const confirm = screen.getByRole("button", { name: en["mrot.trial.confirm"] });
    act(() => confirm.focus());
    act(() => fireEvent.click(confirm));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText(format(en["mrot.test.trial"], { current: 2, max: first.trials.length }))).toBeTruthy();
    expect(document.activeElement).toBe(alternative(0));
  });

  it("announces the time left once, politely, near the end of a block", () => {
    const { container } = renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    begin();
    const region = () => container.querySelector('[data-live="timer"]');
    expect(region()?.getAttribute("aria-live")).toBe("polite");
    advance(LIMIT - BLOCK_WARNING_LEFT_MS - 500);
    expect(region()?.textContent).toBe("");
    advance(1000);
    const text = format(en["test.timer.announce"], { seconds: BLOCK_WARNING_LEFT_MS / 1000 });
    expect(region()?.textContent).toBe(text);
    advance(5000);
    expect(region()?.textContent).toBe(text);
  });

  it("does not announce every selection; the alternatives carry their pressed state", () => {
    const { container } = renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    begin();
    expect(container.querySelector("[data-count]")?.closest("[aria-live]")).toBeNull();
    select([0]);
    expect(alternative(0).getAttribute("aria-pressed")).toBe("true");
  });

  it("ends the block at its deadline and keeps the selections of the open trial", () => {
    renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    begin();
    advance(1000);
    const pick = correctOf(first.trials[0] as TrialContent)[0] as number;
    select([pick]);
    advance(LIMIT - 1000 - 1);
    expect(stored()?.current).toEqual({ block: 0, phase: "running" });
    advance(TICK_MARGIN);
    expect(stored()?.current).toEqual({ block: 1, phase: "ready" });
    expect(stored()?.blocks[0]?.open).toMatch(/1/);
    expect(stored()?.blocks[0]?.trials).toHaveLength(0);
    expect(document.querySelector("[data-previous-done]")?.textContent).toBe(en["mrot.test.previousDone"]);
  });

  it("a reload during a block counts one interruption and does not stop the clock", () => {
    const session = startBlock(startMrotSession(data.manifest.dataVersion, SEED, NOW - 5000), data, NOW - 5000);
    renderAt(mrotPaths.test, session);
    advance(1);
    expect(stored()?.blocks[0]?.hidden).toBe(1);
    expect(stored()?.blocks[0]?.startedAt).toBe(NOW - 5000);
    advance(LIMIT - 5000 - TICK_MARGIN);
    expect(stored()?.current?.phase).toBe("running");
    advance(2 * TICK_MARGIN);
    expect(stored()?.current).toEqual({ block: 1, phase: "ready" });
    expect(stored()?.blocks[0]?.hidden).toBe(1);
  });

  it("a block whose deadline passed while away ends on mount", () => {
    const session = startBlock(startMrotSession(data.manifest.dataVersion, SEED, NOW - LIMIT - 10), data, NOW - LIMIT - 10);
    renderAt(mrotPaths.test, session);
    advance(1);
    expect(stored()?.current).toEqual({ block: 1, phase: "ready" });
    expect(stored()?.blocks[0]?.trials).toHaveLength(0);
  });

  it("a hidden page counts an interruption each time it is hidden", () => {
    renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    begin();
    advance(500);
    const hide = (state: "hidden" | "visible") => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
    };
    hide("hidden");
    hide("visible");
    hide("hidden");
    hide("visible");
    expect(stored()?.blocks[0]?.hidden).toBe(2);
  });

  it("shows the save-failed notice when storage refuses a write, and keeps the sitting going", () => {
    renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    expect(screen.queryByRole("alert")).toBeNull();
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    try {
      begin();
      expect(screen.getByRole("alert").textContent).toBe(en["test.saveFailed"]);
      expect(screen.getByRole("progressbar", { name: en["mrot.test.timer"] })).toBeTruthy();
    } finally {
      setItem.mockRestore();
    }
  });

  it("a reload counts one interruption even though the unloading page is reported hidden", () => {
    const session = startBlock(startMrotSession(data.manifest.dataVersion, SEED, NOW - 5000), data, NOW - 5000);
    renderAt(mrotPaths.test, session);
    advance(1);
    expect(stored()?.blocks[0]?.hidden).toBe(1);
    // The page unloads: pagehide, then the visibility change to hidden.
    act(() => void window.dispatchEvent(new Event("pagehide")));
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(stored()?.blocks[0]?.hidden).toBe(1);
  });

  it("a page shown again from the back/forward cache counts the time it was hidden once", () => {
    renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    begin();
    advance(500);
    act(() => void window.dispatchEvent(new Event("pagehide")));
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(stored()?.blocks[0]?.hidden).toBe(0);
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    act(() => void window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })));
    expect(stored()?.blocks[0]?.hidden).toBe(1);
  });

  it("a reload with the wall clock set back does not give the block its time again", () => {
    const started = startBlock(startMrotSession(data.manifest.dataVersion, SEED, NOW), data, NOW);
    const selected = (first.trials[0] as TrialContent).alternatives.map((a) => (a.mirrored ? "0" : "1")).join("");
    const block = started.blocks[0] as MrotSession["blocks"][number];
    const answered: MrotSession = { ...started, blocks: [{ ...block, trials: [{ selected, atMs: LIMIT - 10_000 }] }] };
    // The device clock reads an hour before the start when the page is reloaded.
    vi.setSystemTime(NOW - 3_600_000);
    renderAt(mrotPaths.test, answered);
    advance(1);
    expect(stored()?.blocks[0]?.clock).toBe(1);
    // About 10 s are left, not the whole block.
    advance(10_000 + TICK_MARGIN);
    expect(stored()?.current).toEqual({ block: 1, phase: "ready" });
  });

  it("a wall clock set back counts one clock anomaly, and the block still ends on time", () => {
    renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    begin();
    advance(1000);
    act(() => vi.setSystemTime(NOW - 60_000));
    advance(2 * TICK_MARGIN);
    expect(stored()?.blocks[0]?.clock).toBe(1);
    advance(10 * TICK_MARGIN);
    expect(stored()?.blocks[0]?.clock).toBe(1);
    // The stored session, saved at the set-back time, is still valid and is not discarded on a load.
    expect((stored()?.updatedAt ?? NOW) < (stored()?.blocks[0]?.startedAt ?? 0)).toBe(true);
    expect(loadStoredSession(MENTAL_ROTATION_CORE, Date.now(), data)).not.toBeNull();
    // The page's monotonic clock still runs the block to its limit.
    advance(LIMIT);
    expect(stored()?.current).toEqual({ block: 1, phase: "ready" });
  });

  it("a calm block has no clock anomaly and no quick steps", () => {
    renderAt(mrotPaths.test, startMrotSession(data.manifest.dataVersion, SEED, NOW));
    begin();
    for (let i = 0; i < 3; i++) {
      advance(data.model.minStepMs + 200);
      select(correctOf(first.trials[i] as TrialContent));
      if (data.model.selectRule === "confirm") click(en["mrot.trial.confirm"]);
    }
    advance(LIMIT);
    const result = computeMrotResult(stored() as MrotSession, data);
    expect(result.interrupted).toMatchObject({ hidden: 0, clock: 0, quickSteps: 0, fires: false });
  });

  it("a begin over a block another tab started is stale and adopts the stored block", () => {
    const fresh = startMrotSession(data.manifest.dataVersion, SEED, NOW);
    renderAt(mrotPaths.test, fresh);
    // Another tab starts the block a moment earlier.
    saveStoredSession(MENTAL_ROTATION_CORE, startBlock(fresh, data, NOW - 2000), NOW);
    begin();
    expect(stored()?.blocks[0]?.startedAt).toBe(NOW - 2000);
  });

  it("ending the last block finishes the sitting and goes to the result", () => {
    const three = { ...playMrot(data, SEED, NOW - 10 * LIMIT, { blocks: 3 }), updatedAt: NOW };
    renderAt(mrotPaths.test, three);
    begin();
    advance(LIMIT + TICK_MARGIN);
    expect(stored()?.status).toBe("finished");
    expect(window.location.pathname).toBe(mrotPaths.result);
  });
});

/** More than one tick of the test screen. */
const TICK_MARGIN = 300;

describe("result and details without a finished sitting", () => {
  const direct = (ui: ReactNode, path: string, session: MrotSession | null) =>
    renderScreen(ui, { path, others: [sspanSlot(), mrotSlot(data, session)] });
  const inProgress = () => playMrot(data, SEED, NOW - 10 * LIMIT, { blocks: 2 });

  it("render nothing for a sitting still in progress", () => {
    expect(inProgress().status).toBe("in-progress");
    expect(direct(<MrotResultScreen />, mrotPaths.result, inProgress()).container.innerHTML).toBe("");
    cleanup();
    expect(direct(<MrotDetailsScreen />, mrotPaths.details, inProgress()).container.innerHTML).toBe("");
  });

  it("render nothing without a session", () => {
    expect(direct(<MrotResultScreen />, mrotPaths.result, null).container.innerHTML).toBe("");
    cleanup();
    expect(direct(<MrotDetailsScreen />, mrotPaths.details, null).container.innerHTML).toBe("");
  });

  it("the practice renders nothing without a session", () => {
    expect(direct(<MrotPracticeScreen />, mrotPaths.practice, null).container.innerHTML).toBe("");
  });
});

describe("result", () => {
  it("shows θ with its interval, the selections, the timing and device notes, the named value and the experimental line", () => {
    const session = done();
    const { container } = renderAt(mrotPaths.result, session);
    expect(screen.getByRole("heading", { name: en["mrot.result.scoreLabel"] })).toBeTruthy();
    expect(en["mrot.result.scoreLabel"]).toBe("NORYTHIA Gv θ (provisional)");
    expect(container.querySelector("[data-self-timed]")?.textContent).toBe(en["mrot.result.selfTimed"]);
    expect(container.querySelector("[data-device]")?.textContent).toBe(en["mrot.result.device"]);
    expect(container.querySelector("[data-selections]")?.textContent).toBe(
      format(en["mrot.result.selections"], { score: MAX_SCORE, max: MAX_SCORE, reached: TRIALS, count: TRIALS }),
    );
    // One line under the value; the missed conditions are on the details page.
    expect(container.querySelector("[data-norms] [data-experimental]")?.textContent).toBe(en["result.experimental"]);
    expect(container.querySelector("[data-missed]")).toBeNull();
    expect(screen.getAllByText(en["mrot.result.iq"]).length).toBeGreaterThan(0);
    const norms = data.scale.norms;
    expect(container.querySelector("[data-norm-limits]")?.textContent).toBe(
      format(en["mrot.result.norm.limits"], { n: norms?.reference.n ?? 0, ageMin: norms?.reference.ageMin ?? 0, ageMax: norms?.reference.ageMax ?? 0 }),
    );
    expect(container.textContent).not.toMatch(/percentile|百分位/i);
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });

  it("a calm sitting has no notes and the nominal interval", () => {
    const { container } = renderAt(mrotPaths.result, done());
    expect(container.querySelectorAll("[data-interval-note]")).toHaveLength(0);
    expect(container.querySelector("[data-theta-interval]")?.textContent).toMatch(/^About 95% interval/);
  });

  it("notes the accuracy, interruption and retake flags in order and makes the interval indicative", () => {
    const sloppy = done(WRONG);
    const blocks = sloppy.blocks.map((b, i) => (i === 0 ? { ...b, hidden: 1 } : b));
    const { container } = renderAt(mrotPaths.result, { ...sloppy, blocks, retake: true });
    expect([...container.querySelectorAll("[data-interval-note]")].map((n) => n.getAttribute("data-interval-note"))).toEqual([
      "accuracy",
      "interrupted",
      "retake",
    ]);
    expect(container.querySelector("[data-theta-interval]")?.textContent).toMatch(/^Indicative interval/);
  });

  it("hides the named value without norms and keeps θ", () => {
    const noNorms: MrotData = { ...data, scale: { ...data.scale, norms: null } };
    const { container } = renderAt(mrotPaths.result, done(), { data: noNorms });
    expect(screen.queryByText(en["mrot.result.iq"])).toBeNull();
    expect(container.querySelector("[data-norms]")).toBeNull();
    expect(screen.queryByRole("checkbox", { name: en["mrot.share.include"] })).toBeNull();
    expect(screen.getByRole("heading", { name: en["mrot.result.scoreLabel"] })).toBeTruthy();
  });

  it("puts the estimate in the share text by default, and takes it out when unchecked (#46)", () => {
    renderAt(mrotPaths.result, done());
    const box = screen.getByRole("checkbox", { name: en["mrot.share.include"] }) as HTMLInputElement;
    const text = () => (screen.getByRole("textbox", { name: en["result.share.textLabel"] }) as HTMLTextAreaElement).value;
    expect(box.checked).toBe(true);
    expect(text()).toMatch(/Estimated IQ \(reference only, /);
    expect(text()).not.toMatch(/guarantee/i);
    act(() => void fireEvent.click(box));
    expect(text()).not.toMatch(/IQ/);
  });

  it("shows a value beyond the display bounds as a bound", () => {
    const norms = data.scale.norms;
    if (!norms) throw new Error("the shipped scale has norms");
    const narrow: MrotData = { ...data, scale: { ...data.scale, norms: { ...norms, display: { zMin: -0.01, zMax: 0.01 } } } };
    const session = done();
    const corrected = computeMrotResult(session, narrow).corrected;
    if (!corrected) throw new Error("no corrected estimate");
    const iq = iqOf(narrow, corrected);
    expect(iq?.value.bound).toBe("atOrAbove");
    const t: Translate = (key, vars) => format(en[key], vars);
    const { container } = renderAt(mrotPaths.result, session, { data: narrow });
    expect(container.querySelector("[data-norms]")?.textContent).toContain(formatScoreBound(iq?.value ?? { value: 0, bound: null }, t));
  });

  it("the details give the figure margin, the timing, device, figures and scoring notes, and the comparison note", () => {
    const { container } = renderAt(mrotPaths.details, done());
    expect(container.querySelector("[data-figure-margin]")?.textContent).toBe(
      format(en["mrot.details.interval.body"], { sdTheta: formatDecimal(data.correction.method.figureMargin.sdTheta) }),
    );
    expect(container.querySelector("[data-self-timed]")?.textContent).toBe(en["mrot.details.selfTimed"]);
    expect(container.querySelector("[data-device]")?.textContent).toBe(en["mrot.details.device"]);
    expect(container.querySelector("[data-figures]")?.textContent).toBe(format(en["mrot.details.figures"], { figures: data.figures.figures.length, sittingFigures: 12 }));
    expect(container.querySelector("[data-scoring]")?.textContent).toBe(format(en["mrot.details.scoring"], { alternativesLarge: 8, correctLarge: 4 }));
    expect(screen.getByText(en["mrot.details.notComparable"])).toBeTruthy();
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });

  it("the details list the notes with their numbers", () => {
    const sloppy = done(WRONG, { stepMs: 100 });
    const session = { ...sloppy, blocks: sloppy.blocks.map((b, i) => (i === 1 ? { ...b, hidden: 2, clock: 1 } : b)), retake: true };
    const result = computeMrotResult(session, data);
    const { container } = renderAt(mrotPaths.details, session);
    expect([...container.querySelectorAll("[data-interval-note]")].map((n) => n.textContent)).toEqual([
      format(en["mrot.details.accuracy"], { total: result.accuracy.total, correct: 0, threshold: formatPercent(data.model.conditions.attemptedAccuracy.min) }),
      format(en["mrot.details.interrupted"], { hidden: 2, clock: 1, minStep: data.model.minStepMs, quickSteps: result.interrupted.quickSteps }),
      format(en["details.interval.retake"], { retakeDays: RETAKE_DAYS }),
    ]);
    expect(result.interrupted.quickSteps).toBeGreaterThan(0);
  });
});

describe("share", () => {
  const catalogs = { en, ja } as const;
  const plays: Record<string, TrialPlay> = {
    perfect: PERFECT,
    wrong: WRONG,
    half: (trial, index) => (index % 2 === 0 ? PERFECT(trial, index, undefined as never) : WRONG(trial, index, undefined as never)),
  };

  it("names the task in the qualifications that are always kept, so a shortened post still says which task it is", () => {
    expect(en["mrot.share.limits"]).toMatch(/mental rotation/i);
    expect(ja["mrot.share.limits"]).toContain("心的回転");
  });

  it("fits the limit in both languages for every option, and keeps every qualification", () => {
    for (const [locale, catalog] of Object.entries(catalogs)) {
      const t: Translate = (key, vars) => format(catalog[key], vars);
      for (const [name, play] of Object.entries(plays)) {
        const session = done(play);
        const result = computeMrotResult(session, data);
        if (!result.corrected) throw new Error("no corrected estimate");
        for (const includeTheta of [false, true]) {
          for (const includeEstimate of [false, true]) {
            for (const outside of [false, true]) {
              const share = thetaShare(t, "mrot", data, result.corrected, { count: TRIALS, includeTheta, includeEstimate, outside, experimental: experimental(data.status) });
              const label = `${locale} ${name} θ:${includeTheta} estimate:${includeEstimate} outside:${outside}`;
              expect(weightedLength(share.text), label).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
              if (includeEstimate) {
                expect(share.text, label).toContain(t("mrot.share.notComparable"));
                expect(share.text, label).toContain(t("mrot.share.limits", { ageMin: data.scale.norms?.reference.ageMin ?? 0, ageMax: data.scale.norms?.reference.ageMax ?? 0 }));
              }
              if (includeEstimate) expect(share.text, label).toMatch(locale === "en" ? /mental rotation/i : /心的回転/);
              expect(share.text.includes(t("mrot.share.experimental")), label).toBe(experimental(data.status));
            }
          }
        }
        // Every trial selects as many alternatives as there are correct ones; "half" is correct on the even trials only.
        let halfCorrect = 0;
        let halfTotal = 0;
        session.blocks.forEach((block, i) => {
          const cap = correctCount(blockContent(data, SEED, i));
          block.trials.forEach((_, j) => {
            halfTotal += cap;
            if (j % 2 === 0) halfCorrect += cap;
          });
        });
        const expected = { perfect: false, wrong: true, half: halfCorrect / halfTotal < data.model.conditions.attemptedAccuracy.min }[name];
        expect(result.interrupted.fires, name).toBe(false);
        expect(result.retake, name).toBe(false);
        expect(result.accuracy.fires, name).toBe(expected);
        expect(isOutsideClaim(result), name).toBe(expected);
      }
    }
  });
});

describe("sources", () => {
  it("shows the mental rotation method group with every value filled from the data", () => {
    const { container } = renderScreen(<SourcesScreen />, { others: [sspanSlot(), mrotSlot()] });
    const group = container.querySelector('[data-method-group="mental-rotation"]');
    expect(group).not.toBeNull();
    expect(group?.textContent).not.toMatch(/\{\w+\}/);
    const time = group?.querySelector('[data-mrot-method="timeCounts"]');
    expect(time?.textContent).toContain(format(en["mrot.method.timeCounts"], { blockSeconds: LIMIT / 1000 }));
    expect(time?.textContent).toContain("jost2024");
    expect(group?.querySelector("[data-mrot-attribution]")?.textContent).toBe(data.items.parameterSource.attribution);
    expect(group?.querySelector('[data-mrot-method="status"]')?.textContent).toContain(
      format(en["mrot.method.status.missed"], { missed: [en["mrot.conditionName.A1"], en["mrot.conditionName.A2"]].join(en["mrot.conditionName.separator"]) }),
    );
    expect(container.querySelector('[data-source="jost2024"]')).not.toBeNull();
    expect(container.querySelector('[data-source="jost2022data"]')).not.toBeNull();
  });

  it("leaves out the norm sections without norms", () => {
    const shipped = mrotShippedData();
    const { container } = renderScreen(<SourcesScreen />, { others: [sspanSlot(), mrotSlot({ ...shipped, scale: { ...shipped.scale, norms: null } })] });
    const sections = [...container.querySelectorAll("[data-mrot-method]")].map((s) => s.getAttribute("data-mrot-method"));
    expect(sections).not.toContain("norms");
    expect(sections).not.toContain("limits");
    expect(sections).toContain("timeCounts");
  });
});

describe("registry and storage", () => {
  it("is registered with its own routes, roles and keys", () => {
    expect(TESTS.map((test) => test.core.id)).toEqual(["matrix", "symmetry-span", MROT_ID, "symbol-coding", "vocabulary"]);
    expect(MENTAL_ROTATION.roles.consentPaths).toEqual([mrotPaths.practice, mrotPaths.test]);
    expect(KEY).toBe("norythia.session.mental-rotation.v1");
    expect(historyKey(MROT_ID)).toBe("norythia.history.mental-rotation.v1");
  });

  it("the startup purge keeps the eleven keys of the registered tests and the language", () => {
    const cores = TESTS.map((test) => test.core);
    const fresh = startMrotSession(data.manifest.dataVersion, SEED, NOW);
    for (const core of cores) recordCompletionOf(core, utcDay(NOW), core.forms[0] as string, NOW);
    saveStoredSession(MENTAL_ROTATION_CORE, fresh, NOW);
    saveStoredSession(SYMMETRY_SPAN_CORE, { ...fresh, form: "standard" } as never, NOW);
    saveStoredSession(SYMBOL_CODING_CORE, startScodeSession(scodeShippedData().manifest.dataVersion, SEED, NOW), NOW);
    saveStoredSession(VOCABULARY_CORE, startVocabSession(vocabShippedData().manifest.dataVersion, SEED, NOW), NOW);
    localStorage.setItem("norythia.session.v1", localStorage.getItem(KEY) ?? "");
    localStorage.setItem("norythia.prefs.v1", JSON.stringify({ locale: "ja" }));
    localStorage.setItem("norythia.unknown", "x");
    purgeStored(NOW, cores);
    const kept = Object.keys(localStorage).filter((k) => k.startsWith("norythia.")).sort();
    expect(kept).toEqual(
      [
        "norythia.history.mental-rotation.v1",
        "norythia.history.symbol-coding.v1",
        "norythia.history.symmetry-span.v1",
        "norythia.history.v1",
        "norythia.history.vocabulary.v1",
        "norythia.prefs.v1",
        "norythia.session.mental-rotation.v1",
        "norythia.session.symbol-coding.v1",
        "norythia.session.symmetry-span.v1",
        "norythia.session.v1",
        "norythia.session.vocabulary.v1",
      ].sort(),
    );
  });
});
