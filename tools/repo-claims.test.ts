import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SITE_URL } from "../src/config.ts";
import { findTerms, findUnnegatedTerms } from "../src/i18n/claims.ts";
import { en } from "../src/i18n/messages/en.ts";
import { ja } from "../src/i18n/messages/ja.ts";

function readRootFile(name: string): string {
  return readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
}

function readJson(name: string): unknown {
  return JSON.parse(readRootFile(name));
}

/** Every string value in a JSON tree, with its path. */
function stringsOf(value: unknown, path = "$"): [path: string, text: string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => stringsOf(v, `${path}[${i}]`));
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => stringsOf(v, `${path}.${k}`));
  }
  return [];
}

const indexHtml = readRootFile("index.html");

function decodeEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** `<meta>` tags as attribute maps. */
function metaTags(html: string): Record<string, string>[] {
  return [...html.matchAll(/<meta\b([^>]*)>/g)].map((m) => {
    const attrs: Record<string, string> = {};
    for (const a of (m[1] ?? "").matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) {
      const [, name, value] = a;
      if (name && value !== undefined) attrs[name.toLowerCase()] = decodeEntities(value);
    }
    return attrs;
  });
}

function unnegated(name: string, text: string): string[] {
  return findUnnegatedTerms(text).map((hit) => {
    const line = text.slice(0, hit.index).split("\n").length;
    return `${name}:${line} ${hit.match}`;
  });
}

describe("repo claims", () => {
  it("result texts", () => {
    const hits = stringsOf(readJson("public/data/result-texts.v1.json")).flatMap(([path, text]) =>
      findTerms(text).map((hit) => `${path}: ${hit.match}`),
    );
    expect(hits).toEqual([]);
  });

  it("pages and docs", () => {
    const title = /<title>([\s\S]*?)<\/title>/.exec(indexHtml)?.[1];
    expect(title).toBeTruthy();
    const pageTexts: [string, string][] = [["index.html <title>", decodeEntities(title ?? "")]];
    for (const meta of metaTags(indexHtml)) {
      const label = meta.name ?? meta.property;
      if (label && meta.content !== undefined) pageTexts.push([`index.html ${label}`, meta.content]);
    }
    expect(pageTexts.length).toBeGreaterThan(4);

    // External datasets keep their original wording and licenses, so they are not checked.
    const docs = readdirSync(new URL("../docs/", import.meta.url), { recursive: true })
      .map((f) => `docs/${String(f).replace(/\\/g, "/")}`)
      .filter((f) => f.endsWith(".md") && !f.startsWith("docs/reference/datasets/"));
    expect(docs).toContain("docs/design/brand-design.md");
    expect(docs.length).toBeGreaterThan(0);
    const files: [string, string][] = ["README.md", "README.ja.md", ...docs].map((f) => [f, readRootFile(f)]);

    const hits = [...pageTexts, ...files].flatMap(([name, text]) => unnegated(name, text));
    expect(hits).toEqual([]);
  });

  it("site url", () => {
    const metas = metaTags(indexHtml);
    const ogUrl = metas.filter((m) => m.property === "og:url");
    expect(ogUrl).toHaveLength(1);
    expect(ogUrl[0]?.content).toBe(SITE_URL);
    expect(metas.some((m) => m.property === "og:image" || m.name === "og:image")).toBe(false);
    expect(indexHtml).not.toMatch(/og:image/);
  });

  it("practice keys", () => {
    const practice = readJson("public/data/practice.v1.json") as { items: { id: string; explainKey: string }[] };
    expect(practice.items.length).toBeGreaterThan(0);
    for (const item of practice.items) {
      expect(Object.hasOwn(ja, item.explainKey), `ja ${item.explainKey}`).toBe(true);
      expect(Object.hasOwn(en, item.explainKey), `en ${item.explainKey}`).toBe(true);
    }
  });
});
