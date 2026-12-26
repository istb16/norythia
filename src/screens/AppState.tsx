import { createContext, useContext, useEffect, useReducer, useState, type ReactNode } from "react";
import { forgetAnalytics } from "../analytics/analytics.ts";
import { useVisibleTests } from "../battery/context.ts";
import { continueContribution, forgetContribution } from "../contribution/contribution.ts";
import { sessionKey } from "../core/battery/keys.ts";
import {
  RUN_KEY,
  asCombined,
  clearRun,
  inRun,
  keptByRun,
  loadRun,
  newRun,
  runTakes,
  readRun,
  runExpired,
  saveRun,
  withBegun,
  type Run,
  type RunPlan,
} from "../core/battery/run.ts";
import {
  clearAll,
  isExpired,
  loadStoredSession,
  peekStoredSession,
  recentCompletionOf,
  recordCompletionOf,
  removeKey,
  saveStoredSession,
  utcDay,
  type DiscardReason,
  type StoredHead,
} from "../core/battery/store.ts";
import type { AnyTestCore, BaseSession, ProgressHead, TestCore } from "../core/battery/types.ts";
import type { LoadedData } from "../core/data/load.ts";
import { MATRIX_CORE } from "../core/session/definition.ts";
import type { Session } from "../core/session/engine.ts";

/**
 * - `saved`: written to storage.
 * - `failed`: storage refused; the in-memory session is updated anyway.
 * - `stale`: the session was deleted or replaced (in this tab or another), so
 *   nothing was written and the in-memory session was re-read from storage.
 */
export type CommitResult = "saved" | "failed" | "stale";

/** The app state of one test: its loaded data and its session. */
export type TestStateValue<S extends BaseSession, D> = {
  readonly data: D;
  readonly session: S | null;
  /**
   * Starts a new session of this test, replacing any other of it, and saves
   * it. Returns false when it could not be saved; the in-memory session is set
   * either way. The session's `retake` is set here, and only here, from this
   * test's completion date record (whatever the caller passed).
   */
  readonly beginSession: (next: S) => boolean;
  /**
   * Saves a later state of the current session. Refuses (`stale`) when the
   * current session is gone, belongs to another seed, `next` does not keep its
   * progress (`keepsProgress`: fewer answers, other earlier answers, or back
   * to an earlier form), or storage holds another state than this tab last
   * wrote or read (version, status, form, answer count, answer path or current
   * step), so a tab never resurrects deleted answers, rolls back another tab's
   * progress or writes a different path over it. Reopening a finished session
   * whose result has expired (in memory, or in storage after a failed write of
   * the continuation) is also refused: storage is re-read, which removes the
   * expired result, and `resultExpired` is set. Once those checks pass it
   * writes the larger of its own and the stored time of the test's clock (the
   * stored one capped): with scope `step` only for the same version, form,
   * answer count and step, with scope `session` for the same session. When
   * `next` finishes a session that was in progress in memory, it stamps
   * `completedDay` (unless already set) and writes the completion date record
   * from it, whether or not the session write succeeds; a failed record write
   * does not change the result.
   */
  readonly commitSession: (next: S) => CommitResult;
  /** Removes this test's session (keeps the language preference and every completion date record). */
  readonly discardSession: () => void;
  /** Removes every `norythia.*` key and every test's in-memory session. */
  readonly deleteAll: () => void;
  /** True when this test's saved session was dropped at load (for example after a data update). */
  readonly sessionDiscarded: boolean;
  /**
   * True when continuing a result was refused because the result had expired
   * (and was removed). Cleared when a session begins or everything is deleted.
   */
  readonly resultExpired: boolean;
  /** True when another test has a session in progress. */
  readonly otherInProgress: boolean;
};

type AppStateValue = TestStateValue<Session, LoadedData> & {
  /**
   * The age group chosen on the result screen, carried to the result details.
   * Memory only: never stored, sent or put in the URL. Cleared whenever the
   * matrix session is removed or replaced (in this tab or another).
   */
  readonly ageGroupId: string | null;
  readonly setAgeGroupId: (id: string | null) => void;
};

type SessionIdentity = Pick<BaseSession, "seed" | "dataVersion">;

function sameSession(a: SessionIdentity, b: SessionIdentity): boolean {
  return a.seed === b.seed && a.dataVersion === b.dataVersion;
}

/**
 * Equal answer counts can be different paths of an adaptive rule, so the path
 * key and the current step are part of the head. A head read from storage is
 * advisory (not checked against the data): it only decides whether to write
 * or to re-read storage, and none of its fields is copied into the session
 * except the capped elapsed time.
 */
function sameHead(a: ProgressHead, b: ProgressHead | null): boolean {
  return (
    b !== null &&
    a.form === b.form &&
    a.status === b.status &&
    a.stepId === b.stepId &&
    a.responseCount === b.responseCount &&
    a.pathKey === b.pathKey
  );
}

