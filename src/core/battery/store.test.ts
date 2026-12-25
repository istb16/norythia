import * as v from "valibot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import correctionJson from "../../../public/data/correction.v1.json";
import itemsJson from "../../../public/data/items.v1.json";
import manifestJson from "../../../public/data/manifest.json";
import modelJson from "../../../public/data/model.v1.json";
import { DAY_MS, RESULT_TTL_MS, RETAKE_DAYS, SESSION_TTL_MS } from "../../config.ts";
import type { LoadedData } from "../data/load.ts";
import { CorrectionFileSchema, ItemsFileSchema, ManifestSchema, ModelSchema } from "../data/schemas.ts";
import { MATRIX_CORE, MAX_STORED_ITEM_ID_LENGTH, MAX_STORED_RESPONSES } from "../session/definition.ts";
import type { Session } from "../session/engine.ts";
import {
  HISTORY_KEY,
  SESSION_KEY,
  loadSession,
  peekSession,
  purgeExpired,
  recentCompletion,
  recordCompletion,
  saveSession,
} from "../session/storage.ts";
import { MATRIX_ID, PREFS_KEY, historyKey, sessionKey } from "./keys.ts";
import { RUN_KEY, newRun, saveRun, withBegun } from "./run.ts";
import {
  MAX_STORED_DATA_VERSION_LENGTH,
  MAX_STORED_HISTORY_LENGTH,
  MAX_STORED_SESSION_LENGTH,
  baseSessionEntries,
} from "./schema.ts";
import {
  loadStoredSession,
  parseStoredSession,
  peekStoredSession,
  purgeStored,
  recentCompletionOf,
  recordCompletionOf,
  saveStoredSession,
  type DiscardReason,
} from "./store.ts";
import { FIXTURE_CORE, FIXTURE_ID, finishedFixture, makeFixtureCore, startFixture } from "./testing.ts";
import type { AnyTestCore } from "./types.ts";

const DATA = {
  manifest: v.parse(ManifestSchema, manifestJson),
  items: v.parse(ItemsFileSchema, itemsJson),
  model: v.parse(ModelSchema, modelJson),
  correction: v.parse(CorrectionFileSchema, correctionJson),
} as LoadedData;
const FIXTURE_DATA = { dataVersion: "fixture-1" };

