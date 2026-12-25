import * as v from "valibot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import correctionJson from "../../../public/data/correction.v1.json";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import { DAY_MS, RESULT_TTL_MS, RETAKE_DAYS, SESSION_TTL_MS } from "../../config.ts";
import { CorrectionFileSchema, ItemsFileSchema, ManifestSchema, ModelSchema, OPTION_COUNT } from "../data/schemas.ts";
import { replayCat } from "../irt/cat.ts";
import { fnv1a64 } from "../irt/correction.ts";
import {
  answer,
  formLength,
  nextItemId,
  startSession,
  timeout,
  type Session,
  type SessionData,
  type SessionResponse,
} from "./engine.ts";
import {
  HISTORY_KEY,
  MAX_STORED_ITEM_ID_LENGTH,
  MAX_STORED_RESPONSES,
  PREFS_KEY,
  SESSION_KEY,
  checkAgainstBank,
  clearAll,
  loadPrefs,
  loadSession,
  pathKey,
  peekSession,
  purgeExpired,
  recentCompletion,
  recordCompletion,
  saveSession,
  savePrefs,
  utcDay,
  type DiscardReason,
} from "./storage.ts";

// The replay, wrapped so a test can see whether the check reached it.
vi.mock("../irt/cat.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../irt/cat.ts")>();
  return { ...actual, replayCat: vi.fn(actual.replayCat) };
});
// The hash behind the path key, wrapped so a test can see whether peek computed it.
vi.mock("../irt/correction.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../irt/correction.ts")>();
  return { ...actual, fnv1a64: vi.fn(actual.fnv1a64) };
});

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
const TOTAL = formLength(DATA, "standard");
const BANK = new Map(DATA.items.items.map((item) => [item.id, item]));

/** A correct answer to item `id`. */
function correctAnswer(id: string): SessionResponse {
  const item = BANK.get(id);
  if (!item) throw new Error(`unknown item ${id}`);
  return { itemId: id, optionIndex: item.answerIndex, correct: true, rtMs: 1000, timedOut: false };
}

/** Correct answers to `count` items chosen by the rule with `SEED` (the version does not change the path). */
function correctAnswers(count: number, data: SessionData = DATA): SessionResponse[] {
  const responses: SessionResponse[] = [];
  while (responses.length < count) {
    const id = nextItemId(data, SEED, "standard", responses);
    if (id === null) throw new Error("the rule ran out of items");
    responses.push(correctAnswer(id));
  }
  return responses;
}

/** The all-correct standard path of `SEED`. */
const FORM = correctAnswers(TOTAL).map((r) => r.itemId);

/** A session with `count` correct answers that follow the rule. */
function onForm(count: number, status: Session["status"] = count === TOTAL ? "finished" : "in-progress"): Session {
  return {
    ...startSession(DATA, SEED, NOW, "standard"),
    updatedAt: NOW,
    status,
    responses: correctAnswers(count),
    currentItemId: status === "finished" ? null : (FORM[count] ?? null),
  };
}

/** A standard session with `seed` and `count` correct answers on that seed's path. */
function withSeed(seed: number, count: number): Session {
  const responses: SessionResponse[] = [];
  while (responses.length < count) {
    const id = nextItemId(DATA, seed, "standard", responses);
    if (id === null) throw new Error("the rule ran out of items");
    responses.push(correctAnswer(id));
  }
  const status: Session["status"] = count === TOTAL ? "finished" : "in-progress";
  return {
    ...startSession(DATA, seed, NOW, "standard"),
    updatedAt: NOW,
    status,
    responses,
    currentItemId: status === "finished" ? null : nextItemId(DATA, seed, "standard", responses),
  };
}

