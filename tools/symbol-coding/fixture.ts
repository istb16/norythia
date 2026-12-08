import { createHash } from "node:crypto";
import { bytesSource, DF_HEADER, NORMS_HEADER, type Person, type Pins, type Sources, type Targets } from "./extract.ts";
import { AGE_BANDS, G4, SOURCE, VERSIONS } from "./rule.ts";

/**
 * Synthetic files with the source's shape for the tests: the pinned headers,
 * `28.0`-style numbers, LF line ends and the authors' norms layout. The
 * score cells are designed by hand so that every gate can pass; no real data.
 */

/** Cells of one band: [score, count]. */
export type Cells = readonly (readonly [number, number])[];

/** A band that passes G8 on its own: 10 people at each end, a body of 200 per point. n = 3860. */
export function bandCells(start: number): [number, number][] {
  const out: [number, number][] = [[start, 10], [start + 1, 20]];
  for (let x = start + 2; x <= start + 20; x++) out.push([x, 200]);
  out.push([start + 21, 20], [start + 22, 10]);
  return out;
}

/** The v2 cells of the default fixture: bands shifted by 2 points each; band 6 has one person below its floor. */
export function defaultV2(): Cells[] {
  return AGE_BANDS.map((b) => {
    const cells = bandCells(10 + 2 * b.ID);
    if (b.ID !== 6) return cells;
    const [start] = cells[0] as [number, number];
    return [[start - 1, 1], [start, 9], ...cells.slice(1)];
  });
}

/** The v1 cells of the default fixture: 25 people at each of 30..49 per band, no tail. */
export function defaultV1(): Cells[] {
  return AGE_BANDS.map(() => Array.from({ length: 20 }, (_, i) => [30 + i, 25] as const));
}

const GENDERS = ["f", "m", ""] as const;
const EDUCATION = [1, 2, 3, 4, 5, 6, 7, 8, 99, null] as const;
const COUNTRIES = ["US", "CA", "AU", "NZ"] as const;

/** Persons from per-band cells; attributes cycle by index so that every G4 bin is filled. */
export function persons(perBand: readonly Cells[], firstUser: number): Person[] {
  const out: Person[] = [];
  let i = 0;
  AGE_BANDS.forEach((b, j) => {
    for (const [score, count] of perBand[j] ?? []) {
      for (let k = 0; k < count; k++, i++) {
        out.push({
          user: firstUser + i,
          age: b.MIN + (i % (b.MAX - b.MIN + 1)),
          gender: GENDERS[i % 3] as Person["gender"],
          education: EDUCATION[i % 10] as number | null,
          country: COUNTRIES[i % 4] as string,
          score,
        });
      }
    }
  });
  return out;
}

/** A `*_df.csv` text: one digit symbol row per person, and an arithmetic row for every fifth person. */
export function dfCsv(ps: readonly Person[], version: "v2" | "v1"): string {
  const { BATTERY, SUBTEST } = VERSIONS[version];
  const row = (p: Person, subtest: number, score: number, run: number) =>
    [p.user, `${p.age}.0`, p.gender, p.education === null ? "" : `${p.education}.0`, p.country, run, BATTERY, subtest, `${score}.0`, run % 24, run % 7 === 0 ? "" : "101.25"].join(",");
  const lines = [DF_HEADER];
  ps.forEach((p, i) => {
    const run = 500_000 + i;
    if (i % 5 === 0) lines.push(row(p, 29, 12, run));
    lines.push(row(p, SUBTEST, p.score, run));
  });
  return `${lines.join("\n")}\n`;
}

const r2 = (x: number) => (Math.sign(x) * Math.round(Math.abs(x) * 100)) / 100;

/** A norms file in the authors' layout: the 36 digit symbol bins from the persons (SD with denominator N), and one Grand Index row. */
export function normsCsv(ps: readonly Person[], version: "v2" | "v1", tweak?: (row: string[]) => string[]): string {
  const { SUBTEST } = VERSIONS[version];
  const lines = [NORMS_HEADER];
  for (const b of AGE_BANDS) {
    for (const [edu, codes] of Object.entries(G4.EDUCATION_GROUPS)) {
      for (const [g, label] of Object.entries(G4.GENDERS)) {
        const xs = ps
          .filter((p) => p.age >= b.MIN && p.age <= b.MAX && p.gender === g && p.education !== null && (codes as readonly number[]).includes(p.education))
          .map((p) => p.score)
          .sort((a, c) => a - c);
        const n = xs.length;
        const mean = xs.reduce((s, x) => s + x, 0) / n;
        const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / n);
        const pct = [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => xs[Math.floor(p * (n - 1))] as number);
        const row = [G4.SUBTEST_NAME, String(SUBTEST), b.NORMS_LABEL, edu, label, String(n), String(r2(mean)), String(r2(sd)), ...pct.map(String)];
        lines.push((tweak ? tweak(row) : row).join(","));
      }
    }
  }
  lines.push(["Grand Index", "NA", "18-29", "HS/Some HS", "Male", "500", "100.5", "14.9", "81", "90", "100", "110", "120"].join(","));
  return `${lines.join("\n")}\n`;
}

export type Fixture = { readonly texts: Record<keyof Sources, string>; readonly v2: Person[]; readonly v1: Person[] };

export function fixture(v2Cells: readonly Cells[] = defaultV2(), v1Cells: readonly Cells[] = defaultV1()): Fixture {
  const v2 = persons(v2Cells, 9_000_001);
  const v1 = persons(v1Cells, 8_000_001);
  return {
    v2,
    v1,
    texts: { df50: dfCsv(v2, "v2"), df39: dfCsv(v1, "v1"), norms50: normsCsv(v2, "v2"), norms39: normsCsv(v1, "v1") },
  };
}

export function sourcesOf(texts: Record<keyof Sources, string>): Sources {
  return {
    df50: bytesSource(texts.df50),
    df39: bytesSource(texts.df39),
    norms50: bytesSource(texts.norms50),
    norms39: bytesSource(texts.norms39),
  };
}

/** Pins of the given texts under the real file names. */
export function pinsOf(texts: Record<keyof Sources, string>): Pins {
  const pin = (key: keyof Sources) => {
    const b = Buffer.from(texts[key], "utf8");
    return {
      NAME: SOURCE.FILES[key].NAME,
      BYTES: b.length,
      MD5: createHash("md5").update(b).digest("hex"),
      SHA256: createHash("sha256").update(b).digest("hex"),
    };
  };
  return { df50: pin("df50"), df39: pin("df39"), norms50: pin("norms50"), norms39: pin("norms39") };
}

export function targetsOf(f: Fixture, limits: Partial<Pick<Targets, "maxMatchableShare" | "maxResidualSingles">> = {}): Targets {
  return {
    v2Rows: f.v2.length,
    v1Rows: f.v1.length,
    minCell: 10,
    maxMatchableShare: 0,
    maxResidualSingles: 1,
    ...limits,
  };
}
