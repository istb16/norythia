import { readFileSync } from "node:fs";
import { scodeComponent, thetaComponent } from "../../src/core/composite/components.ts";
import { compositeOf, type WeightedComponent } from "../../src/core/composite/compute.ts";
import type { CompositeModel } from "../../src/core/composite/schemas.ts";
import type { NormReference, Norms } from "../../src/core/data/schemas.ts";
import { correctEstimate, type CorrectedEstimate } from "../../src/core/irt/correction.ts";
import { probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import type { Rng } from "../../src/core/irt/types.ts";
import type { MrotCorrection, MrotItems, MrotModel, MrotScale } from "../../src/core/mental-rotation/schemas.ts";
import { defaultReference, estimateNormed, normedIq, type NormedScore, type ReferenceLocale, type TaskNorms } from "../../src/core/norms/norms.ts";
import { pooledReading } from "../../src/core/symbol-coding/norms.ts";
import type { ScNorms, ScScale } from "../../src/core/symbol-coding/schemas.ts";
import { eapFromTotals, makeTotalsEap, type Quadrature, type TotalsEap } from "../../src/core/symmetry-span/eap.ts";
import { categoryProbs } from "../../src/core/symmetry-span/gpcm.ts";
import type { SspanCorrection, SspanItems, SspanModel, SspanScale } from "../../src/core/symmetry-span/schemas.ts";
import type { VocabCorrection, VocabItems, VocabModel, VocabScale } from "../../src/core/vocabulary/schemas.ts";
import { formLength } from "../../src/core/session/engine.ts";
import { DATA_DIR } from "../correction/generate.ts";
import { drawSession, makeValidator, score, type Validator } from "../correction/validate.ts";

/**
 * How far the simple mode's value (the figural task's short form alone) lies
 * from the normal mode's (the composite of every task the display language
 * shows), by simulation (#18). One person gives the same 24 figural answers to
 * both modes, as the app carries them over. Every value goes through the
 * app's own scoring, norms and composite; only the people are simulated.
 *
 * A person's true positions T_i, one per task, are N(0, 1) with one
 * correlation ρ for every pair. A task's reference sits δ_i ~ N(0, τ²) away
 * from the population, so T_i + δ_i is the true position on its own scale.
 * Scores then arise from the shipped item parameters. The symbol coding task
 * has no response model: its shown position is √r·(T + δ) + √(1 − r)·e with
 * the reliability r, read back from the nearest count of its table.
 */

export const SIMPLE_SEED = 262_026;
export const PEOPLE = 100_000;
/** Half-width in IQ points of a bin of the simple mode's shown value. */
export const BIN_HALF = 2;
export const BIN_CENTERS = [70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130] as const;

const TASKS = ["matrix", "symmetry-span", "mental-rotation", "symbol-coding", "vocabulary"] as const;

export interface Scenario {
  readonly id: string;
  readonly locale: ReferenceLocale;
  /** The true correlation of the tasks; the composite keeps the shipped assumption. */
  readonly rho: number;
  readonly tau: number;
  /** Reliability of the symbol coding count. */
  readonly codingReliability: number;
}

interface Task {
  readonly norms: TaskNorms;
  readonly answer: (theta: number, rng: Rng) => CorrectedEstimate;
}

export interface World {
  readonly val: Validator;
  readonly norms: Norms;
  readonly model: CompositeModel;
  readonly span: Task;
  readonly rotation: Task;
  readonly words: Task;
  readonly coding: ScNorms;
  /** Figural results already simulated; they depend on the locale, τ and the person only. */
  readonly figural: Map<string, CorrectedEstimate>;
}

const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(name, DATA_DIR), "utf8")) as T;

function category(probs: readonly number[], u: number): number {
  let cum = 0;
  for (let c = 0; c < probs.length - 1; c++) {
    cum += probs[c] as number;
    if (u < cum) return c;
  }
  return probs.length - 1;
}

function spanTask(): Task {
  const items = read<SspanItems>("symmetry-span/items.v1.json").setSizes;
  const { quadrature, short } = read<SspanModel>("symmetry-span/model.v1.json");
  const correction = read<SspanCorrection>("symmetry-span/correction.v1.json");
  const engine = makeTotalsEap(items, quadrature);
  const counts = items.map(() => short.occurrencesPerSetSize);
  return {
    norms: read<{ norms: TaskNorms } & SspanScale>("symmetry-span/scale.v1.json").norms,
    answer: (theta, rng) => {
      const totals = items.map((item, j) => {
        const probs = categoryProbs(item.a, item.b, theta);
        let total = 0;
        for (let n = 0; n < (counts[j] as number); n++) total += category(probs, rng());
        return total;
      });
      return correctEstimate(eapFromTotals(engine, totals, counts), correction.forms.short, correction.theta);
    },
  };
}

