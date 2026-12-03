import { describe, expect, it } from "vitest";
import { buildDesign, compareRecord, readRecord } from "./design.ts";

// The full design of the number-series task (#13) with every pre-registered
// count, compared with the committed record. A small run of the same code is
// design.test.ts in `npm test`.
describe("series design (full run)", () => {
  it("reproduces the committed record", async () => {
    const { record } = await buildDesign();
    expect(compareRecord(readRecord(), record)).toEqual([]);
  });
});
