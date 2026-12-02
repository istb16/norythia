import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { readStats } from "../items/dataset.ts";
import { OVERRIDE_URL } from "../items/override.ts";
import { modelGrid, readCalibration, screen, type Subject } from "../norms/calibration.ts";
import { analyse } from "../validation/analysis.ts";
import { analysedSample } from "../validation/dataset.ts";
import {
  assertCounts,
  checkMode,
  countShown,
  ds004Respondent,
  estimateClone,
  findMode,
  findModeFixedA,
  loadGroups,
  marginalLogLik,
  objective,
  reestimate,
  targetRows,
  toOverride,
  withPrior,
  type GroupData,
  type Groups,
  type Objective,
  type Respondent,
  type Trial,
} from "./estimate.ts";
import { EXPECTED_N, GROUPS, RULE, TARGET_CLONES, type Group } from "./rule.ts";

const grid = modelGrid();
const stats = readStats();
const C = RULE.GUESSING;

let realGroups: Groups | undefined;
/** The three real groups, loaded once. */
const real = (): Groups => (realGroups ??= loadGroups(grid));

const normal = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

/** Synthetic respondents of one group: θ ~ N(mean, sd²), each shown `items` (the target is item 0). */
function synthetic(name: string, n: number, mean: number, sd: number, items: readonly Omit<Trial, "x">[]): Respondent[] {
  return Array.from({ length: n }, (_, i) => {
    const rng = rngFor(510, `${name}:${i}`);
    const theta = mean + sd * normal(rng);
    return {
      subject: `${name}${i}`,
      trials: items.map((p) => ({ ...p, x: rng() < probability(theta, p.a, p.b, p.c) ? 1 : 0 })),
    };
  });
}

const TARGET = 9999;
const OTHERS: Omit<Trial, "x">[] = [
  { itemId: 1, a: 1.2, b: -1.5, c: C },
  { itemId: 2, a: 0.9, b: -0.5, c: C },
  { itemId: 3, a: 1.5, b: 0, c: C },
  { itemId: 4, a: 1.1, b: 0.6, c: C },
  { itemId: 5, a: 1.4, b: 1.4, c: C },
  { itemId: 6, a: 0.8, b: -2.2, c: C },
  { itemId: 7, a: 1.7, b: 0.3, c: C },
  { itemId: 8, a: 1.0, b: 2.0, c: C },
];

/** A group with a known prior; the respondents' trials put the target at `at`. */
function group(respondents: Respondent[], mean: number, sd: number): GroupData {
  return { respondents, prior: { mean, sd } };
}

describe("exact model checks", () => {
  it("with no responses, â is α, b̂ sits at the bound and E2 throws", () => {
    const alpha = 1.37;
    const f = objective(grid, [], alpha);
    const mode = findMode(f);
    expect(Math.abs(Math.exp(mode.lambda) - alpha)).toBeLessThan(1e-6);
    expect(mode.b - RULE.B_MIN).toBeLessThan(RULE.BOUND_MARGIN);
    expect(() => checkMode(f, mode)).toThrow(/^E2: .*b̂/);
  });

  it("with a likelihood flat in λ, λ̂ is ln α", () => {
    const alpha = 1.48;
    const f = withPrior((_, b) => -((b - 0.7) ** 2), alpha);
    expect(Math.abs(findMode(f).lambda - Math.log(alpha))).toBeLessThan(1e-6);
  });

  it("with a Gaussian log-likelihood, the mode is the precision-weighted mean and b₀", () => {
    const [alpha, m, v, b0, vb] = [1.3, 0.6, 0.04, -0.8, 0.09];
    const f = withPrior((lambda, b) => -((lambda - m) ** 2) / (2 * v) - (b - b0) ** 2 / (2 * vb), alpha);
    const s2 = RULE.A_PRIOR_LOG_SD ** 2;
    const mode = findMode(f);
    expect(Math.abs(mode.lambda - (m / v + Math.log(alpha) / s2) / (1 / v + 1 / s2))).toBeLessThan(1e-6);
    expect(Math.abs(mode.b - b0)).toBeLessThan(1e-6);
    const checked = checkMode(f, mode);
    // −H⁻¹ of a Gaussian: SE(λ)² = 1/(1/v + 1/s²), SE(b)² = v_b.
    expect(checked.se.lnA).toBeCloseTo(Math.sqrt(1 / (1 / v + 1 / s2)), 5);
    expect(checked.se.b).toBeCloseTo(Math.sqrt(vb), 5);
  });

  it("recovers a and b from 5,000 synthetic respondents", () => {
    const truth = { a: 1.3, b: 0.4 };
    const respondents = synthetic("recovery", 5000, 0, 1, [{ itemId: TARGET, ...truth, c: C }, ...OTHERS]);
    const rows = targetRows(grid, { ds004: group(respondents, 0, 1) }, TARGET);
    expect(rows).toHaveLength(5000);
    // The prior is centred away from the truth, so the data must move â.
    const mode = checkMode(objective(grid, rows, 1.5), findMode(objective(grid, rows, 1.5)));
    expect(Math.abs(mode.b - truth.b)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(mode.lambda - Math.log(truth.a))).toBeLessThanOrEqual(0.1);
  }, 60_000);
});

