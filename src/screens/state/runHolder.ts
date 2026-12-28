import { continueContribution } from "../../contribution/contribution.ts";
import {
  asCombined,
  clearRun,
  inRun,
  loadRun,
  newRun,
  readRun,
  runExpired,
  runTakes,
  saveRun,
  withBegun,
  type Run,
  type RunPlan,
} from "../../core/battery/run.ts";
import type { Slot, SlotHooks } from "./slot.ts";

/**
 * The run of the tests (`norythia.run.v1`), held outside React state like the
 * slots, so a slot's hook reads and writes it synchronously.
 */
export class RunHolder {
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
