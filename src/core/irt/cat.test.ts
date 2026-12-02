import * as v from "valibot";
import { describe, expect, it } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import modelJson from "../../../public/data/model.v1.json";
import { ItemsFileSchema, ModelSchema } from "../data/schemas.ts";
import {
  CAT_RULE_VERSION,
  INFO_STEP,
  applyCatResponse,
  catEstimate,
  createCatWalk,
  infoIndex,
  makeCatBank,
  nextCatItemId,
  rankCatCandidates,
  replayCat,
  selectCatItem,
  truncateCatWalk,
  type CatItem,
  type CatResponse,
  type CatWalk,
} from "./cat.ts";
import { correctionInputsHash } from "./correction.ts";
import { estimateEap } from "./eap.ts";
import { information, probability } from "./model.ts";
import { rngFor } from "./rng.ts";
import {
  MARGIN_EPSILON,
  PINNED_DATA_VERSION,
  PINNED_INPUTS_HASH,
  PINNED_PATHS,
  PIN_PATTERNS,
  PIN_SEEDS,
  marginSessions,
  pinAnswer,
  scanMargins,
  walkPath,
} from "./testing.ts";

const QUADRATURE = { min: -4, max: 4, points: 81 };
const TOP_K = 5;

/**
 * A fixture bank: 12 structures with two items each (`sNN-md`, `sNN-pd`), with
 * spread difficulties and discriminations. Structures 11 and 12 repeat the
 * parameters of structure 1, and structure 12's two items are identical, so
 * there are ties between structures and within one.
 */
function fixtureItems(): CatItem[] {
  const items: CatItem[] = [];
  const add = (s: number, kind: "md" | "pd", a: number, b: number) => {
    items.push({ id: `s${String(s).padStart(2, "0")}-${kind}`, a, b, c: 0.25, source: { template: 100 + s } });
  };
  for (let s = 1; s <= 10; s++) {
    add(s, "md", 0.8 + 0.07 * s, -2.5 + 0.5 * s);
    add(s, "pd", 1.6 - 0.05 * s, -2.2 + 0.45 * s);
  }
  add(11, "md", 0.87, -2);
  add(11, "pd", 1.55, -1.75);
  add(12, "md", 0.87, -2);
  add(12, "pd", 0.87, -2);
  // Shuffled input order: the bank must not depend on it.
  return [...items].reverse();
}

const ITEMS = fixtureItems();
const BANK = makeCatBank(ITEMS, QUADRATURE);
const STRUCTURES = BANK.structureCount;
const byId = new Map(ITEMS.map((item) => [item.id, item]));

type Answer = (n: number, item: CatItem) => { correct: boolean; timedOut: boolean };

const allCorrect: Answer = () => ({ correct: true, timedOut: false });
const allIncorrect: Answer = () => ({ correct: false, timedOut: false });
const alternating: Answer = (n) => ({ correct: n % 2 === 0, timedOut: false });
/** Answers from a simulee at θ with a few timeouts, deterministic in (seed, n). */
const simulee =
  (theta: number, seed: number): Answer =>
  (n, item) => {
    const rng = rngFor(seed, `answers:${n}`);
    const correct = rng() < probability(theta, item.a, item.b, item.c);
    const timedOut = rng() < 0.1;
    return { correct: correct && !timedOut, timedOut };
  };

interface Step {
  n: number;
  theta: number;
  l: number;
  ranked: ReturnType<typeof rankCatCandidates>["candidates"];
  picked: number;
}

/** Walks `length` steps, recording each step's ranking and pick. */
function walkSession(seed: number, answer: Answer, length = STRUCTURES, topK = TOP_K) {
  const walk = createCatWalk(BANK);
  const steps: Step[] = [];
  const responses: CatResponse[] = [];
  while (walk.n < length) {
    const { l, candidates } = rankCatCandidates(walk);
    const picked = selectCatItem(walk, seed, topK);
    steps.push({ n: walk.n, theta: catEstimate(walk), l, ranked: candidates, picked });
    const id = BANK.ids[picked] as string;
    const result = answer(walk.n, byId.get(id) as CatItem);
    responses.push({ itemId: id, ...result });
    applyCatResponse(walk, picked, result.correct && !result.timedOut);
  }
  return { walk, steps, responses };
}

