import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./styles/tokens.css";
import "./styles/global.css";
import type { AnyTestDefinition, TestScreens } from "./battery/context.ts";
import { MATRIX } from "./battery/matrix.tsx";
import { buildRegistry, TESTS } from "./battery/registry.ts";
import { LOADING_TEXT_DELAY_MS, resetScreens } from "./battery/screens.tsx";
import { makeFixture } from "./battery/testing.tsx";
import { boot, type BootHandle } from "./boot.tsx";
import { saveStoredSession } from "./core/battery/store.ts";
import { FIXTURE_CORE } from "./core/battery/testing.ts";
import { PREFS_KEY } from "./core/session/storage.ts";
import { SYMMETRY_SPAN_CORE } from "./core/symmetry-span/definition.ts";
import { startSspanSession, withProcessingLimit } from "./core/symmetry-span/engine.ts";
import { catalogOf, importCatalog, resetCatalogs, type Locale } from "./i18n/catalogs.ts";
import { en } from "./i18n/messages/en.ts";
import { primeCatalogs } from "./i18n/testing.ts";
import { shippedData, sspanFetch, sspanShippedData } from "./screens/testing.tsx";

/**
 * On-demand loading in a real browser (#74): the app boots through `boot`, as
 * `main.tsx` does, with the real catalog chunks behind a counting loader.
 * Each case checks that exactly the active language's catalog was fetched,
 * and that the test screens arrive through their own loaders.
 */

const START: Readonly<Record<string, { readonly path: string; readonly title: string }>> = {
  matrix: { path: "/start", title: en["start.title"] },
  "symmetry-span": { path: "/symmetry-span/start", title: en["sspan.start.title"] },
  "mental-rotation": { path: "/mental-rotation/start", title: en["mrot.start.title"] },
  "symbol-coding": { path: "/symbol-coding/start", title: en["scode.start.title"] },
};

let handle: BootHandle | null = null;
let root: HTMLElement;
let catalogCalls: Locale[] = [];

const countingLoader = (locale: Locale) => {
  catalogCalls.push(locale);
  return importCatalog(locale);
};

function start(path: string, tests: readonly AnyTestDefinition[] = TESTS): void {
  window.history.replaceState(null, "", path);
  handle = boot(root, {
    catalogLoader: countingLoader,
    loadData: () => Promise.resolve(shippedData()),
    tests,
    onReload: () => undefined,
  });
}

const heading = () => document.querySelector("h1")?.textContent ?? null;

async function headingIs(text: string): Promise<void> {
  await vi.waitFor(() => expect(heading()).toBe(text), { timeout: 5000 });
}

function onlyCatalog(locale: Locale): void {
  expect(catalogCalls).toEqual([locale]);
  expect(catalogOf(locale)).toBeDefined();
  expect(catalogOf(locale === "ja" ? "en" : "ja")).toBeUndefined();
}

let consoleErrors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(PREFS_KEY, JSON.stringify({ locale: "en" }));
  resetCatalogs();
  resetScreens();
  catalogCalls = [];
  vi.stubGlobal("fetch", sspanFetch);
  consoleErrors = vi.spyOn(console, "error");
  root = document.createElement("div");
  document.body.append(root);
});
afterEach(() => {
  // React reports a screen that suspended and then rendered without `use()` here.
  expect(consoleErrors).not.toHaveBeenCalled();
  handle?.unmount();
  handle = null;
  root.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  primeCatalogs();
  window.history.replaceState(null, "", "/");
});

describe.each(Object.entries(START))("the %s test", (_id, { path, title }) => {
  it("opens at its start address on a direct load", async () => {
    start(path);
    await headingIs(title);
    expect(window.location.pathname).toBe(path);
    onlyCatalog("en");
  });

  it("opens from the tasks page by its start link (#18)", async () => {
    start("/tasks");
    await headingIs(en["std.tasks.title"]);
    const link = root.querySelector<HTMLAnchorElement>(`a[href="${path}"]`);
    expect(link).not.toBeNull();
    link?.click();
    await headingIs(title);
    onlyCatalog("en");
  });
});

it.each(["/complete", "/symmetry-span/complete", "/mental-rotation/complete", "/symbol-coding/complete"])(
  "a direct load of the retired %s with no session ends on the top page",
  async (path) => {
    start(path);
    await headingIs(en["std.hero.title"]);
    expect(window.location.pathname).toBe("/");
    onlyCatalog("en");
  },
);

it("opens a test screen of a stored session on a direct load", async () => {
  const data = sspanShippedData();
  saveStoredSession(SYMMETRY_SPAN_CORE, withProcessingLimit(startSspanSession(data.manifest.dataVersion, 4242, Date.now()), 3000), Date.now());
  start("/symmetry-span/test");
  await vi.waitFor(
    () => expect([...root.querySelectorAll("button")].some((b) => b.textContent === en["sspan.test.begin"])).toBe(true),
    { timeout: 5000 },
  );
  expect(window.location.pathname).toBe("/symmetry-span/test");
  onlyCatalog("en");
});

it("fetches the other catalog once on a language switch", async () => {
  start("/");
  await headingIs(en["std.hero.title"]);
  root.querySelector<HTMLButtonElement>('button[lang="ja"]')?.click();
  await vi.waitFor(() => expect(document.documentElement.lang).toBe("ja"), { timeout: 5000 });
  expect(catalogCalls).toEqual(["en", "ja"]);
  expect(catalogOf("ja")).toBeDefined();
});

it("keeps the fallback's height while its loading text appears", async () => {
  const fixture = makeFixture(FIXTURE_CORE);
  let release: (screens: TestScreens) => void = () => undefined;
  const held: AnyTestDefinition = {
    ...fixture,
    loadScreens: () =>
      new Promise<TestScreens>((resolve) => {
        release = resolve;
      }),
  };
  start("/fixture/start", buildRegistry([MATRIX, held]));
  // The fallback's live region sits in a box inside <main>; the data gate's own status is a direct child.
  const fallback = 'main > div > [role="status"]';
  await vi.waitFor(() => expect(root.querySelector(fallback)).not.toBeNull(), { timeout: 5000 });
  const status = root.querySelector(fallback);
  const footer = root.querySelector("footer");
  expect(status?.textContent).toBe("");
  const before = footer?.getBoundingClientRect().top;
  await vi.waitFor(() => expect(status?.textContent).toBe(en["app.loading"]), { timeout: LOADING_TEXT_DELAY_MS * 5 });
  expect(footer?.getBoundingClientRect().top).toBe(before);
  release(Object.fromEntries(held.paths.map((p) => [p, () => <h1>Fixture loaded</h1>])));
  await headingIs("Fixture loaded");
});
