import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as v from "valibot";
import { codeHash } from "./extract.ts";
import { DATASET, DESIGN, GATES, MAX_MATCHABLE_SHARE, MIN_CELL, SOURCE } from "./rule.ts";

/**
 * The input check H1 of the committed ds-010 files, which CI runs without the
 * source files. Nothing here fits or estimates: it checks forms, ranges, the
 * sort order, the counts pinned in rule.ts, that the files agree with each
 * other, and that the gate record names these very files, the pinned inputs
 * and the current extract code.
 */

/** A hard stop of the pre-registered method. The message starts with the id. */
export class HardStop extends Error {
  readonly id: string;

  constructor(id: string, detail: string) {
    super(`${id}: ${detail}`);
    this.name = "HardStop";
    this.id = id;
  }
}

export const DATA_DIR = new URL(`../../docs/reference/datasets/${DATASET.ID}/`, import.meta.url);

export function sha256(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Reads one committed file of ds-010 by name. */
export type Reader = (name: string) => Buffer;
export const readCommitted: Reader = (name) => readFileSync(new URL(name, DATA_DIR));

/** One row of `mr-scores.csv`: the four block scores in `DESIGN.CONDITIONS` order, and the selection flag. */
export type ScoreRow = { readonly scores: readonly number[]; readonly selected: boolean };

const count = v.pipe(v.number(), v.integer(), v.minValue(0));
const Cell = v.strictObject({ key: v.string(), count, persons: count });
const Group = v.strictObject({
  cells: v.array(Cell),
  other: v.nullable(v.strictObject({ cells: v.pipe(count, v.minValue(1)), count, persons: count })),
});
const share = v.pipe(v.number(), v.minValue(0), v.maxValue(1));
const Bounds = v.strictObject({ n: count, atMin: count, atMax: count, shareAtMin: share, shareAtMax: share });
const ConditionSummary = v.strictObject({
  targetAngleSets: Group,
  alternativeAngles: Group,
  pairs: v.nullable(Group),
  pairSets: v.nullable(Group),
  figureUse: Group,
  nonFinalSelections: Group,
  overSelected: Group,
});
const conditionRecord = <T extends v.GenericSchema>(schema: T) =>
  v.strictObject(Object.fromEntries(DESIGN.CONDITIONS.map((c) => [c, schema])) as Record<(typeof DESIGN.CONDITIONS)[number], T>);
const DesignSummary = v.strictObject({
  schemaVersion: v.literal(1),
  dataset: v.literal(DATASET.ID),
  population: v.literal("selected"),
  minCell: v.literal(MIN_CELL),
  orders: Group,
  conditions: conditionRecord(ConditionSummary),
  scoreBounds: conditionRecord(Bounds),
});
const FigureCells = v.strictObject({
  schemaVersion: v.literal(1),
  dataset: v.literal(DATASET.ID),
  population: v.literal("selected"),
  cells: v.array(
    v.strictObject({ condition: v.picklist(DESIGN.CONDITIONS), figure: count, units: count, successes: count, persons: count }),
  ),
});
const SampleTotals = v.strictObject({
  schemaVersion: v.literal(1),
  dataset: v.literal(DATASET.ID),
  ids: count,
  nonOutliers: count,
  experienceYes: count,
  experienceNo: count,
  excludedForExperience: count,
  selected: v.strictObject({
    n: count,
    women: count,
    men: count,
    ageMin: count,
    ageMax: count,
    ageMean: v.number(),
    ageSd: v.number(),
  }),
});
const Gate = v.strictObject({ id: v.string(), passed: v.boolean(), value: v.record(v.string(), v.unknown()) });
const InputPin = v.strictObject({ name: v.string(), bytes: count, md5: v.string(), sha256: v.string() });
const GateRecord = v.strictObject({
  schemaVersion: v.literal(1),
  dataset: v.literal(DATASET.ID),
  inputs: v.strictObject({ codebook: InputPin, processed: InputPin, men: InputPin, women: InputPin }),
  structure: v.record(v.string(), v.unknown()),
  gates: v.array(Gate),
  passed: v.boolean(),
  outputs: v.record(v.string(), v.string()),
  codeHash: v.string(),
});
const LinkageGate = v.strictObject({
  matchableShare: share,
  maxMatchableShare: share,
  minCellSize: count,
  smallestCell: count,
});

function parse<T extends v.GenericSchema>(schema: T, name: string, text: string): v.InferOutput<T> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HardStop("H1", `${name} is not JSON`);
  }
  const r = v.safeParse(schema, raw);
  if (!r.success) throw new HardStop("H1", `${name}: ${r.issues.map((i) => i.message).join("; ")}`);
  return r.output;
}

