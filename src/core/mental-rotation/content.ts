import { rngFor, shuffled } from "../irt/rng.ts";
import type { Rng } from "../irt/types.ts";
import { formBlockIds, MROT_SITTING_FIGURES, type MrotData, type MrotForm, type MrotModel } from "./schemas.ts";
import { BLOCK_IDS, type BlockId } from "./totals.ts";

/**
 * What the mental rotation task shows (#13): the block order, and per trial
 * the figure, the target's angle and the alternatives. Everything comes from
 * the session's seed and the loaded model, so a reload rebuilds it and there
 * is no content bank. The draws follow the recorded schemes of
 * `model.v1.json` (pooled cells are never drawn):
 *
 * - the sitting's 12 figures: the first 12 of a shuffle of the figure file
 *   (`rngFor(seed, "figures")`), the same for every block, both forms and the
 *   practice, so that a sitting uses as many figures as the figure margin
 *   assumes and another sitting sees others;
 * - the block order from `orderScheme.orders`, by count (`rngFor(seed, "order")`);
 * - block `i` from `rngFor(seed, "block:" + i)`: the figures by
 *   `figureScheme` (`each-twice`: the 12 figures twice each, shuffled;
 *   `distinct`: the first trials of a shuffle of the 12), then trial by
 *   trial the target's angle and the alternatives;
 * - the target's angle: a set from `targetAngleSets` by count, then for each
 *   trial an angle of the set drawn uniformly among those this figure has not
 *   had yet in the block (so a figure shown twice is shown at two angles);
 * - mixed alternatives: one rotated and one mirrored with 2 alternatives,
 *   four of each with 8; each kind's angle differences from the target come
 *   from that kind's `alternativeAngles` entries, by count, without
 *   repeating a difference within a trial; the alternatives are then shuffled;
 * - paired alternatives: with 2 alternatives one pair from `pairs`, by count;
 *   with 8 a set of left angles from `pairSets`, by count, and for each left
 *   angle the order of the pair (rotated left or right) from the `pairs`
 *   entries with that left angle, by count, leaving out an entry that would
 *   show a picture (angle and mirroring) an earlier pair of the trial shows
 *   (so two pairs with the same left angle take the two orders); the pairs
 *   are then shuffled as pairs.
 *
 * A change here changes what people see and must bump the task's
 * `DATA_VERSION` (tools/mental-rotation/generate.ts), so saved sessions are
 * discarded; `content.test.ts` pins the outputs.
 */

/** One alternative: its angle about the vertical axis, and whether it shows the mirror image (a mirrored alternative is wrong). */
interface Alternative {
  readonly angle: number;
  readonly mirrored: boolean;
}

export interface TrialContent {
  /** Index into `figures.v1.json`'s figures. */
  readonly figure: number;
  /** The target's angle. */
  readonly target: number;
  readonly alternatives: readonly Alternative[];
}

export interface BlockContent {
  readonly id: BlockId;
  readonly alternatives: 2 | 8;
  readonly type: "mixed" | "paired";
  readonly trials: readonly TrialContent[];
}

type ContentData = Pick<MrotData, "items" | "figures"> & { readonly model: Pick<MrotModel, "orderScheme" | "angleScheme" | "figureScheme"> };
type Frequencies = readonly { readonly key: string; readonly count: number }[];

/** An integer in 0..n − 1. */
function pick(rng: Rng, n: number): number {
  return Math.min(n - 1, Math.floor(rng() * n));
}

/** An index of `counts`, drawn with probability proportional to its count. */
function weighted(rng: Rng, counts: readonly number[]): number {
  const total = counts.reduce((s, c) => s + c, 0);
  if (!(total > 0)) throw new RangeError("nothing to draw from");
  let u = rng() * total;
  for (let i = 0; i < counts.length; i++) {
    u -= counts[i] as number;
    if (u < 0) return i;
  }
  return counts.length - 1;
}

/** `count` distinct entries of `list`, drawn one after another by count. */
function weightedDistinct<T extends { readonly count: number }>(rng: Rng, list: readonly T[], count: number): T[] {
  const left = [...list];
  if (left.length < count) throw new RangeError(`only ${left.length} entries to draw ${count} from`);
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    const at = weighted(rng, left.map((x) => x.count));
    out.push(left[at] as T);
    left.splice(at, 1);
  }
  return out;
}

