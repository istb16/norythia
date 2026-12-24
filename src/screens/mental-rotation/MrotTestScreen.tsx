import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { Progress } from "../../components/ui/Progress.tsx";
import { BLOCK_WARNING_LEFT_MS, TimeAnnouncement } from "../../components/ui/Timer.tsx";
import { blockContent, correctCount } from "../../core/mental-rotation/content.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { formBlocks } from "../../core/mental-rotation/schemas.ts";
import {
  blockElapsed,
  blockLimitMs,
  confirmTrial,
  endBlock,
  markClock,
  markHidden,
  runningBlock,
  seeBlock,
  startBlock,
  toggleAlternative,
  type MrotSession,
  type PageClock,
} from "../../core/mental-rotation/engine.ts";
import { useT } from "../../i18n/index.ts";
import { Redirect } from "../../router/router.tsx";
import { useTestState, type CommitResult } from "../AppState.tsx";
import shared from "../screen.module.css";
import { mrotPaths } from "./paths.ts";
import styles from "./mental-rotation.module.css";
import { RotationExample } from "./RotationExample.tsx";
import { TrialView } from "./TrialView.tsx";
import { useFinish } from "../run/finish.ts";

/** How often the page reads the clocks while a block runs. */
const TICK_MS = 250;

/** The identity of a started block. */
const blockKey = (session: MrotSession, index: number): string | null => {
  const block = session.blocks[index];
  return block ? `${session.seed}:${index}:${block.startedAt}` : null;
};

/** The running block's identity, or null. */
const runKey = (session: MrotSession | null): string | null => {
  const block = session ? runningBlock(session) : null;
  return session && block ? blockKey(session, block.index) : null;
};

/**
 * The timed blocks. Each block is begun with a button; `startedAt` and
 * `deadlineAt` are written then and never change. While a block runs, the
 * page reads its elapsed time with the clock rule (`blockElapsed`): the
 * larger of the wall clock since `startedAt` and the page's monotonic clock
 * since it first saw the block. When the page first sees a running block it
 * did not start (a reload, another tab), and whenever it is hidden, the block
 * counts one interruption (`markHidden`); a clock anomaly counts once each
 * time it begins (`markClock`). At the limit the block ends and the trial
 * open then is scored on the selections made by then.
 */
