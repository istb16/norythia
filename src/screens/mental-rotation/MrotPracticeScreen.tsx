import { useMemo, useRef, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { bitsOf, correctCount, practiceContent, selectedOf, selectionCount, trialScore } from "../../core/mental-rotation/content.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { mrotStarted } from "../../core/mental-rotation/engine.ts";
import { useT } from "../../i18n/index.ts";
import { navigate, Redirect } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { useAutoAdvance } from "../practiceAdvance.ts";
import shared from "../screen.module.css";
import { useFocusOnShow } from "../symmetry-span/TrialRun.tsx";
import styles from "./mental-rotation.module.css";
import { mrotPaths, taskVars } from "./paths.ts";
import { TrialView } from "./TrialView.tsx";

/**
 * The practice: `model.practice.trials` trials, one per block condition in
 * an order drawn from the seed, untimed and unscored. After each answer the
 * alternatives show right and wrong in text. Nothing enters the session.
 */
export function MrotPracticeScreen() {
  const t = useT();
  const { data, session } = useTestState(MENTAL_ROTATION_CORE);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState("");
  const [revealed, setRevealed] = useState(false);
  const seed = session?.seed ?? 0;
  const trials = data.model.practice.trials;
  const content = useMemo(() => practiceContent(data, seed, trials), [data, seed, trials]);
  const feedbackRef = useRef<HTMLDivElement>(null);
  // After an answer the focus moves to "Next", past the alternatives now showing right and wrong.
  useFocusOnShow(feedbackRef, "button", revealed, index);

  const lastBlock = content[index];
  const lastTrial = lastBlock?.trials[0];
  // A fully right answer moves on by itself; otherwise "Next" stays.
  useAutoAdvance(
    revealed && lastBlock !== undefined && lastTrial !== undefined && trialScore(lastTrial, selected.padEnd(lastTrial.alternatives.length, "0")) === correctCount(lastBlock),
    () => {
      setIndex((i) => i + 1);
      setSelected("");
      setRevealed(false);
    },
    index,
  );

  if (!session) return null;
  // Going back during a block must not show practice while the block's time runs.
  if (mrotStarted(session)) return <Redirect to={mrotPaths.test} />;
  const vars = taskVars(data);
  const done = index >= content.length;
  const block = content[index];
  const trial = block?.trials[0];

  function toggle(i: number) {
    if (!block || !trial) return;
    const bits = selectedOf(selected.padEnd(trial.alternatives.length, "0"));
    if (!bits[i] && bits.filter(Boolean).length >= correctCount(block)) return;
    bits[i] = !bits[i];
    setSelected(bitsOf(bits));
  }

  function next() {
    setIndex(index + 1);
    setSelected("");
    setRevealed(false);
  }

  let body;
  if (done || !block || !trial) {
    body = (
      <section className={shared.section} aria-labelledby="mrot-practice-done" data-practice-done>
        <h2 id="mrot-practice-done" className={shared.sectionTitle}>
          {t("mrot.practice.done.heading")}
        </h2>
        <p>{t("mrot.practice.toTestNote", vars)}</p>
        <div className={shared.actions}>
          <Button size="large" onClick={() => navigate(mrotPaths.test, { replace: true })}>{t("mrot.practice.toTest")}</Button>
        </div>
      </section>
    );
  } else {
    const figure = data.figures.figures[trial.figure];
    const bits = selected.padEnd(trial.alternatives.length, "0");
    body = (
      <>
        <p className={shared.muted}>{t("mrot.practice.progress", { current: index + 1, total: content.length })}</p>
        {figure && (
          <TrialView
            cubes={figure.cubes}
            trial={trial}
            block={block}
            rows={block.alternatives === 2 ? data.model.layout.rows2 : data.model.layout.rows8}
            selected={bits}
            reveal={revealed}
            trialKey={`practice:${index}`}
            onToggle={toggle}
            onConfirm={() => setRevealed(true)}
          />
        )}
        {revealed && (
          <div data-feedback ref={feedbackRef}>
            <p className={styles.feedback} role="status">
              {t("mrot.practice.feedback", { selected: selectionCount(bits), correct: trialScore(trial, bits), needed: correctCount(block) })}
            </p>
            <div className={shared.actions}>
              <Button onClick={next}>{t("mrot.practice.next")}</Button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <Page title={t("mrot.practice.title")} focusKey={done ? "done" : `practice:${index}`}>
      <p>{t("mrot.practice.intro", vars)}</p>
      {body}
    </Page>
  );
}
