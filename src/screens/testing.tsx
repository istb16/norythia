import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import * as v from "valibot";
import correctionJson from "../../public/data/correction.v1.json";
import itemsJson from "../../public/data/items.v1.json";
import manifestJson from "../../public/data/manifest.json";
import modelJson from "../../public/data/model.v1.json";
import practiceJson from "../../public/data/practice.v1.json";
import type { LoadedData } from "../core/data/load.ts";
import {
  CorrectionFileSchema,
  ItemsFileSchema,
  ManifestSchema,
  ModelSchema,
  OPTION_COUNT,
  PracticeFileSchema,
} from "../core/data/schemas.ts";
import { scaleFileFixture } from "../core/norms/testing.ts";
import { shareThreshold } from "../core/session/conditions.ts";
import {
  answer,
  currentItem,
  formLength,
  isFinished,
  optionOrder,
  startSession,
  timeout,
  type Session,
  type SessionMode,
} from "../core/session/engine.ts";
import { SESSION_KEY, saveSession } from "../core/session/storage.ts";
import { I18nProvider, type Locale } from "../i18n/index.ts";
import { RouterProvider } from "../router/router.tsx";
import { TestsContext, type AnyTestDefinition } from "../battery/context.ts";
import { MATRIX } from "../battery/matrix.tsx";
import { buildRegistry, TESTS } from "../battery/registry.ts";
import { preloadScreens as loadAllScreens } from "../battery/screens.tsx";
import { saveStoredSession, utcDay } from "../core/battery/store.ts";
import type { BaseSession, TestCore } from "../core/battery/types.ts";
import { MENTAL_ROTATION_CORE } from "../core/mental-rotation/definition.ts";
import { blockLimitMs as mrotBlockLimitMs, startBlock as mrotStartBlock, startMrotSession } from "../core/mental-rotation/engine.ts";
import type { MrotData } from "../core/mental-rotation/schemas.ts";
import { MROT_FILES, mrotShippedFiles, playMrot } from "../core/mental-rotation/testing.ts";
import { SYMBOL_CODING_CORE } from "../core/symbol-coding/definition.ts";
import {
  blockLimitMs as scodeBlockLimitMs,
  finishPractice,
  startBlock as scodeStartBlock,
  startScodeSession,
} from "../core/symbol-coding/engine.ts";
import type { ScData } from "../core/symbol-coding/schemas.ts";
import { SCODE_FILES, playScode, scodeShippedFiles } from "../core/symbol-coding/testing.ts";
import { SYMMETRY_SPAN_CORE } from "../core/symmetry-span/definition.ts";
import { startSspanSession, withProcessingLimit } from "../core/symmetry-span/engine.ts";
import type { SspanData } from "../core/symmetry-span/schemas.ts";
import { SSPAN_FILES, playSspan, sspanShippedFiles } from "../core/symmetry-span/testing.ts";
import { VOCABULARY_CORE } from "../core/vocabulary/definition.ts";
import { finishPractice as vocabFinishPractice, showWord, startTest, startVocabSession } from "../core/vocabulary/engine.ts";
import type { VocabData } from "../core/vocabulary/schemas.ts";
import { VOCAB_FILES, playVocab, vocabShippedFiles } from "../core/vocabulary/testing.ts";
import { AppStateProvider, type SlotInit } from "./AppState.tsx";

/**
 * Loads the screens of `tests` (the shipped registry by default), so routes
 * render at once; call it in `beforeAll` of a file that renders test paths.
 */
export function preloadScreens(tests: readonly AnyTestDefinition[] = TESTS): Promise<void> {
  return loadAllScreens(tests);
}

/** A registry with the matrix test alone: the layout and DOM from before a second test was registered. */
export const MATRIX_ONLY: readonly AnyTestDefinition[] = buildRegistry([MATRIX]);

/** The shipped symmetry span files, checked as the loader checks them. */
export const sspanShippedData: () => SspanData = sspanShippedFiles;

/** The shipped mental rotation files, checked as the loader checks them. */
export const mrotShippedData: () => MrotData = mrotShippedFiles;

/** The shipped symbol coding files, checked as the loader checks them. */
export const scodeShippedData: () => ScData = scodeShippedFiles;

/** The shipped vocabulary files, checked as the loader checks them. */
export const vocabShippedData: () => VocabData = vocabShippedFiles;

/** The shipped files of every test after matrix, by URL path. */
const LATER_FILES: Readonly<Record<string, unknown>> = { ...SSPAN_FILES, ...MROT_FILES, ...SCODE_FILES, ...VOCAB_FILES };

