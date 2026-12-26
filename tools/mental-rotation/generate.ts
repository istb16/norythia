import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ACCEPTANCE, conditionMet, MAX_FAILED_REFIT_SHARE } from "../../src/core/mental-rotation/acceptance.ts";
import { enumerateVectors, shiftMixture } from "../../src/core/mental-rotation/exact.ts";
import { addedFigures, chooseFigures, enumerateFigures, GENERATOR_VERSION, type Enumerated } from "../../src/core/mental-rotation/figures.ts";
import { allCubesVisible, mirrored, visibleCubes } from "../../src/core/mental-rotation/projection.ts";
import {
  checkMentalRotationFiles,
  experimental,
  formBlocks,
  formLength,
  MROT_SHORT_BLOCKS,
  MROT_REFERENCE_ID,
  MROT_SCHEMA_VERSION,
  mrotInputsHash,
  mrotTablesHash,
  type MrotCorrection,
  type MrotFigures,
  type MrotItems,
  type MrotManifest,
  type MrotModel,
  type MrotScale,
  type MrotStatus,
} from "../../src/core/mental-rotation/schemas.ts";
import { toJson } from "../items/generate.ts";
import { checkH1, HardStop, readCommitted, type Checked, type Reader } from "./dataset.ts";
import { readEstimates, type Estimates } from "./estimates.ts";
import { round4 } from "./norms.ts";
import { assertPrereg } from "./prereg-check.ts";
import { CHECK, DESIGN, GENERATOR, MARGIN, METHOD_VERSION, MIN_CELL, MODEL, PRACTICE, PROCEDURE, SCALE, SEEDS, TABLE } from "./rule.ts";
import { biasAt, buildTable, checkH7, correctedAll, coverageAt, marginal, midpoints, tableNodes, type Table } from "./tables.ts";

/**
 * `npm run gen:mental-rotation` (#13): from `estimates.json` and the
 * committed ds-010 files, the figures, the exact correction table with the
 * figure margin (H7), the conditions A3 and A4, the status of A1–A4, and the
 * data files under `public/data/mental-rotation/` with the record
 * `tools/mental-rotation/generation-record.json`. The files are deployed but
 * no screen reads them yet. The estimates are an input, so the tests can
 * inject them. A hard stop writes nothing.
 */

/** Version of this task's data files; bump it when the items, the figures, the format or the content generator change. */
export const DATA_VERSION = "2026.12.26-1";

export const OUT_DIR = new URL("../../public/data/mental-rotation/", import.meta.url);
export const RECORD_URL = new URL("./generation-record.json", import.meta.url);
const MATRIX_SCALE_URL = new URL("../../public/data/scale.v1.json", import.meta.url);

export const FILE_NAMES: MrotManifest["files"] = {
  items: "items.v1.json",
  figures: "figures.v1.json",
  model: "model.v1.json",
  scale: "scale.v1.json",
  correction: "correction.v1.json",
  status: "status.v1.json",
};

/** The upper end of the article's expected duration (15–20 minutes); nothing was measured by NORYTHIA. */
export const ESTIMATED_MINUTES = 20;

/**
 * The design estimate of the short form's minutes (#18, owner's decision
 * 2026-12-17): two of the four blocks (`MROT_SHORT_BLOCKS`), added after the
 * pre-registration and outside it. Nothing was measured.
 */
export const SHORT_ESTIMATED_MINUTES = 10;

/**
 * The app's timing tolerances (the owner's decision of 2026-12-08; no data
 * behind either value, and neither is frozen): two submissions of a block
 * closer than `MIN_STEP_MS` mark the sitting interrupted, and so does a
 * disagreement of more than `CLOCK_TOLERANCE_MS` between the wall clock and
 * the page's monotonic clock.
 */
export const MIN_STEP_MS = 300;
export const CLOCK_TOLERANCE_MS = 2000;

export const QUADRATURE = Object.freeze({ min: MODEL.GRID_MIN, max: MODEL.GRID_MAX, points: MODEL.GRID_POINTS });

const ATTRIBUTION =
  "Data from: Jost, L. (2022). Dataset for: The Influence of the Design of Mental Rotation Trials on Performance Differences Between Sexes. PsychArchives. https://doi.org/10.23668/psycharchives.8110. Licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).";
