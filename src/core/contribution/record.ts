import * as v from "valibot";
import { CONTRIBUTION_EXTRA_ITEMS, CONTRIBUTION_YEARS } from "../../config.ts";
import { CONTRIBUTION_KEY } from "../battery/keys.ts";
import type { Run } from "../battery/run.ts";
import { OPTION_COUNT } from "../data/schemas.ts";

/**
 * What this browser keeps about contributing answers (#11):
 * `norythia.contribution.v1`. `current` belongs to one run of a mode and goes
 * with it; `numbers` are the deletion numbers of what was sent, which only
 * this browser and the person know.
 */

/** Longest stored string read; far above the largest valid record. */
const MAX_STORED_LENGTH = 8192;
const MAX_NUMBERS = 50;

/** What a contributor may tell about themselves; every question has "prefer not to say" (`na`). */
export const AGE_BANDS = ["18-29", "30-39", "40-49", "50-59", "60-69", "70+", "na"] as const;
export const SEXES = ["female", "male", "other", "na"] as const;
export const EDUCATIONS = ["school", "college", "university", "na"] as const;
export type About = {
  readonly age: (typeof AGE_BANDS)[number];
  readonly sex: (typeof SEXES)[number];
  readonly education: (typeof EDUCATIONS)[number];
};
export const NO_ABOUT: About = { age: "na", sex: "na", education: "na" };

/** The characters of a deletion number: digits and capital letters without I, L, O and U. */
const NUMBER_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const NUMBER_LENGTH = 20;
export const NUMBER_PATTERN = "[0-9A-HJKMNP-TV-Z]{20}";
const NUMBER = new RegExp(`^${NUMBER_PATTERN}$`);
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const DeletionNumber = v.pipe(v.string(), v.regex(NUMBER));
const Time = v.pipe(v.number(), v.finite(), v.minValue(0));
const ItemId = v.pipe(v.string(), v.regex(/^t\d{2,3}-(md|pd)$/));

const ExtraSchema = v.strictObject({
  candidateVersion: v.pipe(v.string(), v.regex(/^[0-9a-z.-]{1,64}$/)),
  itemIds: v.pipe(v.array(ItemId), v.length(CONTRIBUTION_EXTRA_ITEMS)),
  answers: v.pipe(
    v.array(
      v.strictObject({
        optionIndex: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(OPTION_COUNT - 1))),
        rtMs: Time,
      }),
    ),
    v.maxLength(CONTRIBUTION_EXTRA_ITEMS),
  ),
  /** Time already spent on the item on screen. */
  elapsedMs: Time,
});
export type Extra = v.InferOutput<typeof ExtraSchema>;

/**
 * - `open`: not sent yet (or it is not known whether a try arrived).
 * - `sent`: received.
 * - `excluded`: not sent, by the rules fixed beforehand (`isExcluded`).
 * - `deleted`: sent and then deleted by the person.
 */
const STATES = ["open", "sent", "excluded", "deleted"] as const;

const CurrentSchema = v.strictObject({
  /** `startedAt` of the run the person chose to contribute. */
  run: Time,
  /** The deletion number, also the document's id. */
  number: DeletionNumber,
  about: v.nullable(
    v.strictObject({ age: v.picklist(AGE_BANDS), sex: v.picklist(SEXES), education: v.picklist(EDUCATIONS) }),
  ),
  extra: v.nullable(ExtraSchema),
  /** True once the extra items are finished, left early or could not be shown. */
  extraDone: v.boolean(),
  state: v.picklist(STATES),
  /** True once the run went on to the normal mode after a try to send: the next document takes the place of that one. */
  replaces: v.boolean(),
});
export type Contribution = v.InferOutput<typeof CurrentSchema>;

const RecordSchema = v.strictObject({
  schemaVersion: v.literal(1),
  current: v.nullable(CurrentSchema),
  numbers: v.pipe(
    v.array(v.strictObject({ number: DeletionNumber, month: v.pipe(v.string(), v.regex(MONTH)) })),
    v.maxLength(MAX_NUMBERS),
  ),
});
export type ContributionRecord = v.InferOutput<typeof RecordSchema>;

