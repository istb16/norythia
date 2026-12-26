import { readFileSync } from "node:fs";
import * as v from "valibot";
import { CONTRIBUTION_YEARS } from "../../src/config.ts";
import { ItemsFileSchema, ModelSchema } from "../../src/core/data/schemas.ts";
import { DOCUMENT_FIELDS, invalidFields, isExcluded, type ContributionDocument, type DocumentField } from "../../src/core/contribution/document.ts";
import { makeCatBank, replayCat, type CatBank } from "../../src/core/irt/cat.ts";
import { makeGrid, posterior } from "../../src/core/irt/eap.ts";
import { probability } from "../../src/core/irt/model.ts";
import type { ScoredResponse } from "../../src/core/irt/types.ts";
import type { SessionResponse } from "../../src/core/session/options.ts";
import { catSettings, type Session, type SessionData } from "../../src/core/session/engine.ts";
import { answerIndex, formWords, VocabItemsSchema, VocabModelSchema, type VocabItems } from "../../src/core/vocabulary/schemas.ts";
import { median } from "../items/candidates/forecast.ts";
import { CANDIDATE_FILE } from "../items/candidates/generate.ts";
import type { Received } from "./fetch.ts";

/**
 * Counts, proportions correct and difficulties of the contributed answers
 * (#11). Pure over what was fetched; the rules for what is left out are in
 * docs/design/administration-conditions.md and were fixed before any answer
 * was looked at.
 */

/** Weak prior of a difficulty: N(0, PRIOR_SD²) on the θ metric. With few answers the range stays wide. */
const PRIOR_SD = 2;
const DIFFICULTIES = Array.from({ length: 121 }, (_, i) => (i - 60) / 10);

export type Bank = {
  readonly matrix: Pick<SessionData, "items" | "model">;
  readonly cat: CatBank;
  readonly candidates: { readonly version: string; readonly answers: ReadonlyMap<string, number>; readonly a: number; readonly c: number };
  readonly vocabulary: { readonly items: VocabItems; readonly grid: readonly number[] };
};

const CandidateKeysSchema = v.object({
  candidateVersion: v.string(),
  items: v.array(v.object({ id: v.string(), answerIndex: v.number() })),
});

export function loadBank(): Bank {
  const read = (url: URL): unknown => JSON.parse(readFileSync(url, "utf8"));
  const data = (name: string) => read(new URL(`../../public/data/${name}`, import.meta.url));
  const matrix = { items: v.parse(ItemsFileSchema, data("items.v1.json")), model: v.parse(ModelSchema, data("model.v1.json")) };
  const candidates = v.parse(CandidateKeysSchema, read(CANDIDATE_FILE));
  return {
    matrix,
    cat: makeCatBank(matrix.items.items, matrix.model.quadrature),
    candidates: {
      version: candidates.candidateVersion,
      answers: new Map(candidates.items.map((item) => [item.id, item.answerIndex])),
      a: median(matrix.items.items.map((item) => item.a)),
      c: median(matrix.items.items.map((item) => item.c)),
    },
    vocabulary: {
      items: v.parse(VocabItemsSchema, data("vocabulary/items.v1.json")),
      grid: makeGrid(v.parse(VocabModelSchema, data("vocabulary/model.v1.json")).quadrature),
    },
  };
}

type Answer = { readonly itemId: string; readonly optionIndex: number | null; readonly rtMs: number };

function parseAnswers(text: string): Answer[] {
  return text.split(";").map((part) => {
    const [itemId = "", option, ms] = part.split(":");
    return { itemId, optionIndex: option === "x" ? null : Number(option), rtMs: Number(ms) };
  });
}

/** Why a document is left out of the analysis. */
export const LEFT_OUT = ["skippedDay", "malformed", "otherVersion", "wrongOrder", "pattern"] as const;
export type LeftOut = (typeof LEFT_OUT)[number];

