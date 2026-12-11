import { useEffect, useRef, useState, type ComponentType } from "react";
import { TestsContext, useTests, type AnyTestDefinition } from "./battery/context.ts";
import { MATRIX } from "./battery/matrix.tsx";
import { TESTS } from "./battery/registry.ts";
import { TestRoute } from "./battery/screens.tsx";
import { Shell } from "./components/layout/Shell.tsx";
import { loadStoredSession } from "./core/battery/store.ts";
import type { BaseSession } from "./core/battery/types.ts";
import { loadAllData, loadTests, type LoadedData } from "./core/data/load.ts";
import type { Session } from "./core/session/engine.ts";
import { loadSession } from "./core/session/storage.ts";
import type { CatalogLoader } from "./i18n/catalogs.ts";
import { I18nProvider, useT, type Locale } from "./i18n/index.ts";
import { testRedirect } from "./router/guards.ts";
import { Redirect, RouterProvider, useRoute } from "./router/router.tsx";
import { AboutScreen } from "./screens/AboutScreen.tsx";
import { AppStateProvider, useTestStates, type SlotInit } from "./screens/AppState.tsx";
import { LoadErrorScreen } from "./screens/LoadErrorScreen.tsx";
import { NotFoundScreen } from "./screens/NotFoundScreen.tsx";
import { PrivacyScreen } from "./screens/PrivacyScreen.tsx";
import { SourcesScreen } from "./screens/SourcesScreen.tsx";
import { TopScreen } from "./screens/TopScreen.tsx";

/** The frame's own screens; never guarded, and never load a test's screens. */
const FRAME_ROUTES: Readonly<Record<string, ComponentType>> = {
  "/": TopScreen,
  "/about": AboutScreen,
  "/sources": SourcesScreen,
  "/privacy": PrivacyScreen,
};

export type AppRoutesProps = {
  /** Reloads the page from the screen error; tests inject a stub. */
  readonly onReload?: () => void;
};

/**
 * Renders the screen for the current path, or redirects when its guard fails.
 * A test's screens are loaded here, and only after its guard has let the path
 * through: a redirect and a frame path load no test code.
 */
export function AppRoutes({ onReload }: AppRoutesProps = {}) {
  const { path } = useRoute();
  const tests = useTests();
  const states = useTestStates();
  const owner = tests.find((test) => test.paths.includes(path));
  if (owner) {
    const own = states.find((s) => s.id === owner.core.id);
    const redirect = testRedirect(owner.roles, path, own?.session ?? null, own?.otherInProgress ?? false);
    if (redirect !== null) return <Redirect to={redirect} />;
    return <TestRoute test={owner} path={path} onReload={onReload} />;
  }
  const Screen = Object.hasOwn(FRAME_ROUTES, path) ? FRAME_ROUTES[path] : undefined;
  return Screen ? <Screen key={path} /> : <NotFoundScreen key={path} />;
}

function Loading() {
  const t = useT();
  return <p role="status">{t("app.loading")}</p>;
}

/** The data load's outcome; it never rejects, so a failure waits for the catalog and shows the load error. */
export type DataOutcome =
  | { readonly ok: true; readonly loaded: ReadonlyMap<string, unknown> }
  | { readonly ok: false };

function defaultLoadData(): Promise<LoadedData> {
  return loadAllData((input, init) => fetch(input, init));
}

/**
 * Starts loading every test's data: matrix through `loadData`, every other
 * test through its definition. One failure fails the whole load.
 */
export function startDataLoad(
  tests: readonly AnyTestDefinition[],
  loadData: () => Promise<LoadedData> = defaultLoadData,
): Promise<DataOutcome> {
  const others = tests.filter((test) => test.core.id !== MATRIX.core.id);
  return loadTests([
    { id: MATRIX.core.id, load: loadData },
    ...others.map((test) => ({ id: test.core.id, load: () => test.core.load((input, init) => fetch(input, init)) })),
  ]).then(
    (loaded): DataOutcome => ({ ok: true, loaded }),
    (): DataOutcome => ({ ok: false }),
  );
}

type LoadState =
  | { readonly kind: "loading" }
  | { readonly kind: "error" }
  | {
      readonly kind: "ready";
      readonly data: LoadedData;
      readonly session: Session | null;
      readonly discarded: boolean;
      readonly others: readonly SlotInit[];
    };

type DataGateProps = {
  readonly loadData: () => Promise<LoadedData>;
  readonly tests: readonly AnyTestDefinition[];
  readonly outcome: Promise<DataOutcome> | undefined;
  readonly onReload: (() => void) | undefined;
};

function DataGate({ loadData, tests, outcome, onReload }: DataGateProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const others = tests.filter((test) => test.core.id !== MATRIX.core.id);
    void (outcome ?? startDataLoad(tests, loadData)).then((result) => {
      if (!result.ok) {
        setState({ kind: "error" });
        return;
      }
      const { loaded } = result;
      const now = Date.now();
      const data = loaded.get(MATRIX.core.id) as LoadedData;
      let discarded = false;
      const session = loadSession(now, data, () => {
        discarded = true;
      });
      const slots = others.map((test): SlotInit => {
        const own = loaded.get(test.core.id);
        let gone = false;
        const initialSession = loadStoredSession<BaseSession, unknown>(test.core, now, own, () => {
          gone = true;
        });
        return { core: test.core, data: own, initialSession, sessionDiscarded: gone };
      });
      setState({ kind: "ready", data, session, discarded, others: slots });
    });
  }, [loadData, tests, outcome]);

  if (state.kind === "ready") {
    return (
      <AppStateProvider
        data={state.data}
        initialSession={state.session}
        sessionDiscarded={state.discarded}
        others={state.others}
      >
        <Shell>
          <AppRoutes onReload={onReload} />
        </Shell>
      </AppStateProvider>
    );
  }
  return <Shell>{state.kind === "error" ? <LoadErrorScreen /> : <Loading />}</Shell>;
}

export type AppProps = {
  /** Loads the matrix test's data files; tests pass a resolved fixture. */
  readonly loadData?: () => Promise<LoadedData>;
  /** The registered tests; tests inject a fixture beside matrix. */
  readonly tests?: readonly AnyTestDefinition[];
  /** The starting language, whose catalog is loaded; defaults to detection. */
  readonly initialLocale?: Locale;
  /** The data load started at boot; without it the app starts its own (`startDataLoad`). */
  readonly outcome?: Promise<DataOutcome>;
  /** Fetches a catalog for a language switch; tests inject a counting wrapper. */
  readonly catalogLoader?: CatalogLoader;
  /** Reloads the page from the screen error; tests inject a stub. */
  readonly onReload?: () => void;
};

export function App({ loadData = defaultLoadData, tests = TESTS, initialLocale, outcome, catalogLoader, onReload }: AppProps) {
  return (
    <I18nProvider initialLocale={initialLocale} loader={catalogLoader}>
      <RouterProvider>
        <TestsContext value={tests}>
          <DataGate loadData={loadData} tests={tests} outcome={outcome} onReload={onReload} />
        </TestsContext>
      </RouterProvider>
    </I18nProvider>
  );
}
