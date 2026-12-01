import { pathToFileURL } from "node:url";
import { analyse, LABEL_APPROXIMATION, LABEL_DRIFT, LABEL_UNDECIDED, LABEL_UNTESTED, labelSmall, sampleTotals, SETTINGS, singleFormUnits, spreadSummary, type Analysis, type FlaggedUnit } from "./analysis.ts";
import { RULE } from "./rule.ts";
import { SAMPLES } from "./schema.ts";

// Usage: npm run report:validation
// Runs the validation analysis (#49) on the committed ds-007 files and prints
// every table of docs/reference/research-notes.md, 「検証調査のデータでの確認（#49）」.

export interface ReportOptions {
  /** Bootstrap replicates (default `SETTINGS.BOOT_REPS`). */
  bootstrapReps?: number;
}

const f2 = (x: number) => x.toFixed(2);
const f3 = (x: number) => (Number.isFinite(x) ? x.toFixed(3) : "—");
const signed = (x: number) => (x >= 0 ? "+" : "−") + Math.abs(x).toFixed(3);
const pv = (p: number) => (!Number.isFinite(p) ? "—" : p < 1e-3 ? p.toExponential(1) : p.toFixed(3));
const interval = (lo: number, hi: number) => `[${f3(lo)}, ${f3(hi)}]`;

const SAMPLE_NAME = { shortform: "標本 1（12 問）", longform: "標本 2（24 問）" } as const;
const DIRECTION = { harder: "予測より難しい", easier: "予測より易しい", none: "—" } as const;

function row(cells: readonly (string | number)[]): string {
  return `| ${cells.join(" | ")} |`;
}

function table(header: readonly string[], rows: readonly (readonly (string | number)[])[]): string[] {
  return [row(header), row(header.map(() => "---")), ...rows.map(row)];
}

function labelCounts(units: readonly FlaggedUnit[]): string {
  const labels = [LABEL_DRIFT, labelSmall(), LABEL_UNDECIDED, LABEL_UNTESTED];
  return labels.map((l) => `${l} ${units.filter((u) => u.label === l).length}`).join("、");
}

function unitRow(u: FlaggedUnit): (string | number)[] {
  return [
    u.id,
    u.n,
    f3(u.O),
    f3(u.E),
    signed(u.D),
    interval(u.ciLo, u.ciHi),
    f2(u.z),
    pv(u.p),
    pv(u.holm),
    f3(u.minRejectable),
    u.rejected ? "棄却" : "—",
    u.label,
    u.flagged ? DIRECTION[u.direction] : "—",
  ];
}

const UNIT_HEADER = ["単位", "n", "O", "E", "D", "区間", "z", "p", "Holm の p", "k = 1 で棄却できる |D|", "BH", "読み方", "向き"];

