import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { sessionSchemaOf } from "../battery/schema.ts";
import { correctEstimate } from "../irt/correction.ts";
import { estimateNormed } from "../norms/norms.ts";
import type { Norms } from "../data/schemas.ts";
import { interruptedFlag, isOutsideClaim, processingFlag, sspanNotes } from "./conditions.ts";
import { SYMMETRY_SPAN_CORE } from "./definition.ts";
import {
  BLANK,
  checkSspanSession,
  completeTrial,
  computeSspanResult,
  MAX_ATTEMPT,
  processingLimitFrom,
  restartCount,
  restartTrial,
  setSizesFor,
  sspanKeepsProgress,
  sspanPathKey,
  sspanStarted,
  sspanStepId,
  startSspanSession,
  targetsFor,
  trialCount,
  withPhase,
  withProcessingLimit,
  type SspanSession,
} from "./engine.ts";
import { normedIq } from "./norms.ts";
import type { SspanData } from "./schemas.ts";
import { PERFECT, playSspan, restartTimes, sspanShippedFiles } from "./testing.ts";

const data = sspanShippedFiles();
const NOW = Date.UTC(2026, 11, 7, 12);
const SEED = 12345;
const total = trialCount(data);

/** The data with model values replaced. */
function withModel(patch: Partial<SspanData["model"]>): SspanData {
  return { ...data, model: { ...data.model, ...patch } };
}

describe("processing limit", () => {
  const limit = data.model.processingLimit;

  it("is mean + multiplier × SD with the file's SD kind, rounded to the millisecond", () => {
    const rts = [1500, 1700, 2100, 1900, 1800];
    const mean = rts.reduce((s, x) => s + x, 0) / rts.length;
    const ss = rts.reduce((s, x) => s + (x - mean) ** 2, 0);
    const sample = Math.round(mean + limit.sdMultiplier * Math.sqrt(ss / (rts.length - 1)));
    const population = Math.round(mean + limit.sdMultiplier * Math.sqrt(ss / rts.length));
    expect(processingLimitFrom(rts, { ...limit, sdKind: "sample" })).toBe(sample);
    expect(processingLimitFrom(rts, { ...limit, sdKind: "population" })).toBe(population);
    expect(() => processingLimitFrom([1000], limit)).toThrow(RangeError);
    expect(sample).not.toBe(population);
  });

  it("is clamped to the file's bounds", () => {
    expect(processingLimitFrom([10, 12, 11], limit)).toBe(limit.minMs);
    expect(processingLimitFrom([limit.maxMs, limit.maxMs * 2, limit.maxMs * 3], limit)).toBe(limit.maxMs);
  });

  it("is set once; a session without it cannot leave ready", () => {
    const fresh = startSspanSession(data.manifest.dataVersion, SEED, NOW);
    expect(withPhase(fresh, "presenting")).toBe(fresh);
    const set = withProcessingLimit(fresh, 2500);
    expect(set.processingLimitMs).toBe(2500);
    expect(withProcessingLimit(set, 4000)).toBe(set);
    expect(withPhase(set, "presenting").current?.phase).toBe("presenting");
  });
});

