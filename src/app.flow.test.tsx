// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "./App.tsx";
import { formLength, startSession } from "./core/session/engine.ts";
import { format } from "./i18n/index.ts";
import { en } from "./i18n/messages/en.ts";
import { PREFS_KEY } from "./core/session/storage.ts";
import { finishedSession, shippedData, storedSession } from "./screens/testing.tsx";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
});
afterEach(cleanup);

function renderApp(path: string) {
  const data = shippedData();
  window.history.replaceState(null, "", path);
  render(<App loadData={() => Promise.resolve(data)} />);
  return data;
}

function main() {
  return within(screen.getByRole("main"));
}

function footerNav() {
  return within(screen.getByRole("navigation", { name: "Site information" }));
}

describe("app flow", () => {
  it("end to end", async () => {
    const data = renderApp("/");
    expect(await screen.findByRole("heading", { level: 1, name: "NORYTHIA" })).toBeTruthy();

    // Top → start
    fireEvent.click(main().getByRole("link", { name: "Begin" }));
    expect(window.location.pathname).toBe("/start");
    const begin = main().getByRole("button", { name: "Go to practice" }) as HTMLButtonElement;
    for (const label of [
      "I am 18 or older",
      "I am in a quiet place and can work without interruption",
      "I understand that my answers and results are processed only in this browser",
    ]) {
      expect(begin.disabled).toBe(true);
      fireEvent.click(main().getByRole("checkbox", { name: label }));
    }
    fireEvent.click(begin);

    // Practice: both items answered, nothing enters the session.
    expect(window.location.pathname).toBe("/practice");
    const started = storedSession();
    expect(started?.responses).toEqual([]);
    for (let i = 0; i < data.practice.items.length; i += 1) {
      fireEvent.click(main().getByRole("radio", { name: "Option 1" }));
      fireEvent.click(main().getByRole("button", { name: "Answer" }));
      const isLast = i === data.practice.items.length - 1;
      fireEvent.click(main().getByRole("button", { name: isLast ? "Start the test" : "Next practice item" }));
    }

    // Test: practice left no trace and the first item matches a session without practice.
    expect(window.location.pathname).toBe("/test");
    const atTest = storedSession();
    expect(atTest?.responses).toEqual([]);
    const seed = atTest?.seed ?? -1;
    expect(atTest?.currentItemId).toBe(startSession(data, seed, 0).currentItemId);

    let answered = 0;
    while (window.location.pathname === "/test") {
      expect(main().getByRole("heading", { level: 1 }).textContent).toBe(`Item ${answered + 1}`);
      fireEvent.click(main().getByRole("radio", { name: "Option 1" }));
      fireEvent.click(main().getByRole("button", { name: "Submit answer" }));
      answered += 1;
      expect(answered).toBeLessThanOrEqual(formLength(data));
    }
    expect(answered).toBe(64);
    expect(storedSession()?.status).toBe("finished");
    expect(storedSession()?.responses).toHaveLength(formLength(data));

    // Complete → result → delete.
    expect(window.location.pathname).toBe("/complete");
    fireEvent.click(main().getByRole("link", { name: "View result" }));
    expect(window.location.pathname).toBe("/result");
    expect(main().getByRole("heading", { level: 1, name: "Result" })).toBeTruthy();

    // The result carries the estimate block, computed from the shipped norms.
    const norms = data.scale.norms;
    if (!norms) throw new Error("the shipped scale has norms");
    expect(
      main().getByRole("heading", {
        level: 2,
        name: format(en["norm.result.heading"], { ageMin: norms.population.ageMin, ageMax: norms.population.ageMax }),
      }),
    ).toBeTruthy();
    expect(main().getByText(en["norm.result.iq"])).toBeTruthy();
    expect(main().getByText(en["norm.result.deviation"])).toBeTruthy();
    expect(main().getByRole("combobox", { name: en["norm.age.label"] })).toBeTruthy();

    fireEvent.click(main().getByRole("button", { name: "Delete saved data" }));
    fireEvent.click(main().getByRole("button", { name: "Delete" }));
    expect(localStorage.length).toBe(0);
    expect(window.location.pathname).toBe("/");
    expect(main().getByRole("heading", { level: 1, name: "NORYTHIA" })).toBeTruthy();
  });

  it("sources links", async () => {
    const sourcesHeading = { level: 1, name: "Sources and method" } as const;

    renderApp("/");
    await screen.findByRole("heading", { level: 1, name: "NORYTHIA" });
    fireEvent.click(footerNav().getByRole("link", { name: "Sources and method" }));
    expect(window.location.pathname).toBe("/sources");
    expect(main().getByRole("heading", sourcesHeading)).toBeTruthy();
    cleanup();

    renderApp("/about");
    await screen.findByRole("heading", { level: 1, name: "About the measurement" });
    fireEvent.click(main().getByRole("link", { name: "Sources and method in detail" }));
    expect(window.location.pathname).toBe("/sources");
    expect(main().getByRole("heading", sourcesHeading)).toBeTruthy();
    cleanup();

    finishedSession(shippedData());
    renderApp("/result/details");
    await screen.findByRole("heading", { level: 1, name: "Detailed explanation" });
    fireEvent.click(main().getByRole("link", { name: "How it is computed, and sources" }));
    expect(window.location.pathname).toBe("/sources");
    expect(main().getByRole("heading", sourcesHeading)).toBeTruthy();
  });
});
