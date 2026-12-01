import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SITE_URL } from "../src/config.ts";
import {
  ALLOWED_PHRASES,
  findShortFormsWithoutNaming,
  findUnqualifiedTerms,
  splitBlocks,
  type TermHit,
} from "../src/i18n/claims.ts";
import { en } from "../src/i18n/messages/en.ts";
import { ja } from "../src/i18n/messages/ja.ts";

function readRootFile(name: string): string {
  return readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
}

function readJson(name: string): unknown {
  return JSON.parse(readRootFile(name));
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

/** The title and every meta `content` of the page, labelled. */
function pageTexts(): [string, string][] {
  const title = /<title>([\s\S]*?)<\/title>/.exec(indexHtml)?.[1];
  const texts: [string, string][] = [["index.html <title>", decodeEntities(title ?? "")]];
  for (const meta of metaTags(indexHtml)) {
    const label = meta.name ?? meta.property;
    if (label && meta.content !== undefined) texts.push([`index.html ${label}`, meta.content]);
  }
  return texts;
}

/** Hits of `find` in every block of a Markdown file, as `name:line match`. */
function blockHits(name: string, text: string, find: (block: string) => TermHit[]): string[] {
  return splitBlocks(text).flatMap((block) =>
    find(block.text).map((hit) => {
      const line = text.slice(0, block.offset + hit.index).split("\n").length;
      return `${name}:${line} ${hit.match}`;
    }),
  );
}

/** Violations of all rules in a Markdown file (general scope, window adjacent). */
function docHits(name: string, text: string): string[] {
  return blockHits(name, text, (block) => findUnqualifiedTerms(block, "general", "adjacent"));
}

/** AGENTS, README en/ja and the docs (external datasets keep their original wording). */
function checkedFiles(): [string, string][] {
  const docs = readdirSync(new URL("../docs/", import.meta.url), { recursive: true })
    .map((f) => `docs/${String(f).replace(/\\/g, "/")}`)
    .filter((f) => f.endsWith(".md") && !f.startsWith("docs/reference/datasets/"));
  expect(docs).toContain("docs/design/brand-design.md");
  expect(docs).toContain("docs/development/guide.md");
  return ["AGENTS.md", "README.md", "README.ja.md", ...docs].map((f) => [f, readRootFile(f)]);
}

describe("repo claims", () => {
  it("fixture", () => {
    const passing = [
      "推定 IQ（参考値・日本の成人基準）は 130（約 95% 区間 115〜140）です。",
      "",
      "Estimated IQ (reference only, US adults) is 130 (about 95% interval 115 to 140).",
      "",
      "- 推定 IQ（参考値）は、基準の名前を添えて示します。",
      "- 区間は θ の単位で 0.15 です。",
      "",
      "推定 IQ（参考値・日本の成人基準）は区間つきで示します。尺度は平均 100、標準偏差 15 です。",
    ].join("\n");
    expect(docHits("fixture.md", passing)).toEqual([]);

    const failing = [
      "ok",
      "",
      "結果は IQ 130 です",
      "",
      "推定 IQ 130 です",
      "",
      "IQ は約 130 です（保証はありません）",
      "",
      "130 があなたの IQ です（保証はありません）",
      "",
      "結果は 130。これがあなたの IQ です（保証はありません）",
      "",
      "- 推定 IQ（参考値）: 130（保証はありません）。基準の名前を添えて示します。",
      "",
      "推定 IQ（参考値・日本の成人基準）は 130 です。",
      "",
      "`120` があなたの IQ です（保証はありません）",
    ].join("\n");
    expect(docHits("fixture.md", failing)).toEqual([
      "fixture.md:3 IQ",
      "fixture.md:5 IQ",
      "fixture.md:7 IQ",
      "fixture.md:9 IQ",
      "fixture.md:11 IQ",
      "fixture.md:13 推定 IQ（参考値）",
      "fixture.md:15 推定 IQ（参考値・日本の成人基準）",
      "fixture.md:17 IQ",
    ]);
  });

  it("page meta states the current position", () => {
    const metas = metaTags(indexHtml);
    const description = metas.find((m) => m.name === "description")?.content;
    const og = metas.find((m) => m.property === "og:description")?.content;
    expect(description).toBeTruthy();
    expect(og).toBe(description);
    const text = description ?? "";
    expect(text).toContain("推定 IQ（参考値・日本の成人基準）");
    expect(text).toContain("推定 IQ（参考値・米国の成人基準）");
    expect(text).toContain("区間");
    for (const pattern of ALLOWED_PHRASES.short) {
      expect(text).not.toMatch(new RegExp(pattern.source));
    }
    expect(text).not.toMatch(/[0-9０-９]/);
    expect(findUnqualifiedTerms(text, "value", "block")).toEqual([]);
  });

  it("general texts state the naming rule", () => {
    const hits = checkedFiles().flatMap(([name, text]) =>
      blockHits(name, text, (block) => findShortFormsWithoutNaming(block)),
    );
    expect(hits).toEqual([]);
  });

  it("pages and docs", () => {
    const page = pageTexts();
    expect(page.length).toBeGreaterThan(4);
    const pageHits = page.flatMap(([name, text]) =>
      findUnqualifiedTerms(text, "value", "block").map((hit) => `${name} ${hit.match}`),
    );
    const fileHits = checkedFiles().flatMap(([name, text]) => docHits(name, text));
    expect([...pageHits, ...fileHits]).toEqual([]);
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
