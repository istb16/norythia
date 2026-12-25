import { useState, type ReactNode } from "react";
import { Page } from "../../components/layout/Page.tsx";
import { Checkbox } from "../../components/ui/Checkbox.tsx";
import type { CorrectedEstimate } from "../../core/irt/correction.ts";
import { useT, type MessageKey } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { formatThetaBound, intervalText, thetaInterval } from "../format.ts";
import { NormScore } from "../NormScores.tsx";
import styles from "../ResultScreen.module.css";
import shared from "../screen.module.css";
import { Section } from "../Section.tsx";
import { SharePost } from "./SharePost.tsx";
import { iqOf, thetaShare, thetaShareCard, type ThetaPrefix, type ThetaTaskData } from "./thetaResult.ts";

type ResultData = ThetaTaskData & {
  readonly scale: { readonly norms: { readonly reference: { readonly n: number } } | null };
};

export type ThetaResultProps = {
  readonly prefix: ThetaPrefix;
  /** The task's name. */
  readonly name: MessageKey;
  readonly detailsPath: string;
  readonly data: ResultData;
  readonly corrected: CorrectedEstimate;
  /** A flag is set: the intervals are a guide only. */
  readonly outside: boolean;
  readonly experimental: boolean;
  /** `ResultMarks`, shown under the first value. */
  readonly marks: ReactNode;
  readonly form: "standard" | "short";
  /** Trials or items of the form taken, for the share text. */
  readonly count: number;
  /** The line of what was answered. */
  readonly answered: ReactNode;
  /** What to know about this task's value, after the note on its scale. */
  readonly remarks?: ReactNode;
};

/**
 * The result of a task with a θ and one reference group: the estimated IQ of
 * its own norm group, the θ with what was answered, the link to the details,
 * and sharing.
 */
export function ThetaResult({ prefix, name, detailsPath, data, corrected, outside, experimental, marks, form, count, answered, remarks }: ThetaResultProps) {
  const t = useT();
  const [includeTheta, setIncludeTheta] = useState(false);
  // The estimate is in the post by default (#46); the box and the text area stay visible before posting.
  const [includeEstimate, setIncludeEstimate] = useState(true);
  const [edited, setEdited] = useState<string | null>(null);

  const norms = data.scale.norms;
  const iq = iqOf(data, corrected);
  const options = { count, includeTheta, includeEstimate, outside, experimental };
  const share = thetaShare(t, prefix, data, corrected, options);

  return (
    <Page title={t("result.titleNamed", { name: t(name) })}>
      {norms && iq && (
        <section className={styles.score} aria-labelledby={`${prefix}-norms`} data-norms>
          <h2 id={`${prefix}-norms`} className={styles.scoreLabel}>
            {t(`${prefix}.result.norm.heading`, { ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
          </h2>
          <NormScore label={t(`${prefix}.result.iq`)} score={iq} kind="iq" outside={outside} />
          {marks}
          <p data-norm-limits>
            {t(`${prefix}.result.norm.limits`, { n: norms.reference.n, ageMin: norms.reference.ageMin, ageMax: norms.reference.ageMax })}
          </p>
          <p className={shared.muted}>{t(`${prefix}.result.norm.note`)}</p>
        </section>
      )}

      <section className={styles.score} aria-labelledby={`${prefix}-score`}>
        <h2 id={`${prefix}-score`} className={styles.scoreLabel}>
          {t(`${prefix}.result.scoreLabel`)}
        </h2>
        <p className={styles.scoreValue} data-theta>
          {formatThetaBound(corrected.theta, t)}
        </p>
        <p data-theta-interval>{intervalText(thetaInterval(corrected, t), outside, t)}</p>
        {!iq && marks}
        {answered}
        <p className={shared.muted} data-form={form}>
          {t("task.form.taken", { version: t(`form.${form}.name`) })}
        </p>
        <p className={shared.muted}>{t(`${prefix}.result.referenceNote`)}</p>
        {remarks}
      </section>

      <p>
        <Link to={detailsPath} className={shared.textLink}>
          {t("result.details")}
        </Link>
      </p>

      <Section id={`${prefix}-share`} heading={t("result.share.heading")}>
        <Checkbox
          label={t("result.share.includeTheta")}
          checked={includeTheta}
          onChange={(value) => {
            setIncludeTheta(value);
            setEdited(null);
          }}
        />
        {norms && (
          <Checkbox
            label={t(`${prefix}.share.include`)}
            checked={includeEstimate}
            onChange={(value) => {
              setIncludeEstimate(value);
              setEdited(null);
            }}
          />
        )}
        {includeTheta && !share.theta && edited === null && (
          <p className={shared.muted} data-theta-dropped>
            {t(`${prefix}.share.thetaDropped`)}
          </p>
        )}
        <SharePost text={edited ?? share.text} onEdit={setEdited} rows={5} card={thetaShareCard(t, prefix, data, corrected, options)} />
      </Section>
    </Page>
  );
}
