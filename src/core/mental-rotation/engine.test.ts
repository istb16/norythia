import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { sessionSchemaOf } from "../battery/schema.ts";
import { correctEstimate } from "../irt/correction.ts";
import type { Norms } from "../data/schemas.ts";
import { estimateNormed } from "../norms/norms.ts";
import { blockContent, blockOrder, type BlockContent } from "./content.ts";
import { formLength } from "./schemas.ts";
import {
  blockElapsed,
  blockLimitMs,
  blockScore,
  checkMrotSession,
  computeMrotResult,
  confirmTrial,
  endBlock,
  markClock,
  markHidden,
  mrotKeepsProgress,
  mrotPathKey,
  mrotStepId,
  seeBlock,
  startBlock,
  startMrotSession,
  toggleAlternative,
  type MrotSession,
} from "./engine.ts";
import { MENTAL_ROTATION_CORE } from "./definition.ts";
import { normedIq } from "./norms.ts";
import { mrotShippedFiles, PERFECT, playMrot, WRONG } from "./testing.ts";

const data = mrotShippedFiles();
const SEED = 20261208;
const NOW = 1_800_000_000_000;
const LIMIT = blockLimitMs(data.model);
const TOL = data.model.clockToleranceMs;

/** The first block position of the seed with `alternatives` alternatives. */
function positionWith(alternatives: 2 | 8, seed = SEED): number {
  const p = [0, 1, 2, 3].find((i) => blockContent(data, seed, i).alternatives === alternatives);
  if (p === undefined) throw new Error("no such block");
  return p;
}

/** A session at block `position`, running, started at NOW (earlier blocks played and ended). */
function runningAt(position: number, seed = SEED): { session: MrotSession; content: BlockContent } {
  let session = position === 0 ? startMrotSession(data.manifest.dataVersion, seed, NOW) : playMrot(data, seed, NOW - 10 * LIMIT, { blocks: position, trials: 1 });
  session = startBlock({ ...session, updatedAt: NOW + LIMIT }, data, NOW);
  return { session, content: blockContent(data, seed, position) };
}

const correctIndexes = (content: BlockContent, trial: number) => content.trials[trial]?.alternatives.flatMap((a, i) => (a.mirrored ? [] : [i])) ?? [];
const wrongIndexes = (content: BlockContent, trial: number) => content.trials[trial]?.alternatives.flatMap((a, i) => (a.mirrored ? [i] : [])) ?? [];

describe("a mental rotation sitting", () => {
  it("plays through four blocks and passes check", () => {
    const s = playMrot(data, SEED, NOW);
    expect(s.status).toBe("finished");
    expect(s.current).toBeNull();
    expect(s.blocks).toHaveLength(4);
    expect(checkMrotSession(s, data)).toBe(true);
    for (const b of s.blocks) expect(b.deadlineAt).toBe(b.startedAt + LIMIT);
  });

  it("scores a perfect sitting 24 per block and a wrong one 0", () => {
    const perfect = computeMrotResult(playMrot(data, SEED, NOW, { play: PERFECT }), data);
    expect(Object.values(perfect.scores)).toEqual([24, 24, 24, 24]);
    expect(perfect.corrected).not.toBeNull();
    const wrong = computeMrotResult(playMrot(data, SEED, NOW, { play: WRONG }), data);
    expect(Object.values(wrong.scores)).toEqual([0, 0, 0, 0]);
    expect(wrong.accuracy.fires).toBe(true);
    expect(perfect.accuracy.fires).toBe(false);
  });

  it("scores unreached trials 0 and gives no corrected value before the end", () => {
    const part = playMrot(data, SEED, NOW, { trials: 3 });
    const r = computeMrotResult(part, data);
    expect(Object.values(r.scores).every((s) => s <= 12)).toBe(true);
    const unfinished = playMrot(data, SEED, NOW, { blocks: 2 });
    expect(computeMrotResult(unfinished, data).corrected).toBeNull();
  });

  it("starts a block only from ready and only once, with immutable times", () => {
    const s0 = startMrotSession(data.manifest.dataVersion, SEED, NOW);
    const s1 = startBlock(s0, data, NOW + 5);
    expect(s1.blocks[0]).toMatchObject({ index: 0, startedAt: NOW + 5, deadlineAt: NOW + 5 + LIMIT });
    expect(startBlock(s1, data, NOW + 99)).toBe(s1);
  });

  it("allows at most as many selections as correct alternatives", () => {
    const { session, content } = runningAt(positionWith(8));
    let s = session;
    for (let i = 0; i < 8; i++) s = toggleAlternative(s, data, content, i, 1000);
    expect(s.blocks[s.blocks.length - 1]?.open?.split("").filter((b) => b === "1")).toHaveLength(4);
    const two = runningAt(positionWith(2));
    let t = toggleAlternative(two.session, data, two.content, 0, 1000);
    t = toggleAlternative(t, data, two.content, 1, 1000);
    expect(t.blocks[t.blocks.length - 1]?.open).toBe("10");
    // A second click unselects.
    expect(toggleAlternative(t, data, two.content, 0, 1000).blocks[t.blocks.length - 1]?.open).toBeNull();
  });
});

