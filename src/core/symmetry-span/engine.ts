import type { BaseSession } from "../battery/types.ts";
import { correctEstimate, fnv1a64, type CorrectedEstimate } from "../irt/correction.ts";
import { interruptedFlag, processingFlag, type InterruptedFlag, type ProcessingFlag } from "./conditions.ts";
import { serialScore, trialContent, trialOrder } from "./content.ts";
import { eapFromScores, makeTotalsEap, type TotalsEap } from "./eap.ts";
import type { SetSizeItem } from "./gpcm.ts";
import { formLength, SSPAN_SCHEMA_VERSION, type SspanData, type SspanForm, type SspanModel } from "./schemas.ts";

/**
 * The sitting of the symmetry span task (#13): pure functions over the
 * stored session. The data-format rules (restart, attempt cap, `check`,
 * `head`, `keepsProgress`) are in docs/design/implementation-design.md and
 * docs/design/administration-conditions.md.
 */

export { SSPAN_FORMS, type SspanForm } from "./schemas.ts";

/** The phases of a trial attempt, in the order they are reached. */
export const SSPAN_PHASES = ["ready", "presenting", "recall"] as const;
export type SspanPhase = (typeof SSPAN_PHASES)[number];

/**
 * The largest attempt number of a trial. An interrupted attempt below it is
 * restarted with fresh content; an interrupted attempt at it forfeits the
 * trial (score 0, every judgment late). A storage bound, not a measurement value.
 */
export const MAX_ATTEMPT = 99;

/** The recalled value of a blank position (and of every position of a forfeited trial). */
export const BLANK = -1;

/** The symmetry judgments of one trial. */
export interface ProcessingCount {
  /** Judged correctly within the deadline. */
  correct: number;
  /** Not judged within the deadline (counted as wrong). */
  timedOut: number;
  /** Judgments of the trial: its set size. */
  total: number;
}

/** A completed trial. */
export interface SspanTrial {
  index: number;
  attempt: number;
  forfeited: boolean;
  setSize: number;
  /** One cell per position (row × cols + column), `BLANK` for a blank. */
  recalled: number[];
  score: number;
  processing: ProcessingCount;
}

export interface SspanCurrent {
  index: number;
  attempt: number;
  phase: SspanPhase;
}

export interface SspanSession extends BaseSession {
  form: SspanForm;
  /** Null until the judgment practice ends; then fixed for the sitting. */
  processingLimitMs: number | null;
  trials: SspanTrial[];
  /** Null once finished. */
  current: SspanCurrent | null;
}

type ModelPart = Pick<SspanModel, "trialOrder" | "fixedOrder" | "occurrencesPerSetSize" | "grid" | "squaresDistinct" | "pattern" | "short">;
type DataPart = { readonly items: SspanData["items"]; readonly model: ModelPart };

/** The model as `form` orders its trials: the short form's occurrences and fixed order for "short". */
function orderModel(model: ModelPart, form: SspanForm): ModelPart {
  if (form === "standard") return model;
  const { occurrencesPerSetSize, fixedOrder } = model.short;
  return { ...model, occurrencesPerSetSize, fixedOrder };
}

/** The trials of the form. */
export function trialCount(data: Pick<SspanData, "items" | "model">, form: SspanForm = "standard"): number {
  return formLength(data.items, data.model, form);
}

/** The set size of every trial of a sitting of `form` with this seed. */
export function setSizesFor(data: DataPart, seed: number, form: SspanForm = "standard"): number[] {
  return trialOrder(data.items, orderModel(data.model, form), seed);
}

/** The cells to recall in attempt `attempt` of trial `index`. */
export function targetsFor(data: DataPart, seed: number, index: number, attempt: number, form: SspanForm = "standard"): number[] {
  const setSize = setSizesFor(data, seed, form)[index];
  if (setSize === undefined) throw new RangeError(`trial ${index} is outside the form`);
  return [...trialContent(data.model, seed, index, attempt, setSize).squares];
}

