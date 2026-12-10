import { describe, expect, it } from "vitest";
import { HardStop } from "./dataset.ts";
import { Histogram, quantileCells, robustSd } from "./ends.ts";
import { a1FromCellPositions, checkH3, errorModel, groupReliability } from "./reliability.ts";
import { MODEL } from "./rule.ts";

// The error model and the raw-score reliabilities of rule.ts on hand cases.

/** A group of N = 100 spread over the scores 1..10, 10 each: Q(p) = 0.5 + 10p, S = 10 × 0.6826 / 2. */
const flat = new Histogram(Array.from({ length: 10 }, (_, i) => [i + 1, 10] as [number, number]));

describe("the robust SD", () => {
  it("spreads each score over [x − 0.5, x + 0.5]", () => {
    expect(robustSd(flat)).toBeCloseTo((10 * (0.8413 - 0.1587)) / 2, 12);
  });
});

describe("SD_ref, the within-band spread of v1", () => {
  it("is √(Σ n_b S_b² / Σ n_b) over the band quantile cells, and SEM_raw and h follow", () => {
    const wide = quantileCells(flat);
    // Every count doubled at the same scores: the same quantiles, twice the weight.
    const narrow = quantileCells(new Histogram(Array.from({ length: 5 }, (_, i) => [i + 1, 40] as [number, number])));
    const sNarrow = (5 * (0.8413 - 0.1587)) / 2;
    const sWide = (10 * (0.8413 - 0.1587)) / 2;
    const e = errorModel([wide, narrow]);
    expect(e.sdRef).toBeCloseTo(Math.sqrt((100 * sWide ** 2 + 200 * sNarrow ** 2) / 300), 12);
    expect(e.semRaw).toBeCloseTo(e.sdRef * Math.sqrt(1 - MODEL.PUBLISHED), 12);
    expect(e.halfWidth).toBeCloseTo(MODEL.Z_CRIT * e.semRaw + MODEL.ROUNDING, 12);
  });

  it("transports ρ = 1 − (SEM_raw / S)², so S × √(1 − ρ) = SEM_raw", () => {
    const r = groupReliability(flat, 1.5);
    expect(r.robustSd).toBeCloseTo(3.413, 12);
    expect(r.value).toBeCloseTo(1 - (1.5 / 3.413) ** 2, 12);
    expect(r.robustSd * Math.sqrt(1 - r.value)).toBeCloseTo(1.5, 12);
    // An error larger than the spread: ρ ≤ 0.
    expect(groupReliability(flat, 4).value).toBeLessThan(0);
  });
});

describe("A1 from the cell positions alone", () => {
  it("is known when the bound of SD_ref is not above the bound of S_G, whatever the counts inside the cells", () => {
    const cell = (x: number, below: number, at: number) => ({ x, below, at });
    const bands = [
      { n: 100, low: cell(42, 10, 10), high: cell(60, 80, 10) },
      { n: 300, low: cell(27, 40, 20), high: cell(38, 240, 30) },
    ];
    const pooled = { n: 1000, low: cell(34, 100, 100), high: cell(54, 800, 100) };
    const r = a1FromCellPositions(bands, pooled);
    expect(r.sdRefUpper).toBeCloseTo(Math.sqrt((100 * 9.5 ** 2 + 300 * 6 ** 2) / 400), 12);
    expect(r.sGLower).toBe(9.5);
    expect(r.known).toBe(true);
    expect(r.rhoGLower).toBeGreaterThanOrEqual(MODEL.PUBLISHED);
    // A pooled spread narrower than the bands' bound: not known from the positions.
    expect(a1FromCellPositions(bands, { ...pooled, high: cell(40, 800, 100) }).known).toBe(false);
  });
});

describe("H3", () => {
  const ok = { robustSd: 9, value: 0.8 };
  it("passes positive spreads and ρ_G in (0, 1)", () => {
    expect(() => checkH3(7, ok, [ok, ok])).not.toThrow();
  });

  it("stops on a spread that is not positive and finite, and on ρ_G outside (0, 1)", () => {
    expect(() => checkH3(0, ok, [ok])).toThrow(/^H3: SD_ref/);
    expect(() => checkH3(Number.NaN, ok, [ok])).toThrow(HardStop);
    expect(() => checkH3(7, { robustSd: 0, value: 0.8 }, [ok])).toThrow(/^H3: S_G/);
    expect(() => checkH3(7, ok, [ok, { robustSd: Number.POSITIVE_INFINITY, value: 0.5 }])).toThrow(/^H3: S_b of band 2/);
    expect(() => checkH3(7, { robustSd: 9, value: 0 }, [ok])).toThrow(/^H3: ρ_G/);
    expect(() => checkH3(7, { robustSd: 9, value: -0.2 }, [ok])).toThrow(/^H3: ρ_G/);
    // A band with ρ_b ≤ 0 is not a stop: it is not offered.
    expect(() => checkH3(7, ok, [{ robustSd: 3, value: -1 }])).not.toThrow();
  });
});
