import { readFileSync, writeFileSync } from "node:fs";
import type { CorrectionFile } from "../../src/core/data/schemas.ts";
import { CAT_RULE_VERSION } from "../../src/core/irt/cat.ts";
import { correctionInputsHash, correctionTablesHash } from "../../src/core/irt/correction.ts";
import { SESSION_MODES, type SessionMode } from "../../src/core/session/engine.ts";
import { pathDigest, type CorrectionInputs } from "./generate.ts";
import {
  MARGINAL_REPLICATIONS,
  RELIABILITY_BATCHES,
  VALIDATION_REPLICATIONS,
  VALIDATION_SEED,
  VALIDATION_THETA,
  type FixedRow,
  type MarginalRow,
} from "./validate.ts";

/**
 * The precision record (#15): the unrounded values of the fixed-θ and
 * marginal runs of `npm run sim:correction`, with what they were computed
 * from. Written by `npm run sim:correction -- --record` and committed, so that
 * the figures quoted in docs/ (iq-readiness.md, implementation-design.md, the
 * research notes and docs/reference/technical-report.md) have one source.
 * `precision-record.test.ts` checks the provenance against the committed bank,
 * model, rule, paths and tables, so any change to them fails until the record
 * is written again.
 */

export const PRECISION_RECORD_URL = new URL("./precision-record.json", import.meta.url);
export const PRECISION_RECORD_COMMAND = "npm run sim:correction -- --record";

/** What the values were computed from. */
export interface PrecisionProvenance {
  dataVersion: string;
  inputsHash: string;
  tablesHash: string;
  ruleVersion: string;
  pathDigest: string;
  seed: number;
  theta: number[];
  fixedReplications: number;
  marginalReplications: number;
  batches: number;
}

/** Values of one form under θ ~ N(0, 1). */
export interface MarginalValues {
  /** θ*: 1 − E[(θ* − θ)²]/Var(θ), corr(θ*, θ)², and the batch SE of the first. */
  reliability: number;
  squaredCorrelation: number;
  reliabilitySe: number;
  /** The EAP, in the same two forms. */
  eapReliability: number;
  eapSquaredCorrelation: number;
  rmse: number;
  eapRmse: number;
  coverage: number;
}

/** Values of one form at one fixed θ. */
export interface FixedValues {
  form: SessionMode;
  theta: number;
  bias: number;
  coverage: number;
  /** Mean width of the intervals with both ends finite; null when there is none. */
  meanWidth: number | null;
  openLower: number;
  openUpper: number;
}

export interface PrecisionRecord extends PrecisionProvenance {
  command: string;
  marginal: Record<SessionMode, MarginalValues>;
  fixed: FixedValues[];
}

const PROVENANCE_KEYS = [
  "dataVersion",
  "inputsHash",
  "tablesHash",
  "ruleVersion",
  "pathDigest",
  "seed",
  "theta",
  "fixedReplications",
  "marginalReplications",
  "batches",
] as const satisfies readonly (keyof PrecisionProvenance)[];
const RECORD_KEYS = ["command", ...PROVENANCE_KEYS, "marginal", "fixed"] as const;
const MARGINAL_KEYS = [
  "reliability",
  "squaredCorrelation",
  "reliabilitySe",
  "eapReliability",
  "eapSquaredCorrelation",
  "rmse",
  "eapRmse",
  "coverage",
] as const satisfies readonly (keyof MarginalValues)[];
const FIXED_KEYS = ["form", "theta", "bias", "coverage", "meanWidth", "openLower", "openUpper"] as const satisfies readonly (keyof FixedValues)[];

/** The provenance of a run on `inputs` with `correction`, as the committed files and constants give it now. */
export function currentProvenance(inputs: CorrectionInputs, correction: CorrectionFile): PrecisionProvenance {
  return {
    dataVersion: inputs.items.dataVersion,
    inputsHash: correctionInputsHash(inputs.items.items, inputs.model),
    tablesHash: correctionTablesHash(correction),
    ruleVersion: CAT_RULE_VERSION,
    pathDigest: pathDigest(inputs),
    seed: VALIDATION_SEED,
    theta: [...VALIDATION_THETA],
    fixedReplications: VALIDATION_REPLICATIONS,
    marginalReplications: MARGINAL_REPLICATIONS,
    batches: RELIABILITY_BATCHES,
  };
}

/** The record of a full fixed-θ run and marginal run. */
export function toPrecisionRecord(provenance: PrecisionProvenance, fixed: readonly FixedRow[], marginal: readonly MarginalRow[]): PrecisionRecord {
  const byForm = (form: SessionMode): MarginalValues => {
    const row = marginal.find((r) => r.form === form);
    if (!row) throw new Error(`no marginal row for ${form}`);
    return {
      reliability: row.corrected.errorVariance,
      squaredCorrelation: row.corrected.squaredCorrelation,
      reliabilitySe: row.correctedErrorVarianceSe,
      eapReliability: row.eap.errorVariance,
      eapSquaredCorrelation: row.eap.squaredCorrelation,
      rmse: row.rmse,
      eapRmse: row.eapRmse,
      coverage: row.coverage,
    };
  };
  return {
    command: PRECISION_RECORD_COMMAND,
    ...provenance,
    marginal: { standard: byForm("standard"), short: byForm("short") },
    fixed: fixed.map((r) => ({
      form: r.form,
      theta: r.theta,
      bias: r.bias,
      coverage: r.coverage,
      meanWidth: Number.isFinite(r.meanWidth) ? r.meanWidth : null,
      openLower: r.openLower,
      openUpper: r.openUpper,
    })),
  };
}

