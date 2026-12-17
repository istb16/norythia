// @vitest-environment jsdom
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AnyTestDefinition, TestScreens } from "./battery/context.ts";
import { MATRIX } from "./battery/matrix.tsx";
import { buildRegistry } from "./battery/registry.ts";
import { resetScreens } from "./battery/screens.tsx";
import { makeFixture } from "./battery/testing.tsx";
import { boot, type BootHandle } from "./boot.tsx";
import { FIXTURE_CORE } from "./core/battery/testing.ts";
import type { LoadedData } from "./core/data/load.ts";
import { PREFS_KEY } from "./core/session/storage.ts";
import { BOOT_STRINGS } from "./i18n/boot.ts";
import { catalogOf, resetCatalogs, type Catalog, type Locale } from "./i18n/catalogs.ts";
import { en } from "./i18n/messages/en.ts";
import { ja } from "./i18n/messages/ja.ts";
import { primeCatalogs } from "./i18n/testing.ts";
import { shippedData } from "./screens/testing.tsx";

/** A key under the prefix that no test owns: the startup purge removes it. */
const STRAY_KEY = "norythia.stray";

type Held<T> = { readonly promise: Promise<T>; readonly resolve: () => void; readonly reject: () => void };

function held<T>(value: () => T): Held<T> {
  let resolve = () => undefined as void;
  let reject = () => undefined as void;
  const promise = new Promise<T>((res, rej) => {
    resolve = () => res(value());
    reject = () => rej(new TypeError("offline"));
  });
  return { promise, resolve, reject };
}

function heldCatalogs() {
  const loads: { readonly locale: Locale; readonly load: Held<Catalog> }[] = [];
  const loader = vi.fn((locale: Locale) => {
    const load = held<Catalog>(() => (locale === "ja" ? ja : en));
    loads.push({ locale, load });
    return load.promise;
  });
  return { loader, loads };
}

function heldData() {
  const load = held<LoadedData>(shippedData);
  return { load, loadData: vi.fn(() => load.promise) };
}

function storageSnapshot(): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i) ?? "";
    out[key] = localStorage.getItem(key);
  }
  return out;
}

const MATRIX_ONLY: readonly AnyTestDefinition[] = buildRegistry([MATRIX]);

let root: HTMLElement;
let handle: BootHandle | null = null;

beforeEach(() => {
  localStorage.clear();
  resetCatalogs();
  resetScreens();
  window.history.replaceState(null, "", "/");
  root = document.createElement("div");
  document.body.append(root);
});
afterEach(() => {
  act(() => handle?.unmount());
  handle = null;
  root.remove();
  cleanup();
  primeCatalogs();
});

