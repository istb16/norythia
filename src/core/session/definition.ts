import * as v from "valibot";
import type { BaseSessionEntries } from "../battery/schema.ts";
import type { TestCore } from "../battery/types.ts";
import { loadAllData, type LoadedData } from "../data/load.ts";
import { SCHEMA_VERSION } from "../data/schemas.ts";
import { matrixAnswers } from "../contribution/answers.ts";
import { checkAgainstBank, pathKey } from "./check.ts";
import { SESSION_MODES, itemLimitMs, type Session } from "./engine.ts";

/**
 * Largest number of stored responses the schema accepts. Far above any
 * version's length; it only keeps an oversized entry from reaching the replay
 * or the path hash.
 */
export const MAX_STORED_RESPONSES = 1024;
/** Longest item id the schema accepts in a stored session. */
export const MAX_STORED_ITEM_ID_LENGTH = 64;

function matrixEntries(base: BaseSessionEntries) {
  const StoredItemId = v.pipe(v.string(), v.maxLength(MAX_STORED_ITEM_ID_LENGTH));
  const ResponseSchema = v.strictObject({
    itemId: StoredItemId,
    optionIndex: v.nullable(v.number()),
    correct: v.boolean(),
    rtMs: v.number(),
    timedOut: v.boolean(),
  });
  // Shape and size caps only; range and bank checks are in `checkAgainstBank`.
  // The order is the order of the stored session.
  return {
    schemaVersion: base.schemaVersion,
    dataVersion: base.dataVersion,
    seed: base.seed,
    consent: base.consent,
    status: base.status,
    mode: v.picklist(SESSION_MODES),
    extended: v.boolean(),
    updatedAt: base.updatedAt,
    responses: v.pipe(v.array(ResponseSchema), v.maxLength(MAX_STORED_RESPONSES)),
    currentItemId: v.nullable(StoredItemId),
    currentElapsedMs: v.number(),
    retake: base.retake,
    completedDay: base.completedDay,
  };
}

/** True when `next` keeps every response of `current` (same item, option and timeout at each index). */
function extendsResponses(current: Session, next: Session): boolean {
  if (next.responses.length < current.responses.length) return false;
  return current.responses.every((r, i) => {
    const n = next.responses[i];
    return n !== undefined && n.itemId === r.itemId && n.optionIndex === r.optionIndex && n.timedOut === r.timedOut;
  });
}

/**
 * The figural matrix test. It keeps the addresses, data files, keys and
 * versions it had before tests were registered.
 */
export const MATRIX_CORE: TestCore<Session, LoadedData> = {
  id: "matrix",
  schemaVersion: SCHEMA_VERSION,
  forms: SESSION_MODES,
  load: (fetchImpl) => loadAllData(fetchImpl),
  dataVersion: (data) => data.manifest.dataVersion,
  experimental: () => false,
  sessionEntries: matrixEntries,
  check: (session, data) => checkAgainstBank(session, data),
  head: (session) => ({
    form: session.mode,
    status: session.status,
    stepId: session.currentItemId,
    responseCount: session.responses.length,
    pathKey: pathKey(session.responses),
  }),
  // A write never goes back from the standard to the short form.
  keepsProgress: (current, next) =>
    extendsResponses(current, next) && !(current.mode === "standard" && next.mode === "short"),
  elapsed: {
    scope: "step",
    of: (session) => session.currentElapsedMs,
    with: (session, ms) => ({ ...session, currentElapsedMs: ms }),
    capMs: (data) => itemLimitMs(data),
  },
  contribution: (session) => ({ form: session.mode, answers: matrixAnswers(session.responses) }),
};