const SEEDS = [0, 1, 7, 12345, 4294967295];
const PATTERNS: [string, (seed: number) => Answer][] = [
  ["all correct", () => allCorrect],
  ["all incorrect", () => allIncorrect],
  ["alternating", () => alternating],
  ["a simulee at θ = 0.5", (seed) => simulee(0.5, seed)],
  ["a simulee at θ = −1.5", (seed) => simulee(-1.5, seed)],
];

describe("makeCatBank", () => {
  it("orders items by id and groups them by template", () => {
    expect(BANK.ids).toEqual([...BANK.ids].sort());
    expect(BANK.ids[0]).toBe("s01-md");
    expect(STRUCTURES).toBe(12);
    for (let s = 0; s < STRUCTURES; s++) {
      const members = Array.from(BANK.structureItems.subarray(BANK.structureStart[s], BANK.structureStart[s + 1]));
      expect(members).toHaveLength(2);
      const templates = members.map((j) => byId.get(BANK.ids[j] as string)?.source.template);
      expect(new Set(templates).size).toBe(1);
      expect(members.every((j) => BANK.structureOf[j] === s)).toBe(true);
    }
  });

  it("tabulates information every INFO_STEP over the quadrature range", () => {
    expect(INFO_STEP).toBe(0.01);
    expect(BANK.infoNodes).toBe(801);
    const j = BANK.indexOf.get("s04-pd") as number;
    const item = byId.get("s04-pd") as CatItem;
    for (const l of [0, 1, 400, 523, 800]) {
      expect(BANK.info[l * BANK.ids.length + j]).toBe(information(-4 + l * INFO_STEP, item.a, item.b, item.c));
    }
  });

  it("clamps the table row to the range", () => {
    expect(infoIndex(BANK, -9)).toBe(0);
    expect(infoIndex(BANK, 9)).toBe(800);
    expect(infoIndex(BANK, 0)).toBe(400);
    expect(infoIndex(BANK, 0.004)).toBe(400);
    expect(infoIndex(BANK, 0.006)).toBe(401);
  });

  it("maps a non-finite θ to a row inside the table", () => {
    expect(infoIndex(BANK, Number.NaN)).toBe(0);
    expect(infoIndex(BANK, Number.NEGATIVE_INFINITY)).toBe(0);
    expect(infoIndex(BANK, Number.POSITIVE_INFINITY)).toBe(BANK.infoNodes - 1);
  });

  it("has a rule version", () => {
    expect(CAT_RULE_VERSION).toBe("cat-1");
  });
});

