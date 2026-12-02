import * as v from "valibot";
import { describe, expect, it } from "vitest";
import modelJson from "../../../public/data/model.v1.json";
import { ModelSchema, OPTION_COUNT } from "../data/schemas.ts";
import {
  CLAIM_NOTES,
  claimNotes,
  detectPatterns,
  displayPositions,
  longestRun,
  patternFlags,
  runChanceBound,
  runThreshold,
  shareThreshold,
  type ClaimNote,
} from "./conditions.ts";
import type { SessionResponse } from "./engine.ts";
import { optionOrder } from "./options.ts";

const MODEL = v.parse(ModelSchema, modelJson);
const CONDITIONS = MODEL.conditions;
const SEED = 777;

/** Exact chance of a run of at least `run` among `n` independent uniform positions over `k` choices. */
function exactRunChance(n: number, run: number, k: number): number {
  // state[j] = chance that no run ≥ `run` has occurred and the current run has length j (1..run-1).
  let state = new Array<number>(run).fill(0);
  state[1] = 1;
  for (let i = 1; i < n; i++) {
    const next = new Array<number>(run).fill(0);
    const alive = state.reduce((a, b) => a + b, 0);
    next[1] = alive * ((k - 1) / k);
    for (let j = 1; j < run - 1; j++) next[j + 1] = (state[j] ?? 0) / k;
    state = next;
  }
  return 1 - state.reduce((a, b) => a + b, 0);
}

/** An answered response at display position `position` of item `itemId`. */
function at(itemId: string, position: number, rtMs = 5000): SessionResponse {
  const optionIndex = optionOrder(SEED, itemId)[position];
  if (optionIndex === undefined) throw new Error("bad position");
  return { itemId, optionIndex, correct: false, rtMs, timedOut: false };
}

function timedOut(itemId: string, rtMs = 30_000): SessionResponse {
  return { itemId, optionIndex: null, correct: false, rtMs, timedOut: true };
}

/** `count` responses at one display position, on items `x{start}`, `x{start+1}`, …. */
function runOf(position: number, count: number, start = 0): SessionResponse[] {
  return Array.from({ length: count }, (_, i) => at(`x${start + i}`, position));
}

describe("shareThreshold", () => {
  it("keeps the calibration study's share of 4 in 16", () => {
    const { count, of } = CONDITIONS.rapid;
    expect([16, 24, 64, 12].map((n) => shareThreshold(n, count, of))).toEqual([4, 6, 16, 3]);
    expect(shareThreshold(17, 4, 16)).toBe(5);
    const u = CONDITIONS.unanswered;
    expect([16, 24, 64].map((n) => shareThreshold(n, u.count, u.of))).toEqual([4, 6, 16]);
  });
});

describe("runThreshold", () => {
  const p = CONDITIONS.samePosition.maxFalseFlag;

  it("is 13 for 24 items and 14 for 64 items", () => {
    expect(runThreshold(24, p)).toBe(13);
    expect(runThreshold(64, p)).toBe(14);
  });

  it("matches the union bounds in the conditions document", () => {
    expect(runChanceBound(24, 13)).toBeCloseTo(12 / 4 ** 12, 15);
    expect(runChanceBound(24, 12)).toBeCloseTo(13 / 4 ** 11, 15);
    expect(runChanceBound(64, 14)).toBeCloseTo(51 / 4 ** 13, 15);
    expect(runChanceBound(64, 13)).toBeCloseTo(52 / 4 ** 12, 15);
  });

  it("is minimal and can fire: the exact chance is at most p at L(n) and above p at L(n) − 1", () => {
    const expected = {
      24: { at: 5.5e-7, below: 2.4e-6 },
      64: { at: 5.7e-7, below: 2.3e-6 },
    } as const;
    for (const n of [24, 64] as const) {
      const L = runThreshold(n, p);
      const atL = exactRunChance(n, L, OPTION_COUNT);
      const belowL = exactRunChance(n, L - 1, OPTION_COUNT);
      expect(atL, `n=${n}`).toBeLessThanOrEqual(p);
      expect(atL, `n=${n}`).toBeLessThanOrEqual(runChanceBound(n, L));
      expect(belowL, `n=${n}`).toBeGreaterThan(p);
      expect(atL / expected[n].at, `n=${n}`).toBeCloseTo(1, 1);
      expect(belowL / expected[n].below, `n=${n}`).toBeCloseTo(1, 1);
    }
  });

  it("checks the dynamic programme on a small case", () => {
    // Runs of 2 among 3 positions over 2 choices: 6 of 8 sequences.
    expect(exactRunChance(3, 2, 2)).toBeCloseTo(6 / 8, 12);
  });
});

