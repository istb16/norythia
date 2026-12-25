import { describe, expect, it } from "vitest";
import {
  ALLOWED_PHRASES,
  BOUND_TEMPLATES,
  DISCLAIMER_KEYS,
  FORMULA_PHRASES,
  GENERAL_ESTIMATE_KEYS,
  NAMING_STATEMENT,
  NORM_FAMILIES,
  EDGE_TEXTS,
  PLAIN_VALUE_KEYS,
  REFERENCE_NAMES,
  SPAN_JUXTAPOSITION_KEYS,
  SPAN_NORM_FULL,
  SPAN_NORM_NAMES,
  familyOfKey,
  findCatalogViolations,
  isSpanKey,
  juxtaposesNorms,
  findShortFormsWithoutNaming,
  findUnnegatedTerms,
  findUnqualifiedTerms,
  findValueUses,
  isEstimateKey,
  isGeneralEstimateKey,
  maskAllowed,
  splitBlocks,
  valueSentenceBounds,
  type Scope,
  type Window,
} from "./claims.ts";
import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";

const JP = "推定 IQ（参考値・日本の成人基準）";
const US = "推定 IQ（参考値・米国の成人基準）";
const DEV = "推定偏差値（参考値・日本の成人基準）";
const EJP = "Estimated IQ (reference only, Japanese adults)";
const EUS = "Estimated IQ (reference only, US adults)";
const SHORT_JA = "推定 IQ（参考値）";
const SHORT_EN = "Estimated IQ (reference only)";

const WINDOWS: readonly Window[] = ["block", "adjacent"];

function fails(text: string, scope: Scope = "value", windows: readonly Window[] = WINDOWS): void {
  for (const window of windows) {
    expect(findUnqualifiedTerms(text, scope, window), `${window}: ${text}`).not.toEqual([]);
  }
}

function passes(text: string, scope: Scope = "value", windows: readonly Window[] = WINDOWS): void {
  for (const window of windows) {
    expect(findUnqualifiedTerms(text, scope, window), `${window}: ${text}`).toEqual([]);
  }
}

