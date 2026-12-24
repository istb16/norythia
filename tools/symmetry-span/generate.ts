import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { conditionMet, MAX_FAILED_REFIT_SHARE, ACCEPTANCE } from "../../src/core/symmetry-span/acceptance.ts";
import {
  checkSymmetrySpanFiles,
  experimental,
  formLength,
  SSPAN_REFERENCE_ID,
  SSPAN_SCHEMA_VERSION,
  sspanInputsHash,
  sspanTablesHash,
  type SspanCorrection,
  type SspanItems,
  type SspanManifest,
  type SspanModel,
  type SspanScale,
  type SspanStatus,
} from "../../src/core/symmetry-span/schemas.ts";
import { toJson } from "../items/generate.ts";
import { HardStop } from "./dataset.ts";
import { readEstimates, type Estimates } from "./estimates.ts";
import { assertPrereg } from "./prereg-check.ts";
import { round4 } from "./norms.ts";
import { CHECK, DESIGN, METHOD_VERSION, MODEL, PRACTICE, PROCEDURE, SCALE, STIMULUS, TABLE } from "./rule.ts";
import { biasAt, buildTable, correctedAll, coverageAt, enumerate, marginal, midpoints, tableNodes, type Table } from "./tables.ts";

/**
 * `npm run gen:symmetry-span` (#13): from `estimates.json`, the exact
 * correction table (H7), the conditions A3 and A4, the status of A1–A4, and
 * the data files under `public/data/symmetry-span/` with the record
 * `tools/symmetry-span/generation-record.json`. The estimates are an input,
 * so the tests can inject them. A hard stop writes nothing.
 */

/** Version of this task's data files; bump it when the items, the format or the content generator change. */
export const DATA_VERSION = "2026.12.24-1";

export const OUT_DIR = new URL("../../public/data/symmetry-span/", import.meta.url);
export const RECORD_URL = new URL("./generation-record.json", import.meta.url);
const MATRIX_SCALE_URL = new URL("../../public/data/scale.v1.json", import.meta.url);

export const FILE_NAMES: SspanManifest["files"] = {
  items: "items.v1.json",
  model: "model.v1.json",
  scale: "scale.v1.json",
  correction: "correction.v1.json",
  status: "status.v1.json",
};

/** NORYTHIA's design estimate of the sitting's length (nothing was measured). */
export const ESTIMATED_MINUTES = 10;

/**
 * The short form (#18, owner's decision 2026-12-17), added after the
 * pre-registration and outside it: each set size twice, in ascending order,
 * so the largest set size stays in. The same items, a table of its own.
 * Fixed before its table was computed; the minutes are a design estimate.
 */
export const SHORT = Object.freeze({
  OCCURRENCES_PER_SET_SIZE: 2,
  FIXED_ORDER: Object.freeze([2, 2, 3, 3, 4, 4, 5, 5]),
  ESTIMATED_MINUTES: 7,
});

/**
 * The practice shown, about half of the source's (`PRACTICE` in rule.ts): the
 * owner's decision of 2026-12-24, outside the pre-registration. Both forms use
 * it. `JUDGMENTS` is also the number of times the processing deadline is
 * computed from.
 */
export const SHOWN_PRACTICE = Object.freeze({
  SQUARE_SET_SIZES: Object.freeze([2, 3]),
  JUDGMENTS: 8,
  COMBINED_TRIALS: 2,
});

export const QUADRATURE = Object.freeze({ min: MODEL.GRID_MIN, max: MODEL.GRID_MAX, points: MODEL.GRID_POINTS });

const LICENSE =
  "Creative Commons Zero v1.0 Universal (CC0 1.0), https://creativecommons.org/publicdomain/zero/1.0/legalcode. " +
  "Working memory (capacity) behavioral tasks in online and laboratory settings: data from SymSPAN and OSPAN tasks, version 1.1, RODBUK, https://doi.org/10.57903/UJ/JXOPW3.";
const ATTRIBUTION =
  "Wereszczyński, M., Chwiłka, P., Smołka, E., Ilczuk, E., Öner, S., & Barzykowski, K. (2025). Data from SymSPAN and OSPAN working memory capacity tasks in online and laboratory settings. Data in Brief, 62, 111923. https://doi.org/10.1016/j.dib.2025.111923";
