import type { AnyTestCore, BaseSession } from "../battery/types.ts";
import { detectPatterns, patternFlags } from "../session/conditions.ts";
import { formLength, type Session, type SessionData } from "../session/engine.ts";
import { matrixAnswers } from "./answers.ts";
import { AGE_BANDS, EDUCATIONS, NO_ABOUT, SEXES, utcMonth, type Contribution } from "./record.ts";

/**
 * The one document a contributor sends (#11). Every field is a string with a
 * fixed pattern, and the store's rules (`contribution-store/firestore.rules`)
 * accept nothing else; `tools/contribution/rules.test.ts` keeps the two equal. It has no time
 * of day, no estimate, no analytics id and nothing typed by the person.
 */

export const DEVICES = ["phone", "tablet", "computer"] as const;
export type Device = (typeof DEVICES)[number];

const oneOf = (values: readonly string[]): string => `(${values.map((x) => x.replace("+", "[+]")).join("|")})`;
const VERSION = "[0-9a-z.-]{1,64}";
const ITEM = "t[0-9]{2,3}-(md|pd):[0-3x]:[0-9]{1,6}";
/** `form|data version|seed|answers`; empty for a task not taken. */
const TASK = `((standard|short)[|]${VERSION}[|][0-9]{1,10}[|][0-9a-z@:;,.-]*)?`;

/**
 * Each field with its whole pattern and longest length. The patterns avoid
 * backslashes, so they read the same in JavaScript and in the rules.
 */
export const DOCUMENT_FIELDS = {
  format: { pattern: "1", max: 1 },
  month: { pattern: "20[0-9]{2}-(0[1-9]|1[0-2])", max: 7 },
  language: { pattern: "(ja|en)", max: 2 },
  device: { pattern: oneOf(DEVICES), max: 8 },
  age: { pattern: oneOf(AGE_BANDS), max: 5 },
  sex: { pattern: oneOf(SEXES), max: 6 },
  education: { pattern: oneOf(EDUCATIONS), max: 10 },
  matrix: { pattern: `(standard|short)[|]${VERSION}[|][0-9]{1,10}[|]${ITEM}(;${ITEM}){15,99}`, max: 3000 },
  extra: { pattern: `(${VERSION}[|]${ITEM}(;${ITEM}){0,7})?`, max: 300 },
  symmetry_span: { pattern: TASK, max: 4000 },
  mental_rotation: { pattern: TASK, max: 8000 },
  symbol_coding: { pattern: TASK, max: 12000 },
  vocabulary: { pattern: TASK, max: 2000 },
} as const satisfies Record<string, { readonly pattern: string; readonly max: number }>;

export type DocumentField = keyof typeof DOCUMENT_FIELDS;
export type ContributionDocument = Readonly<Record<DocumentField, string>>;

/** The field of each test after the figural one. */
const TASK_FIELDS: Readonly<Record<string, DocumentField>> = {
  "symmetry-span": "symmetry_span",
  "mental-rotation": "mental_rotation",
  "symbol-coding": "symbol_coding",
  vocabulary: "vocabulary",
};

/** One finished test of the run. */
export type TakenTest = { readonly core: AnyTestCore; readonly session: BaseSession };

function taskLine({ core, session }: TakenTest): string {
  const own = core.contribution?.(session);
  return own ? [own.form, session.dataVersion, session.seed, own.answers].join("|") : "";
}

/**
 * True when the figural session is not contributed, by the rules fixed before
 * any answer was collected: many answers too fast, many unanswered, a long
 * run of one position, or a retake (`administration-conditions.md`).
 */
export function isExcluded(session: Pick<Session, "mode" | "seed" | "responses" | "retake">, data: Pick<SessionData, "items" | "model">): boolean {
  const flags = patternFlags(
    detectPatterns(session.responses, session.seed, data.model.conditions, formLength(data, session.mode)),
  );
  return session.retake || flags.rapid || flags.unanswered || flags.samePosition;
}

/** True while the extra items come before the result: chosen, not finished or left, and the answers are to be sent. */
export function extrasDue(contribution: Contribution | null, session: Session | null, data: Pick<SessionData, "items" | "model">): boolean {
  return contribution?.state === "open" && !contribution.extraDone && session?.status === "finished" && !isExcluded(session, data);
}

export type DocumentInput = {
  readonly contribution: Contribution;
  readonly matrix: TakenTest;
  /** The run's other finished tests; a retake among them is left out. */
  readonly others: readonly TakenTest[];
  readonly language: "ja" | "en";
  readonly device: Device;
  readonly now: number;
};

export function buildDocument({ contribution, matrix, others, language, device, now }: DocumentInput): ContributionDocument {
  const { about, extra } = contribution;
  const answers = extra?.answers.map((a, i) => ({ ...a, itemId: extra.itemIds[i] ?? "" })) ?? [];
  const tasks: Partial<Record<DocumentField, string>> = {};
  for (const other of others) {
    const field = TASK_FIELDS[other.core.id];
    if (field && !other.session.retake) tasks[field] = taskLine(other);
  }
  return {
    format: "1",
    month: utcMonth(now),
    language,
    device,
    ...(about ?? NO_ABOUT),
    matrix: taskLine(matrix),
    extra: extra && answers.length > 0 ? `${extra.candidateVersion}|${matrixAnswers(answers)}` : "",
    symmetry_span: "",
    mental_rotation: "",
    symbol_coding: "",
    vocabulary: "",
    ...tasks,
  };
}

/** The fields the store would refuse. */
export function invalidFields(document: ContributionDocument): DocumentField[] {
  return (Object.keys(DOCUMENT_FIELDS) as DocumentField[]).filter((field) => {
    const { pattern, max } = DOCUMENT_FIELDS[field];
    return document[field].length > max || !new RegExp(`^(?:${pattern})$`).test(document[field]);
  });
}
