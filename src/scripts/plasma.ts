// Draws the tokamak cross-section (src/lib/plasma/tokamak.ts) as glowing ASCII on a canvas.
import {
  buildMap,
  emission,
  stepBlobs,
  surface,
  XPT,
  STRIKE_IN,
  STRIKE_OUT,
  type Blob,
  type CellMap,
} from '../lib/plasma/tokamak.ts';

type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
// a hydrogen plasma glows pink-violet: deep violet → purple → magenta → pink → white-hot
const DARK = ['#3a1452', '#6d2a9a', '#b03fc4', '#ec5fc8', '#ff9fdc', '#fff0fa'].map(hex);
// on paper: the same hues as ink, light to dark
const LIGHT = ['#dccbe8', '#b48ad0', '#8f45b4', '#a02a86', '#6c1460', '#2e0830'].map(hex);
const GLYPHS = ' .·:+*x#'; // no horizontal strokes, so gradients never read as stripes

const mixRamp = (stops: RGB[], e: number): RGB => {
  const x = Math.max(0, Math.min(0.9999, e)) * (stops.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const a = stops[i]!;
  const b = stops[i + 1]!;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
};
const rgb = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

export function start(root: HTMLElement): void {
  const canvas = root.querySelector('canvas')!;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const readout = document.querySelector<HTMLElement>('[data-plasma-readout]');
  let lastTick = -1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDark = () => {
    const th = document.documentElement.dataset.theme;
    return th ? th === 'dark' : !matchMedia('(prefers-color-scheme: light)').matches;
  };

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let blobs: Blob[] = [];
  let t = 0;

  let map: CellMap | undefined;
  let stops = DARK;
  let dark = true;
  let font = 'monospace';
  let fs = 11;
  let cw = 6.6;
  let ch = 12.8;
  let ox = 0;
  let oy = 0;
  let narrow = false;
  let muted = '#7d7b74';

  const layout = () => {
    const W = innerWidth;
    const H = innerHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    narrow = W < 820;
    const head = (document.querySelector('.site-head')?.getBoundingClientRect().bottom ?? 60) + 4;
    const textTop = document.querySelector('.intro')?.getBoundingClientRect().top ?? H * 0.6;
    const r = narrow
      ? { x: 0, y: head, w: W, h: Math.max(220, textTop - head - 16) }
      : { x: W * 0.4, y: head, w: W * 0.52, h: H - head - 20 };
    fs = narrow ? 8 : Math.max(9, Math.min(13, Math.round(r.h / 64)));
    cw = fs * 0.6;
    ch = fs * 1.16;
    const cols = Math.floor(r.w / cw);
    const rows = Math.floor(r.h / ch);
    map = buildMap(cols, rows, cw / ch);
    ox = r.x + (r.w - cols * cw) / 2;
    oy = r.y + (r.h - rows * ch) / 2;
    dark = isDark();
    stops = dark ? DARK : LIGHT;
    font = getComputedStyle(document.body).fontFamily;
    muted = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim() || muted;
  };

  // pixel centre of the cell containing the world point (R, Z)
  const px = (R: number, Z: number): [number, number] => {
    const [i, j] = map!.toCell(R, Z);
    return [ox + (i + 0.5) * cw, oy + (j + 0.5) * ch];
  };

  // figure label: hairline leader from the feature, a dot on it, text past the end of the line
  const label = (at: [number, number], dx: number, dy: number, text: string, alpha: number) => {
    const [x, y] = px(at[0], at[1]);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = muted;
    ctx.fillStyle = muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = dx < 0 ? 'right' : 'left';
    ctx.fillText(text, x + dx + (dx < 0 ? -6 : 6), y + dy);
    ctx.globalAlpha = 1;
  };

  const annotate = () => {
    const a = dark ? 0.6 : 0.75;
    ctx.font = `11px ${font}`;
    ctx.textBaseline = 'middle';
    label(surface(1.02, 2.45), -70, -26, 'separatrix', a);
    label([XPT[0] - 0.02, XPT[1]], -70, 0, 'x-point', a);
    label(STRIKE_IN, -46, 0, 'inner target', a);
    label(STRIKE_OUT, 46, 0, 'outer target', a);
    let b: Blob | undefined;
    for (const c of blobs) if (!b || c.life > b.life) b = c;
    if (b && b.life > 0.35) label(surface(b.rho, b.theta), 44, -22, 'filament', a * Math.min(1, (b.life - 0.35) * 3));
  };

  const put = (i: number, j: number, c: string, color: string) => {
    ctx.fillStyle = color;
    ctx.fillText(c, ox + (i + 0.5) * cw, oy + (j + 0.5) * ch);
  };

  const draw = () => {
    if (!map) return;
    const { cols, rows, rho, theta, leg, legU, dither, axis } = map;
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    // soft pink glow behind the plasma
    const gx = ox + (axis[0] + 0.5) * cw;
    const gy = oy + (axis[1] + 0.5) * ch;
    const gr = Math.min(cols * cw, rows * ch * 0.6) * 0.42;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, rgb(mixRamp(stops, 0.6), dark ? 0.13 : 0.08));
    g.addColorStop(1, rgb(mixRamp(stops, 0.6), 0));
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(1, 1.6);
    ctx.translate(-gx, -gy);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.font = `${fs}px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const spark = 0.7 + 0.3 * Math.sin(t * 9) * Math.sin(t * 4.3);

    const L = GLYPHS.length - 1;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        let e = 0;
        const r = rho[k]!;
        if (!Number.isNaN(r)) e = emission(r, theta[k]!, t, blobs);
        const lb = leg[k]!;
        if (lb > 0.05) {
          // divertor legs: heat streams down to the targets, which flicker where it lands
          const u = legU[k]!;
          const stream = Math.pow(0.5 + 0.5 * Math.cos(14 * u - t * 4), 4);
          const strike = u > 0.9 ? (0.35 + 0.3 * rnd()) * spark : 0;
          e = Math.max(e, lb * (0.5 + 0.2 * u + 0.25 * stream + strike));
        }
        // quantise with a fixed per-cell dither, so smooth gradients become grain, not bands
        // (much less on the legs, which should read as continuous streams)
        const gi = Math.max(0, Math.min(L, Math.round(e * L + dither[k]! * (lb > 0.3 ? 0.25 : 0.85))));
        if (gi === 0) continue;
        put(i, j, GLYPHS[gi]!, rgb(mixRamp(stops, e)));
      }

    if (!narrow) annotate();

    const tick = Math.floor(t * 4);
    if (readout && tick !== lastTick) {
      lastTick = tick;
      const n = blobs.length;
      readout.textContent = `t ${t.toFixed(2).padStart(6, '0')} s · ${n} filament${n === 1 ? '' : 's'} in the sol`;
    }
  };

  const restart = () => {
    layout();
    draw();
  };

  document.fonts.ready.then(() => {
    if (reduce) t = 6;
    restart();
    new MutationObserver(restart).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', restart);
    let rt = 0;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = window.setTimeout(restart, 150);
    });
    if (reduce) return;
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / 30 - 1) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 30;
      last = now;
      t += dt;
      blobs = stepBlobs(blobs, dt, rnd);
      draw();
    };
    const run = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', run);
    run();
  });
}