/** The figural answers of one document, scored; or why it is left out. */
function readMatrix(document: ContributionDocument, { matrix, cat }: Bank): ScoredAnswer[] | LeftOut {
  const [form, version, seedText, answers = ""] = document.matrix.split("|");
  if (version !== matrix.items.dataVersion) return "otherVersion";
  const mode = form === "short" ? "short" : "standard";
  const seed = Number(seedText);
  const items = new Map(matrix.items.items.map((item) => [item.id, item]));
  const parsed = parseAnswers(answers);
  const responses = parsed.map((r): SessionResponse => ({
    ...r,
    correct: r.optionIndex !== null && r.optionIndex === items.get(r.itemId)?.answerIndex,
    timedOut: r.optionIndex === null,
  }));
  const settings = catSettings(matrix, mode);
  // A sitting's items follow from its seed and answers, so a made-up document rarely passes.
  try {
    const { selected } = replayCat(cat, settings, seed, responses);
    if (responses.length !== settings.length || selected.some((id, i) => id !== responses[i]?.itemId)) return "wrongOrder";
  } catch {
    return "wrongOrder";
  }
  if (isExcluded({ mode, seed, responses, retake: false } as unknown as Session, matrix)) return "pattern";
  return responses.flatMap((r) => {
    const item = items.get(r.itemId);
    return item ? [{ id: r.itemId, correct: r.correct, rtMs: r.rtMs, params: item }] : [];
  });
}

type Params = { readonly a: number; readonly b: number; readonly c: number };
type ScoredAnswer = { readonly id: string; readonly correct: boolean; readonly rtMs: number; readonly params: Params };

const scored = (answers: readonly ScoredAnswer[]): ScoredResponse[] =>
  answers.map(({ id, correct, params: { a, b, c } }) => ({ itemId: id, correct, a, b, c }));

/** One answer to an item with what the person's other scored answers say about θ. */
type Observation = { readonly correct: boolean; readonly rtMs: number; readonly weights: readonly number[] };

export type ItemReport = {
  readonly id: string;
  readonly n: number;
  readonly correct: number;
  readonly medianSeconds: number;
  /** Difficulty estimated from these answers, with its approx. 95% range. */
  readonly b: number;
  readonly lo: number;
  readonly hi: number;
  /** The value in use, or null for a candidate. */
  readonly used: number | null;
};

/**
 * Posterior mean and approx. 95% range of one difficulty with `a` and `c`
 * held. θ is integrated over each person's own posterior from their other
 * answers, so the adaptive choice of items does not bias it.
 */
export function estimateDifficulty(
  observations: readonly Pick<Observation, "correct" | "weights">[],
  grid: readonly number[],
  a: number,
  c: number,
): { b: number; lo: number; hi: number } {
  const logs = DIFFICULTIES.map((b) => {
    const p = grid.map((theta) => probability(theta, a, b, c));
    return observations.reduce((sum, { correct, weights }) => {
      const right = weights.reduce((s, w, k) => s + w * (p[k] ?? 0), 0);
      return sum + Math.log(correct ? right : 1 - right);
    }, -0.5 * (b / PRIOR_SD) ** 2);
  });
  const peak = Math.max(...logs);
  const raw = logs.map((x) => Math.exp(x - peak));
  const total = raw.reduce((s, x) => s + x, 0);
  const mean = raw.reduce((s, x, i) => s + (x / total) * (DIFFICULTIES[i] ?? 0), 0);
  const sd = Math.sqrt(raw.reduce((s, x, i) => s + (x / total) * ((DIFFICULTIES[i] ?? 0) - mean) ** 2, 0));
  return { b: mean, lo: mean - 1.96 * sd, hi: mean + 1.96 * sd };
}

class ItemTable {
  private readonly rows = new Map<string, { params: Omit<Params, "b">; used: number | null; seen: Observation[] }>();
  private readonly grid: readonly number[];
  constructor(grid: readonly number[]) {
    this.grid = grid;
  }

  add(id: string, params: Omit<Params, "b">, used: number | null, observation: Observation): void {
    const row = this.rows.get(id) ?? { params, used, seen: [] };
    row.seen.push(observation);
    this.rows.set(id, row);
  }

  /** Adds a person's answers to calibrated items, each against the posterior of the others. */
  addScored(answers: readonly ScoredAnswer[]): void {
    answers.forEach((answer, i) => {
      const weights = posterior(this.grid, scored(answers.filter((_, k) => k !== i)));
      this.add(answer.id, answer.params, answer.params.b, { correct: answer.correct, rtMs: answer.rtMs, weights });
    });
  }

  report(): ItemReport[] {
    return [...this.rows]
      .map(([id, { params, used, seen }]) => ({
        id,
        n: seen.length,
        correct: seen.filter((o) => o.correct).length,
        medianSeconds: median(seen.map((o) => o.rtMs)) / 1000,
        ...estimateDifficulty(seen, this.grid, params.a, params.c),
        used,
      }))
      .sort((x, y) => (x.id < y.id ? -1 : 1));
  }
}

