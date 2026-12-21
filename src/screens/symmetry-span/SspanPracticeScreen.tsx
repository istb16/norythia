import { useEffect, useMemo, useRef, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { practiceCombined, practicePatterns, practiceSquares, serialScore, type Pattern } from "../../core/symmetry-span/content.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { processingLimitFrom, sspanStarted, withProcessingLimit } from "../../core/symmetry-span/engine.ts";
import { useT } from "../../i18n/index.ts";
import { navigate, Redirect } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { useAutoAdvance } from "../practiceAdvance.ts";
import { formatSeconds } from "../format.ts";
import shared from "../screen.module.css";
import { PatternFigure } from "./figures.tsx";
import { sspanPaths, taskVars } from "./paths.ts";
import styles from "./symmetry-span.module.css";
import { ANSWER_SELECTOR, TrialRun, useFocusOnShow, type Judgment } from "./TrialRun.tsx";

type Part = "squares" | "judgments" | "combined" | "done";

/** What the person sees after an item: a recall score, a judgment, or a combined trial. */
type Feedback =
  | { readonly kind: "recall"; readonly score: number; readonly count: number; readonly judgments?: readonly Judgment[] }
  | { readonly kind: "judgment"; readonly correct: boolean };

/** Whether the item was fully right: a judgment, or a recall with every square right (and every judgment right). */
function isRight(feedback: Feedback): boolean {
  if (feedback.kind === "judgment") return feedback.correct;
  return feedback.score === feedback.count && (feedback.judgments?.every((j) => j.correct) ?? true);
}

/** One practice judgment; its clock starts when the pattern is shown. Mount one per pattern. */
function PracticeJudgment({ pattern, onAnswer }: { readonly pattern: Pattern; readonly onAnswer: (correct: boolean, rtMs: number) => void }) {
  const t = useT();
  const shownAt = useRef<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useFocusOnShow(root, ANSWER_SELECTOR, true);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);
  return (
    <div className={styles.stage} data-stage="judge" ref={root}>
      <PatternFigure pattern={pattern} />
      <p id="sspan-question">{t("sspan.trial.question")}</p>
      <div className={styles.answers} role="group" aria-labelledby="sspan-question">
        {([true, false] as const).map((answer) => (
          <Button key={String(answer)} onClick={() => onAnswer(answer === pattern.symmetric, Date.now() - (shownAt.current ?? Date.now()))}>
            {t(answer ? "sspan.trial.yes" : "sspan.trial.no")}
          </Button>
        ))}
      </div>
    </div>
  );
}

/**
 * Unscored practice in the source's three parts: squares only, judgments
 * only (their times set the processing deadline, once, at the end of the
 * part), and both together under the deadline. Right or wrong is shown in
 * practice only. Nothing else enters the session.
 */
