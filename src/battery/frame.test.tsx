// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App, AppRoutes } from "../App.tsx";
import { historyKey, sessionKey } from "../core/battery/keys.ts";
import { loadStoredSession, recordCompletionOf, saveStoredSession, utcDay } from "../core/battery/store.ts";
import {
  FIXTURE_CAP_MS,
  FIXTURE_CORE,
  answerFixture,
  finishedFixture,
  makeFixtureCore,
  startFixture,
  type FixtureData,
  type FixtureSession,
} from "../core/battery/testing.ts";
import type { TestCore } from "../core/battery/types.ts";
import { RESULT_TTL_MS } from "../config.ts";
import { extendSession, type Session } from "../core/session/engine.ts";
import { HISTORY_KEY, PREFS_KEY, SESSION_KEY, recordCompletion, saveSession } from "../core/session/storage.ts";
import { en } from "../i18n/messages/en.ts";
import { ja } from "../i18n/messages/ja.ts";
import { MATRIX_ROLES, testRedirect } from "../router/guards.ts";
import { useAppState, useTestState, type CommitResult } from "../screens/AppState.tsx";
import { ResultScreen } from "../screens/ResultScreen.tsx";
import { MATRIX_ONLY, finishedSession, renderScreen, savedSession, shippedData, sspanFetch, sspanShippedData, sspanSlot, preloadScreens } from "../screens/testing.tsx";
import { SYMMETRY_SPAN } from "./symmetry-span.tsx";
import { TopScreen } from "../screens/TopScreen.tsx";
import { MATRIX } from "./matrix.tsx";
import { buildRegistry } from "./registry.ts";
import { FIXTURE, FIXTURE_NAME, TWO_TESTS, makeFixture } from "./testing.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(async () => {
  await Promise.all([preloadScreens(), preloadScreens(TWO_TESTS)]);
  // The top page's guide and end entry load on demand and then render at once.
  // Load them here, so every test sees them whatever ran before it.
  renderScreen(<TopScreen />, { tests: TWO_TESTS });
  await waitFor(() => expect(document.querySelector("[data-top-end]")).not.toBeNull());
  cleanup();
});

const FIXTURE_KEY = sessionKey(FIXTURE_CORE.id);
const FIXTURE_HISTORY = historyKey(FIXTURE_CORE.id);
const FIXTURE_DATA = { dataVersion: "fixture-1" };
const NOW = Date.UTC(2026, 11, 2, 12);

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  lastCommit = null;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

let lastCommit: CommitResult | null = null;

/** Saves a fixture session to storage, as another tab or an earlier visit would. */
function storeFixture(session: FixtureSession, at = Date.now()): FixtureSession {
  saveStoredSession(FIXTURE_CORE, session, at);
  return { ...session, updatedAt: at };
}

function storedFixture(): FixtureSession | null {
  const raw = localStorage.getItem(FIXTURE_KEY);
  return raw === null ? null : (JSON.parse(raw) as FixtureSession);
}

function otherTabWrote(key: string | null) {
  act(() => {
    window.dispatchEvent(new StorageEvent("storage", { key }));
  });
}

type RenderTwo = {
  readonly path?: string;
  readonly matrix?: Session | null;
  readonly fixture?: FixtureSession | null;
  readonly fixtureDiscarded?: boolean;
  readonly locale?: "ja" | "en";
  /** The fixture slot's core (by default `FIXTURE_CORE`); it must keep the fixture id. */
  readonly core?: TestCore<FixtureSession, FixtureData>;
};

/** Renders `ui` with matrix and the fixture registered. */
function renderTwo(ui: ReactNode, options: RenderTwo = {}) {
  return renderScreen(ui, {
    path: options.path ?? "/",
    session: options.matrix ?? null,
    locale: options.locale,
    tests: TWO_TESTS,
    others: [
      {
        core: options.core ?? FIXTURE_CORE,
        data: FIXTURE_DATA,
        initialSession: options.fixture ?? null,
        sessionDiscarded: options.fixtureDiscarded ?? false,
      },
    ],
  });
}

