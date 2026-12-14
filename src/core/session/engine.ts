import type { LoadedData } from "../data/load.ts";
import { SCHEMA_VERSION, type Item } from "../data/schemas.ts";
import { makeCatBank, nextCatItemId, type CatBank, type CatSettings } from "../irt/cat.ts";
import { correctEstimate, type CorrectedEstimate } from "../irt/correction.ts";
import { estimateEap, makeGrid, type Estimate } from "../irt/eap.ts";
import type { ScoredResponse } from "../irt/types.ts";
import { detectPatterns, patternFlags, type Patterns } from "./conditions.ts";
import { optionOrder } from "./options.ts";

export { optionOrder };

/** The parts of the loaded data a session needs. `LoadedData` satisfies it. */
export type SessionData = Pick<LoadedData, "manifest" | "items" | "model" | "correction">;

export interface SessionResponse {
  itemId: string;
  /** Bank index of the chosen option; null when the item timed out. */
  optionIndex: number | null;
  correct: boolean;
  rtMs: number;
  timedOut: boolean;
}

export type SessionStatus = "in-progress" | "finished";

/**
 * Version of the test: the standard version gives one item of every
 * structure, the short version the first `model.cat.shortItems` items of the
 * same adaptive selection.
 */
export const SESSION_MODES = ["standard", "short"] as const;
export type SessionMode = (typeof SESSION_MODES)[number];

/** What `norythia.session.v1` holds. The result is always recomputed from `responses`. */
export interface Session {
  schemaVersion: typeof SCHEMA_VERSION;
  dataVersion: string;
  seed: number;
  consent: true;
  status: SessionStatus;
  mode: SessionMode;
  /** True once a finished short form was continued to the standard form. */
  extended: boolean;
  updatedAt: number;
  responses: SessionResponse[];
  /** The item on screen; null once finished. */
  currentItemId: string | null;
  /** Time already spent on the current item, restored on resume. */
  currentElapsedMs: number;
  /**
   * True when a test was finished in this browser within `RETAKE_DAYS` when
   * this session began (set by the app state at start; advisory).
   */
  retake: boolean;
  /** UTC day number (`floor(ms / 86_400_000)`) on which this session first finished; null before. */
  completedDay: number | null;
}

/**
 * Why a result is outside the scope of the about-95% claim of its interval:
 * the tables assume a version taken from the start with every item answered in
 * time, and the item parameters come from a sample without irregular patterns
 * (docs/design/administration-conditions.md).
 */
export interface OutsideClaim {
  /** A short form continued to the standard form (chosen after seeing the short result). */
  extended: boolean;
  /** At least one item timed out. */
  timedOut: boolean;
  /** Many answers given faster than `conditions.rapid.seconds` (`patterns.rapid`). */
  rapid: boolean;
  /** Many items timed out (`patterns.unanswered`); implies `timedOut`. */
  unanswered: boolean;
  /** A long run of one display position (`patterns.samePosition`). */
  samePosition: boolean;
  /** A test was finished in this browser within the retake period before this one began. */
  retake: boolean;
}

/** True when the result's interval is outside the claim and is shown as indicative. */
export function isOutsideClaim(result: Pick<SessionResult, "outsideClaim">): boolean {
  const c = result.outsideClaim;
  return c.extended || c.timedOut || c.rapid || c.unanswered || c.samePosition || c.retake;
}

export interface SessionResult {
  /** The EAP before correction, with its posterior SD and normal interval. */
  eap: Estimate;
  /**
   * The EAP mapped through the version's correction table, with its interval.
   * Null when the responses do not make up the whole version or the EAP is not finite.
   */
  corrected: CorrectedEstimate | null;
  outsideClaim: OutsideClaim;
  /** The answering-pattern counts and thresholds the pattern flags come from. */
  patterns: Patterns;
  itemCount: number;
  correctCount: number;
  /** Median response time of answered (not timed-out) items; not scored. */
  medianRtMs: number | null;
}

