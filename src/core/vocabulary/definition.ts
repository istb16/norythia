import * as v from "valibot";
import type { BaseSessionEntries } from "../battery/schema.ts";
import type { TestCore } from "../battery/types.ts";
import {
  checkVocabSession,
  MAX_EVENT_COUNT,
  responseCount,
  VOCAB_FORMS,
  VOCAB_PHASES,
  vocabKeepsProgress,
  vocabPathKey,
  vocabStepId,
  type VocabSession,
} from "./engine.ts";
import { loadVocabData } from "./load.ts";
import { experimental, VOCAB_ITEM_COUNT, VOCAB_OPTION_COUNT, VOCAB_SCHEMA_VERSION, type VocabData } from "./schemas.ts";

export const VOCAB_ID = "vocabulary";

/**
 * Size caps of the stored session. `check` holds the exact bounds against the
 * loaded data (one response per word, the deadline); these only keep an
 * oversized entry from reaching it.
 */
const MAX_STORED_TIME = Number.MAX_SAFE_INTEGER;

const Int = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));

function vocabEntries(base: BaseSessionEntries): v.ObjectEntries {
  const Count = Int(0, MAX_EVENT_COUNT);
  return {
    schemaVersion: base.schemaVersion,
    dataVersion: base.dataVersion,
    seed: base.seed,
    consent: base.consent,
    status: base.status,
    form: v.picklist(VOCAB_FORMS),
    phase: v.picklist(VOCAB_PHASES),
    updatedAt: base.updatedAt,
    responses: v.pipe(
      v.array(v.strictObject({ choice: v.nullable(Int(0, VOCAB_OPTION_COUNT - 1)), rtMs: Int(0, MAX_STORED_TIME) })),
      v.maxLength(VOCAB_ITEM_COUNT),
    ),
    shown: v.nullable(v.strictObject({ index: Int(0, VOCAB_ITEM_COUNT - 1), startedAt: Int(0, MAX_STORED_TIME), deadlineAt: Int(0, MAX_STORED_TIME) })),
    hidden: Count,
    clock: Count,
    retake: base.retake,
    completedDay: base.completedDay,
  };
}

/**
 * The English vocabulary task (#13): one form of words in a fixed order, each
 * with its own deadline, its own data directory (`/data/vocabulary/`),
 * session and completion date record. Each word's clock is stored as
 * absolute times (`startedAt`, `deadlineAt`) that never change, so no elapsed
 * clock is carried across tabs: the frame's clock is a constant 0.
 */
export const VOCABULARY_CORE: TestCore<VocabSession, VocabData> = {
  id: VOCAB_ID,
  schemaVersion: VOCAB_SCHEMA_VERSION,
  forms: VOCAB_FORMS,
  load: (fetchImpl) => loadVocabData(fetchImpl),
  dataVersion: (data) => data.manifest.dataVersion,
  experimental: (data) => experimental(data.status),
  sessionEntries: vocabEntries,
  check: (session, data) => checkVocabSession(session, data),
  head: (session) => ({
    form: session.form,
    status: session.status,
    stepId: vocabStepId(session),
    responseCount: responseCount(session),
    pathKey: vocabPathKey(session),
  }),
  keepsProgress: vocabKeepsProgress,
  elapsed: {
    scope: "step",
    of: () => 0,
    with: (session) => session,
    capMs: () => 0,
  },
  // Times hidden, clock anomalies, then each word as choice@ms (x for a timeout), in the form's order.
  contribution: (session) => ({
    form: session.form,
    answers: [
      session.hidden,
      session.clock,
      session.responses.map((r) => `${r.choice ?? "x"}@${Math.round(r.rtMs)}`).join(","),
    ].join(":"),
  }),
};
