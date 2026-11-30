import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LoadedData } from "../core/data/load.ts";
import { itemLimitMs, type Session } from "../core/session/engine.ts";
import { SESSION_KEY, clearAll, loadSession, peekSession, saveSession } from "../core/session/storage.ts";

/**
 * - `saved`: written to storage.
 * - `failed`: storage refused; the in-memory session is updated anyway.
 * - `stale`: the session was deleted or replaced (in this tab or another), so
 *   nothing was written and the in-memory session was re-read from storage.
 */
export type CommitResult = "saved" | "failed" | "stale";

type AppStateValue = {
  readonly data: LoadedData;
  readonly session: Session | null;
  /**
   * Starts a new session, replacing any other, and saves it. Returns false
   * when it could not be saved; the in-memory session is set either way.
   */
  readonly beginSession: (next: Session) => boolean;
  /**
   * Saves a later state of the current session. Refuses (`stale`) when the
   * current session is gone, belongs to another seed, or storage already holds
   * a later state of it, so a tab never resurrects deleted answers or rolls
   * back another tab's progress. For the same answer count it writes the
   * larger of its own and the stored elapsed time (the stored one capped at
   * the item limit).
   */
  readonly commitSession: (next: Session) => CommitResult;
  /** Removes the session (keeps the language preference). */
  readonly discardSession: () => void;
  /** Removes every `norythia.*` key and the in-memory session. */
  readonly deleteAll: () => void;
  /** True when a saved session was dropped at load (for example after a data update). */
  readonly sessionDiscarded: boolean;
  /**
   * The age group chosen on the result screen, carried to the result details.
   * Memory only: never stored, sent or put in the URL. Cleared whenever the
   * session is removed or replaced (in this tab or another).
   */
  readonly ageGroupId: string | null;
  readonly setAgeGroupId: (id: string | null) => void;
};

const AppStateContext = createContext<AppStateValue | null>(null);

export type AppStateProviderProps = {
  readonly data: LoadedData;
  readonly initialSession: Session | null;
  readonly sessionDiscarded?: boolean;
  readonly children?: ReactNode;
};

type SessionIdentity = Pick<Session, "seed" | "dataVersion">;

function sameSession(a: SessionIdentity, b: SessionIdentity): boolean {
  return a.seed === b.seed && a.dataVersion === b.dataVersion;
}

export function AppStateProvider({
  data,
  initialSession,
  sessionDiscarded = false,
  children,
}: AppStateProviderProps) {
  const [session, setSession] = useState<Session | null>(initialSession);
  const [discarded, setDiscarded] = useState(sessionDiscarded);
  const [ageGroupId, setAgeGroupId] = useState<string | null>(null);
  // Read synchronously by `commitSession`, which can run from an unmount
  // cleanup after the session was cleared in the same tick.
  const sessionRef = useRef<Session | null>(initialSession);
  // True once the current session is known to be in storage, so its absence
  // there means another tab deleted it.
  const persistedRef = useRef(initialSession !== null);
  // Answer count of the state this tab last wrote or read from storage. A failed
  // write leaves it behind `sessionRef`, so it is what storage must still hold.
  const storedCountRef = useRef(initialSession?.responses.length ?? 0);

  const adopt = useCallback((next: Session | null, persisted: boolean, inStorage = persisted) => {
    const current = sessionRef.current;
    // The age group belongs to the result of one session.
    if (next === null || current === null || !sameSession(current, next)) setAgeGroupId(null);
    sessionRef.current = next;
    persistedRef.current = persisted;
    if (next !== null && inStorage) storedCountRef.current = next.responses.length;
    setSession(next);
  }, []);

  const resync = useCallback(() => {
    const loaded = loadSession(Date.now(), data);
    adopt(loaded, loaded !== null);
  }, [adopt, data]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === SESSION_KEY) resync();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [resync]);

  const beginSession = useCallback(
    (next: Session) => {
      const now = Date.now();
      const saved = saveSession(next, now);
      adopt({ ...next, updatedAt: now }, saved);
      return saved;
    },
    [adopt],
  );

  const commitSession = useCallback(
    (next: Session): CommitResult => {
      const current = sessionRef.current;
      const stored = peekSession();
      const stale =
        current === null ||
        !sameSession(current, next) ||
        // A closure over an older state (for example a timer unmounting after
        // another tab's progress was adopted) must not roll the session back.
        next.responses.length < current.responses.length ||
        (stored === null && persistedRef.current) ||
        (stored !== null && stored !== undefined && (!sameSession(stored, next) || stored.responseCount !== storedCountRef.current));
      if (stale) {
        resync();
        return "stale";
      }
      // Another tab on the same item may have saved more time than this tab's
      // clock shows; time spent on an item never goes backwards. The stored
      // value is only shape-checked, so it is capped at the item limit rather
      // than copied as is (an out-of-range value would get the session discarded).
      const storedElapsed =
        stored !== null &&
        stored !== undefined &&
        sameSession(stored, next) &&
        stored.responseCount === next.responses.length &&
        Number.isFinite(stored.currentElapsedMs)
          ? Math.min(stored.currentElapsedMs, itemLimitMs(data))
          : null;
      const toSave =
        storedElapsed !== null && storedElapsed > next.currentElapsedMs
          ? { ...next, currentElapsedMs: storedElapsed }
          : next;
      const now = Date.now();
      const saved = saveSession(toSave, now);
      adopt({ ...toSave, updatedAt: now }, persistedRef.current || saved, saved);
      return saved ? "saved" : "failed";
    },
    [adopt, data, resync],
  );

  const discardSession = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Storage unavailable: nothing was stored.
    }
    adopt(null, false);
  }, [adopt]);

  const deleteAll = useCallback(() => {
    clearAll();
    adopt(null, false);
    setDiscarded(false);
  }, [adopt]);

  const value = useMemo<AppStateValue>(
    () => ({
      data,
      session,
      beginSession,
      commitSession,
      discardSession,
      deleteAll,
      sessionDiscarded: discarded,
      ageGroupId,
      setAgeGroupId,
    }),
    [data, session, beginSession, commitSession, discardSession, deleteAll, discarded, ageGroupId],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

/** The loaded data and the session. Only valid once data has loaded. */
export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (value === null) {
    throw new Error("useAppState must be used inside <AppStateProvider>");
  }
  return value;
}

/** Like `useAppState`, but null while data is loading or failed to load. */
export function useOptionalAppState(): AppStateValue | null {
  return useContext(AppStateContext);
}
