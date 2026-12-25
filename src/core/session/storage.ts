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
import { MATRIX_CORE } from "./definition.ts";
import type { Session, SessionData, SessionMode } from "./engine.ts";

// The matrix test's storage, bound to `MATRIX_CORE`, with the signatures and
// the written bytes it had before tests were registered. The generic parts
// are in `../battery/store.ts`.

export { checkAgainstBank, pathKey } from "./check.ts";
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
