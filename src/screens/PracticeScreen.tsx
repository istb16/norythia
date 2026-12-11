import { useState } from "react";
import { Page } from "../components/layout/Page.tsx";
import { MatrixFigure } from "../components/matrix/MatrixFigure.tsx";
import { OptionGrid } from "../components/matrix/OptionGrid.tsx";
import { Button } from "../components/ui/Button.tsx";
import { formLength } from "../core/session/engine.ts";
import { useIsMessageKey, useT } from "../i18n/index.ts";
import { navigate } from "../router/router.tsx";
import { useAppState } from "./AppState.tsx";
import styles from "./PracticeScreen.module.css";
import shared from "./screen.module.css";

/**
 * Unscored, untimed practice. Answers live in this component only and never
 * reach the session, so the test starts exactly as it would without practice.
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

  const item = items[index];
  if (!item) return null;
  const isLast = index >= total - 1;
  const correct = selected === item.answerIndex;
  const itemSeconds = data.model.timing.itemSeconds;

  function submit() {
    if (selected !== null) setSubmitted(true);
  }

  function next() {
    setIndex((i) => i + 1);
    setSelected(null);
    setSubmitted(false);
  }

  return (
    <Page title={t("practice.title")} focusKey={item.id}>
      <p>{t("practice.intro", { total })}</p>
      <p className={shared.muted}>{t("practice.progress", { current: index + 1, total })}</p>
      <MatrixFigure cells={item.cells} current={index + 1} />
      <OptionGrid
        key={item.id}
        name={`practice-${item.id}`}
        options={item.options}
        value={selected}
        onChange={setSelected}
        onConfirm={submit}
        disabled={submitted}
      />
      {!submitted && (
        <div className={shared.actions}>
          <Button disabled={selected === null} onClick={submit}>
            {t("practice.submit")}
          </Button>
        </div>
      )}
      {submitted && (
        <div className={styles.feedback} role="status" data-feedback={item.id}>
          <p className={styles.verdict}>
            {correct ? t("practice.correct") : t("practice.incorrect", { answer: item.answerIndex + 1 })}
          </p>
          {isMessageKey(item.explainKey) && <p>{t(item.explainKey)}</p>}
        </div>
      )}
      {submitted && (
        <div className={shared.actions}>
          {isLast ? (
            <>
              <p className={shared.muted}>
                {t("practice.toTestNote", { itemSeconds, count: formLength(data, session?.mode ?? "standard") })}
              </p>
              <Button onClick={() => navigate("/test")}>{t("practice.toTest")}</Button>
            </>
          ) : (
            <Button onClick={next}>{t("practice.next")}</Button>
          )}
        </div>
      )}
    </Page>
  );
}
