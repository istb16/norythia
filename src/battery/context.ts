import { createContext, useContext, useMemo, type ComponentType } from "react";
import type { BaseSession, TestCore } from "../core/battery/types.ts";
import { useLocale, type Locale, type Translate } from "../i18n/index.ts";

/**
 * The paths of a test by role. The frame's guard follows them: start paths
 * are refused while another test is in progress, consent paths need the
 * test's session, finished paths a finished one.
 */
export interface TestRoles<S extends BaseSession = BaseSession> {
  readonly startPaths: readonly string[];
  readonly testPath: string;
  /** Where a finished sitting goes, and where the top page's "view result" link goes. */
  readonly resultPath: string;
  /** Paths that need the consent given on a start path (which creates the session). */
  readonly consentPaths: readonly string[];
  /** Paths that need a finished session. */
  readonly finishedPaths: readonly string[];
  /** The start path of the test's short form (#18), offered in the combined mode; absent when it has none. */
  readonly shortStartPath?: string;
  /** True when an unfinished session continues a finished one, so its finished paths go on in the test. */
  readonly continuing?: (session: S) => boolean;
}

/** A test's screens by path, as its screens module exports them. */
export type TestScreens = Readonly<Record<string, ComponentType>>;

/** The UI part of a test: its name, paths, screens loader, roles and top-page entry. */
export interface TestDefinition<S extends BaseSession = BaseSession, D = unknown> {
  readonly core: TestCore<S, D>;
  readonly name: (t: Translate) => string;
  /** The test's paths. Matrix keeps its legacy paths; a later test's are `/<id>` or below it. */
  readonly paths: readonly string[];
  /**
   * Addresses the test no longer serves, each mapped to one of its `paths`
   * that the frame redirects to (and guards there). They are not in `paths`,
   * so they load no screens.
   */
  readonly retiredPaths?: Readonly<Record<string, string>>;
  /**
   * Loads the test's screens, one per path (#74). Only the frame calls it, once
   * the guard has let a path of the test through (or at boot for a direct load
   * of one); a definition must never import its screens statically.
   */
  readonly loadScreens: () => Promise<TestScreens>;
  /**
   * The answering time of the test in whole minutes, shortest and longest form,
   * for the run's total (#18). Optional: a test without it is left out of the total.
   */
  readonly runMinutes?: (data: D) => readonly [number, number];
  readonly roles: TestRoles<S>;
  /** The start entries; ids inside start with `idPrefix`. */
  readonly TopEntry: ComponentType<{ readonly idPrefix: string }>;
  /** An optional note shown above the entries. */
  readonly TopNote?: ComponentType;
  /**
   * The display languages the test is shown in (#18); every language when
   * absent. In another language the test is left out of the lists, the runs
   * and the method page, and its paths say it is offered in these only.
   */
  readonly locales?: readonly Locale[];
}

/** A definition of any session and data type, as the registry holds them. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyTestDefinition = TestDefinition<any, any>;

export const TestsContext = createContext<readonly AnyTestDefinition[] | null>(null);

/** The registered tests, in registry order. */
export function useTests(): readonly AnyTestDefinition[] {
  const tests = useContext(TestsContext);
  if (tests === null) throw new Error("useTests must be used inside <TestsContext>");
  return tests;
}

/** True when `test` is shown in `locale`. */
export function shownIn(test: AnyTestDefinition, locale: Locale): boolean {
  return test.locales === undefined || test.locales.includes(locale);
}

/** The registered tests shown in the display language, in registry order (#18). */
export function useVisibleTests(): readonly AnyTestDefinition[] {
  const tests = useTests();
  const [locale] = useLocale();
  return useMemo(() => tests.filter((test) => shownIn(test, locale)), [tests, locale]);
}

/** Where a task of the standard mode's run starts: its shortest form (symbol coding has one form). */
export function runStartPath(test: Pick<AnyTestDefinition, "roles">): string {
  return test.roles.shortStartPath ?? test.roles.startPaths[0] ?? "/";
}
