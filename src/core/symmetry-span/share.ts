import { HASHTAG, SITE_URL } from "../../config.ts";
import { MAX_WEIGHTED_LENGTH, weightedLength } from "../share/share.ts";

/** The translated parts of the symmetry span share text. */
export interface SspanShareParts {
  /** Line 1 in its full and short forms, each with and without θ. */
  readonly line: string;
  readonly lineWithTheta: string;
  readonly lineShort: string;
  readonly lineShortWithTheta: string;
  /** The value line, or null when the estimate is not included. */
  readonly value: string | null;
  /**
   * The qualifications, in order: with the value line, the norm's limits and
   * the not-comparable line; then the experimental line when experimental.
   * They share one line after line 1 and the value, joined by `separator`.
   */
  readonly qualifications: readonly string[];
  readonly separator: string;
}

export interface SspanShare {
  readonly text: string;
  /** Which form of line 1 was used; null when it was left out. */
  readonly line: "full" | "short" | null;
  /** True when θ is in the text. */
  readonly theta: boolean;
}

function assemble(line: string | null, value: string | null, qualifications: string, url: string): string {
  const lines = [line, value, qualifications].filter((l): l is string => l !== null && l !== "");
  return `${lines.join("\n")}\n${url} ${HASHTAG}`;
}

/**
 * The share text. Without the value line it is line 1 (with θ when asked)
 * and the qualifications.
 * With it, the value line and every qualification are always kept, and line
 * 1 gives way until the text fits `MAX_WEIGHTED_LENGTH`: first the short
 * form, then θ is left out, then line 1 itself (the limits line names the
 * task). The last form is returned even if it does not fit.
 */
export function buildSspanShare(parts: SspanShareParts, includeTheta: boolean, url: string = SITE_URL): SspanShare {
  const qualifications = parts.qualifications.join(parts.separator);
  if (parts.value === null) {
    return { text: assemble(includeTheta ? parts.lineWithTheta : parts.line, null, qualifications, url), line: "full", theta: includeTheta };
  }
  // The fallback: shorten line 1 first, then drop θ, then drop line 1.
  const steps: readonly { readonly line: SspanShare["line"]; readonly theta: boolean }[] = includeTheta
    ? [
        { line: "full", theta: true },
        { line: "short", theta: true },
        { line: "short", theta: false },
        { line: null, theta: false },
      ]
    : [
        { line: "full", theta: false },
        { line: "short", theta: false },
        { line: null, theta: false },
      ];
  const candidates = steps.map(({ line, theta }) => {
    const first =
      line === "full" ? (theta ? parts.lineWithTheta : parts.line) : line === "short" ? (theta ? parts.lineShortWithTheta : parts.lineShort) : null;
    return { line, theta, text: assemble(first, parts.value, qualifications, url) };
  });
  const fit = candidates.find((c) => weightedLength(c.text) <= MAX_WEIGHTED_LENGTH) ?? (candidates[candidates.length - 1] as (typeof candidates)[number]);
  return { text: fit.text, line: fit.line, theta: fit.theta };
}
