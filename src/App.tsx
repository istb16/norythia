import { useEffect, useRef, useState, type ComponentType } from "react";
import { TestsContext, useTests, type AnyTestDefinition } from "./battery/context.ts";
import { MATRIX } from "./battery/matrix.tsx";
import { TESTS } from "./battery/registry.ts";
import { Shell } from "./components/layout/Shell.tsx";
import { loadStoredSession } from "./core/battery/store.ts";
import type { BaseSession } from "./core/battery/types.ts";
import { loadAllData, loadTests, type LoadedData } from "./core/data/load.ts";
import type { Session } from "./core/session/engine.ts";
import { loadSession } from "./core/session/storage.ts";
import { I18nProvider, useT } from "./i18n/index.ts";
import { testRedirect } from "./router/guards.ts";
import { Redirect, RouterProvider, useRoute } from "./router/router.tsx";
import { AboutScreen } from "./screens/AboutScreen.tsx";
import { AppStateProvider, useTestStates, type SlotInit } from "./screens/AppState.tsx";
import { LoadErrorScreen } from "./screens/LoadErrorScreen.tsx";
import { NotFoundScreen } from "./screens/NotFoundScreen.tsx";
import { PrivacyScreen } from "./screens/PrivacyScreen.tsx";
import { SourcesScreen } from "./screens/SourcesScreen.tsx";
import { TopScreen } from "./screens/TopScreen.tsx";

/** The frame's own screens; never guarded. */
const FRAME_ROUTES: Readonly<Record<string, ComponentType>> = {
  "/": TopScreen,
  "/about": AboutScreen,
  "/sources": SourcesScreen,
  "/privacy": PrivacyScreen,
};

/** Route table of the frame and the matrix test. Guards are in `router/guards.ts`; anything else is NotFound. */
export const ROUTES: Readonly<Record<string, ComponentType>> = { ...FRAME_ROUTES, ...MATRIX.routes };

/** Renders the screen for the current path, or redirects when its guard fails. */
export function AppRoutes() {
  const { path } = useRoute();
  const tests = useTests();
  const states = useTestStates();
  const owner = tests.find((test) => Object.hasOwn(test.routes, path));
  if (owner) {
    const own = states.find((s) => s.id === owner.core.id);
    const redirect = testRedirect(owner.roles, path, own?.session ?? null, own?.otherInProgress ?? false);
    if (redirect !== null) return <Redirect to={redirect} />;
    const Screen = owner.routes[path];
    if (Screen) return <Screen key={path} />;
  }
  const Screen = Object.hasOwn(FRAME_ROUTES, path) ? FRAME_ROUTES[path] : undefined;
  return Screen ? <Screen key={path} /> : <NotFoundScreen key={path} />;
}

function ReadyShell() {
  return (
    <Shell>
      <AppRoutes />
    </Shell>
  );
}

function Loading() {
  const t = useT();
  return <p role="status">{t("app.loading")}</p>;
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
};

function DataGate({ loadData, tests }: DataGateProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // The matrix test loads through `loadData`, every other test through its
    // definition; one failure fails the whole load.
    const others = tests.filter((test) => test.core.id !== MATRIX.core.id);
    loadTests([
      { id: MATRIX.core.id, load: loadData },
      ...others.map((test) => ({ id: test.core.id, load: () => test.core.load((input, init) => fetch(input, init)) })),
    ]).then(
      (loaded) => {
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
      },
      () => setState({ kind: "error" }),
    );
  }, [loadData, tests]);

  if (state.kind === "ready") {
    return (
      <AppStateProvider
        data={state.data}
        initialSession={state.session}
        sessionDiscarded={state.discarded}
        others={state.others}
      >
        <ReadyShell />
      </AppStateProvider>
    );
  }
  return <Shell>{state.kind === "error" ? <LoadErrorScreen /> : <Loading />}</Shell>;
}

function defaultLoadData(): Promise<LoadedData> {
  return loadAllData((input, init) => fetch(input, init));
}

export type AppProps = {
  /** Loads the matrix test's data files; tests pass a resolved fixture. */
  readonly loadData?: () => Promise<LoadedData>;
  /** The registered tests; tests inject a fixture beside matrix. */
  readonly tests?: readonly AnyTestDefinition[];
};

export function App({ loadData = defaultLoadData, tests = TESTS }: AppProps) {
  return (
    <I18nProvider>
      <RouterProvider>
        <TestsContext value={tests}>
          <DataGate loadData={loadData} tests={tests} />
        </TestsContext>
      </RouterProvider>
    </I18nProvider>
  );
}
