// The homepage scene: a tokamak on a small rocky island, plasma spilling down the rock into a pool.
// The camera is fixed, so everything that never changes (rock, coils, how each light falls on them) is
// ray-marched once by scripts/island.ts and packed into src/assets/island.webp. Only what moves (plasma,
// fall, water, sparks) is computed live, by src/scripts/island.ts. Both sides share the numbers below.

export type Vec3 = [number, number, number];

/** Size in scene pixels of the baked picture, and the pixel the camera axis passes through. */
export const BAKE = { w: 360, h: 310, cx: 160, cy: 150 };
/** Tokamak: centre, major radius, minor radius, elongation. */
export const TOK = { c: [0, 3.0, -0.75] as Vec3, R: 1.12, a: 0.4, kappa: 1.5 };
export const DEPTH_MAX = 20;
/** Light levels are stored as sqrt(level / LIGHT_MAX). */
export const LIGHT_MAX = 4;
/** Surface codes in the atlas; a crystal is CRYSTAL + hue. POOL is added when seen mirrored in the pool. */
export const MAT = { none: 0, rock: 1, coil: 2, solenoid: 3, base: 4, target: 5, crystal: 6, POOL: 16 };
/** Crystal light: cyan, violet, orange. */
export const HUES: Vec3[] = [
  [0.22, 0.95, 1.1],
  [0.72, 0.3, 1.2],
  [1.25, 0.55, 0.16],
];

// --- camera
const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const eye: Vec3 = [0.5, 5.6, 9.9];
const fwd = norm([0 - eye[0], 1.72 - eye[1], 0 - eye[2]]);
const right = norm([-fwd[2], 0, fwd[0]]);
const up: Vec3 = [
  right[1] * fwd[2] - right[2] * fwd[1],
  right[2] * fwd[0] - right[0] * fwd[2],
  right[0] * fwd[1] - right[1] * fwd[0],
];
export const CAM = { eye, fwd, right, up, focal: 350.88 };

/** World point → baked-picture pixel. */
export function project(p: Vec3): [number, number] {
  const a: Vec3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
  const dot = (b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = dot(fwd);
  return [BAKE.cx + (dot(right) / z) * CAM.focal, BAKE.cy - (dot(up) / z) * CAM.focal];
}
/** Baked-picture position → unit view direction. */
export function ray(px: number, py: number): Vec3 {
  const x = (px - BAKE.cx) / CAM.focal;
  const y = -(py - BAKE.cy) / CAM.focal;
  return norm([
    fwd[0] + right[0] * x + up[0] * y,
    fwd[1] + right[1] * x + up[1] * y,
    fwd[2] + right[2] * x + up[2] * y,
  ]);
}
/** Where the view through a pixel meets the pool surface (y = 0), as [x, z]; undefined above the horizon. */
export function onPool(px: number, py: number): [number, number] | undefined {
  const d = ray(px, py);
  if (d[1] >= -1e-3) return undefined;
  const t = -eye[1] / d[1];
  return [eye[0] + d[0] * t, eye[2] + d[2] * t];
}

// --- the course of the plasma fall, from the foot of the machine to the pool
export const FALL = { z0: 0.35, z1: 3.1, impactZ: 2.35 };
export const fallX = (z: number) => -0.1 - 0.62 * Math.sin((z - 0.4) * 1.25);

// --- fixed points the sprites use
export const SEAT_COIL: Vec3 = [1.05, 3.93, -1.0];
export const SEAT_ROCK: Vec3 = [0.62, 0.56, 1.45];
