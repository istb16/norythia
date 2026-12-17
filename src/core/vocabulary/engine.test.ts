import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { sessionSchemaOf } from "../battery/schema.ts";
import { correctEstimate } from "../irt/correction.ts";
import {
  checkVocabSession,
  choose,
  computeVocabResult,
  finishPractice,
  markClock,
  markHidden,
  MAX_EVENT_COUNT,
  showWord,
  startTest,
  startVocabSession,
  timeOut,
  vocabKeepsProgress,
  vocabPathKey,
  vocabStepId,
  type VocabSession,
} from "./engine.ts";
import { VOCABULARY_CORE } from "./definition.ts";
import { answerIndex, formWords } from "./schemas.ts";
import { CORRECT, firstRight, playVocab, vocabShippedFiles, WRONG } from "./testing.ts";

const data = vocabShippedFiles();
const NOW = Date.UTC(2026, 11, 15, 9);
const SEED = 7;

function running(): VocabSession {
  return startTest(finishPractice(startVocabSession(data.manifest.dataVersion, SEED, NOW)));
}

describe("the sitting", () => {
  it("goes from practice to ready to running, and only forward", () => {
    const fresh = startVocabSession(data.manifest.dataVersion, SEED, NOW);
    expect(fresh.phase).toBe("practice");
    expect(startTest(fresh)).toBe(fresh);
    const ready = finishPractice(fresh);
    expect(ready.phase).toBe("ready");
    expect(finishPractice(ready)).toBe(ready);
    expect(startTest(ready).phase).toBe("running");
    expect(showWord(ready, data, NOW)).toBe(ready);
  });

  it("writes a shown word's times once, and shows the next word only after the current one is recorded", () => {
    const shown = showWord(running(), data, NOW + 2000.7);
    expect(shown.shown).toEqual({ index: 0, startedAt: NOW + 2000, deadlineAt: NOW + 2000 + data.model.deadlineMs });
    expect(showWord(shown, data, NOW + 5000)).toBe(shown);
    const next = choose(shown, data, 1, 1234.9);
    expect(next.responses).toEqual([{ choice: 1, rtMs: 1234 }]);
    expect(next.shown).toBeNull();
    expect(showWord(next, data, NOW + 9000).shown?.index).toBe(1);
  });

  it("records a choice at or after the deadline as a timeout, and refuses choices outside the options or without a word", () => {
    const shown = showWord(running(), data, NOW);
    expect(choose(shown, data, 0, data.model.deadlineMs).responses).toEqual([{ choice: null, rtMs: data.model.deadlineMs }]);
    expect(choose(shown, data, 0, data.model.deadlineMs - 0.5).responses).toEqual([{ choice: 0, rtMs: data.model.deadlineMs - 1 }]);
    expect(choose(shown, data, 4, 100)).toBe(shown);
    expect(choose(shown, data, -1, 100)).toBe(shown);
    expect(choose(shown, data, 0, -1)).toBe(shown);
    expect(choose(shown, data, 0, NaN)).toBe(shown);
    expect(choose(running(), data, 0, 100).responses).toEqual([]);
    expect(timeOut(running(), data).responses).toEqual([]);
  });

  it("finishes after the last word", () => {
    const done = playVocab(data, SEED, NOW);
    expect(done.status).toBe("finished");
    expect(done.phase).toBe("finished");
    expect(done.responses).toHaveLength(30);
    expect(done.shown).toBeNull();
    expect(showWord(done, data, NOW)).toBe(done);
  });

  it("counts hidden tabs and clock anomalies only while a word is shown, up to the cap", () => {
    const between = running();
    expect(markHidden(between)).toBe(between);
    let shown = showWord(between, data, NOW);
    shown = markClock(markHidden(shown));
    expect([shown.hidden, shown.clock]).toEqual([1, 1]);
    const capped = { ...shown, hidden: MAX_EVENT_COUNT };
    expect(markHidden(capped)).toBe(capped);
  });
});

