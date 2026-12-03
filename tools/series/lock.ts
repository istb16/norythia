import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FROZEN_FILES, frozenFilesHash } from "./prereg.ts";

/**
 * The pre-registration lock of the number-series task (#13). The record
 * stores the frozen-files hash and the merge commit of the pre-registration;
 * `sim:series` refuses to run unless the files still hash to that value, the
 * research notes carry the same hash, and git finds no difference in the
 * frozen files from that commit. Editing the constants and the notes together
 * still fails, because the record and the commit do not move.
 */

/** Merge commit of the pre-registration (#57). */
export const PREREG_COMMIT = "13dc7d6961b27045b5d55088971f327095a11f1f";

const ROOT = new URL("../../", import.meta.url);
const NOTES = new URL("docs/reference/research-notes.md", ROOT);

/** The hash on the 「凍結したファイルのハッシュ」 line of the notes, or null when there is not exactly one. */
export function notesHash(text: string = readFileSync(NOTES, "utf8")): string | null {
  const lines = [...text.replace(/\r\n/g, "\n").matchAll(/^凍結したファイルのハッシュ: `([0-9a-f]{64})`$/gm)];
  return lines.length === 1 ? (lines[0]?.[1] ?? null) : null;
}

/** Problems with the hash: the files against the stored hash and the notes, and the stored commit. */
export function hashProblems(
  stored: { commit: string; hash: string },
  hash: string = frozenFilesHash(),
  notes: string | null = notesHash(),
): string[] {
  const out: string[] = [];
  if (stored.commit !== PREREG_COMMIT) out.push(`the stored pre-registration commit ${stored.commit} is not ${PREREG_COMMIT}`);
  if (hash !== stored.hash) out.push(`the frozen files hash to ${hash}, not the stored ${stored.hash}`);
  if (notes !== stored.hash) out.push(`the research notes carry ${notes ?? "no single hash line"}, not the stored ${stored.hash}`);
  return out;
}

/**
 * `git diff --quiet <commit> -- <frozen files>` in `cwd`: an empty list when
 * the frozen files equal those of the commit, else the problem (a difference,
 * or a commit git cannot find, e.g. in a shallow clone).
 */
export function gitProblems(commit: string = PREREG_COMMIT, cwd: string = fileURLToPath(ROOT)): string[] {
  const run = spawnSync("git", ["diff", "--quiet", commit, "--", ...FROZEN_FILES], { cwd, encoding: "utf8" });
  if (run.status === 0) return [];
  if (run.status === 1) return [`the frozen files differ from ${commit}`];
  return [`git diff against ${commit} failed (${run.error?.message ?? run.stderr.trim()}); fetch that commit`];
}
