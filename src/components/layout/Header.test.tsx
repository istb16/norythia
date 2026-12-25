// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderScreen } from "../../screens/testing.tsx";
import { Header } from "./Header.tsx";

afterEach(() => cleanup());

describe("Header", () => {
  it("leads to the top page, where the mode is chosen, from every page without a start of its own (2026-12-25)", () => {
    for (const path of ["/tasks", "/guide", "/start/short", "/sources"]) {
      renderScreen(<Header />, { path });
      expect(document.querySelector("[data-header-start]")?.getAttribute("href"), path).toBe("/");
      cleanup();
    }
    for (const path of ["/", "/simple", "/combined"]) {
      renderScreen(<Header />, { path });
      expect(document.querySelector("[data-header-start]"), path).toBeNull();
      cleanup();
    }
  });

  it("keeps only the wordmark during a sitting", () => {
    renderScreen(<Header sitting />, { path: "/test" });
    expect(document.querySelector("[data-header-start]")).toBeNull();
    expect(document.querySelector('[role="group"]')).toBeNull();
  });
});
