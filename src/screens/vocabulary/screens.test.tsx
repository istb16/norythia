// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../../App.tsx";
import { VOCABULARY } from "../../battery/vocabulary.tsx";
import { historyKey, sessionKey } from "../../core/battery/keys.ts";
import { recordCompletionOf, saveStoredSession, utcDay } from "../../core/battery/store.ts";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../../core/share/share.ts";
import { isOutsideClaim, vocabNotes } from "../../core/vocabulary/conditions.ts";
import { VOCAB_ID, VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { computeVocabResult, finishPractice, showWord, startTest, startVocabSession, type VocabSession } from "../../core/vocabulary/engine.ts";
import { answerIndex, missedConditions, type VocabData } from "../../core/vocabulary/schemas.ts";
import { CORRECT, firstRight, playVocab, WRONG, type WordPlay } from "../../core/vocabulary/testing.ts";
import { format, type Translate } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import { formatScoreBound, formatThetaBound } from "../format.ts";
import { SourcesScreen } from "../SourcesScreen.tsx";
import { PRACTICE_ADVANCE_MS } from "../practiceAdvance.ts";
import { preloadScreens, renderScreen, vocabShippedData, vocabSlot } from "../testing.tsx";
import { vocabMethodVars } from "./method.ts";
import { taskVars, vocabPaths } from "./paths.ts";
import { iqOf, thetaShare } from "../task/thetaResult.ts";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

const NOW = Date.UTC(2026, 11, 15, 12);
const SEED = 4242;
const KEY = sessionKey(VOCAB_ID);
const data = vocabShippedData();
const LIMIT = data.model.deadlineMs;
const FIXATION = data.model.fixationMs;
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
function renderAt(path: string, session: VocabSession | null, options: { data?: VocabData; locale?: "en" | "ja" } = {}) {
  const d = options.data ?? data;
  if (session) saveStoredSession(VOCABULARY_CORE, session, Date.now());
  return renderScreen(<AppRoutes />, { path, others: [vocabSlot(d, session)], ...(options.locale ? { locale: options.locale } : {}) });
}

function stored(): VocabSession | null {
  const raw = localStorage.getItem(KEY);
  return raw === null ? null : (JSON.parse(raw) as VocabSession);
}

/** A mouse press: the pointer press, then the click (practice moves on by itself only after a pointer answer). */
const press = (element: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(element);
    fireEvent.click(element);
  });
const click = (name: string) => press(screen.getByRole("button", { name }));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const options = () => within(screen.getByRole("group", { name: en["vocab.trial.options"] }));
const choose = (option: string) => press(options().getByRole("button", { name: option }));
const word = (i: number) => data.items.items[i] as (typeof data.items.items)[number];

/** A finished sitting played well before now. */
const done = (opts: Parameters<typeof playVocab>[3] = {}): VocabSession => ({
  ...playVocab(data, SEED, NOW - 10 * 60_000, opts),
  updatedAt: NOW,
  completedDay: utcDay(NOW),
});

const ready = () => finishPractice(startVocabSession(data.manifest.dataVersion, SEED, NOW));
const running = () => startTest(ready());

