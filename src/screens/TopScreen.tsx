import { Page } from "../components/layout/Page.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { useVisibleTests, type AnyTestDefinition } from "../battery/context.ts";
import { defaultReference, showsDeviation } from "../core/norms/norms.ts";
import { formLength, maxFormMinutes, type SessionMode } from "../core/session/engine.ts";
import { useLocale, useT, type MessageKey, type Translate } from "../i18n/index.ts";
import { Link, navigate } from "../router/router.tsx";
import { useAppState, useRun, useTestStates } from "./AppState.tsx";
import { RunMinutes, runMinutes } from "./run/RunMinutes.tsx";
import { planIds, planOf, RUN_PATHS } from "../core/battery/run.ts";
import { referenceName } from "./format.ts";
import shared from "./screen.module.css";
import styles from "./TopScreen.module.css";

/** The two entries: the standard form first and as the primary action. */
export const FORM_ENTRIES: readonly {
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

export function Notices({ state, t }: { readonly state: SlotState; readonly t: Translate }) {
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
            <Button onClick={() => navigate(roles.testPath)}>{t("top.resume.continue")}</Button>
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

/** Taking every test in a row (#18): what it is and the way to the run screen, or the way back while a run is going. */
export function RunEntry({ entries }: { readonly entries: readonly Entry[] }) {
  const t = useT();
  const { run, endRun } = useRun();
  const running = entries.some(({ state }) => state.session?.status === "in-progress");
  return (
    <section className={shared.section} aria-labelledby="top-run" data-top-run>
      <h2 id="top-run" className={shared.sectionTitle}>
        {t("run.top.heading", { count: entries.length })}
      </h2>
      <p>{t("run.top.body")}</p>
      <RunMinutes rows={entries} />
      {run !== null ? (
        <>
          <p>{t("run.top.active")}</p>
          <div className={shared.actions}>
            <Link to={RUN_PATHS[planOf(run)]} className={buttonClass()}>
              {t("run.top.continue")}
            </Link>
            <Button variant="secondary" onClick={endRun}>
              {t("run.end")}
            </Button>
          </div>
        </>
      ) : running ? (
        <p className={shared.muted}>{t("run.top.busy")}</p>
      ) : (
        <div className={shared.actions}>
          <Link to="/battery" className={buttonClass("secondary")}>
            {t("run.top.start")}
          </Link>
        </div>
      )}
    </section>
  );
}

/** The logo mark: a 3×3 grid of dots whose last cell is an outline, completed by inference. */
export function HeroMark() {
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

/**
 * The top page (#18, owner's decision 2026-12-17): the estimated IQ test is
 * the way to take it. One start, the time, three points and the tasks by
 * name, in plain words; the explanation and each task on its own are one
 * link away. While a test is in progress, its continue and discard come
 * first and no new start is offered.
 */
export function TopScreen() {
  const t = useT();
  const tests = useVisibleTests();
  const entries = entriesOf(tests, useTestStates());
  const { run } = useRun();
  const ids = planIds("combined", entries.map(({ test }) => test.core.id));
  const combined = entries.filter(({ test }) => ids.includes(test.core.id));
  const running = entries.some(({ state }) => state.session?.status === "in-progress");
  const combinedRun = run !== null && planOf(run) === "combined";
  const finished = combinedRun && run.finishedAt !== null;

  return (
    <Page title={t("std.hero.title")} documentTitle={t("app.tagline")} className={styles.topPage}>
      <section className={styles.hero} aria-label={t("std.hero.title")} data-top-hero>
        <HeroMark />
        <p className={styles.catch}>{t("std.hero.catch")}</p>
        <p className={styles.meta} data-top-meta>
          {t("std.hero.meta", { count: combined.length, minutes: runMinutes(combined)[0] })}
        </p>
        {running && !combinedRun ? (
          <p className={shared.muted} data-top-busy>
            {t("std.hero.busy")}
          </p>
        ) : (
          <div className={styles.heroActions}>
            <Link to={RUN_PATHS.combined} className={`${buttonClass()} ${styles.big}`} data-top-start>
              {t(finished ? "std.hero.result" : combinedRun ? "std.hero.continue" : "std.hero.start")}
            </Link>
          </div>
        )}
      </section>

      {running ? (
        <SeveralTests entries={entries} />
      ) : (
        entries.map(({ test, state }) => <Notices key={test.core.id} state={state} t={t} />)
      )}

      <ul className={styles.points} data-top-points>
        {POINTS.map(([title, body, path]) => (
          <li key={title} className={styles.point}>
            <svg className={styles.pointIcon} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <strong>{t(title)}</strong>
            <span>{t(body)}</span>
          </li>
        ))}
      </ul>

      <section className={styles.block} aria-labelledby="top-tasks" data-top-tasks>
        <h2 id="top-tasks" className={shared.sectionTitle}>
          {t("std.tasks.heading")}
        </h2>
        <ol className={styles.taskList}>
          {combined.map(({ test }, i) => (
            <li key={test.core.id} className={styles.task} data-top-task={test.core.id}>
              <span className={styles.taskNumber} aria-hidden="true">
                {i + 1}
              </span>
              {test.name(t)}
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
