// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answer, itemLimitMs, startSession, type Session } from "../core/session/engine.ts";
import { SESSION_KEY, loadSession, saveSession } from "../core/session/storage.ts";
import { useAppState, type CommitResult } from "./AppState.tsx";
import { TestScreen } from "./TestScreen.tsx";
import { renderScreen, savedSession, shippedData, storedSession } from "./testing.tsx";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  lastCommit = null;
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

let lastCommit: CommitResult | null = null;

/**
 * Commits the current session with a given elapsed time, as the timer's
 * autosave does, or answers the current item. The result is kept in `lastCommit`.
 */
function CommitElapsed() {
  const { data, session, commitSession } = useAppState();
  const commit = (next: (current: Session) => Session) => {
    if (session) lastCommit = commitSession(next(session));
  };
  return (
    <>
      <button type="button" onClick={() => commit((s) => ({ ...s, currentElapsedMs: 5000 }))}>
        Commit 5 s
      </button>
      <button type="button" onClick={() => commit((s) => ({ ...s, currentElapsedMs: 22_000 }))}>
        Commit 22 s
      </button>
      <button type="button" onClick={() => commit((s) => answer(s, data, 0, 1000))}>
        Answer
      </button>
      <output>{session?.currentElapsedMs}</output>
    </>
  );
}

/** Shows the app-level age group and offers the actions that may clear it. */
function AgeProbe() {
  const { data, session, ageGroupId, setAgeGroupId, beginSession, commitSession, discardSession, deleteAll } =
    useAppState();
  return (
    <>
      <button type="button" onClick={() => setAgeGroupId("25-34")}>
        Set age
      </button>
      <button type="button" onClick={() => beginSession(startSession(data, 9, Date.now()))}>
        Begin
      </button>
      <button type="button" onClick={() => session && commitSession({ ...session, currentElapsedMs: 1000 })}>
        Commit
      </button>
      <button type="button" onClick={discardSession}>
        Discard
      </button>
      <button type="button" onClick={deleteAll}>
        Delete all
      </button>
      <p data-age>{ageGroupId ?? "none"}</p>
    </>
  );
}

function age(): string | null {
  return document.querySelector("[data-age]")?.textContent ?? null;
}

/** Every `norythia.*` key with its value. */
function appStorage(): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key?.startsWith("norythia.")) out[key] = localStorage.getItem(key);
  }
  return out;
}

describe("AppState age group", () => {
  it("age group is memory only", () => {
    const data = shippedData();
    const session = savedSession(data);
    const first = renderScreen(<AgeProbe />, { path: "/result", data, session });
    expect(age()).toBe("none");

    const storedBefore = appStorage();
    const href = window.location.href;
    const historyState: unknown = window.history.state;
    fireEvent.click(screen.getByRole("button", { name: "Set age" }));
    expect(age()).toBe("25-34");
    expect(appStorage()).toEqual(storedBefore);
    expect(JSON.stringify(appStorage())).not.toContain("25-34");
    expect(window.location.href).toBe(href);
    expect(window.history.state).toEqual(historyState);
    first.unmount();

    // A new provider (a reload) starts without it.
    renderScreen(<AgeProbe />, { path: "/result", data, session });
    expect(age()).toBe("none");
  });

  it.each([["Begin"], ["Discard"], ["Delete all"]])("age group is cleared with the session (%s)", (action) => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<AgeProbe />, { path: "/result", data, session });
    fireEvent.click(screen.getByRole("button", { name: "Set age" }));
    expect(age()).toBe("25-34");
    fireEvent.click(screen.getByRole("button", { name: action }));
    expect(age()).toBe("none");
  });
});

