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

/** How the symmetry span task's scores are computed; shown only when the task is registered. */
function SspanMethod({ data, sources }: { readonly data: SspanData; readonly sources: readonly SourceEntry[] }) {
  const t = useT();
  const vars = sspanMethodVars(t, data);
  return (
    <section className={shared.section} aria-labelledby="sources-sspan" data-method-group={SSPAN_ID}>
      <h2 id="sources-sspan" className={shared.sectionTitle}>
        {t("sources.sspan.heading")}
      </h2>
      <p>{t("sources.sspan.intro")}</p>
      {sspanSections(data).map((section) => {
        const heading: MessageKey = `sspan.section.${section}`;
        const step = SSPAN_SECTION_STEPS[section];
        const related = step === undefined ? [] : sourcesForStep(step, sources);
        return (
          <section key={section} className={styles.method} aria-labelledby={`sspan-method-${section}`} data-sspan-method={section}>
            <h3 id={`sspan-method-${section}`} className={styles.methodTitle}>
              {t(heading)}
            </h3>
            <p>{t(sspanBodyKey(section, data), vars)}</p>
            {section === "reference" && <p data-sspan-attribution>{data.items.parameterSource.attribution}</p>}
            {related.length > 0 && (
              <p className={shared.muted}>
                {t("sources.method.related", { ids: related.map((s) => s.id).join(", ") })}
              </p>
            )}
          </section>
        );
      })}
    </section>
  );
}

/** The source step each mental rotation method section cites. */
const MROT_SECTION_STEPS: Partial<Record<MrotMethodSection, SourceStep>> = {
  task: "mentalRotationTask",
  timeCounts: "mentalRotationTask",
  reference: "mentalRotationParameters",
  norms: "mentalRotationParameters",
};

/** How the mental rotation task's scores are computed; shown only when the task is registered. */
function MrotMethod({ data, sources }: { readonly data: MrotData; readonly sources: readonly SourceEntry[] }) {
  const t = useT();
  const vars = mrotMethodVars(t, data);
  return (
    <section className={shared.section} aria-labelledby="sources-mrot" data-method-group={MROT_ID}>
      <h2 id="sources-mrot" className={shared.sectionTitle}>
        {t("sources.mrot.heading")}
      </h2>
      <p>{t("sources.mrot.intro")}</p>
      {mrotSections(data).map((section) => {
        const heading: MessageKey = `mrot.section.${section}`;
        const step = MROT_SECTION_STEPS[section];
        const related = step === undefined ? [] : sourcesForStep(step, sources);
        return (
          <section key={section} className={styles.method} aria-labelledby={`mrot-method-${section}`} data-mrot-method={section}>
            <h3 id={`mrot-method-${section}`} className={styles.methodTitle}>
              {t(heading)}
            </h3>
            <p>{t(mrotBodyKey(section, data), vars)}</p>
            {section === "reference" && <p data-mrot-attribution>{data.items.parameterSource.attribution}</p>}
            {related.length > 0 && (
              <p className={shared.muted}>
                {t("sources.method.related", { ids: related.map((s) => s.id).join(", ") })}
              </p>
            )}
          </section>
        );
      })}
    </section>
  );
}

/** The source step each symbol coding method section cites. */
const SCODE_SECTION_STEPS: Partial<Record<ScodeMethodSection, SourceStep>> = {
  task: "symbolCodingTask",
  timeCounts: "symbolCodingTask",
  reference: "symbolCodingTask",
  norms: "symbolCodingNorm",
  normsScale: "symbolCodingNorm",
};