describe("boot", () => {
  it("purges stale keys before anything loads", () => {
    localStorage.setItem(STRAY_KEY, "x");
    const seen: (string | null)[] = [];
    const { loader } = heldCatalogs();
    const loadData = vi.fn(() => {
      seen.push(localStorage.getItem(STRAY_KEY));
      return new Promise<LoadedData>(() => undefined);
    });
    loader.mockImplementation(() => {
      seen.push(localStorage.getItem(STRAY_KEY));
      return new Promise<Catalog>(() => undefined);
    });
    handle = boot(root, { catalogLoader: loader, loadData, tests: MATRIX_ONLY });
    expect(seen).toEqual([null, null]);
  });

  it("starts the catalog and the data together, before the first render", () => {
    const { loader } = heldCatalogs();
    const { loadData } = heldData();
    handle = boot(root, { catalogLoader: loader, loadData, tests: MATRIX_ONLY });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(loadData).toHaveBeenCalledTimes(1);
    expect(root.innerHTML).toBe("");
  });

  it("loads only the saved language's catalog, and the saved one again on the next boot", async () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
    const first = heldCatalogs();
    const data = heldData();
    handle = boot(root, { catalogLoader: first.loader, loadData: data.loadData, tests: MATRIX_ONLY });
    expect(document.documentElement.lang).toBe("en");
    expect(first.loader.mock.calls).toEqual([["en"]]);
    await act(async () => {
      first.loads[0]?.load.resolve();
      data.load.resolve();
    });
    expect(screen.getByRole("heading", { level: 1, name: en["std.hero.title"] })).toBeTruthy();
    expect(catalogOf("ja")).toBeUndefined();

    // Switch, then boot again: the saved language decides.
    await act(async () => {
      screen.getByRole("button", { name: "日本語" }).click();
    });
    expect(first.loader.mock.calls).toEqual([["en"], ["ja"]]);
    await act(async () => {
      first.loads[1]?.load.resolve();
    });
    expect(JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null")).toEqual({ locale: "ja" });
    act(() => handle?.unmount());
    resetCatalogs();

    const second = heldCatalogs();
    handle = boot(root, { catalogLoader: second.loader, loadData: () => Promise.resolve(shippedData()), tests: MATRIX_ONLY });
    expect(document.documentElement.lang).toBe("ja");
    expect(second.loader.mock.calls).toEqual([["ja"]]);
  });

  it.each([
    ["the detected language", null, "en"],
    ["the saved language", "ja", "ja"],
  ] as const)("a failed catalog shows the boot error in %s and leaves storage as it was", async (_case, saved, locale) => {
    if (saved) localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: saved }));
    const { loader, loads } = heldCatalogs();
    const { load, loadData } = heldData();
    const onReload = vi.fn();
    handle = boot(root, { catalogLoader: loader, loadData, tests: MATRIX_ONLY, onReload });
    const before = storageSnapshot();
    await act(async () => {
      load.resolve();
      loads[0]?.load.reject();
    });
    const text = BOOT_STRINGS[locale];
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(text.title);
    expect(screen.getByText(text.body)).toBeTruthy();
    act(() => {
      screen.getByRole("button", { name: text.reload }).click();
    });
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(storageSnapshot()).toEqual(before);
  });

  it("a data failure while the catalog is pending shows the load error once the catalog is in", async () => {
    const { loader, loads } = heldCatalogs();
    const { load, loadData } = heldData();
    handle = boot(root, { catalogLoader: loader, loadData, tests: MATRIX_ONLY });
    await act(async () => {
      load.reject();
    });
    expect(root.innerHTML).toBe("");
    await act(async () => {
      loads[0]?.load.resolve();
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(en["loadError.title"]);
  });

  it("a data failure and a catalog failure show the boot error", async () => {
    const { loader, loads } = heldCatalogs();
    const { load, loadData } = heldData();
    handle = boot(root, { catalogLoader: loader, loadData, tests: MATRIX_ONLY });
    await act(async () => {
      load.reject();
      loads[0]?.load.reject();
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(BOOT_STRINGS.en.title);
  });

  describe("a test's screens at boot", () => {
    function fixtureTests() {
      const fixture = makeFixture(FIXTURE_CORE);
      const loadScreens = vi.fn(() => new Promise<TestScreens>(() => undefined));
      return { tests: buildRegistry([MATRIX, { ...fixture, loadScreens }]), loadScreens };
    }

    it("start loading on a direct load of a test's path, before the data and the guard", () => {
      window.history.replaceState(null, "", "/fixture/result/");
      const { tests, loadScreens } = fixtureTests();
      const matrixLoader = vi.spyOn(MATRIX, "loadScreens");
      const { loader } = heldCatalogs();
      const { loadData } = heldData();
      handle = boot(root, { catalogLoader: loader, loadData, tests });
      expect(loadScreens).toHaveBeenCalledTimes(1);
      expect(matrixLoader).not.toHaveBeenCalled();
      matrixLoader.mockRestore();
    });

    it("a preload that fails before the screen renders shows the screen error, (an unhandled rejection fails the run)", async () => {
      window.history.replaceState(null, "", "/fixture/start");
      const fixture = makeFixture(FIXTURE_CORE);
      const loadScreens = vi.fn(() => Promise.reject(new TypeError("stale chunk")));
      const tests = buildRegistry([MATRIX, { ...fixture, loadScreens }]);
      const { loader, loads } = heldCatalogs();
      const data = heldData();
      handle = boot(root, { catalogLoader: loader, loadData: data.loadData, tests });
      await act(async () => {
        await Promise.resolve();
      });
      await act(async () => {
        loads[0]?.load.resolve();
        data.load.resolve();
      });
      expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(en["screenError.title"]);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    it("a guard redirect while the preload is pending or failed shows no error screen", async () => {
      window.history.replaceState(null, "", "/fixture/result");
      const fixture = makeFixture(FIXTURE_CORE);
      const loadScreens = vi.fn(() => Promise.reject(new TypeError("offline")));
      const tests = buildRegistry([MATRIX, { ...fixture, loadScreens }]);
      const { loader, loads } = heldCatalogs();
      const data = heldData();
      handle = boot(root, { catalogLoader: loader, loadData: data.loadData, tests });
      await act(async () => {
        loads[0]?.load.resolve();
        data.load.resolve();
      });
      expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(en["std.hero.title"]);
      expect(screen.queryByText(en["screenError.title"])).toBeNull();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    it.each(["/", "/about", "/sources", "/privacy", "/no-such-page"])("start nothing on a direct load of %s", (path) => {
      window.history.replaceState(null, "", path);
      const { tests, loadScreens } = fixtureTests();
      const matrixLoader = vi.spyOn(MATRIX, "loadScreens");
      const { loader } = heldCatalogs();
      const { loadData } = heldData();
      handle = boot(root, { catalogLoader: loader, loadData, tests });
      expect(loadScreens).not.toHaveBeenCalled();
      expect(matrixLoader).not.toHaveBeenCalled();
      matrixLoader.mockRestore();
    });
  });
});