/** A new sitting of `form`: the first trial, attempt 0, ready; no processing limit yet. */
export function startSspanSession(dataVersion: string, seed: number, now: number, retake = false, form: SspanForm = "standard"): SspanSession {
  return {
    schemaVersion: SSPAN_SCHEMA_VERSION,
    dataVersion,
    seed,
    consent: true,
    status: "in-progress",
    form,
    updatedAt: now,
    processingLimitMs: null,
    trials: [],
    current: { index: 0, attempt: 0, phase: "ready" },
    retake,
    completedDay: null,
  };
}

/**
 * The processing deadline from the practice judgment times: mean +
 * `sdMultiplier` × SD (`sdKind` "sample": n − 1, "population": n), rounded
 * to the millisecond and clamped to [`minMs`, `maxMs`].
 */
export function processingLimitFrom(rtsMs: readonly number[], limit: SspanModel["processingLimit"]): number {
  const n = rtsMs.length;
  if (n < 2) throw new RangeError("the deadline needs at least two practice times");
  const mean = rtsMs.reduce((s, x) => s + x, 0) / n;
  const ss = rtsMs.reduce((s, x) => s + (x - mean) ** 2, 0);
  const sd = Math.sqrt(ss / (limit.sdKind === "sample" ? n - 1 : n));
  const ms = Math.round(mean + limit.sdMultiplier * sd);
  return Math.min(limit.maxMs, Math.max(limit.minMs, ms));
}

/** Sets the processing limit once; a session that has one keeps it. */
export function withProcessingLimit(session: SspanSession, ms: number): SspanSession {
  return session.processingLimitMs === null ? { ...session, processingLimitMs: ms } : session;
}

/**
 * True once the test has begun: a trial completed, or one past `ready` or
 * restarted. Practice then goes to the test (#75). A session without a limit
 * has not left practice.
 */
export function sspanStarted(session: Pick<SspanSession, "processingLimitMs" | "trials" | "current">): boolean {
  if (session.processingLimitMs === null) return false;
  const c = session.current;
  return session.trials.length > 0 || c === null || c.phase !== "ready" || c.attempt > 0;
}

/** Moves the current attempt to `phase`; a session without a limit cannot leave `ready`. */
export function withPhase(session: SspanSession, phase: SspanPhase): SspanSession {
  if (session.current === null) return session;
  if (phase !== "ready" && session.processingLimitMs === null) return session;
  return { ...session, current: { ...session.current, phase } };
}

/** The session after a completed trial: the next trial at attempt 0, or finished. */
function advance(session: SspanSession, trial: SspanTrial, total: number): SspanSession {
  const trials = [...session.trials, trial];
  const done = trials.length >= total;
  return {
    ...session,
    trials,
    current: done ? null : { index: trials.length, attempt: 0, phase: "ready" },
    status: done ? "finished" : "in-progress",
  };
}

/**
 * Completes the current attempt with the recalled cells and the judgment
 * counts. The score is recomputed from the targets. Returns the session
 * unchanged when nothing is current.
 */
export function completeTrial(
  session: SspanSession,
  data: DataPart & Pick<SspanData, "items">,
  recalled: readonly number[],
  processing: Pick<ProcessingCount, "correct" | "timedOut">,
): SspanSession {
  const current = session.current;
  if (current === null) return session;
  const targets = targetsFor(data, session.seed, current.index, current.attempt, session.form);
  const trial: SspanTrial = {
    index: current.index,
    attempt: current.attempt,
    forfeited: false,
    setSize: targets.length,
    recalled: [...recalled],
    score: serialScore(targets, recalled),
    processing: { correct: processing.correct, timedOut: processing.timedOut, total: targets.length },
  };
  return advance(session, trial, formLength(data.items, data.model, session.form));
}