describe("pooling", () => {
  /** Brute force: per-group priors, weights as a product over the other trials, written out. */
  function bruteForce(groups: Partial<Record<Group, GroupData>>, alpha: number, lambda: number, b: number): number {
    let total = 0;
    for (const g of GROUPS) {
      const data = groups[g];
      if (!data) continue;
      for (const r of data.respondents) {
        r.trials.forEach((t, j) => {
          if (t.itemId !== TARGET) return;
          const w = grid.map((theta) => {
            let lik = 1;
            r.trials.forEach((o, i) => {
              if (i === j) return;
              const p = probability(theta, o.a, o.b, o.c);
              lik *= o.x === 1 ? p : 1 - p;
            });
            const z = (theta - data.prior.mean) / data.prior.sd;
            return lik * Math.exp(-0.5 * z * z);
          });
          const sum = w.reduce((s, x) => s + x, 0);
          let m = 0;
          grid.forEach((theta, k) => {
            const p = probability(theta, Math.exp(lambda), b, C);
            m += ((w[k] as number) / sum) * (t.x === 1 ? p : 1 - p);
          });
          total += Math.log(m);
        });
      }
    }
    return total - (lambda - Math.log(alpha)) ** 2 / (2 * RULE.A_PRIOR_LOG_SD ** 2);
  }

  const target = { itemId: TARGET, a: 1.4, b: 0.2, c: C };
  const three: Groups = {
    ds004: group(synthetic("g1", 120, -0.6, 1.2, [target, ...OTHERS]), -0.6, 1.2),
    longform: group(synthetic("g2", 100, 0.5, 0.8, [...OTHERS.slice(0, 4), target, ...OTHERS.slice(4)]), 0.5, 0.8),
    shortform: group(synthetic("g3", 90, 0.1, 0.6, [...OTHERS, target]), 0.1, 0.6),
  };
  const points: [number, number][] = [
    [Math.log(1.4), 0.2],
    [0, -1],
    [0.6, 1.3],
    [-0.4, 0.05],
  ];

  it("with three populated groups, the objective equals a brute-force evaluation with per-group priors", () => {
    const rows = targetRows(grid, three, TARGET);
    expect(rows.map((r) => r.group)).toEqual([...Array(120).fill("ds004"), ...Array(100).fill("longform"), ...Array(90).fill("shortform")]);
    const f = objective(grid, rows, 1.35);
    const shared: Groups = {
      ds004: group(three.ds004.respondents, 0, 1),
      longform: group(three.longform.respondents, 0, 1),
      shortform: group(three.shortform.respondents, 0, 1),
    };
    for (const [lambda, b] of points) {
      const value = f(lambda, b);
      expect(Math.abs(value - bruteForce(three, 1.35, lambda, b))).toBeLessThan(1e-10);
      expect(Math.abs(value - bruteForce(shared, 1.35, lambda, b))).toBeGreaterThan(1e-3);
      expect(Math.abs(value - bruteForce({ ds004: three.ds004, longform: three.longform }, 1.35, lambda, b))).toBeGreaterThan(1e-3);
    }
  });

  it("counts per clone and group equal a count from the raw files and EXPECTED_N", () => {
    const groups = real();
    const kept = screen(readCalibration()).kept;
    const long = analysedSample("longform");
    const short = analysedSample("shortform");
    for (const id of TARGET_CLONES) {
      const raw = {
        ds004: kept.reduce((n, s) => n + s.trials.filter((t) => t.itemId === id).length, 0),
        longform: long.reduce((n, p) => n + p.mars.filter((t) => t.itemId === id).length, 0),
        shortform: short.reduce((n, p) => n + p.mars.filter((t) => t.itemId === id).length, 0),
      };
      expect(countShown(groups, id), String(id)).toEqual(raw);
      expect(raw, String(id)).toEqual(EXPECTED_N[id]);
      expect(raw.ds004).toBeGreaterThan(0);
      expect(raw.longform).toBeGreaterThan(0);
      expect(raw.shortform).toBe(0);
      const rows = targetRows(grid, groups, id);
      for (const g of GROUPS) expect(rows.filter((r) => r.group === g)).toHaveLength(raw[g]);
    }
    expect(() => assertCounts(groups)).not.toThrow();
  }, 60_000);

  it("fails closed when a target has no ds-007 respondent", () => {
    const groups = real();
    const without = (data: GroupData): GroupData => ({
      ...data,
      respondents: data.respondents.map((r) => ({ ...r, trials: r.trials.filter((t) => t.itemId !== 197) })),
    });
    const cut: Groups = { ...groups, longform: without(groups.longform), shortform: without(groups.shortform) };
    expect(() => estimateClone(grid, cut, 197, stats)).toThrow(/^E1: clone 197 has no ds-007 response/);
    expect(() => assertCounts(cut)).toThrow(/^E1: clone 197/);
  }, 60_000);

  it("scores an empty accuracy as incorrect, with the same objective as 0.0", () => {
    const kept = screen(readCalibration()).kept;
    const withEmpty = kept.find((s) => s.trials.some((t) => t.accuracy === ""));
    if (!withEmpty) throw new Error("no kept ds-004 subject with an empty accuracy");
    const asZero: Subject = { ...withEmpty, trials: withEmpty.trials.map((t) => (t.accuracy === "" ? { ...t, accuracy: "0.0" } : t)) };
    const r0 = ds004Respondent(withEmpty, stats);
    const r1 = ds004Respondent(asZero, stats);
    expect(r0).toEqual(r1);
    const j = withEmpty.trials.findIndex((t) => t.accuracy === "");
    expect(r0.trials[j]?.x).toBe(0);
    const id = r0.trials[j]?.itemId as number;
    const f0 = objective(grid, targetRows(grid, { ds004: group([r0], 0, 1) }, id), 1.2);
    const f1 = objective(grid, targetRows(grid, { ds004: group([r1], 0, 1) }, id), 1.2);
    expect(f0(0.1, 0.3)).toBe(f1(0.1, 0.3));
  });
});

