// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App, AppRoutes } from "./App.tsx";
import { Frame } from "./Frame.tsx";
import { TESTS } from "./battery/registry.ts";
import { sessionKey } from "./core/battery/keys.ts";
import { saveStoredSession } from "./core/battery/store.ts";
import { extendSession } from "./core/session/engine.ts";
import { SESSION_KEY } from "./core/session/storage.ts";
import { digitAt, practiceDigits } from "./core/symbol-coding/content.ts";
import { SCODE_ID, SYMBOL_CODING_CORE } from "./core/symbol-coding/definition.ts";
import { startScodeSession } from "./core/symbol-coding/engine.ts";
import { RESULT_DAYS } from "./config.ts";
import { format } from "./i18n/index.ts";
import { en } from "./i18n/messages/en.ts";
import { navigate } from "./router/router.tsx";
import {
  SITTING_CASES,
  finishedSession,
  preloadScreens,
  renderScreen,
  savedSession,
  scodeShippedData,
  scodeSlot,
  shippedData,
  sspanFetch,
  storedSession,
  type SessionOptions,
} from "./screens/testing.tsx";

// Test screens load on demand (#74); load them once so routes render at once.
beforeAll(() => preloadScreens());

const NOW = Date.UTC(2026, 11, 12, 12);

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function renderFrame(path: string, sessions: SessionOptions = {}) {
  return renderScreen(
    <Frame>
      <AppRoutes />
    </Frame>,
    { path, ...sessions },
  );
}

const header = () => within(screen.getByRole("banner"));
const footer = () => within(screen.getByRole("contentinfo"));
const deleteButton = () => footer().queryByRole("button", { name: en["common.deleteData"] });
const dialog = () => document.querySelector("dialog");
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

/** The frame's own status line: a direct child of the shell, outside the header and `<main>`. */
function frameStatus(): HTMLElement | null {
  const shell = document.getElementById("main")?.parentElement;
  return shell ? ([...shell.children].find((el) => el.matches('p[role="status"]')) as HTMLElement | undefined) ?? null : null;
}

function expectReduced(where: string) {
  expect(header().queryByRole("link", { name: en["header.home"] }), where).toBeNull();
  expect(header().queryByRole("group", { name: en["header.locale.label"] }), where).toBeNull();
  expect(header().getByText(en["app.name"]), where).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: en["footer.label"] }), where).toBeNull();
  expect(footer().getByText(en["disclaimer.main"]), where).toBeTruthy();
}

function expectFull(where: string) {
  expect(header().getByRole("link", { name: en["header.home"] }), where).toBeTruthy();
  expect(header().getByRole("group", { name: en["header.locale.label"] }), where).toBeTruthy();
  expect(screen.getByRole("navigation", { name: en["footer.label"] }), where).toBeTruthy();
}

/** Records whether a footer delete button is ever added to the document while `run` renders. */
function everShowsDelete(run: () => void): boolean {
  const observer = new MutationObserver(() => {});
  observer.observe(document.body, { childList: true, subtree: true });
  run();
  const records = observer.takeRecords();
  observer.disconnect();
  const isDelete = (el: Element) => el.matches("footer button") && el.textContent === en["common.deleteData"];
  return records.some((record) =>
    [...record.addedNodes].some(
      (node) => node instanceof Element && (isDelete(node) || [...node.querySelectorAll("button")].some(isDelete)),
    ),
  );
}

function sittingKeys(): string[] {
  return Object.keys(localStorage).filter((key) => /^norythia\.(session|history)\./.test(key));
}

function openDialog() {
  const button = deleteButton();
  if (!button) throw new Error("no delete button");
  act(() => {
    button.focus();
    fireEvent.click(button);
  });
  expect(dialog()?.open).toBe(true);
}

function inDialog(name: string): HTMLElement {
  const element = dialog();
  if (!element) throw new Error("no dialog");
  return within(element).getByRole("button", { name });
}