/**
 * The restart of an interrupted attempt: the next attempt from `ready` with
 * fresh content, or, at `MAX_ATTEMPT`, the trial forfeited (score 0, every
 * position blank, every judgment late) and the sitting moved on.
 */
export function restartTrial(session: SspanSession, data: DataPart): SspanSession {
  const current = session.current;
  if (current === null) return session;
  if (current.attempt < MAX_ATTEMPT) return { ...session, current: { index: current.index, attempt: current.attempt + 1, phase: "ready" } };
  const setSize = setSizesFor(data, session.seed, session.form)[current.index] ?? 0;
  const trial: SspanTrial = {
    index: current.index,
    attempt: current.attempt,
    forfeited: true,
    setSize,
    recalled: Array.from({ length: setSize }, () => BLANK),
    score: 0,
    processing: { correct: 0, timedOut: setSize, total: setSize },
  };
  return advance(session, trial, formLength(data.items, data.model, session.form));
}

/** The number of restarts of the sitting: every stored attempt number added up. */
export function restartCount(session: Pick<SspanSession, "trials" | "current">): number {
  return session.trials.reduce((s, t) => s + t.attempt, 0) + (session.current?.attempt ?? 0);
}

const isInt = (x: number, min: number, max: number) => Number.isInteger(x) && x >= min && x <= max;

/** True when a completed trial is consistent with the data and the seed. */
function trialOk(
  trial: SspanTrial,
  position: number,
  setSize: number,
  data: DataPart & { readonly model: ModelPart & Pick<SspanModel, "allowBlank" | "recallRepeats"> },
  seed: number,
  form: SspanForm,
): boolean {
  const cells = data.model.grid.rows * data.model.grid.cols;
  if (trial.index !== position || trial.setSize !== setSize || !isInt(trial.attempt, 0, MAX_ATTEMPT)) return false;
  const p = trial.processing;
  if (p.total !== setSize || !isInt(p.correct, 0, setSize) || !isInt(p.timedOut, 0, setSize) || p.correct + p.timedOut > setSize) return false;
  if (trial.recalled.length !== setSize) return false;
  if (trial.forfeited) {
    return trial.attempt === MAX_ATTEMPT && trial.recalled.every((c) => c === BLANK) && trial.score === 0 && p.correct === 0 && p.timedOut === setSize;
  }
  if (!trial.recalled.every((c) => isInt(c, data.model.allowBlank ? BLANK : 0, cells - 1))) return false;
  const chosen = trial.recalled.filter((c) => c !== BLANK);
  if (!data.model.recallRepeats && new Set(chosen).size !== chosen.length) return false;
  return trial.score === serialScore(targetsFor(data, seed, position, trial.attempt, form), trial.recalled);
}

/**
 * True when a stored session is consistent with the data: the form, the
 * processing limit (null only before any trial leaves `ready`, else an
 * integer within the clamp), every trial (its index and set size by the
 * order rule, attempt, recall, judgment counts, and its score recomputed
 * from the targets of its seed and attempt; a forfeited trial at
 * `MAX_ATTEMPT` with every position blank, score 0 and every judgment late),
 * and the status (finished exactly with every trial and nothing current).
 * Whether a judgment was late cannot be replayed, so only its range is checked.
 */
export function checkSspanSession(session: SspanSession, data: SspanData): boolean {
  const total = formLength(data.items, data.model, session.form);
  const { minMs, maxMs } = data.model.processingLimit;
  if ((session.form !== "standard" && session.form !== "short") || session.trials.length > total) return false;
  const limit = session.processingLimitMs;
  if (limit !== null && !isInt(limit, minMs, maxMs)) return false;
  if (limit === null && (session.trials.length > 0 || (session.current !== null && session.current.phase !== "ready"))) return false;
  const sizes = setSizesFor(data, session.seed, session.form);
  if (!session.trials.every((t, i) => trialOk(t, i, sizes[i] ?? -1, data, session.seed, session.form))) return false;
  if (session.status === "finished") return session.trials.length === total && session.current === null;
  const c = session.current;
  return c !== null && session.trials.length < total && c.index === session.trials.length && isInt(c.attempt, 0, MAX_ATTEMPT);
}

