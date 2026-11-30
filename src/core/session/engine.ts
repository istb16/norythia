import type { LoadedData } from "../data/load.ts";
import { OPTION_COUNT, SCHEMA_VERSION, type Item, type Scale } from "../data/schemas.ts";
import { estimateEap, makeGrid, type Estimate } from "../irt/eap.ts";
import { rngFor, shuffled } from "../irt/rng.ts";
import { selectNextItem } from "../irt/select.ts";
import { shouldStop } from "../irt/stop.ts";
import type { ScoredResponse } from "../irt/types.ts";

/** The parts of the loaded data a session needs. `LoadedData` satisfies it. */
export type SessionData = Pick<LoadedData, "manifest" | "items" | "model" | "scale">;

export interface SessionResponse {
  itemId: string;
  /** Bank index of the chosen option; null when the item timed out. */
  optionIndex: number | null;
  correct: boolean;
  rtMs: number;
  timedOut: boolean;
}

export type SessionStatus = "in-progress" | "finished";

/** What `norythia.session.v1` holds. The result is always recomputed from `responses`. */
export interface Session {
  schemaVersion: typeof SCHEMA_VERSION;
  dataVersion: string;
  seed: number;
  consent: true;
  status: SessionStatus;
  updatedAt: number;
  responses: SessionResponse[];
  /** The item on screen; null once finished. */
  currentItemId: string | null;
  /** Time already spent on the current item, restored on resume. */
  currentElapsedMs: number;
}

export interface SessionResult extends Estimate {
  /** Provisional band 1–5 of the point estimate. */
  band: number;
  /** Bands of the interval ends; equal to `band` when the interval sits in one band. */
  bandLo: number;
  bandHi: number;
  itemCount: number;
  correctCount: number;
  /** Median response time of answered (not timed-out) items; not scored. */
  medianRtMs: number | null;
}

/** Item time limit in milliseconds. */
export function itemLimitMs(data: Pick<SessionData, "model">): number {
  return data.model.timing.itemSeconds * 1000;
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
    if (item) out.push({ itemId: item.id, a: item.a, b: item.b, correct: r.correct });
  }
  return out;
}

function estimate(data: SessionData, responses: readonly SessionResponse[]): Estimate {
  return estimateEap(makeGrid(data.model.quadrature), scored(data, responses));
}

/**
 * The item for step `responses.length`, or null when the test stops. The
 * generator depends only on the seed and the step, so a reload reproduces the
 * same choice.
 */
function nextItemId(data: SessionData, seed: number, responses: readonly SessionResponse[]): string | null {
  const administered = responses.map((r) => r.itemId);
  let theta = 0;
  if (responses.length > 0) {
    const est = estimate(data, responses);
    if (shouldStop(responses.length, est.se, data.model)) return null;
    theta = est.theta;
  }
  const next = selectNextItem(data.items.items, administered, theta, data.model, rngFor(seed, `step:${responses.length}`));
  return next?.id ?? null;
}

export function startSession(data: SessionData, seed: number, now: number): Session {
  const first = nextItemId(data, seed, []);
  return {
    schemaVersion: SCHEMA_VERSION,
    dataVersion: data.manifest.dataVersion,
    seed,
    consent: true,
    status: first === null ? "finished" : "in-progress",
    updatedAt: now,
    responses: [],
    currentItemId: first,
    currentElapsedMs: 0,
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
  const next = nextItemId(data, session.seed, responses);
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

/**
 * Band 1..cutpoints.length+1. Each cutpoint belongs to the higher band, so
 * with −1.5/−0.5/0.5/1.5, θ = −1.5 is band 2 and θ = 1.5 is band 5.
 */
export function bandOf(theta: number, cutpoints: readonly number[]): number {
  let band = 1;
  for (const cut of cutpoints) {
    if (theta >= cut) band++;
  }
  return band;
}

/** Lower bounds of bands 2..5 from the scale file. */
export function cutpointsOf(scale: Scale): number[] {
  return scale.bands.flatMap((b) => (b.min === null ? [] : [b.min]));
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = Math.floor(sorted.length / 2);
  const hi = sorted[mid] ?? 0;
  return sorted.length % 2 === 1 ? hi : ((sorted[mid - 1] ?? 0) + hi) / 2;
}

/** Recomputes the result from the stored responses. */
export function computeResult(session: Session, data: SessionData): SessionResult {
  const est = estimate(data, session.responses);
  const cuts = cutpointsOf(data.scale);
  return {
    ...est,
    band: bandOf(est.theta, cuts),
    bandLo: bandOf(est.lo, cuts),
    bandHi: bandOf(est.hi, cuts),
    itemCount: session.responses.length,
    correctCount: session.responses.filter((r) => r.correct).length,
    medianRtMs: median(session.responses.filter((r) => !r.timedOut).map((r) => r.rtMs)),
  };
}
