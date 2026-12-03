import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { parseCsv } from "../validation/reduce.ts";
import {
  ARTICLE_SHA256,
  cellText,
  extract,
  FILES,
  printedNumber,
  sha256,
  toCsv,
  writeExtraction,
} from "./extract.ts";
import { DATASET_DIR } from "./dataset.ts";

const committed = (name: string) => readFileSync(new URL(name, DATASET_DIR), "utf8");
const rows = (name: string) => parseCsv(committed(name)).slice(1);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const minus = (s: string) => s.replace(/^-/, "−");
const td = (text: string, attrs = "") => `<td${attrs} align="center">${esc(text)}</td>`;
const th = (text: string) => `<th align="center">${text}</th>`;
const tr = (cells: string[]) => `<tr>${cells.join("")}</tr>`;

function wrap(n: number, head: string[], body: string[]): string {
  const id = `jintelligence-06-00020-t${String(n).padStart(3, "0")}`;
  return `<table-wrap id="${id}" position="float"><label>Table ${n}</label><caption><p>x</p></caption><table><thead>${head.join("")}</thead><tbody>${body.join("")}</tbody></table></table-wrap>`;
}

/**
 * An article in the PMC markup of the five tables, rebuilt from the committed
 * CSV files: the reverse of every step `extract` takes.
 */
function articleFromCommitted(): string {
  const t2 = wrap(
    2,
    [tr(["Item Model", "Sample Item", "Task Objective", "Item Logic"].map(th))],
    rows(FILES.itemModels).flatMap(([m, sample, objective, logic, example]) => [
      tr([td(m ?? "", ' rowspan="2"'), td(sample ?? "", ' rowspan="2"'), td(objective ?? "", ' rowspan="2"'), td(logic ?? "")]),
      `<tr><td><italic>${esc(example ?? "")}</italic></td></tr>`,
    ]),
  );
  const sample = rows(FILES.sample);
  const a = sample.filter((r) => r[0] === "A");
  const b = sample.filter((r) => r[0] === "B");
  const t3body: string[] = [];
  a.forEach((r, k) => {
    if (k === 0 || a[k - 1]?.[2] !== r[2]) t3body.push(tr([td(r[2] ?? "", ' colspan="3"')]));
    const other = b[k] ?? [];
    t3body.push(tr([td(r[3] ?? ""), td(`${r[4]} (${r[5]}%)`), td(`${other[4]} (${other[5]}%)`)]));
  });
  const t3 = wrap(
    3,
    [tr([th("\n"), th(`Form A (<italic>n</italic> = ${a[0]?.[1]})`), th(`Form B (<italic>n</italic> = ${b[0]?.[1]})`)])],
    t3body,
  );
  const t4 = wrap(
    4,
    [
      tr(
        [
          "Item Model",
          "Apprehension of Succession",
          "Parallel Sequences",
          "Cluster Formation",
          "Non-Progressive Coefficient Patterns",
          "Progressive Coefficient Patterns",
        ].map(th),
      ),
    ],
    rows(FILES.qMatrix).map((r) => tr(r.map((c) => td(c)))),
  );
  const w = rows(FILES.weights);
  const fixed = (model: string) => w.filter((r) => r[0] === model && r[1] === "fixed");
  const random = (model: string, p: string) => w.find((r) => r[0] === model && r[2] === p) ?? [];
  const star = (r: string[]) => (r[5] ? `${minus(r[3] ?? "")} ${r[5]}` : minus(r[3] ?? ""));
  const printedName: Record<string, string> = { constant: "Constant" };
  const t6body = fixed("lltm").map((r, k) => {
    const e = fixed("lltm_e")[k] ?? [];
    const cells = [td(printedName[r[2] ?? ""] ?? r[2] ?? ""), td(star(r)), td(r[4] ?? ""), td(star(e)), td(e[4] ?? "")];
    return tr(k === 0 ? [td("Fixed effects", ' rowspan="6"'), ...cells] : cells);
  });
  t6body.push(tr([td("\n"), td("\n"), td("LLTM", ' colspan="2"'), `<td colspan="2">LLTM + <italic>ε</italic></td>`]));
  t6body.push(tr([td(""), td(""), td("Variance"), td("Std. Dev"), td("Variance"), td("Std. Dev")]));
  const p = random("lltm", "person");
  const pe = random("lltm_e", "person");
  const ie = random("lltm_e", "item");
  t6body.push(
    tr([
      td("Random effects", ' rowspan="2"'),
      `<td><italic>θ</italic>j (persons)</td>`,
      td(p[6] ?? ""),
      td(p[7] ?? ""),
      td(pe[6] ?? ""),
      td(pe[7] ?? ""),
    ]),
  );
  t6body.push(tr([`<td><italic>ɛ</italic>i (item)</td>`, td("-"), td("-"), td(ie[6] ?? ""), td(ie[7] ?? "")]));
  const t6 = wrap(
    6,
    [
      tr([th("Effects"), th("Parameter"), th("LLTM"), th("LLTM + <italic>ε</italic>")]),
      tr([th("Estimate"), th("SE"), th("Estimate"), th("SE")]),
    ],
    t6body,
  );
  const t8 = wrap(
    8,
    [
      tr(
        [
          "Item",
          "Item Model",
          "Rasch Estimate",
          "Std. Error",
          "LLTM",
          "Bootstrap SE",
          "LLTM + <italic>ε</italic>",
          "Bootstrap SE",
        ].map(th),
      ),
    ],
    rows(FILES.difficulties).map((r) => tr(r.map((c) => td(minus(c))))),
  );
  return `<article><body>${t2}<p>text</p>${t3}${t4}${t6}${t8}</body></article>`;
}