/** The identity of the trial history: attempts, forfeits, recalls and judgment counts, and the limit. */
export function sspanPathKey(session: Pick<SspanSession, "trials" | "processingLimitMs">): string {
  return fnv1a64(
    JSON.stringify([
      session.processingLimitMs,
      session.trials.map((t) => [t.attempt, t.forfeited, t.recalled, t.processing.correct, t.processing.timedOut, t.processing.total]),
    ]),
  );
}

/** `t<index>.a<attempt>.<phase>`, or null once finished. */
export function sspanStepId(session: Pick<SspanSession, "current">): string | null {
  const c = session.current;
  return c === null ? null : `t${c.index}.a${c.attempt}.${c.phase}`;
}

const sameTrial = (a: SspanTrial, b: SspanTrial | undefined): boolean =>
  b !== undefined && JSON.stringify(a) === JSON.stringify(b);

/** The position of a session: (index, attempt, phase), or past the end once finished. */
function position(session: SspanSession): [number, number, number] {
  const c = session.current;
  return c === null ? [Infinity, 0, 0] : [c.index, c.attempt, SSPAN_PHASES.indexOf(c.phase)];
}

/**
 * True when `next` keeps every earlier trial of `current` unchanged, does
 * not go back in (index, attempt) or, within the same attempt, in phase, and
 * keeps a set processing limit.
 */
export function sspanKeepsProgress(current: SspanSession, next: SspanSession): boolean {
  if (next.form !== current.form) return false;
  if (next.trials.length < current.trials.length || !current.trials.every((t, i) => sameTrial(t, next.trials[i]))) return false;
  if (current.processingLimitMs !== null && next.processingLimitMs !== current.processingLimitMs) return false;
  const [ci, ca, cp] = position(current);
  const [ni, na, np] = position(next);
  if (ni !== ci) return ni > ci;
  if (na !== ca) return na > ca;
  return np >= cp;
}

// ---------------------------------------------------------------- result

export interface SspanResult {
  /** The EAP before correction. */
  readonly eap: number;
  /** The EAP mapped through the exact table; null unless every trial is in. */
  readonly corrected: CorrectedEstimate | null;
  readonly processing: ProcessingFlag;
  readonly interrupted: InterruptedFlag;
  readonly retake: boolean;
  /** Squares recalled in position, of all squares shown. */
  readonly squares: { readonly score: number; readonly total: number };
}

const engines = new WeakMap<object, TotalsEap>();

function engineFor(data: Pick<SspanData, "items" | "model">): TotalsEap {
  let engine = engines.get(data.items);
  if (!engine) {
    engine = makeTotalsEap(data.items.setSizes, data.model.quadrature);
    engines.set(data.items, engine);
  }
  return engine;
}

/** Recomputes the result from the stored trials. Never throws for a checked session. */
export function computeSspanResult(session: SspanSession, data: SspanData): SspanResult {
  const items: readonly SetSizeItem[] = data.items.setSizes;
  const eap = eapFromScores(items, session.trials, data.model.quadrature, engineFor(data));
  const complete = session.trials.length === formLength(data.items, data.model, session.form) && Number.isFinite(eap);
  const forfeited = session.trials.filter((t) => t.forfeited).length;
  return {
    eap,
    corrected: complete ? correctEstimate(eap, data.correction.forms[session.form], data.correction.theta) : null,
    processing: processingFlag(session.trials, data.model.conditions.processing.minAccuracy),
    interrupted: interruptedFlag(restartCount(session), forfeited),
    retake: session.retake,
    squares: {
      score: session.trials.reduce((s, t) => s + t.score, 0),
      total: session.trials.reduce((s, t) => s + t.setSize, 0),
    },
  };
}
