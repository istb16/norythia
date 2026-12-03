import * as v from "valibot";
import { PREFS_KEY, historyKey, sessionKey } from "../battery/keys.ts";
import {
  clearAll,
  isExpired,
  loadStoredSession,
  peekStoredSession,
  purgeStored,
  recentCompletionOf,
  recordCompletionOf,
  saveStoredSession,
  utcDay,
  type DiscardReason,
} from "../battery/store.ts";
import type { AnyTestCore } from "../battery/types.ts";
import type { LoadedData } from "../data/load.ts";
import { OPTION_COUNT } from "../data/schemas.ts";
import { replayCat, type CatReplay } from "../irt/cat.ts";
import { fnv1a64 } from "../irt/correction.ts";
import { MATRIX_CORE } from "./definition.ts";
import {
  catBankFor,
  catSettings,
  formLength,
  itemLimitMs,
  type Session,
  type SessionData,
  type SessionMode,
  type SessionResponse,
} from "./engine.ts";

// The matrix test's storage, bound to `MATRIX_CORE`, with the signatures and
// the written bytes it had before tests were registered. The generic parts
// are in `../battery/store.ts`.

export { MAX_STORED_ITEM_ID_LENGTH, MAX_STORED_RESPONSES } from "./definition.ts";
export { PREFS_KEY, clearAll, isExpired, utcDay, type DiscardReason };

/** The matrix session: `norythia.session.v1`. */
export const SESSION_KEY = sessionKey("matrix");
/** The matrix completion date record: the UTC day and form of the most recent finished matrix test. */
export const HISTORY_KEY = historyKey("matrix");

/** The most recent completion: its UTC day number and form. No time of day, answers or result. */
export type Completion = { day: number; mode: SessionMode };

const PrefsSchema = v.strictObject({
  locale: v.picklist(["ja", "en"]),
});
export type Prefs = v.InferOutput<typeof PrefsSchema>;

function storage(): Storage {
  return globalThis.localStorage;
}

function readKey(key: string): string | null {
  return storage().getItem(key);
}

/**
 * The stored completion when it is well-formed and within `RETAKE_DAYS` UTC
 * days (not in the future); otherwise null. Never throws.
 */
export function recentCompletion(now: number): Completion | null {
  return recentCompletionOf(MATRIX_CORE, now) as Completion | null;
}

/**
 * Records a completion on UTC day `day` in form `mode`, replacing the stored
 * one, unless a valid record with a later day is stored (then it is left as
 * it is). Returns false instead of throwing when storage refuses.
 */
export function recordCompletion(day: number, mode: SessionMode, now: number): boolean {
  return recordCompletionOf(MATRIX_CORE, day, mode, now);
}

/**
 * Runs before the first render: removes an expired session, stored data
 * without a status and a finite `updatedAt`, a completion date record that is
 * malformed, dated in the future or older than `RETAKE_DAYS` UTC days, values
 * over the length caps, and any `norythia.*` key the app does not know,
 * except the keys of tests a newer build registers (`purgeStored`). An
 * unexpired session of another shape is left for `loadSession`, which reports
 * why it is discarded. Never throws.
 */
export function purgeExpired(now: number, tests: readonly AnyTestCore[] = [MATRIX_CORE]): void {
  purgeStored(now, tests);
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
  // `MATRIX_CORE` reads only the `SessionData` parts of the loaded data.
  return loadStoredSession(MATRIX_CORE, now, data as LoadedData, onDiscard);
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
  const stored = peekStoredSession(MATRIX_CORE);
  if (stored === null || stored === undefined) return stored;
  return {
    seed: stored.seed,
    dataVersion: stored.dataVersion,
    status: stored.status,
    mode: stored.head.form as SessionMode,
    currentItemId: stored.head.stepId,
    currentElapsedMs: stored.elapsedMs,
    updatedAt: stored.updatedAt,
    responseCount: stored.head.responseCount,
    pathKey: stored.head.pathKey,
  };
}

/** Stamps `updatedAt` and writes the session. Returns false instead of throwing. */
export function saveSession(session: Session, now: number): boolean {
  return saveStoredSession(MATRIX_CORE, session, now);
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