/** What a slot tells the provider, which keeps the run of the tests (`run.ts`). */
type SlotHooks = {
  /** A session of this test began (`begin`). */
  readonly begun: (slot: Slot, session: BaseSession, now: number) => void;
  /** A session of this test that was in progress finished (`commit`). */
  readonly finished: (slot: Slot, session: BaseSession, now: number) => void;
};

const NO_HOOKS: SlotHooks = { begun: () => {}, finished: () => {} };

/** One test's session, held outside React state so a commit from an unmount cleanup reads it synchronously. */
class Slot<S extends BaseSession = BaseSession, D = unknown> {
  session: S | null;
  // True once the current session is known to be in storage, so its absence
  // there means another tab deleted it.
  persisted: boolean;
  // Head of the state this tab last wrote or read from storage. A failed
  // write leaves it behind `session`, so it is what storage must still hold.
  storedHead: ProgressHead | null;
  discarded: boolean;
  resultExpired = false;
  readonly key: string;
  readonly core: TestCore<S, D>;
  readonly data: D;
  private readonly changed: () => void;
  private readonly replaced: () => void;
  private readonly hooks: SlotHooks;

  constructor(
    core: TestCore<S, D>,
    data: D,
    initial: S | null,
    discarded: boolean,
    changed: () => void,
    replaced: () => void,
    hooks: SlotHooks = NO_HOOKS,
  ) {
    this.core = core;
    this.hooks = hooks;
    this.data = data;
    this.changed = changed;
    this.replaced = replaced;
    this.session = initial;
    this.persisted = initial !== null;
    this.storedHead = initial === null ? null : core.head(initial);
    this.discarded = discarded;
    this.key = sessionKey(core.id);
  }

  get inProgress(): boolean {
    return this.session?.status === "in-progress";
  }

  adopt(next: S | null, persisted: boolean, inStorage = persisted): void {
    const current = this.session;
    if (next === null || current === null || !sameSession(current, next)) this.replaced();
    this.session = next;
    this.persisted = persisted;
    if (next !== null && inStorage) this.storedHead = this.core.head(next);
    this.changed();
  }

  resync = (): void => {
    const loaded = loadStoredSession(this.core, Date.now(), this.data);
    this.adopt(loaded, loaded !== null);
  };

  begin = (next: S): boolean => {
    const now = Date.now();
    // Read before the new session exists, so a session never marks itself.
    const started: S = { ...next, retake: recentCompletionOf(this.core, now) !== null };
    const saved = saveStoredSession(this.core, started, now);
    this.resultExpired = false;
    this.adopt({ ...started, updatedAt: now }, saved);
    this.hooks.begun(this as unknown as Slot, started, now);
    return saved;
  };

  /** The stored clock to carry into `next`, or null. */
  private storedElapsed(stored: StoredHead | null | undefined, next: S): number | null {
    if (stored === null || stored === undefined || !sameSession(stored, next)) return null;
    if (!Number.isFinite(stored.elapsedMs)) return null;
    if (this.core.elapsed.scope === "step") {
      // The time belongs to one step: the form, the answer count and the
      // current step must all match (a finished short form and its
      // continuation share the answer count but not the step).
      const head = this.core.head(next);
      if (
        stored.head.form !== head.form ||
        stored.head.responseCount !== head.responseCount ||
        stored.head.stepId !== head.stepId
      ) {
        return null;
      }
    }
    return Math.min(stored.elapsedMs, this.core.elapsed.capMs(this.data));
  }

