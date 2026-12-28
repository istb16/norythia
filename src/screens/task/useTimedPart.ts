import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { BaseSession } from "../../core/battery/types.ts";
import type { CommitResult } from "../AppState.tsx";
import { useFinish } from "../run/finish.ts";
import { watchHidden } from "./watchHidden.ts";

/** What a page notes when it first sees a running part; each task's own clock rule defines and reads it. */
type PageClock = { readonly wall0: number; readonly mono0: number; readonly elapsed0: number };

/** The part being timed, as its session stores it: a block, the one timed part, or a shown word. */
type Part = { readonly startedAt: number; readonly index?: number };

export type TimedPartOptions<S extends BaseSession, P extends Part> = {
  readonly testId: string;
  /** Where a finished sitting goes, unless a mode's run goes on (`useFinish`). */
  readonly resultPath: string;
  readonly session: S | null;
  readonly commitSession: (next: S) => CommitResult;
  readonly limitMs: number;
  /** How often the page reads the clocks while a part runs. */
  readonly tickMs: number;
  /** The running part of a session, or null. */
  readonly partOf: (session: S) => P | null;
  /** The task's clock rule: the page's first sight of a part, and the time on it now. */
  readonly see: (part: P, limitMs: number, wall: number, mono: number) => { readonly clock: PageClock; readonly anomaly: boolean };
  readonly read: (part: P, clock: PageClock, wall: number, mono: number) => { readonly elapsedMs: number; readonly anomaly: boolean };
  /** Count an interruption or a clock anomaly in the running part. */
  readonly markHidden: (session: S) => S;
  readonly markClock: (session: S) => S;
  /** Ends the running part because its time is up. */
  readonly end: (session: S) => S;
};

export type TimedPart<S> = {
  /** The identity of the running part, or null. */
  readonly running: string | null;
  /** The time on the running part as last read, capped at the limit. */
  readonly elapsed: number;
  /** True once a state could not be saved. */
  readonly saveFailed: boolean;
  /** Saves what `apply` makes of the latest state; nothing when it returns that state as it is. */
  readonly update: (apply: (session: S) => S) => void;
  /** Like `update`, for a step that starts a part here, so its first sight is not an interruption. */
  readonly start: (apply: (session: S) => S) => void;
  /** Applies an action at the elapsed time now; at or past the limit the part ends instead. */
  readonly act: (apply: (session: S, elapsedMs: number) => S) => void;
};

/**
 * Runs the timed parts of a test page. A part's `startedAt` and `deadlineAt`
 * are stored when it starts and never change; the page reads the time on it
 * with the task's own clock rule. When the page first sees a running part it
 * did not start (a reload, another tab), and whenever it is hidden, the part
 * counts one interruption; a clock anomaly counts once each time it begins.
 * At the limit, also one that passed while the page was away, the part ends.
 */
export function useTimedPart<S extends BaseSession, P extends Part>({
  testId,
  resultPath,
  session,
  commitSession,
  limitMs,
  tickMs,
  partOf,
  see,
  read,
  markHidden,
  markClock,
  end,
}: TimedPartOptions<S, P>): TimedPart<S> {
  const finish = useFinish(testId, resultPath);
  const [saveFailed, setSaveFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const sessionRef = useRef<S | null>(session);
  const clockRef = useRef<{ readonly key: string; readonly clock: PageClock } | null>(null);
  const anomalyRef = useRef(false);
  // Parts this page started: their first sight is not an interruption.
  const startedHere = useRef(new Set<string>());
  // Set while the page unloads (`watchHidden`).
  const unloading = useRef(false);

  useLayoutEffect(() => {
    sessionRef.current = session;
  }, [session]);

  function keyOf(state: S | null): string | null {
    const part = state ? partOf(state) : null;
    return state && part ? `${state.seed}:${part.index ?? 0}:${part.startedAt}` : null;
  }

  /** Saves a later state; the latest saved state is read by the next action at once, before React renders it. */
  function save(next: S): void {
    const result = commitSession(next);
    if (result === "failed") setSaveFailed(true);
    if (result === "stale") return;
    sessionRef.current = next;
    if (next.status === "finished") finish(next);
  }

  /** The time on the running part now, counting a clock anomaly when one begins; null when no part runs here. */
  function readClock(): number | null {
    const current = sessionRef.current;
    const part = current ? partOf(current) : null;
    const seen = clockRef.current;
    if (!current || !part || !seen || seen.key !== keyOf(current)) return null;
    const wall = Date.now();
    const mono = performance.now();
    const now = read(part, seen.clock, wall, mono);
    if (now.anomaly && !anomalyRef.current) {
      save(markClock(current));
      // Measure the drift afresh from here, keeping the time already used.
      clockRef.current = { key: seen.key, clock: { wall0: wall, mono0: mono, elapsed0: Math.min(limitMs, now.elapsedMs) } };
    }
    anomalyRef.current = now.anomaly;
    return now.elapsedMs;
  }

  /** Ends the running part when its time is up. True when it did. */
  function endIfDue(elapsedMs: number): boolean {
    const current = sessionRef.current;
    if (!current || elapsedMs < limitMs) return false;
    save(end(current));
    return true;
  }

  const onSight = useEffectEvent((key: string) => {
    const current = sessionRef.current;
    const part = current ? partOf(current) : null;
    if (!current || !part || clockRef.current?.key === key) return;
    const seen = see(part, limitMs, Date.now(), performance.now());
    clockRef.current = { key, clock: seen.clock };
    anomalyRef.current = seen.anomaly;
    let next = current;
    if (!startedHere.current.has(key)) next = markHidden(next);
    if (seen.anomaly) next = markClock(next);
    if (seen.clock.elapsed0 >= limitMs) next = end(next);
    setElapsed(seen.clock.elapsed0);
    if (next !== current) save(next);
  });

  const onTick = useEffectEvent(() => {
    const now = readClock();
    if (now === null) return;
    setElapsed(Math.min(limitMs, now));
    endIfDue(now);
  });

  const onHidden = useEffectEvent((key: string) => {
    const latest = sessionRef.current;
    if (latest && keyOf(latest) === key) save(markHidden(latest));
  });

  const running = keyOf(session);
  useEffect(() => {
    if (running === null) return undefined;
    onSight(running);
    const timer = window.setInterval(onTick, tickMs);
    const unwatch = watchHidden(unloading, () => onHidden(running));
    return () => {
      window.clearInterval(timer);
      unwatch();
    };
  }, [running, tickMs]);

  function update(apply: (state: S) => S): void {
    const latest = sessionRef.current;
    if (!latest) return;
    const next = apply(latest);
    if (next !== latest) save(next);
  }

  function start(apply: (state: S) => S): void {
    const latest = sessionRef.current;
    if (!latest) return;
    const next = apply(latest);
    if (next === latest) return;
    const key = keyOf(next);
    if (key !== null) startedHere.current.add(key);
    setElapsed(0);
    save(next);
  }

  function act(apply: (state: S, elapsedMs: number) => S): void {
    const now = readClock();
    if (now === null || endIfDue(now)) return;
    // Read after the clock: a clock anomaly may have just been saved.
    const latest = sessionRef.current;
    if (!latest) return;
    const next = apply(latest, now);
    if (next !== latest) save(next);
  }

  return { running, elapsed, saveFailed, update, start, act };
}