describe("wording check", () => {
  it("must fail", () => {
    for (const text of [
      "This is an IQ test, no doubt",
      "IQ score: no waiting",
      "Not sure? Take the IQ test",
      "IQ を測定します",
      "診断結果を表示します",
    ]) {
      expect(findUnnegatedTerms(text), text).not.toEqual([]);
    }
  });

  it("must pass", () => {
    // The disclaimers use the short form, which only the general scope masks.
    for (const text of [ja["disclaimer.main"], en["disclaimer.main"]]) {
      passes(text, "general");
    }
    for (const text of [
      "a unique technique",
      "No IQ score is reported",
      "適合度チェック",
    ]) {
      expect(findUnnegatedTerms(text), text).toEqual([]);
    }
  });

  it("limits negation to the sentence and the 40-character window", () => {
    expect(findUnnegatedTerms("This is not new. It is an IQ test.")).toHaveLength(1);
    expect(findUnnegatedTerms(`Not ${"x".repeat(40)} IQ`)).toHaveLength(1);
    expect(findUnnegatedTerms("臨床。ではなく")).toHaveLength(1);
  });

  it("plain negations still pass", () => {
    for (const text of [ja["disclaimer.main"], en["disclaimer.main"], "No IQ score is reported"]) {
      passes(text, "general");
    }
    passes("No IQ score is reported", "value");
  });

  it("catalogs", () => {
    expect(DISCLAIMER_KEYS).toContain("disclaimer.estimate");
    expect(DISCLAIMER_KEYS).not.toContain("disclaimer.noIq");
  });

  it("reports terms outside disclaimer keys even when negated", () => {
    expect(findCatalogViolations([["method.status", "This is not an IQ."]])).toEqual([
      { key: "method.status", term: "IQ", reason: "outside-disclaimer" },
    ]);
  });

  it("full labels pass in value scope", () => {
    for (const name of ["日本の成人", "米国の成人", "{reference}"]) {
      passes(`推定 IQ（参考値・${name}基準）`);
      passes(`推定偏差値（参考値・${name}基準）`);
    }
    for (const name of ["Japanese adults", "US adults", "{reference}"]) {
      passes(`Estimated IQ (reference only, ${name})`);
      passes(`estimated IQ (reference only, ${name})`);
    }
    expect(REFERENCE_NAMES.ja.jp).toBe("日本の成人");
    expect(REFERENCE_NAMES.en.us).toBe("US adults");
  });

  it("short forms pass only in general scope", () => {
    passes(`${SHORT_JA}と${SHORT_EN}`, "general", ["block"]);
    expect(findCatalogViolations([["disclaimer.main", SHORT_JA]])).toEqual([]);
    for (const key of ["norm.result.note", "norm.share.include", "result.note"]) {
      for (const text of [SHORT_JA, `基準を添えた${SHORT_EN}`, `{reference}を基準にした${SHORT_JA}を含める`]) {
        expect(findCatalogViolations([[key, text]]), `${key}: ${text}`).toContainEqual(
          expect.objectContaining({ key, reason: "short-form" }),
        );
      }
    }
  });

  it("a negated short form still fails in value scope", () => {
    expect(findCatalogViolations([["norm.result.heading", `${SHORT_JA}— 保証はありません`]])).toContainEqual({
      key: "norm.result.heading",
      term: "IQ",
      reason: "short-form",
    });
    fails(`${SHORT_JA}は保証はありません`);
  });

  it("goal phrases pass", () => {
    passes("精度の高い IQ テストを目指します（#18）");
    passes("The service aims to become an IQ test");
    passes("We aim to become an IQ test one day.");
  });

  it("must fail (notation and self-naming)", () => {
    for (const text of [
      "NORYTHIA の IQ テスト",
      "あなたの IQ は 120",
      "IQ: 120",
      "推定 IQ は 110",
      "Estimated IQ: 110 (reference only)",
      "estimated IQ (reference value)",
      "推定IQ（参考値）",
      "推定 IQ（参考値・成人基準）",
      "Estimated IQ (reference only, adults)",
      `${SHORT_JA}の IQ テスト`,
      `${JP}の IQ テスト`,
    ]) {
      fails(text);
      fails(text, "general");
    }
  });

  it("medical words next to an allowed phrase still fail", () => {
    for (const word of ["診断", "医療", "臨床", "治療", "天才"]) {
      fails(`${JP}は${word}に使えます`);
      fails(`${SHORT_JA}は${word}に使えます`, "general");
    }
    fails(`${EJP} for a diagnosis`);
    fails(`${EJP} for clinical use`, "general");
  });

  it("a value after the term is never excused by a negation", () => {
    for (const text of [
      "あなたの IQ は約 120 です（保証はありません）",
      "IQ は、120（保証はありません）",
      "your IQ score is 120, not guaranteed",
      "Not guaranteed: your IQ is about {iq}",
      "This is not guaranteed; your IQ (so far) is 120",
    ]) {
      fails(text);
      fails(text, "general");
    }
  });

  it("a value before the term is never excused either", () => {
    for (const text of [
      "Not guaranteed: 120 is your IQ.",
      "A score of 120 is your IQ, not guaranteed",
      "120 があなたの IQ です（保証はありません）",
      "{iq} が推定 IQ（参考値）です（保証はありません）",
      "2 つの IQ は示しません",
    ]) {
      fails(text);
      fails(text, "general");
    }
  });

  it("a value in a neighbouring sentence is never excused", () => {
    for (const text of [
      "結果は 120。これがあなたの IQ です（保証はありません）",
      "The result is 120. No guarantee, but this is your IQ.",
      "これは IQ ではありません。目安は 120 です",
      "Not guaranteed: your IQ, approx. 120",
    ]) {
      fails(text);
      fails(text, "general");
    }
  });

  it("window block closes the far-sentence cases", () => {
    const farTexts = [
      "結果は 120。参考です。これがあなたの IQ です（保証はありません）",
      `${JP}です。130 です。`,
      `${JP}は区間つきで示します。130 です`,
      `${JP}は {iqMean} で表します`,
    ];
    for (const text of farTexts) {
      fails(text, "value", ["block"]);
    }
  });

  it("known limits of window adjacent", () => {
    passes("結果は 120。参考です。これがあなたの IQ です（保証はありません）", "general", ["adjacent"]);
    passes(`${JP}です。130 です。`, "value", ["adjacent"]);
    passes(`${JP}は 130 で、θ の約 95% 区間 −1〜1`);
  });

  it("a code span with a digit is a value", () => {
    fails("Not guaranteed: `120` is your IQ");
    fails("`120` があなたの IQ です（保証はありません）");
    passes("`IQ: N` のような言い方は使用しない", "general");
  });

  it("a short form with a value fails in every scope", () => {
    fails(`${SHORT_JA}: 130（保証はありません）`);
    fails(`${SHORT_EN}: {iq}`);
    fails(`${SHORT_JA}: 130（保証はありません）`, "general");
    fails(`${SHORT_EN}: {iq}`, "general");
    fails(`基準の名前を添えて示します。${SHORT_JA}は 130 です`, "general");
    fails(`${SHORT_JA}です。{iqMean} を使います`, "general");
    expect(findCatalogViolations([["disclaimer.main", `${SHORT_JA}: 130（保証はありません）`]])).toContainEqual(
      expect.objectContaining({ reason: "value" }),
    );
  });

  it("a full label needs a value and an interval after it", () => {
    passes(`${JP}は 130（約 95% 区間 115〜140）です`);
    passes(`${EJP} is 130 (about 95% interval 115 to 140)`);
    passes(`${JP}: {iq}（約 95% 区間 {lo}〜{hi}）`);
    for (const text of [
      `${JP}は 130 です`,
      `${JP}は 130 で、区間は示しません`,
      `${EJP} is 130, with no interval`,
      `${EJP} is 130 (no interval 115 to 140)`,
      `区間 115〜140 の ${JP}`,
      `130 の ${JP}`,
      `interval 115 to 140 for ${EJP}`,
    ]) {
      fails(text);
    }
    fails(`${EJP} is 130 (no interval 115 to 140)`, "general");
    // a number in the previous sentence reaches the label only in window block
    fails(`115〜140 の区間。${JP}`, "value", ["block"]);
    passes(`115〜140 の区間。${JP}`, "value", ["adjacent"]);
  });

  it("a full label without a value passes, also next to numbers in adjacent windows", () => {
    passes(`${JP}を示します`);
    passes(`${JP}を示します`, "general");
    passes(`区間は 95% です。\n${JP}を示します。\n標本は 100 人です`, "value", ["adjacent"]);
  });

  it("interval bounds accept the formatter's forms", () => {
    expect(BOUND_TEMPLATES).toEqual([
      ja["norm.result.atOrAbove"],
      ja["norm.result.atOrBelow"],
      en["norm.result.atOrAbove"],
      en["norm.result.atOrBelow"],
    ]);
    passes(`${JP}: 145 以上（約 95% 区間 130〜145 以上）`);
    passes(`${JP}（約 95% 区間 55 以下〜145 以上）`);
    passes(`${EJP} (about 95% interval 55 or below to 145 or above)`);
    passes(`${EJP}: 70 (about 95% interval 55 or below to 70)`);
    passes(`${EJP}: 100.5 (about 95% interval 98 to 103)`);
    fails(`${JP}: 70（約 95% 区間 55 未満〜70）`);
    fails(`${EJP}: 70 (about 95% interval 55 under to 70)`);
  });

  it("one value and interval per label", () => {
    fails(`${JP}は 110、${US}は 120（約 95% 区間 100〜130）です`);
    passes(`${JP}は 110（約 95% 区間 90〜120）、${US}は 120（約 95% 区間 100〜130）です`);
    passes(`${EJP}: 110 (interval 90 to 120); ${EUS}: 120 (interval 100 to 130)`);
    fails(`${EJP}: 110; ${EUS}: 120 (interval 100 to 130)`);
  });

  it("sentence splitting for values", () => {
    passes(`${JP}は 100.5（約 95% 区間 98〜103）`);
    passes(`${EJP} at θ = 0 (SE 0.297) is 96 (about 95% interval 79 to 112).`);
    fails("The IQ, e.g.120, is not guaranteed.");
    fails(`${JP}は 130 です。\n区間 115〜140`, "value", ["adjacent"]);
    expect(valueSentenceBounds("a 1.5 b. c", 0, 1)).toEqual([0, 7]);
    expect(valueSentenceBounds("a。b。c", 2, 1)).toEqual([2, 3]);
    expect(valueSentenceBounds("x\ny", 2, 1)).toEqual([2, 3]);
  });

  it("what is not a value", () => {
    passes("IQ は表示しない（#18）");
    passes("IQ は表示しない。詳しくは https://example.com/a/123 を見てください", "general");
    passes(`${JP}を示します（#18）`);
    for (const block of splitBlocks("1. IQ は表示しない\n\n- 3 件の補足")) {
      if (block.text.includes("IQ")) {
        expect(findUnqualifiedTerms(block.text, "general", "adjacent")).toEqual([]);
      }
    }
    // a number in another block does not reach the term
    const blocks = splitBlocks("IQ は表示しない\n\n120 人が参加した");
    expect(blocks.flatMap((b) => findUnqualifiedTerms(b.text))).toEqual([]);
  });

  it("findValueUses reports the subject and its reason only", () => {
    expect(findValueUses(`${DEV}は 50（約 95% 区間 40〜60）`, "block")).toEqual([]);
    expect(findValueUses(`${DEV}は 50`, "block")).toEqual([
      { term: "偏差値", index: 0, match: DEV },
    ]);
    expect(findValueUses("IQ は 120", "adjacent")).toEqual([{ term: "IQ", index: 0, match: "IQ" }]);
    expect(findValueUses("IQ は表示しない", "block")).toEqual([]);
  });

  it("a sentence holding only a short form still has neighbours", () => {
    // Blanking the phrase must not erase its sentence: the value next door counts.
    expect(findValueUses("推定 IQ（参考値）。結果は 120 です。", "adjacent")).toHaveLength(1);
    expect(findValueUses("Estimated IQ (reference only). It is 120.", "adjacent")).toHaveLength(1);
  });

  it("formula group is empty", () => {
    expect(FORMULA_PHRASES).toEqual([]);
    expect(ALLOWED_PHRASES.formula).toEqual([]);
    fails("IQ = 100 + 15z", "general");
  });

  it("naming statement per block", () => {
    expect(findShortFormsWithoutNaming(`${SHORT_JA}を示します`)).toHaveLength(1);
    expect(findShortFormsWithoutNaming(`基準の名前を添えて、${SHORT_JA}を示します`)).toEqual([]);
    expect(findShortFormsWithoutNaming(`${SHORT_EN}, with the name of its reference population`)).toEqual([]);
    expect(findShortFormsWithoutNaming(`基準の名前は省く。${SHORT_JA}を示します`)).toHaveLength(1);
    expect(NAMING_STATEMENT.test("基準の名前とともに")).toBe(true);
    expect(NAMING_STATEMENT.test("基準の名前つきで")).toBe(true);
    expect(NAMING_STATEMENT.test("基準の名前は省く")).toBe(false);

    const list = splitBlocks(`- 基準の名前を添えて示します\n- ${SHORT_JA}を示します`);
    expect(list.flatMap((b) => findShortFormsWithoutNaming(b.text))).toHaveLength(1);
    const table = splitBlocks(`| a | b |\n|---|---|\n| 基準の名前を添えて | x |\n| ${SHORT_JA} | y |`);
    expect(table.flatMap((b) => findShortFormsWithoutNaming(b.text))).toHaveLength(1);
  });

  it("blocks", () => {
    const md = "# Title\n\npara one\nstill one\n\n- item a\n  continued\n2. item b\n\n| h1 | h2 |\n|----|----|\n| c1 | c2 |\n";
    const blocks = splitBlocks(md);
    expect(blocks.map((b) => b.text)).toEqual([
      "Title",
      "para one\nstill one",
      "item a\n  continued",
      "item b",
      "h1   h2",
      "c1   c2",
    ]);
    for (const b of blocks) {
      expect(md.slice(b.offset, b.offset + b.text.length).replace(/\|/g, " ")).toBe(b.text);
    }
    const line = (offset: number): number => md.slice(0, offset).split("\n").length;
    expect(line(blocks[3]?.offset ?? 0)).toBe(8);
    expect(line(blocks[5]?.offset ?? 0)).toBe(12);
  });

  it("masking keeps offsets", () => {
    const text = `${JP} と IQ`;
    const masked = maskAllowed(text, "value");
    expect(masked).toHaveLength(text.length);
    expect(masked.indexOf("IQ")).toBe(text.lastIndexOf("IQ"));
    expect(maskAllowed(SHORT_JA, "value")).toBe(SHORT_JA);
    expect(maskAllowed(SHORT_JA, "general").trim()).toBe("");
  });

  it("catalog scope", () => {
    expect(isEstimateKey("norm.result.iq")).toBe(true);
    expect(isEstimateKey("method.norms")).toBe(true);
    expect(isEstimateKey("method.normsLimits")).toBe(true);
    expect(isEstimateKey("disclaimer.main")).toBe(true);
    expect(isEstimateKey("result.title")).toBe(false);
    expect(isEstimateKey("method.status")).toBe(false);

    expect(isGeneralEstimateKey("disclaimer.estimate")).toBe(true);
    expect(isGeneralEstimateKey("norm.top.note")).toBe(true);
    expect(isGeneralEstimateKey("method.norms")).toBe(true);
    expect(isGeneralEstimateKey("norm.details.what.body")).toBe(true);
    expect(isGeneralEstimateKey("method.normsScale")).toBe(false);
    expect(isGeneralEstimateKey("norm.result.iq")).toBe(false);
    expect(GENERAL_ESTIMATE_KEYS).toContain("disclaimer.main");
    expect(GENERAL_ESTIMATE_KEYS).not.toContain("result.title");

    expect(findCatalogViolations([["result.note", JP]])).toEqual([]);
    expect(findCatalogViolations([["result.note", "これは IQ ではありません"]])).toEqual([
      { key: "result.note", term: "IQ", reason: "outside-disclaimer" },
    ]);
    for (const key of ["norm.result.iq", "method.norms"]) {
      expect(findCatalogViolations([[key, "IQ は 110 です"]])).toContainEqual({
        key,
        term: "IQ",
        reason: "not-negated",
      });
      expect(findCatalogViolations([[key, "IQ を示します"]])).toEqual([
        { key, term: "IQ", reason: "not-negated" },
      ]);
    }
    expect(findCatalogViolations([["norm.share.line", `${JP}: {iq}`]])).toEqual([
      { key: "norm.share.line", term: "IQ", reason: "value" },
    ]);
    expect(findCatalogViolations([["norm.share.line", `${JP}: {iq}（約 95% 区間 {lo}〜{hi}）`]])).toEqual([]);
  });
});