function rotationTask(): Task {
  const model = read<MrotModel>("mental-rotation/model.v1.json");
  const blocks: readonly string[] = model.short.blocks;
  const items = read<MrotItems>("mental-rotation/items.v1.json").blocks.filter((b) => blocks.includes(b.id));
  const correction = read<MrotCorrection>("mental-rotation/correction.v1.json");
  const quadrature: Quadrature = model.quadrature;
  const engine: TotalsEap = makeTotalsEap(items, quadrature);
  const ones = items.map(() => 1);
  return {
    norms: read<{ norms: TaskNorms } & MrotScale>("mental-rotation/scale.v1.json").norms,
    answer: (theta, rng) => {
      // The figures' own margin, as the correction table mixes it.
      const at = theta + correction.method.figureMargin.sdTheta * normal(rng);
      const totals = items.map((item) => category(categoryProbs(item.a, item.b, at), rng()));
      return correctEstimate(eapFromTotals(engine, totals, ones), correction.forms.short, correction.theta);
    },
  };
}

function wordsTask(): Task {
  const file = read<VocabItems>("vocabulary/items.v1.json");
  const items = read<VocabModel>("vocabulary/model.v1.json").short.indexes.map((i) => file.items[i] as VocabItems["items"][number]);
  const correction = read<VocabCorrection>("vocabulary/correction.v1.json");
  const form = correction.forms.short;
  return {
    norms: read<{ norms: TaskNorms } & VocabScale>("vocabulary/scale.v1.json").norms,
    answer: (theta, rng) => {
      const right = items.filter((i) => rng() < probability(theta, i.a, i.b, file.guessing)).length;
      return correctEstimate(form.scoreEap[right] as number, form, correction.theta);
    },
  };
}

export function makeWorld(): World {
  const norms = read<{ norms: Norms | null }>("scale.v1.json").norms;
  const coding = read<ScScale>("symbol-coding/scale.v1.json").norms;
  if (!norms || !coding) throw new Error("the scales have no norms");
  return {
    val: makeValidator(),
    norms,
    model: read<CompositeModel>("composite/model.v1.json"),
    span: spanTask(),
    rotation: rotationTask(),
    words: wordsTask(),
    coding,
    figural: new Map(),
  };
}

/** The version of every data set the comparison reads; a changed one makes the record out of date. */
export function dataVersions(): Record<string, string> {
  const at = (path: string) => read<{ dataVersion: string }>(`${path}manifest.json`).dataVersion;
  return { matrix: at(""), ...Object.fromEntries([...TASKS.slice(1), "composite"].map((id) => [id, at(`${id}/`)])) };
}

