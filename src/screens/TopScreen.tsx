import { Page } from "../components/layout/Page.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { useVisibleTests, type AnyTestDefinition } from "../battery/context.ts";
import { useSendingText } from "../contribution/texts.ts";
import { defaultReference, showsDeviation } from "../core/norms/norms.ts";
import { formLength, maxFormMinutes, type SessionMode } from "../core/session/engine.ts";
import { useLocale, useT, type MessageKey, type Translate } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState, useRun, useTestStates } from "./AppState.tsx";
import { aboutMinutes, runMinutes } from "./run/RunMinutes.tsx";
import { RUN_PATHS, runIds, runTakes } from "../core/battery/run.ts";
import { referenceName } from "./format.ts";
import shared from "./screen.module.css";
import styles from "./TopScreen.module.css";
import { HeroArt, HeroPattern, StepArt, TaskArt } from "./top/TopArt.tsx";

/** The two entries: the standard form first and as the primary action. */
const FORM_ENTRIES: readonly {
  readonly mode: SessionMode;
  readonly to: string;
  readonly label: MessageKey;
  readonly variant: "primary" | "secondary";
}[] = [
  { mode: "standard", to: "/start", label: "top.start", variant: "primary" },
  { mode: "short", to: "/start/short", label: "top.startShort", variant: "secondary" },
];

