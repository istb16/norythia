import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "./styles/tokens.css";
import "./styles/global.css";
import { AppRoutes } from "./App.tsx";
import { Frame } from "./Frame.tsx";
import { saveStoredSession } from "./core/battery/store.ts";
import { MENTAL_ROTATION_CORE } from "./core/mental-rotation/definition.ts";
import { blockLimitMs as mrotLimitMs, startBlock as mrotStartBlock, startMrotSession } from "./core/mental-rotation/engine.ts";
import { playMrot } from "./core/mental-rotation/testing.ts";
import { answer, formLength, startSession } from "./core/session/engine.ts";
import { saveSession } from "./core/session/storage.ts";
import { SYMBOL_CODING_CORE } from "./core/symbol-coding/definition.ts";
import {
  blockLimitMs as scodeLimitMs,
  finishPractice,
  startBlock as scodeStartBlock,
  startScodeSession,
} from "./core/symbol-coding/engine.ts";
import { SYMMETRY_SPAN_CORE } from "./core/symmetry-span/definition.ts";
import { startSspanSession } from "./core/symmetry-span/engine.ts";
import { VOCABULARY_CORE } from "./core/vocabulary/definition.ts";
import { startVocabSession } from "./core/vocabulary/engine.ts";
import { en } from "./i18n/messages/en.ts";
import {
  SITTING_CASES,
  mrotShippedData,
  mrotSlot,
  preloadScreens,
  renderScreen,
  savedSession,
  scodeShippedData,
  scodeSlot,
  shippedData,
  sspanShippedData,
  sspanSlot,
  vocabShippedData,
  vocabSlot,
  type SessionOptions,
} from "./screens/testing.tsx";

/**
 * The frame's delete dialog in a real browser: a modal `<dialog>` makes the
 * page behind it inert and holds focus, which jsdom does not do. Each sitting
 * is stored well before its end, with the page's `Date` frozen; the test opens
 * the dialog first and then moves `Date` past the end, so time runs out at a
 * point the test chooses, however slow the browser is.
 */

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

const SEED = 4242;
/**
 * How long before its end a sitting is stored. Much longer than a test takes,
 * so it cannot run out by itself; the test moves both clocks on by `LEFT_MS` to end it.
 * Below a matrix item's time limit (`model.timing.itemSeconds`).
 */
const LEFT_MS = 20_000;
const WAIT = { timeout: 8000 };

function renderFrame(path: string, sessions: SessionOptions) {
  return renderScreen(
    <Frame>
      <AppRoutes />
    </Frame>,
    { path, locale: "en", ...sessions },
  );
}

const dialog = () => document.querySelector("dialog");
const footerDelete = () => within(screen.getByRole("contentinfo")).queryByRole("button", { name: en["common.deleteData"] });

function frameStatus(): Element | null {
  const shell = document.getElementById("main")?.parentElement;
  return shell ? ([...shell.children].find((el) => el.matches('p[role="status"]')) ?? null) : null;
}

function sittingKeys(): string[] {
  return Object.keys(localStorage).filter((key) => /^norythia\.(session|history)\./.test(key));
}

async function openDialog(): Promise<void> {
  await expect.poll(footerDelete).not.toBeNull();
  await userEvent.click(footerDelete() as HTMLElement);
  await expect.poll(() => dialog()?.open).toBe(true);
}

async function clickInDialog(name: string): Promise<void> {
  const element = dialog();
  if (!element) throw new Error("no dialog");
  await userEvent.click(within(element).getByRole("button", { name }));
}

/** The last matrix item of the short form, with `LEFT_MS` of its time left. */
function matrixLastItem(): SessionOptions {
  const data = shippedData();
  let session = startSession(data, SEED, Date.now(), "short");
  for (let i = 0; i < formLength(data, "short") - 1; i++) session = answer(session, data, i % 4, 4000);
  // LEFT_MS must be inside one item's time, or the stored item would already be over.
  expect(LEFT_MS).toBeLessThan(data.model.timing.itemSeconds * 1000);
  session = { ...session, currentElapsedMs: data.model.timing.itemSeconds * 1000 - LEFT_MS };
  saveSession(session, Date.now());
  return { session };
}

/** The last mental rotation block, started so that `LEFT_MS` of it is left. */
function mrotLastBlock(): SessionOptions {
  const data = mrotShippedData();
  const limit = mrotLimitMs(data.model);
  const now = Date.now();
  const three = playMrot(data, SEED, now - 10 * limit, { blocks: 3 });
  const session = mrotStartBlock({ ...three, updatedAt: now }, data, now - (limit - LEFT_MS));
  saveStoredSession(MENTAL_ROTATION_CORE, session, now);
  return { others: [sspanSlot(), mrotSlot(data, { ...session, updatedAt: now }), scodeSlot(), vocabSlot()] };
}

