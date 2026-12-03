import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkD1,
  checkD2,
  d2Rows,
  DATASET_DIR,
  num,
  parseSampleItem,
  predictedDifficulty,
  qKey,
  readDifficulties,
  readItemModels,
  readTable,
  readQMatrix,
  readSample,
  readWeights,
} from "./dataset.ts";
import { COLUMNS, FILES } from "./extract.ts";
import { D1, SCORED_MODELS } from "./rule.ts";

const committed = (name: string) => readFileSync(new URL(name, DATASET_DIR), "utf8");

describe("ds-008 as committed", () => {
  it("D1: has the published shape", () => {
    expect(checkD1()).toEqual([]);
    const items = readDifficulties();
    expect(items.map((i) => i.item)).toEqual(Array.from({ length: D1.ITEM_ROWS }, (_, k) => k + 1));
    expect(readQMatrix().size).toBe(13);
  });

  it("D2: the prediction from Tables 4 and 6 matches Table 8's printed LLTM columns on every row", () => {
    expect(checkD2()).toEqual([]);
    const rows = d2Rows();
    expect(rows).toHaveLength(2 * D1.ITEM_ROWS);
    // Rounding of the printed weights leaves differences of at most 0.01.
    expect(Math.max(...rows.map((r) => Math.abs(r.difference)))).toBeLessThanOrEqual(0.01 + 1e-9);
  });

  it("models sharing a Q row (6/7, 9/11, 12/13) share their printed predictions and SEs", () => {
    const q = readQMatrix();
    const items = readDifficulties();
    for (const [a, b] of [
      [6, 7],
      [9, 11],
      [12, 13],
    ] as const) {
      expect(qKey(q.get(a)!)).toBe(qKey(q.get(b)!));
      const pick = (m: number) => {
        const i = items.find((x) => x.model === m)!;
        return [i.lltm, i.lltmBootstrapSe, i.lltmE, i.lltmEBootstrapSe];
      };
      expect(pick(a)).toEqual(pick(b));
    }
    // Every item of a model carries the same printed LLTM values.
    for (const m of SCORED_MODELS) {
      const rows = items.filter((i) => i.model === m);
      expect(new Set(rows.map((i) => `${i.lltm}|${i.lltmBootstrapSe}|${i.lltmE}|${i.lltmEBootstrapSe}`)).size).toBe(1);
    }
  });

  it("Table 6: both models, person variance, and the item error only in LLTM + ε", () => {
    const w = readWeights();
    expect(w.lltm.constant).toBe(4.77);
    expect(w.lltm.personVariance).toBe(1.19);
    expect(w.lltm.itemVariance).toBeNull();
    expect(w.lltm_e.itemVariance).toBe(1.03);
  });

  it("Table 2: 13 item models whose sample items parse into shown terms and one or two answers", () => {
    const models = readItemModels();
    expect(models.map((m) => m.model)).toEqual(Array.from({ length: 13 }, (_, k) => k + 1));
    for (const m of models) {
      const { shown, answer } = parseSampleItem(m.sampleItem);
      expect(shown.length).toBeGreaterThanOrEqual(4);
      expect([1, 2]).toContain(answer.length);
      expect(m.example.startsWith("Example: ")).toBe(true);
    }
    expect(parseSampleItem("1 10 2 20 3 30 (4) (40)")).toEqual({ shown: [1, 10, 2, 20, 3, 30], answer: [4, 40] });
  });

  it("Table 3: 570 people; gender and nationality add up to each form, education as printed", () => {
    const rows = readSample();
    const formN = { A: 396, B: 174 };
    for (const form of ["A", "B"] as const) {
      const own = rows.filter((r) => r.form === form);
      expect(new Set(own.map((r) => r.formN))).toEqual(new Set([formN[form]]));
      const total = (group: string) => own.filter((r) => r.group === group).reduce((s, r) => s + r.n, 0);
      expect(total("Gender")).toBe(formN[form]);
      expect(total("Nationality")).toBe(formN[form]);
      // Form A's printed education counts sum to 386, ten short of 396 (ds-008/NOTICE.md).
      expect(total("Education")).toBe(form === "A" ? 386 : 174);
    }
    const count = (group: string, category: string) =>
      rows.filter((r) => r.group === group && r.category === category).reduce((s, r) => s + r.n, 0);
    expect(formN.A + formN.B).toBe(570);
    expect(count("Nationality", "American")).toBe(483);
    expect(count("Gender", "Female")).toBe(391);
  });

  it("Table 3: each printed percentage is its count over the form's n, to the printed rounding", () => {
    for (const r of readSample()) {
      const exact = (100 * r.n) / r.formN;
      // Printed with one decimal (or none, as "26"); the NOTICE lists Form B's 42 → 23.6% as printed (exact 24.1).
      const tolerance = r.n === 42 && r.form === "B" ? 0.6 : 0.06;
      expect(Math.abs(exact - r.percent), `${r.form} ${r.group} ${r.category}`).toBeLessThanOrEqual(tolerance);
    }
    const printedAsListed = readSample().find((r) => r.form === "B" && r.n === 42);
    expect(printedAsListed?.percent).toBe(23.6);
  });

  it("Table 6: standard errors and significance marks as printed", () => {
    const rows = readTable(FILES.weights, COLUMNS.weights);
    const row = (model: string, parameter: string) => rows.find((r) => r[0] === model && r[2] === parameter) ?? [];
    expect(row("lltm", "constant").slice(3, 6)).toEqual(["4.77", "0.16", "***"]);
    expect(row("lltm_e", "AOS").slice(3, 6)).toEqual(["0.37", "0.58", ""]);
    expect(row("lltm_e", "PS").slice(3, 6)).toEqual(["-1.83", "0.59", "**"]);
    expect(row("lltm_e", "PCP").slice(3, 6)).toEqual(["-4.28", "0.69", "***"]);
  });
});