describe("symmetry span norm label", () => {
  const SPAN = `推定 IQ（参考値・${SPAN_NORM_NAMES.ja}基準）`;
  const ESPAN = `Estimated IQ (reference only, ${SPAN_NORM_NAMES.en})`;

  it("is a full label in sspan keys only", () => {
    const jaText = `${SPAN}: 102（約 95% 区間 90〜114）。`;
    const enText = `${ESPAN}: 102 (about 95% interval 90 to 114).`;
    expect(findCatalogViolations([["sspan.share.value", jaText], ["sspan.share.value", enText]])).toEqual([]);
    expect(findCatalogViolations([["result.share.value", jaText]]).length).toBeGreaterThan(0);
    expect(maskAllowed(jaText, "value", SPAN_NORM_FULL)).not.toMatch(/IQ/);
    expect(maskAllowed(jaText, "value")).toMatch(/IQ/);
  });

  it("still needs an interval after the value", () => {
    expect(findCatalogViolations([["sspan.share.value", `${SPAN}: 102。`]]).map((v) => v.reason)).toContain("value");
  });

  it("may not stand with an adult-norm label, except where the two are said not to be comparable", () => {
    const text = `${SPAN}は、${JP}とは比べられません。`;
    expect(juxtaposesNorms(text)).toBe(true);
    expect(findCatalogViolations([["sspan.result.note", text]]).map((v) => v.reason)).toContain("juxtaposed");
    const allowed = SPAN_JUXTAPOSITION_KEYS[0] ?? "";
    expect(findCatalogViolations([[allowed, text]]).map((v) => v.reason)).not.toContain("juxtaposed");
    expect(juxtaposesNorms(`${ESPAN} and ${EUS}`)).toBe(true);
    expect(juxtaposesNorms(SPAN)).toBe(false);
  });

  it("has no deviation form and no short form", () => {
    const dev = `推定偏差値（参考値・${SPAN_NORM_NAMES.ja}基準）: 55（約 95% 区間 48〜62）。`;
    expect(findCatalogViolations([["sspan.share.value", dev]]).length).toBeGreaterThan(0);
    expect(findCatalogViolations([["sspan.share.value", "推定 IQ（参考値）: 102（約 95% 区間 90〜114）。"]]).length).toBeGreaterThan(0);
  });

  it("is kept apart from the adult references", () => {
    const adult = Object.values(REFERENCE_NAMES).flatMap((names) => Object.values(names) as string[]);
    expect(adult).not.toContain(SPAN_NORM_NAMES.ja);
    expect(adult).not.toContain(SPAN_NORM_NAMES.en);
  });

  it("appears in the catalogs in sspan keys and other families' not-comparable keys only, and draft names are absent", () => {
    const otherJuxtaposition = NORM_FAMILIES.slice(1).flatMap((f) => f.juxtapositionKeys);
    for (const [name, catalog] of Object.entries({ ja, en })) {
      for (const [key, text] of Object.entries(catalog)) {
        if (SPAN_NORM_FULL.some((p) => text.search(p) >= 0)) {
          expect(isSpanKey(key) || otherJuxtaposition.includes(key), `${name}: ${key}`).toBe(true);
        }
        expect(text, `${name}: ${key}`).not.toMatch(/Polish adults|ポーランドの成人基準|Gwm IQ/);
      }
    }
  });
});

