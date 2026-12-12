// A tokamak plasma in poloidal cross-section, for the favicon.
// Geometry: Miller-type nested flux surfaces R = Δ(ρ) + ρ·cos(θ + δρ·sin θ), Z = κρ·sin θ, with a
// Shafranov shift Δ(ρ) = Δ0(1 − ρ²) pushing the inner surfaces outboard and separate upper and
// lower shaping (a single-null plasma is pointed at the bottom, where two divertor legs run from the
// X-point down to the targets).
// The picture is drawn only with brightness: a hot core, smooth turbulence that is sheared and grows
// towards the edge, a thin scrape-off-layer halo, glowing divertor legs, and filaments ("blobs")
// leaving the edge. No outline characters, so the silhouette stays smooth.
// Pure functions; drawn by scripts/favicon.ts; the homepage island (src/scripts/island.ts) uses its filaments.

export const SHAPE = { kappa: 1.7, delta: 0.5, kappaLow: 1.9, deltaLow: 0.7, shift: 0.22 };
const TAU = Math.PI * 2;

/** Point (R, Z) on the flux surface ρ at poloidal angle θ. */
export function surface(rho: number, theta: number): [number, number] {
  const low = Math.sin(theta) < 0;
  const kappa = low ? SHAPE.kappaLow : SHAPE.kappa;
  const delta = (low ? SHAPE.deltaLow : SHAPE.delta) * rho;
  return [SHAPE.shift * (1 - rho * rho) + rho * Math.cos(theta + delta * Math.sin(theta)), kappa * rho * Math.sin(theta)];
}

// divertor: the X-point at the bottom of the last closed surface, legs down to an inner and an outer target
export const XPT: [number, number] = surface(1, -Math.PI / 2);
export const STRIKE_IN: [number, number] = [XPT[0] - 0.36, XPT[1] - 0.78];
export const STRIKE_OUT: [number, number] = [XPT[0] + 0.42, XPT[1] - 0.84];

/** The world box the picture occupies (R, Z). */
export const BOX = { Rmin: -1.3, Rmax: 1.38, Zmin: STRIKE_OUT[1] - 0.14, Zmax: 2.05 };

export interface CellMap {
  cols: number;
  rows: number;
  rho: Float32Array; // flux label per cell (NaN where no surface passes, e.g. below the X-point)
  theta: Float32Array;
  leg: Float32Array; // brightness of a divertor leg through this cell, 0..1 (0 off the legs)
  legU: Float32Array; // position along that leg, 0 at the X-point, 1 at the target
  dither: Float32Array; // fixed per-cell offset in [−0.5, 0.5), breaks smooth gradients into grain
  toCell: (R: number, Z: number) => [number, number];
  axis: [number, number]; // cell at the centre of the plasma body (for the glow)
}

