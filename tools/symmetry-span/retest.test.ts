import { describe, expect, it } from "vitest";
import type { Sheet } from "../norms/xlsx.ts";
import type { Person, Session } from "./dataset.ts";
import { consistency, correlationWithInterval, linkColumn, paired, pearson, percentileInterval, personEaps, retestCorrelations } from "./retest.ts";
import type { SetSizeItem } from "../../src/core/symmetry-span/gpcm.ts";
import { generate } from "./generate.ts";
import { readEstimates } from "./estimates.ts";

const items: SetSizeItem[] = [
  { k: 2, categoryOf: [0, 0, 1], a: 0.7, b: [-3.5] },
  { k: 3, categoryOf: [0, 1, 2, 3], a: 0.62, b: [-3.1, -2, -2.8] },
  { k: 4, categoryOf: [0, 1, 2, 3, 4], a: 0.55, b: [-2.5, -1.9, -0.5, -2.3] },
  { k: 5, categoryOf: [0, 1, 2, 3, 4, 5], a: 0.4, b: [-1.6, -1.1, -0.5, 0.5, -1.6] },
];
const ORDER = [2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5];

function person(session: Session, id: string, score: number): Person {
  return {
    session,
    subjectid: id,
    trials: ORDER.map((setSize, i) => {
      const s = Math.min(setSize, score);
      return { session, subjectid: id, trial: i + 1, setSize, scoreCumulative: s, scoreEvents: s, judgmentsCorrect: setSize, judgmentsLate: 0, deadlineMs: 2000 };
    }),
  };
}

describe("report-only correlations", () => {
  it("computes Pearson's r and the percentile points by hand", () => {
    expect(pearson([1, 2, 3], [1, 2, 4])).toBeCloseTo(3 / Math.sqrt(2 * (14 / 3)), 12);
    expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1, 12);
    // 40 values 0..39, level 0.95: t = floor(0.025·40) = 1 → sorted[1] and sorted[38].
    expect(percentileInterval(Array.from({ length: 40 }, (_, i) => 39 - i))).toEqual({ lo: 1, hi: 38 });
  });

  it("pairs only ids present in both sessions", () => {
    const a = new Map([["1", 0.1], ["2", 0.2], ["3", 0.3]]);
    const b = new Map([["3", 3], ["1", 1], ["9", 9]]);
    expect(paired(a, b)).toEqual({ ids: ["1", "3"], x: [0.1, 0.3], y: [1, 3] });
    const selected = [
      person("online", "1", 2), person("online", "2", 3), person("online", "3", 5),
      person("L1", "1", 1), person("L1", "2", 4), person("L1", "3", 5), person("L1", "4", 0),
      person("L2", "1", 2), person("L2", "3", 4), person("L2", "4", 1),
    ];
    const { retest, onlineLab } = retestCorrelations(items, selected);
    expect(retest.n).toBe(3); // ids 1, 3, 4
    expect(onlineLab.n).toBe(3); // ids 1, 2, 3
    const eaps = (s: Session) => personEaps(items, selected.filter((p) => p.session === s));
    const l1 = eaps("L1");
    const l2 = eaps("L2");
    expect(retest.r).toBeCloseTo(pearson(["1", "3", "4"].map((id) => l1.get(id) as number), ["1", "3", "4"].map((id) => l2.get(id) as number)), 12);
  });

  it("gives intervals reproducible from the seed", () => {
    const x = Array.from({ length: 50 }, (_, i) => Math.sin(i));
    const y = x.map((v, i) => v + 0.5 * Math.cos(3 * i));
    const first = correlationWithInterval(x, y, "test:", 200);
    expect(correlationWithInterval(x, y, "test:", 200)).toEqual(first);
    expect(first.lo).toBeLessThanOrEqual(first.r);
    expect(first.hi).toBeGreaterThanOrEqual(first.r);
    expect(correlationWithInterval(x, y, "other:", 200)).not.toEqual(first);
  });

  it("reads ds-002 columns by header and checks the sums of the 12 scores", () => {
    const sheet: Sheet = new Map([
      ["A1", "ID LAB"], ["B1", "ONLINE_SYMSPAN_totalcorrectsquares"], ["C1", "ONLINE_OSPAN_totalcorrectletters"],
      ["A2", "1"], ["B2", "24"], ["C2", "50"],
      ["A3", "2"], ["B3", "30"], ["C3", ""],
      ["A4", "3"], ["C4", "40"],
    ]);
    expect([...linkColumn(sheet, "ONLINE_OSPAN_totalcorrectletters")]).toEqual([["1", 50], ["3", 40]]);
    expect(() => linkColumn(sheet, "missing")).toThrow(/0 columns/);
    // Person 1 scores min(k, 2) on each trial: 2·12 = 24; person 2: 2+2+2+3·3+4·3+5·3 = 44 ≠ 30.
    expect(consistency([person("online", "1", 2), person("online", "2", 5), person("online", "7", 1)], sheet)).toEqual({
      linked: 2,
      equal: 1,
      different: 1,
      missing: 1,
      maxAbsDifference: 12,
    });
  });

  it("changes no condition and no data file", () => {
    const committed = readEstimates();
    const base = generate({ estimates: committed });
    const report = committed.report;
    expect(report).not.toBeNull();
    const altered = {
      ...committed,
      report: report && { ...report, retest: { ...report.retest, r: -0.99, lo: -1, hi: -0.9 }, ospan: { ...report.ospan, r: 0 }, onlineLab: { ...report.onlineLab, r: 0.01 } },
    };
    expect(generate({ estimates: altered }).files).toEqual(base.files);
    expect(generate({ estimates: { ...committed, report: null } }).files).toEqual(base.files);
  });
});
