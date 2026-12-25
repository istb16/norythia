import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { modalOpen } from "../../components/ui/ConfirmDialog.tsx";
import { Progress } from "../../components/ui/Progress.tsx";
import { BLOCK_WARNING_LEFT_MS, TimeAnnouncement } from "../../components/ui/Timer.tsx";
import { blockElapsed, seeBlock, type PageClock } from "../../core/symbol-coding/clock.ts";
import { digitAt, digitOfKey, mapping } from "../../core/symbol-coding/content.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import {
  blockLimitMs,
  endBlock,
  markClock,
  markHidden,
  respond,
  startBlock,
  type ScodeSession,
  type ScodeSource,
} from "../../core/symbol-coding/engine.ts";
import { useT } from "../../i18n/index.ts";
import { Redirect } from "../../router/router.tsx";
import { useTestState, type CommitResult } from "../AppState.tsx";
import shared from "../screen.module.css";
import { CodingView } from "./CodingView.tsx";
import { scodePaths, taskVars } from "./paths.ts";
import { useFinish } from "../run/finish.ts";

/** How often the page reads the clocks while the timed part runs. */
const TICK_MS = 250;

/** The identity of the running timed part, or null. */
const runKey = (session: ScodeSession | null): string | null =>
  session && session.phase === "running" && session.block ? `${session.seed}:${session.block.startedAt}` : null;

/**
 * The timed part. It is begun with a button; `startedAt` and `deadlineAt` are
 * written then and never change. While it runs, the page reads its elapsed
 * time with the clock rule (`blockElapsed`): the larger of the wall clock
 * since `startedAt` and the page's monotonic clock since it first saw the
 * part. When the page first sees a running part it did not start (a reload,
 * another tab), and whenever it is hidden, the part counts one interruption
 * (`markHidden`); a clock anomaly counts once each time it begins
 * (`markClock`). A response is recorded only before the limit; at the limit
 * the part ends.
 */
export function ScodeTestScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(SYMBOL_CODING_CORE);
  const finish = useFinish(SYMBOL_CODING_CORE.id, scodePaths.result);
  const [saveFailed, setSaveFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const sessionRef = useRef<ScodeSession | null>(session);
  const clockRef = useRef<{ key: string; clock: PageClock } | null>(null);
  const anomalyRef = useRef(false);
  // Parts this page started: their first sight is not an interruption.
  const startedHere = useRef(new Set<string>());
  // Set while the page unloads: browsers then report the page as hidden, but the next page counts that reload when it first sees the part.
  const unloading = useRef(false);
  const limit = blockLimitMs(data.model);
  const tolerance = data.model.clockToleranceMs;
  const seed = session?.seed ?? 0;
  const order = useMemo(() => mapping(seed), [seed]);

  useLayoutEffect(() => {
    sessionRef.current = session;
  }, [session]);

  /** Saves a later state; the latest saved state is read by the next action at once, before React renders it. */
  function save(next: ScodeSession): CommitResult {
    const result = commitSession(next);
    if (result === "failed") setSaveFailed(true);
    if (result !== "stale") sessionRef.current = next;
    if (result !== "stale" && next.status === "finished") finish(next);
    return result;
  }

  /** The elapsed time of the running part now, counting a clock anomaly when one begins; null when no part runs here. */
  function readClock(): number | null {
    const current = sessionRef.current;
    const seen = clockRef.current;
    if (!current || !current.block || !seen || seen.key !== runKey(current)) return null;
    const wall = Date.now();
    const mono = performance.now();
    const read = blockElapsed(current.block, seen.clock, wall, mono, tolerance);
    if (read.anomaly && !anomalyRef.current) {
      save(markClock(current));
      // Measure the drift afresh from here, keeping the time already used.
      clockRef.current = { key: seen.key, clock: { wall0: wall, mono0: mono, elapsed0: Math.min(limit, read.elapsedMs) } };
    }
    anomalyRef.current = read.anomaly;
    return read.elapsedMs;
  }

  /** Ends the running part when its time is up. True when it ended. */
  function endIfDue(elapsedMs: number): boolean {
    const current = sessionRef.current;
    if (!current || elapsedMs < limit) return false;
    save(endBlock(current));
    return true;
  }

  /** The first sight of a running part on this page: an interruption unless this page started it, and a clock anomaly when the wall clock reads before its start. */
  const onSight = useEffectEvent((key: string) => {
    const current = sessionRef.current;
    if (!current || !current.block || clockRef.current?.key === key) return;
    const seen = seeBlock(current.block, limit, Date.now(), performance.now());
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

  /** Records a digit at the elapsed time now; at or past the limit the part ends instead. */
  function answer(digit: number, via: ScodeSource) {
    const e = readClock();
    if (e === null || endIfDue(e)) return;
    // Read after the clock: a clock anomaly may have just been saved.
    const latest = sessionRef.current;
    if (!latest) return;
    const next = respond(latest, data.model, digit, via, e);
    if (next !== latest) save(next);
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (modalOpen()) return;
    const digit = digitOfKey(event);
    if (digit === null) return;
    event.preventDefault();
    answer(digit, "k");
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
    const listener = (event: KeyboardEvent) => onKey(event);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("keydown", listener);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("keydown", listener);
    };
  }, [running]);

  if (!session) return null;
  if (session.status === "finished" || session.phase === "finished") return <Redirect to={scodePaths.result} />;
  if (session.phase === "practice") return <Redirect to={scodePaths.practice} />;

  function begin() {
    const latest = sessionRef.current;
    if (!latest) return;
    const next = startBlock(latest, data.model, Date.now());
    const key = runKey(next);
    if (key !== null) startedHere.current.add(key);
    setElapsed(0);
    save(next);
  }

  let body;
  if (session.phase === "ready" || !session.block) {
    body = (
      <section className={shared.section} data-ready>
        <p data-practice-over>{t("test.practiceOver")}</p>
        <p>{t("scode.test.ready", taskVars(data))}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={begin}>{t("scode.test.begin")}</Button>
        </div>
      </section>
    );
  } else {
    const count = session.block.responses.length;
    const capped = count >= data.model.maxResponses;
    const left = Math.max(0, limit - elapsed);
    body = (
      <>
        <Progress label={t("scode.test.timer")} text={t("scode.test.timeLeft", { seconds: Math.ceil(left / 1000) })} value={left} max={limit} />
        <TimeAnnouncement limitMs={limit} elapsedMs={elapsed} warnAfterMs={limit - BLOCK_WARNING_LEFT_MS} />
        {capped && (
          <p className={shared.notice} role="status" data-capped>
            {t("scode.test.capped")}
          </p>
        )}
        <CodingView
          glyphs={data.glyphs.glyphs}
          order={order}
          asked={capped ? null : digitAt(session.seed, count)}
          askedKey={`${running ?? ""}:${count}`}
          onDigit={(digit) => answer(digit, "p")}
          disabled={capped}
        />
      </>
    );
  }

  return (
    <Page title={t("scode.test.heading")} documentTitle={t("test.title")} focusKey={session.phase}>
      {saveFailed && (
        <p className={shared.notice} role="alert">
          {t("test.saveFailed")}
        </p>
      )}
      {body}
    </Page>
  );
}