describe("real-data wiring", () => {
  it("ds-004 weights equal a product over the other 15 trials with ds-001 parameters and the fitted prior", () => {
    const groups = real();
    const byId = new Map(stats.map((r) => [r.itemId, r]));
    const kept = screen(readCalibration()).kept;
    const shown = kept.filter((s) => s.trials.some((t) => t.itemId === 154)).slice(0, 3);
    expect(shown).toHaveLength(3);
    const rows = targetRows(grid, { ds004: groups.ds004 }, 154);
    const { mean, sd } = groups.ds004.prior;
    for (const s of shown) {
      const row = rows.find((r) => r.subject === s.subject);
      if (!row) throw new Error(`${s.subject} missing`);
      const others = s.trials.filter((t) => t.itemId !== 154);
      expect(others).toHaveLength(15);
      const w = grid.map((theta) => {
        let lik = 1;
        for (const t of others) {
          const r = byId.get(t.itemId);
          if (!r) throw new Error("unknown item");
          const p = probability(theta, r.alpha, r.beta / r.alpha, r.gamma);
          lik *= t.accuracy === "1.0" ? p : 1 - p;
        }
        return lik * Math.exp(-0.5 * ((theta - mean) / sd) ** 2);
      });
      const sum = w.reduce((x, y) => x + y, 0);
      w.forEach((x, k) => expect(Math.abs((row.weights[k] as number) - x / sum)).toBeLessThan(1e-12));
    }
  }, 60_000);

  it("ds-004-only fixed-a b̂ is within 0.001 of the argmax on a 0.001 grid of b", () => {
    const groups = real();
    const row = stats.find((r) => r.itemId === 238);
    if (!row) throw new Error("238 missing");
    const rows = targetRows(grid, { ds004: groups.ds004 }, 238);
    const bHat = findModeFixedA(grid, rows, row.alpha);
    let best = -Infinity;
    let arg = NaN;
    for (let k = 0; k <= 12000; k++) {
      const b = -6 + k / 1000;
      let s = 0;
      for (const r of rows) {
        let m = 0;
        grid.forEach((theta, i) => {
          const p = probability(theta, row.alpha, b, C);
          m += (r.weights[i] as number) * (r.x === 1 ? p : 1 - p);
        });
        s += Math.log(m);
      }
      if (s > best) [best, arg] = [s, b];
    }
    expect(Math.abs(bHat - arg)).toBeLessThanOrEqual(0.001);
    expect(marginalLogLik(grid, rows, row.alpha, bHat, C)).toBeGreaterThanOrEqual(best - 1e-9);
  }, 60_000);

  it("ds-007-only fixed-a b̂ equals the #49 bHat within CROSS_CHECK_TOL", () => {
    const groups = real();
    const ds007 = { longform: groups.longform, shortform: groups.shortform };
    const reference = new Map(analyse({ bootstrapReps: 2 }).reestimate.rows.map((r) => [Number(r.id), r]));
    for (const id of TARGET_CLONES) {
      const row = stats.find((r) => r.itemId === id);
      const ref = reference.get(id);
      if (!row || !ref) throw new Error(`${id} missing`);
      const rows = targetRows(grid, ds007, id);
      expect(rows.every((r) => r.group === "longform")).toBe(true);
      expect(rows).toHaveLength(ref.n);
      expect(Math.abs(findModeFixedA(grid, rows, row.alpha) - ref.bHat), String(id)).toBeLessThan(RULE.CROSS_CHECK_TOL);
    }
  }, 120_000);
});