/** The block order of a sitting of `form` with this seed: the seed's order of every block, kept to the form's blocks. */
export function blockOrder(data: Pick<ContentData, "model">, seed: number, form: MrotForm = "standard"): BlockId[] {
  const orders = data.model.orderScheme.orders;
  const at = weighted(rngFor(seed, "order"), orders.map((o) => o.count));
  const ids = formBlockIds(form);
  return (orders[at] as (typeof orders)[number]).order.filter((id) => ids.includes(id));
}

/** The sitting's figures, as indexes into the figure file: `MROT_SITTING_FIGURES` drawn without repeats from all of them. */
export function sittingFigures(data: Pick<ContentData, "figures">, seed: number): number[] {
  const count = data.figures.figures.length;
  if (count < MROT_SITTING_FIGURES) throw new RangeError(`only ${count} figures; a sitting needs ${MROT_SITTING_FIGURES}`);
  return shuffled(
    Array.from({ length: count }, (_, i) => i),
    rngFor(seed, "figures"),
  ).slice(0, MROT_SITTING_FIGURES);
}

/** The block of the items file with this id. */
function blockSpec(data: Pick<ContentData, "items">, id: BlockId): ContentData["items"]["blocks"][number] {
  const block = data.items.blocks.find((b) => b.id === id);
  if (!block) throw new RangeError(`no block ${id}`);
  return block;
}

/** The number of correct alternatives of a trial of this block: its credit per trial. */
export function correctCount(block: { readonly alternatives: number }): number {
  return block.alternatives / 2;
}

const mod = (a: number) => ((a % 360) + 360) % 360;

/** The angle difference of a key "rotated:45" / "mirrored:45", or null for another kind. */
function differenceOf(key: string, kind: "rotated" | "mirrored"): number | null {
  const [k, d] = key.split(":");
  return k === kind && d !== undefined ? Number(d) : null;
}

function mixedAlternatives(rng: Rng, scheme: MrotModel["angleScheme"][BlockId], target: number, n: 2 | 8): Alternative[] {
  const each = n / 2;
  const out: Alternative[] = [];
  for (const kind of ["rotated", "mirrored"] as const) {
    const entries = scheme.alternativeAngles
      .map((e) => ({ difference: differenceOf(e.key, kind), count: e.count }))
      .filter((e): e is { difference: number; count: number } => e.difference !== null);
    for (const e of weightedDistinct(rng, entries, each)) out.push({ angle: mod(target + e.difference), mirrored: kind === "mirrored" });
  }
  return shuffled(out, rng);
}

/** A pair key "90/270:01": the left and right angles, and which of the two is rotated (1) and which mirrored (0). */
function parsePair(key: string): [Alternative, Alternative] {
  const [angles, bits] = key.split(":") as [string, string];
  const [left, right] = angles.split("/").map(Number) as [number, number];
  return [
    { angle: left, mirrored: bits[0] !== "1" },
    { angle: right, mirrored: bits[1] !== "1" },
  ];
}

function pairedAlternatives(rng: Rng, scheme: MrotModel["angleScheme"][BlockId], n: 2 | 8): Alternative[] {
  const pairs: Frequencies = scheme.pairs ?? [];
  if (n === 2) return parsePair((pairs[weighted(rng, pairs.map((p) => p.count))] as Frequencies[number]).key);
  const sets: Frequencies = scheme.pairSets ?? [];
  const lefts = (sets[weighted(rng, sets.map((s) => s.count))] as Frequencies[number]).key.split(",").map(Number);
  const shown = new Set<string>();
  const picture = (a: Alternative) => `${a.angle}:${a.mirrored}`;
  const chosen: [Alternative, Alternative][] = [];
  for (const left of lefts) {
    const candidates = pairs.filter((p) => Number(p.key.split("/")[0]) === left && !parsePair(p.key).some((a) => shown.has(picture(a))));
    if (candidates.length === 0) throw new RangeError(`no pair with left angle ${left} keeps the pictures distinct`);
    const pair = parsePair((candidates[weighted(rng, candidates.map((p) => p.count))] as Frequencies[number]).key);
    for (const a of pair) shown.add(picture(a));
    chosen.push(pair);
  }
  return shuffled(chosen, rng).flat();
}