describe("selection on a fixture bank", () => {
  it.each(PATTERNS)("gives every structure exactly once with %s, while k′ shrinks to 1", (_, pattern) => {
    for (const seed of SEEDS) {
      const { walk, steps } = walkSession(seed, pattern(seed));
      const structures = steps.map((s) => BANK.structureOf[s.picked]);
      expect(new Set(structures).size).toBe(STRUCTURES);
      expect(steps.map((s) => s.ranked.length)).toEqual(Array.from({ length: STRUCTURES }, (_, n) => STRUCTURES - n));
      expect(selectCatItem(walk, seed, TOP_K)).toBe(-1);
    }
  });

  it.each(PATTERNS)("picks among the first k′ ranked candidates, by the step's own draw, with %s", (_, pattern) => {
    for (const seed of SEEDS) {
      for (const { n, ranked, picked } of walkSession(seed, pattern(seed)).steps) {
        const kept = Math.min(TOP_K, ranked.length);
        const index = ranked.slice(0, kept).findIndex((c) => c.item === picked);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBe(Math.floor(rngFor(seed, `cat:${n}`)() * kept));
      }
    }
  });

  it("ranks candidates by table value, then by id, offering each structure's better item", () => {
    const { steps } = walkSession(3, simulee(0.3, 3));
    for (const { l, ranked } of steps) {
      ranked.forEach((c, i) => {
        expect(c.value).toBe(BANK.info[l * BANK.ids.length + c.item]);
        expect(c.value).toBe(Math.max(...c.versions));
        const s = BANK.structureOf[c.item] as number;
        const first = BANK.structureItems[BANK.structureStart[s] as number] as number;
        // On a tie within the structure, the smaller id is offered.
        if (c.versions[0] === c.versions[1]) expect(c.item).toBe(first);
        const next = ranked[i + 1];
        if (next) expect(c.value > next.value || (c.value === next.value && c.item < next.item)).toBe(true);
      });
    }
  });

  it("salts the draw with the step number only", () => {
    const draws = Array.from({ length: STRUCTURES }, (_, n) => rngFor(99, `cat:${n}`)());
    expect(new Set(draws).size).toBe(STRUCTURES);
    // The same posterior and unused structures at another step number can give another item.
    const at = (n: number) => {
      const walk = createCatWalk(BANK);
      const ranked = rankCatCandidates(walk).candidates;
      return ranked[Math.floor(rngFor(99, `cat:${n}`)() * TOP_K)]?.item;
    };
    const picks = new Set(Array.from({ length: 20 }, (_, n) => at(n)));
    expect(picks.size).toBeGreaterThan(1);
    expect(selectCatItem(createCatWalk(BANK), 99, TOP_K)).toBe(at(0));
  });

  it.each(PATTERNS)("keeps θ̂ equal to estimateEap on every prefix with %s", (_, pattern) => {
    const grid = Array.from(BANK.grid);
    for (const seed of SEEDS) {
      const { steps, responses, walk } = walkSession(seed, pattern(seed));
      const scored = responses.map((r) => {
        const item = byId.get(r.itemId) as CatItem;
        return { itemId: r.itemId, a: item.a, b: item.b, c: item.c, correct: r.correct && r.timedOut !== true };
      });
      steps.forEach(({ n, theta }) => {
        expect(Math.abs(theta - estimateEap(grid, scored.slice(0, n)).theta)).toBeLessThanOrEqual(1e-12);
      });
      expect(Math.abs(catEstimate(walk) - estimateEap(grid, scored).theta)).toBeLessThanOrEqual(1e-12);
    }
  });

  it("scores a timeout as incorrect", () => {
    const first = nextCatItemId(BANK, { length: STRUCTURES, topK: TOP_K }, 5, []) as string;
    const settings = { length: STRUCTURES, topK: TOP_K };
    const timedOut = nextCatItemId(BANK, settings, 5, [{ itemId: first, correct: true, timedOut: true }]);
    const wrong = nextCatItemId(BANK, settings, 5, [{ itemId: first, correct: false }]);
    expect(timedOut).toBe(wrong);
  });

  it("makes the next item depend on the answer", () => {
    const settings = { length: STRUCTURES, topK: 1 };
    const first = nextCatItemId(BANK, settings, 0, []) as string;
    expect(nextCatItemId(BANK, settings, 0, [{ itemId: first, correct: true }])).not.toBe(
      nextCatItemId(BANK, settings, 0, [{ itemId: first, correct: false }]),
    );
  });
});

