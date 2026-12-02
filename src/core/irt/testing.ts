import { applyCatResponse, catEstimate, createCatWalk, infoPosition, rankCatCandidates, selectCatItem, type CatBank, type CatItem } from "./cat.ts";
import { rngFor } from "./rng.ts";

/**
 * Helpers for tests of the adaptive rule on the shipped bank: the pinned
 * paths (also replayed in the real browser) and the near-tie margin scan.
 */

/** Session seeds of the pinned paths: the ends and 1. */
export const PIN_SEEDS = [0, 1, 4294967295] as const;
/** Answer patterns of the pinned paths, by step number. */
export const PIN_PATTERNS = ["all-correct", "all-incorrect", "alternating"] as const;
export type PinPattern = (typeof PIN_PATTERNS)[number];

/** The scored answer at step `n` under `pattern`. */
export function pinAnswer(pattern: PinPattern, n: number): boolean {
  if (pattern === "all-correct") return true;
  if (pattern === "all-incorrect") return false;
  return n % 2 === 0;
}

/** Item ids of a whole walk with `seed`, answering step n with `answer(n, item index)`. */
export function walkPath(
  bank: CatBank,
  seed: number,
  topK: number,
  length: number,
  answer: (n: number, item: number) => boolean,
): string[] {
  const walk = createCatWalk(bank);
  const ids: string[] = [];
  while (walk.n < length) {
    const j = selectCatItem(walk, seed, topK);
    const id = bank.ids[j];
    if (id === undefined) throw new Error("no candidate left");
    ids.push(id);
    applyCatResponse(walk, j, answer(walk.n, j));
  }
  return ids;
}

/** The data version of the bank the pinned paths were taken on. */
export const PINNED_DATA_VERSION = "2026.12.01-4";
/** `correctionInputsHash` of that bank and `model.v1.json` (rule cat-1). */
export const PINNED_INPUTS_HASH = "a58e068e50238755";

/**
 * The standard-version paths of the shipped bank (`PINNED_DATA_VERSION`,
 * `PINNED_INPUTS_HASH`, rule cat-1) for every pinned seed and pattern, as
 * space-separated ids. If a change to the rule or the bank moves them, bump
 * `CAT_RULE_VERSION` (for a rule change), regenerate the tables with
 * `npm run gen:correction`, and update these pins and the two constants above.
 */
