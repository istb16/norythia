import type { DistractorType, ElementCodes, Structure } from "../../src/core/data/schemas.ts";
import type { AxisOverrides } from "./structure.ts";

/**
 * Practice items. Their structures are not among the 64 scored ones, and the
 * code-1 axes are fixed so the drawing matches the explanation text.
 */
export interface PracticeSpec {
  id: string;
  seed: number;
  explainKey: string;
  structure: Structure;
  axes: AxisOverrides;
  distractor: DistractorType;
  answerIndex: number;
}

const STATIC: ElementCodes = { color: 0, shape: 0, posTri: 0, posRow: 0, posCol: 0, size: 0 };

export const PRACTICE_SPECS: PracticeSpec[] = [
  {
    // The shape changes from left to right in the same way in every row.
    id: "p1",
    seed: 901,
    explainKey: "practice.explain.p1",
    structure: { elements: [{ ...STATIC, shape: 1 }] },
    axes: [{ shape: "across" }],
    distractor: "md",
    answerIndex: 2,
  },
  {
    // The shape changes along each row and the fill down each column.
    id: "p2",
    seed: 902,
    explainKey: "practice.explain.p2",
    structure: { elements: [{ ...STATIC, shape: 1, color: 1 }] },
    axes: [{ shape: "across", color: "down" }],
    distractor: "pd",
    answerIndex: 1,
  },
];
