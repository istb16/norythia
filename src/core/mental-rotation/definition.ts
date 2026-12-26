import * as v from "valibot";
import type { BaseSessionEntries } from "../battery/schema.ts";
import type { TestCore } from "../battery/types.ts";
import {
  checkMrotSession,
  MAX_EVENT_COUNT,
  MROT_FORMS,
  MROT_PHASES,
  mrotKeepsProgress,
  mrotPathKey,
  mrotStepId,
  recordedTrials,
  type MrotSession,
} from "./engine.ts";
import { loadMrotData } from "./load.ts";
import { experimental, MROT_SCHEMA_VERSION, type MrotData } from "./schemas.ts";
import { BLOCK_IDS } from "./totals.ts";

export const MROT_ID = "mental-rotation";

/**
 * Size caps of the stored session: four blocks of at most 24 trials of 2 or
 * 8 alternatives. `check` holds the exact bounds against the loaded data;
 * these only keep an oversized entry from reaching it.
 */
const MAX_STORED_TRIALS = 24;
const MAX_STORED_TIME = Number.MAX_SAFE_INTEGER;

const Int = (min: number, max: number) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const Bits = v.pipe(v.string(), v.regex(/^(?:[01]{2}|[01]{8})$/));

function mrotEntries(base: BaseSessionEntries): v.ObjectEntries {
  const Count = Int(0, MAX_EVENT_COUNT);
  const Block = v.strictObject({
    index: Int(0, BLOCK_IDS.length - 1),
    id: v.picklist(BLOCK_IDS),
    startedAt: Int(0, MAX_STORED_TIME),
    deadlineAt: Int(0, MAX_STORED_TIME),
    hidden: Count,
    clock: Count,
    trials: v.pipe(v.array(v.strictObject({ selected: Bits, atMs: Int(0, MAX_STORED_TIME) })), v.maxLength(MAX_STORED_TRIALS)),
    open: v.nullable(Bits),
  });
  return {
    schemaVersion: base.schemaVersion,
    dataVersion: base.dataVersion,
    seed: base.seed,
    consent: base.consent,
    status: base.status,
    form: v.picklist(MROT_FORMS),
    updatedAt: base.updatedAt,
    blocks: v.pipe(v.array(Block), v.maxLength(BLOCK_IDS.length)),
    current: v.nullable(v.strictObject({ block: Int(0, BLOCK_IDS.length - 1), phase: v.picklist(MROT_PHASES) })),
    retake: base.retake,
    completedDay: base.completedDay,
  };
}

/**
 * The mental rotation task (#13): one form of four timed blocks, its own
 * data directory (`/data/mental-rotation/`), session and completion date
 * record. The block clocks are stored as absolute times (`startedAt`,
 * `deadlineAt`) that never change, so no elapsed clock is carried across
 * tabs: the frame's clock is a constant 0.
 */
export const MENTAL_ROTATION_CORE: TestCore<MrotSession, MrotData> = {
  id: MROT_ID,
  schemaVersion: MROT_SCHEMA_VERSION,
  forms: MROT_FORMS,
  load: (fetchImpl) => loadMrotData(fetchImpl),
  dataVersion: (data) => data.manifest.dataVersion,
  experimental: (data) => experimental(data.status),
  sessionEntries: mrotEntries,
  check: (session, data) => checkMrotSession(session, data),
  head: (session) => ({
    form: session.form,
    status: session.status,
    stepId: mrotStepId(session),
    responseCount: recordedTrials(session),
    pathKey: mrotPathKey(session),
  }),
  keepsProgress: mrotKeepsProgress,
  elapsed: {
    scope: "step",
    of: () => 0,
    with: (session) => session,
    capMs: () => 0,
  },
  // Per block: condition, times hidden, clock anomalies, the open trial's selections, the recorded trials as selections@ms.
  contribution: (session) => ({
    form: session.form,
    answers: session.blocks
      .map((b) => [b.id, b.hidden, b.clock, b.open ?? "", b.trials.map((t) => `${t.selected}@${Math.round(t.atMs)}`).join(",")].join(":"))
      .join(";"),
  }),
};
