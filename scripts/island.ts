// npm run island — ray-marches the fixed parts of the homepage island and packs them into src/assets/island.webp.
// The atlas is a 2×2 grid of BAKE-sized panels (see src/scripts/island.glsl.ts for the reader):
//   top left      light reaching the surface from the plasma, from the fall, from the moon
//   top right     light from the cyan, violet and orange crystals
//   bottom left   depth (two bytes), surface code
//   bottom right  surface tint, upward normal (crystals: phase of their pulse), fade to the background
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { BAKE, CAM, DEPTH_MAX, LIGHT_MAX, MAT, TOK, fallX, ray, type Vec3 } from '../src/lib/island/scene.ts';

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const ss = (a: number, b: number, v: number) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// --- noise
const hash = (x: number, y: number, z: number) => {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2146249080);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
const noise = (x: number, y: number, z: number) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const s = (f: number) => f * f * (3 - 2 * f);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  const face = (c: number) =>
    mix(
      mix(hash(i, j, k + c), hash(i + 1, j, k + c), u),
      mix(hash(i, j + 1, k + c), hash(i + 1, j + 1, k + c), u),
      v,
    );
  return mix(face(0), face(1), w);
};
const fbm = (x: number, y: number, z: number, octaves = 4) => {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < octaves; i++) {
    s += a * noise(x, y, z);
    [x, y, z] = [x * 2.03 + 7, y * 2.03 + 3, z * 2.03 + 5];
    a *= 0.5;
  }
  return s;
};
/** Boulders: distance to the nearest cell border, and a random number per cell. */
const boulder = (x: number, z: number): [number, number] => {
  const i = Math.floor(x);
  const k = Math.floor(z);
  let [b, b2, id] = [9, 9, 0];
  for (let a = -1; a < 2; a++)
    for (let c = -1; c < 2; c++) {
      const d = Math.hypot(x - i - a - hash(i + a, 1, k + c), z - k - c - hash(i + a, 2, k + c));
      if (d < b) [b2, b, id] = [b, d, hash(i + a, 3, k + c)];
      else if (d < b2) b2 = d;
    }
  return [b2 - b, id];
};

// --- shapes
const fallWidth = (z: number) => 0.27 + 0.15 * ss(0.6, 2.3, z);
const terrain = (x: number, z: number) => {
  const d = Math.hypot(x * 0.74, z + 0.75) + 0.22 * (noise(x * 1.3 + 9, 0, z * 1.3) - 0.5);
  let h = 2.02 - 0.68 * ss(1.5, 1.68, d) - 0.62 * ss(2.12, 2.3, d) - 0.98 * ss(2.8, 3.02, d); // three ledges
  const bed = 1 - ss(fallWidth(z), fallWidth(z) + 0.3, Math.abs(x - fallX(z)));
  const summit = 1 - ss(1.2, 1.6, d);
  const [edge, id] = boulder(x * 1.7 + 3, z * 1.7 + 1);
  h += (0.5 * id * ss(0, 0.3, edge) - 0.12 + 0.5 * (fbm(x * 2.2, 4, z * 2.2) - 0.47)) * (1 - bed) * (1 - 0.85 * summit);
  h -= 0.09 * bed;
  const pool = 1 - ss(0.8, 1.15, Math.hypot((x - 0.45) / 2.35, (z - 2.95) / 0.95));
  const shore = ss(2.7, 3.1, d);
  h = mix(h, -0.35, pool * shore) + shore * (1 - pool) * 0.34;
  return h - 1.6 * ss(4.0, 5.2, Math.hypot(x * 0.95, z));
};

