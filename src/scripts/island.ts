// Homepage background: a pixel-art tokamak on an island, with its plasma, fall, pool and spirits in motion.
// Geometry and fixed lighting come baked (scripts/island.ts); this file runs the clock, the sprites and WebGL.
import atlasUrl from '../assets/island.webp?url';
import { BAKE, FALL, SEAT_COIL, SEAT_ROCK, TOK, fallX, onPool, project } from '../lib/island/scene.ts';
import { stepBlobs, type Blob } from '../lib/plasma/tokamak.ts';
import { BLUR, BRIGHT, DOTS_F, DOTS_V, DOWN, FINAL, QUAD, SCENE } from './island.glsl.ts';

type RGB = [number, number, number];
interface Spark { x: number; y: number; vx: number; vy: number; g: number; life: number; fade: number; c: RGB }
interface Target { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }

const FPS = 30;
const MAX_BLOBS = 6;
const PINK: RGB = [1.3, 0.6, 1.1];
const CYAN: RGB = [0.5, 1.3, 1.4];
const AMBER: RGB = [1.5, 0.9, 0.4];
const CREAM: RGB = [1, 0.957, 0.925];
const SHADE: RGB = [0.79, 0.7, 0.82];
const INK: RGB = [0.137, 0.07, 0.188];

const SIT = ['..www..', '.wwwww.', '.wwwww.', '.wwwww.', '..wwww.', '.wwwww.', '.ws.ws.'];
const FLY = [
  ['...wwwww...', '..wwwwwww..', '..wwwwwww..', 'w.wwwwwww.w', 'wwwwwwwwwww', '.swwwwwwws.', '..swwwwws..', '...sw.ws...'],
  ['...wwwww...', '..wwwwwww..', '..wwwwwww..', '..wwwwwww..', '.wwwwwwwww.', 'wwwwwwwwwww', 'w.swwwwws.w', '...ws.sw...'],
];

const ease = (a: number, b: number, v: number) => {
  const x = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const rnd = Math.random;

function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)).join('\n');
    throw new Error(`island shader: ${gl.getProgramInfoLog(p)}\n${log}`);
  }
  const cache = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
    return cache.get(name)!;
  };
  return { p, at };
}

