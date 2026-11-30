import * as v from "valibot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import scaleJson from "../../../public/data/scale.v1.json";
import { RESULT_TTL_MS, SESSION_TTL_MS } from "../../config.ts";
import { ItemsFileSchema, ManifestSchema, ModelSchema, ScaleSchema } from "../data/schemas.ts";
import { answer, startSession, type Session, type SessionData, type SessionResponse } from "./engine.ts";
import {
  PREFS_KEY,
  SESSION_KEY,
  checkAgainstBank,
  clearAll,
  loadPrefs,
  loadSession,
  peekSession,
  purgeExpired,
  saveSession,
  savePrefs,
  type DiscardReason,
} from "./storage.ts";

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

let store: MemoryStorage;

function inProgress(): Session {
  let s = startSession(DATA, 31, NOW);
  for (let i = 0; i < 3; i++) s = answer(s, DATA, 0, 2000);
  return s;
}

function finished(): Session {
  return { ...inProgress(), status: "finished", currentItemId: null };
}

/** A finished session with `count` correct answers to the first bank items. */
function finishedWith(count: number): Session {
  const bank = DATA.items.items;
  if (bank.length <= count) throw new Error("bank too small for the fixture");
  return {
    ...inProgress(),
    updatedAt: NOW,
    status: "finished",
    currentItemId: null,
    responses: bank.slice(0, count).map((item) => ({
      itemId: item.id,
      optionIndex: item.answerIndex,
      correct: true,
      rtMs: 1000,
      timedOut: false,
    })),
  };
}

/** A bank item `finishedWith` never uses. */
function unusedItemId(): string {
  const last = DATA.items.items.at(-1);
  if (!last) throw new Error("empty bank");
  return last.id;
}

function writeRaw(session: unknown): void {
  store.setItem(SESSION_KEY, JSON.stringify(session));
}

