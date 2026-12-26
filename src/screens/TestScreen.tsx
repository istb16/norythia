import { useRef, useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import matrix from "../components/matrix/matrix.module.css";
import {
  answer,
  currentItem,
  formLength,
  itemLimitMs,
  timeout,
  type Session,
} from "../core/session/engine.ts";
import { useT } from "../i18n/index.ts";
import { useAppState, type CommitResult } from "./AppState.tsx";
import { MatrixItem } from "./MatrixItem.tsx";
import shared from "./screen.module.css";
import { MATRIX_CORE } from "../core/session/definition.ts";
import { useFinish } from "./run/finish.ts";

export function TestScreen() {
  const t = useT();
  const { data, session, commitSession } = useAppState();
  const finish = useFinish(MATRIX_CORE.id, "/result");
  const [saveFailed, setSaveFailed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  // Counts answers and timeouts that were refused as stale. The item's timer
  // has already been finished by then, and the adopted state can show the same
  // item (even the same history), so the item is mounted afresh with a new
  // timer (see `carried` for the time it starts from).
  const [refused, setRefused] = useState(0);
  // The time the refused item's finished timer had reached, with the progress
  // it belonged to. When the adopted state is that same progress, the new
  // timer starts from it (or from the stored time if that is higher), so a
  // refused outcome never gives the item a fresh time limit.
  const [carried, setCarried] = useState<{ readonly progress: string; readonly elapsedMs: number } | null>(null);
  // The matrix's stage, brought into view with the next item (see `Page`).
  const stageRef = useRef<HTMLDivElement>(null);

  const item = session ? currentItem(session, data) : null;
  if (!session || !item) return null;

  const progress = progressKey(session);
  const startElapsedMs =
    carried !== null && carried.progress === progress
      ? Math.max(session.currentElapsedMs, carried.elapsedMs)
      : session.currentElapsedMs;

  function save(next: Session): CommitResult {
    const result = commitSession(next);
    // Deleted or replaced elsewhere: the app state already follows storage.
    if (result === "stale") return result;
    if (result === "failed") setSaveFailed(true);
    if (next.status === "finished") finish(next);
    return result;
  }

  /** Saves the outcome of the item, after its timer was finished at `elapsedMs`. */
  function settle(next: Session, elapsedMs: number): void {
    if (save(next) !== "stale") return;
    setCarried({ progress, elapsedMs });
    setRefused((n) => n + 1);
  }

  const current = session.responses.length + 1;
  const maxItems = formLength(data, session.mode);

  return (
    <Page
      title={t("test.progress", { current, max: maxItems })}
      documentTitle={t("test.title")}
      focusKey={item.id}
      scrollTargetRef={stageRef}
      fit
      className={matrix.testLayout}
    >
      <MatrixItem
        key={`${session.seed}:${item.id}:${refused}`}
        item={item}
        stageRef={stageRef}
        seed={session.seed}
        startElapsedMs={startElapsedMs}
        current={current}
        limitMs={itemLimitMs(data)}
        warnAfterMs={data.model.timing.warningSeconds * 1000}
        onAnswer={(_option, position, rtMs) => {
          setTimedOut(false);
          settle(answer(session, data, position, rtMs), rtMs);
        }}
        onExpire={() => {
          setTimedOut(true);
          // The timer is capped at the limit, so an expired item has spent all of it.
          settle(timeout(session, data), itemLimitMs(data));
        }}
        onSaveElapsed={(elapsedMs) => {
          save({ ...session, currentElapsedMs: elapsedMs });
        }}
      />
      {(saveFailed || timedOut) && (
        <div className={matrix.notes}>
          {saveFailed && (
            <p className={shared.notice} role="alert">
              {t("test.saveFailed")}
            </p>
          )}
          {timedOut && (
            <p className={shared.notice} role="status">
              {t("test.timedOut")}
            </p>
          )}
        </div>
      )}
    </Page>
  );
}

/**
 * Identifies the point a session has reached: the session, its answers (item,
 * option and timeout at each step) and the current item. Elapsed time is not
 * part of it.
 */
function progressKey(session: Session): string {
  return JSON.stringify([
    session.dataVersion,
    session.seed,
    session.mode,
    session.status,
    session.responses.map((r) => [r.itemId, r.optionIndex, r.timedOut]),
    session.currentItemId,
  ]);
}
