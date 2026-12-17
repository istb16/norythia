import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ACCEPTANCE, conditionMet, MAX_FAILED_REFIT_SHARE } from "../../src/core/vocabulary/acceptance.ts";
import { formWords, VOCAB_SHORT_INDEXES, vocabInputsHash, vocabTablesHash } from "../../src/core/vocabulary/schemas.ts";
import { loadDataset } from "./dataset.ts";
import { readEstimates, round4, toJson, type Estimates } from "./estimates.ts";
import { assertPrereg } from "./prereg-check.ts";
import { DATASET, METHOD_VERSION, MODEL, PRACTICE, PROCEDURE, SCALE, TABLE } from "./rule.ts";
import { biasAt, buildTable, checkH7, correctedAll, coverageAt, marginal, midpoints, scoreEap, tableNodes, type ItemParams } from "./tables.ts";

/**
 * `npm run gen:vocabulary` (#13): from `estimates.json` and ds-012, the
 * summed-score EAP, the exact correction table (H7), the conditions A3 and A4,
 * the status of A1–A4, and the data files under `public/data/vocabulary/`
 * with the record `tools/vocabulary/generation-record.json`. The app loads and
 * checks them with `src/core/vocabulary/schemas.ts`. A hard stop writes nothing.
 */

/** Version of this task's data files; bump it when the items, the format or the tables change. */
export const DATA_VERSION = "2026.12.17-1";
export const SCHEMA_VERSION = 1;

export const OUT_DIR = new URL("../../public/data/vocabulary/", import.meta.url);
export const RECORD_URL = new URL("./generation-record.json", import.meta.url);

export const FILE_NAMES = {
  items: "items.v1.json",
  model: "model.v1.json",
  scale: "scale.v1.json",
  correction: "correction.v1.json",
  status: "status.v1.json",
} as const;

/** 30 trials of at most 2 s + 10 s, with the instructions and practice: an upper bound, not measured. */
export const ESTIMATED_MINUTES = 8;

/**
 * The design estimate of the short form's minutes (#18, owner's decision
 * 2026-12-17): the odd-numbered 15 words (`VOCAB_SHORT_INDEXES`), added after
 * the pre-registration and outside it. Nothing was measured.
 */
export const SHORT_ESTIMATED_MINUTES = 4;

/**
 * The two practice items, as experiment 2 presented them (OSF file
 * `Exp2_Data_IncludedParticipants.csv`, CC BY 4.0; the article's attention
 * checks). Not scored.
 */
export const PRACTICE_ITEMS = Object.freeze([
  Object.freeze({ target: "Big", options: Object.freeze(["Noisy", "Beautiful", "Magic", "Large"]), answer: "Large" }),
  Object.freeze({ target: "Woman", options: Object.freeze(["Bike", "Thing", "Shirt", "Lady"]), answer: "Lady" }),
]);

/** The samples of the norm group (article): ages, and women and men among the 230 persons. */
export const NORM_SAMPLE = Object.freeze({ ageMin: 18, ageMax: 79, women: 165, men: 63 });

export const ATTRIBUTION =
  "Data from: Chen, P.-H., Hulme, R. C., Blott, L. M., & Rodd, J. M. (2024). The Web-based Open-access Reliable Decision on Synonyms (WORDS) English Vocabulary Test. Journal of Cognition, 7(1), 64. https://doi.org/10.5334/joc.391. OSF project https://osf.io/mgsdq/. Licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).";
export const CHANGES =
  "Item parameters, the norm group and the correction table were estimated by NORYTHIA from the per-person correctness of the 30 items (ds-012); the words, options and answers are those of experiment 2.";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

export interface Generated {
  files: Record<string, string>;
  record: string;
}

