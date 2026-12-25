import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SITE_URL } from "../src/config.ts";
import { withoutAllowance } from "../src/core/norms/norms.ts";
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

const GATE_LINES = [
  ["matchableShare", "一意に結び付けられる割合"],
  ["maxMatchableShare", "一意に結び付けられる割合の上限"],
  ["minCellSize", "集計のセルの人数の下限"],
  ["smallestCell", "いちばん小さいセルの人数"],
] as const;

/** Body of a `##` section, up to the next `##` heading. */
function noticeSection(notice: string, heading: string): string[] | undefined {
  const all = notice.split("\n");
  const start = all.indexOf(heading);
  if (start < 0) return undefined;
  const after = all.slice(start + 1);
  const end = after.findIndex((l) => /^## /.test(l));
  return after.slice(0, end < 0 ? undefined : end);
}

/** Body of the `###` subsection whose heading contains `label`. */
function noticeSubsection(body: string[], label: string): string[] | undefined {
  const at = body.findIndex((l) => /^###+ /.test(l) && l.includes(label));
  if (at < 0) return undefined;
  const rest = body.slice(at + 1);
  const end = rest.findIndex((l) => /^###+ /.test(l));
  return rest.slice(0, end < 0 ? undefined : end);
}

/**
 * Problems with a dataset's `linkage-gate.json` and the lines its NOTICE quotes
 * (docs/reference/datasets/README.md, 置かない属性があるときの抜き出し).
 */
function linkageGateProblems(notice: string, gate: unknown): string[] {
  const problems: string[] = [];
  if (typeof gate !== "object" || gate === null || Array.isArray(gate)) return ["gate is not an object"];
  const record = gate as Record<string, unknown>;
  const keys: readonly string[] = GATE_LINES.map(([key]) => key);
  for (const key of Object.keys(record)) {
    if (!keys.includes(key)) problems.push(`unknown key ${key}`);
  }
  const share = record.matchableShare;
  const max = record.maxMatchableShare;
  for (const [key, value] of [["matchableShare", share], ["maxMatchableShare", max]] as const) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
      problems.push(`${key} is not a share`);
    }
  }
  if (typeof share === "number" && typeof max === "number" && share > max) problems.push("share over maximum");
  const minCell = record.minCellSize;
  const smallest = record.smallestCell;
  if (minCell === null || smallest === null) {
    if (minCell !== smallest) problems.push("cell sizes must both be null");
  } else if (
    typeof minCell !== "number" ||
    typeof smallest !== "number" ||
    !Number.isInteger(minCell) ||
    !Number.isInteger(smallest) ||
    minCell < 1
  ) {
    problems.push("cell sizes are not positive integers");
  } else if (smallest < minCell) {
    problems.push("smallest cell under minimum");
  }
  const body = noticeSection(notice, "## 個人の情報の確認");
  const result = body && noticeSubsection(body, "確認の結果");
  if (!result) return [...problems, "no 確認の結果"];
  for (const [key, label] of GATE_LINES) {
    if (!(key in record)) {
      problems.push(`missing ${key}`);
      continue;
    }
    const lines = result.filter((l) => l.startsWith(`- ${label}: `));
    const expected = `- ${label}: ${String(record[key])}`;
    if (lines.length !== 1 || lines[0]?.trimEnd() !== expected) problems.push(`NOTICE line for ${key}`);
  }
  return problems;
}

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
    expect(text).toContain("推定IQテスト");
    expect(text).toContain("公開データから推定した参考値");
    expect(text).toContain("標準化した IQ テストではありません");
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
  });

  it("share card: one common PNG of the stated size, with nothing of a result", () => {
    const metas = metaTags(indexHtml);
    const of = (property: string) => metas.find((m) => m.property === property)?.content;
    expect(of("og:image")).toBe(`${SITE_URL}/og-image.png`);
    expect(metas.find((m) => m.name === "twitter:card")?.content).toBe("summary_large_image");
    const png = readFileSync(new URL("../public/og-image.png", import.meta.url));
    expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)].map(String)).toEqual([of("og:image:width"), of("og:image:height")]);
    // Its source's words carry no value.
    const words = [...readRootFile("public/og-image.svg").matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join("\n");
    expect(words).toContain("推定IQテスト");
    expect(words).not.toMatch(/[0-9０-９]/);
    expect(findUnqualifiedTerms(words, "value", "block")).toEqual([]);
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

describe("naming criteria", () => {
  const DOC = "docs/design/iq-readiness.md";
  const FIXED = "「IQ テスト」の呼称は、受け入れ基準を満たすまで使用しない。";
  const doc = readRootFile(DOC);
  const lines = doc.split("\n");

  /** From the line `heading` to the next `##`/`###` heading, or the end. */
  function section(text: string, heading: string): string {
    const all = text.split("\n");
    const start = all.indexOf(heading);
    expect(start, heading).toBeGreaterThanOrEqual(0);
    const rest = all.slice(start + 1);
    const end = rest.findIndex((line) => /^#{2,3} /.test(line));
    return rest.slice(0, end < 0 ? undefined : end).join("\n");
  }

  it("stale wording is gone", () => {
    for (const [name, text] of checkedFiles()) {
      expect(text, name).not.toContain("#17 の基準");
    }
    for (const name of ["AGENTS.md", "docs/design/brand-design.md", "docs/reference/research-notes.md", DOC]) {
      expect(readRootFile(name), name).toContain(FIXED);
    }
  });

  it("fixed-form wording is gone (#44)", () => {
    // Phrases of the fixed form that selection by answers made untrue.
    const phrases = [
      "全員が同じ",
      "everyone answers",
      "same set of items",
      "易しい順",
      "easier to harder",
      "回答の内容で後の問題は変わりません",
      "do not change which items follow",
      "{blockSize}",
      "{shortBlocks}",
    ];
    const lower = (text: string) => text.toLowerCase();
    for (const [name, catalog] of Object.entries({ ja, en })) {
      for (const [key, text] of Object.entries(catalog)) {
        const label = `${name}: ${key}`;
        for (const phrase of phrases) expect(lower(text), label).not.toContain(lower(phrase));
        // The mental rotation task (#13) is given in timed blocks of its own; only its keys may name them.
        if (key.startsWith("mrot.") || key.startsWith("std.start.mrot.")) continue;
        expect(text, label).not.toContain("ブロック");
        expect(text, label).not.toMatch(/block/i);
      }
    }
    for (const name of ["README.md", "README.ja.md"]) {
      const text = readRootFile(name);
      for (const phrase of phrases) expect(lower(text), name).not.toContain(lower(phrase));
      expect(text, name).not.toContain("ブロック");
      expect(text, name).not.toMatch(/block/i);
    }
    // These documents use the bare words for other things (layout footprints, text blocks
    // of the wording check), so only the phrases are checked. CHANGELOG and the research
    // notes record the fixed form as history and are not checked.
    for (const name of ["AGENTS.md", "docs/design/implementation-design.md", DOC]) {
      const text = lower(readRootFile(name));
      for (const phrase of phrases) expect(text, name).not.toContain(lower(phrase));
    }
  });

  it("structure and decision rows", () => {
    expect(lines).toContain("## 段階");
    expect(lines).toContain("## 呼称の解禁: 共通の基準");
    expect(lines.some((l) => l.startsWith("## 道筋 A"))).toBe(true);
    expect(lines.some((l) => l.startsWith("## 道筋 B"))).toBe(true);
    expect(lines.filter((l) => l.startsWith("| 今の状態 |"))).toHaveLength(2);

    const pinned = [
      `NORYTHIA が検査としての呼称を名乗ってよい条件を決める資料です。${FIXED}以下、この呼称を「呼称」と書きます。`,
      "| 区間 | 必須 | 日本の成人の基準の `allowance` が 0 になったあとの `overall.meanSe`（`scale.v1.json`、θ の単位）が 0.16 以下になる。`allowance` が 0 でない間は未達とする。年齢層の `meanSe` はこの目標に含めない |",
      "| 信頼性 | 版ごとに 0.90 以上。判定に使うのは、結果に示す θ の周辺信頼性で、人の回答から求めた値に限る。シミュレーションの値は数えない。内的一貫性と再検査の値も報告する |",
      // Adaptive selection (#44): who receives which items depends on the answers.
      "| 信頼性の条件 | 出荷している出題の規則、採点の手順、制限時間で人が受けた回答から、版ごとに求める。受検者ごとに出題が違うので、固定の形式を前提にした方法ではなく、受検者ごとの誤差から求める。短縮版には、その手順で通常版を受けた回答の最初の 24 問を使ってよい |",
      "- 内的一貫性は参考として報告します。通常版は全員が 64 構造のすべてから 1 問ずつ受けますが、MD と PD のどちらを受けるかは受検者ごとに違い、短縮版は問題の組も違うので、判定はどちらの版も周辺信頼性だけで行います。",
      "| 範囲 | 流動性推理だけで解禁できる。その場合は呼称に必ず領域の名前を入れる。複数領域の合成を基準を満たした値として示すことと、領域の名前を省いた呼称は、複数の領域が同じ基準を満たすまで解禁しない（ノーマルモードの合成の参考値は下の注記） |",
      "| 対象外 | 医療・臨床・診断の道具を名乗ることは、どちらの道筋でも解禁しない |",
    ];
    for (const text of pinned) {
      expect(lines, text).toContain(text);
      expect(docHits("pinned", text)).toEqual([]);
    }
    for (const text of ["18 歳以上", "必須", "条件つき"]) {
      expect(doc).toContain(text);
    }
  });

  type Group = { id: string; ageMin: number; ageMax: number; mean: number; sd: number; meanSe: number; sdRelSe: number; corr: number };
  function japanReference() {
    const scale = readJson("public/data/scale.v1.json") as {
      norms: {
        references: {
          id: string;
          allowance: number;
          overall: Omit<Group, "id" | "ageMin" | "ageMax">;
          ageGroups: Group[];
        }[];
      };
    };
    const jp = scale.norms.references.find((r) => r.id === "jp");
    if (!jp) throw new Error("no jp reference");
    return jp;
  }

  const STATUS_PREFIX = "段階の状態: ";
  const CONDITIONAL_GOALS = ["項目の同等性", "独立した確認"];

  it("stage status", () => {
    const at = lines.findIndex((l) => l.startsWith(STATUS_PREFIX));
    expect(lines.filter((l) => l.startsWith(STATUS_PREFIX))).toHaveLength(1);
    const value = lines[at]?.slice(STATUS_PREFIX.length);
    expect(["未達", "条件つきで達成", "達成"]).toContain(value);

    if (value === "条件つきで達成") {
      const unmetLine = lines[at + 1] ?? "";
      expect(unmetLine.startsWith("満たしていない目標: "), "unmet goals line").toBe(true);
      const unmet = unmetLine
        .slice("満たしていない目標: ".length)
        .split("、")
        .map((g) => g.trim());
      expect(unmet.length).toBeGreaterThan(0);
      for (const goal of unmet) {
        expect(CONDITIONAL_GOALS, goal).toContain(goal);
      }

      const record = section(readRootFile("docs/reference/research-notes.md"), "### 公開データの探索の記録");
      expect(record).not.toContain("まだ記録はありません。");
      const entries = record
        .replace(/^```[\s\S]*?^```$/gm, "")
        .split(/^- 日付: /m)
        .slice(1)
        .map((e) => e.split("\n"));
      const recorded: string[] = [];
      for (const entry of entries) {
        expect(entry[0] ?? "", "date").toMatch(/^\d{4}-\d{2}-\d{2}\s*$/);
        const fields = new Map<string, string>();
        for (const line of entry.slice(1)) {
          const m = /^ {2}- (目標|探した場所|検索の語|見つかった候補): (.*)$/.exec(line);
          if (m) fields.set(m[1] ?? "", (m[2] ?? "").trim());
        }
        for (const label of ["目標", "探した場所", "検索の語", "見つかった候補"]) {
          expect(fields.get(label) ?? "", label).not.toBe("");
        }
        recorded.push(fields.get("目標") ?? "");
      }
      for (const goal of unmet) {
        expect(recorded, goal).toContain(goal);
      }
    }
  });

  it("status agrees with the shipped data, and documented numbers follow it", () => {
    const jp = japanReference();
    const value = lines.find((l) => l.startsWith(STATUS_PREFIX))?.slice(STATUS_PREFIX.length);
    const removed = withoutAllowance(jp.overall, jp.allowance).meanSe;
    // Other required targets can keep the stage unmet, so only a met status is tied to the data.
    if (value !== "未達") {
      expect(jp.allowance, "status says met but allowance is not 0").toBe(0);
      expect(removed, "status says met but meanSe is above 0.16").toBeLessThanOrEqual(0.16);
    }
    expect(doc).toContain(jp.overall.meanSe.toFixed(4));
    expect(doc).toContain(`判断の見込み幅 ${jp.allowance.toFixed(2)} を含みます`);
    expect(doc).toContain(removed.toFixed(4));
    expect(doc).toContain(`約 ${Math.sqrt(0.16 ** 2 - removed ** 2).toFixed(2)}`);

    const notes = readRootFile("docs/reference/research-notes.md");
    for (const g of jp.ageGroups) {
      const row = `| ${g.ageMin}〜${g.ageMax} 歳 | ${g.meanSe.toFixed(4)} | ${withoutAllowance(g, jp.allowance).meanSe.toFixed(4)} |`;
      expect(notes.split("\n"), row).toContain(row);
    }
  });

  it("links", () => {
    const targets = [...doc.matchAll(/\]\((\.\.?\/[^)\s]*)\)/g)].map((m) => m[1] ?? "");
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) {
      expect(target, target).not.toContain("#");
      expect(existsSync(new URL(`../docs/design/${target}`, import.meta.url)), target).toBe(true);
    }
    expect(existsSync(new URL("../public/data/scale.v1.json", import.meta.url))).toBe(true);

    expect(section(readRootFile("docs/design/brand-design.md"), "### 文言チェック")).toContain("](./iq-readiness.md)");
    expect(readRootFile("docs/README.md")).toContain("](./design/iq-readiness.md)");
    expect(readRootFile("docs/design/README.md")).toContain("](./iq-readiness.md)");
    expect(readRootFile("docs/reference/research-notes.md")).toContain("](../design/iq-readiness.md)");
    for (const name of ["AGENTS.md", "README.md", "README.ja.md"]) {
      expect(readRootFile(name), name).toContain("docs/design/iq-readiness.md");
    }
  });

  it("dataset notices", () => {
    const exempt = ["ds-001", "ds-002", "ds-003", "ds-004", "ds-005", "ds-006"];
    const dirs = readdirSync(new URL("../docs/reference/datasets/", import.meta.url), { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^ds-\d+$/.test(d.name))
      .map((d) => d.name);
    for (const name of exempt) {
      expect(dirs).toContain(name);
    }
    for (const name of dirs.filter((d) => !exempt.includes(d))) {
      const notice = readRootFile(`docs/reference/datasets/${name}/NOTICE.md`);
      const body = noticeSection(notice, "## 個人の情報の確認");
      expect(body, `${name} section`).toBeDefined();
      for (const label of ["列の一覧", "確認の結果", "同意または倫理審査の根拠"]) {
        const sub = noticeSubsection(body ?? [], label);
        expect(sub, `${name} heading ${label}`).toBeDefined();
        expect((sub ?? []).join("").trim(), `${name} ${label} text`).not.toBe("");
      }
    }
  });

  it("linkage gate records match their notices", () => {
    const dirs = readdirSync(new URL("../docs/reference/datasets/", import.meta.url), { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^ds-\d+$/.test(d.name))
      .map((d) => d.name);
    for (const name of dirs) {
      const gatePath = `docs/reference/datasets/${name}/linkage-gate.json`;
      if (!existsSync(new URL(`../${gatePath}`, import.meta.url))) continue;
      const notice = readRootFile(`docs/reference/datasets/${name}/NOTICE.md`);
      expect(linkageGateProblems(notice, readJson(gatePath)), name).toEqual([]);
    }
  });

  it("the linkage gate rule and its check agree", () => {
    const readme = readRootFile("docs/reference/datasets/README.md");
    for (const [key, label] of GATE_LINES) {
      expect(readme, key).toContain(`- ${label}: <${key}>`);
      expect(readme, key).toContain(`"${key}"`);
    }
    expect(readme).toContain("`linkage-gate.json`");
  });

  it("the linkage gate check finds mismatches", () => {
    const notice = (lines: string[]) =>
      [
        "# x",
        "",
        "## 個人の情報の確認",
        "",
        "### 確認の結果",
        "",
        ...lines,
        "",
        "## 次の節",
        "- 一意に結び付けられる割合: 0.9",
      ].join("\n");
    const good = [
      "- 一意に結び付けられる割合: 0.25",
      "- 一意に結び付けられる割合の上限: 0.5",
      "- 集計のセルの人数の下限: 10",
      "- いちばん小さいセルの人数: 12",
    ];
    const gate = { matchableShare: 0.25, maxMatchableShare: 0.5, minCellSize: 10, smallestCell: 12 };
    expect(linkageGateProblems(notice(good), gate)).toEqual([]);
    const noCells = { ...gate, minCellSize: null, smallestCell: null };
    const noCellLines = [...good.slice(0, 2), "- 集計のセルの人数の下限: null", "- いちばん小さいセルの人数: null"];
    expect(linkageGateProblems(notice(noCellLines), noCells)).toEqual([]);

    expect(linkageGateProblems(notice(good), { ...gate, matchableShare: 0.3 })).toEqual([
      "NOTICE line for matchableShare",
    ]);
    expect(linkageGateProblems(notice(good.slice(1)), gate)).toEqual(["NOTICE line for matchableShare"]);
    expect(linkageGateProblems(notice([...good, ...good.slice(0, 1)]), gate)).toEqual([
      "NOTICE line for matchableShare",
    ]);
    const over = { ...gate, matchableShare: 0.6 };
    const overLines = ["- 一意に結び付けられる割合: 0.6", ...good.slice(1)];
    expect(linkageGateProblems(notice(overLines), over)).toEqual(["share over maximum"]);
    const small = { ...gate, smallestCell: 9 };
    const smallLines = [...good.slice(0, 3), "- いちばん小さいセルの人数: 9"];
    expect(linkageGateProblems(notice(smallLines), small)).toEqual(["smallest cell under minimum"]);
    expect(linkageGateProblems(notice(good), { ...gate, extra: 1 })).toEqual(["unknown key extra"]);
    expect(linkageGateProblems(notice(good), { ...gate, smallestCell: null })).toContain(
      "cell sizes must both be null",
    );
    expect(linkageGateProblems("# x", gate)).toEqual(["no 確認の結果"]);
  });
});
