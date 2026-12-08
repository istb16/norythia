import { describe, expect, it } from "vitest";
import {
  achiral,
  armLengths,
  armPath,
  canonical,
  chooseFigures,
  connected,
  enumerateFigures,
  planar,
  reflect,
  ROTATIONS,
  selfTouching,
  type GeneratorSpec,
} from "./figures.ts";
import { allCubesVisible, ANGLES, drawFigure, visibleCubes, type Cube } from "./projection.ts";

/** The frozen generator constants (tools/mental-rotation/rule.ts, GENERATOR); rule.test.ts and generate.test.ts tie them together. */
const SPEC: GeneratorSpec = { cubes: 10, arms: 4, armMin: 2, armMax: 5, armSum: 13, count: 12 };
const SEED = 132027;

const enumerated = enumerateFigures(SPEC);
const chosen = chooseFigures(enumerated.kept, SPEC, SEED, "figures");

describe("the figure generator (#13, Q4)", () => {
  it("has the 24 proper rotations, all distinct", () => {
    expect(ROTATIONS).toHaveLength(24);
    expect(new Set(ROTATIONS.map((m) => JSON.stringify(m))).size).toBe(24);
  });

  it("enumerates the arm lengths 2..5 that sum to 13", () => {
    const lengths = armLengths(SPEC);
    expect(lengths.every((l) => l.length === 4 && l.every((x) => x >= 2 && x <= 5) && l.reduce((s, x) => s + x, 0) === 13)).toBe(true);
    // Compositions of 13 into 4 parts of 2..5: the coefficient of x^13 in (x² + … + x⁵)⁴.
    expect(lengths).toHaveLength(40);
  });

  it("builds a path whose arms share their corner cube", () => {
    const path = armPath([3, 2, 2, 6], [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 0],
    ]);
    expect(path).toEqual([
      [0, 0, 0],
      [1, 0, 0],
      [2, 0, 0],
      [2, 1, 0],
      [2, 1, 1],
      [3, 1, 1],
      [4, 1, 1],
      [5, 1, 1],
      [6, 1, 1],
      [7, 1, 1],
    ]);
  });

  it("finds self-touching paths: a cube twice, or non-consecutive cubes sharing a face", () => {
    // A U-turn with a middle arm of 2 cubes puts the return arm against the first arm.
    const u = armPath([3, 2, 3, 2], [
      [1, 0, 0],
      [0, 1, 0],
      [-1, 0, 0],
      [0, 0, 1],
    ]);
    expect(selfTouching(u)).toBe(true);
    expect(selfTouching([[0, 0, 0], [1, 0, 0], [0, 0, 0]])).toBe(true);
    expect(selfTouching([[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]])).toBe(false);
  });

  it("canonicalises under the 24 rotations, and a planar figure is its own mirror image", () => {
    const l = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 1, 0]] as Cube[];
    const turned = l.map(([x, y, z]) => [-y, x, z] as Cube);
    expect(canonical(turned).key).toBe(canonical(l).key);
    expect(planar(l)).toBe(true);
    expect(achiral(l)).toBe(true);
    // A non-planar corner of three arms is chiral.
    const chiral = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]] as Cube[];
    expect(planar(chiral)).toBe(false);
    expect(achiral(chiral)).toBe(false);
  });

  it("counts every path and reason, and keeps only non-planar, chiral, visible forms", () => {
    // 40 length tuples × 6 × 4 × 4 × 4 directions.
    expect(enumerated.paths).toBe(40 * 6 * 64);
    expect(enumerated.forms).toBe(enumerated.planar + enumerated.achiral + enumerated.hidden + enumerated.kept.length);
    expect(enumerated.kept.length).toBeGreaterThanOrEqual(SPEC.count);
    const keys = enumerated.kept.map((k) => k.key);
    expect(keys).toEqual([...keys].sort());
  });

  it("chooses 12 chiral, non-planar, connected figures of 10 cubes, none equal to another or to a mirror under any rotation", () => {
    expect(chosen).toHaveLength(12);
    expect(chosen.map((f) => f.id)).toEqual(Array.from({ length: 12 }, (_, i) => `f${String(i + 1).padStart(2, "0")}`));
    const forms = new Set<string>();
    for (const f of chosen) {
      expect(f.cubes).toHaveLength(10);
      expect(connected(f.cubes)).toBe(true);
      expect(planar(f.cubes)).toBe(false);
      expect(achiral(f.cubes)).toBe(false);
      forms.add(canonical(f.cubes).key);
      forms.add(canonical(reflect(f.cubes)).key);
    }
    // 12 figures and 12 mirror images, all different.
    expect(forms.size).toBe(24);
  });

  it("shows every cube of every chosen figure at all 8 angles", () => {
    expect(ANGLES).toEqual([0, 45, 90, 135, 180, 225, 270, 315]);
    for (const f of chosen) expect(allCubesVisible(f.cubes)).toBe(true);
  });

  it("is a fixed output for the seed and salt (golden)", () => {
    expect(chosen.map((f) => f.cubes.map((c) => c.join(",")).join(";"))).toMatchInlineSnapshot(`
      [
        "0,0,0;0,0,1;0,0,2;0,0,3;0,0,4;0,1,0;0,1,4;0,2,0;0,3,0;1,3,0",
        "0,0,0;0,0,1;0,0,2;0,0,3;0,0,4;0,1,0;0,1,4;0,2,0;0,3,0;1,1,4",
        "0,0,0;0,0,1;0,0,2;0,0,3;0,1,3;0,2,3;0,3,3;0,4,3;0,4,4;1,0,0",
        "0,0,0;0,0,1;0,0,2;0,0,3;0,0,4;1,0,4;2,0,4;2,0,5;2,0,6;2,1,6",
        "0,0,0;0,0,1;0,0,2;0,0,3;0,1,0;0,2,0;1,0,3;1,2,0;2,0,3;2,2,0",
        "0,0,0;0,0,1;0,0,2;0,0,3;0,0,4;0,1,0;0,1,4;0,2,0;0,2,4;1,2,0",
        "0,0,0;0,0,1;0,0,2;0,1,0;0,2,0;1,2,0;2,2,0;3,2,0;4,2,0;4,3,0",
        "0,0,0;0,0,1;0,0,2;0,0,3;1,0,3;2,0,3;3,0,3;3,0,4;3,0,5;3,1,5",
        "0,0,0;0,0,1;0,0,2;0,0,3;0,1,0;0,2,0;0,3,0;1,3,0;2,3,0;2,3,1",
        "0,0,0;0,0,1;0,0,2;0,0,3;0,1,0;0,1,3;0,2,3;0,3,3;1,1,0;2,1,0",
        "0,0,0;0,0,1;0,0,2;0,0,3;0,0,4;0,1,0;1,1,0;2,1,0;2,2,0;2,3,0",
        "0,0,0;0,0,1;0,1,1;0,2,1;0,3,1;0,4,1;1,4,1;2,4,1;3,4,1;3,4,2",
      ]
    `);
  });

  it("refuses too few figures and a spec whose lengths do not add up", () => {
    expect(() => chooseFigures(enumerated.kept.slice(0, 3), SPEC, SEED, "figures")).toThrow(/only 3 figures/);
    expect(() => enumerateFigures({ ...SPEC, armSum: 12 })).toThrow(/sum to cubes \+ arms − 1/);
  });
});

