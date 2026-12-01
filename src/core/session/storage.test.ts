import * as v from "valibot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import correctionJson from "../../../public/data/correction.v1.json";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import { RESULT_TTL_MS, SESSION_TTL_MS } from "../../config.ts";
import { CorrectionFileSchema, ItemsFileSchema, ManifestSchema, ModelSchema } from "../data/schemas.ts";
import { answer, sessionForm, startSession, type Session, type SessionData, type SessionResponse } from "./engine.ts";
import { formOrder } from "./form.ts";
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

let store: MemoryStorage;

function inProgress(): Session {
  let s = startSession(DATA, SEED, NOW, "standard");
  for (let i = 0; i < 3; i++) s = answer(s, DATA, 0, 2000);
  return s;
}

const SEED = 31;
const FORM = formOrder(DATA.items.items, SEED, DATA.model.form.blockSize);
const TOTAL = DATA.items.items.length;

/** Correct answers to the first `count` items of `ids`. */
function correctAnswers(ids: readonly string[], count: number): SessionResponse[] {
  const bank = new Map(DATA.items.items.map((item) => [item.id, item]));
  return ids.slice(0, count).map((id) => {
    const item = bank.get(id);
    if (!item) throw new Error(`unknown item ${id}`);
    return { itemId: id, optionIndex: item.answerIndex, correct: true, rtMs: 1000, timedOut: false };
  });
}

/** A session with `count` correct answers that follow the form. */
function onForm(count: number, status: Session["status"] = count === TOTAL ? "finished" : "in-progress"): Session {
  return {
    ...startSession(DATA, SEED, NOW, "standard"),
    updatedAt: NOW,
    status,
    responses: correctAnswers(FORM, count),
    currentItemId: status === "finished" ? null : (FORM[count] ?? null),
  };
}

