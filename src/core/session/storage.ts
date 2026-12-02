import * as v from "valibot";
import { DAY_MS, RESULT_TTL_MS, RETAKE_DAYS, SESSION_TTL_MS, STORAGE_PREFIX } from "../../config.ts";
import { OPTION_COUNT, SCHEMA_VERSION } from "../data/schemas.ts";
import { replayCat, type CatReplay } from "../irt/cat.ts";
import { fnv1a64 } from "../irt/correction.ts";
import {
  SESSION_MODES,
  catBankFor,
  catSettings,
  formLength,
  itemLimitMs,
  type Session,
  type SessionData,
  type SessionMode,
  type SessionResponse,
} from "./engine.ts";

export const SESSION_KEY = `${STORAGE_PREFIX}session.v1`;
export const PREFS_KEY = `${STORAGE_PREFIX}prefs.v1`;
/** The completion date record: the UTC day and form of the most recent finished test. */
export const HISTORY_KEY = `${STORAGE_PREFIX}history.v1`;
const KNOWN_KEYS: ReadonlySet<string> = new Set([SESSION_KEY, PREFS_KEY, HISTORY_KEY]);

/**
 * Largest number of stored responses the schema accepts. Far above any
 * version's length; it only keeps an oversized entry from reaching the replay
 * or the path hash.
 */
export const MAX_STORED_RESPONSES = 1024;
/** Longest item id the schema accepts in a stored session. */
export const MAX_STORED_ITEM_ID_LENGTH = 64;

const StoredItemId = v.pipe(v.string(), v.maxLength(MAX_STORED_ITEM_ID_LENGTH));

const ResponseSchema = v.strictObject({
  itemId: StoredItemId,
  optionIndex: v.nullable(v.number()),
  correct: v.boolean(),
  rtMs: v.number(),
  timedOut: v.boolean(),
});

/** Shape and size caps only; range and bank checks are in `checkAgainstBank`. */
const SessionSchema = v.strictObject({
  schemaVersion: v.literal(SCHEMA_VERSION),
  dataVersion: v.string(),
  seed: v.number(),
  consent: v.literal(true),
  status: v.picklist(["in-progress", "finished"]),
  mode: v.picklist(SESSION_MODES),
  extended: v.boolean(),
  updatedAt: v.pipe(v.number(), v.finite()),
  responses: v.pipe(v.array(ResponseSchema), v.maxLength(MAX_STORED_RESPONSES)),
  currentItemId: v.nullable(StoredItemId),
  currentElapsedMs: v.number(),
  retake: v.boolean(),
  completedDay: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0))),
});

/**
 * What the startup purge needs: enough to apply the TTL. A session from an
 * older release passes it and is left for `loadSession`, which discards it
 * with a reason so the user is told.
 */
const EnvelopeSchema = v.looseObject({
  status: v.picklist(["in-progress", "finished"]),
  updatedAt: v.pipe(v.number(), v.finite()),
});

const HistorySchema = v.strictObject({
  schemaVersion: v.literal(1),
  last: v.strictObject({
    day: v.pipe(v.number(), v.integer(), v.minValue(0)),
    mode: v.picklist(SESSION_MODES),
  }),
});
/** The most recent completion: its UTC day number and form. No time of day, answers or result. */
export type Completion = v.InferOutput<typeof HistorySchema>["last"];

const PrefsSchema = v.strictObject({
  locale: v.picklist(["ja", "en"]),
});
export type Prefs = v.InferOutput<typeof PrefsSchema>;

export type DiscardReason = "expired" | "invalid" | "mismatch";

function storage(): Storage {
  return globalThis.localStorage;
}

function readKey(key: string): string | null {
  return storage().getItem(key);
}

function removeKey(key: string): void {
  try {
    storage().removeItem(key);
  } catch {
    // Nothing more can be done if storage refuses.
  }
}

function parseSession(raw: string): Session | null {
  try {
    const result = v.safeParse(SessionSchema, JSON.parse(raw));
    return result.success ? result.output : null;
  } catch {
    return null;
  }
}

/**
 * An unfinished session expires `SESSION_TTL_MS` after `updatedAt`, a finished
 * one `RESULT_TTL_MS` after. A session stamped in the future is expired.
 */
export function isExpired(session: Pick<Session, "status" | "updatedAt">, now: number): boolean {
  if (session.updatedAt > now) return true;
  const ttl = session.status === "finished" ? RESULT_TTL_MS : SESSION_TTL_MS;
  return now - session.updatedAt >= ttl;
}

