import * as v from "valibot";
import { MAX_DATA_VERSION_LENGTH } from "../data/schemas.ts";

/** Longest `dataVersion` a stored session may carry: the same cap the data files are loaded with. */
export const MAX_STORED_DATA_VERSION_LENGTH = MAX_DATA_VERSION_LENGTH;

/** The entries of the fields every stored session has. */
export function makeBaseEntries(schemaVersion: number) {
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
