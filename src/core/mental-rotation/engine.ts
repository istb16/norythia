import type { BaseSession } from "../battery/types.ts";
import { correctEstimate, fnv1a64, type CorrectedEstimate } from "../irt/correction.ts";
import type { TotalsEap } from "../symmetry-span/eap.ts";
import { accuracyFlag, interruptedFlag, type AccuracyFlag, type InterruptedFlag } from "./conditions.ts";
import { blockContent, blockOrder, correctCount, selectionCount, trialScore, type BlockContent } from "./content.ts";
import { formBlockIds, formBlocks, formLength, MROT_SCHEMA_VERSION, type MrotData, type MrotForm, type MrotModel } from "./schemas.ts";
import { eapFromBlockScores, makeBlockEap, type BlockId } from "./totals.ts";

/**
 * The sitting of the mental rotation task (#13): pure functions over the
 * stored session. Four timed blocks, each begun by the person. A block's
 * `startedAt` and `deadlineAt` are written once, when it starts, and never
 * change; a reload or a hidden tab does not stop the clock. The rules
 * (deadline, clock, interruption, `check`, `head`, `keepsProgress`) are in
 * docs/design/administration-conditions.md and
 * docs/design/implementation-design.md. Every time is passed in, so the
 * functions are deterministic.
 */

export { MROT_FORMS, type MrotForm } from "./schemas.ts";

/** The phases of a block, in the order they are reached. */
export const MROT_PHASES = ["ready", "running"] as const;
export type MrotPhase = (typeof MROT_PHASES)[number];

/** The largest count of `hidden` and `clock` per block. A storage bound, not a measurement value. */
export const MAX_EVENT_COUNT = 99;

/** One recorded (confirmed) trial: the selections as a bit string in display order, and the time of its last action from the block's start. */
export interface MrotTrialRecord {
  selected: string;
  atMs: number;
}

/** One started block. */
export interface MrotBlockRecord {
  /** Its position, 0..3. */
  index: number;
  /** Its condition, as the seed's block order gives it. */
  id: BlockId;
  startedAt: number;
  /** Always `startedAt` + `blockSeconds` × 1,000. */
  deadlineAt: number;
  /** Times the block was seen hidden or reloaded. */
  hidden: number;
  /** Clock anomalies seen during the block. */
  clock: number;
  trials: MrotTrialRecord[];
  /** The selections of the trial being answered (at the deadline: the trial open then), or null. */
  open: string | null;
}

export interface MrotCurrent {
  block: number;
  phase: MrotPhase;
}

export interface MrotSession extends BaseSession {
  form: MrotForm;
  blocks: MrotBlockRecord[];
  /** Null once finished. */
  current: MrotCurrent | null;
}

type ContentPart = Pick<MrotData, "items" | "figures"> & { readonly model: Pick<MrotModel, "orderScheme" | "angleScheme" | "figureScheme" | "blockSeconds" | "selectRule"> };

/** The time limit of a block in milliseconds. */
export function blockLimitMs(model: Pick<MrotModel, "blockSeconds">): number {
  return model.blockSeconds * 1000;
}

/** True once a block has started: practice then goes to the test, whose clock is running or has run (#75). */
export function mrotStarted(session: Pick<MrotSession, "blocks">): boolean {
  return session.blocks.length > 0;
}

/** A new sitting of `form`: the first block, ready. */
export function startMrotSession(dataVersion: string, seed: number, now: number, retake = false, form: MrotForm = "standard"): MrotSession {
  return {
    schemaVersion: MROT_SCHEMA_VERSION,
    dataVersion,
    seed,
    consent: true,
    status: "in-progress",
    form,
    updatedAt: now,
    blocks: [],
    current: { block: 0, phase: "ready" },
    retake,
    completedDay: null,
  };
}

/** The running block, or null. */
export function runningBlock(session: Pick<MrotSession, "blocks" | "current">): MrotBlockRecord | null {
  const c = session.current;
  if (c === null || c.phase !== "running") return null;
  return session.blocks[c.block] ?? null;
}