/**
 * Writes the record to `url` only when `exitCode` is 0 (every bound and
 * criterion held); returns whether it wrote. A failing run leaves the file as it was.
 */
export function writePrecisionRecord(
  url: URL,
  provenance: PrecisionProvenance,
  fixed: readonly FixedRow[],
  marginal: readonly MarginalRow[],
  exitCode: number,
): boolean {
  if (exitCode !== 0) return false;
  const file = toPrecisionRecord(provenance, fixed, marginal);
  writeFileSync(url, `${JSON.stringify(file, null, 2)}\n`);
  return true;
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const sameKeys = (x: Record<string, unknown>, keys: readonly string[]) => JSON.stringify(Object.keys(x)) === JSON.stringify(keys);

/** Checks the shape of a precision record; throws on the first breach. */
export function parsePrecisionRecord(x: unknown): PrecisionRecord {
  if (!isRecord(x) || !sameKeys(x, RECORD_KEYS)) throw new Error(`precision record: keys are not ${RECORD_KEYS.join(", ")}`);
  for (const k of ["command", "dataVersion", "inputsHash", "tablesHash", "ruleVersion", "pathDigest"]) {
    if (typeof x[k] !== "string") throw new Error(`precision record: ${k} is not a string`);
  }
  for (const k of ["seed", "fixedReplications", "marginalReplications", "batches"]) {
    if (!Number.isInteger(x[k])) throw new Error(`precision record: ${k} is not an integer`);
  }
  if (!Array.isArray(x.theta) || !x.theta.every((t) => Number.isFinite(t))) throw new Error("precision record: theta is not a list of numbers");
  const marginal = x.marginal;
  if (!isRecord(marginal) || !sameKeys(marginal, SESSION_MODES)) throw new Error("precision record: marginal is not { standard, short }");
  for (const m of SESSION_MODES) {
    const v = marginal[m];
    if (!isRecord(v) || !sameKeys(v, MARGINAL_KEYS) || !MARGINAL_KEYS.every((k) => Number.isFinite(v[k]))) {
      throw new Error(`precision record: marginal.${m} is not { ${MARGINAL_KEYS.join(", ")} }`);
    }
  }
  if (!Array.isArray(x.fixed)) throw new Error("precision record: fixed is not a list");
  for (const row of x.fixed as unknown[]) {
    const ok =
      isRecord(row) &&
      sameKeys(row, FIXED_KEYS) &&
      (SESSION_MODES as readonly unknown[]).includes(row.form) &&
      ["theta", "bias", "coverage"].every((k) => Number.isFinite(row[k])) &&
      // Every share is a number; a θ with no finite interval has no mean width.
      (row.meanWidth === null || Number.isFinite(row.meanWidth)) &&
      Number.isFinite(row.openLower) &&
      Number.isFinite(row.openUpper);
    if (!ok) throw new Error(`precision record: a fixed row is not { ${FIXED_KEYS.join(", ")} }`);
  }
  return x as unknown as PrecisionRecord;
}

/** The committed record, checked for shape. */
export function readPrecisionRecord(url: URL = PRECISION_RECORD_URL): PrecisionRecord {
  return parsePrecisionRecord(JSON.parse(readFileSync(url, "utf8")) as unknown);
}

/** Every provenance field of `record` that differs from `current`, as messages. */
export function provenanceMismatches(record: PrecisionProvenance, current: PrecisionProvenance): string[] {
  const out: string[] = [];
  for (const k of PROVENANCE_KEYS) {
    const a = JSON.stringify(record[k]);
    const b = JSON.stringify(current[k]);
    if (a !== b) out.push(`${k}: record ${a}, current ${b}; run ${PRECISION_RECORD_COMMAND}`);
  }
  return out;
}

/** The fixed-θ row of `form` at `theta`; throws when the record has none. */
export function fixedAt(record: PrecisionRecord, form: SessionMode, theta: number): FixedValues {
  const row = record.fixed.find((r) => r.form === form && r.theta === theta);
  if (!row) throw new Error(`precision record: no fixed row for ${form} at θ ${theta}`);
  return row;
}

/** The fixed-θ row of `form` with the lowest coverage (the first in θ order on a tie). */
export function minimumCoverage(record: PrecisionRecord, form: SessionMode): FixedValues {
  const rows = record.fixed.filter((r) => r.form === form);
  const first = rows[0];
  if (!first) throw new Error(`precision record: no fixed rows for ${form}`);
  return rows.reduce((low, r) => (r.coverage < low.coverage ? r : low), first);
}

/**
 * The one formatter of recorded values in docs and tests: `toFixed` of the raw
 * value, with a minus sign (U+2212) for negatives when `sign` is "unicode".
 */
export function formatValue(x: number, decimals: number, sign: "ascii" | "unicode" = "ascii"): string {
  const text = x.toFixed(decimals);
  return sign === "unicode" ? text.replace(/^-/, "−") : text;
}
