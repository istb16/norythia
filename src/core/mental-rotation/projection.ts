/**
 * The drawing of NORYTHIA's cube figures (#13): a fixed orthographic oblique
 * camera, a rotation about the vertical axis (z), back-face removal, cubes
 * painted far to near, and one shade per face axis. Pure arithmetic; the
 * output is SVG polygon attributes only (no style), so the app maps a shade
 * to an `--item-*` token that is the same in both colour schemes. Also the
 * visibility test of the generator: whether every cube shows some face.
 */

/** A cube by the integer coordinates of its centre; z is vertical. */
export type Cube = readonly [number, number, number];

/** The camera: elevation above the horizontal and azimuth about z, in degrees. Ours, fixed with the generator. */
export const CAMERA = Object.freeze({ elevationDeg: 25, azimuthDeg: 30 });

/** The rotation angles of the source (degrees about the vertical axis). */
export const ANGLES = Object.freeze([0, 45, 90, 135, 180, 225, 270, 315]);

type Vec = [number, number, number];

const rad = (deg: number) => (deg * Math.PI) / 180;
const dot = (a: readonly number[], b: readonly number[]) => (a[0] as number) * (b[0] as number) + (a[1] as number) * (b[1] as number) + (a[2] as number) * (b[2] as number);

/** The unit vector toward the camera, and the screen's right and up vectors, in world coordinates. */
export function cameraFrame(camera: { elevationDeg: number; azimuthDeg: number } = CAMERA): { toward: Vec; right: Vec; up: Vec } {
  const e = rad(camera.elevationDeg);
  const a = rad(camera.azimuthDeg);
  return {
    toward: [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)],
    right: [-Math.sin(a), Math.cos(a), 0],
    up: [-Math.sin(e) * Math.cos(a), -Math.sin(e) * Math.sin(a), Math.cos(e)],
  };
}

/** A world vector expressed in the figure's frame when the figure is turned by `angleDeg` about z (the inverse turn). */
function toFigure(v: Vec, angleDeg: number): Vec {
  const t = rad(-angleDeg);
  return [Math.cos(t) * v[0] - Math.sin(t) * v[1], Math.sin(t) * v[0] + Math.cos(t) * v[1], v[2]];
}

/** The figure's cubes reflected in the plane x = 0 (the mirrored alternative). */
export function mirrored(cubes: readonly Cube[]): Cube[] {
  return cubes.map(([x, y, z]) => [-x, y, z] as const);
}

/** The cubes moved so that the mean of their centres is the origin. */
export function centred(cubes: readonly Cube[]): Vec[] {
  const n = cubes.length;
  const m = [0, 1, 2].map((k) => cubes.reduce((s, c) => s + (c[k] as number), 0) / n);
  return cubes.map((c) => [c[0] - (m[0] as number), c[1] - (m[1] as number), c[2] - (m[2] as number)]);
}

/** The six face normals in a fixed order: −x, +x, −y, +y, −z, +z. */
const NORMALS: readonly Vec[] = [
  [-1, 0, 0],
  [1, 0, 0],
  [0, -1, 0],
  [0, 1, 0],
  [0, 0, -1],
  [0, 0, 1],
];
const AXES = ["x", "y", "z"] as const;
export type Shade = (typeof AXES)[number];

/** The four corners of the face of a unit cube at `c` with normal `n`, in order around the face. */
function faceCorners(c: Vec, n: Vec): Vec[] {
  const k = n.findIndex((x) => x !== 0);
  const i = (k + 1) % 3;
  const j = (k + 2) % 3;
  const out: Vec[] = [];
  for (const [si, sj] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ] as const) {
    const p: Vec = [c[0], c[1], c[2]];
    p[k] = (p[k] as number) + 0.5 * (n[k] as number);
    p[i] = (p[i] as number) + si;
    p[j] = (p[j] as number) + sj;
    out.push(p);
  }
  return out;
}