describe("trials", () => {
  it("score is recomputed from the targets by position", () => {
    const start = withPhase(withProcessingLimit(startSspanSession(data.manifest.dataVersion, SEED, NOW), 2500), "recall");
    const targets = targetsFor(data, SEED, 0, 0);
    const swapped = [...targets].reverse();
    const next = completeTrial(start, data, swapped, { correct: 1, timedOut: 1 });
    const trial = next.trials[0];
    expect(trial?.score).toBe(targets.filter((c, i) => swapped[i] === c).length);
    expect(trial?.processing).toEqual({ correct: 1, timedOut: 1, total: targets.length });
    expect(next.current).toEqual({ index: 1, attempt: 0, phase: "ready" });
    expect(checkSspanSession(next, data)).toBe(true);
  });

  it("a full sitting finishes after every trial with nothing current", () => {
    const done = playSspan(data, SEED, NOW);
    expect(done.status).toBe("finished");
    expect(done.current).toBeNull();
    expect(done.trials).toHaveLength(total);
    expect(done.trials.map((t) => t.setSize)).toEqual(setSizesFor(data, SEED));
    expect(checkSspanSession(done, data)).toBe(true);
  });

  it("a restart takes the next attempt with fresh targets from ready", () => {
    const s = withPhase(playSspan(data, SEED, NOW, PERFECT, 2), "recall");
    const next = restartTrial(s, data);
    expect(next.current).toEqual({ index: 2, attempt: 1, phase: "ready" });
    expect(targetsFor(data, SEED, 2, 1)).not.toEqual(targetsFor(data, SEED, 2, 0));
    expect(restartCount(next)).toBe(1);
    expect(checkSspanSession(next, data)).toBe(true);
  });

  it("at the attempt cap, an interrupted trial is forfeited and the sitting moves on", () => {
    const capped = restartTimes(playSspan(data, SEED, NOW, PERFECT, 1), data, MAX_ATTEMPT);
    expect(capped.current).toEqual({ index: 1, attempt: MAX_ATTEMPT, phase: "ready" });
    const next = restartTrial(withPhase(capped, "presenting"), data);
    const forfeited = next.trials[1];
    const size = setSizesFor(data, SEED)[1] ?? 0;
    expect(forfeited).toEqual({
      index: 1,
      attempt: MAX_ATTEMPT,
      forfeited: true,
      setSize: size,
      recalled: Array.from({ length: size }, () => BLANK),
      score: 0,
      processing: { correct: 0, timedOut: size, total: size },
    });
    expect(next.current).toEqual({ index: 2, attempt: 0, phase: "ready" });
    expect(checkSspanSession(next, data)).toBe(true);
  });
});

describe("check", () => {
  const done = playSspan(data, SEED, NOW);
  const first = done.trials[0];
  if (!first) throw new Error("no trial");
  const edit = (patch: Partial<typeof first>): SspanSession => ({ ...done, trials: [{ ...first, ...patch }, ...done.trials.slice(1)] });

  it("accepts the played sitting", () => {
    expect(checkSspanSession(done, data)).toBe(true);
  });

  it("rejects a recall of the wrong length", () => {
    expect(checkSspanSession(edit({ recalled: [...first.recalled, 0] }), data)).toBe(false);
    expect(checkSspanSession(edit({ recalled: first.recalled.slice(1) }), data)).toBe(false);
  });

  it("rejects a cell outside the grid, and a blank when the file disallows blanks", () => {
    const cells = data.model.grid.rows * data.model.grid.cols;
    expect(checkSspanSession(edit({ recalled: [cells, ...first.recalled.slice(1)], score: 0 }), data)).toBe(false);
    const blank = edit({ recalled: [BLANK, ...first.recalled.slice(1)], score: first.score - 1 });
    expect(data.model.allowBlank).toBe(true);
    expect(checkSspanSession(blank, data)).toBe(true);
    expect(checkSspanSession(blank, withModel({ allowBlank: false }))).toBe(false);
  });

  it("follows the file on repeated cells: allowed when recallRepeats, rejected otherwise", () => {
    const target = first.recalled[0] ?? 0;
    const repeated = edit({ recalled: first.recalled.map(() => target), score: 1 });
    expect(data.model.recallRepeats).toBe(true);
    expect(checkSspanSession(repeated, data)).toBe(true);
    expect(checkSspanSession(repeated, withModel({ recallRepeats: false }))).toBe(false);
  });

  it("rejects a stored score that the targets do not give", () => {
    expect(checkSspanSession(edit({ score: first.score - 1 }), data)).toBe(false);
  });

  it("rejects a set size or index the order rule does not give", () => {
    expect(checkSspanSession(edit({ setSize: first.setSize + 1 }), data)).toBe(false);
    expect(checkSspanSession(edit({ index: 1 }), data)).toBe(false);
  });

  it("rejects judgment counts out of range", () => {
    expect(checkSspanSession(edit({ processing: { correct: first.setSize, timedOut: 1, total: first.setSize } }), data)).toBe(false);
    expect(checkSspanSession(edit({ processing: { correct: 0, timedOut: 0, total: first.setSize + 1 } }), data)).toBe(false);
  });

  it("rejects a forfeit below the cap", () => {
    expect(
      checkSspanSession(edit({ forfeited: true, recalled: first.recalled.map(() => BLANK), score: 0, processing: { correct: 0, timedOut: first.setSize, total: first.setSize } }), data),
    ).toBe(false);
  });

  it("rejects a missing or out-of-range limit once trials exist", () => {
    const { minMs, maxMs } = data.model.processingLimit;
    expect(checkSspanSession({ ...done, processingLimitMs: null }, data)).toBe(false);
    expect(checkSspanSession({ ...done, processingLimitMs: minMs - 1 }, data)).toBe(false);
    expect(checkSspanSession({ ...done, processingLimitMs: maxMs + 1 }, data)).toBe(false);
    expect(checkSspanSession({ ...done, processingLimitMs: minMs + 0.5 }, data)).toBe(false);
    const fresh = startSspanSession(data.manifest.dataVersion, SEED, NOW);
    expect(checkSspanSession(fresh, data)).toBe(true);
    expect(checkSspanSession({ ...fresh, current: { index: 0, attempt: 0, phase: "presenting" } }, data)).toBe(false);
  });

  it("rejects a status that does not match the trials", () => {
    expect(checkSspanSession({ ...done, status: "in-progress" }, data)).toBe(false);
    const part = playSspan(data, SEED, NOW, PERFECT, 3);
    expect(checkSspanSession({ ...part, status: "finished", current: null }, data)).toBe(false);
    expect(checkSspanSession({ ...part, current: { index: 4, attempt: 0, phase: "ready" } }, data)).toBe(false);
  });

  it("the stored form passes the session schema", () => {
    const schema = sessionSchemaOf(SYMMETRY_SPAN_CORE);
    expect(v.safeParse(schema, JSON.parse(JSON.stringify(done))).success).toBe(true);
    expect(v.safeParse(schema, { ...done, extra: 1 }).success).toBe(false);
  });
});

