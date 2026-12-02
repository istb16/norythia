import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LoadedData } from "../core/data/load.ts";
import { itemLimitMs, type Session } from "../core/session/engine.ts";
import {
  SESSION_KEY,
  clearAll,
  isExpired,
  loadSession,
  pathKey,
  peekSession,
  recentCompletion,
  recordCompletion,
  saveSession,
  utcDay,
  type DiscardReason,
} from "../core/session/storage.ts";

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
   * when it could not be saved; the in-memory session is set either way. The
   * session's `retake` is set here, and only here, from the completion date
   * record (whatever the caller passed).
   */
  readonly beginSession: (next: Session) => boolean;
  /**
   * Saves a later state of the current session. Refuses (`stale`) when the
   * current session is gone, belongs to another seed, `next` is behind it
   * (fewer answers, or back from the standard to the short form), `next`'s
   * responses do not start with the current ones (same item, option and
   * timeout at each index), or storage holds another state than this tab
   * last wrote or read (version, status, answer count, answer path or
   * current item), so a tab never resurrects deleted answers, rolls back
   * another tab's progress or writes a different path over it. Reopening a
   * finished session whose result has expired (in memory, or in storage after
   * a failed write of the continuation) is also refused: storage is re-read,
   * which removes the expired result, and `resultExpired` is set. Once those
   * checks pass, for the same version, answer count and current item it
   * writes the larger of its own and the stored elapsed time (the stored one
   * capped at the item limit). When `next` finishes a session that was in
   * progress in memory, it stamps `completedDay` (unless already set) and
   * writes the completion date record from it, whether or not the session
   * write succeeds; a failed record write does not change the result.
   */
  readonly commitSession: (next: Session) => CommitResult;
  /** Removes the session (keeps the language preference and the completion date record). */
  readonly discardSession: () => void;
  /** Removes every `norythia.*` key and the in-memory session. */
  readonly deleteAll: () => void;
  /** True when a saved session was dropped at load (for example after a data update). */
  readonly sessionDiscarded: boolean;
  /**
   * True when continuing a result was refused because the result had expired
   * (and was removed). Cleared when a session begins or everything is deleted.
   */
  readonly resultExpired: boolean;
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

/**
 * The progress of a stored state: two states of one session differ in at
 * least one of these. Equal answer counts can be different paths of the
 * adaptive rule, so the path key and the current item are part of it. A head
 * read from storage is advisory (not checked against the bank): it only
 * decides whether to write or to re-read storage through `loadSession`, and
 * none of its fields is copied into the session except the capped elapsed time.
 */
type ProgressHead = Pick<Session, "mode" | "status" | "currentItemId"> & {
  readonly responseCount: number;
  readonly pathKey: string;
};

function headOf(session: Session): ProgressHead {
  return {
    mode: session.mode,
    status: session.status,
    currentItemId: session.currentItemId,
    responseCount: session.responses.length,
    pathKey: pathKey(session.responses),
  };
}

function sameHead(a: ProgressHead, b: ProgressHead | null): boolean {
  return (
    b !== null &&
    a.mode === b.mode &&
    a.status === b.status &&
    a.currentItemId === b.currentItemId &&
    a.responseCount === b.responseCount &&
    a.pathKey === b.pathKey
  );
}

/** True when `next` keeps every response of `current` (same item, option and timeout at each index). */
function extendsResponses(current: Session, next: Session): boolean {
  if (next.responses.length < current.responses.length) return false;
  return current.responses.every((r, i) => {
    const n = next.responses[i];
    return n !== undefined && n.itemId === r.itemId && n.optionIndex === r.optionIndex && n.timedOut === r.timedOut;
  });
}

