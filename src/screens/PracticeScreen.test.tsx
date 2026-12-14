// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { format } from "../i18n/index.ts";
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

    // Four options, like the test.
    expect(screen.getAllByRole("radio")).toHaveLength(4);

    // Item 1: answer correctly.
    fireEvent.click(screen.getByRole("radio", { name: `Option ${p1.answerIndex + 1}` }));
    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    expect(container.querySelector(`[data-feedback="${p1.id}"]`)?.textContent).toBe(
      en["practice.correct"] + en["practice.explain.p1"],
    );
    fireEvent.click(screen.getByRole("button", { name: "Next practice item" }));

    // Item 2: answer incorrectly.
    const wrong = (p2.answerIndex + 1) % p2.options.length;
    fireEvent.click(screen.getByRole("radio", { name: `Option ${wrong + 1}` }));
    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    expect(container.querySelector(`[data-feedback="${p2.id}"]`)?.textContent).toBe(
      `The answer is option ${p2.answerIndex + 1}.` + en["practice.explain.p2"],
    );
    expect(screen.getByRole("button", { name: "Start the test" })).toBeTruthy();
    expect(screen.getByText("The test has 64 items, each with a limit of 30 seconds.")).toBeTruthy();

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

  it("names the short form's item count before the test", () => {
    const data = shippedData();
    const session = savedSession(data, 12345, "short");
    renderScreen(<PracticeScreen />, { path: "/practice", data, session });
    for (let i = 0; i < data.practice.items.length; i += 1) {
      fireEvent.click(screen.getByRole("radio", { name: "Option 1" }));
      fireEvent.click(screen.getByRole("button", { name: "Answer" }));
      if (i < data.practice.items.length - 1) fireEvent.click(screen.getByRole("button", { name: "Next practice item" }));
    }
    expect(screen.getByText("The test has 24 items, each with a limit of 30 seconds.")).toBeTruthy();
  });

  it("carries the progress in the heading and shows the intro on the first item only", () => {
    const data = shippedData();
    renderScreen(<PracticeScreen />, { path: "/practice", data, session: savedSession(data) });
    const total = data.practice.items.length;
    const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
    const intro = format(en["practice.intro"], { total });
    expect(heading()).toBe(format(en["practice.progress"], { current: 1, total }));
    expect(screen.getByText(intro)).toBeTruthy();
    expect(document.title).toContain(en["practice.title"]);
    fireEvent.click(screen.getByRole("radio", { name: "Option 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Next practice item" }));
    expect(heading()).toBe(format(en["practice.progress"], { current: 2, total }));
    expect(screen.queryByText(intro)).toBeNull();
  });

  it("marks the right option after an answer only, and brings the feedback into view", () => {
    const data = shippedData();
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    const { container } = renderScreen(<PracticeScreen />, { path: "/practice", data, session: savedSession(data) });
    const [p1] = data.practice.items;
    if (!p1) throw new Error("practice items missing");
    const marked = () => [...container.querySelectorAll("[data-correct]")];

    const wrong = (p1.answerIndex + 1) % p1.options.length;
    fireEvent.click(screen.getByRole("radio", { name: `Option ${wrong + 1}` }));
    expect(marked()).toHaveLength(0);
    expect(screen.queryByText(en["practice.correctMark"])).toBeNull();
    expect(scroll).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    const [mark, ...rest] = marked();
    expect(rest).toHaveLength(0);
    expect(mark?.querySelector("input")?.getAttribute("aria-label")).toBe(`Option ${p1.answerIndex + 1}`);
    expect(mark?.textContent).toContain(en["practice.correctMark"]);
    // The feedback and "Next" share the block brought into view, nearest edge, no animation.
    expect(scroll).toHaveBeenCalledTimes(1);
    const block = scroll.mock.contexts[0] as Element;
    expect(block.contains(container.querySelector(`[data-feedback="${p1.id}"]`))).toBe(true);
    expect(block.contains(screen.getByRole("button", { name: "Next practice item" }))).toBe(true);
    expect(scroll.mock.calls[0]).toEqual([{ block: "nearest" }]);
  });

  it("goes to the test once the test has started, so going back does not reopen practice (#75)", () => {
    const data = shippedData();
    const fresh = savedSession(data);
    const started = { ...fresh, currentElapsedMs: 4_000 };
    renderScreen(<PracticeScreen />, { path: "/practice", data, session: started });
    expect(window.location.pathname).toBe("/test");
  });

  it("stays on practice while nothing of the test has run", () => {
    const data = shippedData();
    renderScreen(<PracticeScreen />, { path: "/practice", data, session: savedSession(data) });
    expect(window.location.pathname).toBe("/practice");
  });
});
