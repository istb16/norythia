import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SERIES_FORM_RULE_VERSION, formModels } from "../../src/core/series/form.ts";
import { formParamsDigest, seriesTablesHash } from "../../src/core/series/hash.ts";
import { markdownSection } from "../markdown-section.ts";
import { pathDigest, readRecord, type DesignRecord, type StepRecord } from "./design.ts";
import { modelDifficulties } from "./difficulty.ts";
import { checkD3, fitReml, roundComponent, table8Data, tauUpperBound } from "./reml.ts";
import { CAP_SCENARIO, CORRECTION, CRITERIA, FORM, METHOD_VERSION, PREDICTION, SEEDS, VALIDATION } from "./rule.ts";

const record = readRecord() as DesignRecord;
const notes = readFileSync(new URL("../../docs/reference/research-notes.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const series = markdownSection(notes, "## 数列の課題（#13）", false);
const sub = (heading: string) => markdownSection(series, `### ${heading}`, false);

const f = (x: number, d = 4) => x.toFixed(d).replace(/^-/, "−");

describe("number-series design record (#13)", () => {
  it("was made with the pre-registered method, seeds and counts", () => {
    expect(record.methodVersion).toBe(METHOD_VERSION);
    expect(record.formRuleVersion).toBe(SERIES_FORM_RULE_VERSION);
    expect(record.seeds).toEqual({ table: SEEDS.TABLE, validation: SEEDS.VALIDATION, bank: SEEDS.BANK });
    expect(record.counts).toEqual({
      tableReplications: CORRECTION.REPLICATIONS,
      nodes: Math.round((CORRECTION.NODE_MAX - CORRECTION.NODE_MIN) / CORRECTION.NODE_STEP) + 1,
      fixedReplications: VALIDATION.FIXED_REPLICATIONS,
      fixedTheta: [...VALIDATION.FIXED_THETA],
      marginalReplications: VALIDATION.MARGINAL_REPLICATIONS,
      batches: VALIDATION.BATCHES,
      capReplications: CAP_SCENARIO.REPLICATIONS,
      ladder: [...FORM.LADDER],
    });
    expect(record.steps.map((s) => s.k)).toEqual([...FORM.LADDER]);
  });

  it("holds the difficulties, components and digests recomputed from ds-008", () => {
    const d = modelDifficulties();
    expect(record.difficulties.cycle).toEqual(d.cycle);
    expect(record.difficulties.models.map((m) => [m.model, m.b, m.c])).toEqual(d.models.map((m) => [m.model, m.params.b, m.params.c]));
    expect(record.difficulties.rows).toEqual(d.rows);
    const data = table8Data();
    const fit = fitReml(data);
    expect(checkD3(data, fit).problems).toEqual([]);
    expect(record.components).toEqual({
      tau: roundComponent(fit.tau),
      sigmaW: roundComponent(fit.sigmaW),
      tauUpper: roundComponent(tauUpperBound(data, fit).tau),
      altSd: PREDICTION.ALT_ITEM_SD,
    });
    expect(record.pathDigest).toBe(pathDigest(d.cycle, FORM.LADDER));
    for (const s of record.steps) {
      const params = formModels(d.cycle, s.k).map((model) => d.models.find((m) => m.model === model)?.params ?? { a: NaN, b: NaN, c: NaN });
      expect(s.formDigest, `k ${s.k}`).toBe(formParamsDigest(params));
    }
  });

  it("is consistent in its outcome", () => {
    const passing = record.steps.filter((s) => s.pass).map((s) => s.k);
    if (passing.length === 0) {
      expect([record.outcome, record.chosenK, record.narrowPass, record.table]).toEqual(["missed", null, false, null]);
    } else {
      expect(record.outcome).toBe("passed");
      expect(record.chosenK).toBe(Math.min(...passing));
      const table = record.table;
      if (!table) throw new Error("a pass without a table");
      expect(table.tablesHash).toBe(seriesTablesHash(table.method, table));
      expect(table.tablesHash).toBe(record.steps.find((s) => s.k === record.chosenK)?.tablesHash);
    }
    for (const s of record.steps) expect(s.pass).toBe(s.conditions.every((c) => c.pass));
  });

  it("matches the numbers of the research notes", () => {
    const results = sub("結果");
    expect(results).toContain(`τ = ${f(record.components.tau)}、σ_w = ${f(record.components.sigmaW)}`);
    expect(results).toContain(`τ のプロファイルの上限**（報告だけ。95% のプロファイル尤度区間の上端）: ${f(record.reml.tauUpper)}`);
    expect(results).toContain(`S = ${f(record.difficulties.rmsSe)}、meanSe = ${f(record.difficulties.meanSe)}、sdRelSe = ${f(record.difficulties.sdRelSe)}`);
    expect(results).toContain(`1 周の順番はモデル ${record.difficulties.cycle.join("、")} です`);
    for (const s of record.steps) {
      const m = s.marginal;
      const row = [s.k, s.items, m.reliability, m.reliabilitySe, m.reliability + 3 * m.reliabilitySe, m.eapReliability, m.squaredCorrelation, m.rmse, m.eapRmse, m.coverage];
      expect(results, `k ${s.k}`).toContain(`| ${row.map((x, i) => (i < 2 ? String(x) : f(x))).join(" | ")} |`);
      const v = s.variants;
      const variants = [v.noError, v.altItemSd, v.correlated, v.tauUpper].map((x) => `${f(x.reliability)}（${f(x.reliabilitySe)}）`);
      expect(results, `k ${s.k} variants`).toContain(`| ${s.k} | ${variants.join(" | ")} |`);
      for (const share of CAP_SCENARIO.UNANSWERED_SHARES) {
        const rows = s.cap.filter((c) => c.share === share);
        const cells = rows.map((c) => `${f(c.bias, 3)}（${f(c.coverage, 3)}）`);
        expect(results, `k ${s.k} cap ${share}`).toContain(`| ${s.k} | ${rows[0]?.unanswered}（${share * 100}%） | ${cells.join(" | ")} |`);
      }
    }
    const verdict = sub("基準との照合");
    expect(verdict).toContain(record.outcome === "missed" ? "**判定: 満たさない**" : `**判定: 満たす**`);
    expect(verdict).toContain(`k = 2〜6 で ${record.steps.map((s) => f(s.marginal.reliability)).join("、")} で`);
    const longest = record.steps[record.steps.length - 1];
    if (!longest) throw new Error("no step");
    expect(verdict).toContain(`信頼性 + 3·SE が ${f(longest.marginal.reliability + 3 * longest.marginal.reliabilitySe)} で`);
  });

  it("matches the figures in the prose of the results and the verdict", () => {
    const results = sub("結果");
    const verdict = sub("基準との照合");
    const reading = sub("読み方");
    const steps = record.steps;
    const first = steps[0];
    const longest = steps[steps.length - 1];
    if (!first || !longest) throw new Error("no step");
    const theta = (x: number) => String(x).replace(/^-/, "−");
    const range = (xs: number[], d: number) => `${f(Math.min(...xs), d)}〜${f(Math.max(...xs), d)}`;
    const row = (s: StepRecord, t: number) => {
      const r = s.fixed.find((x) => x.theta === t);
      if (!r) throw new Error(`k ${s.k}: no row at θ ${t}`);
      return r;
    };
    const ends = VALIDATION.FIXED_THETA;
    const low = Math.min(...ends);
    const high = Math.max(...ends);

    // D1–D3 and the REML fit.
    expect(results).toContain(`D2 の差の最大は ${f(record.checks.d2MaxDifference, 3)} です`);
    expect(results).toContain(`REML の対数尤度は ${f(record.reml.logLik)} で、確かめの格子の最大（${f(record.reml.gridMax)}）より大きく`);
    expect(results).toContain(record.reml.tauAtZero ? "τ は 0 です" : "τ は 0 ではありません");
    expect(results).toContain(record.reml.tauUpperAtBound ? "探す範囲の上端です" : "探す範囲の上端には届いていません");
    expect(results).toContain(`${f(record.reml.naiveTau)} で、REML の値の半分以下です`);
    expect(record.reml.naiveTau).toBeLessThan(record.reml.tau / 2);
    const names = ["constant", "AOS", "PS", "CF", "NPCP", "PCP"] as const;
    const refit = names.map((n, i) => `${i === 0 ? "定数" : n} ${f(record.reml.refitEasiness[n] ?? NaN, 2)}`).join("、");
    const published = names.map((n) => String(record.reml.published[n]).replace(/^-/, "−")).join("、");
    expect(results).toContain(`${refit} で、公開された重み（${published}）`);

    // P2: the smallest fixed-θ coverage per step and where, and the range of the largest interior coverage.
    const minCoverage = steps.map((s) => s.fixed.reduce((a, b) => (b.coverage < a.coverage ? b : a)));
    expect(verdict).toContain(
      `被覆率の最小は、k = ${first.k}〜${longest.k} で ${minCoverage.map((r) => `${f(r.coverage)}（θ = ${theta(r.theta)}）`).join("、")}で、下限 ${CRITERIA.P2_COVERAGE} を上回ります`,
    );
    expect(verdict).toContain(`±4 を除く θ での最大は ${range(steps.map((s) => s.maxInteriorCoverage), 4)} です`);

    // P3: central biases at the shortest and longest step, the largest central median bias, and the edges.
    const central = (s: StepRecord) => CRITERIA.P3_CENTRAL_THETA.map((t) => f(row(s, t).bias)).join(" / ");
    expect(verdict).toContain(`θ = ${CRITERIA.P3_CENTRAL_THETA.map(theta).join(" / ")} での θ\\* の平均の偏りは、k = ${first.k} で ${central(first)}、k = ${longest.k} で ${central(longest)} で`);
    const medianMax = Math.max(...steps.flatMap((s) => CRITERIA.P3_CENTRAL_THETA.map((t) => Math.abs(row(s, t).medianBias))));
    expect(verdict).toContain(`中央値の偏りの絶対値はどの段も ${f(medianMax)} 以下です`);
    const edge = (s: StepRecord) =>
      `${CRITERIA.P3_EDGE_THETA.map((t) => f(Math.abs(row(s, t).bias), 3)).join(" / ")}（EAP ${CRITERIA.P3_EDGE_THETA.map((t) => f(Math.abs(row(s, t).eapBias), 3)).join(" / ")}）`;
    expect(verdict).toContain(`θ = ${CRITERIA.P3_EDGE_THETA.map(theta).join(" / ")} での θ\\* の偏りの絶対値は、k = ${first.k} で ${edge(first)}、k = ${longest.k} で ${edge(longest)}です`);

    // P4: the largest ratio of the table-to-validation difference to the allowed width, per step.
    const ratios = steps.map((s) =>
      Math.max(...s.fixed.filter((r) => r.tableMean !== null).map((r) => Math.abs(r.eapMean - (r.tableMean ?? NaN)) / ((CRITERIA.P4_SD_FACTOR * r.eapSd) / Math.sqrt(r.n)))),
    );
    expect(verdict).toContain(`許す幅（4·sd/√N）に対する比の最大は ${range(ratios, 2)} です`);

    // P5: the open ends and the share at a table end at θ = ±4.
    const at = (t: number, key: "openLower" | "openUpper" | "flagged") => steps.map((s) => row(s, t)[key]);
    expect(verdict).toContain(
      `θ = ${theta(low)} で下が開く割合は ${range(at(low, "openLower"), 4)}、θ = ${high} で上が開く割合は ${range(at(high, "openUpper"), 4)}、` +
        `θ\\* が表の端に当たる割合は ${range([...at(low, "flagged"), ...at(high, "flagged")], 4)} です`,
    );

    // The monotone repair.
    const repaired = steps.flatMap((s) => Object.values(s.repairs).map((r) => r.violations));
    if (repaired.every((v) => v === 0)) expect(verdict).toContain("どの段の 3 つの曲線も違反 0 で、直した節点はありません");
    else expect(verdict).not.toContain("違反 0");

    // The reading: the shortfall of the longest step and the report-only figures it cites.
    expect(reading).toContain(`上の ${f(CRITERIA.P1_RELIABILITY - longest.marginal.reliability)} の不足`);
    expect(reading).toContain(`k = ${longest.k} で「問題の誤差なし」の ${f(longest.variants.noError.reliability)} と、条件の値の ${f(longest.marginal.reliability)} の差`);
    expect(reading).toContain(`v が完全に相関するとき（${f(longest.variants.correlated.reliability)}）や、τ がプロファイルの上限のとき（${f(longest.variants.tauUpper.reliability)}）`);
  });
});