describe("start", () => {
  it("needs both consents, notes the English task, gives the notices from the data, and begins at practice", () => {
    const { container } = renderAt(vocabPaths.start, null);
    expect(container.querySelector('[data-notice="vocab.start.notice.time"]')?.textContent).toBe(format(en["vocab.start.notice.time"], taskVars(data)));
    expect(container.querySelector('[data-notice="vocab.start.notice.language"]')?.textContent).toBe(en["vocab.start.notice.language"]);
    expect(container.textContent).not.toMatch(/\{\w+\}/);
    const begin = screen.getByRole("button", { name: en["vocab.start.begin"] }) as HTMLButtonElement;
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(2);
    act(() => fireEvent.click(boxes[0]!));
    expect(begin.disabled).toBe(true);
    act(() => fireEvent.click(boxes[1]!));
    expect(begin.disabled).toBe(false);
    click(en["vocab.start.begin"]);
    expect(window.location.pathname).toBe(vocabPaths.practice);
    expect(stored()).toMatchObject({ phase: "practice", responses: [], shown: null, retake: false });
  });

  it("marks a retake only after finishing this task", () => {
    expect(recordCompletionOf(MATRIX_CORE, utcDay(NOW), "standard", NOW)).toBe(true);
    renderAt(vocabPaths.start, null);
    expect(document.querySelector("[data-retake-notice]")).toBeNull();
    cleanup();
    expect(recordCompletionOf(VOCABULARY_CORE, utcDay(NOW), "standard", NOW)).toBe(true);
    renderAt(vocabPaths.start, null);
    expect(document.querySelector("[data-retake-notice]")).not.toBeNull();
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    click(en["vocab.start.begin"]);
    expect(stored()?.retake).toBe(true);
  });

  it("in Japanese, is not opened: says the page is offered in another language without naming it, and switches to English (#18)", async () => {
    renderAt(vocabPaths.start, null, { locale: "ja" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(ja["localeOnly.title"]);
    expect(document.body.textContent).not.toContain(ja["test.vocabulary.name"]);
    expect(document.querySelector('[data-notice="vocab.start.notice.language"]')).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: ja["header.locale.en"] })));
    expect(document.querySelector('[data-notice="vocab.start.notice.language"]')?.textContent).toBe(en["vocab.start.notice.language"]);
  });
});

describe("short form (#18)", () => {
  it("its start says it is the short form with its word count, and begins a short sitting", () => {
    renderAt(vocabPaths.startShort, null);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["vocab.start.titleShort"]);
    expect(document.querySelector("[data-form-short]")?.textContent).toBe(en["task.start.short"]);
    expect(taskVars(data, "short")).toMatchObject({ count: 15, minutes: data.model.short.estimatedMinutes });
    for (const box of screen.getAllByRole("checkbox")) act(() => fireEvent.click(box));
    click(en["vocab.start.begin"]);
    expect(window.location.pathname).toBe(vocabPaths.practice);
    expect(stored()?.form).toBe("short");
  });

  it("the test shows the short form's second word after the first, and the result names the form", () => {
    const running = startTest(finishPractice(startVocabSession(data.manifest.dataVersion, SEED, NOW, false, "short")));
    const second = showWord({ ...running, responses: [{ choice: 0, rtMs: 1000 }] }, data, NOW);
    const { unmount } = renderAt(vocabPaths.test, second);
    expect(screen.getByText(word(2).target)).toBeTruthy();
    unmount();
    localStorage.clear();
    const finished = { ...playVocab(data, SEED, NOW, { form: "short" }), completedDay: utcDay(NOW) };
    const result = renderAt(vocabPaths.result, finished);
    expect(result.container.querySelector('[data-form="short"]')?.textContent).toBe(format(en["task.form.taken"], { version: en["form.short.name"] }));
    expect(VOCABULARY.roles.shortStartPath).toBe(vocabPaths.startShort);
  });
});

