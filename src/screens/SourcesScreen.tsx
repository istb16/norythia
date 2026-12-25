import { Page } from "../components/layout/Page.tsx";
import type { LoadedData } from "../core/data/load.ts";
import type { Norms } from "../core/data/schemas.ts";
import { MROT_ID } from "../core/mental-rotation/definition.ts";
import type { MrotData } from "../core/mental-rotation/schemas.ts";
import { referenceById, showsDeviation } from "../core/norms/norms.ts";
import { RETAKE_DAYS } from "../config.ts";
import { runThreshold, shareThreshold } from "../core/session/conditions.ts";
import { formLength } from "../core/session/engine.ts";
import { SOURCES, sourcesForStep, type SourceEntry, type SourceStep } from "../core/sources/sources.ts";
import { SCODE_ID } from "../core/symbol-coding/definition.ts";
import type { ScData } from "../core/symbol-coding/schemas.ts";
import { SSPAN_ID } from "../core/symmetry-span/definition.ts";
import type { SspanData } from "../core/symmetry-span/schemas.ts";
import { VOCAB_ID } from "../core/vocabulary/definition.ts";
import type { VocabData } from "../core/vocabulary/schemas.ts";
import { useLocale, useT, type FormatVars, type Locale, type MessageKey } from "../i18n/index.ts";
import { useVisibleTests } from "../battery/context.ts";
import { useAppState, useTestStates } from "./AppState.tsx";
import { formatDecimal } from "./format.ts";
import { mrotBodyKey, mrotMethodVars, mrotSections, type MrotMethodSection } from "./mental-rotation/method.ts";
import shared from "./screen.module.css";
import { Section } from "./Section.tsx";
import styles from "./SourcesScreen.module.css";
import { scodeBodyKey, scodeMethodVars, scodeSections, type ScodeMethodSection } from "./symbol-coding/method.ts";
import { sspanBodyKey, sspanMethodVars, sspanSections, type SspanMethodSection } from "./symmetry-span/method.ts";
import { vocabBodyKey, vocabMethodVars, vocabSections, type VocabMethodSection } from "./vocabulary/method.ts";

/** The method sections in display order, with the source step each one cites. */
const METHOD_SECTIONS = [
  ["items", "items"],
  ["model", "model"],
  ["estimation", "estimation"],
  ["interval", "estimation"],
  ["order", null],
  ["short", null],
  ["timing", null],
  ["conditions", "conditions"],
  ["reference", "parameters"],
  ["notScored", null],
  ["status", null],
  ["norms", "norms"],
  ["normsScale", null],
  ["normsDeviation", null],
  ["normsUs", null],
  ["normsJp", null],
  ["normsLimits", null],
] as const satisfies readonly (readonly [string, SourceStep | null])[];

type MethodSection = (typeof METHOD_SECTIONS)[number][0];

/**
 * Sections about the estimated values, each with the rule for showing it.
 * Every one needs norms; the per-reference ones need that reference, and the
 * deviation scale is shown only in the Japanese display with the Japanese reference.
 */
const NORM_SECTIONS: Partial<Record<MethodSection, (norms: Norms, locale: Locale) => boolean>> = {
  norms: () => true,
  normsScale: () => true,
  normsDeviation: (norms, locale) => {
    const jp = referenceById(norms, "jp");
    return jp !== undefined && showsDeviation(jp, locale);
  },
  normsUs: (norms) => referenceById(norms, "us") !== undefined,
  normsJp: (norms) => referenceById(norms, "jp") !== undefined,
  normsLimits: () => true,
};

/** Whether `section` is shown for these norms (null: none) and this display language. */
function showsSection(section: MethodSection, norms: Norms | null, locale: Locale): boolean {
  const rule = NORM_SECTIONS[section];
  if (rule === undefined) return true;
  return norms !== null && rule(norms, locale);
}

/**
 * Placeholder values for the `method.*` text, all taken from the loaded
 * model, item bank, correction tables and scale so the explanation cannot drift from the data.
 * The norm values are present only when the scale carries norms, and the
 * Japanese values only when it carries the Japanese reference.
 */
