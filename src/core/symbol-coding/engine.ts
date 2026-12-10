import type { BaseSession } from "../battery/types.ts";
import { accuracyFlag, interruptedFlag, quickSteps, type AccuracyFlag, type InterruptedFlag } from "./conditions.ts";
import { sequence } from "./content.ts";
import { bandReading, pooledReading, type ScodeReading } from "./norms.ts";
import { SC_SCHEMA_VERSION, type ScData, type ScModel } from "./schemas.ts";

/**
 * The sitting of the symbol coding task (#13): pure functions over the stored
 * session. Practice, then one timed part of `blockSeconds` begun by the
 * person. Its `startedAt` and `deadlineAt` are written once, when it starts,
 * and never change; a reload or a hidden tab does not stop the clock. Every
 * response advances (Q4); the score is the number of correct responses
 * recorded strictly before the deadline. The rules (recording, clock, flags,
 * `check`, `head`, `keepsProgress`) are in
 * docs/design/administration-conditions.md and
 * docs/design/implementation-design.md. Every time is passed in, so the
 * functions are deterministic.
 */

export const SCODE_FORMS = ["standard"] as const;
export type ScodeForm = (typeof SCODE_FORMS)[number];

/** The phases of a sitting, in the order they are reached. */
export const SCODE_PHASES = ["practice", "ready", "running", "finished"] as const;
export type ScodePhase = (typeof SCODE_PHASES)[number];

/** The input a response came from: `k` a keyboard, `p` the on-screen keypad. */
export const SCODE_SOURCES = ["k", "p"] as const;
export type ScodeSource = (typeof SCODE_SOURCES)[number];

/** The largest count of `hidden` and `clock`. A storage bound, not a measurement value. */
export const MAX_EVENT_COUNT = 99;

/** One recorded response: the digit, the time from the start rounded down (never below the previous one), and its input. */
export interface ScodeResponse {
  digit: number;
  atMs: number;
  via: ScodeSource;
}

/** The timed part, once started. */
export interface ScodeBlock {
  startedAt: number;
  /** Always `startedAt` + `blockSeconds` × 1,000. */
  deadlineAt: number;
  /** Times the timed part was seen hidden or reloaded. */
  hidden: number;
  /** Clock anomalies seen during the timed part. */
  clock: number;
  responses: ScodeResponse[];
}

export interface ScodeSession extends BaseSession {
  form: ScodeForm;
  phase: ScodePhase;
  /** Null until the timed part starts. */
  block: ScodeBlock | null;
}

type ModelPart = Pick<ScModel, "blockSeconds" | "maxResponses">;

/** The time limit of the timed part in milliseconds. */
export function blockLimitMs(model: Pick<ScModel, "blockSeconds">): number {
  return model.blockSeconds * 1000;
}

/** A new sitting, at practice. */
export function startScodeSession(dataVersion: string, seed: number, now: number, retake = false): ScodeSession {
  return {
    schemaVersion: SC_SCHEMA_VERSION,
    dataVersion,
    seed,
    consent: true,
    status: "in-progress",
    form: "standard",
    phase: "practice",
    updatedAt: now,
    block: null,
    retake,
    completedDay: null,
  };
}

/** Practice done: the timed part is ready. Only from `practice`. */
export function finishPractice(session: ScodeSession): ScodeSession {
  return session.phase === "practice" ? { ...session, phase: "ready" } : session;
}

/** Starts the timed part: only from `ready`, only once. `startedAt` is `now` rounded down; `deadlineAt` follows; both are never written again. */
export function startBlock(session: ScodeSession, model: Pick<ScModel, "blockSeconds">, now: number): ScodeSession {
  if (session.phase !== "ready" || session.block !== null) return session;
  const startedAt = Math.floor(now);
  return {
    ...session,
    phase: "running",
    block: { startedAt, deadlineAt: startedAt + blockLimitMs(model), hidden: 0, clock: 0, responses: [] },
  };
}

const lastAt = (block: Pick<ScodeBlock, "responses">): number => block.responses[block.responses.length - 1]?.atMs ?? 0;

