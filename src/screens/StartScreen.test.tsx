// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StartScreen } from "./StartScreen.tsx";
import { renderScreen, shippedData, storedSession } from "./testing.tsx";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("StartScreen", () => {
  it("consent gate", () => {
    renderScreen(<StartScreen />, { path: "/start" });
    const begin = screen.getByRole("button", { name: "Go to practice" }) as HTMLButtonElement;
    const boxes = [
      "I am 18 or older",
      "I am in a quiet place and can work without interruption",
      "I understand that my answers and results are processed only in this browser",
    ].map((name) => screen.getByRole("checkbox", { name }));

    expect(begin.disabled).toBe(true);
    fireEvent.click(boxes[0]!);
    expect(begin.disabled).toBe(true);
    fireEvent.click(boxes[1]!);
    expect(begin.disabled).toBe(true);
    fireEvent.click(boxes[2]!);
    expect(begin.disabled).toBe(false);
    fireEvent.click(boxes[1]!);
    expect(begin.disabled).toBe(true);
    fireEvent.click(begin);
    expect(storedSession()).toBeNull();

    fireEvent.click(boxes[1]!);
    fireEvent.click(begin);
    const session = storedSession();
    expect(session?.consent).toBe(true);
    expect(session?.responses).toEqual([]);
    expect(window.location.pathname).toBe("/practice");
  });

  it("shows the item limit, the item count and the fixed order", () => {
    renderScreen(<StartScreen />, { path: "/start" });
    expect(screen.getByText(/limit of 30 seconds/)).toBeTruthy();
    expect(
      screen.getByText("You answer all 64 items in an order set when you begin, and you cannot go back to an earlier item."),
    ).toBeTruthy();
    expect(
      screen.getByText("Answering the test takes at most 32 minutes, plus time for the practice and instructions."),
    ).toBeTruthy();
    expect(screen.queryByText(/based on your answers/)).toBeNull();
  });

  it("computes the answering time from the loaded limit and item count", () => {
    const data = shippedData();
    const slower = { ...data, model: { ...data.model, timing: { ...data.model.timing, itemSeconds: 45 } } };
    renderScreen(<StartScreen />, { path: "/start", data: slower });
    // 64 items × 45 s = 48 min.
    expect(screen.getByText(/at most 48 minutes/)).toBeTruthy();
    expect(screen.queryByText(/at most 32 minutes/)).toBeNull();
  });
});