/**
 * A `fetch` that serves the shipped files of the symmetry span, mental
 * rotation, symbol coding and vocabulary tasks and fails everything else; stub it in when
 * the whole app loads with the shipped registry.
 */
export function sspanFetch(input: RequestInfo | URL): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, "http://localhost").pathname;
  const body = Object.hasOwn(LATER_FILES, path) ? LATER_FILES[path] : undefined;
  if (body === undefined) return Promise.reject(new TypeError(`no fixture for ${path}`));
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } }));
}

/** The app state slot of the symmetry span task. */
export function sspanSlot(data: SspanData = sspanShippedData(), session: BaseSession | null = null): SlotInit {
  return { core: SYMMETRY_SPAN_CORE, data, initialSession: session, sessionDiscarded: false };
}

/** The app state slot of the mental rotation task. */
export function mrotSlot(data: MrotData = mrotShippedData(), session: BaseSession | null = null): SlotInit {
  return { core: MENTAL_ROTATION_CORE, data, initialSession: session, sessionDiscarded: false };
}

/** The app state slot of the symbol coding task. */
export function scodeSlot(data: ScData = scodeShippedData(), session: BaseSession | null = null): SlotInit {
  return { core: SYMBOL_CODING_CORE, data, initialSession: session, sessionDiscarded: false };
}

/** The app state slot of the vocabulary task. */
export function vocabSlot(data: VocabData = vocabShippedData(), session: BaseSession | null = null): SlotInit {
  return { core: VOCABULARY_CORE, data, initialSession: session, sessionDiscarded: false };
}

/** The slots of every registered test other than matrix, each with its shipped data and no session. */
function defaultOthers(tests: readonly AnyTestDefinition[]): SlotInit[] {
  const slots: Readonly<Record<string, () => SlotInit>> = {
    [SYMMETRY_SPAN_CORE.id]: () => sspanSlot(),
    [MENTAL_ROTATION_CORE.id]: () => mrotSlot(),
    [SYMBOL_CODING_CORE.id]: () => scodeSlot(),
    [VOCABULARY_CORE.id]: () => vocabSlot(),
  };
  return tests.flatMap((test) => {
    const slot = Object.hasOwn(slots, test.core.id) ? slots[test.core.id] : undefined;
    return slot ? [slot()] : [];
  });
}

/**
 * The shipped items, practice items, model, correction tables and manifest, validated as the
 * loader would, with the fixture scale (`scaleFileFixture`) in place of the
 * committed `scale.v1.json`. Screen tests check behaviour against known
 * numbers; the committed scale is checked in `shipped-scale.test.tsx`.
 */
export function shippedData(): LoadedData {
  const manifest = v.parse(ManifestSchema, manifestJson);
  return {
    manifest,
    items: v.parse(ItemsFileSchema, itemsJson),
    practice: v.parse(PracticeFileSchema, practiceJson),
    model: v.parse(ModelSchema, modelJson),
    scale: scaleFileFixture(manifest.dataVersion),
    correction: v.parse(CorrectionFileSchema, correctionJson),
  };
}

/** A new in-progress session, saved to storage. */
export function savedSession(data: LoadedData, seed = 12345, mode: SessionMode = "standard"): Session {
  const session = startSession(data, seed, Date.now(), mode);
  saveSession(session, Date.now());
  return session;
}

/**
 * The display position that answers the current item as `correct` says (the
 * position after the key when wrong). Without `correct`, the positions rotate
 * (0, 1, 2, 3, 0, …), so no run of one position forms.
 */
function positionFor(session: Session, data: LoadedData, correct?: (step: number) => boolean): number {
  const item = currentItem(session, data);
  if (!correct || !item) return session.responses.length % OPTION_COUNT;
  const order = optionOrder(session.seed, item.id);
  const key = order.indexOf(item.answerIndex);
  return correct(session.responses.length) ? key : (key + 1) % order.length;
}

/** Correct on two items of every three: a result in the middle of the scale. */
export const MIXED = (step: number): boolean => step % 3 !== 2;

/** How one step is taken: a display position and time, or a timeout. */
type Move = { readonly position: number; readonly rtMs: number } | "timeout";

/** Answers `session` to the end with `move` and saves it to storage. */
function playOut(session: Session, data: LoadedData, move: (session: Session) => Move): Session {
  let s = session;
  while (!isFinished(s)) {
    const m = move(s);
    s = m === "timeout" ? timeout(s, data) : answer(s, data, m.position, m.rtMs);
  }
  saveSession(s, Date.now());
  return s;
}

/** An answer time well above `conditions.rapid.seconds`. */
const STEADY_MS = 4000;

/**
 * A session answered to the end, saved to storage, with no answering-pattern
 * flag. By default the display positions rotate (a near-chance result); with
 * `correct`, step n is answered correctly exactly when `correct(n)` is true.
 */
