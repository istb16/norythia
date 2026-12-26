import * as v from "valibot";
import { DAY_MS, RESULT_TTL_MS, RETAKE_DAYS, SESSION_TTL_MS, STORAGE_PREFIX } from "../../config.ts";
import { RUN_KEY, keptByRun, parseRun, readRun, runExpired, type Run } from "./run.ts";
import { parseContribution } from "../contribution/record.ts";
import {
  ANALYTICS_KEY,
  CONTRIBUTION_KEY,
  MAX_TEST_ID_LENGTH,
  PREFS_KEY,
  TEST_ID_PATTERN,
  historyKey,
  parseAnalyticsChoice,
  parsePatternKey,
  sessionKey,
} from "./keys.ts";
import {
  EnvelopeSchema,
  LooseHistorySchema,
  MAX_STORED_HISTORY_LENGTH,
  MAX_STORED_SESSION_LENGTH,
  historySchemaOf,
  sessionSchemaOf,
} from "./schema.ts";
import type { AnyTestCore, BaseSession, ProgressHead, TestCore } from "./types.ts";

export type DiscardReason = "expired" | "invalid" | "mismatch";

/** The most recent completion of a test: its UTC day number and form. No time of day, answers or result. */
export interface Completion {
  day: number;
  mode: string;
}

function storage(): Storage {
  return globalThis.localStorage;
}

function readKey(key: string): string | null {
  return storage().getItem(key);
}

/** Removes a key. Never throws. */
export function removeKey(key: string): void {
  try {
    storage().removeItem(key);
  } catch {
    // Nothing more can be done if storage refuses.
  }
}