/** Parses `mr-scores.csv`: exact header, integer scores 0..`DESIGN.BLOCK_MAX`, a 0/1 flag, rows sorted by their values. */
export function parseScores(text: string): ScoreRow[] {
  if (text.includes("\r")) throw new HardStop("H1", `${DATASET.SCORES} has a carriage return`);
  const lines = text.split("\n");
  if (lines.at(-1) !== "") throw new HardStop("H1", `${DATASET.SCORES} does not end with a line break`);
  lines.pop();
  const header = lines.shift();
  if (header !== DATASET.COLUMNS.join(",")) throw new HardStop("H1", `${DATASET.SCORES} header ${JSON.stringify(header)}`);
  let previous: number[] | undefined;
  return lines.map((line, i) => {
    const at = `${DATASET.SCORES} line ${i + 2}`;
    const f = line.split(",");
    if (f.length !== DATASET.COLUMNS.length) throw new HardStop("H1", `${at}: ${f.length} fields`);
    const values = f.map((x) => {
      if (!/^[0-9]{1,2}$/.test(x)) throw new HardStop("H1", `${at}: ${JSON.stringify(x)} is not a whole number`);
      return Number(x);
    });
    const scores = values.slice(0, 4);
    for (const s of scores) if (s > DESIGN.BLOCK_MAX) throw new HardStop("H1", `${at}: score ${s} is not in 0..${DESIGN.BLOCK_MAX}`);
    const flag = values[4];
    if (flag !== 0 && flag !== 1) throw new HardStop("H1", `${at}: selected ${flag} is not 0 or 1`);
    if (previous) {
      const order = values.findIndex((x, j) => x !== previous?.[j]);
      if (order >= 0 && (values[order] as number) < (previous[order] as number)) {
        throw new HardStop("H1", `${at}: the rows are not sorted by their values`);
      }
    }
    previous = values;
    return { scores, selected: flag === 1 };
  });
}

/** The share of rows whose (scores, selected) occurs once among the rows (the population of G6), at 4 decimals. */
export function matchableShare(rows: readonly ScoreRow[]): number {
  const key = (r: ScoreRow) => `${r.scores.join(",")},${r.selected ? 1 : 0}`;
  const n = new Map<string, number>();
  for (const r of rows) n.set(key(r), (n.get(key(r)) ?? 0) + 1);
  return rows.length === 0 ? 0 : Number((rows.filter((r) => n.get(key(r)) === 1).length / rows.length).toFixed(4));
}

/** The person counts of every pooled cell, the figure cells and the sample counts; zero cells hold no one and are left out. */
function cellSizes(
  design: v.InferOutput<typeof DesignSummary>,
  figures: v.InferOutput<typeof FigureCells>,
  totals: v.InferOutput<typeof SampleTotals>,
): number[] {
  const group = (g: v.InferOutput<typeof Group> | null) =>
    g === null ? [] : [...g.cells.map((c) => c.persons), ...(g.other ? [g.other.persons] : [])];
  const sizes = [
    ...group(design.orders),
    ...Object.values(design.conditions).flatMap((c) => Object.values(c).flatMap((g) => group(g))),
    ...figures.cells.map((c) => c.persons),
    totals.ids,
    totals.nonOutliers,
    totals.experienceYes,
    totals.experienceNo,
    totals.excludedForExperience,
    totals.selected.n,
    totals.selected.women,
    totals.selected.men,
  ];
  return sizes.filter((s) => s > 0);
}

export type Checked = {
  readonly rows: readonly ScoreRow[];
  readonly figureCells: v.InferOutput<typeof FigureCells>;
  readonly designSummary: v.InferOutput<typeof DesignSummary>;
  readonly sampleTotals: v.InferOutput<typeof SampleTotals>;
  readonly gateRecord: v.InferOutput<typeof GateRecord>;
  readonly linkageGate: v.InferOutput<typeof LinkageGate>;
};

/**
 * H1 on the committed files: each file's form, the pinned counts, the
 * agreement of the files with each other, then the gate record's hashes of
 * the outputs, the inputs and the extract code.
 */
