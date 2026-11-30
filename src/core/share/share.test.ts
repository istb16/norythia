import { describe, expect, it } from "vitest";
import { HASHTAG, SERVICE_NAME, SITE_URL } from "../../config.ts";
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
