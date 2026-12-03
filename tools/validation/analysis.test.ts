import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { logLikelihood, posterior } from "../../src/core/irt/eap.ts";
import { probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { cloneMean, GUESSING, readStats } from "../items/dataset.ts";
import { modelGrid } from "../norms/calibration.ts";
import {
  analyse,
  familyAStats,
  familyBStats,
  fitDiagnostic,
  flagFamilyB,
  flagUnits,
  formReliability,
  itemParams,
  LABEL_DRIFT,
  LABEL_UNDECIDED,
  LABEL_UNTESTED,
  labelSmall,
  leaveOneOut,
  marsSum,
  personLik,
  posteriorWeights,
  predict,
  predictTrials,
  ravenAlpha,
  ravenSum,
  reestimateAll,
  reestimateDifficulty,
  reestimateTargets,
  residualStat,
  sameItemSet,
  sampleTotals,
  scoreMatrix,
  SETTINGS,
  singleFormUnits,
  spreadSummary,
  STANDARD_PRIOR,
  toPerson,
  type Analysis,
  type FamilyBStat,
  type ItemParams,
  type Params,
  type Person,
  type PersonTrial,
  type PredictedTrial,
  type Rule,
  type UnitStat,
} from "./analysis.ts";
import { coverage, type MarsTrial, type Participant } from "./dataset.ts";
import { RULE } from "./rule.ts";
import { STIMULUS_VALUES } from "./schema.ts";
import { benjaminiHochberg, pearson } from "./stats.ts";

const GRID5 = [-2, -1, 0, 1, 2];
const P = (a: number, b: number, c = GUESSING): Params => ({ a, b, c });

function trial(itemId: number, clone: Params, x: 0 | 1, extra: Partial<PersonTrial> = {}): PersonTrial {
  return { itemId, template: itemId, distractor: "pd", x, clone, mean: clone, ...extra };
}

function person(subject: string, trials: PersonTrial[], extra: Partial<Person> = {}): Person {
  return { subject, sample: "shortform", form: "1", trials, raven: {}, ...extra };
}

/** Hand computation: weights ∝ Π P^x (1 − P)^(1−x) · exp(−((θ − m)/s)²/2), then Σ w·P. */
function handPredict(grid: number[], others: PersonTrial[], target: Params, prior = STANDARD_PRIOR): number {
  const raw = grid.map((theta) => {
    let lik = 1;
    for (const t of others) {
      const p = probability(theta, t.clone.a, t.clone.b, t.clone.c);
      lik *= t.x === 1 ? p : 1 - p;
    }
    return lik * Math.exp(-0.5 * ((theta - prior.mean) / prior.sd) ** 2);
  });
  const total = raw.reduce((s, w) => s + w, 0);
  return raw.reduce((s, w, k) => s + (w / total) * probability(grid[k] as number, target.a, target.b, target.c), 0);
}

function normal(rng: () => number): number {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** Persons with θ ~ N(0, 1) answering every item; responses drawn from `truth`, scored with `assumed`. */
function simulate(
  seed: string,
  count: number,
  items: { itemId: number; assumed: Params; truth: Params; mean?: Params; template?: number }[],
): Person[] {
  const rng = rngFor(492026, seed);
  return Array.from({ length: count }, (_, i) => {
    const theta = normal(rng);
    return person(
      `s${i}`,
      items.map((it) => {
        const x = rng() < probability(theta, it.truth.a, it.truth.b, it.truth.c) ? 1 : 0;
        return trial(it.itemId, it.assumed, x, { mean: it.mean ?? it.assumed, template: it.template ?? it.itemId });
      }),
    );
  });
}

describe("prediction", () => {
  const items = [trial(1, P(1.2, -0.5), 1), trial(2, P(1.5, 0.3), 0), trial(3, P(0.9, 1), 1)];
  const one = person("a", items);

  it("one person, three items, a 5-point grid: p equals the hand sum", () => {
    const predicted = predictTrials(GRID5, [one], STANDARD_PRIOR);
    items.forEach((t, j) => {
      const others = items.filter((_, i) => i !== j);
      expect(predicted[j]?.p).toBeCloseTo(handPredict(GRID5, others, t.clone), 12);
    });
  });

  it("flipping the answer to item j leaves its prediction unchanged", () => {
    const base = predictTrials(GRID5, [one], STANDARD_PRIOR);
    items.forEach((_, j) => {
      const flipped = person("a", items.map((u, i) => (i === j ? { ...u, x: (1 - u.x) as 0 | 1 } : u)));
      const out = predictTrials(GRID5, [flipped], STANDARD_PRIOR)[j];
      expect(out?.p).toBe(base[j]?.p);
      // Bit-for-bit, so that ties in the leave-one-out EAP are never ordered by the answer itself.
      expect(out?.eapLoo).toBe(base[j]?.eapLoo);
    });
  });

  it("with μ̂ = 0 and σ̂ = 1 the weights equal `posterior` on the other items; a higher prior mean raises them", () => {
    const grid = modelGrid();
    const lik = personLik(grid, one);
    const others = items.slice(1).map((t) => ({ itemId: String(t.itemId), ...t.clone, correct: t.x === 1 }));
    const w = posteriorWeights(grid, leaveOneOut(lik, 0), 0, 1);
    const reference = posterior(grid, others);
    w.forEach((x, k) => expect(x).toBeCloseTo(reference[k] as number, 12));
    expect(logLikelihood(grid, others).length).toBe(grid.length);
    const shifted = posteriorWeights(grid, leaveOneOut(lik, 0), 1, 1);
    const eap = (ws: number[]) => ws.reduce((s, x, k) => s + x * (grid[k] as number), 0);
    expect(eap(shifted)).toBeGreaterThan(eap(w));
    expect(predict(grid, shifted, items[0]!.clone)).toBeGreaterThan(predict(grid, w, items[0]!.clone));
    // A wider prior with the same mean leaves the prediction closer to the likelihood alone.
    const flat = predictTrials(GRID5, [one], { mean: 0, sd: 100 })[0]!.p;
    expect(flat).toBeCloseTo(handPredict(GRID5, items.slice(1), items[0]!.clone, { mean: 0, sd: 100 }), 12);
  });

  it("z equals the hand value on a two-person case", () => {
    const rows = [
      { x: 1, p: 0.6 },
      { x: 0, p: 0.7 },
    ];
    const s = residualStat("u", rows);
    expect(s.n).toBe(2);
    expect(s.O).toBe(0.5);
    expect(s.E).toBeCloseTo(0.65, 12);
    expect(s.D).toBeCloseTo(-0.15, 12);
    // Σ(x − p) = −0.3; Σp(1 − p) = 0.24 + 0.21 = 0.45.
    expect(s.z).toBeCloseTo(-0.3 / Math.sqrt(0.45), 12);
    expect(s.se).toBeCloseTo(Math.sqrt(0.45) / 2, 12);
    expect(s.p).toBeCloseTo(2 * (1 - 0.6726), 3);

    const two = [person("a", items), person("b", [trial(1, P(1.2, -0.5), 0), trial(2, P(1.5, 0.3), 1)])];
    const predicted = predictTrials(GRID5, two, STANDARD_PRIOR).filter((t) => t.itemId === 1);
    const unit = familyAStats(predicted)[0]!;
    const sumR = predicted.reduce((s2, t) => s2 + t.x - t.p, 0);
    const sumV = predicted.reduce((s2, t) => s2 + t.p * (1 - t.p), 0);
    expect(unit.n).toBe(2);
    expect(unit.z).toBeCloseTo(sumR / Math.sqrt(sumV), 12);
  });
});

describe("missing trials", () => {
  const params: ItemParams = {
    clone: (id) => P(1 + id / 10, id / 4 - 0.5),
    mean: (template) => P(1.3, template / 5),
  };
  const mars = (trialNo: number, itemId: number, accuracy: string): MarsTrial => ({
    trial: trialNo,
    form: "1",
    itemId,
    template: itemId,
    distractor: "pd",
    accuracy,
    rt: accuracy === "" ? "" : "5.0",
    allLoaded: "1",
  });
  const participant = (accuracies: string[], raven: string[] = []): Participant => ({
    subject: "p",
    sample: "shortform",
    reject: {} as Participant["reject"],
    age: null,
    education: null,
    mars: accuracies.map((a, i) => mars(i + 1, i + 1, a)),
    rpm: raven.map((a, i) => ({ trial: i + 1, stimulus: STIMULUS_VALUES[i] as string, accuracy: a })),
  });

  it("an empty accuracy on another item enters the likelihood as incorrect", () => {
    const withEmpty = toPerson(participant(["1.0", "", "0.0"]), params);
    const withWrong = toPerson(participant(["1.0", "0.0", "0.0"]), params);
    expect(withEmpty.trials[1]?.x).toBe(0);
    const a = predictTrials(GRID5, [withEmpty], STANDARD_PRIOR);
    const b = predictTrials(GRID5, [withWrong], STANDARD_PRIOR);
    expect(a[0]?.p).toBe(b[0]?.p);
    expect(a[0]?.p).toBeCloseTo(
      handPredict(GRID5, [withWrong.trials[1]!, withWrong.trials[2]!], withWrong.trials[0]!.clone),
      12,
    );
  });

  it("an empty accuracy on item j gives x = 0 with p unchanged, and the trial counts in O and n", () => {
    const empty = predictTrials(GRID5, [toPerson(participant(["1.0", "", "0.0"]), params)], STANDARD_PRIOR);
    const right = predictTrials(GRID5, [toPerson(participant(["1.0", "1.0", "0.0"]), params)], STANDARD_PRIOR);
    expect(empty[1]?.x).toBe(0);
    expect(empty[1]?.p).toBe(right[1]?.p);
    const unit = familyAStats(empty).find((u) => u.id === "2")!;
    expect(unit.n).toBe(1);
    expect(unit.O).toBe(0);
  });

  it("an empty accuracy contributes 0 to both sum scores", () => {
    const p = toPerson(participant(["1.0", "", "1.0"], ["1.0", "", "0.0", "1.0", "1.0", "1.0", "1.0", "1.0", "1.0"]), params);
    expect(marsSum(p)).toBe(2);
    expect(ravenSum(p)).toBe(7);
  });
});

describe("flag function with fixed (D, p, n)", () => {
  const unit = (id: string, D: number, p: number, n = 100, se = 0.05): UnitStat => ({ id, n, O: 0.5 + D, E: 0.5, D, z: 0, p, se });
  const flags = (units: UnitStat[], rule: Rule = RULE) =>
    flagUnits(units, rule)
      .units.filter((u) => u.flagged)
      .map((u) => u.id)
      .sort();

  it("a large D with a p that is not rejected is not flagged", () => {
    const r = flagUnits([unit("a", 0.3, 0.5)]);
    expect(r.units[0]).toMatchObject({ rejected: false, flagged: false });
  });

  it("a small D with a rejected p is not flagged", () => {
    const r = flagUnits([unit("a", 0.05, 1e-6)]);
    expect(r.units[0]).toMatchObject({ rejected: true, flagged: false });
  });

  it("with a rejected p, |D| = 0.1 exactly is flagged and 0.0999 is not", () => {
    expect(flags([unit("a", 0.1, 1e-6), unit("b", -0.1, 1e-6), unit("c", 0.0999, 1e-6)])).toEqual(["a", "b"]);
    const r = flagUnits([unit("b", -0.1, 1e-6)]).units[0]!;
    expect(r.label).toBe(LABEL_DRIFT);
    expect(r.direction).toBe("harder");
  });

  it("n = 29 is not tested and not counted in m; n = 30 is tested", () => {
    const r = flagUnits([unit("a", 0.2, 1e-6, 29), unit("b", 0.2, 1e-6, 30)]);
    expect(r.m).toBe(1);
    expect(r.units.map((u) => [u.id, u.tested, u.label])).toEqual([
      ["a", false, LABEL_UNTESTED],
      ["b", true, LABEL_DRIFT],
    ]);
    // An untested p never enters BH: with it, m would be 2 and 0.06 > 1·0.1/2.
    const s = flagUnits([unit("x", 0.2, 0.001, 29), unit("y", 0.2, 0.06, 30)]);
    expect(s.units[1]?.rejected).toBe(true);
  });

  it("the three-way label at the interval boundary", () => {
    // With CI_Z = 1, D = 0.05 and SE = 0.05 give an upper end of exactly 0.1, which is not inside.
    const rule = { ...RULE, CI_Z: 1 };
    const [edge, inside, drift] = flagUnits([unit("a", 0.05, 0.5, 100, 0.05), unit("b", 0.05, 0.5, 100, 0.0499), unit("c", 0.2, 1e-9)], rule).units;
    expect(edge?.ciHi).toBe(0.1);
    expect(edge?.label).toBe(LABEL_UNDECIDED);
    expect(inside?.label).toBe(labelSmall());
    expect(labelSmall()).toBe("0.10 未満と確かめられた");
    expect(drift?.label).toBe(LABEL_DRIFT);
  });

  describe("rule injection", () => {
    // Under RULE (m = 4, q = 0.1): sorted p 0.0005, 0.001, 0.04, 0.6 against 0.025, 0.05, 0.075, 0.1 → k = 3.
    const fixture = [unit("u1", 0.15, 0.001), unit("u2", 0.12, 0.04), unit("u3", 0.08, 0.0005), unit("u4", 0.2, 0.03, 25), unit("u5", 0.11, 0.6)];

    it("gives the exact flag set under RULE", () => {
      expect(flags(fixture)).toEqual(["u1", "u2"]);
    });

    it("gives a different exact set when each constant is varied alone", () => {
      expect(flags(fixture, { ...RULE, EFFECT_MIN: 0.05 })).toEqual(["u1", "u2", "u3"]);
      // q = 0.05: 0.04 > 3·0.05/4, so k = 2.
      expect(flags(fixture, { ...RULE, FDR_Q: 0.05 })).toEqual(["u1"]);
      // n = 25 is tested: m = 5 and k = 4.
      expect(flags(fixture, { ...RULE, MIN_RESPONSES: 20 })).toEqual(["u1", "u2", "u4"]);
    });

    it("analysis.ts and cli.ts declare no cut-off and import RULE from ./rule.ts", () => {
      for (const name of ["analysis.ts", "cli.ts"]) {
        const source = readFileSync(new URL(name, import.meta.url), "utf8");
        // Line comments only where `//` starts a token, so that a URL in a string is not cut.
        const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
        expect(code, name).not.toMatch(/(?<![\d.])(?:0?\.10?|1e-1|30|1\.96)(?![\d.])/);
        // Every value of RULE, written in any common form.
        for (const [key, value] of Object.entries(RULE)) {
          const forms = new Set([String(value), value.toFixed(1), value.toFixed(2), String(value).replace(/^0(?=\.)/, "")]);
          for (const form of forms) {
            const escaped = form.replace(/\./g, "\\.");
            expect(code, `${name}: ${key} as ${form}`).not.toMatch(new RegExp(`(?<![\\d.])${escaped}(?![\\d.])`));
          }
        }
        expect(code, name).toMatch(/import \{[^}]*\bRULE\b[^}]*\} from "\.\/rule\.ts"/);
      }
    });
  });
});