const CHANGES =
  "NORYTHIA re-estimated the parameters from the per-person block scores of the selected participants (ds-010) under its own partial-credit scoring, after the pre-registered selection and sparse-category rules; the cube figures shown are NORYTHIA's own, not the source's.";

const blockMeta = (id: (typeof DESIGN.CONDITIONS)[number]) => {
  const alternatives = Number(id.split("-")[0]) as 2 | 8;
  const key = String(alternatives) as "2" | "8";
  return { alternatives, type: id.split("-")[1] as "mixed" | "paired", trials: DESIGN.TRIALS[key] as 24 | 6, creditPerTrial: DESIGN.CORRECT[key] as 1 | 4 };
};

export function buildItems(e: Estimates): MrotItems {
  return {
    schemaVersion: MROT_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    blocks: e.blocks.map((s) => ({ id: s.id, ...blockMeta(s.id), categoryOf: [...s.categoryOf], a: s.a, b: [...s.b] })),
    parameterSource: { dataset: "ds-010", n: e.n, method: METHOD_VERSION, license: "CC BY 4.0", attribution: ATTRIBUTION, changes: CHANGES },
  };
}

type Group = Checked["designSummary"]["orders"];
const frequencies = (g: Group | null) => (g === null ? null : g.cells.map((c) => ({ key: c.key, count: c.count })));
const pooled = (g: Group | null) => (g?.other ? { cells: g.other.cells, count: g.other.count } : null);

/** The model file, from the frozen constants and the frequencies of `design-summary.json` (pooled cells are never drawn). */
export function buildModel(checked: Pick<Checked, "designSummary">): MrotModel {
  const d = checked.designSummary;
  const angleScheme = Object.fromEntries(
    DESIGN.CONDITIONS.map((id) => {
      const c = d.conditions[id];
      return [
        id,
        {
          targetAngleSets: frequencies(c.targetAngleSets) ?? [],
          alternativeAngles: frequencies(c.alternativeAngles) ?? [],
          pairs: frequencies(c.pairs),
          pairSets: frequencies(c.pairSets),
          pooled: { targetAngleSets: pooled(c.targetAngleSets), alternativeAngles: pooled(c.alternativeAngles), pairs: pooled(c.pairs), pairSets: pooled(c.pairSets) },
        },
      ];
    }),
  );
  return {
    schemaVersion: MROT_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    quadrature: { ...QUADRATURE },
    blockSeconds: DESIGN.BLOCK_SECONDS,
    minCell: MIN_CELL,
    orderScheme: {
      orders: d.orders.cells.map((c) => ({ order: c.key.split(",") as (typeof DESIGN.CONDITIONS)[number][], count: c.count })),
      pooled: pooled(d.orders),
    },
    angleScheme: angleScheme as MrotModel["angleScheme"],
    figureScheme: { "2": PROCEDURE.FIGURE_SCHEME["2"] as "each-twice", "8": PROCEDURE.FIGURE_SCHEME["8"] as "distinct" },
    selectRule: PROCEDURE.SELECT_RULE as "confirm",
    rotationAxis: PROCEDURE.ROTATION_AXIS as "vertical",
    layout: { target: PROCEDURE.LAYOUT.TARGET as "left", rows2: PROCEDURE.LAYOUT.ROWS_2, rows8: PROCEDURE.LAYOUT.ROWS_8, pairs: PROCEDURE.LAYOUT.PAIRS as "adjacent" },
    practice: { trials: PRACTICE.TRIALS, feedback: PRACTICE.FEEDBACK as "selected-correct", timed: PRACTICE.TIMED },
    estimatedMinutes: ESTIMATED_MINUTES,
    short: { blocks: [...MROT_SHORT_BLOCKS], estimatedMinutes: SHORT_ESTIMATED_MINUTES },
    minStepMs: MIN_STEP_MS,
    clockToleranceMs: CLOCK_TOLERANCE_MS,
    conditions: { attemptedAccuracy: { min: PROCEDURE.FLAG_MIN_ATTEMPTED_ACCURACY } },
  };
}

/**
 * The figures: the generator's enumeration and seeded choice of 12, with the
 * frozen constants, then the figures added outside the pre-registration
 * (`addedFigures`). A sitting shows 12 of them, so the parameters, the figure
 * margin and the tables do not change.
 */
