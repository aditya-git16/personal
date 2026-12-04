// npm run favicon — regenerates public/favicon.svg and public/apple-touch-icon.png from the homepage plasma.
// A halftone of the same emission model and colour ramp, so the icon is the hero in miniature.
import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { buildMap, emission } from '../src/lib/plasma/tokamak.ts';
// halftone: the homepage plasma sampled on a coarse grid, one dot per cell, sized and coloured by its light
const m = buildMap(21, 27, 1);
const stops = ['#3a1452', '#6d2a9a', '#b03fc4', '#ec5fc8', '#ff9fdc', '#fff0fa'];
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = (e: number) => {
  const x = Math.max(0, Math.min(0.9999, e)) * (stops.length - 1);
  const i = Math.floor(x), f = x - i;
  const a = hex(stops[i]!), b = hex(stops[i + 1]!);
  return `rgb(${a.map((v, c) => Math.round(v + (b[c]! - v) * f)).join(',')})`;
};
// the plasma body only (no divertor legs): collect lit cells, then centre their bounding box in the tile
const lit: [number, number, number][] = [];
for (let j = 0; j < m.rows; j++)
  for (let i = 0; i < m.cols; i++) {
    const k = j * m.cols + i;
    const r = m.rho[k]!;
    if (Number.isNaN(r)) continue;
    const e = emission(r, m.theta[k]!, 0.8, []);
    if (e >= 0.1) lit.push([i, j, e]);
  }
const i0 = Math.min(...lit.map((c) => c[0])), i1 = Math.max(...lit.map((c) => c[0]));
const j0 = Math.min(...lit.map((c) => c[1])), j1 = Math.max(...lit.map((c) => c[1]));
const pitch = 52 / (j1 - j0 + 1);
const x0 = 32 - ((i1 - i0 + 1) * pitch) / 2 - i0 * pitch;
const y0 = 32 - ((j1 - j0 + 1) * pitch) / 2 - j0 * pitch;
let dots = '';
for (const [i, j, e] of lit) {
  const rad = pitch * (0.14 + 0.36 * Math.sqrt(e));
  dots += `<circle cx="${(x0 + (i + 0.5) * pitch).toFixed(2)}" cy="${(y0 + (j + 0.5) * pitch).toFixed(2)}" r="${rad.toFixed(2)}" fill="${ramp(e)}"/>`;
}
const [ai, aj] = m.axis;
const gx = x0 + (ai + 0.5) * pitch, gy = y0 + (aj + 0.5) * pitch;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<defs><radialGradient id="h" cx="${(gx / 64).toFixed(3)}" cy="${(gy / 64).toFixed(3)}" r="0.42"><stop offset="0" stop-color="#ec5fc8" stop-opacity="0.32"/><stop offset="1" stop-color="#ec5fc8" stop-opacity="0"/></radialGradient></defs>
<rect width="64" height="64" rx="14" fill="#0b0c10"/>
<rect width="64" height="64" rx="14" fill="url(#h)"/>
${dots}
</svg>
`;
fs.writeFileSync('public/favicon.svg', svg);
fs.writeFileSync('public/apple-touch-icon.png', new Resvg(svg, { fitTo: { mode: 'width', value: 180 } }).render().asPng());
console.log('wrote public/favicon.svg and public/apple-touch-icon.png');
