import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnalyticsConsent } from "./analytics/AnalyticsConsent.tsx";
import { useTests, type AnyTestDefinition } from "./battery/context.ts";
import layout from "./components/layout/layout.module.css";
import { Shell } from "./components/layout/Shell.tsx";
import { buttonClass } from "./components/ui/Button.tsx";
import { ConfirmDialog } from "./components/ui/ConfirmDialog.tsx";
import { RESULT_DAYS } from "./config.ts";
import { useContribution, useHoldsNumbers } from "./contribution/contribution.ts";
import { CONTRIBUTE_EXTRA_PATH, CONTRIBUTE_PATH, RUN_PATHS } from "./core/battery/run.ts";
import { extrasDue } from "./core/contribution/document.ts";
import { useT } from "./i18n/index.ts";
import { testRedirect } from "./router/guards.ts";
import { navigate, useRoute } from "./router/router.tsx";
import { useAppState, useRun, useTestStates } from "./screens/AppState.tsx";
import { RunContext, RunNext, useNextInRun, useRunStart } from "./screens/run/RunFrame.tsx";
import shared from "./screens/screen.module.css";

/** True when `path` is practice or the test of some registered test (whatever the session). */
export function onConsentPath(tests: readonly AnyTestDefinition[], path: string): boolean {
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

/** True on the page of a contributor's extra items, which counts as a sitting too. */
function useExtraShown(): boolean {
  const { path } = useRoute();
  const { run } = useRun();
  const { data, session } = useAppState();
  return extrasDue(useContribution(run), session, data) && path === CONTRIBUTE_EXTRA_PATH;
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
  const contributed = useHoldsNumbers();
  const inRunStart = useRunStart();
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
export function Consent() {
  const { path } = useRoute();
  const extraShown = useExtraShown();
  return <AnalyticsConsent hidden={isSitting(useTests(), useTestStates(), path) || extraShown} />;
}
