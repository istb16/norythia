import * as v from "valibot";
import type { BaseSessionEntries } from "./schema.ts";
import type { BaseSession, TestCore } from "./types.ts";

/**
 * A second test for tests only. Its forms are `standard` (the name of a
 * matrix form, on purpose) and `sprint`; it carries the session-wide clock
 * with an overall cap, and its schema version is 2.
 */
export const FIXTURE_ID = "fixture";
export const FIXTURE_FORMS = ["standard", "sprint"] as const;
export type FixtureForm = (typeof FIXTURE_FORMS)[number];
/** Steps of a fixture sitting. */
export const FIXTURE_LENGTH = 3;
/** The overall time cap of a sitting. */
export const FIXTURE_CAP_MS = 600_000;

export interface FixtureSession extends BaseSession {
  form: FixtureForm;
  answers: number[];
  /** The step on screen; null once finished. */
  step: number | null;
  /** Total time of the sitting. */
  elapsedMs: number;
}

export interface FixtureData {
  readonly dataVersion: string;
}

export function fixtureEntries(base: BaseSessionEntries): v.ObjectEntries {
  return {
    ...base,
    form: v.picklist(FIXTURE_FORMS),
    answers: v.pipe(v.array(v.number()), v.maxLength(256)),
    step: v.nullable(v.number()),
    elapsedMs: v.number(),
  };
}

export type FixtureOptions = {
  readonly id?: string;
  readonly dataVersion?: string;
  readonly load?: () => Promise<FixtureData>;
  readonly sessionEntries?: (base: BaseSessionEntries) => v.ObjectEntries;
};

export function makeFixtureCore(options: FixtureOptions = {}): TestCore<FixtureSession, FixtureData> {
  const dataVersion = options.dataVersion ?? "fixture-1";
  return {
    id: options.id ?? FIXTURE_ID,
    schemaVersion: 2,
    forms: FIXTURE_FORMS,
    load: options.load ?? (() => Promise.resolve({ dataVersion })),
    dataVersion: (data) => data.dataVersion,
    experimental: () => true,
    sessionEntries: options.sessionEntries ?? fixtureEntries,
    check: (s) =>
      Number.isFinite(s.elapsedMs) &&
      s.elapsedMs >= 0 &&
      s.elapsedMs <= FIXTURE_CAP_MS &&
      (s.status === "finished"
        ? s.answers.length === FIXTURE_LENGTH && s.step === null
        : s.answers.length < FIXTURE_LENGTH && s.step === s.answers.length),
    head: (s) => ({
      form: s.form,
      status: s.status,
      stepId: s.step === null ? null : String(s.step),
      responseCount: s.answers.length,
      pathKey: JSON.stringify(s.answers),
    }),
    keepsProgress: (current, next) =>
      next.form === current.form &&
      next.answers.length >= current.answers.length &&
      current.answers.every((a, i) => next.answers[i] === a),
    elapsed: {
      scope: "session",
      of: (s) => s.elapsedMs,
      with: (s, ms) => ({ ...s, elapsedMs: ms }),
      capMs: () => FIXTURE_CAP_MS,
    },
  };
}

export const FIXTURE_CORE = makeFixtureCore();

/** A new fixture sitting. */
export function startFixture(seed: number, form: FixtureForm, now: number, dataVersion = "fixture-1"): FixtureSession {
  return {
    schemaVersion: 2,
    dataVersion,
    seed,
    consent: true,
    status: "in-progress",
    form,
    updatedAt: now,
    answers: [],
    step: 0,
    elapsedMs: 0,
    retake: false,
    completedDay: null,
  };
}

/** Answers the current step with `value`. */
export function answerFixture(session: FixtureSession, value: number): FixtureSession {
  if (session.status === "finished") return session;
  const answers = [...session.answers, value];
  const done = answers.length >= FIXTURE_LENGTH;
  return { ...session, answers, step: done ? null : answers.length, status: done ? "finished" : "in-progress" };
}

/** A fixture sitting answered to the end. */
export function finishedFixture(seed: number, form: FixtureForm, now: number): FixtureSession {
  let s = startFixture(seed, form, now);
  for (let i = 0; i < FIXTURE_LENGTH; i++) s = answerFixture(s, i);
  return s;
}
