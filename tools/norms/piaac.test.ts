import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AGE_BANDS,
  DATASET_DIR,
  DOMAINS,
  PV_COUNT,
  attributionNotice,
  combinePlausibleValues,
  countrySample,
  describe as describeSample,
  domainVector,
  fayCovariance,
  parsePuf,
  readAggregates,
  replicateDesign,
  vectorLabels,
  weightedMoments,
  type AgeBand,
} from "./piaac.ts";

interface FixtureRow {
  age: string;
  /** Full-sample weight. */
  w: number;
  /** Replicate weights 1..n (columns beyond are padded with `w`). */
  reps: number[];
  /** Score used for every PV of every domain, shifted by PV index and domain. */
  score: number;
}

interface FixtureOptions {
  venreps?: (i: number) => string;
  vefayfac?: (i: number) => string;
  vemethod?: string;
  padTo?: number;
}

const q = (s: string | number) => `"${s}"`;

function fixtureCsv(rows: FixtureRow[], options: FixtureOptions = {}): string {
  const replicates = rows[0]?.reps.length ?? 0;
  const width = options.padTo ?? replicates;
  const pvColumns = DOMAINS.flatMap((d) => Array.from({ length: PV_COUNT }, (_, p) => `${d.pv}${p + 1}`));
  const header = [
    "SEQID",
    "AGE_R",
    "AGEG10LFS",
    "VEMETHOD",
    "VENREPS",
    "VEFAYFAC",
    ...Array.from({ length: width + 1 }, (_, r) => `SPFWT${r}`),
    ...pvColumns,
  ];
  const lines = rows.map((row, i) => {
    const weights = Array.from({ length: width + 1 }, (_, r) => (r === 0 ? row.w : (row.reps[r - 1] ?? row.w)));
    const pvs = DOMAINS.flatMap((_, d) => Array.from({ length: PV_COUNT }, (_, p) => row.score + p + 7 * d));
    return [
      i + 1,
      ".n",
      row.age,
      options.vemethod ?? "FAY",
      options.venreps?.(i) ?? String(replicates),
      options.vefayfac?.(i) ?? "0.3",
      ...weights,
      ...pvs,
    ]
      .map(q)
      .join(";");
  });
  return [header.map(q).join(";"), ...lines].join("\r\n") + "\r\n";
}

/** Two rows per band with distinct scores and replicate weights that perturb them. */
function sampleRows(replicates: number, base = 250, codes = ["1", "2", "3", "4", "5"]): FixtureRow[] {
  return codes.flatMap((age, k) =>
    [0, 1].map((j) => {
      const w = 10 + 3 * k + j;
      return {
        age,
        w,
        reps: Array.from({ length: replicates }, (_, r) => w * (1 + (((r + k + j) % 3) - 1) * 0.3)),
        score: base + 11 * k + 17 * j + (k % 2) * 5,
      };
    }),
  );
}

describe("parsePuf", () => {
  it("splits quoted fields and maps .n-style codes and empty fields to null", () => {
    const table = parsePuf('﻿"A";"B";"C"\r\n"1";".n";""\r\n"x;y";".v";"2.5"\r\n');
    expect(table.columns).toEqual(["A", "B", "C"]);
    expect(table.rows).toEqual([
      ["1", null, null],
      ["x;y", null, "2.5"],
    ]);
  });

  it("keeps only the requested columns and throws on a missing one", () => {
    const text = '"A";"B";"C"\n"1";"2";"3"\n';
    expect(parsePuf(text, ["C", "A"]).rows).toEqual([["3", "1"]]);
    expect(() => parsePuf(text, ["D"])).toThrow(/missing column D/);
  });

  it("throws on a row with the wrong number of fields", () => {
    expect(() => parsePuf('"A";"B"\n"1"\n')).toThrow(/row 2/);
  });
});

describe("weighted moments", () => {
  it("matches hand values on a tiny fixture", () => {
    const m = weightedMoments([1, 2, 4], [1, 1, 2]);
    expect(m.mean).toBeCloseTo(2.75, 12);
    expect(m.sd).toBeCloseTo(Math.sqrt(1.6875), 12);
    expect(m.n).toBe(3);
    expect(m.weightSum).toBe(4);
    const sub = weightedMoments([1, 2, 4], [1, 1, 2], [0, 2]);
    expect(sub.mean).toBeCloseTo(3, 12);
    expect(sub.sd).toBeCloseTo(Math.SQRT2, 12);
    expect(sub.n).toBe(2);
  });
});

