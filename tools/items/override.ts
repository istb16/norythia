import { readFileSync } from "node:fs";
import type { DistractorType } from "../../src/core/data/schemas.ts";
import { EXPECTED_N, GROUPS, METHOD_VERSION, RULE, TARGET_CLONES, UNITS, type Group } from "../reestimate/rule.ts";
import { cloneMean, toDifficulty, type CloneMean, type StatsRow } from "./dataset.ts";

/**
 * The re-estimated clone parameters of the five drifting units (#51), written
 * by `npm run gen:reestimate` (tools/reestimate/) and read by `gen:items`. A
 * unit with an overridden clone gets the mean over its three clones with the
 * override in place of that clone's ds-001 values; every other unit keeps
 * `cloneMean`.
 */
export const OVERRIDE_URL = new URL("./reestimated-clones.json", import.meta.url);

/** The quadrature of `public/data/model.v1.json`, which the re-estimate's grid must equal. */
function modelQuadrature(): { min: number; max: number; points: number } {
  const model = JSON.parse(readFileSync(new URL("../../public/data/model.v1.json", import.meta.url), "utf8")) as {
    quadrature: { min: number; max: number; points: number };
  };
  return model.quadrature;
}

/** The datasets the re-estimate reads. */
export const DATASETS: readonly string[] = Object.freeze(["ds-001", "ds-004", "ds-007"]);

/** `x` rounded to `decimals` places (−0 becomes 0). */
export const roundTo = (x: number, decimals: number = RULE.OVERRIDE_DECIMALS): number => {
  const scale = 10 ** decimals;
  return Math.round(x * scale) / scale + 0;
};

export interface OverrideClone {
  itemId: number;
  template: number;
  distractor: DistractorType;
  n: Record<Group, number>;
  /** ds-001 values rounded to `RULE.OVERRIDE_DECIMALS` (provenance only). */
  from: { a: number; b: number };
  a: number;
  b: number;
  se: { lnA: number; b: number };
}

export interface OverrideFile {
  method: {
    version: string;
    datasets: string[];
    c: number;
    aPriorLogSd: number;
    aRange: [number, number];
    bRange: [number, number];
    grid: { min: number; max: number; points: number };
  };
  units: string[];
  clones: OverrideClone[];
}

const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
const unitOf = (r: { template: number; distractor: string }) => `${r.template}-${r.distractor}`;
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function decimalNumber(label: string, x: unknown): number {
  if (typeof x !== "number" || !Number.isFinite(x)) throw new Error(`${label}: ${JSON.stringify(x)} is not a finite number`);
  if (roundTo(x) !== x) throw new Error(`${label}: ${x} has more than ${RULE.OVERRIDE_DECIMALS} decimals`);
  return x;
}

function inside(label: string, x: number, lo: number, hi: number): void {
  if (!(x - lo > RULE.BOUND_MARGIN && hi - x > RULE.BOUND_MARGIN)) {
    throw new Error(`${label}: ${x} is not inside [${lo}, ${hi}] by more than ${RULE.BOUND_MARGIN}`);
  }
}

/**
 * Checks the override file against ds-001, `rule.ts` and the quadrature of
 * model.v1.json: exactly the target
 * clones and units, each clone's template, distractor and `from` equal to
 * ds-001, finite values with `RULE.OVERRIDE_DECIMALS` decimals inside the
 * search ranges, counts equal to `EXPECTED_N` with ds-007 responses, and the
 * method constants of `rule.ts`. Returns the file; throws on the first breach.
 */