export function finishedSession(
  data: LoadedData,
  seed = 12345,
  mode: SessionMode = "standard",
  correct?: (step: number) => boolean,
): Session {
  return playOut(startSession(data, seed, Date.now(), mode), data, (s) => ({
    position: positionFor(s, data, correct),
    rtMs: STEADY_MS,
  }));
}

/** Like `finishedSession` with `MIXED`, but the first item times out (scored incorrect). */
export function timedOutSession(data: LoadedData, seed = 12345, mode: SessionMode = "standard"): Session {
  return playOut(startSession(data, seed, Date.now(), mode), data, (s) =>
    s.responses.length === 0 ? "timeout" : { position: positionFor(s, data, MIXED), rtMs: STEADY_MS },
  );
}

/** The pattern threshold of `count` of `of` for the version. */
function thresholdFor(data: LoadedData, mode: SessionMode, rule: { count: number; of: number }): number {
  return shareThreshold(formLength(data, mode), rule.count, rule.of);
}

/** Like `finishedSession` with `MIXED`, but exactly the rapid threshold of answers are under the rapid limit. */
export function rapidSession(data: LoadedData, seed = 12345, mode: SessionMode = "standard"): Session {
  const threshold = thresholdFor(data, mode, data.model.conditions.rapid);
  const fast = data.model.conditions.rapid.seconds * 1000 - 1;
  return playOut(startSession(data, seed, Date.now(), mode), data, (s) => ({
    position: positionFor(s, data, MIXED),
    rtMs: s.responses.length < threshold ? fast : STEADY_MS,
  }));
}

/** Like `finishedSession` with `MIXED`, but exactly the unanswered threshold of items time out first. */
export function unansweredSession(data: LoadedData, seed = 12345, mode: SessionMode = "standard"): Session {
  const threshold = thresholdFor(data, mode, data.model.conditions.unanswered);
  return playOut(startSession(data, seed, Date.now(), mode), data, (s) =>
    s.responses.length < threshold ? "timeout" : { position: positionFor(s, data, MIXED), rtMs: STEADY_MS },
  );
}

/** Every item answered at display position 0 in steady time: only the same-position flag. */
export function samePositionSession(data: LoadedData, seed = 12345, mode: SessionMode = "standard"): Session {
  return playOut(startSession(data, seed, Date.now(), mode), data, () => ({ position: 0, rtMs: STEADY_MS }));
}

/** Like `finishedSession` with `MIXED`, started as a retake. */
export function retakeSession(data: LoadedData, seed = 12345, mode: SessionMode = "standard"): Session {
  return playOut(startSession(data, seed, Date.now(), mode, true), data, (s) => ({
    position: positionFor(s, data, MIXED),
    rtMs: STEADY_MS,
  }));
}

export function storedSession(): Session | null {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw === null ? null : (JSON.parse(raw) as Session);
}

/** The sessions to render with: matrix's, and the slot of every other registered test. */
export type SessionOptions = Pick<RenderScreenOptions, "session" | "others">;

/** One shipped test as the frame's tests use it: its paths, and a sitting in progress or finished. */
export type SittingCase = {
  readonly id: string;
  readonly practice: string;
  readonly test: string;
  readonly result: string;
  /** The address of the complete screen, now retired; tests registered after #20 have none. */
  readonly retired: string | null;
  /** Saves a sitting with an item or block under way at `now` and returns it as render options. */
  readonly running: (now: number) => SessionOptions;
  /** Saves a finished sitting (stored at `now`) and returns it as render options. */
  readonly finished: (now: number) => SessionOptions;
};

const SITTING_SEED = 4242;

/** The slots of the tests after matrix, with `session` in the slot of `id`. */
function laterSlots(id: string, session: BaseSession): SessionOptions {
  const own = (core: { readonly id: string }) => (core.id === id ? session : null);
  return {
    session: null,
    others: [
      sspanSlot(sspanShippedData(), own(SYMMETRY_SPAN_CORE)),
      mrotSlot(mrotShippedData(), own(MENTAL_ROTATION_CORE)),
      scodeSlot(scodeShippedData(), own(SYMBOL_CODING_CORE)),
      vocabSlot(vocabShippedData(), own(VOCABULARY_CORE)),
    ],
  };
}

function stored<S extends BaseSession>(core: TestCore<S>, session: S, now: number): SessionOptions {
  saveStoredSession(core, session, now);
  return laterSlots(core.id, { ...session, updatedAt: now });
}