const CHANGES =
  "NORYTHIA re-estimated the parameters from the trial scores of the online session (ds-009), after the pre-registered selection and sparse-category rules; the patterns shown are NORYTHIA's own, not the source's.";

/** The model file, from the frozen constants. */
export function buildModel(): SspanModel {
  return {
    schemaVersion: SSPAN_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    quadrature: { ...QUADRATURE },
    occurrencesPerSetSize: DESIGN.TRIALS_PER_SET_SIZE,
    trialOrder: PROCEDURE.TRIAL_ORDER,
    fixedOrder: [...PROCEDURE.FIXED_ORDER],
    squaresDistinct: PROCEDURE.SQUARES_DISTINCT,
    allowBlank: PROCEDURE.ALLOW_BLANK,
    recallRepeats: PROCEDURE.RECALL_REPEATS,
    grid: { rows: STIMULUS.GRID_ROWS, cols: STIMULUS.GRID_COLS },
    pattern: {
      size: STIMULUS.PATTERN_SIZE,
      blackProbability: STIMULUS.BLACK_PROBABILITY,
      minBlackHalf: STIMULUS.MIN_BLACK_HALF,
      maxBlackHalf: STIMULUS.MAX_BLACK_HALF,
      asymPairs: [...STIMULUS.ASYM_PAIRS],
      symmetricShare: STIMULUS.SYMMETRIC_SHARE,
    },
    timing: { squareMs: STIMULUS.SQUARE_MS, gapMs: STIMULUS.GAP_MS },
    practice: {
      squareSetSizes: [...SHOWN_PRACTICE.SQUARE_SET_SIZES],
      judgments: SHOWN_PRACTICE.JUDGMENTS,
      combinedTrials: SHOWN_PRACTICE.COMBINED_TRIALS,
      combinedSetSize: PRACTICE.COMBINED_SET_SIZE,
      feedback: PRACTICE.FEEDBACK as "practice",
    },
    estimatedMinutes: ESTIMATED_MINUTES,
    short: { occurrencesPerSetSize: SHORT.OCCURRENCES_PER_SET_SIZE, fixedOrder: [...SHORT.FIXED_ORDER], estimatedMinutes: SHORT.ESTIMATED_MINUTES },
    processingLimit: {
      sdMultiplier: PROCEDURE.PROCESSING_LIMIT.SD_MULTIPLIER,
      sdKind: PROCEDURE.PROCESSING_LIMIT.SD as "sample",
      practiceJudgments: SHOWN_PRACTICE.JUDGMENTS,
      minMs: PROCEDURE.PROCESSING_LIMIT.MIN_MS,
      maxMs: PROCEDURE.PROCESSING_LIMIT.MAX_MS,
    },
    conditions: { processing: { minAccuracy: PROCEDURE.PROCESSING_MIN_ACCURACY } },
  };
}

export function buildItems(e: Estimates): SspanItems {
  return {
    schemaVersion: SSPAN_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    setSizes: e.setSizes.map((s) => ({ k: s.k, categoryOf: [...s.categoryOf], a: s.a, b: [...s.b] })),
    parameterSource: { dataset: "ds-009", session: "online", n: e.n, method: METHOD_VERSION, license: LICENSE, attribution: ATTRIBUTION, changes: CHANGES },
  };
}

/** The matrix task's display bounds (copied, not shared). */
export function matrixDisplay(url: URL = MATRIX_SCALE_URL): { zMin: number; zMax: number } {
  const scale = JSON.parse(readFileSync(url, "utf8")) as { norms: { display: { zMin: number; zMax: number } } | null };
  if (!scale.norms) throw new Error("the matrix scale has no display bounds");
  return { zMin: scale.norms.display.zMin, zMax: scale.norms.display.zMax };
}

export function buildScale(e: Estimates, display = matrixDisplay()): SspanScale {
  return {
    schemaVersion: SSPAN_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    type: "theta",
    normed: false,
    norms: {
      status: "estimated",
      scores: { iq: { mean: SCALE.MEAN, sd: SCALE.SD } },
      display,
      reference: {
        id: SSPAN_REFERENCE_ID,
        n: e.n,
        ageMin: SCALE.AGE_MIN,
        ageMax: SCALE.AGE_MAX,
        dataset: "ds-009",
        allowance: SCALE.ALLOWANCE as 0,
        overall: { mean: e.norm.mean, sd: e.norm.sd, meanSe: e.norm.meanSe, sdRelSe: e.norm.sdRelSe, corr: e.norm.corr },
      },
    },
  };
}

