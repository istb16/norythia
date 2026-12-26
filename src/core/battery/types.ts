import type * as v from "valibot";
import type { FetchLike } from "../data/load.ts";
import type { BaseSessionEntries } from "./base.ts";

type SessionStatus = "in-progress" | "finished";

/**
 * The fields every test's stored session has. The frame owns their schema
 * (`baseSessionEntries`); a test adds only its own fields.
 */
export interface BaseSession {
  schemaVersion: number;
  dataVersion: string;
  seed: number;
  consent: true;
  status: SessionStatus;
  updatedAt: number;
  /** True when a test of the same kind was finished in this browser within the retake period when this one began. */
  retake: boolean;
  /** UTC day number on which this session first finished; null before. */
  completedDay: number | null;
}

/**
 * The progress of a state: two states of one session differ in at least one
 * of these. `stepId` is what is on screen (null once finished), `pathKey` the
 * identity of the answer history.
 */
export interface ProgressHead {
  readonly form: string;
  readonly status: SessionStatus;
  readonly stepId: string | null;
  readonly responseCount: number;
  readonly pathKey: string;
}

/**
 * Which clock is carried across tabs: `step` is the time on the current step
 * (taken from storage only for the same form, answer count and step),
 * `session` the total time of the sitting (taken from storage whenever it is
 * the same session).
 */
type ElapsedScope = "step" | "session";

interface ElapsedClock<S, D> {
  readonly scope: ElapsedScope;
  of(session: S): number;
  with(session: S, ms: number): S;
  /** The largest value a stored time is capped at before it is taken. */
  capMs(data: D): number;
}

/**
 * The pure part of a test: what the frame needs to store, check and merge its
 * sessions. React and the DOM are not involved.
 */
export interface TestCore<S extends BaseSession = BaseSession, D = unknown> {
  /** `^[a-z][a-z0-9-]{0,31}$`, unique, and not a reserved path segment. */
  readonly id: string;
  /** Layout version of this test's data files and session. */
  readonly schemaVersion: number;
  /** Form names; the retake record accepts only these. */
  readonly forms: readonly [string, ...string[]];
  /** Loads and validates the test's manifest and files. */
  load(fetchImpl: FetchLike): Promise<D>;
  dataVersion(data: D): string;
  /** True when the test is shown as experimental. */
  experimental(data: D): boolean;
  /**
   * The full ordered entries of the stored session. Every entry of `base`
   * must be passed through as the same object; only the order is the test's
   * choice.
   */
  sessionEntries(base: BaseSessionEntries): v.ObjectEntries;
  /** True when the session is consistent with the loaded data. */
  check(session: S, data: D): boolean;
  /** The progress head; at most linear in the stored length. */
  head(session: S): ProgressHead;
  /** True when `next` keeps every earlier answer of `current` and does not go back. */
  keepsProgress(current: S, next: S): boolean;
  readonly elapsed: ElapsedClock<S, D>;
  /**
   * The answers of a finished session as one line of `[0-9a-z@:;,.-]`, for a
   * person who chose to contribute them (`../contribution/document.ts`): what
   * was answered and the time taken, never a time of day. With the seed and
   * the data version it gives back what was shown. A test without it is never
   * contributed.
   */
  contribution?(session: S): { readonly form: string; readonly answers: string };
}

/** A test core of any session and data type, as the frame holds them in a list. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyTestCore = TestCore<any, any>;