describe("the deadline", () => {
  const cases: [string, number, boolean][] = [
    ["deadline − 1 ms", LIMIT - 1, true],
    ["the deadline", LIMIT, false],
    ["deadline + 1 ms", LIMIT + 1, false],
  ];

  for (const [name, at, recorded] of cases) {
    it(`${recorded ? "records" : "does not record"} an action at ${name}`, () => {
      const p = positionWith(2);
      const { session, content } = runningAt(p);
      const a = correctIndexes(content, 0)[0] as number;
      const selected = toggleAlternative(session, data, content, a, at);
      const confirmed = confirmTrial(selected, data, content, at);
      expect(confirmed.blocks[p]?.trials.length).toBe(recorded ? 1 : 0);
      if (recorded) {
        expect(confirmed.blocks[p]?.trials[0]?.atMs).toBe(LIMIT - 1);
        expect(checkMrotSession(confirmed, data)).toBe(true);
        expect(blockScore(confirmed.blocks[p] as MrotSession["blocks"][number], content)).toBe(1);
      }
    });

    it(`${recorded ? "records" : "does not record"} an action at ${name} after a reload`, () => {
      const p = positionWith(2);
      const { session, content } = runningAt(p);
      const block = session.blocks[p] as MrotSession["blocks"][number];
      // The new page sees the block half-way through; its clocks agree with the wall clock.
      const seen = seeBlock(block, LIMIT, NOW + LIMIT / 2, 5_000);
      const wall = NOW + at;
      const { elapsedMs } = blockElapsed(block, seen.clock, wall, 5_000 + (wall - (NOW + LIMIT / 2)), TOL);
      const a = correctIndexes(content, 0)[0] as number;
      const confirmed = confirmTrial(toggleAlternative(session, data, content, a, elapsedMs), data, content, elapsedMs);
      expect(confirmed.blocks[p]?.trials.length).toBe(recorded ? 1 : 0);
      // Whether a reload or a hidden tab counts is decided by the page; the screen tests drive those triggers.
    });
  }

  it("refuses a stored trial at or beyond the limit", () => {
    const s = playMrot(data, SEED, NOW, { trials: 2 });
    const bad = structuredClone(s);
    const trial = bad.blocks[0]?.trials[1];
    if (!trial) throw new Error("no trial");
    trial.atMs = LIMIT;
    expect(checkMrotSession(bad, data)).toBe(false);
    trial.atMs = LIMIT - 1;
    expect(checkMrotSession(bad, data)).toBe(true);
  });

  it("refuses a stored selection with more ones than correct alternatives, or of the wrong width", () => {
    const p = positionWith(8);
    const s = playMrot(data, SEED, NOW, { trials: 2 });
    const bad = structuredClone(s);
    const trial = bad.blocks[p]?.trials[0];
    if (!trial) throw new Error("no trial");
    trial.selected = "11111000";
    expect(checkMrotSession(bad, data)).toBe(false);
    trial.selected = "11";
    expect(checkMrotSession(bad, data)).toBe(false);
    trial.selected = "11110000";
    expect(checkMrotSession(bad, data)).toBe(true);
  });
});

