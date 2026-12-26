import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countAt, dataVersions, makeWorld, positions, quantile, scenarios, simulate, taskReliability } from "./compare.ts";
import { SIMPLE_GAP_POINTS } from "../../src/config.ts";
import { mulberry32 } from "../../src/core/irt/rng.ts";

const json = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const world = makeWorld();

describe("the simple mode against the normal mode (#18)", () => {
  it("draws positions with one correlation for every pair", () => {
    const rng = mulberry32(1);
    const normal = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
    const rows = Array.from({ length: 40_000 }, () => positions([normal(), normal(), normal()], normal(), 0.4));
    const moment = (i: number, j: number) => rows.reduce((s, r) => s + (r[i] as number) * (r[j] as number), 0) / rows.length;
    for (const i of [0, 1, 2]) for (const j of [0, 1, 2]) expect(Math.abs(moment(i, j) - (i === j ? 1 : 0.4))).toBeLessThan(0.03);
  });

  it("reads a symbol coding position back from the nearest count", () => {
    const { table } = world.coding;
    expect(countAt(table, -9)).toBe(table.floor);
    expect(countAt(table, 9)).toBe(table.ceiling);
    table.z.forEach((z, i) => expect(countAt(table, z)).toBe(table.floor + 1 + i));
  });

  it("takes the smallest value that reaches the share", () => {
    expect([0.1, 0.5, 0.51, 1].map((p) => quantile([1, 2, 3, 4], p))).toEqual([1, 2, 3, 4]);
  });

  it("answers the tasks with the errors their generation records state", () => {
    const [main] = scenarios(world);
    const people = simulate(world, { ...(main as NonNullable<typeof main>), locale: "en", tau: 0 }, 8000);
    const recorded: Record<string, number> = {
      matrix: (json("../correction/precision-record.json") as { marginal: { short: { reliability: number } } }).marginal.short.reliability,
      ...Object.fromEntries(
        ["symmetry-span", "mental-rotation", "vocabulary"].map((id) => [id, (json(`../${id}/generation-record.json`) as { short: { reliability: number } }).short.reliability]),
      ),
    };
    const sds: Record<string, number> = {
      matrix: world.norms.references.find((r) => r.id === "us")?.overall.sd ?? NaN,
      "symmetry-span": world.span.norms.reference.overall.sd,
      "mental-rotation": world.rotation.norms.reference.overall.sd,
      vocabulary: world.words.norms.reference.overall.sd,
    };
    // The records are for θ ~ N(0, 1), so their error variance is put on the reference's SD.
    for (const [id, r] of Object.entries(recorded)) {
      expect(Math.abs(taskReliability(people, id) - (1 - (1 - r) / (sds[id] as number) ** 2)), id).toBeLessThan(0.05);
    }
  });

  it("backs the average the simple mode's result states", () => {
    const { results } = json("./comparison-record.json") as { results: { scenario: { id: string }; gap: { meanAbs: number } }[] };
    for (const id of ["main", "english"]) expect(Math.round(results.find((r) => r.scenario.id === id)?.gap.meanAbs ?? NaN), id).toBe(SIMPLE_GAP_POINTS);
  });

  it("keeps a record of the shipped data", () => {
    const record = json("./comparison-record.json") as { dataVersions: unknown; results: { scenario: unknown }[] };
    expect(record.dataVersions).toEqual(dataVersions());
    expect(record.results.map((r) => r.scenario)).toEqual(scenarios(world));
  });
});
