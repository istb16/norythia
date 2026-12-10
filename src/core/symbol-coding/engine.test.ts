import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { sessionSchemaOf } from "../battery/schema.ts";
import { rngFor } from "../irt/rng.ts";
import { blockElapsed, seeBlock } from "./clock.ts";
import { isOutsideClaim, maxCalmResponses, scodeNotes } from "./conditions.ts";
import { digitAt, sequence } from "./content.ts";
import { SYMBOL_CODING_CORE } from "./definition.ts";
import {
  blockLimitMs,
  checkScodeSession,
  computeScodeResult,
  endBlock,
  finishPractice,
  markClock,
  markHidden,
  respond,
  scodeKeepsProgress,
  scodePathKey,
  scodeStepId,
  startBlock,
  startScodeSession,
  type ScodeSession,
} from "./engine.ts";
import type { ScData, ScModel } from "./schemas.ts";
import { CORRECT, playScode, scodeShippedFiles, WRONG } from "./testing.ts";

const data = scodeShippedFiles();
const LIMIT = blockLimitMs(data.model);
const NOW = Date.UTC(2026, 11, 10, 12);
const SEED = 2468;
const model = data.model;

const running = (now = NOW): ScodeSession => startBlock(finishPractice(startScodeSession(data.manifest.dataVersion, SEED, now)), model, now);
const withModel = (change: Partial<ScModel>): Pick<ScData, "model" | "scale"> => ({ ...data, model: { ...model, ...change } });

/** A running session holding responses at the given times, each correct. */
function at(times: readonly number[], m: Pick<ScModel, "blockSeconds" | "maxResponses"> = model): ScodeSession {
  let s = running();
  times.forEach((t, i) => (s = respond(s, m, digitAt(SEED, i), "k", t)));
  return s;
}

describe("a symbol coding sitting", () => {
  it("goes practice → ready → running → finished, writing the times once", () => {
    let s = startScodeSession(data.manifest.dataVersion, SEED, NOW);
    expect(s).toMatchObject({ phase: "practice", block: null, status: "in-progress" });
    expect(startBlock(s, model, NOW)).toBe(s);
    s = finishPractice(s);
    expect(s.phase).toBe("ready");
    s = startBlock(s, model, NOW + 0.7);
    expect(s.block).toEqual({ startedAt: NOW, deadlineAt: NOW + LIMIT, hidden: 0, clock: 0, responses: [] });
    // A second start changes nothing.
    expect(startBlock(s, model, NOW + 5000)).toBe(s);
    s = endBlock(s);
    expect(s).toMatchObject({ phase: "finished", status: "finished" });
    expect(checkScodeSession(s, data)).toBe(true);
  });

  it("records each response with its digit, time and input, and advances on a wrong digit too", () => {
    let s = running();
    s = respond(s, model, digitAt(SEED, 0), "k", 1500.6);
    s = respond(s, model, (digitAt(SEED, 1) % 9) + 1, "p", 2400);
    expect(s.block?.responses).toEqual([
      { digit: digitAt(SEED, 0), atMs: 1500, via: "k" },
      { digit: (digitAt(SEED, 1) % 9) + 1, atMs: 2400, via: "p" },
    ]);
    expect(computeScodeResult(endBlock(s), data).count).toBe(1);
  });

  it("refuses a digit outside 1–9 and an unknown input", () => {
    const s = running();
    for (const d of [0, 10, 1.5, Number.NaN]) expect(respond(s, model, d, "k", 1000)).toBe(s);
    expect(respond(s, model, 3, "x" as never, 1000)).toBe(s);
    expect(respond(startScodeSession("x", SEED, NOW), model, 3, "k", 1000).block).toBeNull();
  });
});