const lastAt = (block: Pick<MrotBlockRecord, "trials">): number => block.trials[block.trials.length - 1]?.atMs ?? 0;

/**
 * Starts the current block: only from `ready`, only once. `startedAt` is
 * `now`, but never before the previous block's last recorded action, and
 * `deadlineAt` follows from it; both are never written again.
 */
export function startBlock(session: MrotSession, data: ContentPart, now: number): MrotSession {
  const c = session.current;
  if (c === null || c.phase !== "ready" || session.blocks.length !== c.block) return session;
  const id = blockOrder(data, session.seed, session.form)[c.block];
  if (id === undefined) return session;
  const previous = session.blocks[c.block - 1];
  const startedAt = Math.max(Math.floor(now), previous ? previous.startedAt + lastAt(previous) : -Infinity);
  const block: MrotBlockRecord = {
    index: c.block,
    id,
    startedAt,
    deadlineAt: startedAt + blockLimitMs(data.model),
    hidden: 0,
    clock: 0,
    trials: [],
    open: null,
  };
  return { ...session, blocks: [...session.blocks, block], current: { block: c.block, phase: "running" } };
}

/** The session with the running block replaced. */
function withRunning(session: MrotSession, block: MrotBlockRecord): MrotSession {
  const blocks = [...session.blocks];
  blocks[block.index] = block;
  return { ...session, blocks };
}

/** The running block ended: the next block ready, or the sitting finished. */
function advance(session: MrotSession): MrotSession {
  const c = session.current;
  if (c === null || c.phase !== "running") return session;
  const next = c.block + 1;
  const done = next >= formBlockIds(session.form).length;
  return { ...session, current: done ? null : { block: next, phase: "ready" }, status: done ? "finished" : "in-progress" };
}

/** Ends the running block (its deadline passed): the trial open then keeps its selections. */
export function endBlock(session: MrotSession): MrotSession {
  return runningBlock(session) === null ? session : advance(session);
}

/**
 * Records the open trial of the running block with its selections, at
 * `elapsedMs` from the block's start. Refused (the session returned as it is)
 * at or after the limit, when no trial is open, or with more selections than
 * correct alternatives. The block ends when its last trial is recorded.
 */
export function confirmTrial(session: MrotSession, data: ContentPart, content: BlockContent, elapsedMs: number): MrotSession {
  const block = runningBlock(session);
  if (block === null || !(elapsedMs >= 0) || elapsedMs >= blockLimitMs(data.model)) return session;
  const trial = content.trials[block.trials.length];
  if (trial === undefined) return session;
  const selected = block.open ?? "0".repeat(trial.alternatives.length);
  if (selectionCount(selected) > correctCount(content)) return session;
  const atMs = Math.max(Math.floor(elapsedMs), lastAt(block));
  const next: MrotBlockRecord = { ...block, trials: [...block.trials, { selected, atMs }], open: null };
  const updated = withRunning(session, next);
  return next.trials.length >= content.trials.length ? advance(updated) : updated;
}

/**
 * Selects or unselects alternative `alternative` of the open trial at
 * `elapsedMs`. Refused at or after the limit, and when selecting would
 * exceed the number of correct alternatives. Under `auto` the trial is
 * recorded as soon as that number is reached.
 */
export function toggleAlternative(session: MrotSession, data: ContentPart, content: BlockContent, alternative: number, elapsedMs: number): MrotSession {
  const block = runningBlock(session);
  if (block === null || !(elapsedMs >= 0) || elapsedMs >= blockLimitMs(data.model)) return session;
  const trial = content.trials[block.trials.length];
  if (trial === undefined || !Number.isInteger(alternative) || alternative < 0 || alternative >= trial.alternatives.length) return session;
  const bits = [...(block.open ?? "0".repeat(trial.alternatives.length))];
  const selecting = bits[alternative] !== "1";
  if (selecting && selectionCount(bits.join("")) >= correctCount(content)) return session;
  bits[alternative] = selecting ? "1" : "0";
  const open = bits.includes("1") ? bits.join("") : null;
  const updated = withRunning(session, { ...block, open });
  if (data.model.selectRule === "auto" && open !== null && selectionCount(open) === correctCount(content)) {
    return confirmTrial(updated, data, content, elapsedMs);
  }
  return updated;
}