export function methodVars(data: Pick<LoadedData, "model" | "items" | "scale" | "correction">): FormatVars {
  const { quadrature, cat, timing, conditions } = data.model;
  const standardCount = formLength(data, "standard");
  const shortCount = formLength(data, "short");
  const { rapid, unanswered, samePosition } = conditions;
  // Every item of the bank shares one guessing value; list them all if not.
  const guesses = [...new Set(data.items.items.map((item) => item.c))].sort((x, y) => x - y);
  const base = {
    itemSeconds: timing.itemSeconds,
    warningSeconds: timing.warningSeconds,
    gridMin: quadrature.min,
    gridMax: quadrature.max,
    gridPoints: quadrature.points,
    bankSize: data.items.items.length,
    standardCount,
    shortCount,
    topK: cat.topK,
    guess: guesses.map(String).join(", "),
    thetaMin: data.correction.theta[0] ?? NaN,
    thetaMax: data.correction.theta[data.correction.theta.length - 1] ?? NaN,
    correctionReplications: data.correction.method.replications,
    rapidSeconds: rapid.seconds,
    rapidCount: rapid.count,
    rapidOf: rapid.of,
    shortRapid: shareThreshold(shortCount, rapid.count, rapid.of),
    standardRapid: shareThreshold(standardCount, rapid.count, rapid.of),
    unansweredCount: unanswered.count,
    unansweredOf: unanswered.of,
    shortUnanswered: shareThreshold(shortCount, unanswered.count, unanswered.of),
    standardUnanswered: shareThreshold(standardCount, unanswered.count, unanswered.of),
    maxFalseFlag: samePosition.maxFalseFlag,
    shortRun: runThreshold(shortCount, samePosition.maxFalseFlag),
    standardRun: runThreshold(standardCount, samePosition.maxFalseFlag),
    retakeDays: RETAKE_DAYS,
  };
  const norms = data.scale.norms;
  if (!norms) return base;
  const { calibration, us, bridge, allowances } = norms.chain;
  const jp = referenceById(norms, "jp");
  const jpVars: FormatVars = jp
    ? {
        popAgeMin: jp.population.ageMin,
        popAgeMax: jp.population.ageMax,
        jpAllowance: formatDecimal(jp.allowance),
        bridgeYear: bridge.year,
        gap: formatDecimal(bridge.gap.mean),
        gapDomainSd: formatDecimal(bridge.gap.domainSd),
        sdRatio: formatDecimal(bridge.sdRatio.mean),
        sdRatioDomainSd: formatDecimal(bridge.sdRatio.domainSd),
      }
    : {};
  return {
    ...base,
    ...jpVars,
    iqMean: norms.scores.iq.mean,
    iqSd: norms.scores.iq.sd,
    devMean: norms.scores.deviation.mean,
    devSd: norms.scores.deviation.sd,
    calRecruited: calibration.recruited,
    calExcluded: calibration.excluded,
    calN: calibration.n,
    calMean: formatDecimal(calibration.marginalMean),
    calSd: formatDecimal(calibration.marginalSd),
    usYear: us.year,
    usAgeMin: us.ageMin,
    usAgeMax: us.ageMax,
    usMean: formatDecimal(us.mean),
    usSd: formatDecimal(us.sd),
    selectionAllowance: formatDecimal(allowances.selection),
    transferAllowance: formatDecimal(allowances.transfer),
    zMin: norms.display.zMin,
    zMax: norms.display.zMax,
  };
}

function SourceItem({ entry }: { readonly entry: SourceEntry }) {
  const t = useT();
  const href = entry.doi !== undefined ? `https://doi.org/${entry.doi}` : entry.url;
  return (
    <li className={styles.entry} data-source={entry.id}>
      <p className={styles.citation}>
        <span>{entry.authors}</span> <span>({entry.year}).</span> <cite>{entry.title}</cite>.{" "}
        <span>{entry.venue}</span>.
      </p>
      <p>
        <a href={href} className={styles.link}>
          {entry.doi !== undefined ? t("sources.doi", { doi: entry.doi }) : t("sources.link")}
        </a>
      </p>
      <ul className={styles.usage}>
        {entry.usedFor.map((step) => {
          const key: MessageKey = `sources.usage.${step}`;
          return <li key={step}>{t(key)}</li>;
        })}
      </ul>
    </li>
  );
}

