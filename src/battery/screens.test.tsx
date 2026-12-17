// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Component, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App, AppRoutes } from "../App.tsx";
import { Page } from "../components/layout/Page.tsx";
import { makeFixtureCore, startFixture, type FixtureData, type FixtureSession } from "../core/battery/testing.ts";
import type { BaseSession, TestCore } from "../core/battery/types.ts";
import { en } from "../i18n/messages/en.ts";
import { navigate } from "../router/router.tsx";
import type { SlotInit } from "../screens/AppState.tsx";
import { RETIRED_CASES, renderScreen, savedSession, shippedData } from "../screens/testing.tsx";
import type { AnyTestDefinition, TestScreens } from "./context.ts";
import { MATRIX } from "./matrix.tsx";
import { TESTS, buildRegistry } from "./registry.ts";
import { LOADING_TEXT_DELAY_MS, resetScreens, startScreensForPath } from "./screens.tsx";
import { makeFixture } from "./testing.tsx";

const FIXTURE_DATA: FixtureData = { dataVersion: "fixture-1" };

type Deferred<T> = {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (error: unknown) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Screens for every path of `test`, each a `Page` titled "<id> <last segment>". */
function pageScreens(test: AnyTestDefinition): TestScreens {
  return Object.fromEntries(
    test.paths.map((path) => {
      const title = `${test.core.id} ${path.split("/").at(-1) ?? ""}`;
      return [path, () => <Page title={title}>body</Page>];
    }),
  );
}

/** A fixture test whose screens loader is a spy returning `results` in turn (a held load by default). */
function heldTest(id = "fixture") {
  const core: TestCore<FixtureSession, FixtureData> = makeFixtureCore({ id });
  const base = makeFixture(core);
  const screens = pageScreens(base);
  const loads: Deferred<TestScreens>[] = [];
  const loadScreens = vi.fn(() => {
    const d = deferred<TestScreens>();
    loads.push(d);
    return d.promise;
  });
  const test: AnyTestDefinition = { ...base, loadScreens };
  return { core, test, screens, loads, loadScreens };
}

function slot(core: TestCore<FixtureSession, FixtureData>, session: BaseSession | null = null): SlotInit {
  return { core, data: FIXTURE_DATA, initialSession: session, sessionDiscarded: false };
}

function storageSnapshot(): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i) ?? "";
    out[key] = localStorage.getItem(key);
  }
  return out;
}

/** Renders inside an awaited act, so a screen that suspends retries once its load resolves. */
async function show(ui: ReactNode, options: Parameters<typeof renderScreen>[1]) {
  await act(async () => {
    renderScreen(ui, options);
  });
}

async function go(path: string) {
  await act(async () => {
    navigate(path);
  });
}

beforeEach(() => {
  localStorage.clear();
  resetScreens();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the fallback while a test's screens load", () => {
  it("is an empty live region at once, and shows the loading text only after the delay", async () => {
    vi.useFakeTimers();
    const held = heldTest();
    await show(<AppRoutes />, { path: "/fixture/start", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] });
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("");
    act(() => {
      vi.advanceTimersByTime(LOADING_TEXT_DELAY_MS - 1);
    });
    expect(status.textContent).toBe("");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole("status").textContent).toBe(en["app.loading"]);
  });

  it("never shows the text when the screens arrive before the delay", async () => {
    vi.useFakeTimers();
    const held = heldTest();
    await show(<AppRoutes />, { path: "/fixture/start", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] });
    act(() => {
      vi.advanceTimersByTime(LOADING_TEXT_DELAY_MS / 2);
    });
    await act(async () => {
      held.loads[0]?.resolve(held.screens);
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("fixture start");
    act(() => {
      vi.advanceTimersByTime(LOADING_TEXT_DELAY_MS * 2);
    });
    expect(screen.queryByText(en["app.loading"])).toBeNull();
  });
});

describe("focus once the screens arrive", () => {
  it("moves to the heading after a navigation", async () => {
    const held = heldTest();
    await show(<AppRoutes />, { path: "/", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] });
    await go("/fixture/start");
    await act(async () => {
      held.loads[0]?.resolve(held.screens);
    });
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("fixture start");
    expect(document.activeElement).toBe(heading);
  });

  it("stays where the browser put it on a direct load", async () => {
    const held = heldTest();
    await show(<AppRoutes />, { path: "/fixture/start", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] });
    await act(async () => {
      held.loads[0]?.resolve(held.screens);
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("fixture start");
    expect(document.activeElement).toBe(document.body);
  });
});