describe("Family B", () => {
  const predicted = (itemId: number, template: number, x: 0 | 1, p: number, pMean = p, distractor: "md" | "pd" = "pd"): PredictedTrial => ({
    subject: "s",
    sample: "shortform",
    form: "1",
    itemId,
    template,
    distractor,
    x,
    p,
    pMean,
    eapLoo: 0,
    alpha: 1,
  });

  it("orders units by template, then md before pd, with the `${template}-md` key", () => {
    const rows = [
      predicted(1, 7, 1, 0.6, 0.6, "pd"),
      predicted(2, 7, 0, 0.5, 0.5, "md"),
      predicted(3, 3, 1, 0.5, 0.5, "pd"),
      predicted(4, 10, 1, 0.5, 0.5, "md"),
    ];
    expect(familyBStats(rows).map((u) => u.id)).toEqual(["3-pd", "7-md", "7-pd", "10-md"]);
  });

  it("the approximation label includes |A_B| = EFFECT_MIN exactly and excludes a value just below", () => {
    const unit = (id: string, A: number): FamilyBStat => ({ id, n: 100, O: 0.5, E: 0.5, D: 0, z: 0, p: 0.9, se: 0.05, EMean: 0.5 - A, A, DMean: A });
    const out = flagFamilyB([unit("a", RULE.EFFECT_MIN), unit("b", -RULE.EFFECT_MIN), unit("c", RULE.EFFECT_MIN - 0.0001)]).units;
    expect(out.map((u) => u.approximation)).toEqual([true, true, false]);
  });

  it("pools two clones at different n: n and z equal the hand values", () => {
    const rows = [
      predicted(1, 7, 1, 0.6),
      predicted(1, 7, 0, 0.5),
      predicted(1, 7, 1, 0.8),
      predicted(2, 7, 0, 0.4),
      predicted(2, 7, 1, 0.3),
    ];
    const [b] = familyBStats(rows);
    // Σ(x − p) = 0.4 − 0.5 + 0.2 − 0.4 + 0.7 = 0.4; Σp(1 − p) = 0.24 + 0.25 + 0.16 + 0.24 + 0.21 = 1.1.
    expect(b?.id).toBe("7-pd");
    expect(b?.n).toBe(5);
    expect(b?.z).toBeCloseTo(0.4 / Math.sqrt(1.1), 12);
    expect(familyAStats(rows).map((u) => [u.id, u.n])).toEqual([
      ["1", 3],
      ["2", 2],
    ]);
  });

  it("a unit whose clones have 20 and 15 trials is tested (35 ≥ MIN_RESPONSES)", () => {
    const rows = [
      ...Array.from({ length: 20 }, () => predicted(1, 7, 1, 0.6)),
      ...Array.from({ length: 15 }, () => predicted(2, 7, 0, 0.5)),
    ];
    expect(flagFamilyB(familyBStats(rows)).units[0]?.tested).toBe(true);
    expect(flagUnits(familyAStats(rows)).units.map((u) => u.tested)).toEqual([false, false]);
  });

  it("is corrected on its own: adding Family A's p-values to the same BH call gives a different set", () => {
    const b: FamilyBStat[] = [{ id: "7-pd", n: 300, O: 0.7, E: 0.55, D: 0.15, z: 0, p: 0.06, se: 0.03, EMean: 0.55, A: 0, DMean: 0.15 }];
    const aPs = Array.from({ length: 9 }, () => 0.9);
    expect(benjaminiHochberg([0.06, ...aPs], RULE.FDR_Q).rejected[0]).toBe(false);
    const result = flagFamilyB(b);
    expect(result.m).toBe(1);
    expect(result.units[0]).toMatchObject({ rejected: true, flagged: true });
  });

  it("flags on clone-level predictions; the clone mean enters only A_B", () => {
    const rows = Array.from({ length: 100 }, (_, i) => predicted(1, 7, i < 60 ? 1 : 0, 0.6, 0.3));
    const u = flagFamilyB(familyBStats(rows)).units[0]!;
    expect(u.E).toBeCloseTo(0.6, 12);
    expect(u.D).toBeCloseTo(0, 12);
    expect(u.flagged).toBe(false);
    expect(u.EMean).toBeCloseTo(0.3, 12);
    expect(u.A).toBeCloseTo(0.3, 12);
    expect(u.DMean).toBeCloseTo(0.3, 12);
    expect(u.approximation).toBe(true);
  });

  it("A_B uses the ds-001 clone mean (the bank up to dataVersion 2026.12.01-3) for the target item with clone-level ability", () => {
    const params = itemParams();
    const stats = readStats();
    const target = stats.find((r) => r.template === 35 && r.distractor === "pd")!;
    const m = cloneMean(35, "pd", stats);
    expect(params.mean(35, "pd")).toEqual({ a: m.a, b: m.b, c: GUESSING });
    const others = stats.filter((r) => r.template !== 35).slice(0, 3);
    const trials = [target, ...others].map((r, i) =>
      trial(r.itemId, params.clone(r.itemId), (i % 2) as 0 | 1, { template: r.template, distractor: r.distractor, mean: params.mean(r.template, r.distractor) }),
    );
    const grid = modelGrid();
    const p = person("a", trials);
    const w = posteriorWeights(grid, leaveOneOut(personLik(grid, p), 0), 0, 1);
    const out = predictTrials(grid, [p], STANDARD_PRIOR)[0]!;
    expect(out.pMean).toBeCloseTo(predict(grid, w, params.mean(35, "pd")), 12);
    expect(out.p).toBeCloseTo(predict(grid, w, params.clone(target.itemId)), 12);
  });

  it("when ds-001 holds exactly and the clones differ from their mean, the unit is not flagged and A_B is non-zero", () => {
    const mean = P(1.4, 0.2);
    const clones = [P(1.4, -1), P(1.4, 0.2), P(1.4, 1.4)];
    const fillers = [P(1.3, -0.5), P(1.5, 0), P(1.2, 0.5), P(1.4, 1)];
    const persons = clones.flatMap((c, i) =>
      simulate(`clone${i}`, 1000, [
        { itemId: 100 + i, assumed: c, truth: c, mean, template: 7 },
        ...fillers.map((f, j) => ({ itemId: 200 + j, assumed: f, truth: f })),
      ]),
    );
    const trials = predictTrials(modelGrid(), persons, STANDARD_PRIOR).filter((t) => t.template === 7);
    const u = flagFamilyB(familyBStats(trials)).units[0]!;
    expect(u.n).toBe(3000);
    expect(u.flagged).toBe(false);
    expect(Math.abs(u.D)).toBeLessThan(RULE.EFFECT_MIN / 2);
    expect(Math.abs(u.A)).toBeGreaterThan(0.005);
  });
});