export function buildFigures(): { file: MrotFigures; enumerated: Enumerated } {
  const spec = { cubes: GENERATOR.CUBES, arms: GENERATOR.ARMS, armMin: GENERATOR.ARM_MIN, armMax: GENERATOR.ARM_MAX, armSum: GENERATOR.ARM_SUM, count: GENERATOR.COUNT };
  const enumerated = enumerateFigures(spec, DESIGN.ANGLES);
  const drawn = chooseFigures(enumerated.kept, spec, SEEDS.SEED, SEEDS.FIGURES);
  const figures = [...drawn, ...addedFigures(enumerated.kept, drawn, DESIGN.ANGLES)];
  return {
    file: {
      schemaVersion: MROT_SCHEMA_VERSION,
      dataVersion: DATA_VERSION,
      generator: { version: GENERATOR_VERSION, salt: SEEDS.FIGURES as "figures" },
      figures: figures.map((f) => ({ id: f.id, cubes: f.cubes.map((c) => [...c]) })),
    },
    enumerated,
  };
}

/** The (figure, angle) pairs at which some cube of the mirrored figure shows no face (the generator only checks the figures themselves). */
export function mirroredHiddenPairs(file: Pick<MrotFigures, "figures">, angles: readonly number[] = DESIGN.ANGLES): { id: string; angle: number }[] {
  return file.figures.flatMap((f) => {
    const m = mirrored(f.cubes as [number, number, number][]);
    return angles.filter((angle) => !visibleCubes(m, angle).every(Boolean)).map((angle) => ({ id: f.id, angle }));
  });
}

/** The matrix task's display bounds (copied, not shared). */
export function matrixDisplay(url: URL = MATRIX_SCALE_URL): { zMin: number; zMax: number } {
  const scale = JSON.parse(readFileSync(url, "utf8")) as { norms: { display: { zMin: number; zMax: number } } | null };
  if (!scale.norms) throw new Error("the matrix scale has no display bounds");
  return { zMin: scale.norms.display.zMin, zMax: scale.norms.display.zMax };
}

