// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NAMING_STATEMENT, REFERENCE_NAMES } from "../i18n/claims.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { AboutScreen } from "./AboutScreen.tsx";
import { renderScreen } from "./testing.tsx";

afterEach(cleanup);

const CATALOG = { ja, en } as const;

describe("AboutScreen", () => {
  it("limits explain the references without naming one", () => {
    const allNames = [...Object.values(REFERENCE_NAMES.ja), ...Object.values(REFERENCE_NAMES.en)];
    for (const locale of ["ja", "en"] as const) {
      renderScreen(<AboutScreen />, { path: "/about", locale });
      const heading = screen.getByRole("heading", { level: 2, name: CATALOG[locale]["about.limits.heading"] });
      const text = heading.closest("section")?.querySelector("p")?.textContent ?? "";
      expect(text).toBe(CATALOG[locale]["about.limits.body"]);
      // Values are shown with the name of their reference ...
      expect(text, locale).toMatch(NAMING_STATEMENT);
      // ... but this general text names no reference itself.
      for (const name of allNames) expect(text, `${locale}: ${name}`).not.toContain(name);
      cleanup();
    }
  });
});
