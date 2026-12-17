import type { BaseSession } from "../battery/types.ts";
import { correctEstimate, type CorrectedEstimate } from "../irt/correction.ts";
import { fastFlag, interruptedFlag, timeoutFlag, type FastFlag, type InterruptedFlag, type TimeoutFlag } from "./conditions.ts";
import { answerIndex, formWords, VOCAB_SCHEMA_VERSION, type VocabData, type VocabForm, type VocabModel } from "./schemas.ts";

/**
 * The sitting of the English vocabulary task (#13): pure functions over the
 * stored session. Practice, then the words in their fixed order, each shown
 * after a fixation (not stored) with its own deadline. A word's `startedAt`
 * and `deadlineAt` are written once, when it is shown, and never change; a
 * reload or a hidden tab does not stop its clock. Every answer advances; a
 * word whose deadline passes is recorded as a timeout and scores 0. The score
 * is the number of correct choices. The rules (recording, clock, flags,
 * `check`, `head`, `keepsProgress`) are in
 * docs/design/administration-conditions.md and
 * docs/design/implementation-design.md. Every time is passed in, so the
 * functions are deterministic.
 */

export { VOCAB_FORMS, type VocabForm } from "./schemas.ts";

/** The phases of a sitting, in the order they are reached. */
export const VOCAB_PHASES = ["practice", "ready", "running", "finished"] as const;
export type VocabPhase = (typeof VOCAB_PHASES)[number];

/** The largest count of `hidden` and `clock`. A storage bound, not a measurement value. */
export const MAX_EVENT_COUNT = 99;

/** One recorded word: the option chosen (its index in the fixed order), or null for a timeout, and the time taken, rounded down. A timeout's time is the deadline. */
export interface VocabResponse {
  choice: number | null;
  rtMs: number;
}

/** The word on screen: its index, and its start and deadline. */
export interface VocabShown {
  index: number;
  startedAt: number;
  /** Always `startedAt` + `deadlineMs`. */
  deadlineAt: number;
}

export interface VocabSession extends BaseSession {
  form: VocabForm;
  phase: VocabPhase;
  /** One per word answered or timed out, in order. */
  responses: VocabResponse[];
  /** The word on screen, or null (before the first, between words, during a fixation, once finished). */
  shown: VocabShown | null;
  /** Times a shown word was seen hidden or reloaded. */
  hidden: number;
  /** Clock anomalies seen while a word was shown. */
  clock: number;
}

type ModelPart = Pick<VocabModel, "deadlineMs">;
/** What the session functions read of the data: the words' options and the deadline. */
type DataPart = { readonly model: ModelPart; readonly items: { readonly items: readonly { readonly options: readonly string[] }[] } };

/** The number of words of `form`. */
export function wordCount(data: Pick<DataPart, "items">, form: VocabForm = "standard"): number {
  return formWords(data.items, form).length;
}

/** A new sitting of `form`, at practice. */
export function startVocabSession(dataVersion: string, seed: number, now: number, retake = false, form: VocabForm = "standard"): VocabSession {
  return {
    schemaVersion: VOCAB_SCHEMA_VERSION,
    dataVersion,
    seed,
    consent: true,
    status: "in-progress",
    form,
    phase: "practice",
    updatedAt: now,
    responses: [],
    shown: null,
    hidden: 0,
    clock: 0,
    retake,
    completedDay: null,
  };
}

/** Practice done: the test is ready. Only from `practice`. */
export function finishPractice(session: VocabSession): VocabSession {
  return session.phase === "practice" ? { ...session, phase: "ready" } : session;
}

/** Starts the test: only from `ready`. The first word follows its fixation. */
export function startTest(session: VocabSession): VocabSession {
  return session.phase === "ready" ? { ...session, phase: "running" } : session;
}

/** Shows the next word at `now` (after its fixation): only while running with no word shown. `startedAt` is `now` rounded down; both times are never written again. */
export function showWord(session: VocabSession, data: DataPart, now: number): VocabSession {
  if (session.phase !== "running" || session.shown !== null || session.responses.length >= wordCount(data, session.form)) return session;
  const startedAt = Math.floor(now);
  return { ...session, shown: { index: session.responses.length, startedAt, deadlineAt: startedAt + data.model.deadlineMs } };
}

