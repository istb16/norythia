// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import packageJson from "../../../package.json";
import { format } from "../../i18n/index.ts";
import { en } from "../../i18n/messages/en.ts";
import { ja } from "../../i18n/messages/ja.ts";
import { renderScreen } from "../../screens/testing.tsx";
import { APP_VERSION, Footer } from "./Footer.tsx";

afterEach(() => cleanup());

describe("Footer", () => {
  it("shows the released version from package.json, in each language", () => {
    expect(APP_VERSION).toBe(packageJson.version);
    for (const [locale, catalog] of [
      ["ja", ja],
      ["en", en],
    ] as const) {
      renderScreen(<Footer />, { path: "/", locale });
      expect(document.querySelector("[data-app-version]")?.textContent, locale).toBe(format(catalog["footer.version"], { version: packageJson.version }));
      cleanup();
    }
  });

  it("shows the version during a sitting too", () => {
    renderScreen(<Footer sitting />, { path: "/test" });
    expect(document.querySelector("[data-app-version]")?.textContent).toContain(packageJson.version);
  });
});
