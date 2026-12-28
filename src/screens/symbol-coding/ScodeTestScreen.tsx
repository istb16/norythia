import { useEffect, useEffectEvent, useMemo } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { modalOpen } from "../../components/ui/ConfirmDialog.tsx";
import { Progress } from "../../components/ui/Progress.tsx";
import { BLOCK_WARNING_LEFT_MS, TimeAnnouncement } from "../../components/ui/Timer.tsx";
import { blockElapsed, seeBlock } from "../../core/symbol-coding/clock.ts";
import { digitAt, digitOfKey, mapping, sittingGlyphs } from "../../core/symbol-coding/content.ts";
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
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { SaveFailed } from "../task/SaveFailed.tsx";
import { useTimedPart } from "../task/useTimedPart.ts";
import { CodingView } from "./CodingView.tsx";
import { scodePaths, taskVars } from "./paths.ts";

/** How often the page reads the clocks while the timed part runs. */
const TICK_MS = 250;

/** The timed part while it runs, or null. */
const runningPart = (session: ScodeSession) => (session.phase === "running" ? session.block : null);

/**
 * The timed part, begun with a button and timed by `useTimedPart` with the
 * clock rule `blockElapsed`. A response is recorded only before the limit; at
 * the limit the part ends.
 */
export function ScodeTestScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(SYMBOL_CODING_CORE);
  const limit = blockLimitMs(data.model);
  const { running, elapsed, saveFailed, start, act } = useTimedPart({
    testId: SYMBOL_CODING_CORE.id,
    resultPath: scodePaths.result,
    session,
    commitSession,
    limitMs: limit,
    tickMs: TICK_MS,
    partOf: runningPart,
    see: seeBlock,
    read: (block, clock, wall, mono) => blockElapsed(block, clock, wall, mono, data.model.clockToleranceMs),
    markHidden,
    markClock,
    end: endBlock,
  });
  const seed = session?.seed ?? 0;
  const order = useMemo(() => mapping(seed), [seed]);
  const glyphs = useMemo(() => sittingGlyphs(data.glyphs, seed), [data.glyphs, seed]);

  function answer(digit: number, via: ScodeSource) {
    act((s, elapsedMs) => respond(s, data.model, digit, via, elapsedMs));
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (modalOpen()) return;
    const digit = digitOfKey(event);
    if (digit === null) return;
    event.preventDefault();
    answer(digit, "k");
  });

  useEffect(() => {
    if (running === null) return undefined;
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [running]);

  if (!session) return null;
  if (session.status === "finished" || session.phase === "finished") return <Redirect to={scodePaths.result} />;
  if (session.phase === "practice") return <Redirect to={scodePaths.practice} />;

  let body;
  if (session.phase === "ready" || !session.block) {
    body = (
      <section className={shared.section} data-ready>
        <p data-practice-over>{t("test.practiceOver")}</p>
        <p>{t("scode.test.ready", taskVars(data))}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={() => start((s) => startBlock(s, data.model, Date.now()))}>{t("scode.test.begin")}</Button>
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
          glyphs={glyphs}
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
      <SaveFailed failed={saveFailed} />
      {body}
    </Page>
  );
}