function FixtureProbe() {
  const { session, beginSession, commitSession, discardSession, deleteAll, resultExpired } = useTestState(FIXTURE_CORE);
  const commit = (next: (s: FixtureSession) => FixtureSession) => {
    if (session) lastCommit = commitSession(next(session));
  };
  return (
    <>
      <button type="button" onClick={() => beginSession(startFixture(41, "sprint", Date.now()))}>
        Begin probe
      </button>
      <button type="button" onClick={() => commit((s) => ({ ...answerFixture(s, 1), elapsedMs: s.elapsedMs + 1000 }))}>
        Answer probe
      </button>
      <button type="button" onClick={() => commit((s) => ({ ...s, elapsedMs: 5000 }))}>
        Commit 5 s
      </button>
      <button type="button" onClick={() => commit((s) => ({ ...s, status: "in-progress" }))}>
        Reopen probe
      </button>
      <button type="button" onClick={discardSession}>
        Discard probe
      </button>
      <button type="button" onClick={deleteAll}>
        Delete all
      </button>
      <output data-fixture>
        {session ? `${session.form} ${session.status} ${session.answers.length} ${session.elapsedMs}` : "none"}
      </output>
      <output data-fixture-expired>{String(resultExpired)}</output>
    </>
  );
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function MatrixProbe() {
  const { session } = useAppState();
  return <output data-matrix>{session ? `${session.status} ${session.responses.length}` : "none"}</output>;
}

function fixtureProbe(): string | null {
  return document.querySelector("[data-fixture]")?.textContent ?? null;
}
function matrixProbe(): string | null {
  return document.querySelector("[data-matrix]")?.textContent ?? null;
}

/** The matrix session stored before each fixture-slot test; its bytes must not move. */
function withMatrix(): { session: Session; bytes: string | null } {
  const session = savedSession(shippedData(), 12345);
  return { session, bytes: localStorage.getItem(SESSION_KEY) };
}

describe("fixture slot", () => {
  it("begins, commits, reloads and follows a storage event, leaving matrix alone", () => {
    const { session: matrix, bytes } = withMatrix();
    const first = renderTwo(
      <>
        <FixtureProbe />
        <MatrixProbe />
      </>,
      { matrix },
    );
    fireEvent.click(screen.getByRole("button", { name: "Begin probe" }));
    expect(fixtureProbe()).toBe("sprint in-progress 0 0");
    expect(storedFixture()).toMatchObject({ form: "sprint", status: "in-progress", schemaVersion: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Answer probe" }));
    expect(lastCommit).toBe("saved");
    expect(storedFixture()?.answers).toEqual([1]);
    first.unmount();

    // A reload reads the fixture's own key.
    const loaded = loadStoredSession(FIXTURE_CORE, Date.now(), FIXTURE_DATA);
    expect(loaded?.answers).toEqual([1]);
    renderTwo(
      <>
        <FixtureProbe />
        <MatrixProbe />
      </>,
      { matrix, fixture: loaded },
    );
    expect(fixtureProbe()).toBe("sprint in-progress 1 1000");

    // Another tab answers; the event on the fixture key is followed.
    if (!loaded) throw new Error("not loaded");
    storeFixture(answerFixture(loaded, 2));
    otherTabWrote(FIXTURE_KEY);
    expect(fixtureProbe()).toBe("sprint in-progress 2 1000");
    expect(matrixProbe()).toBe("in-progress 0");
    expect(localStorage.getItem(SESSION_KEY)).toBe(bytes);
  });

  it("refuses a stale write and adopts the other tab's state", () => {
    const { session: matrix, bytes } = withMatrix();
    const mine = storeFixture(startFixture(41, "standard", NOW));
    renderTwo(<FixtureProbe />, { matrix, fixture: mine });
    const ahead = storeFixture(answerFixture(answerFixture(mine, 3), 3));
    fireEvent.click(screen.getByRole("button", { name: "Answer probe" }));
    expect(lastCommit).toBe("stale");
    expect(storedFixture()?.answers).toEqual(ahead.answers);
    expect(fixtureProbe()).toBe("standard in-progress 2 0");
    expect(localStorage.getItem(SESSION_KEY)).toBe(bytes);
  });

  it("refuses a write over another path with the same answer count", () => {
    const { session: matrix, bytes } = withMatrix();
    const start = startFixture(41, "standard", NOW);
    const mine = storeFixture(answerFixture(start, 1));
    renderTwo(<FixtureProbe />, { matrix, fixture: mine });
    const theirs = storeFixture(answerFixture(start, 2));
    fireEvent.click(screen.getByRole("button", { name: "Commit 5 s" }));
    expect(lastCommit).toBe("stale");
    expect(storedFixture()?.answers).toEqual(theirs.answers);
    expect(localStorage.getItem(SESSION_KEY)).toBe(bytes);
  });

  it("follows a version change in another tab by discarding the fixture session only", () => {
    const { session: matrix, bytes } = withMatrix();
    const mine = storeFixture(startFixture(41, "standard", NOW));
    renderTwo(
      <>
        <FixtureProbe />
        <MatrixProbe />
      </>,
      { matrix, fixture: mine },
    );
    storeFixture({ ...mine, dataVersion: "fixture-2" });
    fireEvent.click(screen.getByRole("button", { name: "Commit 5 s" }));
    expect(lastCommit).toBe("stale");
    expect(storedFixture()).toBeNull();
    expect(fixtureProbe()).toBe("none");
    expect(matrixProbe()).toBe("in-progress 0");
    expect(localStorage.getItem(SESSION_KEY)).toBe(bytes);
  });

  it("takes the larger stored total of the sitting after the answer count advanced, capped", () => {
    const { session: matrix, bytes } = withMatrix();
    const mine = storeFixture({ ...startFixture(41, "standard", NOW), elapsedMs: 5000 });
    renderTwo(<FixtureProbe />, { matrix, fixture: mine });
    // Another tab on the same state saved more time.
    storeFixture({ ...mine, elapsedMs: 40_000 });
    fireEvent.click(screen.getByRole("button", { name: "Answer probe" }));
    expect(lastCommit).toBe("saved");
    expect(storedFixture()).toMatchObject({ answers: [1], elapsedMs: 40_000 });
    expect(fixtureProbe()).toBe("standard in-progress 1 40000");

    // A stored total above the overall cap is capped.
    const current = storedFixture();
    if (!current) throw new Error("no stored fixture");
    storeFixture({ ...current, elapsedMs: FIXTURE_CAP_MS * 10 });
    fireEvent.click(screen.getByRole("button", { name: "Answer probe" }));
    expect(lastCommit).toBe("saved");
    expect(storedFixture()?.elapsedMs).toBe(FIXTURE_CAP_MS);
    expect(localStorage.getItem(SESSION_KEY)).toBe(bytes);
  });

  it("a failed write updates memory, keeps the stored head behind, and the next write still goes through", () => {
    const { session: matrix, bytes } = withMatrix();
    const mine = storeFixture(startFixture(41, "standard", NOW));
    renderTwo(<FixtureProbe />, { matrix, fixture: mine });
    const writes = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    click("Answer probe");
    expect(lastCommit).toBe("failed");
    expect(fixtureProbe()).toBe("standard in-progress 1 1000");
    expect(storedFixture()?.answers).toEqual([]);
    writes.mockRestore();
    // Storage still holds the state this tab last wrote, so this is not stale.
    click("Answer probe");
    expect(lastCommit).toBe("saved");
    expect(storedFixture()).toMatchObject({ answers: [1, 1], elapsedMs: 2000 });
    expect(localStorage.getItem(SESSION_KEY)).toBe(bytes);
  });

  it("a first write that fails is not mistaken for another tab's deletion", () => {
    renderTwo(<FixtureProbe />);
    const writes = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    click("Begin probe");
    click("Answer probe");
    expect(lastCommit).toBe("failed");
    expect(fixtureProbe()).toBe("sprint in-progress 1 1000");
    writes.mockRestore();
    click("Answer probe");
    expect(lastCommit).toBe("saved");
    expect(storedFixture()?.answers).toEqual([1, 1]);
  });

  it("writes with its own clock when storage cannot be read", () => {
    const { session: matrix, bytes } = withMatrix();
    const mine = storeFixture({ ...startFixture(41, "standard", NOW), elapsedMs: 5000 });
    renderTwo(<FixtureProbe />, { matrix, fixture: mine });
    storeFixture({ ...mine, elapsedMs: 40_000 });
    const reads = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    click("Answer probe");
    reads.mockRestore();
    expect(lastCommit).toBe("saved");
    expect(storedFixture()).toMatchObject({ answers: [1], elapsedMs: 6000 });
    expect(fixtureProbe()).toBe("standard in-progress 1 6000");
    expect(localStorage.getItem(SESSION_KEY)).toBe(bytes);
  });

  it("refuses to reopen an expired finished result, in memory or in storage", () => {
    const { session: matrix, bytes } = withMatrix();
    // In memory: the result has expired.
    const done = storeFixture(finishedFixture(41, "standard", NOW));
    const first = renderTwo(<FixtureProbe />, { matrix, fixture: done });
    vi.setSystemTime(NOW + RESULT_TTL_MS);
    click("Reopen probe");
    expect(lastCommit).toBe("stale");
    expect(fixtureProbe()).toBe("none");
    expect(document.querySelector("[data-fixture-expired]")?.textContent).toBe("true");
    expect(storedFixture()).toBeNull();
    first.unmount();

    // In storage: the continuation's write failed while the result was kept,
    // and the result in storage has expired since.
    vi.setSystemTime(NOW);
    const kept = storeFixture(finishedFixture(41, "standard", NOW));
    renderTwo(<FixtureProbe />, { matrix, fixture: kept });
    vi.setSystemTime(NOW + RESULT_TTL_MS - 1);
    const writes = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    click("Reopen probe");
    expect(lastCommit).toBe("failed");
    expect(fixtureProbe()).toBe("standard in-progress 3 0");
    writes.mockRestore();
    vi.setSystemTime(NOW + RESULT_TTL_MS);
    click("Commit 5 s");
    expect(lastCommit).toBe("stale");
    expect(fixtureProbe()).toBe("none");
    expect(document.querySelector("[data-fixture-expired]")?.textContent).toBe("true");
    expect(storedFixture()).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBe(bytes);
  });

  it("with a step-scoped clock, carries the stored time only on the same step", () => {
    const stepCore: TestCore<FixtureSession, FixtureData> = {
      ...FIXTURE_CORE,
      elapsed: { ...FIXTURE_CORE.elapsed, scope: "step" },
    };
    const mine = storeFixture({ ...startFixture(41, "standard", NOW), elapsedMs: 5000 });
    renderTwo(<FixtureProbe />, { core: stepCore, fixture: mine });
    // Same step: the larger stored time is carried.
    storeFixture({ ...mine, elapsedMs: 40_000 });
    click("Commit 5 s");
    expect(lastCommit).toBe("saved");
    expect(storedFixture()?.elapsedMs).toBe(40_000);
    // The answer moves to the next step: the stored time of the previous step is not carried.
    const current = storedFixture();
    if (!current) throw new Error("no stored fixture");
    storeFixture({ ...current, elapsedMs: 90_000 });
    click("Answer probe");
    expect(lastCommit).toBe("saved");
    expect(storedFixture()).toMatchObject({ answers: [1], step: 1, elapsedMs: 41_000 });
    expect(fixtureProbe()).toBe("standard in-progress 1 41000");
  });

  it("a storage event with no key (cleared in another tab) re-reads every slot", () => {
    const { session: matrix } = withMatrix();
    const mine = storeFixture(startFixture(41, "standard", NOW));
    renderTwo(
      <>
        <FixtureProbe />
        <MatrixProbe />
      </>,
      { matrix, fixture: mine },
    );
    expect(fixtureProbe()).toBe("standard in-progress 0 0");
    expect(matrixProbe()).toBe("in-progress 0");
    localStorage.clear();
    otherTabWrote(null);
    expect(fixtureProbe()).toBe("none");
    expect(matrixProbe()).toBe("none");
  });

  it("a storage event on another test's key or an unknown key leaves the fixture slot unread", () => {
    const { session: matrix } = withMatrix();
    const mine = storeFixture(startFixture(41, "standard", NOW));
    renderTwo(
      <>
        <FixtureProbe />
        <MatrixProbe />
      </>,
      { matrix, fixture: mine },
    );
    // Storage moves on without an event on the fixture key.
    storeFixture(answerFixture(mine, 2));
    const reads = vi.spyOn(Storage.prototype, "getItem");
    for (const key of [SESSION_KEY, "norythia.unknown", "elsewhere"]) {
      otherTabWrote(key);
      expect(fixtureProbe(), key).toBe("standard in-progress 0 0");
    }
    expect(reads.mock.calls.filter(([key]) => key === FIXTURE_KEY)).toEqual([]);
    // The matrix key event re-read matrix only.
    expect(reads.mock.calls.some(([key]) => key === SESSION_KEY)).toBe(true);
  });

  it("writes nothing on an unmount commit after delete-all", () => {
    function CommitOnUnmount() {
      const { session, commitSession } = useTestState(FIXTURE_CORE);
      // A closure over the state before the deletion, as a timer's last save is.
      const [initial] = useState(session);
      useEffect(
        () => () => {
          if (initial) lastCommit = commitSession({ ...initial, elapsedMs: 9000 });
        },
        [initial, commitSession],
      );
      return null;
    }
    function Host() {
      const [show, setShow] = useState(true);
      return (
        <>
          <FixtureProbe />
          <button type="button" onClick={() => setShow(false)}>
            Unmount
          </button>
          {show && <CommitOnUnmount />}
        </>
      );
    }
    const mine = storeFixture(startFixture(41, "standard", NOW));
    renderTwo(<Host />, { fixture: mine });
    fireEvent.click(screen.getByRole("button", { name: "Delete all" }));
    const writes = vi.spyOn(Storage.prototype, "setItem");
    fireEvent.click(screen.getByRole("button", { name: "Unmount" }));
    expect(lastCommit).toBe("stale");
    expect(writes).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });
});

describe("guards with two tests", () => {
  const matrixRunning = (): Session => savedSession(shippedData(), 1);
  const matrixDone = (): Session => finishedSession(shippedData(), 1);
  const fixtureRunning = () => startFixture(41, "standard", NOW);
  const fixtureDone = () => finishedFixture(41, "standard", NOW);
  const fx = FIXTURE.roles;

  it("follows every cell of the route table", () => {
    // [path, own session, other in progress, expected]
    const cases: [string, FixtureSession | null, boolean, string | null][] = [
      // Start paths.
      ["/fixture/start", null, true, "/"],
      ["/fixture/start", fixtureRunning(), true, null],
      ["/fixture/start", fixtureDone(), true, "/"],
      ["/fixture/start/sprint", null, false, null],
      ["/fixture/start/sprint", fixtureRunning(), false, null],
      ["/fixture/start", fixtureDone(), false, null],
      // Practice and test.
      ["/fixture/practice", null, false, "/fixture/start"],
      ["/fixture/test", null, true, "/fixture/start"],
      ["/fixture/practice", fixtureRunning(), true, null],
      ["/fixture/test", fixtureRunning(), false, null],
      ["/fixture/test", fixtureDone(), false, "/fixture/result"],
      ["/fixture/test", fixtureDone(), true, "/fixture/result"],
      // Result.
      ["/fixture/result", null, false, "/"],
      ["/fixture/result", fixtureRunning(), false, "/"],
      ["/fixture/result", fixtureDone(), false, null],
      ["/fixture/result", fixtureDone(), true, null],
    ];
    for (const [path, session, other, expected] of cases) {
      expect(testRedirect(fx, path, session, other), `${path} ${session?.status ?? "none"} ${other}`).toBe(expected);
    }
    // Matrix: the start paths with the fixture in progress; the rest as `guardRedirect`.
    expect(testRedirect(MATRIX_ROLES, "/start", null, true)).toBe("/");
    expect(testRedirect(MATRIX_ROLES, "/start/short", matrixDone(), true)).toBe("/");
    expect(testRedirect(MATRIX_ROLES, "/start", matrixRunning(), true)).toBeNull();
    expect(testRedirect(MATRIX_ROLES, "/result", matrixDone(), true)).toBeNull();
    expect(testRedirect(MATRIX_ROLES, "/test", null, true)).toBe("/start");
  });

  it("a finished fixture result opens while matrix is in progress", () => {
    renderTwo(<AppRoutes />, { path: "/fixture/result", matrix: matrixRunning(), fixture: fixtureDone() });
    expect(window.location.pathname).toBe("/fixture/result");
    expect(screen.getByRole("heading", { level: 1, name: "Fixture result 3" })).toBeTruthy();
  });

  it.each(["/fixture/practice", "/fixture/test"])("%s without a session ends at / while matrix is in progress", async (path) => {
    renderTwo(<AppRoutes />, { path, matrix: matrixRunning() });
    await screen.findByRole("heading", { level: 1, name: "NORYTHIA" });
    expect(window.location.pathname).toBe("/");
  });

  it.each(["/practice", "/test"])("matrix %s without a session ends at / while the fixture is in progress", async (path) => {
    renderTwo(<AppRoutes />, { path, fixture: fixtureRunning() });
    await screen.findByRole("heading", { level: 1, name: "NORYTHIA" });
    expect(window.location.pathname).toBe("/");
  });

  it("with both in progress, each test's start paths are shown", () => {
    for (const path of ["/start", "/start/short", "/fixture/start", "/fixture/start/sprint"]) {
      renderTwo(<AppRoutes />, { path, matrix: matrixRunning(), fixture: fixtureRunning() });
      expect(window.location.pathname, path).toBe(path);
      cleanup();
      localStorage.clear();
    }
  });
});

/** Accessible names of every link and button, sorted. */
function controls(container: HTMLElement): { links: string[]; buttons: string[] } {
  const names = (role: "link" | "button") =>
    within(container)
      .queryAllByRole(role)
      // The guide, the end entry and the modes (#18) repeat the controls; their own tests cover them.
      .filter((el) => el.closest("[data-top-guide], [data-top-end], [data-top-mode]") === null)
      .map((el) => computeName(el))
      .sort();
  return { links: names("link"), buttons: names("button") };
}

/** The accessible name: `aria-labelledby` text when present, else the text content. */
function computeName(el: HTMLElement): string {
  const ids = el.getAttribute("aria-labelledby");
  if (!ids) return el.textContent ?? "";
  return ids
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
}

function uniqueIds(container: HTMLElement): boolean {
  const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
  return new Set(ids).size === ids.length;
}

const MATRIX_STARTS = [en["top.start"], en["top.startShort"]];
const FIXTURE_STARTS = ["Start fixture", "Start fixture sprint"];
// The run entry (#18) adds its link while no test is in progress; it has its own tests.
const CARD_LINKS = [...MATRIX_STARTS, en["top.about"], en["norm.top.link"], ...FIXTURE_STARTS, en["run.top.start"]];

/**
 * The top page without its explanation and end entry (#19): they load on
 * demand, so whether they have arrived depends on what ran before; they have
 * their own tests. The run entry and the modes (#18) are left out too, tested on their own.
 */
function withoutGuide(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelector("[data-top-guide]")?.remove();
  copy.querySelector("[data-top-end]")?.remove();
  copy.querySelector("[data-top-run]")?.remove();
  copy.querySelector("[data-top-mode]")?.remove();
  return copy.innerHTML;
}

describe("top page with two tests", () => {
  it("idle: one card per test with its start entries", () => {
    const { container } = renderTwo(<TopScreen />);
    expect(container.querySelectorAll("[data-test-card]")).toHaveLength(2);
    expect(container.querySelector("[data-resume]")).toBeNull();
    expect(controls(container)).toEqual({ links: [...CARD_LINKS].sort(), buttons: [] });
    expect(screen.getByRole("heading", { level: 2, name: en["test.matrix.name"] })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: FIXTURE_NAME })).toBeTruthy();
    expect(uniqueIds(container)).toBe(true);
    expect(withoutGuide(container)).toMatchSnapshot();
  });

  it("matrix finished: its result link named with the test, and both tests' start entries", () => {
    const { container } = renderTwo(<TopScreen />, { matrix: finishedSession(shippedData(), 1) });
    const view = `${en["top.result.view"]} ${en["test.matrix.name"]}`;
    expect(controls(container)).toEqual({ links: [...CARD_LINKS, view].sort(), buttons: [] });
    for (const link of screen.getAllByRole("link", { name: view })) expect(link.getAttribute("href")).toBe("/result");
    expect(uniqueIds(container)).toBe(true);
    expect(withoutGuide(container)).toMatchSnapshot();
  });

  it("one in progress: only its resume section, named with its test", () => {
    const { container } = renderTwo(<TopScreen />, {
      matrix: finishedSession(shippedData(), 1),
      fixture: storeFixture(startFixture(41, "standard", NOW)),
    });
    expect(container.querySelectorAll("[data-resume]")).toHaveLength(1);
    expect(container.querySelector("[data-test-card]")).toBeNull();
    expect(controls(container)).toEqual({
      links: [],
      buttons: [`${en["top.resume.continue"]} ${FIXTURE_NAME}`, `${en["top.resume.discard"]} ${FIXTURE_NAME}`].sort(),
    });
    expect(uniqueIds(container)).toBe(true);
    expect(withoutGuide(container)).toMatchSnapshot();
  });

  it("both in progress: two resume sections, each naming its own test", () => {
    const { container } = renderTwo(<TopScreen />, {
      matrix: savedSession(shippedData(), 1),
      fixture: storeFixture(startFixture(41, "standard", NOW)),
    });
    expect(container.querySelectorAll("[data-resume]")).toHaveLength(2);
    expect(controls(container)).toEqual({
      links: [],
      buttons: [
        `${en["top.resume.continue"]} ${en["test.matrix.name"]}`,
        `${en["top.resume.discard"]} ${en["test.matrix.name"]}`,
        `${en["top.resume.continue"]} ${FIXTURE_NAME}`,
        `${en["top.resume.discard"]} ${FIXTURE_NAME}`,
      ].sort(),
    });
    expect(uniqueIds(container)).toBe(true);
    expect(withoutGuide(container)).toMatchSnapshot();
  });

  it("notices: in the test's card, or in a block named with the test while another is in progress", () => {
    const { container } = renderTwo(<TopScreen />, { fixtureDiscarded: true });
    const card = container.querySelector('[data-test-card="fixture"]');
    expect(card?.querySelector('[role="status"]')?.textContent).toBe(en["notice.sessionDiscarded"]);
    expect(container.querySelector('[data-test-card="matrix"] [role="status"]')).toBeNull();
    cleanup();

    const running = renderTwo(<TopScreen />, { matrix: savedSession(shippedData(), 1), fixtureDiscarded: true });
    const block = within(running.container).getByRole("heading", { level: 2, name: FIXTURE_NAME }).closest("section");
    expect(block?.querySelector('[role="status"]')?.textContent).toBe(en["notice.sessionDiscarded"]);
    expect(block?.hasAttribute("data-resume")).toBe(false);
    // The block comes before the resume sections.
    const sections = [...running.container.querySelectorAll("section")];
    expect(sections.indexOf(block as HTMLElement)).toBeLessThan(
      sections.indexOf(running.container.querySelector("[data-resume]") as HTMLElement),
    );
    expect(withoutGuide(running.container)).toMatchSnapshot();
  });

  it("a matrix result-expired notice shows in the matrix card", () => {
    function Extend() {
      const { data, session, commitSession } = useAppState();
      return (
        <button type="button" onClick={() => session && commitSession(extendSession(session, data, Date.now()))}>
          Extend
        </button>
      );
    }
    const short = finishedSession(shippedData(), 5, "short");
    const { container } = renderTwo(
      <>
        <Extend />
        <TopScreen />
      </>,
      { matrix: short },
    );
    vi.setSystemTime(short.updatedAt + 60 * 60 * 1000);
    fireEvent.click(screen.getByRole("button", { name: "Extend" }));
    const card = container.querySelector('[data-test-card="matrix"]');
    expect(card?.querySelector('[role="status"]')?.textContent).toBe(en["notice.resultExpired"]);
  });

  it.each([
    ["ja", ja["test.matrix.name"], "図形の推理課題"],
    ["en", en["test.matrix.name"], "Figural reasoning tasks"],
  ] as const)("names the matrix test from the catalog (%s)", (locale, name, expected) => {
    expect(name).toBe(expected);
    renderTwo(<TopScreen />, { locale });
    expect(screen.getByRole("heading", { level: 2, name: expected })).toBeTruthy();
  });
});

/** The button named `name` in the resume sections (the end entry repeats it). */
function resumeButton(name: string): HTMLElement {
  const found = screen.getAllByRole("button", { name }).filter((el) => el.closest("[data-top-end]") === null);
  expect(found).toHaveLength(1);
  return found[0] as HTMLElement;
}

describe("race: two sessions in progress", () => {
  it("each continue button reaches its own test", () => {
    for (const [name, path] of [
      [en["test.matrix.name"], "/test"],
      [FIXTURE_NAME, "/fixture/test"],
    ] as const) {
      renderTwo(
        <>
          <TopScreen />
        </>,
        { matrix: savedSession(shippedData(), 1), fixture: storeFixture(startFixture(41, "standard", NOW)) },
      );
      fireEvent.click(resumeButton(`${en["top.resume.continue"]} ${name}`));
      expect(window.location.pathname).toBe(path);
      cleanup();
      localStorage.clear();
    }
  });

  it("discarding one leaves the other session and both retake records", () => {
    const matrix = savedSession(shippedData(), 1);
    const fixture = storeFixture(startFixture(41, "standard", NOW));
    recordCompletion(utcDay(NOW), "short", NOW);
    recordCompletionOf(FIXTURE_CORE, utcDay(NOW), "sprint", NOW);
    const matrixBytes = localStorage.getItem(SESSION_KEY);
    const records = [localStorage.getItem(HISTORY_KEY), localStorage.getItem(FIXTURE_HISTORY)];
    renderTwo(<TopScreen />, { matrix, fixture });
    fireEvent.click(resumeButton(`${en["top.resume.discard"]} ${FIXTURE_NAME}`));
    expect(localStorage.getItem(FIXTURE_KEY)).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBe(matrixBytes);
    expect([localStorage.getItem(HISTORY_KEY), localStorage.getItem(FIXTURE_HISTORY)]).toEqual(records);
    expect(resumeButton(`${en["top.resume.continue"]} ${en["test.matrix.name"]}`)).toBeTruthy();
  });
});

describe("continuing a finished short form", () => {
  function BeginFixture() {
    const { beginSession } = useTestState(FIXTURE_CORE);
    return (
      <button type="button" onClick={() => beginSession(startFixture(41, "standard", Date.now()))}>
        Begin fixture
      </button>
    );
  }

  it("is present with nothing else in progress, and hidden once the fixture is in progress", () => {
    const { container } = renderTwo(
      <>
        <BeginFixture />
        <ResultScreen />
      </>,
      { path: "/result", matrix: finishedSession(shippedData(), 5, "short") },
    );
    expect(container.querySelector("[data-extend]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Begin fixture" }));
    expect(container.querySelector("[data-extend]")).toBeNull();
    expect(screen.queryByRole("button", { name: /Continue with the remaining/ })).toBeNull();
  });

  it("is hidden while the fixture is in progress", () => {
    const { container } = renderTwo(<ResultScreen />, {
      path: "/result",
      matrix: finishedSession(shippedData(), 5, "short"),
      fixture: storeFixture(startFixture(41, "standard", NOW)),
    });
    expect(container.querySelector("[data-extend]")).toBeNull();
  });
});

