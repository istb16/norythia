import { describe, expect, it } from "vitest";
import { estimateEap, makeGrid } from "../../src/core/irt/eap.ts";
import { logP, probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import type { Rng } from "../../src/core/irt/types.ts";
import { countEap } from "../../src/core/series/score.ts";
import { modelDifficulties } from "./difficulty.ts";
import { SEEDS } from "./rule.ts";
import {
  checkSalt,
  correctCounts,
  drawReplication,
  makeFormSim,
  makeSetup,
  simulateSessions,
  simulateTableReplications,
  tableSalt,
  trueDifficulties,
  type Components,
} from "./simulate.ts";

const d = modelDifficulties();
const COMPONENTS: Components = { tau: 0.6, sigmaW: 1, tauUpper: 1.6, altSd: 1.01 };

function recording(rng: Rng): { rng: Rng; count: () => number } {
  let n = 0;
  return {
    rng: () => {
      n += 1;
      return rng();
    },
    count: () => n,
  };
}

describe("series simulation", () => {
  it("with no error at all, the table equals the plain procedure on the same form and seeds", () => {
    const setup = makeSetup(d, { tau: 0, sigmaW: 0, tauUpper: 0, altSd: 0 });
    setup.rowSe = setup.rowSe.map(() => 0);
    const k = 2;
    const sim = makeFormSim(setup, k);
    const got = simulateTableReplications(sim, 0, 20);
    const grid = makeGrid(setup.quadrature);
    for (let r = 0; r < 20; r++) {
      // The plain #38 procedure: one uniform per presented item, answered at every node with the scored parameters.
      const rng = rngFor(SEEDS.TABLE, tableSalt(k, r));
      const uniforms = sim.positions.map(() => rng());
      setup.nodes.forEach((theta, j) => {
        const responses = sim.positions.map((m, i) => {
          const p = setup.params[m] ?? { a: NaN, b: NaN, c: NaN };
          return { itemId: `p${String(i).padStart(3, "0")}`, ...p, correct: (uniforms[i] ?? 1) < probability(theta, p.a, p.b, p.c) };
        });
        expect(got[j]?.[r]).toBeCloseTo(estimateEap(grid, responses).theta, 10);
      });
    }
  });

  it("draws v per Q row, u per model and e per item, anew in every replication", () => {
    const setup = makeSetup(d, COMPONENTS);
    const sim = makeFormSim(setup, 3);
    const n = sim.positions.length;
    const rec = recording(rngFor(1, "a"));
    const one = drawReplication(setup, rec.rng, n, "independent");
    // n uniforms, then two uniforms per normal: rows, models, items.
    expect(rec.count()).toBe(n + 2 * (setup.rowSe.length + setup.params.length + n));
    const two = drawReplication(setup, rngFor(1, "b"), n, "independent");
    for (const part of ["v", "u", "e"] as const) {
      expect(one.truth[part].some((x, i) => x !== two.truth[part][i])).toBe(true);
      expect(one.truth[part].every((x) => Number.isFinite(x) && x !== 0)).toBe(true);
    }
    // Models 6 and 7 share a Q row, so their shifts differ only by u and e.
    const trueB = trueDifficulties(sim, one.truth);
    const at = (model: number) => d.models.findIndex((m) => m.model === model);
    const i6 = sim.positions.indexOf(at(6));
    const i7 = sim.positions.indexOf(at(7));
    expect(setup.rowOf[at(6)]).toBe(setup.rowOf[at(7)]);
    const v = one.truth.v[setup.rowOf[at(6)] ?? -1] ?? NaN;
    for (const [i, m] of [
      [i6, at(6)],
      [i7, at(7)],
    ] as const) {
      const shift = ((trueB[i] ?? NaN) - (setup.params[m]?.b ?? NaN)) * setup.sigmaP;
      expect(shift).toBeCloseTo(v + (one.truth.u[m] ?? NaN) + (one.truth.e[i] ?? NaN), 10);
    }
  });

  it("scales the same normals by each error model", () => {
    const setup = makeSetup(d, COMPONENTS);
    const n = 22;
    const draw = (kind: Parameters<typeof drawReplication>[3]) => drawReplication(setup, rngFor(5, "x"), n, kind);
    const ind = draw("independent");
    const none = draw("none");
    expect(none.uniforms).toEqual(ind.uniforms);
    expect([...none.truth.v, ...none.truth.u, ...none.truth.e].every((x) => x === 0)).toBe(true);
    const cor = draw("correlated");
    const z = (cor.truth.v[0] ?? NaN) / (setup.rowSe[0] ?? NaN);
    cor.truth.v.forEach((x, r) => expect(x).toBeCloseTo(z * (setup.rowSe[r] ?? NaN), 12));
    expect(cor.truth.u).toEqual(ind.truth.u);
    const alt = draw("alt");
    expect(alt.truth.v).toEqual(ind.truth.v);
    expect([...alt.truth.u].every((x) => x === 0)).toBe(true);
    alt.truth.e.forEach((x, i) => expect(x).toBeCloseTo(((ind.truth.e[i] ?? NaN) / COMPONENTS.sigmaW) * COMPONENTS.altSd, 12));
    const up = draw("tau-upper");
    up.truth.u.forEach((x, m) => expect(x).toBeCloseTo(((ind.truth.u[m] ?? NaN) / COMPONENTS.tau) * COMPONENTS.tauUpper, 12));
  });

  it("answers with the perturbed difficulty but scores with b_m", () => {
    const setup = makeSetup(d, { ...COMPONENTS, tau: 2, sigmaW: 2 });
    const sim = makeFormSim(setup, 4);
    // The scorer holds the scored parameters only.
    const g = sim.scorer.grid.length;
    setup.params.forEach((p, m) => {
      sim.scorer.grid.forEach((theta, k) => expect(sim.scorer.logP[m * g + k]).toBe(logP(theta, p.a, p.b, p.c)));
    });
    const draw = drawReplication(setup, rngFor(3, "y"), sim.positions.length, "independent");
    const trueB = trueDifficulties(sim, draw.truth);
    const theta = 0.3;
    const counts = correctCounts(sim, draw, trueB, theta);
    const expected = setup.params.map(() => 0);
    const atBm = setup.params.map(() => 0);
    sim.positions.forEach((m, i) => {
      const p = setup.params[m] ?? { a: NaN, b: NaN, c: NaN };
      if ((draw.uniforms[i] ?? 1) < probability(theta, p.a, trueB[i] ?? NaN, p.c)) expected[m] = (expected[m] ?? 0) + 1;
      if ((draw.uniforms[i] ?? 1) < probability(theta, p.a, p.b, p.c)) atBm[m] = (atBm[m] ?? 0) + 1;
    });
    expect([...counts]).toEqual(expected);
    expect(expected).not.toEqual(atBm);
  });

  it("counts the last `unanswered` positions as wrong", () => {
    const setup = makeSetup(d, COMPONENTS);
    const sim = makeFormSim(setup, 4);
    const n = sim.positions.length;
    const sum = (xs: ArrayLike<number>) => Array.from(xs).reduce((a, b) => a + b, 0);
    const expectedCounts = (draw: ReturnType<typeof drawReplication>, trueB: Float64Array, theta: number, unanswered: number) => {
      const out = setup.params.map(() => 0);
      sim.positions.forEach((m, i) => {
        if (i >= n - unanswered) return;
        const p = setup.params[m] ?? { a: NaN, b: NaN, c: NaN };
        if ((draw.uniforms[i] ?? 1) < probability(theta, p.a, trueB[i] ?? NaN, p.c)) out[m] = (out[m] ?? 0) + 1;
      });
      return out;
    };
    // At a high θ nearly every item is right, so the last 11 hold right answers that the cap removes.
    const theta = 3;
    let strictlyLower = 0;
    for (let seed = 0; seed < 20; seed++) {
      const draw = drawReplication(setup, rngFor(seed, "cap"), n, "independent");
      const trueB = trueDifficulties(sim, draw.truth);
      const full = correctCounts(sim, draw, trueB, theta);
      for (const unanswered of [0, 1, 11, n]) {
        expect([...correctCounts(sim, draw, trueB, theta, unanswered)], `seed ${seed}, ${unanswered}`).toEqual(expectedCounts(draw, trueB, theta, unanswered));
      }
      const capped = correctCounts(sim, draw, trueB, theta, 11);
      const lastRight = sim.positions.slice(-11).filter((_, j) => {
        const i = n - 11 + j;
        const p = setup.params[sim.positions[i] ?? -1] ?? { a: NaN, b: NaN, c: NaN };
        return (draw.uniforms[i] ?? 1) < probability(theta, p.a, trueB[i] ?? NaN, p.c);
      }).length;
      expect(sum(full) - sum(capped)).toBe(lastRight);
      if (lastRight > 0) strictlyLower += 1;
      expect(sum(correctCounts(sim, draw, trueB, theta, n))).toBe(0);
    }
    expect(strictlyLower).toBeGreaterThan(0);
  });

  it("simulateSessions scores the cap scene with the last positions wrong", () => {
    const setup = makeSetup(d, COMPONENTS);
    const sim = makeFormSim(setup, 2);
    const n = sim.positions.length;
    const scene = { name: "cap-test", error: "independent" as const, unanswered: 6 };
    const got = simulateSessions(sim, scene, 2, 0, 20);
    const full = simulateSessions(sim, { ...scene, unanswered: 0 }, 2, 0, 20);
    let lower = 0;
    for (let r = 0; r < 20; r++) {
      // The same stream as the session: the cap changes only which answers count.
      const rng = rngFor(SEEDS.VALIDATION, checkSalt(scene.name, sim.k, 2, r));
      const draw = drawReplication(setup, rng, n, scene.error);
      const counts = correctCounts(sim, draw, trueDifficulties(sim, draw.truth), 2, scene.unanswered);
      expect(got.eap[r]).toBe(countEap(sim.scorer, counts, sim.presented).theta);
      if ((got.eap[r] ?? NaN) < (full.eap[r] ?? NaN)) lower += 1;
      expect(got.eap[r]).toBeLessThanOrEqual(full.eap[r] ?? NaN);
    }
    expect(lower).toBeGreaterThan(0);
  });

  it("a session's EAP is countEap of its counts, and runs repeat exactly", () => {
    const setup = makeSetup(d, COMPONENTS);
    const sim = makeFormSim(setup, 2);
    const scene = { name: "fixed", error: "independent" as const, unanswered: 0 };
    const a = simulateSessions(sim, scene, 0.5, 0, 30);
    const b = simulateSessions(sim, scene, 0.5, 10, 30);
    expect([...b.eap]).toEqual([...a.eap.subarray(10)]);
    const m = simulateSessions(sim, { ...scene, name: "marginal" }, "normal", 0, 30);
    expect(new Set(m.theta).size).toBe(30);
    expect(m.eap.every((x) => Math.abs(x) < 4)).toBe(true);
    const all = countEap(sim.scorer, setup.params.map(() => 2), sim.presented).theta;
    const allButOne = countEap(sim.scorer, setup.params.map((_, m) => (m === 0 ? 1 : 2)), sim.presented).theta;
    expect(all).toBeGreaterThan(allButOne);
  });
});
