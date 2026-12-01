import { useEffect, useRef, useState, type ComponentType } from "react";
import { Shell } from "./components/layout/Shell.tsx";
import { loadAllData, type LoadedData } from "./core/data/load.ts";
import type { Session } from "./core/session/engine.ts";
import { clearAll, loadSession } from "./core/session/storage.ts";
import { I18nProvider, useT } from "./i18n/index.ts";
import { guardRedirect } from "./router/guards.ts";
import { Redirect, RouterProvider, navigate, useRoute } from "./router/router.tsx";
import { AboutScreen } from "./screens/AboutScreen.tsx";
import { AppStateProvider, useAppState } from "./screens/AppState.tsx";
import { CompleteScreen } from "./screens/CompleteScreen.tsx";
import { LoadErrorScreen } from "./screens/LoadErrorScreen.tsx";
import { NotFoundScreen } from "./screens/NotFoundScreen.tsx";
import { PracticeScreen } from "./screens/PracticeScreen.tsx";
import { PrivacyScreen } from "./screens/PrivacyScreen.tsx";
import { ResultDetailsScreen } from "./screens/ResultDetailsScreen.tsx";
import { ResultScreen } from "./screens/ResultScreen.tsx";
import { SourcesScreen } from "./screens/SourcesScreen.tsx";
import { StartScreen } from "./screens/StartScreen.tsx";
import { TestScreen } from "./screens/TestScreen.tsx";
import { TopScreen } from "./screens/TopScreen.tsx";

function ShortStartScreen() {
  return <StartScreen mode="short" />;
}

/** Route table. Guards are in `router/guards.ts`; anything else is NotFound. */
export const ROUTES: Readonly<Record<string, ComponentType>> = {
  "/": TopScreen,
  "/about": AboutScreen,
  "/sources": SourcesScreen,
  "/start": StartScreen,
  "/start/short": ShortStartScreen,
  "/practice": PracticeScreen,
  "/test": TestScreen,
  "/complete": CompleteScreen,
  "/result": ResultScreen,
  "/result/details": ResultDetailsScreen,
  "/privacy": PrivacyScreen,
};

/** Renders the screen for the current path, or redirects when its guard fails. */
export function AppRoutes() {
  const { path } = useRoute();
  const { session } = useAppState();
  const redirect = guardRedirect(path, session);
  if (redirect !== null) return <Redirect to={redirect} />;
  const Screen = Object.hasOwn(ROUTES, path) ? ROUTES[path] : undefined;
  return Screen ? <Screen key={path} /> : <NotFoundScreen key={path} />;
}

function ReadyShell() {
  const { deleteAll } = useAppState();
  return (
    <Shell
      onDeleteData={() => {
        deleteAll();
        navigate("/");
      }}
    >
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
    };

function DataGate({ loadData }: { readonly loadData: () => Promise<LoadedData> }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    loadData().then(
      (data) => {
        let discarded = false;
        const session = loadSession(Date.now(), data, () => {
          discarded = true;
        });
        setState({ kind: "ready", data, session, discarded });
      },
      () => setState({ kind: "error" }),
    );
  }, [loadData]);

  if (state.kind === "ready") {
    return (
      <AppStateProvider data={state.data} initialSession={state.session} sessionDiscarded={state.discarded}>
        <ReadyShell />
      </AppStateProvider>
    );
  }
  return (
    <Shell onDeleteData={clearAll}>{state.kind === "error" ? <LoadErrorScreen /> : <Loading />}</Shell>
  );
}

function defaultLoadData(): Promise<LoadedData> {
  return loadAllData((input, init) => fetch(input, init));
}

export type AppProps = {
  /** Loads the data files; tests pass a resolved fixture. */
  readonly loadData?: () => Promise<LoadedData>;
};

export function App({ loadData = defaultLoadData }: AppProps) {
  return (
    <I18nProvider>
      <RouterProvider>
        <DataGate loadData={loadData} />
      </RouterProvider>
    </I18nProvider>
  );
}