describe("difficulty re-estimate", () => {
  const grid = modelGrid();
  const others = [P(1.5, -0.8), P(1.3, 0.4), P(1.6, 1.1)];
  function estimate(seed: string, shift: number) {
    const target = P(1.5, 0.3);
    const persons = simulate(seed, 20_000, [
      { itemId: 1, assumed: target, truth: { ...target, b: target.b + shift } },
      ...others.map((p, j) => ({ itemId: 10 + j, assumed: p, truth: p })),
    ]);
    const t = reestimateTargets(grid, persons, () => STANDARD_PRIOR, (id) => id === "1").get("1")!;
    return reestimateDifficulty(grid, "1", t);
  }

  it("recovers a known shift (20,000 simulated persons)", () => {
    const r = estimate("shift", 0.5);
    expect(Math.abs(r.bHat - 0.8)).toBeLessThanOrEqual(0.05);
    expect(r.delta).toBeCloseTo(r.bHat - 0.3, 12);
    expect(r.atBound).toBe(false);
    expect(r.se).toBeGreaterThan(0);
  });

  it("finds no shift when there is none", () => {
    expect(Math.abs(estimate("none", 0).delta)).toBeLessThanOrEqual(0.05);
  });

  it("an item everyone answers correctly is marked at the bound and has no SE", () => {
    const persons = Array.from({ length: 50 }, (_, i) => person(`p${i}`, [trial(1, P(1.5, 0), 1), trial(2, P(1.5, 0), (i % 2) as 0 | 1)]));
    const t = reestimateTargets(grid, persons, () => STANDARD_PRIOR).get("1")!;
    const r = reestimateDifficulty(grid, "1", t);
    expect(r.atBound).toBe(true);
    expect(r.se).toBeNull();
    expect(r.bHat - SETTINGS.B_MIN).toBeLessThan(SETTINGS.BOUND_MARGIN);
  });

  it("an item everyone answers incorrectly is marked at the other bound and has no SE", () => {
    const persons = Array.from({ length: 50 }, (_, i) => person(`p${i}`, [trial(1, P(1.5, 0), 0), trial(2, P(1.5, 0), (i % 2) as 0 | 1)]));
    const r = reestimateDifficulty(grid, "1", reestimateTargets(grid, persons, () => STANDARD_PRIOR).get("1")!);
    expect(r.atBound).toBe(true);
    expect(r.se).toBeNull();
    expect(SETTINGS.B_MAX - r.bHat).toBeLessThan(SETTINGS.BOUND_MARGIN);
  });

  it("an interior estimate without negative curvature gets no SE but is not at a bound", () => {
    const persons = simulate("flat", 2000, [
      { itemId: 1, assumed: P(1.5, 0.3), truth: P(1.5, 0.3) },
      ...others.map((p, j) => ({ itemId: 10 + j, assumed: p, truth: p })),
    ]);
    const t = reestimateTargets(grid, persons, () => STANDARD_PRIOR, (id) => id === "1").get("1")!;
    // A zero step makes the second difference 0/0, which is not negative.
    const r = reestimateDifficulty(grid, "1", t, { ...SETTINGS, DERIV_STEP: 0 });
    expect(r.atBound).toBe(false);
    expect(r.se).toBeNull();
  });

  it("reestimateAll leaves an at-bound item out of r, RMSD and the mean but keeps its row", () => {
    const persons = Array.from({ length: 300 }, (_, i) =>
      person(`p${i}`, [trial(1, P(1.5, 0), 1), trial(2, P(1.4, -0.5), (i % 2) as 0 | 1), trial(3, P(1.3, 0.6), (i % 3 === 0 ? 1 : 0) as 0 | 1)]),
    );
    const s = reestimateAll(grid, reestimateTargets(grid, persons, () => STANDARD_PRIOR));
    expect(s.rows.map((r) => [r.id, r.atBound])).toEqual([
      ["1", true],
      ["2", false],
      ["3", false],
    ]);
    expect([s.used, s.atBound]).toEqual([2, 1]);
    const used = s.rows.filter((r) => !r.atBound);
    expect(s.meanDelta).toBeCloseTo((used[0]!.delta + used[1]!.delta) / 2, 12);
    expect(s.rmsd).toBeCloseTo(Math.sqrt((used[0]!.delta ** 2 + used[1]!.delta ** 2) / 2), 12);
    expect(s.r).toBeCloseTo(
      pearson(
        used.map((r) => r.bHat),
        used.map((r) => r.b),
      ),
      12,
    );
  });
});