describe("the frame during a sitting", () => {
  describe.each(SITTING_CASES.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    it.each(["practice", "test"] as const)("on %s with a sitting under way: the reduced frame and the delete button", (role) => {
      renderFrame(c[role], c.running(NOW));
      const path = window.location.pathname;
      expect([c.practice, c.test]).toContain(path);
      expectReduced(path);
      expect(deleteButton(), path).not.toBeNull();
      // Mounted empty, so a deletion is announced.
      expect(frameStatus()?.textContent, path).toBe("");
      expect(dialog()?.open, path).toBe(false);
    });

    it.each(["practice", "test"] as const)("on %s with no session: the full frame, never a delete button", (role) => {
      const shown = everShowsDelete(() => {
        renderFrame(c[role]);
      });
      expect(window.location.pathname).not.toBe(c[role]);
      expect(shown).toBe(false);
      expectFull(window.location.pathname);
    });

    it("on the test path with a finished sitting: the result in the full frame, with the delete button under it and never in the footer", () => {
      const sessions = c.finished(NOW);
      const shown = everShowsDelete(() => {
        renderFrame(c.test, sessions);
      });
      expect(window.location.pathname).toBe(c.result);
      expect(shown).toBe(false);
      expectFull(c.result);
      const kept = document.querySelector("[data-result-kept]") as HTMLElement;
      expect(kept.textContent).toContain(format(en["result.kept.body"], { resultDays: RESULT_DAYS }));
      expect(within(kept).getByRole("button", { name: en["common.deleteData"] })).toBeTruthy();
    });
  });

  it("matrix: a short form continued on /test is a sitting", () => {
    const data = shippedData();
    const short = finishedSession(data, 3, "short");
    const extended = extendSession(short, data, Date.now());
    renderFrame("/test", { session: extended });
    expect(window.location.pathname).toBe("/test");
    expectReduced("/test");
    expect(deleteButton()).not.toBeNull();
  });

  it.each([
    ["/", () => ({})],
    ["/start", () => ({})],
    ["/about", () => ({})],
  ] as const)("%s keeps the full frame with no dialog and no frame status line", (path, sessions) => {
    renderFrame(path, sessions());
    expect(window.location.pathname).toBe(path);
    expectFull(path);
    expect(deleteButton()).toBeNull();
    expect(dialog()).toBeNull();
    expect(frameStatus()).toBeNull();
  });
});

describe("the frame while data loads or fails", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", sspanFetch);
  });

  it.each(SITTING_CASES.flatMap((c) => [c.practice, c.test]))("%s while loading: the reduced header, no delete button", (path) => {
    window.history.replaceState(null, "", path);
    render(<App loadData={() => new Promise(() => {})} tests={TESTS} initialLocale="en" />);
    expect(screen.getByRole("status").textContent).toBe(en["app.loading"]);
    expectReduced(path);
    expect(deleteButton()).toBeNull();
    expect(dialog()).toBeNull();
  });

  it("/ while loading keeps the full header", () => {
    window.history.replaceState(null, "", "/");
    render(<App loadData={() => new Promise(() => {})} tests={TESTS} initialLocale="en" />);
    expectFull("/");
  });

  it("/test whose data fails: the load-error screen in the full frame", async () => {
    vi.useRealTimers();
    window.history.replaceState(null, "", "/test");
    render(<App loadData={() => Promise.reject(new Error("offline"))} tests={TESTS} initialLocale="en" />);
    await screen.findByRole("heading", { level: 1, name: en["loadError.title"] });
    expectFull("/test");
    expect(deleteButton()).toBeNull();
  });
});

