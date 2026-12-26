import * as v from "valibot";
import type { BaseSessionEntries } from "../battery/schema.ts";
import type { TestCore } from "../battery/types.ts";
import {
  checkSspanSession,
  MAX_ATTEMPT,
  SSPAN_FORMS,
  SSPAN_PHASES,
  sspanKeepsProgress,
  sspanPathKey,
  sspanStepId,
  type SspanSession,
} from "./engine.ts";
import { loadSspanData } from "./load.ts";
import { experimental, SSPAN_SCHEMA_VERSION, type SspanData } from "./schemas.ts";

export const SSPAN_ID = "symmetry-span";

/**
 * Size caps of the stored session. Far above the form (12 trials of at most
 * 5 positions on a 16-cell grid); `check` holds the exact bounds against the
 * loaded data. They only keep an oversized entry from reaching the checks.
 */
const MAX_STORED_TRIALS = 64;
const MAX_STORED_POSITIONS = 64;
const MAX_STORED_CELL = 10_000;

const Int = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));

function sspanEntries(base: BaseSessionEntries): v.ObjectEntries {
  const Position = Int(0, MAX_STORED_TRIALS - 1);
  const Attempt = Int(0, MAX_ATTEMPT);
  const Count = Int(0, MAX_STORED_POSITIONS);
  const Trial = v.strictObject({
    index: Position,
    attempt: Attempt,
    forfeited: v.boolean(),
    setSize: Int(1, MAX_STORED_POSITIONS),
    recalled: v.pipe(v.array(Int(-1, MAX_STORED_CELL)), v.maxLength(MAX_STORED_POSITIONS)),
    score: Count,
    processing: v.strictObject({ correct: Count, timedOut: Count, total: Count }),
  });
  return {
    schemaVersion: base.schemaVersion,
    dataVersion: base.dataVersion,
    seed: base.seed,
    consent: base.consent,
    status: base.status,
    form: v.picklist(SSPAN_FORMS),
    updatedAt: base.updatedAt,
    processingLimitMs: v.nullable(Int(0, Number.MAX_SAFE_INTEGER)),
    trials: v.pipe(v.array(Trial), v.maxLength(MAX_STORED_TRIALS)),
    current: v.nullable(v.strictObject({ index: Position, attempt: Attempt, phase: v.picklist(SSPAN_PHASES) })),
    retake: base.retake,
    completedDay: base.completedDay,
  };
}

/**
 * The symmetry span task (#13): one form, its own data directory
 * (`/data/symmetry-span/`), session and completion date record. An
 * interrupted trial restarts (applied by the test screen only), so no clock
 * is carried across tabs or reloads: the elapsed clock is a constant 0.
 */
export const SYMMETRY_SPAN_CORE: TestCore<SspanSession, SspanData> = {
  id: SSPAN_ID,
  schemaVersion: SSPAN_SCHEMA_VERSION,
  forms: SSPAN_FORMS,
  load: (fetchImpl) => loadSspanData(fetchImpl),
  dataVersion: (data) => data.manifest.dataVersion,
  experimental: (data) => experimental(data.status),
  sessionEntries: sspanEntries,
  check: (session, data) => checkSspanSession(session, data),
  head: (session) => ({
    form: session.form,
    status: session.status,
    stepId: sspanStepId(session),
    responseCount: session.trials.length,
    pathKey: sspanPathKey(session),
  }),
  keepsProgress: sspanKeepsProgress,
  elapsed: {
    scope: "step",
    of: () => 0,
    with: (session) => session,
    capMs: () => 0,
  },
  // The limit; then per trial: attempt, forfeited, recalled cells, judgments correct and timed out.
  contribution: (session) => ({
    form: session.form,
    answers: [
      String(Math.round(session.processingLimitMs ?? 0)),
      ...session.trials.map((t) =>
        [t.attempt, t.forfeited ? 1 : 0, t.recalled.join(","), t.processing.correct, t.processing.timedOut].join(":"),
      ),
    ].join(";"),
  }),
};