describe("the trial open at the deadline", () => {
  it("with 8 alternatives under confirm: 3 selections, 2 correct, score 2 and stay in open", () => {
    expect(data.model.selectRule).toBe("confirm");
    const p = positionWith(8);
    const { session, content } = runningAt(p);
    let s = session;
    for (const a of [...correctIndexes(content, 0).slice(0, 2), wrongIndexes(content, 0)[0] as number]) s = toggleAlternative(s, data, content, a, 1000);
    s = endBlock(s);
    const block = s.blocks[p] as MrotSession["blocks"][number];
    expect(block.trials).toHaveLength(0);
    expect(block.open?.split("").filter((b) => b === "1")).toHaveLength(3);
    expect(blockScore(block, content)).toBe(2);
    expect(s.current).toEqual(p === 3 ? null : { block: p + 1, phase: "ready" });
    expect(checkMrotSession(s, data)).toBe(true);
  });

  it("with 8 alternatives, a confirm with 3 selections is recorded and scored on those 3", () => {
    const p = positionWith(8);
    const { session, content } = runningAt(p);
    let s = session;
    for (const a of [...correctIndexes(content, 0).slice(0, 2), wrongIndexes(content, 0)[0] as number]) s = toggleAlternative(s, data, content, a, 1000);
    s = confirmTrial(s, data, content, 1500);
    const block = s.blocks[p] as MrotSession["blocks"][number];
    expect(block.trials).toHaveLength(1);
    expect(block.open).toBeNull();
    expect(blockScore(block, content)).toBe(2);
  });

  it("counts the selections of the open trial in the accuracy tally", () => {
    const p = positionWith(8);
    const { session, content } = runningAt(p);
    const recorded = confirmTrial(
      correctIndexes(content, 0).reduce((s, i) => toggleAlternative(s, data, content, i, 1000), session),
      data,
      content,
      1500,
    );
    const open = wrongIndexes(content, 1).reduce((s, i) => toggleAlternative(s, data, content, i, 2000), recorded);
    expect(open.blocks[p]?.open).not.toBeNull();
    const without = computeMrotResult(endBlock(recorded), data).accuracy;
    const withOpen = computeMrotResult(endBlock(open), data).accuracy;
    const wrong = wrongIndexes(content, 1).length;
    expect(wrong).toBeGreaterThan(0);
    expect(withOpen.total).toBe(without.total + wrong);
    expect(withOpen.correct).toBe(without.correct);
  });

  it("with 2 alternatives, no selection scores 0", () => {
    const p = positionWith(2);
    const { session, content } = runningAt(p);
    const s = endBlock(session);
    expect(blockScore(s.blocks[p] as MrotSession["blocks"][number], content)).toBe(0);
  });

  it("sums a block to at most 24", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = computeMrotResult(playMrot(data, seed, NOW), data);
      for (const v of Object.values(r.scores)) expect(v).toBeLessThanOrEqual(24);
    }
  });
});

