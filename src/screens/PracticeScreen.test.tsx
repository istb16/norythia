// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "../i18n/messages/en.ts";
import { PracticeScreen } from "./PracticeScreen.tsx";
import { renderScreen, savedSession, shippedData, storedSession } from "./testing.tsx";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PracticeScreen", () => {
  it("unscored and untimed", () => {
    const data = shippedData();
    const session = savedSession(data);
    const before = storedSession();
    const { container } = renderScreen(<PracticeScreen />, { path: "/practice", data, session });

    const [p1, p2] = data.practice.items;
    if (!p1 || !p2) throw new Error("practice items missing");

    // Item 1: answer correctly.
    fireEvent.click(screen.getByRole("radio", { name: `Option ${p1.answerIndex + 1}` }));
    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    expect(container.querySelector(`[data-feedback="${p1.id}"]`)?.textContent).toBe(
      en["practice.correct"] + en["practice.explain.p1"],
    );
    fireEvent.click(screen.getByRole("button", { name: "Next practice item" }));

    // Item 2: answer incorrectly.
    const wrong = (p2.answerIndex + 1) % 8;
    fireEvent.click(screen.getByRole("radio", { name: `Option ${wrong + 1}` }));
    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    expect(container.querySelector(`[data-feedback="${p2.id}"]`)?.textContent).toBe(
      `The answer is option ${p2.answerIndex + 1}.` + en["practice.explain.p2"],
    );
    expect(screen.getByRole("button", { name: "Start the test" })).toBeTruthy();

    // No timer at any point.
    expect(container.querySelector("progress")).toBeNull();
    expect(screen.queryByText(en["test.timer.label"])).toBeNull();
    const snapshot = container.innerHTML;
    act(() => {
      vi.advanceTimersByTime(300_000);
    });
    expect(container.innerHTML).toBe(snapshot);

    // Practice answers never reach the session.
    expect(storedSession()).toEqual(before);
    expect(storedSession()?.responses).toEqual([]);
  });
});