export interface CoverageRow {
  theta: number;
  coverage: number;
}

export interface GenerationRecord {
  dataVersion: string;
  methodVersion: string;
  estimatesInputsHash: string;
  inputsHash: string;
  tablesHash: string;
  vectors: number;
  h7: { minCoverage: number; at: number; threshold: number; nodes: CoverageRow[]; midpoints: CoverageRow[] };
  a3: { reliability: number };
  a4: { bias: { theta: number; bias: number }[]; maxAbsBias: number };
  /** Report only: shares of open interval ends under θ ~ N(0, 1), and the largest EAP (every trial at the top category). */
  report: { openLower: number; openUpper: number; openEither: number; maxEap: number };
  /** Report only (#18): the short form's exact table, outside the pre-registration and its conditions. */
  short: { vectors: number; minCoverage: number; at: number; reliability: number; maxAbsBias: number; openEither: number };
  experimental: boolean;
  missed: string[];
}

export interface GenerateOptions {
  estimates?: Estimates;
  /** Replaces the rounded table before the checks (tests: a broken table for H7, an identity table for A4). */
  mutateTable?: (table: Table) => Table;
  /** Replaces A3's value or A4's (tests of the miss path). */
  override?: { A1?: number; A2?: number; A3?: number; A4?: number; refitsFailed?: number };
  display?: { zMin: number; zMax: number };
}

export interface Generated {
  files: { manifest: SspanManifest; items: SspanItems; model: SspanModel; scale: SspanScale; correction: SspanCorrection; status: SspanStatus };
  record: GenerationRecord;
}