/**
 * Records a response at `elapsedMs` from the start. The decision uses the
 * elapsed time before rounding: refused (the session returned as it is) at or
 * after the limit, when the timed part is not running, for a digit other than
 * 1–9 or an unknown input, and once `maxResponses` responses are stored (the
 * part then stays until its deadline). The stored `atMs` is the elapsed time
 * rounded down, or the previous `atMs` when that is larger, so it never
 * reaches the limit.
 */
export function respond(session: ScodeSession, model: ModelPart, digit: number, via: ScodeSource, elapsedMs: number): ScodeSession {
  const block = session.block;
  if (session.phase !== "running" || block === null) return session;
  if (!(elapsedMs >= 0) || elapsedMs >= blockLimitMs(model)) return session;
  if (!Number.isInteger(digit) || digit < 1 || digit > 9 || !SCODE_SOURCES.includes(via)) return session;
  if (block.responses.length >= model.maxResponses) return session;
  const atMs = Math.max(Math.floor(elapsedMs), lastAt(block));
  return { ...session, block: { ...block, responses: [...block.responses, { digit, atMs, via }] } };
}

/** Ends the timed part (its deadline passed): the sitting is finished. */
export function endBlock(session: ScodeSession): ScodeSession {
  return session.phase === "running" ? { ...session, phase: "finished", status: "finished" } : session;
}

function bump(session: ScodeSession, field: "hidden" | "clock"): ScodeSession {
  const block = session.block;
  if (session.phase !== "running" || block === null || block[field] >= MAX_EVENT_COUNT) return session;
  return { ...session, block: { ...block, [field]: block[field] + 1 } };
}

/** Counts a hidden tab or a reload during the timed part. */
export function markHidden(session: ScodeSession): ScodeSession {
  return bump(session, "hidden");
}

/** Counts a clock anomaly during the timed part. */
export function markClock(session: ScodeSession): ScodeSession {
  return bump(session, "clock");
}

// ---------------------------------------------------------------- check

const isInt = (x: number, min: number, max: number) => Number.isInteger(x) && x >= min && x <= max;

/** True when a stored timed part is consistent with the limit and the response bound. */
export function blockOk(block: ScodeBlock, model: ModelPart): boolean {
  const limit = blockLimitMs(model);
  // `startedAt` is not compared with the save time: the device clock may be set back during a sitting.
  if (!Number.isSafeInteger(block.startedAt) || block.startedAt < 0 || block.deadlineAt !== block.startedAt + limit) return false;
  if (!isInt(block.hidden, 0, MAX_EVENT_COUNT) || !isInt(block.clock, 0, MAX_EVENT_COUNT)) return false;
  if (block.responses.length > model.maxResponses) return false;
  let last = 0;
  for (const r of block.responses) {
    if (!isInt(r.digit, 1, 9) || !SCODE_SOURCES.includes(r.via)) return false;
    if (!isInt(r.atMs, last, limit - 1)) return false;
    last = r.atMs;
  }
  return true;
}

/**
 * True when a stored session is consistent with the data: the form; a whole
 * seed (the mapping and sequence are rebuilt from it); the phase against the
 * timed part (none before it starts, one once running or finished) and the
 * status (finished exactly in `finished`); and the timed part itself
 * (`blockOk`: a whole, non-negative `startedAt`, `deadlineAt` exactly it + the limit, the event counts
 * in range, at most `maxResponses` responses, each digit 1–9, each `atMs` a
 * whole number, not decreasing, below the limit, each input `k` or `p`).
 * Short steps are not rejected: they raise `interrupted`.
 */
export function checkScodeSession(session: ScodeSession, data: { readonly model: ModelPart }): boolean {
  if (session.form !== "standard" || !Number.isSafeInteger(session.seed) || session.seed < 0) return false;
  if (!SCODE_PHASES.includes(session.phase)) return false;
  if ((session.status === "finished") !== (session.phase === "finished")) return false;
  const started = session.phase === "running" || session.phase === "finished";
  if (!started) return session.block === null;
  return session.block !== null && blockOk(session.block, data.model);
}