describe("deleting during a sitting", () => {
  describe.each(SITTING_CASES.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    it("confirm: one navigation to the top page, storage left empty, and the deleted line until the path leaves /", () => {
      renderFrame(c.test, c.running(NOW));
      expect(window.location.pathname).toBe(c.test);
      expect(sittingKeys()).not.toEqual([]);
      openDialog();
      // The live region exists, empty, before the confirm.
      expect(frameStatus()?.textContent).toBe("");

      const push = vi.spyOn(window.history, "pushState");
      const replace = vi.spyOn(window.history, "replaceState");
      act(() => fireEvent.click(inDialog(en["common.deleteConfirm.confirm"])));
      expect(push).not.toHaveBeenCalled();
      expect(replace.mock.calls.map((call) => call[2])).toEqual(["/"]);
      expect(window.location.pathname).toBe("/");
      expect(screen.getByRole("heading", { level: 1, name: en["std.hero.title"] })).toBeTruthy();
      expect(frameStatus()?.textContent).toBe(en["common.deleted"]);
      expect(dialog()).toBeNull();
      expectFull("/");

      // Later ticks, saves, expiry and an unload write nothing.
      advance(10 * 60_000);
      act(() => void window.dispatchEvent(new Event("pagehide")));
      expect(sittingKeys()).toEqual([]);
      expect(frameStatus()?.textContent).toBe(en["common.deleted"]);

      act(() => navigate("/about"));
      expect(frameStatus()).toBeNull();
      act(() => navigate("/"));
      expect(frameStatus()).toBeNull();
    });

    it("cancel: the sitting goes on and focus returns to the footer button", () => {
      renderFrame(c.test, c.running(NOW));
      const before = sittingKeys();
      openDialog();
      act(() => fireEvent.click(inDialog(en["common.cancel"])));
      expect(dialog()?.open).toBe(false);
      expect(window.location.pathname).toBe(c.test);
      expect(sittingKeys()).toEqual(before);
      expect(document.activeElement).toBe(deleteButton());
      expect(frameStatus()?.textContent).toBe("");
    });
  });
});

describe("keys while the dialog is open", () => {
  it.each(["/practice", "/test"])("matrix %s: digits and Enter neither choose nor answer", (path) => {
    renderFrame(path, { session: savedSession(shippedData()) });
    openDialog();
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    const radios = document.querySelectorAll<HTMLInputElement>('main input[type="radio"]');
    expect(radios.length).toBeGreaterThan(0);
    expect([...radios].some((radio) => radio.checked)).toBe(false);
    expect(storedSession()?.responses).toEqual([]);
    expect(window.location.pathname).toBe(path);
  });

  it("symbol coding test: a digit records no response, and records one once the dialog is cancelled", () => {
    const c = SITTING_CASES.find((s) => s.id === SCODE_ID);
    if (!c) throw new Error("no symbol coding case");
    const responses = () =>
      (JSON.parse(localStorage.getItem(sessionKey(SCODE_ID)) ?? "null") as { block: { responses: unknown[] } }).block.responses;
    renderFrame(c.test, c.running(NOW));
    advance(1000);
    openDialog();
    const key = String(digitAt(4242, 0));
    act(() => void fireEvent.keyDown(window, { key }));
    expect(responses()).toEqual([]);

    // The same key counts once the dialog is closed, so the empty list above is the dialog's doing.
    act(() => fireEvent.click(inDialog(en["common.cancel"])));
    act(() => void fireEvent.keyDown(window, { key }));
    expect(responses()).toHaveLength(1);
  });

  it("symbol coding practice: a digit moves nothing on, and moves on once the dialog is cancelled", () => {
    const data = scodeShippedData();
    const session = startScodeSession(data.manifest.dataVersion, 4242, NOW);
    saveStoredSession(SYMBOL_CODING_CORE, session, NOW);
    renderFrame("/symbol-coding/practice", { others: [scodeSlot(data, session)] });
    const progress = document.querySelector("[data-practice-progress]")?.textContent;
    const asked = String(practiceDigits(4242)[0]);
    openDialog();
    act(() => void fireEvent.keyDown(window, { key: asked }));
    expect(document.querySelector("[data-feedback]")).toBeNull();
    expect(document.querySelector("[data-practice-progress]")?.textContent).toBe(progress);

    // The digit the screen asks for, once the dialog is closed, is answered right and moves on.
    act(() => fireEvent.click(inDialog(en["common.cancel"])));
    act(() => void fireEvent.keyDown(window, { key: asked }));
    expect(document.querySelector("[data-feedback]")?.getAttribute("data-feedback")).toBe("correct");
    expect(document.querySelector("[data-practice-progress]")?.textContent).not.toBe(progress);
  });

  it("matrix: the keys work again once the dialog is cancelled", () => {
    renderFrame("/test", { session: savedSession(shippedData()) });
    openDialog();
    act(() => fireEvent.click(inDialog(en["common.cancel"])));
    fireEvent.keyDown(document.body, { key: "1" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(storedSession()?.responses).toHaveLength(1);
    expect(localStorage.getItem(SESSION_KEY)).not.toBeNull();
  });
});