function finished(): Session {
  return onForm(TOTAL);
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
    const s = { ...inProgress(), currentElapsedMs: 2500 };
    saveSession(s, NOW);
    expect(peekSession()).toEqual({
      seed: s.seed,
      dataVersion: s.dataVersion,
      status: "in-progress",
      mode: "standard",
      currentElapsedMs: 2500,
      updatedAt: NOW,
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
      { ...base, responses: [{ ...first, optionIndex: 4, correct: false }, second] },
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
      rtMs: DATA.model.timing.itemSeconds * 1000,
      timedOut: true,
    };
    const withFirst = (r: SessionResponse): Session => ({ ...base, responses: [r, ...base.responses.slice(1)] });
    const unusedItemId = FORM[TOTAL - 1];
    if (unusedItemId === undefined) throw new Error("empty form");

    // Each fixture differs from a valid session in exactly one respect.
    const valid: Session[] = [base, withFirst(timedOut), onForm(0), onForm(TOTAL - 1), finished()];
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
      ["option out of range", withFirst({ ...answered, optionIndex: 4, correct: false })],
      ["too many responses", { ...finished(), responses: [...finished().responses, ...correctAnswers(FORM, 1)] }],
      ["finished with a current item", { ...finished(), currentItemId: unusedItemId }],
      ["finished early", onForm(TOTAL - 1, "finished")],
      ["finished with nothing answered", onForm(0, "finished")],
      ["in progress with every item answered", { ...onForm(TOTAL), status: "in-progress", currentItemId: unusedItemId }],
      ["in progress without a current item", { ...base, currentItemId: null }],
      ["current item not next in the form", { ...base, currentItemId: FORM[base.responses.length + 1] ?? null }],
      ["current item already answered", { ...base, currentItemId: FORM[0] ?? null }],
      ["responses out of order", { ...onForm(3), responses: correctAnswers([FORM[1], FORM[0], FORM[2]].map(String), 3) }],
      ["responses from another seed's form", { ...onForm(3), seed: SEED + 1 }],
      ["unknown current item", { ...base, currentItemId: "zz99" }],
      ["negative seed", { ...base, seed: -1 }],
      ["NaN seed", { ...base, seed: Number.NaN }],
      ["infinite seed", { ...base, seed: Number.POSITIVE_INFINITY }],
      ["other data version", { ...base, dataVersion: "other" }],
    ];
    for (const [name, s] of bad) {
      expect(checkAgainstBank(s, DATA), name).toBe(false);
    }

    // A bank whose size is not a multiple of the block size cannot form a
    // session; the check reports a mismatch instead of throwing.
    const unformable: SessionData = { ...DATA, model: { ...DATA.model, form: { blockSize: 6, shortBlocks: 3 } } };
    expect(TOTAL % 6).not.toBe(0);
    expect(() => sessionForm(unformable, SEED)).toThrow();
    expect(checkAgainstBank(onForm(0), unformable)).toBe(false);
    writeRaw(onForm(0));
    expect(loadSession(NOW, unformable)).toBeNull();
    expect(store.getItem(SESSION_KEY)).toBeNull();

    // Through storage the bad ones are discarded (JSON turns NaN into null,
    // which the shape check rejects, so those cases also fail to load).
    for (const [name, s] of bad) {
      writeRaw(s);
      expect(loadSession(NOW, DATA), name).toBeNull();
      expect(store.getItem(SESSION_KEY), name).toBeNull();
    }
  });

  it("old dataVersion and old result discarded", () => {
    // The data version shipped with the provisional 24-item bank.
    const previous = "2026.11.30-1";
    expect(previous).not.toBe(DATA.manifest.dataVersion);
    const cases: [string, Session][] = [
      ["in progress", { ...inProgress(), dataVersion: previous }],
      ["finished", { ...finished(), dataVersion: previous }],
    ];
    for (const [name, s] of cases) {
      saveSession(s, NOW);
      const reasons: DiscardReason[] = [];
      expect(loadSession(NOW + 1, DATA, (r) => reasons.push(r)), name).toBeNull();
      expect(reasons, name).toEqual(["mismatch"]);
      expect(store.getItem(SESSION_KEY), name).toBeNull();
    }
  });

  describe("short form and continuation", () => {
    const SHORT = DATA.model.form.shortBlocks * DATA.model.form.blockSize;

    /** A session of `mode` with `count` correct answers that follow the form. */
    function inMode(
      mode: Session["mode"],
      count: number,
      status: Session["status"],
      extended = false,
      data: SessionData = DATA,
    ): Session {
      return {
        ...startSession(data, SEED, NOW, mode),
        updatedAt: NOW,
        status,
        extended,
        responses: correctAnswers(FORM, count),
        currentItemId: status === "finished" ? null : (FORM[count] ?? null),
      };
    }

    it("loads a finished short session", () => {
      const s = inMode("short", SHORT, "finished");
      expect(checkAgainstBank(s, DATA)).toBe(true);
      saveSession(s, NOW);
      expect(loadSession(NOW + 1, DATA)).toEqual(s);
    });

    it("accepts a continuation in progress at the first and the last remaining item", () => {
      for (const count of [SHORT, TOTAL - 1]) {
        expect(checkAgainstBank(inMode("standard", count, "in-progress", true), DATA), String(count)).toBe(true);
      }
      expect(checkAgainstBank(inMode("standard", TOTAL, "finished", true), DATA)).toBe(true);
    });

    it("rejects sessions that do not fit their version", () => {
      const bad: [string, Session][] = [
        ["short with an answer past the short form", inMode("short", SHORT + 1, "in-progress")],
        ["short finished early", inMode("short", SHORT - 1, "finished")],
        ["short in progress past its end", { ...inMode("short", SHORT, "in-progress") }],
        ["extended short", inMode("short", SHORT, "finished", true)],
        ["extended before the short form ended", inMode("standard", SHORT - 1, "in-progress", true)],
      ];
      for (const [name, s] of bad) {
        expect(checkAgainstBank(s, DATA), name).toBe(false);
        writeRaw(s);
        expect(loadSession(NOW, DATA), name).toBeNull();
      }
    });

    it("follows a modified shortBlocks", () => {
      const two: SessionData = { ...DATA, model: { ...DATA.model, form: { ...DATA.model.form, shortBlocks: 2 } } };
      expect(checkAgainstBank(inMode("short", 16, "finished", false, two), two)).toBe(true);
      expect(checkAgainstBank(inMode("short", 24, "finished", false, two), two)).toBe(false);
      expect(checkAgainstBank(inMode("standard", 16, "in-progress", true, two), two)).toBe(true);
    });

    it("rejects data without a version", () => {
      const noMode: Partial<Session> = finished();
      delete noMode.mode;
      writeRaw(noMode);
      const reasons: DiscardReason[] = [];
      expect(loadSession(NOW + 1, DATA, (r) => reasons.push(r))).toBeNull();
      expect(reasons).toEqual(["invalid"]);
    });

    it("peek reports the version", () => {
      saveSession(inMode("short", SHORT, "finished"), NOW);
      expect(peekSession()).toMatchObject({ mode: "short", status: "finished", responseCount: SHORT });
    });
  });

  describe("sessions saved before the version was stored", () => {
    /** A finished 64-item session as the previous release wrote it. */
    function preUpdate(savedAt: number): Record<string, unknown> {
      const old: Partial<Session> = { ...finished(), dataVersion: "2026.11.30-4", updatedAt: savedAt };
      delete old.mode;
      delete old.extended;
      return old;
    }

    it("are kept at startup while unexpired, then discarded on load with a reason", () => {
      writeRaw(preUpdate(NOW - 1000));
      purgeExpired(NOW);
      expect(store.getItem(SESSION_KEY)).not.toBeNull();
      const reasons: DiscardReason[] = [];
      expect(loadSession(NOW, DATA, (r) => reasons.push(r))).toBeNull();
      expect(reasons).toEqual(["invalid"]);
      expect(store.getItem(SESSION_KEY)).toBeNull();
    });

    it("are removed at startup once expired", () => {
      writeRaw(preUpdate(NOW - RESULT_TTL_MS - 1));
      purgeExpired(NOW);
      expect(store.getItem(SESSION_KEY)).toBeNull();
    });

    it("junk without a usable envelope is removed at startup", () => {
      const junk: [string, unknown][] = [
        ["no updatedAt", { status: "finished" }],
        ["unknown status", { status: "paused", updatedAt: NOW - 1000 }],
        ["string updatedAt", { status: "finished", updatedAt: String(NOW - 1000) }],
        ["null updatedAt (non-finite in JSON)", { status: "finished", updatedAt: Number.POSITIVE_INFINITY }],
        ["an array", [1, 2, 3]],
        ["a number", 42],
      ];
      for (const [name, value] of junk) {
        writeRaw(value);
        purgeExpired(NOW);
        expect(store.getItem(SESSION_KEY), name).toBeNull();
      }
    });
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
