import { existsSync, readFileSync } from "node:fs";
import * as v from "valibot";
import { beforeAll, describe, expect, it } from "vitest";
import { CorrectionFileSchema, ItemsFileSchema, ModelSchema, ScaleSchema } from "../src/core/data/schemas.ts";
import { correctEstimate } from "../src/core/irt/correction.ts";
import { estimateNormed, withoutAllowance } from "../src/core/norms/norms.ts";
import { formLength } from "../src/core/session/engine.ts";
import { formatValue, minimumCoverage, readPrecisionRecord } from "./correction/precision-record.ts";
import { VALIDATION_REPLICATIONS, coverageFloor } from "./correction/validate.ts";
import { markdownSection } from "./markdown-section.ts";
import { readRecord as readSeriesRecord, type DesignRecord } from "./series/design.ts";
import { CRITERIA as SERIES_CRITERIA } from "./series/rule.ts";
import { ACCEPTANCE as SSPAN_ACCEPTANCE } from "../src/core/symmetry-span/acceptance.ts";
import type { CalibrationRecord as SymmetrySpanCalibration } from "./symmetry-span/calibration.ts";
import { readEstimates as readSymmetrySpanEstimates } from "./symmetry-span/estimates.ts";
import type { GenerationRecord as SymmetrySpanRecord } from "./symmetry-span/generate.ts";
import { ACCEPTANCE as MROT_ACCEPTANCE } from "../src/core/mental-rotation/acceptance.ts";
import type { CalibrationRecord as MentalRotationCalibration } from "./mental-rotation/calibration.ts";
import { readEstimates as readMentalRotationEstimates } from "./mental-rotation/estimates.ts";
import type { GenerationRecord as MentalRotationRecord } from "./mental-rotation/generate.ts";
import { ACCEPTANCE as SC_ACCEPTANCE } from "../src/core/symbol-coding/acceptance.ts";
import { ACCEPTANCE as VOCAB_ACCEPTANCE, MAX_FAILED_REFIT_SHARE as VOCAB_MAX_FAILED } from "../src/core/vocabulary/acceptance.ts";
import { readEstimates as readVocabularyEstimates } from "./vocabulary/estimates.ts";
import { CALIBRATION as VOCAB_CALIBRATION } from "./vocabulary/rule.ts";
import type { buildRecord as buildSymbolCodingRecord } from "./symbol-coding/generate.ts";
import { analyse, type Analysis } from "./validation/analysis.ts";

const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const json = (name: string): unknown => JSON.parse(read(name));

const REPORT_PATH = "docs/reference/technical-report.md";
const report = read(REPORT_PATH);
const readiness = read("docs/design/iq-readiness.md");
const notes = read("docs/reference/research-notes.md");

const items = v.parse(ItemsFileSchema, json("public/data/items.v1.json"));
const model = v.parse(ModelSchema, json("public/data/model.v1.json"));
const scale = v.parse(ScaleSchema, json("public/data/scale.v1.json"));
const correction = v.parse(CorrectionFileSchema, json("public/data/correction.v1.json"));
const manifest = json("public/data/manifest.json") as { dataVersion: string };
const record = readPrecisionRecord();
const series = readSeriesRecord() as DesignRecord;
const sspan = readSymmetrySpanEstimates();
const sspanRecord = json("tools/symmetry-span/generation-record.json") as SymmetrySpanRecord;
const sspanCal = json("tools/symmetry-span/calibration-record.json") as SymmetrySpanCalibration;
const mrot = readMentalRotationEstimates();
const mrotRecord = json("tools/mental-rotation/generation-record.json") as MentalRotationRecord;
const mrotCal = json("tools/mental-rotation/calibration-record.json") as MentalRotationCalibration;
const vocab = readVocabularyEstimates();
const vocabRecord = json("tools/vocabulary/generation-record.json") as {
  reliability: number;
  bias: { theta: number; bias: number }[];
  coverage: { worst: number; worstTheta: number };
  short: { reliability: number; coverage: { worst: number; worstTheta: number }; open: { either: number } };
};
const composite = json("public/data/composite/model.v1.json") as { components: string[]; weights: Record<string, { standard: number; short?: number }>; rho: number; rhoRange: [number, number]; tau: number };
const vocabCal = json("tools/vocabulary/calibration-record.json") as {
  calibration: { rejectA1: number; rejectA2: number; maxRejectShare: number };
  power: Record<"A1" | "A2", { rejectA1: number; rejectA2: number }>;
};
const scRecord = json("tools/symbol-coding/generation-record.json") as ReturnType<typeof buildSymbolCodingRecord>;
const data = { items, model };

