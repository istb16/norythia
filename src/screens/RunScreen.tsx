import { useState, type ReactNode } from "react";
import { runStartPath, useVisibleTests, type AnyTestDefinition } from "../battery/context.ts";
import { Page } from "../components/layout/Page.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { ConfirmDialog } from "../components/ui/ConfirmDialog.tsx";
import { Progress } from "../components/ui/Progress.tsx";
import { SESSION_TTL_MS } from "../config.ts";
import { beginContribution, contributionAvailable, useContribution } from "../contribution/contribution.ts";
import { ContributionOffer } from "../contribution/ContributionOffer.tsx";
import { ContributionResult } from "../contribution/ContributionResult.tsx";
import { useSendingText } from "../contribution/texts.ts";
import { CONTRIBUTE_EXTRA_PATH, CONTRIBUTE_PATH, newRun, nextInRun, RUN_PATHS, runIds, stepOf, type Run, type RunPlan, type RunStep } from "../core/battery/run.ts";
import { extrasDue } from "../core/contribution/document.ts";
import { recentCompletion } from "../core/session/storage.ts";
import { useT, type MessageKey, type Translate } from "../i18n/index.ts";
import { Link, navigate, Redirect } from "../router/router.tsx";
import { useAppState, useRun, useTestStates } from "./AppState.tsx";
import { aboutMinutes, runMinutes } from "./run/RunMinutes.tsx";
import styles from "./RunScreen.module.css";
import shared from "./screen.module.css";
import start from "./StartScreen.module.css";
import { entriesOf, TASK_LINES, type Entry } from "./TopScreen.tsx";
import { TaskArt } from "./top/TopArt.tsx";

const MS_PER_HOUR = 3_600_000;

const STEP_KEYS = {
  todo: "run.step.todo",
  "in-progress": "run.step.inProgress",
  finished: "run.step.finished",
} as const satisfies Record<RunStep, MessageKey>;

/** The two checks given once for the whole run, before its first task (owner's decision 2026-12-21). */
const CONSENTS = ["start.consent.adult", "std.consent.unaided"] as const satisfies readonly MessageKey[];

type SlotState = ReturnType<typeof useTestStates>[number];

/** Each visible test a run of `plan` takes, with its state, in registry order. */
export function rowsOf(tests: readonly AnyTestDefinition[], states: readonly SlotState[], plan: RunPlan): Entry[] {
  const ids = runIds(tests.map((test) => test.core.id), plan);
  return entriesOf(tests.filter((test) => ids.includes(test.core.id)), states);
}

type RunRowProps = {
  readonly row: Entry;
  readonly run: Run;
  readonly next: boolean;
  readonly t: Translate;
};