/** Builds every file and the record; throws `HardStop` on H7. */
export function generate(options: GenerateOptions = {}): Generated {
  const e = options.estimates ?? readEstimates();
  const items = buildItems(e);
  const model = buildModel();
  const scale = buildScale(e, options.display);
  const nodes = tableNodes();
  const en = enumerate(items.setSizes, QUADRATURE, model.occurrencesPerSetSize);
  const built = buildTable(en, nodes, TABLE.TAIL).table;
  const table = options.mutateTable ? options.mutateTable(built) : built;
  const corrected = correctedAll(en, table);

  const nodeRows = nodes.map((theta) => ({ theta, coverage: coverageAt(en, corrected, theta) }));
  const midRows = midpoints(nodes).map((theta) => ({ theta, coverage: coverageAt(en, corrected, theta) }));
  const worst = [...nodeRows, ...midRows].reduce((a, b) => (b.coverage < a.coverage ? b : a));
  if (worst.coverage < TABLE.MIN_COVERAGE) throw new HardStop("H7", `exact coverage ${worst.coverage} at θ ${worst.theta} is below ${TABLE.MIN_COVERAGE}`);

  const m = marginal(en, corrected, QUADRATURE);
  const bias = TABLE.BIAS_THETA.map((theta) => ({ theta, bias: biasAt(en, corrected, theta) }));
  const maxAbsBias = Math.max(...bias.map((b) => Math.abs(b.bias)));

  // The short form: the same checks, reported only.
  const shortEn = enumerate(items.setSizes, QUADRATURE, model.short.occurrencesPerSetSize);
  const shortTable = buildTable(shortEn, nodes, TABLE.TAIL).table;
  const shortCorrected = correctedAll(shortEn, shortTable);
  const shortRows = [...nodes, ...midpoints(nodes)].map((theta) => ({ theta, coverage: coverageAt(shortEn, shortCorrected, theta) }));
  const shortWorst = shortRows.reduce((a, b) => (b.coverage < a.coverage ? b : a));
  const shortMarginal = marginal(shortEn, shortCorrected, QUADRATURE);
  const shortBias = Math.max(...TABLE.BIAS_THETA.map((theta) => Math.abs(biasAt(shortEn, shortCorrected, theta))));

  const correctionBase = {
    schemaVersion: SSPAN_SCHEMA_VERSION as 1,
    dataVersion: DATA_VERSION,
    method: { exact: true as const, tail: TABLE.TAIL, inputsHash: sspanInputsHash(items, model, { min: TABLE.THETA_MIN, max: TABLE.THETA_MAX, step: TABLE.THETA_STEP }, TABLE.TAIL), tablesHash: "" },
    theta: table.theta,
    forms: {
      standard: { items: formLength(items, model), mean: table.mean, lower: table.lower, upper: table.upper },
      short: { items: formLength(items, model, "short"), mean: shortTable.mean, lower: shortTable.lower, upper: shortTable.upper },
    },
  };
  const correction: SspanCorrection = { ...correctionBase, method: { ...correctionBase.method, tablesHash: sspanTablesHash(correctionBase) } };

  const o = options.override ?? {};
  const refits = { total: e.conditions.A1.refits.total, failed: o.refitsFailed ?? e.conditions.A1.refits.failed };
  const a1 = round4(o.A1 ?? e.conditions.A1.value);
  const a2 = round4(o.A2 ?? e.conditions.A2.value);
  const a3 = round4(o.A3 ?? m.reliability);
  const a4 = round4(o.A4 ?? maxAbsBias);
  const status: SspanStatus = {
    schemaVersion: SSPAN_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    conditions: [
      { id: "A1", value: a1, threshold: ACCEPTANCE.A1.threshold, direction: ACCEPTANCE.A1.direction, refits, maxFailedShare: MAX_FAILED_REFIT_SHARE, met: conditionMet({ id: "A1", value: a1, refits }) },
      { id: "A2", value: a2, threshold: ACCEPTANCE.A2.threshold, direction: ACCEPTANCE.A2.direction, refits, maxFailedShare: MAX_FAILED_REFIT_SHARE, met: conditionMet({ id: "A2", value: a2, refits }) },
      { id: "A3", value: a3, threshold: ACCEPTANCE.A3.threshold, direction: ACCEPTANCE.A3.direction, met: conditionMet({ id: "A3", value: a3 }) },
      { id: "A4", value: a4, threshold: ACCEPTANCE.A4.threshold, direction: ACCEPTANCE.A4.direction, met: conditionMet({ id: "A4", value: a4 }) },
    ],
  };
  const manifest: SspanManifest = { schemaVersion: SSPAN_SCHEMA_VERSION, dataVersion: DATA_VERSION, provisional: true, files: { ...FILE_NAMES } };
  const files = { manifest, items, model, scale, correction, status };
  // The files must load as the app will load them.
  checkSymmetrySpanFiles(files);

  const record: GenerationRecord = {
    dataVersion: DATA_VERSION,
    methodVersion: METHOD_VERSION,
    estimatesInputsHash: e.inputsHash,
    inputsHash: correction.method.inputsHash,
    tablesHash: correction.method.tablesHash,
    vectors: en.eap.length,
    h7: { minCoverage: round6(worst.coverage), at: worst.theta, threshold: TABLE.MIN_COVERAGE, nodes: nodeRows.map(r6), midpoints: midRows.map(r6) },
    a3: { reliability: round6(m.reliability) },
    a4: { bias: bias.map((b) => ({ theta: b.theta, bias: round6(b.bias) })), maxAbsBias: round6(maxAbsBias) },
    report: { openLower: round6(m.openLower), openUpper: round6(m.openUpper), openEither: round6(m.openEither), maxEap: round6(en.eap[en.eap.length - 1] as number) },
    short: {
      vectors: shortEn.eap.length,
      minCoverage: round6(shortWorst.coverage),
      at: shortWorst.theta,
      reliability: round6(shortMarginal.reliability),
      maxAbsBias: round6(shortBias),
      openEither: round6(shortMarginal.openEither),
    },
    experimental: experimental(status),
    missed: status.conditions.filter((c) => !c.met).map((c) => c.id),
  };
  return { files, record };
}

const round6 = (x: number) => Math.round(x * 1e6) / 1e6;
const r6 = (r: CoverageRow): CoverageRow => ({ theta: r.theta, coverage: round6(r.coverage) });