function bump(session: MrotSession, field: "hidden" | "clock"): MrotSession {
  const block = runningBlock(session);
  if (block === null || block[field] >= MAX_EVENT_COUNT) return session;
  return withRunning(session, { ...block, [field]: block[field] + 1 });
}

/** Counts a hidden tab or a reload during the running block. */
export function markHidden(session: MrotSession): MrotSession {
  return bump(session, "hidden");
}

/** Counts a clock anomaly during the running block. */
export function markClock(session: MrotSession): MrotSession {
  return bump(session, "clock");
}

// ---------------------------------------------------------------- clock

/** What a page notes when it first sees a running block: the wall and monotonic times then, and the elapsed time it took then. */
export interface PageClock {
  readonly wall0: number;
  readonly mono0: number;
  readonly elapsed0: number;
}

/**
 * The page's first sight of a running block. Elapsed is the wall clock since
 * `startedAt`, capped at the limit, and never less than the block's last
 * recorded action (`lastAtMs`): a wall clock earlier than `startedAt` (a
 * device clock set back) gives an anomaly and that floor, so a reload cannot
 * give the time back.
 */
export function seeBlock(
  block: Pick<MrotBlockRecord, "startedAt" | "trials">,
  limitMs: number,
  wall: number,
  mono: number,
): { clock: PageClock; anomaly: boolean } {
  const anomaly = wall < block.startedAt;
  const floor = lastAt(block);
  const elapsed0 = anomaly ? floor : Math.max(floor, Math.min(limitMs, wall - block.startedAt));
  return { clock: { wall0: wall, mono0: mono, elapsed0 }, anomaly };
}

/**
 * The elapsed time of a running block: the larger of the wall clock since
 * `startedAt` (0 when it reads earlier) and the monotonic time since the page
 * first saw the block added to the elapsed time then. So the block ends at
 * whichever comes first: the wall clock reaching the deadline, or the page's
 * monotonic clock using up the time that was left when it first saw the
 * block. An anomaly is a wall clock earlier than `startedAt`, or the two
 * clocks disagreeing since the first sight by more than `toleranceMs`.
 */
export function blockElapsed(
  block: Pick<MrotBlockRecord, "startedAt">,
  clock: PageClock,
  wall: number,
  mono: number,
  toleranceMs: number,
): { elapsedMs: number; anomaly: boolean } {
  const before = wall < block.startedAt;
  const wallElapsed = before ? 0 : wall - block.startedAt;
  const monoSince = mono - clock.mono0;
  const monoElapsed = clock.elapsed0 + monoSince;
  const drift = Math.abs(wall - clock.wall0 - monoSince);
  return { elapsedMs: Math.max(wallElapsed, monoElapsed), anomaly: before || drift > toleranceMs };
}

// ---------------------------------------------------------------- check

const isInt = (x: number, min: number, max: number) => Number.isInteger(x) && x >= min && x <= max;
const isBits = (bits: string, width: number, cap: number) => bits.length === width && /^[01]*$/.test(bits) && selectionCount(bits) <= cap;

/** True when a stored block is consistent with its content, the limit and the previous block. */
function blockOk(block: MrotBlockRecord, position: number, content: BlockContent, previous: MrotBlockRecord | undefined, data: ContentPart): boolean {
  const limit = blockLimitMs(data.model);
  const width = content.alternatives;
  const cap = correctCount(content);
  if (block.index !== position || block.id !== content.id) return false;
  // `startedAt` is not compared with the save time: the device clock may be set back during a sitting, and `startBlock` may start a block at the previous block's last action, ahead of the clock.
  if (!Number.isSafeInteger(block.startedAt) || block.deadlineAt !== block.startedAt + limit) return false;
  if (previous && block.startedAt < previous.startedAt + lastAt(previous)) return false;
  if (!isInt(block.hidden, 0, MAX_EVENT_COUNT) || !isInt(block.clock, 0, MAX_EVENT_COUNT)) return false;
  if (block.trials.length > content.trials.length) return false;
  let last = 0;
  for (const trial of block.trials) {
    if (!isBits(trial.selected, width, cap)) return false;
    if (!isInt(trial.atMs, last, limit - 1)) return false;
    last = trial.atMs;
    // Under `auto` a trial is recorded only when its selections reach the required count.
    if (data.model.selectRule === "auto" && selectionCount(trial.selected) !== cap) return false;
  }
  if (block.open !== null) {
    if (block.trials.length >= content.trials.length || !isBits(block.open, width, cap) || !block.open.includes("1")) return false;
  }
  return true;
}

