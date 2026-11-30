// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answer, startSession } from "../core/session/engine.ts";
import { SESSION_KEY, saveSession } from "../core/session/storage.ts";
import { useAppState } from "./AppState.tsx";
import { TestScreen } from "./TestScreen.tsx";
import { renderScreen, savedSession, shippedData, storedSession } from "./testing.tsx";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** What another tab's write looks like to this one. */
function otherTabWrote(key: string | null) {
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key }));
  });
}

function heading() {
  return screen.queryByRole("heading", { level: 1 })?.textContent ?? null;
}

/** The test screen plus a "delete everything" button, as the footer offers. */
function TestWithDelete() {
  const { deleteAll } = useAppState();
  return (
    <>
      <button type="button" onClick={deleteAll}>
        Delete
      </button>
      <TestScreen />
    </>
  );
}

/** Starts a session with seed 7, as `/start` does, then shows the test. */
function BeginThenTest() {
  const { data, beginSession } = useAppState();
  return (
    <>
      <button type="button" onClick={() => beginSession(startSession(data, 7, Date.now()))}>
        Begin
      </button>
      <TestScreen />
    </>
  );
}

describe("AppState across tabs", () => {
  it("deletion in another tab is followed and never undone", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    advance(2000);

    localStorage.clear();
    otherTabWrote(null);
    expect(heading()).toBeNull();
    advance(10_000);
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("deletion in another tab is not undone even before the event arrives", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    localStorage.removeItem(SESSION_KEY);
    advance(5000);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(heading()).toBeNull();
  });

  it("a session replaced in another tab is adopted, not overwritten", () => {
    const data = shippedData();
    const session = savedSession(data, 1);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    const other = answer(startSession(data, 2, Date.now()), data, 0, 1000);
    saveSession(other, Date.now());
    advance(5000);
    expect(storedSession()?.seed).toBe(2);
    expect(storedSession()?.responses).toHaveLength(1);
    expect(heading()).toBe("Item 2");

    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(storedSession()?.seed).toBe(2);
    expect(storedSession()?.responses).toHaveLength(2);
  });

  it("progress made in another tab is not rolled back", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    const ahead = answer(session, data, 0, 1000);
    saveSession(ahead, Date.now());
    otherTabWrote(SESSION_KEY);
    expect(heading()).toBe("Item 2");
    advance(5000);
    expect(storedSession()?.responses).toEqual(ahead.responses);
  });

  it("this tab's stale answer is refused and the newer state shown", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    // Another tab answered twice; this one has not heard yet.
    const ahead = answer(answer(session, data, 0, 1000), data, 0, 1000);
    saveSession(ahead, Date.now());
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(storedSession()?.responses).toEqual(ahead.responses);
    expect(heading()).toBe("Item 3");
  });

  it("this tab's answer is refused when the other tab is ahead by exactly one", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    const ahead = answer(session, data, 0, 1000);
    saveSession(ahead, Date.now());
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(storedSession()?.responses).toEqual(ahead.responses);
    expect(heading()).toBe("Item 2");
  });

  it("a refused answer that leaves the same item shown keeps the timer running", () => {
    const data = shippedData();
    const session = savedSession(data, 2);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    const other = startSession(data, 3, Date.now());
    expect(other.currentItemId).toBe(session.currentItemId);
    saveSession(other, Date.now());
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(storedSession()?.seed).toBe(3);
    expect(storedSession()?.responses).toHaveLength(0);
    expect(heading()).toBe("Item 1");

    advance(5000);
    expect(storedSession()?.currentElapsedMs).toBeGreaterThanOrEqual(4000);
  });

  it("deleting in this tab while the test runs is not undone by the unmounting timer", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestWithDelete />, { path: "/test", data, session });
    advance(3000);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(heading()).toBeNull();
    advance(10_000);
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("a session whose first save failed is saved once storage works again", () => {
    const data = shippedData();
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    renderScreen(<BeginThenTest />, { path: "/test", data });
    fireEvent.click(screen.getByRole("button", { name: "Begin" }));
    expect(heading()).toBe("Item 1");
    advance(5000);
    expect(storedSession()).toBeNull();
    expect(heading()).toBe("Item 1");

    setItem.mockRestore();
    advance(5000);
    expect(storedSession()?.seed).toBe(7);
    expect(storedSession()?.currentElapsedMs).toBe(10_000);
  });
});
