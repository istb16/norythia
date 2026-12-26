import type { ElementCodes, Structure } from "../../../src/core/data/schemas.ts";
import type { Fill, Shape } from "../structure.ts";

/**
 * Structures of the candidate items: new figure problems that are drawn but
 * not calibrated, so the test never reads them. Structure numbers start at
 * `FIRST_STRUCTURE`, clear of the numbers of ds-001.
 */
export const FIRST_STRUCTURE = 101;

/** What fills each cell of an item whose cells hold a group of like figures. */
export type GroupKind = "count" | "progression" | "union" | "difference" | "intersection" | "xor";

type Code = 0 | 1 | 2;

/**
 * A group item: every figure of a cell has the same shape and fill, which
 * follow their own codes (as in `ElementCodes`).
 *
 * - `count`: the number of figures follows `count`.
 * - `progression`: the number grows by one per column and per row.
 * - `union`, `difference`, `intersection`, `xor`: the figures' places in the
 *   third cell of a row are that combination of the first two cells.
 */
export interface GroupRule {
  kind: GroupKind;
  /** Only `count` items use 1 or 2 here. */
  count: Code;
  shape: Code;
  color: Code;
}

export type CandidateRule = ({ kind: "elements" } & Structure) | GroupRule;

/** One figure group: which of the nine places are filled, and with what. */
export type GroupValue = { shape: Shape; fill: Fill } & Record<`p${number}`, boolean>;

const LETTERS: Record<string, keyof ElementCodes> = {
  C: "color",
  S: "shape",
  Z: "size",
  T: "posTri",
  R: "posRow",
  L: "posCol",
};

/**
 * Reads `"C2S1 | R1 | -"`: elements separated by `|`, each a list of attribute
 * letters with their codes, `-` for an element that does not change.
 */
export function parseStructure(text: string): Structure {
  const elements = text.split("|").map((part): ElementCodes => {
    const codes: ElementCodes = { color: 0, shape: 0, posTri: 0, posRow: 0, posCol: 0, size: 0 };
    const body = part.trim();
    if (body === "-") return codes;
    if (!/^([CSZTRL][12])+$/.test(body)) throw new Error(`cannot read "${text}"`);
    for (const [, letter, code] of body.matchAll(/([CSZTRL])([12])/g)) {
      codes[LETTERS[letter as string] as keyof ElementCodes] = Number(code);
    }
    return codes;
  });
  return { elements };
}

/** The same for two structures that differ only in the order of their elements. */
export function structureKey({ elements }: Structure): string {
  return elements
    .map((e) => [e.color, e.shape, e.size, e.posTri, e.posRow, e.posCol].join(""))
    .sort()
    .join("|");
}

/**
 * 32 structures of the kind the bank already has, none of them among its 64
 * or the practice items. Most have few changing attributes, because the bank
 * has few easy items.
 */
const ELEMENT_STRUCTURES: readonly string[] = [
  // One element
  "C2",
  "S2",
  "C1S2",
  "C1T1",
  "S1T1",
  "C1Z1",
  "C1T2",
  "S1Z2",
  "C1S1T1",
  "C2S1T1",
  "C1S1R1",
  "C2L1",
  "S2L1",
  "C1R2L1",
  "C2Z2",
  "C1S1Z2",
  // Two elements
  "C1 | S1",
  "C2 | S1",
  "C1 | S2",
  "C1S1 | -",
  "C2S1 | -",
  "C1T2 | -",
  "C2 | T1",
  "C1S1 | C1S1",
  "C2S1 | C1",
  "S2 | R1",
  "C2S1 | T2",
  "C1L2 | S1",
  // Three elements
  "C1 | S1 | -",
  "C2 | R1 | L1",
  "C2S1 | R2 | -",
  "C2 | S2 | L2",
];

/** 16 structures of kinds the bank does not have. */
const GROUP_RULES: readonly GroupRule[] = [
  { kind: "count", count: 1, shape: 1, color: 0 },
  { kind: "count", count: 2, shape: 0, color: 0 },
  { kind: "count", count: 2, shape: 0, color: 1 },
  { kind: "count", count: 2, shape: 2, color: 0 },
  { kind: "progression", count: 0, shape: 0, color: 0 },
  { kind: "progression", count: 0, shape: 1, color: 0 },
  { kind: "progression", count: 0, shape: 0, color: 2 },
  { kind: "union", count: 0, shape: 0, color: 0 },
  { kind: "union", count: 0, shape: 0, color: 1 },
  { kind: "union", count: 0, shape: 2, color: 0 },
  { kind: "difference", count: 0, shape: 0, color: 0 },
  { kind: "difference", count: 0, shape: 1, color: 0 },
  { kind: "intersection", count: 0, shape: 0, color: 0 },
  { kind: "intersection", count: 0, shape: 0, color: 1 },
  { kind: "xor", count: 0, shape: 0, color: 0 },
  { kind: "xor", count: 0, shape: 0, color: 2 },
];

export interface CandidateSpec {
  structure: number;
  rule: CandidateRule;
}

export const CANDIDATE_SPECS: readonly CandidateSpec[] = [
  ...ELEMENT_STRUCTURES.map((text): CandidateRule => ({ kind: "elements", ...parseStructure(text) })),
  ...GROUP_RULES,
].map((rule, i) => ({ structure: FIRST_STRUCTURE + i, rule }));