/** Builds every file; throws `HardStop` H7. */
export function generate(e: Estimates = readEstimates()): Generated {
  const dataset = loadDataset();
  if (dataset.items.map((i) => i.target).join() !== e.items.map((i) => i.target).join()) throw new Error("estimates.json and ds-012 list different items");
  const items: ItemParams[] = e.items.map((i) => ({ a: i.a, b: i.b }));
  const eap = scoreEap(items);
  const { table, raw } = buildTable(items, eap);
  const corrected = correctedAll(eap, table);
  const nodes = tableNodes();
  const rows = [...nodes, ...midpoints(nodes)].map((theta) => ({ theta, coverage: coverageAt(items, corrected, theta) }));
  const worst = checkH7(rows);
  const m = marginal(items, corrected);
  const bias = TABLE.BIAS_THETA.map((theta) => ({ theta, bias: biasAt(items, corrected, theta) }));
  const a3 = round4(m.reliability);
  const a4 = round4(Math.max(...bias.map((b) => Math.abs(b.bias))));

  // The app recomputes both hashes with the same functions when it loads the files.
  const inputsHash = vocabInputsHash(METHOD_VERSION, MODEL.GUESSING, e.items);
  // The short form (#18): the same table rule over its words, reported only (not a condition).
  const shortItems = formWords({ items }, "short");
  const shortEap = scoreEap(shortItems);
  const shortTable = buildTable(shortItems, shortEap).table;
  const shortCorrected = correctedAll(shortEap, shortTable);
  const shortRows = [...nodes, ...midpoints(nodes)].map((theta) => ({ theta, coverage: coverageAt(shortItems, shortCorrected, theta) }));
  const shortWorst = shortRows.reduce((a, b) => (b.coverage < a.coverage ? b : a));
  const shortM = marginal(shortItems, shortCorrected);
  const shortBias = TABLE.BIAS_THETA.map((theta) => ({ theta, bias: biasAt(shortItems, shortCorrected, theta) }));
  const correctionBody = {
    theta: table.theta,
    forms: {
      standard: { items: items.length, scoreEap: eap.map(round4), mean: table.mean, lower: table.lower, upper: table.upper },
      short: { items: shortItems.length, scoreEap: shortEap.map(round4), mean: shortTable.mean, lower: shortTable.lower, upper: shortTable.upper },
    },
  };
  const tablesHash = vocabTablesHash(correctionBody);
  const head = { schemaVersion: SCHEMA_VERSION, dataVersion: DATA_VERSION };

  const itemsFile = {
    ...head,
    guessing: MODEL.GUESSING,
    items: dataset.items.map((it, j) => ({ target: it.target, options: [...it.options], answer: it.answer, a: (e.items[j] as Estimates["items"][number]).a, b: (e.items[j] as Estimates["items"][number]).b })),
    practice: PRACTICE_ITEMS.map((p) => ({ target: p.target, options: [...p.options], answer: p.answer })),
    parameterSource: { dataset: DATASET.ID, n: e.norm.n, method: METHOD_VERSION, license: "CC BY 4.0", attribution: ATTRIBUTION, changes: CHANGES },
  };
  const modelFile = {
    ...head,
    quadrature: { min: MODEL.GRID_MIN, max: MODEL.GRID_MAX, points: MODEL.GRID_POINTS },
    scoring: TABLE.SCORING,
    itemOrder: PROCEDURE.ITEM_ORDER,
    optionOrder: PROCEDURE.OPTION_ORDER,
    fixationMs: PROCEDURE.FIXATION_MS,
    deadlineMs: PROCEDURE.DEADLINE_MS,
    countdownShownMs: PROCEDURE.COUNTDOWN_SHOWN_MS,
    layout: PROCEDURE.LAYOUT,
    practice: { feedback: PRACTICE.FEEDBACK, timed: PRACTICE.TIMED },
    conditions: { maxTimeoutShare: PROCEDURE.FLAG_MAX_TIMEOUT_SHARE, minMeanRtMs: PROCEDURE.FLAG_MIN_MEAN_RT_MS },
    estimatedMinutes: ESTIMATED_MINUTES,
    short: { indexes: [...VOCAB_SHORT_INDEXES], estimatedMinutes: SHORT_ESTIMATED_MINUTES },
  };
  const scaleFile = {
    ...head,
    type: "theta",
    normed: false,
    norms: {
      status: "estimated",
      scores: { iq: { mean: SCALE.MEAN, sd: SCALE.SD } },
      display: { zMin: -3, zMax: 3 },
      reference: {
        id: SCALE.REFERENCE_ID,
        n: e.norm.n,
        women: NORM_SAMPLE.women,
        men: NORM_SAMPLE.men,
        ageMin: NORM_SAMPLE.ageMin,
        ageMax: NORM_SAMPLE.ageMax,
        dataset: DATASET.ID,
        allowance: SCALE.ALLOWANCE,
        overall: { mean: e.norm.mean, sd: e.norm.sd, meanSe: e.norm.meanSe, sdRelSe: e.norm.sdRelSe, corr: e.norm.corr },
      },
    },
  };
  const correctionFile = { ...head, method: { exact: true, scoring: TABLE.SCORING, tail: TABLE.TAIL, inputsHash, tablesHash }, ...correctionBody };
  const conditions = [
    { id: "A1" as const, value: e.conditions.A1.value, refits: e.conditions.A1.refits },
    { id: "A2" as const, value: e.conditions.A2.value, refits: e.conditions.A2.refits },
    { id: "A3" as const, value: a3 },
    { id: "A4" as const, value: a4 },
  ].map((c) => ({
    id: c.id,
    value: c.value,
    threshold: ACCEPTANCE[c.id].threshold,
    direction: ACCEPTANCE[c.id].direction,
    ...("refits" in c ? { refits: c.refits, maxFailedShare: MAX_FAILED_REFIT_SHARE } : {}),
    met: conditionMet(c),
  }));
  const statusFile = { ...head, conditions };
  const manifest = { ...head, provisional: true, files: { ...FILE_NAMES } };

  const files: Record<string, string> = {
    "manifest.json": toJson(manifest),
    [FILE_NAMES.items]: toJson(itemsFile),
    [FILE_NAMES.model]: toJson(modelFile),
    [FILE_NAMES.scale]: toJson(scaleFile),
    [FILE_NAMES.correction]: toJson(correctionFile),
    [FILE_NAMES.status]: toJson(statusFile),
  };
  const record = toJson({
    dataVersion: DATA_VERSION,
    methodVersion: METHOD_VERSION,
    estimates: sha256(readFileSync(new URL("./estimates.json", import.meta.url), "utf8").replace(/\r\n/g, "\n")),
    scoreEap: eap.map((v) => Number(v.toFixed(6))),
    coverage: { worstTheta: worst.theta, worst: round4(worst.coverage), points: rows.length },
    reliability: Number(m.reliability.toFixed(6)),
    bias: bias.map((b) => ({ theta: b.theta, bias: Number(b.bias.toFixed(6)) })),
    open: { lower: round4(m.openLower), upper: round4(m.openUpper), either: round4(m.openEither) },
    scoreEnds: { floor: round4(m.floor), ceiling: round4(m.ceiling) },
    rawTable: { mean: raw.mean.map((v) => Number(v.toFixed(8))), lower: raw.lower.map((v) => Number(v.toFixed(8))), upper: raw.upper.map((v) => Number(v.toFixed(8))) },
    short: {
      items: shortItems.length,
      coverage: { worstTheta: shortWorst.theta, worst: round4(shortWorst.coverage) },
      reliability: Number(shortM.reliability.toFixed(6)),
      maxAbsBias: Number(Math.max(...shortBias.map((b) => Math.abs(b.bias))).toFixed(6)),
      open: { either: round4(shortM.openEither) },
    },
    conditions: conditions.map((c) => ({ id: c.id, value: c.value, met: c.met })),
    experimental: conditions.some((c) => !c.met),
    outputs: Object.fromEntries(Object.entries(files).map(([name, text]) => [name, sha256(text)])),
  });
  return { files, record };
}