/** How the symbol coding task's scores are computed; shown only when the task is registered. */
function ScodeMethod({ data, sources }: { readonly data: ScData; readonly sources: readonly SourceEntry[] }) {
  const t = useT();
  const vars = scodeMethodVars(t, data);
  return (
    <section className={shared.section} aria-labelledby="sources-scode" data-method-group={SCODE_ID}>
      <h2 id="sources-scode" className={shared.sectionTitle}>
        {t("sources.scode.heading")}
      </h2>
      <p>{t("sources.scode.intro")}</p>
      {scodeSections(data).map((section) => {
        const heading: MessageKey = `scode.section.${section}`;
        const step = SCODE_SECTION_STEPS[section];
        const related = step === undefined ? [] : sourcesForStep(step, sources);
        return (
          <section key={section} className={styles.method} aria-labelledby={`scode-method-${section}`} data-scode-method={section}>
            <h3 id={`scode-method-${section}`} className={styles.methodTitle}>
              {t(heading)}
            </h3>
            <p>{t(scodeBodyKey(section, data), vars)}</p>
            {related.length > 0 && (
              <p className={shared.muted}>
                {t("sources.method.related", { ids: related.map((s) => s.id).join(", ") })}
              </p>
            )}
          </section>
        );
      })}
    </section>
  );
}

/** The source step each vocabulary method section cites. */
const VOCAB_SECTION_STEPS: Partial<Record<VocabMethodSection, SourceStep>> = {
  task: "vocabularyTask",
  timeCounts: "vocabularyTask",
  conditions: "vocabularyTask",
  reference: "vocabularyParameters",
  norms: "vocabularyParameters",
};

/** How the vocabulary task's scores are computed; shown only when the task is registered. */
function VocabMethod({ data, sources }: { readonly data: VocabData; readonly sources: readonly SourceEntry[] }) {
  const t = useT();
  const vars = vocabMethodVars(t, data);
  return (
    <section className={shared.section} aria-labelledby="sources-vocab" data-method-group={VOCAB_ID}>
      <h2 id="sources-vocab" className={shared.sectionTitle}>
        {t("sources.vocab.heading")}
      </h2>
      <p>{t("sources.vocab.intro")}</p>
      {vocabSections(data).map((section) => {
        const heading: MessageKey = `vocab.section.${section}`;
        const step = VOCAB_SECTION_STEPS[section];
        const related = step === undefined ? [] : sourcesForStep(step, sources);
        return (
          <section key={section} className={styles.method} aria-labelledby={`vocab-method-${section}`} data-vocab-method={section}>
            <h3 id={`vocab-method-${section}`} className={styles.methodTitle}>
              {t(heading)}
            </h3>
            <p>{t(vocabBodyKey(section, data), vars)}</p>
            {section === "reference" && <p data-vocab-attribution>{data.items.parameterSource.attribution}</p>}
            {related.length > 0 && (
              <p className={shared.muted}>
                {t("sources.method.related", { ids: related.map((s) => s.id).join(", ") })}
              </p>
            )}
          </section>
        );
      })}
    </section>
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

      <section className={shared.section} aria-labelledby="sources-list">
        <h2 id="sources-list" className={shared.sectionTitle}>
          {t("sources.list.heading")}
        </h2>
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
      </section>

      <section className={shared.section} aria-labelledby="sources-method">
        <h2 id="sources-method" className={shared.sectionTitle}>
          {t("sources.method.heading")}
        </h2>
        <p>{t("sources.method.intro")}</p>
        {hasNorms && <p className={shared.notice}>{t("disclaimer.estimate")}</p>}
        {sections.map(([section, step]) => {
          const heading: MessageKey = `sources.section.${section}`;
          const body: MessageKey = `method.${section}`;
          const related = step === null ? [] : sourcesForStep(step, sources);
          return (
            <section key={section} className={styles.method} aria-labelledby={`method-${section}`} data-method={section}>
              <h3 id={`method-${section}`} className={styles.methodTitle}>
                {t(heading)}
              </h3>
              <p>{t(body, vars)}</p>
              {section === "normsDeviation" && <p>{t("method.normsDeviationScale", vars)}</p>}
              {section === "norms" && norms && <p data-attribution>{norms.attribution}</p>}
              {related.length > 0 && (
                <p className={shared.muted}>
                  {t("sources.method.related", { ids: related.map((s) => s.id).join(", ") })}
                </p>
              )}
            </section>
          );
        })}
      </section>

      {sspan && <SspanMethod data={sspan.data as SspanData} sources={sources} />}
      {mrot && <MrotMethod data={mrot.data as MrotData} sources={sources} />}
      {scode && <ScodeMethod data={scode.data as ScData} sources={sources} />}
      {vocab && <VocabMethod data={vocab.data as VocabData} sources={sources} />}
    </Page>
  );
}