describe("extract", () => {
  it("reproduces the committed files byte for byte from the article markup", () => {
    const xml = Buffer.from(articleFromCommitted());
    const out = extract(xml, sha256(xml));
    expect([...out.keys()]).toEqual(Object.values(FILES));
    for (const [name, text] of out) expect(text, name).toBe(committed(name));
  });

  it("refuses an article whose SHA-256 differs from the pinned hash", () => {
    const xml = Buffer.from(articleFromCommitted());
    expect(() => extract(xml)).toThrow(/SHA-256 differs/);
    expect(ARTICLE_SHA256).toBe("4896fe7a9145c6a0f32d8c78613f1c3d26d073ac77fdc2fc3c184b1770a7e103");
  });

  it("refuses a table with a changed shape", () => {
    const cases: [string, (s: string) => string, RegExp][] = [
      ["a dropped Table 4 row", (s) => s.replace(/<tr><td align="center">13<\/td>.*?<\/tr>(?=<\/tbody>)/, ""), /Table 4/],
      ["a Table 8 value that is not a number", (s) => s.replace(">−2.62<", ">−2.6x<"), /Table 8 row 1/],
      ["a renamed Table 6 column", (s) => s.replace("<th align=\"center\">Parameter</th>", "<th>Param</th>"), /Table 6 head/],
      ["a missing table", (s) => s.replace('id="jintelligence-06-00020-t003"', 'id="other"'), /Table 3: expected one/],
      ["a Table 2 rowspan of 1", (s) => s.replace(' rowspan="2"', ""), /Table 2 item model 1: unexpected rowspan/],
      [
        "an extra cell on a Table 2 example row",
        (s) => s.replace("</italic></td></tr>", "</italic></td><td>x</td></tr>"),
        /Table 2 item model 1: unexpected cell count/,
      ],
      ["a Table 3 percentage without its sign", (s) => s.replace("(31.3%)", "(31.3)"), /Table 3 Gender Male/],
      [
        "a dropped Table 3 category",
        (s) => s.replace(/<tr><td align="center">Prefer not to say<\/td>.*?<\/tr>/, ""),
        /Table 3: expected 24 counts, got 22/,
      ],
      ["a Table 6 estimate with four stars", (s) => s.replace("4.77 ***", "4.77 ****"), /Table 6 Constant LLTM/],
      ["a renamed Table 6 item row", (s) => s.replace("</italic>i (item)", "</italic>j (item)"), /Table 6 item/],
      [
        "a dropped Table 8 row",
        (s) => s.replace(/<tr><td align="center">49<\/td>.*?<\/tr>(?=<\/tbody>)/, ""),
        /Table 8: expected 49 body rows, got 48/,
      ],
    ];
    for (const [label, edit, error] of cases) {
      const xml = Buffer.from(edit(articleFromCommitted()));
      expect(() => extract(xml, sha256(xml)), label).toThrow(error);
    }
  });

  describe("writeExtraction", () => {
    let dir = "";
    afterEach(() => {
      if (dir) rmSync(dir, { recursive: true, force: true });
      dir = "";
    });

    it("writes nothing when a table has a changed shape, even with a valid hash", () => {
      dir = mkdtempSync(join(tmpdir(), "series-extract-"));
      const out = join(dir, "out");
      const broken = Buffer.from(articleFromCommitted().replace(">−2.62<", ">−2.6x<"));
      const xmlPath = join(dir, "article.xml");
      writeFileSync(xmlPath, broken);
      expect(() => writeExtraction(xmlPath, out, sha256(broken))).toThrow(/Table 8 row 1/);
      expect(existsSync(out) ? readdirSync(out) : []).toEqual([]);
    });

    it("writes all five files and leaves no temporary file behind", () => {
      dir = mkdtempSync(join(tmpdir(), "series-extract-"));
      const out = join(dir, "out");
      const xml = Buffer.from(articleFromCommitted());
      const xmlPath = join(dir, "article.xml");
      writeFileSync(xmlPath, xml);
      writeExtraction(xmlPath, out, sha256(xml));
      expect(readdirSync(out).sort()).toEqual(Object.values(FILES).sort());
      for (const name of Object.values(FILES)) expect(readFileSync(join(out, name), "utf8"), name).toBe(committed(name));
    });

    it("writes nothing when the hash differs", () => {
      dir = mkdtempSync(join(tmpdir(), "series-extract-"));
      const out = join(dir, "out");
      // Any file other than the article: here a committed CSV.
      expect(() => writeExtraction(fileURLToPath(new URL(FILES.sample, DATASET_DIR)), out)).toThrow(/SHA-256/);
      expect(existsSync(out) ? readdirSync(out) : []).toEqual([]);
    });
  });

  it("decodes entities and numbers as the article prints them", () => {
    expect(cellText("<italic>a</italic>  &lt;b&gt;\n &amp; c &#x3B5;")).toBe("a <b> & c ε");
    expect(() => cellText("a&nbsp;b")).toThrow("unknown entity &nbsp;");
    expect(printedNumber("x", "−3.80")).toBe("-3.80");
    expect(() => printedNumber("x", "3.80 *")).toThrow();
    expect(toCsv(["a", "b"], [["1, 2", 'say "x"']])).toBe('a,b\n"1, 2","say ""x"""\n');
  });

  // The article is not committed. With SERIES_ARTICLE_XML pointing at the PMC
  // XML (ds-008/NOTICE.md), the committed files must be its exact extraction.
  const article = process.env.SERIES_ARTICLE_XML;
  it.skipIf(!article)("the committed files are the extraction of the article itself", () => {
    const out = extract(readFileSync(article ?? ""));
    for (const [name, text] of out) expect(text, name).toBe(committed(name));
  });
});