/** Item time limit in milliseconds. */
export function itemLimitMs(data: Pick<SessionData, "model">): number {
  return data.model.timing.itemSeconds * 1000;
}

const catBanks = new WeakMap<object, { quadrature: object; bank: CatBank }>();

/** The bank prepared for selection, built once per loaded item list and quadrature. */
export function catBankFor(data: Pick<SessionData, "items" | "model">): CatBank {
  const { items } = data.items;
  const { quadrature } = data.model;
  const cached = catBanks.get(items);
  if (cached && cached.quadrature === quadrature) return cached.bank;
  const bank = makeCatBank(items, quadrature);
  catBanks.set(items, { quadrature, bank });
  return bank;
}

/** Number of structures in the bank (templates); a session gives at most one item of each. */
export function structureCount(data: Pick<SessionData, "items">): number {
  return new Set(data.items.items.map((item) => item.source.template)).size;
}

/**
 * Number of items of the version: one item of every structure for the
 * standard version, the first `model.cat.shortItems` for the short version
 * (never more than the standard length).
 */
export function formLength(data: Pick<SessionData, "items" | "model">, mode: SessionMode): number {
  const all = structureCount(data);
  if (mode === "standard") return all;
  return Math.min(all, data.model.cat.shortItems);
}

/** The selection settings of the version. */
export function catSettings(data: Pick<SessionData, "items" | "model">, mode: SessionMode): CatSettings {
  return { length: formLength(data, mode), topK: data.model.cat.topK };
}

/** Upper bound of the answering time of `itemCount` items, in whole minutes. */
export function maxMinutes(data: Pick<SessionData, "model">, itemCount: number): number {
  return Math.ceil((itemCount * data.model.timing.itemSeconds) / 60);
}

/** Upper bound of the answering time of the whole version, in whole minutes. */
export function maxFormMinutes(data: Pick<SessionData, "items" | "model">, mode: SessionMode): number {
  return maxMinutes(data, formLength(data, mode));
}

/** A random 32-bit seed for a new session. */
export function newSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] ?? 0;
}

function itemById(data: SessionData, id: string | null): Item | null {
  if (id === null) return null;
  return data.items.items.find((item) => item.id === id) ?? null;
}

function scored(data: SessionData, responses: readonly SessionResponse[]): ScoredResponse[] {
  const out: ScoredResponse[] = [];
  for (const r of responses) {
    const item = itemById(data, r.itemId);
    if (item) out.push({ itemId: item.id, a: item.a, b: item.b, c: item.c, correct: r.correct });
  }
  return out;
}

function estimate(data: SessionData, responses: readonly SessionResponse[]): Estimate {
  return estimateEap(makeGrid(data.model.quadrature), scored(data, responses));
}

/**
 * The item the adaptive rule (`src/core/irt/cat.ts`) gives after `responses`,
 * or null once the version's length is reached. The responses are replayed
 * in order (a timeout as incorrect), so the next item depends only on the
 * seed and the ordered responses: a reload reproduces it, and the short
 * version is the first part of the standard one. Throws when the responses
 * cannot be replayed (an unknown item, a structure given twice, too many).
 */
export function nextItemId(
  data: Pick<SessionData, "items" | "model">,
  seed: number,
  mode: SessionMode,
  responses: readonly SessionResponse[],
): string | null {
  return nextCatItemId(catBankFor(data), catSettings(data, mode), seed, responses);
}

/** True once the test has run: an answer, or time spent on the first item. Practice then goes to the test (#75). */
export function testStarted(session: Pick<Session, "responses" | "currentElapsedMs" | "status">): boolean {
  return session.status === "finished" || session.responses.length > 0 || session.currentElapsedMs > 0;
}

export function startSession(
  data: SessionData,
  seed: number,
  now: number,
  mode: SessionMode,
  retake = false,
): Session {
  const first = nextItemId(data, seed, mode, []);
  return {
    schemaVersion: SCHEMA_VERSION,
    dataVersion: data.manifest.dataVersion,
    seed,
    consent: true,
    status: first === null ? "finished" : "in-progress",
    mode,
    extended: false,
    updatedAt: now,
    responses: [],
    currentItemId: first,
    currentElapsedMs: 0,
    retake,
    completedDay: null,
  };
}