const norms = scale.norms;
if (!norms) throw new Error("scale.v1.json has no norms");
const reference = (id: "jp" | "us") => {
  const r = norms.references.find((x) => x.id === id);
  if (!r) throw new Error(`no reference ${id}`);
  return r;
};

/** The section without its heading line's text. */
const section = (text: string, heading: string) => markdownSection(text, heading, false);

/** Rows of the first Markdown table in `text`, as trimmed cells, without the header and the rule. */
function tableRows(text: string): string[][] {
  const lines = text.split("\n");
  const first = lines.findIndex((l) => l.startsWith("|"));
  if (first < 0) return [];
  const rows: string[][] = [];
  for (let i = first + 2; i < lines.length && lines[i]?.startsWith("|"); i++) {
    rows.push(
      (lines[i] ?? "")
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim()),
    );
  }
  return rows;
}

/** The four criteria tables of iq-readiness.md and the report's, by the same order. */
const TABLES = [
  { readiness: "## 裏付けのある推定（当面の目標）", report: "### 当面の目標" },
  { readiness: "## 呼称の解禁: 共通の基準", report: "### 共通の基準" },
  { readiness: "## 道筋 A: NORYTHIA の問題を受けた標本", report: "### 道筋 A" },
  { readiness: "## 道筋 B: 公開データだけの道筋", report: "### 道筋 B" },
] as const;
const CURRENT_STATE = "今の状態";

const VERDICTS = ["達成", "未達", "未達（証拠なし）", "未達（探索を記録済み）", "一部だけ", "手続きの定め", "維持"] as const;
type Verdict = (typeof VERDICTS)[number];

/** The verdict of every row, fixed in the plan of #15. */
const VERDICT_MAP: Record<(typeof TABLES)[number]["report"], Record<string, Verdict>> = {
  "### 当面の目標": {
    見込み幅: "未達",
    橋渡しの領域: "未達",
    区間: "未達",
    縮み: "達成",
    再現: "達成",
    項目の同等性: "未達（探索を記録済み）",
    独立した確認: "未達（探索を記録済み）",
  },
  "### 共通の基準": {
    判定の規則: "未達",
    尺度: "達成",
    標準化: "未達（証拠なし）",
    項目: "未達（証拠なし）",
    信頼性: "未達（証拠なし）",
    信頼性の条件: "未達（証拠なし）",
    妥当性: "未達（証拠なし）",
    公平性: "未達（証拠なし）",
    実施条件: "未達",
    版: "手続きの定め",
    範囲: "手続きの定め",
    文書化: "未達",
    表示の根拠: "未達",
    対象外: "維持",
  },
  "### 道筋 A": {
    証拠の出どころ: "未達（証拠なし）",
    標本: "未達（証拠なし）",
    収集の前提: "手続きの定め",
  },
  "### 道筋 B": {
    データの条件: "一部だけ",
    個人の情報: "一部だけ",
    出どころ: "未達",
    独立の確かめ方: "未達",
    データの選び方: "未達",
    項目: "未達（証拠なし）",
    標準化: "未達（証拠なし）",
    つなぎ: "未達",
    信頼性: "未達（証拠なし）",
    妥当性: "未達",
    公平性: "未達（証拠なし）",
    実施条件: "未達",
    独立した確認: "未達（証拠なし）",
  },
};

/** The report's verdict of `name` in the table under `heading`. */
function verdictOf(heading: (typeof TABLES)[number]["report"], name: string): string | undefined {
  return tableRows(section(report, heading)).find((r) => r[0] === name)?.[1];
}

const SUMMARY_EN =
  "Evidence so far: an interim technical report ([`docs/reference/technical-report.md`](./docs/reference/technical-report.md), in Japanese) judges every criterion for the name against the evidence available today. None of the criteria that need human responses is met. Reliability is model-based, from simulation; there is no human data from NORYTHIA's own drawings, no retest, no factor analysis, no fairness analysis and no Japanese norm sample.";
const SUMMARY_JA =
  "これまでの証拠: 技術資料（中間版、[`docs/reference/technical-report.md`](./docs/reference/technical-report.md)）が、名称の受け入れ基準の各行を、今ある証拠に照らして判定しています。人の回答が要る基準は、一つも満たしていません。信頼性はシミュレーションによるモデルの上の値で、NORYTHIA の描画への人の回答、再検査、因子分析、公平性の分析、日本の基準の標本はありません。";

const RANKING_WORDS = ["順位", "ランキング", "優越", "優劣", "優秀", "劣る", "勝る", "格付け"];

