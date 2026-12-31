import { CONTRIBUTION_YEARS } from "../../src/config.ts";
import type { Counts, ItemReport, LeftOut, Report } from "./analyse.ts";

/** Answers per item at which its difficulty can be fixed (the plan of #11). */
const TARGET = 250;
/** Days listed: the ones with the most documents. */
const BUSIEST = 5;

const LEFT_OUT_TEXT: Readonly<Record<LeftOut, string>> = {
  skippedDay: "外すと指定した日",
  malformed: "形が違う",
  otherVersion: "問題の版が今と違う",
  wrongOrder: "出題の規則と合わない（作られた回答の疑い）",
  pattern: "速すぎる・答えていない・同じ位置が続く",
};
const FIELD_TEXT = {
  month: "月",
  language: "言語",
  device: "端末",
  age: "年齢層",
  sex: "性別",
  education: "学歴",
  matrix: "図形",
  extra: "新しい問題",
  symmetry_span: "対称スパン",
  mental_rotation: "心的回転",
  symbol_coding: "符号置換",
  vocabulary: "語彙",
} as const;

/** The screens call the short form 通常版 and the whole one 詳細版. */
const VALUE_TEXT: Readonly<Record<string, string>> = {
  ja: "日本語",
  en: "英語",
  phone: "スマートフォン",
  tablet: "タブレット",
  computer: "パソコン",
  female: "女性",
  male: "男性",
  other: "その他",
  school: "中学校・高校",
  college: "専門学校・短大・高専",
  university: "大学・大学院",
  na: "答えない",
  short: "通常版",
  standard: "詳細版",
};

const row = (cells: readonly (string | number)[]) => `| ${cells.join(" | ")} |`;
const table = (head: readonly string[], rows: readonly (readonly (string | number)[])[]) => [row(head), row(head.map(() => "---")), ...rows.map(row), ""];
const counts = (c: Counts) => Object.entries(c).map(([key, n]) => `${VALUE_TEXT[key] ?? key} ${n}`).join("、") || "なし";

function items(title: string, notes: readonly string[], reports: readonly ItemReport[]): string[] {
  if (reports.length === 0) return [`## ${title}`, "", "まだ回答がありません。", ""];
  const rows = reports.map((r) => [
    r.id,
    r.n,
    `${Math.round((100 * r.correct) / r.n)}%`,
    r.medianSeconds.toFixed(1),
    r.b.toFixed(2),
    `${r.lo.toFixed(2)}〜${r.hi.toFixed(2)}`,
    ...(r.used === null ? [] : [r.used.toFixed(2), r.used < r.lo || r.used > r.hi ? "外れ" : ""]),
  ]);
  const head = ["問題", "回答", "正答率", "時間の中央値（秒）", "難しさ", "95% の範囲", ...(reports[0]?.used === null ? [] : ["今の値", "判定"])];
  return [`## ${title}`, "", ...notes, "", ...table(head, rows)];
}

export function reportText(r: Report, today: string): string {
  const left = Object.entries(r.leftOut).filter(([, n]) => n > 0) as [LeftOut, number][];
  const busiest = Object.entries(r.days).sort(([, x], [, y]) => y - x).slice(0, BUSIEST);
  const fewest = r.candidates.length < r.candidateCount ? 0 : Math.min(...r.candidates.map((c) => c.n));
  const enough = r.candidates.filter((c) => c.n >= TARGET).length;
  return [
    `# 集まった回答の集計（${today}）`,
    "",
    `受け取った回答は ${r.received} 人分で、集計に使ったのは ${r.used} 人分です。`,
    ...left.map(([key, n]) => `- 外した回答: ${LEFT_OUT_TEXT[key]} ${n} 人分`),
    ...(r.overdue > 0 ? ["", `**保存の期限（${CONTRIBUTION_YEARS} 年）を過ぎた回答が ${r.overdue} 人分あります。\`npm run expire:contributions\` で消してください。**`] : []),
    "",
    `新しい問題は、${r.candidateCount} 問のうち ${enough} 問が目標の ${TARGET} 回答に届きました。いちばん少ない問題は ${fewest} 回答です。`,
    "",
    "## 内訳",
    "",
    ...table(["項目", "人数"], Object.entries(r.groups).map(([key, c]) => [FIELD_TEXT[key as keyof typeof FIELD_TEXT], counts(c)])),
    ...table(["課題", "人数（版ごと）"], Object.entries(r.tasks).map(([key, c]) => [FIELD_TEXT[key as keyof typeof FIELD_TEXT], counts(c)])),
    `受け取りの多い日（UTC）: ${busiest.map(([day, n]) => `${day}（${n}）`).join("、") || "なし"}`,
    "",
    "難しさは、大きいほど難しい θ の目盛りの値です。回答が少ないうちは 95% の範囲が広く、値はあてになりません。",
    "",
    ...items("新しい問題（採点していない問題）", ["識別力と当て推量は、今の問題の中央の値と仮定しています。"], r.candidates),
    ...items(
      "今の図形の問題",
      ["受ける人の力に合わせて出すので、正答率はそのまま比べられません。難しさの列を見てください。「外れ」は、今の値が 95% の範囲の外にあることを示します。ずれがなくても 20 問に 1 問ほどは外れます。"],
      r.matrix,
    ),
    ...items("語彙の問題", ["英語の表示で受けた人の回答です。"], r.vocabulary),
  ].join("\n");
}