/**
 * Continues a finished short session with the rest of the standard version:
 * the next item is chosen by the same rule from the answers so far. Returns
 * the session unchanged unless it is a finished short session with items
 * left. The answers are kept, so the result is recomputed from all of them.
 */
export function extendSession(session: Session, data: SessionData, now: number): Session {
  if (session.mode !== "short" || session.status !== "finished") return session;
  const next = nextItemId(data, session.seed, "standard", session.responses);
  if (next === null) return session;
  return {
    ...session,
    mode: "standard",
    extended: true,
    status: "in-progress",
    currentItemId: next,
    currentElapsedMs: 0,
    updatedAt: now,
  };
}

export function currentItem(session: Session, data: SessionData): Item | null {
  return session.status === "finished" ? null : itemById(data, session.currentItemId);
}

export function isFinished(session: Session): boolean {
  return session.status === "finished";
}

function record(session: Session, data: SessionData, response: SessionResponse): Session {
  const responses = [...session.responses, response];
  const next = nextItemId(data, session.seed, session.mode, responses);
  return {
    ...session,
    responses,
    status: next === null ? "finished" : "in-progress",
    currentItemId: next,
    currentElapsedMs: 0,
  };
}

/**
 * Answers the current item with the option at `displayPosition`. The stored
 * `optionIndex` is the bank index. Returns the session unchanged if there is
 * no current item or the position is out of range.
 */
export function answer(session: Session, data: SessionData, displayPosition: number, rtMs: number): Session {
  const item = currentItem(session, data);
  if (!item) return session;
  const optionIndex = optionOrder(session.seed, item.id)[displayPosition];
  if (optionIndex === undefined) return session;
  return record(session, data, {
    itemId: item.id,
    optionIndex,
    correct: optionIndex === item.answerIndex,
    rtMs: Math.max(0, rtMs),
    timedOut: false,
  });
}

/** Records the current item as timed out (scored incorrect). */
export function timeout(session: Session, data: SessionData): Session {
  const item = currentItem(session, data);
  if (!item) return session;
  return record(session, data, {
    itemId: item.id,
    optionIndex: null,
    correct: false,
    rtMs: itemLimitMs(data),
    timedOut: true,
  });
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = Math.floor(sorted.length / 2);
  const hi = sorted[mid] ?? 0;
  return sorted.length % 2 === 1 ? hi : ((sorted[mid - 1] ?? 0) + hi) / 2;
}

/**
 * The EAP mapped through the table of the session's version. A continued
 * session is in standard mode and uses the standard table: its items follow
 * the same rule as a straight standard session, and the EAP uses every answer.
 */
function correctedFor(session: Session, data: SessionData, eap: Estimate): CorrectedEstimate | null {
  if (session.responses.length !== formLength(data, session.mode) || !Number.isFinite(eap.theta)) return null;
  const { correction } = data;
  return correctEstimate(eap.theta, correction.forms[session.mode], correction.theta);
}

/**
 * Recomputes the result from the stored responses. The pattern rules are
 * evaluated over all responses with the thresholds of the session's version
 * (a continued session is in standard mode). Never throws.
 */
export function computeResult(session: Session, data: SessionData): SessionResult {
  const eap = estimate(data, session.responses);
  const patterns = detectPatterns(
    session.responses,
    session.seed,
    data.model.conditions,
    formLength(data, session.mode),
  );
  return {
    eap,
    corrected: correctedFor(session, data, eap),
    outsideClaim: {
      extended: session.extended,
      timedOut: session.responses.some((r) => r.timedOut),
      ...patternFlags(patterns),
      retake: session.retake,
    },
    patterns,
    itemCount: session.responses.length,
    correctCount: session.responses.filter((r) => r.correct).length,
    medianRtMs: median(session.responses.filter((r) => !r.timedOut).map((r) => r.rtMs)),
  };
}