describe("the drawing (#13)", () => {
  const f = (chosen[0] as { cubes: readonly Cube[] }).cubes;

  it("draws polygons of four corners with a shade per face axis, as SVG attributes only", () => {
    const polygons = drawFigure(f, 45);
    expect(polygons.length).toBeGreaterThan(10);
    for (const p of polygons) {
      expect(p.points.split(" ")).toHaveLength(4);
      expect(["x", "y", "z"]).toContain(p.shade);
      for (const xy of p.points.split(" ")) expect(xy).toMatch(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/);
    }
  });

  it("draws only faces toward the camera and not shared with a neighbour: a single cube shows 3 faces", () => {
    for (const angle of ANGLES) expect(drawFigure([[0, 0, 0]], angle)).toHaveLength(3);
    // Two cubes side by side: their shared faces are not drawn.
    // At 0°, +y and +z of both cubes and +x of the cube at x = 1 are visible: exactly 5 faces, painted cube by cube.
    expect(drawFigure([[0, 0, 0], [1, 0, 0]], 0).map((p) => p.shade)).toEqual(["y", "z", "x", "y", "z"]);
  });

  it("mirrors the figure for the mirrored alternative", () => {
    expect(drawFigure(f, 90, true)).toEqual(drawFigure(reflect(f), 90));
    expect(drawFigure(f, 90, true)).not.toEqual(drawFigure(f, 90));
  });

  it("finds a hidden cube: the middle of three cubes stacked toward the camera is still visible from above, a cube enclosed on all sides is not", () => {
    expect(visibleCubes([[0, 0, 0], [1, 0, 0], [2, 0, 0]], 0).every(Boolean)).toBe(true);
    const enclosed: Cube[] = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    expect(visibleCubes(enclosed, 0)[0]).toBe(false);
  });

  it("finds a cube hidden only at a non-zero angle, on the side the turn brings toward the camera", () => {
    // Enclosed except at +y. At 0° the camera (azimuth 30°) sees +x, +y, +z, so the open +y face shows.
    // Turned by +90°, the figure's −y side faces world +x: the camera sees the figure's +x, −y, +z, all covered.
    // Turned by 270° (or by −90°, the wrong sign), it sees −x, +y, +z again, and +y shows.
    const openY: Cube[] = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    expect(visibleCubes(openY, 0)[0]).toBe(true);
    expect(visibleCubes(openY, 90)[0]).toBe(false);
    expect(visibleCubes(openY, 270)[0]).toBe(true);
    expect(allCubesVisible(openY, [0, 270])).toBe(true);
    expect(allCubesVisible(openY, [0, 90])).toBe(false);
  });
});