export function MrotTestScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(MENTAL_ROTATION_CORE);
  const finish = useFinish(MENTAL_ROTATION_CORE.id, mrotPaths.result);
  const [saveFailed, setSaveFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const sessionRef = useRef<MrotSession | null>(session);
  const clockRef = useRef<{ key: string; clock: PageClock } | null>(null);
  const anomalyRef = useRef(false);
  // Blocks this page started: their first sight is not an interruption.
  const startedHere = useRef(new Set<string>());
  // Set while the page unloads: browsers then report the page as hidden, but the next page counts that reload when it first sees the block.
  const unloading = useRef(false);
  const limit = blockLimitMs(data.model);
  const tolerance = data.model.clockToleranceMs;

  useLayoutEffect(() => {
    sessionRef.current = session;
  }, [session]);

  /** Saves a later state; the latest saved state is read by the next action at once, before React renders it. */
  function save(next: MrotSession): CommitResult {
    const result = commitSession(next);
    if (result === "failed") setSaveFailed(true);
    if (result !== "stale") sessionRef.current = next;
    if (result !== "stale" && next.status === "finished") finish(next);
    return result;
  }

  /** The elapsed time of the running block now, counting a clock anomaly when one begins; null when no block runs here. */
  function readClock(): number | null {
    const current = sessionRef.current;
    const block = current ? runningBlock(current) : null;
    const seen = clockRef.current;
    if (!current || !block || !seen || seen.key !== runKey(current)) return null;
    const wall = Date.now();
    const mono = performance.now();
    const read = blockElapsed(block, seen.clock, wall, mono, tolerance);
    if (read.anomaly && !anomalyRef.current) {
      save(markClock(current));
      // Measure the drift afresh from here, keeping the time already used.
      clockRef.current = { key: seen.key, clock: { wall0: wall, mono0: mono, elapsed0: Math.min(limit, read.elapsedMs) } };
    }
    anomalyRef.current = read.anomaly;
    return read.elapsedMs;
  }

  /** Ends the running block when its time is up. True when it ended. */
  function endIfDue(elapsedMs: number): boolean {
    const current = sessionRef.current;
    if (!current || elapsedMs < limit) return false;
    save(endBlock(current));
    return true;
  }

  /** The first sight of a running block on this page: an interruption unless this page started it, and a clock anomaly when the wall clock reads before its start. */
  const onSight = useEffectEvent((key: string) => {
    const current = sessionRef.current;
    const block = current ? runningBlock(current) : null;
    if (!current || !block || clockRef.current?.key === key) return;
    const seen = seeBlock(block, limit, Date.now(), performance.now());
    clockRef.current = { key, clock: seen.clock };
    anomalyRef.current = seen.anomaly;
    let next = current;
    if (!startedHere.current.has(key)) next = markHidden(next);
    if (seen.anomaly) next = markClock(next);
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
    if (latest && runKey(latest) === key) save(markHidden(latest));
  });

  const running = runKey(session);
  useEffect(() => {
    if (running === null) return undefined;
    onSight(running);
    const first = window.setTimeout(onTick, 0);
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
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [running]);

  const current = session?.current ?? null;
  const seed = session?.seed;
  const position = current?.block;
  const form = session?.form ?? "standard";
  const content = useMemo(
    () => (seed === undefined || position === undefined ? null : blockContent(data, seed, position, form)),
    [data, seed, position, form],
  );

  if (!session) return null;
  if (session.status === "finished" || current === null) return <Redirect to={mrotPaths.result} />;
  if (!content) return null;

  const blocks = formBlocks(data.items, session.form).length;
  const number = current.block + 1;
  const rows = content.alternatives === 2 ? data.model.layout.rows2 : data.model.layout.rows8;

  function begin() {
    const latest = sessionRef.current;
    if (!latest) return;
    const next = startBlock(latest, data, Date.now());
    const key = blockKey(next, latest.current?.block ?? -1);
    if (key !== null) startedHere.current.add(key);
    setElapsed(0);
    save(next);
  }

  /** Applies an action at the elapsed time now; past the limit the block ends instead. */
  function act(apply: (s: MrotSession, elapsedMs: number) => MrotSession) {
    const e = readClock();
    if (e === null || endIfDue(e)) return;
    // Read after the clock: a clock anomaly may have just been saved.
    const latest = sessionRef.current;
    if (!latest) return;
    const next = apply(latest, e);
    if (next !== latest) save(next);
  }

  let body;
  if (current.phase === "ready") {
    body = (
      <section className={shared.section} aria-labelledby="mrot-ready" data-ready>
        <h2 id="mrot-ready" className={shared.sectionTitle}>
          {t("mrot.test.readyHeading", { current: number })}
        </h2>
        {current.block > 0 && (
          <p className={shared.notice} role="status" data-previous-done>
            {t("mrot.test.previousDone")}
          </p>
        )}
        <p>{t("guide.example.rotation.body")}</p>
        <RotationExample />
        <p>
          {t("mrot.test.ready", {
            trials: content.trials.length,
            alternatives: content.alternatives,
            correct: correctCount(content),
            blockSeconds: limit / 1000,
          })}
        </p>
        <div className={shared.actions}>
          <Button onClick={begin}>{t("mrot.test.begin")}</Button>
        </div>
      </section>
    );
  } else {
    const block = session.blocks[current.block];
    const index = block?.trials.length ?? 0;
    const trial = content.trials[index];
    const figure = trial ? data.figures.figures[trial.figure] : undefined;
    const left = Math.max(0, limit - elapsed);
    body = (
      <>
        {/* The trial number shares the row of the time left, so a phone keeps the figures and Confirm in view. */}
        <div className={styles.timeBlock}>
          <Progress
            label={t("mrot.test.timer")}
            text={t("mrot.test.timeLeft", { seconds: Math.ceil(left / 1000) })}
            value={left}
            max={limit}
            detail={
              <span data-trial-count>
                {t("mrot.test.trial", { current: Math.min(index + 1, content.trials.length), max: content.trials.length })}
              </span>
            }
          />
          <TimeAnnouncement limitMs={limit} elapsedMs={elapsed} warnAfterMs={limit - BLOCK_WARNING_LEFT_MS} />
        </div>
        {block && trial && figure && (
          <TrialView
            cubes={figure.cubes}
            trial={trial}
            block={content}
            rows={rows}
            selected={block.open ?? "0".repeat(trial.alternatives.length)}
            reveal={false}
            trialKey={`${running ?? ""}:${index}`}
            onToggle={(i) => act((s, e) => toggleAlternative(s, data, content, i, e))}
            onConfirm={() => act((s, e) => confirmTrial(s, data, content, e))}
          />
        )}
      </>
    );
  }

  return (
    <Page
      title={t("mrot.test.heading", { current: number })}
      documentTitle={t("test.title")}
      focusKey={`${current.block}:${current.phase}`}
      fit
      className={styles.testPage}
    >
      <Progress label={t("test.progressLabel")} text={t("mrot.test.progress", { current: number, max: blocks })} value={current.block} max={blocks} />
      {saveFailed && (
        <p className={shared.notice} role="alert">
          {t("test.saveFailed")}
        </p>
      )}
      {body}
    </Page>
  );
}