describe("the clock rule", () => {
  const block = { startedAt: NOW, trials: [] };

  it("takes a wall clock earlier than startedAt as 0 elapsed with an anomaly; the monotonic bound still ends the block", () => {
    const seen = seeBlock(block, LIMIT, NOW - 60_000, 100);
    expect(seen.anomaly).toBe(true);
    expect(seen.clock.elapsed0).toBe(0);
    const mid = blockElapsed(block, seen.clock, NOW - 60_000 + 1000, 1100, TOL);
    expect(mid).toEqual({ elapsedMs: 1000, anomaly: true });
    expect(blockElapsed(block, seen.clock, NOW - 60_000 + LIMIT, 100 + LIMIT, TOL).elapsedMs).toBeGreaterThanOrEqual(LIMIT);
  });

  it("never gives the time back after a reload with the device clock set back", () => {
    const p = positionWith(2);
    const { session, content } = runningAt(p);
    const a = correctIndexes(content, 0)[0] as number;
    const answered = confirmTrial(toggleAlternative(session, data, content, a, 20_000), data, content, 20_000);
    const started = answered.blocks[p] as MrotSession["blocks"][number];
    // A new page, the wall clock an hour before the start: the 20 s used so far are kept.
    const seen = seeBlock(started, LIMIT, started.startedAt - 3_600_000, 100);
    expect(seen.anomaly).toBe(true);
    expect(seen.clock.elapsed0).toBe(20_000);
    const wall = started.startedAt - 3_600_000;
    expect(blockElapsed(started, seen.clock, wall + 1000, 1100, TOL).elapsedMs).toBe(21_000);
    // The block ends when the time left (not the full limit) is used up.
    expect(blockElapsed(started, seen.clock, wall + LIMIT - 20_000, 100 + LIMIT - 20_000, TOL).elapsedMs).toBeGreaterThanOrEqual(LIMIT);
    // The same when the wall clock reads after the start but before the last action.
    const later = seeBlock(started, LIMIT, started.startedAt + 5_000, 100);
    expect(later.anomaly).toBe(false);
    expect(later.clock.elapsed0).toBe(20_000);
    // And a wall clock beyond the last action is used as it is.
    expect(seeBlock(started, LIMIT, started.startedAt + 30_000, 100).clock.elapsed0).toBe(30_000);
  });

  it("never gives more than the limit within one page life when the wall clock jumps back", () => {
    const seen = seeBlock(block, LIMIT, NOW + 10_000, 0);
    // At 20 s the wall clock jumps back an hour.
    const after = (mono: number) => blockElapsed(block, seen.clock, NOW + 10_000 + mono - 3_600_000, mono, TOL);
    expect(after(20_000).anomaly).toBe(true);
    expect(after(LIMIT - 10_000).elapsedMs).toBeGreaterThanOrEqual(LIMIT);
  });

  it("ends the block on a forward jump and marks it", () => {
    const seen = seeBlock(block, LIMIT, NOW + 10_000, 0);
    const r = blockElapsed(block, seen.clock, NOW + 10_000 + 3_600_000, 1000, TOL);
    expect(r.elapsedMs).toBeGreaterThanOrEqual(LIMIT);
    expect(r.anomaly).toBe(true);
  });

  it("allows drift up to the tolerance", () => {
    const seen = seeBlock(block, LIMIT, NOW, 0);
    expect(blockElapsed(block, seen.clock, NOW + 10_000 + TOL, 10_000, TOL).anomaly).toBe(false);
    expect(blockElapsed(block, seen.clock, NOW + 10_000 + TOL + 1, 10_000, TOL).anomaly).toBe(true);
  });

  it("counts clock anomalies and hidden tabs into the interruption flag", () => {
    const { session } = runningAt(0);
    expect(markClock(session).blocks[0]?.clock).toBe(1);
    expect(markHidden(session).blocks[0]?.hidden).toBe(1);
    const finished = playMrot(data, SEED, NOW);
    expect(computeMrotResult(finished, data).interrupted.fires).toBe(false);
    const marked = structuredClone(finished);
    (marked.blocks[2] as MrotSession["blocks"][number]).clock = 1;
    expect(computeMrotResult(marked, data).interrupted).toMatchObject({ clock: 1, fires: true });
  });

  it("derives a clock anomaly from the page's sight of the block, and it fires the interruption flag", () => {
    const { session } = runningAt(0);
    const started = session.blocks[0] as MrotSession["blocks"][number];
    const seen = seeBlock(started, LIMIT, started.startedAt - 1, 0);
    expect(seen.anomaly).toBe(true);
    const marked = seen.anomaly ? markClock(session) : session;
    expect(computeMrotResult(marked, data).interrupted).toMatchObject({ hidden: 0, clock: 1, fires: true });
    expect(seeBlock(started, LIMIT, started.startedAt, 0).anomaly).toBe(false);
  });

  it("marks two submissions closer than minStepMs as interrupted", () => {
    const fast = playMrot(data, SEED, NOW, { stepMs: data.model.minStepMs - 1, trials: 3 });
    expect(computeMrotResult(fast, data).interrupted.quickSteps).toBeGreaterThan(0);
    expect(computeMrotResult(fast, data).interrupted.fires).toBe(true);
    const calm = playMrot(data, SEED, NOW, { stepMs: data.model.minStepMs, trials: 3 });
    expect(computeMrotResult(calm, data).interrupted.fires).toBe(false);
  });

  it("keeps a session whose save time is before a block's startedAt (a device clock set back), and refuses a block started before the previous block's last action", () => {
    const s = playMrot(data, SEED, NOW, { trials: 2 });
    expect(checkMrotSession({ ...s, updatedAt: (s.blocks[0]?.startedAt ?? 0) - 60_000 }, data)).toBe(true);
    const early = structuredClone(s);
    const b1 = early.blocks[1] as MrotSession["blocks"][number];
    const b0 = early.blocks[0] as MrotSession["blocks"][number];
    b1.startedAt = b0.startedAt + (b0.trials[1]?.atMs ?? 0) - 1;
    b1.deadlineAt = b1.startedAt + LIMIT;
    expect(checkMrotSession(early, data)).toBe(false);
  });

  it("starts the next block no earlier than the previous block's last action when the device clock was set back", () => {
    const p = positionWith(2);
    const { session, content } = runningAt(p);
    const a = correctIndexes(content, 0)[0] as number;
    const answered = confirmTrial(toggleAlternative(session, data, content, a, 20_000), data, content, 20_000);
    const first = answered.blocks[p] as MrotSession["blocks"][number];
    const ended = endBlock(answered);
    expect(ended.current).toEqual({ block: p + 1, phase: "ready" });
    const next = startBlock(ended, data, first.startedAt + 20_000 - 5_000);
    const second = next.blocks[p + 1] as MrotSession["blocks"][number];
    expect(second.startedAt).toBe(first.startedAt + 20_000);
    expect(second.deadlineAt).toBe(second.startedAt + LIMIT);
    expect(checkMrotSession(next, data)).toBe(true);
    // A start at or after the last action is taken as it is.
    expect(startBlock(ended, data, first.startedAt + 20_000 + 7).blocks[p + 1]?.startedAt).toBe(first.startedAt + 20_000 + 7);
  });

  it("records a trial no earlier than the previous one when the elapsed time goes backwards", () => {
    const p = positionWith(2);
    const { session, content } = runningAt(p);
    const pick = (s: MrotSession, trial: number) => correctIndexes(content, trial).slice(0, 1).reduce((acc, i) => toggleAlternative(acc, data, content, i, 5_000), s);
    let s = confirmTrial(pick(session, 0), data, content, 5_000);
    s = confirmTrial(pick(s, 1), data, content, 3_000);
    expect(s.blocks[p]?.trials.map((t) => t.atMs)).toEqual([5_000, 5_000]);
    expect(checkMrotSession(s, data)).toBe(true);
  });

  it("refuses a deadline that is not startedAt + the limit, and a block order other than the seed's", () => {
    const s = playMrot(data, SEED, NOW, { trials: 2 });
    for (const shift of [-1, 1]) {
      const bad = structuredClone(s);
      (bad.blocks[0] as MrotSession["blocks"][number]).deadlineAt += shift;
      expect(checkMrotSession(bad, data)).toBe(false);
    }
    const swapped = structuredClone(s);
    const [a, b] = [swapped.blocks[0], swapped.blocks[1]] as [MrotSession["blocks"][number], MrotSession["blocks"][number]];
    [a.id, b.id] = [b.id, a.id];
    expect(checkMrotSession(swapped, data)).toBe(false);
  });
});

