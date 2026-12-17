import { useMemo } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { RETAKE_DAYS } from "../../config.ts";
import { isOutsideClaim, sspanNotes } from "../../core/symmetry-span/conditions.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { computeSspanResult } from "../../core/symmetry-span/engine.ts";
import { experimental } from "../../core/symmetry-span/schemas.ts";
import { useT } from "../../i18n/index.ts";
import { buttonClass } from "../../components/ui/Button.tsx";
import { Link } from "../../router/router.tsx";
import { useTestState } from "../AppState.tsx";
import { formatPercent, formatSeconds, formatTheta, formatThetaBound } from "../format.ts";
import shared from "../screen.module.css";
import { sspanPaths, taskVars } from "./paths.ts";
import { conditionText } from "./result.ts";

export function SspanDetailsScreen() {
  const t = useT();
  const { data, session } = useTestState(SYMMETRY_SPAN_CORE);
  const result = useMemo(() => (session ? computeSspanResult(session, data) : null), [session, data]);
  if (!session || !result?.corrected) return null;
  const corrected = result.corrected;
  const outside = isOutsideClaim(result);
  const norms = data.scale.norms;
  const { model } = data;
  const threshold = formatPercent(model.conditions.processing.minAccuracy);

  return (
    <Page title={t("details.title")}>
      <section className={shared.section} aria-labelledby="sspan-details-theta">
        <h2 id="sspan-details-theta" className={shared.sectionTitle}>
          {t("details.theta.heading")}
        </h2>
        <p>{t("sspan.details.theta.body")}</p>
        <p data-theta-values>
          {t(outside ? "details.theta.values.outside" : "details.theta.values", {
            theta: formatThetaBound(corrected.theta, t),
            lo: formatThetaBound(corrected.lo, t),
            hi: formatThetaBound(corrected.hi, t),
            eap: formatTheta(result.eap),
          })}
        </p>
      </section>

      <section className={shared.section} aria-labelledby="sspan-details-interval">
        <h2 id="sspan-details-interval" className={shared.sectionTitle}>
          {t("details.interval.heading")}
        </h2>
        <p>{t("sspan.details.interval.body", taskVars(data, session.form))}</p>
        {sspanNotes(result).map((note) => {
          if (note === "processing") {
            return (
              <p key={note} data-interval-note={note}>
                {t("sspan.details.processing", { correct: result.processing.correct, total: result.processing.total, threshold })}
              </p>
            );
          }
          if (note === "interrupted") {
            return (
              <p key={note} data-interval-note={note}>
                {t("sspan.details.interrupted", { restarts: result.interrupted.restarts, forfeited: result.interrupted.forfeited })}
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
        <section className={shared.section} aria-labelledby="sspan-details-experimental" data-experimental>
          <h2 id="sspan-details-experimental" className={shared.sectionTitle}>
            {t("sspan.details.experimental.heading")}
          </h2>
          <p>{t("sspan.details.experimental.body")}</p>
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

      <section className={shared.section} aria-labelledby="sspan-details-conditions">
        <h2 id="sspan-details-conditions" className={shared.sectionTitle}>
          {t("details.conditions.heading")}
        </h2>
        <p>{t("sspan.details.conditions.body")}</p>
        <p>{t("sspan.details.patterns")}</p>
        <p data-procedure>
          {t("sspan.details.procedure", {
            squareMs: model.timing.squareMs,
            gapMs: model.timing.gapMs,
            sdMultiplier: model.processingLimit.sdMultiplier,
            minSeconds: formatSeconds(model.processingLimit.minMs),
            maxSeconds: formatSeconds(model.processingLimit.maxMs),
          })}
        </p>
      </section>

      {norms && (
        <section className={shared.section} aria-labelledby="sspan-details-norm" data-norms>
          <h2 id="sspan-details-norm" className={shared.sectionTitle}>
            {t("sspan.details.norm.heading")}
          </h2>
          <p>{t("sspan.details.norm.body", { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax, threshold })}</p>
          <p data-not-comparable>{t("sspan.details.notComparable")}</p>
        </section>
      )}

      <div className={shared.actions}>
        <Link to="/sources" className={shared.textLink}>
          {t("details.sourcesLink")}
        </Link>
      </div>
      <div className={shared.actions}>
        <Link to={sspanPaths.result} className={buttonClass("secondary")}>
          {t("details.back")}
        </Link>
      </div>
    </Page>
  );
}