function record(session: VocabSession, data: DataPart, response: VocabResponse): VocabSession {
  const responses = [...session.responses, response];
  const done = responses.length >= wordCount(data, session.form);
  return { ...session, responses, shown: null, ...(done ? { phase: "finished" as const, status: "finished" as const } : {}) };
}

/**
 * Records the shown word as timed out. Only while a word is shown; the
 * caller decides that its deadline has passed.
 */
export function timeOut(session: VocabSession, data: DataPart): VocabSession {
  if (session.phase !== "running" || session.shown === null) return session;
  return record(session, data, { choice: null, rtMs: data.model.deadlineMs });
}

/**
 * Records a choice on the shown word at `elapsedMs` from its start. At or
 * after the deadline the word is recorded as timed out instead. Refused (the
 * session returned as it is) when no word is shown, for a negative or
 * non-finite time and for an option index outside the word's options.
 */
export function choose(session: VocabSession, data: DataPart, choice: number, elapsedMs: number): VocabSession {
  const shown = session.shown;
  if (session.phase !== "running" || shown === null || !(elapsedMs >= 0)) return session;
  const word = formWords(data.items, session.form)[shown.index];
  if (!word || !Number.isInteger(choice) || choice < 0 || choice >= word.options.length) return session;
  if (elapsedMs >= data.model.deadlineMs) return timeOut(session, data);
  return record(session, data, { choice, rtMs: Math.floor(elapsedMs) });
}

function bump(session: VocabSession, field: "hidden" | "clock"): VocabSession {
  if (session.phase !== "running" || session.shown === null || session[field] >= MAX_EVENT_COUNT) return session;
  return { ...session, [field]: session[field] + 1 };
}

/** Counts a hidden tab or a reload while a word is shown. */
export function markHidden(session: VocabSession): VocabSession {
  return bump(session, "hidden");
}

/** Counts a clock anomaly while a word is shown. */
export function markClock(session: VocabSession): VocabSession {
  return bump(session, "clock");
}

/** True once the test has started: practice is then closed. */
export function vocabStarted(session: Pick<VocabSession, "phase">): boolean {
  return session.phase === "running" || session.phase === "finished";
}

// ---------------------------------------------------------------- check

const isInt = (x: number, min: number, max: number) => Number.isInteger(x) && x >= min && x <= max;

/** True when a stored response is consistent with its word and the deadline: a choice is an option index taken before the deadline, a timeout is null at the deadline. */
export function responseOk(response: VocabResponse, options: number, model: ModelPart): boolean {
  if (response.choice === null) return response.rtMs === model.deadlineMs;
  return isInt(response.choice, 0, options - 1) && isInt(response.rtMs, 0, model.deadlineMs - 1);
}

/**
 * True when a stored session is consistent with the data: the form; a whole,
 * non-negative seed; the status (finished exactly in `finished`); the event
 * counts in range; no response or shown word before the test starts; while
 * running, fewer responses than words and a shown word (if any) that is the
 * next one, with `deadlineAt` exactly `startedAt` + the deadline; once
 * finished, one response per word and no shown word; and every response
 * (`responseOk`).
 */