describe("the deadline", () => {
  it("records 89,999 and 89,999.9 ms at 89,999 and counts them", () => {
    for (const e of [89_999, 89_999.9]) {
      const s = respond(running(), model, digitAt(SEED, 0), "k", e);
      expect(s.block?.responses).toEqual([{ digit: digitAt(SEED, 0), atMs: 89_999, via: "k" }]);
      expect(computeScodeResult(endBlock(s), data).count).toBe(1);
    }
  });

  it("does not record at 90,000.0 or 90,001 ms", () => {
    for (const e of [90_000, 90_000.0, 90_001, Infinity]) expect(respond(running(), model, 1, "k", e).block?.responses).toEqual([]);
    expect(respond(running(), model, 1, "k", -1).block?.responses).toEqual([]);
  });

  it("stores a response whose rounded time is below the previous one at the previous time, counts it, and raises interrupted", () => {
    let s = respond(running(), model, digitAt(SEED, 0), "k", 89_999.5);
    s = respond(s, model, digitAt(SEED, 1), "k", 89_998.2);
    expect(s.block?.responses.map((r) => r.atMs)).toEqual([89_999, 89_999]);
    const result = computeScodeResult(endBlock(s), data);
    expect(result.count).toBe(2);
    expect(result.interrupted).toMatchObject({ quickSteps: 1, fires: true });
  });

  it("never stores an atMs of 90,000, whatever the elapsed times", () => {
    const rng = rngFor(1, "deadline");
    for (let run = 0; run < 200; run++) {
      let s = running();
      for (let i = 0; i < 20; i++) s = respond(s, model, 1 + Math.floor(rng() * 9), "k", LIMIT - 5 + rng() * 10);
      for (const r of s.block?.responses ?? []) expect(r.atMs).toBeLessThan(LIMIT);
      expect(checkScodeSession(s, data)).toBe(true);
    }
  });

  it("rejects a stored response at 90,000 in check", () => {
    const s = at([1000]);
    const bad = { ...s, block: { ...s.block!, responses: [{ digit: 1, atMs: LIMIT, via: "k" as const }] } };
    expect(checkScodeSession(bad, data)).toBe(false);
  });

  it("counts, on a session built by hand, the correct responses under 90,000", () => {
    const asked = sequence(SEED, 5);
    const responses = [
      { digit: asked[0] as number, atMs: 0, via: "k" as const },
      { digit: ((asked[1] as number) % 9) + 1, atMs: 500, via: "k" as const },
      { digit: asked[2] as number, atMs: 1000, via: "k" as const },
      { digit: asked[3] as number, atMs: 89_999, via: "k" as const },
    ];
    const s: ScodeSession = { ...running(), phase: "finished", status: "finished", block: { ...running().block!, responses } };
    expect(checkScodeSession(s, data)).toBe(true);
    expect(computeScodeResult(s, data).count).toBe(3);
  });
});

describe("the clock rule over this task's responses", () => {
  const TOL = model.clockToleranceMs;

  it("an anomaly in the middle raises interrupted and leaves the count as without it", () => {
    const answer = (s: ScodeSession, i: number, e: number) => respond(s, model, digitAt(SEED, i), "k", e);
    let calm = running();
    let odd = running();
    for (let i = 0; i < 10; i++) calm = answer(calm, i, 1000 * (i + 1));
    for (let i = 0; i < 5; i++) odd = answer(odd, i, 1000 * (i + 1));
    odd = markClock(odd);
    for (let i = 5; i < 10; i++) odd = answer(odd, i, 1000 * (i + 1));
    const a = computeScodeResult(endBlock(calm), data);
    const b = computeScodeResult(endBlock(odd), data);
    expect(b.count).toBe(a.count);
    expect(a.interrupted.fires).toBe(false);
    expect(b.interrupted).toMatchObject({ clock: 1, fires: true });
  });

  it("a reload keeps the stored responses, the next glyph and the deadline, raises interrupted, and later responses count", () => {
    const before = at([1000, 2000, 3000]);
    // The page sees the part again 10 s in: the elapsed time starts from the wall clock, not from 0.
    const seen = seeBlock(before.block!, LIMIT, NOW + 10_000, 0);
    expect(seen.clock.elapsed0).toBe(10_000);
    let after = markHidden(before);
    expect(after.block?.deadlineAt).toBe(NOW + LIMIT);
    expect(after.block?.responses).toEqual(before.block?.responses);
    const e = blockElapsed(after.block!, seen.clock, NOW + 11_000, 1000, TOL).elapsedMs;
    after = respond(after, model, digitAt(SEED, 3), "k", e);
    const result = computeScodeResult(endBlock(after), data);
    expect(result.count).toBe(4);
    expect(result.interrupted).toMatchObject({ hidden: 1, fires: true });
  });

  it("a reload after the deadline sees the whole time used, so the part ends with the stored responses", () => {
    const before = at([1000, 2000]);
    const seen = seeBlock(before.block!, LIMIT, NOW + LIMIT + 5000, 0);
    expect(seen.clock.elapsed0).toBe(LIMIT);
    expect(respond(before, model, 1, "k", seen.clock.elapsed0)).toBe(before);
    expect(computeScodeResult(endBlock(before), data).count).toBe(2);
  });

  it("caps hidden and clock at the storage bound", () => {
    let s = running();
    for (let i = 0; i < 120; i++) s = markClock(markHidden(s));
    expect(s.block).toMatchObject({ hidden: 99, clock: 99 });
    expect(markHidden(startScodeSession("x", 1, NOW)).block).toBeNull();
  });
});

