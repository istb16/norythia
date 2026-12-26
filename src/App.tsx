import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { AnalyticsConsent } from "./analytics/AnalyticsConsent.tsx";
import { runStartPath, shownIn, TestsContext, useTests, useVisibleTests, type AnyTestDefinition } from "./battery/context.ts";
import { MATRIX } from "./battery/matrix.tsx";
import { TESTS } from "./battery/registry.ts";
import { ScreenFallback, TestRoute } from "./battery/screens.tsx";
import { contributionAvailable, useContribution, useContributionRecord } from "./contribution/contribution.ts";
import layout from "./components/layout/layout.module.css";
import { Shell } from "./components/layout/Shell.tsx";
import { buttonClass } from "./components/ui/Button.tsx";
import { ConfirmDialog } from "./components/ui/ConfirmDialog.tsx";
import { FallbackBoundary } from "./components/ui/FallbackBoundary.tsx";
import { RESULT_DAYS } from "./config.ts";
import { CONTRIBUTE_EXTRA_PATH, CONTRIBUTE_PATH, inRun, nextInRun, RUN_NEXT_PATH, RUN_PATH, RUN_PATHS, runIds, runTakes, stepOf } from "./core/battery/run.ts";
import { loadStoredSession } from "./core/battery/store.ts";
import type { BaseSession } from "./core/battery/types.ts";
import { extrasDue } from "./core/contribution/document.ts";
import { loadAllData, loadTests, type LoadedData } from "./core/data/load.ts";
import type { Session } from "./core/session/engine.ts";
import { loadSession } from "./core/session/storage.ts";
import type { CatalogLoader } from "./i18n/catalogs.ts";
import { I18nProvider, useLocale, useT, type Locale } from "./i18n/index.ts";
import { testRedirect } from "./router/guards.ts";
import { Link, navigate, Redirect, RouterProvider, useRoute } from "./router/router.tsx";
import { AboutScreen } from "./screens/AboutScreen.tsx";
import { AppStateProvider, useAppState, useRun, useTestStates, type SlotInit } from "./screens/AppState.tsx";
import runStyles from "./screens/RunScreen.module.css";
import { aboutMinutes, runMinutes } from "./screens/run/RunMinutes.tsx";
import shared from "./screens/screen.module.css";
import { LoadErrorScreen } from "./screens/LoadErrorScreen.tsx";
import { LocaleOnlyScreen } from "./screens/LocaleOnlyScreen.tsx";
import { NotFoundScreen } from "./screens/NotFoundScreen.tsx";
import { PrivacyScreen } from "./screens/PrivacyScreen.tsx";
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

/** True when `path` is practice or the test of some registered test (whatever the session). */
function onConsentPath(tests: readonly AnyTestDefinition[], path: string): boolean {
  return tests.some((test) => test.roles.consentPaths.includes(path));
}

/**
 * True during a sitting: `path` is practice or the test of its owner and the
 * guard lets it through (a short form continued on the test path included).
 */
function isSitting(
  tests: readonly AnyTestDefinition[],
  states: ReturnType<typeof useTestStates>,
  path: string,
): boolean {
  const owner = tests.find((test) => test.paths.includes(path));
  if (!owner || !owner.roles.consentPaths.includes(path)) return false;
  const own = states.find((s) => s.id === owner.core.id);
  return testRedirect(owner.roles, path, own?.session ?? null, own?.otherInProgress ?? false) === null;
}

/**
 * The next task of the run, in registry order among the visible tests, with
 * where it is taken up: its test page while it is in progress in the run (as
 * the run's row continues it), so its start page cannot begin it again, or
 * its start page otherwise. Null once every one is finished.
 */
function useNextInRun(): { readonly test: AnyTestDefinition; readonly path: string } | null | undefined {
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run } = useRun();
  if (run === null) return undefined;
  const sessionOf = (id: string) => states.find((s) => s.id === id)?.session ?? null;
  const next = nextInRun(run, tests.map((test) => ({ id: test.core.id, session: sessionOf(test.core.id) })));
  const test = tests.find((t) => t.core.id === next);
  if (!test) return null;
  const continued = stepOf(run, test.core.id, sessionOf(test.core.id)) === "in-progress";
  return { test, path: continued ? test.roles.testPath : runStartPath(test) };
}