describe("practice", () => {
  it("shows the closest word after each answer, untimed, and stores only the end of practice", () => {
    renderAt(vocabPaths.practice, startVocabSession(data.manifest.dataVersion, SEED, NOW));
    const [first, second] = data.items.practice;
    if (!first || !second) throw new Error("two practice words");
    expect(screen.getByText(first.target).getAttribute("lang")).toBe("en");
    advance(60_000);
    // A wrong option: the closest word is named and marked with text, and the options no longer respond.
    const wrong = first.options.find((o) => o !== first.answer) as string;
    choose(wrong);
    expect(document.querySelector("[data-feedback] [data-result]")?.textContent).toBe(format(en["vocab.practice.wrong"], { answer: first.answer }));
    expect(document.querySelector(`[data-option="${answerIndex(first)}"]`)?.getAttribute("data-reveal")).toBe("vocab.trial.answer");
    expect(document.querySelector(`[data-option="${first.options.indexOf(wrong)}"]`)?.getAttribute("data-reveal")).toBe("vocab.trial.chosen");
    act(() => fireEvent.click(document.querySelector(`[data-option="${answerIndex(first)}"]`) as HTMLElement));
    expect(document.querySelector("[data-feedback] [data-result]")?.getAttribute("data-result")).toBe("wrong");
    click(en["vocab.practice.next"]);
    choose(second.answer);
    expect(document.querySelector("[data-feedback] [data-result]")?.textContent).toBe(en["vocab.practice.correct"]);
    expect(stored()?.phase).toBe("practice");
    click(en["vocab.practice.next"]);
    // Straight to the test's ready screen, with no page in between (2026-12-25).
    expect(stored()).toMatchObject({ phase: "ready", responses: [] });
    expect(window.location.pathname).toBe(vocabPaths.test);
  });

  it("moves on by itself after a right answer and waits after a wrong one", () => {
    renderAt(vocabPaths.practice, startVocabSession(data.manifest.dataVersion, SEED, NOW));
    const [first, second] = data.items.practice;
    if (!first || !second) throw new Error("two practice words");
    const progress = (i: number) => screen.queryByText(format(en["vocab.practice.progress"], { current: i, total: data.items.practice.length }));
    choose(first.options.find((o) => o !== first.answer) as string);
    advance(PRACTICE_ADVANCE_MS * 5);
    expect(progress(1)).toBeTruthy();
    click(en["vocab.practice.next"]);
    choose(second.answer);
    advance(PRACTICE_ADVANCE_MS - 1);
    expect(progress(2)).toBeTruthy();
    advance(1);
    expect(screen.queryByRole("button", { name: en["vocab.practice.next"] })).toBeNull();
    expect(progress(2)).toBeNull();
  });

  it("goes to the test once the test has begun", () => {
    renderAt(vocabPaths.practice, running());
    expect(window.location.pathname).toBe(vocabPaths.test);
  });
});

