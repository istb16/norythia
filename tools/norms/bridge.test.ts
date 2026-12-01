import { describe, expect, it } from "vitest";
import { Z_95 } from "../../src/core/irt/eap.ts";
import { estimateNormed } from "../../src/core/norms/norms.ts";
import { normsFixture } from "../../src/core/norms/testing.ts";
import { japanNorms, jacobian, normMoments, usReference, type BridgeInput, type Matrix } from "./bridge.ts";
import { meanVector, readAggregates, sampleCovariance } from "./piaac.ts";

const zero = (n: number): Matrix => Array.from({ length: n }, () => new Array<number>(n).fill(0));
const diag = (values: number[]): Matrix => values.map((v, i) => values.map((_, j) => (i === j ? v : 0)));

/** Two Japanese bands: g = 0.5, r = 0.8, d = (0.25, −0.25), q = (0.9, 1.1). */
const VBAR = [0.5, 0.8, 0.25, -0.25, 0.9, 1.1];
const LABELS = ["gap", "sdRatio", "bandOffset:a", "bandOffset:b", "bandSdRatio:a", "bandSdRatio:b"];
const US = { mean: -0.2, sd: 1.1 };

function input(vCov: Matrix = zero(6)): BridgeInput {
  return { statistics: LABELS, centre: VBAR, domainCovariance: vCov, samplingCovariance: zero(6) };
}

describe("bridge inputs", () => {
  it("centre and spread", () => {
    const vectors = [
      [0.4, 0.8, 0.1],
      [0.6, 0.7, 0.2],
      [0.5, 0.9, 0.3],
    ];
    expect(meanVector(vectors).map((x) => Number(x.toFixed(12)))).toEqual([0.5, 0.8, 0.2]);
    const cov = sampleCovariance(vectors);
    // Deviations: (−0.1, 0, −0.1), (0.1, −0.1, 0), (0, 0.1, 0.1); divided by n − 1 = 2.
    expect(cov[0]?.[0]).toBeCloseTo(0.01, 12);
    expect(cov[0]?.[1]).toBeCloseTo(-0.005, 12);
    expect(cov[1]?.[2]).toBeCloseTo(0.005, 12);
    expect(cov[0]?.[2]).toBeCloseTo(0.005, 12);
  });

  it("the committed centre and domain covariance match the domain vectors", () => {
    const agg = readAggregates();
    const vectors = agg.domains.map((d) => d.vector);
    const mean = meanVector(vectors);
    const cov = sampleCovariance(vectors);
    agg.centre.forEach((x, i) => expect(x).toBeCloseTo(mean[i] as number, 5));
    agg.domainCovariance.forEach((row, i) =>
      row.forEach((x, j) => expect(Math.abs(x - (cov[i]?.[j] as number))).toBeLessThan(1e-6)),
    );
  });
});

describe("normMoments", () => {
  it("norm moments", () => {
    const m = normMoments(US, VBAR);
    // μ_JP = −0.2 + 0.5·1.1 = 0.35, σ_JP = 0.8·1.1 = 0.88
    expect(m.overall.mean).toBeCloseTo(0.35, 12);
    expect(m.overall.sd).toBeCloseTo(0.88, 12);
    // μ_a = 0.35 ± 0.25·0.88, σ_a = q·0.88
    expect(m.bands[0]?.mean).toBeCloseTo(0.57, 12);
    expect(m.bands[1]?.mean).toBeCloseTo(0.13, 12);
    expect(m.bands[0]?.sd).toBeCloseTo(0.792, 12);
    expect(m.bands[1]?.sd).toBeCloseTo(0.968, 12);
  });

  it("the Jacobian matches finite differences", () => {
    const h = 1e-6;
    const f = (p: number[]) => {
      const m = normMoments({ mean: p[0] as number, sd: Math.exp(p[1] as number) }, p.slice(2));
      return [m.overall, ...m.bands].flatMap((g) => [g.mean, Math.log(g.sd)]);
    };
    const p = [US.mean, Math.log(US.sd), ...VBAR];
    const analytic = jacobian(US, VBAR).flat();
    for (let k = 0; k < p.length; k++) {
      const up = [...p];
      const down = [...p];
      up[k] = (up[k] as number) + h;
      down[k] = (down[k] as number) - h;
      const fu = f(up);
      const fd = f(down);
      analytic.forEach((row, i) => expect(row[k]).toBeCloseTo(((fu[i] as number) - (fd[i] as number)) / (2 * h), 6));
    }
  });
});