/** The command: writes the files, or with `check` compares a regeneration with them. Returns the exit code. */
export function runGenerate(options: { check?: boolean } = {}): number {
  assertPrereg();
  let out: Generated;
  try {
    out = generate();
  } catch (error) {
    if ((error as { id?: string }).id === "H7") {
      console.error(`hard stop ${(error as Error).message}; nothing was written`);
      return 1;
    }
    throw error;
  }
  const dir = fileURLToPath(OUT_DIR);
  if (options.check) {
    const problems: string[] = [];
    for (const [name, text] of Object.entries(out.files)) {
      const url = new URL(name, OUT_DIR);
      if (!existsSync(url) || readFileSync(url, "utf8").replace(/\r\n/g, "\n") !== text) problems.push(`${name} differs`);
    }
    if (!existsSync(RECORD_URL) || readFileSync(RECORD_URL, "utf8").replace(/\r\n/g, "\n") !== out.record) problems.push("generation-record.json differs");
    for (const p of problems) console.error(p);
    console.log(problems.length === 0 ? "the vocabulary data files match the regeneration" : "the vocabulary data files differ");
    return problems.length === 0 ? 0 : 1;
  }
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(out.files)) writeFileSync(new URL(name, OUT_DIR), text);
  writeFileSync(RECORD_URL, out.record);
  console.log(out.record.split("\n").slice(0, 3).join("\n"));
  return 0;
}