describe("App with tests", () => {
  function mountApp(tests?: typeof TWO_TESTS) {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
    window.history.replaceState(null, "", "/");
    const data = shippedData();
    const sixteen = { ...data, model: { ...data.model, cat: { ...data.model.cat, shortItems: 16 } } };
    return render(<App loadData={() => Promise.resolve(sixteen)} tests={tests} />);
  }
  async function renderApp(tests?: typeof TWO_TESTS) {
    const view = mountApp(tests);
    await screen.findByRole("heading", { level: 1, name: "NORYTHIA" });
    return view;
  }

  it("shows the load-error screen when another test's data fails to load", async () => {
    const failing = makeFixture(makeFixtureCore({ load: () => Promise.reject(new Error("offline")) }));
    const { container } = mountApp(buildRegistry([MATRIX, failing]));
    await screen.findByRole("heading", { level: 1, name: en["loadError.title"] });
    expect(screen.getByRole("button", { name: en["loadError.retry"] })).toBeTruthy();
    expect(container.querySelector("[data-test-card]")).toBeNull();
  });

  it("discards a stored fixture session of another data version and says so in the fixture card only", async () => {
    saveSession(finishedSession(shippedData(), 1), Date.now());
    const matrixBytes = localStorage.getItem(SESSION_KEY);
    expect(matrixBytes).not.toBeNull();
    storeFixture(startFixture(41, "standard", NOW, "fixture-2"));
    const { container } = await renderApp(TWO_TESTS);
    expect(localStorage.getItem(FIXTURE_KEY)).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).toBe(matrixBytes);
    expect(container.querySelector("[data-resume]")).toBeNull();
    const card = container.querySelector('[data-test-card="fixture"]');
    expect(card?.querySelector('[role="status"]')?.textContent).toBe(en["notice.sessionDiscarded"]);
    expect(container.querySelector('[data-test-card="matrix"] [role="status"]')).toBeNull();
  });

  it("with matrix alone shows the one-test top page", async () => {
    const { container } = await renderApp(MATRIX_ONLY);
    expect(container.querySelector("[data-test-card]")).toBeNull();
    expect(screen.getAllByText("Short: 16 items, at most 8 minutes of answering").length).toBeGreaterThan(0);
  });

  it("without tests uses the shipped registry: matrix, the symmetry span, mental rotation, symbol coding and vocabulary tasks", async () => {
    vi.stubGlobal("fetch", sspanFetch);
    try {
      const { container } = await renderApp();
      expect([...container.querySelectorAll("[data-test-card]")].map((card) => card.getAttribute("data-test-card"))).toEqual([
        "matrix",
        "symmetry-span",
        "mental-rotation",
        "symbol-coding",
        "vocabulary",
      ]);
      // The vocabulary card notes, in every language, that it is an English task for native speakers.
      const vocab = container.querySelector('[data-test-card="vocabulary"]');
      expect(vocab?.querySelector("[data-vocab-language]")?.textContent).toBe(en["vocab.top.language"]);
      expect(vocab?.querySelector("[data-experimental]")?.textContent).toBe(en["vocab.top.experimental"]);
      expect(vocab?.querySelector("[data-vocab-norm-note]")?.textContent).toBe(en["vocab.top.estimate"]);
      expect(within(vocab as HTMLElement).getByRole("link", { name: en["vocab.top.begin"] }).getAttribute("href")).toBe("/vocabulary/start");
      const scode = container.querySelector('[data-test-card="symbol-coding"]');
      expect(scode?.querySelector("[data-experimental]")?.textContent).toBe(en["scode.top.experimental"]);
      expect(scode?.querySelector("[data-scode-norm-note]")?.textContent).toBe(en["scode.top.estimate"]);
      expect(scode?.querySelector("[data-mrot-norm-note]")).toBeNull();
      expect(within(scode as HTMLElement).getByRole("link", { name: en["scode.top.begin"] }).getAttribute("href")).toBe("/symbol-coding/start");
      // Each later task's card holds its own notice, norm note and start link.
      const mrot = container.querySelector('[data-test-card="mental-rotation"]');
      expect(mrot?.querySelector("[data-experimental]")?.textContent).toBe(en["mrot.top.experimental"]);
      expect(mrot?.querySelector("[data-mrot-norm-note]")?.textContent).toBe(en["mrot.top.estimate"]);
      expect(mrot?.querySelector("[data-sspan-norm-note]")).toBeNull();
      expect(within(mrot as HTMLElement).getByRole("link", { name: en["mrot.top.begin"] }).getAttribute("href")).toBe("/mental-rotation/start");
      // The experimental notice and the norm note belong to the symmetry span card, and so does the start link.
      const card = container.querySelector('[data-test-card="symmetry-span"]');
      expect(card?.querySelector("[data-experimental]")?.textContent).toBe(en["sspan.top.experimental"]);
      expect(card?.querySelector("[data-sspan-norm-note]")?.textContent).toBe(en["sspan.top.estimate"]);
      expect(container.querySelector('[data-test-card="matrix"] [data-experimental]')).toBeNull();
      expect(within(card as HTMLElement).getByRole("link", { name: en["sspan.top.begin"] }).getAttribute("href")).toBe("/symmetry-span/start");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("the symmetry span card shows no norm note without norms, and the notice stays", () => {
    const shipped = sspanShippedData();
    const noNorms = { ...shipped, scale: { ...shipped.scale, norms: null } };
    const TopNote = SYMMETRY_SPAN.TopNote as () => ReactNode;
    const { container } = renderScreen(<TopNote />, { others: [sspanSlot(noNorms)] });
    expect(container.querySelector("[data-sspan-norm-note]")).toBeNull();
    expect(container.querySelector("[data-experimental]")).not.toBeNull();
  });

  it("with tests, loadData still supplies the matrix data", async () => {
    const { container } = await renderApp(TWO_TESTS);
    expect(container.querySelectorAll("[data-test-card]")).toHaveLength(2);
    expect(screen.getAllByText("Short: 16 items, at most 8 minutes of answering").length).toBeGreaterThan(0);
  });

  it("loads a stored fixture session through its definition", async () => {
    storeFixture(startFixture(41, "standard", NOW));
    const { container } = await renderApp(TWO_TESTS);
    expect(container.querySelectorAll("[data-resume]")).toHaveLength(1);
  });
});

describe("delete-all", () => {
  it("clears every slot", () => {
    const matrix = savedSession(shippedData(), 1);
    const fixture = storeFixture(startFixture(41, "standard", NOW));
    renderTwo(
      <>
        <FixtureProbe />
        <MatrixProbe />
      </>,
      { matrix, fixture },
    );
    expect(fixtureProbe()).toBe("standard in-progress 0 0");
    fireEvent.click(screen.getByRole("button", { name: "Delete all" }));
    expect(fixtureProbe()).toBe("none");
    expect(matrixProbe()).toBe("none");
    expect(localStorage.length).toBe(0);
  });
});