describe("norm families", () => {
  const [span, mrot] = NORM_FAMILIES as [(typeof NORM_FAMILIES)[number], (typeof NORM_FAMILIES)[number]];
  const SPAN = `推定 IQ（参考値・${span.names.ja}基準）`;
  const MROT = `推定 IQ（参考値・${mrot.names.ja}基準）`;
  const EMROT = `Estimated IQ (reference only, ${mrot.names.en})`;

  it("keeps the aliases equal to the first family's values", () => {
    expect(span.id).toBe("symmetry-span");
    expect(SPAN_NORM_NAMES).toBe(span.names);
    expect(SPAN_NORM_FULL).toBe(span.full);
    expect(SPAN_JUXTAPOSITION_KEYS).toBe(span.juxtapositionKeys);
    expect(isSpanKey("sspan.result.iq")).toBe(true);
    expect(isSpanKey("mrot.result.iq")).toBe(false);
  });

  it("holds the mental rotation family under its own prefix and names", () => {
    expect(mrot).toMatchObject({ id: "mental-rotation", keyPrefix: "mrot.", names: { ja: "ドイツ語圏のオンライン標本", en: "German-speaking online sample" } });
    expect(familyOfKey("mrot.share.value")).toBe(mrot);
    expect(familyOfKey("sspan.share.value")).toBe(span);
    expect(familyOfKey("result.share.value")).toBeNull();
    const adult = Object.values(REFERENCE_NAMES).flatMap((names) => Object.values(names) as string[]);
    for (const name of Object.values(mrot.names)) expect(adult).not.toContain(name);
  });

  it("accepts the mental rotation label with its interval in mrot keys and in a doc paragraph", () => {
    const jaText = `${MROT}: 104（約 95% 区間 92〜116）。`;
    const enText = `${EMROT}: 104 (about 95% interval 92 to 116).`;
    expect(findCatalogViolations([["mrot.share.value", jaText], ["mrot.share.value", enText]])).toEqual([]);
    expect(findUnqualifiedTerms(jaText)).toEqual([]);
    expect(findUnqualifiedTerms(enText)).toEqual([]);
    expect(findUnqualifiedTerms(`${SPAN}: 102（約 95% 区間 90〜114）。`)).toEqual([]);
  });

  it("refuses the mental rotation label without an interval, and in deviation wording", () => {
    expect(findCatalogViolations([["mrot.share.value", `${MROT}: 104。`]]).map((v) => v.reason)).toContain("value");
    const dev = `推定偏差値（参考値・${mrot.names.ja}基準）: 53（約 95% 区間 45〜61）。`;
    expect(findCatalogViolations([["mrot.share.value", dev]]).length).toBeGreaterThan(0);
  });

  it("counts a family's label as a full label in its own keys only", () => {
    const spanText = `${SPAN}: 102（約 95% 区間 90〜114）。`;
    const mrotText = `${MROT}: 104（約 95% 区間 92〜116）。`;
    expect(findCatalogViolations([["mrot.share.value", spanText]]).length).toBeGreaterThan(0);
    expect(findCatalogViolations([["sspan.share.value", mrotText]]).length).toBeGreaterThan(0);
    expect(findCatalogViolations([["result.share.value", mrotText]]).length).toBeGreaterThan(0);
  });

  it("refuses each pair of groups side by side outside the allow-lists", () => {
    const pairs: [string, string, string][] = [
      ["sspan.result.note", SPAN, JP],
      ["mrot.result.note", MROT, JP],
      ["mrot.result.note", MROT, SPAN],
      ["sspan.result.note", SPAN, MROT],
    ];
    for (const [key, a, b] of pairs) {
      const text = `${a}は、${b}とは比べられません。`;
      expect(juxtaposesNorms(text), key).toBe(true);
      expect(findCatalogViolations([[key, text]]).map((v) => v.reason), key).toContain("juxtaposed");
      const family = familyOfKey(key);
      const allowed = family?.juxtapositionKeys[0] ?? "";
      // In a not-comparable key every family's full label counts, so the sentence is clean.
      expect(findCatalogViolations([[allowed, text]]), allowed).toEqual([]);
    }
    expect(juxtaposesNorms(MROT)).toBe(false);
    expect(juxtaposesNorms(`${MROT} ${MROT}`)).toBe(false);
  });

  it("appears in the catalogs in its own keys, or in another family's not-comparable key", () => {
    const otherNotComparable = NORM_FAMILIES.filter((f) => f !== mrot).flatMap((f) => f.juxtapositionKeys);
    for (const [name, catalog] of Object.entries({ ja, en })) {
      for (const [key, text] of Object.entries(catalog)) {
        if (!mrot.full.some((p) => text.search(p) >= 0)) continue;
        expect(key.startsWith("mrot.") || otherNotComparable.includes(key), `${name}: ${key}`).toBe(true);
      }
    }
  });
});