/** The five shipped tests, in registry order. */
export const SITTING_CASES: readonly SittingCase[] = [
  {
    id: MATRIX.core.id,
    practice: "/practice",
    test: "/test",
    result: "/result",
    retired: "/complete",
    running: () => ({ session: savedSession(shippedData(), SITTING_SEED) }),
    finished: () => ({ session: finishedSession(shippedData(), SITTING_SEED) }),
  },
  {
    id: SYMMETRY_SPAN_CORE.id,
    practice: "/symmetry-span/practice",
    test: "/symmetry-span/test",
    result: "/symmetry-span/result",
    retired: "/symmetry-span/complete",
    running: (now) => {
      const data = sspanShippedData();
      return stored(SYMMETRY_SPAN_CORE, withProcessingLimit(startSspanSession(data.manifest.dataVersion, SITTING_SEED, now), 3000), now);
    },
    finished: (now) =>
      stored(SYMMETRY_SPAN_CORE, { ...playSspan(sspanShippedData(), SITTING_SEED, now), completedDay: utcDay(now) }, now),
  },
  {
    id: MENTAL_ROTATION_CORE.id,
    practice: "/mental-rotation/practice",
    test: "/mental-rotation/test",
    result: "/mental-rotation/result",
    retired: "/mental-rotation/complete",
    running: (now) => {
      const data = mrotShippedData();
      return stored(MENTAL_ROTATION_CORE, mrotStartBlock(startMrotSession(data.manifest.dataVersion, SITTING_SEED, now), data, now), now);
    },
    finished: (now) => {
      const data = mrotShippedData();
      const limit = mrotBlockLimitMs(data.model);
      return stored(MENTAL_ROTATION_CORE, { ...playMrot(data, SITTING_SEED, now - 10 * limit), completedDay: utcDay(now) }, now);
    },
  },
  {
    id: SYMBOL_CODING_CORE.id,
    practice: "/symbol-coding/practice",
    test: "/symbol-coding/test",
    result: "/symbol-coding/result",
    retired: "/symbol-coding/complete",
    running: (now) => {
      const data = scodeShippedData();
      const ready = finishPractice(startScodeSession(data.manifest.dataVersion, SITTING_SEED, now));
      return stored(SYMBOL_CODING_CORE, scodeStartBlock(ready, data.model, now), now);
    },
    finished: (now) => {
      const data = scodeShippedData();
      const limit = scodeBlockLimitMs(data.model);
      return stored(
        SYMBOL_CODING_CORE,
        { ...playScode(data, SITTING_SEED, now - 10 * limit, { responses: 50 }), completedDay: utcDay(now) },
        now,
      );
    },
  },
  {
    id: VOCABULARY_CORE.id,
    practice: "/vocabulary/practice",
    test: "/vocabulary/test",
    result: "/vocabulary/result",
    retired: null,
    running: (now) => {
      const data = vocabShippedData();
      const ready = vocabFinishPractice(startVocabSession(data.manifest.dataVersion, SITTING_SEED, now));
      return stored(VOCABULARY_CORE, showWord(startTest(ready), data, now), now);
    },
    finished: (now) => {
      const data = vocabShippedData();
      return stored(VOCABULARY_CORE, { ...playVocab(data, SITTING_SEED, now - 10 * 60_000), completedDay: utcDay(now) }, now);
    },
  },
];

export type RenderScreenOptions = {
  readonly path?: string;
  readonly data?: LoadedData;
  readonly session?: Session | null;
  /** Defaults to English. */
  readonly locale?: Locale;
  /** The registered tests; defaults to the shipped registry. */
  readonly tests?: readonly AnyTestDefinition[];
  /** The state of every registered test other than matrix; defaults to the shipped data of each, with no session. */
  readonly others?: readonly SlotInit[];
};

/** Renders `ui` inside the catalog (English by default), the router, the registry and the app state. */
export function renderScreen(ui: ReactNode, options: RenderScreenOptions = {}) {
  const data = options.data ?? shippedData();
  window.history.replaceState(null, "", options.path ?? "/");
  const tests = options.tests ?? TESTS;
  const tree = (
    <I18nProvider initialLocale={options.locale ?? "en"}>
      <RouterProvider>
        <TestsContext value={tests}>
          <AppStateProvider data={data} initialSession={options.session ?? null} others={options.others ?? defaultOthers(tests)}>
            {ui}
          </AppStateProvider>
        </TestsContext>
      </RouterProvider>
    </I18nProvider>
  );
  return { ...render(tree), data };
}

/** The shipped tests that keep a retired complete address (#20), each with that address. */
export const RETIRED_CASES: readonly (SittingCase & { readonly retired: string })[] = SITTING_CASES.filter(
  (c): c is SittingCase & { readonly retired: string } => c.retired !== null,
);