describe("test screen", () => {
  const begin = () => click(en["vocab.test.begin"]);

  it("redirects to practice before practice ends", () => {
    renderAt(vocabPaths.test, startVocabSession(data.manifest.dataVersion, SEED, NOW));
    expect(window.location.pathname).toBe(vocabPaths.practice);
  });

  it("begins with a button, shows each word after the fixation, stores its times once, and records the choice and its time", async () => {
    renderAt(vocabPaths.test, ready());
    expect(screen.getByText(format(en["vocab.test.ready"], taskVars(data)))).toBeTruthy();
    begin();
    expect(stored()).toMatchObject({ phase: "running", shown: null });
    expect(document.querySelector("[data-fixation]")).not.toBeNull();
    advance(FIXATION - 1);
    expect(stored()?.shown).toBeNull();
    advance(1);
    expect(stored()?.shown).toEqual({ index: 0, startedAt: NOW + FIXATION, deadlineAt: NOW + FIXATION + LIMIT });
    expect(screen.getByText(word(0).target)).toBeTruthy();
    // The options sit in one group, in the file's order, and the focus is on the first.
    expect(options().getAllByRole("button").map((b) => b.textContent)).toEqual([...word(0).options]);
    await act(async () => {});
    expect(document.activeElement?.getAttribute("data-option")).toBe("0");
    advance(1200);
    choose(word(0).answer);
    expect(stored()?.responses).toEqual([{ choice: answerIndex(word(0)), rtMs: 1200 }]);
    expect(stored()?.shown).toBeNull();
    advance(FIXATION);
    expect(stored()?.shown?.index).toBe(1);
  });

  it("shows the time left only in the last seconds, and times a word out at its deadline", () => {
    renderAt(vocabPaths.test, running());
    advance(FIXATION);
    const shownAt = LIMIT - data.model.countdownShownMs;
    advance(shownAt - TICK_MARGIN);
    expect(document.querySelector("[data-countdown]")).toBeNull();
    advance(2 * TICK_MARGIN);
    expect(document.querySelector("[data-countdown]")?.textContent).toBe(format(en["vocab.test.timeLeft"], { seconds: data.model.countdownShownMs / 1000 }));
    advance(data.model.countdownShownMs);
    expect(stored()?.responses).toEqual([{ choice: null, rtMs: LIMIT }]);
    expect(document.querySelector("[data-fixation]")).not.toBeNull();
  });

  it("announces the time left once, politely, when the countdown appears, and clears it for the next word", () => {
    renderAt(vocabPaths.test, running());
    const region = () => document.querySelector('[data-live="timer"]');
    expect(region()?.getAttribute("aria-live")).toBe("polite");
    advance(FIXATION);
    advance(LIMIT - data.model.countdownShownMs - TICK_MARGIN);
    expect(region()?.textContent).toBe("");
    advance(2 * TICK_MARGIN);
    const text = format(en["test.timer.announce"], { seconds: data.model.countdownShownMs / 1000 });
    expect(region()?.textContent).toBe(text);
    advance(1000);
    expect(region()?.textContent).toBe(text);
    advance(data.model.countdownShownMs);
    expect(document.querySelector("[data-fixation]")).not.toBeNull();
    expect(region()?.textContent).toBe("");
  });

  it("finishes after the last word and moves to the result", () => {
    const before = playVocab(data, SEED, NOW - 60_000, { words: 29 });
    renderAt(vocabPaths.test, { ...before, updatedAt: NOW });
    advance(FIXATION);
    choose(word(29).answer);
    expect(stored()).toMatchObject({ phase: "finished", status: "finished" });
    expect(window.location.pathname).toBe(vocabPaths.result);
  });

  it("a reload while a word is shown counts one interruption and keeps its time", () => {
    renderAt(vocabPaths.test, showWord(running(), data, NOW - 4000));
    advance(1);
    expect(stored()?.hidden).toBe(1);
    expect(stored()?.shown?.startedAt).toBe(NOW - 4000);
    // The page unloads: pagehide, then hidden; the next page counts it, not this one.
    act(() => void window.dispatchEvent(new Event("pagehide")));
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(stored()?.hidden).toBe(1);
    advance(LIMIT - 4000 + TICK_MARGIN);
    expect(stored()?.responses).toEqual([{ choice: null, rtMs: LIMIT }]);
  });

  it("a word whose deadline passed while away is recorded as timed out on sight", () => {
    renderAt(vocabPaths.test, showWord(running(), data, NOW - LIMIT - 5000));
    advance(1);
    expect(stored()).toMatchObject({ hidden: 1, shown: null, responses: [{ choice: null, rtMs: LIMIT }] });
  });

  it("a hidden page counts an interruption each time it is hidden while a word is shown, and not between words", () => {
    renderAt(vocabPaths.test, running());
    const hide = (state: "hidden" | "visible") => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
    };
    hide("hidden");
    hide("visible");
    expect(stored()?.hidden).toBe(0);
    advance(FIXATION);
    hide("hidden");
    hide("visible");
    hide("hidden");
    hide("visible");
    expect(stored()?.hidden).toBe(2);
  });

  it("a wall clock set back while a word is shown counts once and gives no time back", () => {
    renderAt(vocabPaths.test, running());
    advance(FIXATION);
    advance(3000);
    vi.setSystemTime(Date.now() - 3_600_000);
    advance(TICK_MARGIN);
    expect(stored()?.clock).toBe(1);
    advance(TICK_MARGIN);
    expect(stored()?.clock).toBe(1);
    // The page's own clock still counts: the word times out on time.
    advance(LIMIT - 3000);
    expect(stored()?.responses).toEqual([{ choice: null, rtMs: LIMIT }]);
  });

  it("shows the save-failed notice when storage refuses a write", () => {
    renderAt(vocabPaths.test, ready());
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      begin();
      expect(screen.getByRole("alert").textContent).toBe(en["test.saveFailed"]);
    } finally {
      setItem.mockRestore();
    }
  });
});