/** The symbol coding block, started so that `LEFT_MS` of it is left. */
function scodeBlock(): SessionOptions {
  const data = scodeShippedData();
  const now = Date.now();
  const ready = finishPractice(startScodeSession(data.manifest.dataVersion, SEED, now));
  const session = scodeStartBlock(ready, data.model, now - (scodeLimitMs(data.model) - LEFT_MS));
  saveStoredSession(SYMBOL_CODING_CORE, session, now);
  return { others: [sspanSlot(), mrotSlot(), scodeSlot(data, { ...session, updatedAt: now }), vocabSlot()] };
}

const EXPIRING = [
  ["matrix", "/test", "/result", matrixLastItem],
  ["mental-rotation", "/mental-rotation/test", "/mental-rotation/result", mrotLastBlock],
  ["symbol-coding", "/symbol-coding/test", "/symbol-coding/result", scodeBlock],
] as const;

/** How far `runOut` has moved the monotonic clock. */
let monoOffset = 0;

/**
 * Moves the page's wall clock and monotonic clock together past the end of the sitting stored with
 * `LEFT_MS` left, so the next tick sees the time is up without a clock anomaly.
 */
function runOut(): void {
  const step = LEFT_MS + 1000;
  vi.setSystemTime(Date.now() + step);
  monoOffset += step;
}

/** The sum of every `clock` anomaly count in the stored sittings. */
function storedClockAnomalies(): number {
  let total = 0;
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value !== null && typeof value === "object") {
      for (const [key, inner] of Object.entries(value)) {
        if (key === "clock" && typeof inner === "number") total += inner;
        else walk(inner);
      }
    }
  };
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("norythia.session.")) walk(JSON.parse(localStorage.getItem(key) ?? "null"));
  }
  return total;
}

it("a confirmation dialog opens in the middle of the screen, not in its corner", async () => {
  const [, testPath, , sitting] = EXPIRING[0]!;
  renderFrame(testPath, sitting());
  await openDialog();
  const box = dialog()!.getBoundingClientRect();
  expect(Math.abs(box.left - (document.documentElement.clientWidth - box.right))).toBeLessThan(2);
  expect(Math.abs(box.top - (window.innerHeight - box.bottom))).toBeLessThan(2);
});

