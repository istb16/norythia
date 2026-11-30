import { SCHEMA_VERSION, type Norms, type ReferenceId, type Scale } from "../data/schemas.ts";

/**
 * A complete, valid `norms` object for tests, with a Japanese and a US
 * reference. The numbers are made up and chosen to be easy to check by hand;
 * they are not the shipped values. The US group follows `chain.us` with the
 * selection allowance: meanSe ≈ √(0.05² + 0.15²) and corr·meanSe ≈ 0.1·0.05.
 */
export function normsFixture(): Norms {
  return {
    status: "estimated",
    scores: { iq: { mean: 100, sd: 15 }, deviation: { mean: 50, sd: 10 } },
    display: { zMin: -3, zMax: 3 },
    references: [
      {
        id: "jp",
        population: { country: "JP", ageMin: 16, ageMax: 65 },
        allowance: 0.3,
        overall: { mean: 0.5, sd: 0.8, meanSe: 0.3, sdRelSe: 0.1, corr: 0.4 },
        ageGroups: [
          { id: "16-24", ageMin: 16, ageMax: 24, mean: 0.7, sd: 0.75, meanSe: 0.32, sdRelSe: 0.12, corr: 0.35 },
          { id: "25-34", ageMin: 25, ageMax: 34, mean: 0.65, sd: 0.78, meanSe: 0.31, sdRelSe: 0.11, corr: 0.38 },
          { id: "35-44", ageMin: 35, ageMax: 44, mean: 0.55, sd: 0.8, meanSe: 0.31, sdRelSe: 0.11, corr: 0.4 },
          { id: "45-54", ageMin: 45, ageMax: 54, mean: 0.4, sd: 0.8, meanSe: 0.32, sdRelSe: 0.12, corr: 0.41 },
          { id: "55-65", ageMin: 55, ageMax: 65, mean: 0.2, sd: 0.82, meanSe: 0.33, sdRelSe: 0.13, corr: 0.42 },
        ],
      },
      {
        id: "us",
        population: { country: "US", ageMin: 18, ageMax: 64 },
        allowance: 0.15,
        overall: { mean: -0.1, sd: 1.03, meanSe: 0.1581, sdRelSe: 0.04, corr: 0.0316 },
        ageGroups: [],
      },
    ],
    defaultReference: { ja: "jp", en: "us" },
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
      allowances: { selection: 0.15, transfer: 0.15 },
    },
    attribution: "Example attribution text.",
  };
}

/**
 * `normsFixture()` with only the references in `ids`, in that order. A
 * default that points at a dropped reference points at the first kept one.
 */
export function normsFixtureWith(ids: readonly ReferenceId[]): Norms {
  const first = ids[0];
  if (first === undefined) throw new Error("normsFixtureWith needs at least one reference id");
  const norms = normsFixture();
  const references = ids.map((id) => {
    const found = norms.references.find((reference) => reference.id === id);
    if (!found) throw new Error(`fixture has no reference ${id}`);
    return found;
  });
  const keep = (id: ReferenceId): ReferenceId => (ids.includes(id) ? id : first);
  return {
    ...norms,
    references,
    defaultReference: { ja: keep(norms.defaultReference.ja), en: keep(norms.defaultReference.en) },
  };
}

/** A complete, valid scale file around `normsFixture()`. */
export function scaleFileFixture(dataVersion = "fixture"): Scale {
  return { schemaVersion: SCHEMA_VERSION, dataVersion, type: "theta", normed: false, norms: normsFixture() };
}
