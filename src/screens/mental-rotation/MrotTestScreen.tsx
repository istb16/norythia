import { useMemo } from "react";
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
} from "../../core/mental-rotation/engine.ts";
import { useT } from "../../i18n/index.ts";
import { Redirect } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { SaveFailed } from "../task/SaveFailed.tsx";
import { useTimedPart } from "../task/useTimedPart.ts";
import { mrotPaths } from "./paths.ts";
import styles from "./mental-rotation.module.css";
import { TrialView } from "./TrialView.tsx";

/** How often the page reads the clocks while a block runs. */
const TICK_MS = 250;

/**
 * The timed blocks, each begun with a button and timed by `useTimedPart` with
 * the clock rule `blockElapsed`. At the limit the block ends and the trial
 * open then is scored on the selections made by then.
 */
export function MrotTestScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(MENTAL_ROTATION_CORE);
  const limit = blockLimitMs(data.model);
  const { running, elapsed, saveFailed, start, act } = useTimedPart({
    testId: MENTAL_ROTATION_CORE.id,
    resultPath: mrotPaths.result,
    session,
    commitSession,
    limitMs: limit,
    tickMs: TICK_MS,
    partOf: runningBlock,
    see: seeBlock,
    read: (block, clock, wall, mono) => blockElapsed(block, clock, wall, mono, data.model.clockToleranceMs),
    markHidden,
    markClock,
    end: endBlock,
  });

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

  let body;
  if (current.phase === "ready") {
    body = (
      <section className={shared.section} aria-labelledby="mrot-ready" data-ready>
        <h2 id="mrot-ready" className={shared.sectionTitle}>
          {t("mrot.test.readyHeading", { current: number })}
        </h2>
        {current.block > 0 ? (
          <p className={shared.notice} role="status" data-previous-done>
            {t("mrot.test.previousDone")}
          </p>
        ) : (
          <p data-practice-over>{t("test.practiceOver")}</p>
        )}
        <p>
          {t("mrot.test.ready", {
            trials: content.trials.length,
            alternatives: content.alternatives,
            correct: correctCount(content),
            blockSeconds: limit / 1000,
          })}
        </p>
        <div className={shared.actions}>
          <Button size="large" onClick={() => start((s) => startBlock(s, data, Date.now()))}>{t("mrot.test.begin")}</Button>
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
      <SaveFailed failed={saveFailed} />
      {body}
    </Page>
  );
}
