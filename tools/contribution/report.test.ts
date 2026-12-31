import { describe, expect, it } from "vitest";
import { matrixAnswers } from "../../src/core/contribution/answers.ts";
import { DOCUMENT_FIELDS, invalidFields, type ContributionDocument } from "../../src/core/contribution/document.ts";
import { probability } from "../../src/core/irt/model.ts";
import { applyCatResponse, createCatWalk, selectCatItem } from "../../src/core/irt/cat.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import { answerIndex } from "../../src/core/vocabulary/schemas.ts";
import { analyse, loadBank } from "./analyse.ts";
import { fetchReceived, type Received } from "./fetch.ts";
import { reportText } from "./text.ts";

const bank = loadBank();
const TODAY = "2027-01-15";
const NOW = Date.parse(TODAY);
const STORE = { projectId: "p", token: "t", host: "https://store.test" };
const EASY = "t101-md";
const HARD = "t102-pd";
const TRUE_B: Readonly<Record<string, number>> = { [EASY]: -1, [HARD]: 1 };
const items = new Map(bank.matrix.items.items.map((item) => [item.id, item]));
const model = bank.matrix.model;

/** The document of a made-up person who answers the short form by the 3PL model. */
function person(seed: number): ContributionDocument {
  const rng = rngFor(seed, "test:person");
  const theta = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const answer = (itemId: string, key: number, p: number) => ({ itemId, optionIndex: rng() < p ? key : (key + 1 + Math.floor(rng() * 3)) % 4, rtMs: 9000 });
  const walk = createCatWalk(bank.cat);
  const given = Array.from({ length: model.cat.shortItems }, () => {
    const index = selectCatItem(walk, seed, model.cat.topK);
    const item = items.get(bank.cat.ids[index] ?? "");
    if (!item) throw new Error("no item");
    const response = answer(item.id, item.answerIndex, probability(theta, item.a, item.b, item.c));
    applyCatResponse(walk, index, response.optionIndex === item.answerIndex);
    return response;
  });
  const { version, answers, a, c } = bank.candidates;
  const extra = Object.entries(TRUE_B).map(([id, b]) => answer(id, answers.get(id) ?? -1, probability(theta, a, b, c)));
  const words = bank.vocabulary.items.items.map((word) => `${answerIndex(word)}@2000`).join(",");
  return {
    format: "1",
    month: "2026-12",
    language: "en",
    device: "phone",
    age: "30-39",
    sex: "na",
    education: "na",
    matrix: `short|${bank.matrix.items.dataVersion}|${seed}|${matrixAnswers(given)}`,
    extra: `${version}|${matrixAnswers(extra)}`,
    symmetry_span: "",
    mental_rotation: "",
    symbol_coding: "",
    vocabulary: `standard|${bank.vocabulary.items.dataVersion}|1|0:0:${words}`,
  };
}

const received = (document: ContributionDocument, day = "2026-12-27"): Received => ({ receivedAt: `${day}T00:00:00Z`, document });

describe("the report of the contributed answers (#11)", () => {
  it("recovers the difficulties of new items and of the items in use from adaptive sittings", () => {
    const people = Array.from({ length: 250 }, (_, i) => received(person(i + 1)));
    const report = analyse(people, bank, NOW);
    expect(report.used).toBe(250);
    for (const item of report.candidates) {
      expect(item.n).toBe(250);
      expect(Math.abs(item.b - (TRUE_B[item.id] ?? NaN)), item.id).toBeLessThan(0.4);
      expect(item.hi - item.lo).toBeLessThan(1);
    }
    const inside = report.matrix.filter((item) => item.used !== null && item.used >= item.lo && item.used <= item.hi);
    expect(inside.length / report.matrix.length).toBeGreaterThan(0.88);
  }, 30_000);

  it("works with one person, and with none", () => {
    const one = analyse([received(person(1))], bank, NOW);
    expect(one).toMatchObject({ received: 1, used: 1, overdue: 0, groups: { age: { "30-39": 1 } }, tasks: { matrix: { short: 1 }, symmetry_span: {} } });
    expect(one.vocabulary).toHaveLength(bank.vocabulary.items.items.length);
    expect(one.vocabulary.every((word) => word.correct === 1)).toBe(true);
    expect(reportText(one, TODAY)).toContain("受け取った回答は 1 人分で、集計に使ったのは 1 人分です");
    expect(reportText(analyse([], bank, NOW), TODAY)).toContain("まだ回答がありません");
  });

  it("leaves out, with the reason, what cannot be used", () => {
    const good = person(3);
    const [form, version, seed, answers = ""] = good.matrix.split("|");
    const matrix = (v: string | undefined, text: string) => ({ ...good, matrix: [form, v, seed, text].join("|") });
    const bad = [
      received(good, "2026-12-30"),
      received({ ...good, age: "42" }),
      received({ format: "1" } as ContributionDocument),
      received(matrix("2020.01.01-1", answers)),
      received(matrix(version, answers.split(";").reverse().join(";"))),
      received(matrix(version, answers.split(";").slice(1).join(";"))),
      received(matrix(version, answers.replaceAll(":9000", ":500"))),
    ];
    expect(analyse([received(good), ...bad], bank, NOW, ["2026-12-30"])).toMatchObject({
      received: 8,
      used: 1,
      leftOut: { skippedDay: 1, malformed: 2, otherVersion: 1, wrongOrder: 2, pattern: 1 },
    });
  });

  it("tells when answers reach the end of the time they may be kept", () => {
    const people = [received(person(1), "2024-12-31"), received(person(2), "2025-01-15"), received(person(3), "2025-01-16")];
    const report = analyse(people, bank, NOW);
    expect(report.overdue).toBe(2);
    expect(reportText(report, TODAY)).toContain("過ぎた回答が 2 人分あります");
  });

  it("reads every page with the token and drops the deletion numbers", async () => {
    const document = person(1);
    expect(invalidFields(document)).toEqual([]);
    expect(Object.keys(document).sort()).toEqual(Object.keys(DOCUMENT_FIELDS).sort());
    const stored = {
      name: "projects/p/databases/(default)/documents/contributions/SECRETNUMBER",
      createTime: "2026-12-27T00:00:00Z",
      fields: Object.fromEntries(Object.entries(document).map(([key, value]) => [key, { stringValue: value }])),
    };
    const calls: { url: string; token: string | null }[] = [];
    const pages = [{ documents: [stored], nextPageToken: "a b" }, { documents: [stored] }];
    const fake: typeof fetch = (url, init) => {
      calls.push({ url: url as string, token: new Headers(init?.headers).get("Authorization") });
      return Promise.resolve(Response.json(pages[calls.length - 1]));
    };
    const result = await fetchReceived(fake, STORE);
    expect(result).toEqual([received(document), received(document)]);
    expect(calls.map((c) => c.token)).toEqual(["Bearer t", "Bearer t"]);
    expect(calls[1]?.url).toContain("pageToken=a+b");
    expect(JSON.stringify(result)).not.toContain("SECRETNUMBER");
    await expect(fetchReceived(() => Promise.resolve(new Response("", { status: 403 })), STORE)).rejects.toThrow("403");
  });
});
