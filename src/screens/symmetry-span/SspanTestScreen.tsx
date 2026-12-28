import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Progress } from "../../components/ui/Progress.tsx";
import { trialContent } from "../../core/symmetry-span/content.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { completeTrial, restartTrial, setSizesFor, trialCount, withPhase, type SspanSession } from "../../core/symmetry-span/engine.ts";
import { useT } from "../../i18n/index.ts";
import { Redirect } from "../../router/router.tsx";
import { useTestState, type CommitResult } from "../AppState.tsx";
import { formatSeconds } from "../format.ts";
import shared from "../screen.module.css";
import { SaveFailed } from "../task/SaveFailed.tsx";
import { watchHidden } from "../task/watchHidden.ts";
import { sspanPaths } from "./paths.ts";
import { TrialRun, type Judgment } from "./TrialRun.tsx";
import { useFinish } from "../run/finish.ts";

/**
 * How long a trial that follows another says it is starting. Its first
 * judgment is timed and its answer buttons can be under the finger that just
 * submitted the recall, so it must not start on that press. Not from data.
 */
export const TRIAL_LEAD_MS = 1500;

/** The identity of a trial attempt. */
const attemptKey = (session: SspanSession | null): string | null =>
  session?.current ? `${session.seed}:${session.current.index}:${session.current.attempt}` : null;

/**
 * The test trials. An attempt is restarted (attempt + 1, fresh content; at
 * the attempt cap the trial is forfeited instead) in two cases: on mount, when
 * storage shows it past `ready`, and when the page is hidden while this screen
 * runs it, since its timers go on unseen. Another tab's attempt is left alone.
 * A stale commit adopts the stored session and does not restart again. The
 * first trial, and one after an interruption, begins on a button; the next
 * ones follow by themselves, written in one commit with the trial before. The
 * phase is written when a trial leaves `ready` and when recall opens; the
 * judgments and squares of a running attempt live only in this screen.
 */
export function SspanTestScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(SYMMETRY_SPAN_CORE);
  const finish = useFinish(SYMMETRY_SPAN_CORE.id, sspanPaths.result);
  const [saveFailed, setSaveFailed] = useState(false);
  // The attempt this instance moved out of `ready`; only that one may run here.
  const [started, setStarted] = useState<string | null>(null);
  // Whether that attempt followed another without a button.
  const [follows, setFollows] = useState(false);
  const mountChecked = useRef(false);

  function save(next: SspanSession): CommitResult {
    const result = commitSession(next);
    if (result === "failed") setSaveFailed(true);
    return result;
  }

  // An attempt left by an earlier page: once per mount.
  useEffect(() => {
    if (mountChecked.current) return;
    mountChecked.current = true;
    if (session?.current && session.current.phase !== "ready" && session.processingLimitMs !== null) {
      // The restart is a write to storage that runs once on mount; a failed write must still be shown.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      save(restartTrial(session, data));
    }
    // Runs once per mount by design (see the comment above).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = session?.current ?? null;
  const key = attemptKey(session);
  // The attempt running on this screen, or null.
  const running = current !== null && current.phase !== "ready" && started === key ? key : null;

  const interrupt = useRef(() => {});
  useLayoutEffect(() => {
    interrupt.current = () => {
      if (session) save(restartTrial(session, data));
    };
  });
  // Set while the page unloads (`watchHidden`): the next page's mount restarts the attempt then.
  const unloading = useRef(false);
  useEffect(() => (running === null ? undefined : watchHidden(unloading, () => interrupt.current())), [running]);

  const seed = session?.seed;
  const index = current?.index;
  const attempt = current?.attempt;
  const form = session?.form ?? "standard";
  const sizes = useMemo(() => (seed === undefined ? [] : setSizesFor(data, seed, form)), [data, seed, form]);
  const content = useMemo(() => {
    if (seed === undefined || index === undefined || attempt === undefined) return null;
    const setSize = sizes[index];
    return setSize === undefined ? null : trialContent(data.model, seed, index, attempt, setSize);
  }, [data.model, seed, index, attempt, sizes]);

  if (!session) return null;
  if (session.status === "finished") return <Redirect to={sspanPaths.result} />;
  if (session.processingLimitMs === null) return <Redirect to={sspanPaths.practice} />;
  if (!current || !content) return null;

  const limitMs = session.processingLimitMs;
  const total = trialCount(data, session.form);
  const number = current.index + 1;
  // A later attempt waiting to begin was restarted, here or in another tab.
  const restarted = current.phase === "ready" && current.attempt > 0;

  function begin() {
    if (!session) return;
    if (save(withPhase(session, "presenting")) !== "stale") {
      setStarted(attemptKey(session));
      setFollows(false);
    }
  }

  function presented() {
    if (!session || attemptKey(session) !== started) return;
    save(withPhase(session, "recall"));
  }

  function submit(recalled: number[], judgments: readonly Judgment[]) {
    if (!session) return;
    const done = completeTrial(session, data, recalled, {
      correct: judgments.filter((j) => j.correct && !j.timedOut).length,
      timedOut: judgments.filter((j) => j.timedOut).length,
    });
    const next = done.status === "finished" ? done : withPhase(done, "presenting");
    if (save(next) === "stale") return;
    if (next.status === "finished") {
      finish(next);
      return;
    }
    setStarted(attemptKey(next));
    setFollows(true);
  }

  let body;
  if (current.phase === "ready") {
    body = (
      <section className={shared.section} aria-labelledby="sspan-ready" data-ready>
        <h2 id="sspan-ready" className={shared.sectionTitle}>
          {t("sspan.test.readyHeading", { current: number })}
        </h2>
        {restarted && (
          <p className={shared.notice} role="status" data-restarted>
            {t("sspan.test.restarted")}
          </p>
        )}
        {current.index === 0 && !restarted && (
          <p data-practice-over>
            {t("test.practiceOver")} {t("sspan.practice.limit", { seconds: formatSeconds(limitMs) })}
          </p>
        )}
        <p>{t("sspan.test.ready")}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={begin}>{t("sspan.test.begin")}</Button>
        </div>
      </section>
    );
  } else if (running !== null) {
    body = (
      <TrialRun
        key={key}
        content={content}
        mode="combined"
        grid={data.model.grid}
        leadMs={follows ? TRIAL_LEAD_MS : 0}
        timing={data.model.timing}
        deadlineMs={limitMs}
        allowBlank={data.model.allowBlank}
        recallRepeats={data.model.recallRepeats}
        onPresented={presented}
        onSubmit={submit}
      />
    );
  } else {
    // Another tab or window runs this attempt.
    body = (
      <p className={shared.notice} role="status" data-elsewhere>
        {t("sspan.test.elsewhere")}
      </p>
    );
  }

  return (
    <Page title={t("sspan.test.heading", { current: number })} documentTitle={t("test.title")} focusKey={`${key}:${current.phase === "ready" ? "ready" : "run"}`}>
      <Progress
        label={t("test.progressLabel")}
        text={t("sspan.test.progress", { current: number, max: total })}
        value={current.index}
        max={total}
      />
      <SaveFailed failed={saveFailed} />
      {body}
    </Page>
  );
}
