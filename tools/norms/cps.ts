import { readSheet, type Sheet } from "./xlsx.ts";

/**
 * CPS ASEC 2022 educational attainment by age (ds-005, U.S. Census Bureau
 * Table 1, both sexes, numbers in thousands). Used as the US adult 18–64
 * population weights for post-stratifying the calibration sample. See
 * ds-005/NOTICE.md for the rows and columns used.
 */
export const DATASET_DIR = new URL("../../docs/reference/datasets/ds-005/", import.meta.url);
export const DATASET_ID = "ds-005";
export const TABLE_FILE = "table-1-1.xlsx";
export const SHEET = "attain01_2022";
export const YEAR = 2022;
export const US_AGE_MIN = 18;
export const US_AGE_MAX = 64;

const TITLE =
  "Table 1. Educational Attainment of the Population 18 Years and Over, by Age, Sex, Race, and Hispanic Origin: 2022";
const UNITS = "(Numbers in thousands. Civilian noninstitutionalized population.1)";

/** Education categories of the latent regression, lowest first. */
export const EDUCATION_LEVELS = ["highSchoolOrLess", "someCollege", "associate", "bachelor", "graduate"] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

/**
 * Age bands of the latent regression. The calibration sample runs to 74, but
 * the US target is 18–64, so 65 and over is a band of its own: it is fitted
 * (so those subjects do not pull the 55–64 coefficient) and gets no US weight.
 */
export interface UsAgeBand {
  id: string;
  /** Lowest age of the band in the calibration sample. */
  ageMin: number;
  /** Highest age in the calibration sample, or null for an open band. */
  ageMax: number | null;
  /** CPS row labels summed for this band; empty for a band outside the US target (weight 0). */
  cpsRows: readonly string[];
}

export const US_AGE_BANDS: readonly UsAgeBand[] = [
  { id: "18-24", ageMin: 18, ageMax: 24, cpsRows: ["18 to 24 years"] },
  { id: "25-34", ageMin: 25, ageMax: 34, cpsRows: ["25 to 29 years", "30 to 34 years"] },
  { id: "35-44", ageMin: 35, ageMax: 44, cpsRows: ["35 to 39 years", "40 to 44 years"] },
  { id: "45-54", ageMin: 45, ageMax: 54, cpsRows: ["45 to 49 years", "50 to 54 years"] },
  { id: "55-64", ageMin: 55, ageMax: 64, cpsRows: ["55 to 59 years", "60 to 64 years"] },
  { id: "65+", ageMin: 65, ageMax: null, cpsRows: [] },
];

/** Every CPS attainment column label (as in the file, footnote digits included) and its category. */
export const LEVEL_MAP: Readonly<Record<string, EducationLevel>> = {
  None: "highSchoolOrLess",
  "1st - 4th grade": "highSchoolOrLess",
  "5th - 6th grade": "highSchoolOrLess",
  "7th - 8th grade": "highSchoolOrLess",
  "9th grade": "highSchoolOrLess",
  "10th grade": "highSchoolOrLess",
  "11th grade2": "highSchoolOrLess",
  "High school graduate3": "highSchoolOrLess",
  "Some college, no degree": "someCollege",
  "Associate's degree, occupational": "associate",
  "Associate's degree, academic": "associate",
  "Bachelor's degree": "bachelor",
  "Master's degree": "graduate",
  "Professional degree": "graduate",
  "Doctoral degree": "graduate",
};

export function categoryFor(label: string): EducationLevel {
  const level = LEVEL_MAP[label];
  if (!level) throw new Error(`CPS: unknown attainment label "${label}"`);
  return level;
}

/** Columns C..Q hold the 15 attainment levels; B is the total. */
const LEVEL_COLUMNS = "CDEFGHIJKLMNOPQ".split("");
const HEADER_ROW = 6;
const BOTH_SEXES_ROW = 7;
const FIRST_AGE_ROW = 8;
const LAST_AGE_ROW = 21;
/** Allowed difference between the stated total and the sum of a row, in thousands (rounding). */
const TOTAL_TOLERANCE = 10;