describe("progress", () => {
  const part = playSspan(data, SEED, NOW, PERFECT, 3);

  it("head carries the step and the trial history", () => {
    expect(sspanStepId(part)).toBe("t3.a0.ready");
    expect(sspanStepId(withPhase(part, "recall"))).toBe("t3.a0.recall");
    expect(sspanStepId(playSspan(data, SEED, NOW))).toBeNull();
    const head = SYMMETRY_SPAN_CORE.head(part);
    expect(head).toEqual({ form: "standard", status: "in-progress", stepId: "t3.a0.ready", responseCount: 3, pathKey: sspanPathKey(part) });
    expect(sspanPathKey(part)).not.toBe(sspanPathKey({ ...part, processingLimitMs: 2999 }));
  });

  it("keeps progress forward only", () => {
    const presenting = withPhase(part, "presenting");
    expect(sspanKeepsProgress(part, presenting)).toBe(true);
    expect(sspanKeepsProgress(presenting, part)).toBe(false);
    const restarted = restartTrial(presenting, data);
    expect(sspanKeepsProgress(presenting, restarted)).toBe(true);
    expect(sspanKeepsProgress(restarted, presenting)).toBe(false);
    const next = playSspan(data, SEED, NOW, PERFECT, 4);
    expect(sspanKeepsProgress(part, next)).toBe(true);
    expect(sspanKeepsProgress(next, part)).toBe(false);
    expect(sspanKeepsProgress(part, playSspan(data, SEED, NOW))).toBe(true);
  });

  it("rejects a changed earlier trial or a changed limit", () => {
    const next = playSspan(data, SEED, NOW, PERFECT, 4);
    const changed = { ...next, trials: [{ ...next.trials[0], score: 0 } as (typeof next.trials)[number], ...next.trials.slice(1)] };
    expect(sspanKeepsProgress(part, changed)).toBe(false);
    expect(sspanKeepsProgress(part, { ...next, processingLimitMs: 2000 })).toBe(false);
  });
});

