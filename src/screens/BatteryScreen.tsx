import { Component, Suspense, use, type ComponentType, type ReactNode } from "react";
import { useVisibleTests, type AnyTestDefinition } from "../battery/context.ts";
import { Page } from "../components/layout/Page.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { newRun, nextInRun, planIds, planOf, RUN_PATHS, stepOf, type Run, type RunPlan, type RunStep } from "../core/battery/run.ts";
import { MATRIX_CORE } from "../core/session/definition.ts";
import { formLength, maxFormMinutes } from "../core/session/engine.ts";
import { RESULT_TTL_MS, SESSION_TTL_MS } from "../config.ts";
import { useT, type MessageKey, type Translate } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState, useRun, useTestStates } from "./AppState.tsx";
import shared from "./screen.module.css";
import styles from "./BatteryScreen.module.css";
import top from "./TopScreen.module.css";
import { FORM_ENTRIES, TASK_LINES } from "./TopScreen.tsx";
import { RunMinutes, runMinutes } from "./run/RunMinutes.tsx";
import { TaskArt } from "./top/TopArt.tsx";
import { Progress } from "../components/ui/Progress.tsx";

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

const STEP_KEYS = {
  todo: "run.step.todo",
  "in-progress": "run.step.inProgress",
  finished: "run.step.finished",
} as const satisfies Record<RunStep, MessageKey>;

type SlotState = ReturnType<typeof useTestStates>[number];
type Row = { readonly test: AnyTestDefinition; readonly state: SlotState };

/** Each registered test the plan takes, with its state, in registry order. */
export function rowsOf(tests: readonly AnyTestDefinition[], states: readonly SlotState[], plan: RunPlan = "all"): Row[] {
  const ids = planIds(plan, tests.map((test) => test.core.id));
  return tests.filter((test) => ids.includes(test.core.id)).flatMap((test) => {
    const state = states.find((s) => s.id === test.core.id);
    return state ? [{ test, state }] : [];
  });
}

/** One load per test, so its summary is fetched once (with its screens' chunk). */
const summaries = new Map<AnyTestDefinition, Promise<Readonly<Record<"Summary", ComponentType>>>>();

function summaryPromise(
  test: AnyTestDefinition,
  load: () => Promise<ComponentType>,
): Promise<Readonly<Record<"Summary", ComponentType>>> {
  let promise = summaries.get(test);
  if (!promise) {
    promise = load().then((Summary) => ({ Summary }));
    summaries.set(test, promise);
  }
  return promise;
}

/** A finished test's values, loaded on demand; suspends while loading, throws when the load fails. */
function TestSummary({ test, load }: { readonly test: AnyTestDefinition; readonly load: () => Promise<ComponentType> }) {
  const loaded = use(summaryPromise(test, load));
  const Summary = loaded.Summary;
  return <Summary />;
}

type BoundaryProps = { readonly test: AnyTestDefinition; readonly children?: ReactNode };

/** A summary that could not be loaded leaves a note and the link to the result, never the whole page. */
class SummaryBoundary extends Component<BoundaryProps, { readonly failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(): void {
    // A failed load stays cached; drop it so the next visit tries again.
    summaries.delete(this.props.test);
  }

  override render() {
    return this.state.failed ? <SummaryFailed test={this.props.test} /> : this.props.children;
  }
}

function SummaryFailed({ test }: { readonly test: AnyTestDefinition }) {
  const t = useT();
  return (
    <p className={shared.muted} data-run-summary-failed>
      {t("run.summary.loadFailed")}{" "}
      <Link to={test.roles.resultPath} className={shared.textLink}>
        {t("run.summary.toResult")}
      </Link>
    </p>
  );
}

function SummaryLoading() {
  const t = useT();
  return <p className={shared.muted}>{t("run.summary.loading")}</p>;
}

type StartLinksProps = {
  readonly test: AnyTestDefinition;
  readonly idPrefix: string;
  readonly plan: RunPlan;
  /** Called as the start is followed, before the run's record exists (the standard mode's first task, #18). */
  readonly onStart?: (() => void) | undefined;
};

/**
 * The start links of the next test. The standard mode takes each task's
 * standard form (the code's `short`) with one start that does not name the
 * form (#18); every test's run offers the figural task's two forms, else the
 * test's one start path.
 */