describe("the acceptance detectors", () => {
  it("E1: a respondent list with one person removed", () => {
    const groups = real();
    const cut: Groups = { ...groups, ds004: { ...groups.ds004, respondents: groups.ds004.respondents.slice(1) } };
    expect(() => assertCounts(cut)).toThrow(/^E1: ds004 has 1500 analysed persons, expected 1501/);
  }, 60_000);

  it("E2: an objective increasing in b up to the bound", () => {
    const f: Objective = (lambda, b) => -(lambda ** 2) + b;
    const mode = findMode(f);
    expect(RULE.B_MAX - mode.b).toBeLessThan(RULE.BOUND_MARGIN);
    expect(() => checkMode(f, mode)).toThrow(/^E2: .*b̂/);
  });

  it("E2: an objective increasing in λ up to ln A_MAX", () => {
    const f: Objective = (lambda, b) => lambda - (b - 0.3) ** 2;
    const mode = findMode(f);
    expect(Math.log(RULE.A_MAX) - mode.lambda).toBeLessThan(RULE.LAMBDA_TOL * 2);
    expect(() => checkMode(f, mode)).toThrow(/^E2: .*â/);
  });

  it("E2: an objective decreasing in λ down to ln A_MIN", () => {
    const f: Objective = (lambda, b) => -lambda - (b - 0.3) ** 2;
    const mode = findMode(f);
    expect(mode.lambda - Math.log(RULE.A_MIN)).toBeLessThan(RULE.LAMBDA_TOL * 2);
    expect(() => checkMode(f, mode)).toThrow(/^E2: .*â/);
  });

  it("E1: a target set that is not TARGET_CLONES", () => {
    const empty: GroupData = { respondents: [], prior: { mean: 0, sd: 1 } };
    const groups: Groups = { ds004: empty, longform: empty, shortform: empty };
    const none = { ds004: 0, longform: 0, shortform: 0 };
    const targets = TARGET_CLONES.slice(1);
    const expected = Object.fromEntries(targets.map((id) => [id, EXPECTED_N[id] as Record<Group, number>]));
    expect(() => assertCounts(groups, targets, expected, none)).toThrow(/^E1: the targets/);
    expect(() => assertCounts(groups, [...TARGET_CLONES], expected, none)).toThrow(/^E1: the targets/);
  });

  it("E1: a clone with no ds-007 response", () => {
    const empty: GroupData = { respondents: [], prior: { mean: 0, sd: 1 } };
    const groups: Groups = { ds004: empty, longform: empty, shortform: empty };
    expect(() => estimateClone(grid, groups, 197, stats)).toThrow(/^E1: clone 197 has no ds-007 response/);
  });

  it("E3: an objective flat in λ", () => {
    const f: Objective = (_, b) => -((b - 0.3) ** 2);
    expect(() => checkMode(f, { lambda: 0, b: 0.3, value: f(0, 0.3) })).toThrow(/^E3: /);
  });

  it("E3: a saddle", () => {
    const f: Objective = (lambda, b) => -(lambda ** 2) - (b - 0.3) ** 2 + 3 * lambda * (b - 0.3);
    expect(() => checkMode(f, { lambda: 0, b: 0.3, value: f(0, 0.3) })).toThrow(/^E3: /);
  });

  it("E4: golden section lands on the lower of two modes and a grid point is higher", () => {
    const f: Objective = (lambda, b) => -(lambda ** 2) + Math.exp(-((b + 3) ** 2) / 8) + 2 * Math.exp(-((b - 4.5) ** 2) / 0.1);
    const mode = findMode(f);
    expect(Math.abs(mode.b + 3)).toBeLessThan(1e-3);
    expect(() => checkMode(f, mode)).toThrow(/^E4: /);
  });
});

describe("regeneration", () => {
  it("the committed override equals a regeneration", () => {
    const model = JSON.parse(readFileSync(new URL("../../public/data/model.v1.json", import.meta.url), "utf8")) as {
      quadrature: { min: number; max: number; points: number };
    };
    const committed = JSON.parse(readFileSync(OVERRIDE_URL, "utf8")) as unknown;
    expect(committed).toEqual(toOverride(reestimate().estimates, model.quadrature));
  }, 120_000);
});