describe("a failed load", () => {
  it("shows the screen error, reloads only on request, and leaves storage as it was", async () => {
    const held = heldTest();
    const data = shippedData();
    const matrixSession = savedSession(data);
    const fixture = startFixture(41, "standard", Date.now());
    const before = storageSnapshot();
    const onReload = vi.fn();
    await show(<AppRoutes onReload={onReload} />, {
      path: "/fixture/test",
      data,
      session: matrixSession,
      tests: buildRegistry([MATRIX, held.test]),
      others: [slot(held.core, fixture)],
    });
    await act(async () => {
      held.loads[0]?.reject(new TypeError("Failed to fetch dynamically imported module"));
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["screenError.title"]);
    expect(screen.getByText(en["screenError.body"])).toBeTruthy();
    expect(onReload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: en["loadError.retry"] }));
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(storageSnapshot()).toEqual(before);
  });

  it("is tried once more when the test is entered again after leaving it", async () => {
    const held = heldTest();
    await show(<AppRoutes />, { path: "/fixture/start", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] });
    await act(async () => {
      held.loads[0]?.reject(new TypeError("offline"));
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["screenError.title"]);
    fireEvent.click(screen.getByRole("link", { name: en["screenError.top"] }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["std.hero.title"]);
    await go("/fixture/start");
    expect(held.loadScreens).toHaveBeenCalledTimes(2);
    await act(async () => {
      held.loads[1]?.resolve(held.screens);
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("fixture start");
  });

  it("is tried again on entering the test when it failed while a redirect was showing (boot preload)", async () => {
    const held = heldTest();
    const tests = buildRegistry([MATRIX, held.test]);
    startScreensForPath("/fixture/start", tests);
    await act(async () => {
      held.loads[0]?.reject(new TypeError("offline"));
    });
    await show(<AppRoutes />, { path: "/", tests, others: [slot(held.core)] });
    await go("/fixture/start");
    expect(held.loadScreens).toHaveBeenCalledTimes(2);
    await act(async () => {
      held.loads[1]?.resolve(held.screens);
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("fixture start");
  });

  it("is tried again when the test was left while the load was pending and the load then failed", async () => {
    const held = heldTest();
    await show(<AppRoutes />, { path: "/fixture/start", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] });
    await go("/");
    await act(async () => {
      held.loads[0]?.reject(new TypeError("offline"));
    });
    await go("/fixture/start");
    expect(held.loadScreens).toHaveBeenCalledTimes(2);
    await act(async () => {
      held.loads[1]?.resolve(held.screens);
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("fixture start");
  });

  it("of one test leaves another test's screens working", async () => {
    const alpha = heldTest("alpha");
    const beta = heldTest("beta");
    await show(<AppRoutes />, {
      path: "/alpha/start",
      tests: buildRegistry([MATRIX, alpha.test, beta.test]),
      others: [slot(alpha.core), slot(beta.core)],
    });
    await act(async () => {
      alpha.loads[0]?.reject(new TypeError("offline"));
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["screenError.title"]);
    await go("/beta/start");
    await act(async () => {
      beta.loads[0]?.resolve(beta.screens);
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("beta start");
  });
});

class Outer extends Component<{ readonly children?: ReactNode }, { readonly error: unknown }> {
  override state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  override render() {
    return this.state.error === null ? this.props.children : <p>outer caught {String(this.state.error)}</p>;
  }
}

it("passes any other error a screen throws on past its boundary", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const held = heldTest();
  const broken: TestScreens = {
    ...held.screens,
    "/fixture/start": () => {
      throw new Error("broken screen");
    },
  };
  await show(
    <Outer>
      <AppRoutes />
    </Outer>,
    { path: "/fixture/start", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] },
  );
  await act(async () => {
    held.loads[0]?.resolve(broken);
  });
  expect(screen.getByText("outer caught Error: broken screen")).toBeTruthy();
  expect(screen.queryByText(en["screenError.title"])).toBeNull();
});

it("shows the not-found screen for a listed path the loaded screens lack", async () => {
  const held = heldTest();
  const rest = Object.fromEntries(Object.entries(held.screens).filter(([path]) => path !== "/fixture/start"));
  await show(<AppRoutes />, { path: "/fixture/start", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] });
  await act(async () => {
    held.loads[0]?.resolve(rest);
  });
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["notFound.title"]);
  expect(screen.queryByText(en["screenError.title"])).toBeNull();
});

describe("what loads a test's screens", () => {
  it("a guard redirect to the top calls no loader", async () => {
    const held = heldTest();
    await show(<AppRoutes />, { path: "/fixture/result", tests: buildRegistry([MATRIX, held.test]), others: [slot(held.core)] });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["std.hero.title"]);
    expect(held.loadScreens).not.toHaveBeenCalled();
  });

  it.each([
    ["/", false],
    ["/about", false],
    ["/sources", false],
    ["/privacy", false],
    ["/", true],
    ["/about", true],
    ["/sources", true],
    ["/privacy", true],
  ] as const)("the frame path %s calls no loader (a test in progress: %s)", async (path, inProgress) => {
    const held = heldTest();
    const matrixLoader = vi.spyOn(MATRIX, "loadScreens");
    await show(<AppRoutes />, {
      path,
      tests: buildRegistry([MATRIX, held.test]),
      others: [slot(held.core, inProgress ? startFixture(41, "standard", Date.now()) : null)],
    });
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(held.loadScreens).not.toHaveBeenCalled();
    expect(matrixLoader).not.toHaveBeenCalled();
  });
});

describe("a retired address", () => {
  const spies = () => TESTS.map((test) => [test.core.id, vi.spyOn(test, "loadScreens")] as const);
  const calls = (all: ReturnType<typeof spies>) => Object.fromEntries(all.map(([id, spy]) => [id, spy.mock.calls.length]));
  const none = Object.fromEntries(TESTS.map((test) => [test.core.id, 0]));

  it.each(RETIRED_CASES.map((c) => [c.retired, c] as const))("%s starts no screens at boot", (retired) => {
    const all = spies();
    startScreensForPath(retired, TESTS);
    expect(calls(all)).toEqual(none);
  });

  it.each(RETIRED_CASES.map((c) => [c.retired, c] as const))("%s with no session calls no loader", async (retired) => {
    const all = spies();
    await show(<AppRoutes />, { path: retired });
    expect(window.location.pathname).toBe("/");
    expect(calls(all)).toEqual(none);
  });

  it.each(RETIRED_CASES.map((c) => [c.retired, c] as const))(
    "%s with a finished session loads that test's screens once and no other's",
    async (retired, c) => {
      const all = spies();
      await show(<AppRoutes />, { path: retired, ...c.finished(Date.now()) });
      expect(window.location.pathname).toBe(c.result);
      expect(calls(all)).toEqual({ ...none, [c.id]: 1 });
    },
  );
});

describe("full startup", () => {
  function renderApp(path: string, tests: readonly AnyTestDefinition[]) {
    window.history.replaceState(null, "", path);
    const data = shippedData();
    return render(<App loadData={() => Promise.resolve(data)} tests={tests} />);
  }

  it("with an unfinished session on the top page loads nothing until continue is pressed", async () => {
    const held = heldTest();
    savedSession(shippedData());
    const matrixLoader = vi.spyOn(MATRIX, "loadScreens");
    renderApp("/", buildRegistry([MATRIX, held.test]));
    // The first of the two (the end entry repeats it, #19).
    const [resume] = await screen.findAllByRole("button", { name: new RegExp(`^${en["top.resume.continue"]}`) });
    if (!resume) throw new Error("no continue button");
    expect(matrixLoader).not.toHaveBeenCalled();
    expect(held.loadScreens).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(resume);
    });
    expect(matrixLoader).toHaveBeenCalledTimes(1);
    await act(async () => {
      await matrixLoader.mock.results[0]?.value;
    });
    expect(window.location.pathname).toBe("/test");
    expect(screen.getByRole("heading", { level: 1 }).textContent).not.toBe(en["std.hero.title"]);
    expect(matrixLoader).toHaveBeenCalledTimes(1);
    expect(held.loadScreens).not.toHaveBeenCalled();
  });

  it("renders /sources with no loader called", async () => {
    const held = heldTest();
    const matrixLoader = vi.spyOn(MATRIX, "loadScreens");
    renderApp("/sources", buildRegistry([MATRIX, held.test]));
    expect(await screen.findByRole("heading", { level: 1, name: en["sources.title"] })).toBeTruthy();
    expect(matrixLoader).not.toHaveBeenCalled();
    expect(held.loadScreens).not.toHaveBeenCalled();
  });
});