/** The source step each symmetry span method section cites. */
const SSPAN_SECTION_STEPS: Partial<Record<SspanMethodSection, SourceStep>> = {
  task: "symmetrySpanTask",
  reference: "symmetrySpanParameters",
  norms: "symmetrySpanParameters",
};

/** The source step each mental rotation method section cites. */
const MROT_SECTION_STEPS: Partial<Record<MrotMethodSection, SourceStep>> = {
  task: "mentalRotationTask",
  timeCounts: "mentalRotationTask",
  reference: "mentalRotationParameters",
  norms: "mentalRotationParameters",
};

/** The source step each symbol coding method section cites. */
const SCODE_SECTION_STEPS: Partial<Record<ScodeMethodSection, SourceStep>> = {
  task: "symbolCodingTask",
  timeCounts: "symbolCodingTask",
  reference: "symbolCodingTask",
  norms: "symbolCodingNorm",
  normsScale: "symbolCodingNorm",
};

/** The source step each vocabulary method section cites. */
const VOCAB_SECTION_STEPS: Partial<Record<VocabMethodSection, SourceStep>> = {
  task: "vocabularyTask",
  timeCounts: "vocabularyTask",
  conditions: "vocabularyTask",
  reference: "vocabularyParameters",
  norms: "vocabularyParameters",
};

type RelatedSourcesProps = { readonly step: SourceStep | null | undefined; readonly sources: readonly SourceEntry[] };

/** The ids of the materials used at `step`; nothing when there are none. */
function RelatedSources({ step, sources }: RelatedSourcesProps) {
  const t = useT();
  const related = step ? sourcesForStep(step, sources) : [];
  if (related.length === 0) return null;
  return <p className={shared.muted}>{t("sources.method.related", { ids: related.map((s) => s.id).join(", ") })}</p>;
}

type TaskMethodProps<S extends string> = {
  readonly id: string;
  readonly prefix: "sspan" | "mrot" | "scode" | "vocab";
  readonly sections: readonly S[];
  readonly headingKey: (section: S) => MessageKey;
  readonly bodyKey: (section: S) => MessageKey;
  readonly vars: FormatVars;
  readonly steps: Partial<Record<S, SourceStep>>;
  /** The credit of the parameters' source, under the reference section. */
  readonly attribution?: string;
  readonly sources: readonly SourceEntry[];
};

/** How a later task's scores are computed; shown only when the task is registered. */
function TaskMethod<S extends string>({ id, prefix, sections, headingKey, bodyKey, vars, steps, attribution, sources }: TaskMethodProps<S>) {
  const t = useT();
  return (
    <Section id={`sources-${prefix}`} heading={t(`sources.${prefix}.heading`)} data-method-group={id}>
      <p>{t(`sources.${prefix}.intro`)}</p>
      {sections.map((section) => (
        <section key={section} className={styles.method} aria-labelledby={`${prefix}-method-${section}`} {...{ [`data-${prefix}-method`]: section }}>
          <h3 id={`${prefix}-method-${section}`} className={styles.methodTitle}>
            {t(headingKey(section))}
          </h3>
          <p>{t(bodyKey(section), vars)}</p>
          {section === "reference" && attribution !== undefined && <p {...{ [`data-${prefix}-attribution`]: true }}>{attribution}</p>}
          <RelatedSources step={steps[section]} sources={sources} />
        </section>
      ))}
    </Section>
  );
}

/** Each task's method: its files give the sections, the text values and the credit. */
type MethodProps<D> = { readonly data: D; readonly sources: readonly SourceEntry[] };

function SspanMethod({ data, sources }: MethodProps<SspanData>) {
  const t = useT();
  return (
    <TaskMethod
      id={SSPAN_ID}
      prefix="sspan"
      sections={sspanSections(data)}
      headingKey={(section) => `sspan.section.${section}`}
      bodyKey={(section) => sspanBodyKey(section, data)}
      vars={sspanMethodVars(t, data)}
      steps={SSPAN_SECTION_STEPS}
      attribution={data.items.parameterSource.attribution}
      sources={sources}
    />
  );
}

