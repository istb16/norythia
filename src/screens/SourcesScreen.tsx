import { Page } from "../components/layout/Page.tsx";
import type { LoadedData } from "../core/data/load.ts";
import { SOURCES, sourcesForStep, type SourceEntry, type SourceStep } from "../core/sources/sources.ts";
import { useT, type FormatVars, type MessageKey } from "../i18n/index.ts";
import { useAppState } from "./AppState.tsx";
import { formatDecimal } from "./format.ts";
import shared from "./screen.module.css";
import styles from "./SourcesScreen.module.css";

/** The method sections in display order, with the source step each one cites. */
const METHOD_SECTIONS = [
  ["items", "items"],
  ["model", "model"],
  ["estimation", "estimation"],
  ["interval", "estimation"],
  ["order", null],
  ["timing", null],
  ["reference", "parameters"],
  ["notScored", null],
  ["status", null],
  ["norms", "norms"],
  ["normsLimits", null],
] as const satisfies readonly (readonly [string, SourceStep | null])[];

/** Sections shown only when the scale file carries estimated norms. */
const NORM_SECTIONS: ReadonlySet<string> = new Set(["norms", "normsLimits"]);

/**
 * Placeholder values for the `method.*` text, all taken from the loaded
 * model, item bank and scale so the explanation cannot drift from the data.
 * The norm values are present only when the scale carries norms.
 */
export function methodVars(data: Pick<LoadedData, "model" | "items" | "scale">): FormatVars {
  const { quadrature, form, timing } = data.model;
  // Every item of the bank shares one guessing value; list them all if not.
  const guesses = [...new Set(data.items.items.map((item) => item.c))].sort((x, y) => x - y);
  const base = {
    itemSeconds: timing.itemSeconds,
    warningSeconds: timing.warningSeconds,
    gridMin: quadrature.min,
    gridMax: quadrature.max,
    gridPoints: quadrature.points,
    bankSize: data.items.items.length,
    blockSize: form.blockSize,
    guess: guesses.map(String).join(", "),
  };
  const norms = data.scale.norms;
  if (!norms) return base;
  const { calibration, us, bridge, selectionAllowance } = norms.chain;
  return {
    ...base,
    popAgeMin: norms.population.ageMin,
    popAgeMax: norms.population.ageMax,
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
    bridgeYear: bridge.year,
    gap: formatDecimal(bridge.gap.mean),
    gapDomainSd: formatDecimal(bridge.gap.domainSd),
    sdRatio: formatDecimal(bridge.sdRatio.mean),
    sdRatioDomainSd: formatDecimal(bridge.sdRatio.domainSd),
    allowance: formatDecimal(selectionAllowance),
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

export type SourcesScreenProps = {
  /** The listed materials; the shipped list unless a test passes a fixture. */
  readonly sources?: readonly SourceEntry[];
};

export function SourcesScreen({ sources = SOURCES }: SourcesScreenProps) {
  const t = useT();
  const { data } = useAppState();
  const vars = methodVars(data);
  const norms = data.scale.norms;
  const hasNorms = norms !== null;
  const sections = METHOD_SECTIONS.filter(([section]) => hasNorms || !NORM_SECTIONS.has(section));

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
    </Page>
  );
}