describe("progress", () => {
  it("refuses a write that moves a deadline later or earlier, and the head changes with it", () => {
    const { session } = runningAt(0);
    for (const shift of [1000, -1000]) {
      const moved = structuredClone(session);
      const b = moved.blocks[0] as MrotSession["blocks"][number];
      b.deadlineAt += shift;
      expect(mrotKeepsProgress(session, moved)).toBe(false);
      expect(checkMrotSession(moved, data)).toBe(false);
      expect(MENTAL_ROTATION_CORE.head(moved).pathKey).not.toBe(MENTAL_ROTATION_CORE.head(session).pathKey);
      const restarted = structuredClone(session);
      (restarted.blocks[0] as MrotSession["blocks"][number]).startedAt += shift;
      expect(mrotKeepsProgress(session, restarted)).toBe(false);
    }
  });

  it("refuses going back, dropping trials or lowering the counts", () => {
    const s = playMrot(data, SEED, NOW, { blocks: 2, trials: 3 });
    const fewer = structuredClone(s);
    fewer.blocks[0]?.trials.pop();
    expect(mrotKeepsProgress(s, fewer)).toBe(false);
    const back = { ...s, current: { block: 1, phase: "ready" as const } };
    expect(mrotKeepsProgress(s, back)).toBe(false);
    const hidden = markHidden(startBlock(s, data, NOW + 3 * LIMIT));
    expect(mrotKeepsProgress(hidden, { ...hidden, blocks: hidden.blocks.map((b) => ({ ...b, hidden: 0 })) })).toBe(false);
    expect(mrotKeepsProgress(s, startBlock(s, data, NOW + 3 * LIMIT))).toBe(true);
  });

  it("names the step by block, phase and recorded trials", () => {
    const s = startMrotSession(data.manifest.dataVersion, SEED, NOW);
    expect(mrotStepId(s)).toBe("b0.ready.t0");
    expect(mrotStepId(startBlock(s, data, NOW))).toBe("b0.running.t0");
    expect(mrotStepId(playMrot(data, SEED, NOW))).toBeNull();
    expect(mrotPathKey(s)).not.toBe(mrotPathKey(startBlock(s, data, NOW)));
  });
});

