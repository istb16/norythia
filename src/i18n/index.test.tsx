// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App.tsx";
import type { AnyTestDefinition, TestScreens } from "../battery/context.ts";
import { MATRIX } from "../battery/matrix.tsx";
import { buildRegistry } from "../battery/registry.ts";
import { resetScreens } from "../battery/screens.tsx";
import { makeFixture } from "../battery/testing.tsx";
import { Header } from "../components/layout/Header.tsx";
import { FIXTURE_CORE } from "../core/battery/testing.ts";
import { RouterProvider } from "../router/router.tsx";
import { preloadScreens, renderScreen, savedSession, shippedData } from "../screens/testing.tsx";
import { catalogOf, loadCatalog, registerCatalog, resetCatalogs, type Catalog, type Locale } from "./catalogs.ts";
import { detectLocale, format, I18nProvider, initialLocale, PREFS_KEY, useLocale, useT } from "./index.ts";
import { en } from "./messages/en.ts";
import { ja } from "./messages/ja.ts";
import { primeCatalogs } from "./testing.ts";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  primeCatalogs();
});

type Deferred = { readonly promise: Promise<Catalog>; readonly resolve: () => void; readonly reject: () => void };

/** A catalog loader whose loads are held until resolved or rejected by hand. */
function heldLoader() {
  const loads: { locale: Locale; deferred: Deferred }[] = [];
  const loader = vi.fn((locale: Locale) => {
    let resolve = () => undefined as void;
    let reject = () => undefined as void;
    const promise = new Promise<Catalog>((res, rej) => {
      resolve = () => res(locale === "ja" ? ja : en);
      reject = () => rej(new TypeError("offline"));
    });
    loads.push({ locale, deferred: { promise, resolve, reject } });
    return promise;
  });
  return { loader, loads };
}

/** The header's button for `locale` (its label is the language's own name). */
const button = (locale: Locale) => screen.getByRole("button", { name: locale === "ja" ? "日本語" : "English" });

function storedPref(): unknown {
  return JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null");
}

describe("detectLocale", () => {
  it("detectLocale", () => {
    expect(detectLocale(["ja-JP"], null)).toBe("ja");
    expect(detectLocale(["fr", "ja"], null)).toBe("en");
    expect(detectLocale([], null)).toBe("en");
    expect(detectLocale(["ja"], "en")).toBe("en");
  });
});

function Probe() {
  const t = useT();
  const [locale, setLocale] = useLocale();
  return (
    <div>
      <p>{t("disclaimer.main")}</p>
      <button type="button" onClick={() => setLocale(locale === "ja" ? "en" : "ja")}>
        toggle
      </button>
    </div>
  );
}

describe("format and lang", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("format", () => {
    expect(format("{a} of {b}", { a: 3, b: "x" })).toBe("3 of x");
    expect(format("keep {unknown}", { a: 1 })).toBe("keep {unknown}");
    expect(format("no vars {a}")).toBe("no vars {a}");
  });

  it("toggling the locale sets <html lang> and saves the pref", () => {
    render(
      <I18nProvider initialLocale="ja">
        <Probe />
      </I18nProvider>,
    );
    expect(document.documentElement.lang).toBe("ja");
    expect(screen.getByText(ja["disclaimer.main"])).toBeTruthy();

    act(() => {
      screen.getByRole("button", { name: "toggle" }).click();
    });
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByText(en["disclaimer.main"])).toBeTruthy();
    expect(storedPref()).toEqual({ locale: "en" });
  });

  it("uses the saved pref when no locale is given", () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(document.documentElement.lang).toBe("en");
  });
});