function RunRow({ row, run, next, t }: RunRowProps) {
  const { test, state } = row;
  const id = test.core.id;
  const step = stepOf(run, id, state.session);
  const anyInProgress = state.otherInProgress || state.session?.status === "in-progress";
  // Each task's one line and the time of its shortest form (#18).
  const line = TASK_LINES[id];
  const minutes = test.runMinutes?.(state.data)?.[0];
  return (
    <li className={styles.row} data-run-row={id} data-run-step={step} aria-current={next ? "step" : undefined}>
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
      <p data-run-state>{t(STEP_KEYS[step])}</p>
      {next && step === "in-progress" && (
        <div className={shared.actions}>
          <Button size="large" onClick={() => navigate(test.roles.testPath)}>
            {t("top.resume.continue")}
          </Button>
        </div>
      )}
      {/* A start replaces nothing: never offered while any test is in progress. */}
      {next && step === "todo" && !anyInProgress && (
        <div className={shared.actions}>
          <Link to={runStartPath(test)} className={buttonClass("primary", "large")} data-run-start>
            {t("run.step.start")}
          </Link>
        </div>
      )}
      {next && step === "todo" && anyInProgress && <p className={shared.muted}>{t("run.top.busy")}</p>}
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
function RunBegin({ plan, first, busy }: { readonly plan: RunPlan; readonly first: AnyTestDefinition | undefined; readonly busy: boolean }) {
  const t = useT();
  const { startRun } = useRun();
  const [checked, setChecked] = useState<ReadonlySet<MessageKey>>(new Set());
  const ready = CONSENTS.every((key) => checked.has(key));
  const sendingText = useSendingText();
  // Answers of a retake are never sent, so it is not asked then.
  const [offered] = useState(() => contributionAvailable() && recentCompletion(Date.now()) === null);
  const [contribute, setContribute] = useState(false);
  if (busy) return <p className={shared.muted}>{t("run.top.busy")}</p>;

  function begin() {
    if (!ready || first === undefined) return;
    startRun(true, plan);
    // Replaced, so the stack does not hold this page twice once the run comes back to it.
    const contributing = offered && contribute && beginContribution();
    navigate(contributing ? CONTRIBUTE_PATH : runStartPath(first), { replace: true });
  }

  return (
    <section className={shared.section} aria-label={t("std.consent.heading")} data-run-begin>
      <p data-run-conditions>{t("std.run.conditions")}</p>
      <fieldset className={start.consent}>
        <legend className={start.legend}>{t("std.consent.heading")}</legend>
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
      {offered && <ContributionOffer checked={contribute} onChange={setContribute} />}
      <div className={shared.actions}>
        <Button size="large" disabled={!ready} onClick={begin} data-run-begin-button>
          {t("std.run.begin")}
        </Button>
      </div>
      <p className={shared.muted}>
        {sendingText("start.notice.local")}
        {t("start.notice.separator")}
        <Link to="/privacy" className={shared.textLink}>
          {t("start.notice.privacyLink")}
        </Link>
      </p>
    </section>
  );
}

/**
 * On the finished run: back to the top page, where the mode is chosen. The
 * result stays for days, so without this there would be no way to start
 * again; it asks first, as this result page is gone afterwards.
 */
function TakeAgain() {
  const t = useT();
  const { endRun } = useRun();
  const [open, setOpen] = useState(false);

  function again() {
    endRun();
    navigate("/", { replace: true });
  }

  return (
    <div className={shared.actions} data-run-again>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t("std.run.again")}
      </Button>
      <ConfirmDialog
        open={open}
        title={t("std.run.again.title")}
        body={t("std.run.again.body")}
        confirmLabel={t("std.run.again")}
        onCancel={() => setOpen(false)}
        onConfirm={again}
      />
    </div>
  );
}

export type RunScreenProps = {
  /** The mode this page is for. */
  readonly plan: RunPlan;
  /** The line before the run begins; by default the number of tasks and their time. */
  readonly lead?: string;
  /** The line once every task is finished. */
  readonly doneText?: string;
  /** Shown once every task of the run is finished: its result. */
  readonly done?: ReactNode;
};

const TITLES = { simple: "std.simple.title", combined: "std.run.title" } as const satisfies Record<RunPlan, MessageKey>;

/**
 * A mode's run (#18): before it begins, one line about it, the two
 * checks and one start, without the tasks (the top page shows them; owner's
 * decision 2026-12-25); while it runs, each task's state with the next one's start;
 * once every task is finished, its result alone (`done`). There is one run at a
 * time: while it is of the other mode, this page leads to that mode's.
 */
export function RunScreen({ plan, lead, doneText, done: doneContent }: RunScreenProps) {
  const t = useT();
  const tests = useVisibleTests();
  const states = useTestStates();
  const { run, endRun } = useRun();
  const { data, session } = useAppState();
  const contribution = useContribution(run);
  const rows = rowsOf(tests, states, plan);
  // Before its record exists, the rows show as a run not yet begun.
  const shown = run ?? newRun(0, false, plan);
  const next = nextInRun(shown, rows.map(({ test, state }) => ({ id: test.core.id, session: state.session })));
  const done = run !== null && next === null;
  const anyInProgress = states.some((s) => s.session?.status === "in-progress");
  const count = rows.length;
  const finishedCount = rows.filter(({ test, state }) => stepOf(shown, test.core.id, state.session) === "finished").length;

  if (run !== null && run.plan !== plan) return <Redirect to={RUN_PATHS[run.plan]} />;

  if (done && extrasDue(contribution, session, data)) return <Redirect to={CONTRIBUTE_EXTRA_PATH} />;

  if (done) {
    return (
      <Page title={t("std.run.doneTitle")}>
        <p role="status" data-run-done>
          {doneText ?? t("std.run.done")}
        </p>
        {doneContent}
        <ContributionResult />
        <TakeAgain />
      </Page>
    );
  }

  if (run === null) {
    return (
      <Page title={t(TITLES[plan])}>
        <p className={shared.lead} data-run-minutes>
          {lead ?? t("std.run.lead", { count, minutes: aboutMinutes(runMinutes(rows)[0]), sessionHours: SESSION_TTL_MS / MS_PER_HOUR })}
        </p>
        <RunBegin plan={plan} first={rows.find(({ test }) => test.core.id === next)?.test} busy={anyInProgress} />
      </Page>
    );
  }

  return (
    <Page title={t(TITLES[plan])}>
      {count > 1 && (
        <div data-run-progress>
          <Progress
            label={t("std.run.progressLabel")}
            text={t("std.run.progress", { done: finishedCount, total: count })}
            value={finishedCount}
            max={count}
          />
        </div>
      )}
      <ol className={styles.rows}>
        {rows.map((row) => (
          <RunRow key={row.test.core.id} row={row} run={run} next={row.test.core.id === next} t={t} />
        ))}
      </ol>
      <section className={shared.section}>
        {plan === "combined" ? (
          <p className={shared.muted}>{t("run.end.note")}</p>
        ) : (
          anyInProgress && <p className={shared.muted}>{t("std.simple.end.note", { sessionHours: SESSION_TTL_MS / MS_PER_HOUR })}</p>
        )}
        <div className={shared.actions}>
          <Button variant="secondary" onClick={endRun}>
            {t(plan === "combined" ? "run.end" : "std.simple.end")}
          </Button>
        </div>
      </section>
    </Page>
  );
}