describe("the response bound", () => {
  it("stores the 900th response and not the 901st, keeps running until the deadline, and raises capped", () => {
    const times = Array.from({ length: 905 }, (_, i) => i * 50);
    const s = at(times);
    expect(s.block?.responses).toHaveLength(900);
    expect(s.phase).toBe("running");
    const result = computeScodeResult(endBlock(s), data);
    expect(result.capped).toBe(true);
    expect(isOutsideClaim(result)).toBe(true);
    expect(scodeNotes(result)).toContain("capped");
  });

  it("with minStepMs 100, 900 responses 100 ms apart raise capped and not interrupted", () => {
    const d = withModel({ minStepMs: 100 });
    const s = at(Array.from({ length: 900 }, (_, i) => i * 100));
    expect(s.block?.responses.at(-1)?.atMs).toBe(89_900);
    const r = computeScodeResult(endBlock(s), d);
    expect(r.capped).toBe(true);
    expect(r.interrupted.fires).toBe(false);
  });

  it("with minStepMs 100, 899 responses 100 ms apart raise neither", () => {
    const d = withModel({ minStepMs: 100 });
    const r = computeScodeResult(endBlock(at(Array.from({ length: 899 }, (_, i) => i * 100))), d);
    expect(r.capped).toBe(false);
    expect(r.interrupted.fires).toBe(false);
  });

  it.each([100, 300, 400])("with minStepMs %i, ⌊89,999 / minStepMs⌋ + 2 responses always raise interrupted", (minStepMs) => {
    const d = withModel({ minStepMs });
    const n = maxCalmResponses(LIMIT, minStepMs) + 1;
    expect(n).toBe(Math.floor(89_999 / minStepMs) + 2);
    const rng = rngFor(minStepMs, "spread");
    for (let run = 0; run < 50; run++) {
      // Any n distinct-or-equal times below the limit, sorted.
      const times = Array.from({ length: n }, () => Math.floor(rng() * LIMIT)).sort((a, b) => a - b);
      const s = at(times, { blockSeconds: 90, maxResponses: 900 });
      expect(s.block?.responses).toHaveLength(Math.min(n, 900));
      expect(computeScodeResult(endBlock(s), d).interrupted.fires).toBe(true);
    }
    // The calm maximum itself fits without a short step.
    const calm = at(Array.from({ length: n - 1 }, (_, i) => i * minStepMs));
    expect(computeScodeResult(endBlock(calm), d).interrupted.quickSteps).toBe(0);
  });
});