describe("replicate design", () => {
  it("uses only VENREPS replicates: a 44-replicate fixture padded to 80 gives the 44-replicate variance", () => {
    const rows = sampleRows(44);
    const sample = countrySample(parsePuf(fixtureCsv(rows, { padTo: 80 })));
    expect(sample.design).toEqual({ method: "FAY", replicates: 44, fayFactor: 0.3 });
    expect(sample.weights).toHaveLength(45);

    const scores = rows.map((r) => r.score);
    const meanWith = (w: number[]) => w.reduce((s, x, i) => s + x * (scores[i] as number), 0) / w.reduce((s, x) => s + x, 0);
    const full = meanWith(rows.map((r) => r.w));
    let squares = 0;
    for (let r = 0; r < 44; r += 1) squares += (meanWith(rows.map((row) => row.reps[r] as number)) - full) ** 2;
    const expected44 = squares / (44 * 0.7 ** 2);

    const mean = (w: number) => weightedMoments(sample.pv.literacy[0] as Float64Array, sample.weights[w] as Float64Array).mean;
    const estimates = Array.from({ length: 44 }, (_, r) => [mean(r + 1)]);
    const variance = fayCovariance(estimates, [mean(0)], sample.design)[0]?.[0];
    expect(variance).toBeCloseTo(expected44, 10);
    expect(variance).not.toBeCloseTo(squares / (80 * 0.7 ** 2), 6);
    expect(() => fayCovariance(estimates.slice(1), [mean(0)], sample.design)).toThrow(/43 replicate/);
  });
});

describe("validation", () => {
  const rows = sampleRows(4);

  it("rejects a VENREPS that is not constant", () => {
    const text = fixtureCsv(rows, { venreps: (i) => (i === 3 ? "5" : "4"), padTo: 5 });
    expect(() => replicateDesign(parsePuf(text))).toThrow(/VENREPS is not constant/);
  });

  it("rejects a VEFAYFAC that is not constant", () => {
    const text = fixtureCsv(rows, { vefayfac: (i) => (i === 0 ? "0.5" : "0.3") });
    expect(() => replicateDesign(parsePuf(text))).toThrow(/VEFAYFAC is not constant/);
  });

  it("rejects a VEMETHOD other than FAY", () => {
    expect(() => replicateDesign(parsePuf(fixtureCsv(rows, { vemethod: "JK2" })))).toThrow(/VEMETHOD JK2/);
  });

  it("rejects missing replicate weight columns", () => {
    const text = fixtureCsv(rows, { venreps: () => "6" });
    expect(() => replicateDesign(parsePuf(text))).toThrow(/missing column SPFWT5/);
  });

  it("rejects an unknown or missing AGEG10LFS code", () => {
    for (const code of ["6", "0", ".n"]) {
      const bad = rows.map((r, i) => (i === 2 ? { ...r, age: code } : r));
      expect(() => countrySample(parsePuf(fixtureCsv(bad)))).toThrow(/AGEG10LFS: unknown code/);
    }
  });

  it("rejects a missing plausible value", () => {
    const text = fixtureCsv(rows).replace(/"(\d+(\.\d+)?)"\r\n/, '".n"\r\n');
    expect(() => countrySample(parsePuf(text))).toThrow(/PVAPS10: not a number/);
  });
});

describe("age restriction", () => {
  it("excludes rows whose band lies outside 16–65 from every statistic", () => {
    const bands: AgeBand[] = [...AGE_BANDS, { id: "66-74", code: "6", ageMin: 66, ageMax: 74 }];
    const inRange = sampleRows(4);
    const outside = sampleRows(4, 100, ["6", "6"]);
    const withOld = countrySample(parsePuf(fixtureCsv([...outside.slice(0, 2), ...inRange])), bands);
    const without = countrySample(parsePuf(fixtureCsv(inRange)));
    const us = countrySample(parsePuf(fixtureCsv(sampleRows(4, 230))));

    expect(withOld.bandRows).toHaveLength(5);
    expect(withOld.weights[0]).toHaveLength(inRange.length);
    expect(describeSample(withOld, "numeracy")).toEqual(describeSample(without, "numeracy"));
    for (const w of [
      { jp: 0, us: 0 },
      { jp: 3, us: 0 },
      { jp: 0, us: 2 },
    ]) {
      expect(domainVector(withOld, us, "literacy", 4, w)).toEqual(domainVector(without, us, "literacy", 4, w));
    }
  });
});

