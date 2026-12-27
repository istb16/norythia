// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extendSession, formLength, optionOrder, timeout } from "../core/session/engine.ts";
import { SESSION_KEY, loadSession, saveSession } from "../core/session/storage.ts";
import { en } from "../i18n/messages/en.ts";
import { navigate, useRoute } from "../router/router.tsx";
import { TestScreen } from "./TestScreen.tsx";
import { finishedSession, renderScreen, savedSession, shippedData, storedSession } from "./testing.tsx";
import { SAVE_INTERVAL_MS } from "./useItemTimer.ts";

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

/** The seconds shown as remaining on the timer. */
function remainingShown(): number {
  const text = screen.getByText(/^\d+ seconds left$/).textContent ?? "";
  return Number.parseInt(text, 10);
}

describe("TestScreen", () => {
  it("keyboard", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    expect(heading().textContent).toBe("Item 1 of 64");
    expect(screen.getByText(`Item 1 of ${formLength(data, "standard")}`)).toBeTruthy();
    expect(screen.getByText("Item 1 of 64")).toBeTruthy();
    expect(screen.getByText("Press 1 to 4 to choose an option and Enter to answer.")).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    const firstId = session.currentItemId ?? "";

    fireEvent.keyDown(document.body, { key: "3" });
    const chosen = optionOrder(session.seed, firstId)[2];
    expect((screen.getByRole("radio", { name: "Option 3" }) as HTMLInputElement).checked).toBe(true);

    // Digits beyond the option count are ignored.
    for (const key of ["5", "6", "7", "8", "9"]) {
      fireEvent.keyDown(document.body, { key });
    }
    expect((screen.getByRole("radio", { name: "Option 3" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.keyDown(document.body, { key: "4" });
    expect((screen.getByRole("radio", { name: "Option 4" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.keyDown(document.body, { key: "3" });

    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(screen.getByText("Item 2 of 64")).toBeTruthy();
    expect(document.activeElement).toBe(heading());
    const stored = storedSession();
    expect(stored?.responses).toHaveLength(1);
    expect(stored?.responses[0]?.itemId).toBe(firstId);
    expect(stored?.responses[0]?.optionIndex).toBe(chosen);
    expect(stored?.currentItemId).not.toBe(firstId);
    // The selection does not carry over to the next item.
    expect(screen.getAllByRole("radio").some((r) => (r as HTMLInputElement).checked)).toBe(false);
  });

  it("a device clock set back does not stop or give back the item's time", () => {
    const data = shippedData();
    renderScreen(<TestScreen />, { path: "/test", data, session: savedSession(data) });
    advance(10_000);
    vi.setSystemTime(Date.now() - 3_600_000);
    advance(5_000);
    expect(remainingShown()).toBe(15);
    advance(15_000);
    expect(heading().textContent).toBe("Item 2 of 64");
  });

  it("timer", () => {
    const data = shippedData();
    const session = savedSession(data);
    const first = renderScreen(<TestScreen />, { path: "/test", data, session });

    expect(SAVE_INTERVAL_MS).toBe(2000);
    advance(1999);
    expect(storedSession()?.currentElapsedMs).toBe(0);
    advance(1);
    expect(storedSession()?.currentElapsedMs).toBe(2000);
    advance(2000);
    expect(storedSession()?.currentElapsedMs).toBe(4000);
    first.unmount();

    const resumed = loadSession(Date.now(), data);
    expect(resumed?.currentElapsedMs).toBe(4000);
    renderScreen(<TestScreen />, { path: "/test", data, session: resumed });
    expect(screen.getByText("26 seconds left")).toBeTruthy();

    advance(25_750);
    expect(heading().textContent).toBe("Item 1 of 64");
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
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(screen.getByText(en["test.timedOut"])).toBeTruthy();
    expect(screen.getByText("30 seconds left")).toBeTruthy();
  });

  it("pagehide", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    advance(1500);
    expect(storedSession()?.currentElapsedMs).toBe(0);
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(storedSession()?.currentElapsedMs).toBe(1500);
  });

  it("warns once at the warning time", () => {
    const data = shippedData();
    const session = savedSession(data);
    const { container } = renderScreen(<TestScreen />, { path: "/test", data, session });
    const region = () => container.querySelector('[data-live="timer"]');
    // The warning is always laid out (#45); before the warning time it is hidden and out of the accessibility tree.
    const warning = () => container.querySelector('[data-timer-warning="shown"]');
    const pending = container.querySelector('[data-timer-warning="pending"]');
    expect(pending?.textContent).toBe(en["test.timer.warning"]);
    expect(pending?.getAttribute("aria-hidden")).toBe("true");
    expect(region()?.getAttribute("aria-live")).toBe("polite");

    const warnAt = data.model.timing.warningSeconds;
    expect(warnAt).toBe(25);
    const changes: number[] = [];
    let last = region()?.textContent ?? "";
    expect(last).toBe("");
    for (let second = 1; second < data.model.timing.itemSeconds; second++) {
      advance(1000);
      const text = region()?.textContent ?? "";
      if (second < warnAt) {
        expect(text).toBe("");
        expect(warning(), String(second)).toBeNull();
      } else {
        expect(warning(), String(second)).not.toBeNull();
      }
      if (text !== last) changes.push(second);
      last = text;
    }
    expect(changes).toEqual([25]);
    expect(last).toBe("5 seconds left.");
    // The warning is text, outside the live region.
    expect(region()?.contains(warning())).toBe(false);
  });

  it("resumes after the warning time without announcing again", () => {
    const data = shippedData();
    const fresh = savedSession(data);
    saveSession({ ...fresh, currentElapsedMs: 26_000 }, Date.now());
    const resumed = loadSession(Date.now(), data);
    expect(resumed?.currentElapsedMs).toBe(26_000);

    const { container } = renderScreen(<TestScreen />, { path: "/test", data, session: resumed });
    const region = () => container.querySelector('[data-live="timer"]')?.textContent;
    const shown = container.querySelector('[data-timer-warning="shown"]');
    expect(shown?.textContent).toBe(en["test.timer.warning"]);
    expect(shown?.hasAttribute("aria-hidden")).toBe(false);
    expect(region()).toBe("5 seconds left.");
    for (let i = 0; i < 3; i++) {
      advance(1000);
      expect(region()).toBe("5 seconds left.");
    }
    expect(heading().textContent).toBe("Item 1 of 64");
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
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(screen.getAllByText(en["test.saveFailed"])).toHaveLength(1);

    fireEvent.keyDown(document.body, { key: "2" });
    fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
    expect(heading().textContent).toBe("Item 3 of 64");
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
    expect(heading().textContent).toBe("Item 2 of 64");
  });

  it("follows another tab that is further into the same item", () => {
    const data = shippedData();
    const session = savedSession(data);
    const first = renderScreen(<TestScreen />, { path: "/test", data, session });
    advance(5000);
    expect(remainingShown()).toBe(25);

    // Another tab saved 20 s for the same item.
    const stored = storedSession();
    if (!stored) throw new Error("no stored session");
    saveSession({ ...stored, currentElapsedMs: 20_000 }, Date.now());
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
    });
    advance(250);
    expect(remainingShown()).toBeLessThanOrEqual(10);
    expect(heading().textContent).toBe("Item 1 of 64");

    // The next autosave does not write less than the other tab did.
    advance(SAVE_INTERVAL_MS);
    expect(storedSession()?.currentElapsedMs).toBeGreaterThanOrEqual(20_000);
    first.unmount();

    // A reload starts from at least that time.
    const resumed = loadSession(Date.now(), data);
    expect(resumed?.currentElapsedMs).toBeGreaterThanOrEqual(20_000);
    renderScreen(<TestScreen />, { path: "/test", data, session: resumed });
    expect(remainingShown()).toBeLessThanOrEqual(10);
  });

  it("a refused answer that adopts another tab's history at the same item leaves the item answerable", () => {
    const data = shippedData();
    const session = savedSession(data, 3);
    const first = session.currentItemId ?? "";
    renderScreen(<TestScreen />, { path: "/test", data, session });

    // A wrong answer to the first item while storage refuses writes.
    const answerIndex = data.items.items.find((i) => i.id === first)?.answerIndex;
    const wrong = optionOrder(session.seed, first).findIndex((i) => i !== answerIndex);
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    fireEvent.keyDown(document.body, { key: String(wrong + 1) });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2 of 64");
    refuse.mockRestore();

    // Another tab timed out the first item: the same next item, another history.
    const other = timeout(session, data);
    saveSession(other, Date.now());
    const second = screen.getAllByRole("radio")[0]?.getAttribute("name");
    expect(second).toBe(`answer-${other.currentItemId}`);

    // Submitting here is refused and this tab adopts the other history.
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(storedSession()?.responses).toHaveLength(1);

    // The clock runs again and the item can be answered.
    advance(3000);
    expect(remainingShown()).toBe(data.model.timing.itemSeconds - 3);
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 3 of 64");
    const stored = storedSession();
    expect(stored?.responses).toHaveLength(2);
    expect(stored?.responses[0]).toMatchObject({ itemId: first, timedOut: true });
    expect(stored?.responses[1]?.itemId).toBe(other.currentItemId);
  });

  it("a refused answer that adopts the same history as this tab's leaves the item answerable and timing", () => {
    const data = shippedData();
    const limit = data.model.timing.itemSeconds * 1000;
    const session = savedSession(data, 3);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    // The first item times out while storage refuses writes, and another tab
    // then writes exactly the same history: same path, same current item.
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    advance(limit);
    expect(heading().textContent).toBe("Item 2 of 64");
    refuse.mockRestore();
    saveSession(timeout(session, data), Date.now());

    // Submitting the second item is refused (storage moved on behind this tab's back) ...
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(storedSession()?.responses).toHaveLength(1);
    // ... and the re-shown item still times out.
    advance(limit);
    expect(heading().textContent).toBe("Item 3 of 64");
    expect(storedSession()?.responses).toHaveLength(2);
    expect(storedSession()?.responses[1]?.timedOut).toBe(true);
  });

  it("a refused timeout that adopts the same history keeps the time already spent on the item", () => {
    const data = shippedData();
    const limit = data.model.timing.itemSeconds * 1000;
    const session = savedSession(data, 3);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    // The first item times out, and most of the second item's time passes,
    // while storage refuses writes.
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    advance(limit);
    expect(heading().textContent).toBe("Item 2 of 64");
    advance(limit - 1000);
    refuse.mockRestore();
    // Another tab writes the same history with no time spent on the second item.
    const other = timeout(session, data);
    expect(other.currentElapsedMs).toBe(0);
    saveSession(other, Date.now());

    // An answer arriving after the deadline, before the next autosave or tick,
    // is a timeout. It is refused and the same history is adopted ...
    vi.setSystemTime(Date.now() + 1100);
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(storedSession()?.responses).toHaveLength(1);
    // ... but the item does not get a fresh time limit: it times out at once.
    expect(remainingShown()).toBe(0);
    advance(250);
    expect(heading().textContent).toBe("Item 3 of 64");
    const stored = storedSession();
    expect(stored?.responses).toHaveLength(2);
    expect(stored?.responses[1]).toMatchObject({ itemId: other.currentItemId, timedOut: true });
  });

  it("a refused answer on another history does not carry this tab's time to the adopted item", () => {
    const data = shippedData();
    const session = savedSession(data, 3);
    const first = session.currentItemId ?? "";
    renderScreen(<TestScreen />, { path: "/test", data, session });

    // A wrong answer to the first item while storage refuses writes, then
    // 20 s on the second item.
    const answerIndex = data.items.items.find((i) => i.id === first)?.answerIndex;
    const wrong = optionOrder(session.seed, first).findIndex((i) => i !== answerIndex);
    const refuse = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    fireEvent.keyDown(document.body, { key: String(wrong + 1) });
    fireEvent.keyDown(document.body, { key: "Enter" });
    advance(20_000);
    refuse.mockRestore();

    // Another tab timed out the first item: another history, so its own time counts.
    saveSession(timeout(session, data), Date.now());
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(storedSession()?.responses[0]).toMatchObject({ itemId: first, timedOut: true });
    expect(remainingShown()).toBe(data.model.timing.itemSeconds);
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
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(screen.getByText(en["test.timedOut"])).toBeTruthy();

    // The expired item is not recorded a second time by the tick.
    advance(1000);
    expect(storedSession()?.responses).toHaveLength(1);
  });

  it("timing out every item goes to /result, and pagehide after expiry saves nothing", () => {
    const data = shippedData();
    const limit = data.model.timing.itemSeconds * 1000;
    const total = formLength(data, "standard");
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
      expect(items).toBeLessThanOrEqual(total);
    }
    expect(window.location.pathname).toBe("/result");
    const done = storedSession();
    expect(done?.status).toBe("finished");
    expect(done?.responses).toHaveLength(total);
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

    advance(1500);
    expect(storedSession()?.currentElapsedMs).toBe(0);
    act(() => navigate("/about"));
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(storedSession()?.currentElapsedMs).toBe(1500);

    // The clock does not run while away, and resumes from the saved time.
    advance(30_000);
    act(() => navigate("/test"));
    expect(screen.getByText("29 seconds left")).toBeTruthy();

    // An answered item is not saved again when leaving right after.
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    act(() => navigate("/about"));
    const stored = storedSession();
    expect(stored?.responses).toHaveLength(1);
    expect(stored?.responses[0]?.rtMs).toBe(1500);
    expect(stored?.currentItemId).not.toBe(session.currentItemId);
    expect(stored?.currentElapsedMs).toBe(0);
  });

  it("goes to /result after the last item", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<TestScreen />, { path: "/test", data, session });
    const total = formLength(data, "standard");
    expect(total).toBe(64);
    for (let i = 0; i < total; i++) {
      fireEvent.keyDown(document.body, { key: "1" });
      fireEvent.keyDown(document.body, { key: "Enter" });
    }
    expect(window.location.pathname).toBe("/result");
    const stored = storedSession();
    expect(stored?.status).toBe("finished");
    expect(stored?.responses).toHaveLength(total);
  });

  it("the short form shows its own length and finishes after it", () => {
    const data = shippedData();
    const session = savedSession(data, 12345, "short");
    renderScreen(<TestScreen />, { path: "/test", data, session });
    const total = formLength(data, "short");
    expect(total).toBe(24);
    expect(heading().textContent).toBe("Item 1 of 24");
    // The heading carries the progress; the one bar left is the timer's.
    expect(document.querySelectorAll("progress")).toHaveLength(1);
    expect(document.querySelector("progress")?.getAttribute("aria-label")).toBe(en["test.timer.label"]);
    for (let i = 0; i < total; i++) {
      fireEvent.keyDown(document.body, { key: "1" });
      fireEvent.keyDown(document.body, { key: "Enter" });
    }
    expect(window.location.pathname).toBe("/result");
    expect(storedSession()).toMatchObject({ mode: "short", status: "finished" });
    expect(storedSession()?.responses).toHaveLength(total);
  });

  it("after continuing, the progress counts to the whole form from item 25", () => {
    const data = shippedData();
    const short = finishedSession(data, 12345, "short");
    const extended = extendSession(short, data, Date.now());
    saveSession(extended, Date.now());
    renderScreen(<TestScreen />, { path: "/test", data, session: extended });
    expect(heading().textContent).toBe("Item 25 of 64");
    expect(document.querySelectorAll("progress")).toHaveLength(1);
  });

  it("never marks the right option, before an answer, after one or after a timeout", () => {
    const data = shippedData();
    renderScreen(<TestScreen />, { path: "/test", data, session: savedSession(data) });
    const marked = () => document.querySelectorAll("[data-correct]").length;
    expect(marked()).toBe(0);
    fireEvent.keyDown(document.body, { key: "1" });
    expect(marked()).toBe(0);
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heading().textContent).toBe("Item 2 of 64");
    expect(marked()).toBe(0);
    advance(data.model.timing.itemSeconds * 1000 + 1000);
    expect(screen.getByText(en["test.timedOut"])).toBeTruthy();
    expect(marked()).toBe(0);
    expect(screen.queryByText(en["practice.correctMark"])).toBeNull();
  });
});