describe("the flags", () => {
  it("raises accuracy with no response, not at the minimum, and one response under it", () => {
    const min = model.conditions.accuracy.min;
    expect(computeScodeResult(endBlock(running()), data).accuracy).toMatchObject({ total: 0, fires: true });
    // 10 responses: min × 10 correct is exactly the minimum.
    const correctAt = Math.round(min * 10);
    const play = (n: number) => playScode(data, SEED, NOW, { responses: 10, play: (asked, i) => (i < n ? asked : WRONG(asked, i)) });
    expect(computeScodeResult(play(correctAt), data).accuracy).toMatchObject({ correct: correctAt, total: 10, fires: false });
    expect(computeScodeResult(play(correctAt - 1), data).accuracy).toMatchObject({ correct: correctAt - 1, fires: true });
  });

  it("raises accuracy on every seed of a mashing sitting (random digits every 100 ms), and interrupted too", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = rngFor(seed, "mash");
      const s = playScode(data, seed, NOW, { responses: 900, stepMs: 100, firstMs: 0, play: () => 1 + Math.floor(rng() * 9) });
      const r = computeScodeResult(s, data);
      expect(r.accuracy.fires, `seed ${seed}`).toBe(true);
      // 100 ms is under minStepMs (300).
      expect(r.interrupted.fires, `seed ${seed}`).toBe(true);
    }
  });

  it("raises pointer for one keypad response among keyboard responses", () => {
    const s = playScode(data, SEED, NOW, { responses: 20, via: (i) => (i === 7 ? "p" : "k") });
    const r = computeScodeResult(s, data);
    expect(r.pointer).toBe(true);
    expect(scodeNotes(r)).toEqual(["pointer"]);
  });

  it("keeps every note of a keypad sitting that is also an accuracy and an interrupted sitting, in order", () => {
    const s = playScode(data, SEED, NOW, { responses: 30, stepMs: 100, play: WRONG, via: () => "p" });
    const r = computeScodeResult({ ...s, retake: true }, data);
    expect(scodeNotes(r)).toEqual(["accuracy", "interrupted", "pointer", "retake"]);
    expect(isOutsideClaim(r)).toBe(true);
  });

  it("a calm keyboard sitting has no note", () => {
    const r = computeScodeResult(playScode(data, SEED, NOW, { responses: 40, play: CORRECT }), data);
    expect(scodeNotes(r)).toEqual([]);
    expect(r.count).toBe(40);
  });

  it("each flag alone gives its own note", () => {
    const calm = playScode(data, SEED, NOW, { responses: 40 });
    const cases: [string, ScodeSession, Pick<ScData, "model" | "scale">][] = [
      ["accuracy", playScode(data, SEED, NOW, { responses: 40, play: WRONG }), data],
      ["interrupted", { ...calm, block: { ...calm.block!, hidden: 1 } }, data],
      ["capped", calm, withModel({ maxResponses: 40 })],
      ["pointer", playScode(data, SEED, NOW, { responses: 40, via: () => "p" }), data],
      ["retake", { ...calm, retake: true }, data],
    ];
    for (const [note, session, d] of cases) expect(scodeNotes(computeScodeResult(session, d)), note).toEqual([note]);
  });
});

describe("check", () => {
  const finished = () => playScode(data, SEED, NOW, { responses: 30 });
  const edit = (f: (s: ScodeSession) => ScodeSession) => checkScodeSession(f(finished()), data);
  const block = (s: ScodeSession) => s.block as NonNullable<ScodeSession["block"]>;

  it("accepts every shipped phase", () => {
    expect(checkScodeSession(startScodeSession("x", SEED, NOW), data)).toBe(true);
    expect(checkScodeSession(finishPractice(startScodeSession("x", SEED, NOW)), data)).toBe(true);
    expect(checkScodeSession(running(), data)).toBe(true);
    expect(checkScodeSession(finished(), data)).toBe(true);
  });

  it("rejects a moved deadline, a decreasing atMs, a 901st response, an unknown input and a digit out of range", () => {
    expect(edit((s) => ({ ...s, block: { ...block(s), deadlineAt: block(s).deadlineAt + 1 } }))).toBe(false);
    expect(edit((s) => ({ ...s, block: { ...block(s), responses: [...block(s).responses].reverse() } }))).toBe(false);
    const many = Array.from({ length: 901 }, (_, i) => ({ digit: 1, atMs: i * 10, via: "k" as const }));
    expect(edit((s) => ({ ...s, block: { ...block(s), responses: many } }))).toBe(false);
    expect(edit((s) => ({ ...s, block: { ...block(s), responses: [{ digit: 1, atMs: 0, via: "x" as never }] } }))).toBe(false);
    expect(edit((s) => ({ ...s, block: { ...block(s), responses: [{ digit: 0, atMs: 0, via: "k" }] } }))).toBe(false);
    expect(edit((s) => ({ ...s, block: { ...block(s), responses: [{ digit: 1, atMs: 0.5, via: "k" }] } }))).toBe(false);
    expect(edit((s) => ({ ...s, block: { ...block(s), hidden: 100 } }))).toBe(false);
  });

  it("rejects a phase that does not fit the timed part or the status", () => {
    expect(edit((s) => ({ ...s, phase: "running" }))).toBe(false);
    expect(edit((s) => ({ ...s, status: "in-progress" }))).toBe(false);
    expect(edit((s) => ({ ...s, phase: "ready" }))).toBe(false);
    expect(checkScodeSession({ ...running(), block: null }, data)).toBe(false);
    expect(edit((s) => ({ ...s, form: "short" as never }))).toBe(false);
    expect(edit((s) => ({ ...s, seed: 1.5 }))).toBe(false);
  });

  it("rejects a timed part before the timed part has begun, and a negative or fractional seed or start time", () => {
    const practice = startScodeSession(data.manifest.dataVersion, SEED, NOW);
    const ready = finishPractice(practice);
    expect(checkScodeSession(practice, data)).toBe(true);
    expect(checkScodeSession(ready, data)).toBe(true);
    expect(checkScodeSession({ ...ready, block: running().block }, data)).toBe(false);
    expect(checkScodeSession({ ...practice, block: running().block }, data)).toBe(false);
    expect(checkScodeSession({ ...running(), seed: -1 }, data)).toBe(false);
    const started = running();
    const timed = started.block as NonNullable<ScodeSession["block"]>;
    expect(checkScodeSession({ ...started, block: { ...timed, startedAt: 1.5, deadlineAt: 1.5 + LIMIT } }, data)).toBe(false);
    expect(checkScodeSession({ ...started, block: { ...timed, startedAt: -1, deadlineAt: LIMIT - 1 } }, data)).toBe(false);
  });

  it("keeps short steps: they raise interrupted and are not rejected", () => {
    const s = playScode(data, SEED, NOW, { responses: 30, stepMs: 50 });
    expect(checkScodeSession(s, data)).toBe(true);
    expect(computeScodeResult(s, data).interrupted.fires).toBe(true);
  });

  it("the stored schema has no age entry, so a session carrying one is rejected", () => {
    const schema = sessionSchemaOf<ScodeSession>(SYMBOL_CODING_CORE);
    const s = finished();
    expect(v.safeParse(schema, s).success).toBe(true);
    expect(v.safeParse(schema, { ...s, ageBand: 2 }).success).toBe(false);
    expect(v.safeParse(schema, { ...s, age: 30 }).success).toBe(false);
    expect(v.safeParse(schema, { ...s, block: { ...block(s), ageBand: 2 } }).success).toBe(false);
    expect(v.safeParse(schema, { ...s, block: { ...block(s), responses: [{ digit: 1, atMs: 0, via: "t" }] } }).success).toBe(false);
  });
});

