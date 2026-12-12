import { useMemo } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { RETAKE_DAYS } from "../../config.ts";
import { isOutsideClaim, mrotNotes } from "../../core/mental-rotation/conditions.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { computeMrotResult } from "../../core/mental-rotation/engine.ts";
import { experimental } from "../../core/mental-rotation/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { buttonClass } from "../../components/ui/Button.tsx";
import { Link } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { formatDecimal, formatPercent, formatTheta, formatThetaBound } from "../format.ts";
import shared from "../screen.module.css";
import { alternativeVars } from "./method.ts";
import { mrotPaths } from "./paths.ts";
import { conditionText } from "./result.ts";

export function MrotDetailsScreen() {
  const t = useT();
  const { data, session } = useTestState(MENTAL_ROTATION_CORE);
  const result = useMemo(() => (session ? computeMrotResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const corrected = result.corrected;
  const outside = isOutsideClaim(result);
  const norms = data.scale.norms;
  const { model } = data;

  return (
    <Page title={t("details.title")}>
      <section className={shared.section} aria-labelledby="mrot-details-theta">
        <h2 id="mrot-details-theta" className={shared.sectionTitle}>
          {t("details.theta.heading")}
        </h2>
        <p>{t("mrot.details.theta.body")}</p>
        <p data-theta-values>
          {t(outside ? "details.theta.values.outside" : "details.theta.values", {
            theta: formatThetaBound(corrected.theta, t),
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
            eap: formatTheta(result.eap),
          })}
        </p>
      </section>

      <section className={shared.section} aria-labelledby="mrot-details-interval">
        <h2 id="mrot-details-interval" className={shared.sectionTitle}>
          {t("details.interval.heading")}
        </h2>
        <p data-figure-margin>{t("mrot.details.interval.body", { sdTheta: formatDecimal(data.correction.method.figureMargin.sdTheta) })}</p>
        {mrotNotes(result).map((note) => {
          if (note === "accuracy") {
            return (
              <p key={note} data-interval-note={note}>
                {t("mrot.details.accuracy", {
                  total: result.accuracy.total,
                  correct: result.accuracy.correct,
                  threshold: formatPercent(result.accuracy.min),
                })}
              </p>
            );
          }
          if (note === "interrupted") {
            return (
              <p key={note} data-interval-note={note}>
                {t("mrot.details.interrupted", {
                  hidden: result.interrupted.hidden,
                  clock: result.interrupted.clock,
                  minStep: model.minStepMs,
                  quickSteps: result.interrupted.quickSteps,
                })}
              </p>
            );
          }
          return (
            <p key={note} data-interval-note={note}>
              {t("details.interval.retake", { retakeDays: RETAKE_DAYS })}
            </p>
          );
        })}
      </section>

      {experimental(data.status) && (
        <section className={shared.section} aria-labelledby="mrot-details-experimental" data-experimental>
          <h2 id="mrot-details-experimental" className={shared.sectionTitle}>
            {t("mrot.details.experimental.heading")}
          </h2>
          <p>{t("mrot.details.experimental.body")}</p>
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

      <section className={shared.section} aria-labelledby="mrot-details-conditions">
        <h2 id="mrot-details-conditions" className={shared.sectionTitle}>
          {t("details.conditions.heading")}
        </h2>
        <p>{t("mrot.details.conditions.body")}</p>
        <p data-self-timed>{t("mrot.details.selfTimed")}</p>
        <p data-device>{t("mrot.details.device")}</p>
        <p data-figures>{t("mrot.details.figures", { figures: data.figures.figures.length })}</p>
        <p data-scoring>{t("mrot.details.scoring", alternativeVars(data))}</p>
      </section>

      {norms && (
        <section className={shared.section} aria-labelledby="mrot-details-norm" data-norms>
          <h2 id="mrot-details-norm" className={shared.sectionTitle}>
            {t("mrot.details.norm.heading")}
          </h2>
          <p>{t("mrot.details.norm.body", { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}</p>
          <p data-not-comparable>{t("mrot.details.notComparable")}</p>
        </section>
      )}

      <div className={shared.actions}>
        <Link to="/sources" className={shared.textLink}>
          {t("details.sourcesLink")}
        </Link>
      </div>
      <div className={shared.actions}>
        <Link to={mrotPaths.result} className={buttonClass("secondary")}>
          {t("details.back")}
        </Link>
      </div>
    </Page>
  );
}