describe("fit diagnostic", () => {
  const grid = modelGrid();
  const fillers = [P(1.4, -1), P(1.4, -0.3), P(1.4, 0.3), P(1.4, 1)];
  function gap(seed: string, truth: Params, assumed = P(1.4, 0)) {
    const persons = simulate(seed, 6000, [{ itemId: 1, assumed, truth }, ...fillers.map((f, j) => ({ itemId: 10 + j, assumed: f, truth: f }))]);
    return fitDiagnostic(predictTrials(grid, persons, STANDARD_PRIOR)).units.find((u) => u.id === "1")!;
  }

  it("an overstated discrimination gives a negative top-minus-bottom gap", () => {
    const u = gap("a-inflation", P(0.6, 0));
    expect(u.gap).toBeLessThan(0);
    expect(u.residuals[0]).toBeGreaterThan(0);
  });

  it("a difficulty-only shift also gives a negative gap, so the sign does not identify the parameter", () => {
    // A hard item made harder (b from 2 to 3), as in the notes. For an easy item the sign can flip.
    expect(gap("b-shift", P(1.4, 3), P(1.4, 2)).gap).toBeLessThan(0);
  });

  it("an easy item made harder (b from −2 to −1) gives a positive gap, as the notes say", () => {
    expect(gap("b-easy", P(1.4, -1), P(1.4, -2)).gap).toBeGreaterThan(0);
  });

  it("with correct parameters the tertile residuals are near zero", () => {
    const u = gap("none", P(1.4, 0));
    for (const r of u.residuals) expect(Math.abs(r)).toBeLessThan(0.04);
  });
});