describe("the symbol coding norm family", () => {
  const scode = NORM_FAMILIES[2] as (typeof NORM_FAMILIES)[number];
  const SCODE = `推定 IQ（参考値・${scode.names.ja}基準）`;
  const ESCODE = `Estimated IQ (reference only, ${scode.names.en})`;
  const MROT = `推定 IQ（参考値・${(NORM_FAMILIES[1] as (typeof NORM_FAMILIES)[number]).names.ja}基準）`;

  it("holds its own prefix, names and not-comparable key", () => {
    expect(scode).toMatchObject({
      id: "symbol-coding",
      keyPrefix: "scode.",
      names: { ja: "英語圏のオンライン標本", en: "English-speaking online sample" },
      juxtapositionKeys: ["scode.details.notComparable"],
    });
    expect(familyOfKey("scode.share.value")).toBe(scode);
    const others = [...Object.values(REFERENCE_NAMES).flatMap((names) => Object.values(names) as string[]),
      ...NORM_FAMILIES.filter((f) => f !== scode).flatMap((f) => Object.values(f.names) as string[])];
    for (const name of Object.values(scode.names)) expect(others).not.toContain(name);
  });

  it("accepts its label with an interval in its own keys, and refuses it without one or elsewhere", () => {
    const jaText = `${SCODE}: 104（約 95% 区間 92〜116）。`;
    const enText = `${ESCODE}: 104 (about 95% interval 92 to 116).`;
    expect(findCatalogViolations([["scode.share.value", jaText], ["scode.share.value", enText]])).toEqual([]);
    expect(findUnqualifiedTerms(jaText)).toEqual([]);
    expect(findCatalogViolations([["scode.share.value", `${SCODE}: 104。`]]).map((v) => v.reason)).toContain("value");
    expect(findCatalogViolations([["mrot.share.value", jaText]]).length).toBeGreaterThan(0);
    expect(findCatalogViolations([["result.share.value", jaText]]).length).toBeGreaterThan(0);
  });

  it("refuses another family's label beside it outside its not-comparable key", () => {
    const text = `${SCODE}は、${MROT}とは比べられません。`;
    expect(juxtaposesNorms(text)).toBe(true);
    expect(findCatalogViolations([["scode.result.note", text]]).map((v) => v.reason)).toContain("juxtaposed");
    expect(findCatalogViolations([["scode.details.notComparable", text]])).toEqual([]);
  });

  it("appears in the catalogs in scode keys, or in a later family's not-comparable key", () => {
    const otherNotComparable = NORM_FAMILIES.filter((f) => f !== scode).flatMap((f) => f.juxtapositionKeys);
    for (const [name, catalog] of Object.entries({ ja, en })) {
      for (const [key, text] of Object.entries(catalog)) {
        if (scode.full.some((p) => text.search(p) >= 0)) {
          expect(key.startsWith("scode.") || otherNotComparable.includes(key), `${name}: ${key}`).toBe(true);
        }
      }
    }
  });
});

