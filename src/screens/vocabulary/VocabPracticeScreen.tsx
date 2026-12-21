import { useRef, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { finishPractice, vocabStarted } from "../../core/vocabulary/engine.ts";
import { answerIndex } from "../../core/vocabulary/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { navigate, Redirect } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { useAutoAdvance } from "../practiceAdvance.ts";
import shared from "../screen.module.css";
import { useFocusOnShow } from "../symmetry-span/TrialRun.tsx";
import { taskVars, vocabPaths } from "./paths.ts";
import styles from "./vocabulary.module.css";
import { WordView } from "./WordView.tsx";

/**
 * The practice: the practice words of the items file, untimed and unscored.
 * After each answer the closest word is shown, marked with text. Nothing but
 * the end of practice enters the session.
 */
export function VocabPracticeScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(VOCABULARY_CORE);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  // After an answer the focus moves to "Next", past the options now marked.
  useFocusOnShow(feedbackRef, "button", chosen !== null, index);

  const current = session?.phase === "practice" ? data.items.practice[index] : undefined;
  // A right answer moves on by itself; a wrong one waits for "Next".
  useAutoAdvance(
    current !== undefined && chosen !== null && chosen === answerIndex(current),
    () => {
      setIndex((i) => i + 1);
      setChosen(null);
    },
    index,
  );

  if (!session) return null;
  // Going back during the test must not show practice while a word's time runs.
  if (vocabStarted(session)) return <Redirect to={vocabPaths.test} />;
  const vars = taskVars(data);
  const words = data.items.practice;
  const word = words[index];
  const done = session.phase !== "practice" || word === undefined;

  function next() {
    setIndex(index + 1);
    setChosen(null);
  }

  function toTest() {
    const latest = session;
    if (!latest) return;
    if (commitSession(finishPractice(latest)) !== "failed") navigate(vocabPaths.test, { replace: true });
  }

  let body;
  if (done || !word) {
    body = (
      <section className={shared.section} aria-labelledby="vocab-practice-done" data-practice-done>
        <h2 id="vocab-practice-done" className={shared.sectionTitle}>
          {t("vocab.practice.done.heading")}
        </h2>
        <p>{t("vocab.practice.toTestNote", vars)}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={toTest}>{t("vocab.practice.toTest")}</Button>
        </div>
      </section>
    );
  } else {
    const right = chosen !== null && chosen === answerIndex(word);
    body = (
      <>
        <p className={shared.muted} data-practice-progress>
          {t("vocab.practice.progress", { current: index + 1, total: words.length })}
        </p>
        <WordView word={word} revealed={chosen} wordKey={`practice:${index}`} onChoose={setChosen} />
        {chosen !== null && (
          <div data-feedback ref={feedbackRef}>
            <p className={styles.feedback} role="status" data-result={right ? "correct" : "wrong"}>
              {right ? t("vocab.practice.correct") : t("vocab.practice.wrong", { answer: word.answer })}
            </p>
            <div className={shared.actions}>
              <Button onClick={next}>{t("vocab.practice.next")}</Button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <Page title={t("vocab.practice.title")} focusKey={done ? "done" : `practice:${index}`}>
      <p>{t("vocab.practice.intro", vars)}</p>
      {body}
    </Page>
  );
}
