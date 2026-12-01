import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { ManifestSchema, OPTION_COUNT } from "../../src/core/data/schemas.ts";
import { createCatWalk, makeCatBank } from "../../src/core/irt/cat.ts";
import { probability } from "../../src/core/irt/model.ts";
import { rngFor } from "../../src/core/irt/rng.ts";
import {
  answer,
  computeResult,
  currentItem,
  formLength,
  isFinished,
  optionOrder,
  startSession,
  timeout,
  type Session,
  type SessionData,
} from "../../src/core/session/engine.ts";
import { DATA_DIR, advanceWalk, makeFastEap, readInputs, walkEap } from "./generate.ts";
import { drawSession, makeValidator, score } from "./validate.ts";

/**
 * The browser engine, the validation's `drawSession` and the table
 * generator's replay (from scratch and with prefix reuse across nodes) must
 * give the same items and the same final EAP for the same seed and answers.
 */
const inputs = readInputs();
const val = makeValidator(inputs);
const data: SessionData = {
  manifest: v.parse(ManifestSchema, JSON.parse(readFileSync(new URL("manifest.json", DATA_DIR), "utf8"))),
  items: inputs.items,
  model: inputs.model,
  correction: val.correction,
};
const LENGTH = formLength(inputs, "standard");
const TIMEOUT_PROBABILITY = 0.1;
const UINT32_RANGE = 4294967296;
const bank = makeCatBank(inputs.items.items, inputs.model.quadrature);
const eap = makeFastEap(inputs);
const { topK } = inputs.model.cat;

/** The same draws `drawSession` takes from `salt`: a session seed, then (answer, timeout) per bank item. */
function draws(salt: string): { sessionSeed: number; answerDraw: Float64Array; timeoutDraw: Float64Array } {
  const rng = rngFor(44_2026, salt);
  const sessionSeed = Math.floor(rng() * UINT32_RANGE);
  const answerDraw = new Float64Array(bank.ids.length);
  const timeoutDraw = new Float64Array(bank.ids.length);
  for (let j = 0; j < bank.ids.length; j++) {
    answerDraw[j] = rng();
    timeoutDraw[j] = rng();
  }
  return { sessionSeed, answerDraw, timeoutDraw };
}

const SESSIONS = Array.from({ length: 50 }, (_, i) => ({ salt: `parity:${i}`, theta: -2.5 + (5 * i) / 49 }));

describe.each(SESSIONS)("session $salt at θ $theta", ({ salt, theta }) => {
  const { sessionSeed, answerDraw, timeoutDraw } = draws(salt);
  const itemAt = (j: number) => {
    const item = eap.items[j];
    if (!item) throw new Error(`no item ${j}`);
    return item;
  };
  const lateAt = (j: number) => (timeoutDraw[j] ?? 1) < TIMEOUT_PROBABILITY;
  const rightAt = (j: number, t: number) => {
    const item = itemAt(j);
    return !lateAt(j) && (answerDraw[j] ?? 1) < probability(t, item.a, item.b, item.c);
  };

  // The validation.
  const drawn = drawSession(val, rngFor(44_2026, salt), theta, LENGTH, TIMEOUT_PROBABILITY);
  const drawnIds = drawn.indices.map((j) => bank.ids[j]);

  it("draws the same seed and has timeouts", () => {
    expect(drawn.sessionSeed).toBe(sessionSeed);
    expect(drawnIds).toHaveLength(LENGTH);
  });

  it("gives the same items and EAP through the engine", () => {
    let session: Session = startSession(data, sessionSeed, 0, "standard");
    while (!isFinished(session)) {
      const item = currentItem(session, data);
      if (!item) throw new Error("no current item");
      const j = bank.indexOf.get(item.id) ?? -1;
      if (lateAt(j)) {
        session = timeout(session, data);
      } else {
        const key = optionOrder(session.seed, item.id).indexOf(item.answerIndex);
        session = answer(session, data, rightAt(j, theta) ? key : (key + 1) % OPTION_COUNT, 1000);
      }
    }
    expect(session.responses.map((r) => r.itemId)).toEqual(drawnIds);
    expect(session.responses.map((r) => r.timedOut)).toEqual(drawn.timedOut);
    const validation = score(val, "standard", theta, drawn.indices, drawn.correct);
    expect(computeResult(session, data).eap.theta).toBe(validation.eap);
  });

  it("gives the same items and EAP through the generator's replay, from scratch and with prefix reuse", () => {
    const scratch = createCatWalk(bank);
    advanceWalk(scratch, sessionSeed, topK, LENGTH, (j) => rightAt(j, theta));
    expect(Array.from(scratch.items.subarray(0, LENGTH), (j) => bank.ids[j])).toEqual(drawnIds);
    const validation = score(val, "standard", theta, drawn.indices, drawn.correct);
    expect(walkEap(eap, scratch, LENGTH)).toBe(validation.eap);

    // Nodes below θ first, as the generator walks them, reusing each prefix.
    const reused = createCatWalk(bank);
    for (const node of [theta - 1.5, theta - 0.7, theta - 0.2, theta]) {
      advanceWalk(reused, sessionSeed, topK, LENGTH, (j) => rightAt(j, node));
      const fresh = createCatWalk(bank);
      advanceWalk(fresh, sessionSeed, topK, LENGTH, (j) => rightAt(j, node));
      expect(Array.from(reused.items.subarray(0, LENGTH)), `node ${node}`).toEqual(Array.from(fresh.items.subarray(0, LENGTH)));
      expect(walkEap(eap, reused, LENGTH), `node ${node}`).toBe(walkEap(eap, fresh, LENGTH));
    }
    expect(Array.from(reused.items.subarray(0, LENGTH), (j) => bank.ids[j])).toEqual(drawnIds);
  });
});

describe("the parity sample", () => {
  it("includes timeouts and both answers", () => {
    const all = SESSIONS.map(({ salt, theta }) => drawSession(val, rngFor(44_2026, salt), theta, LENGTH, TIMEOUT_PROBABILITY));
    expect(all.some((s) => s.timedOut.some(Boolean))).toBe(true);
    expect(all.some((s) => s.correct.some(Boolean))).toBe(true);
    expect(all.some((s) => s.correct.some((c) => !c))).toBe(true);
  });
});