describe("check", () => {
  it("accepts every state a sitting goes through", () => {
    let session = running();
    expect(checkVocabSession(startVocabSession(data.manifest.dataVersion, SEED, NOW), data)).toBe(true);
    for (let i = 0; i < 30; i++) {
      session = showWord(session, data, NOW + i * 5000);
      expect(checkVocabSession(session, data)).toBe(true);
      session = i % 3 === 0 ? timeOut(session, data) : choose(session, data, i % 4, 800);
      expect(checkVocabSession(session, data)).toBe(true);
    }
    expect(session.status).toBe("finished");
  });

  it.each([
    ["a response before the test starts", (s: VocabSession) => ({ ...finishPractice(startVocabSession(s.dataVersion, SEED, NOW)), responses: [{ choice: 0, rtMs: 1 }] })],
    ["a shown word that is not the next one", (s: VocabSession) => ({ ...s, shown: { index: 1, startedAt: NOW, deadlineAt: NOW + data.model.deadlineMs } })],
    ["a deadline that is not start + limit", (s: VocabSession) => ({ ...s, shown: { index: 0, startedAt: NOW, deadlineAt: NOW + 1 } })],
    ["a timeout before the deadline", (s: VocabSession) => ({ ...s, responses: [{ choice: null, rtMs: 10 }] })],
    ["a choice at the deadline", (s: VocabSession) => ({ ...s, responses: [{ choice: 0, rtMs: data.model.deadlineMs }] })],
    ["a choice outside the options", (s: VocabSession) => ({ ...s, responses: [{ choice: 4, rtMs: 10 }] })],
    ["a finished status while running", (s: VocabSession) => ({ ...s, status: "finished" as const })],
    ["a finished phase with words left", (s: VocabSession) => ({ ...s, phase: "finished" as const, status: "finished" as const })],
    ["a fractional seed", (s: VocabSession) => ({ ...s, seed: 1.5 })],
    ["an event count above the cap", (s: VocabSession) => ({ ...s, clock: MAX_EVENT_COUNT + 1 })],
  ])("rejects %s", (_name, edit) => {
    expect(checkVocabSession(edit(running()) as VocabSession, data)).toBe(false);
  });
});