describe("catalogs on demand (#74)", () => {
  beforeEach(() => {
    localStorage.clear();
    resetCatalogs();
  });

  it("loads only the requested catalog, once", async () => {
    const { loader, loads } = heldLoader();
    const first = loadCatalog("en", loader);
    const second = loadCatalog("en", loader);
    loads[0]?.deferred.resolve();
    expect(await first).toBe(en);
    expect(await second).toBe(en);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(loader).toHaveBeenCalledWith("en");
    expect(catalogOf("en")).toBe(en);
    expect(catalogOf("ja")).toBeUndefined();
  });

  it("forgets a failed load, so the next request tries again", async () => {
    const { loader, loads } = heldLoader();
    const failed = loadCatalog("ja", loader);
    loads[0]?.deferred.reject();
    await expect(failed).rejects.toThrow("offline");
    const retried = loadCatalog("ja", loader);
    loads[1]?.deferred.resolve();
    expect(await retried).toBe(ja);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("the provider throws when its catalog is not loaded", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    registerCatalog("en", en);
    expect(() =>
      render(
        <I18nProvider initialLocale="ja">
          <Probe />
        </I18nProvider>,
      ),
    ).toThrow(/ja catalog is not loaded/);
  });

  it.each([
    // jsdom's browser language is en-US, so only a saved "ja" starts in Japanese.
    ["no preference", null, "en"],
    ["a malformed preference", "{not json", "en"],
    ["an unknown locale", JSON.stringify({ locale: "fr" }), "en"],
    ["a saved preference", JSON.stringify({ locale: "ja" }), "ja"],
  ] as const)("the provider starts in the detected language with %s", (_case, raw, expected) => {
    if (raw !== null) localStorage.setItem(PREFS_KEY, raw);
    primeCatalogs();
    expect(initialLocale()).toBe(expected);
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(document.documentElement.lang).toBe(expected);
    expect(screen.getByText(expected === "ja" ? ja["disclaimer.main"] : en["disclaimer.main"])).toBeTruthy();
  });

  function renderHeader(loader: ReturnType<typeof heldLoader>["loader"]) {
    registerCatalog("ja", ja);
    return render(
      <I18nProvider initialLocale="ja" loader={loader}>
        <RouterProvider>
          <Header />
          <Probe />
        </RouterProvider>
      </I18nProvider>,
    );
  }

  it("a switch keeps the language until the catalog arrives, then shows it and saves the preference", async () => {
    const { loader, loads } = heldLoader();
    renderHeader(loader);
    act(() => {
      fireEvent.click(button("en"));
    });
    expect(loader).toHaveBeenCalledWith("en");
    expect(document.documentElement.lang).toBe("ja");
    expect(screen.getByText(ja["disclaimer.main"])).toBeTruthy();
    expect(storedPref()).toBeNull();
    expect(button("en").getAttribute("aria-busy")).toBe("true");
    expect(button("ja").hasAttribute("aria-busy")).toBe(false);

    await act(async () => {
      loads[0]?.deferred.resolve();
    });
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByText(en["disclaimer.main"])).toBeTruthy();
    expect(storedPref()).toEqual({ locale: "en" });
    expect(button("en").hasAttribute("aria-busy")).toBe(false);
    expect(button("en").getAttribute("aria-pressed")).toBe("true");
  });

  it("a failed switch keeps the language and the preference and says so; a later switch clears the message", async () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "ja" }));
    const { loader, loads } = heldLoader();
    renderHeader(loader);
    act(() => {
      fireEvent.click(button("en"));
    });
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("");
    await act(async () => {
      loads[0]?.deferred.reject();
    });
    expect(document.documentElement.lang).toBe("ja");
    expect(screen.getByText(ja["disclaimer.main"])).toBeTruthy();
    expect(storedPref()).toEqual({ locale: "ja" });
    expect(screen.getByRole("status").textContent).toBe(ja["header.locale.failed"]);
    expect(button("en").hasAttribute("aria-busy")).toBe(false);

    act(() => {
      fireEvent.click(button("en"));
    });
    expect(screen.getByRole("status").textContent).toBe("");
    await act(async () => {
      loads[1]?.deferred.resolve();
    });
    expect(document.documentElement.lang).toBe("en");
    expect(screen.queryByText(ja["header.locale.failed"])).toBeNull();
    expect(screen.queryByText(en["header.locale.failed"])).toBeNull();
    expect(storedPref()).toEqual({ locale: "en" });
  });

  it("a load that rejects after a newer switch is ignored and shows no message", async () => {
    const { loader, loads } = heldLoader();
    renderHeader(loader);
    act(() => {
      fireEvent.click(button("en"));
    });
    act(() => {
      fireEvent.click(button("ja"));
    });
    await act(async () => {
      loads[0]?.deferred.reject();
    });
    expect(screen.queryByRole("status")?.textContent ?? "").toBe("");
    expect(document.documentElement.lang).toBe("ja");
    expect(storedPref()).toEqual({ locale: "ja" });
    expect(button("ja").getAttribute("aria-pressed")).toBe("true");
  });

  it("a load that resolves after a newer switch is ignored", async () => {
    const { loader, loads } = heldLoader();
    renderHeader(loader);
    // Switch to en (held), then back to ja (loaded, so at once).
    act(() => {
      fireEvent.click(button("en"));
    });
    act(() => {
      fireEvent.click(button("ja"));
    });
    expect(button("en").hasAttribute("aria-busy")).toBe(false);
    await act(async () => {
      loads[0]?.deferred.resolve();
    });
    expect(document.documentElement.lang).toBe("ja");
    expect(screen.getByText(ja["disclaimer.main"])).toBeTruthy();
    expect(storedPref()).toEqual({ locale: "ja" });
    expect(button("ja").getAttribute("aria-pressed")).toBe("true");
  });
});

