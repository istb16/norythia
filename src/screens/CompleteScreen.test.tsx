// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppRoutes } from "../App.tsx";
import { finishedSession, renderScreen, shippedData } from "./testing.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

function norythiaKeys(): string[] {
  return Object.keys(localStorage).filter((k) => k.startsWith("norythia."));
}

describe("CompleteScreen", () => {
  it("delete prompt", () => {
    const data = shippedData();
    const session = finishedSession(data);
    localStorage.setItem("norythia.prefs.v1", JSON.stringify({ locale: "en" }));
    localStorage.setItem("other.app", "kept");
    renderScreen(<AppRoutes />, { path: "/complete", data, session });

    expect(screen.getByRole("heading", { level: 1, name: "The test is complete" })).toBeTruthy();
    expect(norythiaKeys()).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Delete now" }));
    // Cancel keeps everything.
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(norythiaKeys()).toHaveLength(2);
    expect(window.location.pathname).toBe("/complete");

    fireEvent.click(screen.getByRole("button", { name: "Delete now" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(norythiaKeys()).toEqual([]);
    expect(localStorage.getItem("other.app")).toBe("kept");
    expect(window.location.pathname).toBe("/");
    expect(screen.getByRole("heading", { level: 1, name: "NORYTHIA" })).toBeTruthy();
  });
});
