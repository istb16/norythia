// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { detectLocale, format, I18nProvider, PREFS_KEY, useLocale, useT } from "./index.ts";

afterEach(cleanup);

describe("detectLocale", () => {
  it("detectLocale", () => {
    expect(detectLocale(["ja-JP"], null)).toBe("ja");
    expect(detectLocale(["fr", "ja"], null)).toBe("en");
    expect(detectLocale([], null)).toBe("en");
    expect(detectLocale(["ja"], "en")).toBe("en");
  });
});

function Probe() {
  const t = useT();
  const [locale, setLocale] = useLocale();
  return (
    <div>
      <p>{t("disclaimer.main")}</p>
      <button type="button" onClick={() => setLocale(locale === "ja" ? "en" : "ja")}>
        toggle
      </button>
    </div>
  );
}

describe("format and lang", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("format", () => {
    expect(format("{a} of {b}", { a: 3, b: "x" })).toBe("3 of x");
    expect(format("keep {unknown}", { a: 1 })).toBe("keep {unknown}");
    expect(format("no vars {a}")).toBe("no vars {a}");
  });

  it("toggling the locale sets <html lang> and saves the pref", () => {
    render(
      <I18nProvider initialLocale="ja">
        <Probe />
      </I18nProvider>,
    );
    expect(document.documentElement.lang).toBe("ja");
    expect(
      screen.getByText(
        "本サービスは IQ テストではなく、医療・臨床上の診断を目的とするものでもありません。項目パラメータは別の集団での較正から借りた近似値で、尺度は標準化されていません。日本の成人を基準にした値は、公開データから求めた推定値（参考値）としてだけ示します。",
      ),
    ).toBeTruthy();

    act(() => {
      screen.getByRole("button", { name: "toggle" }).click();
    });
    expect(document.documentElement.lang).toBe("en");
    expect(
      screen.getByText(
        "NORYTHIA is not an IQ test and is not a medical or clinical diagnostic tool. Item parameters are approximate values from a calibration in another group, and the scale is not normed. Values relative to Japanese adults are shown only as estimates (reference values) derived from public data.",
      ),
    ).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null")).toEqual({ locale: "en" });
  });

  it("uses the saved pref when no locale is given", () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(document.documentElement.lang).toBe("en");
  });
});