/** Parses JSON within a length cap; null when over the cap or not JSON. */
function parseCapped(raw: string, cap: number): unknown {
  if (raw.length > cap) return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

function parseWith<T>(schema: v.GenericSchema<unknown, T>, raw: string, cap: number): T | null {
  const value = parseCapped(raw, cap);
  if (value === undefined) return null;
  const result = v.safeParse(schema, value);
  return result.success ? result.output : null;
}

/** The stored session of a test parsed against its schema, or null (also when over the length cap). */
export function parseStoredSession<S extends BaseSession>(core: TestCore<S>, raw: string): S | null {
  return parseWith(sessionSchemaOf<S>(core), raw, MAX_STORED_SESSION_LENGTH);
}

/**
 * An unfinished session expires `SESSION_TTL_MS` after `updatedAt`, a finished
 * one `RESULT_TTL_MS` after. A session stamped in the future is expired.
 * With `keptByRun`, a finished session is not expired: the run of the
 * tests it was taken in (`run.ts`) keeps it until the run ends.
 */
export function isExpired(session: Pick<BaseSession, "status" | "updatedAt">, now: number, keptByRun = false): boolean {
  if (session.updatedAt > now) return true;
  if (keptByRun && session.status === "finished") return false;
  const ttl = session.status === "finished" ? RESULT_TTL_MS : SESSION_TTL_MS;
  return now - session.updatedAt >= ttl;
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

/**
 * The saved session of a test, or null. A session that is over the length
 * cap, malformed, expired, of another data version or not consistent with
 * the loaded data is removed and reported through `onDiscard`. Returns null
 * when storage cannot be read.
 */
export function loadStoredSession<S extends BaseSession, D>(
  core: TestCore<S, D>,
  now: number,
  data: D,
  onDiscard?: (reason: DiscardReason) => void,
): S | null {
  const key = sessionKey(core.id);
  let raw: string | null;
  try {
    raw = readKey(key);
  } catch {
    return null;
  }
  if (raw === null) return null;

  const session = parseStoredSession(core, raw);
  const reason: DiscardReason | null =
    session === null
      ? "invalid"
      : isExpired(session, now, keptByRun(readRun(), core.id, session, now))
        ? "expired"
        : session.dataVersion === core.dataVersion(data) && core.check(session, data)
          ? null
          : "mismatch";
  if (reason === null) return session;
  removeKey(key);
  onDiscard?.(reason);
  return null;
}

/**
 * What another tab may have left in storage, as far as a stale-write check
 * needs it. Advisory only: it is shape-checked, not checked against the data.
 */
export interface StoredHead {
  readonly seed: number;
  readonly dataVersion: string;
  readonly status: BaseSession["status"];
  readonly updatedAt: number;
  readonly head: ProgressHead;
  /** The test's carried clock (`elapsed.of`), not capped. */
  readonly elapsedMs: number;
}

/**
 * The identity and progress of a test's stored session without checking it
 * against the data. Null when nothing (or nothing well-formed, including an
 * entry over the length or schema caps) is stored, undefined when storage
 * cannot be read. The caps bound the work of the head.
 */
export function peekStoredSession<S extends BaseSession>(core: TestCore<S>): StoredHead | null | undefined {
  let raw: string | null;
  try {
    raw = readKey(sessionKey(core.id));
  } catch {
    return undefined;
  }
  const session = raw === null ? null : parseStoredSession(core, raw);
  if (session === null) return null;
  return {
    seed: session.seed,
    dataVersion: session.dataVersion,
    status: session.status,
    updatedAt: session.updatedAt,
    head: core.head(session),
    elapsedMs: core.elapsed.of(session),
  };
}

/** Stamps `updatedAt` and writes a test's session. Returns false instead of throwing. */
export function saveStoredSession<S extends BaseSession>(core: TestCore<S>, session: S, now: number): boolean {
  try {
    storage().setItem(sessionKey(core.id), JSON.stringify({ ...session, updatedAt: now }));
    return true;
  } catch {
    return false;
  }
}

function parseHistory(core: AnyTestCore, raw: string): Completion | null {
  return parseWith(historySchemaOf(core), raw, MAX_STORED_HISTORY_LENGTH)?.last ?? null;
}

/**
 * A test's stored completion when it is well-formed and within `RETAKE_DAYS`
 * UTC days (not in the future); otherwise null. Never throws.
 */
export function recentCompletionOf(core: AnyTestCore, now: number): Completion | null {
  try {
    const raw = readKey(historyKey(core.id));
    const last = raw === null ? null : parseHistory(core, raw);
    return last !== null && isRecentDay(last.day, now) ? last : null;
  } catch {
    return null;
  }
}

/**
 * Records a completion of a test on UTC day `day` in form `mode`, replacing
 * the stored one, unless a valid record with a later day is stored (then it
 * is left as it is). Returns false instead of throwing when storage refuses.
 */
export function recordCompletionOf(core: AnyTestCore, day: number, mode: string, now: number): boolean {
  try {
    const stored = recentCompletionOf(core, now);
    if (stored !== null && stored.day > day) return true;
    storage().setItem(historyKey(core.id), JSON.stringify({ schemaVersion: 1, last: { day, mode } }));
    return true;
  } catch {
    return false;
  }
}

/** True when the session string of test `id` passes the TTL envelope (or the run keeps it) within the length cap. */
function sessionEnvelopeKept(raw: string | null, now: number, id: string, run: Run | null): boolean {
  const envelope = raw === null ? null : parseWith(EnvelopeSchema, raw, MAX_STORED_SESSION_LENGTH);
  if (envelope === null) return false;
  const identity = envelope as { seed?: unknown; dataVersion?: unknown };
  const kept = keptByRun(
    run,
    id,
    {
      seed: typeof identity.seed === "number" ? identity.seed : undefined,
      dataVersion: typeof identity.dataVersion === "string" ? identity.dataVersion : undefined,
    },
    now,
  );
  return !isExpired(envelope, now, kept);
}

/**
 * Whether the startup purge keeps a key. Registered keys get the length cap,
 * the session TTL and the test's own record schema. A key of the per-test
 * form whose id is valid and not registered is kept within the length caps
 * when it passes the loose check (the TTL envelope, or an integer day inside
 * the retake window), so a newer build's data survives. The run record
 * (`run.ts`) is kept while it has not ended, and a finished session it
 * names is kept with it. The analytics answer and the
 * contribution record are kept while well-formed (the app drops the parts that
 * ran out when it reads it). Any other `norythia.*` key goes.
 */
function keeps(key: string, raw: string | null, now: number, tests: readonly AnyTestCore[], run: Run | null): boolean {
  if (key === PREFS_KEY) return true;
  if (key === ANALYTICS_KEY) return parseAnalyticsChoice(raw) !== null;
  if (key === CONTRIBUTION_KEY) return parseContribution(raw) !== null;
  if (key === RUN_KEY) return run !== null;
  for (const core of tests) {
    if (key === sessionKey(core.id)) return sessionEnvelopeKept(raw, now, core.id, run);
    if (key === historyKey(core.id)) {
      const last = raw === null ? null : parseHistory(core, raw);
      return last !== null && isRecentDay(last.day, now);
    }
  }
  const pattern = parsePatternKey(key);
  if (pattern === null) return false;
  const { kind, id } = pattern;
  if (id.length > MAX_TEST_ID_LENGTH || !TEST_ID_PATTERN.test(id)) return false;
  // A registered id owns only its own keys (matrix: the legacy ones).
  if (tests.some((core) => core.id === id)) return false;
  if (kind === "session") return sessionEnvelopeKept(raw, now, id, run);
  const last = raw === null ? null : parseWith(LooseHistorySchema, raw, MAX_STORED_HISTORY_LENGTH);
  return last !== null && isRecentDay(last.last.day, now);
}

/**
 * Runs before the first render and removes every `norythia.*` key `keeps`
 * refuses. An unexpired session of another shape is left for the load, which
 * reports why it is discarded. Never throws.
 */
export function purgeStored(now: number, tests: readonly AnyTestCore[]): void {
  try {
    const store = storage();
    const keys: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key !== null) keys.push(key);
    }
    const rawRun = store.getItem(RUN_KEY);
    const parsedRun = rawRun === null ? null : parseRun(rawRun);
    // The run is read once, before any key goes: an ended run keeps nothing.
    const run = parsedRun !== null && !runExpired(parsedRun, now) ? parsedRun : null;
    for (const key of keys) {
      if (!key.startsWith(STORAGE_PREFIX)) continue;
      if (!keeps(key, store.getItem(key), now, tests, run)) removeKey(key);
    }
  } catch {
    // Storage unavailable: nothing is stored, so nothing needs purging.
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
