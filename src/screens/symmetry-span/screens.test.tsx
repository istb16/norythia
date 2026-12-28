// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../../App.tsx";
import { sessionKey } from "../../core/battery/keys.ts";
import { recordCompletionOf, saveStoredSession, utcDay } from "../../core/battery/store.ts";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { practiceCombined, practicePatterns, practiceSquares, trialContent } from "../../core/symmetry-span/content.ts";
import { SSPAN_ID, SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { completeTrial, MAX_ATTEMPT, processingLimitFrom, SSPAN_FORMS, startSspanSession, targetsFor, trialCount, withPhase, withProcessingLimit, type SspanSession } from "../../core/symmetry-span/engine.ts";
import type { SspanData } from "../../core/symmetry-span/schemas.ts";
import { PERFECT, playSspan, restartTimes } from "../../core/symmetry-span/testing.ts";
import { format } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { renderScreen, savedSession, shippedData, sspanShippedData, sspanSlot, preloadScreens } from "../testing.tsx";
import { RETAKE_DAYS } from "../../config.ts";
import { MAX_WEIGHTED_LENGTH, buildIntentUrl } from "../../core/share/share.ts";
import { computeSspanResult } from "../../core/symmetry-span/engine.ts";
import { PRACTICE_ADVANCE_MS } from "../practiceAdvance.ts";
import { sspanPaths } from "./paths.ts";
import { TRIAL_LEAD_MS } from "./SspanTestScreen.tsx";
import { formatPercent } from "../format.ts";
import { thetaShare } from "../task/thetaResult.ts";
import { isOutsideClaim } from "../../core/symmetry-span/conditions.ts";
import { experimental } from "../../core/symmetry-span/schemas.ts";
import type { Translate } from "../../i18n/index.ts";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

const NOW = Date.UTC(2026, 11, 7, 12);
const SEED = 4242;
const KEY = sessionKey(SSPAN_ID);
const data = sspanShippedData();
const { model } = data;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Saves `session` and renders the routes at `path` with it as the stored state. */
function renderAt(path: string, session: SspanSession | null, options: { data?: SspanData } = {}) {
  const d = options.data ?? data;
  if (session) saveStoredSession(SYMMETRY_SPAN_CORE, session, Date.now());
  return renderScreen(<AppRoutes />, { path, others: [sspanSlot(d, session)] });
}

function stored(): SspanSession | null {
  const raw = localStorage.getItem(KEY);
  return raw === null ? null : (JSON.parse(raw) as SspanSession);
}

/** A mouse press: the pointer press, then the click (practice moves on by itself only after a pointer answer). */
const press = (element: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(element);
    fireEvent.click(element);
  });
const click = (name: string) => press(screen.getByRole("button", { name }));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

/** Chooses `cells` on the recall grid. */
function choose(cells: readonly number[]) {
  const { cols } = model.grid;
  for (const cell of cells) {
    const name = format(en["sspan.trial.recall.cell"], { row: Math.floor(cell / cols) + 1, col: (cell % cols) + 1 });
    const button = screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.startsWith(name));
    if (!button) throw new Error(`no cell ${name}`);
    act(() => fireEvent.click(button));
  }
}

/** Chooses `cells` on the recall grid and submits. */
function recall(cells: readonly number[]) {
  choose(cells);
  click(en["sspan.trial.recall.submit"]);
}

/** Chooses every cell but the last, leaves the last position blank, and submits. */
function recallWithBlank(cells: readonly number[]) {
  choose(cells.slice(0, -1));
  click(en["sspan.trial.recall.blank"]);
  click(en["sspan.trial.recall.submit"]);
}

/** Runs a combined trial: every judgment by `answer` (null: let it time out), each square shown, then recall. */
function runCombined(content: { squares: readonly number[]; patterns: readonly { symmetric: boolean }[] }, deadline: number, answer: (symmetric: boolean) => boolean | null = (s) => s) {
  content.squares.forEach((_, i) => {
    const pick = answer(content.patterns[i]?.symmetric ?? true);
    if (pick === null) advance(deadline);
    else click(pick ? en["sspan.trial.yes"] : en["sspan.trial.no"]);
    advance(model.timing.squareMs);
    advance(model.timing.gapMs);
  });
}

