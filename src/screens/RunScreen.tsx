import { useState, type ReactNode } from "react";
import { runStartPath, useVisibleTests, type AnyTestDefinition } from "../battery/context.ts";
import { Page } from "../components/layout/Page.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { Progress } from "../components/ui/Progress.tsx";
import { newRun, nextInRun, runIds, stepOf, type Run, type RunStep } from "../core/battery/run.ts";
import { useT, type MessageKey, type Translate } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useRun, useTestStates } from "./AppState.tsx";
import { runMinutes } from "./run/RunMinutes.tsx";
import styles from "./RunScreen.module.css";
import shared from "./screen.module.css";
import start from "./StartScreen.module.css";
import { TASK_LINES } from "./TopScreen.tsx";
import { TaskArt } from "./top/TopArt.tsx";

const STEP_KEYS = {
  todo: "run.step.todo",
  "in-progress": "run.step.inProgress",
  finished: "run.step.finished",
} as const satisfies Record<RunStep, MessageKey>;

/** The two checks given once for the whole run, before its first task (owner's decision 2026-12-21). */
const CONSENTS = ["start.consent.adult", "std.consent.unaided"] as const satisfies readonly MessageKey[];

type SlotState = ReturnType<typeof useTestStates>[number];
type Row = { readonly test: AnyTestDefinition; readonly state: SlotState };

/** Each visible test the run takes, with its state, in registry order. */
export function rowsOf(tests: readonly AnyTestDefinition[], states: readonly SlotState[]): Row[] {
  const ids = runIds(tests.map((test) => test.core.id));
  return tests.filter((test) => ids.includes(test.core.id)).flatMap((test) => {
    const state = states.find((s) => s.id === test.core.id);
    return state ? [{ test, state }] : [];
  });
}

type RunRowProps = {
  readonly row: Row;
  readonly run: Run;
  readonly next: boolean;
  /** True once the run's record exists, so the next task's start is offered on its row. */
  readonly begun: boolean;
  readonly t: Translate;
};

function RunRow({ row, run, next, begun, t }: RunRowProps) {
  const { test, state } = row;
  const id = test.core.id;
  const step = stepOf(run, id, state.session);
  const anyInProgress = state.otherInProgress || state.session?.status === "in-progress";
  // Each task's one line and the time of its shortest form (#18).
  const line = TASK_LINES[id];
  const minutes = test.runMinutes?.(state.data)?.[0];
  return (
    <li className={styles.row} data-run-row={id} data-run-step={step} aria-current={next && begun ? "step" : undefined}>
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
      {begun && <p data-run-state>{t(STEP_KEYS[step])}</p>}
      {begun && next && step === "in-progress" && (
        <div className={shared.actions}>
          <Button size="large" onClick={() => navigate(test.roles.testPath)}>
            {t("top.resume.continue")}
          </Button>
        </div>
      )}
      {/* A start replaces nothing: never offered while any test is in progress. */}
      {begun && next && step === "todo" && !anyInProgress && (
        <div className={shared.actions}>
          <Link to={runStartPath(test)} className={buttonClass("primary", "large")} data-run-start>
            {t("run.step.start")}
          </Link>
        </div>
      )}
      {begun && next && step === "todo" && anyInProgress && <p className={shared.muted}>{t("run.top.busy")}</p>}
      {step === "finished" && (
        <p className={shared.actions}>
          <span className={shared.muted}>{t("std.row.done")}</span>
          <Link to={test.roles.resultPath} className={shared.textLink}>
            {t("run.summary.toResult")}
          </Link>
        </p>
      )}
    </li>
  );
}

/**
 * Before the run begins: the two checks for the whole run and one start,
 * which records them and goes to the first task's start page (owner's
 * decision 2026-12-21). Nothing is offered while a test is in progress.
 */