describe("reliability", () => {
  it("sameItemSet is false when clones differ within a form, and the template-level path runs", () => {
    const a = person("a", [trial(1, P(1, 0), 1, { template: 5 }), trial(2, P(1, 0), 0, { template: 6 })]);
    const b = person("b", [trial(3, P(1, 0), 0, { template: 5 }), trial(2, P(1, 0), 1, { template: 6 })]);
    expect(sameItemSet([a, b])).toBe(false);
    const m = scoreMatrix([a, b]);
    expect(m.path).toBe("template");
    expect(m.columns).toEqual(["5", "6"]);
    expect(m.scores).toEqual([
      [1, 0],
      [0, 1],
    ]);
    expect(sameItemSet([a, a])).toBe(true);
    expect(scoreMatrix([a, a]).path).toBe("item");
  });
});

describe("data-integrity guards", () => {
  const mars = (trialNo: number, itemId: number, form = "1", template = itemId): MarsTrial => ({
    trial: trialNo,
    form,
    itemId,
    template,
    distractor: "pd",
    accuracy: "1.0",
    rt: "5.0",
    allLoaded: "1",
  });
  const participant = (over: Partial<Participant>): Participant => ({
    subject: "p",
    sample: "shortform",
    reject: {} as Participant["reject"],
    age: null,
    education: null,
    mars: [mars(1, 1)],
    rpm: [],
    ...over,
  });
  const params: ItemParams = { clone: (id) => P(1, id / 10), mean: () => P(1, 0) };

  it("toPerson rejects a person with two forms or a Raven stimulus twice", () => {
    expect(() => toPerson(participant({ mars: [mars(1, 1, "1"), mars(2, 2, "2")] }), params)).toThrow(/not exactly one form/);
    const stimulus = STIMULUS_VALUES[0] as string;
    const twice = [
      { trial: 1, stimulus, accuracy: "1.0" },
      { trial: 2, stimulus, accuracy: "0.0" },
    ];
    expect(() => toPerson(participant({ rpm: twice }), params)).toThrow(/Raven stimulus .* twice/);
  });

  it("scoreMatrix rejects a person lacking a column and a column that appears twice", () => {
    const full = person("a", [trial(1, P(1, 0), 1, { template: 5 }), trial(2, P(1, 0), 0, { template: 6 })]);
    const lacking = person("b", [trial(3, P(1, 0), 1, { template: 5 })]);
    expect(() => scoreMatrix([full, lacking])).toThrow(/b: missing columns/);
    const doubled = person("c", [trial(1, P(1, 0), 1, { template: 5 }), trial(2, P(1, 0), 0, { template: 5 })]);
    expect(() => scoreMatrix([doubled, lacking])).toThrow(/c: column 5 twice/);
  });

  it("ravenAlpha rejects a person with a missing stimulus, and a person is not scored 0 for it", () => {
    expect(() => ravenAlpha([person("a", [], { raven: {} })])).toThrow(/Raven stimulus .* missing/);
  });

  it("formReliability, residualStat, leaveOneOut and itemParams reject empty or unknown input", () => {
    expect(() => formReliability(GRID5, "x", [], STANDARD_PRIOR, 5)).toThrow(/x: no persons/);
    expect(() => residualStat("u", [])).toThrow(/unit u: no trials/);
    const p = person("a", [trial(1, P(1, 0), 1)]);
    expect(() => leaveOneOut(personLik(GRID5, p), 5)).toThrow(/no trial 5/);
    expect(() => itemParams([]).clone(1)).toThrow(/item 1 not in ds-001/);
  });
});