export function AppStateProvider({
  data,
  initialSession,
  sessionDiscarded = false,
  children,
}: AppStateProviderProps) {
  const [session, setSession] = useState<Session | null>(initialSession);
  const [discarded, setDiscarded] = useState(sessionDiscarded);
  const [resultExpired, setResultExpired] = useState(false);
  const [ageGroupId, setAgeGroupId] = useState<string | null>(null);
  // Read synchronously by `commitSession`, which can run from an unmount
  // cleanup after the session was cleared in the same tick.
  const sessionRef = useRef<Session | null>(initialSession);
  // True once the current session is known to be in storage, so its absence
  // there means another tab deleted it.
  const persistedRef = useRef(initialSession !== null);
  // Head (version, status, answer count, path and current item) of the state
  // this tab last wrote or read from storage. A failed write leaves it behind `sessionRef`, so it is what
  // storage must still hold.
  const storedHeadRef = useRef<ProgressHead | null>(initialSession === null ? null : headOf(initialSession));

  const adopt = useCallback((next: Session | null, persisted: boolean, inStorage = persisted) => {
    const current = sessionRef.current;
    // The age group belongs to the result of one session.
    if (next === null || current === null || !sameSession(current, next)) setAgeGroupId(null);
    sessionRef.current = next;
    persistedRef.current = persisted;
    if (next !== null && inStorage) storedHeadRef.current = headOf(next);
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
      // Read before the new session exists, so a session never marks itself.
      const started: Session = { ...next, retake: recentCompletion(now) !== null };
      const saved = saveSession(started, now);
      adopt({ ...started, updatedAt: now }, saved);
      setResultExpired(false);
      return saved;
    },
    [adopt],
  );

  const commitSession = useCallback(
    (next: Session): CommitResult => {
      const current = sessionRef.current;
      const stored = peekSession();
      const now = Date.now();
      // A result may be reopened (continued) only while it is kept; writing it
      // back would revive it with a new TTL. This covers the result in memory
      // and, when earlier writes of the continuation failed, the result still
      // in storage, whether the continuation is still running or has just
      // finished. Re-reading storage removes it there, unless another tab
      // already continued it.
      const reopensExpired =
        (next.status === "in-progress" && current !== null && current.status === "finished" && isExpired(current, now)) ||
        (stored !== null &&
          stored !== undefined &&
          stored.status === "finished" &&
          sameSession(stored, next) &&
          isExpired(stored, now) &&
          (next.status !== "finished" || next.mode !== stored.mode || next.responses.length !== stored.responseCount));
      if (reopensExpired) {
        const reasons: DiscardReason[] = [];
        const loaded = loadSession(Date.now(), data, (r) => reasons.push(r));
        adopt(loaded, loaded !== null);
        if (reasons.includes("expired")) setResultExpired(true);
        return "stale";
      }
      const stale =
        current === null ||
        !sameSession(current, next) ||
        // A closure over an older state (for example a timer unmounting after
        // another tab's progress was adopted) must not roll the session back,
        // nor write another path with the same answer count over it.
        !extendsResponses(current, next) ||
        (current.mode === "standard" && next.mode === "short") ||
        (stored === null && persistedRef.current) ||
        (stored !== null && stored !== undefined && (!sameSession(stored, next) || !sameHead(stored, storedHeadRef.current)));
      if (stale) {
        resync();
        return "stale";
      }
      // Another tab on the same item may have saved more time than this tab's
      // clock shows; time spent on an item never goes backwards. This runs
      // only after the checks above, so the stored head equals the state this
      // tab last validated. The stored value is only shape-checked, so it is
      // capped at the item limit rather than copied as is (an out-of-range
      // value would get the session discarded). The time belongs to one item:
      // the version, the answer count and the current item must all match (a
      // finished short form and its continuation share the answer count but
      // not the item).
      const storedElapsed =
        stored !== null &&
        stored !== undefined &&
        sameSession(stored, next) &&
        stored.mode === next.mode &&
        stored.responseCount === next.responses.length &&
        stored.currentItemId === next.currentItemId &&
        Number.isFinite(stored.currentElapsedMs)
          ? Math.min(stored.currentElapsedMs, itemLimitMs(data))
          : null;
      const timed =
        storedElapsed !== null && storedElapsed > next.currentElapsedMs
          ? { ...next, currentElapsedMs: storedElapsed }
          : next;
      // Finishing now. The first completion day is never changed, so a
      // continued short form records the day of its own first completion.
      const finishing = current.status === "in-progress" && next.status === "finished";
      const toSave: Session =
        finishing && timed.completedDay === null ? { ...timed, completedDay: utcDay(now) } : timed;
      const saved = saveSession(toSave, now);
      if (finishing && toSave.completedDay !== null) recordCompletion(toSave.completedDay, toSave.mode, now);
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
    setResultExpired(false);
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
      resultExpired,
      ageGroupId,
      setAgeGroupId,
    }),
    [data, session, beginSession, commitSession, discardSession, deleteAll, discarded, resultExpired, ageGroupId],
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