describe("longestRun and displayPositions", () => {
  it("counts the longest run and resets at a timeout", () => {
    expect(longestRun([])).toBe(0);
    expect(longestRun([0, 0, 1, 1, 1, 0])).toBe(3);
    expect(longestRun([2, 2, null, 2, 2])).toBe(2);
    expect(longestRun([null, null])).toBe(0);
  });

  it("uses the display position, not the bank index", () => {
    // Constant display position: the bank index varies with each item's order.
    const constantPosition = runOf(2, 20);
    const bankIndices = new Set(constantPosition.map((r) => r.optionIndex));
    expect(bankIndices.size).toBeGreaterThan(1);
    expect(displayPositions(SEED, constantPosition)).toEqual(new Array(20).fill(2));
    expect(longestRun(displayPositions(SEED, constantPosition))).toBe(20);

    // Constant bank index: the display position varies.
    const constantIndex: SessionResponse[] = Array.from({ length: 20 }, (_, i) => ({
      itemId: `x${i}`,
      optionIndex: 1,
      correct: false,
      rtMs: 5000,
      timedOut: false,
    }));
    const positions = displayPositions(SEED, constantIndex);
    expect(new Set(positions).size).toBeGreaterThan(1);
    expect(longestRun(positions)).toBeLessThan(20);
  });

  it("gives null for an index outside the order or a missing answer, and breaks the run there", () => {
    const outOfRange: SessionResponse = { itemId: "y0", optionIndex: 9, correct: false, rtMs: 5000, timedOut: false };
    const missing: SessionResponse = { itemId: "y1", optionIndex: null, correct: false, rtMs: 5000, timedOut: false };
    expect(displayPositions(SEED, [outOfRange, missing])).toEqual([null, null]);

    for (const odd of [outOfRange, missing]) {
      const responses = [...runOf(1, 3, 0), odd, ...runOf(1, 3, 3)];
      const positions = displayPositions(SEED, responses);
      expect(positions).toEqual([1, 1, 1, null, 1, 1, 1]);
      expect(longestRun(positions)).toBe(3);
    }
  });
});