describe("replay", () => {
  it.each(PATTERNS)("reproduces the walk from the seed and the responses with %s", (_, pattern) => {
    for (const seed of SEEDS) {
      const { steps, responses } = walkSession(seed, pattern(seed));
      const ids = steps.map((s) => BANK.ids[s.picked]);
      const replay = replayCat(BANK, { length: STRUCTURES, topK: TOP_K }, seed, responses);
      expect(replay.selected).toEqual(ids);
      expect(replay.next).toBeNull();
      for (let n = 0; n < STRUCTURES; n++) {
        expect(nextCatItemId(BANK, { length: STRUCTURES, topK: TOP_K }, seed, responses.slice(0, n))).toBe(ids[n]);
      }
    }
  });

  it.each(PATTERNS)("gives a short version that is the prefix of the full one with %s", (_, pattern) => {
    const short = 5;
    for (const seed of SEEDS) {
      const full = walkSession(seed, pattern(seed));
      const part = walkSession(seed, pattern(seed), short);
      expect(part.responses).toEqual(full.responses.slice(0, short));
      expect(nextCatItemId(BANK, { length: short, topK: TOP_K }, seed, part.responses)).toBeNull();
      // Continuing from the short version follows the full path.
      expect(nextCatItemId(BANK, { length: STRUCTURES, topK: TOP_K }, seed, part.responses)).toBe(
        full.responses[short]?.itemId,
      );
    }
  });

  it("cuts a walk back and continues exactly as a fresh walk", () => {
    const seed = 2024;
    const answer = simulee(0, seed);
    const { walk, responses } = walkSession(seed, answer);
    const weights = Float64Array.from(walk.weights);
    for (const cut of [0, 1, 4, 11]) {
      truncateCatWalk(walk, cut);
      while (walk.n < STRUCTURES) {
        const picked = selectCatItem(walk, seed, TOP_K);
        expect(BANK.ids[picked]).toBe(responses[walk.n]?.itemId);
        const r = responses[walk.n] as CatResponse;
        applyCatResponse(walk, picked, r.correct && r.timedOut !== true);
      }
      expect(walk.weights).toEqual(weights);
    }
  });

  it("rejects an unknown item, a repeated structure and too many responses", () => {
    const settings = { length: 3, topK: TOP_K };
    expect(() => replayCat(BANK, settings, 0, [{ itemId: "nope", correct: true }])).toThrow(/unknown item/);
    expect(() =>
      replayCat(BANK, settings, 0, [
        { itemId: "s03-md", correct: true },
        { itemId: "s03-pd", correct: true },
      ]),
    ).toThrow(/already given/);
    const four = ["s01-md", "s02-md", "s03-md", "s04-md"].map((itemId) => ({ itemId, correct: true }));
    expect(() => replayCat(BANK, settings, 0, four)).toThrow(/exceed/);
    expect(() => replayCat(BANK, { length: 13, topK: TOP_K }, 0, [])).toThrow(RangeError);
    expect(() => replayCat(BANK, { length: 3, topK: 0 }, 0, [])).toThrow(RangeError);
  });

  it("refuses a response to an unknown item index or to a structure already given", () => {
    const walk = createCatWalk(BANK);
    for (const index of [-1, BANK.ids.length, 1.5, Number.NaN]) {
      expect(() => applyCatResponse(walk, index, true), String(index)).toThrow(RangeError);
    }
    expect(walk.n).toBe(0);
    const md = BANK.indexOf.get("s01-md") as number;
    const pd = BANK.indexOf.get("s01-pd") as number;
    applyCatResponse(walk, md, true);
    expect(() => applyCatResponse(walk, md, false)).toThrow(/already given/);
    expect(() => applyCatResponse(walk, pd, true)).toThrow(/already given/);
    expect(walk.n).toBe(1);
  });

  it("refuses a response that leaves no posterior weight", () => {
    // P underflows to 0 on the whole grid, so a correct answer has likelihood 0.
    const bank = makeCatBank(
      [
        { id: "x-1", a: 50, b: 100, c: 0, source: { template: 1 } },
        { id: "x-2", a: 1, b: 0, c: 0.25, source: { template: 2 } },
      ],
      QUADRATURE,
    );
    expect(Math.max(...bank.p.subarray(0, bank.grid.length))).toBe(0);
    const walk = createCatWalk(bank);
    expect(() => applyCatResponse(walk, 0, true)).toThrow(/posterior vanished/);
    expect(walk.n).toBe(0);
    expect(walk.used[0]).toBe(0);
    // The incorrect answer to the same item is fine.
    applyCatResponse(walk, 0, false);
    expect(walk.n).toBe(1);
  });

  it("cuts a walk back only to a whole number of responses it holds", () => {
    const { walk } = walkSession(4, simulee(0, 4), 3);
    for (const n of [4, -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => truncateCatWalk(walk, n), String(n)).toThrow(RangeError);
    }
    expect(walk.n).toBe(3);
    truncateCatWalk(walk, 3);
    expect(walk.n).toBe(3);
    truncateCatWalk(walk, 1);
    expect(walk.n).toBe(1);
    expect(Array.from(walk.used).filter((u) => u === 1)).toHaveLength(1);
  });

  it("returns -1 once every structure has been given", () => {
    const { walk } = walkSession(6, allCorrect);
    expect(walk.n).toBe(STRUCTURES);
    expect(selectCatItem(walk, 6, TOP_K)).toBe(-1);
    expect(selectCatItem(walk, 6, 1)).toBe(-1);
    expect(rankCatCandidates(walk).candidates).toEqual([]);
  });

  it("does not depend on the input order of the items", () => {
    const sorted = makeCatBank([...ITEMS].sort((x, y) => (x.id < y.id ? -1 : 1)), QUADRATURE);
    const { responses } = walkSession(8, simulee(1, 8));
    expect(replayCat(sorted, { length: STRUCTURES, topK: TOP_K }, 8, responses).selected).toEqual(
      responses.map((r) => r.itemId),
    );
  });
});

