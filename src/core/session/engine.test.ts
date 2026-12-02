import * as v from "valibot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import correctionJson from "../../../public/data/correction.v1.json";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import { CorrectionFileSchema, ItemsFileSchema, ManifestSchema, ModelSchema } from "../data/schemas.ts";
import { correctEstimate } from "../irt/correction.ts";
import { logistic } from "../irt/model.ts";
import {
  answer,
  catBankFor,
  computeResult,
  currentItem,
  extendSession,
  formLength,
  maxFormMinutes,
  isFinished,
  nextItemId,
  isOutsideClaim,
  optionOrder,
  startSession,
  timeout,
  type Session,
  type SessionData,
} from "./engine.ts";
import { loadSession, saveSession } from "./storage.ts";

const DATA: SessionData = {
  manifest: v.parse(ManifestSchema, manifestJson),
  items: v.parse(ItemsFileSchema, itemsJson),
  model: v.parse(ModelSchema, modelJson),
  correction: v.parse(CorrectionFileSchema, correctionJson),
};

const NOW = Date.UTC(2026, 10, 30, 12);

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

/** Correct on steps 0, 1, 3, 4, 6, 7, …; wrong on every third. */
function scripted(step: number): boolean {
  return step % 3 !== 2;
}

function positionFor(session: Session, correct: boolean): number {
  const item = currentItem(session, DATA);
  if (!item) throw new Error("no current item");
  const order = optionOrder(session.seed, item.id);
  const key = order.indexOf(item.answerIndex);
  return correct ? key : (key + 1) % order.length;
}

function step(session: Session): Session {
  const n = session.responses.length;
  // At least `conditions.rapid.seconds`, so no step is a rapid answer.
  return answer(session, DATA, positionFor(session, scripted(n)), 3000 + n);
}

function runToEnd(session: Session): Session {
  let s = session;
  while (!isFinished(s)) s = step(s);
  return s;
}

/** Composite Simpson's rule on [lo, hi] with `nodes` (odd) nodes. */
function simpson(f: (x: number) => number, lo: number, hi: number, nodes: number): number {
  const n = nodes - 1;
  const h = (hi - lo) / n;
  let sum = f(lo) + f(hi);
  for (let i = 1; i < n; i++) {
    sum += (i % 2 === 1 ? 4 : 2) * f(lo + i * h);
  }
  return (sum * h) / 3;
}

/** Posterior mean and SD under N(0, 1), by Simpson integration independent of the EAP grid. */
function referenceEap(session: Session, data: SessionData): { mean: number; sd: number } {
  const bank = new Map(data.items.items.map((item) => [item.id, item]));
  const likelihood = (x: number) =>
    session.responses.reduce((acc, r) => {
      const item = bank.get(r.itemId);
      if (!item) throw new Error("unknown item");
      const p = item.c + (1 - item.c) * logistic(item.a * (x - item.b));
      return acc * (r.correct ? p : 1 - p);
    }, 1);
  const expect0 = (f: (x: number) => number) =>
    simpson((x) => (f(x) * Math.exp(-0.5 * x * x)) / Math.sqrt(2 * Math.PI), -8, 8, 4001);
  const z = expect0(likelihood);
  const mean = expect0((x) => x * likelihood(x)) / z;
  const second = expect0((x) => x * x * likelihood(x)) / z;
  return { mean, sd: Math.sqrt(second - mean * mean) };
}

