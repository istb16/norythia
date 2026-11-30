import { describe, expect, it } from "vitest";
import { HASHTAG, SERVICE_NAME, SITE_URL } from "../../config.ts";
import scaleJson from "../../../public/data/scale.v1.json";
import { findUnqualifiedTerms } from "../../i18n/claims.ts";
import { format } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import {
  MAX_WEIGHTED_LENGTH,
  buildIntentUrl,
  buildShareText,
  isOverLimit,
  weightedLength,
} from "./share.ts";

describe("share", () => {
  it("encoding", () => {
    const text = "図形の推理 #タグ & more\n2 行目";
    const url = new URL(buildIntentUrl(text));
    expect(url.host).toBe("x.com");
    expect(url.pathname).toBe("/intent/tweet");
    const encoded = buildIntentUrl(text).split("?text=")[1] ?? "";
    expect(encoded).not.toMatch(/[#&\n ]/);
    expect(decodeURIComponent(encoded)).toBe(text);
    expect(url.searchParams.get("text")).toBe(text);
  });

  it("defaults", () => {
    const text = buildShareText(ja["result.share.line"]);
    expect(text).toBe(`${ja["result.share.line"]}\n${SITE_URL} ${HASHTAG}`);
    expect(text).toContain(SERVICE_NAME);
    expect(text).toContain(SITE_URL);
    expect(text).toContain("#NORYTHIA");
    expect(text).not.toMatch(/θ|\d\.\d/);
  });

  it("second line", () => {
    const text = buildShareText("first", "second");
    expect(text).toBe(`first\nsecond\n${SITE_URL} ${HASHTAG}`);
    expect(buildShareText("first", null)).toBe(buildShareText("first"));
  });

  it("estimate line", () => {
    const vars = { ageMin: 16, ageMax: 65, iq: 104, lo: 82, hi: 126 };
    const jaLine = format(ja["norm.share.line"], vars);
    expect(jaLine).toContain("推定 IQ（参考値）");
    expect(jaLine).toContain("日本の成人（16〜65 歳）");
    expect(jaLine).toContain("約 95% 区間 82〜126");
    expect(jaLine).toContain("推定値で、保証はありません。");
    const enLine = format(en["norm.share.line"], vars);
    expect(enLine).toContain("Estimated IQ (reference value)");
    expect(enLine).toContain("Japanese adults aged 16 to 65");
    expect(enLine).toContain("82 to 126");
    expect(enLine).toContain("not guaranteed");
    for (const line of [jaLine, enLine]) {
      expect(findUnqualifiedTerms(line), line).toEqual([]);
    }
  });

  it("length with θ and the estimate at their longest", () => {
    const norms = scaleJson.norms;
    const { iq } = norms.scores;
    const top = iq.mean + iq.sd * norms.display.zMax;
    const bottom = iq.mean + iq.sd * norms.display.zMin;
    for (const catalog of [ja, en]) {
      const bound = (value: number, key: "norm.result.atOrAbove" | "norm.result.atOrBelow") =>
        format(catalog[key], { value });
      const line = format(catalog["norm.share.line"], {
        ageMin: norms.population.ageMin,
        ageMax: norms.population.ageMax,
        iq: bound(top, "norm.result.atOrAbove"),
        lo: bound(bottom, "norm.result.atOrBelow"),
        hi: bound(top, "norm.result.atOrAbove"),
      });
      const text = buildShareText(format(catalog["result.share.lineWithTheta"], { theta: "-10.00" }), line);
      expect(isOverLimit(text), text).toBe(false);
    }
  });

  it("weighted length", () => {
    expect(weightedLength("abc")).toBe(3);
    expect(weightedLength("図形")).toBe(4);
    expect(weightedLength("https://norythia.web.app/some/very/long/path")).toBe(23);
    expect(weightedLength("見て https://example.com")).toBe(2 + 2 + 1 + 23);

    expect(isOverLimit("a".repeat(MAX_WEIGHTED_LENGTH))).toBe(false);
    expect(isOverLimit("a".repeat(MAX_WEIGHTED_LENGTH + 1))).toBe(true);
    expect(isOverLimit("図".repeat(141))).toBe(true);
    expect(isOverLimit("図".repeat(140))).toBe(false);
  });
});
