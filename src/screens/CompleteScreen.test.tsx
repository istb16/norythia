// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppRoutes } from "../App.tsx";
import { en } from "../i18n/messages/en.ts";
import { finishedSession, renderScreen, shippedData, preloadScreens } from "./testing.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function norythiaKeys(): string[] {
  return Object.keys(localStorage).filter((k) => k.startsWith("norythia."));
}

describe("CompleteScreen", () => {
  it("shows only the completion text and the link to the result", () => {
    const data = shippedData();
    const session = finishedSession(data);
    localStorage.setItem("norythia.prefs.v1", JSON.stringify({ locale: "en" }));
    renderScreen(<AppRoutes />, { path: "/complete", data, session });
    const before = norythiaKeys();
    expect(before).toHaveLength(2);

    expect(screen.getByRole("heading", { level: 1, name: en["complete.title"] })).toBeTruthy();
    expect(screen.getByText(en["complete.body"])).toBeTruthy();
    expect(screen.getByRole("link", { name: en["complete.viewResult"] }).getAttribute("href")).toBe("/result");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(norythiaKeys()).toEqual(before);
  });
});