describe("the drawing against a hand computation (#13)", () => {
  const rad = (d: number) => (d * Math.PI) / 180;
  const e = rad(25);
  const az = rad(30);
  const toward = [Math.cos(e) * Math.cos(az), Math.cos(e) * Math.sin(az), Math.sin(e)];
  const right = [-Math.sin(az), Math.cos(az), 0];
  const up = [-Math.sin(e) * Math.cos(az), -Math.sin(e) * Math.sin(az), Math.cos(e)];
  const dot = (a: number[], b: number[]) => (a[0] as number) * (b[0] as number) + (a[1] as number) * (b[1] as number) + (a[2] as number) * (b[2] as number);
  /** A figure-frame point turned by +angle about z (counter-clockwise seen from above) into the world. */
  const turn = (p: number[], angle: number) => {
    const t = rad(angle);
    return [Math.cos(t) * (p[0] as number) - Math.sin(t) * (p[1] as number), Math.sin(t) * (p[0] as number) + Math.cos(t) * (p[1] as number), p[2] as number];
  };
  const screen = (p: number[], angle: number) => {
    const w = turn(p, angle);
    return [dot(w, right), -dot(w, up)] as const;
  };
  const centroid = (points: string) => {
    const xy = points.split(" ").map((s) => s.split(",").map(Number));
    return [xy.reduce((s, q) => s + (q[0] as number), 0) / 4, xy.reduce((s, q) => s + (q[1] as number), 0) / 4] as const;
  };
  const near = (a: readonly number[], b: readonly number[]) => {
    expect(a[0]).toBeCloseTo(b[0] as number, 3);
    expect(a[1]).toBeCloseTo(b[1] as number, 3);
  };

  it("a single cube at 0°: the +x, +y and +z faces, each with its own axis's shade, at the hand-computed corners", () => {
    // At 0° the camera direction has positive x, y and z, so +x, +y and +z face it, in the order of the normals.
    expect(toward.every((x) => x > 0)).toBe(true);
    const polygons = drawFigure([[0, 0, 0]], 0);
    expect(polygons.map((p) => p.shade)).toEqual(["x", "y", "z"]);
    const corners = [
      // +x: the corners (0.5, y, z) with (y, z) = (−,−), (+,−), (+,+), (−,+).
      [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]],
      // +y: (x, 0.5, z) with (z, x) in the same order.
      [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]],
      // +z: (x, y, 0.5) with (x, y) in the same order.
      [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]],
    ];
    polygons.forEach((p, k) => {
      const got = p.points.split(" ").map((s) => s.split(",").map(Number));
      (corners[k] as number[][]).forEach((c, i) => near(got[i] as number[], screen(c, 0)));
    });
    // On screen: the +z face is above the centre, +x to the lower left and +y to the lower right.
    const [cx, cy, cz] = polygons.map((p) => centroid(p.points));
    expect(cz?.[1]).toBeLessThan(0);
    expect(cx?.[0]).toBeLessThan(0);
    expect(cx?.[1]).toBeGreaterThan(0);
    expect(cy?.[0]).toBeGreaterThan(0);
    expect(cy?.[1]).toBeGreaterThan(0);
  });

  it("a face's shade is its axis in the figure's frame at every angle, wherever the turn puts it on screen", () => {
    const normals = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
    for (const angle of ANGLES) {
      const polygons = drawFigure([[0, 0, 0]], angle);
      const facing = normals.filter((n) => dot(turn(n, angle), toward) > 0);
      expect(polygons.map((p) => p.shade)).toEqual(facing.map((n) => (["x", "y", "z"] as const)[n.findIndex((x) => x !== 0)]));
      polygons.forEach((p, k) => near(centroid(p.points), screen((facing[k] as number[]).map((x) => x / 2), angle)));
    }
  });

  it("paints far to near: two overlapping cubes end with the nearer cube's faces, and the turn decides which is nearer", () => {
    // Centred: cube A at x = −0.5, cube B at x = +0.5.
    const pair: Cube[] = [[0, 0, 0], [1, 0, 0]];
    for (const angle of ANGLES) {
      const polygons = drawFigure(pair, angle);
      const depthA = dot(turn([-0.5, 0, 0], angle), toward);
      const depthB = dot(turn([0.5, 0, 0], angle), toward);
      const nearer = depthB > depthA ? [0.5, 0, 0] : [-0.5, 0, 0];
      const last = polygons[polygons.length - 1] as { points: string; shade: string };
      // The last polygon is the nearer cube's top face.
      expect(last.shade).toBe("z");
      near(centroid(last.points), screen([nearer[0] as number, 0, 0.5], angle));
    }
    // At 90° the turn brings the figure's +x end to world +y, which is nearer the camera than world −y.
    const at90 = drawFigure(pair, 90);
    near(centroid((at90[at90.length - 1] as { points: string }).points), screen([0.5, 0, 0.5], 90));
    expect(screen([0.5, 0, 0], 90)[0]).toBeGreaterThan(0);
  });
});
