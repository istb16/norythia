import { useEffect, useRef, useState, type RefObject } from "react";
import { Button } from "../../components/ui/Button.tsx";
import type { TrialContent } from "../../core/symmetry-span/content.ts";
import { BLANK } from "../../core/symmetry-span/engine.ts";
import { useT } from "../../i18n/index.ts";
import shared from "../screen.module.css";
import { PatternFigure, RecallGrid, SquareGrid, padRecall } from "./figures.tsx";
import styles from "./symmetry-span.module.css";

/** One symmetry judgment of a trial. */
export type Judgment = { readonly correct: boolean; readonly timedOut: boolean };

export type TrialRunProps = {
  readonly content: TrialContent;
  /** `squares`: squares only (practice); `combined`: a judgment before each square. */
  readonly mode: "squares" | "combined";
  readonly grid: { readonly rows: number; readonly cols: number };
  /**
   * How long to say that the trial is starting before it does; 0 (the
   * default) starts at once. For a trial that no button of its own begins.
   */
  readonly leadMs?: number;
  readonly timing: { readonly squareMs: number; readonly gapMs: number };
  /** The judgment deadline; a judgment not given by then is late (wrong). */
  readonly deadlineMs: number;
  readonly allowBlank: boolean;
  readonly recallRepeats: boolean;
  /** Called once when the last square has been shown, before recall opens. */
  readonly onPresented?: () => void;
  /** Called once with the recalled cells (one per position) and the judgments. */
  readonly onSubmit: (recalled: number[], judgments: readonly Judgment[]) => void;
};

/**
 * Moves focus to the first element of `ref` matching `selector` whenever
 * `active` turns on or `key` changes. The answer buttons are replaced between
 * stages, which would drop focus to the document; the move is deferred one
 * microtask so it lands after the page's own focus reset to its heading.
 * With `preventScroll` the page stays where it is.
 */
export function useFocusOnShow(
  ref: RefObject<HTMLElement | null>,
  selector: string,
  active: boolean,
  key: unknown = null,
  preventScroll = false,
): void {
  useEffect(() => {
    if (!active) return undefined;
    let live = true;
    void Promise.resolve().then(() => {
      if (live) ref.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll });
    });
    return () => {
      live = false;
    };
  }, [ref, selector, active, key, preventScroll]);
}

/** Selects the first answer button of a judgment. */
export const ANSWER_SELECTOR = "button";

type Stage = "lead" | "judge" | "square" | "gap" | "recall";

/**
 * One trial from its content: for each position, a pattern to judge (in
 * `combined` mode), then the square for `squareMs`, then an empty grid for
 * `gapMs`; then recall. Everything lives in this component, so leaving it
 * drops the attempt (the test screen restarts an interrupted attempt).
 * Mount one per attempt (key it by the attempt).
 */
