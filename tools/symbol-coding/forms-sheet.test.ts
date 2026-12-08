import { lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isOutside, main, sheet, SHEET_NAME } from "./forms-sheet.ts";
import { GLYPH_EXCLUSIONS } from "./rule.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

describe("the forms sheet", () => {
  it("shows every canonical form and marks each excluded one", () => {
    const s = sheet();
    expect(s.forms).toBe(99);
    expect(s.excluded).toBe(GLYPH_EXCLUSIONS.length);
    expect(s.html.match(/<div class="card/g)).toHaveLength(99);
    expect(s.html.match(/<div class="card excluded">/g)).toHaveLength(GLYPH_EXCLUSIONS.length);
    // Eight orientations per form, plus the large drawing.
    expect(s.html.match(/<svg /g)).toHaveLength(99 * 9);
    expect(s.html).not.toMatch(/style=/);
  });

  it("knows which folders are outside the repository", () => {
    expect(isOutside(ROOT, ROOT)).toBe(false);
    expect(isOutside(join(ROOT, "public"), ROOT)).toBe(false);
    expect(isOutside(join(ROOT, "public", "data", "x"), ROOT)).toBe(false);
    expect(isOutside(tmpdir(), ROOT)).toBe(true);
    expect(isOutside(join(ROOT, ".."), ROOT)).toBe(true);
  });

  it("counts a child whose name starts with two dots as inside", () => {
    expect(isOutside(join(ROOT, "..preview"), ROOT)).toBe(false);
    expect(isOutside(join(ROOT, "public", "..x", "y"), ROOT)).toBe(false);
  });

  it("follows a link or junction outside the repository that points into it", () => {
    const outside = mkdtempSync(join(tmpdir(), "scode-link-"));
    const link = join(outside, "into-public");
    try {
      symlinkSync(join(ROOT, "public"), link, "junction");
      expect(isOutside(link, ROOT)).toBe(false);
      expect(isOutside(join(link, "new-folder"), ROOT)).toBe(false);
      expect(isOutside(join(outside, "plain"), ROOT)).toBe(true);
    } finally {
      // Remove the link itself first, so the cleanup cannot reach public/.
      if (lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) unlinkSync(link);
      rmSync(outside, { recursive: true, force: true });
    }
  });
});

describe("the command line", () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("refuses a folder inside the repository, public/ included, and writes nothing there", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const before = readdirSync(join(ROOT, "public"));
    expect(main([join(ROOT, "public")])).toBe(2);
    expect(main([ROOT])).toBe(2);
    expect(main([])).toBe(2);
    expect(readdirSync(join(ROOT, "public"))).toEqual(before);
  });

  it("writes the sheet into a folder outside the repository and nothing else", () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    dir = mkdtempSync(join(tmpdir(), "scode-forms-"));
    expect(main([dir])).toBe(0);
    expect(readdirSync(dir)).toEqual([SHEET_NAME]);
    expect(readFileSync(join(dir, SHEET_NAME), "utf8")).toBe(sheet().html);
  });
});
