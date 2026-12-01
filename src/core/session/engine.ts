import type { LoadedData } from "../data/load.ts";
import { OPTION_COUNT, SCHEMA_VERSION, type Item } from "../data/schemas.ts";
import { correctEstimate, type CorrectedEstimate } from "../irt/correction.ts";
import { estimateEap, makeGrid, type Estimate } from "../irt/eap.ts";
import { rngFor, shuffled } from "../irt/rng.ts";
import type { ScoredResponse } from "../irt/types.ts";
import { formOrder } from "./form.ts";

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
 * Version of the form: the standard form is every item of the bank, the short
 * form the first `model.form.shortBlocks` blocks of the same order.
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
}

/**
 * Why a result is outside the scope of the about-95% claim of its interval:
 * the tables assume a version taken from the start with every item answered in time.
 */
export interface OutsideClaim {
  /** A short form continued to the standard form (chosen after seeing the short result). */
  extended: boolean;
  /** At least one item timed out. */
  timedOut: boolean;
}

/** True when the result's interval is outside the claim and is shown as indicative. */
export function isOutsideClaim(result: Pick<SessionResult, "outsideClaim">): boolean {
  return result.outsideClaim.extended || result.outsideClaim.timedOut;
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
  itemCount: number;
  correctCount: number;
  /** Median response time of answered (not timed-out) items; not scored. */
  medianRtMs: number | null;
}

/** Item time limit in milliseconds. */
export function itemLimitMs(data: Pick<SessionData, "model">): number {
  return data.model.timing.itemSeconds * 1000;
}

/**
 * Number of items of the version: every item of the bank for the standard
 * form, the first `shortBlocks` blocks for the short form.
 */
export function formLength(data: Pick<SessionData, "items" | "model">, mode: SessionMode): number {
  const all = data.items.items.length;
  if (mode === "standard") return all;
  return Math.min(all, data.model.form.shortBlocks * data.model.form.blockSize);
}

/** The item ids of the session's fixed form, in order. */
export function sessionForm(data: Pick<SessionData, "items" | "model">, seed: number): string[] {
  return formOrder(data.items.items, seed, data.model.form.blockSize);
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
 * The first unanswered item of the version's part of the session's fixed form,
 * or null once every item of it is answered. The order depends only on the
 * seed, so a reload reproduces it, and the short form is a prefix of the
 * standard form.
 */
function nextItemId(
  data: SessionData,
  seed: number,
  mode: SessionMode,
  responses: readonly SessionResponse[],
): string | null {
  const answered = new Set(responses.map((r) => r.itemId));
  return sessionForm(data, seed).slice(0, formLength(data, mode)).find((id) => !answered.has(id)) ?? null;
}

export function startSession(data: SessionData, seed: number, now: number, mode: SessionMode): Session {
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
  };
}

/**
 * Continues a finished short form with the rest of the standard form. Returns
 * the session unchanged unless it is a finished short form with items left.
 * The answers are kept, so the result is recomputed from all of them.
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

/**
 * Display order of the options: entry `p` is the bank index shown at display
 * position `p`. Derived only from `(seed, itemId)`; it counters position bias
 * and has no effect on scoring.
 */
export function optionOrder(seed: number, itemId: string): number[] {
  const indices = Array.from({ length: OPTION_COUNT }, (_, i) => i);
  return shuffled(indices, rngFor(seed, `options:${itemId}`));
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
 * session is in standard mode and uses the standard table, since the EAP
 * ignores the order and uses every answer.
 */
function correctedFor(session: Session, data: SessionData, eap: Estimate): CorrectedEstimate | null {
  if (session.responses.length !== formLength(data, session.mode) || !Number.isFinite(eap.theta)) return null;
  const { correction } = data;
  return correctEstimate(eap.theta, correction.forms[session.mode], correction.theta);
}

/** Recomputes the result from the stored responses. Never throws. */
export function computeResult(session: Session, data: SessionData): SessionResult {
  const eap = estimate(data, session.responses);
  return {
    eap,
    corrected: correctedFor(session, data, eap),
    outsideClaim: { extended: session.extended, timedOut: session.responses.some((r) => r.timedOut) },
    itemCount: session.responses.length,
    correctCount: session.responses.filter((r) => r.correct).length,
    medianRtMs: median(session.responses.filter((r) => !r.timedOut).map((r) => r.rtMs)),
  };
}