describe("the vocabulary norm family", () => {
  const vocab = NORM_FAMILIES[3] as (typeof NORM_FAMILIES)[number];
  const VOCAB = `推定 IQ（参考値・${vocab.names.ja}基準）`;
  const EVOCAB = `Estimated IQ (reference only, ${vocab.names.en})`;
  const SCODE = `推定 IQ（参考値・${(NORM_FAMILIES[2] as (typeof NORM_FAMILIES)[number]).names.ja}基準）`;

  it("holds its own prefix, names and not-comparable key, apart from every other name", () => {
    expect(vocab).toMatchObject({
      id: "vocabulary",
      keyPrefix: "vocab.",
      names: { ja: "英国のオンライン標本", en: "UK online sample" },
      juxtapositionKeys: ["vocab.details.notComparable"],
    });
    expect(familyOfKey("vocab.share.value")).toBe(vocab);
    const others = [...Object.values(REFERENCE_NAMES).flatMap((names) => Object.values(names) as string[]),
      ...NORM_FAMILIES.filter((f) => f !== vocab).flatMap((f) => Object.values(f.names) as string[])];
    for (const name of Object.values(vocab.names)) expect(others).not.toContain(name);
  });

  it("accepts its label with an interval in its own keys, and refuses it without one or elsewhere", () => {
    const jaText = `${VOCAB}: 104（約 95% 区間 92〜116）。`;
    const enText = `${EVOCAB}: 104 (about 95% interval 92 to 116).`;
    expect(findCatalogViolations([["vocab.share.value", jaText], ["vocab.share.value", enText]])).toEqual([]);
    expect(findUnqualifiedTerms(enText)).toEqual([]);
    expect(findCatalogViolations([["vocab.share.value", `${VOCAB}: 104。`]]).map((v) => v.reason)).toContain("value");
    expect(findCatalogViolations([["scode.share.value", jaText]]).length).toBeGreaterThan(0);
    expect(findCatalogViolations([["result.share.value", enText]]).length).toBeGreaterThan(0);
  });

  it("refuses the symbol coding label beside it outside its not-comparable key", () => {
    const text = `${VOCAB}は、${SCODE}とは比べられません。`;
    expect(juxtaposesNorms(text)).toBe(true);
    expect(findCatalogViolations([["vocab.result.note", text]]).map((v) => v.reason)).toContain("juxtaposed");
    expect(findCatalogViolations([["vocab.details.notComparable", text]])).toEqual([]);
  });

  it("appears in the catalogs in vocab keys only", () => {
    for (const [name, catalog] of Object.entries({ ja, en })) {
      for (const [key, text] of Object.entries(catalog)) {
        if (vocab.full.some((p) => text.search(p) >= 0)) expect(key.startsWith("vocab."), `${name}: ${key}`).toBe(true);
      }
    }
  });
});