export function validateOverride(file: unknown, stats: readonly StatsRow[]): OverrideFile {
  if (!isRecord(file) || !isRecord(file.method) || !Array.isArray(file.units) || !Array.isArray(file.clones)) {
    throw new Error("override: not an object with method, units and clones");
  }
  const m = file.method;
  const method = {
    version: METHOD_VERSION,
    datasets: [...DATASETS],
    c: RULE.GUESSING,
    aPriorLogSd: RULE.A_PRIOR_LOG_SD,
    aRange: [RULE.A_MIN, RULE.A_MAX],
    bRange: [RULE.B_MIN, RULE.B_MAX],
  };
  for (const [key, value] of Object.entries(method)) {
    if (!same(m[key], value)) throw new Error(`override: method.${key} is ${JSON.stringify(m[key])}, expected ${JSON.stringify(value)}`);
  }
  const grid = m.grid;
  if (!isRecord(grid) || !["min", "max", "points"].every((k) => typeof grid[k] === "number")) {
    throw new Error("override: method.grid is not a quadrature");
  }
  const quadrature = modelQuadrature();
  if (!same(grid, quadrature)) throw new Error(`override: method.grid is ${JSON.stringify(grid)}, model.v1.json has ${JSON.stringify(quadrature)}`);
  if (!same(file.units, UNITS)) throw new Error(`override: units ${JSON.stringify(file.units)} are not ${JSON.stringify(UNITS)}`);

  const byId = new Map(stats.map((r) => [r.itemId, r]));
  const clones = file.clones as unknown[];
  const ids = clones.map((c) => (isRecord(c) ? c.itemId : undefined));
  if (!same(ids, TARGET_CLONES)) throw new Error(`override: clones ${JSON.stringify(ids)} are not ${JSON.stringify(TARGET_CLONES)}`);
  for (const c of clones) {
    if (!isRecord(c) || !isRecord(c.from) || !isRecord(c.n) || !isRecord(c.se)) throw new Error("override: a clone is not an object");
    const id = c.itemId as number;
    const row = byId.get(id);
    if (!row) throw new Error(`override: clone ${id} is not in ds-001`);
    if (c.template !== row.template || c.distractor !== row.distractor) {
      throw new Error(`override: clone ${id} is ${c.template}-${c.distractor}, ds-001 has ${unitOf(row)}`);
    }
    if (!UNITS.includes(unitOf(row))) throw new Error(`override: clone ${id} belongs to ${unitOf(row)}, not a listed unit`);
    const from = { a: roundTo(row.alpha), b: roundTo(toDifficulty(row.alpha, row.beta)) };
    if (!same(c.from, from)) throw new Error(`override: clone ${id} from ${JSON.stringify(c.from)} differs from ds-001 ${JSON.stringify(from)}`);
    const a = decimalNumber(`override: clone ${id} a`, c.a);
    const b = decimalNumber(`override: clone ${id} b`, c.b);
    if (!(a > 0)) throw new Error(`override: clone ${id} a ${a} is not positive`);
    inside(`override: clone ${id} a`, a, RULE.A_MIN, RULE.A_MAX);
    inside(`override: clone ${id} b`, b, RULE.B_MIN, RULE.B_MAX);
    decimalNumber(`override: clone ${id} se.lnA`, c.se.lnA);
    decimalNumber(`override: clone ${id} se.b`, c.se.b);
    const n = c.n;
    if (!((n.longform as number) + (n.shortform as number) > 0)) throw new Error(`override: clone ${id} has no ds-007 response`);
    const want = EXPECTED_N[id];
    if (!want || !same(Object.fromEntries(GROUPS.map((g) => [g, n[g]])), want) || Object.keys(n).length !== GROUPS.length) {
      throw new Error(`override: clone ${id} n ${JSON.stringify(n)} is not ${JSON.stringify(want)}`);
    }
  }
  for (const unit of UNITS) {
    if (!clones.some((c) => isRecord(c) && unitOf(c as { template: number; distractor: string }) === unit)) {
      throw new Error(`override: unit ${unit} has no clone`);
    }
  }
  return file as unknown as OverrideFile;
}

/** The committed override file, validated against `stats`. */
export function readOverride(stats: readonly StatsRow[]): OverrideFile {
  return validateOverride(JSON.parse(readFileSync(OVERRIDE_URL, "utf8")) as unknown, stats);
}

const round3 = (x: number) => Math.round(x * 1000) / 1000 + 0;

/**
 * The bank's a and b of one template and distractor type: the unit's three
 * clones in `itemId` order as full-precision (α, β/α), each overridden clone
 * replaced by its (a, b), the three averaged and each mean rounded once to 3
 * decimals. With no override for the unit, exactly `cloneMean`.
 */
export function bankParams(template: number, type: DistractorType, stats: readonly StatsRow[], overrides: readonly OverrideClone[] = []): CloneMean {
  const base = cloneMean(template, type, [...stats]);
  const clones = stats.filter((r) => r.template === template && r.distractor === type).sort((x, y) => x.itemId - y.itemId);
  const own = overrides.filter((o) => clones.some((r) => r.itemId === o.itemId));
  if (own.length === 0) return base;
  // `cloneMean` above has already thrown unless the unit has its three clones with γ = GUESSING.
  const pairs = clones.map((r) => {
    const o = own.find((x) => x.itemId === r.itemId);
    return o ? { a: o.a, b: o.b } : { a: r.alpha, b: toDifficulty(r.alpha, r.beta) };
  });
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  return {
    a: round3(mean(pairs.map((p) => p.a))),
    b: round3(mean(pairs.map((p) => p.b))),
    cloneIds: base.cloneIds,
  };
}