function MrotMethod({ data, sources }: MethodProps<MrotData>) {
  const t = useT();
  return (
    <TaskMethod
      id={MROT_ID}
      prefix="mrot"
      sections={mrotSections(data)}
      headingKey={(section) => `mrot.section.${section}`}
      bodyKey={(section) => mrotBodyKey(section, data)}
      vars={mrotMethodVars(t, data)}
      steps={MROT_SECTION_STEPS}
      attribution={data.items.parameterSource.attribution}
      sources={sources}
    />
  );
}

function ScodeMethod({ data, sources }: MethodProps<ScData>) {
  const t = useT();
  return (
    <TaskMethod
      id={SCODE_ID}
      prefix="scode"
      sections={scodeSections(data)}
      headingKey={(section) => `scode.section.${section}`}
      bodyKey={(section) => scodeBodyKey(section, data)}
      vars={scodeMethodVars(t, data)}
      steps={SCODE_SECTION_STEPS}
      sources={sources}
    />
  );
}

function VocabMethod({ data, sources }: MethodProps<VocabData>) {
  const t = useT();
  return (
    <TaskMethod
      id={VOCAB_ID}
      prefix="vocab"
      sections={vocabSections(data)}
      headingKey={(section) => `vocab.section.${section}`}
      bodyKey={(section) => vocabBodyKey(section, data)}
      vars={vocabMethodVars(t, data)}
      steps={VOCAB_SECTION_STEPS}
      attribution={data.items.parameterSource.attribution}
      sources={sources}
    />
  );
}

export type SourcesScreenProps = {
  /** The listed materials; the shipped list unless a test passes a fixture. */
  readonly sources?: readonly SourceEntry[];
};

export function SourcesScreen({ sources = SOURCES }: SourcesScreenProps) {
  const t = useT();
  const [locale] = useLocale();
  const { data } = useAppState();
  // Only the tests shown in the display language have their method here (#18).
  const shown = new Set(useVisibleTests().map((test) => test.core.id));
  const states = useTestStates().filter((state) => shown.has(state.id));
  const sspan = states.find((state) => state.id === SSPAN_ID);
  const mrot = states.find((state) => state.id === MROT_ID);
  const scode = states.find((state) => state.id === SCODE_ID);
  const vocab = states.find((state) => state.id === VOCAB_ID);
  const vars = methodVars(data);
  const norms = data.scale.norms;
  const hasNorms = norms !== null;
  const sections = METHOD_SECTIONS.filter(([section]) => showsSection(section, norms, locale));

  return (
    <Page title={t("sources.title")}>
      <p>{t("sources.intro")}</p>

      <Section id="sources-list" heading={t("sources.list.heading")}>
        <p>{t("sources.list.intro")}</p>
        {sources.length === 0 ? (
          <p className={shared.muted}>{t("sources.empty")}</p>
        ) : (
          <ul className={styles.entries}>
            {sources.map((entry) => (
              <SourceItem key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
        <p className={shared.notice}>{t("sources.note")}</p>
      </Section>

      <Section id="sources-method" heading={t("sources.method.heading")}>
        <p>{t("sources.method.intro")}</p>
        {hasNorms && <p className={shared.notice}>{t("disclaimer.estimate")}</p>}
        {sections.map(([section, step]) => {
          const heading: MessageKey = `sources.section.${section}`;
          const body: MessageKey = `method.${section}`;
          return (
            <section key={section} className={styles.method} aria-labelledby={`method-${section}`} data-method={section}>
              <h3 id={`method-${section}`} className={styles.methodTitle}>
                {t(heading)}
              </h3>
              <p>{t(body, vars)}</p>
              {section === "normsDeviation" && <p>{t("method.normsDeviationScale", vars)}</p>}
              {section === "norms" && norms && <p data-attribution>{norms.attribution}</p>}
              <RelatedSources step={step} sources={sources} />
            </section>
          );
        })}
      </Section>

      {sspan && <SspanMethod data={sspan.data as SspanData} sources={sources} />}
      {mrot && <MrotMethod data={mrot.data as MrotData} sources={sources} />}
      {scode && <ScodeMethod data={scode.data as ScData} sources={sources} />}
      {vocab && <VocabMethod data={vocab.data as VocabData} sources={sources} />}
    </Page>
  );
}