describe("storage", () => {
  beforeEach(() => {
    store = new MemoryStorage();
    vi.stubGlobal("localStorage", store);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("round trip and discard", () => {
    const s = inProgress();
    expect(saveSession(s, NOW)).toBe(true);
    expect(loadSession(NOW, DATA)).toEqual({ ...s, updatedAt: NOW });

    store.setItem(SESSION_KEY, "{not json");
    const reasons: DiscardReason[] = [];
    expect(loadSession(NOW, DATA, (r) => reasons.push(r))).toBeNull();
    expect(store.getItem(SESSION_KEY)).toBeNull();

    writeRaw({ ...s, updatedAt: NOW, dataVersion: "other" });
    expect(loadSession(NOW, DATA, (r) => reasons.push(r))).toBeNull();
    expect(store.getItem(SESSION_KEY)).toBeNull();
    expect(reasons).toEqual(["invalid", "mismatch"]);

    saveSession(s, NOW);
    expect(savePrefs({ locale: "en" })).toBe(true);
    expect(loadPrefs()).toEqual({ locale: "en" });
    store.setItem("norythia.other", "1");
    store.setItem("unrelated", "1");
    clearAll();
    expect(store.getItem(SESSION_KEY)).toBeNull();
    expect(store.getItem(PREFS_KEY)).toBeNull();
    expect(store.getItem("norythia.other")).toBeNull();
    expect(store.getItem("unrelated")).toBe("1");
  });

  it("ttl", () => {
    const cases: [Session, number][] = [
      [inProgress(), SESSION_TTL_MS],
      [finished(), RESULT_TTL_MS],
    ];
    for (const [s, ttl] of cases) {
      saveSession(s, NOW);
      expect(loadSession(NOW + ttl - 1, DATA)).not.toBeNull();
      expect(loadSession(NOW + ttl + 1, DATA)).toBeNull();
      expect(store.getItem(SESSION_KEY)).toBeNull();
    }
    saveSession(inProgress(), NOW + 1);
    expect(loadSession(NOW, DATA)).toBeNull();
  });

  it("purge", () => {
    saveSession(inProgress(), NOW - SESSION_TTL_MS - 1);
    store.setItem("norythia.x", "1");
    store.setItem(PREFS_KEY, JSON.stringify({ locale: "ja" }));
    store.setItem("other.key", "1");
    purgeExpired(NOW);
    expect(store.getItem(SESSION_KEY)).toBeNull();
    expect(store.getItem("norythia.x")).toBeNull();
    expect(store.getItem(PREFS_KEY)).not.toBeNull();
    expect(store.getItem("other.key")).toBe("1");

    store.setItem(SESSION_KEY, JSON.stringify({ hello: "world" }));
    purgeExpired(NOW);
    expect(store.getItem(SESSION_KEY)).toBeNull();

    saveSession(inProgress(), NOW - 1000);
    purgeExpired(NOW);
    expect(store.getItem(SESSION_KEY)).not.toBeNull();
  });

  it("purge applies the result TTL and rejects future stamps", () => {
    const cases: [name: string, session: Session, savedAt: number, kept: boolean][] = [
      ["result just inside 1 h", finished(), NOW - RESULT_TTL_MS + 1, true],
      ["result just past 1 h", finished(), NOW - RESULT_TTL_MS - 1, false],
      // The in-progress TTL must not be applied to a result.
      ["result 2 h old", finished(), NOW - 2 * RESULT_TTL_MS, false],
      ["in progress 2 h old", inProgress(), NOW - 2 * RESULT_TTL_MS, true],
      ["in progress just inside 24 h", inProgress(), NOW - SESSION_TTL_MS + 1, true],
      ["in progress from the future", inProgress(), NOW + 1, false],
      ["result from the future", finished(), NOW + 1, false],
    ];
    for (const [name, session, savedAt, kept] of cases) {
      store.clear();
      saveSession(session, savedAt);
      purgeExpired(NOW);
      expect(store.getItem(SESSION_KEY) !== null, name).toBe(kept);
    }
  });

  it("peek", () => {
    expect(peekSession()).toBeNull();
    const s = inProgress();
    saveSession(s, NOW);
    expect(peekSession()).toEqual({
      seed: s.seed,
      dataVersion: s.dataVersion,
      status: "in-progress",
      responseCount: 3,
    });
    store.setItem(SESSION_KEY, "{not json");
    expect(peekSession()).toBeNull();

    const throwing = new MemoryStorage();
    throwing.getItem = () => {
      throw new DOMException("denied", "SecurityError");
    };
    vi.stubGlobal("localStorage", throwing);
    expect(peekSession()).toBeUndefined();
  });

  it("semantic check", () => {
    const base = { ...inProgress(), updatedAt: NOW };
    const [first, second] = base.responses;
    if (!first || !second) throw new Error("fixture needs responses");
    const limit = DATA.model.timing.itemSeconds * 1000;

    const bad: unknown[] = [
      { ...base, responses: [{ ...first, itemId: "zz99" }, second] },
      { ...base, responses: [first, { ...second, itemId: first.itemId }] },
      { ...base, responses: [{ ...first, optionIndex: 8, correct: false }, second] },
      { ...base, currentItemId: first.itemId },
      { ...base, currentElapsedMs: -1 },
      { ...base, currentElapsedMs: Number.NaN },
      { ...base, currentElapsedMs: limit + 1 },
    ];
    for (const session of bad) {
      writeRaw(session);
      expect(loadSession(NOW, DATA)).toBeNull();
      expect(store.getItem(SESSION_KEY)).toBeNull();
    }

    writeRaw({ ...base, currentElapsedMs: limit });
    expect(loadSession(NOW, DATA)).not.toBeNull();
  });

  it("semantic check: every rule on its own", () => {
    const base = { ...inProgress(), updatedAt: NOW };
    const answered = base.responses[0];
    if (!answered || answered.timedOut || answered.optionIndex === null) throw new Error("fixture");
    const timedOut: SessionResponse = {
      itemId: answered.itemId,
      optionIndex: null,
      correct: false,
      rtMs: 120_000,
      timedOut: true,
    };
    const withFirst = (r: SessionResponse): Session => ({ ...base, responses: [r, ...base.responses.slice(1)] });

    // Each fixture differs from a valid session in exactly one respect.
    const valid: Session[] = [
      base,
      withFirst(timedOut),
      finishedWith(DATA.model.stopping.maxItems),
    ];
    for (const s of valid) expect(checkAgainstBank(s, DATA)).toBe(true);

    const bad: [string, Session][] = [
      ["correct flipped", withFirst({ ...answered, correct: !answered.correct })],
      ["timed out with an option", withFirst({ ...timedOut, optionIndex: 0 })],
      ["timed out but correct", withFirst({ ...timedOut, correct: true })],
      ["answered without an option", withFirst({ ...answered, optionIndex: null })],
      ["fractional option", withFirst({ ...answered, optionIndex: 0.5 })],
      ["negative option", withFirst({ ...answered, optionIndex: -1, correct: false })],
      ["negative rt", withFirst({ ...answered, rtMs: -1 })],
      ["NaN rt", withFirst({ ...answered, rtMs: Number.NaN })],
      ["too many responses", finishedWith(DATA.model.stopping.maxItems + 1)],
      ["finished with a current item", { ...finishedWith(DATA.model.stopping.maxItems), currentItemId: unusedItemId() }],
      ["in progress without a current item", { ...base, currentItemId: null }],
      ["unknown current item", { ...base, currentItemId: "zz99" }],
      ["negative seed", { ...base, seed: -1 }],
      ["NaN seed", { ...base, seed: Number.NaN }],
      ["infinite seed", { ...base, seed: Number.POSITIVE_INFINITY }],
      ["other data version", { ...base, dataVersion: "other" }],
    ];
    for (const [name, s] of bad) {
      expect(checkAgainstBank(s, DATA), name).toBe(false);
    }

    // Through storage the bad ones are discarded (JSON turns NaN into null,
    // which the shape check rejects, so those cases also fail to load).
    for (const [name, s] of bad) {
      writeRaw(s);
      expect(loadSession(NOW, DATA), name).toBeNull();
      expect(store.getItem(SESSION_KEY), name).toBeNull();
    }
  });

  it("storage throws", () => {
    const throwing = new MemoryStorage();
    throwing.setItem(SESSION_KEY, JSON.stringify(inProgress()));
    const fail = () => {
      throw new DOMException("denied", "SecurityError");
    };
    throwing.getItem = fail;
    throwing.key = fail;
    throwing.setItem = fail;
    vi.stubGlobal("localStorage", throwing);

    expect(() => loadSession(NOW, DATA)).not.toThrow();
    expect(loadSession(NOW, DATA)).toBeNull();
    expect(() => loadPrefs()).not.toThrow();
    expect(() => purgeExpired(NOW)).not.toThrow();
    expect(() => saveSession(inProgress(), NOW)).not.toThrow();
    expect(saveSession(inProgress(), NOW)).toBe(false);
    expect(savePrefs({ locale: "ja" })).toBe(false);
    expect(() => clearAll()).not.toThrow();
  });
});
