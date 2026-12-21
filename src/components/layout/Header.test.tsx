// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderScreen } from "../../screens/testing.tsx";
import { Header } from "./Header.tsx";

afterEach(() => cleanup());

describe("Header", () => {
  it("leads to the estimated IQ test from every page but its own (#18)", () => {
    for (const path of ["/", "/tasks", "/guide", "/start/short", "/sources"]) {
      renderScreen(<Header />, { path });
      expect(document.querySelector("[data-header-start]")?.getAttribute("href"), path).toBe("/combined");
      cleanup();
    }
    renderScreen(<Header />, { path: "/combined" });
    expect(document.querySelector("[data-header-start]")).toBeNull();
  });

  it("keeps only the wordmark during a sitting", () => {
    renderScreen(<Header sitting />, { path: "/test" });
    expect(document.querySelector("[data-header-start]")).toBeNull();
    expect(document.querySelector('[role="group"]')).toBeNull();
  });
});
