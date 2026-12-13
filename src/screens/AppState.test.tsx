// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAY_MS, RESULT_TTL_MS } from "../config.ts";
import {
  answer,
  extendSession,
  itemLimitMs,
  optionOrder,
  startSession,
  timeout,
  type Session,
} from "../core/session/engine.ts";
import { HISTORY_KEY, SESSION_KEY, loadSession, pathKey, saveSession } from "../core/session/storage.ts";
import { useAppState, type CommitResult } from "./AppState.tsx";
import { TestScreen } from "./TestScreen.tsx";
import { finishedSession, renderScreen, savedSession, shippedData, storedSession } from "./testing.tsx";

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
      <button type="button" onClick={() => beginSession(startSession(data, 7, Date.now(), "standard"))}>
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
      <button type="button" onClick={() => commit((s) => timeout(s, data))}>
        Time out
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
      <button type="button" onClick={() => beginSession(startSession(data, 9, Date.now(), "standard"))}>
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

/** Commits states of a short-form session and shows the version, status, answer count and expiry flag. */
function ShortProbe() {
  const { data, session, commitSession, beginSession, resultExpired } = useAppState();
  const commit = (next: (current: Session) => Session) => {
    if (session) lastCommit = commitSession(next(session));
  };
  return (
    <>
      <button type="button" onClick={() => commit((s) => extendSession(s, data, Date.now()))}>
        Extend
      </button>
      <button type="button" onClick={() => commit((s) => s)}>
        Commit as is
      </button>
      <button type="button" onClick={() => commit((s) => ({ ...s, currentElapsedMs: 1000 }))}>
        Commit 1 s
      </button>
      <button type="button" onClick={() => commit((s) => ({ ...s, status: "finished" }))}>
        Finish
      </button>
      <button type="button" onClick={() => beginSession(startSession(data, 11, Date.now(), "short"))}>
        Begin short
      </button>
      <p data-probe>
        {session ? `${session.mode} ${session.status} ${session.responses.length}` : "none"}
        {resultExpired ? " expired" : ""}
      </p>
    </>
  );
}

/** Commits a given session, as a closure over an older state would. */
function CommitGiven({ next }: { readonly next: Session }) {
  const { commitSession } = useAppState();
  return (
    <button type="button" onClick={() => (lastCommit = commitSession(next))}>
      Commit given
    </button>
  );
}