export function checkVocabSession(session: VocabSession, data: DataPart): boolean {
  if ((session.form !== "standard" && session.form !== "short") || !Number.isSafeInteger(session.seed) || session.seed < 0) return false;
  if (!VOCAB_PHASES.includes(session.phase)) return false;
  if ((session.status === "finished") !== (session.phase === "finished")) return false;
  if (!isInt(session.hidden, 0, MAX_EVENT_COUNT) || !isInt(session.clock, 0, MAX_EVENT_COUNT)) return false;
  const words = formWords(data.items, session.form);
  const n = session.responses.length;
  if (!vocabStarted(session)) return n === 0 && session.shown === null;
  if (session.phase === "finished" ? n !== words.length || session.shown !== null : n >= words.length) return false;
  const shown = session.shown;
  if (shown !== null) {
    if (shown.index !== n || !Number.isSafeInteger(shown.startedAt) || shown.startedAt < 0) return false;
    if (shown.deadlineAt !== shown.startedAt + data.model.deadlineMs) return false;
  }
  return session.responses.every((r, i) => responseOk(r, words[i]?.options.length ?? 0, data.model));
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

/** The identity of the history: every response, the shown word and the counts. */
export function vocabPathKey(session: Pick<VocabSession, "responses" | "shown" | "hidden" | "clock">): string {
  const s = session.shown;
  return hash64(
    JSON.stringify([session.responses.map((r) => [r.choice, r.rtMs]), s === null ? null : [s.index, s.startedAt, s.deadlineAt], session.hidden, session.clock]),
  );
}

/** `<phase>.r<responses>`, with `.shown` while a word is on screen, or null once finished. */
export function vocabStepId(session: Pick<VocabSession, "phase" | "responses" | "shown">): string | null {
  if (session.phase === "finished") return null;
  return `${session.phase}.r${session.responses.length}${session.shown === null ? "" : ".shown"}`;
}

/** The number of stored responses. */
export function responseCount(session: Pick<VocabSession, "responses">): number {
  return session.responses.length;
}

const sameResponse = (a: VocabResponse, b: VocabResponse | undefined) => b !== undefined && a.choice === b.choice && a.rtMs === b.rtMs;
const sameShown = (a: VocabShown, b: VocabShown | null) => b !== null && a.index === b.index && a.startedAt === b.startedAt && a.deadlineAt === b.deadlineAt;

/**
 * True when `next` does not go back in phase, keeps every stored response,
 * keeps the shown word's times until that word is recorded, and does not
 * lower `hidden` or `clock`.
 */
export function vocabKeepsProgress(current: VocabSession, next: VocabSession): boolean {
  if (next.form !== current.form) return false;
  if (VOCAB_PHASES.indexOf(next.phase) < VOCAB_PHASES.indexOf(current.phase)) return false;
  if (next.hidden < current.hidden || next.clock < current.clock) return false;
  if (next.responses.length < current.responses.length || !current.responses.every((r, i) => sameResponse(r, next.responses[i]))) return false;
  if (current.shown !== null && next.responses.length === current.responses.length) return sameShown(current.shown, next.shown);
  return true;
}

// ---------------------------------------------------------------- result

export interface VocabResult {
  /** Correct choices: the score. */
  readonly score: number;
  /** The words of the form. */
  readonly total: number;
  /** The summed-score EAP before correction. */
  readonly eap: number;
  /** The EAP mapped through the exact table; null unless the sitting is finished. */
  readonly corrected: CorrectedEstimate | null;
  readonly timeouts: TimeoutFlag;
  readonly fast: FastFlag;
  readonly interrupted: InterruptedFlag;
  readonly retake: boolean;
}

/** The number of correct choices, the responses being to `form`'s words in order. */
export function correctCount(responses: readonly Pick<VocabResponse, "choice">[], data: Pick<VocabData, "items">, form: VocabForm = "standard"): number {
  const words = formWords(data.items, form);
  let n = 0;
  responses.forEach((r, i) => {
    const word = words[i];
    if (word && r.choice !== null && r.choice === answerIndex(word)) n++;
  });
  return n;
}

/** Recomputes the result from the stored responses; the flags and the score are never stored. */
export function computeVocabResult(session: VocabSession, data: Pick<VocabData, "items" | "model" | "correction">): VocabResult {
  const score = correctCount(session.responses, data, session.form);
  const total = wordCount(data, session.form);
  const table = data.correction.forms[session.form];
  const eap = table.scoreEap[score] ?? NaN;
  const finished = session.status === "finished" && Number.isFinite(eap);
  const answered = session.responses.filter((r) => r.choice !== null).map((r) => r.rtMs);
  return {
    score,
    total,
    eap,
    corrected: finished ? correctEstimate(eap, table, data.correction.theta) : null,
    timeouts: timeoutFlag(session.responses.length - answered.length, total, data.model.conditions.maxTimeoutShare),
    fast: fastFlag(answered, data.model.conditions.minMeanRtMs),
    interrupted: interruptedFlag(session.hidden, session.clock),
    retake: session.retake,
  };
}