export const EMPTY_RECORD: ContributionRecord = { schemaVersion: 1, current: null, numbers: [] };

/** A new contribution for the run that began at `run`. */
export function newContribution(run: number): Contribution {
  return { run, number: newNumber(), about: null, extra: null, extraDone: false, state: "open", replaces: false };
}

/**
 * The record after the simple mode's run goes on to the normal mode: what was
 * sent is sent again with the remaining tasks, under the same number. A
 * contribution excluded or deleted stays so.
 */
export function continued(record: ContributionRecord): ContributionRecord {
  const { current, numbers } = record;
  if (current === null || (current.state !== "sent" && current.state !== "open")) return record;
  return { ...record, current: { ...current, state: "open", replaces: numbers.some((n) => n.number === current.number) } };
}

/** 100 random bits, five to a character. */
export function newNumber(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(NUMBER_LENGTH));
  return Array.from(bytes, (b) => NUMBER_ALPHABET[b % NUMBER_ALPHABET.length]).join("");
}

/** A number as it is shown: groups of five. */
export function showNumber(number: string): string {
  return number.match(/.{1,5}/g)?.join("-") ?? number;
}

/** The number a person typed, or null: case, spaces and hyphens do not matter, and O, I and L are read as digits. */
export function readNumber(text: string): string | null {
  const number = text.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return NUMBER.test(number) ? number : null;
}

/** The UTC month of a time, as `2026-12`. */
export function utcMonth(now: number): string {
  return new Date(now).toISOString().slice(0, 7);
}

/** A month as a count, so that two can be subtracted; also of a day such as `2026-12-31`. */
export function monthNumber(month: string): number {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
}

/** The record parsed from a stored string, or null. */
export function parseContribution(raw: string | null): ContributionRecord | null {
  if (raw === null || raw.length > MAX_STORED_LENGTH) return null;
  try {
    const result = v.safeParse(RecordSchema, JSON.parse(raw));
    return result.success ? result.output : null;
  } catch {
    return null;
  }
}

/** The record without a contribution of another run and without numbers whose answers are deleted by now. */
export function pruneContribution(record: ContributionRecord, run: Run | null, now: number): ContributionRecord {
  const month = monthNumber(utcMonth(now));
  return {
    ...record,
    current: run !== null && record.current?.run === run.startedAt ? record.current : null,
    // One month over: the month is the one sent in, and the deletion follows its last day.
    numbers: record.numbers.filter((n) => month - monthNumber(n.month) <= CONTRIBUTION_YEARS * 12 + 1),
  };
}

/** Keeps a number with the month of its latest sending, once; the oldest goes when there are too many. */
export function withNumber(record: ContributionRecord, number: string, now: number): ContributionRecord {
  const others = withoutNumber(record, number).numbers;
  return { ...record, numbers: [...others, { number, month: utcMonth(now) }].slice(-MAX_NUMBERS) };
}

export function withoutNumber(record: ContributionRecord, number: string): ContributionRecord {
  return { ...record, numbers: record.numbers.filter((n) => n.number !== number) };
}

/** The stored record; empty when there is none, it is malformed or storage cannot be read. Never throws. */
export function readContribution(): ContributionRecord {
  try {
    return parseContribution(globalThis.localStorage.getItem(CONTRIBUTION_KEY)) ?? EMPTY_RECORD;
  } catch {
    return EMPTY_RECORD;
  }
}

/** Writes the record, or removes the key when it holds nothing. Returns false instead of throwing. */
export function saveContribution(record: ContributionRecord): boolean {
  try {
    if (record.current === null && record.numbers.length === 0) globalThis.localStorage.removeItem(CONTRIBUTION_KEY);
    else globalThis.localStorage.setItem(CONTRIBUTION_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}
