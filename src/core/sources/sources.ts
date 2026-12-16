/** Steps of NORYTHIA's method that a referenced material can support. */
export const SOURCE_STEPS = [
  "construct",
  "items",
  "model",
  "estimation",
  "parameters",
  "norms",
  "conditions",
  "symmetrySpanTask",
  "symmetrySpanParameters",
  "mentalRotationTask",
  "mentalRotationParameters",
  "symbolCodingTask",
  "symbolCodingNorm",
  "vocabularyTask",
  "vocabularyParameters",
] as const;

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
 * before being added. A material without a DOI is listed by URL only after
 * being checked against the publisher's own page or file (recorded in
 * docs/reference/research-notes.md), and its URL is pinned in the tests.
 * Unconfirmed materials stay out of this list.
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
    id: "chierchia2019",
    authors: "Chierchia, G., Fuhrmann, D., Knoll, L. J., Pi-Sunyer, B. P., Sakhardande, A. L., & Blakemore, S.-J.",
    year: 2019,
    title:
      "The matrix reasoning item bank (MaRs-IB): novel, open-access abstract reasoning items for adolescents and adults",
    venue: "Royal Society Open Science, 6(10), 190232",
    doi: "10.1098/rsos.190232",
    usedFor: ["items"],
  },
  {
    id: "zorowitz2023",
    authors: "Zorowitz, S., Chierchia, G., Blakemore, S.-J., & Daw, N. D.",
    year: 2023,
    title: "An item response theory analysis of the Matrix Reasoning Item Bank (MaRs-IB)",
    venue: "Behavior Research Methods, 56(3), 1104–1122",
    doi: "10.3758/s13428-023-02067-8",
    usedFor: ["items", "model", "parameters", "norms", "conditions"],
  },
  {
    id: "oecd2024",
    authors: "OECD",
    year: 2024,
    title: "Do Adults Have the Skills They Need to Thrive in a Changing World?",
    venue: "OECD Skills Studies, OECD Publishing",
    doi: "10.1787/b263dc5d-en",
    usedFor: ["norms"],
  },
  {
    id: "census2022",
    authors: "U.S. Census Bureau",
    year: 2022,
    title:
      "Table 1. Educational Attainment of the Population 18 Years and Over, by Age, Sex, Race, and Hispanic Origin: 2022",
    venue: "Current Population Survey, 2022 Annual Social and Economic Supplement (CPS ASEC)",
    url: "https://www2.census.gov/programs-surveys/demo/tables/educational-attainment/2022/cps-detailed-tables/table-1-1.xlsx",
    usedFor: ["norms"],
  },
  {
    id: "itc2006",
    authors: "International Test Commission",
    year: 2006,
    title: "International Guidelines on Computer-Based and Internet-Delivered Testing",
    venue: "International Journal of Testing, 6(2), 143–171",
    doi: "10.1207/s15327574ijt0602_4",
    usedFor: ["conditions"],
  },
  {
    id: "itcatp2022",
    authors: "International Test Commission & Association of Test Publishers",
    year: 2022,
    title: "Guidelines for Technology-Based Assessment",
    venue: "Association of Test Publishers and International Test Commission",
    url: "https://www.intestcom.org/upload/media-library/guidelines-for-technology-based-assessment-v20221108-16684036687NAG8.pdf",
    usedFor: ["conditions"],
  },
  {
    id: "wereszczynski2025",
    authors: "Wereszczyński, M., Chwiłka, P., Smołka, E., Ilczuk, E., Öner, S., & Barzykowski, K.",
    year: 2025,
    title: "Data from SymSPAN and OSPAN working memory capacity tasks in online and laboratory settings",
    venue: "Data in Brief, 62, 111923",
    doi: "10.1016/j.dib.2025.111923",
    usedFor: ["symmetrySpanTask", "symmetrySpanParameters"],
  },
  {
    id: "wereszczynski2025data",
    authors: "Wereszczyński, M., Smołka, E., Ilczuk, E., Chwiłka, P., Öner, S., & Barzykowski, K.",
    year: 2025,
    title:
      "Working memory (capacity) behavioral tasks in online and laboratory settings: data from SymSPAN and OSPAN tasks",
    venue: "Jagiellonian University in Kraków (dataset, version 1.1)",
    doi: "10.57903/UJ/JXOPW3",
    usedFor: ["symmetrySpanParameters"],
  },
  {
    id: "jost2024",
    authors: "Jost, L., & Jansen, P.",
    year: 2024,
    title:
      "The influence of the design of mental rotation trials on performance and possible differences between sexes: A theoretical review and experimental investigation",
    venue: "Quarterly Journal of Experimental Psychology, 77(6), 1250–1271",
    doi: "10.1177/17470218231200127",
    usedFor: ["mentalRotationTask", "mentalRotationParameters"],
  },
  {
    id: "jost2022data",
    authors: "Jost, L.",
    year: 2022,
    title: "Dataset for: The Influence of the Design of Mental Rotation Trials on Performance Differences Between Sexes",
    venue: "Leibniz Institute for Psychology (ZPID), PsychArchives (dataset)",
    doi: "10.23668/psycharchives.8110",
    usedFor: ["mentalRotationParameters"],
  },
  {
    id: "jaffe2022",
    authors: "Jaffe, P. I., Kaluszka, A., Ng, N. F., & Schafer, R. J.",
    year: 2022,
    title: "A massive dataset of the NeuroCognitive Performance Test, a web-based cognitive assessment",
    venue: "Scientific Data, 9(1), 758",
    doi: "10.1038/s41597-022-01872-8",
    usedFor: ["symbolCodingTask", "symbolCodingNorm"],
  },
  {
    id: "jaffe2022data",
    authors: "Jaffe, P. I., Kaluszka, A., Ng, N. F., & Schafer, R. J.",
    year: 2022,
    title: "A massive dataset of the NeuroCognitive Performance Test (NCPT)",
    venue: "Zenodo (dataset, version 1.1.0)",
    doi: "10.5281/zenodo.7249732",
    usedFor: ["symbolCodingNorm"],
  },
  {
    id: "morrison2015",
    authors: "Morrison, G. E., Simone, C. M., Ng, N. F., & Hardy, J. L.",
    year: 2015,
    title: "Reliability and validity of the NeuroCognitive Performance Test, a web-based neuropsychological assessment",
    venue: "Frontiers in Psychology, 6",
    doi: "10.3389/fpsyg.2015.01652",
    usedFor: ["symbolCodingTask"],
  },
  {
    id: "chen2024",
    authors: "Chen, P.-H., Hulme, R. C., Blott, L. M., & Rodd, J. M.",
    year: 2024,
    title: "The Web-based Open-access Reliable Decision on Synonyms (WORDS) English Vocabulary Test",
    venue: "Journal of Cognition, 7(1), 64",
    doi: "10.5334/joc.391",
    usedFor: ["vocabularyTask", "vocabularyParameters"],
  },
  {
    id: "chen2024data",
    authors: "Chen, P.-H., Hulme, R. C., Blott, L. M., & Rodd, J. M.",
    year: 2024,
    title: "The Web-based Open-access Reliable Decision on Synonyms (WORDS) English Vocabulary Test",
    venue: "OSF (project)",
    url: "https://osf.io/mgsdq/",
    usedFor: ["vocabularyParameters"],
  },
];

/** Entries whose `usedFor` includes `step`, in list order. */
export function sourcesForStep(
  step: SourceStep,
  sources: readonly SourceEntry[] = SOURCES,
): SourceEntry[] {
  return sources.filter((s) => s.usedFor.includes(step));
}