describe("normedIq", () => {
  it("matches estimateNormed's IQ for the same group and display", () => {
    const norms = data.scale.norms;
    if (!norms) throw new Error("the shipped scale has norms");
    const group = norms.reference.overall;
    const figural = { scores: { iq: norms.scores.iq, deviation: { mean: 50, sd: 10 } }, display: norms.display } as Norms;
    const { zMin, zMax } = norms.display;
    const beyondLow = group.mean + group.sd * (zMin - 0.5);
    const beyondHigh = group.mean + group.sd * (zMax + 0.5);
    for (const value of [beyondLow, -2.5, -1, 0, 0.7, 2, beyondHigh]) {
      for (const bounds of [
        { lo: { value: value - 0.8, bound: null }, hi: { value: value + 0.6, bound: null } },
        { lo: { value: value - 0.8, bound: "atOrBelow" }, hi: { value: value + 0.6, bound: "atOrAbove" } },
      ] as const) {
        const estimate = { theta: { value, bound: null }, ...bounds };
        const ours = normedIq(estimate, norms);
        const theirs = estimateNormed(estimate, group, figural);
        expect(ours.z).toBeCloseTo(theirs.z, 12);
        expect(ours.value).toEqual(theirs.iq.value);
        expect(ours.lo).toEqual(theirs.iq.lo);
        expect(ours.hi).toEqual(theirs.iq.hi);
      }
    }
  });

  it("goes from the scores through categoryOf, the EAP and the table to the IQ-style value", () => {
    const r = computeMrotResult(playMrot(data, SEED, NOW, { play: PERFECT }), data);
    const norms = data.scale.norms;
    if (!r.corrected || !norms) throw new Error("expected a corrected value and norms");
    expect(normedIq(r.corrected, norms).value.value).toBeGreaterThan(100);
  });
});

describe("the auto select rule", () => {
  const auto = { ...data, model: { ...data.model, selectRule: "auto" as const } };

  it("records a trial as soon as the selections reach the correct count, and not before", () => {
    const { session, content } = runningAt(0);
    const picks = correctIndexes(content, 0);
    expect(picks.length).toBeGreaterThan(1);
    let s = session;
    picks.slice(0, -1).forEach((i) => {
      s = toggleAlternative(s, auto, content, i, 1000);
    });
    expect(s.blocks[0]?.trials).toHaveLength(0);
    expect(s.blocks[0]?.open).not.toBeNull();
    s = toggleAlternative(s, auto, content, picks[picks.length - 1] as number, 2000);
    expect(s.blocks[0]?.trials).toHaveLength(1);
    expect(s.blocks[0]?.trials[0]?.atMs).toBe(2000);
    expect(s.blocks[0]?.open).toBeNull();
    expect(checkMrotSession(s, auto)).toBe(true);
    // The confirm rule leaves the trial open at the same count.
    let c = session;
    for (const i of picks) c = toggleAlternative(c, data, content, i, 1000);
    expect(c.blocks[0]?.trials).toHaveLength(0);
  });

  it("refuses a stored recorded trial below the correct count, which the confirm rule accepts", () => {
    const { session, content } = runningAt(0);
    const one = confirmTrial(toggleAlternative(session, data, content, correctIndexes(content, 0)[0] as number, 1000), data, content, 1500);
    expect(one.blocks[0]?.trials).toHaveLength(1);
    expect(checkMrotSession(one, data)).toBe(true);
    expect(checkMrotSession(one, auto)).toBe(false);
  });
});

