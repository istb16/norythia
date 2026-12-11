import { HASHTAG, SITE_URL } from "../../config.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../share/share.ts";

/** The translated parts of the symbol coding share text. */
export interface ScodeShareParts {
  /** Line 1 in its full and short forms, each with and without the Gs z. */
  readonly line: string;
  readonly lineWithZ: string;
  readonly lineShort: string;
  readonly lineShortWithZ: string;
  /** The pooled value line with its interval (the rough form when a flag is set), or null when the estimate is not included. The age band's value never enters it. */
  readonly value: string | null;
  /**
   * The qualifications, in order: with the value line, the norm's limits,
   * the not-comparable line and the flags' notes; then the experimental line
   * (naming the missed conditions by their ids) when experimental. They share
   * one line after line 1 and the value, joined by `separator`. They are
   * never dropped.
   */
  readonly qualifications: readonly string[];
  readonly separator: string;
}

export interface ScodeShare {
  readonly text: string;
  /** Which form of line 1 was used; null when it was left out. */
  readonly line: "full" | "short" | null;
  /** True when the Gs z is in the text. */
  readonly z: boolean;
}

function assemble(line: string | null, value: string | null, qualifications: string, url: string): string {
  const lines = [line, value, qualifications].filter((l): l is string => l !== null && l !== "");
  return `${lines.join("\n")}\n${url} ${HASHTAG}`;
}

/**
 * The share text, built as the mental rotation task's: without the value line
 * it is line 1 (with the Gs z when asked) and the qualifications. With it,
 * the value line and every qualification are always kept, and line 1 gives
 * way until the text fits `MAX_WEIGHTED_LENGTH`: first the short form, then
 * the z is left out, then line 1 itself (the limits line names the task). The
 * last form is returned even if it does not fit.
 */
export function buildScodeShare(parts: ScodeShareParts, includeZ: boolean, url: string = SITE_URL): ScodeShare {
  const qualifications = parts.qualifications.join(parts.separator);
  if (parts.value === null) {
    return { text: assemble(includeZ ? parts.lineWithZ : parts.line, null, qualifications, url), line: "full", z: includeZ };
  }
  const steps: readonly { readonly line: ScodeShare["line"]; readonly z: boolean }[] = includeZ
    ? [
        { line: "full", z: true },
        { line: "short", z: true },
        { line: "short", z: false },
        { line: null, z: false },
      ]
    : [
        { line: "full", z: false },
        { line: "short", z: false },
        { line: null, z: false },
      ];
  const candidates = steps.map(({ line, z }) => {
    const first = line === "full" ? (z ? parts.lineWithZ : parts.line) : line === "short" ? (z ? parts.lineShortWithZ : parts.lineShort) : null;
    return { line, z, text: assemble(first, parts.value, qualifications, url) };
  });
  const fit = candidates.find((c) => weightedLength(c.text) <= MAX_WEIGHTED_LENGTH) ?? (candidates[candidates.length - 1] as (typeof candidates)[number]);
  return { text: fit.text, line: fit.line, z: fit.z };
}