/** Differences from the committed files: structure, versions, hashes and `met` exactly; numbers within `CHECK.TABLE_TOL`. */
export function compareGenerated(committed: unknown, generated: unknown, tol: number, path = ""): string[] {
  if (typeof generated === "number" && typeof committed === "number") return Math.abs(committed - generated) <= tol ? [] : [`${path}: committed ${committed}, recomputed ${generated}`];
  if (Array.isArray(generated)) {
    if (!Array.isArray(committed) || committed.length !== generated.length) return [`${path}: committed ${JSON.stringify(committed)?.slice(0, 80)} differs in shape`];
    return generated.flatMap((g, i) => compareGenerated(committed[i], g, tol, `${path}[${i}]`));
  }
  if (generated !== null && typeof generated === "object") {
    if (committed === null || typeof committed !== "object" || Array.isArray(committed)) return [`${path}: committed ${JSON.stringify(committed)} is not an object`];
    const c = committed as Record<string, unknown>;
    const g = generated as Record<string, unknown>;
    return [...new Set([...Object.keys(c), ...Object.keys(g)])].flatMap((k) => (k in c && k in g ? compareGenerated(c[k], g[k], tol, `${path}.${k}`) : [`${path}.${k}: present on one side only`]));
  }
  return committed === generated ? [] : [`${path}: committed ${JSON.stringify(committed)}, recomputed ${JSON.stringify(generated)}`];
}

export interface RunGenerateOptions extends GenerateOptions {
  check?: boolean;
  outDir?: URL;
  recordUrl?: URL;
  skipLock?: boolean;
  log?: (line: string) => void;
  error?: (line: string) => void;
}

/** The CLI's steps; returns the exit code. */
export function runGenerate(options: RunGenerateOptions = {}): number {
  const log = options.log ?? console.log;
  const error = options.error ?? console.error;
  const outDir = options.outDir ?? OUT_DIR;
  const recordUrl = options.recordUrl ?? RECORD_URL;
  let built: Generated;
  try {
    if (!options.skipLock) assertPrereg();
    built = generate(options);
  } catch (e) {
    if (e instanceof HardStop) {
      error(`hard stop ${e.message}`);
      error("nothing was written");
      return 1;
    }
    throw e;
  }
  const outputs: [URL, unknown][] = [
    ...Object.entries(built.files).map(([key, value]): [URL, unknown] => [new URL(key === "manifest" ? "manifest.json" : FILE_NAMES[key as keyof typeof FILE_NAMES], outDir), value]),
    [recordUrl, built.record],
  ];
  if (options.check) {
    const drift: string[] = [];
    for (const [url, value] of outputs) {
      if (!existsSync(url)) {
        drift.push(`${fileURLToPath(url)} does not exist`);
        continue;
      }
      // Hashes, versions and every met must match exactly; numbers within the tolerance.
      const committed = JSON.parse(readFileSync(url, "utf8")) as unknown;
      drift.push(...compareGenerated(committed, value, CHECK.TABLE_TOL, fileURLToPath(url)));
    }
    if (drift.length > 0) {
      for (const line of drift.slice(0, 50)) error(line);
      error("the symmetry span data files do not match a regeneration");
      return 1;
    }
    log("the symmetry span data files and generation record match a regeneration");
    return 0;
  }
  mkdirSync(outDir, { recursive: true });
  for (const [url, value] of outputs) writeFileSync(url, toJson(value));
  const r = built.record;
  log(`wrote ${Object.keys(built.files).length} files to ${fileURLToPath(outDir)} and ${fileURLToPath(recordUrl)}`);
  log(`vectors ${r.vectors}; H7 min coverage ${r.h7.minCoverage} at θ ${r.h7.at}`);
  for (const c of built.files.status.conditions) log(`${c.id}: ${c.value} (${c.direction} ${c.threshold}) → ${c.met ? "met" : "missed"}`);
  log(`open interval end under N(0, 1): lower ${r.report.openLower}, upper ${r.report.openUpper}; experimental ${r.experimental}`);
  log(`short form: vectors ${r.short.vectors}; min coverage ${r.short.minCoverage} at θ ${r.short.at}; reliability ${r.short.reliability}; max |bias| ${r.short.maxAbsBias}`);
  return 0;
}