describe("domain vector", () => {
  it("is (g, r, band offsets, band SD ratios) from the weighted moments", () => {
    const jp = countrySample(parsePuf(fixtureCsv(sampleRows(4))));
    const us = countrySample(parsePuf(fixtureCsv(sampleRows(4, 220))));
    const v = domainVector(jp, us, "numeracy", 2);
    const j = weightedMoments(jp.pv.numeracy[2] as Float64Array, jp.weights[0] as Float64Array);
    const u = weightedMoments(us.pv.numeracy[2] as Float64Array, us.weights[0] as Float64Array);
    const band = weightedMoments(jp.pv.numeracy[2] as Float64Array, jp.weights[0] as Float64Array, jp.bandRows[3]);
    expect(v).toHaveLength(vectorLabels().length);
    expect(v[0]).toBeCloseTo((j.mean - u.mean) / u.sd, 12);
    expect(v[1]).toBeCloseTo(j.sd / u.sd, 12);
    expect(v[2 + 3]).toBeCloseTo((band.mean - j.mean) / j.sd, 12);
    expect(v[7 + 3]).toBeCloseTo(band.sd / j.sd, 12);
  });
});

describe("PV combination", () => {
  it("adds (1 + 1/M) times the between-PV covariance to the mean sampling covariance", () => {
    const combined = combinePlausibleValues([
      { estimate: [1, 0], samplingCovariance: [[0.1, 0.01], [0.01, 0.2]] },
      { estimate: [2, 1], samplingCovariance: [[0.2, 0.02], [0.02, 0.4]] },
      { estimate: [3, 5], samplingCovariance: [[0.3, 0.03], [0.03, 0.6]] },
    ]);
    expect(combined.estimate).toEqual([2, 2]);
    const expected = {
      sampling: [[0.2, 0.02], [0.02, 0.4]],
      imputation: [[1, 2.5], [2.5, 7]],
      total: [[0.2 + 4 / 3, 0.02 + (4 / 3) * 2.5], [0.02 + (4 / 3) * 2.5, 0.4 + (4 / 3) * 7]],
    };
    for (const key of ["sampling", "imputation", "total"] as const) {
      combined[key].forEach((row, i) =>
        row.forEach((x, j) => expect(x).toBeCloseTo((expected[key][i] as number[])[j] as number, 12)),
      );
    }
  });
});