export const PINNED_PATHS: Record<`${(typeof PIN_SEEDS)[number]}:${PinPattern}`, string> = {
  "0:all-correct": [
    "t45-pd t29-pd t24-pd t35-pd t74-pd t44-pd t78-pd t21-md",
    "t59-pd t63-md t75-md t36-md t46-md t76-md t52-md t66-md",
    "t79-md t11-md t80-md t53-md t34-md t26-md t37-md t60-md",
    "t54-md t40-md t14-md t72-md t56-md t18-md t64-md t12-md",
    "t17-md t73-md t42-md t55-md t39-pd t31-md t28-md t47-md",
    "t27-md t23-md t19-md t15-md t13-md t67-md t10-md t58-md",
    "t16-md t30-md t22-md t06-md t69-md t20-pd t50-md t65-md",
    "t77-md t51-md t62-md t70-md t25-md t71-md t49-md t61-md",
  ].join(" "),
  "0:all-incorrect": [
    "t45-pd t30-pd t65-pd t69-pd t49-pd t70-pd t62-pd t16-pd",
    "t25-pd t23-pd t58-pd t71-md t19-pd t51-md t20-md t77-pd",
    "t06-pd t50-pd t61-md t31-pd t28-pd t67-pd t15-pd t55-pd",
    "t22-pd t56-pd t18-pd t39-md t73-pd t13-pd t53-pd t10-pd",
    "t27-pd t60-pd t34-pd t17-pd t14-pd t11-pd t47-pd t40-pd",
    "t46-pd t79-pd t72-pd t29-pd t64-pd t42-md t80-pd t37-pd",
    "t66-pd t36-pd t24-pd t52-pd t12-pd t35-pd t26-pd t54-pd",
    "t75-pd t63-pd t21-pd t78-pd t74-pd t59-pd t44-pd t76-pd",
  ].join(" "),
  "0:alternating": [
    "t45-pd t29-pd t15-pd t66-pd t71-pd t55-pd t58-pd t30-pd",
    "t67-pd t19-pd t50-pd t23-pd t51-pd t69-pd t06-pd t25-pd",
    "t22-pd t77-pd t70-md t20-md t62-md t49-md t10-pd t61-pd",
    "t16-pd t28-pd t31-pd t11-pd t18-pd t27-pd t17-pd t65-pd",
    "t40-pd t13-pd t39-md t64-pd t46-pd t56-pd t60-pd t73-pd",
    "t72-pd t80-pd t34-pd t35-pd t53-pd t24-pd t76-pd t74-pd",
    "t42-pd t79-pd t14-pd t36-pd t47-pd t54-pd t63-pd t21-pd",
    "t75-pd t37-pd t78-pd t26-pd t12-pd t59-pd t44-pd t52-pd",
  ].join(" "),
  "1:all-correct": [
    "t35-pd t24-pd t76-pd t78-pd t66-md t21-md t63-pd t75-md",
    "t44-pd t36-md t52-md t54-md t79-md t59-md t12-md t46-md",
    "t53-md t11-md t14-md t74-md t26-md t47-md t60-md t80-md",
    "t37-md t72-md t17-md t34-md t64-md t73-md t55-md t13-md",
    "t40-md t56-md t42-md t18-md t31-md t29-md t15-md t45-md",
    "t10-md t39-pd t27-md t30-md t16-md t28-md t61-md t23-md",
    "t67-md t06-md t77-md t20-pd t69-md t22-md t58-md t19-md",
    "t50-md t71-md t70-md t25-md t62-md t51-md t65-md t49-md",
  ].join(" "),
  "1:all-incorrect": [
    "t35-pd t55-pd t19-pd t65-pd t23-pd t70-pd t69-pd t22-pd",
    "t49-pd t58-pd t25-pd t51-md t06-pd t62-pd t16-pd t71-md",
    "t67-pd t20-md t31-pd t61-md t10-pd t18-pd t28-pd t15-pd",
    "t50-pd t73-pd t11-pd t77-pd t27-pd t13-pd t30-pd t53-pd",
    "t40-pd t56-pd t60-pd t45-pd t39-md t46-pd t47-pd t72-pd",
    "t29-pd t64-pd t17-pd t42-md t36-pd t34-pd t66-pd t80-pd",
    "t79-pd t76-pd t24-pd t12-pd t75-pd t37-pd t52-pd t14-pd",
    "t26-pd t59-pd t78-pd t74-pd t21-pd t63-pd t54-pd t44-pd",
  ].join(" "),
  "1:alternating": [
    "t35-pd t24-pd t55-pd t17-pd t71-pd t29-pd t58-pd t67-pd",
    "t30-pd t19-pd t69-pd t15-pd t50-pd t45-pd t65-pd t23-pd",
    "t06-pd t77-pd t49-md t25-pd t22-pd t10-pd t70-md t20-md",
    "t16-pd t61-pd t18-pd t51-pd t11-pd t56-pd t40-pd t27-pd",
    "t62-md t31-pd t13-pd t28-pd t73-pd t72-pd t46-pd t60-pd",
    "t34-pd t53-pd t64-pd t79-pd t42-pd t66-pd t52-pd t76-pd",
    "t80-pd t74-pd t14-pd t54-pd t47-pd t75-pd t36-pd t39-md",
    "t63-pd t59-pd t26-pd t12-pd t78-pd t37-pd t21-pd t44-pd",
  ].join(" "),
  "4294967295:all-correct": [
    "t30-pd t24-pd t74-pd t29-md t35-pd t63-pd t66-md t21-md",
    "t78-pd t44-pd t75-md t52-md t54-md t46-md t12-md t76-md",
    "t79-md t80-md t34-md t26-md t37-md t59-md t36-md t60-md",
    "t14-md t11-md t40-md t56-md t31-md t18-md t53-md t17-md",
    "t72-md t73-md t42-md t64-md t39-pd t47-md t13-md t55-md",
    "t28-md t45-md t23-md t67-md t10-md t15-md t19-md t06-md",
    "t27-md t61-md t22-md t58-md t16-md t50-md t69-md t77-md",
    "t71-md t20-pd t70-md t65-md t51-md t25-md t49-md t62-md",
  ].join(" "),
  "4294967295:all-incorrect": [
    "t30-pd t55-pd t19-pd t58-pd t49-pd t22-pd t69-pd t16-pd",
    "t62-pd t70-pd t23-pd t06-pd t71-md t65-pd t10-pd t50-pd",
    "t51-md t67-pd t77-pd t61-md t31-pd t25-pd t40-pd t18-pd",
    "t28-pd t20-md t73-pd t39-md t45-pd t27-pd t15-pd t13-pd",
    "t11-pd t60-pd t34-pd t53-pd t14-pd t56-pd t17-pd t64-pd",
    "t47-pd t80-pd t42-md t36-pd t79-pd t29-pd t72-pd t52-pd",
    "t46-pd t76-pd t24-pd t37-pd t66-pd t26-pd t12-pd t75-pd",
    "t59-pd t35-pd t78-pd t54-pd t63-pd t74-pd t44-pd t21-pd",
  ].join(" "),
  "4294967295:alternating": [
    "t30-pd t24-pd t17-pd t66-pd t71-pd t15-pd t58-pd t29-pd",
    "t55-pd t45-pd t67-pd t50-pd t69-pd t23-pd t51-pd t77-pd",
    "t19-pd t20-pd t06-pd t16-pd t25-pd t65-pd t62-md t10-pd",
    "t49-md t22-pd t61-pd t73-pd t28-pd t11-pd t70-md t56-pd",
    "t18-pd t27-pd t53-pd t40-pd t72-pd t31-pd t13-pd t64-pd",
    "t46-pd t35-pd t80-pd t79-pd t76-pd t34-pd t60-pd t74-pd",
    "t39-md t52-pd t14-pd t36-pd t42-pd t63-pd t47-pd t75-pd",
    "t59-pd t54-pd t26-pd t21-pd t37-pd t12-pd t44-pd t78-pd",
  ].join(" "),
};