interface Crystal { x: number; y: number; z: number; size: number; lean: number; hue: number; phase: number }
const crystals: Crystal[] = (
  [
    [-2.05, 0.35, 0.42, -0.3, 0], [-1.8, 0.55, 0.27, 0.35, 1], [-2.35, 0.6, 0.22, -0.6, 0], [1.75, 0.5, 0.36, 0.35, 1],
    [2.05, 0.8, 0.22, 0.6, 2], [2.55, 1.3, 0.42, 0.3, 0], [2.85, 1.55, 0.24, 0.7, 0], [1.2, 1.15, 0.2, -0.2, 2],
    [-1.5, 1.9, 0.26, -0.35, 1], [-2.7, 1.65, 0.3, -0.2, 0], [2.15, 2.05, 0.26, 0.3, 1], [0.95, 0.95, 0.16, 0.3, 0],
    [-2.9, 1.2, 0.18, 0.3, 2],
  ] as [number, number, number, number, number][]
).map(([x, z, size, lean, hue], i) => {
  // rooted at the lowest ground under its foot, so none of it hangs in the air
  const r = size * 0.3;
  const ground = Math.min(terrain(x, z), terrain(x + r, z), terrain(x - r, z), terrain(x, z + r), terrain(x, z - r));
  return { x, z, size, lean, hue, y: ground - 0.04, phase: (i * 0.618) % 1 };
});
const crystalDist = (x: number, y: number, z: number, c: Crystal) => {
  const py = y - c.y;
  const pz = z - c.z;
  let px = x - c.x;
  if (Math.abs(px) > 1 || Math.abs(pz) > 1 || Math.abs(py - 0.3) > 1.2) return 0.5;
  px -= py * c.lean;
  const q = Math.max(Math.abs(px), Math.abs(px) * 0.5 + Math.abs(pz) * 0.866);
  const taper = clamp((c.size * 1.5 - py) / (c.size * 0.6));
  return Math.max(q - c.size * 0.27 * taper, -py, py - c.size * 1.42) * 0.6;
};

const COILS = 14;
const STEP = (2 * Math.PI) / COILS;
const CRYSTAL0 = 100; // surface index of the first crystal while marching
const scene = (x: number, y: number, z: number): [number, number] => {
  let d = (y - terrain(x, z)) * 0.5;
  let m = MAT.rock;
  const take = (k: number, id: number) => {
    if (k < d) [d, m] = [k, id];
  };
  const X = x - TOK.c[0];
  const Y = y - TOK.c[1];
  const Z = z - TOK.c[2];
  const R = Math.hypot(X, Z);
  if (R < 2.3 && Math.abs(Y) < 1.4) {
    const phi = Math.atan2(X, Z);
    const at = Math.round((phi - STEP / 2) / STEP) * STEP + STEP / 2;
    if (Math.abs(at) > 0.95) {
      // toroidal field coils, the front ones cut away to show the plasma
      const q = Math.hypot(R * Math.cos(phi - at) - TOK.R - 0.04, Y / 1.42);
      take(Math.max(Math.abs(q - 0.62) - 0.055, Math.abs(R * Math.sin(phi - at)) - 0.055) * 0.72, MAT.coil);
    }
    take(Math.max(R - 0.3, Math.abs(Y) - 0.98) * 0.9, MAT.solenoid);
    take(Math.max(Math.abs(R - TOK.R - 0.03) - 0.62, Math.abs(Y + 0.97) - 0.07) * 0.9, MAT.base);
    take(Math.max(Math.abs(R - TOK.R + 0.02) - 0.3, Math.abs(Y + 0.83) - 0.05) * 0.9, MAT.target);
  }
  crystals.forEach((c, i) => take(crystalDist(x, y, z, c), CRYSTAL0 + i));
  return [d, m];
};
const normal = (x: number, y: number, z: number): Vec3 => {
  const e = 0.012;
  const f = (a: number, b: number, c: number) => scene(a, b, c)[0];
  const n: Vec3 = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};
