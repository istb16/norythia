import { useEffect, useEffectEvent } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { TimeAnnouncement } from "../../components/ui/Timer.tsx";
import { seeWord, wordElapsed } from "../../core/vocabulary/clock.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { choose, markClock, markHidden, showWord, startTest, timeOut, type VocabSession } from "../../core/vocabulary/engine.ts";
import { useT } from "../../i18n/index.ts";
import { Redirect } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { SaveFailed } from "../task/SaveFailed.tsx";
import { useTimedPart } from "../task/useTimedPart.ts";
import { formWords } from "../../core/vocabulary/schemas.ts";
import { taskVars, vocabPaths } from "./paths.ts";
import styles from "./vocabulary.module.css";
import { WordView } from "./WordView.tsx";

/** How often the page reads the clocks while a word is shown. */
const TICK_MS = 100;

/** The shown word, or null. */
const shownWord = (session: VocabSession) => (session.phase === "running" ? session.shown : null);

/** The identity of the fixation before the next word, or null. */
const fixationKey = (session: VocabSession | null): string | null =>
  session && session.phase === "running" && !session.shown ? `${session.seed}:${session.responses.length}` : null;

/**
 * The test. It is begun with a button; then each word follows a fixation
 * cross of `fixationMs` (not stored: leaving during it shows it again). A
 * shown word is timed by `useTimedPart` with the clock rule `wordElapsed`; at
 * its deadline it is recorded as timed out.
 */
export function VocabTestScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(VOCABULARY_CORE);
  const limit = data.model.deadlineMs;
  const { running, elapsed, saveFailed, update, start, act } = useTimedPart({
    testId: VOCABULARY_CORE.id,
    resultPath: vocabPaths.result,
    session,
    commitSession,
    limitMs: limit,
    tickMs: TICK_MS,
    partOf: shownWord,
    see: seeWord,
    read: wordElapsed,
    markHidden,
    markClock,
    end: (s) => timeOut(s, data),
  });

  /** Shows the next word once its fixation is over. */
  const onFixationEnd = useEffectEvent((key: string) => {
    start((s) => (fixationKey(s) === key ? showWord(s, data, Date.now()) : s));
  });

  const fixation = fixationKey(session);
  useEffect(() => {
    if (fixation === null) return undefined;
    const timer = window.setTimeout(() => onFixationEnd(fixation), data.model.fixationMs);
    return () => window.clearTimeout(timer);
  }, [fixation, data.model.fixationMs]);

  if (!session) return null;
  if (session.status === "finished" || session.phase === "finished") return <Redirect to={vocabPaths.result} />;
  if (session.phase === "practice") return <Redirect to={vocabPaths.practice} />;

  const words = formWords(data.items, session.form);
  const count = words.length;
  let body;
  if (session.phase === "ready") {
    body = (
      <section className={shared.section} data-ready>
        <p data-practice-over>{t("test.practiceOver")}</p>
        <p>{t("vocab.test.ready", taskVars(data, session.form))}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={() => update(startTest)}>{t("vocab.test.begin")}</Button>
        </div>
      </section>
    );
  } else {
    const shown = session.shown;
    const word = shown ? words[shown.index] : undefined;
    const left = Math.max(0, limit - elapsed);
    const current = Math.min(count, session.responses.length + 1);
    body = (
      <>
        <p className={styles.status}>
          <span data-progress>{t("vocab.test.progress", { current, count })}</span>
          {shown && left <= data.model.countdownShownMs && (
            <span data-countdown>{t("vocab.test.timeLeft", { seconds: Math.ceil(left / 1000) })}</span>
          )}
        </p>
        {/* The countdown's point in the data is also the announcement's; cleared between words. */}
        <TimeAnnouncement limitMs={limit} elapsedMs={shown ? elapsed : 0} warnAfterMs={limit - data.model.countdownShownMs} />
        {shown && word && running !== null ? (
          <WordView word={word} wordKey={running} onChoose={(option) => act((s, elapsedMs) => choose(s, data, option, elapsedMs))} />
        ) : (
          <p className={styles.fixation} data-fixation>
            <span aria-hidden="true">+</span>
            <span className={styles.visuallyHidden}>{t("vocab.test.fixation")}</span>
          </p>
        )}
      </>
    );
  }

  return (
    <Page title={t("vocab.test.heading")} documentTitle={t("test.title")} focusKey={session.phase}>
      <SaveFailed failed={saveFailed} />
      {body}
    </Page>
  );
}