describe("start", () => {
  it("needs both consents, shows the environment sentence and begins a session at practice", () => {
    renderAt(sspanPaths.start, null);
    const begin = screen.getByRole("button", { name: en["sspan.start.begin"] }) as HTMLButtonElement;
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
    click(en["sspan.start.begin"]);
    expect(window.location.pathname).toBe(sspanPaths.practice);
    expect(stored()?.processingLimitMs).toBeNull();
  });
});

describe("short form (#18)", () => {
  it("its start says it is the short form with its trial count, and begins a short sitting", () => {
    renderAt(sspanPaths.startShort, null);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["sspan.start.titleShort"]);
    expect(document.querySelector("[data-form-short]")?.textContent).toBe(en["task.start.short"]);
    expect(document.body.textContent).toContain(format(en["sspan.start.notice.trials"], { count: 8, minSize: 2, maxSize: 5 }));
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    click(en["sspan.start.begin"]);
    expect(window.location.pathname).toBe(sspanPaths.practice);
    expect(stored()?.form).toBe("short");
  });

  it("the test screen counts the short form's trials, and the result names the form", () => {
    const short = playSspan(data, SEED, NOW, PERFECT, 2, 3000, "short");
    const { container, unmount } = renderAt(sspanPaths.test, short);
    expect(container.textContent).toContain("8");
    expect(container.textContent).not.toMatch(/\b12\b/);
    unmount();
    localStorage.clear();
    const done = { ...playSspan(data, SEED, NOW, PERFECT, Infinity, 3000, "short"), completedDay: 0 };
    const result = renderAt(sspanPaths.result, done);
    expect(result.container.querySelector('[data-form="short"]')?.textContent).toBe(format(en["task.form.taken"], { version: en["form.short.name"] }));
  });

  it("the start of the short form is refused while another test is in progress, like the standard start", () => {
    expect(SSPAN_FORMS).toEqual(["standard", "short"]);
    renderScreen(<AppRoutes />, { path: sspanPaths.startShort, session: savedSession(shippedData(), 3), others: [sspanSlot(data, null)] });
    expect(window.location.pathname).not.toBe(sspanPaths.startShort);
    expect(screen.queryByRole("heading", { level: 1, name: en["sspan.start.titleShort"] })).toBeNull();
  });
});

describe("retake", () => {
  const begin = () => {
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    click(en["sspan.start.begin"]);
  };

  it("a record of finishing this task marks the start screen and the session as a retake", () => {
    expect(recordCompletionOf(SYMMETRY_SPAN_CORE, utcDay(NOW), SSPAN_FORMS[0], NOW)).toBe(true);
    renderAt(sspanPaths.start, null);
    expect(document.querySelector("[data-retake-notice]")).not.toBeNull();
    begin();
    expect(stored()?.retake).toBe(true);
  });

  it("a record of the figural task only does not", () => {
    expect(recordCompletionOf(MATRIX_CORE, utcDay(NOW), "standard", NOW)).toBe(true);
    renderAt(sspanPaths.start, null);
    expect(document.querySelector("[data-retake-notice]")).toBeNull();
    begin();
    expect(stored()?.retake).toBe(false);
  });
});

