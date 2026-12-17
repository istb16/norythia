import { lazy, Suspense } from "react";
import { Page } from "../components/layout/Page.tsx";
import { Button, buttonClass } from "../components/ui/Button.tsx";
import { useVisibleTests, type AnyTestDefinition } from "../battery/context.ts";
import { defaultReference, showsDeviation } from "../core/norms/norms.ts";
import { MATRIX_CORE } from "../core/session/definition.ts";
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
type Entry = { readonly test: AnyTestDefinition; readonly state: SlotState };

/** Each registered test with its state, in registry order. */
function entriesOf(tests: readonly AnyTestDefinition[], states: readonly SlotState[]): Entry[] {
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
function SingleTest({ test, state }: { readonly test: AnyTestDefinition; readonly state: SlotState }) {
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
function SeveralTests({ entries }: { readonly entries: readonly Entry[] }) {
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

/**
 * Taking the tests in a row (#18): what it is and the way to the run screen,
 * or the way back while a run is going. A new run is not offered while a test
 * is in progress.
 */
/**
 * The two ways to take it, first on the page (#18, owner's decision
 * 2026-12-17): the combined mode (the composite's tasks, with the approximate
 * composite) and the figural reasoning task alone. While any test is in
 * progress, no start is offered.
 */
function ModeEntry({ entries }: { readonly entries: readonly Entry[] }) {
  const t = useT();
  const { data } = useAppState();
  const { run } = useRun();
  const ids = planIds("combined", entries.map(({ test }) => test.core.id));
  const combined = entries.filter(({ test }) => ids.includes(test.core.id));
  const running = entries.some(({ state }) => state.session?.status === "in-progress");
  const combinedRun = run !== null && planOf(run) === "combined";
  return (
    <section className={shared.section} aria-labelledby="top-mode" data-top-mode>
      <h2 id="top-mode" className={shared.sectionTitle}>
        {t("top.mode.heading")}
      </h2>
      <div className={styles.endBlock} data-top-mode-combined>
        <h3>{t("top.mode.combined.title")}</h3>
        <p>{t("composite.top.body")}</p>
        <p className={shared.muted}>{t("combined.minutes", { minutes: runMinutes(combined)[0] })}</p>
        {combinedRun ? (
          <div className={shared.actions}>
            <Link to={RUN_PATHS.combined} className={buttonClass()}>
              {t("run.top.continue")}
            </Link>
          </div>
        ) : running ? (
          <p className={shared.muted}>{t("run.top.busy")}</p>
        ) : (
          <div className={shared.actions}>
            <Link to={RUN_PATHS.combined} className={buttonClass()}>
              {t("top.mode.combined.start")}
            </Link>
          </div>
        )}
      </div>
      <div className={styles.endBlock} data-top-mode-certain>
        <h3>{t("top.mode.certain.title")}</h3>
        <p>{t("top.mode.certain.body")}</p>
        {running ? (
          <p className={shared.muted}>{t("run.top.busy")}</p>
        ) : (
          <div className={styles.forms}>
            {FORM_ENTRIES.map(({ mode, to, label }) => (
              <div key={mode} className={styles.form}>
                <Link to={to} className={buttonClass("secondary")} aria-describedby={`top-mode-form-${mode}`}>
                  {t(label)}
                </Link>
                <p id={`top-mode-form-${mode}`} className={shared.muted}>
                  {t("top.form.note", { version: t(`form.${mode}.name`), count: formLength(data, mode), maxMinutes: maxFormMinutes(data, mode) })}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function RunEntry({ entries }: { readonly entries: readonly Entry[] }) {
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

/**
 * The entry again after the explanation (#19): the figural reasoning test's
 * start, or, while any test is in progress, that test's continue and discard
 * (never a start that would replace it), then the method and the references.
 * Ids carry `top-end`, and the controls are named with the test name.
 */
function EndEntry({ entries }: { readonly entries: readonly Entry[] }) {
  const t = useT();
  const { data } = useAppState();
  const running = entries.filter(({ state }) => state.session?.status === "in-progress");
  const matrix = entries.find(({ test }) => test.core.id === MATRIX_CORE.id);
  if (running.length === 0 && !matrix) return null;
  return (
    <section className={shared.section} aria-labelledby="top-end" data-top-end>
      <h2 id="top-end" className={shared.sectionTitle}>
        {t("top.end.heading")}
      </h2>
      {running.length > 0
        ? running.map(({ test, state }) => {
            const id = test.core.id;
            return (
              <div key={id} className={styles.endBlock} data-end-resume={id}>
                <h3 id={`top-end-${id}-name`}>{test.name(t)}</h3>
                <p>{t("top.end.resume")}</p>
                <div className={shared.actions}>
                  <Button
                    id={`top-end-${id}-continue`}
                    aria-labelledby={`top-end-${id}-continue top-end-${id}-name`}
                    onClick={() => navigate(test.roles.testPath)}
                  >
                    {t("top.resume.continue")}
                  </Button>
                  <Button
                    id={`top-end-${id}-discard`}
                    aria-labelledby={`top-end-${id}-discard top-end-${id}-name`}
                    variant="secondary"
                    onClick={state.discardSession}
                  >
                    {t("top.resume.discard")}
                  </Button>
                </div>
              </div>
            );
          })
        : matrix && (
            <div className={styles.endBlock} data-end-start={matrix.test.core.id}>
              <h3 id="top-end-matrix-name">{matrix.test.name(t)}</h3>
              {matrix.state.session?.status === "finished" && (
                <div className={shared.actions}>
                  <Link
                    id="top-end-result"
                    to={matrix.test.roles.resultPath}
                    className={buttonClass("secondary")}
                    aria-labelledby="top-end-result top-end-matrix-name"
                  >
                    {t("top.result.view")}
                  </Link>
                </div>
              )}
              <div className={styles.forms}>
                {FORM_ENTRIES.map(({ mode, to, label, variant }) => (
                  <div key={mode} className={styles.form}>
                    <Link to={to} className={buttonClass(variant)} aria-describedby={`top-end-form-${mode}`}>
                      {t(label)}
                    </Link>
                    <p id={`top-end-form-${mode}`} className={shared.muted}>
                      {t("top.form.note", {
                        version: t(`form.${mode}.name`),
                        count: formLength(data, mode),
                        maxMinutes: maxFormMinutes(data, mode),
                      })}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
      <div className={shared.actions}>
        <Link to="/about" className={shared.textLink}>
          {t("top.about")}
        </Link>
        <Link to="/sources" className={shared.textLink}>
          {t("top.end.sources")}
        </Link>
      </div>
    </section>
  );
}

/**
 * The explanation below the entries (#19): loaded on demand, as it reaches the
 * task figures (`components/matrix`, the cube and symbol drawings), which stay
 * out of the startup code.
 */
const TopGuide = lazy(() => import("./top/TopGuide.tsx"));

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

/** Three short points: how many tasks, results on the spot, nothing sent. */
function HeroPoints({ tests }: { readonly tests: readonly AnyTestDefinition[] }) {
  const t = useT();
  const points: readonly [MessageKey, string][] = [
    [
      "top.point.tests",
      t("top.point.tests.body", { names: tests.map((test) => test.name(t)).join(t("top.point.separator")) }),
    ],
    ["top.point.local", t("top.point.local.body")],
    ["top.point.private", t("top.point.private.body")],
  ];
  return (
    <ul className={styles.points} data-top-points>
      {points.map(([key, body]) => (
        <li key={key} className={styles.point}>
          <strong>{t(key, { count: tests.length })}</strong>
          <span>{body}</span>
        </li>
      ))}
    </ul>
  );
}

export function TopScreen() {
  const t = useT();
  const tests = useVisibleTests();
  const entries = entriesOf(tests, useTestStates());
  const [only] = entries;

  return (
    <Page title={t("top.title")} documentTitle={t("app.tagline")}>
      <div className={styles.hero}>
        <HeroMark />
        <div>
          <p className={styles.catch}>{t("top.catch")}</p>
          <p>{t("top.intro")}</p>
        </div>
      </div>
      <HeroPoints tests={tests} />
      {/* The two modes come first (#18); every test in a row and each test's card stay below them. */}
      {entries.length > 1 && <ModeEntry entries={entries} />}
      {entries.length > 1 && <RunEntry entries={entries} />}
      {entries.length === 1 && only ? <SingleTest test={only.test} state={only.state} /> : <SeveralTests entries={entries} />}
      {/* The end entry waits with the explanation, so it never sits right below the first entries. */}
      <Suspense fallback={null}>
        <TopGuide />
        <EndEntry entries={entries} />
      </Suspense>
    </Page>
  );
}
