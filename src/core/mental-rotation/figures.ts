import { rngFor } from "../irt/rng.ts";
import { allCubesVisible, ANGLES, CAMERA, mirrored, type Cube } from "./projection.ts";

/**
 * NORYTHIA's figure generator for the mental rotation task (#13, Q4). No
 * library file, image or model data is used. A figure is `cubes` unit cubes
 * in `arms` straight arms joined by right-angle bends; consecutive arms share
 * their corner cube, so the arm lengths (`armMin`..`armMax`) sum to `armSum`
 * = cubes + arms − 1. Every length and direction combination is enumerated
 * and reduced to a canonical form under the 24 rotations (the cube set does
 * not depend on the direction the path is walked, so path reversal is
 * covered too). Dropped: paths that meet themselves (a cube twice, or two
 * cubes not consecutive on the path sharing a face), planar figures, figures
 * equal to their mirror image under some rotation, and figures in which some
 * cube shows no face at one of the 8 angles. The canonical forms are sorted
 * and `count` are drawn with `rngFor(seed, salt)`. The tools pass the frozen
 * constants (tools/mental-rotation/rule.ts, `GENERATOR` and `SEEDS`).
 */

/** Version of this generator and of the camera in `projection.ts`; written to `figures.v1.json`. */
export const GENERATOR_VERSION = "mental-rotation-figures-1";

export interface GeneratorSpec {
  readonly cubes: number;
  readonly arms: number;
  readonly armMin: number;
  readonly armMax: number;
  readonly armSum: number;
  readonly count: number;
}

type Vec = [number, number, number];

const UNIT: readonly Vec[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

const perpendicular = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] === 0;

/** The 24 proper rotations of the cube as signed permutation matrices (rows), in a fixed order. */
export const ROTATIONS: readonly (readonly Vec[])[] = (() => {
  const out: Vec[][] = [];
  const perms = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  for (const p of perms) {
    for (let s = 0; s < 8; s++) {
      const signs = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1];
      const m: Vec[] = [0, 1, 2].map((r) => {
        const row: Vec = [0, 0, 0];
        row[p[r] as number] = signs[r] as number;
        return row;
      });
      const [a, b, c] = m as [Vec, Vec, Vec];
      const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
      if (det === 1) out.push(m);
    }
  }
  return out;
})();

const apply = (m: readonly Vec[], c: Cube): Cube => [dot3(m[0] as Vec, c), dot3(m[1] as Vec, c), dot3(m[2] as Vec, c)];
function dot3(a: Vec, b: Cube): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + 0;
}

/** The cubes moved so that every coordinate's minimum is 0, sorted (x, then y, then z). */
function normalise(cubes: readonly Cube[]): Cube[] {
  const min = [0, 1, 2].map((k) => Math.min(...cubes.map((c) => c[k] as number)));
  return cubes
    .map((c) => [c[0] - (min[0] as number), c[1] - (min[1] as number), c[2] - (min[2] as number)] as Cube)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}

const key = (cubes: readonly Cube[]) => cubes.map((c) => c.join(",")).join(";");

/** The canonical form: of the 24 rotated and normalised cube lists, the one with the smallest key. */
export function canonical(cubes: readonly Cube[]): { cubes: Cube[]; key: string } {
  let best: { cubes: Cube[]; key: string } | null = null;
  for (const m of ROTATIONS) {
    const c = normalise(cubes.map((x) => apply(m, x)));
    const k = key(c);
    if (best === null || k < best.key) best = { cubes: c, key: k };
  }
  return best as { cubes: Cube[]; key: string };
}

/** The mirror image (x → −x) of a cube list. */
export function reflect(cubes: readonly Cube[]): Cube[] {
  return cubes.map(([x, y, z]) => [-x, y, z] as Cube);
}

/** Whether the figure equals its mirror image under some rotation. */
export function achiral(cubes: readonly Cube[]): boolean {
  return canonical(reflect(cubes)).key === canonical(cubes).key;
}

/** Whether every cube lies in one plane perpendicular to an axis. */
export function planar(cubes: readonly Cube[]): boolean {
  return [0, 1, 2].some((k) => cubes.every((c) => c[k] === (cubes[0] as Cube)[k]));
}

/** Whether two cubes share a face. */
const faceNeighbours = (a: Cube, b: Cube) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) === 1;

/** Whether a path of cubes meets itself: a cube twice, or two cubes not consecutive on the path sharing a face. */
export function selfTouching(path: readonly Cube[]): boolean {
  const seen = new Set<string>();
  for (const c of path) {
    if (seen.has(c.join(","))) return true;
    seen.add(c.join(","));
  }
  for (let i = 0; i < path.length; i++) {
    for (let j = i + 2; j < path.length; j++) if (faceNeighbours(path[i] as Cube, path[j] as Cube)) return true;
  }
  return false;
}

/** The arm-length tuples: `arms` lengths in armMin..armMax summing to armSum. */
export function armLengths(spec: Pick<GeneratorSpec, "arms" | "armMin" | "armMax" | "armSum">): number[][] {
  const out: number[][] = [];
  const walk = (prefix: number[]) => {
    if (prefix.length === spec.arms) {
      if (prefix.reduce((s, x) => s + x, 0) === spec.armSum) out.push(prefix);
      return;
    }
    for (let l = spec.armMin; l <= spec.armMax; l++) walk([...prefix, l]);
  };
  walk([]);
  return out;
}