describe("catBankFor", () => {
  it("reuses the bank for the same items and quadrature", () => {
    const bank = catBankFor(DATA);
    expect(catBankFor(DATA)).toBe(bank);
    // Another data object holding the same items and quadrature objects.
    expect(catBankFor({ items: DATA.items, model: { ...DATA.model } })).toBe(bank);
    expect(bank.grid).toHaveLength(DATA.model.quadrature.points);
  });

  it("builds a new bank for another quadrature on the same items", () => {
    const bank = catBankFor(DATA);
    const coarse = { ...DATA.model.quadrature, points: 41 };
    const other = catBankFor({ items: DATA.items, model: { ...DATA.model, quadrature: coarse } });
    expect(other).not.toBe(bank);
    expect(other.grid).toHaveLength(41);
    // Going back to the first grid never returns the coarse bank.
    expect(catBankFor(DATA).grid).toHaveLength(DATA.model.quadrature.points);
  });

  it("builds a new bank for an equal but distinct quadrature object", () => {
    // The cache holds the bank for the loaded quadrature object ...
    const bank = catBankFor(DATA);
    expect(catBankFor(DATA)).toBe(bank);
    // ... and a copy with equal values is matched by identity, not by value.
    const copy = catBankFor({ items: DATA.items, model: { ...DATA.model, quadrature: { ...DATA.model.quadrature } } });
    expect(copy).not.toBe(bank);
    expect(copy.grid).toEqual(bank.grid);
  });

  it("builds a new bank for another items list", () => {
    const bank = catBankFor(DATA);
    const items = { ...DATA.items, items: DATA.items.items.slice(0, 4) };
    const other = catBankFor({ items, model: DATA.model });
    expect(other).not.toBe(bank);
    expect(other.ids).toHaveLength(4);
    expect(catBankFor(DATA).ids).toHaveLength(DATA.items.items.length);
  });
});