describe("flags", () => {
  const trial = (correct: number, total: number) => ({ processing: { correct, total } });
  const minAccuracy = data.model.conditions.processing.minAccuracy;

  it("processing fires below the file's accuracy, not at it, and with no judgments", () => {
    expect(minAccuracy).toBe(0.85);
    expect(processingFlag([trial(35, 42)], minAccuracy).fires).toBe(true);
    expect(processingFlag([trial(36, 42)], minAccuracy).fires).toBe(false);
    expect(processingFlag([trial(17, 20)], minAccuracy).fires).toBe(false);
    expect(processingFlag([], minAccuracy).fires).toBe(true);
    expect(processingFlag([trial(0, 0)], minAccuracy).fires).toBe(true);
  });

  it("interrupted fires from one restart or one forfeit", () => {
    expect(interruptedFlag(0, 0).fires).toBe(false);
    expect(interruptedFlag(1, 0).fires).toBe(true);
    expect(interruptedFlag(0, 1).fires).toBe(true);
  });

  it("the notes come in order, and any one makes the interval indicative", () => {
    const calm = { processing: processingFlag([trial(10, 10)], minAccuracy), interrupted: interruptedFlag(0, 0), retake: false };
    expect(sspanNotes(calm)).toEqual([]);
    expect(isOutsideClaim(calm)).toBe(false);
    const all = { processing: processingFlag([trial(1, 10)], minAccuracy), interrupted: interruptedFlag(2, 0), retake: true };
    expect(sspanNotes(all)).toEqual(["processing", "interrupted", "retake"]);
    expect(isOutsideClaim(all)).toBe(true);
  });
});

describe("result", () => {
  it("is corrected only once every trial is in", () => {
    expect(computeSspanResult(playSspan(data, SEED, NOW, PERFECT, 5), data).corrected).toBeNull();
    const done = computeSspanResult(playSspan(data, SEED, NOW), data);
    expect(done.corrected).not.toBeNull();
    expect(done.squares.score).toBe(done.squares.total);
    expect(done.processing.fires).toBe(false);
    expect(done.interrupted.fires).toBe(false);
  });

  it("more squares in place never lower the estimate", () => {
    const none = computeSspanResult(playSspan(data, SEED, NOW, (t) => ({ recalled: t.map(() => BLANK), correct: t.length, timedOut: 0 })), data);
    const half = computeSspanResult(playSspan(data, SEED, NOW, (t) => ({ recalled: t.map((c, i) => (i % 2 === 0 ? c : BLANK)), correct: t.length, timedOut: 0 })), data);
    const all = computeSspanResult(playSspan(data, SEED, NOW), data);
    expect(none.eap).toBeLessThan(half.eap);
    expect(half.eap).toBeLessThan(all.eap);
  });

  it("carries the processing flag, restarts and the retake mark", () => {
    const sloppy = playSspan(data, SEED, NOW, (t) => ({ recalled: t, correct: 0, timedOut: t.length }));
    const r = computeSspanResult({ ...sloppy, retake: true }, data);
    expect(r.processing.fires).toBe(true);
    expect(r.retake).toBe(true);
    const restarted = restartTimes(playSspan(data, SEED, NOW, PERFECT, 1), data, 1);
    expect(computeSspanResult(restarted, data).interrupted).toEqual({ restarts: 1, forfeited: 0, fires: true });
  });
});