/** The vocabulary answers of a document, scored; null when not taken, of another version or not a whole sitting. */
function readVocabulary(document: ContributionDocument, { vocabulary: { items } }: Bank): ScoredAnswer[] | null {
  const [form, version, , text = ""] = document.vocabulary.split("|");
  if (version !== items.dataVersion) return null;
  const words = formWords(items, form === "short" ? "short" : "standard");
  const answers = (text.split(":")[2] ?? "").split(",");
  if (answers.length !== words.length || !answers.every((x) => /^[0-3x]@\d+$/.test(x))) return null;
  return words.map((word, i) => {
    const [choice, ms] = (answers[i] ?? "").split("@");
    return { id: word.target, correct: choice === String(answerIndex(word)), rtMs: Number(ms), params: { a: word.a, b: word.b, c: items.guessing } };
  });
}

/** True when the month the document was sent in is past the promised time (CONTRIBUTION_YEARS). */
function isOverdue(month: string, today: string): boolean {
  const number = (text: string) => Number(text.slice(0, 4)) * 12 + Number(text.slice(5, 7));
  return number(today) - number(month) >= CONTRIBUTION_YEARS * 12;
}

const GROUPS = ["month", "language", "device", "age", "sex", "education"] as const satisfies readonly DocumentField[];
const TASKS = ["matrix", "extra", "symmetry_span", "mental_rotation", "symbol_coding", "vocabulary"] as const satisfies readonly DocumentField[];
export type Counts = Readonly<Record<string, number>>;

export type Report = {
  readonly received: number;
  readonly used: number;
  readonly leftOut: Readonly<Record<LeftOut, number>>;
  readonly overdue: number;
  /** Everything received, by UTC day. */
  readonly days: Counts;
  /** Of the documents used. */
  readonly groups: Readonly<Record<(typeof GROUPS)[number], Counts>>;
  readonly tasks: Readonly<Record<(typeof TASKS)[number], Counts>>;
  readonly matrix: readonly ItemReport[];
  readonly candidates: readonly ItemReport[];
  readonly vocabulary: readonly ItemReport[];
  /** How many candidate items there are, answered or not. */
  readonly candidateCount: number;
};

function count(values: readonly string[]): Counts {
  const counts: Record<string, number> = {};
  for (const value of [...values].sort()) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}

export function analyse(received: readonly Received[], bank: Bank, today: string, skipDays: readonly string[] = []): Report {
  const leftOut: Record<LeftOut, number> = { skippedDay: 0, malformed: 0, otherVersion: 0, wrongOrder: 0, pattern: 0 };
  const grid = makeGrid(bank.matrix.model.quadrature);
  const matrix = new ItemTable(grid);
  const candidates = new ItemTable(grid);
  const vocabulary = new ItemTable(bank.vocabulary.grid);
  const used: ContributionDocument[] = [];

  for (const { day, document } of received) {
    const answers = skipDays.includes(day)
      ? "skippedDay"
      : (Object.keys(DOCUMENT_FIELDS) as DocumentField[]).some((field) => typeof document[field] !== "string") || invalidFields(document).length > 0
        ? "malformed"
        : readMatrix(document, bank);
    if (typeof answers === "string") {
      leftOut[answers] += 1;
      continue;
    }
    used.push(document);
    matrix.addScored(answers);

    const [version, extra = ""] = document.extra.split("|");
    if (version === bank.candidates.version) {
      const weights = posterior(grid, scored(answers));
      for (const { itemId, optionIndex, rtMs } of parseAnswers(extra)) {
        const key = bank.candidates.answers.get(itemId);
        if (key !== undefined) candidates.add(itemId, bank.candidates, null, { correct: optionIndex === key, rtMs, weights });
      }
    }
    const words = readVocabulary(document, bank);
    if (words) vocabulary.addScored(words);
  }

  const perField = <T extends DocumentField>(fields: readonly T[], value: (text: string) => string) =>
    Object.fromEntries(fields.map((field) => [field, count(used.map((d) => value(d[field])).filter((x) => x !== ""))])) as Record<T, Counts>;
  return {
    received: received.length,
    used: used.length,
    leftOut,
    overdue: received.filter((r) => isOverdue(r.day, today)).length,
    days: count(received.map((r) => r.day)),
    groups: perField(GROUPS, (text) => text),
    tasks: perField(TASKS, (text) => text.split("|")[0] ?? ""),
    matrix: matrix.report(),
    candidates: candidates.report(),
    vocabulary: vocabulary.report(),
    candidateCount: bank.candidates.answers.size,
  };
}
