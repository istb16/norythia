import { describe, expect, it } from "vitest";
import { buildCorrection, readInputs } from "./generate.ts";

// Run with `npm run test:slow`; a small run of the same code (two workers,
// one full chunk and one of a single replication) is in generate.test.ts.
const inputs = readInputs();

describe("worker threads", () => {
  it("give byte-identical tables and record for 1 and 3 workers", async () => {
    // Three chunks, so each of the three workers takes one.
    const options = { replications: 1500, theta: [-1, 1] };
    const one = await buildCorrection(inputs, { ...options, workers: 1 });
    const three = await buildCorrection(inputs, { ...options, workers: 3 });
    expect(JSON.stringify(three.file)).toBe(JSON.stringify(one.file));
    expect(JSON.stringify(three.record)).toBe(JSON.stringify(one.record));
  }, 300_000);
});