  commit = (next: S): CommitResult => {
    const { core } = this;
    const current = this.session;
    const stored = peekStoredSession(core);
    const now = Date.now();
    const nextHead = core.head(next);
    // A result may be reopened (continued) only while it is kept; writing it
    // back would revive it with a new TTL. This covers the result in memory
    // and, when earlier writes of the continuation failed, the result still
    // in storage, whether the continuation is still running or has just
    // finished. Re-reading storage removes it there, unless another tab
    // already continued it.
    const reopensExpired =
      (next.status === "in-progress" &&
        current !== null &&
        current.status === "finished" &&
        isExpired(current, now, keptByRun(readRun(), core.id, current, now))) ||
      (stored !== null &&
        stored !== undefined &&
        stored.status === "finished" &&
        sameSession(stored, next) &&
        isExpired(stored, now, keptByRun(readRun(), core.id, stored, now)) &&
        (next.status !== "finished" ||
          nextHead.form !== stored.head.form ||
          nextHead.responseCount !== stored.head.responseCount));
    if (reopensExpired) {
      const reasons: DiscardReason[] = [];
      const loaded = loadStoredSession(core, Date.now(), this.data, (r) => reasons.push(r));
      if (reasons.includes("expired")) this.resultExpired = true;
      this.adopt(loaded, loaded !== null);
      return "stale";
    }
    const stale =
      current === null ||
      !sameSession(current, next) ||
      // A closure over an older state (for example a timer unmounting after
      // another tab's progress was adopted) must not roll the session back,
      // nor write another path with the same answer count over it.
      !core.keepsProgress(current, next) ||
      (stored === null && this.persisted) ||
      (stored !== null && stored !== undefined && (!sameSession(stored, next) || !sameHead(stored.head, this.storedHead)));
    if (stale) {
      this.resync();
      return "stale";
    }
    // Another tab may have saved more time than this tab's clock shows; time
    // never goes backwards. This runs only after the checks above, so the
    // stored head equals the state this tab last validated. The stored value
    // is only shape-checked, so it is capped rather than copied as is (an
    // out-of-range value would get the session discarded).
    const storedElapsed = this.storedElapsed(stored, next);
    const timed =
      storedElapsed !== null && storedElapsed > core.elapsed.of(next) ? core.elapsed.with(next, storedElapsed) : next;
    // Finishing now. The first completion day is never changed, so a
    // continued short form records the day of its own first completion.
    const finishing = current.status === "in-progress" && next.status === "finished";
    const toSave: S = finishing && timed.completedDay === null ? { ...timed, completedDay: utcDay(now) } : timed;
    const saved = saveStoredSession(core, toSave, now);
    if (finishing && toSave.completedDay !== null) {
      recordCompletionOf(core, toSave.completedDay, core.head(toSave).form, now);
    }
    this.adopt({ ...toSave, updatedAt: now }, this.persisted || saved, saved);
    if (finishing) this.hooks.finished(this as unknown as Slot, toSave, now);
    return saved ? "saved" : "failed";
  };

  discard = (): void => {
    removeKey(this.key);
    this.adopt(null, false);
  };

  /** After every key was removed. */
  reset(): void {
    this.discarded = false;
    this.resultExpired = false;
    this.adopt(null, false);
  }
}

/** What a test other than matrix starts the provider with. */
export type SlotInit = {
  readonly core: AnyTestCore;
  readonly data: unknown;
  readonly initialSession: BaseSession | null;
  readonly sessionDiscarded?: boolean;
};

type ContextValue = {
  readonly version: number;
  readonly slots: readonly Slot[];
  readonly runs: RunHolder;
  readonly deleteAll: () => void;
  readonly ageGroupId: string | null;
  readonly setAgeGroupId: (id: string | null) => void;
};

const AppStateContext = createContext<ContextValue | null>(null);

/**
 * The run of the tests (`norythia.run.v1`), held outside React state like the
 * slots, so a slot's hook reads and writes it synchronously.
 */
class RunHolder {
  run: Run | null;
  private readonly slots: () => readonly Slot[];
  private readonly changed: () => void;
  /** The ids of the tests shown in the display language (#18); null until the provider has set them (every test). */
  private shown: ReadonlySet<string> | null = null;

  constructor(slots: () => readonly Slot[], changed: () => void) {
    this.run = loadRun(Date.now());
    this.slots = slots;
    this.changed = changed;
  }

  /** The run when it has not ended, re-read from storage (another tab may have moved it). */
  private current(now: number): Run | null {
    const stored = readRun();
    this.run = stored !== null && !runExpired(stored, now) ? stored : null;
    return this.run;
  }

  private write(run: Run): void {
    saveRun(run);
    this.run = run;
    this.changed();
  }

  start = (consented = false, plan: RunPlan = "combined"): void => {
    this.write(newRun(Date.now(), consented, plan));
  };

  carryOn = (): boolean => {
    const now = Date.now();
    const run = this.current(now);
    if (run === null) {
      this.changed();
      return false;
    }
    this.write(asCombined(run, now));
    continueContribution();
    return true;
  };

  end = (): void => {
    clearRun();
    this.run = null;
    this.changed();
  };

  /** Sets the tests shown in the display language; a run is finished once every one of them it takes is. */
  setShown(ids: ReadonlySet<string>): void {
    this.shown = ids;
  }

  /** After every key was removed. */
  reset(): void {
    this.run = null;
  }

  resync = (): void => {
    this.current(Date.now());
    this.changed();
  };

  readonly hooks: SlotHooks = {
    begun: (slot, session, now) => {
      const run = this.current(now);
      if (run !== null && runTakes(slot.core.id, run.plan)) this.write(withBegun(run, slot.core.id, session, now));
    },
    finished: (slot, session, now) => {
      const run = this.current(now);
      if (run === null || !inRun(run, slot.core.id, session)) return;
      // Every test finished in the run: from now the run keeps its results for the result TTL only.
      const all = this.slots()
        .filter((s) => runTakes(s.core.id, run.plan) && (this.shown === null || this.shown.has(s.core.id)))
        .every((s) => s.session !== null && s.session.status === "finished" && inRun(run, s.core.id, s.session));
      this.write({ ...run, updatedAt: now, finishedAt: all ? now : null });
    },
  };
}