/**
 * True when a stored session is consistent with the data: the form; each
 * started block at its position with the seed's condition, a whole-number
 * `startedAt` not before the previous
 * block's last action, `deadlineAt` exactly `startedAt` + the limit, the
 * event counts in range, at most the block's trials, each selection of the
 * block's width with at most as many selections as correct alternatives, and
 * each `atMs` a whole number, not decreasing, below the limit; and the
 * position (finished exactly with four blocks and nothing current; a ready
 * block not yet started, a running block started). The content is rebuilt
 * from the seed with the loaded files, so a session of another data version
 * never reaches this check.
 */
export function checkMrotSession(session: MrotSession, data: ContentPart): boolean {
  if (session.form !== "standard" && session.form !== "short") return false;
  const count = formBlockIds(session.form).length;
  if (session.blocks.length > count) return false;
  for (const [i, block] of session.blocks.entries()) {
    if (!blockOk(block, i, blockContent(data, session.seed, i, session.form), session.blocks[i - 1], data)) return false;
  }
  const c = session.current;
  if (session.status === "finished") return c === null && session.blocks.length === count;
  if (c === null || !isInt(c.block, 0, count - 1)) return false;
  return session.blocks.length === (c.phase === "ready" ? c.block : c.block + 1);
}

// ------------------------------------------------------- head and progress

/** The identity of the history: every started block's times, counts, open selections and recorded trials. */
export function mrotPathKey(session: Pick<MrotSession, "blocks">): string {
  return fnv1a64(JSON.stringify(session.blocks.map((b) => [b.id, b.startedAt, b.deadlineAt, b.hidden, b.clock, b.open, b.trials.map((t) => [t.selected, t.atMs])])));
}

/** `b<block>.<phase>.t<recorded trials of that block>`, or null once finished. */
export function mrotStepId(session: Pick<MrotSession, "current" | "blocks">): string | null {
  const c = session.current;
  return c === null ? null : `b${c.block}.${c.phase}.t${session.blocks[c.block]?.trials.length ?? 0}`;
}

/** The total of recorded trials. */
export function recordedTrials(session: Pick<MrotSession, "blocks">): number {
  return session.blocks.reduce((s, b) => s + b.trials.length, 0);
}

/** The position of a session: (block, phase), or past the end once finished. */
function position(session: MrotSession): [number, number] {
  const c = session.current;
  return c === null ? [Infinity, 0] : [c.block, MROT_PHASES.indexOf(c.phase)];
}

const sameTrial = (a: MrotTrialRecord, b: MrotTrialRecord | undefined) => b !== undefined && a.selected === b.selected && a.atMs === b.atMs;

/**
 * True when `next` keeps every started block's id, `startedAt` and
 * `deadlineAt`, every recorded trial and, once a block has ended, its open
 * selections; does not lower `hidden` or `clock`; and does not go back in
 * (block, phase).
 */
export function mrotKeepsProgress(current: MrotSession, next: MrotSession): boolean {
  if (next.form !== current.form || next.blocks.length < current.blocks.length) return false;
  const [cb, cp] = position(current);
  const [nb, np] = position(next);
  if (nb < cb || (nb === cb && np < cp)) return false;
  return current.blocks.every((b, i) => {
    const n = next.blocks[i];
    if (!n || n.id !== b.id || n.startedAt !== b.startedAt || n.deadlineAt !== b.deadlineAt) return false;
    if (n.hidden < b.hidden || n.clock < b.clock) return false;
    if (n.trials.length < b.trials.length || !b.trials.every((t, j) => sameTrial(t, n.trials[j]))) return false;
    const ended = i < cb;
    return !ended || n.open === b.open;
  });
}

