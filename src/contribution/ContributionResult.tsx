import { useEffect, useRef, useState } from "react";
import { useVisibleTests } from "../battery/context.ts";
import { Button } from "../components/ui/Button.tsx";
import { inRun } from "../core/battery/run.ts";
import type { DeleteOutcome } from "../core/contribution/client.ts";
import { buildDocument, invalidFields, isExcluded, type TakenTest } from "../core/contribution/document.ts";
import { showNumber } from "../core/contribution/record.ts";
import { MATRIX_CORE } from "../core/session/definition.ts";
import { useLocale, useT } from "../i18n/index.ts";
import { useAppState, useRun, useTestStates } from "../screens/AppState.tsx";
import shared from "../screens/screen.module.css";
import { deviceKind, sendContribution, updateContribution, useContribution, useContributionRecord } from "./contribution.ts";
import styles from "./contribution.module.css";
import { DeleteContribution } from "./DeleteContribution.tsx";

/**
 * On the finished run's result, for a contributor: sends the answers once,
 * says so, and gives the number that deletes them. The result above never
 * waits for it and does not change with it.
 */
export function ContributionResult() {
  const t = useT();
  const [locale] = useLocale();
  const { run } = useRun();
  const { data, session: figural } = useAppState();
  const states = useTestStates();
  const tests = useVisibleTests();
  const contribution = useContribution(run);
  const { numbers } = useContributionRecord();
  const [failed, setFailed] = useState(false);
  const [outcome, setOutcome] = useState<DeleteOutcome | null>(null);
  const tried = useRef(false);

  async function send() {
    if (contribution === null || run === null) return;
    if (figural && isExcluded(figural, data)) {
      updateContribution(contribution.number, { state: "excluded" });
      return;
    }
    setFailed(false);
    const taken = tests.flatMap((test): TakenTest[] => {
      const session = states.find((s) => s.id === test.core.id)?.session;
      return session?.status === "finished" && inRun(run, test.core.id, session) ? [{ core: test.core, session }] : [];
    });
    const matrix = taken.find((test) => test.core.id === MATRIX_CORE.id);
    if (!matrix) {
      setFailed(true);
      return;
    }
    const document = buildDocument({
      contribution,
      matrix,
      others: taken.filter((test) => test !== matrix),
      language: locale,
      device: deviceKind(),
      now: Date.now(),
    });
    const ok = invalidFields(document).length === 0 && (await sendContribution(contribution.number, document));
    setFailed(!ok);
  }

  const due = contribution?.state === "open";
  useEffect(() => {
    if (!due || tried.current) return;
    tried.current = true;
    void send();
  });

  if (contribution === null) return null;
  const { state, number } = contribution;
  // What was sent after the simple mode stays when the sitting carried on from it is excluded.
  const kept = state === "excluded" && numbers.some((n) => n.number === number);
  const deletable = state === "sent" || kept;
  return (
    <section className={shared.section} aria-labelledby="contribution-heading" data-contribution={state}>
      <h2 id="contribution-heading" className={shared.sectionTitle}>
        {t("contribute.result.heading")}
      </h2>
      <p role="status">
        {state === "sent" && outcome !== "failed" && t("contribute.result.sent")}
        {deletable && outcome === "failed" && t("contribute.delete.failed")}
        {state === "excluded" && !(kept && outcome === "failed") && t("contribute.result.excluded")}
        {state === "deleted" && t(outcome === "missing" ? "contribute.delete.missing" : "contribute.delete.done")}
        {due && t(failed ? "contribute.result.failed" : "contribute.result.sending")}
      </p>
      {kept && <p>{t("contribute.result.kept")}</p>}
      {due && failed && (
        <div className={shared.actions}>
          <Button variant="secondary" onClick={() => void send()}>
            {t("contribute.result.retry")}
          </Button>
        </div>
      )}
      {deletable && (
        <>
          <p>
            {t("contribute.number.label")} <span className={styles.number}>{showNumber(number)}</span>
          </p>
          <p className={shared.muted}>{t("contribute.number.note")}</p>
          <div className={shared.actions}>
            <DeleteContribution number={number} onOutcome={setOutcome} />
          </div>
        </>
      )}
    </section>
  );
}
