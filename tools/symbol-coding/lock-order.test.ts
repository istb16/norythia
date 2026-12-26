import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * The pre-registration lock of the symbol coding generator (#13) is checked
 * before anything is computed or written. Here the committed texts read from
 * git are replaced, so the real `preregProblems` finds a difference and the
 * real `assertPrereg` throws; `checkH1`, the first step of every computation,
 * is watched to show that nothing started.
 */

vi.mock("../symmetry-span/prereg-check.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../symmetry-span/prereg-check.ts")>()),
  gitReader: () => () => "not the pre-registered text\n",
}));
vi.mock("./dataset.ts", async (importOriginal) => {
  const original = await importOriginal<typeof import("./dataset.ts")>();
  return { ...original, checkH1: vi.fn(original.checkH1) };
});

const { checkH1 } = await import("./dataset.ts");
const { preregProblems } = await import("./prereg-check.ts");
const { runGenerate } = await import("./generate.ts");

const dirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "scode-lock-"));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.mocked(checkH1).mockClear();
});

const LOCK = /the pre-registration lock fails; nothing was computed/;

describe("a failing pre-registration lock stops the generator before it computes or writes (#13)", () => {
  it("the replaced git reader makes the real lock fail, and the watched checkH1 is the one the generator calls", () => {
    expect(preregProblems().length).toBeGreaterThan(0);
    // Without the lock, the run reaches checkH1 (and stops there on empty files).
    const errors: string[] = [];
    const dir = tempDir();
    const code = runGenerate({ skipLock: true, read: () => Buffer.from(""), outDir: pathToFileURL(`${dir}/`), recordUrl: pathToFileURL(join(dir, "r.json")), log: () => {}, error: (l) => errors.push(l) });
    expect(code).toBe(1);
    expect(errors[0]).toMatch(/^hard stop H1/);
    expect(checkH1).toHaveBeenCalledTimes(1);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("the normal run, --check and --preview", () => {
    const dir = tempDir();
    const outDir = pathToFileURL(`${dir}/`);
    const recordUrl = pathToFileURL(join(dir, "generation-record.json"));
    const accepted = { rejected: [], accepted: "glyphs", extra: [] };
    for (const check of [false, true]) {
      expect(() => runGenerate({ check, outDir, recordUrl, review: accepted, log: () => {}, error: () => {} })).toThrow(LOCK);
    }
    const sheet = join(tempDir(), "sheet.html");
    expect(() => runGenerate({ preview: sheet, log: () => {}, error: () => {} })).toThrow(LOCK);
    expect(checkH1).not.toHaveBeenCalled();
    expect(readdirSync(dir)).toEqual([]);
    expect(readdirSync(join(sheet, ".."))).toEqual([]);
  });
});
