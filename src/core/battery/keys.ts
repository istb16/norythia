import { STORAGE_PREFIX } from "../../config.ts";

/** A test id: a lower-case letter, then up to 31 lower-case letters, digits or hyphens. */
export const TEST_ID_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;
/** Longest test id, also for keys of tests this build does not know. */
export const MAX_TEST_ID_LENGTH = 32;

/**
 * The matrix test keeps the keys it had before tests were registered, so
 * saved sessions and retake records carry over. It never uses the
 * `norythia.session.matrix.v1` form.
 */
export const MATRIX_ID = "matrix";

export const PREFS_KEY = `${STORAGE_PREFIX}prefs.v1`;
/** Whether visits may be measured: `{choice}`; absent until the question is answered. */
export const ANALYTICS_KEY = `${STORAGE_PREFIX}analytics.v1`;
/** The contribution of answers in progress and the numbers that delete the sent ones (`../contribution/record.ts`). */
export const CONTRIBUTION_KEY = `${STORAGE_PREFIX}contribution.v1`;
const LEGACY_SESSION_KEY = `${STORAGE_PREFIX}session.v1`;
const LEGACY_HISTORY_KEY = `${STORAGE_PREFIX}history.v1`;

export type AnalyticsChoice = "granted" | "denied";

/** The stored answer, or null when there is none or it is malformed. Never throws. */
export function parseAnalyticsChoice(raw: string | null): AnalyticsChoice | null {
  if (raw === null || raw.length > 64) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || !("choice" in value)) return null;
    return value.choice === "granted" || value.choice === "denied" ? value.choice : null;
  } catch {
    return null;
  }
}

/** The key of a test's session: `norythia.session.<id>.v1`, or the legacy key for matrix. */
export function sessionKey(id: string): string {
  return id === MATRIX_ID ? LEGACY_SESSION_KEY : `${STORAGE_PREFIX}session.${id}.v1`;
}

/** The key of a test's completion date record: `norythia.history.<id>.v1`, or the legacy key for matrix. */
export function historyKey(id: string): string {
  return id === MATRIX_ID ? LEGACY_HISTORY_KEY : `${STORAGE_PREFIX}history.${id}.v1`;
}

const PATTERN_KEY = /^norythia\.(session|history)\.([^.]*)\.v1$/;

/**
 * The kind and id of a key of the per-test form, or null. The id is returned
 * as written; whether it is a valid id is the caller's check.
 */
export function parsePatternKey(key: string): { readonly kind: "session" | "history"; readonly id: string } | null {
  const match = PATTERN_KEY.exec(key);
  if (!match) return null;
  const [, kind, id] = match;
  return kind === "session" || kind === "history" ? { kind, id: id ?? "" } : null;
}
