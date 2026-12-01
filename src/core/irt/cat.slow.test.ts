import * as v from "valibot";
import { describe, expect, it } from "vitest";
import itemsJson from "../../../public/data/items.v1.json";
import modelJson from "../../../public/data/model.v1.json";
import { ItemsFileSchema, ModelSchema } from "../data/schemas.ts";
import { makeCatBank } from "./cat.ts";
import { MARGIN_EPSILON, marginSessions, scanMargins } from "./testing.ts";

// Run with `npm run test:slow`; a 300-session scan runs in `npm test` (cat.test.ts).
describe("the shipped bank, full near-tie scan", () => {
  const items = v.parse(ItemsFileSchema, itemsJson).items;
  const model = v.parse(ModelSchema, modelJson);
  const bank = makeCatBank(items, model.quadrature);
  const length = bank.structureCount;

  /**
   * Near ties: 5,000 sampled sessions with random answers and timeouts, plus
   * the pinned paths (short and continued sessions follow the same paths).
   * This is a sample, not a proof.
   */
  it("keeps every decision clear of a near tie by more than a relative 1e-9", () => {
    const SESSIONS = 5000;
    const margins = scanMargins(bank, items, model.cat.topK, length, marginSessions(SESSIONS));
    expect(margins.steps).toBe((SESSIONS + 9) * length);
    expect(MARGIN_EPSILON).toBe(1e-9);
    for (const kind of ["rank", "version", "rounding"] as const) {
      const m = margins[kind];
      expect(m.value, `${kind} at seed ${m.seed} step ${m.step}`).toBeGreaterThan(MARGIN_EPSILON);
    }
  });
});
