import type { Norms } from "../data/schemas.ts";

/**
 * A complete, valid `norms` object for tests. The numbers are made up and
 * chosen to be easy to check by hand; they are not the shipped values.
 */
export function normsFixture(): Norms {
  return {
    status: "estimated",
    population: { country: "JP", ageMin: 16, ageMax: 65 },
    scores: { iq: { mean: 100, sd: 15 }, deviation: { mean: 50, sd: 10 } },
    display: { zMin: -3, zMax: 3 },
    overall: { mean: 0.5, sd: 0.8, meanSe: 0.3, sdRelSe: 0.1, corr: 0.4 },
    ageGroups: [
      { id: "16-24", ageMin: 16, ageMax: 24, mean: 0.7, sd: 0.75, meanSe: 0.32, sdRelSe: 0.12, corr: 0.35 },
      { id: "25-34", ageMin: 25, ageMax: 34, mean: 0.65, sd: 0.78, meanSe: 0.31, sdRelSe: 0.11, corr: 0.38 },
      { id: "35-44", ageMin: 35, ageMax: 44, mean: 0.55, sd: 0.8, meanSe: 0.31, sdRelSe: 0.11, corr: 0.4 },
      { id: "45-54", ageMin: 45, ageMax: 54, mean: 0.4, sd: 0.8, meanSe: 0.32, sdRelSe: 0.12, corr: 0.41 },
      { id: "55-65", ageMin: 55, ageMax: 65, mean: 0.2, sd: 0.82, meanSe: 0.33, sdRelSe: 0.13, corr: 0.42 },
    ],
    chain: {
      calibration: {
        dataset: "ds-004",
        recruited: 1584,
        excluded: 83,
        n: 1501,
        marginalMean: 0.01,
        marginalSd: 0.98,
      },
      us: {
        dataset: "ds-005",
        year: 2022,
        ageMin: 18,
        ageMax: 64,
        mean: -0.1,
        sd: 1.03,
        meanSe: 0.05,
        sdRelSe: 0.04,
        corr: 0.1,
      },
      bridge: {
        dataset: "ds-006",
        year: 2023,
        domains: [
          { id: "literacy", gap: 0.5, sdRatio: 0.8 },
          { id: "numeracy", gap: 0.6, sdRatio: 0.75 },
          { id: "problem-solving", gap: 0.52, sdRatio: 0.77 },
        ],
        gap: { mean: 0.54, domainSd: 0.05, se: 0.03 },
        sdRatio: { mean: 0.77, domainSd: 0.025, se: 0.02 },
      },
      selectionAllowance: 0.3,
    },
    attribution: "Example attribution text.",
  };
}