/** The path of cubes for arm lengths and directions; consecutive arms share their corner cube. */
export function armPath(lengths: readonly number[], directions: readonly Vec[]): Cube[] {
  const path: Cube[] = [[0, 0, 0]];
  lengths.forEach((l, i) => {
    const d = directions[i] as Vec;
    for (let s = 1; s < l; s++) {
      const p = path[path.length - 1] as Cube;
      path.push([p[0] + d[0], p[1] + d[1], p[2] + d[2]]);
    }
  });
  return path;
}

/** Why a canonical form was kept or dropped. */
export interface Enumerated {
  /** Every path built (lengths × directions). */
  paths: number;
  selfTouching: number;
  /** Distinct canonical forms of the paths that do not meet themselves. */
  forms: number;
  planar: number;
  achiral: number;
  hidden: number;
  /** The kept canonical forms, sorted by key. */
  kept: { cubes: Cube[]; key: string }[];
}

/** Enumerates, canonicalises and filters the family. */
export function enumerateFigures(spec: GeneratorSpec, angles: readonly number[] = ANGLES, camera = CAMERA): Enumerated {
  if (spec.armSum !== spec.cubes + spec.arms - 1) throw new RangeError("the arm lengths must sum to cubes + arms − 1");
  const forms = new Map<string, Cube[]>();
  let paths = 0;
  let touching = 0;
  for (const lengths of armLengths(spec)) {
    const walk = (dirs: Vec[]) => {
      if (dirs.length === spec.arms) {
        paths += 1;
        const path = armPath(lengths, dirs);
        if (path.length !== spec.cubes) throw new Error("a path has the wrong number of cubes");
        if (selfTouching(path)) {
          touching += 1;
          return;
        }
        const c = canonical(path);
        if (!forms.has(c.key)) forms.set(c.key, c.cubes);
        return;
      }
      for (const d of UNIT) if (dirs.length === 0 || perpendicular(d, dirs[dirs.length - 1] as Vec)) walk([...dirs, d]);
    };
    walk([]);
  }
  let nPlanar = 0;
  let nAchiral = 0;
  let nHidden = 0;
  const kept: { cubes: Cube[]; key: string }[] = [];
  for (const k of [...forms.keys()].sort()) {
    const cubes = forms.get(k) as Cube[];
    if (planar(cubes)) {
      nPlanar += 1;
      continue;
    }
    if (achiral(cubes)) {
      nAchiral += 1;
      continue;
    }
    if (!allCubesVisible(cubes, angles, camera)) {
      nHidden += 1;
      continue;
    }
    kept.push({ cubes, key: k });
  }
  return { paths, selfTouching: touching, forms: forms.size, planar: nPlanar, achiral: nAchiral, hidden: nHidden, kept };
}

/** One chosen figure: its id and the canonical cubes. */
export interface Figure {
  readonly id: string;
  readonly cubes: readonly Cube[];
}

/**
 * Draws `spec.count` figures from the sorted kept forms with
 * `rngFor(seed, salt)`: a partial Fisher–Yates shuffle, one uniform per
 * figure, in draw order. Ids are "f01", "f02", … in that order.
 */
export function chooseFigures(kept: readonly { cubes: Cube[]; key: string }[], spec: Pick<GeneratorSpec, "count">, seed: number, salt: string): Figure[] {
  if (kept.length < spec.count) throw new RangeError(`only ${kept.length} figures are left; ${spec.count} are needed`);
  const rng = rngFor(seed, salt);
  const pool = [...kept];
  const out: Figure[] = [];
  for (let i = 0; i < spec.count; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    const tmp = pool[i] as (typeof pool)[number];
    pool[i] = pool[j] as (typeof pool)[number];
    pool[j] = tmp;
    out.push({ id: figureId(i), cubes: (pool[i] as (typeof pool)[number]).cubes });
  }
  return out;
}

/** The id of the figure at position `i` (0 first): "f01", "f02", … */
const figureId = (i: number) => `f${String(i + 1).padStart(2, "0")}`;

/**
 * The figures added to the chosen ones, outside the pre-registration (the
 * owner's request of 2026-12-26): every other kept form whose mirror image
 * also shows every cube at every angle, one form of each mirror pair (the
 * first in key order), none a chosen figure or its mirror image. No draw and
 * no choice by hand; in key order, with the ids that follow the chosen ones.
 */
export function addedFigures(kept: readonly { cubes: Cube[]; key: string }[], chosen: readonly Figure[], angles: readonly number[] = ANGLES): Figure[] {
  const taken = new Set<string>();
  const take = (cubes: readonly Cube[]) => {
    taken.add(canonical(cubes).key);
    taken.add(canonical(reflect(cubes)).key);
  };
  for (const f of chosen) take(f.cubes);
  const out: Figure[] = [];
  for (const k of kept) {
    if (taken.has(k.key) || !allCubesVisible(mirrored(k.cubes), angles)) continue;
    take(k.cubes);
    out.push({ id: figureId(chosen.length + out.length), cubes: k.cubes });
  }
  return out;
}

/** Whether the cubes form one face-connected piece. */
export function connected(cubes: readonly Cube[]): boolean {
  if (cubes.length === 0) return false;
  const seen = new Set<number>([0]);
  const stack = [0];
  while (stack.length > 0) {
    const i = stack.pop() as number;
    cubes.forEach((c, j) => {
      if (!seen.has(j) && faceNeighbours(cubes[i] as Cube, c)) {
        seen.add(j);
        stack.push(j);
      }
    });
  }
  return seen.size === cubes.length;
}
