import { useVisibleTests, type AnyTestDefinition } from "../../battery/context.ts";
import { RESULT_DAYS, SESSION_TTL_MS } from "../../config.ts";
import { contributionAvailable } from "../../contribution/contribution.ts";
import { useSendingText } from "../../contribution/texts.ts";
import { correctEstimate } from "../../core/irt/correction.ts";
import { MENTAL_ROTATION_CORE } from "../../core/mental-rotation/definition.ts";
import { defaultReference, estimateNormed } from "../../core/norms/norms.ts";
import { MATRIX_CORE } from "../../core/session/definition.ts";
import { formLength, maxFormMinutes } from "../../core/session/engine.ts";
import { iqRange } from "../../core/share/card.ts";
import { SYMBOL_CODING_CORE } from "../../core/symbol-coding/definition.ts";
import { SYMMETRY_SPAN_CORE } from "../../core/symmetry-span/definition.ts";
import { VOCABULARY_CORE } from "../../core/vocabulary/definition.ts";
import { useLocale, useT, type FormatVars, type MessageKey, type Translate } from "../../i18n/index.ts";
import { Link } from "../../router/router.tsx";
import { useAppState, useTestState } from "../AppState.tsx";
import { formatScore, formatScoreBound, formatTheta, formatThetaBound, referenceName } from "../format.ts";
import { taskVars as mrotVars } from "../mental-rotation/paths.ts";
import shared from "../screen.module.css";
import { taskVars as scodeVars } from "../symbol-coding/paths.ts";
import { taskVars as sspanVars } from "../symmetry-span/paths.ts";
import { taskVars as vocabVars } from "../vocabulary/paths.ts";
import { SAMPLE_EAP } from "./examples.ts";
import styles from "./TopGuide.module.css";

const MS_PER_HOUR = 3_600_000;

/** The text of the practice and test steps of one task. */
type FlowSteps = { readonly practice: readonly string[]; readonly test: readonly string[] };

function useMatrixSteps(t: Translate): FlowSteps {
  const { data } = useAppState();
  return {
    practice: [t("guide.flow.matrix.practice", { count: data.practice.items.length })],
    test: [
      t("guide.flow.matrix.test", {
        standardCount: formLength(data, "standard"),
        shortCount: formLength(data, "short"),
        itemSeconds: data.model.timing.itemSeconds,
        warningSeconds: data.model.timing.warningSeconds,
      }),
      t("guide.flow.matrix.order"),
      t("guide.flow.matrix.duration", {
        standardMinutes: maxFormMinutes(data, "standard"),
        shortMinutes: maxFormMinutes(data, "short"),
      }),
    ],
  };
}

function stepsOf(keys: { practice: MessageKey; test: MessageKey }, vars: FormatVars, t: Translate): FlowSteps {
  return { practice: [t(keys.practice, vars)], test: [t(keys.test, vars)] };
}

function useSpanSteps(t: Translate): FlowSteps {
  const { data } = useTestState(SYMMETRY_SPAN_CORE);
  return stepsOf({ practice: "guide.flow.symmetrySpan.practice", test: "guide.flow.symmetrySpan.test" }, sspanVars(data), t);
}

function useRotationSteps(t: Translate): FlowSteps {
  const { data } = useTestState(MENTAL_ROTATION_CORE);
  const vars = mrotVars(data);
  // Only the task's own keys name its timed blocks; here they are "parts".
  const parts = { ...vars, parts: vars["blocks"] ?? 0, partSeconds: vars["blockSeconds"] ?? 0 };
  return stepsOf({ practice: "guide.flow.mentalRotation.practice", test: "guide.flow.mentalRotation.test" }, parts, t);
}

function useCodingSteps(t: Translate): FlowSteps {
  const { data } = useTestState(SYMBOL_CODING_CORE);
  return stepsOf({ practice: "guide.flow.symbolCoding.practice", test: "guide.flow.symbolCoding.test" }, scodeVars(data), t);
}

function useVocabSteps(t: Translate): FlowSteps {
  const { data } = useTestState(VOCABULARY_CORE);
  return stepsOf({ practice: "guide.flow.vocabulary.practice", test: "guide.flow.vocabulary.test" }, vocabVars(data), t);
}

const STEPS: Readonly<Record<string, (t: Translate) => FlowSteps>> = {
  [MATRIX_CORE.id]: useMatrixSteps,
  [SYMMETRY_SPAN_CORE.id]: useSpanSteps,
  [MENTAL_ROTATION_CORE.id]: useRotationSteps,
  [SYMBOL_CODING_CORE.id]: useCodingSteps,
  [VOCABULARY_CORE.id]: useVocabSteps,
};

