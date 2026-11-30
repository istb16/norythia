// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { detectLocale, format, I18nProvider, PREFS_KEY, useLocale, useT } from "./index.ts";
import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";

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
      screen.getByText(ja["disclaimer.main"]),
    ).toBeTruthy();

    act(() => {
      screen.getByRole("button", { name: "toggle" }).click();
    });
    expect(document.documentElement.lang).toBe("en");
    expect(
      screen.getByText(en["disclaimer.main"]),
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