describe("practice", () => {
  it("runs the three parts and sets the processing limit once from the judgment times", async () => {
    const session = startSspanSession(data.manifest.dataVersion, SEED, NOW);
    renderAt(sspanPaths.practice, session);
    // Squares only.
    click(en["sspan.practice.start"]);
    model.practice.squareSetSizes.forEach((k, i) => {
      const squares = practiceSquares(model, SEED, i, k);
      squares.forEach(() => {
        advance(model.timing.squareMs);
        advance(model.timing.gapMs);
      });
      recall(squares);
      expect(screen.getByText(format(en["sspan.practice.recall.feedback"], { score: k, count: k }))).toBeTruthy();
      advance(PRACTICE_ADVANCE_MS);
    });
    // Judgments only: answers alternate between 1.5 and 2.5 seconds after they are shown, so the SD is not 0.
    // Each part starts on its own button, so reading its instructions is not timed.
    click(en["sspan.practice.start"]);
    const patterns = practicePatterns(model, SEED, model.practice.judgments);
    const times = patterns.map((_, i) => (i % 2 === 0 ? 1500 : 2500));
    expect(patterns.length).toBeGreaterThan(1);
    for (const [i, p] of patterns.entries()) {
      // Every judgment, the first and each one after Next, takes focus on its first answer
      // once the page has moved focus to its heading for the new step.
      await act(async () => {});
      expect(document.activeElement).toBe(screen.getByRole("button", { name: en["sspan.trial.yes"] }));
      advance(times[i] as number);
      click(p.symmetric ? en["sspan.trial.yes"] : en["sspan.trial.no"]);
      expect(screen.getByText(en["sspan.practice.judgment.correct"])).toBeTruthy();
      click(en["sspan.practice.next"]);
    }
    // Every judgment's time is collected once, in order: the limit comes from exactly these times, so the
    // wait before each automatic advance (PRACTICE_ADVANCE_MS, passed after every answer) was not counted.
    const limit = processingLimitFrom(times, model.processingLimit);
    expect(limit).not.toBe(processingLimitFrom(times.map(() => 2000), model.processingLimit));
    expect(stored()?.processingLimitMs).toBe(limit);
    // Both together, under the limit.
    click(en["sspan.practice.start"]);
    for (let i = 0; i < model.practice.combinedTrials; i++) {
      const content = practiceCombined(model, SEED, i, model.practice.combinedSetSize);
      runCombined(content, limit);
      recall(content.squares);
      advance(PRACTICE_ADVANCE_MS);
    }
    // Straight to the test's ready screen, with no page in between (2026-12-25).
    expect(stored()?.processingLimitMs).toBe(limit);
    expect(stored()?.trials).toEqual([]);
    expect(window.location.pathname).toBe(sspanPaths.test);
  });
});

describe("practice auto-advance", () => {
  const fresh = () => startSspanSession(data.manifest.dataVersion, SEED, NOW);
  /** Past the squares-only part to the first judgment. */
  function toJudgments() {
    click(en["sspan.practice.start"]);
    model.practice.squareSetSizes.forEach((k, i) => {
      const squares = practiceSquares(model, SEED, i, k);
      squares.forEach(() => {
        advance(model.timing.squareMs);
        advance(model.timing.gapMs);
      });
      recall(squares);
      advance(PRACTICE_ADVANCE_MS);
    });
    click(en["sspan.practice.start"]);
  }

  it("waits for Next after every judgment, right or wrong, so each judgment starts on the person's press", () => {
    renderAt(sspanPaths.practice, fresh());
    toJudgments();
    const [first, second] = practicePatterns(model, SEED, model.practice.judgments);
    click(first?.symmetric ? en["sspan.trial.no"] : en["sspan.trial.yes"]);
    expect(screen.getByText(en["sspan.practice.judgment.incorrect"])).toBeTruthy();
    advance(PRACTICE_ADVANCE_MS * 3);
    click(en["sspan.practice.next"]);
    click(second?.symmetric ? en["sspan.trial.yes"] : en["sspan.trial.no"]);
    expect(screen.getByText(en["sspan.practice.judgment.correct"])).toBeTruthy();
    // A right judgment waits too: the next pattern's clock would otherwise start without the person.
    advance(PRACTICE_ADVANCE_MS * 3);
    expect(screen.getByText(en["sspan.practice.judgment.correct"])).toBeTruthy();
    expect(screen.getByRole("button", { name: en["sspan.practice.next"] })).toBeTruthy();
  });

  it("time spent reading the judgments part before its start is not timed", () => {
    renderAt(sspanPaths.practice, fresh());
    click(en["sspan.practice.start"]);
    model.practice.squareSetSizes.forEach((k, i) => {
      const squares = practiceSquares(model, SEED, i, k);
      squares.forEach(() => {
        advance(model.timing.squareMs);
        advance(model.timing.gapMs);
      });
      recall(squares);
      advance(PRACTICE_ADVANCE_MS);
    });
    // The judgments part waits for its own start; the reading time before it is not the first judgment's.
    expect(screen.queryByRole("button", { name: en["sspan.trial.yes"] })).toBeNull();
    advance(8000);
    click(en["sspan.practice.start"]);
    const patterns = practicePatterns(model, SEED, model.practice.judgments);
    const times = patterns.map((_, i) => (i % 2 === 0 ? 1500 : 2500));
    for (const [i, p] of patterns.entries()) {
      advance(times[i] as number);
      click(p.symmetric ? en["sspan.trial.yes"] : en["sspan.trial.no"]);
      click(en["sspan.practice.next"]);
    }
    expect(stored()?.processingLimitMs).toBe(processingLimitFrom(times, model.processingLimit));
  });

  it("a wrong judgment's time still counts as shown-to-answered only", async () => {
    renderAt(sspanPaths.practice, fresh());
    toJudgments();
    const patterns = practicePatterns(model, SEED, model.practice.judgments);
    const times = patterns.map((_, i) => (i % 2 === 0 ? 1000 : 3000));
    for (const [i, p] of patterns.entries()) {
      advance(times[i] as number);
      const wrong = i === 0;
      click(p.symmetric !== wrong ? en["sspan.trial.yes"] : en["sspan.trial.no"]);
      click(en["sspan.practice.next"]);
    }
    expect(stored()?.processingLimitMs).toBe(processingLimitFrom(times, model.processingLimit));
  });
});