describe("the composite family (#18)", () => {
  const composite = NORM_FAMILIES[4] as (typeof NORM_FAMILIES)[number];
  const IQ = `推定 IQ（参考値・${composite.names.ja}）`;
  const DEV = `推定偏差値（参考値・${composite.names.ja}）`;
  const EIQ = `Estimated IQ (reference only, ${composite.names.en})`;

  it("holds its own prefix and names, apart from every reference name", () => {
    expect(composite).toMatchObject({ id: "composite", keyPrefix: "composite.", juxtapositionKeys: ["composite.assumptions"] });
    expect(familyOfKey("composite.value")).toBe(composite);
    const others = [...Object.values(REFERENCE_NAMES).flatMap((names) => Object.values(names) as string[]),
      ...NORM_FAMILIES.filter((f) => f !== composite).flatMap((f) => Object.values(f.names) as string[])];
    for (const name of Object.values(composite.names)) expect(others).not.toContain(name);
  });

  it("accepts its labels with an interval in its own keys, and refuses them without one or elsewhere", () => {
    const jaText = `${IQ}: 104（約 95% 区間 88〜120）。${DEV}: 53（約 95% 区間 42〜63）。`;
    const enText = `${EIQ}: 104 (about 95% interval 88 to 120).`;
    expect(findCatalogViolations([["composite.value", jaText], ["composite.value", enText]])).toEqual([]);
    expect(findCatalogViolations([["composite.value", `${IQ}: 104。`]]).map((v) => v.reason)).toContain("value");
    expect(findCatalogViolations([["result.share.value", jaText]]).length).toBeGreaterThan(0);
    expect(findCatalogViolations([["scode.share.value", enText]]).length).toBeGreaterThan(0);
  });
});