/**
 * Smallest relative gap a decision may have. Below it, a last-digit
 * difference in another JavaScript engine could change the choice.
 */
export const MARGIN_EPSILON = 1e-9;

/** The smallest gap of one kind and where it was seen. */
export interface MarginMin {
  value: number;
  seed: number;
  step: number;
}

/** Smallest relative gaps seen over a scan; see `scanMargins`. */
export interface Margins {
  /** Between consecutive ranks among the first k′ + 1 candidates. */
  rank: MarginMin;
  /** Between the two versions of each of those structures. */
  version: MarginMin;
  /** Of (θ̂ − min)/INFO_STEP from a rounding boundary (k + 0.5), relative to max(1, |position|). */
  rounding: MarginMin;
  /** Steps scanned. */
  steps: number;
}

function relativeGap(x: number, y: number): number {
  const scale = Math.max(Math.abs(x), Math.abs(y));
  return scale === 0 ? 0 : Math.abs(x - y) / scale;
}

function sameParameters(x: CatItem | undefined, y: CatItem | undefined): boolean {
  return x !== undefined && y !== undefined && x.a === y.a && x.b === y.b && x.c === y.c;
}

/**
 * Walks each session and, at every step, measures how close the rule came to
 * a different decision: the relative gap between consecutive ranks among the
 * first k′ + 1 candidates (k′ = min(topK, candidates)), the relative gap
 * between the versions of each of those structures, and the distance of the
 * information-table position from a rounding boundary. A gap of exactly 0
 * between items with identical parameters is skipped: those items tie in
 * every engine and the id breaks the tie.
 */
