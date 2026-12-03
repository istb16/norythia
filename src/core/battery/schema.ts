import * as v from "valibot";
import { MAX_DATA_VERSION_LENGTH } from "../data/schemas.ts";
import type { AnyTestCore, BaseSession } from "./types.ts";

/**
 * Longest stored session string read: values over it are invalid before
 * they are parsed. Far above the largest value the matrix schema accepts
 * (1024 responses with 64-character ids, a data version at its cap, every
 * number and string at its longest JSON form); a test's own schema still
 * sets its array and string caps.
 */
export const MAX_STORED_SESSION_LENGTH = 1_048_576;
/** Longest stored completion date record string read. */
export const MAX_STORED_HISTORY_LENGTH = 1024;
/** Longest `dataVersion` a stored session may carry: the same cap the data files are loaded with. */
export const MAX_STORED_DATA_VERSION_LENGTH = MAX_DATA_VERSION_LENGTH;

function makeBaseEntries(schemaVersion: number) {
  return {
    schemaVersion: v.literal(schemaVersion),
    dataVersion: v.pipe(v.string(), v.maxLength(MAX_STORED_DATA_VERSION_LENGTH)),
    seed: v.number(),
    consent: v.literal(true),
    status: v.picklist(["in-progress", "finished"]),
    updatedAt: v.pipe(v.number(), v.finite()),
    retake: v.boolean(),
    completedDay: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0))),
  } as const;
}

export type BaseSessionEntries = ReturnType<typeof makeBaseEntries>;
export const BASE_SESSION_KEYS = Object.keys(makeBaseEntries(1)) as readonly (keyof BaseSessionEntries)[];

const baseEntriesCache = new Map<number, BaseSessionEntries>();

/**
 * The frame's entries of the fields every stored session has, one object per
 * schema version, so a test's entries can be checked to pass them through
 * unchanged.
 */
export function baseSessionEntries(schemaVersion: number): BaseSessionEntries {
  let entries = baseEntriesCache.get(schemaVersion);
  if (!entries) {
    entries = Object.freeze(makeBaseEntries(schemaVersion));
    baseEntriesCache.set(schemaVersion, entries);
  }
  return entries;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SessionSchema = v.GenericSchema<unknown, any>;
const sessionSchemas = new WeakMap<AnyTestCore, SessionSchema>();

/**
 * The strict schema of a test's stored session. Throws when the test's
 * entries omit a base field or replace it with another schema.
 */
export function sessionSchemaOf<S extends BaseSession>(core: AnyTestCore): v.GenericSchema<unknown, S> {
  const cached = sessionSchemas.get(core);
  if (cached) return cached as v.GenericSchema<unknown, S>;
  const base = baseSessionEntries(core.schemaVersion);
  const entries = core.sessionEntries(base);
  for (const key of BASE_SESSION_KEYS) {
    if (!Object.hasOwn(entries, key)) throw new Error(`test "${core.id}": session entries omit the base field "${key}"`);
    if (entries[key] !== base[key]) throw new Error(`test "${core.id}": session entries replace the base field "${key}"`);
  }
  const schema = v.strictObject(entries) as SessionSchema;
  sessionSchemas.set(core, schema);
  return schema as v.GenericSchema<unknown, S>;
}

const historySchemas = new WeakMap<readonly string[], ReturnType<typeof makeHistorySchema>>();

function makeHistorySchema(forms: readonly [string, ...string[]]) {
  return v.strictObject({
    schemaVersion: v.literal(1),
    last: v.strictObject({
      day: v.pipe(v.number(), v.integer(), v.minValue(0)),
      mode: v.picklist(forms),
    }),
  });
}

/** The completion date record of a test: `{schemaVersion: 1, last: {day, mode}}`, `mode` one of its forms. */
export function historySchemaOf(core: Pick<AnyTestCore, "forms">): ReturnType<typeof makeHistorySchema> {
  let schema = historySchemas.get(core.forms);
  if (!schema) {
    schema = makeHistorySchema(core.forms);
    historySchemas.set(core.forms, schema);
  }
  return schema;
}

/**
 * What the startup purge needs of a session: enough to apply the TTL. A
 * session of another shape passes it and is left for the load, which
 * discards it with a reason so the user is told.
 */
export const EnvelopeSchema = v.looseObject({
  status: v.picklist(["in-progress", "finished"]),
  updatedAt: v.pipe(v.number(), v.finite()),
});

/** What the startup purge keeps of a completion date record of a test this build does not know. */
export const LooseHistorySchema = v.looseObject({
  last: v.looseObject({ day: v.pipe(v.number(), v.integer(), v.minValue(0)) }),
});
