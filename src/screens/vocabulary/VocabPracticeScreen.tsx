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
    next,
    index,
  );

  if (!session) return null;
  // Going back during the test must not show practice while a word's time runs.
  if (vocabStarted(session)) return <Redirect to={vocabPaths.test} />;
  const vars = taskVars(data);
  const words = data.items.practice;
  const word = words[index];
  // Practice already ended (a return to this address): on to the test, not practice again.
  if (session.phase !== "practice") return <Redirect to={vocabPaths.test} />;
  if (!word) return null;

  function next() {
    // The test's ready screen says what comes next, so nothing stands between it and the last practice word.
    if (index + 1 >= data.items.practice.length) {
      toTest();
      return;
    }
    setIndex(index + 1);
    setChosen(null);
  }

  function toTest() {
    const latest = session;
    if (!latest) return;
    // Also when it could not be saved: the session in memory has moved on, and the test says so.
    commitSession(finishPractice(latest));
    navigate(vocabPaths.test, { replace: true });
  }

  const right = chosen !== null && chosen === answerIndex(word);
  return (
    <Page title={t("vocab.practice.title")} focusKey={`practice:${index}`}>
      {index === 0 && <p>{t("vocab.practice.intro", vars)}</p>}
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
    </Page>
  );
}