export async function start(root: HTMLElement): Promise<void> {
  const canvas = root.querySelector('canvas')!;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return; // the page is complete without the picture
  const img = new Image();
  img.src = atlasUrl;
  await img.decode();

  const float = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
  const readout = document.querySelector<HTMLElement>('[data-plasma-readout]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- GL objects (rebuilt if the browser drops the context)
  let pass: Record<'scene' | 'bright' | 'down' | 'blur' | 'final' | 'dots', ReturnType<typeof program>>;
  let atlas: WebGLTexture;
  let quad: WebGLVertexArrayObject;
  let dots: WebGLVertexArrayObject;
  let dotBuf: WebGLBuffer;
  let targets: Target[] = [];
  const texture = (filter: number) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const setup = () => {
    pass = {
      scene: program(gl, QUAD, SCENE),
      bright: program(gl, QUAD, BRIGHT),
      down: program(gl, QUAD, DOWN),
      blur: program(gl, QUAD, BLUR),
      final: program(gl, QUAD, FINAL),
      dots: program(gl, DOTS_V, DOTS_F),
    };
    atlas = texture(gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); // data, not a picture: bytes must survive
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img);
    quad = gl.createVertexArray();
    dots = gl.createVertexArray();
    dotBuf = gl.createBuffer();
    gl.bindVertexArray(dots);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
    targets = [];
  };
  const target = (w: number, h: number): Target => {
    const tex = texture(gl.LINEAR);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  };

  // --- layout: whole scene pixels, each a whole number of device pixels
  let cols = 0;
  let rows = 0;
  let scale = 1;
  let off: [number, number] = [0, 0];
  let stars: { x: number; y: number; b: number; s: number; p: number }[] = [];
  let seen = [0, 0];
  const at = (p: [number, number]): [number, number] => [p[0] + off[0], p[1] + off[1]];
  const layout = () => {
    const W = innerWidth;
    const H = innerHeight;
    seen = [W, H];
    const dpr = devicePixelRatio || 1;
    const narrow = W < 820;
    const head = document.querySelector('.site-head')?.getBoundingClientRect().bottom ?? 60;
    const text = document.querySelector('.intro')?.getBoundingClientRect().top ?? H * 0.6;
    const want = narrow ? Math.min(W / 285, Math.max(200, text - head) / 225) : Math.min(H / 300, W / 480);
    scale = Math.max(1, narrow ? Math.floor(want * dpr) : Math.round(want * dpr)) / dpr;
    cols = Math.ceil(W / scale);
    rows = Math.ceil(H / scale);
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.width = `${cols * scale}px`;
    canvas.style.height = `${rows * scale}px`;
    const cx = cols * (narrow ? 0.5 : 0.67);
    const cy = narrow ? (head + text) / 2 / scale - 22 : rows * 0.5;
    off = [Math.round(cx - BAKE.cx), Math.round(cy - BAKE.cy)];
    for (const t of targets) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    const [qw, qh] = [Math.ceil(cols / 4), Math.ceil(rows / 4)];
    targets = [target(cols, rows), target(cols, rows), target(cols, rows), target(qw, qh), target(qw, qh)];
    // stars, none in front of the island
    stars = [];
    for (let i = 0; i < (cols * rows) / 2600; i++) {
      const s = { x: rnd() * cols, y: rnd() * rows * 0.64, b: 0.2 + rnd() * 0.6, s: 0.4 + rnd() * 1.6, p: rnd() * 6.3 };
      if (Math.hypot((s.x - cx) / 155, (s.y - cy - 45) / 130) > 1) stars.push(s);
    }
  };

  // --- state
  let t = 0;
  let blobs: Blob[] = [];
  let sparks: Spark[] = [];
  let flareAt = 9; // next flare
  let flared = -99; // last flare
  const spirit = { x: -1, y: 0, vx: 0, vy: 0, puff: -99, next: 16, flip: 0 };
  const pointer = { x: -999, y: -999, stir: 0 };
  const motes = Array.from({ length: 54 }, () => ({
    x: (rnd() * 2 - 1) * 150, y: -95 + rnd() * 165, p: rnd() * 6.3, s: 0.5 + rnd(), up: 1.5 + rnd() * 4, big: rnd() > 0.8,
    c: [PINK, PINK, PINK, CYAN, CYAN, AMBER][Math.floor(rnd() * 6)]!,
  }));

  const emit = (x: number, y: number, n: number, speed: number, c: RGB, g = 22, lift = 0) => {
    for (let i = 0; i < n && sparks.length < 260; i++) {
      const a = rnd() * Math.PI * 2;
      const v = speed * (0.3 + rnd() * 0.7);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - lift, g, life: 1, fade: 0.5 + rnd() * 0.7, c });
    }
  };
  const ringPoint = (): [number, number] => {
    const a = -1.2 + rnd() * 2.4;
    const r = TOK.R + TOK.a;
    return at(project([Math.sin(a) * r, TOK.c[1] + (rnd() - 0.4) * 0.8, TOK.c[2] + Math.cos(a) * r]));
  };
  const flare = () => {
    flared = t;
    flareAt = t + 9 + rnd() * 7;
    for (let i = 0; i < 2 && blobs.length < MAX_BLOBS; i++) blobs.push({ theta: (rnd() - 0.5) * 1.7, rho: 0.99, life: 1 });
    for (let i = 0; i < 14; i++) emit(...ringPoint(), 3, 34, rnd() > 0.3 ? PINK : AMBER, 26, 14);
  };

  const step = (dt: number) => {
    t += dt;
    if (t > 2) {
      blobs = stepBlobs(blobs, dt, rnd).slice(-MAX_BLOBS);
      if (t > flareAt) flare();
    }
    // where the fall meets the water
    const foot = at(project([fallX(FALL.impactZ), 0, FALL.impactZ]));
    if (t > 3.1 && rnd() < dt * 16) emit(foot[0] + (rnd() - 0.5) * 22, foot[1], 1, 9, PINK, 60, 16);
    if (t - dt < flared + 1.5 && t >= flared + 1.5) emit(foot[0], foot[1], 26, 24, PINK, 60, 26);
    for (const s of sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += s.g * dt;
      s.life -= s.fade * dt;
    }
    sparks = sparks.filter((s) => s.life > 0);
    pointer.stir *= Math.exp(-dt * 1.4);

    // the flying spirit: a slow arc from one side of the machine over the top to the other,
    // curious about the cursor at a distance, startled into a puffball up close
    const top = at(project([0, 4.3, TOK.c[2]]));
    const sweep = Math.sin(0.16 * t - 1.35);
    const reach = Math.min(112, cols / 2 - 14);
    let tx = top[0] + sweep * reach;
    let ty = top[1] - 16 + 40 * sweep * sweep + 5 * Math.sin(t * 1.3);
    if (spirit.x < 0) [spirit.x, spirit.y] = [tx, ty];
    const dx = pointer.x - spirit.x;
    const dy = pointer.y - spirit.y;
    const near = Math.hypot(dx, dy);
    const startled = near < 16 && t - spirit.puff > 1.8;
    if (startled || t > spirit.next) {
      spirit.puff = t;
      spirit.next = t + 15 + rnd() * 10;
      emit(spirit.x, spirit.y, 16, 30, CREAM, 10);
      if (startled) {
        spirit.vx -= (dx / (near || 1)) * 90;
        spirit.vy -= (dy / (near || 1)) * 60 + 20;
      }
    } else if (near < 80) {
      tx += dx * 0.45;
      ty += dy * 0.45;
    }
    spirit.vx += ((tx - spirit.x) * 2.2 - spirit.vx * 2.4) * dt;
    spirit.vy += ((ty - spirit.y) * 2.2 - spirit.vy * 2.4) * dt;
    spirit.x += spirit.vx * dt;
    spirit.y += spirit.vy * dt;
    if (rnd() < dt * 5) emit(spirit.x, spirit.y + 4, 1, 3, rnd() > 0.5 ? CREAM : CYAN, 6);
  };

  // --- drawing
  let data: number[] = [];
  const dot = (x: number, y: number, c: RGB, k = 1) => data.push(x, y, c[0] * k, c[1] * k, c[2] * k);
  const flush = (flip: number) => {
    const { p, at: u } = pass.dots;
    gl.useProgram(p);
    gl.uniform2f(u('uSize'), cols, rows);
    gl.uniform1f(u('uFlip'), flip);
    gl.bindVertexArray(dots);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.POINTS, 0, data.length / 5);
    data = [];
  };
  const sprite = (shape: string[], x: number, y: number, eyes: [number, number][], shut: boolean) => {
    const [X, Y] = [Math.round(x), Math.round(y)];
    shape.forEach((line, j) => [...line].forEach((ch, i) => ch !== '.' && dot(X + i, Y + j, ch === 's' ? SHADE : CREAM)));
    if (!shut) for (const [i, j] of eyes) dot(X + i, Y + j, INK);
  };
  const sitter = (p: [number, number], seed: number) => {
    const since = t - flared;
    const hop = since > 0.1 && since < 0.6 ? Math.sin(((since - 0.1) / 0.5) * Math.PI) * 5 : 0; // flares make them jump
    const breathe = Math.sin(t * 1.6 + seed) > 0.55 ? 1 : 0;
    const look = Math.abs(pointer.x - p[0]) < 200 ? Math.sign(Math.round((pointer.x - p[0]) / 12)) : Math.round(Math.sin(t * 0.5 + seed * 2) * 0.8);
    const shape = breathe ? [SIT[0]!, SIT[1]!, ...SIT.slice(1)] : SIT;
    const y = p[1] - 6 - hop - breathe;
    const e = 2 + breathe;
    sprite(shape, p[0] - 3, y, [[2 + look, e], [4 + look, e]], (t + seed) % 4.3 < 0.14);
  };
  const use = (name: keyof typeof pass, to: Target | null, ...tex: [string, WebGLTexture][]) => {
    const { p, at: u } = pass[name];
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null);
    gl.viewport(0, 0, to?.w ?? cols, to?.h ?? rows);
    gl.useProgram(p);
    gl.bindVertexArray(quad);
    tex.forEach(([n, x], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.uniform1i(u(n), i);
    });
    return u;
  };
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  let tick = -1;
  const draw = () => {
    const [A, B, C, Q, R] = targets as [Target, Target, Target, Target, Target];
    gl.disable(gl.BLEND);
    let u = use('scene', A, ['uAtlas', atlas]);
    const since = t - flared;
    // first light: a flicker of breakdown, then the plasma holds and spills down the rock
    const catching = t > 0.6 && t < 1.5 ? 0.35 * (Math.sin(t * 47) * Math.sin(t * 31) > 0.1 ? 1 : 0) : 0;
    gl.uniform2f(u('uOffset'), off[0], off[1]);
    gl.uniform1f(u('uT'), t);
    gl.uniform1f(u('uIgnite'), Math.max(catching, ease(1.3, 2.4, t)));
    gl.uniform1f(u('uFlow'), Math.max(0, Math.min(1.2, (t - 1.9) * 0.85)));
    gl.uniform1f(u('uFlare'), since < 4 ? ease(0, 0.12, since) * Math.exp(-since * 1.5) : 0);
    gl.uniform1f(u('uPulse'), since < 3 ? (since - 0.15) * 0.72 : -9);
    gl.uniform1f(u('uSplash'), since > 1.4 && since < 6 ? Math.exp(-(since - 1.4) * 1.2) : 0);
    const pool = onPool(pointer.x - off[0], pointer.y - off[1]);
    gl.uniform3f(u('uPointer'), pool?.[0] ?? 99, pool?.[1] ?? 99, pool ? pointer.stir : 0);
    const b = new Float32Array(MAX_BLOBS * 3);
    blobs.forEach((x, i) => b.set([x.rho, x.theta, x.life], i * 3));
    gl.uniform3fv(u('uBlobs'), b);
    tri();

    for (const s of stars) dot(s.x, s.y, [0.5, 0.5, 0.62], s.b * (0.65 + 0.5 * Math.sin(t * s.s + s.p)) * ease(0, 1, t));
    const mid = at([BAKE.cx, BAKE.cy]);
    for (const m of motes) {
      const y = ((((m.y - t * m.up + 95) % 165) + 165) % 165) - 95;
      const k = m.s * Math.max(0, 0.35 + 0.75 * Math.sin(t * (0.6 + m.s) + m.p)) * ease(-95, -75, y) * ease(70, 50, y) * ease(1.2, 3, t);
      if (k < 0.05) continue;
      const x = mid[0] + m.x + 7 * Math.sin(t * 0.35 * m.s + m.p);
      dot(x, mid[1] + y, m.c, k);
      if (m.big) {
        dot(x + 1, mid[1] + y, m.c, k * 0.8);
        dot(x, mid[1] + y - 1, m.c, k * 0.8);
      }
    }
    for (const s of sparks) dot(s.x, s.y, s.c, s.life * 1.3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    flush(1);
    gl.disable(gl.BLEND);

    const blur = (from: Target, to: Target, x: number, y: number, sigma: number) => {
      u = use('blur', to, ['uTex', from.tex]);
      gl.uniform2i(u('uDir'), x, y);
      gl.uniform1f(u('uSigma'), sigma);
      tri();
    };
    use('bright', B, ['uTex', A.tex]);
    tri();
    use('down', Q, ['uTex', B.tex]);
    tri();
    blur(Q, R, 1, 0, 3.25);
    blur(R, Q, 0, 1, 3.25);
    blur(B, C, 1, 0, 2.2);
    blur(C, B, 0, 1, 2.2);
    u = use('final', null, ['uTex', A.tex], ['uSmall', B.tex], ['uWide', Q.tex]);
    gl.uniform1f(u('uRows'), rows);
    tri();

    // spirits, flat on top
    sitter(at(project(SEAT_COIL)), 0);
    sitter(at(project(SEAT_ROCK)), 2.7);
    const puff = t - spirit.puff;
    const r = puff < 1.5 ? 8.5 * Math.min(1, puff * 9) * (1 - ease(1.1, 1.5, puff)) : 0;
    if (r > 4.5) {
      const n = Math.ceil(r);
      for (let j = -n; j <= n; j++)
        for (let i = -n; i <= n; i++) {
          const d = Math.hypot(i, j);
          if (d < r + 0.2) dot(spirit.x + i, spirit.y + j, d > r - 1.6 && i + j > 2 ? SHADE : CREAM);
        }
      dot(spirit.x - 2, spirit.y - 1, INK);
      dot(spirit.x + 2, spirit.y - 1, INK);
      dot(spirit.x, spirit.y + 1, INK);
    } else {
      const look = Math.abs(spirit.vx) > 3 ? Math.sign(spirit.vx) : 0;
      const eyes: [number, number][] = [[4 + look, 2], [6 + look, 2]];
      sprite(FLY[Math.floor(t * 5) % 2]!, spirit.x - 5, spirit.y - 4, eyes, (t + 1) % 3.7 < 0.14);
    }
    flush(-1);

    const now = Math.floor(t * 4);
    if (readout && now !== tick) {
      tick = now;
      const n = blobs.length;
      readout.textContent = `t ${t.toFixed(2).padStart(6, '0')} s · ${n} filament${n === 1 ? '' : 's'} in the sol`;
    }
  };

  // --- run
  setup();
  await document.fonts.ready;
  layout();
  if (reduce) {
    // one settled frame, no motion
    flareAt = spirit.next = Infinity;
    while (t < 12) step(1 / FPS);
  }
  draw();

  let raf = 0;
  let last = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 1000 / FPS - 2) return;
    step(last ? Math.min(0.1, (now - last) / 1000) : 1 / FPS);
    last = now;
    draw();
  };
  const run = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (!reduce && !document.hidden && !gl.isContextLost()) raf = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', run);
  let timer = 0;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      // a phone's address bar sliding away is not worth a jump
      if (innerWidth === seen[0] && innerWidth < 820 && Math.abs(innerHeight - seen[1]!) < 120) return;
      layout();
      spirit.x = -1;
      sparks = [];
      draw();
    }, 150);
  });
  if (!reduce)
    addEventListener('pointermove', (e) => {
      const [x, y] = [e.clientX / scale, e.clientY / scale];
      pointer.stir = Math.min(1, pointer.stir + Math.hypot(x - pointer.x, y - pointer.y) * 0.02);
      [pointer.x, pointer.y] = [x, y];
    });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (!gl.getExtension('EXT_color_buffer_float')) gl.getExtension('EXT_color_buffer_half_float');
    setup();
    layout();
    draw();
    run();
  });
  run();
}
