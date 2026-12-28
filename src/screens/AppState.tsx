import { createContext, useContext, useEffect, useReducer, useState, type ReactNode } from "react";
import { forgetAnalytics } from "../analytics/analytics.ts";
import { useVisibleTests } from "../battery/context.ts";
import { forgetContribution } from "../contribution/contribution.ts";
import { RUN_KEY, type Run, type RunPlan } from "../core/battery/run.ts";
import { clearAll } from "../core/battery/store.ts";
import type { AnyTestCore, BaseSession, TestCore } from "../core/battery/types.ts";
import type { LoadedData } from "../core/data/load.ts";
import { MATRIX_CORE } from "../core/session/definition.ts";
import type { Session } from "../core/session/engine.ts";
import { RunHolder } from "./state/runHolder.ts";
import { Slot, type CommitResult } from "./state/slot.ts";

export type { CommitResult };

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