/** Box–Muller from two uniforms. */
function normal(rng: Rng): number {
  const u = 1 - rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** The count whose table position is nearest to `z`; an end of the table beyond its bounds. */
export function countAt(table: ScNorms["table"], z: number): number {
  if (z <= table.zLow) return table.floor;
  if (z >= table.zHigh) return table.ceiling;
  let best = 0;
  table.z.forEach((value, i) => {
    if (Math.abs(value - z) < Math.abs((table.z[best] as number) - z)) best = i;
  });
  return table.floor + 1 + best;
}

/**
 * T_1..T_5 with correlation `rho` for every pair. T_1 is `g[0]` itself, so the
 * figural answers do not change with ρ.
 */
export function positions(g: readonly number[], shared: number, rho: number): number[] {
  const first = g[0] as number;
  return g.map((own, i) => (i === 0 ? first : rho * first + Math.sqrt(rho - rho * rho) * shared + Math.sqrt(1 - rho) * own));
}

export interface Person {
  /** The simple mode's value and interval, as shown. */
  readonly simple: NormedScore;
  /** The normal mode's value and interval, as shown. */
  readonly normal: NormedScore;
  /** The true figural position and the true weighted position over the tasks taken, in population SDs. */
  readonly trueFigural: number;
  readonly trueOverall: number;
  /** Each θ-based task's true and corrected position (for the check against the recorded reliabilities). */
  readonly tasks: Readonly<Record<string, readonly [number, number]>>;
}

type Weights = Record<(typeof TASKS)[number], { readonly standard: number; readonly short?: number }>;

export function simulatePerson(world: World, s: Scenario, r: number): Person {
  const { val, norms, model } = world;
  const rng = rngFor(SIMPLE_SEED, `person:${r}`);
  const g = TASKS.map(() => normal(rng));
  const shared = normal(rng);
  const shifts = TASKS.map(() => s.tau * normal(rng));
  const codingError = normal(rng);
  const at = positions(g, shared, s.rho);
  const own = (i: number) => (at[i] as number) + (shifts[i] as number);
  const answers = (task: string) => rngFor(SIMPLE_SEED, `${task}:${r}`);

  const reference: NormReference = defaultReference(norms, s.locale);
  const theta = reference.overall.mean + reference.overall.sd * own(0);
  const key = `${s.locale}:${s.tau}:${r}`;
  let corrected = world.figural.get(key);
  if (!corrected) {
    const { indices, correct } = drawSession(val, answers("matrix"), theta, formLength(val.inputs, "short"));
    corrected = score(val, "short", theta, indices, correct).corrected;
    world.figural.set(key, corrected);
  }
  const figural = estimateNormed(corrected, reference.overall, norms);

  const weights = model.weights as Weights;
  const weightOf = (id: (typeof TASKS)[number]) => weights[id].short ?? weights[id].standard;
  const parts: WeightedComponent[] = [{ ...thetaComponent(corrected, figural), weight: weightOf("matrix") }];
  const tasks: Record<string, readonly [number, number]> = { matrix: [own(0), figural.z] };
  const used = [0];
  const take = (id: "symmetry-span" | "mental-rotation" | "vocabulary", i: number, task: Task) => {
    const group = task.norms.reference.overall;
    const estimate = task.answer(group.mean + group.sd * own(i), answers(id));
    const z = normedIq(estimate, task.norms);
    parts.push({ ...thetaComponent(estimate, z), weight: weightOf(id) });
    tasks[id] = [own(i), z.z];
    used.push(i);
  };
  take("symmetry-span", 1, world.span);
  take("mental-rotation", 2, world.rotation);
  const shown = Math.sqrt(s.codingReliability) * own(3) + Math.sqrt(1 - s.codingReliability) * codingError;
  parts.push({ ...scodeComponent(pooledReading(world.coding, countAt(world.coding.table, shown))), weight: weightOf("symbol-coding") });
  used.push(3);
  if (s.locale === "en") take("vocabulary", 4, world.words);

  // The population's own weighted position, with the true ρ in its variance.
  const w = used.map((i) => weightOf(TASKS[i] as (typeof TASKS)[number]));
  const total = w.reduce((a, x) => a + x, 0);
  const d = (1 - s.rho) * w.reduce((a, x) => a + x * x, 0) + s.rho * total * total;
  const trueOverall = used.reduce((a, i, k) => a + (w[k] as number) * (at[i] as number), 0) / Math.sqrt(d);
  return { simple: figural.iq, normal: compositeOf(parts, model, norms).iq, trueFigural: at[0] as number, trueOverall, tasks };
}

// ------------------------------------------------------------------ summary

const mean = (xs: readonly number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;
const sd = (xs: readonly number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const share = <T>(xs: readonly T[], test: (x: T) => boolean) => xs.filter(test).length / xs.length;
const rms = (xs: readonly number[]) => Math.sqrt(mean(xs.map((x) => x * x)));

/** The smallest value with at least the share `p` at or below it. */
export function quantile(sorted: readonly number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))] as number;
}

const QUANTILES = { p2_5: 0.025, p10: 0.1, p25: 0.25, p50: 0.5, p75: 0.75, p90: 0.9, p97_5: 0.975 } as const;
type Quantiles = Record<keyof typeof QUANTILES, number>;
function quantiles(xs: readonly number[]): Quantiles {
  const sorted = [...xs].sort((a, b) => a - b);
  return Object.fromEntries(Object.entries(QUANTILES).map(([k, p]) => [k, quantile(sorted, p)])) as Quantiles;
}

export interface Summary {
  readonly scenario: Scenario;
  readonly people: number;
  /** Simple − normal, in points of the shown whole-number values. */
  readonly gap: { mean: number; sd: number; meanAbs: number; within5: number; within10: number; within15: number; within20: number; quantiles: Quantiles };
  readonly correlation: number;
  /** SD of the gap if neither mode had any error: the figural ability against the weighted one. */
  readonly sdOfTrueGap: number;
  /** Root mean square error in points against the true values. */
  readonly error: { simpleToFigural: number; simpleToOverall: number; normalToOverall: number };
  /** Shares of people. An open end counts as reaching without limit. */
  readonly interval: { simpleHoldsNormal: number; simpleHoldsFigural: number; normalHoldsOverall: number; simpleOpen: number; normalOpen: number };
  /** The normal mode's value among people whose simple value is in each bin. */
  readonly bins: readonly ({ center: number; people: number } & Quantiles)[];
}

