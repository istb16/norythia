import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readRecord } from "./design.ts";
import { PREREG_COMMIT, gitProblems, hashProblems, notesHash } from "./lock.ts";
import { FROZEN_FILES, frozenFilesHash } from "./prereg.ts";

/** The merge commit of the change before the pre-registration (#56), where the frozen files did not exist. */
const BEFORE_PREREG = "49e4f2e136399e893d98be885bfa3ef3c8695588";

const readRoot = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const record = readRecord() as { prereg: { commit: string; hash: string } };

describe("pre-registration lock (#13)", () => {
  it("the frozen files hash to the value in the record and in the research notes", () => {
    expect(record.prereg.commit).toBe(PREREG_COMMIT);
    expect(frozenFilesHash()).toBe(record.prereg.hash);
    expect(notesHash()).toBe(record.prereg.hash);
    expect(hashProblems(record.prereg)).toEqual([]);
  });

  it("fails when one byte of a frozen file changes, even with the notes changed alongside", () => {
    for (const target of FROZEN_FILES) {
      const changed = frozenFilesHash((p) => (p === target ? `${readRoot(p)} ` : readRoot(p)));
      expect(hashProblems(record.prereg, changed), target).not.toEqual([]);
      // Editing the notes to the new hash does not help: the record does not move.
      const notes = readRoot("docs/reference/research-notes.md").replace(record.prereg.hash, changed);
      expect(hashProblems(record.prereg, changed, notesHash(notes)), target).not.toEqual([]);
    }
  });

  it("fails on another commit or on notes without a single hash line", () => {
    expect(hashProblems({ ...record.prereg, commit: BEFORE_PREREG })).not.toEqual([]);
    expect(notesHash("no hash here")).toBeNull();
    const line = `凍結したファイルのハッシュ: \`${record.prereg.hash}\``;
    expect(notesHash(`${line}\n${line}\n`)).toBeNull();
    expect(notesHash(`${line}\n`)).toBe(record.prereg.hash);
  });

  it("git finds no difference from the pre-registration commit, and a difference from a commit without the files", () => {
    expect(gitProblems(PREREG_COMMIT)).toEqual([]);
    expect(gitProblems(BEFORE_PREREG)).toEqual([`the frozen files differ from ${BEFORE_PREREG}`]);
    expect(gitProblems("0000000000000000000000000000000000000000")[0]).toMatch(/^git diff against 0{40} failed/);
  });
});