describe("practice commits", () => {
  /** The squares-only part, every set recalled right. */
  function runSquares() {
    click(en["sspan.practice.start"]);
    model.practice.squareSetSizes.forEach((k, i) => {
      const squares = practiceSquares(model, SEED, i, k);
      squares.forEach(() => {
        advance(model.timing.squareMs);
        advance(model.timing.gapMs);
      });
      recall(squares);
      advance(PRACTICE_ADVANCE_MS);
    });
  }
  /** The judgments-only part, each answered `ms` after it is shown. */
  function runJudgments(ms: number) {
    click(en["sspan.practice.start"]);
    for (const p of practicePatterns(model, SEED, model.practice.judgments)) {
      advance(ms);
      click(p.symmetric ? en["sspan.trial.yes"] : en["sspan.trial.no"]);
      click(en["sspan.practice.next"]);
    }
  }
  const fresh = () => startSspanSession(data.manifest.dataVersion, SEED, NOW);

  it("a failed save still moves on, keeps the limit in memory, and the test screen does not send the person back", () => {
    const { container } = renderAt(sspanPaths.practice, fresh());
    runSquares();
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    try {
      runJudgments(2000);
      expect(screen.getByRole("alert").textContent).toBe(en["test.saveFailed"]);
      expect(container.querySelector('[data-practice-part="combined"]')).not.toBeNull();
      expect(stored()?.processingLimitMs).toBeNull();
      // Through the combined part, then to the test: the in-memory limit is what the guard reads.
      click(en["sspan.practice.start"]);
      for (let i = 0; i < model.practice.combinedTrials; i++) {
        const content = practiceCombined(model, SEED, i, model.practice.combinedSetSize);
        runCombined(content, 2000);
        recall(content.squares);
        advance(PRACTICE_ADVANCE_MS);
      }
      expect(window.location.pathname).toBe(sspanPaths.test);
    } finally {
      write.mockRestore();
    }
  });

  it("a stale save stays on the judgments part and sets no limit", () => {
    const session = fresh();
    const { container } = renderAt(sspanPaths.practice, session);
    runSquares();
    // Another tab moves the stored session on (the trial restarted).
    saveStoredSession(SYMMETRY_SPAN_CORE, { ...session, current: { index: 0, attempt: 1, phase: "ready" } }, Date.now());
    runJudgments(2000);
    expect(container.querySelector('[data-practice-part="combined"]')).toBeNull();
    expect(container.querySelector('[data-stage="judge"]')).not.toBeNull();
    expect(stored()?.processingLimitMs).toBeNull();
  });

  it("goes to the test once a trial has begun, so going back does not reopen practice (#75)", () => {
    const started = withPhase(withProcessingLimit(fresh(), 3000), "presenting");
    renderAt(sspanPaths.practice, started);
    expect(window.location.pathname).toBe(sspanPaths.test);
  });

  it("a session that already has a limit keeps it on a second pass", () => {
    renderAt(sspanPaths.practice, withProcessingLimit(fresh(), 4000));
    runSquares();
    runJudgments(2000);
    expect(stored()?.processingLimitMs).toBe(4000);
    expect(document.querySelector('[data-practice-part="combined"]')).not.toBeNull();
  });
});

