// Checks on the homepage island: shared camera maths, and that the baked atlas matches it.
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { BAKE, CAM, MAT, SEAT_COIL, TOK, onPool, project, ray } from '../src/lib/island/scene.ts';

describe('camera', () => {
  it('casts rays that project back to their own pixel', () => {
    for (const [x, y] of [[0, 0], [160, 150], [359, 12], [75, 301]] as const) {
      const d = ray(x, y);
      expect(Math.hypot(...d)).toBeCloseTo(1, 12);
      const p = project([CAM.eye[0] + 9 * d[0], CAM.eye[1] + 9 * d[1], CAM.eye[2] + 9 * d[2]]);
      expect(p[0]).toBeCloseTo(x, 8);
      expect(p[1]).toBeCloseTo(y, 8);
    }
  });

  it('finds the pool surface under a pixel', () => {
    const [x, y] = project([0.4, 0, 2.6]);
    const hit = onPool(x, y)!;
    expect(hit[0]).toBeCloseTo(0.4, 8);
    expect(hit[1]).toBeCloseTo(2.6, 8);
  });
});

describe('baked atlas', async () => {
  const { data, info } = await sharp('src/assets/island.webp').raw().toBuffer({ resolveWithObject: true });
  const code = (x: number, y: number) =>
    data[((BAKE.h + Math.floor(y)) * info.width + Math.floor(x)) * info.channels + 2]!;

  it('is four panels of the size the shader expects', () => {
    expect([info.width, info.height]).toEqual([BAKE.w * 2, BAKE.h * 2]);
  });

  it('shows the machine, the pool and empty sky where the camera puts them (else: npm run island)', () => {
    expect(code(...project(TOK.c))).toBe(MAT.solenoid);
    expect(code(...project([0.4, 0, 2.6]))).toBeGreaterThanOrEqual(MAT.POOL);
    expect(code(2, 2)).toBe(MAT.none);
    const [x, y] = project(SEAT_COIL);
    expect([0, 1, 2, 3].some((dy) => code(x, y + dy) === MAT.coil)).toBe(true);
  });
});
