import * as v from "valibot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import scaleJson from "../../../public/data/scale.v1.json";
import { ItemsFileSchema, ManifestSchema, ModelSchema, ScaleSchema } from "../data/schemas.ts";
import {
  answer,
  bandOf,
  computeResult,
  currentItem,
  cutpointsOf,
  isFinished,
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
  scale: v.parse(ScaleSchema, scaleJson),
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

describe("engine", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", new MemoryStorage());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("full run deterministic", () => {
    const done = runToEnd(startSession(DATA, 12345, NOW));
    const again = runToEnd(startSession(DATA, 12345, NOW));
    expect(again).toEqual(done);

    expect(done.responses.map((r) => r.itemId)).toEqual([
      "i12", "i14", "i19", "i13", "i18", "i16", "i20", "i17",
      "i21", "i22", "i15", "i11", "i23", "i24", "i09", "i05",
    ]);
    expect(done.responses.map((r) => r.correct)).toEqual(done.responses.map((_, i) => scripted(i)));
    expect(done.currentItemId).toBeNull();
    const result = computeResult(done, DATA);
    expect(result.itemCount).toBe(16);
    expect(result.theta).toBeCloseTo(1.2185879564, 9);
    expect(result.se).toBeCloseTo(0.4907989122, 9);
  });

  it("shuffled key", () => {
    for (const seed of [1, 2, 3, 99, 0xffffffff]) {
      const start = startSession(DATA, seed, NOW);
      const item = currentItem(start, DATA);
      if (!item) throw new Error("no first item");
      const order = optionOrder(seed, item.id);
      expect([...order].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(optionOrder(seed, item.id)).toEqual(order);

      for (let p = 0; p < order.length; p++) {
        const r = answer(start, DATA, p, 500).responses[0];
        expect(r?.optionIndex).toBe(order[p]);
        if (order[p] === item.answerIndex) {
          expect(r?.correct).toBe(true);
          expect(r?.optionIndex).toBe(item.answerIndex);
        } else {
          expect(r?.correct).toBe(false);
        }
      }
      expect(order.filter((i) => i === item.answerIndex)).toHaveLength(1);
    }
  });

  it("resume", () => {
    const uninterrupted = runToEnd(startSession(DATA, 777, NOW));

    let s = startSession(DATA, 777, NOW);
    for (let i = 0; i < 5; i++) s = step(s);
    s = { ...s, currentElapsedMs: 4321 };
    expect(saveSession(s, NOW + 1000)).toBe(true);

    const loaded = loadSession(NOW + 2000, DATA);
    if (!loaded) throw new Error("session did not load");
    expect(loaded.currentItemId).toBe(s.currentItemId);
    expect(loaded.currentElapsedMs).toBe(4321);

    const answered = new Set(loaded.responses.map((r) => r.itemId));
    expect(answered.has(loaded.currentItemId ?? "")).toBe(false);

    const finished = runToEnd(loaded);
    const ids = finished.responses.map((r) => r.itemId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(uninterrupted.responses.map((r) => r.itemId));
  });

  it("bands", () => {
    const cuts = cutpointsOf(DATA.scale);
    expect(cuts).toEqual([-1.5, -0.5, 0.5, 1.5]);
    cuts.forEach((cut, i) => {
      expect(bandOf(cut, cuts)).toBe(i + 2);
      expect(bandOf(cut - 1e-9, cuts)).toBe(i + 1);
      expect(bandOf(cut + 1e-9, cuts)).toBe(i + 2);
    });
    expect([bandOf(-0.6, cuts), bandOf(0.6, cuts)]).toEqual([2, 4]);

    const result = computeResult(startSession(DATA, 1, NOW), DATA);
    expect(result.band).toBe(bandOf(result.theta, cuts));
    expect(result.bandLo).toBe(bandOf(result.lo, cuts));
    expect(result.bandHi).toBe(bandOf(result.hi, cuts));
  });

  it("recompute equals live", () => {
    const done = runToEnd(startSession(DATA, 4242, NOW));
    const live = computeResult(done, DATA);
    expect(saveSession(done, NOW)).toBe(true);
    const loaded = loadSession(NOW + 1, DATA);
    if (!loaded) throw new Error("session did not load");
    expect(computeResult(loaded, DATA)).toEqual(live);
  });

  it("timeout", () => {
    const start = startSession(DATA, 5, NOW);
    const itemId = start.currentItemId;
    const after = timeout(start, DATA);
    expect(after.responses).toEqual([
      { itemId, optionIndex: null, correct: false, rtMs: DATA.model.timing.itemSeconds * 1000, timedOut: true },
    ]);
    expect(after.currentItemId).not.toBe(itemId);
    expect(after.currentElapsedMs).toBe(0);
  });

  it("unchanged when there is nothing to answer", () => {
    const s = startSession(DATA, 9, NOW);
    expect(answer(s, DATA, 8, 0)).toBe(s);
    expect(answer(s, DATA, -1, 0)).toBe(s);

    const done = runToEnd(s);
    expect(isFinished(done)).toBe(true);
    expect(answer(done, DATA, 0, 0)).toBe(done);
    expect(timeout(done, DATA)).toBe(done);
  });

  it("stops early once the SE target is met", () => {
    const { minItems, maxItems } = DATA.model.stopping;
    expect(minItems).toBeLessThan(maxItems);
    const lenient: SessionData = {
      ...DATA,
      model: { ...DATA.model, stopping: { ...DATA.model.stopping, seTarget: 10 } },
    };

    let s = startSession(lenient, 12345, NOW);
    while (!isFinished(s)) {
      expect(s.responses.length).toBeLessThan(minItems);
      const item = currentItem(s, lenient);
      if (!item) throw new Error("no current item");
      s = answer(s, lenient, optionOrder(s.seed, item.id).indexOf(item.answerIndex), 1000);
    }
    expect(s.responses).toHaveLength(minItems);
    expect(s.currentItemId).toBeNull();
    expect(computeResult(s, lenient).itemCount).toBe(minItems);

    // With the shipped target the same run continues past the minimum.
    let shipped = startSession(DATA, 12345, NOW);
    for (let i = 0; i < minItems; i++) shipped = step(shipped);
    expect(isFinished(shipped)).toBe(false);
  });
});
