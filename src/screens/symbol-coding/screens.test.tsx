// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../../App.tsx";
import { SYMBOL_CODING } from "../../battery/symbol-coding.tsx";
import { RETAKE_DAYS } from "../../config.ts";
import { historyKey, sessionKey } from "../../core/battery/keys.ts";
import { recordCompletionOf, saveStoredSession, utcDay } from "../../core/battery/store.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../../core/share/share.ts";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { isOutsideClaim, SCODE_NOTES, scodeNotes, type ScodeNote } from "../../core/symbol-coding/conditions.ts";
import { digitAt, mapping, practiceDigits, sittingGlyphs } from "../../core/symbol-coding/content.ts";
import { SCODE_ID, SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import {
  bandResult,
  blockLimitMs,
  computeScodeResult,
  finishPractice,
  startBlock,
  startScodeSession,
  type ScodeSession,
} from "../../core/symbol-coding/engine.ts";
import { experimental, missedConditions, type ScData } from "../../core/symbol-coding/schemas.ts";
import { CORRECT, playScode, WRONG, type ResponsePlay } from "../../core/symbol-coding/testing.ts";
import { BLOCK_WARNING_LEFT_MS } from "../../components/ui/Timer.tsx";
import { format, type Translate } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import { formatDecimal, formatInteger, formatPercent, formatScoreBound } from "../format.ts";
import { SourcesScreen } from "../SourcesScreen.tsx";
import { renderScreen, scodeShippedData, scodeSlot, preloadScreens } from "../testing.tsx";
import { scodeMethodVars } from "./method.ts";
import { scodePaths } from "./paths.ts";
import { formatShareBound, formatZ, shareFor } from "./result.ts";
import { ScodeDetailsScreen } from "./ScodeDetailsScreen.tsx";
import { ScodePracticeScreen } from "./ScodePracticeScreen.tsx";
import { PRACTICE_ADVANCE_MS } from "../practiceAdvance.ts";
import { ScodeResultScreen } from "./ScodeResultScreen.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

const NOW = Date.UTC(2026, 11, 10, 12);
const SEED = 4242;
const KEY = sessionKey(SCODE_ID);
const data = scodeShippedData();
const LIMIT = blockLimitMs(data.model);
const norms = data.scale.norms;
if (!norms) throw new Error("the shipped scale has norms");
/** More than one tick of the test screen. */
const TICK_MARGIN = 300;
const t: Translate = (key, vars) => format(en[key], vars);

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
function renderAt(path: string, session: ScodeSession | null, options: { data?: ScData; locale?: "en" | "ja" } = {}) {
  const d = options.data ?? data;
  if (session) saveStoredSession(SYMBOL_CODING_CORE, session, Date.now());
  return renderScreen(<AppRoutes />, { path, others: [scodeSlot(d, session)], ...(options.locale ? { locale: options.locale } : {}) });
}

function stored(): ScodeSession | null {
  const raw = localStorage.getItem(KEY);
  return raw === null ? null : (JSON.parse(raw) as ScodeSession);
}

const click = (name: string) => act(() => fireEvent.click(screen.getByRole("button", { name })));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const key = (init: KeyboardEventInit) => act(() => void fireEvent.keyDown(window, init));
const keypad = () => within(screen.getByRole("group", { name: en["scode.trial.keypad"] }));

/** A finished sitting played well before now, so every stored time is in the past. */
const done = (options: Parameters<typeof playScode>[3] = {}): ScodeSession => ({
  ...playScode(data, SEED, NOW - 10 * LIMIT, options),
  updatedAt: NOW,
  completedDay: utcDay(NOW),
});

const ready = () => finishPractice(startScodeSession(data.manifest.dataVersion, SEED, NOW));

describe("start", () => {
  it("needs both consents, shows the environment sentence, gives the notices from the data, and begins a session at practice", () => {
    const { container } = renderAt(scodePaths.start, null);
    expect(container.querySelector('[data-notice="scode.start.notice.time"]')?.textContent).toBe(
      format(en["scode.start.notice.time"], { limitSeconds: LIMIT / 1000 }),
    );
    for (const notice of ["device", "halfWidth", "vision", "clock", "duration", "what"]) {
      expect(container.querySelector(`[data-notice="scode.start.notice.${notice}"]`)).not.toBeNull();
    }
    expect(container.textContent).not.toMatch(/\{\w+\}/);
    const begin = screen.getByRole("button", { name: en["scode.start.begin"] }) as HTMLButtonElement;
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
    click(en["scode.start.begin"]);
    expect(window.location.pathname).toBe(scodePaths.practice);
    expect(stored()).toMatchObject({ phase: "practice", block: null, retake: false });
  });

  it("marks a retake only after finishing this task", () => {
    expect(recordCompletionOf(MATRIX_CORE, utcDay(NOW), "standard", NOW)).toBe(true);
    renderAt(scodePaths.start, null);
    expect(document.querySelector("[data-retake-notice]")).toBeNull();
    cleanup();
    expect(recordCompletionOf(SYMBOL_CODING_CORE, utcDay(NOW), "standard", NOW)).toBe(true);
    renderAt(scodePaths.start, null);
    expect(document.querySelector("[data-retake-notice]")).not.toBeNull();
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    click(en["scode.start.begin"]);
    expect(stored()?.retake).toBe(true);
  });
});

describe("practice", () => {
  const digits = practiceDigits(SEED).slice(0, data.model.practiceTrials);

  it("moves on only on a recognised digit, shows right and wrong, and stores only the end of practice", () => {
    const session = startScodeSession(data.manifest.dataVersion, SEED, NOW);
    renderAt(scodePaths.practice, session);
    const before = localStorage.getItem(KEY);
    // Unrecognised typing does not move on; after two in a row the half-width hint appears.
    key({ key: "a" });
    expect(document.querySelector("[data-unrecognized]")).toBeNull();
    key({ key: "Process", code: "KeyA", isComposing: true });
    expect(document.querySelector("[data-unrecognized]")?.textContent).toBe(en["scode.practice.unrecognized"]);
    expect(screen.getByText(format(en["scode.practice.progress"], { current: 1, total: digits.length }))).toBeTruthy();
    // Keys that type nothing never count.
    key({ key: "Shift" });
    key({ key: "Tab" });
    digits.forEach((asked, i) => {
      if (i === 0) {
        // A wrong full-width digit: recognised, marked wrong, the asked digit named.
        const wrong = (asked % 9) + 1;
        key({ key: String.fromCharCode("０".charCodeAt(0) + wrong) });
        expect(screen.getByRole("status").textContent).toBe(format(en["scode.practice.wrong"], { digit: asked }));
        expect(document.querySelector("[data-unrecognized]")).toBeNull();
      } else if (i === 1) {
        // A digit typed while an input method composes is read from the physical key.
        key({ key: "Process", code: `Digit${asked}`, isComposing: true });
        expect(screen.getByRole("status").textContent).toBe(en["scode.practice.correct"]);
      } else if (i === 2) {
        act(() => fireEvent.click(keypad().getByRole("button", { name: String(asked) })));
        expect(screen.getByRole("status").textContent).toBe(en["scode.practice.correct"]);
      } else {
        key({ key: String(asked) });
      }
    });
    expect(document.querySelector("[data-practice-done]")).not.toBeNull();
    expect(localStorage.getItem(KEY)).toBe(before);
    // A right last answer stays a moment, with nothing to press, and then leads to the test's ready screen (2026-12-25).
    expect(screen.queryByRole("button", { name: en["scode.practice.toTest"] })).toBeNull();
    advance(PRACTICE_ADVANCE_MS);
    expect(window.location.pathname).toBe(scodePaths.test);
    expect(stored()?.phase).toBe("ready");
  });

  it("ignores a key with Ctrl held or a repeated key", () => {
    renderAt(scodePaths.practice, startScodeSession(data.manifest.dataVersion, SEED, NOW));
    key({ key: String(digits[0]), ctrlKey: true });
    key({ key: String(digits[0]), repeat: true });
    expect(screen.getByText(format(en["scode.practice.progress"], { current: 1, total: digits.length }))).toBeTruthy();
    expect(document.querySelector("[data-unrecognized]")).toBeNull();
  });

  it("renders nothing without a session", () => {
    expect(renderScreen(<ScodePracticeScreen />, { path: scodePaths.practice, others: [scodeSlot(data, null)] }).container.innerHTML).toBe("");
  });
});

describe("glyphs", () => {
  it("draws the key in one list of nine and the asked symbol, as SVG lines with classes only", () => {
    const { container } = renderAt(scodePaths.test, startBlock(ready(), data.model, NOW));
    const legend = container.querySelector("[data-legend]");
    expect(legend?.querySelectorAll("[data-legend-digit]")).toHaveLength(9);
    // The list role is stated, since list-style: none drops it in Safari with VoiceOver.
    expect(legend?.getAttribute("role")).toBe("list");
    const svgs = container.querySelectorAll("svg[data-glyph]");
    expect(svgs).toHaveLength(10);
    for (const svg of svgs) {
      expect(svg.querySelectorAll("line")).toHaveLength(4);
      for (const el of svg.querySelectorAll("*")) {
        expect(el.hasAttribute("style")).toBe(false);
        expect(el.hasAttribute("fill")).toBe(false);
        expect(el.hasAttribute("stroke")).toBe(false);
      }
    }
    // The asked symbol is the glyph the mapping gives its digit.
    const order = mapping(SEED);
    const asked = digitAt(SEED, 0);
    const glyph = sittingGlyphs(data.glyphs, SEED)[order[asked - 1] as number];
    const target = screen.getByRole("img", { name: en["scode.trial.symbol"] });
    const lines = [...target.querySelectorAll("line")].map((l) => ["x1", "y1", "x2", "y2"].map((a) => Number(l.getAttribute(a))));
    expect(lines).toEqual(glyph?.segments);
    for (let d = 1; d <= 9; d++) expect(screen.getByRole("img", { name: format(en["scode.trial.legendItem"], { digit: d }) })).toBeTruthy();
  });

  it("the keypad has nine digit buttons", () => {
    renderAt(scodePaths.test, startBlock(ready(), data.model, NOW));
    expect(keypad().getAllByRole("button").map((b) => b.textContent)).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
  });
});

describe("test screen", () => {
  const begin = () => click(en["scode.test.begin"]);

  it("redirects to practice before practice ends", () => {
    renderAt(scodePaths.test, startScodeSession(data.manifest.dataVersion, SEED, NOW));
    expect(window.location.pathname).toBe(scodePaths.practice);
  });

  it("starts the timed part, stores its times once, and records keyboard and keypad answers with their times", () => {
    renderAt(scodePaths.test, ready());
    expect(screen.getByText(format(en["scode.test.ready"], { limitSeconds: LIMIT / 1000 }))).toBeTruthy();
    begin();
    expect(stored()?.block).toMatchObject({ startedAt: NOW, deadlineAt: NOW + LIMIT, hidden: 0, clock: 0, responses: [] });
    advance(1500);
    const first = digitAt(SEED, 0);
    let prevented = false;
    act(() => {
      prevented = !fireEvent.keyDown(window, { key: String(first) });
    });
    expect(prevented).toBe(true);
    advance(700);
    act(() => fireEvent.click(keypad().getByRole("button", { name: String(digitAt(SEED, 1)) })));
    // Other keys are left alone.
    let other = false;
    act(() => {
      other = !fireEvent.keyDown(window, { key: "a" });
    });
    expect(other).toBe(false);
    expect(stored()?.block?.responses).toEqual([
      { digit: first, atMs: 1500, via: "k" },
      { digit: digitAt(SEED, 1), atMs: 2200, via: "p" },
    ]);
    expect(stored()?.block?.startedAt).toBe(NOW);
    const timer = screen.getByRole("progressbar", { name: en["scode.test.timer"] }) as HTMLProgressElement;
    expect(timer.max).toBe(LIMIT);
  });

  it("announces the time left once, politely, near the end of the timed part", () => {
    const { container } = renderAt(scodePaths.test, ready());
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

  it("records nothing at the deadline and finishes the sitting", () => {
    renderAt(scodePaths.test, ready());
    begin();
    advance(LIMIT - 1 - TICK_MARGIN);
    expect(stored()?.phase).toBe("running");
    advance(2 * TICK_MARGIN);
    expect(stored()).toMatchObject({ phase: "finished", status: "finished" });
    expect(window.location.pathname).toBe(scodePaths.result);
  });

  it("a reload during the timed part counts one interruption and does not stop the clock", () => {
    renderAt(scodePaths.test, startBlock(ready(), data.model, NOW - 5000));
    advance(1);
    expect(stored()?.block?.hidden).toBe(1);
    // The page unloads: pagehide, then the visibility change to hidden; the next page counts it.
    act(() => void window.dispatchEvent(new Event("pagehide")));
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(stored()?.block?.hidden).toBe(1);
    advance(LIMIT);
    expect(stored()?.status).toBe("finished");
  });

  it("a hidden page counts an interruption each time it is hidden", () => {
    renderAt(scodePaths.test, ready());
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
    expect(stored()?.block?.hidden).toBe(2);
  });

  it("a reload with the wall clock set back does not give the time again", () => {
    const started = startBlock(ready(), data.model, NOW);
    const block = started.block as NonNullable<ScodeSession["block"]>;
    const answered: ScodeSession = { ...started, block: { ...block, responses: [{ digit: digitAt(SEED, 0), atMs: LIMIT - 10_000, via: "k" }] } };
    vi.setSystemTime(NOW - 3_600_000);
    renderAt(scodePaths.test, answered);
    advance(1);
    expect(stored()?.block?.clock).toBe(1);
    advance(10_000 + TICK_MARGIN);
    expect(stored()?.status).toBe("finished");
  });

  it("an answer given after the deadline but before the next tick is not recorded and ends the part", () => {
    renderAt(scodePaths.test, ready());
    begin();
    advance(1000);
    key({ key: String(digitAt(SEED, 0)) });
    const before = stored()?.block?.responses;
    expect(before).toHaveLength(1);
    // Ticks fall every 250 ms from the start, so the deadline is itself a tick. Stop 100 ms short of
    // it (after the tick at LIMIT - 250), then move the device clock 150 ms ahead, well inside the
    // tolerance: the elapsed time passes the deadline while the next tick has not run yet.
    advance(LIMIT - 1000 - 100);
    vi.setSystemTime(Date.now() + 150);
    key({ key: String(digitAt(SEED, 1)) });
    expect(stored()).toMatchObject({ phase: "finished", status: "finished" });
    expect(stored()?.block?.clock).toBe(0);
    expect(stored()?.block?.responses).toEqual(before);
    expect(window.location.pathname).toBe(scodePaths.result);
  });

  it("a clock set back during the part counts once when it begins, keeps the time used, and counts a second onset again", () => {
    // A jump a little over the tolerance keeps the wall clock after the start, so each jump is its own onset.
    const jump = data.model.clockToleranceMs + 1000;
    renderAt(scodePaths.test, ready());
    begin();
    advance(30_000);
    expect(stored()?.block?.clock).toBe(0);
    vi.setSystemTime(Date.now() - jump);
    advance(TICK_MARGIN);
    expect(stored()?.block?.clock).toBe(1);
    // Later ticks measure from the new baseline: no further count.
    advance(2000);
    advance(2000);
    expect(stored()?.block?.clock).toBe(1);
    expect(stored()?.phase).toBe("running");
    // A second onset counts again, and only once.
    vi.setSystemTime(Date.now() - jump);
    advance(TICK_MARGIN);
    expect(stored()?.block?.clock).toBe(2);
    advance(2000);
    expect(stored()?.block?.clock).toBe(2);
    // The time already used is kept: the part ends by the page's own clock, not later by the wall clock set back.
    const used = 30_000 + TICK_MARGIN + 4000 + TICK_MARGIN + 2000;
    advance(LIMIT - used - 2 * TICK_MARGIN);
    expect(stored()?.phase).toBe("running");
    advance(4 * TICK_MARGIN);
    expect(stored()).toMatchObject({ phase: "finished", status: "finished" });
  });

  it("counts a page restored from the back/forward cache, but not a page shown again that was not unloaded", () => {
    const pageShow = (persisted: boolean) => act(() => void window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted })));
    const pageHide = () => act(() => void window.dispatchEvent(new Event("pagehide")));
    renderAt(scodePaths.test, ready());
    begin();
    advance(500);
    pageShow(true);
    expect(stored()?.block?.hidden).toBe(0);
    pageHide();
    pageShow(false);
    expect(stored()?.block?.hidden).toBe(0);
    pageHide();
    pageShow(true);
    expect(stored()?.block?.hidden).toBe(1);
    // The unloading mark is cleared by the show: a second show alone counts nothing.
    pageShow(true);
    expect(stored()?.block?.hidden).toBe(1);
  });

  it("a timed part whose deadline passed while away ends on mount with nothing added", () => {
    renderAt(scodePaths.test, startBlock(ready(), data.model, NOW - LIMIT - 10));
    advance(1);
    expect(stored()).toMatchObject({ status: "finished" });
    expect(stored()?.block?.responses).toEqual([]);
  });

  it("stops taking answers at the storage limit and says so", () => {
    const small: ScData = { ...data, model: { ...data.model, maxResponses: 2 } };
    renderAt(scodePaths.test, ready(), { data: small });
    begin();
    for (let i = 0; i < 3; i++) {
      advance(400);
      key({ key: String(digitAt(SEED, i)) });
    }
    expect(stored()?.block?.responses).toHaveLength(2);
    expect(document.querySelector("[data-capped]")?.textContent).toBe(en["scode.test.capped"]);
    expect((keypad().getByRole("button", { name: "1" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the save-failed notice when storage refuses a write", () => {
    renderAt(scodePaths.test, ready());
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    try {
      begin();
      expect(screen.getByRole("alert").textContent).toBe(en["test.saveFailed"]);
    } finally {
      setItem.mockRestore();
    }
  });
});

describe("result and details without a finished sitting", () => {
  const direct = (ui: ReactNode, path: string, session: ScodeSession | null) => renderScreen(ui, { path, others: [scodeSlot(data, session)] });

  it("render nothing for a sitting in progress or without a session", () => {
    const running = startBlock(ready(), data.model, NOW);
    expect(direct(<ScodeResultScreen />, scodePaths.result, running).container.innerHTML).toBe("");
    cleanup();
    expect(direct(<ScodeDetailsScreen />, scodePaths.details, running).container.innerHTML).toBe("");
    cleanup();
    expect(direct(<ScodeResultScreen />, scodePaths.result, null).container.innerHTML).toBe("");
  });
});

describe("result", () => {
  it("shows Gs z with its interval, the count, the notes, the named value with the limits and the experimental list", () => {
    const session = done({ responses: 50, stepMs: 1000 });
    const result = computeScodeResult(session, data);
    const pooled = result.pooled;
    if (!pooled) throw new Error("no pooled reading");
    const { container } = renderAt(scodePaths.result, session);
    expect(en["scode.result.scoreLabel"]).toBe("NORYTHIA Gs z (provisional)");
    expect(ja["scode.result.scoreLabel"]).toBe("NORYTHIA Gs z（暫定）");
    expect(screen.getByRole("heading", { name: en["scode.result.scoreLabel"] })).toBeTruthy();
    expect(container.querySelector("[data-z]")?.textContent).toBe(formatZ(pooled.z, t));
    expect(container.querySelector("[data-z-interval]")?.textContent).toBe(
      format(en["result.interval"], { lo: formatZ(pooled.zLo, t), hi: formatZ(pooled.zHi, t) }),
    );
    expect(container.querySelector("[data-count]")?.textContent).toBe(
      format(en["scode.result.count"], { limitSeconds: LIMIT / 1000, count: 50, responses: 50 }),
    );
    expect(container.querySelectorAll("[data-interval-note]")).toHaveLength(0);
    // The value, its label and its interval sit together.
    const row = container.querySelector('[data-norms] [data-norm="iq"]');
    expect(row?.textContent).toContain(en["scode.result.iq"]);
    expect(row?.textContent).toContain(formatScoreBound(pooled.iq.value, t));
    expect(row?.textContent).toContain(format(en["norm.result.interval"], { lo: formatScoreBound(pooled.iq.lo, t), hi: formatScoreBound(pooled.iq.hi, t) }));
    expect(container.querySelector("[data-norm-limits]")?.textContent).toContain(`${formatInteger(norms.reference.n)} people`);
    expect(container.querySelector("[data-norm-limits]")?.textContent).not.toContain(String(norms.reference.n));
    expect(container.querySelector("[data-age-note]")?.textContent).toBe(en["scode.result.age"]);
    expect(container.querySelector("[data-norms] [data-experimental]")?.textContent).toBe(en["result.experimental"]);
    expect(container.querySelector("[data-missed]")).toBeNull();
    expect(container.textContent).not.toMatch(/percentile|百分位|\{\w+\}/i);
  });

  it("notes every flag in order and makes the intervals indicative", () => {
    const sloppy = done({ responses: 60, stepMs: 200, play: WRONG, via: (i) => (i === 0 ? "p" : "k") });
    const block = sloppy.block as NonNullable<ScodeSession["block"]>;
    const session: ScodeSession = { ...sloppy, retake: true, block: { ...block, hidden: 1 } };
    const small: ScData = { ...data, model: { ...data.model, maxResponses: 60 } };
    const { container } = renderAt(scodePaths.result, session, { data: small });
    expect([...container.querySelectorAll("[data-interval-note]")].map((n) => n.getAttribute("data-interval-note"))).toEqual([
      "accuracy",
      "interrupted",
      "capped",
      "pointer",
      "retake",
    ]);
    // Nothing correct: both ends are the lowest the table can show, which is said in place of the interval.
    expect(container.querySelector("[data-z-interval]")?.textContent).toBe(en["norm.result.edge.atOrBelow"]);
    expect(container.querySelector('[data-norm="iq"]')?.textContent).toContain(en["norm.result.edge.atOrBelow"]);
    expect(container.textContent).not.toMatch(/interval: (\S+ or below) to \1/);
  });

  it("hides the named value and the share without norms", () => {
    const noNorms: ScData = { ...data, scale: { ...data.scale, norms: null } };
    const { container } = renderAt(scodePaths.result, done(), { data: noNorms });
    expect(container.querySelector("[data-norms]")).toBeNull();
    expect(container.querySelector("[data-z]")).toBeNull();
    expect(container.querySelector("[data-count]")).not.toBeNull();
    expect(screen.queryByRole("checkbox", { name: en["scode.share.include"] })).toBeNull();
  });

  it("puts the estimate in the share text by default, and takes it out when unchecked (#46)", () => {
    renderAt(scodePaths.result, done());
    const box = screen.getByRole("checkbox", { name: en["scode.share.include"] }) as HTMLInputElement;
    const text = () => (screen.getByRole("textbox", { name: en["result.share.textLabel"] }) as HTMLTextAreaElement).value;
    expect(box.checked).toBe(true);
    expect(text()).toMatch(/Estimated IQ \(reference only, /);
    expect(text()).not.toMatch(/guarantee/i);
    act(() => void fireEvent.click(box));
    expect(text()).not.toMatch(/IQ/);
  });
});

describe("details", () => {
  it("give the interval, the timing, device, transfer and comparison notes from the data", () => {
    const { container } = renderAt(scodePaths.details, done());
    expect(container.querySelector("[data-half-width]")?.textContent).toBe(
      format(en["scode.details.interval.body"], { halfWidth: formatDecimal(norms.error.halfWidth) }),
    );
    expect(container.querySelector("[data-self-timed]")?.textContent).toBe(en["scode.details.selfTimed"]);
    expect(container.querySelector("[data-device]")?.textContent).toBe(en["scode.details.device"]);
    expect(container.querySelector("[data-transfer]")?.textContent).toBe(format(en["scode.details.transfer"], { digits: 9 }));
    expect(screen.getByText(en["scode.details.notComparable"])).toBeTruthy();
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });

  it("list the notes with their numbers", () => {
    const sloppy = done({ responses: 60, stepMs: 200, play: WRONG, via: (i) => (i < 3 ? "p" : "k") });
    const block = sloppy.block as NonNullable<ScodeSession["block"]>;
    const session: ScodeSession = { ...sloppy, retake: true, block: { ...block, hidden: 2, clock: 1 } };
    const result = computeScodeResult(session, data);
    const { container } = renderAt(scodePaths.details, session);
    expect([...container.querySelectorAll("[data-interval-note]")].map((n) => n.textContent)).toEqual([
      format(en["scode.details.accuracy"], { total: 60, correct: 0, threshold: formatPercent(data.model.conditions.accuracy.min) }),
      format(en["scode.details.interrupted"], { hidden: 2, clock: 1, minStep: data.model.minStepMs, quickSteps: result.interrupted.quickSteps }),
      format(en["scode.details.pointer"], { pointer: 3 }),
      format(en["details.interval.retake"], { retakeDays: RETAKE_DAYS }),
    ]);
    expect(result.interrupted.quickSteps).toBeGreaterThan(0);
  });

  it("show an age band's value only on the screen: never in storage, the address, the history state or the share text", () => {
    const session = done({ responses: 50 });
    renderAt(scodePaths.details, session);
    const before = { ...localStorage };
    const path = window.location.href;
    const state = JSON.stringify(window.history.state);
    const select = screen.getByRole("combobox", { name: en["scode.details.band.label"] }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(["", ...norms.ageBands.filter((b) => b.offered).map((b) => String(b.id))]);
    const band = norms.ageBands[0] as (typeof norms.ageBands)[number];
    act(() => fireEvent.change(select, { target: { value: String(band.id) } }));
    const reading = bandResult(computeScodeResult(session, data), data, band.id);
    if (!reading) throw new Error("no band reading");
    const row = document.querySelector("[data-band-row]");
    expect(row?.getAttribute("aria-live")).toBe("polite");
    expect(row?.textContent).toContain(format(en["scode.details.band.rowHeading"], { ageMin: band.ageMin, ageMax: band.ageMax }));
    expect(row?.textContent).toContain(en["scode.details.band.iq"]);
    expect(row?.textContent).toContain(formatScoreBound(reading.iq.value, t));
    // Counts of people are grouped by thousands.
    expect(band.n).toBeGreaterThanOrEqual(1000);
    expect(row?.textContent).toContain(`${formatInteger(band.n)} people`);
    expect(row?.textContent).not.toContain(` ${band.n} people`);
    expect({ ...localStorage }).toEqual(before);
    expect(window.location.href).toBe(path);
    expect(JSON.stringify(window.history.state)).toBe(state);
    act(() => fireEvent.change(select, { target: { value: "" } }));
    expect(document.querySelector("[data-band-row]")?.textContent).toBe("");
  });

  it("leave a band that is not offered out of the choice and name it", () => {
    const bands = norms.ageBands.map((b, i) => (i === 2 ? { ...b, offered: false, reliability: { ...b.reliability, value: -0.1 } } : b));
    const narrowed: ScData = { ...data, scale: { ...data.scale, norms: { ...norms, ageBands: bands } } };
    renderAt(scodePaths.details, done({ responses: 50 }), { data: narrowed });
    const select = screen.getByRole("combobox", { name: en["scode.details.band.label"] }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(["", "1", "2", "4", "5", "6"]);
    const missing = bands[2] as (typeof bands)[number];
    expect(document.querySelector("[data-bands-not-offered]")?.textContent).toBe(
      format(en["scode.details.band.notOffered"], { bands: format(en["scode.details.band.option"], { ageMin: missing.ageMin, ageMax: missing.ageMax }) }),
    );
  });

  it("show both intervals as indicative for a flagged sitting and neither for a calm one, and no band after a remount", () => {
    for (const [session, rough] of [[{ ...done({ responses: 50 }), retake: true }, true], [done({ responses: 50 }), false]] as const) {
      const { container } = renderAt(scodePaths.details, session);
      const select = screen.getByRole("combobox", { name: en["scode.details.band.label"] });
      act(() => fireEvent.change(select, { target: { value: "1" } }));
      expect(container.querySelector("[data-z-values]")?.textContent?.includes("indicative interval"), String(rough)).toBe(rough);
      expect(container.querySelector('[data-band-row] [data-norm="iq"]')?.textContent?.includes("Indicative"), String(rough)).toBe(rough);
      cleanup();
    }
    renderAt(scodePaths.details, done({ responses: 50 }));
    expect((screen.getByRole("combobox", { name: en["scode.details.band.label"] }) as HTMLSelectElement).value).toBe("");
    expect(document.querySelector("[data-band-row]")?.textContent).toBe("");
  });

  it("note a band of low precision and a count its table does not resolve", () => {
    // A count beyond the oldest band's table end: both interval ends fall in that open end.
    const old = norms.ageBands.at(-1) as (typeof norms.ageBands)[number];
    const count = old.table.ceiling + Math.ceil(norms.error.halfWidth) + 2;
    const session = done({ responses: count, stepMs: Math.floor((LIMIT - 1000) / count) });
    expect(computeScodeResult(session, data).count).toBe(count);
    const reading = bandResult({ count }, data, old.id);
    if (!reading) throw new Error("no band reading");
    expect(reading.bothOpen).toBe(true);
    renderAt(scodePaths.details, session);
    const select = screen.getByRole("combobox", { name: en["scode.details.band.label"] });
    act(() => fireEvent.change(select, { target: { value: String(old.id) } }));
    expect(document.querySelector("[data-band-both-open]")?.textContent).toBe(format(en["scode.details.band.bothOpen"], { bound: formatScoreBound(reading.iq.value, t) }));
    expect(document.querySelector('[data-band-row] [data-norm="iq"]')).toBeNull();
    expect(old.reliability.value).toBeLessThan(0.7);
    expect(document.querySelector("[data-band-low-precision]")).not.toBeNull();
  });
});

describe("share", () => {
  const catalogs = { en, ja } as const;
  const plays: Record<string, ResponsePlay> = { correct: CORRECT, wrong: WRONG };

  it("names the task in the qualifications that are always kept", () => {
    expect(en["scode.share.limits"]).toMatch(/symbol coding/i);
    expect(ja["scode.share.limits"]).toContain("符号置換");
  });

  /** Every condition missed: the longest experimental line. */
  const allMissed: ScData = { ...data, status: { ...data.status, conditions: data.status.conditions.map((c) => ({ ...c, met: false })) } };
  const noAgeRange = (text: string, tr: Translate) => {
    for (const band of norms.ageBands) expect(text).not.toContain(tr("scode.details.band.option", { ageMin: band.ageMin, ageMax: band.ageMax }));
  };

  it("fits the limit in both languages in the longest case and keeps every qualifying line", () => {
    // All five flags, every condition missed, the largest count and the widest numbers (both interval ends at the open end).
    const count = data.model.maxResponses;
    const longest = (play: ResponsePlay) => {
      const s = done({ responses: count, stepMs: Math.floor((LIMIT - 100) / count), firstMs: 50, play, via: (i) => (i === 0 ? "p" : "k") });
      return { ...s, retake: true, block: { ...(s.block as NonNullable<ScodeSession["block"]>), hidden: 1 } };
    };
    // Mostly correct, so the count sits beyond the table while the accuracy flag is still raised.
    const mostly: ResponsePlay = (asked, i) => (i % 4 === 0 ? WRONG(asked, i) : asked);
    for (const [locale, catalog] of Object.entries(catalogs)) {
      const tr: Translate = (k, vars) => format(catalog[k], vars);
      const session = longest(mostly);
      const result = computeScodeResult(session, allMissed);
      const pooled = result.pooled;
      if (!pooled) throw new Error("no pooled reading");
      expect(result.responses).toBe(count);
      expect(scodeNotes(result)).toEqual(["accuracy", "interrupted", "capped", "pointer", "retake"]);
      expect(pooled.bothOpen).toBe(true);
      for (const includeZ of [false, true]) {
        const share = shareFor(tr, allMissed, pooled, { includeZ, includeEstimate: true, notes: scodeNotes(result), experimental: true });
        const label = `${locale} z:${includeZ}`;
        expect(weightedLength(share.text), label).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
        expect(share.text, label).toContain(
          tr("scode.share.value.edge", { iq: formatShareBound(pooled.iq.value, tr), edge: tr("norm.result.edge.atOrAbove") }),
        );
        expect(share.text, label).toContain(tr("scode.share.limits", { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax }));
        expect(share.text, label).toContain(tr("scode.share.notComparable"));
        expect(share.text, label).toContain(
          tr("scode.share.notes", { notes: SCODE_NOTES.map((n) => tr(`scode.share.note.${n}`)).join(tr("scode.share.noteSeparator")) }),
        );
        expect(share.text, label).toContain(tr("scode.share.experimental", { ids: ["A1", "A2", "A3"].join(tr("scode.share.idSeparator")) }));
        noAgeRange(share.text, tr);
      }
    }
  });

  it("with each flag set alone, gives the rough-interval wording and that flag's note", () => {
    const calm = done({ responses: 50, stepMs: 1000 });
    const block = calm.block as NonNullable<ScodeSession["block"]>;
    const cases: Record<ScodeNote, { session: ScodeSession; data: ScData }> = {
      accuracy: { session: done({ responses: 50, stepMs: 1000, play: WRONG }), data },
      interrupted: { session: { ...calm, block: { ...block, hidden: 1 } }, data },
      capped: { session: calm, data: { ...data, model: { ...data.model, maxResponses: 50 } } },
      pointer: { session: done({ responses: 50, stepMs: 1000, via: (i) => (i === 3 ? "p" : "k") }), data },
      retake: { session: { ...calm, retake: true }, data },
    };
    for (const [locale, catalog] of Object.entries(catalogs)) {
      const tr: Translate = (k, vars) => format(catalog[k], vars);
      for (const note of SCODE_NOTES) {
        const { session, data: d } = cases[note];
        const result = computeScodeResult(session, d);
        expect(scodeNotes(result), note).toEqual([note]);
        const pooled = result.pooled;
        if (!pooled) throw new Error("no pooled reading");
        const share = shareFor(tr, d, pooled, { includeZ: false, includeEstimate: true, notes: scodeNotes(result), experimental: experimental(d.status) });
        const label = `${locale} ${note}`;
        expect(share.text, label).toContain(
          pooled.iq.lo.bound === "atOrBelow" && pooled.iq.hi.bound === "atOrBelow"
            ? tr("scode.share.value.edge", { iq: formatShareBound(pooled.iq.value, tr), edge: tr("norm.result.edge.atOrBelow") })
            : tr("scode.share.value.outside", { iq: formatShareBound(pooled.iq.value, tr), lo: formatShareBound(pooled.iq.lo, tr), hi: formatShareBound(pooled.iq.hi, tr) }),
        );
        expect(share.text, label).toContain(tr("scode.share.notes", { notes: tr(`scode.share.note.${note}`) }));
        expect(weightedLength(share.text), label).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
        noAgeRange(share.text, tr);
      }
      // A calm sitting: the nominal interval and no notes.
      const result = computeScodeResult(calm, data);
      const pooled = result.pooled;
      if (!pooled) throw new Error("no pooled reading");
      const share = shareFor(tr, data, pooled, { includeZ: true, includeEstimate: true, notes: [], experimental: experimental(data.status) });
      expect(share.text).toContain(tr("scode.share.value", { iq: formatShareBound(pooled.iq.value, tr), lo: formatShareBound(pooled.iq.lo, tr), hi: formatShareBound(pooled.iq.hi, tr) }));
      for (const note of SCODE_NOTES) expect(share.text).not.toContain(tr("scode.share.notes", { notes: tr(`scode.share.note.${note}`) }));
      const ids = missedConditions(data.status).join(tr("scode.share.idSeparator"));
      expect(share.text.includes(tr("scode.share.experimental", { ids }))).toBe(experimental(data.status));
    }
  });

  it("without the estimate, keeps line 1 and leaves out the norm's qualifications", () => {
    for (const [, catalog] of Object.entries(catalogs)) {
      const tr: Translate = (k, vars) => format(catalog[k], vars);
      for (const [name, play] of Object.entries(plays)) {
        const result = computeScodeResult(done({ responses: 50, play }), data);
        const pooled = result.pooled;
        if (!pooled) throw new Error("no pooled reading");
        const share = shareFor(tr, data, pooled, { includeZ: true, includeEstimate: false, notes: scodeNotes(result), experimental: experimental(data.status) });
        expect(share.line, name).toBe("full");
        expect(share.text, name).toContain(tr("scode.share.lineWithZ", { limitSeconds: LIMIT / 1000, z: formatZ(pooled.z, tr) }));
        expect(share.text, name).not.toContain(tr("scode.share.notComparable"));
        expect(isOutsideClaim(result), name).toBe(name === "wrong");
      }
    }
  });
});

describe("sources", () => {
  it("shows the symbol coding method group with every value filled from the data", () => {
    const { container } = renderScreen(<SourcesScreen />, { others: [scodeSlot()] });
    const group = container.querySelector('[data-method-group="symbol-coding"]');
    expect(group).not.toBeNull();
    expect(group?.textContent).not.toMatch(/\{\w+\}/);
    const vars = scodeMethodVars(t, data);
    expect(group?.querySelector('[data-scode-method="interval"]')?.textContent).toContain(format(en["scode.method.interval"], vars));
    expect(group?.querySelector('[data-scode-method="conditions"]')?.textContent).toContain(format(en["scode.method.conditions"], vars));
    expect(group?.querySelector('[data-scode-method="status"]')?.textContent).toContain(
      format(en["scode.method.status.missed"], {
        missed: missedConditions(data.status).map((id) => en[`scode.conditionName.${id}`]).join(en["scode.conditionName.separator"]),
      }),
    );
    expect(group?.querySelector('[data-scode-method="task"]')?.textContent).toContain("jaffe2022");
    for (const id of ["jaffe2022", "jaffe2022data", "morrison2015"]) expect(container.querySelector(`[data-source="${id}"]`)).not.toBeNull();
  });

  it("leaves out the sections that read the norms without them", () => {
    const shipped = scodeShippedData();
    const { container } = renderScreen(<SourcesScreen />, { others: [scodeSlot({ ...shipped, scale: { ...shipped.scale, norms: null } })] });
    const sections = [...container.querySelectorAll("[data-scode-method]")].map((s) => s.getAttribute("data-scode-method"));
    expect(sections).toEqual(["task", "scoring", "timeCounts", "conditions", "status"]);
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });
});

describe("registry and storage", () => {
  it("is registered with its own routes, roles and keys", () => {
    expect(SYMBOL_CODING.roles.consentPaths).toEqual([scodePaths.practice, scodePaths.test]);
    expect(KEY).toBe("norythia.session.symbol-coding.v1");
    expect(historyKey(SCODE_ID)).toBe("norythia.history.symbol-coding.v1");
  });
});
