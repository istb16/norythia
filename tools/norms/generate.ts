import { SCHEMA_VERSION, type NormGroup, type Norms, type Scale } from "../../src/core/data/schemas.ts";
import { DATA_VERSION } from "../items/generate.ts";
import { japanNorms, usReference, type Group } from "./bridge.ts";
import {
  DATASET_ID as CALIBRATION_DATASET,
  modelGrid,
  readCalibration,
  regressionDesign,
  screen,
  subjectLogLikelihoods,
  type ScreeningCounts,
} from "./calibration.ts";
import { DATASET_ID as CPS_DATASET, US_AGE_MAX, US_AGE_MIN, YEAR as CPS_YEAR, cellWeights } from "./cps.ts";
import { fitLatentRegression, fitMarginal, type MarginalFit, type RegressionFit } from "./latent.ts";
import { DATASET_ID as PIAAC_DATASET, attributionNotice, readAggregates, vectorLabels, type Aggregates } from "./piaac.ts";
import { bootstrapUs, usMoments, type UsMoments } from "./poststratify.ts";

/** Displayed scores: M + S·z. */
export const SCORES = { iq: { mean: 100, sd: 15 }, deviation: { mean: 50, sd: 10 } } as const;
/** z at or beyond these shows as a bound ("145 or above"). */
export const DISPLAY = { zMin: -3, zMax: 3 } as const;
/**
 * Selection allowance in θ units: an unvalidated judgement of how far the
 * calibration sample may differ from US adults beyond age and education. It is
 * the US reference's allowance. It widens the mean's uncertainty; the centre
 * is not shifted.
 */
export const SELECTION_ALLOWANCE = 0.15;
/**
 * Transfer allowance in θ units: an unvalidated judgement of the extra margin
 * for carrying the result over to Japan (steps 7–8). The Japanese reference's
 * allowance is the plain sum of the two.
 */
export const TRANSFER_ALLOWANCE = 0.15;
/** Allowance of the Japanese reference. */
export const JAPAN_ALLOWANCE = SELECTION_ALLOWANCE + TRANSFER_ALLOWANCE;
/** Reference shown first for each display language. */
export const DEFAULT_REFERENCE = { ja: "jp", en: "us" } as const;
export const BOOTSTRAP_DRAWS = 200;
export const BOOTSTRAP_SEED = 26_2022;
/** The calibration sample's marginal θ distribution must be within this of N(0, 1). Not to be widened. */
export const SCALE_CHECK_BOUND = 0.1;

const round4 = (x: number) => Math.round(x * 10_000) / 10_000 + 0;

function roundGroup(g: Group): NormGroup {
  return { mean: round4(g.mean), sd: round4(g.sd), meanSe: round4(g.meanSe), sdRelSe: round4(g.sdRelSe), corr: round4(g.corr) };
}

/** Throws unless |μ| ≤ 0.1 and |σ − 1| ≤ 0.1. */
export function checkScale(fit: Pick<MarginalFit, "mean" | "sd">): void {
  if (!(Math.abs(fit.mean) <= SCALE_CHECK_BOUND && Math.abs(fit.sd - 1) <= SCALE_CHECK_BOUND)) {
    throw new Error(`scale check failed: marginal mean ${fit.mean}, sd ${fit.sd}`);
  }
}