describe("japanNorms", () => {
  it("shared-SD uncertainty", () => {
    const s2 = 0.01;
    const jp = japanNorms(US, [[0, 0], [0, s2]], input(), 0);
    const g = VBAR[0] as number;
    const r = VBAR[1] as number;
    for (const z of [-1, 0, 2]) {
      const theta = jp.overall.mean + z * jp.overall.sd;
      // A zero-width corrected interval leaves only the group's uncertainty.
      const at = { value: theta, bound: null };
      const { z: zz, zLo, zHi } = estimateNormed({ theta: at, lo: at, hi: at }, jp.overall, normsFixture());
      expect(((zHi - zz) / Z_95) ** 2).toBeCloseTo((z + g / r) ** 2 * s2, 10);
      expect(((zz - zLo) / Z_95) ** 2).toBeCloseTo((z + g / r) ** 2 * s2, 10);
    }
  });

  it("allowance", () => {
    const usCov: Matrix = [
      [0.004, -0.001],
      [-0.001, 0.002],
    ];
    const vCov = diag([0.001, 0.0005, 0.002, 0.002, 0.0003, 0.0003]);
    const without = japanNorms(US, usCov, input(vCov), 0);
    const withAllowance = japanNorms(US, usCov, input(vCov), 0.3);
    for (const [a, b] of [[without.overall, withAllowance.overall], ...without.bands.map((g, i) => [g, withAllowance.bands[i]])]) {
      expect((b?.meanSe ?? 0) ** 2 - (a?.meanSe ?? 0) ** 2).toBeCloseTo(0.09, 12);
      expect(b?.sdRelSe).toBe(a?.sdRelSe);
      expect(b?.mean).toBe(a?.mean);
      expect(b?.sd).toBe(a?.sd);
    }
  });

  it("age-group uncertainty", () => {
    // Independent inputs: Var μ_US = 0.004, Var ln σ_US = 0.002,
    // Var g = 0.001, Var r = 0.0005, Var d_a = 0.002, Var q_a = 0.0003.
    const usCov = diag([0.004, 0.002]);
    const vCov = diag([0.001, 0.0005, 0.002, 0.002, 0.0003, 0.0003]);
    const band = japanNorms(US, usCov, input(vCov), 0).bands[0];
    const [g, r, d, q, s] = [0.5, 0.8, 0.25, 0.9, 1.1];
    // ∂μ_a: μ_US 1; ln σ_US s(g + d r) = 0.77; g s = 1.1; r d s = 0.275; d_a r s = 0.88
    const varMean = 0.004 + (s * (g + d * r)) ** 2 * 0.002 + s ** 2 * 0.001 + (d * s) ** 2 * 0.0005 + (r * s) ** 2 * 0.002;
    // ∂ln σ_a: ln σ_US 1; r 1/r; q_a 1/q
    const varLogSd = 0.002 + 0.0005 / r ** 2 + 0.0003 / q ** 2;
    const cov = s * (g + d * r) * 0.002 + ((d * s) / r) * 0.0005;
    expect(varMean).toBeCloseTo(0.004 + 0.5929 * 0.002 + 1.21 * 0.001 + 0.075625 * 0.0005 + 0.7744 * 0.002, 12);
    expect(band?.meanSe).toBeCloseTo(Math.sqrt(varMean), 12);
    expect(band?.sdRelSe).toBeCloseTo(Math.sqrt(varLogSd), 12);
    expect(band?.corr).toBeCloseTo(cov / Math.sqrt(varMean * varLogSd), 12);
  });
});

describe("usReference", () => {
  it("usReference adds δ² to the mean variance only", () => {
    // The shipped rounded inputs: meanSe 0.0665, sdRelSe 0.0383, corr −0.5785.
    const c00 = 0.0665 ** 2;
    const c11 = 0.0383 ** 2;
    const c01 = -0.5785 * 0.0665 * 0.0383;
    const usCov: Matrix = [
      [c00, c01],
      [c01, c11],
    ];
    const group = usReference(US, usCov, 0.15);
    expect(group.mean).toBe(US.mean);
    expect(group.sd).toBe(US.sd);
    // √(0.0665² + 0.15²) = 0.16408; corr = −0.5785·0.0665/0.16408 = −0.23446.
    expect(group.meanSe).toBeCloseTo(0.1641, 4);
    expect(group.sdRelSe).toBeCloseTo(0.0383, 4);
    expect(group.corr).toBeCloseTo(-0.2345, 4);
    expect(group.corr * group.meanSe * group.sdRelSe).toBeCloseTo(c01, 12);

    const raw = usReference(US, usCov, 0);
    expect(raw.meanSe).toBeCloseTo(0.0665, 12);
    expect(raw.sdRelSe).toBeCloseTo(0.0383, 12);
    expect(raw.corr).toBeCloseTo(-0.5785, 12);
    expect(usCov).toEqual([
      [c00, c01],
      [c01, c11],
    ]);
  });

  it("usReference rejects a covariance that is not 2×2 or not finite", () => {
    expect(() => usReference(US, [[1]], 0.15)).toThrow(/2×2/);
    expect(() => usReference(US, diag([1, 1, 1]), 0.15)).toThrow(/2×2/);
    expect(() => usReference(US, [[1, 0], [0]], 0.15)).toThrow(/2×2/);
    expect(() => usReference(US, [[Number.NaN, 0], [0, 1]], 0.15)).toThrow(/2×2/);
  });

  it("usReference and japanNorms reject a negative or non-finite allowance", () => {
    const usCov = diag([0.01, 0.001]);
    for (const allowance of [-0.15, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => usReference(US, usCov, allowance), String(allowance)).toThrow(/allowance/);
      expect(() => japanNorms(US, usCov, input(), allowance), String(allowance)).toThrow(/allowance/);
    }
  });
});