describe("result", () => {
  it("renders nothing for a sitting in progress", () => {
    const { container } = renderAt(vocabPaths.result, running());
    expect(container.querySelector("[data-theta]")).toBeNull();
  });

  it("shows Gc θ with its interval, the count, the language note, the named value with its limits and the experimental line", () => {
    const session = done({ play: firstRight(20) });
    const { container } = renderAt(vocabPaths.result, session);
    const result = computeVocabResult(session, data);
    const corrected = result.corrected;
    if (!corrected) throw new Error("finished");
    expect(screen.getByRole("heading", { name: en["vocab.result.scoreLabel"] })).toBeTruthy();
    expect(container.querySelector("[data-theta]")?.textContent).toBe(formatThetaBound(corrected.theta, t));
    expect(container.querySelector("[data-theta-interval]")?.textContent).toBe(
      format(en["result.interval"], { lo: formatThetaBound(corrected.lo, t), hi: formatThetaBound(corrected.hi, t) }),
    );
    expect(container.querySelector("[data-count]")?.textContent).toBe(format(en["vocab.result.count"], { score: 20, count: 30, timeouts: 0 }));
    expect(container.querySelector("[data-language]")?.textContent).toBe(en["vocab.result.language"]);
    expect(container.querySelector("[data-interval-note]")).toBeNull();
    const iq = iqOf(data, corrected);
    if (!iq) throw new Error("norms");
    const norm = container.querySelector("[data-norms]");
    expect(norm?.textContent).toContain(en["vocab.result.iq"]);
    expect(norm?.textContent).toContain(formatScoreBound(iq.value, t));
    expect(container.querySelector("[data-norm-limits]")?.textContent).toBe(
      format(en["vocab.result.norm.limits"], { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax }),
    );
    expect(norm?.querySelector("[data-experimental]")?.textContent).toBe(en["result.experimental"]);
    expect(container.querySelector("[data-missed]")).toBeNull();
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });

  it("notes every flag in order and makes the intervals indicative", () => {
    const session = { ...done({ play: (w, i) => (i < 10 ? null : CORRECT(w, i)), rtMs: 300 }), hidden: 1, retake: true };
    const result = computeVocabResult(session, data);
    expect(vocabNotes(result)).toEqual(["timeouts", "fast", "interrupted", "retake"]);
    expect(isOutsideClaim(result)).toBe(true);
    const { container } = renderAt(vocabPaths.result, session);
    expect([...container.querySelectorAll("[data-interval-note]")].map((p) => p.getAttribute("data-interval-note"))).toEqual([
      "timeouts",
      "fast",
      "interrupted",
      "retake",
    ]);
    expect(container.querySelector("[data-theta-interval]")?.textContent).toMatch(/^Indicative interval/);
  });

  it("hides the named value and its share option without norms", () => {
    const noNorms: VocabData = { ...data, scale: { ...data.scale, norms: null } };
    const { container } = renderAt(vocabPaths.result, done(), { data: noNorms });
    expect(container.querySelector("[data-norms]")).toBeNull();
    expect(screen.queryByRole("checkbox", { name: en["vocab.share.include"] })).toBeNull();
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).not.toContain("Estimated IQ");
  });
});

describe("details", () => {
  it("give the notes with their numbers, the language note and the not-comparable note", () => {
    const session = { ...done({ play: (w, i) => (i < 10 ? null : WRONG(w, i)), rtMs: 400 }), hidden: 2, clock: 1 };
    const { container } = renderAt(vocabPaths.details, session);
    const result = computeVocabResult(session, data);
    expect(container.querySelector('[data-interval-note="timeouts"]')?.textContent).toBe(
      format(en["vocab.details.timeouts"], { timeouts: 10, count: 30, maxShare: "25%" }),
    );
    expect(container.querySelector('[data-interval-note="fast"]')?.textContent).toBe(
      format(en["vocab.details.fast"], { meanMs: result.fast.meanMs ?? 0, minMs: data.model.conditions.minMeanRtMs }),
    );
    expect(container.querySelector('[data-interval-note="interrupted"]')?.textContent).toBe(format(en["vocab.details.interrupted"], { hidden: 2, clock: 1 }));
    expect(container.querySelector("[data-language]")?.textContent).toBe(en["vocab.details.language"]);
    expect(container.querySelector("[data-not-comparable]")?.textContent).toBe(en["vocab.details.notComparable"]);
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });
});

