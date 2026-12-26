/** The part of an answer to a figural item that is contributed. */
type ItemAnswer = { readonly itemId: string; readonly optionIndex: number | null; readonly rtMs: number };

/** Figural answers as `item:option:ms`, joined by `;`. The option is its index in the bank's order; `x` is a timeout. */
export function matrixAnswers(answers: readonly ItemAnswer[]): string {
  return answers.map((r) => `${r.itemId}:${r.optionIndex ?? "x"}:${Math.round(r.rtMs)}`).join(";");
}