const round = (x: number) => Math.round(x * 1e4) / 1e4;
const points = (z: number) => 100 + 15 * z;
const lowOf = (s: NormedScore) => (s.lo.bound === "atOrBelow" ? -Infinity : s.lo.value);
const highOf = (s: NormedScore) => (s.hi.bound === "atOrAbove" ? Infinity : s.hi.value);
const holds = (s: NormedScore, x: number) => lowOf(s) <= x && x <= highOf(s);
const open = (s: NormedScore) => lowOf(s) === -Infinity || highOf(s) === Infinity;

export function summarize(scenario: Scenario, people: readonly Person[]): Summary {
  const simple = people.map((p) => p.simple.value.value);
  const normalValues = people.map((p) => p.normal.value.value);
  const gap = simple.map((x, i) => x - (normalValues[i] as number));
  const [ms, mn] = [mean(simple), mean(normalValues)];
  const covariance = mean(simple.map((x, i) => (x - ms) * ((normalValues[i] as number) - mn)));
  const errorOf = (value: (p: Person) => number, truth: (p: Person) => number) => round(rms(people.map((p) => value(p) - points(truth(p)))));
  const simpleOf = (p: Person) => p.simple.value.value;
  return {
    scenario,
    people: people.length,
    gap: {
      mean: round(mean(gap)),
      sd: round(sd(gap)),
      meanAbs: round(mean(gap.map(Math.abs))),
      within5: round(share(gap, (x) => Math.abs(x) <= 5)),
      within10: round(share(gap, (x) => Math.abs(x) <= 10)),
      within15: round(share(gap, (x) => Math.abs(x) <= 15)),
      within20: round(share(gap, (x) => Math.abs(x) <= 20)),
      quantiles: quantiles(gap),
    },
    correlation: round(covariance / (sd(simple) * sd(normalValues))),
    sdOfTrueGap: round(sd(people.map((p) => 15 * (p.trueFigural - p.trueOverall)))),
    error: {
      simpleToFigural: errorOf(simpleOf, (p) => p.trueFigural),
      simpleToOverall: errorOf(simpleOf, (p) => p.trueOverall),
      normalToOverall: errorOf((p) => p.normal.value.value, (p) => p.trueOverall),
    },
    interval: {
      simpleHoldsNormal: round(share(people, (p) => holds(p.simple, p.normal.value.value))),
      simpleHoldsFigural: round(share(people, (p) => holds(p.simple, points(p.trueFigural)))),
      normalHoldsOverall: round(share(people, (p) => holds(p.normal, points(p.trueOverall)))),
      simpleOpen: round(share(people, (p) => open(p.simple))),
      normalOpen: round(share(people, (p) => open(p.normal))),
    },
    bins: BIN_CENTERS.map((center) => {
      const inside = normalValues.filter((_, i) => Math.abs((simple[i] as number) - center) <= BIN_HALF);
      return { center, people: inside.length, ...quantiles(inside) };
    }),
  };
}

/** 1 − E[(estimate − truth)²]/Var(truth), as the recorded reliabilities are defined. */
export function taskReliability(people: readonly Person[], task: string): number {
  const pairs = people.map((p) => p.tasks[task] as readonly [number, number]);
  return round(1 - mean(pairs.map(([t, e]) => (e - t) ** 2)) / sd(pairs.map(([t]) => t)) ** 2);
}

/** The main case first: every shipped assumption, in the Japanese display. */
export function scenarios({ model, coding }: Pick<World, "model" | "coding">): Scenario[] {
  // The lowest age band's reliability, which the composite's weights use as well.
  const codingReliability = Math.min(...coding.ageBands.map((b) => b.reliability.value));
  const main: Scenario = { id: "main", locale: "ja", rho: model.rho, tau: model.tau, codingReliability };
  return [
    main,
    { ...main, id: "rho-0.3", rho: 0.3 },
    { ...main, id: "rho-0.5", rho: 0.5 },
    { ...main, id: "rho-0.6", rho: 0.6 },
    { ...main, id: "rho-0.7", rho: 0.7 },
    { ...main, id: "tau-0", tau: 0 },
    { ...main, id: "coding-overall", codingReliability: coding.reliability.value },
    { ...main, id: "english", locale: "en" },
  ];
}

export function simulate(world: World, scenario: Scenario, people: number): Person[] {
  return Array.from({ length: people }, (_, r) => simulatePerson(world, scenario, r));
}
