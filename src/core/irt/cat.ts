import { information, probability } from "./model.ts";
import { makeGrid } from "./eap.ts";
import { rngFor } from "./rng.ts";
import type { ItemParams, QuadratureConfig } from "./types.ts";

/**
 * Adaptive item selection (fixed-length CAT). The browser engine, the
 * correction-table generator and the validation all call this module; none of
 * them re-implements a step.
 *
 * The rule, at step n (n responses so far):
 * 1. θ̂ₙ is the posterior mean on the quadrature grid (N(0, 1) prior, the
 *    responses applied in administration order, a timeout as incorrect).
 * 2. l = round((θ̂ₙ − min) / INFO_STEP), clamped to the information table.
 * 3. Each unused structure offers its item with the larger table value at l
 *    (on a tie, the smaller id).
 * 4. The candidates are ranked by table value, descending, ties by id
 *    ascending, and the first k′ = min(topK, candidates) are kept.
 * 5. The item at index floor(rngFor(seed, "cat:" + n)() · k′) is given.
 * The path is a pure function of the seed and the ordered responses.
 */

/** Version of the rule above. Change it whenever any step changes. */
export const CAT_RULE_VERSION = "cat-1";

/** Spacing of the θ nodes of the information table. */
export const INFO_STEP = 0.01;

/** The item fields the rule reads. */
export interface CatItem extends ItemParams {
  source: { template: number };
}

/** Constants of one version: how many items it gives and the randomesque width. */
export interface CatSettings {
  /** Number of items in the version. */
  length: number;
  /** Number of top-ranked candidates the draw chooses among. */
  topK: number;
}

/** The bank prepared for selection. Item indices follow id order. */
export interface CatBank {
  /** Item ids in code-unit order; item index j is the position here. */
  readonly ids: readonly string[];
  readonly indexOf: ReadonlyMap<string, number>;
  /** Structure index of item j. */
  readonly structureOf: Int32Array;
  readonly structureCount: number;
  /** Items of structure s are `structureItems[structureStart[s] .. structureStart[s + 1])`, ascending. */
  readonly structureItems: Int32Array;
  readonly structureStart: Int32Array;
  /** Quadrature nodes and the unnormalised N(0, 1) prior exp(−θ²/2) on them. */
  readonly grid: Float64Array;
  readonly prior: Float64Array;
  /** P and Q = 1 − P of item j at grid node g, at j·G + g. */
  readonly p: Float64Array;
  readonly q: Float64Array;
  /** First θ of the information table, and its number of nodes. */
  readonly infoMin: number;
  readonly infoNodes: number;
  /** `information(infoMin + l·INFO_STEP)` of item j, at l·J + j. */
  readonly info: Float64Array;
}

function byId(x: { id: string }, y: { id: string }): number {
  return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
}

/** Prepares `items` for selection on the grid of `quadrature`. */
export function makeCatBank(items: readonly CatItem[], quadrature: QuadratureConfig["quadrature"]): CatBank {
  const sorted = [...items].sort(byId);
  const count = sorted.length;
  const ids = sorted.map((item) => item.id);
  const indexOf = new Map(ids.map((id, j) => [id, j]));
  if (indexOf.size !== count) throw new Error("item ids must be unique");

  const structureIndex = new Map<number, number>();
  const structureOf = new Int32Array(count);
  const members: number[][] = [];
  sorted.forEach((item, j) => {
    let s = structureIndex.get(item.source.template);
    if (s === undefined) {
      s = members.length;
      structureIndex.set(item.source.template, s);
      members.push([]);
    }
    structureOf[j] = s;
    members[s]?.push(j);
  });
  const structureStart = new Int32Array(members.length + 1);
  members.forEach((list, s) => {
    structureStart[s + 1] = (structureStart[s] ?? 0) + list.length;
  });
  const structureItems = Int32Array.from(members.flat());

  const grid = Float64Array.from(makeGrid(quadrature));
  const g = grid.length;
  const prior = grid.map((theta) => Math.exp(-0.5 * theta * theta));
  const p = new Float64Array(count * g);
  const q = new Float64Array(count * g);
  sorted.forEach((item, j) => {
    grid.forEach((theta, k) => {
      const value = probability(theta, item.a, item.b, item.c);
      p[j * g + k] = value;
      q[j * g + k] = 1 - value;
    });
  });

  const infoMin = quadrature.min;
  const infoNodes = Math.round((quadrature.max - quadrature.min) / INFO_STEP) + 1;
  const info = new Float64Array(infoNodes * count);
  for (let l = 0; l < infoNodes; l++) {
    const theta = infoMin + l * INFO_STEP;
    sorted.forEach((item, j) => {
      info[l * count + j] = information(theta, item.a, item.b, item.c);
    });
  }

  return {
    ids,
    indexOf,
    structureOf,
    structureCount: members.length,
    structureItems,
    structureStart,
    grid,
    prior,
    p,
    q,
    infoMin,
    infoNodes,
    info,
  };
}

