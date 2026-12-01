import * as v from "valibot";
import { RESULT_TTL_MS, SESSION_TTL_MS, STORAGE_PREFIX } from "../../config.ts";
import { OPTION_COUNT, SCHEMA_VERSION } from "../data/schemas.ts";
import { SESSION_MODES, formLength, itemLimitMs, sessionForm, type Session, type SessionData } from "./engine.ts";

export const SESSION_KEY = `${STORAGE_PREFIX}session.v1`;
export const PREFS_KEY = `${STORAGE_PREFIX}prefs.v1`;
const KNOWN_KEYS: ReadonlySet<string> = new Set([SESSION_KEY, PREFS_KEY]);

const ResponseSchema = v.strictObject({
  itemId: v.string(),
  optionIndex: v.nullable(v.number()),
  correct: v.boolean(),
  rtMs: v.number(),
  timedOut: v.boolean(),
});

/** Shape only; range and bank checks are in `checkAgainstBank`. */
const SessionSchema = v.strictObject({
  schemaVersion: v.literal(SCHEMA_VERSION),
  dataVersion: v.string(),
  seed: v.number(),
  consent: v.literal(true),
  status: v.picklist(["in-progress", "finished"]),
  mode: v.picklist(SESSION_MODES),
  extended: v.boolean(),
  updatedAt: v.pipe(v.number(), v.finite()),
  responses: v.array(ResponseSchema),
  currentItemId: v.nullable(v.string()),
  currentElapsedMs: v.number(),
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

/**
 * Runs before the first render: removes an expired session, stored data
 * without a status and a finite `updatedAt`, and any `norythia.*` key the app
 * does not know. An unexpired session of another shape is left for
 * `loadSession`, which reports why it is discarded. Never throws.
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
      }
    }
  } catch {
    // Storage unavailable: nothing is stored, so nothing needs purging.
  }
}

function isNonNegative(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

/** The fixed form of the session, or null when the bank cannot form one. */
function formOf(session: Session, data: SessionData): string[] | null {
  try {
    return sessionForm(data, session.seed);
  } catch {
    return null;
  }
}

/**
 * True when the session is consistent with the loaded item bank and model: the
 * responses follow the session's fixed form in order, a finished session has
 * answered every item of its version, and an unfinished one shows the next
 * item of the form. A continued session is a standard one that has at least
 * the short form's answers.
 */
export function checkAgainstBank(session: Session, data: SessionData): boolean {
  if (session.dataVersion !== data.manifest.dataVersion) return false;
  if (!isNonNegative(session.seed)) return false;
  if (!isNonNegative(session.currentElapsedMs) || session.currentElapsedMs > itemLimitMs(data)) return false;
  if (session.extended && (session.mode !== "standard" || session.responses.length < formLength(data, "short"))) {
    return false;
  }
  const total = formLength(data, session.mode);
  if (session.responses.length > total) return false;
  const form = formOf(session, data);
  if (form === null) return false;

  const bank = new Map(data.items.items.map((item) => [item.id, item]));
  for (const [i, r] of session.responses.entries()) {
    const item = bank.get(r.itemId);
    if (!item || r.itemId !== form[i]) return false;
    if (!isNonNegative(r.rtMs)) return false;
    if (r.timedOut) {
      if (r.optionIndex !== null || r.correct) return false;
    } else {
      const i = r.optionIndex;
      if (i === null || !Number.isInteger(i) || i < 0 || i >= OPTION_COUNT) return false;
      if (r.correct !== (i === item.answerIndex)) return false;
    }
  }

  if (session.status === "finished") {
    return session.responses.length === total && session.currentItemId === null;
  }
  const next = form[session.responses.length];
  return session.responses.length < total && next !== undefined && session.currentItemId === next;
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

/** What another tab may have left in storage, as far as a stale-write check needs it. */
export type StoredSessionHead = Pick<
  Session,
  "seed" | "dataVersion" | "status" | "mode" | "currentElapsedMs" | "updatedAt"
> & {
  readonly responseCount: number;
};

/**
 * The identity and progress of the stored session without validating it
 * against the bank. Null when nothing (or nothing well-formed) is stored,
 * undefined when storage cannot be read.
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
    currentElapsedMs: session.currentElapsedMs,
    updatedAt: session.updatedAt,
    responseCount: session.responses.length,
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