describe("test screen", () => {
  const ready = () => withProcessingLimit(startSspanSession(data.manifest.dataVersion, SEED, NOW), 3000);

  it("sends a session without a limit to practice", () => {
    renderAt(sspanPaths.test, startSspanSession(data.manifest.dataVersion, SEED, NOW));
    expect(window.location.pathname).toBe(sspanPaths.practice);
  });

  it("runs a trial from ready and stores its score and judgments", () => {
    renderAt(sspanPaths.test, ready());
    expect(screen.queryByText(en["sspan.test.restarted"])).toBeNull();
    click(en["sspan.test.begin"]);
    expect(stored()?.current?.phase).toBe("presenting");
    const content = trialContent(model, SEED, 0, 0, targetsFor(data, SEED, 0, 0).length);
    const size = content.squares.length;
    // The first judgment times out; the rest are right.
    let n = 0;
    runCombined(content, 3000, (symmetric) => (n++ === 0 ? null : symmetric));
    expect(stored()?.current?.phase).toBe("recall");
    // The last position is left blank.
    click(en["sspan.trial.recall.blank"]);
    act(() => fireEvent.click(screen.getByRole("button", { name: en["sspan.trial.recall.clear"] })));
    recallWithBlank(content.squares);
    const s = stored();
    expect(s?.trials[0]).toMatchObject({
      index: 0,
      attempt: 0,
      score: size - 1,
      recalled: [...content.squares.slice(0, -1), -1],
      processing: { correct: size - 1, timedOut: 1, total: size },
    });
    // The next trial follows without a button, after saying so for a moment.
    expect(s?.current).toEqual({ index: 1, attempt: 0, phase: "presenting" });
    expect(document.querySelector("[data-ready]")).toBeNull();
    expect(document.querySelector('[data-stage="lead"]')).not.toBeNull();
    act(() => void vi.advanceTimersByTime(TRIAL_LEAD_MS - 1));
    expect(document.querySelector('[data-stage="judge"]')).toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    const second = trialContent(model, SEED, 1, 0, targetsFor(data, SEED, 1, 0).length);
    runCombined(second, 3000, (symmetric) => symmetric);
    recall(second.squares);
    expect(stored()?.trials[1]).toMatchObject({ index: 1, attempt: 0, score: second.squares.length, processing: { timedOut: 0 } });
    expect(stored()?.current).toEqual({ index: 2, attempt: 0, phase: "presenting" });
  });

  it("a trial that followed by itself is restarted when the page is opened again", () => {
    renderAt(sspanPaths.test, withPhase(playSspan(data, SEED, NOW, PERFECT, 1), "presenting"));
    expect(stored()?.current).toEqual({ index: 1, attempt: 1, phase: "ready" });
    expect(screen.getByRole("button", { name: en["sspan.test.begin"] })).toBeTruthy();
  });

  it.each(["presenting", "recall"] as const)("restarts an attempt stored as %s, once, on mount", (phase) => {
    renderAt(sspanPaths.test, withPhase(ready(), phase));
    expect(stored()?.current).toEqual({ index: 0, attempt: 1, phase: "ready" });
    expect(screen.getByText(en["sspan.test.restarted"])).toBeTruthy();
  });

  describe("the page is hidden", () => {
    const setVisibility = (value: "hidden" | "visible") => {
      Object.defineProperty(document, "visibilityState", { configurable: true, value });
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
    };
    const leaveAndReturn = () => {
      setVisibility("hidden");
      advance(60_000);
      setVisibility("visible");
    };
    afterEach(() => void Reflect.deleteProperty(document, "visibilityState"));

    it("right after a recall is submitted: the trial that follows waits, with other content, instead of running unseen", () => {
      renderAt(sspanPaths.test, ready());
      click(en["sspan.test.begin"]);
      const first = trialContent(model, SEED, 0, 0, targetsFor(data, SEED, 0, 0).length);
      runCombined(first, 3000);
      recall(first.squares);
      expect(document.querySelector('[data-stage="lead"]')).not.toBeNull();
      leaveAndReturn();
      expect(stored()?.current).toEqual({ index: 1, attempt: 1, phase: "ready" });
      expect(stored()?.trials).toHaveLength(1);
      expect(screen.getByText(en["sspan.test.restarted"])).toBeTruthy();
      // It runs again from the button, and leaving it again restarts it again.
      click(en["sspan.test.begin"]);
      leaveAndReturn();
      expect(stored()?.current).toEqual({ index: 1, attempt: 2, phase: "ready" });
    });

    it("during recall, the attempt is restarted too", () => {
      renderAt(sspanPaths.test, ready());
      click(en["sspan.test.begin"]);
      runCombined(trialContent(model, SEED, 0, 0, targetsFor(data, SEED, 0, 0).length), 3000);
      expect(stored()?.current?.phase).toBe("recall");
      leaveAndReturn();
      expect(stored()?.current).toEqual({ index: 0, attempt: 1, phase: "ready" });
    });

    it("before a trial begins, nothing is restarted", () => {
      renderAt(sspanPaths.test, ready());
      leaveAndReturn();
      expect(stored()?.current).toEqual({ index: 0, attempt: 0, phase: "ready" });
    });
  });

  it("does not restart an attempt stored as ready", () => {
    renderAt(sspanPaths.test, ready());
    expect(stored()?.current).toEqual({ index: 0, attempt: 0, phase: "ready" });
  });

  it("at the attempt cap, mounting on an interrupted attempt forfeits the trial", () => {
    const capped = withPhase(restartTimes(ready(), data, MAX_ATTEMPT), "presenting");
    renderAt(sspanPaths.test, capped);
    const s = stored();
    expect(s?.trials[0]).toMatchObject({ forfeited: true, attempt: MAX_ATTEMPT, score: 0 });
    expect(s?.current).toEqual({ index: 1, attempt: 0, phase: "ready" });
  });

  it("shows the notice instead of running an attempt another tab started", () => {
    const session = ready();
    renderAt(sspanPaths.test, session);
    // Another tab begins the trial.
    saveStoredSession(SYMMETRY_SPAN_CORE, withPhase(session, "presenting"), Date.now());
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });
    expect(document.querySelector("[data-elsewhere]")).not.toBeNull();
    expect(document.querySelector("[data-stage]")).toBeNull();
    // This tab does not restart it: only a mount does.
    expect(stored()?.current?.attempt).toBe(0);
  });

  it("a begin over a state another tab changed is stale and adopts the stored state", () => {
    const session = ready();
    renderAt(sspanPaths.test, session);
    saveStoredSession(SYMMETRY_SPAN_CORE, withPhase(session, "presenting"), Date.now());
    click(en["sspan.test.begin"]);
    expect(document.querySelector("[data-stage]")).toBeNull();
    expect(document.querySelector("[data-elsewhere]")).not.toBeNull();
  });

  it("finishing the last trial goes to the result", () => {
    const last = playSspan(data, SEED, NOW, PERFECT, trialCount(data) - 1);
    renderAt(sspanPaths.test, last);
    click(en["sspan.test.begin"]);
    const index = trialCount(data) - 1;
    const targets = targetsFor(data, SEED, index, 0);
    runCombined({ squares: targets, patterns: targets.map(() => ({ symmetric: true })) }, 3000, () => true);
    recall(targets);
    expect(stored()?.status).toBe("finished");
    expect(window.location.pathname).toBe(sspanPaths.result);
  });
});