function StartLinks({ test, idPrefix, plan, onStart }: StartLinksProps) {
  const t = useT();
  const { data } = useAppState();
  const [first] = test.roles.startPaths;
  if (plan === "combined") {
    return (
      <div className={shared.actions}>
        <Link to={test.roles.shortStartPath ?? first ?? "/"} className={buttonClass("primary", "large")} onClick={onStart} data-run-start>
          {t("run.step.start")}
        </Link>
      </div>
    );
  }
  if (test.core.id === MATRIX_CORE.id) {
    const entries = FORM_ENTRIES;
    return (
      <div className={top.forms}>
        {entries.map(({ mode, to, label, variant }) => (
          <div key={mode} className={top.form}>
            <Link to={to} className={buttonClass(variant)} aria-describedby={`${idPrefix}-form-${mode}`}>
              {t(label)}
            </Link>
            <p id={`${idPrefix}-form-${mode}`} className={shared.muted}>
              {t("top.form.note", {
                version: t(`form.${mode}.name`),
                count: formLength(data, mode),
                maxMinutes: maxFormMinutes(data, mode),
              })}
            </p>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className={shared.actions}>
      <Link to={first ?? "/"} className={buttonClass("primary", "large")}>
        {t("run.step.start")}
      </Link>
    </div>
  );
}

type RunRowProps = {
  readonly row: Row;
  readonly run: Run;
  readonly next: boolean;
  readonly t: Translate;
  readonly onStart?: (() => void) | undefined;
};

function RunRow({ row, run, next, t, onStart }: RunRowProps) {
  const plan = planOf(run);
  const { test, state } = row;
  const id = test.core.id;
  const step = stepOf(run, id, state.session);
  const { loadSummary } = test;
  const anyInProgress = state.otherInProgress || state.session?.status === "in-progress";
  // The standard mode takes each task's shortest form: its one line and that form's time (#18).
  const line = TASK_LINES[id];
  const minutes = test.runMinutes?.(state.data)?.[0];
  return (
    <li className={styles.row} data-run-row={id} data-run-step={step} aria-current={next ? "step" : undefined}>
      {plan === "combined" ? (
        <div className={styles.rowHead}>
          <TaskArt id={id} />
          <div className={styles.rowTitle}>
            <h2 id={`run-${id}-name`} className={shared.sectionTitle}>
              {test.name(t)}
            </h2>
            {(line !== undefined || minutes !== undefined) && (
              <p className={shared.muted} data-run-row-about>
                {line !== undefined && minutes !== undefined
                  ? t("std.row.about", { line: t(line), minutes })
                  : line !== undefined
                    ? t(line)
                    : t("std.row.minutes", { minutes: minutes ?? 0 })}
              </p>
            )}
          </div>
        </div>
      ) : (
        <h2 id={`run-${id}-name`} className={shared.sectionTitle}>
          {test.name(t)}
        </h2>
      )}
      <p data-run-state>{t(STEP_KEYS[step])}</p>
      {next && (
        <p data-run-next-step>
          <strong>{t("run.step.next")}</strong>
        </p>
      )}
      {next && step === "in-progress" && (
        <div className={shared.actions}>
          <Button size="large" onClick={() => navigate(test.roles.testPath)}>
            {t("top.resume.continue")}
          </Button>
        </div>
      )}
      {/* A start replaces nothing: never offered while any test is in progress. */}
      {next && step === "todo" && !anyInProgress && <StartLinks test={test} idPrefix={`run-${id}`} plan={plan} onStart={onStart} />}
      {next && step === "todo" && anyInProgress && <p className={shared.muted}>{t("run.top.busy")}</p>}
      {/* The standard mode lists each task's value with the composite, so its rows stay short (#18). */}
      {step === "finished" && plan === "combined" && (
        <p className={shared.actions}>
          <span className={shared.muted}>{t("std.row.done")}</span>
          <Link to={test.roles.resultPath} className={shared.textLink}>
            {t("run.summary.toResult")}
          </Link>
        </p>
      )}
      {step === "finished" &&
        plan !== "combined" &&
        (loadSummary ? (
          <SummaryBoundary test={test}>
            <Suspense fallback={<SummaryLoading />}>
              <TestSummary test={test} load={loadSummary} />
            </Suspense>
          </SummaryBoundary>
        ) : (
          <p>
            <Link to={test.roles.resultPath} className={shared.textLink}>
              {t("run.summary.toResult")}
            </Link>
          </p>
        ))}
    </li>
  );
}

/** The words of each plan's page. */
const PLAN_TEXT = {
  all: { title: "run.title", doneTitle: "run.summary.title", lead: "run.lead", notice: "run.notComparable", other: "run.other.combined" },
  combined: { title: "std.run.title", doneTitle: "std.run.doneTitle", lead: "std.run.lead", notice: "std.run.note", other: "std.run.other" },
} as const satisfies Record<RunPlan, Record<string, MessageKey>>;

export type RunScreenProps = {
  readonly plan: RunPlan;
  /** Shown above the rows once every test of the plan is finished (the combined mode's composite). */
  readonly done?: ReactNode;
};

/**
 * The run of the tests (#18): before it begins, what it is and how to begin;
 * while it runs, each test's state with the next one's start; once every
 * test is finished, their values side by side. For every test (`/battery`)
 * the values are never added up, averaged or compared; the combined mode
 * (`/combined`) takes the composite's tasks and adds `done`. A run of the
 * other plan is named with its page and can be ended here.
 */
export function RunScreen({ plan, done: doneContent }: RunScreenProps) {
  const t = useT();
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run, startRun, endRun } = useRun();
  const rows = rowsOf(tests, states, plan);
  const own = run !== null && planOf(run) === plan ? run : null;
  // The standard mode needs no start of its own (#18): before its record exists, its rows show as a
  // run not yet begun, and the first task's start begins the record.
  const shown = own ?? (plan === "combined" && run === null ? newRun(0, plan) : null);
  const next = shown ? nextInRun(shown, rows.map(({ test, state }) => ({ id: test.core.id, session: state.session }))) : null;
  const done = own !== null && next === null;
  const anyInProgress = states.some((s) => s.session?.status === "in-progress");
  const count = rows.length;
  const text = PLAN_TEXT[plan];
  // The standard mode's result stands alone once every task is done (#18): its card lists each task.
  const resultOnly = plan === "combined" && done;
  const finishedCount = shown ? rows.filter(({ test, state }) => stepOf(shown, test.core.id, state.session) === "finished").length : 0;

  return (
    <Page title={t(done ? text.doneTitle : text.title)}>
      {!resultOnly && <p className={shared.lead}>{t(text.lead, { count })}</p>}
      {!resultOnly && (
        <p className={shared.notice} data-run-not-comparable>
          {t(text.notice)}
        </p>
      )}
      {/* The combined mode takes each task's shortest form, so its time is the shortest total. */}
      {resultOnly ? null : plan === "combined" ? (
        <p className={shared.muted} data-run-minutes>
          {t("std.run.minutes", { minutes: runMinutes(rows)[0] })}
        </p>
      ) : (
        <RunMinutes rows={rows} />
      )}
      {plan !== "combined" && (
        <p className={shared.muted} data-run-keep>
          {t("run.keep", { sessionHours: SESSION_TTL_MS / MS_PER_HOUR, resultMinutes: RESULT_TTL_MS / MS_PER_MINUTE })}
        </p>
      )}

      {run !== null && own === null ? (
        <section className={shared.section} data-run-other>
          <p>{t(text.other)}</p>
          <div className={shared.actions}>
            <Link to={RUN_PATHS[planOf(run)]} className={buttonClass()}>
              {t("run.top.continue")}
            </Link>
            <Button variant="secondary" onClick={endRun}>
              {t("run.end")}
            </Button>
          </div>
        </section>
      ) : shown === null ? (
        <section className={shared.section} data-run-none>
          <p>{t("run.none")}</p>
          {anyInProgress ? (
            <p className={shared.muted}>{t("run.top.busy")}</p>
          ) : (
            <div className={shared.actions}>
              <Button size="large" onClick={() => startRun(plan)}>
                {t("run.start")}
              </Button>
            </div>
          )}
        </section>
      ) : (
        <>
          {done && (
            <p role="status" data-run-done>
              {plan === "combined" ? t("std.run.done") : t("run.done", { count })}
            </p>
          )}
          {done && doneContent}
          {plan === "combined" && !resultOnly && (
            <div data-run-progress>
              <Progress
                label={t("std.run.progressLabel")}
                text={t("std.run.progress", { done: finishedCount, total: count })}
                value={finishedCount}
                max={count}
              />
            </div>
          )}
          {!resultOnly && (
            <ol className={styles.rows}>
              {rows.map((row) => (
                <RunRow
                  key={row.test.core.id}
                  row={row}
                  run={shown}
                  next={row.test.core.id === next}
                  t={t}
                  onStart={own === null ? () => startRun(plan) : undefined}
                />
              ))}
            </ol>
          )}
          {own !== null && (
            <section className={shared.section}>
              <p className={shared.muted}>{t("run.end.note")}</p>
              <div className={shared.actions}>
                <Button variant="secondary" onClick={endRun}>
                  {t("run.end")}
                </Button>
              </div>
            </section>
          )}
        </>
      )}
    </Page>
  );
}

/** Every registered test in a row (#18). */
export function BatteryScreen() {
  return <RunScreen plan="all" />;
}
