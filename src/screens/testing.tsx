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
import type { BaseSession } from "../core/battery/types.ts";
import { MENTAL_ROTATION_CORE } from "../core/mental-rotation/definition.ts";
import type { MrotData } from "../core/mental-rotation/schemas.ts";
import { MROT_FILES, mrotShippedFiles } from "../core/mental-rotation/testing.ts";
import { SYMBOL_CODING_CORE } from "../core/symbol-coding/definition.ts";
import type { ScData } from "../core/symbol-coding/schemas.ts";
import { SCODE_FILES, scodeShippedFiles } from "../core/symbol-coding/testing.ts";
import { SYMMETRY_SPAN_CORE } from "../core/symmetry-span/definition.ts";
import type { SspanData } from "../core/symmetry-span/schemas.ts";
import { SSPAN_FILES, sspanShippedFiles } from "../core/symmetry-span/testing.ts";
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

/** The shipped files of every test after matrix, by URL path. */
const LATER_FILES: Readonly<Record<string, unknown>> = { ...SSPAN_FILES, ...MROT_FILES, ...SCODE_FILES };

/**
 * A `fetch` that serves the shipped files of the symmetry span, mental
 * rotation and symbol coding tasks and fails everything else; stub it in when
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

/** The slots of every registered test other than matrix, each with its shipped data and no session. */
function defaultOthers(tests: readonly AnyTestDefinition[]): SlotInit[] {
  const slots: Readonly<Record<string, () => SlotInit>> = {
    [SYMMETRY_SPAN_CORE.id]: () => sspanSlot(),
    [MENTAL_ROTATION_CORE.id]: () => mrotSlot(),
    [SYMBOL_CODING_CORE.id]: () => scodeSlot(),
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