export function SspanPracticeScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(SYMMETRY_SPAN_CORE);
  const { model } = data;
  const [part, setPart] = useState<Part>("squares");
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const rts = useRef<number[]>([]);
  const seed = session?.seed ?? 0;
  const patterns = useMemo(() => practicePatterns(model, seed, model.practice.judgments), [model, seed]);

  const total =
    part === "squares" ? model.practice.squareSetSizes.length : part === "judgments" ? model.practice.judgments : model.practice.combinedTrials;

  // Each part starts on its own button, so reading the next part's instructions is never timed: the first
  // judgment's time would otherwise include it and widen the processing deadline the test uses.
  function nextPart(after: Part) {
    setPart(after);
    setStarted(false);
    setIndex(0);
    setFeedback(null);
  }

  function next() {
    setFeedback(null);
    if (index + 1 < total) {
      setIndex(index + 1);
      return;
    }
    if (part === "squares") nextPart("judgments");
    else if (part === "judgments") finishJudgments();
    else nextPart("done");
  }

  function finishJudgments() {
    if (session && session.processingLimitMs === null) {
      const limit = processingLimitFrom(rts.current, model.processingLimit);
      const result = commitSession(withProcessingLimit(session, limit));
      if (result === "failed") setSaveFailed(true);
      if (result === "stale") return;
    }
    nextPart("combined");
  }

  // A right answer moves on by itself; a wrong or partly right one waits for "Next". The judgments part always
  // waits: the next judgment's clock starts when it is shown, and its time sets the test's processing deadline,
  // so each judgment begins on the person's own press.
  useAutoAdvance(feedback !== null && part !== "judgments" && isRight(feedback), next, `${part}:${index}`);

  if (!session) return null;
  if (sspanStarted(session)) return <Redirect to={sspanPaths.test} />;
  const limitMs = session.processingLimitMs;
  const vars = taskVars(data);

  function begin() {
    setStarted(true);
  }

  const headings = {
    squares: ["sspan.practice.squares.heading", "sspan.practice.squares.body"],
    judgments: ["sspan.practice.judgments.heading", "sspan.practice.judgments.body"],
    combined: ["sspan.practice.combined.heading", "sspan.practice.combined.body"],
  } as const;

  let body;
  if (part === "done") {
    body = (
      <section className={shared.section} aria-labelledby="sspan-practice-done" data-practice-done>
        <h2 id="sspan-practice-done" className={shared.sectionTitle}>
          {t("sspan.practice.done.heading")}
        </h2>
        {limitMs !== null && <p>{t("sspan.practice.limit", { seconds: formatSeconds(limitMs) })}</p>}
        <p>{t("sspan.practice.toTestNote", vars)}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={() => navigate(sspanPaths.test, { replace: true })}>{t("sspan.practice.toTest")}</Button>
        </div>
      </section>
    );
  } else if (!started) {
    body = (
      <div className={shared.actions}>
        <Button onClick={begin}>{t("sspan.practice.start")}</Button>
      </div>
    );
  } else if (feedback !== null) {
    body = (
      <div className={styles.stage} data-feedback>
        <p className={styles.feedback} role="status">
          {feedback.kind === "judgment"
            ? t(feedback.correct ? "sspan.practice.judgment.correct" : "sspan.practice.judgment.incorrect")
            : t("sspan.practice.recall.feedback", { score: feedback.score, count: feedback.count })}
        </p>
        {feedback.kind === "recall" && feedback.judgments && (
          <p role="status">
            {t("sspan.practice.combined.feedback", {
              correct: feedback.judgments.filter((j) => j.correct).length,
              total: feedback.judgments.length,
            })}
          </p>
        )}
        <div className={shared.actions}>
          <Button onClick={next}>{t("sspan.practice.next")}</Button>
        </div>
      </div>
    );
  } else if (part === "judgments") {
    const pattern = patterns[index];
    body = pattern && (
      <PracticeJudgment
        key={`judgment:${index}`}
        pattern={pattern}
        onAnswer={(correct, rtMs) => {
          rts.current = [...rts.current.slice(0, index), rtMs];
          setFeedback({ kind: "judgment", correct });
        }}
      />
    );
  } else if (part === "squares") {
    const setSize = model.practice.squareSetSizes[index] ?? 0;
    const squares = practiceSquares(model, seed, index, setSize);
    body = (
      <TrialRun
        key={`squares:${index}`}
        content={{ squares, patterns: [] }}
        mode="squares"
        grid={model.grid}
        timing={model.timing}
        deadlineMs={model.processingLimit.maxMs}
        allowBlank={model.allowBlank}
        recallRepeats={model.recallRepeats}
        onSubmit={(recalled) => setFeedback({ kind: "recall", score: serialScore(squares, recalled), count: setSize })}
      />
    );
  } else {
    const setSize = model.practice.combinedSetSize;
    const content = practiceCombined(model, seed, index, setSize);
    body = (
      <TrialRun
        key={`combined:${index}`}
        content={content}
        mode="combined"
        grid={model.grid}
        timing={model.timing}
        deadlineMs={limitMs ?? model.processingLimit.maxMs}
        allowBlank={model.allowBlank}
        recallRepeats={model.recallRepeats}
        onSubmit={(recalled, judgments) =>
          setFeedback({ kind: "recall", score: serialScore(content.squares, recalled), count: setSize, judgments })
        }
      />
    );
  }

  return (
    <Page title={t("sspan.practice.title")} focusKey={`${part}:${started ? index : "intro"}:${feedback ? "f" : ""}`}>
      <p>{t("sspan.practice.intro")}</p>
      {part !== "done" && (
        <section className={shared.section} aria-labelledby="sspan-practice-part" data-practice-part={part}>
          <h2 id="sspan-practice-part" className={shared.sectionTitle}>
            {t(headings[part][0])}
          </h2>
          <p>{t(headings[part][1], { ...vars, trials: total, judgments: model.practice.judgments })}</p>
        </section>
      )}
      {started && part !== "done" && <p className={shared.muted}>{t("sspan.practice.progress", { current: index + 1, total })}</p>}
      {saveFailed && (
        <p className={shared.notice} role="alert">
          {t("test.saveFailed")}
        </p>
      )}
      {body}
    </Page>
  );
}
