import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { TimeAnnouncement } from "../../components/ui/Timer.tsx";
import { seeWord, wordElapsed, type PageClock } from "../../core/vocabulary/clock.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { choose, markClock, markHidden, showWord, startTest, timeOut, type VocabSession } from "../../core/vocabulary/engine.ts";
import { useT } from "../../i18n/index.ts";
import { Redirect } from "../../router/router.tsx";
import { useTestState, type CommitResult } from "../AppState.tsx";
import shared from "../screen.module.css";
import { formWords } from "../../core/vocabulary/schemas.ts";
import { taskVars, vocabPaths } from "./paths.ts";
import styles from "./vocabulary.module.css";
import { WordView } from "./WordView.tsx";
import { useFinish } from "../run/finish.ts";

/** How often the page reads the clocks while a word is shown. */
const TICK_MS = 100;

/** The identity of the shown word, or null. */
const wordKey = (session: VocabSession | null): string | null =>
  session && session.phase === "running" && session.shown ? `${session.seed}:${session.shown.index}:${session.shown.startedAt}` : null;

/** The identity of the fixation before the next word, or null. */
const fixationKey = (session: VocabSession | null): string | null =>
  session && session.phase === "running" && !session.shown ? `${session.seed}:${session.responses.length}` : null;

/**
 * The test. It is begun with a button; then each word follows a fixation
 * cross of `fixationMs` (not stored: leaving during it shows it again). When
 * a word is shown its `startedAt` and `deadlineAt` are written once and never
 * change. While it is shown, the page reads the time on it with the larger of
 * the wall clock since `startedAt` and its own monotonic clock
 * (`wordElapsed`). When the page first sees a shown word it did not show (a
 * reload, another tab), and whenever it is hidden, the word counts one
 * interruption (`markHidden`); a wall clock before `startedAt` counts a clock
 * anomaly once each time it begins (`markClock`). At the deadline, also one
 * that passed while the page was away, the word is recorded as timed out.
 */
export function VocabTestScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(VOCABULARY_CORE);
  const finish = useFinish(VOCABULARY_CORE.id, vocabPaths.result);
  const [saveFailed, setSaveFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const sessionRef = useRef<VocabSession | null>(session);
  const clockRef = useRef<{ key: string; clock: PageClock } | null>(null);
  const anomalyRef = useRef(false);
  // Words this page showed: their first sight is not an interruption.
  const shownHere = useRef(new Set<string>());
  // Set while the page unloads: browsers then report the page as hidden, but the next page counts that reload when it first sees the word.
  const unloading = useRef(false);
  const limit = data.model.deadlineMs;

  useLayoutEffect(() => {
    sessionRef.current = session;
  }, [session]);

  /** Saves a later state; the latest saved state is read by the next action at once, before React renders it. */
  function save(next: VocabSession): CommitResult {
    const result = commitSession(next);
    if (result === "failed") setSaveFailed(true);
    if (result !== "stale") sessionRef.current = next;
    if (result !== "stale" && next.status === "finished") finish(next);
    return result;
  }

  /** The time on the shown word now, counting a clock anomaly when one begins; null when no word is shown here. */
  function readClock(): number | null {
    const current = sessionRef.current;
    const seen = clockRef.current;
    if (!current || !current.shown || !seen || seen.key !== wordKey(current)) return null;
    const read = wordElapsed(current.shown, seen.clock, Date.now(), performance.now());
    if (read.anomaly && !anomalyRef.current) save(markClock(current));
    anomalyRef.current = read.anomaly;
    return read.elapsedMs;
  }

  /** Records the shown word as timed out when its time is up. True when it did. */
  function endIfDue(elapsedMs: number): boolean {
    const current = sessionRef.current;
    if (!current || elapsedMs < limit) return false;
    save(timeOut(current, data));
    return true;
  }

  /** The first sight of a shown word on this page: an interruption unless this page showed it, a clock anomaly when the wall clock reads before its start, and a timeout when its deadline has passed. */
  const onSight = useEffectEvent((key: string) => {
    const current = sessionRef.current;
    if (!current || !current.shown || clockRef.current?.key === key) return;
    const seen = seeWord(current.shown, limit, Date.now(), performance.now());
    clockRef.current = { key, clock: seen.clock };
    anomalyRef.current = seen.anomaly;
    let next = current;
    if (!shownHere.current.has(key)) next = markHidden(next);
    if (seen.anomaly) next = markClock(next);
    if (seen.clock.elapsed0 >= limit) next = timeOut(next, data);
    setElapsed(seen.clock.elapsed0);
    if (next !== current) save(next);
  });

  const onTick = useEffectEvent(() => {
    const e = readClock();
    if (e === null) return;
    setElapsed(Math.min(limit, e));
    endIfDue(e);
  });

  const onHidden = useEffectEvent((key: string) => {
    const latest = sessionRef.current;
    if (latest && wordKey(latest) === key) save(markHidden(latest));
  });

  /** Shows the next word once its fixation is over. */
  const onFixationEnd = useEffectEvent((key: string) => {
    const latest = sessionRef.current;
    if (!latest || fixationKey(latest) !== key) return;
    const next = showWord(latest, data, Date.now());
    const shown = wordKey(next);
    if (shown !== null) shownHere.current.add(shown);
    setElapsed(0);
    save(next);
  });

  /** Records a choice at the time on the word now; at or past the deadline the word times out instead. */
  function answer(option: number) {
    const e = readClock();
    if (e === null || endIfDue(e)) return;
    // Read after the clock: a clock anomaly may have just been saved.
    const latest = sessionRef.current;
    if (!latest) return;
    const next = choose(latest, data, option, e);
    if (next !== latest) save(next);
  }

  const fixation = fixationKey(session);
  useEffect(() => {
    if (fixation === null) return undefined;
    const timer = window.setTimeout(() => onFixationEnd(fixation), data.model.fixationMs);
    return () => window.clearTimeout(timer);
  }, [fixation, data.model.fixationMs]);

  const running = wordKey(session);
  useEffect(() => {
    if (running === null) return undefined;
    onSight(running);
    const timer = window.setInterval(onTick, TICK_MS);
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && !unloading.current) onHidden(running);
    };
    const onPageHide = () => {
      unloading.current = true;
    };
    // A page restored from the back/forward cache was hidden meanwhile and is not read again: count it here.
    const onPageShow = (event: PageTransitionEvent) => {
      if (!unloading.current) return;
      unloading.current = false;
      if (event.persisted) onHidden(running);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [running]);

  if (!session) return null;
  if (session.status === "finished" || session.phase === "finished") return <Redirect to={vocabPaths.result} />;
  if (session.phase === "practice") return <Redirect to={vocabPaths.practice} />;

  function begin() {
    const latest = sessionRef.current;
    if (latest) save(startTest(latest));
  }

  const words = formWords(data.items, session.form);
  const count = words.length;
  let body;
  if (session.phase === "ready") {
    body = (
      <section className={shared.section} data-ready>
        <p data-practice-over>{t("test.practiceOver")}</p>
        <p>{t("vocab.test.ready", taskVars(data, session.form))}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={begin}>{t("vocab.test.begin")}</Button>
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
          <WordView word={word} wordKey={running} onChoose={answer} />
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
      {saveFailed && (
        <p className={shared.notice} role="alert">
          {t("test.saveFailed")}
        </p>
      )}
      {body}
    </Page>
  );
}