export type AppStateProviderProps = {
  /** The matrix test's data and saved session. */
  readonly data: LoadedData;
  readonly initialSession: Session | null;
  readonly sessionDiscarded?: boolean;
  /** Every other registered test, in registry order. */
  readonly others?: readonly SlotInit[];
  readonly children?: ReactNode;
};

export function AppStateProvider({
  data,
  initialSession,
  sessionDiscarded = false,
  others = [],
  children,
}: AppStateProviderProps) {
  const [ageGroupId, setAgeGroupId] = useState<string | null>(null);
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  const [{ slots, runs }] = useState(() => {
    let all: readonly Slot[] = [];
    const holder = new RunHolder(() => all, bump);
    const matrix = new Slot(MATRIX_CORE, data, initialSession, sessionDiscarded, bump, () => setAgeGroupId(null), holder.hooks);
    const rest = others.map(
      (o) => new Slot(o.core, o.data, o.initialSession, o.sessionDiscarded ?? false, bump, () => {}, holder.hooks),
    );
    all = [matrix as unknown as Slot, ...rest];
    return { slots: all, runs: holder };
  });
  // A test not shown in the display language is not waited for to finish a run (#18).
  const shownKey = useVisibleTests()
    .map((test) => test.core.id)
    .join(" ");
  useEffect(() => {
    runs.setShown(new Set(shownKey.split(" ")));
  }, [runs, shownKey]);
  const [deleteAll] = useState(() => () => {
    clearAll();
    forgetAnalytics();
    forgetContribution();
    runs.reset();
    for (const slot of slots) slot.reset();
  });

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      for (const slot of slots) {
        if (event.key === null || event.key === slot.key) slot.resync();
      }
      if (event.key === null || event.key === RUN_KEY) runs.resync();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [slots, runs]);

  const value: ContextValue = { version, slots, runs, deleteAll, ageGroupId, setAgeGroupId };
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

function useContextValue(): ContextValue {
  const value = useContext(AppStateContext);
  if (value === null) {
    throw new Error("useAppState must be used inside <AppStateProvider>");
  }
  return value;
}

function stateOf<S extends BaseSession, D>(value: ContextValue, slot: Slot<S, D>): TestStateValue<S, D> {
  return {
    data: slot.data,
    session: slot.session,
    beginSession: slot.begin,
    commitSession: slot.commit,
    discardSession: slot.discard,
    deleteAll: value.deleteAll,
    sessionDiscarded: slot.discarded,
    resultExpired: slot.resultExpired,
    otherInProgress: value.slots.some((other) => other !== (slot as unknown as Slot) && other.inProgress),
  };
}

function slotOf<S extends BaseSession, D>(value: ContextValue, id: string): Slot<S, D> {
  const slot = value.slots.find((s) => s.core.id === id);
  if (!slot) throw new Error(`test "${id}" is not registered`);
  return slot as unknown as Slot<S, D>;
}

/** The matrix test's data and session. Only valid once data has loaded. */
export function useAppState(): AppStateValue {
  const value = useContextValue();
  return {
    ...stateOf(value, slotOf<Session, LoadedData>(value, MATRIX_CORE.id)),
    ageGroupId: value.ageGroupId,
    setAgeGroupId: value.setAgeGroupId,
  };
}

/** The data and session of one registered test. */
export function useTestState<S extends BaseSession, D>(core: TestCore<S, D>): TestStateValue<S, D> {
  const value = useContextValue();
  return stateOf(value, slotOf<S, D>(value, core.id));
}

/** Every registered test's state, in registry order. */
export function useTestStates(): readonly (TestStateValue<BaseSession, unknown> & { readonly id: string })[] {
  const value = useContextValue();
  return value.slots.map((slot) => ({ ...stateOf(value, slot), id: slot.core.id }));
}

/** The run of the tests (#18): the stored record while it has not ended, and how to start or end it. */
export type RunState = {
  readonly run: Run | null;
  /** Starts a new run, replacing any other; `consented` records the two checks given for it. The tests' sessions stay. */
  readonly startRun: (consented?: boolean, plan?: RunPlan) => void;
  /** Carries the simple mode's run on as the normal mode's, keeping its finished task. False when the run has ended. */
  readonly carryOnRun: () => boolean;
  /** Ends the run (removes its record); the tests' sessions stay, with their own expiry. */
  readonly endRun: () => void;
};

export function useRun(): RunState {
  const value = useContextValue();
  return { run: value.runs.run, startRun: value.runs.start, carryOnRun: value.runs.carryOn, endRun: value.runs.end };
}