/** The matrix test's start entries, the comparison of the forms and the link to the method. */
export function MatrixTopEntry({ idPrefix }: { readonly idPrefix: string }) {
  const t = useT();
  const { data } = useAppState();
  return (
    <>
      <div className={styles.forms}>
        {FORM_ENTRIES.map(({ mode, to, label, variant }) => (
          <div key={mode} className={styles.form}>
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
      <p>{t("top.form.compare")}</p>
      <div className={shared.actions}>
        <Link to="/about" className={shared.textLink}>
          {t("top.about")}
        </Link>
      </div>
    </>
  );
}

/** The note on the estimated reference values of the matrix test, when its scale has norms. */
export function MatrixTopNote() {
  const t = useT();
  const [locale] = useLocale();
  const { data } = useAppState();
  const norms = data.scale.norms;
  const reference = norms ? defaultReference(norms, locale) : null;
  if (!norms || !reference) return null;
  return (
    <p data-norm-note>
      {[
        t("norm.top.note"),
        t("norm.top.default", { reference: referenceName(t, reference) }),
        norms.references.length > 1 ? t("norm.top.switch") : null,
        showsDeviation(reference, locale) ? t("norm.top.deviation", { reference: referenceName(t, reference) }) : null,
      ]
        .filter((sentence) => sentence !== null)
        .join(t("norm.top.separator"))}
      {t("norm.top.separator")}
      <Link to="/sources" className={shared.textLink}>
        {t("norm.top.link")}
      </Link>
    </p>
  );
}

type SlotState = ReturnType<typeof useTestStates>[number];
export type Entry = { readonly test: AnyTestDefinition; readonly state: SlotState };

/** Each registered test with its state, in registry order. */
export function entriesOf(tests: readonly AnyTestDefinition[], states: readonly SlotState[]): Entry[] {
  return tests.flatMap((test) => {
    const state = states.find((s) => s.id === test.core.id);
    return state ? [{ test, state }] : [];
  });
}

function Notices({ state, t }: { readonly state: SlotState; readonly t: Translate }) {
  return (
    <>
      {state.sessionDiscarded && (
        <p className={shared.notice} role="status">
          {t("notice.sessionDiscarded")}
        </p>
      )}
      {state.resultExpired && (
        <p className={shared.notice} role="status">
          {t("notice.resultExpired")}
        </p>
      )}
    </>
  );
}

/** One registered test: today's top page. */
export function SingleTest({ test, state }: { readonly test: AnyTestDefinition; readonly state: SlotState }) {
  const t = useT();
  const inProgress = state.session?.status === "in-progress";
  const finished = state.session?.status === "finished";
  const { TopEntry, TopNote, roles } = test;
  return (
    <>
      {TopNote && <TopNote />}

      <Notices state={state} t={t} />

      {inProgress && (
        <section className={shared.section} aria-labelledby="top-resume">
          <h2 id="top-resume" className={shared.sectionTitle}>
            {t("top.resume.heading")}
          </h2>
          <p>{t("top.resume.body")}</p>
          <div className={shared.actions}>
            <Button size="large" onClick={() => navigate(roles.testPath)}>{t("top.resume.continue")}</Button>
            <Button variant="secondary" onClick={state.discardSession}>
              {t("top.resume.discard")}
            </Button>
          </div>
        </section>
      )}

      {finished && (
        <section className={shared.section} aria-labelledby="top-result">
          <h2 id="top-result" className={shared.sectionTitle}>
            {t("top.result.heading")}
          </h2>
          <div className={shared.actions}>
            <Link to={roles.resultPath} className={buttonClass("secondary")}>
              {t("top.result.view")}
            </Link>
          </div>
        </section>
      )}

      {!inProgress && <TopEntry idPrefix="top" />}
    </>
  );
}

/**
 * Two or more tests. While any test is in progress only the resume sections
 * are shown; otherwise one card per test. Ids carry the test id, and the
 * continue, discard and view-result controls are named with the test name.
 */
export function SeveralTests({ entries }: { readonly entries: readonly Entry[] }) {
  const t = useT();
  const running = entries.filter(({ state }) => state.session?.status === "in-progress");
  const hasNotices = (state: SlotState) => state.sessionDiscarded || state.resultExpired;

  if (running.length > 0) {
    return (
      <>
        {entries
          .filter(({ state }) => state.session?.status !== "in-progress" && hasNotices(state))
          .map(({ test, state }) => {
            const id = test.core.id;
            return (
              <section key={id} className={shared.section} aria-labelledby={`top-${id}-name`}>
                <h2 id={`top-${id}-name`} className={shared.sectionTitle}>
                  {test.name(t)}
                </h2>
                <Notices state={state} t={t} />
              </section>
            );
          })}
        {running.map(({ test, state }) => {
          const id = test.core.id;
          return (
            <section key={id} className={shared.section} aria-labelledby={`top-${id}-name`} data-resume={id}>
              <h2 id={`top-${id}-name`} className={shared.sectionTitle}>
                {test.name(t)}
              </h2>
              <Notices state={state} t={t} />
              <h3 id={`top-${id}-resume`}>{t("top.resume.heading")}</h3>
              <p>{t("top.resume.body")}</p>
              <div className={shared.actions}>
                <Button
                  id={`top-${id}-continue`}
                  aria-labelledby={`top-${id}-continue top-${id}-name`}
                  onClick={() => navigate(test.roles.testPath)}
                >
                  {t("top.resume.continue")}
                </Button>
                <Button
                  id={`top-${id}-discard`}
                  aria-labelledby={`top-${id}-discard top-${id}-name`}
                  variant="secondary"
                  onClick={state.discardSession}
                >
                  {t("top.resume.discard")}
                </Button>
              </div>
            </section>
          );
        })}
      </>
    );
  }

  return (
    <>
      {entries.map(({ test, state }) => {
        const id = test.core.id;
        const { TopEntry, TopNote, roles } = test;
        return (
          <section key={id} className={shared.section} aria-labelledby={`top-${id}-name`} data-test-card={id}>
            <h2 id={`top-${id}-name`} className={shared.sectionTitle}>
              {test.name(t)}
            </h2>
            {TopNote && <TopNote />}
            <Notices state={state} t={t} />
            {state.session?.status === "finished" && (
              <div className={shared.actions}>
                <Link
                  id={`top-${id}-result`}
                  to={roles.resultPath}
                  className={buttonClass("secondary")}
                  aria-labelledby={`top-${id}-result top-${id}-name`}
                >
                  {t("top.result.view")}
                </Link>
              </div>
            )}
            <TopEntry idPrefix={`top-${id}`} />
          </section>
        );
      })}
    </>
  );
}

/** The logo mark: a 3×3 grid of dots whose last cell is an outline, completed by inference. */
function HeroMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 16 16" aria-hidden="true" focusable="false" data-hero-mark>
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) =>
          row === 2 && col === 2 ? (
            <circle key="last" cx="13" cy="13" r="1.25" fill="none" stroke="currentColor" strokeWidth="1" />
          ) : (
            <circle key={`${row}${col}`} cx={3 + col * 5} cy={3 + row * 5} r="1.75" fill="currentColor" />
          ),
        ),
      )}
    </svg>
  );
}