describe("on ds-007", () => {
  let a: Analysis;
  beforeAll(() => {
    a = analyse({ bootstrapReps: 20 });
  });

  it("units equal Unit 1's coverage", () => {
    const cov = coverage();
    expect(a.familyA.units.map((u) => [u.id, u.n])).toEqual(cov.familyA.map((u) => [u.id, u.n]));
    expect(a.familyB.units.map((u) => [u.id, u.n])).toEqual(cov.familyB.map((u) => [u.id, u.n]));
    expect([a.familyA.m, a.familyB.m]).toEqual([60, 28]);
  });

  it("pinned μ̂ and σ̂ per sample", () => {
    expect(a.priors.shortform.mean).toBeCloseTo(0.1527, 3);
    expect(a.priors.shortform.sd).toBeCloseTo(0.7846, 3);
    expect(a.priors.longform.mean).toBeCloseTo(0.3071, 3);
    expect(a.priors.longform.sd).toBeCloseTo(0.9865, 3);
  });

  it("pinned flagged units of both families", () => {
    const flagged = (units: { id: string; flagged: boolean }[]) => units.filter((u) => u.flagged).map((u) => u.id).sort();
    expect([a.familyA.k, a.familyB.k]).toEqual([23, 11]);
    expect(flagged(a.familyA.units)).toEqual(
      ["131", "148", "154", "156", "180", "192", "197", "238", "244", "254", "286", "294", "304", "341", "348", "358"].sort(),
    );
    expect(flagged(a.familyB.units)).toEqual(["36-pd", "42-pd", "46-pd", "54-pd", "73-pd"]);
    // The units #51 re-estimated are exactly the flagged family-B units.
    const override = JSON.parse(readFileSync(new URL("../items/reestimated-clones.json", import.meta.url), "utf8")) as { units: string[] };
    expect([...override.units].sort()).toEqual(flagged(a.familyB.units));
    expect(a.familyB.units.filter((u) => u.approximation).map((u) => u.id)).toEqual(["52-pd", "54-pd", "59-pd"]);
  });

  it("pinned correlations with the Raven sum and Raven's α per sample", () => {
    const v = Object.fromEntries(a.validity.map((x) => [x.name, x]));
    expect(v.shortform?.rEap.estimate).toBeCloseTo(0.4742, 3);
    expect(v.shortform?.rSum.estimate).toBeCloseTo(0.4704, 3);
    expect(v.longform?.rEap.estimate).toBeCloseTo(0.5975, 3);
    expect(v.longform?.rSum.estimate).toBeCloseTo(0.5978, 3);
    // Fisher-z interval ends (analytic, independent of the bootstrap) and the analysed persons.
    expect(v.shortform?.rSum.lo).toBeCloseTo(0.3773, 3);
    expect(v.shortform?.rSum.hi).toBeCloseTo(0.5541, 3);
    expect(v.longform?.rSum.lo).toBeCloseTo(0.5197, 3);
    expect(v.longform?.rSum.hi).toBeCloseTo(0.6659, 3);
    expect([v.shortform?.persons, v.longform?.persons]).toEqual([300, 300]);
    expect(v.shortform?.ravenAlpha).toBeCloseTo(0.6308, 3);
    expect(v.longform?.ravenAlpha).toBeCloseTo(0.655, 3);
  });

  it("pinned α and empirical reliability per form", () => {
    const expected: [string, number, number][] = [
      ["shortform/1", 0.6076, 0.5973],
      ["shortform/2", 0.6896, 0.6431],
      ["shortform/3", 0.7031, 0.659],
      ["longform/1", 0.8202, 0.802],
      ["longform/2", 0.8524, 0.8267],
    ];
    expect(a.reliability.map((r) => r.name)).toEqual(expected.map(([n]) => n));
    expect(a.reliability.every((r) => r.path === "item")).toBe(true);
    for (const [name, alpha, empirical] of expected) {
      const r = a.reliability.find((x) => x.name === name)!;
      expect(r.alpha.estimate, name).toBeCloseTo(alpha, 3);
      expect(r.empirical.estimate, name).toBeCloseTo(empirical, 3);
    }
  });

  it("pinned disattenuated correlations: per form only, with EAP reliability for the EAP and α for the sum", () => {
    const expected: [string, number, number][] = [
      ["shortform/1", 0.8887, 0.8582],
      ["shortform/2", 0.6583, 0.6512],
      ["shortform/3", 0.7525, 0.7173],
      ["longform/1", 0.7449, 0.7244],
      ["longform/2", 0.8864, 0.8851],
    ];
    for (const [name, eap, sum] of expected) {
      const v = a.validity.find((x) => x.name === name)!;
      expect(v.disattenuatedEap, name).toBeCloseTo(eap, 3);
      expect(v.disattenuatedSum, name).toBeCloseTo(sum, 3);
    }
    for (const name of ["shortform", "longform"]) {
      const v = a.validity.find((x) => x.name === name)!;
      expect([v.disattenuatedEap, v.disattenuatedSum], name).toEqual([null, null]);
    }
  });

  it("pinned empirical reliability under N(0, 1), the pooled tertile residuals and the gap–α correlation", () => {
    const expected: [string, number][] = [
      ["shortform/1", 0.6282],
      ["shortform/2", 0.6717],
      ["shortform/3", 0.6851],
      ["longform/1", 0.7987],
      ["longform/2", 0.8232],
    ];
    for (const [name, standard] of expected) expect(a.reliability.find((r) => r.name === name)!.empiricalStandard, name).toBeCloseTo(standard, 3);
    expect(a.fit.pooled[0]).toBeCloseTo(-0.0204, 3);
    expect(a.fit.pooled[1]).toBeCloseTo(0.0139, 3);
    expect(a.fit.pooled[2]).toBeCloseTo(-0.002, 3);
    expect(a.fit.gapAlphaR).toBeCloseTo(0.0469, 3);
  });

  it("pinned sampling-error summary of the difficulty re-estimate and the sample totals", () => {
    const s = spreadSummary(a.reestimate);
    expect(s.items).toBe(60);
    expect(s.seMin).toBeCloseTo(0.12, 2);
    expect(s.seMax).toBeCloseTo(0.255, 2);
    expect(s.seRms).toBeCloseTo(0.176, 3);
    expect(s.excess).toBeCloseTo(0.367, 3);
    expect(s.beyond).toBe(28);
    const [one, two] = sampleTotals(a.trials);
    expect([one?.observed, two?.observed]).toEqual([2401, 4718]);
    expect(one?.expected).toBeCloseTo(2414.5, 1);
    expect(two?.expected).toBeCloseTo(4735.3, 1);
    const single = singleFormUnits(a.persons, "shortform");
    expect(a.familyA.units.filter((u) => u.label === LABEL_UNDECIDED && single.has(u.id)).length).toBe(10);
  });

  it("every constant of the rule reaches the result: FDR_Q and CI_Z move k and the interval", () => {
    const other = analyse({ bootstrapReps: 2, rule: { ...RULE, FDR_Q: 0.5, CI_Z: 3 } });
    expect(other.familyA.k).toBeGreaterThan(a.familyA.k);
    const u = other.familyA.units[0]!;
    expect(u.ciHi - u.D).toBeCloseTo(3 * u.se, 12);
  });

  it("MIN_RESPONSES and EFFECT_MIN passed through options.rule reach the result", () => {
    const maxN = Math.max(...a.familyA.units.map((u) => u.n));
    const fewer = analyse({ bootstrapReps: 2, rule: { ...RULE, MIN_RESPONSES: maxN + 1 } });
    expect(a.familyA.m).toBeGreaterThan(0);
    expect(fewer.familyA.m).toBe(0);
    const flaggedCount = (x: typeof a) => x.familyA.units.filter((u) => u.flagged).length;
    expect(flaggedCount(a)).toBeGreaterThan(0);
    const stricter = analyse({ bootstrapReps: 2, rule: { ...RULE, EFFECT_MIN: 10 } });
    expect(flaggedCount(stricter)).toBe(0);
  });

  it("spreadSummary: no item with an SE gives items 0 and NaN, not Infinity", () => {
    const row = (id: string, delta: number, se: number | null, atBound = false) => ({ id, n: 10, a: 1, b: 0, bHat: delta, delta, se, atBound });
    const empty = spreadSummary({ rows: [row("x", 1, null), row("y", 1, 0.1, true)], used: 1, atBound: 1, r: 0, rmsd: 1, meanDelta: 0 });
    expect(empty.items).toBe(0);
    expect(empty.beyond).toBe(0);
    for (const v of [empty.seMin, empty.seMax, empty.seRms, empty.excess]) expect(v).toBeNaN();
  });

  it("spreadSummary: with a mixed SE the excess is computed over the rows that have an SE", () => {
    const row = (id: string, delta: number, se: number | null) => ({ id, n: 10, a: 1, b: 0, bHat: delta, delta, se, atBound: false });
    const rows = [row("x", 0.2, 0.1), row("y", 2, null)];
    const s = spreadSummary({ rows, used: 2, atBound: 0, r: 0, rmsd: Math.sqrt((0.04 + 4) / 2), meanDelta: 1.1 });
    expect(s.items).toBe(1);
    expect(s.excess).toBeCloseTo(Math.sqrt(0.04 - 0.01), 12);
  });

  it("pinned re-estimate and fit summaries", () => {
    expect(a.reestimate.atBound).toBe(0);
    expect(a.reestimate.r).toBeCloseTo(0.6991, 3);
    expect(a.reestimate.rmsd).toBeCloseTo(0.407, 3);
    expect(a.fit.pooledGap).toBeCloseTo(0.0184, 3);
  });
});
