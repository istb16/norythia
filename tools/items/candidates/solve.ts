import type { Cell } from "../../../src/core/data/schemas.ts";

/**
 * Solves a matrix from its eight drawn cells alone, without the rule it was
 * made from. Every reading below that fits the eight cells proposes a ninth
 * one; an item has a single answer when all the proposals are the same.
 */

const uniq = <T>(list: readonly T[]) => [...new Set(list)];

/** Rows (or, transposed, columns) of the 8 given values; the last line lacks its third value. */
function linesOf<T>(v: readonly T[], byRow: boolean): T[][] {
  const at = (r: number, c: number) => v[byRow ? 3 * r + c : 3 * c + r] as T;
  return [
    [at(0, 0), at(0, 1), at(0, 2)],
    [at(1, 0), at(1, 1), at(1, 2)],
    [at(2, 0), at(2, 1)],
  ];
}

/** Constant along a line, or three values once in every row and column. */
export function valueReadings(v: readonly string[]): string[] {
  const out: string[] = [];
  for (const byRow of [true, false]) {
    const lines = linesOf(v, byRow);
    if (lines.every((l) => uniq(l).length === 1)) out.push(lines[2]?.[0] as string);
  }
  const symbols = uniq(v);
  const full = (l: readonly string[]) => uniq(l).length === l.length;
  if (symbols.length === 3 && [true, false].every((byRow) => linesOf(v, byRow).every(full))) {
    const last = symbols.filter((s) => s !== v[6] && s !== v[7]);
    if (last.length === 1 && last[0] !== v[2] && last[0] !== v[5]) out.push(last[0] as string);
  }
  return uniq(out);
}

/** Equal steps along rows and columns, or the third number of a line as the sum or difference of the first two. */
export function numberReadings(v: readonly number[]): number[] {
  const out = valueReadings(v.map(String)).map(Number);
  const [v0, v1, , v3] = v as [number, number, number, number];
  const step = (c: number) => v0 + (v1 - v0) * (c % 3) + (v3 - v0) * Math.floor(c / 3);
  if (v.every((x, c) => x === step(c))) out.push(step(8));
  for (const byRow of [true, false]) {
    const lines = linesOf(v, byRow) as [number, number, number][];
    for (const op of [(a: number, b: number) => a + b, (a: number, b: number) => a - b, (a: number, b: number) => b - a]) {
      if (lines.slice(0, 2).every(([a, b, c]) => op(a, b) === c)) out.push(op(lines[2]?.[0] as number, lines[2]?.[1] as number));
    }
  }
  return uniq(out);
}

/**
 * Sets of places: as whole values, and as any rule that settles a place of
 * the third cell from the same place in the first two. That covers union,
 * difference, intersection, xor and every other combination of two cells.
 */
export function placeReadings(v: readonly (readonly string[])[]): string[] {
  const keyOf = (places: readonly string[]) => [...places].sort().join(" ");
  const out = valueReadings(v.map(keyOf));
  const used = uniq(v.flat());
  for (const byRow of [true, false]) {
    const lines = linesOf(v, byRow);
    const table = new Map<string, boolean>();
    let fits = true;
    for (const [a, b, c] of lines.slice(0, 2) as (readonly string[])[][]) {
      for (const p of used) {
        const input = `${a?.includes(p)},${b?.includes(p)}`;
        const output = c?.includes(p) === true;
        if ((table.get(input) ?? output) !== output) fits = false;
        table.set(input, output);
      }
    }
    if (!fits) continue;
    const [a, b] = lines[2] as (readonly string[])[];
    const last = used.map((p) => table.get(`${a?.includes(p)},${b?.includes(p)}`));
    if (last.every((x) => x !== undefined)) out.push(keyOf(used.filter((_, i) => last[i])));
  }
  return uniq(out);
}

const cross = (lists: readonly (readonly string[])[]): string[] =>
  lists.reduce<string[]>((acc, list) => acc.flatMap((head) => list.map((x) => (head === "" ? x : `${head};${x}`))), [""]);

/** The proposals when every layer is an element followed from cell to cell. */
function solveElements(cells: readonly Cell[]): string[] {
  const count = cells[0]?.layers.length ?? 0;
  if (cells.some((c) => c.layers.length !== count)) return [];
  return cross(
    Array.from({ length: count }, (_, e) => {
      const layer = (c: Cell) => c.layers[e] as Cell["layers"][number];
      const read = (f: (l: Cell["layers"][number]) => string) => valueReadings(cells.map((c) => f(layer(c))));
      const place = uniq([
        ...read((l) => `${l.x},${l.y}`),
        ...read((l) => String(l.x)).flatMap((x) => read((l) => String(l.y)).map((y) => `${x},${y}`)),
      ]);
      return cross([read((l) => l.shape), read((l) => l.size), read((l) => l.fill), place]);
    }),
  );
}

/** One figure kind per cell, or null when a cell mixes shapes, sizes or fills. */
function kindOf(cell: Cell): { shape: string; size: string; fill: string } | null {
  const [first] = cell.layers;
  if (!first || cell.layers.some((l) => l.shape !== first.shape || l.size !== first.size || l.fill !== first.fill)) return null;
  return first;
}

const placesOf = (cell: Cell) => cell.layers.map((l) => `${l.x},${l.y}`);

export type Reading = "elements" | "places" | "count";

/** An option as the string its reading proposes. */
export function describe(cell: Cell, reading: Reading): string {
  if (reading === "elements") {
    return cell.layers.map((l) => `${l.shape};${l.size};${l.fill};${l.x},${l.y}`).join(";");
  }
  const kind = kindOf(cell);
  const group = `${kind?.shape};${kind?.size};${kind?.fill}`;
  return reading === "count" ? `${group};${cell.layers.length}` : `${group};${placesOf(cell).sort().join(" ")}`;
}

/** The ninth cells each reading proposes for the eight given cells. */
export function solve(cells: readonly Cell[]): Record<Reading, string[]> {
  const elements = solveElements(cells);
  const kinds = cells.map(kindOf);
  if (kinds.some((k) => k === null)) return { elements, places: [], count: [] };
  const read = (attr: "shape" | "size" | "fill") => valueReadings(kinds.map((k) => k?.[attr] ?? ""));
  const group = [read("shape"), read("size"), read("fill")];
  // Counting is a reading only when the number of figures settles where they are.
  const layouts = new Map(cells.map((c) => [c.layers.length, placesOf(c).join(" ")]));
  const counted = cells.every((c) => layouts.get(c.layers.length) === placesOf(c).join(" "));
  return {
    elements,
    places: cross([...group, placeReadings(cells.map(placesOf))]),
    count: counted ? cross([...group, numberReadings(cells.map((c) => c.layers.length)).map(String)]) : [],
  };
}

/** Whether some reading fits the eight cells and every one that does leads to `answer`. */
export function onlyAnswer(cells: readonly Cell[], answer: Cell): boolean {
  const proposals = Object.entries(solve(cells)) as [Reading, string[]][];
  return (
    proposals.some(([, list]) => list.length > 0) &&
    proposals.every(([reading, list]) => list.every((x) => x === describe(answer, reading)))
  );
}
