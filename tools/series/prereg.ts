import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The frozen files of the number-series pre-registration (#13), as paths from
 * the repository root, in hashing order. They were committed before any
 * simulated value, table or generated item existed. The hash over them is
 * recorded in docs/reference/research-notes.md and checked by `rule.test.ts`.
 */
export const FROZEN_FILES: readonly string[] = Object.freeze([
  "tools/series/rule.ts",
  "tools/series/gen-rule.ts",
  "docs/reference/datasets/ds-008/item-models.csv",
  "docs/reference/datasets/ds-008/sample.csv",
  "docs/reference/datasets/ds-008/q-matrix.csv",
  "docs/reference/datasets/ds-008/lltm-weights.csv",
  "docs/reference/datasets/ds-008/item-difficulties.csv",
]);

const ROOT = new URL("../../", import.meta.url);

/**
 * SHA-256 over the frozen files: for each file in `FROZEN_FILES` order, its
 * path, a NUL byte, its UTF-8 text with CRLF turned into LF, and a NUL byte.
 * The line-ending step makes the hash the same on a checkout with CRLF.
 */
export function frozenFilesHash(read: (path: string) => string = (p) => readFileSync(new URL(p, ROOT), "utf8")): string {
  const hash = createHash("sha256");
  for (const path of FROZEN_FILES) {
    hash.update(path, "utf8");
    hash.update("\0", "utf8");
    hash.update(read(path).replace(/\r\n/g, "\n"), "utf8");
    hash.update("\0", "utf8");
  }
  return hash.digest("hex");
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(frozenFilesHash());
}
