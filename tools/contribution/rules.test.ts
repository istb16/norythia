import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTRIBUTION_STORE } from "../../src/config.ts";
import { DOCUMENT_FIELDS } from "../../src/core/contribution/document.ts";
import { NUMBER_PATTERN } from "../../src/core/contribution/record.ts";

const read = (name: string) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");

describe("the store of contributed answers (#11)", () => {
  it("its rules hold the app's fields, patterns and lengths, and let nothing be read, listed or changed", () => {
    const rules = read("contribution-store/firestore.rules");
    const listed = [...rules.matchAll(/text\('(\w+)', (\d+), '([^']*)'\)/g)].map(([, field, max, pattern]) => [field, { pattern, max: Number(max) }]);
    expect(Object.fromEntries(listed)).toEqual(DOCUMENT_FIELDS);
    expect(rules).toContain(`hasOnly([${Object.keys(DOCUMENT_FIELDS).map((field) => `'${field}'`).join(", ")}])`);
    expect(rules.split(`number.matches('${NUMBER_PATTERN}')`)).toHaveLength(3);
    expect(rules.match(/^\s*allow [^:]+/gm)?.map((line) => line.trim())).toEqual(["allow delete", "allow create"]);
  });

  // The catalogs change by themselves with the store's setting; these texts do not.
  it("the page description and the READMEs say answers are never sent exactly while there is no store", () => {
    const never: readonly (readonly [string, RegExp])[] = [
      ["index.html", /答えも結果もブラウザの中だけで扱い、外には送りません/],
      ["README.md", /are never sent to a server/],
      ["README.ja.md", /サーバーに送信されることはありません/],
    ];
    for (const [name, pattern] of never) expect(pattern.test(read(name)), name).toBe(CONTRIBUTION_STORE === null);
  });
});
