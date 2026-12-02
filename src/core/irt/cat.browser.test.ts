import { describe, expect, it } from "vitest";
import { shippedData } from "../../screens/testing.tsx";
import { answer, currentItem, formLength, isFinished, optionOrder, startSession, type Session } from "../session/engine.ts";
import { correctionInputsHash } from "./correction.ts";
import { PINNED_DATA_VERSION, PINNED_INPUTS_HASH, PINNED_PATHS, PIN_PATTERNS, PIN_SEEDS, pinAnswer } from "./testing.ts";

/**
 * The adaptive rule in the browser bundle: the nine pinned paths, played
 * through the engine, give the same item ids as under Node. This runs in
 * Chromium only, which shares its JavaScript engine with Node; Firefox and
 * Safari are not executed.
 */
describe("adaptive rule in a real browser", () => {
  const data = shippedData();
  const length = formLength(data, "standard");

  /** The display position that answers the current item as `correct` says. */
  function positionFor(session: Session, correct: boolean): number {
    const item = currentItem(session, data);
    if (!item) throw new Error("no current item");
    const order = optionOrder(session.seed, item.id);
    const key = order.indexOf(item.answerIndex);
    return correct ? key : (key + 1) % order.length;
  }

  it("runs on the bank the paths were pinned on", () => {
    expect(data.items.dataVersion).toBe(PINNED_DATA_VERSION);
    expect(correctionInputsHash(data.items.items, data.model)).toBe(PINNED_INPUTS_HASH);
  });

  const cases = PIN_SEEDS.flatMap((seed) => PIN_PATTERNS.map((pattern) => [seed, pattern] as const));

  it.each(cases)("seed %s, %s, gives the pinned path", (seed, pattern) => {
    let session = startSession(data, seed, 0, "standard");
    while (!isFinished(session)) {
      session = answer(session, data, positionFor(session, pinAnswer(pattern, session.responses.length)), 1000);
    }
    expect(session.responses).toHaveLength(length);
    expect(session.responses.map((r) => r.itemId).join(" ")).toBe(PINNED_PATHS[`${seed}:${pattern}`]);
  });
});