/** The other item of the structure of `id`. */
function sibling(id: string): string {
  const item = BANK.get(id);
  const other = DATA.items.items.find((x) => x.source.template === item?.source.template && x.id !== id);
  if (!other) throw new Error(`no sibling of ${id}`);
  return other.id;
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
      ["result just inside its period", finished(), NOW - RESULT_TTL_MS + 1, true],
      ["result just past its period", finished(), NOW - RESULT_TTL_MS - 1, false],
      // Neither period may be applied to the other kind.
      ["result past the in-progress period", finished(), NOW - SESSION_TTL_MS - 1, true],
      ["in progress past its own period", inProgress(), NOW - SESSION_TTL_MS - 1, false],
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
      currentItemId: s.currentItemId,
      currentElapsedMs: 2500,
      updatedAt: NOW,
      responseCount: 3,
      pathKey: pathKey(s.responses),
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

  it("path key", () => {
    const start = startSession(DATA, SEED, NOW, "standard");
    const item = start.currentItemId ?? "";
    const wrongIndex = (DATA.items.items.find((i) => i.id === item)?.answerIndex ?? 0) === 0 ? 1 : 0;
    const timedOut = timeout(start, DATA).responses;
    const miss: SessionResponse = { itemId: item, optionIndex: wrongIndex, correct: false, rtMs: 1000, timedOut: false };
    const wrong = [miss];
    // The same next item, but different histories.
    expect(nextItemId(DATA, SEED, "standard", timedOut)).toBe(nextItemId(DATA, SEED, "standard", wrong));
    expect(pathKey(timedOut)).not.toBe(pathKey(wrong));
    // Another option on the same item, or another order, is another path.
    expect(pathKey(wrong)).not.toBe(pathKey([{ ...miss, optionIndex: (wrongIndex + 1) % OPTION_COUNT }]));
    const two = inProgress().responses.slice(0, 2);
    expect(pathKey(two)).not.toBe(pathKey([...two].reverse()));
    // Only the item, option and timeout enter it.
    const otherTime: SessionResponse = { ...miss, rtMs: 5, correct: true };
    expect(pathKey(wrong)).toBe(pathKey([otherTime]));
    expect(pathKey([])).toMatch(/^[0-9a-f]{16}$/);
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
    // Timeouts played through the engine: replayed as incorrect answers.
    let withTimeouts = timeout(startSession(DATA, SEED, NOW, "standard"), DATA);
    withTimeouts = answer(withTimeouts, DATA, 0, 2000);
    withTimeouts = timeout(withTimeouts, DATA);
    withTimeouts = { ...withTimeouts, updatedAt: NOW };
    expect(withTimeouts.responses.map((r) => r.timedOut)).toEqual([true, false, true]);
    const third = FORM[2] ?? "";

    // Each fixture differs from a valid session in exactly one respect.
    const valid: Session[] = [
      base,
      withTimeouts,
      onForm(0),
      onForm(TOTAL - 1),
      finished(),
      { ...onForm(10), extended: false },
      // The ends of the seed range.
      withSeed(0, 3),
      withSeed(0xffffffff, 3),
      withSeed(0xffffffff, TOTAL),
    ];
    for (const s of valid) expect(checkAgainstBank(s, DATA), `seed ${s.seed}, ${s.responses.length} answers`).toBe(true);
    for (const seed of [0, 0xffffffff]) {
      writeRaw(withSeed(seed, 3));
      expect(loadSession(NOW, DATA), `seed ${seed}`).toEqual(withSeed(seed, 3));
    }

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
      ["too many responses", { ...finished(), responses: [...finished().responses, correctAnswer(sibling(FORM[0] ?? ""))] }],
      ["finished with a current item", { ...finished(), currentItemId: unusedItemId }],
      ["finished early", onForm(TOTAL - 1, "finished")],
      ["finished with nothing answered", onForm(0, "finished")],
      ["in progress with every item answered", { ...onForm(TOTAL), status: "in-progress", currentItemId: unusedItemId }],
      ["in progress without a current item", { ...base, currentItemId: null }],
      ["current item not the rule's next", { ...onForm(3), currentItemId: FORM[4] ?? null }],
      ["current item the other version of the rule's next", { ...onForm(3), currentItemId: sibling(FORM[3] ?? "") }],
      ["current item already answered", { ...base, currentItemId: FORM[0] ?? null }],
      ["responses out of order", { ...onForm(3), responses: [FORM[1], FORM[0], FORM[2]].map((id) => correctAnswer(id ?? "")) }],
      ["an item that is not the rule's choice", { ...onForm(3), responses: [...correctAnswers(2), correctAnswer(sibling(third))] }],
      ["a structure given twice", { ...onForm(3), responses: [...correctAnswers(2), correctAnswer(sibling(FORM[0] ?? ""))] }],
      ["responses from another seed's path", { ...onForm(3), seed: SEED + 1 }],
      ["unknown current item", { ...base, currentItemId: "zz99" }],
      ["negative seed", { ...base, seed: -1 }],
      ["NaN seed", { ...base, seed: Number.NaN }],
      ["infinite seed", { ...base, seed: Number.POSITIVE_INFINITY }],
      ["non-integer seed", { ...base, seed: SEED + 0.5 }],
      ["seed above 0xFFFFFFFF", { ...base, seed: 2 ** 32 }],
      ["other data version", { ...base, dataVersion: "other" }],
    ];
    for (const [name, s] of bad) {
      expect(checkAgainstBank(s, DATA), name).toBe(false);
    }

    // Settings the rule cannot run with make the replay throw; the check
    // reports a mismatch instead of throwing.
    const unplayable: SessionData = { ...DATA, model: { ...DATA.model, cat: { ...DATA.model.cat, topK: 0 } } };
    expect(() => checkAgainstBank(onForm(3), unplayable)).not.toThrow();
    expect(checkAgainstBank(onForm(3), unplayable)).toBe(false);
    writeRaw(onForm(3));
    const reasons: DiscardReason[] = [];
    expect(loadSession(NOW, unplayable, (r) => reasons.push(r))).toBeNull();
    expect(reasons).toEqual(["mismatch"]);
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

  describe("size caps and the order of the checks", () => {
    it("discards an entry with more than MAX_STORED_RESPONSES responses as invalid, and peek returns null", () => {
      const filler = correctAnswer(FORM[0] ?? "");
      const oversized = { ...base(), responses: Array.from({ length: MAX_STORED_RESPONSES + 1 }, () => filler) };
      writeRaw(oversized);
      vi.mocked(replayCat).mockClear();
      vi.mocked(fnv1a64).mockClear();
      expect(peekSession()).toBeNull();
      expect(vi.mocked(fnv1a64)).not.toHaveBeenCalled();
      const reasons: DiscardReason[] = [];
      expect(loadSession(NOW, DATA, (r) => reasons.push(r))).toBeNull();
      expect(reasons).toEqual(["invalid"]);
      expect(vi.mocked(replayCat)).not.toHaveBeenCalled();
    });

    it("discards an item id longer than the cap as invalid", () => {
      const long = "x".repeat(MAX_STORED_ITEM_ID_LENGTH + 1);
      for (const s of [
        { ...base(), currentItemId: long },
        { ...base(), responses: [{ ...correctAnswer(FORM[0] ?? ""), itemId: long }] },
      ]) {
        writeRaw(s);
        expect(peekSession()).toBeNull();
        const reasons: DiscardReason[] = [];
        expect(loadSession(NOW, DATA, (r) => reasons.push(r))).toBeNull();
        expect(reasons).toEqual(["invalid"]);
      }
    });

    it("rejects a structure given twice without running the rule", () => {
      const twice: Session = { ...onForm(3), responses: [...correctAnswers(2), correctAnswer(sibling(FORM[0] ?? ""))] };
      vi.mocked(replayCat).mockClear();
      expect(checkAgainstBank(twice, DATA)).toBe(false);
      expect(vi.mocked(replayCat)).not.toHaveBeenCalled();
      // The same item twice is caught the same way.
      const same: Session = { ...onForm(3), responses: [...correctAnswers(2), correctAnswer(FORM[0] ?? "")] };
      expect(checkAgainstBank(same, DATA)).toBe(false);
      expect(vi.mocked(replayCat)).not.toHaveBeenCalled();
      // Without the repeat, the check reaches the replay.
      expect(checkAgainstBank(onForm(3), DATA)).toBe(true);
      expect(vi.mocked(replayCat)).toHaveBeenCalledTimes(1);
    });

    it("rejects more responses than the version's length without running the rule", () => {
      const short = formLength(DATA, "short");
      const s: Session = { ...onForm(short + 1), mode: "short" };
      vi.mocked(replayCat).mockClear();
      expect(checkAgainstBank(s, DATA)).toBe(false);
      expect(vi.mocked(replayCat)).not.toHaveBeenCalled();
      // A valid session does reach it.
      expect(checkAgainstBank(onForm(short), DATA)).toBe(true);
      expect(vi.mocked(replayCat)).toHaveBeenCalledTimes(1);
    });

    function base(): Session {
      return { ...inProgress(), updatedAt: NOW };
    }
  });

  describe("short form and continuation", () => {
    const SHORT = DATA.model.cat.shortItems;

    /** A session of `mode` with `count` correct answers that follow the rule. */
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
        responses: correctAnswers(count, data),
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
      for (const count of [SHORT, 40, TOTAL - 1]) {
        expect(checkAgainstBank(inMode("standard", count, "in-progress", true), DATA), String(count)).toBe(true);
      }
      expect(checkAgainstBank(inMode("standard", TOTAL, "finished", true), DATA)).toBe(true);
    });

    it("replays a continued session like a straight one: the flag never enters the replay", () => {
      for (const count of [SHORT, 40]) {
        const continued = inMode("standard", count, "in-progress", true);
        expect(checkAgainstBank({ ...continued, extended: false }, DATA), String(count)).toBe(true);
      }
    });

    it("rejects a continued session whose item 25 does not follow from the 24 answers", () => {
      const s = inMode("standard", SHORT + 1, "in-progress", true);
      const wrong = { ...s, responses: [...s.responses.slice(0, SHORT), correctAnswer(sibling(FORM[SHORT] ?? ""))] };
      expect(checkAgainstBank(wrong, DATA)).toBe(false);
      const atNext = { ...inMode("standard", SHORT, "in-progress", true), currentItemId: sibling(FORM[SHORT] ?? "") };
      expect(checkAgainstBank(atNext, DATA)).toBe(false);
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

    it("follows a modified shortItems", () => {
      const sixteen: SessionData = { ...DATA, model: { ...DATA.model, cat: { ...DATA.model.cat, shortItems: 16 } } };
      expect(checkAgainstBank(inMode("short", 16, "finished", false, sixteen), sixteen)).toBe(true);
      expect(checkAgainstBank(inMode("short", 24, "finished", false, sixteen), sixteen)).toBe(false);
      expect(checkAgainstBank(inMode("standard", 16, "in-progress", true, sixteen), sixteen)).toBe(true);
      expect(checkAgainstBank(inMode("standard", 15, "in-progress", true, sixteen), sixteen)).toBe(false);
    });

    it("rejects data without a version", () => {
      const noMode: Partial<Session> = finished();
      delete noMode.mode;
      writeRaw(noMode);
      const reasons: DiscardReason[] = [];
      expect(loadSession(NOW + 1, DATA, (r) => reasons.push(r))).toBeNull();
      expect(reasons).toEqual(["invalid"]);
    });

    it("discards a session of the current data version without retake or completedDay as invalid", () => {
      for (const field of ["retake", "completedDay"] as const) {
        const old: Partial<Session> = { ...finished(), dataVersion: DATA.manifest.dataVersion };
        delete old[field];
        writeRaw(old);
        const reasons: DiscardReason[] = [];
        expect(loadSession(NOW + 1, DATA, (r) => reasons.push(r)), field).toBeNull();
        expect(reasons, field).toEqual(["invalid"]);
        expect(store.getItem(SESSION_KEY), field).toBeNull();
      }
    });

    it("rejects a completedDay that is not a non-negative integer", () => {
      for (const completedDay of [-1, 1.5, "20000"]) {
        writeRaw({ ...finished(), completedDay });
        const reasons: DiscardReason[] = [];
        expect(loadSession(NOW + 1, DATA, (r) => reasons.push(r)), String(completedDay)).toBeNull();
        expect(reasons).toEqual(["invalid"]);
      }
      saveSession({ ...finished(), completedDay: 20_000 }, NOW);
      expect(loadSession(NOW + 1, DATA)?.completedDay).toBe(20_000);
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
      expect(old.dataVersion).not.toBe(DATA.manifest.dataVersion);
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

describe("completion date record", () => {
  /** UTC day number D used throughout: 2026-11-30. */
  const D = Math.floor(Date.UTC(2026, 10, 30) / DAY_MS);
  const dayStart = (day: number) => day * DAY_MS;
  const dayEnd = (day: number) => (day + 1) * DAY_MS - 1;

  function writeHistory(value: unknown): void {
    store.setItem(HISTORY_KEY, typeof value === "string" ? value : JSON.stringify(value));
  }
  function storedHistory(): unknown {
    const raw = store.getItem(HISTORY_KEY);
    return raw === null ? null : JSON.parse(raw);
  }

  beforeEach(() => {
    store = new MemoryStorage();
    vi.stubGlobal("localStorage", store);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses UTC day numbers", () => {
    expect(RETAKE_DAYS).toBe(90);
    expect(utcDay(dayStart(D))).toBe(D);
    expect(utcDay(dayEnd(D))).toBe(D);
    expect(utcDay(dayEnd(D) + 1)).toBe(D + 1);
  });

  it("counts from the completion day to the last millisecond of day D + 90, then is purged", () => {
    for (const completedAt of [dayStart(D), dayEnd(D)]) {
      store.clear();
      expect(recordCompletion(utcDay(completedAt), "short", completedAt)).toBe(true);
      expect(storedHistory()).toEqual({ schemaVersion: 1, last: { day: D, mode: "short" } });
      for (const now of [completedAt, dayStart(D + RETAKE_DAYS), dayEnd(D + RETAKE_DAYS)]) {
        expect(recentCompletion(now), `${completedAt} at ${now}`).toEqual({ day: D, mode: "short" });
        purgeExpired(now);
        expect(store.getItem(HISTORY_KEY), `${completedAt} at ${now}`).not.toBeNull();
      }
      const gone = dayStart(D + RETAKE_DAYS + 1);
      // Never before 90 elapsed days, never after 91.
      expect(gone - completedAt).toBeGreaterThanOrEqual(RETAKE_DAYS * DAY_MS);
      expect(gone - completedAt).toBeLessThanOrEqual((RETAKE_DAYS + 1) * DAY_MS);
      expect(recentCompletion(gone)).toBeNull();
      purgeExpired(gone);
      expect(store.getItem(HISTORY_KEY)).toBeNull();
    }
  });

  it("purges a malformed, future-dated or extended record and keeps the other keys", () => {
    const now = dayStart(D) + 1000;
    const cases: [string, unknown][] = [
      ["not JSON", "{oops"],
      ["wrong schema version", { schemaVersion: 2, last: { day: D, mode: "short" } }],
      ["no last", { schemaVersion: 1 }],
      ["fractional day", { schemaVersion: 1, last: { day: D + 0.5, mode: "short" } }],
      ["negative day", { schemaVersion: 1, last: { day: -1, mode: "short" } }],
      ["unknown mode", { schemaVersion: 1, last: { day: D, mode: "long" } }],
      ["future day", { schemaVersion: 1, last: { day: D + 1, mode: "short" } }],
      ["extra field", { schemaVersion: 1, last: { day: D, mode: "short" }, scores: [1] }],
      ["extra inner field", { schemaVersion: 1, last: { day: D, mode: "short", theta: 0.5 } }],
    ];
    for (const [name, value] of cases) {
      writeHistory(value);
      savePrefs({ locale: "ja" });
      expect(recentCompletion(now), name).toBeNull();
      purgeExpired(now);
      expect(store.getItem(HISTORY_KEY), name).toBeNull();
      expect(loadPrefs(), name).toEqual({ locale: "ja" });
    }
  });

  it("overwrites an earlier day, leaves a later day and creates the record when none exists", () => {
    const now = dayStart(D + 5);
    expect(recordCompletion(D, "short", now)).toBe(true);
    expect(storedHistory()).toEqual({ schemaVersion: 1, last: { day: D, mode: "short" } });
    expect(recordCompletion(D + 3, "standard", now)).toBe(true);
    expect(storedHistory()).toEqual({ schemaVersion: 1, last: { day: D + 3, mode: "standard" } });
    expect(recordCompletion(D + 1, "short", now)).toBe(true);
    expect(storedHistory()).toEqual({ schemaVersion: 1, last: { day: D + 3, mode: "standard" } });
    // The same day is rewritten with the new form.
    expect(recordCompletion(D + 3, "short", now)).toBe(true);
    expect(storedHistory()).toEqual({ schemaVersion: 1, last: { day: D + 3, mode: "short" } });
  });

  it("replaces a future-dated, expired or malformed record with the new completion", () => {
    const now = dayStart(D) + 1000;
    const cases: [string, unknown][] = [
      ["future day", { schemaVersion: 1, last: { day: D + 1, mode: "standard" } }],
      ["far future day", { schemaVersion: 1, last: { day: D + 400, mode: "standard" } }],
      ["expired", { schemaVersion: 1, last: { day: D - RETAKE_DAYS - 1, mode: "standard" } }],
      ["not JSON", "{oops"],
      ["wrong schema version", { schemaVersion: 2, last: { day: D + 1, mode: "standard" } }],
      ["extra field", { schemaVersion: 1, last: { day: D + 1, mode: "standard" }, scores: [1] }],
    ];
    for (const [name, value] of cases) {
      writeHistory(value);
      expect(recordCompletion(D, "short", now), name).toBe(true);
      expect(storedHistory(), name).toEqual({ schemaVersion: 1, last: { day: D, mode: "short" } });
      expect(recentCompletion(now), name).toEqual({ day: D, mode: "short" });
    }
  });

  it("returns false without throwing when storage refuses the write", () => {
    store.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    expect(() => recordCompletion(D, "short", dayStart(D))).not.toThrow();
    expect(recordCompletion(D, "short", dayStart(D))).toBe(false);
    store.getItem = () => {
      throw new DOMException("denied", "SecurityError");
    };
    expect(recentCompletion(dayStart(D))).toBeNull();
  });

  it("is removed by clearAll", () => {
    recordCompletion(D, "standard", dayStart(D));
    clearAll();
    expect(store.getItem(HISTORY_KEY)).toBeNull();
  });
});