describe("topK = 1", () => {
  function argmax(walk: CatWalk): number {
    const l = infoIndex(BANK, catEstimate(walk));
    let best = -1;
    for (let j = 0; j < BANK.ids.length; j++) {
      if (walk.used[BANK.structureOf[j] as number]) continue;
      const value = BANK.info[l * BANK.ids.length + j] as number;
      if (best < 0 || value > (BANK.info[l * BANK.ids.length + best] as number)) best = j;
    }
    return best;
  }

  it.each(PATTERNS)("gives the item with the largest table value, the smaller id on a tie, with %s", (_, pattern) => {
    for (const seed of SEEDS) {
      const answer = pattern(seed);
      const walk = createCatWalk(BANK);
      while (walk.n < STRUCTURES) {
        const picked = selectCatItem(walk, seed, 1);
        expect(picked).toBe(argmax(walk));
        const result = answer(walk.n, byId.get(BANK.ids[picked] as string) as CatItem);
        applyCatResponse(walk, picked, result.correct && !result.timedOut);
      }
    }
  });

  it("breaks ties between structures and within a structure by id", () => {
    // Structures 1, 11 and 12 share their md parameters; s12's two items are identical.
    const walk = createCatWalk(BANK);
    for (const id of BANK.ids) {
      if (!/^s(01|11|12)-/.test(id)) walk.used[BANK.structureOf[BANK.indexOf.get(id) as number] as number] = 1;
    }
    const { candidates } = rankCatCandidates(walk);
    const ids = candidates.map((c) => BANK.ids[c.item] as string);
    // Within s12 the tie goes to the smaller id.
    expect(ids).toContain("s12-md");
    // s01 and s11 offer items with equal values; s01 ranks first.
    const s01 = candidates.find((c) => BANK.ids[c.item]?.startsWith("s01-"));
    const s11 = candidates.find((c) => BANK.ids[c.item]?.startsWith("s11-"));
    expect(s01?.value).toBe(s11?.value);
    expect(ids.findIndex((id) => id.startsWith("s01-"))).toBeLessThan(ids.findIndex((id) => id.startsWith("s11-")));
    const top = Math.max(...candidates.map((c) => c.value));
    const smallestAtTop = Math.min(...candidates.filter((c) => c.value === top).map((c) => c.item));
    expect(selectCatItem(walk, 0, 1)).toBe(smallestAtTop);
    expect(BANK.ids[smallestAtTop]?.startsWith("s01-")).toBe(true);
  });
});

describe("the shipped bank", () => {
  const shippedItems = v.parse(ItemsFileSchema, itemsJson).items;
  const shippedModel = v.parse(ModelSchema, modelJson);
  const shipped = makeCatBank(shippedItems, shippedModel.quadrature);
  const { topK } = shippedModel.cat;
  const length = shipped.structureCount;

  it("has 64 structures of two items each", () => {
    expect(shipped.ids).toHaveLength(128);
    expect(length).toBe(64);
  });

  it("is the bank the paths were pinned on", () => {
    expect(v.parse(ItemsFileSchema, itemsJson).dataVersion).toBe(PINNED_DATA_VERSION);
    expect(correctionInputsHash(shippedItems, shippedModel)).toBe(PINNED_INPUTS_HASH);
  });

  it.each(PIN_SEEDS.flatMap((seed) => PIN_PATTERNS.map((pattern) => [seed, pattern] as const)))(
    "gives the pinned path for seed %i with %s answers",
    (seed, pattern) => {
      const path = walkPath(shipped, seed, topK, length, (n) => pinAnswer(pattern, n)).join(" ");
      expect(
        path,
        `the path of seed ${seed} (${pattern}) moved: if the rule changed, bump CAT_RULE_VERSION and regenerate with npm run gen:correction, then update PINNED_PATHS in src/core/irt/testing.ts`,
      ).toBe(PINNED_PATHS[`${seed}:${pattern}`]);
    },
  );

  it("draws every one of the top-k first items over many seeds", () => {
    const { candidates } = rankCatCandidates(createCatWalk(shipped));
    const top = candidates.slice(0, topK).map((c) => shipped.ids[c.item]);
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      seen.add(shipped.ids[selectCatItem(createCatWalk(shipped), seed, topK)] ?? "");
    }
    expect([...seen].sort()).toEqual([...top].sort());
  });

  /**
   * Near ties on the first 300 sessions of the scan and the pinned paths. The
   * full 5,000-session scan is in cat.slow.test.ts (`npm run test:slow`).
   */
  it("keeps the decisions of a short scan clear of a near tie by more than a relative 1e-9", () => {
    const SESSIONS = 300;
    const margins = scanMargins(shipped, shippedItems, topK, length, marginSessions(SESSIONS));
    expect(margins.steps).toBe((SESSIONS + 9) * length);
    for (const kind of ["rank", "version", "rounding"] as const) {
      const m = margins[kind];
      expect(m.value, `${kind} at seed ${m.seed} step ${m.step}`).toBeGreaterThan(MARGIN_EPSILON);
    }
  });
});
