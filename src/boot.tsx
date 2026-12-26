import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startAnalytics } from "./analytics/analytics.ts";
import { App, startDataLoad, type DataOutcome } from "./App.tsx";
import type { AnyTestDefinition } from "./battery/context.ts";
import { TESTS } from "./battery/registry.ts";
import { startScreensForPath } from "./battery/screens.tsx";
import { startContribution } from "./contribution/contribution.ts";
import type { LoadedData } from "./core/data/load.ts";
import { purgeExpired } from "./core/session/storage.ts";
import { importCatalog, loadCatalog, type CatalogLoader } from "./i18n/catalogs.ts";
import { initialLocale } from "./i18n/index.ts";
import { BootErrorScreen } from "./screens/BootErrorScreen.tsx";

export type BootOptions = {
  /** Fetches a catalog; tests pass a counting wrapper around `importCatalog`. */
  readonly catalogLoader?: CatalogLoader;
  /** The registered tests; tests inject a fixture. */
  readonly tests?: readonly AnyTestDefinition[];
  /** Loads the matrix test's data files; tests pass a resolved fixture. */
  readonly loadData?: () => Promise<LoadedData>;
  /** Reloads the page from an error screen; tests inject a stub. */
  readonly onReload?: () => void;
};

/** Undoes `boot` (tests). */
export type BootHandle = { readonly unmount: () => void };

/**
 * Starts the app in `root` (#74):
 * 1. removes expired or malformed saved data, before anything loads;
 *    then starts measuring visits if the saved answer allows it, and reads
 *    the contribution record;
 * 2. picks the language and sets `<html lang>`;
 * 3. starts the catalog and the data load together, and, on a direct load of
 *    a test's path, that test's screens;
 * 4. renders the app once the catalog is in, or the boot error when it failed.
 */
export function boot(root: HTMLElement, options: BootOptions = {}): BootHandle {
  const { catalogLoader = importCatalog, tests = TESTS, loadData, onReload = () => window.location.reload() } = options;
  purgeExpired(
    Date.now(),
    tests.map((test) => test.core),
  );

  const stopAnalytics = startAnalytics();
  const stopContribution = startContribution();

  const locale = initialLocale();
  document.documentElement.lang = locale;

  const catalog = loadCatalog(locale, catalogLoader);
  // Wrapped at once into an outcome that never rejects: a failure shows the
  // load error once the catalog is in, and is dropped when the catalog failed.
  const outcome: Promise<DataOutcome> = startDataLoad(tests, loadData);
  startScreensForPath(window.location.pathname.replace(/(.)\/$/, "$1"), tests);

  const reactRoot = createRoot(root);
  let unmounted = false;
  catalog.then(
    () => {
      if (unmounted) return;
      reactRoot.render(
        <StrictMode>
          <App
            tests={tests}
            initialLocale={locale}
            outcome={outcome}
            catalogLoader={catalogLoader}
            onReload={onReload}
            loadData={loadData}
          />
        </StrictMode>,
      );
    },
    () => {
      if (unmounted) return;
      reactRoot.render(
        <StrictMode>
          <BootErrorScreen locale={locale} onReload={onReload} />
        </StrictMode>,
      );
    },
  );
  return {
    unmount: () => {
      unmounted = true;
      stopAnalytics();
      stopContribution();
      reactRoot.unmount();
    },
  };
}