function RunBegin({ first, busy }: { readonly first: AnyTestDefinition | undefined; readonly busy: boolean }) {
  const t = useT();
  const { startRun } = useRun();
  const [checked, setChecked] = useState<ReadonlySet<MessageKey>>(new Set());
  const ready = CONSENTS.every((key) => checked.has(key));
  if (busy) return <p className={shared.muted}>{t("run.top.busy")}</p>;

  function begin() {
    if (!ready || first === undefined) return;
    startRun(true);
    // Replaced, so the stack does not hold this page twice once the run comes back to it.
    navigate(runStartPath(first), { replace: true });
  }

  return (
    <section className={shared.section} aria-labelledby="run-begin" data-run-begin>
      <h2 id="run-begin" className={shared.sectionTitle}>
        {t("std.consent.heading")}
      </h2>
      <p>
        {t("start.notice.local")}
        {t("start.notice.separator")}
        <Link to="/privacy" className={shared.textLink}>
          {t("start.notice.privacyLink")}
        </Link>
      </p>
      <fieldset className={start.consent}>
        <legend className={start.legend}>{t("start.consent.legend")}</legend>
        {CONSENTS.map((key) => (
          <Checkbox
            key={key}
            name={key}
            label={t(key)}
            checked={checked.has(key)}
            onChange={(value) =>
              setChecked((prev) => {
                const nextSet = new Set(prev);
                if (value) nextSet.add(key);
                else nextSet.delete(key);
                return nextSet;
              })
            }
          />
        ))}
      </fieldset>
      <div className={shared.actions}>
        <Button size="large" disabled={!ready} onClick={begin} data-run-begin-button>
          {t("std.run.begin")}
        </Button>
      </div>
    </section>
  );
}

export type RunScreenProps = {
  /** Shown once every task of the run is finished: the composite. */
  readonly done?: ReactNode;
};

/**
 * The standard mode's run (#18): before it begins, the tasks, the two checks
 * and one start; while it runs, each task's state with the next one's start;
 * once every task is finished, the composite alone (`done`).
 */
export function RunScreen({ done: doneContent }: RunScreenProps) {
  const t = useT();
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run, endRun } = useRun();
  const rows = rowsOf(tests, states);
  // Before its record exists, the rows show as a run not yet begun.
  const shown = run ?? newRun(0);
  const next = nextInRun(shown, rows.map(({ test, state }) => ({ id: test.core.id, session: state.session })));
  const done = run !== null && next === null;
  const anyInProgress = states.some((s) => s.session?.status === "in-progress");
  const count = rows.length;
  const finishedCount = rows.filter(({ test, state }) => stepOf(shown, test.core.id, state.session) === "finished").length;

  if (done) {
    return (
      <Page title={t("std.run.doneTitle")}>
        <p role="status" data-run-done>
          {t("std.run.done")}
        </p>
        {doneContent}
      </Page>
    );
  }

  return (
    <Page title={t("std.run.title")}>
      <p className={shared.lead}>{t("std.run.lead", { count })}</p>
      <p className={shared.notice} data-run-not-comparable>
        {t("std.run.note")}
      </p>
      <p className={shared.muted} data-run-minutes>
        {t("std.run.minutes", { minutes: runMinutes(rows)[0] })}
      </p>
      <div data-run-progress>
        <Progress
          label={t("std.run.progressLabel")}
          text={t("std.run.progress", { done: finishedCount, total: count })}
          value={finishedCount}
          max={count}
        />
      </div>
      <ol className={styles.rows}>
        {rows.map((row) => (
          <RunRow key={row.test.core.id} row={row} run={shown} next={row.test.core.id === next} begun={run !== null} t={t} />
        ))}
      </ol>
      {run === null ? (
        <RunBegin first={rows.find(({ test }) => test.core.id === next)?.test} busy={anyInProgress} />
      ) : (
        <section className={shared.section}>
          <p className={shared.muted}>{t("run.end.note")}</p>
          <div className={shared.actions}>
            <Button variant="secondary" onClick={endRun}>
              {t("run.end")}
            </Button>
          </div>
        </section>
      )}
    </Page>
  );
}