/** Whether the ray `from + t·dir`, t > 0, passes through the unit cube at `c` (slab test). */
function rayHitsCube(from: Vec, dir: Vec, c: Vec): boolean {
  let lo = 1e-9;
  let hi = Infinity;
  for (let k = 0; k < 3; k++) {
    const min = (c[k] as number) - 0.5;
    const max = (c[k] as number) + 0.5;
    const o = from[k] as number;
    const d = dir[k] as number;
    if (d === 0) {
      if (o <= min || o >= max) return false;
      continue;
    }
    let t0 = (min - o) / d;
    let t1 = (max - o) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    lo = Math.max(lo, t0);
    hi = Math.min(hi, t1);
    if (!(lo < hi)) return false;
  }
  return true;
}

/** The fractions of a face's side at which visibility is sampled (5 × 5 interior points). */
const SAMPLES = [0.1, 0.3, 0.5, 0.7, 0.9];

/**
 * For each cube, whether some point of one of its faces can be seen when the
 * figure is turned by `angleDeg` about z: a face facing the camera, and at
 * least one of 25 interior sample points from which the ray toward the camera
 * meets no other cube. The test is made in the figure's frame, where the
 * cubes are axis-aligned.
 */
export function visibleCubes(cubes: readonly Cube[], angleDeg: number, camera = CAMERA): boolean[] {
  const pts = centred(cubes);
  const toward = toFigure(cameraFrame(camera).toward, angleDeg);
  return pts.map((c, ci) =>
    NORMALS.some((n) => {
      if (dot(n, toward) <= 0) return false;
      const [p0, p1, , p3] = faceCorners(c, n) as [Vec, Vec, Vec, Vec];
      for (const u of SAMPLES) {
        for (const v of SAMPLES) {
          const p: Vec = [0, 1, 2].map((k) => (p0[k] as number) + u * ((p1[k] as number) - (p0[k] as number)) + v * ((p3[k] as number) - (p0[k] as number))) as Vec;
          if (!pts.some((other, oi) => oi !== ci && rayHitsCube(p, toward, other))) return true;
        }
      }
      return false;
    }),
  );
}

/** Whether every cube shows some face at every angle of `angles`. */
export function allCubesVisible(cubes: readonly Cube[], angles: readonly number[] = ANGLES, camera = CAMERA): boolean {
  return angles.every((angle) => visibleCubes(cubes, angle, camera).every(Boolean));
}

/** One polygon of a drawing: the SVG `points` attribute and the face's axis, which picks its shade. */
export interface Polygon {
  readonly points: string;
  readonly shade: Shade;
}

const fmt = (x: number) => {
  const r = Math.round(x * 1e4) / 1e4;
  return Object.is(r, -0) ? "0" : String(r);
};

/**
 * The SVG polygons of a figure turned by `angleDeg` about z (mirrored first
 * when asked), in painting order: cubes far to near by the depth of their
 * centre, and each cube's faces that face the camera and are not shared with
 * a neighbour. Screen coordinates in cube units, y downward.
 */
export function drawFigure(cubes: readonly Cube[], angleDeg: number, mirror = false, camera = CAMERA): Polygon[] {
  const shown = mirror ? mirrored(cubes) : cubes;
  const pts = centred(shown);
  const frame = cameraFrame(camera);
  const toward = toFigure(frame.toward, angleDeg);
  const right = toFigure(frame.right, angleDeg);
  const up = toFigure(frame.up, angleDeg);
  const occupied = new Set(shown.map((c) => c.join(",")));
  const order = pts.map((c, i) => ({ i, depth: dot(c, toward) })).sort((a, b) => a.depth - b.depth || a.i - b.i);
  const out: Polygon[] = [];
  for (const { i } of order) {
    const c = pts[i] as Vec;
    const cube = shown[i] as Cube;
    NORMALS.forEach((n) => {
      if (dot(n, toward) <= 0) return;
      if (occupied.has([cube[0] + n[0], cube[1] + n[1], cube[2] + n[2]].join(","))) return;
      const points = faceCorners(c, n)
        .map((p) => `${fmt(dot(p, right))},${fmt(-dot(p, up))}`)
        .join(" ");
      out.push({ points, shade: AXES[n.findIndex((x) => x !== 0)] as Shade });
    });
  }
  return out;
}