export function TrialRun({ content, mode, grid, leadMs = 0, timing, deadlineMs, allowBlank, recallRepeats, onPresented, onSubmit }: TrialRunProps) {
  const t = useT();
  const length = content.squares.length;
  const first: Stage = mode === "combined" ? "judge" : "square";
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState<Stage>(leadMs > 0 ? "lead" : first);
  const [chosen, setChosen] = useState<number[]>([]);
  const judgments = useRef<Judgment[]>([]);
  /** When the current judgment was shown; its deadline is checked against this, not only by the timer. */
  const judgeShownAt = useRef(0);
  const judgeRef = useRef<HTMLDivElement>(null);
  const recallRef = useRef<HTMLDivElement>(null);
  useFocusOnShow(judgeRef, ANSWER_SELECTOR, stage === "judge", step);
  // The recall grid is one tab stop (roving); focus that cell. The grid is where the squares were just shown,
  // so the page must not scroll.
  useFocusOnShow(recallRef, 'button[tabindex="0"]', stage === "recall", null, true);
  const presented = useRef(false);
  const submitted = useRef(false);
  const onPresentedRef = useRef(onPresented);
  useEffect(() => {
    onPresentedRef.current = onPresented;
  });

  function afterGap() {
    if (step + 1 < length) {
      setStep(step + 1);
      setStage(first);
    } else {
      setStage("recall");
    }
  }

  function judge(answer: boolean | null) {
    if (stage !== "judge") return;
    const pattern = content.patterns[step];
    // An answer at or after the deadline is late even if the timer's callback was delayed.
    const late = answer === null || Date.now() - judgeShownAt.current >= deadlineMs;
    judgments.current = [...judgments.current, { correct: !late && answer === pattern?.symmetric, timedOut: late }];
    setStage("square");
  }

  // The deadline of a judgment, and the timed parts of the presentation.
  useEffect(() => {
    if (stage === "lead") {
      const id = window.setTimeout(() => setStage(first), leadMs);
      return () => window.clearTimeout(id);
    }
    if (stage === "judge") {
      judgeShownAt.current = Date.now();
      const id = window.setTimeout(() => judge(null), deadlineMs);
      return () => window.clearTimeout(id);
    }
    if (stage === "square") {
      const id = window.setTimeout(() => setStage("gap"), timing.squareMs);
      return () => window.clearTimeout(id);
    }
    if (stage === "gap") {
      const id = window.setTimeout(afterGap, timing.gapMs);
      return () => window.clearTimeout(id);
    }
    if (!presented.current) {
      presented.current = true;
      onPresentedRef.current?.();
    }
    return undefined;
    // `judge` and `afterGap` read the current step; the timers restart with each stage and step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, step]);

  function submit() {
    if (submitted.current) return;
    submitted.current = true;
    onSubmit(padRecall(chosen, length), judgments.current);
  }

  if (stage === "lead") {
    return (
      <div className={styles.stage} data-stage="lead">
        <p role="status">{t("sspan.trial.lead")}</p>
      </div>
    );
  }
  if (stage === "judge") {
    const pattern = content.patterns[step];
    if (!pattern) return null;
    return (
      <div className={styles.stage} data-stage="judge" ref={judgeRef}>
        <PatternFigure pattern={pattern} />
        <p id="sspan-question">{t("sspan.trial.question")}</p>
        <div className={styles.answers} role="group" aria-labelledby="sspan-question">
          <Button onClick={() => judge(true)}>{t("sspan.trial.yes")}</Button>
          <Button onClick={() => judge(false)}>{t("sspan.trial.no")}</Button>
        </div>
      </div>
    );
  }
  if (stage === "square" || stage === "gap") {
    return (
      <div className={styles.stage} data-stage={stage}>
        <SquareGrid rows={grid.rows} cols={grid.cols} square={stage === "square" ? (content.squares[step] ?? null) : null} />
        <p className={shared.muted}>{t("sspan.trial.watch")}</p>
      </div>
    );
  }
  const full = chosen.length >= length;
  return (
    <div className={styles.stage} data-stage="recall" ref={recallRef}>
      {/* First, as the grid of the squares was: anything above it would move the cells. */}
      <RecallGrid
        describedBy="sspan-recall"
        rows={grid.rows}
        cols={grid.cols}
        chosen={chosen}
        canChoose={!full}
        repeats={recallRepeats}
        onChoose={(cell) => setChosen((c) => (c.length < length ? [...c, cell] : c))}
      />
      <div className={styles.recallText}>
        <p id="sspan-recall">{t("sspan.trial.recall.heading")}</p>
        <p aria-live="polite">{t("sspan.trial.recall.count", { count: chosen.length, total: length })}</p>
      </div>
      {/* Before the hints, so a phone keeps Submit in view with the grid. */}
      <div className={[shared.actions, styles.recallActions].join(" ")}>
        {allowBlank && (
          <Button variant="secondary" disabled={full} onClick={() => setChosen((c) => (c.length < length ? [...c, BLANK] : c))}>
            {t("sspan.trial.recall.blank")}
          </Button>
        )}
        <Button variant="secondary" disabled={chosen.length === 0} onClick={() => setChosen([])}>
          {t("sspan.trial.recall.clear")}
        </Button>
        <Button disabled={!full} onClick={submit}>
          {t("sspan.trial.recall.submit")}
        </Button>
      </div>
      <div className={shared.muted}>
        {allowBlank && <p>{t("sspan.trial.recall.hintBlank")}</p>}
        <p className={styles.keyboardHint}>{t("sspan.trial.recall.hint")}</p>
      </div>
    </div>
  );
}