describe("short form (#18)", () => {
  it("takes each set size twice in ascending order, so the largest set size stays in", () => {
    expect(trialCount(data, "short")).toBe(8);
    expect(setSizesFor(data, SEED, "short")).toEqual([2, 2, 3, 3, 4, 4, 5, 5]);
    expect(startSspanSession(data.manifest.dataVersion, SEED, NOW, false, "short").form).toBe("short");
  });

  it("finishes after its trials, passes check, and is corrected with its own table", () => {
    const short = playSspan(data, SEED, NOW, PERFECT, Infinity, 3000, "short");
    expect(short.status).toBe("finished");
    expect(short.trials).toHaveLength(8);
    expect(checkSspanSession(short, data)).toBe(true);
    const result = computeSspanResult(short, data);
    const expected = correctEstimate(result.eap, data.correction.forms.short, data.correction.theta);
    expect(result.corrected).toEqual(expected);
    expect(result.corrected).not.toEqual(correctEstimate(result.eap, data.correction.forms.standard, data.correction.theta));
  });

  it("is not the standard form: a short sitting stored as standard, or one trial too many, fails check", () => {
    const short = playSspan(data, SEED, NOW, PERFECT, Infinity, 3000, "short");
    expect(checkSspanSession({ ...short, form: "standard" }, data)).toBe(false);
    const standard = playSspan(data, SEED, NOW, PERFECT, 9);
    expect(checkSspanSession({ ...standard, form: "short" }, data)).toBe(false);
  });

  it("the stored form passes the session schema", () => {
    const short = playSspan(data, SEED, NOW, PERFECT, 3, 3000, "short");
    expect(v.safeParse(sessionSchemaOf(SYMMETRY_SPAN_CORE), short).success).toBe(true);
  });
});

describe("normedIq", () => {
  it("matches estimateNormed's IQ for the same group and display", () => {
    const norms = data.scale.norms;
    if (!norms) throw new Error("the shipped scale has norms");
    const group = norms.reference.overall;
    // estimateNormed needs only the scores and display it reads.
    const figural = { scores: { iq: norms.scores.iq, deviation: { mean: 50, sd: 10 } }, display: norms.display } as Norms;
    const { zMin, zMax } = norms.display;
    // θ for a z beyond each display bound, as well as values inside them.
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

  it("marks a value at or beyond the display bounds as at or below / at or above, also with an open interval end", () => {
    const norms = data.scale.norms;
    if (!norms) throw new Error("the shipped scale has norms");
    const group = norms.reference.overall;
    const { zMin, zMax } = norms.display;
    const { mean, sd } = norms.scores.iq;
    const low = normedIq(
      { theta: { value: group.mean + group.sd * (zMin - 0.5), bound: null }, lo: { value: -9, bound: "atOrBelow" }, hi: { value: 9, bound: null } },
      norms,
    );
    expect(low.value).toEqual({ value: Math.round(mean + sd * zMin), bound: "atOrBelow" });
    expect(low.lo).toEqual({ value: Math.round(mean + sd * zMin), bound: "atOrBelow" });
    const high = normedIq(
      { theta: { value: group.mean + group.sd * (zMax + 0.5), bound: null }, lo: { value: -9, bound: null }, hi: { value: 9, bound: "atOrAbove" } },
      norms,
    );
    expect(high.value).toEqual({ value: Math.round(mean + sd * zMax), bound: "atOrAbove" });
    expect(high.hi).toEqual({ value: Math.round(mean + sd * zMax), bound: "atOrAbove" });
    // Inside the bounds nothing is marked.
    expect(normedIq({ theta: { value: group.mean, bound: null }, lo: { value: -9, bound: null }, hi: { value: 9, bound: null } }, norms).value.bound).toBeNull();
  });
});

describe("sspanStarted (#75)", () => {
  const fresh = () => startSspanSession(data.manifest.dataVersion, 7, 0);
  it("is false through practice and at the first trial, ready", () => {
    expect(sspanStarted(fresh())).toBe(false);
    expect(sspanStarted(withProcessingLimit(fresh(), 3000))).toBe(false);
    // Without a limit the session has not left practice, whatever else it holds.
    expect(sspanStarted({ ...fresh(), current: { index: 0, attempt: 1, phase: "ready" } })).toBe(false);
  });
  it("is true once a trial has begun, restarted or finished", () => {
    const ready = withProcessingLimit(fresh(), 3000);
    expect(sspanStarted(withPhase(ready, "presenting"))).toBe(true);
    expect(sspanStarted(restartTrial(withPhase(ready, "presenting"), data))).toBe(true);
    expect(sspanStarted(playSspan(data, 7, 0, PERFECT, 1))).toBe(true);
  });
});