describe("progress", () => {
  it("keeps every response, the times and the counts, and never goes back", () => {
    const a = at([1000, 2000]);
    const b = respond(a, model, digitAt(SEED, 2), "k", 3000);
    expect(scodeKeepsProgress(a, b)).toBe(true);
    expect(scodeKeepsProgress(b, a)).toBe(false);
    expect(scodeKeepsProgress(a, markHidden(a))).toBe(true);
    expect(scodeKeepsProgress(markHidden(a), a)).toBe(false);
    expect(scodeKeepsProgress(a, { ...a, block: { ...a.block!, startedAt: a.block!.startedAt - 1 } })).toBe(false);
    expect(scodeKeepsProgress(a, endBlock(a))).toBe(true);
    expect(scodeKeepsProgress(endBlock(a), a)).toBe(false);
    const fresh = startScodeSession("x", SEED, NOW);
    expect(scodeKeepsProgress(fresh, finishPractice(fresh))).toBe(true);
    expect(scodeKeepsProgress(finishPractice(fresh), fresh)).toBe(false);
  });

  it("two tabs starting the part keep one startedAt: a later start is not progress over the stored one", () => {
    const ready = finishPractice(startScodeSession("x", SEED, NOW));
    const first = startBlock(ready, model, NOW - 2000);
    const second = startBlock(ready, model, NOW);
    expect(scodeKeepsProgress(first, second)).toBe(false);
  });

  it("names the step and the history", () => {
    const a = at([1000]);
    expect(scodeStepId(a)).toBe("running.r1");
    expect(scodeStepId(endBlock(a))).toBeNull();
    expect(scodePathKey(a)).not.toBe(scodePathKey(at([1001])));
    expect(scodePathKey(a)).toBe(scodePathKey(at([1000])));
    expect(scodePathKey(a)).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe("the result", () => {
  it("reads the pooled value only for a finished sitting with norms", () => {
    const s = playScode(data, SEED, NOW, { responses: 45 });
    const r = computeScodeResult(s, data);
    expect(r.pooled?.z.kind).toBe("value");
    expect(computeScodeResult(at([1000]), data).pooled).toBeNull();
    expect(computeScodeResult(s, { ...data, scale: { ...data.scale, norms: null } }).pooled).toBeNull();
  });
});
