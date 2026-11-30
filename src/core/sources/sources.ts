/** Steps of NORYTHIA's method that a referenced material can support. */
export const SOURCE_STEPS = ["construct", "items", "model", "estimation", "selection"] as const;

export type SourceStep = (typeof SOURCE_STEPS)[number];

/**
 * A referenced material. Only bibliographic fields and the steps it was used
 * for; nothing here describes what the material says.
 */
export type SourceEntry = {
  readonly id: string;
  readonly authors: string;
  readonly year: number;
  readonly title: string;
  readonly venue: string;
  readonly usedFor: readonly SourceStep[];
} & ({ readonly doi: string; readonly url?: never } | { readonly url: string; readonly doi?: never });

/**
 * Each entry was checked against its DOI record (authors, year, title, venue)
 * before being added. Unconfirmed materials stay out of this list.
 */
export const SOURCES: readonly SourceEntry[] = [
  {
    id: "carpenter1990",
    authors: "Carpenter, P. A., Just, M. A., & Shell, P.",
    year: 1990,
    title:
      "What one intelligence test measures: A theoretical account of the processing in the Raven Progressive Matrices Test",
    venue: "Psychological Review, 97(3), 404–431",
    doi: "10.1037/0033-295X.97.3.404",
    usedFor: ["items"],
  },
  {
    id: "matzen2010",
    authors: "Matzen, L. E., Benz, Z. O., Dixon, K. R., Posey, J., Kroger, J. K., & Speed, A. E.",
    year: 2010,
    title:
      "Recreating Raven’s: Software for systematically generating large numbers of Raven-like matrix problems with normed properties",
    venue: "Behavior Research Methods, 42(2), 525–541",
    doi: "10.3758/BRM.42.2.525",
    usedFor: ["items"],
  },
  {
    id: "bock1982",
    authors: "Bock, R. D., & Mislevy, R. J.",
    year: 1982,
    title: "Adaptive EAP estimation of ability in a microcomputer environment",
    venue: "Applied Psychological Measurement, 6(4), 431–444",
    doi: "10.1177/014662168200600405",
    usedFor: ["estimation"],
  },
  {
    id: "kingsbury1989",
    authors: "Kingsbury, G. G., & Zara, A. R.",
    year: 1989,
    title: "Procedures for selecting items for computerized adaptive tests",
    venue: "Applied Measurement in Education, 2(4), 359–375",
    doi: "10.1207/s15324818ame0204_6",
    usedFor: ["selection"],
  },
];

/** Entries whose `usedFor` includes `step`, in list order. */
export function sourcesForStep(
  step: SourceStep,
  sources: readonly SourceEntry[] = SOURCES,
): SourceEntry[] {
  return sources.filter((s) => s.usedFor.includes(step));
}