/** One trial of block `id` showing figure `figure`, with the target's angle drawn from `targetAngles` minus `usedAngles`. */
function drawTrial(rng: Rng, data: ContentData, id: BlockId, figure: number, targetAngles: readonly number[], usedAngles: ReadonlySet<number>): TrialContent {
  const spec = blockSpec(data, id);
  const scheme = data.model.angleScheme[id];
  const free = targetAngles.filter((a) => !usedAngles.has(a));
  const pool = free.length > 0 ? free : targetAngles;
  const target = pool[pick(rng, pool.length)] as number;
  const alternatives = spec.type === "mixed" ? mixedAlternatives(rng, scheme, target, spec.alternatives) : pairedAlternatives(rng, scheme, spec.alternatives);
  return { figure, target, alternatives };
}

function targetSet(rng: Rng, scheme: MrotModel["angleScheme"][BlockId]): number[] {
  const sets = scheme.targetAngleSets;
  return (sets[weighted(rng, sets.map((s) => s.count))] as Frequencies[number]).key.split(",").map(Number);
}

/** The content of block position `position` (0..3, or 0..1 in the short form) of a sitting of `form` with this seed. */
export function blockContent(data: ContentData, seed: number, position: number, form: MrotForm = "standard"): BlockContent {
  const id = blockOrder(data, seed, form)[position];
  if (id === undefined) throw new RangeError(`block ${position} is outside the form`);
  const spec = blockSpec(data, id);
  const rng = rngFor(seed, `block:${position}`);
  const all = sittingFigures(data, seed);
  const scheme = data.model.figureScheme[String(spec.alternatives) as "2" | "8"];
  const figures = scheme === "each-twice" ? shuffled([...all, ...all], rng) : shuffled(all, rng).slice(0, spec.trials);
  if (figures.length !== spec.trials) throw new RangeError(`block ${id}: ${figures.length} figures for ${spec.trials} trials`);
  const angles = targetSet(rng, data.model.angleScheme[id]);
  const used = new Map<number, Set<number>>();
  const trials = figures.map((figure) => {
    const seen = used.get(figure) ?? new Set<number>();
    const trial = drawTrial(rng, data, id, figure, angles, seen);
    seen.add(trial.target);
    used.set(figure, seen);
    return trial;
  });
  return { id, alternatives: spec.alternatives, type: spec.type, trials };
}

/** Every block of a sitting of `form` with this seed, in order. */
export function sittingContent(data: ContentData, seed: number, form: MrotForm = "standard"): BlockContent[] {
  return formBlockIds(form).map((_, position) => blockContent(data, seed, position, form));
}

/** The practice: one trial per block condition, in a shuffled order, each with one of the sitting's figures drawn uniformly. */
export function practiceContent(data: ContentData, seed: number, trials: number): BlockContent[] {
  const order = shuffled(BLOCK_IDS, rngFor(seed, "practice:order"));
  const figures = sittingFigures(data, seed);
  return Array.from({ length: trials }, (_, i) => {
    const id = order[i % order.length] as BlockId;
    const spec = blockSpec(data, id);
    const rng = rngFor(seed, `practice:${i}`);
    const figure = figures[pick(rng, figures.length)] as number;
    const trial = drawTrial(rng, data, id, figure, targetSet(rng, data.model.angleScheme[id]), new Set());
    return { id, alternatives: spec.alternatives, type: spec.type, trials: [trial] };
  });
}

/** The selections of a trial as a bit string: "1" for each selected alternative, in display order. */
export function bitsOf(selected: readonly boolean[]): string {
  return selected.map((s) => (s ? "1" : "0")).join("");
}

/** The selected alternatives of a bit string. */
export function selectedOf(bits: string): boolean[] {
  return [...bits].map((b) => b === "1");
}

/** The number of selected alternatives of a bit string. */
export function selectionCount(bits: string): number {
  let n = 0;
  for (const b of bits) if (b === "1") n++;
  return n;
}

/**
 * The score of a trial (Q7): the number of selected alternatives that are
 * correct, or 0 when more are selected than are correct.
 */
export function trialScore(trial: Pick<TrialContent, "alternatives">, bits: string): number {
  const cap = trial.alternatives.length / 2;
  if (selectionCount(bits) > cap) return 0;
  let score = 0;
  trial.alternatives.forEach((a, i) => {
    if (bits[i] === "1" && !a.mirrored) score++;
  });
  return score;
}
