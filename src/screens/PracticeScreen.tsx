import { useEffect, useRef, useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { MatrixFigure } from "../components/matrix/MatrixFigure.tsx";
import matrix from "../components/matrix/matrix.module.css";
import { OptionGrid } from "../components/matrix/OptionGrid.tsx";
import { Button } from "../components/ui/Button.tsx";
import { formLength, testStarted } from "../core/session/engine.ts";
import { useIsMessageKey, useT } from "../i18n/index.ts";
import { navigate, Redirect } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import { useAutoAdvance } from "./practiceAdvance.ts";
import styles from "./PracticeScreen.module.css";
import shared from "./screen.module.css";

/**
 * Unscored, untimed practice. Answers live in this component only and never
 * reach the session, so the test starts exactly as it would without practice.
 * After an answer the right option is marked, and the feedback and the next
 * step appear under the options and are brought into view.
 */
export function PracticeScreen() {
  const t = useT();
  const isMessageKey = useIsMessageKey();
  // The guard lets this screen show only with a session.
  const { data, session } = useAppState();
  const items = data.practice.items;
  const total = items.length;
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const afterRef = useRef<HTMLDivElement>(null);

  function next() {
    setIndex((i) => i + 1);
    setSelected(null);
    setSubmitted(false);
  }

  useEffect(() => {
    if (submitted) afterRef.current?.scrollIntoView({ block: "nearest" });
  }, [submitted]);
  const item0 = items[index];
  // A right answer moves on by itself; a wrong one waits for "Next". The last item ends on "To the test".
  useAutoAdvance(submitted && item0 !== undefined && selected === item0.answerIndex && index < total - 1, next, index);

  if (session && testStarted(session)) return <Redirect to="/test" />;
  const item = items[index];
  if (!item) return null;
  const isLast = index >= total - 1;
  const correct = selected === item.answerIndex;
  const itemSeconds = data.model.timing.itemSeconds;

  function submit() {
    if (selected !== null) setSubmitted(true);
  }

  return (
    <Page
      title={t("practice.progress", { current: index + 1, total })}
      documentTitle={t("practice.title")}
      focusKey={item.id}
      scrollTargetRef={stageRef}
      fit
      className={matrix.practiceLayout}
    >
      {index === 0 && <p className={matrix.intro}>{t("practice.intro", { total })}</p>}
      <div ref={stageRef} className={matrix.stage}>
        <div className={matrix.stageBox}>
          <MatrixFigure cells={item.cells} current={index + 1} />
        </div>
      </div>
      <OptionGrid
        key={item.id}
        className={matrix.layoutOptions}
        name={`practice-${item.id}`}
        options={item.options}
        value={selected}
        onChange={setSelected}
        onConfirm={submit}
        disabled={submitted}
        revealIndex={submitted ? item.answerIndex : undefined}
      />
      {!submitted && (
        <div className={[shared.actions, matrix.submit].join(" ")}>
          <Button disabled={selected === null} onClick={submit}>
            {t("practice.submit")}
          </Button>
        </div>
      )}
      {submitted && (
        <div ref={afterRef} className={[styles.after, matrix.afterArea].join(" ")}>
          <div className={styles.feedback} role="status" data-feedback={item.id}>
            <p className={styles.verdict}>
              {correct ? t("practice.correct") : t("practice.incorrect", { answer: item.answerIndex + 1 })}
            </p>
            {isMessageKey(item.explainKey) && <p>{t(item.explainKey)}</p>}
          </div>
          <div className={shared.actions}>
            {isLast ? (
              <>
                <p className={shared.muted}>
                  {t("practice.toTestNote", { itemSeconds, count: formLength(data, session?.mode ?? "standard") })}
                </p>
                <Button size="large" onClick={() => navigate("/test", { replace: true })}>{t("practice.toTest")}</Button>
              </>
            ) : (
              <Button onClick={next}>{t("practice.next")}</Button>
            )}
          </div>
        </div>
      )}
    </Page>
  );
}