/** The three points under the start: results right away, nothing sent, no sign-up. */
const POINTS = [
  ["std.point.quick.title", "std.point.quick.body", "M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13ZM8 4v4l2.5 1.5"],
  ["std.point.private.title", "std.point.private.body", "M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.5 7h9v6.5h-9Z"],
  ["std.point.free.title", "std.point.free.body", "M3 8.5l3 3l7-7"],
] as const satisfies readonly (readonly [MessageKey, MessageKey, string])[];

/** Each task's one line in plain words on the top page and the standard mode's rows, by the task's id. */
export const TASK_LINES: Readonly<Record<string, MessageKey>> = {
  matrix: "std.task.matrix",
  "symmetry-span": "std.task.symmetrySpan",
  "mental-rotation": "std.task.mentalRotation",
  "symbol-coding": "std.task.symbolCoding",
  vocabulary: "std.task.vocabulary",
};

/** The three steps: start, answer the tasks, see the result. */
const STEPS = [
  ["std.step.start.title", "std.step.start.body"],
  ["std.step.tasks.title", "std.step.tasks.body"],
  ["std.step.result.title", "std.step.result.body"],
] as const satisfies readonly (readonly [MessageKey, MessageKey])[];

/**
 * The top page (#18, owner's decisions 2026-12-17 and 2026-12-25): the
 * estimated IQ test is the way to take it, in the simple or the normal mode.
 * The band holds the name, the catch and the two modes with what each takes
 * (or the one way on while a run exists) with a picture; then three points, the tasks with their pictures,
 * the steps and two links, in plain words; the explanation and each task on
 * its own are one link away. While a test is in progress, its continue and
 * discard come first and no new start is offered.
 */