export function scanMargins(
  bank: CatBank,
  items: readonly CatItem[],
  topK: number,
  length: number,
  sessions: Iterable<{ seed: number; answer: (n: number, item: number) => boolean }>,
): Margins {
  const params = new Map(items.map((item) => [item.id, item]));
  const itemOf = (j: number) => params.get(bank.ids[j] ?? "");
  const out: Margins = {
    rank: { value: Infinity, seed: -1, step: -1 },
    version: { value: Infinity, seed: -1, step: -1 },
    rounding: { value: Infinity, seed: -1, step: -1 },
    steps: 0,
  };
  const note = (kind: "rank" | "version" | "rounding", value: number, seed: number, step: number) => {
    if (value < out[kind].value) out[kind] = { value, seed, step };
  };
  for (const { seed, answer } of sessions) {
    const walk = createCatWalk(bank);
    while (walk.n < length) {
      const step = walk.n;
      const position = infoPosition(bank, catEstimate(walk));
      const fraction = position - Math.floor(position);
      note("rounding", Math.abs(fraction - 0.5) / Math.max(1, Math.abs(position)), seed, step);

      const { candidates } = rankCatCandidates(walk);
      const kPrime = Math.min(topK, candidates.length);
      const considered = candidates.slice(0, Math.min(kPrime + 1, candidates.length));
      for (let i = 0; i + 1 < considered.length; i++) {
        const x = considered[i];
        const y = considered[i + 1];
        if (!x || !y) continue;
        const gap = relativeGap(x.value, y.value);
        if (gap === 0 && sameParameters(itemOf(x.item), itemOf(y.item))) continue;
        note("rank", gap, seed, step);
      }
      for (const c of considered) {
        const s = bank.structureOf[c.item] ?? 0;
        const members = Array.from(bank.structureItems.subarray(bank.structureStart[s] ?? 0, bank.structureStart[s + 1] ?? 0));
        for (let i = 0; i + 1 < c.versions.length; i++) {
          const gap = relativeGap(c.versions[i] ?? NaN, c.versions[i + 1] ?? NaN);
          if (gap === 0 && sameParameters(itemOf(members[i] ?? -1), itemOf(members[i + 1] ?? -1))) continue;
          note("version", gap, seed, step);
        }
      }

      const j = selectCatItem(walk, seed, topK);
      applyCatResponse(walk, j, answer(step, j));
      out.steps += 1;
    }
  }
  return out;
}

/**
 * The sessions of the margin scan: `count` seeds drawn from a fixed stream,
 * answered at random with timeouts (a timeout is scored incorrect), plus the
 * nine pinned paths.
 */
export function marginSessions(count: number): { seed: number; answer: (n: number, item: number) => boolean }[] {
  const sessions: { seed: number; answer: (n: number, item: number) => boolean }[] = [];
  for (let i = 0; i < count; i++) {
    const seed = Math.floor(rngFor(44, `margin-seed:${i}`)() * 4294967296);
    const rng = rngFor(seed, "margin-answers");
    const draws: boolean[] = [];
    sessions.push({
      seed,
      answer: (n) => {
        while (draws.length <= n) {
          const correct = rng() < 0.5;
          const timedOut = rng() < 0.1;
          draws.push(correct && !timedOut);
        }
        return draws[n] ?? false;
      },
    });
  }
  for (const seed of PIN_SEEDS) {
    for (const pattern of PIN_PATTERNS) sessions.push({ seed, answer: (n) => pinAnswer(pattern, n) });
  }
  return sessions;
}