/** Writes a stored session as raw JSON, so values JSON cannot express (such as 1e999) can be used. */
function writeRawSession(session: Session, currentElapsedMs: string) {
  const json = JSON.stringify({ ...session, updatedAt: Date.now(), currentElapsedMs: 0 });
  localStorage.setItem(SESSION_KEY, json.replace('"currentElapsedMs":0', `"currentElapsedMs":${currentElapsedMs}`));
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

    // Another seed whose form starts with the same item.
    let otherSeed = 3;
    while (startSession(data, otherSeed, Date.now()).currentItemId !== session.currentItemId) otherSeed++;
    const other = startSession(data, otherSeed, Date.now());
    expect(other.currentItemId).toBe(session.currentItemId);
    saveSession(other, Date.now());
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(storedSession()?.seed).toBe(otherSeed);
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

  it("elapsed time on an item never rolls back", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<CommitElapsed />, { path: "/test", data, session });

    // Another tab has saved 20 s for the same item; this tab has not heard yet.
    saveSession({ ...session, currentElapsedMs: 20_000 }, Date.now());
    fireEvent.click(screen.getByRole("button", { name: "Commit 5 s" }));
    expect(storedSession()?.currentElapsedMs).toBe(20_000);
    expect(screen.getByRole("status").textContent).toBe("20000");

    fireEvent.click(screen.getByRole("button", { name: "Commit 22 s" }));
    expect(lastCommit).toBe("saved");
    expect(storedSession()?.currentElapsedMs).toBe(22_000);
    expect(screen.getByRole("status").textContent).toBe("22000");
  });

  it("time saved for the previous item is not carried to the next one", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<CommitElapsed />, { path: "/test", data, session });

    // Storage holds the same item with more time; this tab answers it.
    saveSession({ ...session, currentElapsedMs: 20_000 }, Date.now());
    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    expect(lastCommit).toBe("saved");
    expect(storedSession()?.responses).toHaveLength(1);
    expect(storedSession()?.currentElapsedMs).toBe(0);
    expect(screen.getByRole("status").textContent).toBe("0");
  });

  it("time saved by another session is not carried over", () => {
    const data = shippedData();
    const session = savedSession(data, 1);
    renderScreen(<CommitElapsed />, { path: "/test", data, session });

    // Another seed whose form starts with the same item, with more time on it.
    let otherSeed = 2;
    while (otherSeed < 500 && startSession(data, otherSeed, Date.now()).currentItemId !== session.currentItemId) {
      otherSeed++;
    }
    if (otherSeed >= 500) throw new Error("no seed found whose form starts with the same item");
    saveSession({ ...startSession(data, otherSeed, Date.now()), currentElapsedMs: 20_000 }, Date.now());
    fireEvent.click(screen.getByRole("button", { name: "Commit 5 s" }));
    expect(lastCommit).toBe("stale");
    expect(storedSession()?.seed).toBe(otherSeed);
    expect(storedSession()?.currentElapsedMs).toBe(20_000);
  });

  it("age group is cleared when another tab deletes everything", () => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<AgeProbe />, { path: "/result", data, session });
    fireEvent.click(screen.getByRole("button", { name: "Set age" }));
    expect(age()).toBe("25-34");

    localStorage.clear();
    otherTabWrote(null);
    expect(age()).toBe("none");
  });

  it("age group is cleared when another tab's replacement session is adopted", () => {
    const data = shippedData();
    const session = savedSession(data, 1);
    renderScreen(<AgeProbe />, { path: "/result", data, session });
    fireEvent.click(screen.getByRole("button", { name: "Set age" }));

    saveSession(startSession(data, 2, Date.now()), Date.now());
    otherTabWrote(SESSION_KEY);
    expect(storedSession()?.seed).toBe(2);
    expect(age()).toBe("none");
  });

  it("age group is kept when the same session is updated", () => {
    const data = shippedData();
    const session = savedSession(data, 1);
    renderScreen(<AgeProbe />, { path: "/result", data, session });
    fireEvent.click(screen.getByRole("button", { name: "Set age" }));

    // This tab saves a later state of the session.
    fireEvent.click(screen.getByRole("button", { name: "Commit" }));
    expect(storedSession()?.currentElapsedMs).toBe(1000);
    expect(age()).toBe("25-34");

    // Another tab saves a later state of the same session.
    saveSession(answer(session, data, 0, 1000), Date.now());
    otherTabWrote(SESSION_KEY);
    expect(storedSession()?.responses).toHaveLength(1);
    expect(age()).toBe("25-34");
  });

  it.each<[string, string, (data: ReturnType<typeof shippedData>) => number]>([
    ["above the item limit is capped", "99000", (data) => itemLimitMs(data)],
    ["that is not finite is ignored", "1e999", () => 5000],
  ])("a stored elapsed time %s, so the session stays loadable", (_, raw, expected) => {
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(<CommitElapsed />, { path: "/test", data, session });

    writeRawSession(session, raw);
    fireEvent.click(screen.getByRole("button", { name: "Commit 5 s" }));
    expect(lastCommit).toBe("saved");
    expect(storedSession()?.currentElapsedMs).toBe(expected(data));
    expect(loadSession(Date.now(), data)).not.toBeNull();
  });
});
