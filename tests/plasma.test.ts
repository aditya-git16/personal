// Checks on the homepage tokamak drawing (src/lib/plasma/tokamak.ts).
import { describe, expect, it } from 'vitest';
import { SHAPE, XPT, surface, buildMap, emission, noise, stepBlobs, type Blob } from '../src/lib/plasma/tokamak.ts';

describe('flux-surface geometry', () => {
  it('has the stated elongation and a pointed lower end at the X-point', () => {
    const top = surface(1, Math.PI / 2);
    const bottom = surface(1, -Math.PI / 2);
    expect(top[1]).toBeCloseTo(SHAPE.kappa, 12);
    expect(bottom[1]).toBeCloseTo(-SHAPE.kappaLow, 12);
    expect(bottom).toEqual(XPT);
  });

  it('is D-shaped: top and bottom shifted inboard by the triangularity', () => {
    expect(surface(1, Math.PI / 2)[0]).toBeCloseTo(-Math.sin(SHAPE.delta), 12);
    expect(surface(1, -Math.PI / 2)[0]).toBeCloseTo(-Math.sin(SHAPE.deltaLow), 12);
  });

  it('applies a Shafranov shift: inner surfaces sit outboard of the edge centre', () => {
    const centre = (r: number) => (surface(r, 0)[0] + surface(r, Math.PI)[0]) / 2;
    expect(centre(0.2)).toBeGreaterThan(centre(1));
    expect(centre(1)).toBeCloseTo(0, 12);
  });
});

describe('rasterised map', () => {
  const m = buildMap(60, 64, 0.517);

  it('gives every cell of the plasma a flux label, and none below the X-point', () => {
    const [, xj] = m.toCell(...XPT);
    let inside = 0;
    for (let j = 0; j < m.rows; j++)
      for (let i = 0; i < m.cols; i++) {
        const r = m.rho[j * m.cols + i]!;
        if (j > xj) expect(Number.isNaN(r)).toBe(true);
        else if (r < 1) inside++;
      }
    expect(inside).toBeGreaterThan(600);
  });

  it('has two divertor legs that brighten towards the targets', () => {
    const onLeg = Array.from(m.leg).map((b, k) => [b, m.legU[k]!] as const).filter(([b]) => b > 0.3);
    expect(onLeg.length).toBeGreaterThan(20); // visibly lit cells along both legs
    expect(Math.max(...onLeg.map(([, u]) => u))).toBeGreaterThan(0.9);
  });

  it('dithers by less than half a level either way', () => {
    for (const d of m.dither) expect(Math.abs(d)).toBeLessThanOrEqual(0.5);
  });
});

describe('emission', () => {
  it('is brightest in the core and falls off across the separatrix', () => {
    const avg = (r: number) => {
      let s = 0;
      for (let k = 0; k < 64; k++) s += emission(r, (k / 64) * 2 * Math.PI, 0, []);
      return s / 64;
    };
    expect(avg(0.05)).toBeGreaterThan(avg(0.5));
    expect(avg(0.5)).toBeGreaterThan(avg(0.97));
    expect(avg(0.97)).toBeGreaterThan(avg(1.15));
    for (const r of [0, 0.3, 0.9, 1.1]) for (const t of [0, 1, 2]) expect(emission(r, t, 3.3, [])).toBeLessThanOrEqual(1);
  });
});

describe('details', () => {
  it('turbulence noise wraps cleanly round the torus', () => {
    for (const y of [0.3, 2.7, 5.1]) expect(noise(14, y, 14)).toBeCloseTo(noise(0, y, 14), 12);
    for (let x = 0; x < 14; x += 0.37) expect(Math.abs(noise(x, 1.3, 14))).toBeLessThanOrEqual(1);
  });

  it('filaments move outward, fade and are removed', () => {
    let blobs: Blob[] = [{ theta: 0, rho: 1, life: 1 }];
    const never = () => 1;
    blobs = stepBlobs(blobs, 0.5, never);
    expect(blobs[0]!.rho).toBeGreaterThan(1);
    expect(blobs[0]!.life).toBeLessThan(1);
    for (let i = 0; i < 20; i++) blobs = stepBlobs(blobs, 0.5, never);
    expect(blobs).toHaveLength(0);
  });

});