function parseEnvelope(raw: string): v.InferOutput<typeof EnvelopeSchema> | null {
  try {
    const result = v.safeParse(EnvelopeSchema, JSON.parse(raw));
    return result.success ? result.output : null;
  } catch {
    return null;
  }
}

/** The UTC day number of a time in milliseconds. */
export function utcDay(ms: number): number {
  return Math.floor(ms / DAY_MS);
}

/**
 * True while a completion on `day` still counts: 0 ≤ today − day ≤
 * `RETAKE_DAYS`. The record therefore goes at the UTC midnight that starts day
 * `day + RETAKE_DAYS + 1`, between 90 and 91 elapsed days after completion.
 */
function isRecentDay(day: number, now: number): boolean {
  const elapsed = utcDay(now) - day;
  return elapsed >= 0 && elapsed <= RETAKE_DAYS;
}

function parseHistory(raw: string): Completion | null {
  try {
    const result = v.safeParse(HistorySchema, JSON.parse(raw));
    return result.success ? result.output.last : null;
  } catch {
    return null;
  }
}

/**
 * The stored completion when it is well-formed and within `RETAKE_DAYS` UTC
 * days (not in the future); otherwise null. Never throws.
 */
export function recentCompletion(now: number): Completion | null {
  try {
    const raw = readKey(HISTORY_KEY);
    const last = raw === null ? null : parseHistory(raw);
    return last !== null && isRecentDay(last.day, now) ? last : null;
  } catch {
    return null;
  }
}

/**
 * Records a completion on UTC day `day` in form `mode`, replacing the stored
 * one, unless a valid record with a later day is stored (then it is left as
 * it is). Returns false instead of throwing when storage refuses.
 */
