import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../styles/tokens.css";
import "../styles/global.css";
import { TestScreen } from "./TestScreen.tsx";
import { renderScreen, savedSession, shippedData, storedSession } from "./testing.tsx";

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
});

function heading() {
  return screen.getByRole("heading", { level: 1 });
}

describe("TestScreen in a real browser", () => {
  it("answers with real key presses and moves focus to the next heading", async () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    expect(heading().textContent).toBe("Item 1 of 64");

    await userEvent.keyboard("3");
    expect((screen.getByRole("radio", { name: "Option 3" }) as HTMLInputElement).checked).toBe(true);
    // Only 1 to 4 select; a digit past the option count changes nothing.
    await userEvent.keyboard("5");
    expect((screen.getByRole("radio", { name: "Option 3" }) as HTMLInputElement).checked).toBe(true);
    await userEvent.keyboard("4");
    expect((screen.getByRole("radio", { name: "Option 4" }) as HTMLInputElement).checked).toBe(true);

    await userEvent.keyboard("{Enter}");
    await expect.poll(() => heading().textContent).toBe("Item 2 of 64");
    expect(document.activeElement).toBe(heading());
    expect(storedSession()?.responses).toHaveLength(1);
  });

  it("lays out the matrix and every option figure with a visible size", () => {
    const data = shippedData();
    renderScreen(<TestScreen />, { path: "/test", data, session: savedSession(data) });

    const matrix = screen.getByRole("img");
    const box = matrix.getBoundingClientRect();
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);

    const figures = matrix.querySelectorAll("svg");
    expect(figures.length).toBe(8);
    for (const svg of figures) {
      const r = svg.getBoundingClientRect();
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
    }

    const options = screen.getAllByRole("radio");
    expect(options).toHaveLength(4);
    for (const radio of options) {
      const figure = radio.closest("label")?.querySelector("svg");
      const r = figure?.getBoundingClientRect();
      expect(r?.width ?? 0).toBeGreaterThan(0);
      expect(r?.height ?? 0).toBeGreaterThan(0);
    }
  });

  it("keeps the matrix and the options in place when the warning appears", async () => {
    const data = shippedData();
    const fresh = savedSession(data);
    // Start just before the warning point, so the warning appears within a second.
    const session = { ...fresh, currentElapsedMs: data.model.timing.warningSeconds * 1000 - 500 };
    const { container } = renderScreen(<TestScreen />, { path: "/test", data, session });
    const region = () => container.querySelector('[data-live="timer"]')?.textContent ?? "";
    const boxes = () =>
      [screen.getByRole("img"), ...screen.getAllByRole("radio").map((radio) => radio.closest("label"))].map((el) => {
        const r = el?.getBoundingClientRect();
        return [r?.top, r?.left, r?.width, r?.height];
      });

    const visibility = () => {
      const warning = container.querySelector("[data-timer-warning]");
      return warning ? getComputedStyle(warning).visibility : null;
    };

    expect(region()).toBe("");
    expect(visibility()).toBe("hidden");
    const before = boxes();
    await expect.poll(region, { timeout: 3000 }).not.toBe("");
    expect(visibility()).toBe("visible");
    expect(boxes()).toEqual(before);
  });
});
