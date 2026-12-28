import { keptByRun, readRun } from "../../core/battery/run.ts";
import { sessionKey } from "../../core/battery/keys.ts";
import {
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
} from "../../core/battery/store.ts";
import type { BaseSession, ProgressHead, TestCore } from "../../core/battery/types.ts";

/**
 * - `saved`: written to storage.
 * - `failed`: storage refused; the in-memory session is updated anyway.
 * - `stale`: the session was deleted or replaced (in this tab or another), so
 *   nothing was written and the in-memory session was re-read from storage.
 */
export type CommitResult = "saved" | "failed" | "stale";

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
export type SlotHooks = {
  /** A session of this test began (`begin`). */
  readonly begun: (slot: Slot, session: BaseSession, now: number) => void;
  /** A session of this test that was in progress finished (`commit`). */
  readonly finished: (slot: Slot, session: BaseSession, now: number) => void;
};

const NO_HOOKS: SlotHooks = { begun: () => {}, finished: () => {} };

/** One test's session, held outside React state so a commit from an unmount cleanup reads it synchronously. */
export class Slot<S extends BaseSession = BaseSession, D = unknown> {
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