describe("the edge texts in place of an interval (2026-12-25)", () => {
  it("count as the interval after a named value, and only after it", () => {
    for (const edge of [...EDGE_TEXTS, "{edge}"]) {
      expect(findCatalogViolations([["norm.share.line", `推定 IQ（参考値・日本の成人基準）: 145 以上（${edge}）`]]), edge).toEqual([]);
      expect(findCatalogViolations([["norm.share.line", `${edge}。推定 IQ（参考値・日本の成人基準）: 145 以上`]]).map((v) => v.reason), edge).toContain("value");
      expect(findCatalogViolations([["norm.share.line", `推定 IQ: 145 以上（${edge}）`]]).length, edge).toBeGreaterThan(0);
    }
  });
});

describe("the plain value lines of the standard mode's post text (2026-12-25)", () => {
  it("only their keys may give a value without an interval, and only after the short label", () => {
    expect(PLAIN_VALUE_KEYS).toEqual(["std.share.iqPlain", "std.share.deviationPlain"]);
    for (const text of ["推定 IQ 104", "推定偏差値 53", "Estimated IQ 104"]) {
      expect(findCatalogViolations([["std.share.iqPlain", text]])).toEqual([]);
      expect(findCatalogViolations([["std.share.iq", text]]).map((v) => v.reason)).toContain("value");
      expect(findCatalogViolations([["std.result.iq", text]]).map((v) => v.reason)).toContain("value");
    }
    for (const text of ["IQ 104", "偏差値 53", "推定IQテスト 104"]) {
      expect(findCatalogViolations([["std.share.iqPlain", text]]).length, text).toBeGreaterThan(0);
    }
  });
});
