import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatValue } from "../correction/precision-record.ts";
import { markdownSection } from "../markdown-section.ts";
import { CALIBRATION_RECORD_URL, type CalibrationRecord } from "./calibration.ts";
import { readEstimates } from "./estimates.ts";
import { RECORD_URL, type GenerationRecord } from "./generate.ts";
import { ACCEPTANCE, DESIGN } from "./rule.ts";

/**
 * The numbers of the research notes' results for the mental rotation task
 * (#13), rebuilt from the records. The subsections come after 「事前に決めた条件」
 * and are not part of its hash.
 */

const notes = readFileSync(new URL("../../docs/reference/research-notes.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const section = markdownSection(notes, "## 心的回転課題のパラメータ推定（#13）", true);
const sub = (heading: string) => markdownSection(section, heading, false);
const e = readEstimates();
const g = JSON.parse(readFileSync(RECORD_URL, "utf8")) as GenerationRecord;
const c = JSON.parse(readFileSync(CALIBRATION_RECORD_URL, "utf8")) as CalibrationRecord;
const f = (x: number, d = 4) => formatValue(x, d, "unicode");
const n = (x: number) => x.toLocaleString("en-US");
const cats = (map: readonly number[]) => Math.max(...map) + 1;

describe("research notes: results of the mental rotation task", () => {
  it("has its result subsections after the pre-registered conditions, once each", () => {
    const order = ["### 事前に決めた条件", "### 結果", "### 基準との照合", "### 図形の見込み幅", "### 読み方", "### 限界", "### 作り直し"];
    const at = order.map((h) => section.indexOf(`\n${h}\n`));
    expect(at.every((x) => x > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    for (const h of order) expect(section.split(`\n${h}\n`).length - 1, h).toBe(1);
    // None of the results is inside the frozen subsection.
    expect(sub("### 事前に決めた条件")).not.toContain(f(e.norm.sd));
  });

  it("結果: the sample, the fit, the parameters, the norm group, the table and A1–A4", () => {
    const text = sub("### 結果");
    expect(text).toContain(`選んだ ${n(e.n)} 人`);
    expect(text).toContain(`EM は ${e.fit.iterations} 回で止まり`);
    expect(text).toContain(`${e.fit.restarts.count} 回の再出発はすべて収束し`);
    expect(e.fit.restarts.converged).toBe(e.fit.restarts.count);
    expect(text).toContain(`周辺対数尤度（正規分布の定数を除く）は ${f(e.fit.value)} です`);
    expect(text).toContain(`モデルのカテゴリは ${e.blocks.map((b) => `${b.id} ${cats(b.categoryOf)}`).join("、")}`);
    for (const b of e.blocks) {
      const bounds = `${b.counts[0]}、${b.counts[DESIGN.BLOCK_MAX]}`;
      const range = `${f(Math.min(...b.b))}〜${f(Math.max(...b.b))}（${b.b.length} 個）`;
      expect(text).toContain(`| ${b.id} | ${bounds} | ${f(b.a)}（${f(b.aSe)}） | ${range} | ${f(Math.min(...b.bSe))}〜${f(Math.max(...b.bSe))} |`);
    }
    expect(text).toContain(`ln a の SE（${e.blocks.map((b) => f(b.lnASe)).join("、")}）`);
    expect(text).toContain(`μ̂ = ${f(e.norm.mean)}、σ̂ = ${f(e.norm.sd)}`);
    expect(text).toContain(`meanSe = ${f(e.norm.meanSe)}、sdRelSe = ${f(e.norm.sdRelSe)}、corr = ${f(e.norm.corr)}`);
    expect(text).toContain(`σ_Δ = ${f(e.margin.sigmaDelta)}`);
    expect(text).toContain(`${e.blocks.map((b) => cats(b.categoryOf)).join(" × ")} = ${n(g.vectors)} 通り`);
    const all = [...g.h7.nodes, ...g.h7.midpoints].map((r) => r.coverage);
    expect(text).toContain(`${f(g.h7.minCoverage)}（θ = ${f(g.h7.at, 2)}）〜 ${f(Math.max(...all))}`);
    expect(text).toContain(`SRMSR は ${f(e.conditions.A1.statistic)}、p = ${f(e.conditions.A1.value)}`);
    expect(text).toContain(`統計量は ${f(e.conditions.A2.statistic)}、p = ${f(e.conditions.A2.value)}`);
    expect(e.conditions.A1.refits.failed).toBe(0);
    expect(text).toContain(`周辺信頼性は ${f(g.a3.reliability)} です`);
    expect(text).toContain(`${g.a4.bias.map((b) => f(b.bias)).join(" / ")} で、絶対値の最大は ${f(g.a4.maxAbsBias)} です`);
    const r = e.report;
    if (!r) throw new Error("no report");
    expect(text).toContain(`a は ${r.all.blocks.map((b) => f(b.a)).join("、")} です`);
    expect(text).toContain(`上の端（24）の割合は ${r.bounds.map((b) => f(b.shareAtMax)).join("、")} です`);
    expect(r.bounds.every((b) => b.atMin === 0)).toBe(true);
    expect(r.outside).toEqual([]);
    expect(text).toContain(`平均 ${f(r.normDistance.mean)}、標準偏差 ${f(r.normDistance.sd)}`);
    expect(text).toContain(`下の端が開く割合は ${f(g.report.openLower)}、上の端が開く割合は ${f(g.report.openUpper)}（どちらかが開く割合は ${f(g.report.openEither)}）`);
    expect(text).toContain(`${f(g.report.noMarginMinCoverage)}（θ = ${f(g.report.noMarginAt, 2)}）`);
    expect(text).toContain(`EAP は ${f(g.report.maxEap)} です`);
  });

  it("基準との照合: each verdict follows the records", () => {
    const text = sub("### 基準との照合");
    const status = JSON.parse(readFileSync(new URL("../../public/data/mental-rotation/status.v1.json", import.meta.url), "utf8")) as { conditions: { id: "A1" | "A2" | "A3" | "A4"; value: number; met: boolean }[] };
    const sign = (id: "A1" | "A2" | "A3" | "A4") => (id === "A1" || id === "A2" ? `p ≥ ${ACCEPTANCE[id].threshold}` : ACCEPTANCE[id].direction === "min" ? `${f(ACCEPTANCE[id].threshold, 2)} 以上` : `${f(ACCEPTANCE[id].threshold, 2)} 以下`);
    for (const s of status.conditions) {
      const value = s.id === "A1" || s.id === "A2" ? `p = ${f(s.value)}` : f(s.value);
      expect(text, s.id).toContain(`- **${s.id}**（${sign(s.id)}）: ${s.met ? "満たします" : "満たしません"}（${value}`);
    }
    expect(text).toContain(g.experimental ? "**判定: 試験的**" : "**判定: 満たす**");
  });

  it("基準との照合: the bootstrap check follows calibration-record.json", () => {
    const text = sub("### 基準との照合");
    const cal = c.calibration;
    const share = (row: { rejects: number; datasets: number; share: number }, d = 3) => `${row.rejects}/${row.datasets} = ${f(row.share, d)}`;
    expect(text).toContain(`p < 0.05 の割合は A1 が ${share(cal.A1)}、A2 が ${share(cal.A2)}`);
    expect(text).toContain(cal.A1.pass && cal.A2.pass ? "**較正は合格**" : "**較正は不合格**");
    expect(text).toContain(`A1 のずれでは A1 の p < 0.05 が ${share(c.power.A1.matching, 2)}（A2 は ${f(c.power.A1.other.share, 2)}）`);
    expect(text).toContain(`A2 のずれでは A2 の p < 0.05 が ${share(c.power.A2.matching, 2)}（A1 は ${f(c.power.A2.other.share, 2)}）`);
    expect(text).toContain(c.power.A1.matching.pass && c.power.A2.matching.pass ? "**検出力も合格**" : "**検出力は不合格**");
    expect(text).toContain(`当てはめ直しの失敗は ${n(cal.refits.total)} 回中 ${n(cal.refits.failed)}`);
  });

  it("図形の見込み幅: the figure effects and the margin", () => {
    const text = sub("### 図形の見込み幅");
    expect(text).toContain(`| 図 | ${DESIGN.FIGURES.join(" | ")} |`);
    expect(text).toContain(`| û（logit） | ${e.margin.effects.map((u) => f(u, 3)).join(" | ")} |`);
    expect(text).toContain(`τ̂² = ${f(e.margin.tau2)}（τ̂ = ${f(Math.sqrt(e.margin.tau2), 3)}）`);
    expect(text).toContain(`d = ${f(e.margin.d)} です`);
    expect(text).toContain(`U_c は ${e.margin.U.map((u) => f(u, 2)).join("、")}`);
    expect(text).toContain(`p̄_c は ${e.margin.pBar.map((p) => f(p)).join("、")} です`);
    expect(text).toContain(`ΔE = ${f(e.margin.deltaE)}`);
    expect(text).toContain(`D = ${f(e.margin.D)}`);
    expect(text).toContain(`σ_Δ = ΔE / D = ${f(e.margin.sigmaDelta)} です`);
    const fig = g.figures;
    expect(text).toContain(
      `${n(fig.paths)} の道から、自分に触れる ${n(fig.selfTouching)} を除いて ${n(fig.forms)} の正準の形にし、平面の ${fig.planar}、鏡像と同じになる ${fig.achiral}、隠れる立方体のある ${fig.hidden} を除いた ${fig.kept} から ${fig.chosen.length} を選びました`,
    );
  });

  it("限界 and 作り直し: the mirror note follows the record, and the timing names the calibration", () => {
    const limits = sub("### 限界");
    expect(limits).toContain(`\`figures.mirroredAllVisible\` は ${g.figures.mirroredAllVisible}`);
    // The pairs named in the note are those of the record, grouped by angle.
    const hidden = g.figures.mirroredHidden;
    const angles = [...new Set(hidden.map((h) => h.angle))].sort((a, b) => a - b);
    const listed = angles.map((a) => `${hidden.filter((h) => h.angle === a).map((h) => h.id).join("、")} の ${a}°`).join("と");
    const pairs = g.figures.chosen.length * DESIGN.ANGLES.length;
    expect(limits).toContain(`${pairs} の（図、角度）の組のうち ${hidden.length} つ（${listed}）`);
    expect(limits).toContain("`figures.mirroredHidden`");
    expect(sub("### 作り直し")).toContain(`確認は ${Math.round(c.seconds)} 秒（${c.workers} スレッド）`);
  });
});
