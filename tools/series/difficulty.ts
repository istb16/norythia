import { cycleOrder } from "../../src/core/series/form.ts";
import { seriesItemParams, type SeriesItemParams } from "../../src/core/series/score.ts";
import { OPERATORS, predictedDifficulty, qKey, readDifficulties, readQMatrix, type CalibratedItem, type QRow, type Weights } from "./dataset.ts";
import { NORM, SCALE, SCORED_MODELS, SOURCE } from "./rule.ts";

/**
 * Predicted difficulties, scoring parameters and published prediction
 * uncertainty of the scored item models (#13), from ds-008 and the method in
 * `rule.ts`. Nothing here is estimated: every number is computed from the
 * printed tables.
 */

/** The source model's weights as `rule.ts` fixes them. */
export const SOURCE_WEIGHTS: Weights = Object.freeze({
  constant: SOURCE.CONSTANT,
  operators: Object.freeze({ AOS: SOURCE.AOS, PS: SOURCE.PS, CF: SOURCE.CF, NPCP: SOURCE.NPCP, PCP: SOURCE.PCP }),
  personVariance: SOURCE.PERSON_VARIANCE,
  itemVariance: null,
});

export interface ModelDifficulty {
  model: number;
  /** The Q row as a string key, e.g. "10010". */
  row: string;
  /** Predicted logit difficulty b_m. */
  bLogit: number;
  /** Table 8 `lltm_e_bootstrap_se` of the model's items. */
  se: number;
  /** Scoring parameters (θ scale). */
  params: SeriesItemParams;
}

export interface Difficulties {
  models: ModelDifficulty[];
  /** Distinct Q rows over the scored models, in order of first appearance, with their SE. */
  rows: { row: string; se: number; models: number[] }[];
  /** Index into `rows` of each model in `models`. */
  rowOf: number[];
  /** One cycle of the form: models by ascending b, ties by model number. */
  cycle: number[];
  /** σ_p = √PERSON_VARIANCE. */
  sigmaP: number;
  /** Root mean square of the per-model SEs (equal weight). */
  rmsSe: number;
  /** √(1/n + (S/σ_p)²) of the norm (Q4-B). */
  meanSe: number;
  /** 1/√(2n). */
  sdRelSe: number;
}

/** The one value every item of a model prints for `field`, or an error when they differ. */
function oneValue(items: readonly CalibratedItem[], model: number, field: "lltmEBootstrapSe"): number {
  const values = new Set(items.filter((i) => i.model === model).map((i) => i[field]));
  if (values.size !== 1) throw new Error(`model ${model}: ${values.size} different values of ${field}`);
  return [...values][0] ?? NaN;
}

export function modelDifficulties(items = readDifficulties(), qMatrix = readQMatrix()): Difficulties {
  const sigmaP = Math.sqrt(SOURCE.PERSON_VARIANCE);
  const models = SCORED_MODELS.map((model): ModelDifficulty => {
    const q = qMatrix.get(model);
    if (!q) throw new Error(`no Q row for model ${model}`);
    const bLogit = predictedDifficulty(q, SOURCE_WEIGHTS);
    return {
      model,
      row: qKey(q),
      bLogit,
      se: oneValue(items, model, "lltmEBootstrapSe"),
      params: seriesItemParams(bLogit, SOURCE.PERSON_VARIANCE, SCALE.B_DECIMALS, SCALE.GUESSING),
    };
  });
  const rows: Difficulties["rows"] = [];
  const rowOf = models.map((m) => {
    let at = rows.findIndex((r) => r.row === m.row);
    if (at < 0) {
      rows.push({ row: m.row, se: m.se, models: [] });
      at = rows.length - 1;
    }
    const r = rows[at];
    if (!r || r.se !== m.se) throw new Error(`Q row ${m.row}: models print different bootstrap SEs`);
    r.models.push(m.model);
    return at;
  });
  const rmsSe = Math.sqrt(models.reduce((s, m) => s + m.se * m.se, 0) / models.length);
  return {
    models,
    rows,
    rowOf,
    cycle: cycleOrder(models.map((m) => ({ model: m.model, b: m.bLogit }))),
    sigmaP,
    rmsSe,
    meanSe: Math.sqrt(1 / NORM.SAMPLE_N + (rmsSe / sigmaP) ** 2),
    sdRelSe: 1 / Math.sqrt(2 * NORM.SAMPLE_N),
  };
}

/** The design matrix row (constant, then the five Q columns) of a Q row. */
export function designRow(q: QRow): number[] {
  return [1, ...OPERATORS.map((op) => q[op])];
}