/** (θ − min) / INFO_STEP before rounding: where θ falls on the information table. */
export function infoPosition(bank: CatBank, theta: number): number {
  return (theta - bank.infoMin) / INFO_STEP;
}

/** Row of the information table used at `theta`: the rounded position, clamped. */
export function infoIndex(bank: CatBank, theta: number): number {
  const l = Math.round(infoPosition(bank, theta));
  if (!(l > 0)) return 0;
  return l >= bank.infoNodes ? bank.infoNodes - 1 : l;
}

/**
 * A session in progress: the items given, their scored answers, and the
 * posterior weights after every prefix, so it can be cut back to any earlier
 * step and continued (prefix reuse in the table generator).
 */
export interface CatWalk {
  readonly bank: CatBank;
  /** Number of responses applied. */
  n: number;
  /** Item index given at each step. */
  readonly items: Int32Array;
  /** 1 if the answer at that step is scored correct. */
  readonly correct: Uint8Array;
  /** Posterior weights after `i` responses at row i (i·G .. i·G + G). The largest weight of each row is 1. */
  readonly weights: Float64Array;
  /** 1 for each structure already given. */
  readonly used: Uint8Array;
  /** Scratch for the ranked candidates; selection allocates no arrays. */
  readonly topItems: Int32Array;
  readonly topValues: Float64Array;
}

/** An empty walk on `bank`; it holds at most one item per structure. */
export function createCatWalk(bank: CatBank): CatWalk {
  const s = bank.structureCount;
  const g = bank.grid.length;
  const weights = new Float64Array((s + 1) * g);
  weights.set(bank.prior);
  return {
    bank,
    n: 0,
    items: new Int32Array(s),
    correct: new Uint8Array(s),
    weights,
    used: new Uint8Array(s),
    topItems: new Int32Array(s),
    topValues: new Float64Array(s),
  };
}

/** Cuts the walk back to its first `n` responses. */
export function truncateCatWalk(walk: CatWalk, n: number): void {
  if (!Number.isInteger(n) || n < 0 || n > walk.n) throw new RangeError(`cannot cut a walk of ${walk.n} back to ${n}`);
  for (let i = n; i < walk.n; i++) {
    walk.used[walk.bank.structureOf[walk.items[i] ?? 0] ?? 0] = 0;
  }
  walk.n = n;
}

/** Applies the answer to item `item` as the next response. */
export function applyCatResponse(walk: CatWalk, item: number, correct: boolean): void {
  const { bank } = walk;
  const s = bank.structureOf[item];
  if (!Number.isInteger(item) || item < 0 || item >= bank.ids.length || s === undefined) {
    throw new RangeError(`unknown item index ${item}`);
  }
  if (walk.used[s]) throw new Error(`structure of ${bank.ids[item]} was already given`);
  const g = bank.grid.length;
  const table = correct ? bank.p : bank.q;
  const from = walk.n * g;
  const to = from + g;
  const off = item * g;
  const w = walk.weights;
  let peak = 0;
  for (let k = 0; k < g; k++) {
    const x = (w[from + k] ?? 0) * (table[off + k] ?? 0);
    w[to + k] = x;
    if (x > peak) peak = x;
  }
  if (!(peak > 0 && Number.isFinite(peak))) throw new Error("the posterior vanished");
  const inv = 1 / peak;
  for (let k = 0; k < g; k++) w[to + k] = (w[to + k] ?? 0) * inv;
  walk.items[walk.n] = item;
  walk.correct[walk.n] = correct ? 1 : 0;
  walk.used[s] = 1;
  walk.n += 1;
}

/** θ̂ after the walk's responses: Σ w·θ / Σ w on the grid. */
export function catEstimate(walk: CatWalk): number {
  const { grid } = walk.bank;
  const g = grid.length;
  const from = walk.n * g;
  let total = 0;
  let sum = 0;
  for (let k = 0; k < g; k++) {
    const w = walk.weights[from + k] ?? 0;
    total += w;
    sum += w * (grid[k] ?? 0);
  }
  return sum / total;
}

/** True if (value x, item i) ranks before (value y, item j). */
function ranksBefore(x: number, i: number, y: number, j: number): boolean {
  return x > y || (x === y && i < j);
}

/**
 * Fills `walk.topItems` / `walk.topValues` with the first `limit` ranked
 * candidates at table row `l` and returns how many were filled.
 */