/** Noon UTC on 2026-12-02. */
const NOW = Date.UTC(2026, 11, 2, 12);
const TODAY = Math.floor(NOW / DAY_MS);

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
beforeEach(() => {
  store = new MemoryStorage();
  vi.stubGlobal("localStorage", store);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ONLY_MATRIX: readonly AnyTestCore[] = [MATRIX_CORE];
const BOTH: readonly AnyTestCore[] = [MATRIX_CORE, FIXTURE_CORE];
const REGISTRIES = [
  ["matrix only", ONLY_MATRIX],
  ["matrix and the fixture", BOTH],
] as const;

// Written by the release before tests were registered (seed 31, two answers, 2.5 s on the third item).
const PINNED_SESSION =
  '{"schemaVersion":1,"dataVersion":"2026.12.02-1","seed":31,"consent":true,"status":"in-progress","mode":"standard","extended":false,"updatedAt":1796212800000,"responses":[{"itemId":"t30-pd","optionIndex":3,"correct":false,"rtMs":2000,"timedOut":false},{"itemId":"t58-pd","optionIndex":2,"correct":false,"rtMs":3000,"timedOut":false}],"currentItemId":"t71-pd","currentElapsedMs":2500,"retake":false,"completedDay":null}';
const PINNED_HISTORY = '{"schemaVersion":1,"last":{"day":20424,"mode":"short"}}';
const PINNED_PEEK = {
  seed: 31,
  dataVersion: "2026.12.02-1",
  status: "in-progress",
  mode: "standard",
  currentItemId: "t71-pd",
  currentElapsedMs: 2500,
  updatedAt: 1796212800000,
  responseCount: 2,
  pathKey: "6e54396ce9d1e12c",
};

describe.each(REGISTRIES)("matrix bytes (%s)", (_, tests) => {
  it("save, record and peek give the pinned values, after the startup purge", () => {
    const session = JSON.parse(PINNED_SESSION) as Session;
    // The pinned record's day, checked within its retake period.
    const recordedAt = 20424 * DAY_MS + DAY_MS / 2;
    expect(recordCompletion(20424, "short", recordedAt)).toBe(true);
    expect(store.getItem(HISTORY_KEY)).toBe(PINNED_HISTORY);
    purgeExpired(recordedAt + 3 * DAY_MS, tests);
    expect(store.getItem(HISTORY_KEY)).toBe(PINNED_HISTORY);

    expect(saveSession(session, NOW)).toBe(true);
    purgeExpired(NOW, tests);
    expect(store.getItem(SESSION_KEY)).toBe(PINNED_SESSION);
    expect(peekSession()).toEqual(PINNED_PEEK);
  });

  it("a session of the current release loads, resumes on the same item and saves back to the same bytes", () => {
    store.setItem(SESSION_KEY, PINNED_SESSION);
    purgeExpired(NOW, tests);
    const loaded = loadSession(NOW, DATA);
    expect(loaded?.currentItemId).toBe("t71-pd");
    expect(loaded?.currentElapsedMs).toBe(2500);
    if (!loaded) throw new Error("not loaded");
    store.clear();
    saveSession(loaded, loaded.updatedAt);
    expect(store.getItem(SESSION_KEY)).toBe(PINNED_SESSION);
  });
});

describe("keys", () => {
  it("matrix maps only to the legacy keys", () => {
    expect(sessionKey(MATRIX_ID)).toBe("norythia.session.v1");
    expect(historyKey(MATRIX_ID)).toBe("norythia.history.v1");
    expect(SESSION_KEY).toBe("norythia.session.v1");
    expect(HISTORY_KEY).toBe("norythia.history.v1");
    expect([sessionKey(MATRIX_ID), historyKey(MATRIX_ID)]).not.toContain("norythia.session.matrix.v1");
    expect([sessionKey(MATRIX_ID), historyKey(MATRIX_ID)]).not.toContain("norythia.history.matrix.v1");
    expect(sessionKey(FIXTURE_ID)).toBe("norythia.session.fixture.v1");
    expect(historyKey(FIXTURE_ID)).toBe("norythia.history.fixture.v1");
  });
});

const FIXTURE_KEY = sessionKey(FIXTURE_ID);
const FIXTURE_HISTORY = historyKey(FIXTURE_ID);

function writeFixture(value: unknown, key = FIXTURE_KEY): void {
  store.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
}

describe("base schema", () => {
  it.each([
    ["consent false", (s: Record<string, unknown>) => JSON.stringify({ ...s, consent: false })],
    ["non-finite updatedAt", (s: Record<string, unknown>) => JSON.stringify({ ...s, updatedAt: 0 }).replace('"updatedAt":0', '"updatedAt":1e999')],
  ])("a fixture session with %s is discarded as invalid", (_, write) => {
    writeFixture(write({ ...startFixture(1, "standard", NOW), updatedAt: NOW }));
    const reasons: DiscardReason[] = [];
    expect(loadStoredSession(FIXTURE_CORE, NOW, FIXTURE_DATA, (r) => reasons.push(r))).toBeNull();
    expect(reasons).toEqual(["invalid"]);
    expect(store.getItem(FIXTURE_KEY)).toBeNull();
  });

  it("gives one entry object per schema version", () => {
    expect(baseSessionEntries(2)).toBe(baseSessionEntries(2));
    expect(baseSessionEntries(2)).not.toBe(baseSessionEntries(1));
  });
});

describe("size bounds", () => {
  it("an over-long fixture session is invalid for load, null for peek without the head, and removed by purge", () => {
    const valid = JSON.stringify({ ...startFixture(1, "standard", NOW), updatedAt: NOW });
    const long = valid + " ".repeat(MAX_STORED_SESSION_LENGTH);
    // Without the cap the value parses.
    expect(parseStoredSession(FIXTURE_CORE, valid)).not.toBeNull();
    const core = makeFixtureCore();
    const head = vi.spyOn(core, "head");
    writeFixture(long);
    expect(peekStoredSession(core)).toBeNull();
    expect(head).not.toHaveBeenCalled();
    purgeStored(NOW, [MATRIX_CORE, core]);
    expect(store.getItem(FIXTURE_KEY)).toBeNull();
    writeFixture(long);
    const reasons: DiscardReason[] = [];
    expect(loadStoredSession(core, NOW, FIXTURE_DATA, (r) => reasons.push(r))).toBeNull();
    expect(reasons).toEqual(["invalid"]);
  });

  it("an over-long retake record is ignored and removed", () => {
    const record = JSON.stringify({ schemaVersion: 1, last: { day: TODAY, mode: "standard" } });
    store.setItem(HISTORY_KEY, record + " ".repeat(MAX_STORED_HISTORY_LENGTH));
    writeFixture(record + " ".repeat(MAX_STORED_HISTORY_LENGTH), FIXTURE_HISTORY);
    expect(recentCompletion(NOW)).toBeNull();
    expect(recentCompletionOf(FIXTURE_CORE, NOW)).toBeNull();
    purgeStored(NOW, BOTH);
    expect(store.getItem(HISTORY_KEY)).toBeNull();
    expect(store.getItem(FIXTURE_HISTORY)).toBeNull();
  });

  it("the largest session the matrix schema accepts is within the cap", () => {
    // Every number at its longest JSON form, and every id and the data
    // version at their caps in characters JSON escapes to six.
    const longest = -Number.MAX_VALUE;
    const id = "\u0000".repeat(MAX_STORED_ITEM_ID_LENGTH);
    const response = { itemId: id, optionIndex: longest, correct: false, rtMs: longest, timedOut: false };
    const largest = {
      schemaVersion: 1,
      dataVersion: "\u0000".repeat(MAX_STORED_DATA_VERSION_LENGTH),
      seed: longest,
      consent: true,
      status: "in-progress",
      mode: "standard",
      extended: false,
      updatedAt: longest,
      responses: Array.from({ length: MAX_STORED_RESPONSES }, () => response),
      currentItemId: id,
      currentElapsedMs: longest,
      retake: false,
      completedDay: Number.MAX_SAFE_INTEGER,
    };
    const raw = JSON.stringify(largest);
    expect(raw.length).toBeLessThanOrEqual(MAX_STORED_SESSION_LENGTH);
    expect(parseStoredSession(MATRIX_CORE, raw)).not.toBeNull();
    // Every string of the session is capped, so nothing larger is accepted.
    const longer = { ...largest, dataVersion: "\u0000".repeat(MAX_STORED_DATA_VERSION_LENGTH + 1) };
    expect(parseStoredSession(MATRIX_CORE, JSON.stringify(longer))).toBeNull();
  });

  it("a data version over its cap is invalid for every test", () => {
    const over = "x".repeat(MAX_STORED_DATA_VERSION_LENGTH + 1);
    const fixture = { ...startFixture(1, "standard", NOW), updatedAt: NOW };
    expect(parseStoredSession(FIXTURE_CORE, JSON.stringify(fixture))).not.toBeNull();
    expect(parseStoredSession(FIXTURE_CORE, JSON.stringify({ ...fixture, dataVersion: over }))).toBeNull();
  });
});

describe("purge with the fixture registered", () => {
  it("removes an expired, malformed or future-stamped session and keeps a valid one", () => {
    const cases: [string, unknown, boolean][] = [
      ["valid", { ...startFixture(1, "standard", NOW), updatedAt: NOW - 1000 }, true],
      ["expired", { ...startFixture(1, "standard", NOW), updatedAt: NOW - SESSION_TTL_MS }, false],
      ["malformed", "{oops", false],
      ["future-stamped", { ...startFixture(1, "standard", NOW), updatedAt: NOW + 1 }, false],
    ];
    for (const [name, value, kept] of cases) {
      store.clear();
      writeFixture(value);
      purgeStored(NOW, BOTH);
      expect(store.getItem(FIXTURE_KEY) !== null, name).toBe(kept);
    }
  });

  it("removes a malformed, out-of-window or future-dated record and keeps a valid one", () => {
    const cases: [string, unknown, boolean][] = [
      ["valid standard", { schemaVersion: 1, last: { day: TODAY, mode: "standard" } }, true],
      ["valid sprint", { schemaVersion: 1, last: { day: TODAY - RETAKE_DAYS, mode: "sprint" } }, true],
      ["malformed", "{oops", false],
      ["out of window", { schemaVersion: 1, last: { day: TODAY - RETAKE_DAYS - 1, mode: "standard" } }, false],
      ["future-dated", { schemaVersion: 1, last: { day: TODAY + 1, mode: "standard" } }, false],
    ];
    for (const [name, value, kept] of cases) {
      store.clear();
      writeFixture(value, FIXTURE_HISTORY);
      purgeStored(NOW, BOTH);
      expect(store.getItem(FIXTURE_HISTORY) !== null, name).toBe(kept);
    }
  });
});

describe("purge with only matrix registered", () => {
  it.each(REGISTRIES)("a valid matrix session survives (%s)", (_, tests) => {
    store.setItem(SESSION_KEY, PINNED_SESSION);
    purgeExpired(NOW, tests);
    expect(store.getItem(SESSION_KEY)).toBe(PINNED_SESSION);
  });

  it("keeps a valid session of an unregistered test and removes the rest", () => {
    const valid = JSON.stringify({ ...startFixture(1, "standard", NOW), updatedAt: NOW - 1000 });
    const longId = `norythia.session.${"a".repeat(33)}.v1`;
    const cases: [string, string, string, boolean][] = [
      ["valid", FIXTURE_KEY, valid, true],
      ["expired", FIXTURE_KEY, JSON.stringify({ status: "in-progress", updatedAt: NOW - SESSION_TTL_MS }), false],
      ["malformed", FIXTURE_KEY, "{oops", false],
      ["over-long value", FIXTURE_KEY, valid + " ".repeat(MAX_STORED_SESSION_LENGTH), false],
      ["over-long id", longId, valid, false],
    ];
    for (const [name, key, value, kept] of cases) {
      store.clear();
      store.setItem(key, value);
      purgeExpired(NOW, ONLY_MATRIX);
      expect(store.getItem(key) !== null, name).toBe(kept);
    }
  });

  it("keeps a valid record of an unregistered test and removes the rest", () => {
    const record = (day: unknown) => JSON.stringify({ schemaVersion: 1, last: { day, mode: "anything" } });
    const cases: [string, string, boolean][] = [
      ["valid day", record(TODAY - 5), true],
      ["older than the retake period", record(TODAY - RETAKE_DAYS - 1), false],
      ["future day", record(TODAY + 1), false],
      ["non-integer day", record(TODAY - 0.5), false],
      ["malformed JSON", "{oops", false],
      ["over-long value", record(TODAY) + " ".repeat(MAX_STORED_HISTORY_LENGTH), false],
    ];
    for (const [name, value, kept] of cases) {
      store.clear();
      store.setItem(FIXTURE_HISTORY, value);
      purgeExpired(NOW, ONLY_MATRIX);
      expect(store.getItem(FIXTURE_HISTORY) !== null, name).toBe(kept);
    }
  });

  it("removes the matrix lookalike keys and other unknown keys, and keeps the preference", () => {
    const session = JSON.stringify({ ...startFixture(1, "standard", NOW), updatedAt: NOW - 1000 });
    const record = JSON.stringify({ schemaVersion: 1, last: { day: TODAY, mode: "standard" } });
    store.setItem("norythia.session.matrix.v1", session);
    store.setItem("norythia.history.matrix.v1", record);
    store.setItem("norythia.x", "1");
    store.setItem("norythia.session.fixture.v2", session);
    store.setItem("norythia.session.Fixture.v1", session);
    store.setItem(PREFS_KEY, JSON.stringify({ locale: "ja" }));
    store.setItem("other.key", "1");
    for (const tests of [ONLY_MATRIX, BOTH]) {
      purgeExpired(NOW, tests);
      expect(store.getItem("norythia.session.matrix.v1")).toBeNull();
      expect(store.getItem("norythia.history.matrix.v1")).toBeNull();
      expect(store.getItem("norythia.x")).toBeNull();
      expect(store.getItem("norythia.session.fixture.v2")).toBeNull();
      expect(store.getItem("norythia.session.Fixture.v1")).toBeNull();
      expect(store.getItem(PREFS_KEY)).not.toBeNull();
      expect(store.getItem("other.key")).toBe("1");
    }
  });
});

describe("completion date records per test", () => {
  it("a fixture completion in standard does not mark a matrix retake, and the reverse", () => {
    expect(recordCompletionOf(FIXTURE_CORE, TODAY, "standard", NOW)).toBe(true);
    expect(recentCompletion(NOW)).toBeNull();
    expect(recentCompletionOf(FIXTURE_CORE, NOW)).toEqual({ day: TODAY, mode: "standard" });
    store.clear();
    expect(recordCompletion(TODAY, "standard", NOW)).toBe(true);
    expect(recentCompletionOf(FIXTURE_CORE, NOW)).toBeNull();
    expect(recentCompletion(NOW)).toEqual({ day: TODAY, mode: "standard" });
  });

  it("a matrix record with the fixture-only form is ignored and purged", () => {
    store.setItem(HISTORY_KEY, JSON.stringify({ schemaVersion: 1, last: { day: TODAY, mode: "sprint" } }));
    expect(recentCompletion(NOW)).toBeNull();
    purgeExpired(NOW, BOTH);
    expect(store.getItem(HISTORY_KEY)).toBeNull();
  });

  it("a fixture record with a matrix-only form is ignored and purged", () => {
    writeFixture({ schemaVersion: 1, last: { day: TODAY, mode: "short" } }, FIXTURE_HISTORY);
    expect(recentCompletionOf(FIXTURE_CORE, NOW)).toBeNull();
    purgeStored(NOW, BOTH);
    expect(store.getItem(FIXTURE_HISTORY)).toBeNull();
  });
});

describe("versions", () => {
  it("a fixture data-version change discards only the fixture session", () => {
    store.setItem(SESSION_KEY, PINNED_SESSION);
    saveStoredSession(FIXTURE_CORE, startFixture(1, "standard", NOW), NOW);
    const reasons: DiscardReason[] = [];
    expect(loadStoredSession(FIXTURE_CORE, NOW, { dataVersion: "fixture-2" }, (r) => reasons.push(r))).toBeNull();
    expect(reasons).toEqual(["mismatch"]);
    expect(store.getItem(FIXTURE_KEY)).toBeNull();
    expect(store.getItem(SESSION_KEY)).toBe(PINNED_SESSION);
    expect(loadSession(NOW, DATA)).not.toBeNull();
  });

  it("a fixture session of schema version 1 is invalid for the fixture's version 2", () => {
    writeFixture({ ...startFixture(1, "standard", NOW), schemaVersion: 1, updatedAt: NOW });
    const reasons: DiscardReason[] = [];
    expect(loadStoredSession(FIXTURE_CORE, NOW, FIXTURE_DATA, (r) => reasons.push(r))).toBeNull();
    expect(reasons).toEqual(["invalid"]);
  });
});

describe("results kept by the run of the tests (#18)", () => {
  const finishedAt = NOW - RESULT_TTL_MS - 1000;
  /** A run begun with that result and still open: it last moved within the session period. */
  const openRun = (seed: number) => withBegun(newRun(finishedAt - 1000), FIXTURE_ID, { seed, dataVersion: "fixture-1" }, NOW - 1000);
  function storedResult(seed: number): unknown {
    return { ...finishedFixture(seed, "standard", finishedAt), updatedAt: finishedAt, completedDay: TODAY };
  }

  it("keeps a result past its own expiry while the run names it, and drops it once the run ends", () => {
    writeFixture(storedResult(5));
    saveRun(openRun(5));
    purgeStored(NOW, BOTH);
    expect(store.getItem(FIXTURE_KEY)).not.toBeNull();
    expect(store.getItem(RUN_KEY)).not.toBeNull();
    expect(loadStoredSession(FIXTURE_CORE, NOW, FIXTURE_DATA)?.seed).toBe(5);

    const ended = NOW - 1000 + SESSION_TTL_MS;
    purgeStored(ended, BOTH);
    expect(store.getItem(RUN_KEY)).toBeNull();
    expect(store.getItem(FIXTURE_KEY)).toBeNull();
  });

  it("does not keep a result of another seed, nor one in progress past the session TTL", () => {
    writeFixture(storedResult(6));
    saveRun(withBegun(newRun(finishedAt), FIXTURE_ID, { seed: 5, dataVersion: "fixture-1" }, finishedAt));
    const reasons: DiscardReason[] = [];
    expect(loadStoredSession(FIXTURE_CORE, NOW, FIXTURE_DATA, (r) => reasons.push(r))).toBeNull();
    expect(reasons).toEqual(["expired"]);
  });

  it("removes a malformed run record at the startup purge", () => {
    store.setItem(RUN_KEY, "{oops");
    purgeStored(NOW, BOTH);
    expect(store.getItem(RUN_KEY)).toBeNull();
  });
});
