import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FROZEN_FILES, preregCommit, preregisteredConditions, preregProblems } from "./prereg-check.ts";

/** The merge commit before the pre-registration (#76), where the frozen files did not exist. */
const BEFORE_PREREG = "7832770";

const readRoot = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const NOTES = "docs/reference/research-notes.md";
const SECTION = "## 符号置換課題の基準の推定（#13）";
const sha256 = (text: string) => createHash("sha256").update(text.replace(/\r\n/g, "\n"), "utf8").digest("hex");

/** The pinned hashes of prereg.test.ts, read from its source. */
function pinnedHashes(source: string): Record<string, string> {
  const block = /const PINNED = \{([\s\S]*?)\n\};/.exec(source)?.[1];
  if (block === undefined) throw new Error("no PINNED block in prereg.test.ts");
  return Object.fromEntries([...block.matchAll(/^\s*"([^"]+)":\s*"([0-9a-f]{64})",?$/gm)].map((m) => [m[1] as string, m[2] as string]));
}

describe("symbol coding pre-registration lock (#13)", () => {
  it("records the merge commit of the pre-registration", () => {
    expect(preregCommit()).toBe("89e8933885d23f5bf650f5f95848fe725eb39afe");
  });

  it("holds every file that prereg.test.ts pins, and the subsection", () => {
    const pinned = pinnedHashes(readRoot("tools/symbol-coding/prereg.test.ts"));
    expect(Object.keys(pinned).filter((k) => !k.includes("#"))).toEqual([...FROZEN_FILES]);
    expect(Object.keys(pinned).filter((k) => k.includes("#"))).toEqual([`${NOTES}#事前に決めた条件`]);
  });

  it("passes on this branch: the frozen files and the subsection equal those of the commit", () => {
    expect(preregProblems()).toEqual([]);
  }, 60_000);

  it("fails on an altered frozen file, even by one byte", () => {
    for (const frozen of FROZEN_FILES) {
      const altered = (path: string) => (path === frozen ? `${readRoot(path)} ` : readRoot(path));
      expect(preregProblems(preregCommit(), altered)).toEqual([`${frozen} differs from ${preregCommit()}`]);
    }
    // Eleven frozen files, each compared with git: allow for a busy machine.
  }, 120_000);

  it("fails on a frozen file altered together with its hash in prereg.test.ts", () => {
    // The hash pin of npm test can be edited along with the file; the lock compares with the commit, not with the pin.
    const target = "tools/symbol-coding/rule.ts";
    const edited = readRoot(target).replace("export const MAX_RESIDUAL_SINGLES: number | null = 2;", "export const MAX_RESIDUAL_SINGLES: number | null = 3;");
    expect(edited).not.toBe(readRoot(target));
    const pinTest = "tools/symbol-coding/prereg.test.ts";
    const before = pinnedHashes(readRoot(pinTest))[target] as string;
    expect(before).toBe(sha256(readRoot(target)));
    const repinned = readRoot(pinTest).replace(before, sha256(edited));
    expect(pinnedHashes(repinned)[target]).toBe(sha256(edited));
    const both = (path: string) => (path === target ? edited : path === pinTest ? repinned : readRoot(path));
    expect(preregProblems(preregCommit(), both)).toEqual([`${target} differs from ${preregCommit()}`]);
  }, 60_000);

  it("fails on an altered 事前に決めた条件 subsection of this section, and not on edits elsewhere in the notes", () => {
    const outside = (path: string) => (path === NOTES ? readRoot(path).replace("## 呼称の基準の根拠（#10）", "## 呼称の基準の根拠（#10）\n\n追記。") : readRoot(path));
    expect(preregProblems(preregCommit(), outside)).toEqual([]);
    const text = readRoot(NOTES).replace(/\r\n/g, "\n");
    const start = text.indexOf(`${SECTION}\n`);
    const needle = "`MAX_RESIDUAL_SINGLES` = 2";
    const inside = (path: string) => {
      if (path !== NOTES) return readRoot(path);
      const at = text.indexOf(needle, start);
      return `${text.slice(0, at)}\`MAX_RESIDUAL_SINGLES\` = 3${text.slice(at + needle.length)}`;
    };
    expect(preregProblems(preregCommit(), inside)).toEqual([`${NOTES}#事前に決めた条件 differs from ${preregCommit()}`]);
    // The mental rotation subsection of the same name, earlier in the notes, is not this lock's.
    const earlier = text.lastIndexOf("`MAX_MATCHABLE_SHARE` = 1", start);
    expect(earlier).toBeGreaterThan(0);
    const otherEdit = `${text.slice(0, earlier)}\`MAX_MATCHABLE_SHARE\` = 2${text.slice(earlier + "`MAX_MATCHABLE_SHARE` = 1".length)}`;
    expect(preregProblems(preregCommit(), (path) => (path === NOTES ? otherEdit : readRoot(path)))).toEqual([]);
    expect(preregisteredConditions(text).startsWith("### 事前に決めた条件\n")).toBe(true);
    expect(preregisteredConditions(text)).toContain("`MODEL.SD_REF` = v1-within-band-robust-sd");
  }, 120_000);

  it("fails when the 事前に決めた条件 heading appears twice in the section, even at another level", () => {
    const text = readRoot(NOTES).replace(/\r\n/g, "\n");
    const subsection = preregisteredConditions(text);
    const start = text.indexOf(`${SECTION}\n`);
    const at = text.indexOf("### 方法\n", start);
    expect(at).toBeGreaterThan(start);
    const insert = (s: string) => `${text.slice(0, at)}${s}${text.slice(at)}`;
    const doubled = insert(`${subsection}\n`);
    expect(() => preregisteredConditions(doubled)).toThrow(/### 事前に決めた条件 appears 2 times/);
    expect(preregProblems(preregCommit(), (path) => (path === NOTES ? doubled : readRoot(path)))).toEqual([
      expect.stringMatching(/#事前に決めた条件: the heading ### 事前に決めた条件 appears 2 times/),
    ]);
    expect(() => preregisteredConditions(insert("#### 事前に決めた条件\n\n"))).toThrow(/appears 2 times/);
  }, 60_000);

  it("fails when the symbol coding section heading appears twice in the notes", () => {
    const text = readRoot(NOTES).replace(/\r\n/g, "\n");
    const copy = `${SECTION}\n\n${preregisteredConditions(text)}\n`;
    const next = "## 呼称の基準の根拠（#10）\n";
    expect(text).toContain(next);
    expect(() => preregisteredConditions(text.replace(next, `${copy}\n${next}`))).toThrow(/appears 2 times/);
  });

  describe("the command CI runs: node tools/symbol-coding/prereg-check.ts", () => {
    const script = fileURLToPath(new URL("./prereg-check.ts", import.meta.url));
    const run = (env: NodeJS.ProcessEnv = {}) => spawnSync(process.execPath, [script], { encoding: "utf8", timeout: 60_000, env: { ...process.env, ...env } });

    it("checks and exits with 0 on this branch", () => {
      const out = run();
      expect(out.stderr).toBe("");
      expect(out.status).toBe(0);
      expect(out.stdout).toBe(`the frozen files and the 事前に決めた条件 subsection equal those of ${preregCommit()}\n`);
    }, 60_000);

    it("exits with 1 and names each problem when the commit cannot be read", () => {
      // git finds no repository, so every comparison with the commit fails.
      const out = run({ GIT_DIR: join(tmpdir(), "scode-no-such-git-dir") });
      expect(out.status).toBe(1);
      expect(out.stdout).toBe("");
      const lines = out.stderr.trim().split(/\r?\n/);
      expect(lines.at(-1)).toBe("the pre-registration lock fails");
      expect(lines.filter((l) => l.includes(`git show ${preregCommit()}:`))).toHaveLength(FROZEN_FILES.length + 1);
    }, 60_000);
  });

  it("fails against a commit without the frozen files", () => {
    const problems = preregProblems(BEFORE_PREREG);
    expect(problems.length).toBe(FROZEN_FILES.length + 1);
    expect(problems[0]).toMatch(/git show 7832770:tools\/symbol-coding\/rule\.ts failed/);
  }, 60_000);
});