describe("a switch during a load and on the practice screen", () => {
  beforeEach(() => {
    localStorage.clear();
    resetScreens();
  });

  it("the fallback, then the screen, appear in the new language", async () => {
    vi.useFakeTimers();
    let resolveScreens: (screens: TestScreens) => void = () => undefined;
    const fixture = makeFixture(FIXTURE_CORE);
    const held: AnyTestDefinition = {
      ...fixture,
      loadScreens: () =>
        new Promise<TestScreens>((resolve) => {
          resolveScreens = resolve;
        }),
    };
    const screens: TestScreens = Object.fromEntries(
      held.paths.map((path) => [
        path,
        function Translated() {
          const t = useT();
          return <h1>{t("notFound.title")}</h1>;
        },
      ]),
    );
    await act(async () => {
      renderScreen(
        <>
          <Header />
          <AppRoutes />
        </>,
        {
          path: "/fixture/start",
          locale: "en",
          tests: buildRegistry([MATRIX, held]),
          others: [{ core: FIXTURE_CORE, data: { dataVersion: "fixture-1" }, initialSession: null, sessionDiscarded: false }],
        },
      );
    });
    // The suspended screen renders again on the switch, so the acts are awaited.
    await act(async () => {
      fireEvent.click(button("ja"));
    });
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText(ja["app.loading"])).toBeTruthy();
    await act(async () => {
      resolveScreens(screens);
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(ja["notFound.title"]);
  });

  it("keeps the practice explanation shown across a switch", async () => {
    await preloadScreens();
    const data = shippedData();
    const session = savedSession(data);
    renderScreen(
      <>
        <Header />
        <AppRoutes />
      </>,
      { path: "/practice", data, session, locale: "en" },
    );
    const [p1] = data.practice.items;
    if (!p1) throw new Error("practice items missing");
    fireEvent.click(screen.getByRole("radio", { name: `Option ${p1.answerIndex + 1}` }));
    fireEvent.click(screen.getByRole("button", { name: en["practice.submit"] }));
    expect(screen.getByText(en["practice.explain.p1"])).toBeTruthy();
    act(() => {
      fireEvent.click(button("ja"));
    });
    expect(screen.getByText(ja["practice.explain.p1"])).toBeTruthy();
    expect(screen.getByText(ja["practice.correct"])).toBeTruthy();
  });
});