export function reportText(a: Analysis): string {
  const out: string[] = [];
  out.push("# 検証調査のデータでの確認（#49）", "");
  out.push(
    `事前に決めた基準（tools/validation/rule.ts）: MIN_RESPONSES = ${RULE.MIN_RESPONSES}, EFFECT_MIN = ${f2(RULE.EFFECT_MIN)}, FDR_Q = ${f2(RULE.FDR_Q)}, CI_Z = ${f2(RULE.CI_Z)}`,
    `数値の設定: ${Object.entries(SETTINGS)
      .map(([k, v]) => `${k} = ${k === "BOOT_REPS" ? a.bootstrapReps : v}`)
      .join(", ")}`,
    "",
  );

  out.push("## 標本と事前分布", "");
  out.push(
    ...table(
      ["標本", "人数", "試行", "μ̂", "σ̂"],
      SAMPLES.map((s) => [
        SAMPLE_NAME[s],
        a.persons[s].length,
        a.trials.filter((t) => t.sample === s).length,
        f3(a.priors[s].mean),
        f3(a.priors[s].sd),
      ]),
    ),
    "",
    ...sampleTotals(a.trials).map((t) => `正答の数の合計（${SAMPLE_NAME[t.sample]}）: 観測 ${t.observed}、予測 ${t.expected.toFixed(1)}`),
    "",
  );

  const single = singleFormUnits(a.persons, "shortform");
  for (const [title, family] of [
    ["## 族 A（item_id ごと）", a.familyA],
    ["## 族 B（構造 × 誤答の種類ごと）", a.familyB],
  ] as const) {
    out.push(title, "");
    out.push(
      `単位 ${family.units.length}、検定した単位 m = ${family.m}、BH の最後の k = ${family.k}、判定に当たった単位 ${family.units.filter((u) => u.flagged).length}`,
      `読み方の内訳: ${labelCounts(family.units)}`,
      ...(family === a.familyA
        ? [
            `「${LABEL_UNDECIDED}」のうち、標本 1 の 1 つの検査だけにある問題: ${family.units.filter((u) => u.label === LABEL_UNDECIDED && single.has(u.id)).length} / ${family.units.filter((u) => u.label === LABEL_UNDECIDED).length}`,
          ]
        : []),
      "",
    );
    out.push(...table(UNIT_HEADER, family.units.map(unitRow)), "");
  }

  out.push("## 族 B の近似の差（報告だけ）", "");
  out.push(
    `|A_B| ≥ EFFECT_MIN の単位: ${a.familyB.units.filter((u) => u.approximation).length}`,
    "",
    ...table(
      ["単位", "n", "O", "E_clone", "E_mean", "D_B", "A_B", "O − E_mean", "印"],
      a.familyB.units.map((u) => [
        u.id,
        u.n,
        f3(u.O),
        f3(u.E),
        f3(u.EMean),
        signed(u.D),
        signed(u.A),
        signed(u.DMean),
        u.approximation ? LABEL_APPROXIMATION : "—",
      ]),
    ),
    "",
  );

  const re = a.reestimate;
  const spread = spreadSummary(re);
  out.push("## 難しさの再推定（報告だけ）", "");
  out.push(
    `a と c を固定し、b を [${SETTINGS.B_MIN}, ${SETTINGS.B_MAX}] で求めた。端の値になった問題 ${re.atBound}（要約から除く）。`,
    `要約（${re.used} 問）: b̂ と b の相関 ${f3(re.r)}、Δb の RMSD ${f3(re.rmsd)}、Δb の平均 ${signed(re.meanDelta)}`,
    spread.items === 0
      ? "SE（0 問）: SE のある問題がないので、標本の誤差の要約は出さない。"
      : `SE（${spread.items} 問）: 最小 ${f3(spread.seMin)}、最大 ${f3(spread.seMax)}、二乗平均の平方根 ${f3(spread.seRms)}。標本の誤差を超える Δb の広がり √(RMSD² − RMS(SE)²) = ${f3(spread.excess)}。|Δb| > CI_Z · SE の問題 ${spread.beyond} / ${spread.items}`,
    "",
    ...table(
      ["単位", "n", "a", "b", "b̂", "Δb", "SE", "端"],
      re.rows.map((r) => [r.id, r.n, f3(r.a), f3(r.b), f3(r.bHat), signed(r.delta), r.se === null ? "—" : f3(r.se), r.atBound ? "端" : "—"]),
    ),
    "",
  );

  const fit = a.fit;
  out.push("## 能力による当てはまりの違い（報告だけ）", "");
  out.push(
    "問題ごとに、その問題を除いた EAP で回答者を 3 つに分けた、観測 − 予測。",
    `まとめた値: 下 ${signed(fit.pooled[0] as number)}、中 ${signed(fit.pooled[1] as number)}、上 ${signed(fit.pooled[2] as number)}、上 − 下 ${signed(fit.pooledGap)}`,
    `問題ごとの上 − 下の平均 ${signed(fit.units.reduce((s, u) => s + u.gap, 0) / fit.units.length)}、上 − 下が負の問題 ${fit.units.filter((u) => u.gap < 0).length} / ${fit.units.length}`,
    `上 − 下と ds-001 の α の相関（記述だけ）: ${f3(fit.gapAlphaR)}`,
    "",
  );

  out.push("## 信頼性（報告だけ）", "");
  out.push(
    ...table(
      ["検査", "人数", "列", "列の数", "Cronbach の α [95%]", "経験的信頼性（推定した事前分布） [95%]", "経験的信頼性（N(0,1)）"],
      a.reliability.map((r) => [
        r.name,
        r.persons,
        r.path === "item" ? "item_id" : "構造",
        r.items,
        `${f3(r.alpha.estimate)} ${interval(r.alpha.lo, r.alpha.hi)}`,
        `${f3(r.empirical.estimate)} ${interval(r.empirical.lo, r.empirical.hi)}`,
        f3(r.empiricalStandard),
      ]),
    ),
    "",
  );

  out.push("## 収束的妥当性（報告だけ）", "");
  out.push(
    ...table(
      ["対象", "人数", "r（Raven の合計と EAP） [95%]", "r（Raven の合計と合計点） [95%]", "Raven の α", "希薄化の修正（EAP、目安）", "希薄化の修正（合計点、目安）"],
      a.validity.map((v) => [
        v.name,
        v.persons,
        `${f3(v.rEap.estimate)} ${interval(v.rEap.lo, v.rEap.hi)}`,
        `${f3(v.rSum.estimate)} ${interval(v.rSum.lo, v.rSum.hi)}`,
        f3(v.ravenAlpha),
        v.disattenuatedEap === null ? "—" : f3(v.disattenuatedEap),
        v.disattenuatedSum === null ? "—" : f3(v.disattenuatedSum),
      ]),
    ),
    "",
  );
  return out.join("\n");
}

export function report(options: ReportOptions = {}): string {
  return reportText(analyse({ bootstrapReps: options.bootstrapReps ?? SETTINGS.BOOT_REPS }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  console.log(report());
}