/**
 * Where a task finished in the run leads (owner's decision 2026-12-21):
 * straight to the next task's start page (its test page while it is in
 * progress in the run), or to the run's page (its result) once every task
 * is finished, or when there is no run; a contributor's extra items come
 * before that result (#11). Its own address is replaced, so Back does not
 * return to it.
 */
export function RunAdvance() {
  const next = useNextInRun();
  const { run } = useRun();
  const { data, session } = useAppState();
  const contribution = useContribution(run);
  if (next === null && extrasDue(contribution, session, data)) return <Redirect to={CONTRIBUTE_EXTRA_PATH} />;
  return <Redirect to={next ? next.path : run ? RUN_PATHS[run.plan] : RUN_PATH} />;
}

/** True on the page of a contributor's extra items, which counts as a sitting too. */
function useExtraShown(): boolean {
  const { path } = useRoute();
  const { run } = useRun();
  const { data, session } = useAppState();
  return extrasDue(useContribution(run), session, data) && path === CONTRIBUTE_EXTRA_PATH;
}

/**
 * On the result page of a task finished in the run (opened from the run's
 * page): the way on, to the next task or to the composite. Nothing elsewhere,
 * or outside a run.
 */
export function RunNext() {
  const t = useT();
  const { path } = useRoute();
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run } = useRun();
  const next = useNextInRun();
  const nextTest = next?.test;
  if (run === null) return null;
  const owner = tests.find((test) => test.roles.resultPath === path);
  const own = owner ? states.find((s) => s.id === owner.core.id) : undefined;
  if (!owner || own?.session?.status !== "finished" || !runTakes(owner.core.id, run.plan) || !inRun(run, owner.core.id, own.session)) return null;
  return (
    <nav aria-label={t("std.next.label")} className={runStyles.next} data-run-next={nextTest?.core.id ?? "done"}>
      <p>{nextTest ? t("std.next.body", { name: nextTest.name(t) }) : t("run.next.done")}</p>
      <Link to={next ? next.path : RUN_PATHS[run.plan]} className={buttonClass("primary", "large")}>
        {t(nextTest ? "std.next.link" : "std.next.summary")}
      </Link>
    </nav>
  );
}

/** On a task's start page while the run takes it: the task, its place among the run's, and what is left; null elsewhere. */
function useRunPlace(): { readonly id: string; readonly index: number; readonly total: number; readonly done: number; readonly minutes: number } | null {
  const { path } = useRoute();
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run } = useRun();
  if (run === null) return null;
  const owner = tests.find((test) => test.roles.startPaths.includes(path));
  if (!owner || !runTakes(owner.core.id, run.plan)) return null;
  const own = states.find((s) => s.id === owner.core.id);
  if (own?.session?.status === "finished" && inRun(run, owner.core.id, own.session)) return null;
  const ids = runIds(tests.map((test) => test.core.id), run.plan);
  const index = ids.indexOf(owner.core.id);
  if (index < 0) return null;
  const left = tests.flatMap((test) => {
    const state = states.find((s) => s.id === test.core.id);
    return state && ids.includes(test.core.id) && stepOf(run, test.core.id, state.session) !== "finished" ? [{ test, state }] : [];
  });
  return { id: owner.core.id, index: index + 1, total: ids.length, done: ids.length - left.length, minutes: aboutMinutes(runMinutes(left)[0]) };
}

/**
 * On a task's start page while the run takes it: which of the run's tasks
 * this is (from the second on, how many are done and the time left), and the
 * way back to the run's list, so the start does not feel like a page of its
 * own (#18). A run of one task has no list to go back to.
 */
export function RunContext() {
  const t = useT();
  const place = useRunPlace();
  if (place === null || place.total < 2) return null;
  return (
    <nav aria-label={t("std.next.label")} className={runStyles.next} data-run-context={place.id}>
      <p>
        {place.done === 0
          ? t("std.context.body", { index: place.index, total: place.total })
          : t("std.context.left", { done: place.done, total: place.total, minutes: place.minutes })}
      </p>
      <Link to={RUN_PATH} className={runStyles.nextLink}>
        {t("std.context.back")}
      </Link>
    </nav>
  );
}

