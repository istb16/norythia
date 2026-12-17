// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RunNext } from "../App.tsx";
import { RUN_KEY, newRun, readRun, saveRun, withBegun } from "../core/battery/run.ts";
import { FIXTURE_CORE, finishedFixture, startFixture } from "../core/battery/testing.ts";
import type { Session } from "../core/session/engine.ts";
import { SESSION_KEY, saveSession } from "../core/session/storage.ts";
import { en } from "../i18n/messages/en.ts";
import { useAppState, useRun, useTestState } from "../screens/AppState.tsx";
import { BatteryScreen } from "../screens/BatteryScreen.tsx";
import { finishedSession, preloadScreens, renderScreen, savedSession, shippedData } from "../screens/testing.tsx";
import { FIXTURE_NAME, TWO_TESTS } from "./testing.tsx";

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
    path: options.path ?? "/battery",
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
      <button type="button" onClick={() => startRun("combined")}>
        Start combined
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
  it("records each test begun during the run, and finishes the run once every test is finished in it", () => {
    renderTwo(<Probe />);
    click("Start run");
    expect(readRun()).toMatchObject({ startedAt: NOW, finishedAt: null, tests: {} });

    click("Begin fixture");
    expect(readRun()?.tests.fixture).toEqual({ seed: 41, dataVersion: "fixture-1" });
    click("Finish fixture");
    expect(readRun()?.finishedAt).toBeNull();

    vi.setSystemTime(NOW + 60_000);
    click("Begin matrix");
    expect(readRun()?.tests.matrix?.seed).toBe(7);
    click("Finish matrix");
    expect(readRun()).toMatchObject({ updatedAt: NOW + 60_000, finishedAt: NOW + 60_000 });
  });

  it("a combined run records only its own tasks, and finishes once they are finished (#18)", () => {
    renderTwo(<Probe />);
    click("Start combined");
    click("Begin fixture");
    expect(readRun()).toMatchObject({ plan: "combined", tests: {} });
    click("Finish fixture");
    click("Begin matrix");
    expect(readRun()?.tests.matrix?.seed).toBe(7);
    click("Finish matrix");
    expect(readRun()?.finishedAt).toBe(NOW);
  });

  it("in a display language a test is not shown in, leaves it out of the rows and finishes the run without it (#18)", () => {
    const englishFixture = TWO_TESTS.map((test) => (test.core.id === FIXTURE_CORE.id ? { ...test, locales: ["en"] as const } : test));
    renderScreen(
      <>
        <Probe />
        <BatteryScreen />
      </>,
      {
        path: "/battery",
        session: null,
        tests: englishFixture,
        others: [{ core: FIXTURE_CORE, data: FIXTURE_DATA, initialSession: null }],
        locale: "ja",
      },
    );
    click("Start run");
    expect(document.querySelector(`[data-run-row="${FIXTURE_CORE.id}"]`)).toBeNull();
    expect(document.querySelector('[data-run-row="matrix"]')).not.toBeNull();
    click("Begin matrix");
    click("Finish matrix");
    expect(readRun()?.finishedAt).toBe(NOW);
  });

  it("does not record anything without a run", () => {
    renderTwo(<Probe />);
    click("Begin fixture");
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

describe("the run screen", () => {
  it("before a run: what it is, the note that the values are not compared, and the begin button", () => {
    renderTwo(<BatteryScreen />);
    expect(screen.getByRole("heading", { level: 1, name: en["run.title"] })).toBeTruthy();
    expect(screen.getByText(en["run.notComparable"])).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: en["run.start"] }));
    expect(readRun()).not.toBeNull();
    // The first test in registry order is next: both matrix forms are offered.
    const row = document.querySelector<HTMLElement>('[data-run-row="matrix"]');
    expect(row?.getAttribute("aria-current")).toBe("step");
    expect(within(row as HTMLElement).getByRole("link", { name: en["top.start"] }).getAttribute("href")).toBe("/start");
    expect(within(row as HTMLElement).getByRole("link", { name: en["top.startShort"] }).getAttribute("href")).toBe("/start/short");
    expect(document.querySelector('[data-run-row="fixture"]')?.getAttribute("data-run-step")).toBe("todo");
  });

  it("offers no start while a test is in progress", () => {
    const data = shippedData();
    renderTwo(<BatteryScreen />, { matrix: savedSession(data, 3) });
    expect(screen.queryByRole("button", { name: en["run.start"] })).toBeNull();
    expect(screen.getByText(en["run.top.busy"])).toBeTruthy();
  });

  it("a test finished in the run shows its values with the named estimate, and the next test's start", async () => {
    const data = shippedData();
    const matrix = finishedSession(data, 9);
    saveRun(withBegun(newRun(NOW), "matrix", matrix, NOW));
    // The summary loads on demand (with the test's screens): let the suspended render finish.
    await act(async () => {
      renderTwo(<BatteryScreen />, { matrix });
    });
    const row = document.querySelector<HTMLElement>('[data-run-row="matrix"]') as HTMLElement;
    expect(row.getAttribute("data-run-step")).toBe("finished");
    await waitFor(() => expect(row.querySelector("[data-run-summary]")).not.toBeNull());
    expect(within(row).getByText(en["result.scoreLabel"])).toBeTruthy();
    expect(within(row).getByText(/^Estimated IQ \(reference only, (US|Japanese) adults\)$/)).toBeTruthy();
    expect(within(row).getByRole("link", { name: en["run.summary.toResult"] }).getAttribute("href")).toBe("/result");
    const next = document.querySelector<HTMLElement>('[data-run-row="fixture"]') as HTMLElement;
    expect(next.getAttribute("aria-current")).toBe("step");
    expect(within(next).getByRole("link", { name: en["run.step.start"] }).getAttribute("href")).toBe("/fixture/start");
  });

  it("a finished session the run does not name counts as not taken", () => {
    const data = shippedData();
    const matrix = finishedSession(data, 9);
    saveRun(withBegun(newRun(NOW), "matrix", { ...matrix, seed: 10 }, NOW));
    renderTwo(<BatteryScreen />, { matrix });
    expect(document.querySelector('[data-run-row="matrix"]')?.getAttribute("data-run-step")).toBe("todo");
  });

  it("once every test is finished in the run: the summary heading and the done status", () => {
    const data = shippedData();
    const matrix = finishedSession(data, 9);
    const fixture = finishedFixture(41, "standard", NOW);
    saveRun({ ...withBegun(withBegun(newRun(NOW), "matrix", matrix, NOW), "fixture", fixture, NOW), finishedAt: NOW });
    renderTwo(<BatteryScreen />, { matrix, fixture });
    expect(screen.getByRole("heading", { level: 1, name: en["run.summary.title"] })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe(en["run.done"].replace("{count}", "2"));
    // The fixture has no summary: only its result link.
    const row = document.querySelector<HTMLElement>('[data-run-row="fixture"]') as HTMLElement;
    expect(within(row).getByRole("link", { name: en["run.summary.toResult"] }).getAttribute("href")).toBe("/fixture/result");
  });
});

describe("the way back to the run from a result page", () => {
  it("names the next test on the result page of a test finished in the run", () => {
    const data = shippedData();
    const matrix = finishedSession(data, 9);
    saveRun(withBegun(newRun(NOW), "matrix", matrix, NOW));
    renderTwo(<RunNext />, { path: "/result", matrix });
    const nav = screen.getByRole("navigation", { name: en["run.next.label"] });
    expect(nav.textContent).toContain(en["run.next.body"].replace("{name}", FIXTURE_NAME));
    expect(within(nav).getByRole("link", { name: en["run.next.link"] }).getAttribute("href")).toBe("/battery");
  });

  it("leads to the summary once every test is finished", () => {
    const data = shippedData();
    const matrix = finishedSession(data, 9);
    const fixture = finishedFixture(41, "standard", NOW);
    saveRun(withBegun(withBegun(newRun(NOW), "matrix", matrix, NOW), "fixture", fixture, NOW));
    renderTwo(<RunNext />, { path: "/fixture/result", matrix, fixture });
    expect(screen.getByRole("link", { name: en["run.next.summary"] })).toBeTruthy();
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
});