export function checkH1(read: Reader = readCommitted): Checked {
  const text = (name: string) => read(name).toString("utf8");
  const rows = parseScores(text(DATASET.SCORES));
  const figureCells = parse(FigureCells, DATASET.FIGURE_CELLS, text(DATASET.FIGURE_CELLS));
  const designSummary = parse(DesignSummary, DATASET.DESIGN_SUMMARY, text(DATASET.DESIGN_SUMMARY));
  const sampleTotals = parse(SampleTotals, DATASET.SAMPLE_TOTALS, text(DATASET.SAMPLE_TOTALS));
  const gateRecord = parse(GateRecord, DATASET.GATE_RECORD, text(DATASET.GATE_RECORD));
  const linkageGate = parse(LinkageGate, DATASET.LINKAGE_GATE, text(DATASET.LINKAGE_GATE));
  const stop = (detail: string): never => {
    throw new HardStop("H1", detail);
  };

  // The score rows and the counts of rule.ts.
  if (rows.length !== DATASET.NON_OUTLIERS) stop(`${rows.length} score rows, not ${DATASET.NON_OUTLIERS}`);
  const selected = rows.filter((r) => r.selected);
  if (selected.length !== DATASET.SELECTED) stop(`${selected.length} selected rows, not ${DATASET.SELECTED}`);

  // Figure cells: every (condition, figure) once, in order, successes ≤ units.
  const expectedCells = DESIGN.CONDITIONS.flatMap((c) => DESIGN.FIGURES.map((m) => `${c}|${m}`));
  const cells = figureCells.cells.map((c) => `${c.condition}|${c.figure}`);
  if (cells.join(",") !== expectedCells.join(",")) stop(`the figure cells are not the ${expectedCells.length} (condition, figure) cells in order`);
  for (const c of figureCells.cells) {
    if (c.successes > c.units) stop(`figure cell ${c.condition} ${c.figure}: successes ${c.successes} above units ${c.units}`);
  }

  // Units per condition agree with the selection counts: the non-final trials with the required selections are
  // completed, and at most one final trial per selected person adds to them.
  for (const c of DESIGN.CONDITIONS) {
    const n = c.startsWith("8") ? "8" : "2";
    const required = DESIGN.CORRECT[n];
    const units = figureCells.cells.filter((x) => x.condition === c).reduce((s, x) => s + x.units, 0);
    if (units % required !== 0) stop(`${c}: units ${units} are not whole trials`);
    const nonFinal = designSummary.conditions[c].nonFinalSelections;
    const full = nonFinal.cells.find((x) => x.key === String(required))?.count ?? 0;
    const completed = units / required;
    // `other` may hold the required-selection cell itself when that cell is pooled below `MIN_CELL`, so the bound is correct.
    if (completed < full || completed > full + (nonFinal.other?.count ?? 0) + DATASET.SELECTED) {
      stop(`${c}: ${completed} completed trials do not fit ${full} non-final trials with ${required} selections`);
    }
  }

  // Every selected person has one order and, per condition, one target angle set.
  const personsIn = (g: v.InferOutput<typeof Group>) => g.cells.reduce((s, c) => s + c.persons, 0) + (g.other?.persons ?? 0);
  if (personsIn(designSummary.orders) !== DATASET.SELECTED) {
    stop(`the order cells hold ${personsIn(designSummary.orders)} persons, not ${DATASET.SELECTED}`);
  }
  for (const c of DESIGN.CONDITIONS) {
    const n = personsIn(designSummary.conditions[c].targetAngleSets);
    if (n !== DATASET.SELECTED) stop(`${c}: the targetAngleSets cells hold ${n} persons, not ${DATASET.SELECTED}`);
  }

  // Score bounds are those of the selected rows.
  DESIGN.CONDITIONS.forEach((c, i) => {
    const b = designSummary.scoreBounds[c];
    const atMin = selected.filter((r) => r.scores[i] === 0).length;
    const atMax = selected.filter((r) => r.scores[i] === DESIGN.BLOCK_MAX).length;
    if (b.n !== selected.length || b.atMin !== atMin || b.atMax !== atMax) stop(`${c}: score bounds differ from ${DATASET.SCORES}`);
    if (b.shareAtMin !== Number((atMin / b.n).toFixed(4)) || b.shareAtMax !== Number((atMax / b.n).toFixed(4))) {
      stop(`${c}: score bound shares differ from the counts`);
    }
  });

  // Sample totals against rule.ts and the score rows.
  const s = sampleTotals;
  if (s.ids !== DATASET.IDS || s.nonOutliers !== DATASET.NON_OUTLIERS || s.selected.n !== DATASET.SELECTED) {
    stop(`sample totals ${s.ids}/${s.nonOutliers}/${s.selected.n} are not ${DATASET.IDS}/${DATASET.NON_OUTLIERS}/${DATASET.SELECTED}`);
  }
  if (s.experienceYes + s.experienceNo !== s.nonOutliers) stop("the experience counts do not sum to the non-outliers");
  if (s.nonOutliers - s.selected.n !== s.excludedForExperience) stop("the excluded count is not non-outliers minus selected");
  if (s.selected.women !== GATES.WOMEN || s.selected.men !== GATES.MEN) stop("the sex split is not the article's");
  if (s.selected.ageMean !== GATES.AGE_MEAN || s.selected.ageSd !== GATES.AGE_SD) stop("the age mean or SD is not the article's");
  if (s.selected.ageMin < GATES.AGE_MIN || s.selected.ageMax < s.selected.ageMin) stop("the age range is out of bounds");

  // Cell sizes and the linkage gate.
  const smallest = Math.min(...cellSizes(designSummary, figureCells, sampleTotals));
  if (smallest < MIN_CELL) stop(`a cell holds ${smallest} persons, fewer than ${MIN_CELL}`);
  // The matchable share counts the committed rows whose tuple belongs to one person among all persons of the
  // source, outliers included, so the committed rows alone give only an upper bound; G6's counts give the value.
  const upper = matchableShare(rows);
  const lg = linkageGate;
  const g6 = (gateRecord.gates.find((g) => g.id === "G6") ?? stop("the gate record has no G6")).value;
  const { unique, rows: g6Rows, persons: g6Persons } = g6;
  if (g6Rows !== rows.length || g6Persons !== DATASET.IDS) stop(`G6 counts ${String(g6Rows)} rows of ${String(g6Persons)} persons, not ${rows.length} of ${DATASET.IDS}`);
  if (typeof unique !== "number" || !Number.isInteger(unique) || unique < 0 || unique > rows.length) stop("G6's unique count is not a count of the rows");
  if (lg.matchableShare !== Number(((unique as number) / rows.length).toFixed(4))) {
    stop(`the matchable share ${lg.matchableShare} is not G6's ${String(unique)} of ${rows.length} rows`);
  }
  if (lg.matchableShare > upper) stop(`the matchable share ${lg.matchableShare} is above ${upper}, its upper bound from ${DATASET.SCORES}`);
  if (lg.maxMatchableShare !== MAX_MATCHABLE_SHARE || lg.minCellSize !== MIN_CELL) stop("the linkage gate's limits are not rule.ts's");
  if (lg.smallestCell !== smallest) stop(`the linkage gate's smallest cell ${lg.smallestCell} is not ${smallest}`);
  if (lg.matchableShare > lg.maxMatchableShare) stop("the matchable share is above its maximum");

  // The gate record: every gate passed, and its values agree with the linkage gate.
  const gate = (id: string) => gateRecord.gates.find((g) => g.id === id) ?? stop(`the gate record has no ${id}`);
  const ids = gateRecord.gates.map((g) => g.id).join(",");
  if (ids !== "G1,G2,G3,G4,G5,G6,G7,G8") stop(`the gate record lists ${ids}`);
  for (const g of gateRecord.gates) if (!g.passed) stop(`gate ${g.id} did not pass`);
  if (!gateRecord.passed) stop("the gate record is not passed");
  if (gate("G6").value.share !== lg.matchableShare || gate("G6").value.maxMatchableShare !== lg.maxMatchableShare) {
    stop("the gate record's G6 differs from the linkage gate");
  }
  if (gate("G7").value.smallestCell !== lg.smallestCell || gate("G7").value.minCellSize !== lg.minCellSize) {
    stop("the gate record's G7 differs from the linkage gate");
  }

  // Hashes: the outputs, the pinned inputs, the extract code.
  const outputs = [DATASET.CODEBOOK, DATASET.SCORES, DATASET.FIGURE_CELLS, DATASET.DESIGN_SUMMARY, DATASET.SAMPLE_TOTALS, DATASET.LINKAGE_GATE];
  if (Object.keys(gateRecord.outputs).sort().join(",") !== [...outputs].sort().join(",")) stop("the gate record lists other outputs");
  for (const name of outputs) {
    if (gateRecord.outputs[name] !== sha256(read(name))) stop(`${name} is not the file the gate record names`);
  }
  for (const key of ["codebook", "processed", "men", "women"] as const) {
    const pin = SOURCE.FILES[key];
    const got = gateRecord.inputs[key];
    if (got.name !== pin.NAME || got.bytes !== pin.BYTES || got.md5 !== pin.MD5 || got.sha256 !== pin.SHA256) {
      stop(`the gate record's input ${key} is not the pinned file`);
    }
  }
  if (sha256(read(DATASET.CODEBOOK)) !== SOURCE.FILES.codebook.SHA256) stop(`${DATASET.CODEBOOK} is not the pinned file`);
  if (gateRecord.codeHash !== codeHash()) stop("the gate record's codeHash is not the current extract code");

  return { rows, figureCells, designSummary, sampleTotals, gateRecord, linkageGate };
}