// ------------------------------------------------------- head and progress

/** A 64-bit FNV-1a of a string, as 16 hex digits (two 32-bit halves with different bases). */
function hash64(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x01000193) >>> 0;
    b = (b + (a >>> 7)) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** The identity of the history: the timed part's times, counts and every response. */
export function scodePathKey(session: Pick<ScodeSession, "block">): string {
  const b = session.block;
  return hash64(JSON.stringify(b === null ? null : [b.startedAt, b.deadlineAt, b.hidden, b.clock, b.responses.map((r) => [r.digit, r.atMs, r.via])]));
}

/** `<phase>.r<responses>`, or null once finished. */
export function scodeStepId(session: Pick<ScodeSession, "phase" | "block">): string | null {
  return session.phase === "finished" ? null : `${session.phase}.r${session.block?.responses.length ?? 0}`;
}

/** The number of stored responses. */
export function responseCount(session: Pick<ScodeSession, "block">): number {
  return session.block?.responses.length ?? 0;
}

const sameResponse = (a: ScodeResponse, b: ScodeResponse | undefined) => b !== undefined && a.digit === b.digit && a.atMs === b.atMs && a.via === b.via;

/**
 * True when `next` does not go back in phase, keeps the timed part's
 * `startedAt` and `deadlineAt` and every stored response, and does not lower
 * `hidden` or `clock`.
 */
export function scodeKeepsProgress(current: ScodeSession, next: ScodeSession): boolean {
  if (next.form !== current.form) return false;
  if (SCODE_PHASES.indexOf(next.phase) < SCODE_PHASES.indexOf(current.phase)) return false;
  const c = current.block;
  if (c === null) return true;
  const n = next.block;
  if (n === null || n.startedAt !== c.startedAt || n.deadlineAt !== c.deadlineAt) return false;
  if (n.hidden < c.hidden || n.clock < c.clock) return false;
  return n.responses.length >= c.responses.length && c.responses.every((r, i) => sameResponse(r, n.responses[i]));
}

// ---------------------------------------------------------------- result

export interface ScodeResult {
  /** Correct responses recorded before the deadline: the score. */
  readonly count: number;
  /** All stored responses. */
  readonly responses: number;
  readonly accuracy: AccuracyFlag;
  readonly interrupted: InterruptedFlag;
  readonly capped: boolean;
  readonly pointer: boolean;
  readonly retake: boolean;
  /** The pooled reading; null without norms or before the sitting is finished. */
  readonly pooled: ScodeReading | null;
}

/** The number of correct responses: those whose digit is the one the sequence asked for. Every stored response lies before the deadline. */
export function correctCount(seed: number, responses: readonly Pick<ScodeResponse, "digit">[]): number {
  const asked = sequence(seed, responses.length);
  let n = 0;
  responses.forEach((r, i) => {
    if (r.digit === asked[i]) n++;
  });
  return n;
}

/** Recomputes the result from the stored responses; the flags and the count are never stored. */
export function computeScodeResult(session: ScodeSession, data: Pick<ScData, "model" | "scale">): ScodeResult {
  const responses = session.block?.responses ?? [];
  const count = correctCount(session.seed, responses);
  const norms = data.scale.norms;
  const finished = session.status === "finished";
  return {
    count,
    responses: responses.length,
    accuracy: accuracyFlag(count, responses.length, data.model.conditions.accuracy.min),
    interrupted: interruptedFlag(session.block?.hidden ?? 0, session.block?.clock ?? 0, quickSteps(responses, data.model.minStepMs)),
    capped: responses.length >= data.model.maxResponses,
    pointer: responses.some((r) => r.via === "p"),
    retake: session.retake,
    pooled: finished && norms ? pooledReading(norms, count) : null,
  };
}

/** The reading of a finished sitting's count against an age band, or null (no norms, a band not offered). Held in memory only. */
export function bandResult(result: Pick<ScodeResult, "count">, data: Pick<ScData, "scale">, bandId: number): ScodeReading | null {
  const norms = data.scale.norms;
  return norms ? bandReading(norms, bandId, result.count) : null;
}