const march = (o: Vec3, d: Vec3): [number, number] => {
  let t = 0;
  for (let i = 0; i < 170 && t < DEPTH_MAX - 1; i++) {
    const [q, m] = scene(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    if (q < 0.004 + t * 0.0003) return [t, m];
    t += Math.min(q, 0.45);
  }
  return [DEPTH_MAX, MAT.none];
};

// --- light
interface Hit { light: number[]; crystal: number[]; depth: number; code: number; tint: number; up: number; alpha: number }
const look = (o: Vec3, d: Vec3): Hit => {
  const [depth, m] = march(o, d);
  const hit: Hit = { light: [0, 0, 0], crystal: [0, 0, 0], depth, code: MAT.none, tint: 0, up: 0, alpha: 0 };
  if (m === MAT.none) return hit;
  const p: Vec3 = [o[0] + d[0] * depth, o[1] + d[1] * depth, o[2] + d[2] * depth];
  const n = normal(...p);
  hit.alpha = 1;
  hit.up = n[1] * 0.5 + 0.5;
  if (m >= CRYSTAL0) {
    const c = crystals[m - CRYSTAL0]!;
    hit.code = MAT.crystal + c.hue;
    hit.up = c.phase;
    hit.tint = (0.22 + 0.62 * clamp((p[1] - c.y) / (c.size * 1.4)) + 0.5 * clamp(n[0] * -0.6 + n[2] * 0.3)) / 2;
    return hit;
  }
  const lamp = (q: Vec3, power: number, wrap: number) => {
    const v: Vec3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const r2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    return (clamp((n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) / Math.sqrt(r2) + wrap) * power) / (0.25 + r2);
  };
  for (let i = 0; i < 5; i++) {
    const a = -1.3 + i * 0.65;
    hit.light[0]! += lamp([Math.sin(a) * 1.25, 3.0, TOK.c[2] + Math.cos(a) * 1.25], 0.3, 0.1);
  }
  for (const z of [1.0, 1.7, 2.4]) hit.light[1]! += lamp([fallX(z), terrain(fallX(z), z) + 0.4, z + 0.2], 0.1, 0.3);
  hit.light[2] = clamp(n[0] * -0.45 + n[1] * 0.65 + n[2] * 0.6);
  for (const c of crystals)
    hit.crystal[c.hue]! += lamp([c.x + c.size * c.lean, c.y + c.size * 0.9, c.z + 0.15], c.size * 0.2, 0.3);
  hit.code = m;
  hit.tint = 0.5;
  if (m === MAT.rock) {
    hit.tint = (0.65 + 0.7 * fbm(p[0] * 5, p[1] * 5, p[2] * 5, 3)) / 2;
    hit.alpha = 1 - ss(2.7, 4.3, Math.hypot(p[0] * 0.95, p[2]) + 1.5 * (noise(p[0] * 3, p[1] * 3, p[2] * 3) - 0.5));
  } else if (m === MAT.solenoid) hit.tint = Math.sin((p[1] - TOK.c[1]) * 34) > 0.5 ? 0.225 : 0.5; // windings
  return hit;
};

// --- render and pack
const { w, h } = BAKE;
const out = Buffer.alloc(w * 2 * h * 2 * 3);
const byte = (v: number) => Math.round(clamp(v) * 255);
const level = (v: number) => byte(Math.sqrt(v / LIGHT_MAX));
for (let j = 0; j < h; j++)
  for (let i = 0; i < w; i++) {
    const d = ray(i + 0.5, j + 0.5);
    const toPool = d[1] < 0 ? -CAM.eye[1] / d[1] : Infinity;
    let hit = look(CAM.eye, d);
    const px = CAM.eye[0] + d[0] * toPool;
    const pz = CAM.eye[2] + d[2] * toPool;
    if (toPool < hit.depth && Math.hypot(px * 0.95, pz) < 4.3 && pz > 1) {
      hit = look([px, 0.01, pz], [d[0], -d[1], d[2]]); // what the water mirrors
      hit.code += MAT.POOL;
    }
    if (hit.alpha === 0 && hit.code < MAT.POOL) hit = { light: [0, 0, 0], crystal: [0, 0, 0], depth: DEPTH_MAX, code: MAT.none, tint: 0, up: 0, alpha: 0 };
    const put = (col: number, row: number, rgb: number[]) => out.set(rgb, ((row * h + j) * w * 2 + col * w + i) * 3);
    const z = Math.round((hit.depth / DEPTH_MAX) * 65535);
    put(0, 0, hit.light.map(level));
    put(1, 0, hit.crystal.map(level));
    put(0, 1, [z >> 8, z & 0xf0, hit.code]); // 12 bits are enough, and the last four only cost bytes
    put(1, 1, [byte(hit.tint), byte(hit.up), byte(hit.alpha)]);
  }
mkdirSync('src/assets', { recursive: true });
const info = await sharp(out, { raw: { width: w * 2, height: h * 2, channels: 3 } })
  .webp({ lossless: true, exact: true, effort: 6 })
  .toFile('src/assets/island.webp');
console.log(`src/assets/island.webp  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(0)} kB`);