describe("storage bounds", () => {
  it("caps the hidden and clock counts at 99", () => {
    let { session } = runningAt(0);
    for (let i = 0; i < 100; i++) session = markClock(markHidden(session));
    expect(session.blocks[0]).toMatchObject({ hidden: 99, clock: 99 });
    expect(checkMrotSession(session, data)).toBe(true);
  });

  it("refuses a stored hidden or clock count of 100 or -1", () => {
    const { session } = runningAt(0);
    for (const field of ["hidden", "clock"] as const) {
      for (const value of [100, -1]) {
        const bad = structuredClone(session);
        (bad.blocks[0] as MrotSession["blocks"][number])[field] = value;
        expect(checkMrotSession(bad, data), `${field} ${value}`).toBe(false);
      }
    }
  });

  it("refuses a changed open selection on an ended block, and allows it on the running block", () => {
    const s = playMrot(data, SEED, NOW, { blocks: 2, trials: 3 });
    const changed = structuredClone(s);
    (changed.blocks[0] as MrotSession["blocks"][number]).open = "1".repeat(blockContent(data, SEED, 0).alternatives);
    expect(mrotKeepsProgress(s, changed)).toBe(false);
    const { session, content } = runningAt(0);
    const next = toggleAlternative(session, data, content, 0, 1000);
    expect(mrotKeepsProgress(session, next)).toBe(true);
  });
});

describe("short form (#18)", () => {
  it("takes the mixed blocks of two and eight alternatives, in the seed's order of all four", () => {
    for (const seed of [SEED, 1, 2, 3, 99]) {
      const all = blockOrder(data, seed);
      expect(blockOrder(data, seed, "short")).toEqual(all.filter((id) => id === "2-mixed" || id === "8-mixed"));
    }
    expect(startMrotSession(data.manifest.dataVersion, SEED, NOW, false, "short").form).toBe("short");
  });

  it("finishes after its two blocks, passes check, and is corrected with its own table", () => {
    const short = playMrot(data, SEED, NOW, { form: "short" });
    expect(short.status).toBe("finished");
    expect(short.blocks).toHaveLength(2);
    expect(checkMrotSession(short, data)).toBe(true);
    const result = computeMrotResult(short, data);
    expect(Object.keys(result.scores).sort()).toEqual(["2-mixed", "8-mixed"]);
    expect(result.reached.total).toBe(formLength(data.items, "short"));
    expect(result.corrected).toEqual(correctEstimate(result.eap, data.correction.forms.short, data.correction.theta));
    expect(result.corrected).not.toEqual(correctEstimate(result.eap, data.correction.forms.standard, data.correction.theta));
  });

  it("is not the standard form: a short sitting stored as standard, or a standard one stored as short, fails check", () => {
    const short = playMrot(data, SEED, NOW, { form: "short" });
    expect(checkMrotSession({ ...short, form: "standard" }, data)).toBe(false);
    const standard = playMrot(data, SEED, NOW);
    expect(checkMrotSession({ ...standard, form: "short" }, data)).toBe(false);
  });

  it("the stored form passes the session schema", () => {
    const short = playMrot(data, SEED, NOW, { form: "short", blocks: 1 });
    expect(v.safeParse(sessionSchemaOf(MENTAL_ROTATION_CORE), short).success).toBe(true);
  });
});
