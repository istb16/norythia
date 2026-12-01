import { useCallback, useMemo, useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { MatrixFigure } from "../components/matrix/MatrixFigure.tsx";
import { OptionGrid } from "../components/matrix/OptionGrid.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Progress } from "../components/ui/Progress.tsx";
import { Timer } from "../components/ui/Timer.tsx";
import type { Item } from "../core/data/schemas.ts";
import {
  answer,
  currentItem,
  formLength,
  itemLimitMs,
  optionOrder,
  timeout,
  type Session,
} from "../core/session/engine.ts";
import { useT } from "../i18n/index.ts";
import { navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import shared from "./screen.module.css";
import styles from "./TestScreen.module.css";
import { useItemTimer } from "./useItemTimer.ts";

export function TestScreen() {
  const t = useT();
  const { data, session, commitSession } = useAppState();
  const [saveFailed, setSaveFailed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  const item = session ? currentItem(session, data) : null;
  if (!session || !item) return null;

  function save(next: Session): void {
    const result = commitSession(next);
    // Deleted or replaced elsewhere: the app state already follows storage.
    if (result === "stale") return;
    if (result === "failed") setSaveFailed(true);
    if (next.status === "finished") navigate("/complete");
  }

  const current = session.responses.length + 1;
  const maxItems = formLength(data, session.mode);

  return (
    <Page title={t("test.heading", { current })} documentTitle={t("test.title")} focusKey={item.id}>
      <Progress
        label={t("test.progressLabel")}
        text={t("test.progress", { current, max: maxItems })}
        value={current - 1}
        max={maxItems}
      />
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
      <TestItem
        key={`${session.seed}:${item.id}`}
        item={item}
        session={session}
        current={current}
        limitMs={itemLimitMs(data)}
        warnAfterMs={data.model.timing.warningSeconds * 1000}
        onAnswer={(position, rtMs) => {
          setTimedOut(false);
          save(answer(session, data, position, rtMs));
        }}
        onExpire={() => {
          setTimedOut(true);
          save(timeout(session, data));
        }}
        onSaveElapsed={(elapsedMs) => {
          save({ ...session, currentElapsedMs: elapsedMs });
        }}
      />
    </Page>
  );
}

type TestItemProps = {
  readonly item: Item;
  readonly session: Session;
  readonly current: number;
  readonly limitMs: number;
  readonly warnAfterMs: number;
  /** `position` is the display position of the chosen option. */
  readonly onAnswer: (position: number, rtMs: number) => void;
  readonly onExpire: () => void;
  readonly onSaveElapsed: (elapsedMs: number) => void;
};

function TestItem({ item, session, current, limitMs, warnAfterMs, onAnswer, onExpire, onSaveElapsed }: TestItemProps) {
  const t = useT();
  const [selected, setSelected] = useState<number | null>(null);
  const { elapsedMs, finish } = useItemTimer({
    limitMs,
    savedElapsedMs: session.currentElapsedMs,
    onSave: onSaveElapsed,
    onExpire,
  });
  const order = useMemo(() => optionOrder(session.seed, item.id), [session.seed, item.id]);

  const confirm = useCallback(() => {
    if (selected === null) return;
    const position = order.indexOf(selected);
    if (position < 0) return;
    // The deadline is checked here, not only by the timer's tick, so an
    // answer that arrives after the limit is never scored.
    const elapsed = finish();
    if (elapsed === null) return;
    if (elapsed >= limitMs) onExpire();
    else onAnswer(position, elapsed);
  }, [selected, order, finish, limitMs, onAnswer, onExpire]);

  const figure = useMemo(() => <MatrixFigure cells={item.cells} current={current} />, [item.cells, current]);

  return (
    <div className={styles.item}>
      <Timer limitMs={limitMs} elapsedMs={elapsedMs} warnAfterMs={warnAfterMs} />
      {figure}
      <OptionGrid
        name={`answer-${item.id}`}
        options={item.options}
        order={order}
        value={selected}
        onChange={setSelected}
        onConfirm={confirm}
      />
      <p className={shared.muted}>{t("test.keyboardHint", { count: item.options.length })}</p>
      <div className={shared.actions}>
        <Button disabled={selected === null} onClick={confirm}>
          {t("test.submit")}
        </Button>
      </div>
    </div>
  );
}