// ---------------------------------------------------------------- result

/** The score of a block: its recorded trials, and the trial open at the deadline on its selections. Unreached trials add 0. */
export function blockScore(block: Pick<MrotBlockRecord, "trials" | "open">, content: BlockContent): number {
  let score = 0;
  block.trials.forEach((t, i) => {
    const trial = content.trials[i];
    if (trial) score += trialScore(trial, t.selected);
  });
  const open = content.trials[block.trials.length];
  if (block.open !== null && open) score += trialScore(open, block.open);
  return score;
}

/** Number of successive recorded trials of a block closer than `minStepMs`. */
export function quickSteps(blocks: readonly Pick<MrotBlockRecord, "trials">[], minStepMs: number): number {
  let n = 0;
  for (const b of blocks) {
    for (let i = 1; i < b.trials.length; i++) {
      if ((b.trials[i] as MrotTrialRecord).atMs - (b.trials[i - 1] as MrotTrialRecord).atMs < minStepMs) n++;
    }
  }
  return n;
}

export interface MrotResult {
  /** The block scores by block id (0 for a block not started). */
  /** The raw score of each block the form takes. */
  readonly scores: Readonly<Partial<Record<BlockId, number>>>;
  /** The EAP before correction. */
  readonly eap: number;
  /** The EAP mapped through the exact table; null unless the sitting is finished. */
  readonly corrected: CorrectedEstimate | null;
  readonly accuracy: AccuracyFlag;
  readonly interrupted: InterruptedFlag;
  readonly retake: boolean;
  /** Trials recorded or open at a deadline, of all trials of the form. */
  readonly reached: { readonly trials: number; readonly total: number };
}

const engines = new WeakMap<object, Map<MrotForm, TotalsEap>>();

/** The posterior engine over the blocks `form` takes. */
function engineFor(data: Pick<MrotData, "items" | "model">, form: MrotForm): TotalsEap {
  let byForm = engines.get(data.items);
  if (!byForm) {
    byForm = new Map();
    engines.set(data.items, byForm);
  }
  let engine = byForm.get(form);
  if (!engine) {
    engine = makeBlockEap(formBlocks(data.items, form), data.model.quadrature);
    byForm.set(form, engine);
  }
  return engine;
}

/** Recomputes the result from the stored blocks. Never throws for a checked session. */
export function computeMrotResult(session: MrotSession, data: MrotData): MrotResult {
  const scores: Partial<Record<BlockId, number>> = Object.fromEntries(formBlockIds(session.form).map((id) => [id, 0]));
  let correct = 0;
  let selections = 0;
  let reached = 0;
  session.blocks.forEach((block, i) => {
    const content = blockContent(data, session.seed, i, session.form);
    scores[content.id] = blockScore(block, content);
    const all = [...block.trials.map((t) => t.selected), ...(block.open !== null ? [block.open] : [])];
    all.forEach((bits, j) => {
      const trial = content.trials[j];
      if (!trial) return;
      selections += selectionCount(bits);
      correct += [...bits].filter((b, k) => b === "1" && trial.alternatives[k]?.mirrored === false).length;
    });
    reached += all.length;
  });
  const eap = eapFromBlockScores(engineFor(data, session.form), formBlocks(data.items, session.form), scores);
  const finished = session.status === "finished" && Number.isFinite(eap);
  return {
    scores,
    eap,
    corrected: finished ? correctEstimate(eap, data.correction.forms[session.form], data.correction.theta) : null,
    accuracy: accuracyFlag(correct, selections, data.model.conditions.attemptedAccuracy.min),
    interrupted: interruptedFlag(
      session.blocks.reduce((s, b) => s + b.hidden, 0),
      session.blocks.reduce((s, b) => s + b.clock, 0),
      quickSteps(session.blocks, data.model.minStepMs),
    ),
    retake: session.retake,
    reached: { trials: reached, total: formLength(data.items, session.form) },
  };
}
