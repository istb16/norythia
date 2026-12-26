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
 * The order of the tests is the registry's and is not stored. `plan` is the
 * mode: `"combined"`, the normal mode, takes the composite's tasks;
 * `"simple"`, the simple mode, takes the figural task alone (owner's decision
 * 2026-12-25). The run of every registered test (absent `plan`) was retired
 * (2026-12-21); such a record no longer parses and is removed on load. `consentedAt` is when the
 * two checks were given once for the whole run, before its first task; a
 * task's start page within the run then asks for them no more.
 */
export const RUN_KEY = `${STORAGE_PREFIX}run.v1`;

/** Longest stored run string read; far above the largest valid record. */
export const MAX_STORED_RUN_LENGTH = 8192;
/** Most tests a stored run may name (the id pattern alone would allow any number). */
const MAX_RUN_TESTS = 64;

const MemberSchema = v.strictObject({
  seed: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(0xffffffff)),
  dataVersion: v.pipe(v.string(), v.maxLength(MAX_STORED_DATA_VERSION_LENGTH)),
});

const TimeSchema = v.pipe(v.number(), v.finite(), v.minValue(0));

/** The modes of a run. */
const RUN_PLANS = ["simple", "combined"] as const;
export type RunPlan = (typeof RUN_PLANS)[number];

/** The page of the normal mode's run (#18). */
export const RUN_PATH = "/combined";

/** The page of the simple mode's run: the figural task alone (owner's decision 2026-12-25). */
export const SIMPLE_PATH = "/simple";

/** Each mode's page. */
export const RUN_PATHS: Readonly<Record<RunPlan, string>> = { simple: SIMPLE_PATH, combined: RUN_PATH };

/** The tasks the simple mode takes. */
const SIMPLE_TEST_IDS: readonly string[] = ["matrix"];

/** The frame path that leads on from a task finished in the run: the next task's start, or the run's page. */
export const RUN_NEXT_PATH = "/combined/next";

/** A contributor's questions before the first task, and the extra items after the last (#11). */
export const CONTRIBUTE_PATH = "/contribute";
export const CONTRIBUTE_EXTRA_PATH = "/contribute/extra";

const RunSchema = v.strictObject({
  schemaVersion: v.literal(1),
  plan: v.picklist(RUN_PLANS),
  startedAt: TimeSchema,
  /** When the two checks were given for the whole run; absent in a run begun before that (2026-12-21). */
  consentedAt: v.optional(TimeSchema),
  updatedAt: TimeSchema,
  /** When the last test of the run finished; null while a test is still to take. */
  finishedAt: v.nullable(TimeSchema),
  tests: v.pipe(
    v.record(v.pipe(v.string(), v.maxLength(MAX_TEST_ID_LENGTH), v.regex(TEST_ID_PATTERN)), MemberSchema),
    v.check((tests) => Object.keys(tests).length <= MAX_RUN_TESTS, "too many tests"),
  ),
});

export type Run = v.InferOutput<typeof RunSchema>;

/** A new run that no test has begun in yet; `consented` records the two checks given for the whole run. */
export function newRun(now: number, consented = false, plan: RunPlan = "combined"): Run {
  const run: Run = { schemaVersion: 1, plan, startedAt: now, updatedAt: now, finishedAt: null, tests: {} };
  return consented ? { ...run, consentedAt: now } : run;
}

/**
 * The simple mode's run carried on as the normal mode's: the figural task it
 * finished stays in it, so only the other tasks are still to take, and the
 * two checks given for it still cover them.
 */
export function asCombined(run: Run, now: number): Run {
  return { ...run, plan: "combined", updatedAt: now, finishedAt: null };
}

/** True when a run of `plan` takes test `id`. */
export function runTakes(id: string, plan: RunPlan): boolean {
  return (plan === "simple" ? SIMPLE_TEST_IDS : (COMPOSITE_TEST_IDS as readonly string[])).includes(id);
}

/** The ids of `ids` (registry order) that a run of `plan` takes. */
export function runIds(ids: readonly string[], plan: RunPlan): string[] {
  return ids.filter((id) => runTakes(id, plan));
}

/**
 * True when the run's two checks cover test `id`'s start page: given for the
 * run, which takes the test, while the run is open at `now`. Once its last
 * test is finished, or it has expired, a start page asks again.
 */
export function consentCovers(run: Run | null, id: string, now: number): boolean {
  return run !== null && run.consentedAt !== undefined && runTakes(id, run.plan) && run.finishedAt === null && !runExpired(run, now);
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
  return tests.find((test) => runTakes(test.id, run.plan) && stepOf(run, test.id, test.session) !== "finished")?.id ?? null;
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