describe("head and progress", () => {
  it("names the step and changes the path key with every stored change", () => {
    const r = running();
    const shown = showWord(r, data, NOW);
    const answered = choose(shown, data, 0, 500);
    expect([vocabStepId(r), vocabStepId(shown), vocabStepId(answered)]).toEqual(["running.r0", "running.r0.shown", "running.r1"]);
    expect(vocabStepId(playVocab(data, SEED, NOW))).toBeNull();
    const keys = [r, shown, markHidden(shown), answered].map(vocabPathKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps progress forward only: responses, the shown word's times and the counts are never lost", () => {
    const r = running();
    const shown = showWord(r, data, NOW);
    const answered = choose(shown, data, 2, 900);
    expect(vocabKeepsProgress(r, shown)).toBe(true);
    expect(vocabKeepsProgress(shown, answered)).toBe(true);
    expect(vocabKeepsProgress(shown, markHidden(shown))).toBe(true);
    expect(vocabKeepsProgress(shown, r)).toBe(false);
    expect(vocabKeepsProgress(shown, showWord(r, data, NOW + 1))).toBe(false);
    expect(vocabKeepsProgress(answered, shown)).toBe(false);
    expect(vocabKeepsProgress(answered, { ...answered, responses: [{ choice: 1, rtMs: 900 }] })).toBe(false);
    expect(vocabKeepsProgress(markHidden(shown), shown)).toBe(false);
    expect(vocabKeepsProgress(r, finishPractice(startVocabSession(r.dataVersion, SEED, NOW)))).toBe(false);
  });
});

describe("result", () => {
  it("scores the correct choices and maps the summed-score EAP through the table", () => {
    for (const n of [0, 12, 30]) {
      const result = computeVocabResult(playVocab(data, SEED, NOW, { play: firstRight(n) }), data);
      expect(result.score).toBe(n);
      expect(result.total).toBe(30);
      const table = data.correction.forms.standard;
      expect(result.eap).toBe(table.scoreEap[n]);
      expect(result.corrected).toEqual(correctEstimate(table.scoreEap[n] as number, table, data.correction.theta));
    }
  });

  it("gives no corrected value before the sitting is finished", () => {
    expect(computeVocabResult(playVocab(data, SEED, NOW, { words: 10 }), data).corrected).toBeNull();
  });

  it("raises no flag for a calm sitting", () => {
    const result = computeVocabResult(playVocab(data, SEED, NOW, { rtMs: 2500 }), data);
    expect([result.timeouts.fires, result.fast.fires, result.interrupted.fires, result.retake]).toEqual([false, false, false, false]);
    expect(result.fast.meanMs).toBe(2500);
  });

  it("flags timeouts above the share, but not at it, and scores them 0", () => {
    const limit = Math.floor(30 * data.model.conditions.maxTimeoutShare);
    const at = computeVocabResult(playVocab(data, SEED, NOW, { play: (w, i) => (i < limit ? null : CORRECT(w, i)) }), data);
    expect([at.timeouts.timeouts, at.timeouts.fires, at.score]).toEqual([limit, false, 30 - limit]);
    const above = computeVocabResult(playVocab(data, SEED, NOW, { play: (w, i) => (i <= limit ? null : CORRECT(w, i)) }), data);
    expect([above.timeouts.timeouts, above.timeouts.fires]).toEqual([limit + 1, true]);
  });

  it("flags a mean response time below the threshold, but not at it", () => {
    const min = data.model.conditions.minMeanRtMs;
    expect(computeVocabResult(playVocab(data, SEED, NOW, { rtMs: min }), data).fast.fires).toBe(false);
    expect(computeVocabResult(playVocab(data, SEED, NOW, { rtMs: min - 1 }), data).fast.fires).toBe(true);
    // Timeouts do not enter the mean.
    const allOut = computeVocabResult(playVocab(data, SEED, NOW, { play: () => null }), data);
    expect([allOut.fast.answered, allOut.fast.meanMs, allOut.fast.fires, allOut.timeouts.fires]).toEqual([0, null, false, true]);
  });

  it("flags an interruption and a retake from the stored session", () => {
    const done = playVocab(data, SEED, NOW, { play: WRONG });
    expect(computeVocabResult({ ...done, hidden: 1 }, data).interrupted.fires).toBe(true);
    expect(computeVocabResult({ ...done, clock: 1 }, data).interrupted.fires).toBe(true);
    expect(computeVocabResult({ ...done, retake: true }, data).retake).toBe(true);
  });

  it("keeps every answer index on the word's own options", () => {
    for (const word of data.items.items) expect(answerIndex(word)).toBeGreaterThanOrEqual(0);
  });
});

describe("short form (#18)", () => {
  it("takes the odd-numbered words of the fixed order, in that order", () => {
    const short = formWords(data.items, "short");
    expect(short).toHaveLength(15);
    expect(short.map((w) => w.target)).toEqual(data.items.items.filter((_, i) => i % 2 === 0).map((w) => w.target));
    expect(startVocabSession(data.manifest.dataVersion, SEED, NOW, false, "short").form).toBe("short");
  });

  it("finishes after its 15 words, passes check, and maps its own summed score through its own table", () => {
    const short = playVocab(data, SEED, NOW, { form: "short", play: firstRight(9) });
    expect(short.status).toBe("finished");
    expect(short.responses).toHaveLength(15);
    expect(checkVocabSession(short, data)).toBe(true);
    const result = computeVocabResult(short, data);
    const table = data.correction.forms.short;
    expect(result.score).toBe(9);
    expect(result.total).toBe(15);
    expect(result.eap).toBe(table.scoreEap[9]);
    expect(result.corrected).toEqual(correctEstimate(table.scoreEap[9] as number, table, data.correction.theta));
  });

  it("scores each response against the short form's word, not the word at that position of the standard form", () => {
    // The second short word is the third word of the fixed order.
    const short = playVocab(data, SEED, NOW, { form: "short", play: (word, i) => (i === 1 ? answerIndex(word) : null) });
    expect(computeVocabResult(short, data).score).toBe(1);
  });

  it("is not the standard form: a short sitting stored as standard, or a standard one stored as short, fails check", () => {
    const short = playVocab(data, SEED, NOW, { form: "short" });
    expect(checkVocabSession({ ...short, form: "standard" }, data)).toBe(false);
    const standard = playVocab(data, SEED, NOW);
    expect(checkVocabSession({ ...standard, form: "short" }, data)).toBe(false);
  });

  it("the stored form passes the session schema", () => {
    const short = playVocab(data, SEED, NOW, { form: "short", words: 3 });
    expect(v.safeParse(sessionSchemaOf(VOCABULARY_CORE), short).success).toBe(true);
  });
});