export type CellCounts = Record<string, Record<EducationLevel, number>>;

function cell(sheet: Sheet, ref: string): string {
  const value = sheet.get(ref);
  if (value === undefined) throw new Error(`CPS: cell ${ref} is empty`);
  return value;
}

function count(sheet: Sheet, ref: string): number {
  const text = cell(sheet, ref);
  const value = Number(text);
  if (!Number.isInteger(value) || value < 0) throw new Error(`CPS: ${ref} is not a count: ${text}`);
  return value;
}

/** Checks the title, units, header and section labels the reader relies on. */
export function checkLayout(sheet: Sheet): void {
  const expect = (ref: string, value: string) => {
    if (cell(sheet, ref).trim() !== value) throw new Error(`CPS: ${ref} is "${sheet.get(ref)}", expected "${value}"`);
  };
  expect("A2", TITLE);
  expect("A3", UNITS);
  expect("A4", "All Races");
  expect(`B${HEADER_ROW}`, "Total");
  expect(`A${BOTH_SEXES_ROW}`, "Both Sexes");
  const labels = LEVEL_COLUMNS.map((c) => cell(sheet, `${c}${HEADER_ROW}`).trim());
  const known = Object.keys(LEVEL_MAP);
  if (labels.length !== known.length || labels.some((l, i) => l !== known[i])) {
    throw new Error(`CPS: unexpected attainment columns ${labels.join(" | ")}`);
  }
  labels.forEach(categoryFor);
}

/** Both-sexes row number for each age label of rows 8–21. */
function ageRows(sheet: Sheet): Map<string, number> {
  const rows = new Map<string, number>();
  for (let r = FIRST_AGE_ROW; r <= LAST_AGE_ROW; r++) rows.set(cell(sheet, `A${r}`).trim(), r);
  return rows;
}

/** Counts (thousands) of one both-sexes row by attainment label, checked against its total. */
export function rowCounts(sheet: Sheet, row: number): Record<string, number> {
  const out: Record<string, number> = {};
  let sum = 0;
  for (const column of LEVEL_COLUMNS) {
    const value = count(sheet, `${column}${row}`);
    out[cell(sheet, `${column}${HEADER_ROW}`).trim()] = value;
    sum += value;
  }
  const total = count(sheet, `B${row}`);
  if (Math.abs(total - sum) > TOTAL_TOLERANCE) throw new Error(`CPS: row ${row} sums to ${sum}, total ${total}`);
  return out;
}

export function readTable(): Sheet {
  const sheet = readSheet(new URL(TABLE_FILE, DATASET_DIR), SHEET);
  checkLayout(sheet);
  return sheet;
}

/** US adults 18–64, both sexes: counts (thousands) per age band and education category. */
export function educationByAge(sheet: Sheet = readTable()): CellCounts {
  const rows = ageRows(sheet);
  const out: CellCounts = {};
  for (const band of US_AGE_BANDS) {
    const cells = Object.fromEntries(EDUCATION_LEVELS.map((l) => [l, 0])) as Record<EducationLevel, number>;
    for (const label of band.cpsRows) {
      const row = rows.get(label);
      if (row === undefined) throw new Error(`CPS: row "${label}" not found`);
      for (const [column, value] of Object.entries(rowCounts(sheet, row))) cells[categoryFor(column)] += value;
    }
    out[band.id] = cells;
  }
  return out;
}

export interface CellWeight {
  band: string;
  level: EducationLevel;
  weight: number;
}

/** The counts as population shares that sum to 1, in band-then-level order. */
export function cellWeights(counts: CellCounts = educationByAge()): CellWeight[] {
  const cells = US_AGE_BANDS.flatMap((b) =>
    EDUCATION_LEVELS.map((level) => ({ band: b.id, level, count: counts[b.id]?.[level] ?? NaN })),
  );
  const total = cells.reduce((s, c) => s + c.count, 0);
  if (!(total > 0)) throw new Error("CPS: no population");
  return cells.map(({ band, level, count: n }) => ({ band, level, weight: n / total }));
}