export function TopScreen() {
  const t = useT();
  const sendingText = useSendingText();
  const tests = useVisibleTests();
  const entries = entriesOf(tests, useTestStates());
  const { run, endRun } = useRun();
  const ids = runIds(entries.map(({ test }) => test.core.id), "combined");
  const combined = entries.filter(({ test }) => ids.includes(test.core.id));
  const { data } = useAppState();
  const simple = entries.filter(({ test }) => runTakes(test.core.id, "simple"));
  const running = entries.some(({ state }) => state.session?.status === "in-progress");
  // The simple mode has one task: while it is in progress, its page would only repeat the same button.
  const current = run?.plan === "simple" ? simple.find(({ state }) => state.session?.status === "in-progress") : undefined;
  // Discarding the simple mode's only task ends the mode too, so the choice of modes comes back.
  const resumable = entries.map((entry) =>
    entry === current
      ? {
          ...entry,
          state: {
            ...entry.state,
            discardSession: () => {
              entry.state.discardSession();
              endRun();
            },
          },
        }
      : entry,
  );

  const hero = (
    <>
      <HeroPattern />
      <section className={styles.heroBody} aria-label={t("std.hero.title")} data-top-hero>
        <HeroMark />
        <p className={styles.catch}>{t("std.hero.catch")}</p>
        {run !== null ? (
          <div className={styles.heroActions}>
            <Link to={current?.test.roles.testPath ?? RUN_PATHS[run.plan]} className={`${buttonClass("primary", "large")} ${styles.big}`} data-top-start>
              {t(run.finishedAt !== null ? "std.hero.result" : "std.hero.continue")}
            </Link>
          </div>
        ) : running ? (
          <p className={styles.busy} data-top-busy>
            {t("std.hero.busy")}
          </p>
        ) : (
          <div role="group" aria-labelledby="top-modes" className={styles.modes} data-top-modes>
            <p id="top-modes" className={styles.meta}>
              {t("std.mode.choose")}
            </p>
            <Link to={RUN_PATHS.simple} className={styles.mode} data-top-mode="simple">
              <strong>{t("std.simple.title")}</strong>
              <span>{t("std.simple.meta", { count: formLength(data, "short"), minutes: runMinutes(simple)[0] })}</span>
            </Link>
            <Link to={RUN_PATHS.combined} className={styles.mode} data-top-mode="combined">
              <strong>{t("std.run.title")}</strong>
              <span>{t("std.hero.meta", { count: combined.length, minutes: aboutMinutes(runMinutes(combined)[0]) })}</span>
            </Link>
          </div>
        )}
      </section>
      <div className={styles.heroArt}>
        <HeroArt />
      </div>
    </>
  );

  return (
    <Page title={t("std.hero.title")} documentTitle={t("app.tagline")} className={styles.topPage} lead={hero} leadClassName={styles.hero}>

      {running ? (
        <SeveralTests entries={resumable} />
      ) : (
        entries.map(({ test, state }) => <Notices key={test.core.id} state={state} t={t} />)
      )}

      <ul className={styles.points} data-top-points>
        {POINTS.map(([title, body, path]) => (
          <li key={title} className={styles.point}>
            <svg className={styles.pointIcon} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <strong>{sendingText(title)}</strong>
            <span>{sendingText(body)}</span>
          </li>
        ))}
      </ul>

      <section className={styles.block} aria-labelledby="top-tasks" data-top-tasks>
        <h2 id="top-tasks" className={shared.sectionTitle}>
          {t("std.tasks.heading")}
        </h2>
        <p className={shared.muted}>{t("std.tasks.modes")}</p>
        <ol className={styles.taskList}>
          {combined.map(({ test }, i) => {
            const line = TASK_LINES[test.core.id];
            return (
              <li key={test.core.id} className={styles.task} data-top-task={test.core.id}>
                <TaskArt id={test.core.id} />
                <span className={styles.taskText}>
                  <span className={styles.taskName}>
                    <span className={styles.taskNumber} aria-hidden="true">
                      {i + 1}
                    </span>
                    {test.name(t)}
                  </span>
                  {line && <span className={styles.taskLine}>{t(line)}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className={styles.block} aria-labelledby="top-steps" data-top-steps>
        <h2 id="top-steps" className={shared.sectionTitle}>
          {t("std.steps.heading")}
        </h2>
        <ol className={styles.steps}>
          {STEPS.map(([title, body], i) => (
            <li key={title} className={styles.step} data-top-step={i + 1}>
              <StepArt index={i} />
              <strong>
                <span className={styles.stepNumber}>{i + 1}</span> {t(title)}
              </strong>
              <span className={styles.stepBody}>{t(body)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.block} aria-labelledby="top-more" data-top-more>
        <h2 id="top-more" className={shared.sectionTitle}>
          {t("std.more.heading")}
        </h2>
        <div className={styles.moreGrid}>
          <Link to="/guide" className={styles.more} data-top-guide>
            <strong>{t("std.more.guide.title")}</strong>
            <span>{t("std.more.guide.body")}</span>
          </Link>
          <Link to="/tasks" className={styles.more} data-top-each>
            <strong>{t("std.more.tasks.title")}</strong>
            <span>{t("std.more.tasks.body")}</span>
          </Link>
        </div>
      </section>
    </Page>
  );
}