describe("result", () => {
  const done = (play = PERFECT) => ({ ...playSspan(data, SEED, NOW, play), completedDay: 0 });
  /** A finished sitting whose first trial was restarted once. */
  const restartedDone = (play = PERFECT): SspanSession => {
    let s = restartTimes(withProcessingLimit(startSspanSession(data.manifest.dataVersion, SEED, NOW), 3000), data, 1);
    for (let i = 0; i < trialCount(data); i++) {
      const c = s.current;
      if (!c) break;
      const targets = targetsFor(data, SEED, c.index, c.attempt);
      const a = play(targets, i);
      s = completeTrial(withPhase(s, "recall"), data, a.recalled, a);
    }
    return { ...s, completedDay: 0 };
  };

  it("shows θ with its interval, the named value with its interval, and the experimental notice", () => {
    const { container } = renderAt(sspanPaths.result, done());
    expect(screen.getByRole("heading", { name: en["sspan.result.scoreLabel"] })).toBeTruthy();
    expect(container.querySelector("[data-norms] [data-experimental]")?.textContent).toBe(en["result.experimental"]);
    expect(container.querySelector("[data-missed]")).toBeNull();
    expect(screen.getAllByText(en["sspan.result.iq"]).length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/percentile|百分位/i);
  });

  it("notes the processing, interruption and retake flags and makes the interval indicative", () => {
    const sloppy = restartedDone((t) => ({ recalled: t, correct: 0, timedOut: t.length }));
    const { container } = renderAt(sspanPaths.result, { ...sloppy, retake: true });
    expect([...container.querySelectorAll("[data-interval-note]")].map((n) => n.getAttribute("data-interval-note"))).toEqual([
      "processing",
      "interrupted",
      "retake",
    ]);
    expect(container.querySelector("[data-theta-interval]")?.textContent).toMatch(/^Indicative interval/);
  });

  it("a calm sitting has no notes and the nominal interval", () => {
    const { container } = renderAt(sspanPaths.result, done());
    expect(container.querySelectorAll("[data-interval-note]")).toHaveLength(0);
    expect(container.querySelector("[data-theta-interval]")?.textContent).toMatch(/^About 95% interval/);
  });

  it("hides the named value without norms", () => {
    const noNorms: SspanData = { ...data, scale: { ...data.scale, norms: null } };
    const { container } = renderAt(sspanPaths.result, done(), { data: noNorms });
    expect(screen.queryByText(en["sspan.result.iq"])).toBeNull();
    expect(container.querySelector("[data-norms]")).toBeNull();
    expect(screen.getByRole("heading", { name: en["sspan.result.scoreLabel"] })).toBeTruthy();
  });

  it("the details say the value is not comparable with the figural task", () => {
    renderAt(sspanPaths.details, done());
    expect(screen.getByText(en["sspan.details.notComparable"])).toBeTruthy();
  });

  describe("details notes", () => {
    const sloppy = () => restartedDone((t) => ({ recalled: t, correct: 0, timedOut: t.length }));
    const notes = (container: HTMLElement) => [...container.querySelectorAll("[data-interval-note]")];

    it("lists the processing, interruption and retake notes in order with their numbers", () => {
      const session = { ...sloppy(), retake: true };
      const result = computeSspanResult(session, data);
      const { container } = renderAt(sspanPaths.details, session);
      expect(notes(container).map((n) => n.getAttribute("data-interval-note"))).toEqual(["processing", "interrupted", "retake"]);
      expect(notes(container).map((n) => n.textContent)).toEqual([
        format(en["sspan.details.processing"], {
          correct: result.processing.correct,
          total: result.processing.total,
          threshold: formatPercent(model.conditions.processing.minAccuracy),
        }),
        format(en["sspan.details.interrupted"], { restarts: result.interrupted.restarts, forfeited: result.interrupted.forfeited }),
        format(en["details.interval.retake"], { retakeDays: RETAKE_DAYS }),
      ]);
      expect(result.processing.correct).toBe(0);
      expect(result.interrupted.restarts).toBe(1);
      expect(result.interrupted.forfeited).toBe(0);
    });

    it("shows the indicative form of the θ values when a flag fires, and the nominal form otherwise", () => {
      const outside = renderAt(sspanPaths.details, sloppy());
      expect(outside.container.querySelector("[data-theta-values]")?.textContent).toContain("indicative interval");
      cleanup();
      const calm = renderAt(sspanPaths.details, done());
      expect(notes(calm.container)).toHaveLength(0);
      expect(calm.container.querySelector("[data-theta-values]")?.textContent).toContain("about 95% interval");
    });

    it("leaves out the norm section without norms but keeps the notes and the experimental list", () => {
      const noNorms: SspanData = { ...data, scale: { ...data.scale, norms: null } };
      const { container } = renderAt(sspanPaths.details, sloppy(), { data: noNorms });
      expect(container.querySelector("[data-norms]")).toBeNull();
      expect(container.querySelector("[data-not-comparable]")).toBeNull();
      expect(notes(container)).toHaveLength(2);
      expect(container.querySelector("[data-experimental]")).not.toBeNull();
    });
  });

  describe("share", () => {
    const textarea = () => screen.getByRole("textbox", { name: en["result.share.textLabel"] }) as HTMLTextAreaElement;
    const toggle = (name: string) => act(() => fireEvent.click(screen.getByRole("checkbox", { name })));
    const openLink = () => screen.queryByRole("link", { name: new RegExp(en["result.share.open"]) });
    const openButton = () => screen.queryByRole("button", { name: en["result.share.open"] }) as HTMLButtonElement | null;
    const include = en["sspan.share.include"];

    it("the estimate is in by default (#46); toggling it changes the text and the link", () => {
      renderAt(sspanPaths.result, done());
      expect((screen.getByRole("checkbox", { name: include }) as HTMLInputElement).checked).toBe(true);
      const before = textarea().value;
      expect(before).toMatch(/IQ/);
      expect(openLink()?.getAttribute("href")).toBe(buildIntentUrl(before));
      toggle(include);
      const after = textarea().value;
      expect(after).not.toBe(before);
      expect(after).not.toMatch(/IQ/);
      expect(openLink()?.getAttribute("href")).toBe(buildIntentUrl(after));
    });

    it("an edit is reset by the next toggle", () => {
      renderAt(sspanPaths.result, done());
      act(() => void fireEvent.change(textarea(), { target: { value: "my own words" } }));
      expect(textarea().value).toBe("my own words");
      expect(openLink()?.getAttribute("href")).toBe(buildIntentUrl("my own words"));
      toggle(en["result.share.includeTheta"]);
      expect(textarea().value).not.toBe("my own words");
      act(() => void fireEvent.change(textarea(), { target: { value: "again" } }));
      toggle(include);
      expect(textarea().value).not.toBe("again");
    });

    it("an edit over the limit disables the link", () => {
      renderAt(sspanPaths.result, done());
      act(() => void fireEvent.change(textarea(), { target: { value: "x".repeat(MAX_WEIGHTED_LENGTH + 1) } }));
      expect(openLink()).toBeNull();
      expect(openButton()?.disabled).toBe(true);
      expect(screen.getByText(new RegExp(en["result.share.tooLong"]))).toBeTruthy();
      act(() => void fireEvent.change(textarea(), { target: { value: "x".repeat(MAX_WEIGHTED_LENGTH) } }));
      expect(openButton()).toBeNull();
      expect(openLink()).not.toBeNull();
    });

    it("says θ was left out when the text with the estimate cannot hold it, and not after an edit", () => {
      const session = done();
      // The setup, checked rather than assumed: for this result the builder keeps θ alone but drops
      // it next to the named value. If copy or data change that, this fails here, not below.
      const result = computeSspanResult(session, data);
      if (!result.corrected) throw new Error("no corrected estimate");
      const t: Translate = (key, vars) => format(en[key], vars);
      const options = { count: session.trials.length, includeTheta: true, outside: isOutsideClaim(result), experimental: experimental(data.status) };
      expect(thetaShare(t, "sspan", data, result.corrected, { ...options, includeEstimate: false }).theta).toBe(true);
      expect(thetaShare(t, "sspan", data, result.corrected, { ...options, includeEstimate: true }).theta).toBe(false);

      const { container } = renderAt(sspanPaths.result, session);
      // The estimate is in by default (#46); take it out first.
      toggle(include);
      toggle(en["result.share.includeTheta"]);
      expect(container.querySelector("[data-theta-dropped]")).toBeNull();
      toggle(include);
      expect(container.querySelector("[data-theta-dropped]")?.textContent).toBe(en["sspan.share.thetaDropped"]);
      act(() => void fireEvent.change(textarea(), { target: { value: "edited" } }));
      expect(container.querySelector("[data-theta-dropped]")).toBeNull();
    });
  });
});