describe("detectPatterns", () => {
  it("counts a rapid answer strictly below the limit and never a timeout", () => {
    const responses = [at("a", 0, 2999), at("b", 1, 3000), timedOut("c", 100)];
    const patterns = detectPatterns(responses, SEED, CONDITIONS, 24);
    expect(patterns.rapid).toEqual({ count: 1, threshold: 6 });
    expect(patterns.unanswered).toEqual({ count: 1, threshold: 6 });
  });

  it("flags rapid answers at the threshold and not one below", () => {
    const answers = (rapid: number) =>
      Array.from({ length: 24 }, (_, i) => at(`x${i}`, i % 4, i < rapid ? 1000 : 5000));
    expect(patternFlags(detectPatterns(answers(5), SEED, CONDITIONS, 24)).rapid).toBe(false);
    expect(patternFlags(detectPatterns(answers(6), SEED, CONDITIONS, 24)).rapid).toBe(true);
  });

  it("flags unanswered items at the threshold and not one below", () => {
    const answers = (missing: number) =>
      Array.from({ length: 24 }, (_, i) => (i < missing ? timedOut(`x${i}`) : at(`x${i}`, i % 4)));
    expect(patternFlags(detectPatterns(answers(5), SEED, CONDITIONS, 24)).unanswered).toBe(false);
    expect(patternFlags(detectPatterns(answers(6), SEED, CONDITIONS, 24)).unanswered).toBe(true);
    const standard = (missing: number) =>
      Array.from({ length: 64 }, (_, i) => (i < missing ? timedOut(`x${i}`) : at(`x${i}`, i % 4)));
    expect(patternFlags(detectPatterns(standard(15), SEED, CONDITIONS, 64)).unanswered).toBe(false);
    expect(patternFlags(detectPatterns(standard(16), SEED, CONDITIONS, 64)).unanswered).toBe(true);
  });

  it("flags a run of L and not a run of L − 1, and a timeout ends the run", () => {
    for (const n of [24, 64]) {
      const L = runThreshold(n, CONDITIONS.samePosition.maxFalseFlag);
      const pad = (responses: SessionResponse[]) => [
        ...responses,
        ...Array.from({ length: n - responses.length }, (_, i) => at(`y${i}`, i % 2 === 0 ? 1 : 2)),
      ];
      const short = pad(runOf(0, L - 1));
      const long = pad(runOf(0, L));
      const broken = pad([...runOf(0, L - 1), timedOut("t"), at("z", 0)]);
      expect(patternFlags(detectPatterns(short, SEED, CONDITIONS, n)).samePosition, `n=${n}`).toBe(false);
      expect(patternFlags(detectPatterns(long, SEED, CONDITIONS, n)).samePosition, `n=${n}`).toBe(true);
      expect(detectPatterns(broken, SEED, CONDITIONS, n).samePosition, `n=${n}`).toEqual({ run: L - 1, threshold: L });
      expect(patternFlags(detectPatterns(broken, SEED, CONDITIONS, n)).samePosition, `n=${n}`).toBe(false);
    }
  });

  it("holds the exact counts for a scripted session, and each flag equals its comparison", () => {
    const responses = [
      ...runOf(3, 7),
      timedOut("t1", 200),
      at("r1", 1, 1200),
      at("r2", 2, 2500),
      ...runOf(2, 4, 50),
      timedOut("t2"),
      ...Array.from({ length: 9 }, (_, i) => at(`y${i}`, i % 4, 3000 + i)),
    ];
    expect(responses).toHaveLength(24);
    const patterns = detectPatterns(responses, SEED, CONDITIONS, 24);
    // r2 (position 2) joins the following run of four at position 2.
    expect(patterns).toEqual({
      rapid: { count: 2, threshold: 6 },
      unanswered: { count: 2, threshold: 6 },
      samePosition: { run: 7, threshold: 13 },
    });
    expect(patternFlags(patterns)).toEqual({
      rapid: patterns.rapid.count >= patterns.rapid.threshold,
      unanswered: patterns.unanswered.count >= patterns.unanswered.threshold,
      samePosition: patterns.samePosition.run >= patterns.samePosition.threshold,
    });
  });
});

describe("claimNotes", () => {
  const none = { extended: false, timedOut: false, unanswered: false, rapid: false, samePosition: false, retake: false };
  type Flag = keyof typeof none;
  const flagOf: Record<Exclude<ClaimNote, "timeout">, Flag> = {
    extended: "extended",
    unanswered: "unanswered",
    rapid: "rapid",
    samePosition: "samePosition",
    retake: "retake",
  };

  it("is empty without flags", () => {
    expect(claimNotes(none)).toEqual([]);
  });

  it("orders every pair of flags", () => {
    const flags: Flag[] = ["extended", "timedOut", "unanswered", "rapid", "samePosition", "retake"];
    for (const a of flags) {
      for (const b of flags) {
        if (a === b) continue;
        const set = { ...none, [a]: true, [b]: true };
        // `unanswered` implies `timedOut` in a real result.
        if (set.unanswered) set.timedOut = true;
        const notes = claimNotes(set);
        const indices = notes.map((note) => CLAIM_NOTES.indexOf(note));
        expect(indices, `${a}+${b}`).toEqual([...indices].sort((x, y) => x - y));
        for (const [note, flag] of Object.entries(flagOf)) {
          expect(notes.includes(note as ClaimNote), `${a}+${b}: ${note}`).toBe(set[flag]);
        }
        expect(notes.includes("timeout"), `${a}+${b}: timeout`).toBe(set.timedOut && !set.unanswered);
      }
    }
  });

  it("leaves out the timeout note when unanswered is set", () => {
    expect(claimNotes({ ...none, timedOut: true })).toEqual(["timeout"]);
    expect(claimNotes({ ...none, timedOut: true, unanswered: true })).toEqual(["unanswered"]);
    expect(claimNotes({ extended: true, timedOut: true, unanswered: true, rapid: true, samePosition: true, retake: true })).toEqual([
      "extended",
      "unanswered",
      "rapid",
      "samePosition",
      "retake",
    ]);
  });
});
