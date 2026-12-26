import * as v from "valibot";
import type { BaseSessionEntries } from "../battery/schema.ts";
import type { TestCore } from "../battery/types.ts";
import {
  checkScodeSession,
  MAX_EVENT_COUNT,
  responseCount,
  SCODE_FORMS,
  SCODE_PHASES,
  SCODE_SOURCES,
  scodeKeepsProgress,
  scodePathKey,
  scodeStepId,
  type ScodeSession,
} from "./engine.ts";
import { CONSTANT_BOUNDS } from "./acceptance.ts";
import { loadScodeData } from "./load.ts";
import { experimental, SC_SCHEMA_VERSION, type ScData } from "./schemas.ts";

export const SCODE_ID = "symbol-coding";

/**
 * Size caps of the stored session. `check` holds the exact bounds against the
 * loaded data (`maxResponses`, the limit); these only keep an oversized entry
 * from reaching it. The cap is the frozen bound of `maxResponses`.
 */
const MAX_STORED_RESPONSES = CONSTANT_BOUNDS.maxResponses.max;
const MAX_STORED_TIME = Number.MAX_SAFE_INTEGER;

const Int = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));

function scodeEntries(base: BaseSessionEntries): v.ObjectEntries {
  const Count = Int(0, MAX_EVENT_COUNT);
  const Block = v.strictObject({
    startedAt: Int(0, MAX_STORED_TIME),
    deadlineAt: Int(0, MAX_STORED_TIME),
    hidden: Count,
    clock: Count,
    responses: v.pipe(
      v.array(v.strictObject({ digit: Int(1, 9), atMs: Int(0, MAX_STORED_TIME), via: v.picklist(SCODE_SOURCES) })),
      v.maxLength(MAX_STORED_RESPONSES),
    ),
  });
  // No age or age band: the band chosen on the details screen never reaches storage, and a session carrying one is rejected.
  return {
    schemaVersion: base.schemaVersion,
    dataVersion: base.dataVersion,
    seed: base.seed,
    consent: base.consent,
    status: base.status,
    form: v.picklist(SCODE_FORMS),
    phase: v.picklist(SCODE_PHASES),
    updatedAt: base.updatedAt,
    block: v.nullable(Block),
    retake: base.retake,
    completedDay: base.completedDay,
  };
}

/**
 * The symbol coding task (#13): one form of a single 90-second timed part,
 * its own data directory (`/data/symbol-coding/`), session and completion date
 * record. The clock is stored as absolute times (`startedAt`, `deadlineAt`)
 * that never change, so no elapsed clock is carried across tabs: the frame's
 * clock is a constant 0.
 */
export const SYMBOL_CODING_CORE: TestCore<ScodeSession, ScData> = {
  id: SCODE_ID,
  schemaVersion: SC_SCHEMA_VERSION,
  forms: SCODE_FORMS,
  load: (fetchImpl) => loadScodeData(fetchImpl),
  dataVersion: (data) => data.manifest.dataVersion,
  experimental: (data) => experimental(data.status),
  sessionEntries: scodeEntries,
  check: (session, data) => checkScodeSession(session, data),
  head: (session) => ({
    form: session.form,
    status: session.status,
    stepId: scodeStepId(session),
    responseCount: responseCount(session),
    pathKey: scodePathKey(session),
  }),
  keepsProgress: scodeKeepsProgress,
  elapsed: {
    scope: "step",
    of: () => 0,
    with: (session) => session,
    capMs: () => 0,
  },
  // Times hidden, clock anomalies, then each response as digit, input and ms.
  contribution: (session) => ({
    form: session.form,
    answers: [
      session.block?.hidden ?? 0,
      session.block?.clock ?? 0,
      (session.block?.responses ?? []).map((r) => `${r.digit}${r.via}${Math.round(r.atMs)}`).join(","),
    ].join(":"),
  }),
};