export function buildScale(e: Estimates, checked: Pick<Checked, "sampleTotals">, display = matrixDisplay()): MrotScale {
  const s = checked.sampleTotals.selected;
  return {
    schemaVersion: MROT_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    type: "theta",
    normed: false,
    norms: {
      status: "estimated",
      scores: { iq: { mean: SCALE.MEAN, sd: SCALE.SD } },
      display,
      reference: {
        id: MROT_REFERENCE_ID,
        n: e.n,
        women: s.women,
        men: s.men,
        ageMin: s.ageMin,
        ageMax: s.ageMax,
        dataset: "ds-010",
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
  figureMargin: { sdTheta: number; points: number; spanSd: number };
  h7: { minCoverage: number; at: number; threshold: number; nodes: CoverageRow[]; midpoints: CoverageRow[] };
  a3: { reliability: number };
  a4: { bias: { theta: number; bias: number }[]; maxAbsBias: number };
  figures: {
    paths: number;
    selfTouching: number;
    forms: number;
    planar: number;
    achiral: number;
    hidden: number;
    kept: number;
    /** The 12 figures drawn with the frozen constants. */
    chosen: string[];
    /** The figures added outside the pre-registration (`addedFigures`). */
    added: string[];
    mirroredAllVisible: boolean;
    /** The (figure, angle) pairs of `DESIGN.ANGLES` at which the mirrored figure has a cube with no visible face, in figure then angle order. */
    mirroredHidden: { id: string; angle: number }[];
  };
  /** Report only: shares of open interval ends under θ ~ N(0, 1) and Δ = 0, coverage at Δ = 0, the largest EAP. */
  report: { openLower: number; openUpper: number; openEither: number; noMarginMinCoverage: number; noMarginAt: number; maxEap: number };
  /** Report only (#18): the short form's exact table, outside the pre-registration and its conditions. */
  short: { vectors: number; minCoverage: number; at: number; reliability: number; maxAbsBias: number; openEither: number };
  experimental: boolean;
  missed: string[];
}

export interface GenerateOptions {
  estimates?: Estimates;
  read?: Reader;
  /** Replaces σ_Δ (tests). */
  sigmaDelta?: number;
  /** Replaces the rounded table before the checks (tests: a broken table for H7, an identity table for A4). */
  mutateTable?: (table: Table) => Table;
  /** Replaces a condition's value or the failed refits (tests of the miss path). */
  override?: { A1?: number; A2?: number; A3?: number; A4?: number; refitsFailed?: number };
  display?: { zMin: number; zMax: number };
}

export interface Generated {
  files: { manifest: MrotManifest; items: MrotItems; figures: MrotFigures; model: MrotModel; scale: MrotScale; correction: MrotCorrection; status: MrotStatus };
  record: GenerationRecord;
}

const round6 = (x: number) => Math.round(x * 1e6) / 1e6;
const r6 = (r: CoverageRow): CoverageRow => ({ theta: r.theta, coverage: round6(r.coverage) });

/** The table and everything computed from it; the slow part of a run. */
interface TablePart {
  vectors: number;
  maxEap: number;
  table: Table;
  nodeRows: CoverageRow[];
  midRows: CoverageRow[];
  noMargin: CoverageRow;
  marginal: ReturnType<typeof marginal>;
  bias: { theta: number; bias: number }[];
}

/**
 * Tables already computed in this process, by their inputs (items and σ_Δ).
 * A run computes one; the tests regenerate the same table many times. A
 * replaced table (`mutateTable`) is never cached.
 */
const tableCache = new Map<string, TablePart>();

function tablePart(blocks: MrotItems["blocks"], sdTheta: number, mutateTable?: (table: Table) => Table): TablePart {
  const key = JSON.stringify([blocks, sdTheta]);
  const cached = mutateTable ? undefined : tableCache.get(key);
  if (cached) return cached;
  const mixture = shiftMixture(sdTheta, MARGIN.POINTS, MARGIN.SPAN_SD);
  const none = shiftMixture(0, MARGIN.POINTS, MARGIN.SPAN_SD);
  const nodes = tableNodes();
  const en = enumerateVectors(blocks, QUADRATURE);
  const built = buildTable(en, mixture, nodes, TABLE.TAIL).table;
  const table = mutateTable ? mutateTable(built) : built;
  const corrected = correctedAll(en, table);
  const all = [...nodes, ...midpoints(nodes)];
  const part: TablePart = {
    vectors: en.eap.length,
    maxEap: en.eap[en.eap.length - 1] as number,
    table,
    nodeRows: nodes.map((theta) => ({ theta, coverage: coverageAt(en, corrected, theta, mixture) })),
    midRows: midpoints(nodes).map((theta) => ({ theta, coverage: coverageAt(en, corrected, theta, mixture) })),
    noMargin: all.map((theta) => ({ theta, coverage: coverageAt(en, corrected, theta, none) })).reduce((a, b) => (b.coverage < a.coverage ? b : a)),
    marginal: marginal(en, corrected, QUADRATURE),
    bias: TABLE.BIAS_THETA.map((theta) => ({ theta, bias: biasAt(en, corrected, theta) })),
  };
  if (!mutateTable) tableCache.set(key, part);
  return part;
}

/** The status of A1–A4 from the estimates and the measured A3 and A4, with the tests' overrides. */
export function buildStatus(e: Pick<Estimates, "conditions">, measured: { A3: number; A4: number }, override: GenerateOptions["override"] = {}): MrotStatus {
  const o = override;
  const refits = { total: e.conditions.A1.refits.total, failed: o.refitsFailed ?? e.conditions.A1.refits.failed };
  const a1 = round4(o.A1 ?? e.conditions.A1.value);
  const a2 = round4(o.A2 ?? e.conditions.A2.value);
  const a3 = round4(o.A3 ?? measured.A3);
  const a4 = round4(o.A4 ?? measured.A4);
  return {
    schemaVersion: MROT_SCHEMA_VERSION,
    dataVersion: DATA_VERSION,
    conditions: [
      { id: "A1", value: a1, threshold: ACCEPTANCE.A1.threshold, direction: ACCEPTANCE.A1.direction, refits, maxFailedShare: MAX_FAILED_REFIT_SHARE, met: conditionMet({ id: "A1", value: a1, refits }) },
      { id: "A2", value: a2, threshold: ACCEPTANCE.A2.threshold, direction: ACCEPTANCE.A2.direction, refits, maxFailedShare: MAX_FAILED_REFIT_SHARE, met: conditionMet({ id: "A2", value: a2, refits }) },
      { id: "A3", value: a3, threshold: ACCEPTANCE.A3.threshold, direction: ACCEPTANCE.A3.direction, met: conditionMet({ id: "A3", value: a3 }) },
      { id: "A4", value: a4, threshold: ACCEPTANCE.A4.threshold, direction: ACCEPTANCE.A4.direction, met: conditionMet({ id: "A4", value: a4 }) },
    ],
  };
}

/** Builds every file and the record; throws `HardStop` on H1 and H7. */
export function generate(options: GenerateOptions = {}): Generated {
  const checked = checkH1(options.read ?? readCommitted);
  const e = options.estimates ?? readEstimates();
  const items = buildItems(e);
  const model = buildModel(checked);
  const scale = buildScale(e, checked, options.display);
  const figures = buildFigures();
  const sdTheta = options.sigmaDelta ?? e.margin.sigmaDelta;
  const t = tablePart(items.blocks, sdTheta, options.mutateTable);
  const { table, nodeRows, midRows, noMargin, bias } = t;
  const worst = checkH7([...nodeRows, ...midRows]);
  const m = t.marginal;
  const maxAbsBias = Math.max(...bias.map((b) => Math.abs(b.bias)));
  // The short form: the same table rule over its blocks, reported only.
  const st = tablePart(formBlocks(items, "short"), sdTheta);
  const shortWorst = [...st.nodeRows, ...st.midRows].reduce((a, b) => (b.coverage < a.coverage ? b : a));

  const figureMargin = { sdTheta, sourceFigures: MARGIN.SOURCE_FIGURES, ownFigures: MARGIN.OWN_FIGURES, points: MARGIN.POINTS };
  const correctionBase = {
    schemaVersion: MROT_SCHEMA_VERSION as 1,
    dataVersion: DATA_VERSION,
    method: {
      exact: true as const,
      tail: TABLE.TAIL,
      figureMargin,
      inputsHash: mrotInputsHash(items, model, { min: TABLE.THETA_MIN, max: TABLE.THETA_MAX, step: TABLE.THETA_STEP }, TABLE.TAIL, figureMargin),
      tablesHash: "",
    },
    theta: table.theta,
    forms: {
      standard: { items: formLength(items), mean: table.mean, lower: table.lower, upper: table.upper },
      short: { items: formLength(items, "short"), mean: st.table.mean, lower: st.table.lower, upper: st.table.upper },
    },
  };
  const correction: MrotCorrection = { ...correctionBase, method: { ...correctionBase.method, tablesHash: mrotTablesHash(correctionBase) } };

  const status = buildStatus(e, { A3: m.reliability, A4: maxAbsBias }, options.override);
  const manifest: MrotManifest = { schemaVersion: MROT_SCHEMA_VERSION, dataVersion: DATA_VERSION, provisional: true, files: { ...FILE_NAMES } };
  const files = { manifest, items, figures: figures.file, model, scale, correction, status };
  // The files must load as the app will load them.
  checkMentalRotationFiles(files);

  const fe = figures.enumerated;
  const mirroredHidden = mirroredHiddenPairs(figures.file);
  const figureKeys = figures.file.figures.map((f) => f.cubes.map((c) => c.join(",")).join(";"));
  const record: GenerationRecord = {
    dataVersion: DATA_VERSION,
    methodVersion: METHOD_VERSION,
    estimatesInputsHash: e.inputsHash,
    inputsHash: correction.method.inputsHash,
    tablesHash: correction.method.tablesHash,
    vectors: t.vectors,
    figureMargin: { sdTheta, points: MARGIN.POINTS, spanSd: MARGIN.SPAN_SD },
    h7: { minCoverage: round6(worst.coverage), at: worst.theta, threshold: TABLE.MIN_COVERAGE, nodes: nodeRows.map(r6), midpoints: midRows.map(r6) },
    a3: { reliability: round6(m.reliability) },
    a4: { bias: bias.map((b) => ({ theta: b.theta, bias: round6(b.bias) })), maxAbsBias: round6(maxAbsBias) },
    figures: {
      paths: fe.paths,
      selfTouching: fe.selfTouching,
      forms: fe.forms,
      planar: fe.planar,
      achiral: fe.achiral,
      hidden: fe.hidden,
      kept: fe.kept.length,
      chosen: figureKeys.slice(0, GENERATOR.COUNT),
      added: figureKeys.slice(GENERATOR.COUNT),
      mirroredAllVisible: figures.file.figures.every((f) => allCubesVisible(mirrored(f.cubes as [number, number, number][]), DESIGN.ANGLES)),
      mirroredHidden,
    },
    report: {
      openLower: round6(m.openLower),
      openUpper: round6(m.openUpper),
      openEither: round6(m.openEither),
      noMarginMinCoverage: round6(noMargin.coverage),
      noMarginAt: noMargin.theta,
      maxEap: round6(t.maxEap),
    },
    short: {
      vectors: st.vectors,
      minCoverage: round6(shortWorst.coverage),
      at: shortWorst.theta,
      reliability: round6(st.marginal.reliability),
      maxAbsBias: round6(Math.max(...st.bias.map((b) => Math.abs(b.bias)))),
      openEither: round6(st.marginal.openEither),
    },
    experimental: experimental(status),
    missed: status.conditions.filter((c) => !c.met).map((c) => c.id),
  };
  return { files, record };
}

/** Differences from the committed files: structure, strings, hashes and `met` exactly; numbers within `tol`. */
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

/** The output paths of a run, manifest first. */
export function outputs(built: Generated, outDir: URL = OUT_DIR, recordUrl: URL = RECORD_URL): [URL, unknown][] {
  return [
    ...Object.entries(built.files).map(([key, value]): [URL, unknown] => [new URL(key === "manifest" ? "manifest.json" : FILE_NAMES[key as keyof typeof FILE_NAMES], outDir), value]),
    [recordUrl, built.record],
  ];
}

/** The CLI's steps; returns the exit code. */
export function runGenerate(options: RunGenerateOptions = {}): number {
  const log = options.log ?? console.log;
  const error = options.error ?? console.error;
  const outDir = options.outDir ?? OUT_DIR;
  const recordUrl = options.recordUrl ?? RECORD_URL;
  let built: Generated;
  const started = performance.now();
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
  log(`computed in ${((performance.now() - started) / 1000).toFixed(1)} s`);
  const written = outputs(built, outDir, recordUrl);
  if (options.check) {
    const drift: string[] = [];
    for (const [url, value] of written) {
      if (!existsSync(url)) {
        drift.push(`${fileURLToPath(url)} does not exist`);
        continue;
      }
      const committed = JSON.parse(readFileSync(url, "utf8")) as unknown;
      drift.push(...compareGenerated(committed, value, CHECK.TABLE_TOL, fileURLToPath(url)));
    }
    if (drift.length > 0) {
      for (const line of drift.slice(0, 50)) error(line);
      error("the mental rotation data files do not match a regeneration");
      return 1;
    }
    log("the mental rotation data files and generation record match a regeneration");
    return 0;
  }
  mkdirSync(outDir, { recursive: true });
  for (const [url, value] of written) writeFileSync(url, toJson(value));
  const r = built.record;
  log(`wrote ${Object.keys(built.files).length} files to ${fileURLToPath(outDir)} and ${fileURLToPath(recordUrl)}`);
  log(`vectors ${r.vectors}; σ_Δ ${r.figureMargin.sdTheta}; H7 min coverage ${r.h7.minCoverage} at θ ${r.h7.at}; without the margin ${r.report.noMarginMinCoverage} at θ ${r.report.noMarginAt}`);
  for (const c of built.files.status.conditions) log(`${c.id}: ${c.value} (${c.direction} ${c.threshold}) → ${c.met ? "met" : "missed"}`);
  log(`short form: vectors ${r.short.vectors}; min coverage ${r.short.minCoverage} at θ ${r.short.at}; reliability ${r.short.reliability}; max |bias| ${r.short.maxAbsBias}`);
  log(`figures: ${r.figures.forms} forms, kept ${r.figures.kept}; open interval end under N(0, 1): lower ${r.report.openLower}, upper ${r.report.openUpper}; experimental ${r.experimental}`);
  return 0;
}
