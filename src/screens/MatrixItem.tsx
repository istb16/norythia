import { useCallback, useMemo, useState, type RefObject } from "react";
import { MatrixFigure } from "../components/matrix/MatrixFigure.tsx";
import matrix from "../components/matrix/matrix.module.css";
import { OptionGrid } from "../components/matrix/OptionGrid.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Timer } from "../components/ui/Timer.tsx";
import type { Item } from "../core/data/schemas.ts";
import { optionOrder } from "../core/session/options.ts";
import { useT } from "../i18n/index.ts";
import styles from "./MatrixItem.module.css";
import shared from "./screen.module.css";
import { useItemTimer } from "./useItemTimer.ts";

export type MatrixItemProps = {
  readonly item: Pick<Item, "id" | "cells" | "options">;
  /** The sitting's seed, which orders the options. */
  readonly seed: number;
  /** The stage around the matrix; `Page` brings it into view with the next item. */
  readonly stageRef: RefObject<HTMLDivElement | null>;
  /** Time already spent on the item; the timer starts from it. */
  readonly startElapsedMs: number;
  readonly current: number;
  readonly limitMs: number;
  readonly warnAfterMs: number;
  /** The chosen option's index in the item, and its display position. */
  readonly onAnswer: (optionIndex: number, position: number, rtMs: number) => void;
  readonly onExpire: () => void;
  readonly onSaveElapsed: (elapsedMs: number) => void;
};

/** One figural item with its clock, options and submit button: in the test and among a contributor's extra items. */
export function MatrixItem({
  item,
  seed,
  stageRef,
  startElapsedMs,
  current,
  limitMs,
  warnAfterMs,
  onAnswer,
  onExpire,
  onSaveElapsed,
}: MatrixItemProps) {
  const t = useT();
  const [selected, setSelected] = useState<number | null>(null);
  const { elapsedMs, finish } = useItemTimer({
    limitMs,
    savedElapsedMs: startElapsedMs,
    onSave: onSaveElapsed,
    onExpire,
  });
  const order = useMemo(() => optionOrder(seed, item.id), [seed, item.id]);

  const confirm = useCallback(() => {
    if (selected === null) return;
    const position = order.indexOf(selected);
    if (position < 0) return;
    // The deadline is checked here, not only by the timer's tick, so an
    // answer that arrives after the limit is never scored.
    const elapsed = finish();
    if (elapsed === null) return;
    if (elapsed >= limitMs) onExpire();
    else onAnswer(selected, position, elapsed);
  }, [selected, order, finish, limitMs, onAnswer, onExpire]);

  const figure = useMemo(() => <MatrixFigure cells={item.cells} current={current} />, [item.cells, current]);

  return (
    <div className={styles.item}>
      <Timer limitMs={limitMs} elapsedMs={elapsedMs} warnAfterMs={warnAfterMs} className={matrix.timer} />
      <div ref={stageRef} className={matrix.stage}>
        <div className={matrix.stageBox}>{figure}</div>
      </div>
      <OptionGrid
        className={matrix.layoutOptions}
        name={`answer-${item.id}`}
        options={item.options}
        order={order}
        value={selected}
        onChange={setSelected}
        onConfirm={confirm}
      />
      <div className={[shared.actions, matrix.submit].join(" ")}>
        <Button disabled={selected === null} onClick={confirm}>
          {t("test.submit")}
        </Button>
      </div>
      <p className={[shared.muted, matrix.hint].join(" ")}>{t("test.keyboardHint", { count: item.options.length })}</p>
    </div>
  );
}
