import { useMemo } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { buttonClass } from "../../components/ui/Button.tsx";
import { RETAKE_DAYS } from "../../config.ts";
import { isOutsideClaim, vocabNotes, type VocabNote } from "../../core/vocabulary/conditions.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { computeVocabResult, type VocabResult } from "../../core/vocabulary/engine.ts";
import { experimental } from "../../core/vocabulary/schemas.ts";
import { useT, type Translate } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { formatPercent, formatTheta, formatThetaBound } from "../format.ts";
import shared from "../screen.module.css";
import { taskVars, vocabPaths } from "./paths.ts";
import { conditionText } from "./result.ts";

/** The text of a flag's note on the details screen, with its values. */
function noteText(t: Translate, note: VocabNote, result: VocabResult): string {
  switch (note) {
    case "timeouts":
      return t("vocab.details.timeouts", { timeouts: result.timeouts.timeouts, count: result.timeouts.total, maxShare: formatPercent(result.timeouts.maxShare) });
    case "fast":
      return t("vocab.details.fast", { meanMs: Math.round(result.fast.meanMs ?? 0), minMs: result.fast.minMs });
    case "interrupted":
      return t("vocab.details.interrupted", { hidden: result.interrupted.hidden, clock: result.interrupted.clock });
    case "retake":
      return t("details.interval.retake", { retakeDays: RETAKE_DAYS });
  }
}

export function VocabDetailsScreen() {
  const t = useT();
  const { data, session } = useTestState(VOCABULARY_CORE);
  const result = useMemo(() => (session ? computeVocabResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const corrected = result.corrected;
  const outside = isOutsideClaim(result);
  const norms = data.scale.norms;

  return (
    <Page title={t("details.title")}>
      <section className={shared.section} aria-labelledby="vocab-details-theta">
        <h2 id="vocab-details-theta" className={shared.sectionTitle}>
          {t("details.theta.heading")}
        </h2>
        <p>{t("vocab.details.theta.body")}</p>
        <p data-theta-values>
          {t(outside ? "details.theta.values.outside" : "details.theta.values", {
            theta: formatThetaBound(corrected.theta, t),
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
            eap: formatTheta(result.eap),
          })}
        </p>
      </section>

      <section className={shared.section} aria-labelledby="vocab-details-interval">
        <h2 id="vocab-details-interval" className={shared.sectionTitle}>
          {t("details.interval.heading")}
        </h2>
        <p>{t("vocab.details.interval.body")}</p>
        {vocabNotes(result).map((note) => (
          <p key={note} data-interval-note={note}>
            {noteText(t, note, result)}
          </p>
        ))}
      </section>

      {experimental(data.status) && (
        <section className={shared.section} aria-labelledby="vocab-details-experimental" data-experimental>
          <h2 id="vocab-details-experimental" className={shared.sectionTitle}>
            {t("vocab.details.experimental.heading")}
          </h2>
          <p>{t("vocab.details.experimental.body")}</p>
          <ul className={shared.list}>
            {data.status.conditions
              .filter((c) => !c.met)
              .map((c) => (
                <li key={c.id} data-missed={c.id}>
                  {conditionText(t, c)}
                </li>
              ))}
          </ul>
        </section>
      )}

      <section className={shared.section} aria-labelledby="vocab-details-conditions">
        <h2 id="vocab-details-conditions" className={shared.sectionTitle}>
          {t("details.conditions.heading")}
        </h2>
        <p>{t("vocab.details.conditions.body")}</p>
        <p data-language>{t("vocab.details.language")}</p>
        <p data-self-timed>{t("vocab.details.selfTimed", taskVars(data))}</p>
      </section>

      {norms && (
        <section className={shared.section} aria-labelledby="vocab-details-norm" data-norms>
          <h2 id="vocab-details-norm" className={shared.sectionTitle}>
            {t("vocab.details.norm.heading")}
          </h2>
          <p>{t("vocab.details.norm.body", { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}</p>
          <p data-not-comparable>{t("vocab.details.notComparable")}</p>
        </section>
      )}

      <div className={shared.actions}>
        <Link to="/sources" className={shared.textLink}>
          {t("details.sourcesLink")}
        </Link>
      </div>
      <div className={shared.actions}>
        <Link to={vocabPaths.result} className={buttonClass("secondary")}>
          {t("details.back")}
        </Link>
      </div>
    </Page>
  );
}
