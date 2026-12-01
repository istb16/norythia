import {
  MARGINAL_REPLICATIONS,
  PRECISION_BASELINE,
  PRECISION_MARGIN,
  PRECISION_SE_FACTOR,
  RELIABILITY_BATCHES,
  REPORT_THETA,
  VALIDATION_REPLICATIONS,
  VALIDATION_THETA,
  boundFailures,
  continuationRun,
  coverageFloor,
  fixedRun,
  makeValidator,
  marginalRun,
  precisionFailures,
  type FixedRow,
} from "./validate.ts";

// Usage: node tools/correction/validate-cli.ts
// Simulates sessions through the shipped selection rule with seeds apart from
// the tables', scores them through the committed
// public/data/correction.v1.json and prints the tables for
// docs/reference/research-notes.md. Exits non-zero when a pre-registered bound
// or the strict precision criterion (#44) fails.
const started = performance.now();
const val = makeValidator();

const f = (x: number, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : "—");
const table = (head: string[], rows: string[][]) =>
  [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

function printFixed(title: string, rows: readonly FixedRow[]) {
  for (const form of ["standard", "short"] as const) {
    console.log(`\n### ${title}: ${form}\n`);
    console.log(
      table(
        ["θ", "EAP の平均", "表の m(θ)", "EAP の偏り", "θ* の偏り", "θ* の偏り（中央値）", "θ* の RMSE", "被覆率", "旧区間の被覆率", "有限の区間", "平均の幅", "値の旗", "下が開く", "上が開く", "空（下）", "空（上）"],
        rows
          .filter((r) => r.form === form)
          .map((r) => [
            String(r.theta),
            f(r.eapMean),
            r.onNode ? f(r.tableMean) : `(${f(r.tableMean)})`,
            f(r.eapBias),
            f(r.bias),
            f(r.medianBias),
            f(r.rmse),
            f(r.coverage, 4),
            f(r.oldCoverage, 4),
            f(r.finite),
            f(r.meanWidth, 2),
            f(r.flagged),
            f(r.openLower),
            f(r.openUpper),
            f(r.emptyBelow),
            f(r.emptyAbove),
          ]),
      ),
    );
  }
}

const fixed = fixedRun(val, VALIDATION_THETA, VALIDATION_REPLICATIONS);
printFixed(`固定の θ（各 ${VALIDATION_REPLICATIONS} 回）`, fixed);
console.log(`\n被覆率の下限（N = ${VALIDATION_REPLICATIONS}）: ${coverageFloor(VALIDATION_REPLICATIONS).toFixed(4)}`);

const marginal = marginalRun(val, MARGINAL_REPLICATIONS);
console.log(`\n### θ ~ N(0, 1)（各 ${MARGINAL_REPLICATIONS} 回）\n`);
console.log(
  table(
    ["版", "θ* の偏り", "θ* の RMSE", "EAP の RMSE", "被覆率", "旧区間の被覆率", "有限の区間", "平均の幅", "値の旗", "下が開く", "上が開く", "表の範囲の外"],
    marginal.map((r) => [
      r.form,
      f(r.bias),
      f(r.rmse),
      f(r.eapRmse),
      f(r.coverage, 4),
      f(r.oldCoverage, 4),
      f(r.finite),
      f(r.meanWidth, 2),
      f(r.flagged),
      f(r.openLower),
      f(r.openUpper),
      f(r.outsideTable, 5),
    ]),
  ),
);
console.log(`\n### 周辺信頼性と傾き（θ ~ N(0, 1)）\n`);
console.log(
  table(
    ["版", "推定値", "1 − E[(推定値 − θ)²]/Var(θ)", "corr(推定値, θ)²", "傾き"],
    marginal.flatMap((r) => [
      [r.form, "θ*（示す値）", f(r.corrected.errorVariance), f(r.corrected.squaredCorrelation), f(r.corrected.slope)],
      [r.form, "EAP", f(r.eap.errorVariance), f(r.eap.squaredCorrelation), f(r.eap.slope)],
    ]),
  ),
);
console.log(`\n### 精度の基準（#44、θ ~ N(0, 1)、各 ${MARGINAL_REPLICATIONS} 回）\n`);
console.log(
  table(
    ["版", "θ* の信頼性", `SE（${RELIABILITY_BATCHES} 組）`, `信頼性 − ${PRECISION_SE_FACTOR}·SE`, "必要な値", "θ* の RMSE", "基準の RMSE"],
    marginal.map((r) => {
      const base = PRECISION_BASELINE[r.form];
      return [
        r.form,
        f(r.corrected.errorVariance, 4),
        f(r.correctedErrorVarianceSe, 4),
        f(r.corrected.errorVariance - PRECISION_SE_FACTOR * r.correctedErrorVarianceSe, 4),
        f(base.reliability + PRECISION_MARGIN, 3),
        f(r.rmse, 4),
        f(base.rmse, 3),
      ];
    }),
  ),
);

const timeout = fixedRun(val, REPORT_THETA, VALIDATION_REPLICATIONS, "timeout");
printFixed(`時間切れ（各問 0.10、報告だけ、各 ${VALIDATION_REPLICATIONS} 回）`, timeout);

const continuation = continuationRun(val, REPORT_THETA, VALIDATION_REPLICATIONS);
console.log(`\n### 続けた結果（作った規則による例示、報告だけ、各 ${VALIDATION_REPLICATIONS} 回）\n`);
console.log(
  table(
    ["θ", "規則", "続けた数", "続けた割合", "通常版の区間の被覆率", "旧区間の被覆率", "θ* の偏り"],
    continuation.map((r) => [
      String(r.theta),
      r.rule === "below0" ? "短縮版の θ* < 0" : "短縮版の θ* > 0",
      String(r.count),
      f(r.continued),
      f(r.coverage, 4),
      f(r.oldCoverage, 4),
      f(r.bias),
    ]),
  ),
);

const failures = boundFailures(val, fixed);
const precision = precisionFailures(marginal, "strict");
console.log(`\nsimulated in ${((performance.now() - started) / 1000).toFixed(1)} s`);
for (const line of failures) console.error(line);
if (failures.length > 0) console.error(`${failures.length} pre-registered bound(s) failed`);
for (const line of precision) console.error(line);
if (precision.length > 0) console.error(`${precision.length} precision criterion row(s) failed`);
if (failures.length > 0 || precision.length > 0) process.exit(1);
console.log("every pre-registered bound and the precision criterion hold");