/** True while the page shows a result kept in this browser: a finished task's, or the finished run's. */
function useResultShown(): boolean {
  const { path } = useRoute();
  const tests = useTests();
  const states = useTestStates();
  const { run } = useRun();
  const next = useNextInRun();
  if (run !== null && path === RUN_PATHS[run.plan]) return next === null;
  const owner = tests.find((test) => test.roles.resultPath === path);
  return owner !== undefined && states.find((s) => s.id === owner.core.id)?.session?.status === "finished";
}

export type FrameProps = {
  readonly children?: ReactNode;
};

/**
 * The shell once data has loaded. During a sitting the header and footer are
 * reduced, so practice or the test is not left by accident, and the footer
 * holds only "delete saved data", confirmed in a dialog. Under a result it
 * says how long the result stays, with the same button. Deleting goes to
 * the top page, which says so until the path next leaves it.
 */
export function Frame({ children }: FrameProps) {
  const t = useT();
  const { path } = useRoute();
  const tests = useTests();
  const states = useTestStates();
  const { deleteAll } = useAppState();
  const extraShown = useExtraShown();
  const sitting = isSitting(tests, states, path) || extraShown;
  const contributed = useContributionRecord().numbers.length > 0 && contributionAvailable();
  const inRunStart = useRunPlace() !== null;
  const resultShown = useResultShown();
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [shownPath, setShownPath] = useState(path);
  if (path !== shownPath) {
    setShownPath(path);
    if (path !== "/") setDeleted(false);
  }
  const opener = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef(false);

  // After a cancel, once the dialog has closed: back to the opener, or to the
  // page's heading when the sitting ended meanwhile and took the opener away.
  useEffect(() => {
    if (open || !restoreFocus.current) return;
    restoreFocus.current = false;
    const target = opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>("#main h1");
    target?.focus();
  }, [open]);

  function cancel() {
    restoreFocus.current = true;
    setOpen(false);
  }

  function confirm() {
    deleteAll();
    setDeleted(true);
    setOpen(false);
    navigate("/", { replace: true });
  }

  // Mounted (empty) for as long as a deletion can follow, so its text is announced.
  const status =
    sitting || resultShown || open || deleted ? (
      <p role="status" className={layout.frameStatus}>
        {deleted ? t("common.deleted") : ""}
      </p>
    ) : undefined;
  // Kept open if the sitting ends meanwhile (time running out), until the user answers it.
  const dialog =
    sitting || resultShown || open ? (
      <ConfirmDialog
        open={open}
        title={t("common.deleteConfirm.title")}
        body={t(contributed ? "common.deleteConfirm.body.contributed" : "common.deleteConfirm.body")}
        confirmLabel={t("common.deleteConfirm.confirm")}
        onCancel={cancel}
        onConfirm={confirm}
      />
    ) : undefined;
  const action = (
    <button
      type="button"
      className={buttonClass("secondary")}
      onClick={(event) => {
        // The very button pressed: the one under a result is not the footer's.
        opener.current = event.currentTarget;
        setOpen(true);
      }}
    >
      {t("common.deleteData")}
    </button>
  );
  return (
    <Shell sitting={sitting} hideStart={inRunStart || path === CONTRIBUTE_PATH} footerAction={action} status={status} dialog={dialog}>
      <RunNext />
      <RunContext />
      {children}
      {resultShown && (
        <section className={`${shared.section} ${layout.resultKept}`} aria-labelledby="result-kept" data-result-kept>
          <h2 id="result-kept" className={shared.sectionTitle}>
            {t("result.kept.heading")}
          </h2>
          <p>{t("result.kept.body", { resultDays: RESULT_DAYS })}</p>
          <div className={shared.actions}>{action}</div>
        </section>
      )}
    </Shell>
  );
}

/** The analytics question, below the frame and never during a sitting. */
function Consent() {
  const { path } = useRoute();
  const extraShown = useExtraShown();
  return <AnalyticsConsent hidden={isSitting(useTests(), useTestStates(), path) || extraShown} />;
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