export function recordCompletion(day: number, mode: SessionMode, now: number): boolean {
  try {
    const stored = recentCompletion(now);
    if (stored !== null && stored.day > day) return true;
    const record: v.InferOutput<typeof HistorySchema> = { schemaVersion: 1, last: { day, mode } };
    storage().setItem(HISTORY_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

/**
 * Runs before the first render: removes an expired session, stored data
 * without a status and a finite `updatedAt`, a completion date record that is
 * malformed, dated in the future or older than `RETAKE_DAYS` UTC days, and any
 * `norythia.*` key the app does not know. An unexpired session of another
 * shape is left for `loadSession`, which reports why it is discarded. Never
 * throws.
 */
export function purgeExpired(now: number): void {
  try {
    const store = storage();
    const keys: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key !== null) keys.push(key);
    }
    for (const key of keys) {
      if (!key.startsWith(STORAGE_PREFIX)) continue;
      if (!KNOWN_KEYS.has(key)) {
        removeKey(key);
      } else if (key === SESSION_KEY) {
        const raw = store.getItem(key);
        const envelope = raw === null ? null : parseEnvelope(raw);
        if (envelope === null || isExpired(envelope, now)) removeKey(key);
      } else if (key === HISTORY_KEY) {
        const raw = store.getItem(key);
        const last = raw === null ? null : parseHistory(raw);
        if (last === null || !isRecentDay(last.day, now)) removeKey(key);
      }
    }
  } catch {
    // Storage unavailable: nothing is stored, so nothing needs purging.
  }
}

function isNonNegative(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

/** A session seed: an unsigned 32-bit integer. */
function isSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
}

/**
 * The rule's choice before each response and after the last, or null when the
 * responses cannot be replayed.
 */
function replayOf(session: Session, data: SessionData): CatReplay | null {
  try {
    return replayCat(catBankFor(data), catSettings(data, session.mode), session.seed, session.responses);
  } catch {
    return null;
  }
}

/**
 * True when the session is consistent with the loaded item bank and model.
 * The checks run in this order, with the replay of the adaptive rule last:
 * the data version; the seed; the elapsed time; a continued session is a
 * standard one with at least the short version's answers; no more responses
 * than the version's length; every response names a bank item, has a valid
 * time and a consistent answer, and no structure appears twice; each response
 * is the item the rule chooses after the ones before it; a finished session
 * has every answer and no current item, an unfinished one shows the rule's
 * next item. The `extended` flag never enters the replay.
 */
export function checkAgainstBank(session: Session, data: SessionData): boolean {
  if (session.dataVersion !== data.manifest.dataVersion) return false;
  if (!isSeed(session.seed)) return false;
  if (!isNonNegative(session.currentElapsedMs) || session.currentElapsedMs > itemLimitMs(data)) return false;
  if (session.extended && (session.mode !== "standard" || session.responses.length < formLength(data, "short"))) {
    return false;
  }
  const total = formLength(data, session.mode);
  if (session.responses.length > total) return false;

  const bank = new Map(data.items.items.map((item) => [item.id, item]));
  const structures = new Set<number>();
  for (const r of session.responses) {
    const item = bank.get(r.itemId);
    if (!item) return false;
    if (!isNonNegative(r.rtMs)) return false;
    if (r.timedOut) {
      if (r.optionIndex !== null || r.correct) return false;
    } else {
      const i = r.optionIndex;
      if (i === null || !Number.isInteger(i) || i < 0 || i >= OPTION_COUNT) return false;
      if (r.correct !== (i === item.answerIndex)) return false;
    }
    if (structures.has(item.source.template)) return false;
    structures.add(item.source.template);
  }

  const replay = replayOf(session, data);
  if (replay === null) return false;
  if (session.responses.some((r, i) => r.itemId !== replay.selected[i])) return false;

  if (session.status === "finished") {
    return session.responses.length === total && session.currentItemId === null;
  }
  return session.responses.length < total && replay.next !== null && session.currentItemId === replay.next;
}

/**
 * The saved session, or null. A session that is malformed, expired or does
 * not match the loaded data is removed and reported through `onDiscard`.
 * Returns null when storage cannot be read.
 */
export function loadSession(
  now: number,
  data: SessionData,
  onDiscard?: (reason: DiscardReason) => void,
): Session | null {
  let raw: string | null;
  try {
    raw = readKey(SESSION_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;

  const session = parseSession(raw);
  const reason: DiscardReason | null =
    session === null
      ? "invalid"
      : isExpired(session, now)
        ? "expired"
        : checkAgainstBank(session, data)
          ? null
          : "mismatch";
  if (reason === null) return session;
  removeKey(SESSION_KEY);
  onDiscard?.(reason);
  return null;
}

/**
 * Identity of the answer history: 64-bit FNV-1a over the responses'
 * (itemId, optionIndex, timedOut) list. Two states with the same answer count
 * can be different paths of the adaptive rule; a timeout and a wrong answer
 * on the same item give different keys (they select the same next item but
 * are different histories).
 */
export function pathKey(responses: readonly Pick<SessionResponse, "itemId" | "optionIndex" | "timedOut">[]): string {
  // JSON keeps the list unambiguous whatever characters a stored id holds.
  return fnv1a64(JSON.stringify(responses.map((r) => [r.itemId, r.optionIndex, r.timedOut])));
}

/**
 * What another tab may have left in storage, as far as a stale-write check
 * needs it. Advisory only: it is shape-checked, not checked against the bank.
 */
export type StoredSessionHead = Pick<
  Session,
  "seed" | "dataVersion" | "status" | "mode" | "currentItemId" | "currentElapsedMs" | "updatedAt"
> & {
  readonly responseCount: number;
  readonly pathKey: string;
};

/**
 * The identity and progress of the stored session without validating it
 * against the bank. Null when nothing (or nothing well-formed, including an
 * entry over the size caps) is stored, undefined when storage cannot be read.
 * The schema caps bound the work of the path key.
 */
export function peekSession(): StoredSessionHead | null | undefined {
  let raw: string | null;
  try {
    raw = readKey(SESSION_KEY);
  } catch {
    return undefined;
  }
  const session = raw === null ? null : parseSession(raw);
  if (session === null) return null;
  return {
    seed: session.seed,
    dataVersion: session.dataVersion,
    status: session.status,
    mode: session.mode,
    currentItemId: session.currentItemId,
    currentElapsedMs: session.currentElapsedMs,
    updatedAt: session.updatedAt,
    responseCount: session.responses.length,
    pathKey: pathKey(session.responses),
  };
}

/** Stamps `updatedAt` and writes the session. Returns false instead of throwing. */
export function saveSession(session: Session, now: number): boolean {
  try {
    storage().setItem(SESSION_KEY, JSON.stringify({ ...session, updatedAt: now }));
    return true;
  } catch {
    return false;
  }
}

export function loadPrefs(): Prefs | null {
  try {
    const raw = readKey(PREFS_KEY);
    if (raw === null) return null;
    const result = v.safeParse(PrefsSchema, JSON.parse(raw));
    return result.success ? result.output : null;
  } catch {
    return null;
  }
}

export function savePrefs(prefs: Prefs): boolean {
  try {
    storage().setItem(PREFS_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

/** Removes every `norythia.*` key. Never throws. */
export function clearAll(): void {
  try {
    const store = storage();
    const keys: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key?.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    for (const key of keys) removeKey(key);
  } catch {
    // Storage unavailable: nothing is stored.
  }
}
