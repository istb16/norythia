import { useMemo } from "react";
import { useVisibleTests } from "../../battery/context.ts";
import { Button } from "../../components/ui/Button.tsx";
import { RUN_NEXT_PATH, RUN_PATH } from "../../core/battery/run.ts";
import { claimNotes } from "../../core/session/conditions.ts";
import { defaultReference, estimateNormed, showsDeviation } from "../../core/norms/norms.ts";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { computeResult, isOutsideClaim } from "../../core/session/engine.ts";
import { SIMPLE_GAP_POINTS } from "../../config.ts";
import { useLocale, useT } from "../../i18n/index.ts";
import { Link, navigate } from "../../router/router.tsx";
import { useAppState, useRun, useTestStates } from "../AppState.tsx";
import { referenceName } from "../format.ts";
import { aboutMinutes, runMinutes } from "../run/RunMinutes.tsx";
import { rowsOf } from "../RunScreen.tsx";
import shared from "../screen.module.css";
import { BigValue, lineRange } from "./BigValue.tsx";
import styles from "./CompositeCard.module.css";
import { MATRIX_REASONS, outsideReasons } from "./reasons.ts";
import { ShareSection } from "./ShareSection.tsx";

/**
 * The simple mode's result (owner's decision 2026-12-25): the figural task's
 * estimate, the same value its own result screen shows, in the modes' short
 * words; then sharing, the way on to the normal mode, which keeps this task
 * and takes only the others, and the method and limits, folded.
 */
export function SimpleCard() {
  const t = useT();
  const [locale] = useLocale();
  const { data, session } = useAppState();
  const result = useMemo(() => (session?.status === "finished" ? computeResult(session, data) : null), [session, data]);
  const norms = data.scale.norms;
  if (!session || !result?.corrected || !norms) {
    return (
      <p>
        <Link to="/result" className={shared.textLink}>
          {t("run.summary.toResult")}
        </Link>
      </p>
    );
  }
  const reference = defaultReference(norms, locale);
  const { iq, deviation } = estimateNormed(result.corrected, reference.overall, norms);
  const withDeviation = showsDeviation(reference, locale);
  const outside = isOutsideClaim(result);
  const reasons = outsideReasons([{ reasons: claimNotes(result.outsideClaim).map((note) => MATRIX_REASONS[note]) }]);
  const name = referenceName(t, reference);
  return (
    <section className={styles.card} aria-labelledby="simple-heading" data-simple-result>
      <h2 id="simple-heading" className={styles.visuallyHidden}>
        {t("std.result.iq")}
      </h2>
      <div className={styles.values}>
        <BigValue label={t("std.result.iq")} score={iq} outside={outside} kind="iq" range={lineRange(norms.scores.iq, norms.display)} />
        {withDeviation && (
          <BigValue label={t("std.result.deviation")} score={deviation} outside={outside} kind="deviation" range={lineRange(norms.scores.deviation, norms.display)} />
        )}
      </div>
      <p className={shared.muted}>{t("std.result.caution")}</p>
      {reasons.map((reason) => (
        <p key={reason} className={shared.muted} data-composite-outside={reason}>
          {t(`std.result.reason.${reason}`)}
        </p>
      ))}

      <ShareSection
        scores={{ iq, deviation: withDeviation ? deviation : null }}
        scale={norms}
        outside={outside}
        detailed={session.mode === "standard"}
        title={t("std.simple.image.title")}
      />

      <CarryOn />

      <details className={styles.more} data-simple-method>
        <summary>{t("std.result.more")}</summary>
        <p>{t("norm.result.iq", { reference: name })}</p>
        {withDeviation && <p>{t("norm.result.deviation", { reference: name })}</p>}
        <p className={shared.muted}>{t("std.simple.scope", { mean: norms.scores.iq.mean, points: SIMPLE_GAP_POINTS })}</p>
        <p className={shared.muted}>{t("norm.result.note")}</p>
        <p>
          <Link to="/result" className={shared.textLink}>
            {t("run.summary.toResult")}
          </Link>
        </p>
      </details>
    </section>
  );
}

/** The way on to the normal mode with the tasks still to take; nothing while a test is in progress or when there are none. */
function CarryOn() {
  const t = useT();
  const tests = useVisibleTests();
  const states = useTestStates();
  const { carryOnRun } = useRun();
  const rest = rowsOf(tests, states, "combined").filter(({ test }) => test.core.id !== MATRIX_CORE.id);
  if (rest.length === 0 || states.some((s) => s.session?.status === "in-progress")) return null;

  function carryOn() {
    // An ended run has nothing to keep: the normal mode then begins from its own page.
    navigate(carryOnRun() ? RUN_NEXT_PATH : RUN_PATH);
  }

  return (
    <section className={styles.share} aria-labelledby="simple-more" data-simple-more>
      <h3 id="simple-more" className={styles.eachHeading}>
        {t("std.simple.more.heading")}
      </h3>
      <p>{t("std.simple.more.body", { count: rest.length, minutes: aboutMinutes(runMinutes(rest)[0]) })}</p>
      <div className={shared.actions}>
        <Button size="large" onClick={carryOn}>
          {t("std.simple.more.start")}
        </Button>
      </div>
    </section>
  );
}
