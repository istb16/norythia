import * as v from "valibot";
import { RESULT_TTL_MS, SESSION_TTL_MS, STORAGE_PREFIX } from "../../config.ts";
import { MAX_TEST_ID_LENGTH, TEST_ID_PATTERN } from "./keys.ts";
import { MAX_STORED_DATA_VERSION_LENGTH } from "./schema.ts";
import { COMPOSITE_TEST_IDS } from "../composite/schemas.ts";
import type { BaseSession } from "./types.ts";

/**
 * The record of taking the registered tests one after another (#18):
 * `norythia.run.v1`. It holds only when the run began and last moved, when
 * its last test finished, and the seed and data version of the session each
 * test began during the run. No answers, results or times of the tests.
 * The order of the tests is the registry's and is not stored. `plan` is
 * `"combined"` for the combined mode (the composite's tasks only) and absent
 * for every registered test.
 */
export const RUN_KEY = `${STORAGE_PREFIX}run.v1`;

/** Longest stored run string read; far above the largest valid record. */
export const MAX_STORED_RUN_LENGTH = 8192;
/** Most tests a stored run may name (the id pattern alone would allow any number). */
export const MAX_RUN_TESTS = 64;

const MemberSchema = v.strictObject({
  seed: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(0xffffffff)),
  dataVersion: v.pipe(v.string(), v.maxLength(MAX_STORED_DATA_VERSION_LENGTH)),
});

const TimeSchema = v.pipe(v.number(), v.finite(), v.minValue(0));

/** Which tests a run takes: every registered test, or the combined mode's (#18). */
export type RunPlan = "all" | "combined";

/** The page of each plan. */
export const RUN_PATHS = { all: "/battery", combined: "/combined" } as const satisfies Record<RunPlan, string>;

export const RunSchema = v.strictObject({
  schemaVersion: v.literal(1),
  /** Absent for every registered test. */
  plan: v.optional(v.literal("combined")),
  startedAt: TimeSchema,
  updatedAt: TimeSchema,
  /** When the last test of the run finished; null while a test is still to take. */
  finishedAt: v.nullable(TimeSchema),
  tests: v.pipe(
    v.record(v.pipe(v.string(), v.maxLength(MAX_TEST_ID_LENGTH), v.regex(TEST_ID_PATTERN)), MemberSchema),
    v.check((tests) => Object.keys(tests).length <= MAX_RUN_TESTS, "too many tests"),
  ),
});

export type Run = v.InferOutput<typeof RunSchema>;
export type RunMember = v.InferOutput<typeof MemberSchema>;

/** A new run of `plan` that no test has begun in yet. */
export function newRun(now: number, plan: RunPlan = "all"): Run {
  const run: Run = { schemaVersion: 1, startedAt: now, updatedAt: now, finishedAt: null, tests: {} };
  return plan === "combined" ? { ...run, plan } : run;
}

/** The plan of a run. */
export function planOf(run: Run): RunPlan {
  return run.plan ?? "all";
}

/** True when the plan takes test `id`. */
export function planTakes(plan: RunPlan, id: string): boolean {
  return plan === "all" || (COMPOSITE_TEST_IDS as readonly string[]).includes(id);
}

/** The ids of `ids` (registry order) that the plan takes. */
export function planIds(plan: RunPlan, ids: readonly string[]): string[] {
  return ids.filter((id) => planTakes(plan, id));
}

/** The run parsed from a stored string, or null (also over the length cap). */
export function parseRun(raw: string): Run | null {
  if (raw.length > MAX_STORED_RUN_LENGTH) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  const result = v.safeParse(RunSchema, value);
  return result.success ? result.output : null;
}

/**
 * True once the run has ended: `RESULT_TTL_MS` after its last test finished,
 * or `SESSION_TTL_MS` after it last moved while a test is still to take. A run
 * stamped in the future is expired.
 */
export function runExpired(run: Run, now: number): boolean {
  if (run.startedAt > now || run.updatedAt > now || (run.finishedAt !== null && run.finishedAt > now)) return true;
  if (run.finishedAt !== null) return now - run.finishedAt >= RESULT_TTL_MS;
  return now - run.updatedAt >= SESSION_TTL_MS;
}

/** True when `session` is the one test `id` began during the run. */
export function inRun(run: Run, id: string, session: Pick<BaseSession, "seed" | "dataVersion">): boolean {
  const member = Object.hasOwn(run.tests, id) ? run.tests[id] : undefined;
  return member !== undefined && member.seed === session.seed && member.dataVersion === session.dataVersion;
}

/**
 * True when the run keeps a finished session past its own expiry: the run has
 * not ended and the session is the one its test began during the run.
 */
export function keptByRun(run: Run | null, id: string, session: Partial<Pick<BaseSession, "seed" | "dataVersion">>, now: number): boolean {
  if (run === null || runExpired(run, now)) return false;
  if (typeof session.seed !== "number" || typeof session.dataVersion !== "string") return false;
  return inRun(run, id, { seed: session.seed, dataVersion: session.dataVersion });
}

/** The run with test `id` begun as `session` at `now`; a run that had finished is open again. */
export function withBegun(run: Run, id: string, session: Pick<BaseSession, "seed" | "dataVersion">, now: number): Run {
  return {
    ...run,
    updatedAt: now,
    finishedAt: null,
    tests: { ...run.tests, [id]: { seed: session.seed, dataVersion: session.dataVersion } },
  };
}

/** The state of each registered test within the run. */
export type RunStep = "todo" | "in-progress" | "finished";

/** Where test `id` stands in the run, from its current session. */
export function stepOf(run: Run, id: string, session: BaseSession | null): RunStep {
  if (session === null || !inRun(run, id, session)) return "todo";
  return session.status === "finished" ? "finished" : "in-progress";
}

/** The first test the run takes, in registry order, that it has not finished; null when all are finished. */
export function nextInRun(run: Run, tests: readonly { readonly id: string; readonly session: BaseSession | null }[]): string | null {
  const plan = planOf(run);
  return tests.find((test) => planTakes(plan, test.id) && stepOf(run, test.id, test.session) !== "finished")?.id ?? null;
}

function storage(): Storage {
  return globalThis.localStorage;
}

/** The stored run, or null when none is stored, it is malformed or storage cannot be read. Never throws. */
export function readRun(): Run | null {
  try {
    const raw = storage().getItem(RUN_KEY);
    return raw === null ? null : parseRun(raw);
  } catch {
    return null;
  }
}

/** The stored run when it has not ended; otherwise null (an ended or malformed one is removed). Never throws. */
export function loadRun(now: number): Run | null {
  const run = readRun();
  if (run !== null && !runExpired(run, now)) return run;
  clearRun();
  return null;
}

/** Writes the run. Returns false instead of throwing. */
export function saveRun(run: Run): boolean {
  try {
    storage().setItem(RUN_KEY, JSON.stringify(run));
    return true;
  } catch {
    return false;
  }
}

/** Removes the run (the tests' sessions stay). Never throws. */
export function clearRun(): void {
  try {
    storage().removeItem(RUN_KEY);
  } catch {
    // Nothing more can be done if storage refuses.
  }
}