function rankTop(walk: CatWalk, l: number, limit: number): number {
  const { bank, used, topItems, topValues } = walk;
  const j = bank.ids.length;
  const row = l * j;
  let filled = 0;
  for (let s = 0; s < bank.structureCount; s++) {
    if (used[s]) continue;
    const start = bank.structureStart[s] ?? 0;
    const end = bank.structureStart[s + 1] ?? 0;
    let item = -1;
    let value = -Infinity;
    for (let m = start; m < end; m++) {
      const candidate = bank.structureItems[m] ?? 0;
      const v = bank.info[row + candidate] ?? NaN;
      if (item < 0 || ranksBefore(v, candidate, value, item)) {
        item = candidate;
        value = v;
      }
    }
    if (item < 0) continue;
    // Insertion into the kept list, which stays ranked.
    let at = filled < limit ? filled : limit;
    while (at > 0 && ranksBefore(value, item, topValues[at - 1] ?? NaN, topItems[at - 1] ?? 0)) at--;
    if (at >= limit) continue;
    const last = filled < limit ? filled : limit - 1;
    for (let m = last; m > at; m--) {
      topItems[m] = topItems[m - 1] ?? 0;
      topValues[m] = topValues[m - 1] ?? 0;
    }
    topItems[at] = item;
    topValues[at] = value;
    if (filled < limit) filled++;
  }
  return filled;
}

function checkTopK(topK: number): void {
  if (!Number.isInteger(topK) || topK < 1) throw new RangeError(`topK must be a positive integer, got ${topK}`);
}

/**
 * The item index the rule gives after the walk's responses, drawn with the
 * session `seed`; -1 when every structure has been given.
 */
export function selectCatItem(walk: CatWalk, seed: number, topK: number): number {
  checkTopK(topK);
  const l = infoIndex(walk.bank, catEstimate(walk));
  const kept = rankTop(walk, l, Math.min(topK, walk.bank.structureCount));
  if (kept === 0) return -1;
  const draw = rngFor(seed, `cat:${walk.n}`)();
  return walk.topItems[Math.floor(draw * kept)] ?? -1;
}

/** One unused structure as the rule sees it at a step. */
export interface CatCandidate {
  /** The structure's offered item and its table value. */
  item: number;
  value: number;
  /** Table values of all the structure's items, ascending item index. */
  versions: number[];
}

/**
 * All candidates at the walk's current step, ranked as the rule ranks them,
 * with the table row used. For tests and diagnostics; it allocates.
 */
export function rankCatCandidates(walk: CatWalk): { l: number; candidates: CatCandidate[] } {
  const { bank } = walk;
  const l = infoIndex(bank, catEstimate(walk));
  const kept = rankTop(walk, l, bank.structureCount);
  const row = l * bank.ids.length;
  const candidates: CatCandidate[] = [];
  for (let i = 0; i < kept; i++) {
    const item = walk.topItems[i] ?? 0;
    const s = bank.structureOf[item] ?? 0;
    const versions: number[] = [];
    for (let m = bank.structureStart[s] ?? 0; m < (bank.structureStart[s + 1] ?? 0); m++) {
      versions.push(bank.info[row + (bank.structureItems[m] ?? 0)] ?? NaN);
    }
    candidates.push({ item, value: walk.topValues[i] ?? NaN, versions });
  }
  return { l, candidates };
}

/** A stored response as the rule reads it; a timeout is scored incorrect. */
export interface CatResponse {
  itemId: string;
  correct: boolean;
  timedOut?: boolean;
}

/** Result of replaying stored responses through the rule. */
export interface CatReplay {
  /** The rule's choice before each response, in order (compare with the response's item). */
  selected: string[];
  /** The next item, or null when the version's length is reached. */
  next: string | null;
}

/**
 * Replays `responses` in order and records the rule's choice at each step.
 * Throws on an unknown item, a structure given twice, more responses than
 * the version's length, or a selection with no candidate left.
 */
export function replayCat(
  bank: CatBank,
  settings: CatSettings,
  seed: number,
  responses: readonly CatResponse[],
): CatReplay {
  checkTopK(settings.topK);
  const { length, topK } = settings;
  if (!Number.isInteger(length) || length < 1 || length > bank.structureCount) {
    throw new RangeError(`length must be 1 to ${bank.structureCount}, got ${length}`);
  }
  if (responses.length > length) throw new RangeError(`${responses.length} responses exceed the length ${length}`);
  const walk = createCatWalk(bank);
  const pick = (): string => {
    const item = selectCatItem(walk, seed, topK);
    const id = bank.ids[item];
    if (id === undefined) throw new Error("no candidate left");
    return id;
  };
  const selected: string[] = [];
  for (const response of responses) {
    selected.push(pick());
    const item = bank.indexOf.get(response.itemId);
    if (item === undefined) throw new Error(`unknown item ${response.itemId}`);
    applyCatResponse(walk, item, response.correct && response.timedOut !== true);
  }
  return { selected, next: responses.length < length ? pick() : null };
}

/** The item the rule gives after `responses`, or null at the end of the version. */
export function nextCatItemId(
  bank: CatBank,
  settings: CatSettings,
  seed: number,
  responses: readonly CatResponse[],
): string | null {
  return replayCat(bank, settings, seed, responses).next;
}
