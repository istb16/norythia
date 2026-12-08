import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FROZEN_FILES, preregCommit, preregisteredConditions, preregProblems } from "./prereg-check.ts";

/** The merge commit before the pre-registration (#68), where the frozen files did not exist. */
const BEFORE_PREREG = "1662bbe";

const readRoot = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const NOTES = "docs/reference/research-notes.md";
const SECTION = "## 心的回転課題のパラメータ推定（#13）";

describe("mental rotation pre-registration lock (#13)", () => {
  it("records the merge commit of the pre-registration", () => {
    expect(preregCommit()).toBe("f19344f6414e709167adbf0106aff967bb573dee");
  });

  it("holds its own list: rule.ts, acceptance.ts and the five frozen ds-010 files", () => {
    expect(FROZEN_FILES).toEqual([
      "tools/mental-rotation/rule.ts",
      "src/core/mental-rotation/acceptance.ts",
      "docs/reference/datasets/ds-010/mr-scores.csv",
      "docs/reference/datasets/ds-010/figure-cells.json",
      "docs/reference/datasets/ds-010/design-summary.json",
      "docs/reference/datasets/ds-010/sample-totals.json",
      "docs/reference/datasets/ds-010/gate-record.json",
    ]);
  });

  it("passes on this branch: the frozen files and the subsection equal those of the commit", () => {
    expect(preregProblems()).toEqual([]);
  });

  it("fails on an altered frozen file, even by one byte", () => {
    for (const frozen of FROZEN_FILES) {
      const altered = (path: string) => (path === frozen ? `${readRoot(path)} ` : readRoot(path));
      expect(preregProblems(preregCommit(), altered)).toEqual([`${frozen} differs from ${preregCommit()}`]);
    }
    // Seven frozen files, each compared with git: allow for a busy machine.
  }, 60_000);

  it("fails on an altered 事前に決めた条件 subsection of this section, and not on edits elsewhere in the notes", () => {
    const outside = (path: string) => (path === NOTES ? readRoot(path).replace("## 呼称の基準の根拠（#10）", "## 呼称の基準の根拠（#10）\n\n追記。") : readRoot(path));
    expect(preregProblems(preregCommit(), outside)).toEqual([]);
    const text = readRoot(NOTES).replace(/\r\n/g, "\n");
    const start = text.indexOf(`${SECTION}\n`);
    const inside = (path: string) => {
      if (path !== NOTES) return readRoot(path);
      const at = text.indexOf("`MIN_CELL` = 10", start);
      return `${text.slice(0, at)}\`MIN_CELL\` = 5${text.slice(at + "`MIN_CELL` = 10".length)}`;
    };
    expect(preregProblems(preregCommit(), inside)).toEqual([`${NOTES}#事前に決めた条件 differs from ${preregCommit()}`]);
    // The symmetry span's subsection of the same name, earlier in the notes, is not this lock's.
    const earlier = text.lastIndexOf("`MODEL.EM_TOL` = 1e-8", start);
    expect(earlier).toBeGreaterThan(0);
    const spanEdit = `${text.slice(0, earlier)}\`MODEL.EM_TOL\` = 1e-6${text.slice(earlier + "`MODEL.EM_TOL` = 1e-8".length)}`;
    expect(preregProblems(preregCommit(), (path) => (path === NOTES ? spanEdit : readRoot(path)))).toEqual([]);
    expect(preregisteredConditions(text).startsWith("### 事前に決めた条件\n")).toBe(true);
    expect(preregisteredConditions(text)).toContain("`MAX_MATCHABLE_SHARE` = 1");
  }, 60_000);

  it("fails when the 事前に決めた条件 heading appears twice in the section, even at another level", () => {
    const text = readRoot(NOTES).replace(/\r\n/g, "\n");
    const subsection = preregisteredConditions(text);
    const start = text.indexOf(`${SECTION}\n`);
    const marker = "### 方法\n";
    const at = text.indexOf(marker, start);
    expect(at).toBeGreaterThan(start);
    const insert = (s: string) => `${text.slice(0, at)}${s}${text.slice(at)}`;
    const doubled = insert(`${subsection}\n`);
    expect(() => preregisteredConditions(doubled)).toThrow(/### 事前に決めた条件 appears 2 times/);
    expect(preregProblems(preregCommit(), (path) => (path === NOTES ? doubled : readRoot(path)))).toEqual([
      expect.stringMatching(/#事前に決めた条件: the heading ### 事前に決めた条件 appears 2 times/),
    ]);
    expect(() => preregisteredConditions(insert("#### 事前に決めた条件\n\n"))).toThrow(/appears 2 times/);
  });

  it("fails when the mental rotation section heading appears twice in the notes", () => {
    const text = readRoot(NOTES).replace(/\r\n/g, "\n");
    const copy = `${SECTION}\n\n${preregisteredConditions(text)}\n`;
    const next = "## 呼称の基準の根拠（#10）\n";
    expect(text).toContain(next);
    expect(() => preregisteredConditions(text.replace(next, `${copy}\n${next}`))).toThrow(/appears 2 times/);
  });

  it("CODEOWNERS gives the owner every file that can switch the lock off, itself included", () => {
    const rules = readRoot(".github/CODEOWNERS")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "" && !line.startsWith("#"))
      .map((line) => line.split(/\s+/));
    const owned = (path: string) =>
      rules.some(([pattern, ...owners]) => {
        const p = (pattern as string).replace(/^\//, "");
        const hit = p.endsWith("/") ? path.startsWith(p) : path === p;
        return hit && owners.includes("@istb16");
      });
    const imports = [...readRoot("tools/mental-rotation/prereg-check.ts").matchAll(/from "(\.[^"]+)"/g)].map((m) => posix.join("tools/mental-rotation", m[1] as string));
    expect(imports).toEqual(["tools/markdown-section.ts", "tools/symmetry-span/prereg-check.ts"]);
    const required = [
      ".github/CODEOWNERS",
      ".github/workflows/ci.yml",
      "package.json",
      "vite.config.ts",
      "vitest.slow.config.ts",
      ...imports,
      ...FROZEN_FILES,
      // The loader's check of the status file and experimental(), with its test.
      "src/core/mental-rotation/schemas.ts",
      "src/core/mental-rotation/schemas.test.ts",
      "docs/reference/datasets/ds-010/linkage-gate.json",
      ...readdirSync(new URL("./", import.meta.url)).map((name) => `tools/mental-rotation/${name}`),
    ];
    expect(required.filter((path) => !owned(path))).toEqual([]);
  });

  describe("the command CI runs: node tools/mental-rotation/prereg-check.ts", () => {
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
      const out = run({ GIT_DIR: join(tmpdir(), "mrot-no-such-git-dir") });
      expect(out.status).toBe(1);
      expect(out.stdout).toBe("");
      const lines = out.stderr.trim().split(/\r?\n/);
      expect(lines.at(-1)).toBe("the pre-registration lock fails");
      expect(lines.filter((l) => l.includes(`git show ${preregCommit()}:`))).toHaveLength(FROZEN_FILES.length + 1);
    }, 60_000);
  });

  it("fails against a commit without the frozen files", () => {
    // The default reader of the commit is `git show` at that commit.
    const problems = preregProblems(BEFORE_PREREG);
    expect(problems.length).toBe(FROZEN_FILES.length + 1);
    expect(problems[0]).toMatch(/git show 1662bbe:tools\/mental-rotation\/rule\.ts failed/);
  });
});
