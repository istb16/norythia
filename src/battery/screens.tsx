import { Component, Suspense, use, useEffect, useState, type ReactNode, type ReactPromise } from "react";
import { useT } from "../i18n/index.ts";
import { NotFoundScreen } from "../screens/NotFoundScreen.tsx";
import { ScreenLoadErrorScreen } from "../screens/ScreenLoadErrorScreen.tsx";
import layout from "../components/layout/layout.module.css";
import type { AnyTestDefinition, TestScreens } from "./context.ts";

/** How long the fallback stays empty before it shows the loading text, so fast loads show nothing. */
export const LOADING_TEXT_DELAY_MS = 300;

/** A test's screens could not be fetched (a network error or a chunk gone after an update). */
export class ScreenLoadError extends Error {
  readonly testId: string;
  constructor(testId: string, options?: { readonly cause?: unknown }) {
    super(`the screens of test "${testId}" could not be loaded`, options);
    this.name = "ScreenLoadError";
    this.testId = testId;
  }
}

/**
 * A load's promise, marked with the fields React's `use()` reads, so a load
 * that has settled is read at once instead of suspending again.
 */
type TrackedPromise = Promise<TestScreens> & ReactPromise<TestScreens>;

type Entry =
  | { readonly status: "pending"; readonly promise: TrackedPromise }
  | { readonly status: "ready"; readonly promise: TrackedPromise; readonly screens: TestScreens }
  | { readonly status: "failed"; readonly promise: TrackedPromise; readonly error: ScreenLoadError };

const cache = new Map<AnyTestDefinition, Entry>();

/** Tests with a mounted boundary: only a failure seen there is kept, so entering the test again after any other failure tries once more. */
const mounted = new Map<AnyTestDefinition, number>();

/**
 * Starts loading `test`'s screens unless they are loaded, loading or failed,
 * and returns the cache entry. The loader runs at most once per entry.
 */
export function startScreens(test: AnyTestDefinition): Entry {
  const current = cache.get(test);
  if (current) return current;
  const promise: TrackedPromise = test.loadScreens().then(
    (screens) => {
      Object.assign(promise, { status: "fulfilled", value: screens });
      cache.set(test, { status: "ready", promise, screens });
      return screens;
    },
    (cause: unknown) => {
      const error = new ScreenLoadError(test.core.id, { cause });
      Object.assign(promise, { status: "rejected", reason: error });
      if ((mounted.get(test) ?? 0) > 0) cache.set(test, { status: "failed", promise, error });
      else if (cache.get(test)?.promise === promise) cache.delete(test);
      throw error;
    },
  );
  // A load started at boot may never be rendered (a redirect); its failure is
  // still reported through the cache, not as an unhandled rejection.
  promise.catch(() => undefined);
  const entry: Entry = { status: "pending", promise };
  cache.set(test, entry);
  return entry;
}

/**
 * At boot, starts the screens of the test that owns `path` (a direct load or
 * reload of one of its paths), before the data and the guard. Frame paths
 * and unknown paths start nothing.
 */
export function startScreensForPath(path: string, tests: readonly AnyTestDefinition[]): void {
  const owner = tests.find((test) => test.paths.includes(path));
  if (owner) startScreens(owner);
}

/** Forgets a failed load of `test`, so entering the test again tries once more. */
export function forgetFailedScreens(test: AnyTestDefinition): void {
  if (cache.get(test)?.status === "failed") cache.delete(test);
}

/** Loads the screens of `tests` and resolves when all are ready (tests render routes synchronously after this). */
export async function preloadScreens(tests: readonly AnyTestDefinition[]): Promise<void> {
  await Promise.all(
    tests.map((test) => {
      const entry = startScreens(test);
      return entry.status === "pending" ? entry.promise : undefined;
    }),
  );
}

/** Empties the cache (tests). */
export function resetScreens(): void {
  cache.clear();
  mounted.clear();
}

/**
 * The screen of `path`: at once when loaded, suspended while loading,
 * `ScreenLoadError` when failed. `use()` is called on every render, so a
 * render React replays after the load settles calls it as the first did.
 */
function TestPathScreen({ test, path }: { readonly test: AnyTestDefinition; readonly path: string }) {
  const screens = use(startScreens(test).promise);
  const Screen = Object.hasOwn(screens, path) ? screens[path] : undefined;
  return Screen ? <Screen key={path} /> : <NotFoundScreen key={path} />;
}

/**
 * Shown while a test's screens load: an empty live region at once, filled
 * with the loading text after `LOADING_TEXT_DELAY_MS`, in a box whose height
 * does not change.
 */
export function ScreenFallback() {
  const t = useT();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), LOADING_TEXT_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={layout.screenFallback}>
      <p role="status">{shown ? t("app.loading") : ""}</p>
    </div>
  );
}

type BoundaryProps = {
  readonly test: AnyTestDefinition;
  readonly onReload: () => void;
  readonly children?: ReactNode;
};

type BoundaryState = { readonly error: unknown };

/**
 * Catches `ScreenLoadError` of one test and shows the screen error; any
 * other error is thrown on. Leaving the test unmounts it and forgets the
 * failed load.
 */
class ScreenBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error };
  }

  override componentDidMount(): void {
    mounted.set(this.props.test, (mounted.get(this.props.test) ?? 0) + 1);
  }

  override componentWillUnmount(): void {
    const left = (mounted.get(this.props.test) ?? 1) - 1;
    if (left > 0) mounted.set(this.props.test, left);
    else mounted.delete(this.props.test);
    forgetFailedScreens(this.props.test);
  }

  override render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (!(error instanceof ScreenLoadError)) throw error;
    return <ScreenLoadErrorScreen onReload={this.props.onReload} />;
  }
}

export type TestRouteProps = {
  readonly test: AnyTestDefinition;
  readonly path: string;
  /** Reloads the page from the screen error; tests inject a stub. */
  readonly onReload?: () => void;
};

/** A path of `test` that its guard let through: its screen, loaded on demand. */
export function TestRoute({ test, path, onReload = () => window.location.reload() }: TestRouteProps) {
  return (
    <ScreenBoundary key={test.core.id} test={test} onReload={onReload}>
      <Suspense fallback={<ScreenFallback />}>
        <TestPathScreen test={test} path={path} />
      </Suspense>
    </ScreenBoundary>
  );
}
