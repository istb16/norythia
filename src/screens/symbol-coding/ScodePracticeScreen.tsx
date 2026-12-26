import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { modalOpen } from "../../components/ui/ConfirmDialog.tsx";
import { digitOfKey, mapping, practiceDigits, sittingGlyphs } from "../../core/symbol-coding/content.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { finishPractice } from "../../core/symbol-coding/engine.ts";
import { useT } from "../../i18n/index.ts";
import { navigate, Redirect } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import shared from "../screen.module.css";
import { PRACTICE_ADVANCE_MS } from "../practiceAdvance.ts";
import { CodingView } from "./CodingView.tsx";
import { isTyping } from "./keys.ts";
import { scodePaths, taskVars } from "./paths.ts";
import styles from "./symbol-coding.module.css";

/** Unrecognised keys in a row before the half-width hint appears. */
const HINT_AFTER = 2;

/**
 * The practice: `practiceTrials` symbols with the test's key, untimed and
 * unscored. A recognised digit (keyboard or button) shows right or wrong for
 * that symbol and moves on; other typing does not move on, and after a few in
 * a row the half-width hint appears. After the last symbol a right answer
 * leads to the test's ready screen by itself; a wrong one waits for the
 * button, so the right digit can be read. Nothing but the end of practice
 * enters the session.
 */
export function ScodePracticeScreen() {
  const t = useT();
  const { data, session, commitSession } = useTestState(SYMBOL_CODING_CORE);
  const seed = session?.seed ?? 0;
  const order = useMemo(() => mapping(seed), [seed]);
  const glyphs = useMemo(() => sittingGlyphs(data.glyphs, seed), [data.glyphs, seed]);
  const digits = useMemo(() => practiceDigits(seed).slice(0, data.model.practiceTrials), [seed, data.model.practiceTrials]);
  const [index, setIndex] = useState(0);
  const [last, setLast] = useState<{ readonly asked: number; readonly given: number } | null>(null);
  const [unrecognized, setUnrecognized] = useState(0);
  const done = session?.phase !== "practice" || index >= digits.length;

  function answer(digit: number) {
    const asked = digits[index];
    if (asked === undefined) return;
    setLast({ asked, given: digit });
    setUnrecognized(0);
    setIndex(index + 1);
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (modalOpen()) return;
    const digit = digitOfKey(event);
    if (digit !== null) {
      event.preventDefault();
      answer(digit);
    } else if (isTyping(event)) {
      setUnrecognized((n) => n + 1);
    }
  });

  useEffect(() => {
    if (done) return undefined;
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [done]);

  const onLastRight = useEffectEvent(() => toTest());
  const lastRight = done && last !== null && last.given === last.asked;
  useEffect(() => {
    if (!lastRight) return undefined;
    // Every answer here moves on by itself. After the last one the wait also keeps a quick second press off the test's start.
    const id = setTimeout(() => onLastRight(), PRACTICE_ADVANCE_MS);
    return () => clearTimeout(id);
  }, [lastRight]);

  if (!session) return null;
  // Started, or practice already ended (a return to this address): on to the test.
  if (session.phase !== "practice") return <Redirect to={scodePaths.test} />;
  const vars = taskVars(data);

  function toTest() {
    const latest = session;
    if (!latest) return;
    // Also when it could not be saved: the session in memory has moved on, and the test says so.
    commitSession(finishPractice(latest));
    navigate(scodePaths.test, { replace: true });
  }

  const feedback = last && (
    <p className={styles.feedback} role="status" data-feedback={last.given === last.asked ? "correct" : "wrong"}>
      {last.given === last.asked ? t("scode.practice.correct") : t("scode.practice.wrong", { digit: last.asked })}
    </p>
  );

  return (
    <Page title={t("scode.practice.title")} focusKey={done ? "done" : "practice"}>
      <p>{t("scode.practice.intro", vars)}</p>
      {done ? (
        <div className={shared.section} data-practice-done>
          {feedback}
          {!lastRight && (
            <div className={shared.actions}>
              <Button size="large" onClick={toTest}>{t("scode.practice.toTest")}</Button>
            </div>
          )}
        </div>
      ) : (
        <>
          <p className={shared.muted} data-practice-progress>
            {t("scode.practice.progress", { current: index + 1, total: digits.length })}
          </p>
          <CodingView
            glyphs={glyphs}
            order={order}
            asked={digits[index] ?? null}
            askedKey={`practice:${index}`}
            onDigit={answer}
          />
          {feedback}
          {unrecognized >= HINT_AFTER && (
            <p className={shared.notice} role="alert" data-unrecognized>
              {t("scode.practice.unrecognized")}
            </p>
          )}
        </>
      )}
    </Page>
  );
}