function probe(): string | null {
  return document.querySelector("[data-probe]")?.textContent ?? null;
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

/**
 * A seed and two display positions for its first item whose answers lead to
 * different second items, so two tabs at one answer show different items.
 */
function divergentStart(data: ReturnType<typeof shippedData>): { seed: number; first: number; other: number } {
  for (let seed = 1; seed < 200; seed++) {
    const start = startSession(data, seed, Date.now(), "standard");
    const after = (p: number) => answer(start, data, p, 1000).currentItemId;
    const other = optionOrder(seed, start.currentItemId ?? "").findIndex((_, p) => after(p) !== after(0));
    if (other > 0) return { seed, first: 0, other };
  }
  throw new Error("no seed whose first answer changes the second item");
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

    const other = answer(startSession(data, 2, Date.now(), "standard"), data, 0, 1000);
    saveSession(other, Date.now());
    advance(5000);
    expect(storedSession()?.seed).toBe(2);
    expect(storedSession()?.responses).toHaveLength(1);
    expect(heading()).toBe("Item 2 of 64");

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
    expect(heading()).toBe("Item 2 of 64");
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
    expect(heading()).toBe("Item 3 of 64");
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
    expect(heading()).toBe("Item 2 of 64");
  });

  it("a refused answer that leaves the same item shown keeps the timer running", () => {
    const data = shippedData();
    const session = savedSession(data, 2);
    renderScreen(<TestScreen />, { path: "/test", data, session });

    // Another seed whose form starts with the same item.
    let otherSeed = 3;
    while (startSession(data, otherSeed, Date.now(), "standard").currentItemId !== session.currentItemId) otherSeed++;
    const other = startSession(data, otherSeed, Date.now(), "standard");
    expect(other.currentItemId).toBe(session.currentItemId);
    saveSession(other, Date.now());
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(storedSession()?.seed).toBe(otherSeed);
    expect(storedSession()?.responses).toHaveLength(0);
    expect(heading()).toBe("Item 1 of 64");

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
    expect(heading()).toBe("Item 1 of 64");
    advance(5000);
    expect(storedSession()).toBeNull();
    expect(heading()).toBe("Item 1 of 64");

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
    while (otherSeed < 500 && startSession(data, otherSeed, Date.now(), "standard").currentItemId !== session.currentItemId) {
      otherSeed++;
    }
    if (otherSeed >= 500) throw new Error("no seed found whose form starts with the same item");
    saveSession({ ...startSession(data, otherSeed, Date.now(), "standard"), currentElapsedMs: 20_000 }, Date.now());
    fireEvent.click(screen.getByRole("button", { name: "Commit 5 s" }));
    expect(lastCommit).toBe("stale");
    expect(storedSession()?.seed).toBe(otherSeed);
    expect(storedSession()?.currentElapsedMs).toBe(20_000);
  });

  describe("paths with the same answer count", () => {
    it("an unmount save of this tab's in-memory path does not overwrite another tab's path it adopted", () => {
      const data = shippedData();
      const { seed, first, other } = divergentStart(data);
      const session = savedSession(data, seed);
      renderScreen(<TestScreen />, { path: "/test", data, session });

      // Writes fail: this tab answers in memory only and moves on to item Y.
      const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
      fireEvent.keyDown(document.body, { key: String(first + 1) });
      fireEvent.keyDown(document.body, { key: "Enter" });
      expect(heading()).toBe("Item 2 of 64");
      setItem.mockRestore();

      // Another tab answered the same item differently and stored item X.
      const theirs = answer(session, data, other, 1000);
      const mine = answer(session, data, first, 1000);
      expect(theirs.currentItemId).not.toBe(mine.currentItemId);
      saveSession(theirs, Date.now());
      const before = localStorage.getItem(SESSION_KEY);
      const writes = vi.spyOn(Storage.prototype, "setItem");

      // Adopting it unmounts item Y, whose timer saves the Y path on the way out.
      otherTabWrote(SESSION_KEY);
      expect(writes).not.toHaveBeenCalled();
      expect(localStorage.getItem(SESSION_KEY)).toBe(before);
      expect(heading()).toBe("Item 2 of 64");

      // The adopted path goes on being saved.
      advance(2000);
      expect(storedSession()?.responses).toEqual(theirs.responses);
      expect(storedSession()?.currentItemId).toBe(theirs.currentItemId);
    });

    it("a timeout and a wrong answer on the same item are different paths", () => {
      const data = shippedData();
      const session = savedSession(data, 3);
      renderScreen(<CommitElapsed />, { path: "/test", data, session });
      fireEvent.click(screen.getByRole("button", { name: "Time out" }));
      expect(lastCommit).toBe("saved");
      const mine = storedSession();

      // Another tab, still at the start, answers the same item wrongly.
      const item = data.items.items.find((i) => i.id === session.currentItemId);
      if (!item) throw new Error("no current item");
      const order = optionOrder(session.seed, item.id);
      const wrong = answer(session, data, (order.indexOf(item.answerIndex) + 1) % order.length, 1000);
      expect(wrong.currentItemId).toBe(mine?.currentItemId);
      expect(wrong.responses).toHaveLength(1);
      expect(pathKey(wrong.responses)).not.toBe(pathKey(mine?.responses ?? []));
      saveSession(wrong, Date.now());

      fireEvent.click(screen.getByRole("button", { name: "Commit 5 s" }));
      expect(lastCommit).toBe("stale");
      expect(storedSession()?.responses).toEqual(wrong.responses);
    });

    it("a forged head with another current item is stale, discarded and never merged", () => {
      const data = shippedData();
      const session = savedSession(data);
      renderScreen(<CommitElapsed />, { path: "/test", data, session });

      // Well-formed, same seed and answer count, but another item and a large time.
      const otherItem = data.items.items.find((i) => i.id !== session.currentItemId);
      if (!otherItem) throw new Error("no other item");
      const writes = vi.spyOn(Storage.prototype, "setItem");
      saveSession({ ...session, currentItemId: otherItem.id, currentElapsedMs: 25_000 }, Date.now());
      writes.mockClear();
      fireEvent.click(screen.getByRole("button", { name: "Commit 5 s" }));
      expect(lastCommit).toBe("stale");
      // Nothing was written; re-reading through `loadSession` discarded the
      // entry as not matching the bank.
      expect(writes).not.toHaveBeenCalled();
      expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    });

    it("time stored for one item is not merged into a write for another", () => {
      const data = shippedData();
      const session = savedSession(data);
      const otherItem = data.items.items.find((i) => i.id !== session.currentItemId);
      if (!otherItem) throw new Error("no other item");
      // Only the merge rule is under test here; the engine never builds this state.
      renderScreen(<CommitGiven next={{ ...session, currentItemId: otherItem.id, currentElapsedMs: 1000 }} />, {
        path: "/test",
        data,
        session,
      });
      // The stored state is the one this tab knows, with more time on its item.
      saveSession({ ...session, currentElapsedMs: 20_000 }, Date.now());
      fireEvent.click(screen.getByRole("button", { name: "Commit given" }));
      expect(lastCommit).toBe("saved");
      expect(storedSession()?.currentElapsedMs).toBe(1000);
    });

    it("a write whose responses do not extend the current ones is stale", () => {
      const data = shippedData();
      const { seed, first, other } = divergentStart(data);
      const start = startSession(data, seed, Date.now(), "standard");
      const mine = answer(start, data, first, 1000);
      saveSession(mine, Date.now());
      const before = localStorage.getItem(SESSION_KEY);
      // Same answer count, another answer to the first item.
      const rewritten = answer(start, data, other, 1000);
      renderScreen(<CommitGiven next={rewritten} />, { path: "/test", data, session: mine });
      fireEvent.click(screen.getByRole("button", { name: "Commit given" }));
      expect(lastCommit).toBe("stale");
      expect(localStorage.getItem(SESSION_KEY)).toBe(before);

      // The same holds for a longer write that starts from another path.
      cleanup();
      renderScreen(<CommitGiven next={answer(rewritten, data, 0, 1000)} />, { path: "/test", data, session: mine });
      fireEvent.click(screen.getByRole("button", { name: "Commit given" }));
      expect(lastCommit).toBe("stale");
      expect(localStorage.getItem(SESSION_KEY)).toBe(before);
    });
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

    saveSession(startSession(data, 2, Date.now(), "standard"), Date.now());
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

  it("a commit of the finished short form after another tab continued it is stale", () => {
    const data = shippedData();
    const short = finishedSession(data, 4, "short");
    renderScreen(<ShortProbe />, { path: "/result", data, session: short });

    // Another tab continued; this tab has not heard yet and saves its state.
    const extended = extendSession(short, data, Date.now());
    saveSession(extended, Date.now());
    fireEvent.click(screen.getByRole("button", { name: "Commit as is" }));
    expect(lastCommit).toBe("stale");
    expect(storedSession()).toMatchObject({ mode: "standard", extended: true, status: "in-progress" });
    expect(probe()).toBe("standard in-progress 24");
  });

  it("a commit of the finished short form over this tab's own continuation is stale", () => {
    const data = shippedData();
    const short = finishedSession(data, 4, "short");
    // Storage holds the continuation this tab knows, so only the rollback rule refuses.
    const extended = extendSession(short, data, Date.now());
    saveSession(extended, Date.now());
    const before = localStorage.getItem(SESSION_KEY);
    renderScreen(
      <>
        <CommitGiven next={short} />
        <ShortProbe />
      </>,
      { path: "/test", data, session: extended },
    );
    expect(short.responses).toHaveLength(extended.responses.length);
    fireEvent.click(screen.getByRole("button", { name: "Commit given" }));
    expect(lastCommit).toBe("stale");
    expect(localStorage.getItem(SESSION_KEY)).toBe(before);
    expect(probe()).toBe("standard in-progress 24");
  });

  it("the second tab to continue gets stale and adopts the first one's state", () => {
    const data = shippedData();
    const short = finishedSession(data, 4, "short");
    renderScreen(<ShortProbe />, { path: "/result", data, session: short });

    const first = extendSession(short, data, Date.now());
    saveSession({ ...first, currentElapsedMs: 3000 }, Date.now());
    fireEvent.click(screen.getByRole("button", { name: "Extend" }));
    expect(lastCommit).toBe("stale");
    expect(storedSession()?.currentElapsedMs).toBe(3000);
    expect(probe()).toBe("standard in-progress 24");
  });

  it("a continuation in another tab is adopted through the storage event, keeping the age group", () => {
    const data = shippedData();
    const short = finishedSession(data, 4, "short");
    renderScreen(
      <>
        <AgeProbe />
        <ShortProbe />
      </>,
      { path: "/result", data, session: short },
    );
    fireEvent.click(screen.getByRole("button", { name: "Set age" }));
    saveSession(extendSession(short, data, Date.now()), Date.now());
    otherTabWrote(SESSION_KEY);
    expect(probe()).toBe("standard in-progress 24");
    expect(age()).toBe("25-34");
  });

  it("time stored for the finished short form is not carried to the continuation", () => {
    const data = shippedData();
    const short = finishedSession(data, 4, "short");
    renderScreen(<ShortProbe />, { path: "/result", data, session: short });
    // Storage holds the same session and answer count with a large elapsed time.
    saveSession({ ...short, currentElapsedMs: 20_000 }, Date.now());
    fireEvent.click(screen.getByRole("button", { name: "Extend" }));
    expect(lastCommit).toBe("saved");
    expect(storedSession()).toMatchObject({ mode: "standard", currentElapsedMs: 0 });
  });

  it.each([["short", false], ["continued", true]] as const)(
    "repeated elapsed commits of a %s session at the same count are saved",
    (_, extended) => {
      const data = shippedData();
      let session = startSession(data, 6, Date.now(), "short");
      if (extended) {
        while (session.status === "in-progress") session = answer(session, data, 0, 1000);
        session = extendSession(session, data, Date.now());
      }
      saveSession(session, Date.now());
      renderScreen(<CommitElapsed />, { path: "/test", data, session });
      for (const name of ["Commit 5 s", "Commit 22 s", "Commit 5 s"]) {
        fireEvent.click(screen.getByRole("button", { name }));
        expect(lastCommit, name).toBe("saved");
      }
      expect(storedSession()?.currentElapsedMs).toBe(22_000);
      expect(storedSession()?.mode).toBe(session.mode);
    },
  );

  describe("continuing an expired result", () => {
    it("is refused at the TTL: the stored result is removed and the flag is set", () => {
      const data = shippedData();
      const short = finishedSession(data, 4, "short");
      renderScreen(<ShortProbe />, { path: "/result", data, session: short });
      vi.setSystemTime(short.updatedAt + RESULT_TTL_MS);
      fireEvent.click(screen.getByRole("button", { name: "Extend" }));
      expect(lastCommit).toBe("stale");
      expect(localStorage.getItem(SESSION_KEY)).toBeNull();
      expect(probe()).toBe("none expired");
    });

    it("is saved just inside the TTL", () => {
      const data = shippedData();
      const short = finishedSession(data, 4, "short");
      renderScreen(<ShortProbe />, { path: "/result", data, session: short });
      vi.setSystemTime(short.updatedAt + RESULT_TTL_MS - 1);
      fireEvent.click(screen.getByRole("button", { name: "Extend" }));
      expect(lastCommit).toBe("saved");
      expect(storedSession()?.extended).toBe(true);
      expect(probe()).toBe("standard in-progress 24");
    });

    it("adopts a fresh continuation another tab stored, without the flag", () => {
      const data = shippedData();
      const short = finishedSession(data, 4, "short");
      renderScreen(<ShortProbe />, { path: "/result", data, session: short });
      vi.setSystemTime(short.updatedAt + RESULT_TTL_MS + 1000);
      saveSession(extendSession(short, data, Date.now()), Date.now());
      fireEvent.click(screen.getByRole("button", { name: "Extend" }));
      expect(lastCommit).toBe("stale");
      expect(storedSession()).toMatchObject({ mode: "standard", extended: true });
      expect(probe()).toBe("standard in-progress 24");
    });

    it("the flag is cleared when a session begins", () => {
      const data = shippedData();
      const short = finishedSession(data, 4, "short");
      renderScreen(<ShortProbe />, { path: "/result", data, session: short });
      vi.setSystemTime(short.updatedAt + RESULT_TTL_MS);
      fireEvent.click(screen.getByRole("button", { name: "Extend" }));
      expect(probe()).toBe("none expired");
      fireEvent.click(screen.getByRole("button", { name: "Begin short" }));
      expect(probe()).toBe("short in-progress 0");
    });
  });

  it("a continuation whose write failed is saved once storage works again", () => {
    const data = shippedData();
    const short = finishedSession(data, 4, "short");
    renderScreen(<ShortProbe />, { path: "/result", data, session: short });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    fireEvent.click(screen.getByRole("button", { name: "Extend" }));
    expect(lastCommit).toBe("failed");
    expect(probe()).toBe("standard in-progress 24");
    expect(storedSession()).toMatchObject({ mode: "short", status: "finished" });

    setItem.mockRestore();
    fireEvent.click(screen.getByRole("button", { name: "Commit 1 s" }));
    expect(lastCommit).toBe("saved");
    expect(storedSession()).toMatchObject({ mode: "standard", extended: true, status: "in-progress", currentElapsedMs: 1000 });
  });

  it("a continuation whose write failed is not saved once the stored result has expired", () => {
    const data = shippedData();
    const short = finishedSession(data, 4, "short");
    renderScreen(<ShortProbe />, { path: "/result", data, session: short });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    fireEvent.click(screen.getByRole("button", { name: "Extend" }));
    expect(lastCommit).toBe("failed");
    expect(probe()).toBe("standard in-progress 24");

    // Storage works again, but only after the stored short result's retention.
    setItem.mockRestore();
    vi.setSystemTime(short.updatedAt + RESULT_TTL_MS);
    fireEvent.click(screen.getByRole("button", { name: "Commit 1 s" }));
    expect(lastCommit).toBe("stale");
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(probe()).toBe("none expired");
  });

  it("a continuation finished after failed writes is not saved once the stored result has expired", () => {
    const data = shippedData();
    const short = finishedSession(data, 4, "short");
    renderScreen(<ShortProbe />, { path: "/result", data, session: short });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    fireEvent.click(screen.getByRole("button", { name: "Extend" }));
    expect(lastCommit).toBe("failed");

    // Storage works again only when the continuation's last write arrives,
    // after the stored short result's retention.
    setItem.mockRestore();
    vi.setSystemTime(short.updatedAt + RESULT_TTL_MS);
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(lastCommit).toBe("stale");
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(probe()).toBe("none expired");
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

describe("AppState completion date record", () => {
  /** Noon UTC on day D. */
  const D = Math.floor(Date.UTC(2026, 11, 2) / DAY_MS);
  const noonOf = (day: number) => day * DAY_MS + DAY_MS / 2;

  /** The in-memory session's fields shown by `RecordProbe`. */
  type Probed = Pick<Session, "retake" | "completedDay" | "status" | "extended">;
  function probed(): Probed | null {
    const text = document.querySelector("[data-record]")?.textContent ?? "";
    return text === "" ? null : (JSON.parse(text) as Probed);
  }

  /** Begins, finishes, continues and re-commits sessions, and records the in-memory session. */
  function RecordProbe() {
    const { data, session, beginSession, commitSession, discardSession, deleteAll } = useAppState();
    const shown: Probed | null = session && {
      retake: session.retake,
      completedDay: session.completedDay,
      status: session.status,
      extended: session.extended,
    };
    const commit = (next: (current: Session) => Session) => {
      if (session) lastCommit = commitSession(next(session));
    };
    const finish = (s: Session) => {
      let x = s;
      while (x.status === "in-progress") x = answer(x, data, x.responses.length % 4, 4000);
      return x;
    };
    const begin = (mode: "short" | "standard", retake: boolean) =>
      beginSession(startSession(data, 31, Date.now(), mode, retake));
    return (
      <>
        <button type="button" onClick={() => begin("short", false)}>
          Begin short
        </button>
        <button type="button" onClick={() => begin("standard", false)}>
          Begin standard
        </button>
        <button type="button" onClick={() => begin("short", true)}>
          Begin short as retake
        </button>
        <button type="button" onClick={() => commit(finish)}>
          Finish
        </button>
        <button type="button" onClick={() => commit((s) => extendSession(s, data, Date.now()))}>
          Extend
        </button>
        <button type="button" onClick={() => commit((s) => ({ ...s }))}>
          Recommit
        </button>
        <button type="button" onClick={discardSession}>
          Discard
        </button>
        <button type="button" onClick={deleteAll}>
          Delete all
        </button>
        <output data-record>{shown ? JSON.stringify(shown) : ""}</output>
      </>
    );
  }

  function click(name: string) {
    fireEvent.click(screen.getByRole("button", { name }));
  }

  function marker(): unknown {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw === null ? null : JSON.parse(raw);
  }

  function writeMarker(day: number, mode: "short" | "standard") {
    localStorage.setItem(HISTORY_KEY, JSON.stringify({ schemaVersion: 1, last: { day, mode } }));
  }

  /** Makes `setItem` throw for `key` (or every key) while `on()` is true. */
  function refuseWrites(key: string | null, on: () => boolean) {
    const original = Storage.prototype.setItem;
    return vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k: string, value: string) {
      if (on() && (key === null || k === key)) throw new DOMException("full", "QuotaExceededError");
      original.call(this, k, value);
    });
  }

  beforeEach(() => {
    vi.setSystemTime(noonOf(D));
  });

  it("first run: no retake, and finishing writes the record once with the completion day", () => {
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    expect(probed()?.retake).toBe(false);
    expect(probed()?.completedDay).toBeNull();
    expect(marker()).toBeNull();
    const writes = vi.spyOn(Storage.prototype, "setItem");
    click("Finish");
    expect(lastCommit).toBe("saved");
    expect(writes.mock.calls.filter(([key]) => key === HISTORY_KEY)).toHaveLength(1);
    expect(marker()).toEqual({ schemaVersion: 1, last: { day: D, mode: "short" } });
    expect(probed()?.completedDay).toBe(D);
    expect(storedSession()?.completedDay).toBe(D);
  });

  it("a second run within the period is a retake, whatever the caller passed", () => {
    writeMarker(D - 90, "standard");
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    expect(probed()?.retake).toBe(true);
    expect(storedSession()?.retake).toBe(true);
    localStorage.removeItem(HISTORY_KEY);
    click("Begin short as retake");
    expect(probed()?.retake).toBe(false);
    expect(storedSession()?.retake).toBe(false);
  });

  it("finishing again on a later day moves the record to the new day and form", () => {
    writeMarker(D - 10, "short");
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin standard");
    expect(probed()?.retake).toBe(true);
    click("Finish");
    expect(marker()).toEqual({ schemaVersion: 1, last: { day: D, mode: "standard" } });
  });

  it("a stale commit writes no record", () => {
    const data = shippedData();
    renderScreen(<RecordProbe />, { path: "/test", data });
    click("Begin short");
    // Another tab replaces the session.
    saveSession(startSession(data, 99, Date.now(), "short"), Date.now());
    click("Finish");
    expect(lastCommit).toBe("stale");
    expect(marker()).toBeNull();
  });

  it("re-committing a finished session writes no record", () => {
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    click("Finish");
    localStorage.removeItem(HISTORY_KEY);
    vi.setSystemTime(noonOf(D) + 1000);
    click("Recommit");
    expect(lastCommit).toBe("saved");
    expect(marker()).toBeNull();
  });

  it("a refused write leaves the commit result and the in-memory session as before", () => {
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    refuseWrites(null, () => true);
    click("Finish");
    expect(lastCommit).toBe("failed");
    expect(probed()?.status).toBe("finished");
    expect(probed()?.completedDay).toBe(D);
    expect(marker()).toBeNull();
  });

  it("a refused record write alone does not change the commit result", () => {
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    refuseWrites(HISTORY_KEY, () => true);
    click("Finish");
    expect(lastCommit).toBe("saved");
    expect(storedSession()?.status).toBe("finished");
    expect(marker()).toBeNull();
  });

  it("discarding keeps the record and deleting everything removes it", () => {
    writeMarker(D, "short");
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    click("Discard");
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(marker()).toEqual({ schemaVersion: 1, last: { day: D, mode: "short" } });
    click("Delete all");
    expect(marker()).toBeNull();
  });

  it("a short form continued and finished on a later day keeps its first completion day", () => {
    vi.setSystemTime(noonOf(D) + DAY_MS / 2 - RESULT_TTL_MS / 2);
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    click("Finish");
    expect(probed()?.completedDay).toBe(D);
    click("Extend");
    expect(probed()?.extended).toBe(true);
    // Continued across UTC midnight: the continuation finishes on day D + 1.
    vi.setSystemTime(noonOf(D + 1));
    click("Finish");
    expect(probed()?.completedDay).toBe(D);
    expect(marker()).toEqual({ schemaVersion: 1, last: { day: D, mode: "standard" } });
  });

  it("a continuation with no record present creates it from the first completion day", () => {
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    click("Finish");
    localStorage.removeItem(HISTORY_KEY);
    click("Extend");
    vi.setSystemTime(noonOf(D + 1));
    click("Finish");
    expect(marker()).toEqual({ schemaVersion: 1, last: { day: D, mode: "standard" } });
  });

  it("an older record left by a failed write at the short finish is replaced by the continuation", () => {
    writeMarker(D - 40, "standard");
    let refusing = true;
    refuseWrites(HISTORY_KEY, () => refusing);
    renderScreen(<RecordProbe />, { path: "/test" });
    click("Begin short");
    click("Finish");
    expect(marker()).toEqual({ schemaVersion: 1, last: { day: D - 40, mode: "standard" } });
    refusing = false;
    click("Extend");
    vi.setSystemTime(noonOf(D + 1));
    click("Finish");
    expect(marker()).toEqual({ schemaVersion: 1, last: { day: D, mode: "standard" } });
  });
});