/** Rasterise the geometry onto a cols×rows grid of cells whose width/height ratio is `aspect`. */
export function buildMap(cols: number, rows: number, aspect: number): CellMap {
  const n = cols * rows;
  const rho = new Float32Array(n).fill(NaN);
  const theta = new Float32Array(n).fill(NaN);
  const leg = new Float32Array(n);
  const legU = new Float32Array(n);
  const dither = new Float32Array(n);
  // uniform scale: a cell is `sx` world units wide and `sx / aspect` tall
  const sx = Math.max((BOX.Rmax - BOX.Rmin) / cols, ((BOX.Zmax - BOX.Zmin) * aspect) / rows);
  const sz = sx / aspect;
  const cx = (cols - (BOX.Rmax - BOX.Rmin) / sx) / 2;
  const cz = (rows - (BOX.Zmax - BOX.Zmin) / sz) / 2;
  const fcell = (R: number, Z: number): [number, number] => [cx + (R - BOX.Rmin) / sx, cz + (BOX.Zmax - Z) / sz];
  const toCell = (R: number, Z: number): [number, number] => {
    const [fi, fj] = fcell(R, Z);
    return [Math.floor(fi), Math.floor(fj)];
  };
  const toWorld = (i: number, j: number): [number, number] => [BOX.Rmin + (i + 0.5 - cx) * sx, BOX.Zmax - (j + 0.5 - cz) * sz];

  // (ρ, θ) per cell: forward sampling, keeping the sample nearest each cell centre
  const best = new Float32Array(n).fill(Infinity);
  const nr = Math.max(100, rows * 3);
  const nt = Math.max(500, (cols + rows) * 9);
  for (let a = 0; a <= nr; a++) {
    const r = (a / nr) * 1.25;
    for (let b = 0; b < nt; b++) {
      const t = (b / nt) * TAU - Math.PI;
      const [fi, fj] = fcell(...surface(r, t));
      const i = Math.floor(fi);
      const j = Math.floor(fj);
      if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
      const k = j * cols + i;
      const d = (fi - i - 0.5) ** 2 + (fj - j - 0.5) ** 2;
      if (d < best[k]!) {
        best[k] = d;
        rho[k] = r;
        theta[k] = t;
      }
    }
  }

  // below the X-point only the legs shine: brightness falls off with distance from each leg's axis
  const seg = (p: [number, number], q: [number, number], R: number, Z: number) => {
    const dx = q[0] - p[0];
    const dz = q[1] - p[1];
    const u = Math.max(0, Math.min(1, ((R - p[0]) * dx + (Z - p[1]) * dz) / (dx * dx + dz * dz)));
    return [Math.hypot(R - p[0] - u * dx, Z - p[1] - u * dz), u] as const;
  };
  let s = 7;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      s = (s * 16807) % 2147483647;
      dither[k] = s / 2147483647 - 0.5;
      const [R, Z] = toWorld(i, j);
      if (Z < XPT[1]) rho[k] = NaN;
      if (Z > XPT[1] + 0.15) continue;
      for (const tgt of [STRIKE_IN, STRIKE_OUT]) {
        const [d, u] = seg(XPT, tgt, R, Z);
        const b = Math.exp(-((d / (0.6 * sx)) ** 2));
        if (b > leg[k]!) {
          leg[k] = b;
          legU[k] = u;
        }
      }
    }

  return { cols, rows, rho, theta, leg, legU, dither, toCell, axis: toCell(0.08, 0) };
}

// smooth value noise, for turbulence that looks like eddies rather than stripes
const hash = (x: number, y: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
const smooth = (f: number) => f * f * (3 - 2 * f);
/** Value noise in [−1, 1], periodic in x with period `px` (so it wraps cleanly round the torus). */
export function noise(x: number, y: number, px: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const x0 = ((xi % px) + px) % px;
  const x1 = (x0 + 1) % px;
  const a = hash(x0, yi);
  const b = hash(x1, yi);
  const c = hash(x0, yi + 1);
  const d = hash(x1, yi + 1);
  return (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy) * 2 - 1;
}

export interface Blob {
  theta: number;
  rho: number;
  life: number;
}

/** Light emitted at (ρ, θ) at time t, 0..1: hot core, pedestal, sheared turbulence, halo, blobs. */
export function emission(rho: number, theta: number, t: number, blobs: Blob[]): number {
  let e: number;
  if (rho < 1) {
    const core = Math.pow(1 - rho * rho, 1.25);
    const ped = 1 / (1 + Math.exp((rho - 0.95) / 0.018));
    e = 0.3 * ped + 0.72 * core;
    // eddies drift poloidally, in opposite senses either side of a shear layer near the edge
    const drift = (rho - 0.82) * 0.55 * t;
    const u = (((theta / TAU + drift) % 1) + 1) % 1;
    const tur = 0.65 * noise(u * 14, rho * 7 + t * 0.05, 14) + 0.35 * noise(u * 29, rho * 15 - t * 0.08, 29);
    e *= 1 + (0.08 + 0.5 * rho * rho) * tur;
  } else {
    e = 0.14 * Math.exp(-(rho - 1) / 0.035); // scrape-off-layer halo
  }
  for (const b of blobs) {
    const dr = (rho - b.rho) / 0.03;
    let dt = theta - b.theta;
    dt -= TAU * Math.round(dt / TAU);
    dt /= 0.12; // stretched along the field
    e += 0.55 * b.life * Math.exp(-dr * dr - dt * dt);
  }
  return Math.max(0, Math.min(1, e));
}

/** Advance blobs; now and then launch one from the outboard edge. */
export function stepBlobs(blobs: Blob[], dt: number, rnd: () => number): Blob[] {
  for (const b of blobs) {
    b.rho += dt * 0.055;
    b.life -= dt * 0.33;
  }
  const alive = blobs.filter((b) => b.life > 0 && b.rho < 1.25);
  if (rnd() < dt * 0.5) alive.push({ theta: (rnd() - 0.5) * 1.7, rho: 0.99, life: 1 });
  return alive;
}