describe("committed aggregates", () => {
  const data = readAggregates();
  const jp = data.countries.JP;
  const us = data.countries.US;
  const byId = <T extends { id: string }>(xs: T[], id: string) => {
    const found = xs.find((x) => x.id === id);
    if (!found) throw new Error(`no ${id}`);
    return found;
  };

  // OECD (2024), Do Adults Have the Skills They Need to Thrive in a Changing World?
  // doi:10.1787/b263dc5d-en: mean scores of adults aged 16–65.
  const published = {
    JP: { literacy: 289, numeracy: 291, adaptiveProblemSolving: 276 },
    US: { literacy: 258, numeracy: 249, adaptiveProblemSolving: 247 },
  } as const;

  it("reproduces the published means within 1 point", () => {
    for (const [country, means] of Object.entries(published)) {
      for (const [domain, mean] of Object.entries(means)) {
        const m = byId(data.countries[country as "JP" | "US"].domains, domain).overall.mean;
        expect(Math.abs(m - mean), `${country} ${domain}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("keeps the pinned SDs", () => {
    const pinned = {
      JP: {
        literacy: [52.1195, 47.1622, 50.6852, 50.3931, 51.1599, 51.885],
        numeracy: [52.6924, 49.1677, 52.4662, 51.4088, 52.8411, 53.2112],
        adaptiveProblemSolving: [42.3768, 38.7471, 41.1946, 40.0918, 40.8689, 41.8021],
      },
      US: {
        literacy: [64.6577, 56.5838, 65.7644, 70.6314, 65.6277, 61.788],
        numeracy: [69.799, 61.6439, 70.9552, 77.0294, 69.581, 67.0923],
        adaptiveProblemSolving: [55.068, 47.6949, 55.8481, 60.2552, 55.1326, 52.1583],
      },
    } as const;
    for (const [country, domains] of Object.entries(pinned)) {
      for (const [domain, sds] of Object.entries(domains)) {
        const d = byId(data.countries[country as "JP" | "US"].domains, domain);
        expect([d.overall.sd, ...d.ageGroups.map((g) => g.sd)], `${country} ${domain}`).toEqual(sds);
      }
    }
  });

  it("records 80 and 44 replicates with Fay's factor 0.3", () => {
    expect(jp.design).toEqual({ method: "FAY", replicates: 80, fayFactor: 0.3 });
    expect(us.design).toEqual({ method: "FAY", replicates: 44, fayFactor: 0.3 });
  });

  it("has exactly the overall group plus five 16–65 bands", () => {
    expect(data.population).toMatchObject({ ageMin: 16, ageMax: 65 });
    expect(data.ageGroups.map((b) => [b.id, b.ageMin, b.ageMax])).toEqual([
      ["16-24", 16, 24],
      ["25-34", 25, 34],
      ["35-44", 35, 44],
      ["45-54", 45, 54],
      ["55-65", 55, 65],
    ]);
    for (const country of [jp, us]) {
      expect(country.domains.map((d) => d.id)).toEqual(DOMAINS.map((d) => d.id));
      for (const d of country.domains) {
        expect(Object.keys(d.overall).sort()).toEqual(["mean", "n", "sd", "weightSum"]);
        expect(d.ageGroups.map((g) => g.id)).toEqual(AGE_BANDS.map((b) => b.id));
        expect(d.ageGroups.reduce((s, g) => s + g.n, 0)).toBe(d.overall.n);
        expect(d.overall.n).toBe(country.respondents);
      }
    }
  });

  it("has consistent bridge statistics", () => {
    const p = vectorLabels().length;
    expect(data.statistics).toEqual(vectorLabels());
    expect(data.domains.map((d) => d.id)).toEqual(DOMAINS.map((d) => d.id));
    const vectors = data.domains.map((d) => d.vector);
    for (const v of vectors) expect(v).toHaveLength(p);
    data.centre.forEach((c, i) => {
      const mean = vectors.reduce((s, v) => s + (v[i] as number), 0) / vectors.length;
      expect(c).toBeCloseTo(mean, 4);
    });
    // The gap of each domain from the moments: g = (m_JP − m_US)/s_US.
    for (const d of data.domains) {
      const j = byId(jp.domains, d.id).overall;
      const u = byId(us.domains, d.id).overall;
      expect(d.vector[0]).toBeCloseTo((j.mean - u.mean) / u.sd, 2);
      expect(d.vector[1]).toBeCloseTo(j.sd / u.sd, 2);
    }
    for (const m of [data.domainCovariance, data.samplingCovariance]) {
      expect(m).toHaveLength(p);
      m.forEach((row, i) => {
        expect(row).toHaveLength(p);
        expect(row[i]).toBeGreaterThan(0);
        row.forEach((x, j) => expect(x).toBe((m[j] as number[])[i]));
      });
    }
  });

  it("contains no row-level values", () => {
    const text = readFileSync(new URL("piaac-aggregates.json", DATASET_DIR), "utf8");
    expect(text).not.toMatch(/SEQID|SPFWT|PVLIT|PVNUM|PVAPS/);
    expect(text.length).toBeLessThan(40_000);
  });
});

describe("notice", () => {
  const notice = readFileSync(new URL("NOTICE.md", DATASET_DIR), "utf8");

  it("records the confirmed terms: URL, retrieval date and licence", () => {
    expect(notice).not.toContain("TODO(verify)");
    expect(notice).toMatch(/利用条件: https:\/\/www\.oecd\.org\/\S+/);
    expect(notice).toMatch(/利用条件の確認日: \d{4}-\d{2}-\d{2}/);
    expect(notice).toMatch(/ライセンス: \S+/);
  });

  it("names the source files, their date and the replicate counts", () => {
    for (const file of ["prgjpnp2.csv", "prgusap2.csv"]) {
      expect(notice).toContain(`https://webfs.oecd.org/piaac/cy2-puf-data/CSV/${file}`);
    }
    expect(notice).toContain("2024-12-12");
    expect(notice).toContain("2026-11-30");
    expect(notice).toMatch(/日本[^\n]*80/);
    expect(notice).toMatch(/米国[^\n]*44/);
  });

  it("has the fenced attribution block", () => {
    const block = attributionNotice();
    expect(block).toMatch(/OECD/);
    expect(block).not.toContain("TODO");
  });
});