/** Domain ids of ds-006 in the kebab case the schema uses. */
export function domainId(id: string): string {
  return id.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

export interface NormsComputation {
  counts: ScreeningCounts;
  recruited: number;
  marginal: MarginalFit;
  regression: RegressionFit & { n: number };
  us: UsMoments;
  usCov: [[number, number], [number, number]];
  aggregates: Aggregates;
  japan: ReturnType<typeof japanNorms>;
}

/** Runs the whole chain (steps 1–8) on the committed datasets. */
export function computeNorms(): NormsComputation {
  const subjects = readCalibration();
  const { kept, counts } = screen(subjects);
  const grid = modelGrid();
  const logLik = subjectLogLikelihoods(grid, kept);
  const marginal = fitMarginal(logLik, grid);
  checkScale(marginal);

  const { index, design } = regressionDesign(kept);
  const regLik = index.map((i) => logLik[i] as number[]);
  const regression = fitLatentRegression(regLik, design, grid);
  const weights = cellWeights();
  const us = usMoments(regression, weights);
  const usCov = bootstrapUs({ logLik: regLik, design, grid, weights, fit: regression }, BOOTSTRAP_SEED, BOOTSTRAP_DRAWS);

  const aggregates = readAggregates();
  const labels = vectorLabels();
  if (aggregates.statistics.join() !== labels.join()) throw new Error("ds-006: unexpected statistics order");
  if (aggregates.ageGroups.length !== (labels.length - 2) / 2) throw new Error("ds-006: age groups do not match");
  const japan = japanNorms(us, usCov, aggregates, JAPAN_ALLOWANCE);
  return {
    counts,
    recruited: subjects.length,
    marginal,
    regression: { ...regression, n: index.length },
    us,
    usCov,
    aggregates,
    japan,
  };
}

export function toNorms(c: NormsComputation, attribution = attributionNotice()): Norms {
  const { aggregates: agg } = c;
  // The raw step-2 result, without any allowance.
  const usGroup = usReference(c.us, c.usCov, 0);
  const summary = (k: number) => ({
    mean: round4(agg.centre[k] as number),
    domainSd: round4(Math.sqrt(agg.domainCovariance[k]?.[k] as number)),
    se: round4(Math.sqrt(agg.samplingCovariance[k]?.[k] as number)),
  });
  return {
    status: "estimated",
    scores: { iq: { ...SCORES.iq }, deviation: { ...SCORES.deviation } },
    display: { ...DISPLAY },
    references: [
      {
        id: "jp",
        population: { country: "JP", ageMin: agg.population.ageMin, ageMax: agg.population.ageMax },
        allowance: JAPAN_ALLOWANCE,
        overall: roundGroup(c.japan.overall),
        ageGroups: agg.ageGroups.map((band, a) => ({
          id: band.id,
          ageMin: band.ageMin,
          ageMax: band.ageMax,
          ...roundGroup(c.japan.bands[a] as Group),
        })),
      },
      {
        id: "us",
        population: { country: "US", ageMin: US_AGE_MIN, ageMax: US_AGE_MAX },
        allowance: SELECTION_ALLOWANCE,
        overall: roundGroup(usReference(c.us, c.usCov, SELECTION_ALLOWANCE)),
        ageGroups: [],
      },
    ],
    defaultReference: { ...DEFAULT_REFERENCE },
    chain: {
      calibration: {
        dataset: CALIBRATION_DATASET,
        recruited: c.recruited,
        excluded: c.counts.union,
        n: c.counts.kept,
        marginalMean: round4(c.marginal.mean),
        marginalSd: round4(c.marginal.sd),
      },
      us: { dataset: CPS_DATASET, year: CPS_YEAR, ageMin: US_AGE_MIN, ageMax: US_AGE_MAX, ...roundGroup(usGroup) },
      bridge: {
        dataset: PIAAC_DATASET,
        year: agg.year,
        domains: agg.domains.map((d) => ({
          id: domainId(d.id),
          gap: round4(d.vector[0] as number),
          sdRatio: round4(d.vector[1] as number),
        })),
        gap: summary(0),
        sdRatio: summary(1),
      },
      allowances: { selection: SELECTION_ALLOWANCE, transfer: TRANSFER_ALLOWANCE },
    },
    attribution,
  };
}

export function scaleFile(norms: Norms): Scale {
  return { schemaVersion: SCHEMA_VERSION, dataVersion: DATA_VERSION, type: "theta", normed: false, norms };
}

/** The content of `public/data/scale.v1.json`. */
export function generateScale(): Scale {
  return scaleFile(toNorms(computeNorms()));
}