/** Practice → test → results for one task, as three steps in a row. */
function TaskFlow({ test, useTaskSteps }: { readonly test: AnyTestDefinition; readonly useTaskSteps: (t: Translate) => FlowSteps }) {
  const t = useT();
  // Each TaskFlow is keyed by its test, so it always calls the same hook.
  const { practice, test: run } = useTaskSteps(t);
  const result = [t("guide.flow.result.body", { resultDays: RESULT_DAYS })];
  const columns: readonly [MessageKey, readonly string[]][] = [
    ["guide.flow.practice", practice],
    ["guide.flow.test", run],
    ["guide.flow.result", result],
  ];
  return (
    <div className={styles.exampleBlock} data-guide-flow={test.core.id}>
      <h3 className={styles.subTitle}>{test.name(t)}</h3>
      <ol className={styles.flow}>
        {columns.map(([title, lines], i) => (
          <li key={title} className={styles.flowStep}>
            <span className={styles.flowNumber} aria-hidden="true">
              {i + 1}
            </span>
            <strong>{t(title)}</strong>
            {lines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function FlowSection() {
  const t = useT();
  const tests = useVisibleTests();
  return (
    <section className={shared.section} aria-labelledby="guide-flow">
      <h2 id="guide-flow" className={shared.sectionTitle}>
        {t("guide.flow.heading")}
      </h2>
      <p>{t("guide.flow.body")}</p>
      {tests.map((test) => {
        const steps = STEPS[test.core.id];
        return steps ? <TaskFlow key={test.core.id} test={test} useTaskSteps={steps} /> : null;
      })}
    </section>
  );
}

/** The x of `value` on an axis from `min` to `max`, drawn from 0 to `width`. */
function axisX(value: number, min: number, max: number, width: number): number {
  const share = (value - min) / (max - min);
  return Math.min(width, Math.max(0, share * width));
}

const AXIS_WIDTH = 300;

/** A number line with the interval as a band and the point as a dot. */
function SampleAxis(props: {
  readonly label: string;
  readonly value: string;
  readonly lo: string;
  readonly hi: string;
  readonly at: { readonly value: number; readonly lo: number; readonly hi: number };
  readonly range: { readonly min: number; readonly max: number };
  readonly ends: readonly [string, string];
  readonly figure: string;
}) {
  const t = useT();
  const { at, range } = props;
  const x = (v: number) => 10 + axisX(v, range.min, range.max, AXIS_WIDTH);
  return (
    <svg
      className={styles.sampleAxis}
      viewBox={`0 0 ${AXIS_WIDTH + 20} 48`}
      role="img"
      aria-label={t("guide.result.axis", { label: props.label, value: props.value, lo: props.lo, hi: props.hi })}
      data-guide-figure={props.figure}
    >
      <line className={styles.axisLine} x1={10} y1={20} x2={AXIS_WIDTH + 10} y2={20} strokeWidth={2} />
      <rect className={styles.band} x={x(at.lo)} y={12} width={Math.max(2, x(at.hi) - x(at.lo))} height={16} rx={3} />
      <circle className={styles.dot} cx={x(at.value)} cy={20} r={6} />
      <text className={styles.axisText} x={10} y={44}>
        {props.ends[0]}
      </text>
      <text className={styles.axisText} x={AXIS_WIDTH + 10} y={44} textAnchor="end">
        {props.ends[1]}
      </text>
    </svg>
  );
}

/** A sample result of the figural reasoning tasks: θ and the named estimate, each with its interval. */
export function ResultSection() {
  const t = useT();
  const [locale] = useLocale();
  const { data } = useAppState();
  const { correction } = data;
  const theta = correction.theta;
  const estimate = correctEstimate(SAMPLE_EAP, correction.forms.standard, theta);
  const norms = data.scale.norms;
  const reference = norms ? defaultReference(norms, locale) : null;
  const normed = norms && reference ? estimateNormed(estimate, reference.overall, norms) : null;
  const thetaRange = { min: theta[0] as number, max: theta[theta.length - 1] as number };
  const thetaLabel = t("result.scoreLabel");
  const thetaText = {
    value: formatThetaBound(estimate.theta, t),
    lo: formatThetaBound(estimate.lo, t),
    hi: formatThetaBound(estimate.hi, t),
  };
  const iqLabel = reference ? t("norm.result.iq", { reference: referenceName(t, reference) }) : null;

  return (
    <section className={shared.section} aria-labelledby="guide-result">
      <h2 id="guide-result" className={shared.sectionTitle}>
        {t("guide.result.heading")}
      </h2>
      <p>{t("guide.result.body")}</p>
      <figure className={styles.sample} data-guide-sample>
        <span className={styles.sampleBadge}>{t("guide.result.sample")}</span>
        <div className={styles.sampleRow}>
          <strong>{thetaLabel}</strong>
          <span>
            {thetaText.value} {t("result.interval", { lo: thetaText.lo, hi: thetaText.hi })}
          </span>
          <SampleAxis
            label={thetaLabel}
            {...thetaText}
            at={{ value: estimate.theta.value, lo: estimate.lo.value, hi: estimate.hi.value }}
            range={thetaRange}
            ends={[formatTheta(thetaRange.min), formatTheta(thetaRange.max)]}
            figure="sample-theta"
          />
        </div>
        {norms && normed && iqLabel && (
          <div className={styles.sampleRow}>
            <strong>{iqLabel}</strong>
            <span>
              {formatScoreBound(normed.iq.value, t)}{" "}
              {t("result.interval", { lo: formatScoreBound(normed.iq.lo, t), hi: formatScoreBound(normed.iq.hi, t) })}
            </span>
            <SampleAxis
              label={iqLabel}
              value={formatScoreBound(normed.iq.value, t)}
              lo={formatScoreBound(normed.iq.lo, t)}
              hi={formatScoreBound(normed.iq.hi, t)}
              at={{ value: normed.iq.value.value, lo: normed.iq.lo.value, hi: normed.iq.hi.value }}
              range={iqRange(norms)}
              ends={[formatScore(iqRange(norms).min), formatScore(iqRange(norms).max)]}
              figure="sample-iq"
            />
          </div>
        )}
        <figcaption className={shared.muted}>{t("guide.result.note")}</figcaption>
      </figure>
      <p>{t("guide.result.theta")}</p>
      {iqLabel && <p>{t("guide.result.iq", { label: iqLabel })}</p>}
    </section>
  );
}

/** An arrow from left to right (`toRight`) or right to left, crossed out when `blocked`. */
function Arrow({ toRight, blocked }: { readonly toRight: boolean; readonly blocked: boolean }) {
  const [from, to] = toRight ? [4, 76] : [76, 4];
  const head = toRight ? "M66 4 L78 12 L66 20" : "M14 4 L2 12 L14 20";
  return (
    <svg className={styles.arrow} viewBox="0 0 80 24" aria-hidden="true" focusable="false">
      <line className={blocked ? styles.arrowBlocked : styles.arrowLine} x1={from} y1={12} x2={to} y2={12} strokeWidth={2.5} strokeDasharray={blocked ? "6 4" : undefined} />
      <path className={blocked ? styles.arrowBlocked : styles.arrowLine} d={head} fill="none" strokeWidth={2.5} strokeLinejoin="round" />
      {blocked && <path className={styles.cross} d="M30 2 L50 22 M50 2 L30 22" strokeWidth={3} />}
    </svg>
  );
}

/** Where scoring happens and what leaves the browser. */
export function PrivacySection() {
  const t = useT();
  const sendingText = useSendingText();
  return (
    <section className={shared.section} aria-labelledby="guide-privacy">
      <h2 id="guide-privacy" className={shared.sectionTitle}>
        {t("guide.privacy.heading")}
      </h2>
      <figure className={styles.privacy} data-guide-privacy>
        <div className={styles.privacyBox}>
          <strong>{t("guide.privacy.browser")}</strong>
          <ul>
            <li>{t("guide.privacy.browser.score")}</li>
            <li>{t("guide.privacy.browser.store")}</li>
          </ul>
        </div>
        <ul className={styles.privacyArrows}>
          <li>
            <Arrow toRight={false} blocked={false} />
            <span>{t("guide.privacy.toBrowser")}</span>
          </li>
          <li>
            <Arrow toRight blocked={!contributionAvailable()} />
            <span>{sendingText("guide.privacy.notSent")}</span>
          </li>
        </ul>
        <div className={styles.privacyBox}>
          <strong>{t("guide.privacy.site")}</strong>
          <ul>
            <li>{t("guide.privacy.site.data")}</li>
            <li>{t("guide.privacy.site.logs")}</li>
          </ul>
        </div>
      </figure>
      <p>
        {t("guide.privacy.periods", {
          sessionHours: SESSION_TTL_MS / MS_PER_HOUR,
          resultDays: RESULT_DAYS,
        })}
      </p>
      <div className={shared.actions}>
        <Link to="/privacy" className={shared.textLink}>
          {t("start.notice.privacyLink")}
        </Link>
      </div>
    </section>
  );
}