describe("technical report", () => {
  let a: Analysis;
  beforeAll(() => {
    a = analyse({ bootstrapReps: 20 });
  }, 120_000);

  it("main figures: every row is rebuilt from its source and matched as a whole line, each label once", () => {
    const f = (x: number, d: number) => formatValue(x, d);
    const u = (x: number, d: number) => formatValue(x, d, "unicode");
    const n = (x: number) => x.toLocaleString("en-US");
    const m = record.marginal;
    const PR = "`tools/correction/precision-record.json`";
    const AN = "（`tools/validation/analysis.ts`）";
    const low = (form: "standard" | "short") => {
      const r = minimumCoverage(record, form);
      return `${f(r.coverage, 3)}（θ = ${u(r.theta, 2)}）`;
    };
    const validity = (name: string) => {
      const r = a.validity.find((x) => x.name === name)?.rSum;
      if (!r) throw new Error(`no validity ${name}`);
      return `${f(r.estimate, 3)}（${f(r.lo, 3)}〜${f(r.hi, 3)}）`;
    };
    const alpha = (name: string) => {
      const r = a.reliability.find((x) => x.name === name);
      if (!r) throw new Error(`no reliability ${name}`);
      return f(r.alpha.estimate, 3);
    };
    const itemsOf = (name: string) => a.reliability.find((x) => x.name === name)?.items;
    const flaggedCount = (units: readonly { flagged: boolean }[]) => units.filter((x) => x.flagged).length;
    const override = json("tools/items/reestimated-clones.json") as { units: string[]; clones: unknown[] };
    const jp = reference("jp");
    const us = reference("us");
    const chain = norms.chain;
    const templates = new Set(items.items.map((i) => i.source.template)).size;
    const SR = "`tools/series/design-record.json`";
    const longest = series.steps.reduce((x, y) => (y.items > x.items ? y : x));
    const SE = "`tools/symmetry-span/estimates.json`";
    const SG = "`tools/symmetry-span/generation-record.json`";
    const SA = "`ACCEPTANCE`（`src/core/symmetry-span/acceptance.ts`）";
    const SC = "`tools/symmetry-span/calibration-record.json`";
    const ME = "`tools/mental-rotation/estimates.json`";
    const MG = "`tools/mental-rotation/generation-record.json`";
    const MA = "`ACCEPTANCE`（`src/core/mental-rotation/acceptance.ts`）";
    const MC = "`tools/mental-rotation/calibration-record.json`";
    const CG = "`tools/symbol-coding/generation-record.json`";
    const CA = "`ACCEPTANCE`（`src/core/symbol-coding/acceptance.ts`）";
    const VE = "`tools/vocabulary/estimates.json`";
    const VG = "`tools/vocabulary/generation-record.json`";
    const VA = "`ACCEPTANCE`（`src/core/vocabulary/acceptance.ts`）";
    const VC = "`tools/vocabulary/calibration-record.json`";
    const CM = "`public/data/composite/model.v1.json`";
    const compositeWeight = (id: string) => {
      const w = composite.weights[id];
      if (!w) throw new Error(`no weight for ${id}`);
      return w.short === undefined ? f(w.standard, 1) : `${f(w.short, 1)}／${f(w.standard, 1)}`;
    };
    const scCondition = (id: "A1" | "A2" | "A3") => {
      const c = scRecord.conditions.find((x) => x.id === id);
      if (!c) throw new Error(`no condition ${id}`);
      return c.unrounded;
    };

    // The forms behind the labels A, B, C: the per-form rows of #49, in order, by item count.
    expect(a.reliability.map((r) => [r.name, r.items])).toEqual([
      ["shortform/1", 12],
      ["shortform/2", 12],
      ["shortform/3", 12],
      ["longform/1", 24],
      ["longform/2", 24],
    ]);

    const rows: [string, string, string][] = [
      ["通常版の θ* の周辺信頼性", f(m.standard.reliability, 3), PR],
      ["短縮版の θ* の周辺信頼性", f(m.short.reliability, 3), PR],
      ["通常版の周辺信頼性の SE", f(m.standard.reliabilitySe, 4), PR],
      ["短縮版の周辺信頼性の SE", f(m.short.reliabilitySe, 4), PR],
      ["通常版の θ* の RMSE", f(m.standard.rmse, 3), PR],
      ["短縮版の θ* の RMSE", f(m.short.rmse, 3), PR],
      ["通常版の周辺の被覆率", f(m.standard.coverage, 4), PR],
      ["短縮版の周辺の被覆率", f(m.short.coverage, 4), PR],
      ["通常版の固定の θ での被覆率の最小", low("standard"), PR],
      ["短縮版の固定の θ での被覆率の最小", low("short"), PR],
      ["被覆率の下限", f(coverageFloor(VALIDATION_REPLICATIONS), 4), "`coverageFloor`（`tools/correction/validate.ts`）"],
      [`Raven との相関（${itemsOf("shortform/1")} 問の検査の標本）`, validity("shortform"), `\`analyse().validity\`${AN}`],
      [`Raven との相関（${itemsOf("longform/1")} 問の検査の標本）`, validity("longform"), `\`analyse().validity\`${AN}`],
      ["元の 12 問の検査 A の α", alpha("shortform/1"), `\`analyse().reliability\`${AN}`],
      ["元の 12 問の検査 B の α", alpha("shortform/2"), `\`analyse().reliability\`${AN}`],
      ["元の 12 問の検査 C の α", alpha("shortform/3"), `\`analyse().reliability\`${AN}`],
      ["元の 24 問の検査 A の α", alpha("longform/1"), `\`analyse().reliability\`${AN}`],
      ["元の 24 問の検査 B の α", alpha("longform/2"), `\`analyse().reliability\`${AN}`],
      ["族 A の単位の数", n(a.familyA.units.length), `\`analyse().familyA\`${AN}`],
      ["族 A のずれが大きい単位", n(flaggedCount(a.familyA.units)), `\`analyse().familyA\`${AN}`],
      ["族 B の単位の数", n(a.familyB.units.length), `\`analyse().familyB\`${AN}`],
      ["族 B のずれが大きい単位", n(flaggedCount(a.familyB.units)), `\`analyse().familyB\`${AN}`],
      ["推定し直した単位", n(override.units.length), "`tools/items/reestimated-clones.json`"],
      ["推定し直した clone", n(override.clones.length), "`tools/items/reestimated-clones.json`"],
      ["日本の成人の基準の平均の誤差", f(jp.overall.meanSe, 4), "`scale.v1.json`"],
      ["日本の成人の基準の見込み幅", f(jp.allowance, 2), "`scale.v1.json`"],
      ["日本の成人の基準の見込み幅を除いた誤差", f(withoutAllowance(jp.overall, jp.allowance).meanSe, 4), "`scale.v1.json`、`withoutAllowance`"],
      ["米国の成人の基準の平均の誤差", f(us.overall.meanSe, 4), "`scale.v1.json`"],
      ["米国の成人の基準の見込み幅", f(us.allowance, 2), "`scale.v1.json`"],
      ["米国の成人の基準の見込み幅を除いた誤差", f(withoutAllowance(us.overall, us.allowance).meanSe, 4), "`scale.v1.json`、`withoutAllowance`"],
      ["項目バンクの問題数", n(items.items.length), "`items.v1.json`"],
      ["構造の数", n(templates), "`items.v1.json`"],
      ["通常版の問題数", n(formLength(data, "standard")), "`formLength`（`items.v1.json`、`model.v1.json`）"],
      ["短縮版の問題数", n(formLength(data, "short")), "`formLength`（`items.v1.json`、`model.v1.json`）"],
      ["較正の分析の対象（ds-004）", n(chain.calibration.n), "`scale.v1.json` の `chain.calibration`"],
      [`検証調査の分析の対象（ds-007 の ${itemsOf("shortform/1")} 問の検査の標本）`, n(a.persons.shortform.length), `\`analyse().persons\`${AN}`],
      [`検証調査の分析の対象（ds-007 の ${itemsOf("longform/1")} 問の検査の標本）`, n(a.persons.longform.length), `\`analyse().persons\`${AN}`],
      ["数列の課題の判定", series.outcome === "missed" ? "満たさない" : `満たす（k = ${series.chosenK}）`, SR],
      ["数列の課題の最大の問題数", n(longest.items), SR],
      ["数列の課題の θ* の周辺信頼性（最大の問題数）", f(longest.marginal.reliability, 3), SR],
      ["数列の課題の周辺信頼性の SE（最大の問題数）", f(longest.marginal.reliabilitySe, 4), SR],
      ["数列の課題の信頼性の下限", f(SERIES_CRITERIA.P1_RELIABILITY, 3), "`CRITERIA`（`tools/series/rule.ts`）"],
      ["数列の課題の問題の誤差がない場合の周辺信頼性（最大の問題数）", f(longest.variants.noError.reliability, 3), SR],
      ["数列の課題のモデル間の誤差の SD", f(series.components.tau, 3), SR],
      ["数列の課題のモデル内の誤差の SD", f(series.components.sigmaW, 3), SR],
      ["対称スパン課題の較正の標本", n(sspan.n), SE],
      ["対称スパン課題の組ごとの適合の p 値", f(sspan.conditions.A1.value, 3), SE],
      ["対称スパン課題の出現の交換可能性の p 値", f(sspan.conditions.A2.value, 3), SE],
      ["対称スパン課題の適合の p 値の下限", f(SSPAN_ACCEPTANCE.A1.threshold, 2), SA],
      ["対称スパン課題の θ* の周辺信頼性", f(sspanRecord.a3.reliability, 3), SG],
      ["対称スパン課題の信頼性の下限", f(SSPAN_ACCEPTANCE.A3.threshold, 2), SA],
      ["対称スパン課題の θ* の偏りの最大", f(sspanRecord.a4.maxAbsBias, 3), SG],
      ["対称スパン課題の偏りの上限", f(SSPAN_ACCEPTANCE.A4.threshold, 2), SA],
      ["対称スパン課題の固定の θ での被覆率の最小", `${f(sspanRecord.h7.minCoverage, 3)}（θ = ${u(sspanRecord.h7.at, 2)}）`, SG],
      ["対称スパン課題の区間の上の端が開く割合", f(sspanRecord.report.openUpper, 3), SG],
      ["対称スパン課題の適合の検査が誤って外す割合（大きいほう）", f(Math.max(sspanCal.calibration.A1.share, sspanCal.calibration.A2.share), 3), SC],
      ["対称スパン課題の誤って外す割合の上限", f(sspanCal.calibration.A1.bound, 3), SC],
      ["対称スパン課題の適合の検査の検出力（小さいほう）", f(Math.min(sspanCal.power.A1.matching.share, sspanCal.power.A2.matching.share), 2), SC],
      ["対称スパン課題の検出力の下限", f(sspanCal.power.A1.matching.bound, 2), SC],
      ["対称スパン課題の再検査の相関（参考）", sspan.report ? `${f(sspan.report.retest.r, 3)}（${f(sspan.report.retest.lo, 3)}〜${f(sspan.report.retest.hi, 3)}）` : "", SE],
      ["心的回転課題の較正の標本", n(mrot.n), ME],
      ["心的回転課題の組ごとの相関の適合の p 値", f(mrot.conditions.A1.value, 3), ME],
      ["心的回転課題のカテゴリの和の分布の適合の p 値", f(mrot.conditions.A2.value, 3), ME],
      ["心的回転課題の適合の p 値の下限", f(MROT_ACCEPTANCE.A1.threshold, 2), MA],
      ["心的回転課題の θ* の周辺信頼性", f(mrotRecord.a3.reliability, 3), MG],
      ["心的回転課題の信頼性の下限", f(MROT_ACCEPTANCE.A3.threshold, 2), MA],
      ["心的回転課題の θ* の偏りの最大", f(mrotRecord.a4.maxAbsBias, 3), MG],
      ["心的回転課題の偏りの上限", f(MROT_ACCEPTANCE.A4.threshold, 2), MA],
      ["心的回転課題の図の見込み幅（θ の標準偏差）", f(mrot.margin.sigmaDelta, 3), ME],
      ["心的回転課題の固定の θ での被覆率の最小", `${f(mrotRecord.h7.minCoverage, 3)}（θ = ${u(mrotRecord.h7.at, 2)}）`, MG],
      ["心的回転課題の適合の検査が誤って外す割合（大きいほう）", f(Math.max(mrotCal.calibration.A1.share, mrotCal.calibration.A2.share), 3), MC],
      ["心的回転課題の誤って外す割合の上限", f(mrotCal.calibration.A1.bound, 3), MC],
      ["心的回転課題の適合の検査の検出力（小さいほう）", f(Math.min(mrotCal.power.A1.matching.share, mrotCal.power.A2.matching.share), 2), MC],
      ["心的回転課題の検出力の下限", f(mrotCal.power.A1.matching.bound, 2), MC],
      ["符号置換課題の基準集団の人数", n(scRecord.pooled.n), CG],
      ["符号置換課題の移した再検査の相関", f(scRecord.error.published, 3), CG],
      ["符号置換課題の粗点の誤差の SD（数）", f(scRecord.error.semRaw.value, 3), CG],
      ["符号置換課題の区間の半幅（数）", f(scRecord.error.halfWidth.value, 3), CG],
      ["符号置換課題の全体の信頼性（広がりの比）", f(scCondition("A1"), 3), CG],
      ["符号置換課題の信頼性の下限", f(SC_ACCEPTANCE.A1.threshold, 2), CA],
      ["符号置換課題の二つの版の z の差の最大", `${f(scCondition("A2"), 3)}（x = ${scRecord.a2.at}）`, CG],
      ["符号置換課題の z の差の上限", f(SC_ACCEPTANCE.A2.threshold, 2), CA],
      ["符号置換課題の年齢層の信頼性の最小", f(scCondition("A3"), 3), CG],
      ["符号置換課題の区間の被覆率の最小", f(scRecord.h4.minCoverage.value, 3), CG],
      ["語彙の課題の較正の標本", n(vocab.n["1"] + vocab.n["2"]), VE],
      ["語彙の課題の組ごとの相関の適合の p 値", f(vocab.conditions.A1.value, 3), VE],
      ["語彙の課題の合計点の分布の適合の p 値", f(vocab.conditions.A2.value, 3), VE],
      ["語彙の課題の適合の p 値の下限", f(VOCAB_ACCEPTANCE.A1.threshold, 2), VA],
      ["語彙の課題の推定し直しの失敗の割合", f(vocab.conditions.A1.refits.failed / vocab.conditions.A1.refits.total, 3), VE],
      ["語彙の課題の失敗の割合の上限", f(VOCAB_MAX_FAILED, 2), VA],
      ["語彙の課題の θ* の周辺信頼性", f(vocabRecord.reliability, 3), VG],
      ["語彙の課題の信頼性の下限", f(VOCAB_ACCEPTANCE.A3.threshold, 2), VA],
      ["語彙の課題の θ* の偏りの最大", f(Math.max(...vocabRecord.bias.map((b) => Math.abs(b.bias))), 3), VG],
      ["語彙の課題の偏りの上限", f(VOCAB_ACCEPTANCE.A4.threshold, 2), VA],
      ["語彙の課題の固定の θ での被覆率の最小", `${f(vocabRecord.coverage.worst, 3)}（θ = ${u(vocabRecord.coverage.worstTheta, 2)}）`, VG],
      ["語彙の課題の適合の検査が誤って外す割合（大きいほう）", f(Math.max(vocabCal.calibration.rejectA1, vocabCal.calibration.rejectA2), 3), VC],
      ["語彙の課題の誤って外す割合の上限", f(vocabCal.calibration.maxRejectShare, 3), VC],
      ["語彙の課題の適合の検査の検出力（小さいほう）", f(Math.min(vocabCal.power.A1.rejectA1, vocabCal.power.A2.rejectA2), 2), VC],
      ["語彙の課題の検出力の下限", f(VOCAB_CALIBRATION.POWER_MIN_SHARE, 2), "`CALIBRATION`（`tools/vocabulary/rule.ts`）"],
      ["対称スパン課題の短縮版の θ* の周辺信頼性", u(sspanRecord.short.reliability, 3), SG],
      ["対称スパン課題の短縮版の固定の θ での被覆率の最小", `${f(sspanRecord.short.minCoverage, 3)}（θ = ${u(sspanRecord.short.at, 2)}）`, SG],
      ["対称スパン課題の短縮版の区間のどちらかの端が開く割合", f(sspanRecord.short.openEither, 3), SG],
      ["心的回転課題の短縮版の θ* の周辺信頼性", f(mrotRecord.short.reliability, 3), MG],
      ["心的回転課題の短縮版の固定の θ での被覆率の最小", `${f(mrotRecord.short.minCoverage, 3)}（θ = ${u(mrotRecord.short.at, 2)}）`, MG],
      ["心的回転課題の短縮版の区間のどちらかの端が開く割合", f(mrotRecord.short.openEither, 3), MG],
      ["語彙の課題の短縮版の θ* の周辺信頼性", f(vocabRecord.short.reliability, 3), VG],
      ["語彙の課題の短縮版の固定の θ での被覆率の最小", `${f(vocabRecord.short.coverage.worst, 3)}（θ = ${u(vocabRecord.short.coverage.worstTheta, 2)}）`, VG],
      ["語彙の課題の短縮版の区間のどちらかの端が開く割合", f(vocabRecord.short.open.either, 3), VG],
      ["合成する課題の数", n(composite.components.length), CM],
      ["合成での図形の課題の重み（短縮版／通常版）", compositeWeight("matrix"), CM],
      ["合成での対称スパン課題の重み（短縮版／通常版）", compositeWeight("symmetry-span"), CM],
      ["合成での心的回転課題の重み（短縮版／通常版）", compositeWeight("mental-rotation"), CM],
      ["合成での語彙の課題の重み（短縮版／通常版）", compositeWeight("vocabulary"), CM],
      ["合成での符号置換課題の重み", compositeWeight("symbol-coding"), CM],
      ["合成の課題どうしの相関（仮定）", `${f(composite.rho, 1)}（${f(composite.rhoRange[0], 1)}〜${f(composite.rhoRange[1], 1)}）`, CM],
      ["合成の基準集団のずれ（仮定、標準偏差の倍数）", f(composite.tau, 2), CM],
    ];

    const table = section(report, "## 主な数値");
    const lines = table.split("\n");
    for (const [label, value, source] of rows) {
      expect(lines, label).toContain(`| ${label} | ${value} | ${source} |`);
    }
    const labels = tableRows(table).map((r) => r[0]);
    expect(labels).toEqual(rows.map(([label]) => label));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("has no numeral outside the main figures, once the listed tokens and phrases are removed", () => {
    const lengths = [formLength(data, "standard"), formLength(data, "short"), ...a.reliability.map((r) => r.items)];
    const templates = new Set(items.items.map((i) => i.source.template)).size;
    const iq = norms.scores.iq;
    const tail = correction.method.tail;
    const ages = norms.references.map((r) => `${r.population.ageMin}〜${r.population.ageMax} 歳`);
    // Each phrase must still come from its source.
    expect(readiness).toContain("| 信頼性 | 版ごとに 0.90 以上。");
    expect(readiness).toContain("`overall.meanSe`（`scale.v1.json`、θ の単位）が 0.16 以下になる");
    expect(readiness).toContain("日本の 18 歳以上を代表する標本");
    expect(Math.round((1 - 2 * tail) * 100)).toBe(95);
    expect([iq.mean, iq.sd]).toEqual([100, 15]);
    expect(ages).toEqual(["16〜65 歳", "18〜64 歳"]);
    const phrases = [
      "0.90 以上",
      "0.16 以下",
      "18 歳以上",
      `約 ${Math.round((1 - 2 * tail) * 100)}%`,
      `平均 ${iq.mean}、標準偏差 ${iq.sd}`,
      ...ages,
      ...[...new Set(lengths)].map((x) => `${x} 問`),
      `${templates} 構造`,
    ];

    let text = report.replace(section(report, "## 主な数値"), "\n");
    text = text
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`[^`]*`/g, " ")
      .replace(/\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/#\d+/g, " ")
      .replace(/ds-\d{3}/g, " ")
      .replace(/\d{4}-\d{2}-\d{2}/g, " ")
      .replace(/3PL/g, " ")
      .replace(/N\(0, 1\)/g, " ");
    for (const p of phrases) text = text.split(p).join(" ");
    const left = text.split("\n").filter((l) => /[0-9０-９]/.test(l));
    expect(left).toEqual([]);
  });

  it("has one row per criterion of iq-readiness.md, in order, and the fixed verdict of each", () => {
    for (const t of TABLES) {
      const names = tableRows(section(readiness, t.readiness))
        .map((r) => r[0] ?? "")
        .filter((name) => name !== CURRENT_STATE);
      const rows = tableRows(section(report, t.report));
      expect(
        rows.map((r) => r[0]),
        t.report,
      ).toEqual(names);
      expect(Object.keys(VERDICT_MAP[t.report]), t.report).toEqual(names);
      for (const row of rows) {
        expect(VERDICTS as readonly string[], `${t.report} ${row[0]}`).toContain(row[1]);
        expect(row[1], `${t.report} ${row[0]}`).toBe(VERDICT_MAP[t.report][row[0] ?? ""]);
      }
    }
  });

  it("defines each verdict word once before the tables", () => {
    const summary = section(report, "## 判定のまとめ");
    for (const word of VERDICTS) {
      expect(summary.split("\n").filter((l) => l.startsWith(`- **${word}**: `)), word).toHaveLength(1);
    }
  });

  it("verdicts that follow the data", () => {
    const jp = reference("jp");
    const removed = withoutAllowance(jp.overall, jp.allowance).meanSe;
    expect(verdictOf("### 当面の目標", "見込み幅") === "未達").toBe(jp.allowance !== 0);
    expect(verdictOf("### 当面の目標", "区間") === "未達").toBe(jp.allowance !== 0 || removed > 0.16);

    expect(verdictOf("### 当面の目標", "縮み")).toBe("達成");
    expect(correction.forms.standard.items).toBe(formLength(data, "standard"));
    expect(correction.forms.short.items).toBe(formLength(data, "short"));

    expect(verdictOf("### 当面の目標", "再現")).toBe("達成");
    const pkg = json("package.json") as { scripts: Record<string, string> };
    expect(pkg.scripts["gen:norms"]).toBeDefined();
    expect(read("tools/norms/generate.test.ts")).toContain('it("committed scale matches generator output');

    expect(verdictOf("### 共通の基準", "尺度")).toBe("達成");
    expect([norms.scores.iq.mean, norms.scores.iq.sd]).toEqual([100, 15]);
    const estimate = correctEstimate(0, correction.forms.standard, correction.theta);
    const normed = estimateNormed(estimate, jp.overall, norms);
    expect(Number.isFinite(normed.iq.lo.value) && Number.isFinite(normed.iq.hi.value)).toBe(true);
    expect(normed.iq.lo.value).toBeLessThan(normed.iq.hi.value);
    expect(scale.normed).toBe(false);
    expect(verdictOf("### 共通の基準", "標準化")).not.toBe("達成");
    expect(verdictOf("### 共通の基準", "信頼性")).toBe("未達（証拠なし）");
    expect(verdictOf("### 共通の基準", "信頼性の条件")).toBe("未達（証拠なし）");
    expect(verdictOf("### 共通の基準", "文書化")).toBe("未達");

    const log = section(notes, "### 公開データの探索の記録");
    for (const t of TABLES) {
      for (const row of tableRows(section(report, t.report))) {
        if (row[1] === "未達（探索を記録済み）") expect(log, row[0]).toContain(`  - 目標: ${row[0]}\n`);
      }
    }
  });

  it("quotes the stage status and both 今の状態 cells as iq-readiness.md has them", () => {
    const status = /^段階の状態: (.+)$/m.exec(readiness)?.[1];
    expect(status).toBeDefined();
    expect(report).toContain(`> 段階の状態: ${status}`);
    for (const heading of [TABLES[2].readiness, TABLES[3].readiness]) {
      const cell = tableRows(section(readiness, heading)).find((r) => r[0] === CURRENT_STATE)?.[1];
      expect(cell, heading).toBeDefined();
      expect(report).toContain(`「今の状態」は、「${cell}」です。`);
    }
    expect(status).toBe("未達");
    const required = tableRows(section(readiness, TABLES[0].readiness)).filter((r) => r[1] === "必須");
    expect(required.length).toBeGreaterThan(0);
    expect(required.some((r) => verdictOf("### 当面の目標", r[0] ?? "") !== "達成")).toBe(true);
  });

  it("is the interim edition of the shipped dataVersion", () => {
    expect(report).toContain("中間版");
    const version = /`dataVersion` `([^`]+)`/.exec(report)?.[1];
    expect(version).toBe(manifest.dataVersion);
  });

  it("has no ranking word and no email-shaped string", () => {
    for (const [name, text] of [
      [REPORT_PATH, report],
      ["SUMMARY_EN", SUMMARY_EN],
      ["SUMMARY_JA", SUMMARY_JA],
    ] as const) {
      for (const word of RANKING_WORDS) expect(text.includes(word), `${word} in ${name}`).toBe(false);
    }
    expect(report).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  });

  it("README summaries", () => {
    expect(read("README.md")).toContain(SUMMARY_EN);
    // The Japanese README carries the Japanese summary only.
    expect(read("README.ja.md")).not.toContain(SUMMARY_EN);
    expect(read("README.ja.md")).toContain(SUMMARY_JA);
    for (const word of ["interim", "model-based", "no human data"]) expect(SUMMARY_EN).toContain(word);
    for (const word of ["中間版", "シミュレーション", "人の回答"]) expect(SUMMARY_JA).toContain(word);
    expect(SUMMARY_EN).not.toMatch(/[0-9]/);
    expect(SUMMARY_JA).not.toMatch(/[0-9０-９]/);
  });

  it("links resolve, and the indexes link to the report", () => {
    const targets = [...report.matchAll(/\]\((\.\.?\/[^)\s]*)\)/g)].map((m) => (m[1] ?? "").replace(/#.*$/, ""));
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) expect(existsSync(new URL(`../docs/reference/${target}`, import.meta.url)), target).toBe(true);
    expect(read("docs/README.md")).toContain("](./reference/technical-report.md)");
    expect(read("docs/reference/README.md")).toContain("](./technical-report.md)");
    for (const name of ["AGENTS.md", "README.md", "README.ja.md"]) expect(read(name), name).toContain("docs/reference/technical-report.md");
  });
});
