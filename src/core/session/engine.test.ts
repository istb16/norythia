import * as v from "valibot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import { ItemsFileSchema, ManifestSchema, ModelSchema } from "../data/schemas.ts";
import { logistic } from "../irt/model.ts";
import {
  answer,
  computeResult,
  currentItem,
  extendSession,
  formLength,
  maxFormMinutes,
  isFinished,
  optionOrder,
  startSession,
  timeout,
  type Session,
  type SessionData,
} from "./engine.ts";
import { formOrder } from "./form.ts";
import { loadSession, saveSession } from "./storage.ts";

const DATA: SessionData = {
  manifest: v.parse(ManifestSchema, manifestJson),
  items: v.parse(ItemsFileSchema, itemsJson),
  model: v.parse(ModelSchema, modelJson),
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
  return answer(session, DATA, positionFor(session, scripted(n)), 1000 + n);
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

describe("engine", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", new MemoryStorage());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fixed form", () => {
    const seed = 12345;
    const form = formOrder(DATA.items.items, seed, DATA.model.form.blockSize);
    expect(formLength(DATA, "standard")).toBe(64);
    // 64 × 30 s = 32 min; a part-minute rounds up.
    expect(maxFormMinutes(DATA, "standard")).toBe(32);
    expect(maxFormMinutes({ ...DATA, model: { ...DATA.model, timing: { ...DATA.model.timing, itemSeconds: 31 } } }, "standard")).toBe(34);
    expect(form).toHaveLength(formLength(DATA, "standard"));

    const start = startSession(DATA, seed, NOW, "standard");
    expect(start.status).toBe("in-progress");
    expect(start.currentItemId).toBe(form[0]);

    let s = start;
    for (let i = 0; i < formLength(DATA, "standard"); i++) {
      expect(isFinished(s)).toBe(false);
      expect(s.currentItemId).toBe(form[i]);
      s = step(s);
    }
    expect(isFinished(s)).toBe(true);
    expect(s.currentItemId).toBeNull();
    expect(s.responses.map((r) => r.itemId)).toEqual(form);
    expect(s.responses.map((r) => r.correct)).toEqual(s.responses.map((_, i) => scripted(i)));
    expect(runToEnd(startSession(DATA, seed, NOW, "standard"))).toEqual(s);

    const result = computeResult(s, DATA);
    expect(result.itemCount).toBe(64);
    expect(result.correctCount).toBe(s.responses.filter((r) => r.correct).length);
    for (const key of ["band", "bandLo", "bandHi"]) expect(result).not.toHaveProperty(key);
  });

  it("guessing reaches the estimate", () => {
    const done = runToEnd(startSession(DATA, 12345, NOW, "standard"));
    const result = computeResult(done, DATA);
    // Frozen from `referenceEap` (Simpson, 4001 nodes on [−8, 8]) with the shipped c = 0.25.
    expect(Math.abs(result.theta - 0.17816758856)).toBeLessThan(1e-6);
    expect(Math.abs(result.se - 0.34014086683)).toBeLessThan(1e-6);
    const ref = referenceEap(done, DATA);
    expect(Math.abs(result.theta - ref.mean)).toBeLessThan(1e-6);
    expect(Math.abs(result.se - ref.sd)).toBeLessThan(1e-6);

    // The same responses scored without guessing give a clearly different estimate.
    expect(DATA.items.items.every((item) => item.c > 0)).toBe(true);
    const noGuessing: SessionData = {
      ...DATA,
      items: { ...DATA.items, items: DATA.items.items.map((item) => ({ ...item, c: 0 })) },
    };
    expect(Math.abs(computeResult(done, noGuessing).theta - result.theta)).toBeGreaterThan(0.01);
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
    expect(after.currentItemId).toBe(formOrder(DATA.items.items, 5, DATA.model.form.blockSize)[1]);
    expect(after.currentElapsedMs).toBe(0);
  });

  describe("short form", () => {
    const shortLength = DATA.model.form.shortBlocks * DATA.model.form.blockSize;

    it("ends after the first shortBlocks blocks of the same order", () => {
      expect(formLength(DATA, "short")).toBe(24);
      // 24 × 30 s = 12 min.
      expect(maxFormMinutes(DATA, "short")).toBe(12);
      const seed = 31337;
      const standard = formOrder(DATA.items.items, seed, DATA.model.form.blockSize);
      const start = startSession(DATA, seed, NOW, "short");
      expect(start).toMatchObject({ mode: "short", extended: false, status: "in-progress" });
      const done = runToEnd(start);
      expect(done.responses).toHaveLength(shortLength);
      expect(done.responses.map((r) => r.itemId)).toEqual(standard.slice(0, shortLength));
      expect(done.currentItemId).toBeNull();
      expect(computeResult(done, DATA).itemCount).toBe(shortLength);
    });

    it("follows a modified shortBlocks", () => {
      const two: SessionData = { ...DATA, model: { ...DATA.model, form: { ...DATA.model.form, shortBlocks: 2 } } };
      expect(formLength(two, "short")).toBe(16);
      expect(maxFormMinutes(two, "short")).toBe(8);
      const seed = 8;
      const order = formOrder(DATA.items.items, seed, DATA.model.form.blockSize);
      let s = startSession(two, seed, NOW, "short");
      while (!isFinished(s)) s = answer(s, two, 0, 500);
      expect(s.responses).toHaveLength(16);
      const extended = extendSession(s, two, NOW + 1);
      expect(extended.currentItemId).toBe(order[16]);
    });

    it("formLength never exceeds the bank when shortBlocks reaches or passes its block count", () => {
      const all = DATA.items.items.length;
      const blocks = all / DATA.model.form.blockSize;
      for (const shortBlocks of [blocks, blocks + 1]) {
        const data: SessionData = { ...DATA, model: { ...DATA.model, form: { ...DATA.model.form, shortBlocks } } };
        expect(formLength(data, "short"), `shortBlocks ${shortBlocks}`).toBe(all);
      }
      expect(all).toBe(64);
    });

    it("extendSession continues at the next item and ends with the whole bank", () => {
      const seed = 2024;
      const order = formOrder(DATA.items.items, seed, DATA.model.form.blockSize);
      const short = runToEnd(startSession(DATA, seed, NOW, "short"));
      const extended = extendSession(short, DATA, NOW + 5000);
      expect(extended).toEqual({
        ...short,
        mode: "standard",
        extended: true,
        status: "in-progress",
        currentItemId: order[shortLength],
        currentElapsedMs: 0,
        updatedAt: NOW + 5000,
      });
      const done = runToEnd(extended);
      expect(done.responses).toHaveLength(formLength(DATA, "standard"));
      expect(done.responses.map((r) => r.itemId)).toEqual(order);
      expect(done.extended).toBe(true);

      // The result is the one of a straight standard session with the same answers.
      const straight = runToEnd(startSession(DATA, seed, NOW, "standard"));
      expect(straight.responses).toEqual(done.responses);
      expect(computeResult(done, DATA)).toEqual(computeResult(straight, DATA));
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