describe("engine", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", new MemoryStorage());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("adaptive form", () => {
    const seed = 12345;
    // One item of each of the 64 structures, out of the 128 items of the bank.
    expect(DATA.items.items).toHaveLength(128);
    expect(formLength(DATA, "standard")).toBe(64);
    // 64 × 30 s = 32 min; a part-minute rounds up.
    expect(maxFormMinutes(DATA, "standard")).toBe(32);
    expect(maxFormMinutes({ ...DATA, model: { ...DATA.model, timing: { ...DATA.model.timing, itemSeconds: 31 } } }, "standard")).toBe(34);

    const start = startSession(DATA, seed, NOW, "standard");
    expect(start.status).toBe("in-progress");
    expect(start.currentItemId).toBe(nextItemId(DATA, seed, "standard", []));

    let s = start;
    for (let i = 0; i < formLength(DATA, "standard"); i++) {
      expect(isFinished(s)).toBe(false);
      expect(s.currentItemId).toBe(nextItemId(DATA, seed, "standard", s.responses));
      s = step(s);
    }
    expect(isFinished(s)).toBe(true);
    expect(s.currentItemId).toBeNull();
    expect(nextItemId(DATA, seed, "standard", s.responses)).toBeNull();
    const byId = new Map(DATA.items.items.map((item) => [item.id, item]));
    const templates = s.responses.map((r) => byId.get(r.itemId)?.source.template);
    expect(new Set(templates).size).toBe(64);
    expect(s.responses.map((r) => r.correct)).toEqual(s.responses.map((_, i) => scripted(i)));
    expect(runToEnd(startSession(DATA, seed, NOW, "standard"))).toEqual(s);

    const result = computeResult(s, DATA);
    expect(result.itemCount).toBe(64);
    expect(result.correctCount).toBe(s.responses.filter((r) => r.correct).length);
    for (const key of ["band", "bandLo", "bandHi"]) expect(result).not.toHaveProperty(key);
  });

  it("chooses the next item from the answer", () => {
    // Over a few seeds, a right and a wrong first answer lead to different second items.
    const differs = [1, 2, 3, 4, 5].filter((seed) => {
      const start = startSession(DATA, seed, NOW, "standard");
      const right = answer(start, DATA, positionFor(start, true), 1000);
      const wrong = answer(start, DATA, positionFor(start, false), 1000);
      expect(right.currentItemId).toBe(nextItemId(DATA, seed, "standard", right.responses));
      expect(wrong.currentItemId).toBe(nextItemId(DATA, seed, "standard", wrong.responses));
      return right.currentItemId !== wrong.currentItemId;
    });
    expect(differs.length).toBeGreaterThan(0);
  });

  it("throws on responses the rule cannot replay", () => {
    const start = startSession(DATA, 1, NOW, "standard");
    const first = answer(start, DATA, 0, 1000).responses;
    expect(() => nextItemId(DATA, 1, "standard", [...first, ...first])).toThrow();
    expect(() =>
      nextItemId(DATA, 1, "standard", [{ itemId: "nope", optionIndex: 0, correct: false, rtMs: 1, timedOut: false }]),
    ).toThrow();
  });

  it("guessing reaches the estimate", () => {
    const done = runToEnd(startSession(DATA, 12345, NOW, "standard"));
    const result = computeResult(done, DATA);
    // Frozen from `referenceEap` (Simpson, 4001 nodes on [−8, 8]) with the shipped c = 0.25.
    expect(Math.abs(result.eap.theta - 0.14632341767)).toBeLessThan(1e-6);
    expect(Math.abs(result.eap.se - 0.27084662035)).toBeLessThan(1e-6);
    const ref = referenceEap(done, DATA);
    expect(Math.abs(result.eap.theta - ref.mean)).toBeLessThan(1e-6);
    expect(Math.abs(result.eap.se - ref.sd)).toBeLessThan(1e-6);

    // The same responses scored without guessing give a clearly different estimate.
    expect(DATA.items.items.every((item) => item.c > 0)).toBe(true);
    const noGuessing: SessionData = {
      ...DATA,
      items: { ...DATA.items, items: DATA.items.items.map((item) => ({ ...item, c: 0 })) },
    };
    expect(Math.abs(computeResult(done, noGuessing).eap.theta - result.eap.theta)).toBeGreaterThan(0.01);
  });

  it("optionOrder", () => {
    for (const seed of [1, 2, 3, 99, 0xffffffff]) {
      const start = startSession(DATA, seed, NOW, "standard");
      const item = currentItem(start, DATA);
      if (!item) throw new Error("no first item");
      const order = optionOrder(seed, item.id);
      expect([...order].sort()).toEqual([0, 1, 2, 3]);
      expect(optionOrder(seed, item.id)).toEqual(order);

      for (let p = 0; p < order.length; p++) {
        const r = answer(start, DATA, p, 500).responses[0];
        expect(r?.optionIndex).toBe(order[p]);
        expect(r?.correct).toBe(order[p] === item.answerIndex);
      }
    }
  });

  it("resume", () => {
    const uninterrupted = runToEnd(startSession(DATA, 777, NOW, "standard"));

    let s = startSession(DATA, 777, NOW, "standard");
    for (let i = 0; i < 5; i++) s = step(s);
    s = { ...s, currentElapsedMs: 4321 };
    expect(saveSession(s, NOW + 1000)).toBe(true);

    const loaded = loadSession(NOW + 2000, DATA);
    if (!loaded) throw new Error("session did not load");
    expect(loaded.currentItemId).toBe(s.currentItemId);
    expect(loaded.currentElapsedMs).toBe(4321);

    const finished = runToEnd(loaded);
    expect(finished.responses.map((r) => r.itemId)).toEqual(uninterrupted.responses.map((r) => r.itemId));
  });

  it("reload at every step reproduces the current item", () => {
    const seed = 9090;
    let s = startSession(DATA, seed, NOW, "standard");
    // Answers and timeouts mixed, so both are replayed.
    for (let n = 0; n < formLength(DATA, "standard"); n++) {
      expect(saveSession(s, NOW + n)).toBe(true);
      const loaded = loadSession(NOW + n, DATA);
      if (!loaded) throw new Error(`session did not load at step ${n}`);
      expect(loaded.currentItemId, `step ${n}`).toBe(s.currentItemId);
      expect(nextItemId(DATA, loaded.seed, loaded.mode, loaded.responses), `step ${n}`).toBe(s.currentItemId);
      s = n % 5 === 4 ? timeout(loaded, DATA) : step(loaded);
    }
    expect(isFinished(s)).toBe(true);
    expect(saveSession(s, NOW + 100)).toBe(true);
    expect(loadSession(NOW + 100, DATA)).toEqual({ ...s, updatedAt: NOW + 100 });
  });

  it("a continued session resumed after a timeout in the continuation reproduces its next item", () => {
    const seed = 4711;
    const short = runToEnd(startSession(DATA, seed, NOW, "short"));
    let s = extendSession(short, DATA, NOW + 1);
    s = step(s);
    s = timeout(s, DATA);
    expect(s.responses.at(-1)?.timedOut).toBe(true);
    expect(saveSession({ ...s, currentElapsedMs: 1234 }, NOW + 2)).toBe(true);
    const loaded = loadSession(NOW + 3, DATA);
    if (!loaded) throw new Error("session did not load");
    expect(loaded).toMatchObject({ mode: "standard", extended: true, currentElapsedMs: 1234 });
    expect(loaded.currentItemId).toBe(s.currentItemId);
    expect(nextItemId(DATA, seed, "standard", loaded.responses)).toBe(s.currentItemId);
    // Going on from the reloaded state equals going on without the reload.
    expect(runToEnd(loaded).responses).toEqual(runToEnd(s).responses);
  });

  it("recompute equals live", () => {
    const done = runToEnd(startSession(DATA, 4242, NOW, "standard"));
    const live = computeResult(done, DATA);
    expect(saveSession(done, NOW)).toBe(true);
    const loaded = loadSession(NOW + 1, DATA);
    if (!loaded) throw new Error("session did not load");
    expect(computeResult(loaded, DATA)).toEqual(live);
  });

  it("timeout", () => {
    const start = startSession(DATA, 5, NOW, "standard");
    const itemId = start.currentItemId;
    const after = timeout(start, DATA);
    expect(after.responses).toEqual([
      { itemId, optionIndex: null, correct: false, rtMs: DATA.model.timing.itemSeconds * 1000, timedOut: true },
    ]);
    expect(after.currentElapsedMs).toBe(0);
    // Replayed as an incorrect answer: the same next item as a wrong answer to it.
    const wrong = answer(start, DATA, positionFor(start, false), 1000);
    expect(after.currentItemId).toBe(wrong.currentItemId);
    expect(after.currentItemId).toBe(nextItemId(DATA, 5, "standard", after.responses));
  });

  describe("short form", () => {
    const shortLength = DATA.model.cat.shortItems;

    it("ends after the first shortItems items of the same selection", () => {
      expect(formLength(DATA, "short")).toBe(24);
      // 24 × 30 s = 12 min.
      expect(maxFormMinutes(DATA, "short")).toBe(12);
      const seed = 31337;
      const standard = runToEnd(startSession(DATA, seed, NOW, "standard")).responses.map((r) => r.itemId);
      const start = startSession(DATA, seed, NOW, "short");
      expect(start).toMatchObject({ mode: "short", extended: false, status: "in-progress" });
      const done = runToEnd(start);
      expect(done.responses).toHaveLength(shortLength);
      expect(done.responses.map((r) => r.itemId)).toEqual(standard.slice(0, shortLength));
      expect(done.currentItemId).toBeNull();
      expect(computeResult(done, DATA).itemCount).toBe(shortLength);
    });

    it("follows a modified shortItems", () => {
      const sixteen: SessionData = { ...DATA, model: { ...DATA.model, cat: { ...DATA.model.cat, shortItems: 16 } } };
      expect(formLength(sixteen, "short")).toBe(16);
      expect(maxFormMinutes(sixteen, "short")).toBe(8);
      const seed = 8;
      let s = startSession(sixteen, seed, NOW, "short");
      // Position 0 in 0.5 s on every item would be flagged as rapid and same-position; no flag is checked here.
      while (!isFinished(s)) s = answer(s, sixteen, 0, 500);
      expect(s.responses).toHaveLength(16);
      const extended = extendSession(s, sixteen, NOW + 1);
      expect(extended.currentItemId).toBe(nextItemId(sixteen, seed, "standard", s.responses));
    });

    it("formLength never exceeds the structure count when shortItems reaches or passes it", () => {
      const structures = formLength(DATA, "standard");
      for (const shortItems of [structures, structures + 1]) {
        const data: SessionData = { ...DATA, model: { ...DATA.model, cat: { ...DATA.model.cat, shortItems } } };
        expect(formLength(data, "short"), `shortItems ${shortItems}`).toBe(structures);
      }
      expect(structures).toBe(64);
    });

    it("extendSession continues with the rule's next item and ends with every structure", () => {
      const seed = 2024;
      const order = runToEnd(startSession(DATA, seed, NOW, "standard")).responses.map((r) => r.itemId);
      const short = runToEnd(startSession(DATA, seed, NOW, "short"));
      const extended = extendSession(short, DATA, NOW + 5000);
      expect(extended).toEqual({
        ...short,
        mode: "standard",
        extended: true,
        status: "in-progress",
        currentItemId: nextItemId(DATA, seed, "standard", short.responses),
        currentElapsedMs: 0,
        updatedAt: NOW + 5000,
      });
      const done = runToEnd(extended);
      expect(done.responses).toHaveLength(formLength(DATA, "standard"));
      expect(done.responses.map((r) => r.itemId)).toEqual(order);
      expect(done.extended).toBe(true);

      // The result is the one of a straight standard session with the same answers,
      // from the standard table; only the continuation flag differs.
      const straight = runToEnd(startSession(DATA, seed, NOW, "standard"));
      expect(straight.responses).toEqual(done.responses);
      const continued = computeResult(done, DATA);
      const direct = computeResult(straight, DATA);
      expect(continued).toEqual({ ...direct, outsideClaim: { ...direct.outsideClaim, extended: true } });
      expect(direct.outsideClaim.extended).toBe(false);
      const { correction } = DATA;
      expect(continued.corrected).toEqual(correctEstimate(continued.eap.theta, correction.forms.standard, correction.theta));
      expect(continued.corrected).not.toEqual(correctEstimate(continued.eap.theta, correction.forms.short, correction.theta));
    });

    it("extendSession leaves other sessions unchanged", () => {
      const standard = runToEnd(startSession(DATA, 3, NOW, "standard"));
      expect(extendSession(standard, DATA, NOW)).toBe(standard);
      const inProgress = step(startSession(DATA, 3, NOW, "short"));
      expect(extendSession(inProgress, DATA, NOW)).toBe(inProgress);
      const extended = extendSession(runToEnd(startSession(DATA, 3, NOW, "short")), DATA, NOW);
      expect(extendSession(extended, DATA, NOW)).toBe(extended);
      const extendedDone = runToEnd(extended);
      expect(extendSession(extendedDone, DATA, NOW)).toBe(extendedDone);
    });
  });

  describe("corrected result", () => {
    const { correction } = DATA;

    /** A finished session of `mode` answered by `correct(step)`. */
    function answered(mode: "standard" | "short", seed: number, correct: (n: number) => boolean): Session {
      let s = startSession(DATA, seed, NOW, mode);
      while (!isFinished(s)) s = answer(s, DATA, positionFor(s, correct(s.responses.length)), 3000);
      return s;
    }

    it("a straight standard session uses the standard table and is inside the claim", () => {
      const done = runToEnd(startSession(DATA, 99, NOW, "standard"));
      const result = computeResult(done, DATA);
      expect(result.corrected).toEqual(correctEstimate(result.eap.theta, correction.forms.standard, correction.theta));
      expect(result.outsideClaim).toEqual({
        extended: false,
        timedOut: false,
        rapid: false,
        unanswered: false,
        samePosition: false,
        retake: false,
      });
      expect(isOutsideClaim(result)).toBe(false);
    });

    it("a short session uses the short table", () => {
      const done = runToEnd(startSession(DATA, 99, NOW, "short"));
      const result = computeResult(done, DATA);
      expect(result.corrected).toEqual(correctEstimate(result.eap.theta, correction.forms.short, correction.theta));
      expect(result.corrected).not.toEqual(correctEstimate(result.eap.theta, correction.forms.standard, correction.theta));
    });

    it("moves the all-correct and near-chance short results farther from 0 than the EAP", () => {
      for (const [label, rule] of [
        ["all correct", () => true],
        ["one in four correct", (n: number) => n % 4 === 0],
      ] as const) {
        const result = computeResult(answered("short", 4242, rule), DATA);
        const corrected = result.corrected;
        if (!corrected) throw new Error(`${label}: no corrected value`);
        expect(Math.abs(corrected.theta.value), label).toBeGreaterThan(Math.abs(result.eap.theta));
        expect(Math.sign(corrected.theta.value), label).toBe(Math.sign(result.eap.theta));
      }
    });

    it("a just-continued session has no corrected value and keeps the EAP and counts", () => {
      const short = runToEnd(startSession(DATA, 7, NOW, "short"));
      const extended = extendSession(short, DATA, NOW + 1);
      expect(extended.mode).toBe("standard");
      const before = computeResult(short, DATA);
      const after = computeResult(extended, DATA);
      expect(after.corrected).toBeNull();
      expect(after.eap).toEqual(before.eap);
      expect([after.itemCount, after.correctCount, after.medianRtMs]).toEqual([before.itemCount, before.correctCount, before.medianRtMs]);
      expect(after.outsideClaim.extended).toBe(true);
    });

    it("a non-finite EAP gives no corrected value, without throwing", () => {
      const done = runToEnd(startSession(DATA, 5, NOW, "short"));
      const broken: SessionData = {
        ...DATA,
        items: { ...DATA.items, items: DATA.items.items.map((item) => ({ ...item, a: Number.NaN })) },
      };
      const result = computeResult(done, broken);
      expect(Number.isFinite(result.eap.theta)).toBe(false);
      expect(result.corrected).toBeNull();
    });

    it("flags a session with a timed-out item", () => {
      let s = startSession(DATA, 11, NOW, "short");
      s = timeout(s, DATA);
      s = runToEnd(s);
      const result = computeResult(s, DATA);
      expect(result.outsideClaim).toEqual({
        extended: false,
        timedOut: true,
        rapid: false,
        unanswered: false,
        samePosition: false,
        retake: false,
      });
      expect(isOutsideClaim(result)).toBe(true);
      expect(result.corrected).not.toBeNull();
      expect(computeResult(runToEnd(startSession(DATA, 11, NOW, "short")), DATA).outsideClaim.timedOut).toBe(false);
    });
  });

  describe("administration conditions", () => {
    type Move = { readonly position: number; readonly rtMs: number } | "timeout";

    /** Answers to the end with `move(step, previousPosition)`. */
    function drive(session: Session, move: (n: number, previous: number | null) => Move): Session {
      let s = session;
      let previous: number | null = null;
      while (!isFinished(s)) {
        const m = move(s.responses.length, previous);
        if (m === "timeout") {
          s = timeout(s, DATA);
          previous = null;
        } else {
          s = answer(s, DATA, m.position, m.rtMs);
          previous = m.position;
        }
      }
      return s;
    }

    /** A position other than `previous`, so the default steps never extend a run. */
    function other(previous: number | null): number {
      return previous === 1 ? 2 : 1;
    }

    const clean = { extended: false, timedOut: false, rapid: false, unanswered: false, samePosition: false, retake: false };

    it("a session answered by `step` is inside the claim on both forms", () => {
      for (const mode of ["short", "standard"] as const) {
        const result = computeResult(runToEnd(startSession(DATA, 99, NOW, mode)), DATA);
        expect(result.outsideClaim, mode).toEqual(clean);
        expect(isOutsideClaim(result), mode).toBe(false);
      }
    });

    it("retake defaults to false, follows the parameter and survives extendSession", () => {
      expect(startSession(DATA, 1, NOW, "short").retake).toBe(false);
      const retake = startSession(DATA, 1, NOW, "short", true);
      expect(retake.retake).toBe(true);
      expect(retake.completedDay).toBeNull();
      const done = { ...runToEnd(retake), completedDay: 20_000 };
      const extended = extendSession(done, DATA, NOW + 1);
      expect(extended.extended).toBe(true);
      expect(extended.retake).toBe(true);
      expect(extended.completedDay).toBe(20_000);
      expect(extendSession(runToEnd(startSession(DATA, 1, NOW, "short")), DATA, NOW).completedDay).toBeNull();
    });

    it("reports the rapid count and threshold", () => {
      const s = drive(startSession(DATA, 21, NOW, "short"), (n, prev) => ({
        position: other(prev),
        rtMs: n < 6 ? 2999 : 3000,
      }));
      const result = computeResult(s, DATA);
      expect(result.patterns).toEqual({
        rapid: { count: 6, threshold: 6 },
        unanswered: { count: 0, threshold: 6 },
        samePosition: { run: 1, threshold: 13 },
      });
      expect(result.outsideClaim).toEqual({ ...clean, rapid: true });
    });

    it("reports the unanswered count and threshold, with the timeout flag", () => {
      const s = drive(startSession(DATA, 22, NOW, "short"), (n, prev) =>
        n < 6 ? "timeout" : { position: other(prev), rtMs: 4000 },
      );
      const result = computeResult(s, DATA);
      expect(result.patterns).toEqual({
        rapid: { count: 0, threshold: 6 },
        unanswered: { count: 6, threshold: 6 },
        samePosition: { run: 1, threshold: 13 },
      });
      expect(result.outsideClaim).toEqual({ ...clean, timedOut: true, unanswered: true });
    });

    it("reports the longest run of one display position", () => {
      const s = drive(startSession(DATA, 23, NOW, "short"), (n, prev) => ({
        position: n < 13 ? 3 : other(prev),
        rtMs: 4000,
      }));
      const result = computeResult(s, DATA);
      expect(result.patterns).toEqual({
        rapid: { count: 0, threshold: 6 },
        unanswered: { count: 0, threshold: 6 },
        samePosition: { run: 13, threshold: 13 },
      });
      expect(result.outsideClaim).toEqual({ ...clean, samePosition: true });
    });

    it("a continued short form is judged over all its answers with the standard thresholds", () => {
      const rapidFirst = (count: number) => (n: number, prev: number | null) => ({
        position: other(prev),
        rtMs: n < count ? 1000 : 4000,
      });
      for (const [count, flagged] of [
        [6, false],
        [16, true],
      ] as const) {
        const short = drive(startSession(DATA, 24, NOW, "short"), rapidFirst(count));
        const done = drive(extendSession(short, DATA, NOW + 1), (n, prev) => rapidFirst(count)(n, prev));
        const result = computeResult(done, DATA);
        expect(result.patterns.rapid, `${count}`).toEqual({ count, threshold: 16 });
        expect(result.outsideClaim, `${count}`).toEqual({ ...clean, extended: true, rapid: flagged });
      }
    });

    it("flags overlapping conditions together", () => {
      const both = computeResult(
        drive(startSession(DATA, 25, NOW, "short"), () => ({ position: 0, rtMs: 500 })),
        DATA,
      );
      expect(both.outsideClaim).toEqual({ ...clean, rapid: true, samePosition: true });

      const short = runToEnd(startSession(DATA, 26, NOW, "short", true));
      const extendedRetake = computeResult(runToEnd(extendSession(short, DATA, NOW + 1)), DATA);
      expect(extendedRetake.outsideClaim).toEqual({ ...clean, extended: true, retake: true });
      expect(isOutsideClaim(extendedRetake)).toBe(true);

      const allTimedOut = computeResult(
        drive(startSession(DATA, 27, NOW, "short"), () => "timeout"),
        DATA,
      );
      expect(allTimedOut.outsideClaim).toEqual({ ...clean, timedOut: true, unanswered: true });
      expect(allTimedOut.patterns.samePosition.run).toBe(0);
    });

    it("each flag alone makes the interval indicative", () => {
      for (const key of ["rapid", "unanswered", "samePosition", "retake"] as const) {
        expect(isOutsideClaim({ outsideClaim: { ...clean, [key]: true } }), key).toBe(true);
      }
      expect(isOutsideClaim({ outsideClaim: clean })).toBe(false);
    });
  });

  it("unchanged when there is nothing to answer", () => {
    const s = startSession(DATA, 9, NOW, "standard");
    expect(answer(s, DATA, 4, 0)).toBe(s);
    expect(answer(s, DATA, -1, 0)).toBe(s);

    const done = runToEnd(s);
    expect(isFinished(done)).toBe(true);
    expect(answer(done, DATA, 0, 0)).toBe(done);
    expect(timeout(done, DATA)).toBe(done);
  });
});
