// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { optionOrder } from "../core/session/engine.ts";
import { SESSION_KEY, loadSession, saveSession } from "../core/session/storage.ts";
import { en } from "../i18n/messages/en.ts";
import { navigate, useRoute } from "../router/router.tsx";
import { TestScreen } from "./TestScreen.tsx";
import { renderScreen, savedSession, shippedData, storedSession } from "./testing.tsx";

/** Shows the test only on `/test`, as the app's routes do. */
function OnlyOnTest() {
  const { path } = useRoute();
  return path === "/test" ? <TestScreen /> : null;
}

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

function heading() {
  return screen.getByRole("heading", { level: 1 });
}

describe("TestScreen", () => {
  it("keyboard", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    expect(heading().textContent).toBe("Item 1");
    const firstId = session.currentItemId ?? "";

    fireEvent.keyDown(document.body, { key: "3" });
    const chosen = optionOrder(session.seed, firstId)[2];
    expect((screen.getByRole("radio", { name: "Option 3" }) as HTMLInputElement).checked).toBe(true);

    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2");
    expect(document.activeElement).toBe(heading());
    const stored = storedSession();
    expect(stored?.responses).toHaveLength(1);
    expect(stored?.responses[0]?.itemId).toBe(firstId);
    expect(stored?.responses[0]?.optionIndex).toBe(chosen);
    expect(stored?.currentItemId).not.toBe(firstId);
    // The selection does not carry over to the next item.
    expect(screen.getAllByRole("radio").some((r) => (r as HTMLInputElement).checked)).toBe(false);
  });

  it("timer", () => {
    const data = shippedData();
    const session = savedSession(data);
    const first = renderScreen(<TestScreen />, { path: "/test", data, session });

    advance(5000);
    expect(storedSession()?.currentElapsedMs).toBe(5000);
    first.unmount();

    const resumed = loadSession(Date.now(), data);
    expect(resumed?.currentElapsedMs).toBe(5000);
    renderScreen(<TestScreen />, { path: "/test", data, session: resumed });
    expect(screen.getByText("115 seconds left")).toBeTruthy();

    advance(114_750);
    expect(heading().textContent).toBe("Item 1");
    expect(storedSession()?.responses).toHaveLength(0);

    advance(250);
    const stored = storedSession();
    expect(stored?.responses).toHaveLength(1);
    expect(stored?.responses[0]).toMatchObject({
      itemId: session.currentItemId,
      optionIndex: null,
      correct: false,
      timedOut: true,
    });
    expect(heading().textContent).toBe("Item 2");
    expect(screen.getByText(en["test.timedOut"])).toBeTruthy();
    expect(screen.getByText("120 seconds left")).toBeTruthy();
  });

  it("pagehide", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    advance(3000);
    expect(storedSession()?.currentElapsedMs).toBe(0);
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(storedSession()?.currentElapsedMs).toBe(3000);
  });

  it("announcements", () => {
    const data = shippedData();
    const session = savedSession(data);
    const { container } = renderScreen(<TestScreen />, { path: "/test", data, session });
    const region = () => container.querySelector('[data-live="timer"]');
    expect(region()?.getAttribute("aria-live")).toBe("polite");

    const changes: number[] = [];
    let last = region()?.textContent ?? "";
    expect(last).toBe("");
    for (let second = 1; second < 120; second++) {
      advance(1000);
      const text = region()?.textContent ?? "";
      if (second < 90) expect(text).toBe("");
      if (text !== last) changes.push(second);
      last = text;
    }
    expect(changes).toEqual([90, 110]);
    expect(last).toBe("10 seconds left.");
  });

  it("save failure", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    expect(screen.queryByText(en["test.saveFailed"])).toBeNull();
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2");
    expect(screen.getAllByText(en["test.saveFailed"])).toHaveLength(1);

    fireEvent.keyDown(document.body, { key: "2" });
    fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
    expect(heading().textContent).toBe("Item 3");
    advance(5000);
    expect(screen.getAllByText(en["test.saveFailed"])).toHaveLength(1);
  });

  it("resumes at the limit and times out on the first tick", () => {
    const data = shippedData();
    const limit = data.model.timing.itemSeconds * 1000;
    const fresh = savedSession(data);
    saveSession({ ...fresh, currentElapsedMs: limit }, Date.now());
    const resumed = loadSession(Date.now(), data);
    expect(resumed?.currentElapsedMs).toBe(limit);

    renderScreen(<TestScreen />, { path: "/test", data, session: resumed });
    expect(screen.getByText("0 seconds left")).toBeTruthy();
    advance(250);
    const stored = storedSession();
    expect(stored?.responses).toHaveLength(1);
    expect(stored?.responses[0]).toMatchObject({ itemId: fresh.currentItemId, timedOut: true, optionIndex: null });
    expect(heading().textContent).toBe("Item 2");
  });

  it("an answer after the deadline is recorded as a timeout", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    fireEvent.keyDown(document.body, { key: "1" });

    // The clock passes the limit before the next tick has run.
    vi.setSystemTime(Date.now() + data.model.timing.itemSeconds * 1000 + 100);
    fireEvent.keyDown(document.body, { key: "Enter" });

    const stored = storedSession();
    expect(stored?.responses).toHaveLength(1);
    expect(stored?.responses[0]).toMatchObject({
      itemId: session.currentItemId,
      optionIndex: null,
      correct: false,
      timedOut: true,
    });
    expect(heading().textContent).toBe("Item 2");
    expect(screen.getByText(en["test.timedOut"])).toBeTruthy();

    // The expired item is not recorded a second time by the tick.
    advance(1000);
    expect(storedSession()?.responses).toHaveLength(1);
  });

  it("timing out every item goes to /complete, and pagehide after expiry saves nothing", () => {
    const data = shippedData();
    const limit = data.model.timing.itemSeconds * 1000;
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    advance(limit);
    expect(storedSession()?.responses).toHaveLength(1);
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    const afterFirst = storedSession();
    expect(afterFirst?.responses).toHaveLength(1);
    expect(afterFirst?.currentElapsedMs).toBe(0);
    expect(afterFirst?.currentItemId).not.toBe(session.currentItemId);

    let items = 1;
    while (window.location.pathname === "/test") {
      advance(limit);
      items += 1;
      expect(items).toBeLessThanOrEqual(data.model.stopping.maxItems);
    }
    expect(window.location.pathname).toBe("/complete");
    const done = storedSession();
    expect(done?.status).toBe("finished");
    expect(done?.responses).toHaveLength(data.model.stopping.maxItems);
    expect(done?.responses.every((r) => r.timedOut && !r.correct && r.optionIndex === null)).toBe(true);

    const snapshot = localStorage.getItem(SESSION_KEY);
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    advance(10_000);
    expect(localStorage.getItem(SESSION_KEY)).toBe(snapshot);
  });

  it("leaving /test keeps the time spent", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<OnlyOnTest />, { path: "/test", data, session });

    advance(3000);
    expect(storedSession()?.currentElapsedMs).toBe(0);
    act(() => navigate("/about"));
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(storedSession()?.currentElapsedMs).toBe(3000);

    // The clock does not run while away, and resumes from the saved time.
    advance(30_000);
    act(() => navigate("/test"));
    expect(screen.getByText("117 seconds left")).toBeTruthy();

    // An answered item is not saved again when leaving right after.
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    act(() => navigate("/about"));
    const stored = storedSession();
    expect(stored?.responses).toHaveLength(1);
    expect(stored?.responses[0]?.rtMs).toBe(3000);
    expect(stored?.currentItemId).not.toBe(session.currentItemId);
    expect(stored?.currentElapsedMs).toBe(0);
  });

  it("goes to /complete after the last item", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    for (let i = 0; i < data.model.stopping.maxItems; i++) {
      fireEvent.keyDown(document.body, { key: "1" });
      fireEvent.keyDown(document.body, { key: "Enter" });
    }
    expect(window.location.pathname).toBe("/complete");
    expect(storedSession()?.status).toBe("finished");
  });
});
