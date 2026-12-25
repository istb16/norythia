import { SITE_URL } from "../../config.ts";
import { buildTaskShare } from "../share/taskShare.ts";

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

/**
 * The share text, built as the other tasks' (`buildTaskShare`), with the Gs z
 * in the place of θ: it is what gives way after the short form of line 1.
 */
export function buildScodeShare(parts: ScodeShareParts, includeZ: boolean, url: string = SITE_URL): ScodeShare {
  const { lineWithZ, lineShortWithZ, ...rest } = parts;
  const { text, line, theta } = buildTaskShare({ ...rest, lineWithTheta: lineWithZ, lineShortWithTheta: lineShortWithZ }, includeZ, url);
  return { text, line, z: theta };
}
