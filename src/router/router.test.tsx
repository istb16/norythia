// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App, AppRoutes } from "../App.tsx";
import { answer, extendSession, isFinished } from "../core/session/engine.ts";
import { finishedSession, renderScreen, savedSession, shippedData, sspanFetch, preloadScreens } from "../screens/testing.tsx";
import { guardRedirect } from "./guards.ts";
import { Link, RouterProvider, navigate, useRoute } from "./router.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

beforeEach(() => {
  localStorage.clear();
  // The shipped registry loads the symmetry span files through fetch.
  vi.stubGlobal("fetch", sspanFetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("router", () => {
  it("guards", () => {
    renderScreen(<AppRoutes />, { path: "/test" });
    expect(window.location.pathname).toBe("/start");
    expect(screen.getByRole("heading", { level: 1, name: "Before you begin" })).toBeTruthy();
    cleanup();

    renderScreen(<AppRoutes />, { path: "/result" });
    expect(window.location.pathname).toBe("/");
    expect(screen.getByRole("heading", { level: 1, name: "NORYTHIA" })).toBeTruthy();
    cleanup();

    renderScreen(<AppRoutes />, { path: "/sources" });
    expect(window.location.pathname).toBe("/sources");
    expect(screen.getByRole("heading", { level: 1, name: "Sources and method" })).toBeTruthy();
  });

  it("guard rules", () => {
    const data = shippedData();
    const running = savedSession(data);
    const done = finishedSession(data);
    expect(guardRedirect("/practice", null)).toBe("/start");
    expect(guardRedirect("/practice", running)).toBeNull();
    expect(guardRedirect("/test", running)).toBeNull();
    expect(guardRedirect("/test", done)).toBe("/complete");
    for (const path of ["/complete", "/result", "/result/details"]) {
      expect(guardRedirect(path, null)).toBe("/");
      expect(guardRedirect(path, running)).toBe("/");
      expect(guardRedirect(path, done)).toBeNull();
    }
    for (const path of ["/", "/about", "/sources", "/start", "/start/short", "/privacy", "/nope"]) {
      expect(guardRedirect(path, null)).toBeNull();
      expect(guardRedirect(path, running)).toBeNull();
    }
  });

  it("guard rules for a continued short form", () => {
    const data = shippedData();
    const short = finishedSession(data, 3, "short");
    const extended = extendSession(short, data, Date.now());
    let extendedDone = extended;
    while (!isFinished(extendedDone)) extendedDone = answer(extendedDone, data, 0, 1000);
    const shortRunning = savedSession(data, 3, "short");

    for (const path of ["/complete", "/result", "/result/details"]) {
      // Continued in progress (in this tab or another): on to the test.
      expect(guardRedirect(path, extended), path).toBe("/test");
      // Not continued: the top, as before.
      expect(guardRedirect(path, shortRunning), path).toBe("/");
      expect(guardRedirect(path, short), path).toBeNull();
      expect(guardRedirect(path, extendedDone), path).toBeNull();
    }
    expect(guardRedirect("/test", extended)).toBeNull();
    expect(guardRedirect("/practice", extended)).toBeNull();
    expect(guardRedirect("/test", extendedDone)).toBe("/complete");
    expect(guardRedirect("/test", short)).toBe("/complete");
  });

  it("/start/short shows the start screen for the short form", () => {
    renderScreen(<AppRoutes />, { path: "/start/short" });
    expect(window.location.pathname).toBe("/start/short");
    expect(screen.getByText("You are about to begin the Short form (24 items).")).toBeTruthy();
  });

  it("unknown paths render NotFound", () => {
    renderScreen(<AppRoutes />, { path: "/does-not-exist" });
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
  });

  it("Link navigates in place, sets the title and focuses the heading", () => {
    renderScreen(
      <>
        <Link to="/about">go</Link>
        <AppRoutes />
      </>,
    );
    const initial = screen.getByRole("heading", { level: 1 });
    expect(document.activeElement).not.toBe(initial);

    fireEvent.click(screen.getByRole("link", { name: "go" }));
    expect(window.location.pathname).toBe("/about");
    const heading = screen.getByRole("heading", { level: 1, name: "About the measurement" });
    expect(document.activeElement).toBe(heading);
    expect(document.title).toBe("About the measurement | NORYTHIA");
  });

  it("follows back and forward", () => {
    function Path() {
      return <p data-testid="path">{useRoute().path}</p>;
    }
    window.history.replaceState(null, "", "/");
    render(
      <RouterProvider>
        <Path />
      </RouterProvider>,
    );
    act(() => navigate("/privacy"));
    expect(screen.getByTestId("path").textContent).toBe("/privacy");
    act(() => {
      window.history.replaceState(null, "", "/about");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(screen.getByTestId("path").textContent).toBe("/about");
  });

  it("App loads data, then renders the route", async () => {
    const data = shippedData();
    window.history.replaceState(null, "", "/sources");
    render(<App loadData={() => Promise.resolve(data)} />);
    expect(await screen.findByRole("heading", { level: 1, name: /Sources and method|参照資料と測定方法/ })).toBeTruthy();
  });

  it("App shows the error screen when loading fails", async () => {
    window.history.replaceState(null, "", "/");
    render(<App loadData={() => Promise.reject(new Error("offline"))} />);
    expect(
      await screen.findByRole("heading", { level: 1, name: /could not be loaded|データを読み込めませんでした/ }),
    ).toBeTruthy();
  });
});
