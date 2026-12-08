import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * The pre-registration lock of the mental rotation tools (#13) is checked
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
const { runEstimate } = await import("./estimates.ts");
const { runGenerate } = await import("./generate.ts");
const { runCalibration } = await import("./calibration.ts");
const { runHeavy } = await import("./heavy.ts");

const dirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "mrot-lock-"));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  vi.mocked(checkH1).mockClear();
});

const LOCK = /the pre-registration lock fails; nothing was computed/;

describe("a failing pre-registration lock stops every command before it computes or writes (#13)", () => {
  it("the replaced git reader makes the real lock fail, and the watched checkH1 is the one the commands call", async () => {
    expect(preregProblems().length).toBeGreaterThan(0);
    // Without the lock, the estimate reaches checkH1 (and stops there on an empty extract).
    const errors: string[] = [];
    const code = await runEstimate({ skipLock: true, read: () => Buffer.from(""), out: pathToFileURL(join(tempDir(), "e.json")), log: () => {}, error: (l) => errors.push(l) });
    expect(code).toBe(1);
    expect(errors[0]).toMatch(/^hard stop H1/);
    expect(checkH1).toHaveBeenCalledTimes(1);
  });

  it("estimate", async () => {
    const dir = tempDir();
    const out = pathToFileURL(join(dir, "estimates.json"));
    const progress = vi.fn();
    await expect(runEstimate({ out, onProgress: progress, log: () => {}, error: () => {} })).rejects.toThrow(LOCK);
    await expect(runEstimate({ out, check: true, log: () => {}, error: () => {} })).rejects.toThrow(LOCK);
    expect(checkH1).not.toHaveBeenCalled();
    expect(progress).not.toHaveBeenCalled();
    expect(existsSync(out)).toBe(false);
  });

  it("generate", () => {
    const dir = tempDir();
    const outDir = pathToFileURL(`${dir}/`);
    const recordUrl = pathToFileURL(join(dir, "generation-record.json"));
    for (const check of [false, true]) {
      expect(() => runGenerate({ check, outDir, recordUrl, log: () => {}, error: () => {} })).toThrow(LOCK);
    }
    expect(checkH1).not.toHaveBeenCalled();
    expect(readdirSync(dir)).toEqual([]);
  });

  it("calibration", async () => {
    const dir = tempDir();
    const out = pathToFileURL(join(dir, "calibration-record.json"));
    const progress = vi.fn();
    await expect(runCalibration({ out, workers: 1, onProgress: progress, log: () => {} })).rejects.toThrow(LOCK);
    expect(checkH1).not.toHaveBeenCalled();
    expect(progress).not.toHaveBeenCalled();
    expect(existsSync(out)).toBe(false);
  });

  it("heavy", async () => {
    const dir = tempDir();
    const out = pathToFileURL(join(dir, "heavy-record.json"));
    const checks = { setup: vi.fn(), estimate: vi.fn(), fixedSeed: vi.fn(), smallPower: vi.fn() };
    await expect(runHeavy({ out, workers: 1, checks, log: () => {}, error: () => {} })).rejects.toThrow(LOCK);
    for (const step of Object.values(checks)) expect(step).not.toHaveBeenCalled();
    expect(checkH1).not.toHaveBeenCalled();
    expect(existsSync(out)).toBe(false);
  });
});