describe.each(EXPIRING)("%s: time runs out while the delete dialog is open", (_id, testPath, resultPath, sitting) => {
  beforeEach(() => {
    // `Date` and `performance.now` are frozen together and moved together by `runOut`, so the
    // timed tests see the block end by its deadline, not by a clock anomaly. Timers, polling and input stay real.
    vi.useFakeTimers({ toFake: ["Date"] });
    monoOffset = 0;
    const base = performance.now();
    vi.spyOn(performance, "now").mockImplementation(() => base + monoOffset);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("the dialog stays open on the result; cancel then focuses the result heading, not the button under the result", async () => {
    renderFrame(testPath, sitting());
    await openDialog();
    expect(dialog()?.contains(document.activeElement)).toBe(true);
    expect(window.location.pathname).toBe(testPath);
    runOut();
    await expect.poll(() => window.location.pathname, WAIT).toBe(resultPath);
    expect(storedClockAnomalies()).toBe(0);
    expect(dialog()?.open).toBe(true);
    expect(dialog()?.contains(document.activeElement)).toBe(true);

    await clickInDialog(en["common.cancel"]);
    await expect.poll(() => dialog()?.open).toBe(false);
    const heading = document.querySelector("#main h1");
    expect(heading).not.toBeNull();
    await expect.poll(() => document.activeElement).toBe(heading);
    // The live region stays for the button under the result.
    expect(frameStatus()?.textContent).toBe("");
    expect(window.location.pathname).toBe(resultPath);
  });

  it("confirm after the result appeared deletes everything and goes to the top page", async () => {
    renderFrame(testPath, sitting());
    await openDialog();
    expect(window.location.pathname).toBe(testPath);
    runOut();
    await expect.poll(() => window.location.pathname, WAIT).toBe(resultPath);
    expect(dialog()?.open).toBe(true);
    // The live region was there, empty, before the confirm.
    expect(frameStatus()?.textContent).toBe("");

    await clickInDialog(en["common.deleteConfirm.confirm"]);
    await expect.poll(() => window.location.pathname).toBe("/");
    expect(sittingKeys()).toEqual([]);
    expect(frameStatus()?.textContent).toBe(en["common.deleted"]);
    expect(dialog()).toBeNull();
  });
});

/**
 * What a key could change on a practice or test screen: choices, stages, feedback, progress and the stored sittings.
 * Only the matrix and symbol coding screens have page-level key handling that this can show; the other two are
 * checked for having none (below).
 */
function observable(): string {
  const main = document.getElementById("main");
  const stored = Object.fromEntries(
    Object.keys(localStorage)
      .filter((key) => key.startsWith("norythia.session."))
      .map((key) => {
        // The clock's own fields move on their own; everything else must stay.
        const rest = JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, unknown>;
        delete rest.updatedAt;
        delete rest.currentElapsedMs;
        return [key, rest];
      }),
  );
  return JSON.stringify({
    heading: main?.querySelector("h1")?.textContent,
    checked: [...(main?.querySelectorAll<HTMLInputElement>("input:checked") ?? [])].map((input) => input.value),
    pressed: main?.querySelectorAll('[aria-pressed="true"]').length,
    stage: main?.querySelector("[data-stage]") !== null,
    feedback: main?.querySelector("[data-feedback]")?.textContent ?? null,
    progress: main?.querySelector("[data-practice-progress]")?.textContent ?? null,
    stored,
  });
}

const now = () => Date.now();
const PRACTICE: readonly (readonly [string, string, () => SessionOptions])[] = [
  ["matrix", "/practice", () => ({ session: savedSession(shippedData(), SEED) })],
  [
    "symmetry-span",
    "/symmetry-span/practice",
    () => {
      const data = sspanShippedData();
      const session = startSspanSession(data.manifest.dataVersion, SEED, now());
      saveStoredSession(SYMMETRY_SPAN_CORE, session, now());
      return { others: [sspanSlot(data, session), mrotSlot(), scodeSlot(), vocabSlot()] };
    },
  ],
  [
    "mental-rotation",
    "/mental-rotation/practice",
    () => {
      const data = mrotShippedData();
      const session = startMrotSession(data.manifest.dataVersion, SEED, now());
      saveStoredSession(MENTAL_ROTATION_CORE, session, now());
      return { others: [sspanSlot(), mrotSlot(data, session), scodeSlot(), vocabSlot()] };
    },
  ],
  [
    "symbol-coding",
    "/symbol-coding/practice",
    () => {
      const data = scodeShippedData();
      const session = startScodeSession(data.manifest.dataVersion, SEED, now());
      saveStoredSession(SYMBOL_CODING_CORE, session, now());
      return { others: [sspanSlot(), mrotSlot(), scodeSlot(data, session), vocabSlot()] };
    },
  ],
  [
    "vocabulary",
    "/vocabulary/practice",
    () => {
      const data = vocabShippedData();
      const session = startVocabSession(data.manifest.dataVersion, SEED, now());
      saveStoredSession(VOCABULARY_CORE, session, now());
      return { others: [sspanSlot(), mrotSlot(), scodeSlot(), vocabSlot(data, session)] };
    },
  ],
];
const TEST = SITTING_CASES.map((c) => [c.id, c.test, () => c.running(now())] as const);

/**
 * The symmetry span, mental rotation and vocabulary screens have no page-level key
 * listener: they answer through their own buttons and cells (some with
 * element-level `onKeyDown`), which the modal dialog makes inert. So
 * `observable()` above can show no change for them whatever the dialog does.
 * Check instead that they add no page-level key listener, that the matrix and
 * symbol coding screens do (the spy's positive control; their keys are
 * covered in `frame.sitting.test.tsx`), and that the page behind the open
 * dialog cannot take focus.
 */
const LISTENS = new Set(["matrix", "symbol-coding"]);
describe.each([...PRACTICE, ...TEST])("%s %s: page-level key listeners", (id, path, sessions) => {
  it(LISTENS.has(id) ? "adds one, and the page is inert behind the dialog" : "adds none, and the page is inert behind the dialog", async () => {
    const keyTypes = new Set(["keydown", "keyup", "keypress"]);
    const added: string[] = [];
    for (const [name, target] of [["window", window], ["document", document]] as const) {
      const original = target.addEventListener.bind(target) as (type: string, ...rest: unknown[]) => void;
      vi.spyOn(target, "addEventListener").mockImplementation(((type: string, ...rest: unknown[]) => {
        if (keyTypes.has(type)) added.push(`${name} ${type}`);
        original(type, ...rest);
      }) as typeof target.addEventListener);
    }
    try {
      renderFrame(path, sessions());
      await expect.poll(() => document.querySelector("#main h1")).not.toBeNull();
      expect(window.location.pathname).toBe(path);
      await openDialog();
      const control = document.querySelector<HTMLElement>("#main button, #main [tabindex]");
      expect(control).not.toBeNull();
      control?.focus();
      expect(dialog()?.contains(document.activeElement)).toBe(true);
      await clickInDialog(en["common.cancel"]);
      // While sitting, the dialog stays mounted, closed.
      await expect.poll(() => dialog()?.open ?? false).toBe(false);
      if (LISTENS.has(id)) expect(added.length).toBeGreaterThan(0);
      else expect(added).toEqual([]);
    } finally {
      vi.restoreAllMocks();
    }
  });
});

describe.each([...PRACTICE, ...TEST])("%s %s: keys while the delete dialog is open", (_id, path, sessions) => {
  it("digits, Enter, Space and arrows change nothing", async () => {
    renderFrame(path, sessions());
    await expect.poll(() => document.querySelector("#main h1")).not.toBeNull();
    expect(window.location.pathname).toBe(path);
    await openDialog();
    const before = observable();
    // Focus leaves the dialog's buttons, so the keys reach the page's own listeners.
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("12{Enter} {ArrowRight}{ArrowDown}{ArrowLeft}{ArrowUp}");
    expect(dialog()?.open).toBe(true);
    expect(observable()).toBe(before);
    await clickInDialog(en["common.cancel"]);
    await expect.poll(() => dialog()?.open).toBe(false);
  });
});
