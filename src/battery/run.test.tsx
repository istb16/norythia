// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RunNext } from "../screens/run/RunFrame.tsx";
import { RUN_KEY, newRun, readRun, saveRun, withBegun } from "../core/battery/run.ts";
import { FIXTURE_CORE, finishedFixture, startFixture } from "../core/battery/testing.ts";
import type { Session } from "../core/session/engine.ts";
import { SESSION_KEY, saveSession } from "../core/session/storage.ts";
import { en } from "../i18n/messages/en.ts";
import { useAppState, useRun, useTestState } from "../screens/AppState.tsx";
import { finishedSession, preloadScreens, renderScreen, savedSession, shippedData } from "../screens/testing.tsx";
import { TWO_TESTS } from "./testing.tsx";

beforeAll(async () => {
  await preloadScreens(TWO_TESTS);
});

const NOW = Date.UTC(2026, 11, 17, 12);
const FIXTURE_DATA = { dataVersion: "fixture-1" };

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type Two = { readonly path?: string; readonly matrix?: Session | null; readonly fixture?: ReturnType<typeof startFixture> | null };

function renderTwo(ui: React.ReactNode, options: Two = {}) {
  return renderScreen(ui, {
    path: options.path ?? "/combined",
    session: options.matrix ?? null,
    tests: TWO_TESTS,
    others: [{ core: FIXTURE_CORE, data: FIXTURE_DATA, initialSession: options.fixture ?? null }],
  });
}

/** Begins and finishes sessions through the app state, as the screens do. */
function Probe() {
  const matrix = useAppState();
  const fixture = useTestState(FIXTURE_CORE);
  const { startRun, endRun } = useRun();
  return (
    <>
      <button type="button" onClick={() => startRun()}>
        Start run
      </button>
      <button type="button" onClick={() => startRun(true)}>
        Start consented
      </button>
      <button type="button" onClick={endRun}>
        End run
      </button>
      <button type="button" onClick={() => fixture.beginSession(startFixture(41, "standard", Date.now()))}>
        Begin fixture
      </button>
      <button
        type="button"
        onClick={() => {
          if (fixture.session) fixture.commitSession({ ...finishedFixture(41, "standard", Date.now()), retake: fixture.session.retake });
        }}
      >
        Finish fixture
      </button>
      <button type="button" onClick={() => matrix.beginSession(savedSession(matrix.data, 7))}>
        Begin matrix
      </button>
      <button
        type="button"
        onClick={() => {
          if (!matrix.session) return;
          const finished = finishedSession(matrix.data, 7);
          // The helper saves its result; put back what this tab last wrote, as a single tab would have it.
          saveSession(matrix.session, matrix.session.updatedAt);
          matrix.commitSession({ ...finished, retake: matrix.session.retake });
        }}
      >
        Finish matrix
      </button>
      <button type="button" onClick={matrix.deleteAll}>
        Delete all
      </button>
    </>
  );
}

const click = (name: string) => act(() => fireEvent.click(screen.getByRole("button", { name })));

describe("the run record in the app state", () => {
  it("records only the standard mode's tasks begun during the run, and finishes once they are finished (#18)", () => {
    renderTwo(<Probe />);
    click("Start run");
    expect(readRun()).toMatchObject({ plan: "combined", startedAt: NOW, finishedAt: null, tests: {} });
    expect(readRun()?.consentedAt).toBeUndefined();

    // The fixture is not one of the standard mode's tasks.
    click("Begin fixture");
    expect(readRun()?.tests).toEqual({});
    click("Finish fixture");

    vi.setSystemTime(NOW + 60_000);
    click("Begin matrix");
    expect(readRun()?.tests.matrix?.seed).toBe(7);
    click("Finish matrix");
    expect(readRun()).toMatchObject({ updatedAt: NOW + 60_000, finishedAt: NOW + 60_000 });
  });

  it("a run begun with the two checks records when they were given (owner's decision 2026-12-21)", () => {
    renderTwo(<Probe />);
    click("Start consented");
    expect(readRun()?.consentedAt).toBe(NOW);
  });

  it("does not record anything without a run", () => {
    renderTwo(<Probe />);
    click("Begin matrix");
    expect(localStorage.getItem(RUN_KEY)).toBeNull();
  });

  it("ending the run keeps the sessions; deleting saved data removes the run", () => {
    renderTwo(<Probe />);
    click("Start run");
    click("Begin matrix");
    click("End run");
    expect(localStorage.getItem(RUN_KEY)).toBeNull();
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();

    click("Start run");
    click("Delete all");
    expect(localStorage.getItem(RUN_KEY)).toBeNull();
  });
});

describe("the way on from a result page", () => {
  it("leads to the composite once every task the run takes is finished", () => {
    const data = shippedData();
    const matrix = finishedSession(data, 9);
    saveRun(withBegun(newRun(NOW), "matrix", matrix, NOW));
    renderTwo(<RunNext />, { path: "/result", matrix });
    const nav = screen.getByRole("navigation", { name: en["std.next.label"] });
    expect(within(nav).getByRole("link", { name: en["std.next.summary"] }).getAttribute("href")).toBe("/combined");
  });

  it("shows nothing outside a run, on other pages, or for a result the run does not name", () => {
    const data = shippedData();
    const matrix = finishedSession(data, 9);
    renderTwo(<RunNext />, { path: "/result", matrix });
    expect(screen.queryByRole("navigation")).toBeNull();
    cleanup();
    saveRun(withBegun(newRun(NOW), "matrix", { ...matrix, seed: 10 }, NOW));
    renderTwo(<RunNext />, { path: "/result", matrix });
    expect(screen.queryByRole("navigation")).toBeNull();
    cleanup();
    saveRun(withBegun(newRun(NOW), "matrix", matrix, NOW));
    renderTwo(<RunNext />, { path: "/", matrix });
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("a session in progress is not taken over by the run's start", () => {
    const data = shippedData();
    renderTwo(<RunNext />, { path: "/result", matrix: savedSession(data, 3) });
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