const predictedFor = (model: number) => predictedDifficulty(readQMatrix().get(model)!, readWeights().lltm_e).toFixed(2);

describe("the readers refuse malformed input", () => {
  const difficulties = committed(FILES.difficulties);
  const lines = (text: string) => text.split("\n");

  it("readTable: wrong header or field count", () => {
    expect(() => readTable(FILES.qMatrix, COLUMNS.qMatrix, committed(FILES.qMatrix).replace("AOS", "XXX"))).toThrow(
      "ds-008/q-matrix.csv: unexpected header",
    );
    expect(() => readTable(FILES.qMatrix, COLUMNS.qMatrix, "")).toThrow("unexpected header");
    const short = lines(committed(FILES.qMatrix));
    short[2] = "2,0,0";
    expect(() => readTable(FILES.qMatrix, COLUMNS.qMatrix, short.join("\n"))).toThrow("row 3 has 3 fields");
  });

  it("num: a non-numeric field", () => {
    expect(() => num("f", "x")).toThrow('ds-008/f: "x" is not a number');
    expect(() => num("f", undefined)).toThrow("is not a number");
    expect(() => num("f", "1e3")).toThrow("is not a number");
    expect(num("f", "-2.5")).toBe(-2.5);
    const bad = lines(difficulties);
    bad[1] = "1,3,-2.6x,0.18,-2.46,0.07,-2.60,0.34";
    expect(() => readDifficulties(bad.join("\n"))).toThrow('"-2.6x" is not a number');
  });

  it("readSample: a form other than A or B", () => {
    expect(() => readSample(committed(FILES.sample).replace("\nA,", "\nC,"))).toThrow('form "C"');
  });

  it("readQMatrix: a value other than 0 or 1", () => {
    const q = lines(committed(FILES.qMatrix));
    q[1] = "1,0,2,0,0,0";
    expect(() => readQMatrix(q.join("\n"))).toThrow('ds-008/q-matrix.csv: "2"');
  });

  it("readWeights: a row count other than one", () => {
    const text = committed(FILES.weights);
    const without = lines(text).filter((l) => !l.startsWith("lltm,fixed,PS,"));
    expect(() => readWeights(without.join("\n"))).toThrow("lltm PS: 0 rows");
    const twice = `${text}lltm,fixed,PS,-1.53,0.07,***,,\n`.split("\n");
    expect(() => readWeights(twice.join("\n"))).toThrow("lltm PS: 2 rows");
  });

  it("parseSampleItem: a token that is neither a shown term nor a bracketed answer", () => {
    expect(() => parseSampleItem("1 2 x (3)")).toThrow('sample item "1 2 x (3)"');
    expect(() => parseSampleItem("1 2 (3")).toThrow("sample item");
  });
});

describe("D1 and D2 fail on altered tables", () => {
  it("D1 reports a missing row, a wrong count and a merged Q row", () => {
    const items = readDifficulties();
    expect(checkD1(items.slice(1))).toEqual([
      "Table 8 has 48 item rows, expected 49",
      "items per model 4,3,5,4,5,4,5,5,5,3,5, expected 5,3,5,4,5,4,5,5,5,3,5",
    ]);
    const q = new Map(readQMatrix());
    q.set(10, q.get(5)!);
    expect(checkD1(items, q)).toEqual(["7 distinct Q rows over models 3–13, expected 8"]);
  });

  it("D1 reports an item outside models 3–13", () => {
    const first = readDifficulties()[0]!;
    const items = readDifficulties().map((i) => (i.item === first.item ? { ...i, model: 2 } : i));
    const perModel = SCORED_MODELS.map((m) => items.filter((i) => i.model === m).length).join(",");
    expect(checkD1(items)).toEqual([
      `items per model ${perModel}, expected ${D1.ITEMS_PER_MODEL.join(",")}`,
      "Table 8 has an item outside models 3–13",
    ]);
  });

  it("D1 names a scored model without a Q row instead of counting it as a distinct row", () => {
    const q = new Map(readQMatrix());
    q.delete(7);
    expect(checkD1(readDifficulties(), q)).toEqual(["Q-matrix has 12 rows, expected 13", "Q-matrix has no row for model 7"]);
    q.delete(3);
    expect(checkD1(readDifficulties(), q)).toEqual([
      "Q-matrix has 11 rows, expected 13",
      "Q-matrix has no row for model 3, 7",
      "7 distinct Q rows over models 3–13, expected 8",
    ]);
  });

  it("D2 treats a NaN printed value as a failure", () => {
    const items = readDifficulties().map((i) => (i.item === 1 ? { ...i, lltmE: NaN } : i));
    expect(checkD2(d2Rows(items))).toEqual([`model ${items[0]!.model} lltm_e: predicted ${predictedFor(items[0]!.model)}, printed NaN`]);
  });

  it("D2 reports a printed value off by more than 0.02", () => {
    const items = readDifficulties().map((i) => (i.item === 23 ? { ...i, lltmE: i.lltmE + 0.05 } : i));
    expect(checkD2(d2Rows(items))).toEqual(["model 8 lltm_e: predicted 0.02, printed 0.06"]);
  });

  it("predictedDifficulty is −(constant + Σ q·w)", () => {
    const w = readWeights().lltm_e;
    expect(predictedDifficulty(readQMatrix().get(3)!, w)).toBeCloseTo(-(5.32 + 0.37 - 3.09), 12);
  });
});
