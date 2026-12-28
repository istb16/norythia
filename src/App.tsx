import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from "react";
import { shownIn, TestsContext, useTests, type AnyTestDefinition } from "./battery/context.ts";
import { MATRIX } from "./battery/matrix.tsx";
import { TESTS } from "./battery/registry.ts";
import { ScreenFallback, TestRoute } from "./battery/screens.tsx";
import { Shell } from "./components/layout/Shell.tsx";
import { FallbackBoundary } from "./components/ui/FallbackBoundary.tsx";
import { CONTRIBUTE_EXTRA_PATH, CONTRIBUTE_PATH, RUN_NEXT_PATH } from "./core/battery/run.ts";
import { loadStoredSession } from "./core/battery/store.ts";
import type { BaseSession } from "./core/battery/types.ts";
import { browserFetch, loadAllData, loadTests, type LoadedData } from "./core/data/load.ts";
import type { Session } from "./core/session/engine.ts";
import { loadSession } from "./core/session/storage.ts";
import { Consent, Frame, onConsentPath } from "./Frame.tsx";
import type { CatalogLoader } from "./i18n/catalogs.ts";
import { I18nProvider, useLocale, useT, type Locale } from "./i18n/index.ts";
import { testRedirect } from "./router/guards.ts";
import { Redirect, RouterProvider, useRoute } from "./router/router.tsx";
import { AboutScreen } from "./screens/AboutScreen.tsx";
import { AppStateProvider, useTestStates, type SlotInit } from "./screens/AppState.tsx";
import { LoadErrorScreen } from "./screens/LoadErrorScreen.tsx";
import { LocaleOnlyScreen } from "./screens/LocaleOnlyScreen.tsx";
import { NotFoundScreen } from "./screens/NotFoundScreen.tsx";
import { PrivacyScreen } from "./screens/PrivacyScreen.tsx";
import { RunAdvance } from "./screens/run/RunFrame.tsx";
import { ScreenLoadErrorScreen } from "./screens/ScreenLoadErrorScreen.tsx";
import { SourcesScreen } from "./screens/SourcesScreen.tsx";
import { TopScreen } from "./screens/TopScreen.tsx";

// The run pages (#18) load on demand, so the first load of the top page stays within its budget.
const GuideScreen = lazy(() => import("./screens/GuideScreen.tsx").then((module) => ({ default: module.GuideScreen })));
const TasksScreen = lazy(() => import("./screens/TasksScreen.tsx").then((module) => ({ default: module.TasksScreen })));
const SimpleScreen = lazy(() => import("./screens/SimpleScreen.tsx").then((module) => ({ default: module.SimpleScreen })));
const CombinedScreen = lazy(() => import("./screens/CombinedScreen.tsx").then((module) => ({ default: module.CombinedScreen })));
const ContributeAboutScreen = lazy(() => import("./screens/ContributeAboutScreen.tsx").then((module) => ({ default: module.ContributeAboutScreen })));
const ContributeExtraScreen = lazy(() => import("./screens/ContributeExtraScreen.tsx").then((module) => ({ default: module.ContributeExtraScreen })));

/** The frame's own screens; never guarded, and never load a test's screens. */
const FRAME_ROUTES: Readonly<Record<string, ComponentType>> = {
  "/": TopScreen,
  "/about": AboutScreen,
  "/sources": SourcesScreen,
  "/privacy": PrivacyScreen,
  "/simple": SimpleScreen,
  "/combined": CombinedScreen,
  [RUN_NEXT_PATH]: RunAdvance,
  "/guide": GuideScreen,
  "/tasks": TasksScreen,
  [CONTRIBUTE_PATH]: ContributeAboutScreen,
  [CONTRIBUTE_EXTRA_PATH]: ContributeExtraScreen,
};

/** Retired frame addresses and where they now lead: the run of every test went with `/battery` (2026-12-21). */
const RETIRED_FRAME_PATHS: Readonly<Record<string, string>> = {
  "/battery": "/tasks",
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
  const [locale] = useLocale();
  // A retired address goes where it now leads, whose guard then decides; it loads nothing itself.
  const retiredTo = Object.hasOwn(RETIRED_FRAME_PATHS, path) ? (RETIRED_FRAME_PATHS[path] ?? null) : retiredTarget(tests, path);
  if (retiredTo !== null) return <Redirect to={retiredTo} />;
  const owner = tests.find((test) => test.paths.includes(path));
  // A test not shown in the display language loads nothing and offers the language it is shown in.
  if (owner && !shownIn(owner, locale)) return <LocaleOnlyScreen key={path} locales={owner.locales ?? []} />;
  if (owner) {
    const own = states.find((s) => s.id === owner.core.id);
    const redirect = testRedirect(owner.roles, path, own?.session ?? null, own?.otherInProgress ?? false);
    if (redirect !== null) return <Redirect to={redirect} />;
    return <TestRoute test={owner} path={path} onReload={onReload} />;
  }
  const Screen = Object.hasOwn(FRAME_ROUTES, path) ? FRAME_ROUTES[path] : undefined;
  if (!Screen) return <NotFoundScreen key={path} />;
  return (
    <FallbackBoundary key={path} fallback={<ScreenLoadErrorScreen onReload={onReload ?? (() => window.location.reload())} />}>
      <Suspense fallback={<ScreenFallback />}>
        <Screen />
      </Suspense>
    </FallbackBoundary>
  );
}

/** Where a retired address of a registered test now leads, or null. */
function retiredTarget(tests: readonly AnyTestDefinition[], path: string): string | null {
  for (const test of tests) {
    const retired = test.retiredPaths ?? {};
    if (Object.hasOwn(retired, path)) return retired[path] ?? null;
  }
  return null;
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
  return loadAllData(browserFetch);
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
  const { path } = useRoute();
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
        <Frame>
          <AppRoutes onReload={onReload} />
        </Frame>
        <Consent />
      </AppStateProvider>
    );
  }
  if (state.kind === "error") {
    return (
      <Shell>
        <LoadErrorScreen />
      </Shell>
    );
  }
  // Practice or the test reloading: the reduced frame already, but no delete control before the state exists.
  return (
    <Shell sitting={onConsentPath(tests, path)}>
      <Loading />
    </Shell>
  );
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