describe("share", () => {
  const catalogs = { en, ja } as const;
  const allMissed: VocabData = { ...data, status: { ...data.status, conditions: data.status.conditions.map((c) => ({ ...c, met: false })) } };

  it("names the task in the qualifications that are always kept", () => {
    expect(en["vocab.share.limits"]).toMatch(/vocabulary/i);
    expect(ja["vocab.share.limits"]).toContain("語彙");
  });

  it("fits the limit in both languages for every score and keeps every qualifying line", () => {
    for (const [locale, catalog] of Object.entries(catalogs)) {
      const tr: Translate = (k, vars) => format(catalog[k], vars);
      for (const right of [0, 15, 30]) {
        const play: WordPlay = firstRight(right);
        const corrected = computeVocabResult(done({ play }), data).corrected;
        if (!corrected) throw new Error("finished");
        for (const includeTheta of [false, true]) {
          const share = thetaShare(tr, "vocab", allMissed, corrected, { count: 30, includeTheta, includeEstimate: true, outside: true, experimental: true });
          const label = `${locale} ${right} θ:${includeTheta}`;
          expect(weightedLength(share.text), label).toBeLessThanOrEqual(MAX_WEIGHTED_LENGTH);
          expect(share.text, label).toContain(tr("vocab.share.limits", { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax }));
          expect(share.text, label).toContain(tr("vocab.share.notComparable"));
          expect(share.text, label).toContain(tr("vocab.share.experimental"));
        }
      }
    }
  });

  it("puts the estimate in the share text by default, and takes it out when unchecked", () => {
    renderAt(vocabPaths.result, done());
    const text = () => (screen.getByRole("textbox") as HTMLTextAreaElement).value;
    expect(text()).toContain("Estimated IQ (reference only, UK online sample)");
    act(() => fireEvent.click(screen.getByRole("checkbox", { name: en["vocab.share.include"] })));
    expect(text()).not.toContain("Estimated IQ");
    expect(text()).not.toContain(en["vocab.share.notComparable"]);
  });
});

describe("sources", () => {
  it("shows the vocabulary method group with every value filled from the data", () => {
    const { container } = renderScreen(<SourcesScreen />, { others: [vocabSlot()] });
    const group = container.querySelector('[data-method-group="vocabulary"]');
    expect(group).not.toBeNull();
    expect(group?.textContent).not.toMatch(/\{\w+\}/);
    const vars = vocabMethodVars(t, data);
    expect(group?.querySelector('[data-vocab-method="conditions"]')?.textContent).toContain(format(en["vocab.method.conditions"], vars));
    expect(group?.querySelector('[data-vocab-method="status"]')?.textContent).toContain(
      format(en["vocab.method.status.missed"], {
        missed: missedConditions(data.status).map((id) => en[`vocab.conditionName.${id}`]).join(en["vocab.conditionName.separator"]),
      }),
    );
    expect(group?.querySelector("[data-vocab-attribution]")?.textContent).toBe(data.items.parameterSource.attribution);
    for (const id of ["chen2024", "chen2024data"]) expect(container.querySelector(`[data-source="${id}"]`)).not.toBeNull();
  });

  it("leaves out the sections that read the norms without them", () => {
    const { container } = renderScreen(<SourcesScreen />, { others: [vocabSlot({ ...data, scale: { ...data.scale, norms: null } })] });
    const sections = [...container.querySelectorAll("[data-vocab-method]")].map((s) => s.getAttribute("data-vocab-method"));
    expect(sections).not.toContain("norms");
    expect(sections).not.toContain("limits");
    expect(container.textContent).not.toMatch(/\{\w+\}/);
  });

  it("in Japanese, leaves out the method but keeps the materials in the list (#18)", () => {
    const { container } = renderScreen(<SourcesScreen />, { others: [vocabSlot()], locale: "ja" });
    expect(container.querySelector('[data-method-group="vocabulary"]')).toBeNull();
    for (const id of ["chen2024", "chen2024data"]) expect(container.querySelector(`[data-source="${id}"]`)).not.toBeNull();
  });
});

describe("registry and storage", () => {
  it("is registered with its own routes, roles and keys, and has no retired address", () => {
    expect(VOCABULARY.roles.consentPaths).toEqual([vocabPaths.practice, vocabPaths.test]);
    expect(VOCABULARY.retiredPaths).toBeUndefined();
    expect(VOCABULARY.locales).toEqual(["en"]);
    expect(KEY).toBe("norythia.session.vocabulary.v1");
    expect(historyKey(VOCAB_ID)).toBe("norythia.history.vocabulary.v1");
  });
});
