// Shaders for the homepage island. All passes run at scene-pixel resolution, row 0 at the top.
import { BAKE, CAM, DEPTH_MAX, FALL, HUES, LIGHT_MAX, MAT, TOK, type Vec3 } from '../lib/island/scene.ts';

const f = (x: number) => (Number.isInteger(x) ? `${x}.0` : `${x}`);
const v3 = (v: Vec3) => `vec3(${v.map(f).join(',')})`;
const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

export const QUAD = `${HEAD}
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;

/** The scene in linear light: baked surfaces relit by the live plasma, the fall, the pool, the plasma volume. */
export const SCENE = `${HEAD}
uniform sampler2D uAtlas;
uniform vec2 uOffset;     // top-left of the baked picture on the canvas
uniform float uT;
uniform float uIgnite;    // 0 dark machine, 1 steady plasma
uniform float uFlow;      // how far down the fall has run, 0..1.2
uniform float uFlare;     // 0..1
uniform float uPulse;     // position down the fall of the surge after a flare
uniform float uSplash;    // extra ripples as the surge lands
uniform vec3 uPointer;    // pool x, pool z, strength
uniform vec3 uBlobs[6];   // filaments: rho, theta, life
out vec4 o;

const vec3 TC = ${v3(TOK.c)};
const vec3 EYE = ${v3(CAM.eye)};
const float PI = 3.14159265;

float hash(ivec3 p) {
  uint n = uint(p.x) * 374761393u ^ uint(p.y) * 668265263u ^ uint(p.z) * 2146249080u;
  n = (n ^ (n >> 13)) * 1274126177u;
  return float((n ^ (n >> 16)) >> 8) / 16777215.0;
}
float noise(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 u = fract(p); u = u * u * (3.0 - 2.0 * u);
  #define H(a,b,c) hash(i + ivec3(a,b,c))
  return mix(mix(mix(H(0,0,0), H(1,0,0), u.x), mix(H(0,1,0), H(1,1,0), u.x), u.y),
             mix(mix(H(0,0,1), H(1,0,1), u.x), mix(H(0,1,1), H(1,1,1), u.x), u.y), u.z);
}
vec3 panel(ivec2 p, int col, int row) { return texelFetch(uAtlas, p + ivec2(col * ${BAKE.w}, row * ${BAKE.h}), 0).rgb; }
vec3 level(vec3 v) { return v * v * ${f(LIGHT_MAX)}; }
int code(ivec2 p) { return int(panel(p, 0, 1).b * 255.0 + 0.5); }

float fallX(float z) { return -0.1 - 0.62 * sin((z - 0.4) * 1.25); }

/** Light per unit length from the plasma: hot core, and an edge striped by field-aligned filaments. */
vec2 plasma(vec3 p) {
  vec3 q = p - TC;
  float R = length(q.xz), phi = atan(q.x, q.z);
  float th = atan(q.y / ${f(TOK.kappa)}, R - ${f(TOK.R)});
  float s = sin(th);
  float rho = length(vec2(R - ${f(TOK.R)} + 0.12 * s * s, q.y / ${f(TOK.kappa)})) / ${f(TOK.a)};
  if (rho > 1.4) return vec2(0.0);
  float edge = exp(-pow((rho - 0.95) / 0.12, 2.0));
  float core = exp(-pow(rho / 0.42, 2.0));
  float eddy = noise(vec3(phi * 4.0 - uT * 0.9, th * 2.0 + uT * 0.35, uT * 0.5));
  float strand = 0.5 + 0.5 * sin(3.0 * th + 9.0 * phi + 2.4 * eddy - uT * 2.6);
  strand *= strand * strand;
  core *= 0.72 + 0.56 * noise(vec3(phi * 2.5 + uT * 0.7, rho * 3.0, uT * 1.1));
  float e = edge * (0.12 + 2.3 * strand) + core * 1.3 + 0.14 * (1.0 - smoothstep(0.8, 1.1, rho));
  float hot = core + 0.6 * edge * strand;
  for (int i = 0; i < 6; i++) { // filaments leaving the edge, stretched along the field
    vec3 b = uBlobs[i];
    if (b.z <= 0.0) continue;
    float d = th - b.y + phi * 0.45;
    d -= 2.0 * PI * round(d / (2.0 * PI));
    float k = b.z * exp(-pow(d / 0.16, 2.0) - pow((rho - b.x) / 0.07, 2.0));
    e += 3.6 * k; hot += 2.2 * k;
  }
  return vec2(e, hot);
}

void main() {
  ivec2 px = ivec2(floor(gl_FragCoord.xy - uOffset));
  o = vec4(0.0, 0.0, 0.0, 1.0);
  if (px.x < 0 || px.y < 0 || px.x >= ${BAKE.w} || px.y >= ${BAKE.h}) return;
  vec2 xy = (vec2(px) + 0.5 - vec2(${f(BAKE.cx)}, ${f(BAKE.cy)})) / ${f(CAM.focal)};
  vec3 dir = normalize(${v3(CAM.fwd)} + ${v3(CAM.right)} * xy.x - ${v3(CAM.up)} * xy.y);
  vec3 org = EYE, water = vec3(0.0);
  float fade = 1.0, shimmer = 1.0;
  bool pool = code(px) >= ${MAT.POOL};
  ivec2 at = px;

  float calm = 0.88 + 0.12 * noise(vec3(uT * 5.0, 1.0, 0.0)) + 0.06 * sin(uT * 2.1);
  float glow = uIgnite * calm * (1.0 + 0.9 * uFlare);
  float stream = smoothstep(0.3, 1.0, uFlow) * (1.0 + 0.5 * uFlare);

  if (pool) {
    vec3 w = EYE - dir * (EYE.y / dir.y);
    org = w; dir.y = -dir.y;
    // the mirror image sways with the surface
    float sway = noise(vec3(w.x * 3.0, w.z * 6.0 - uT * 1.1, uT * 0.6)) - 0.5;
    ivec2 to = px + ivec2(round(sway * 7.0), round(sin(w.z * 26.0 - uT * 2.6 + sway * 6.0) * 1.2));
    if (to.x >= 0 && to.x < ${BAKE.w} && to.y >= 0 && to.y < ${BAKE.h} && code(to) >= ${MAT.POOL}) at = to;
    vec2 d = vec2(w.x - fallX(${f(FALL.impactZ)}), (w.z - 2.4) * 1.9);
    float hit = length(d);
    float ring = sin(hit * 13.0 - uT * 4.2) * exp(-hit * (0.75 - 0.25 * uSplash)) * noise(vec3(w.x * 5.0, w.z * 9.0, uT * 0.8));
    float lit = step(0.2, ring) * ((ring - 0.2) * 2.6 + 0.25) * (1.0 + uSplash);
    float pd = length(vec2(w.x - uPointer.x, (w.z - uPointer.y) * 1.6));
    float pr = sin(pd * 17.0 - uT * 9.0) * exp(-pd * 2.4) * uPointer.z;
    float land = smoothstep(0.9, 1.05, uFlow);
    water = land * lit * vec3(1.0, 0.45, 0.95);
    water += step(0.22, pr) * pr * vec3(0.55, 0.8, 1.1);
    water += land * exp(-hit * hit * 7.0) * (0.85 + 0.3 * noise(vec3(uT * 7.0, 2.0, 0.0)) + 0.8 * uSplash) * vec3(1.0, 0.5, 0.9);
    water += vec3(0.0, 0.012, 0.03);
    // broken into bands by the ripples, and dimmer towards the viewer
    shimmer = smoothstep(0.38, 0.72, noise(vec3(w.x * 2.2 + uT * 0.3, w.z * 13.0 - uT * 1.5, uT * 0.5))) * (1.0 - 0.6 * smoothstep(2.6, 3.8, w.z));
    fade = 1.0 - smoothstep(3.5, 4.25, length(vec2(w.x * 0.95, w.z)));
  }

  vec3 g = panel(at, 0, 1), s = panel(at, 1, 1);
  int m = code(at) & 15;
  float depth = (floor(g.r * 255.0 + 0.5) * 256.0 + floor(g.g * 255.0 + 0.5)) / 65535.0 * ${f(DEPTH_MAX)};
  vec3 c = vec3(0.0);
  if (m >= ${MAT.crystal}) {
    vec3 hue = m == ${MAT.crystal} ? ${v3(HUES[0]!)} : m == ${MAT.crystal + 1} ? ${v3(HUES[1]!)} : ${v3(HUES[2]!)};
    c = hue * s.r * 2.0 * (0.86 + 0.3 * sin(uT * 1.3 + s.g * 6.283) + 0.35 * uFlare);
  } else if (m > 0) {
    vec3 a = level(panel(at, 0, 0)), k = level(panel(at, 1, 0));
    vec3 pulse = 0.9 + 0.22 * sin(uT * 1.3 + vec3(0.0, 2.1, 4.2));
    vec3 l = vec3(1.0, 0.26, 0.82) * a.r * glow + vec3(1.0, 0.3, 0.85) * a.g * stream
      + vec3(0.05, 0.07, 0.19) * a.b + vec3(0.004, 0.006, 0.02);
    k *= pulse;
    l += ${v3(HUES[0]!)} * k.r + ${v3(HUES[1]!)} * k.g + ${v3(HUES[2]!)} * k.b;
    float t = s.r * 2.0;
    if (m == ${MAT.rock}) c = l * vec3(0.27, 0.22, 0.42) * t;
    else if (m == ${MAT.coil}) c = l * vec3(0.75, 0.85, 0.85) + vec3(0.03, 0.035, 0.06);
    else if (m == ${MAT.solenoid}) c = l * vec3(0.7, 0.8, 0.8) * t + vec3(0.02, 0.02, 0.04);
    else if (m == ${MAT.base}) c = l * vec3(0.5, 0.55, 0.6) + vec3(0.02, 0.025, 0.05);
    else c = l * vec3(0.6, 0.4, 0.4) + vec3(0.55, 0.2, 0.1) * glow;

    if (m == ${MAT.rock}) {
      vec3 p = org + dir * depth;
      float w = 0.27 + 0.15 * smoothstep(0.6, 2.3, p.z) + 0.07 * (noise(vec3(p.y * 5.0 + uT * 3.0, p.z * 5.0 - uT * 1.5, 3.0)) - 0.5);
      float dx = p.x - fallX(p.z);
      float along = clamp((2.02 - p.y) / 2.1, 0.0, 1.0) * 0.6 + clamp((p.z - 0.5) / 2.0, 0.0, 1.0) * 0.4;
      if (p.z > ${f(FALL.z0)} && p.z < ${f(FALL.z1)} && abs(dx) < w && p.y > -0.1 && along < uFlow) {
        // strands of plasma running down the rock, faster over the drops
        float n = noise(vec3(dx * 24.0 + 1.5 * sin(p.y * 4.0 + uT * 1.4), p.y * 2.2 + uT * 4.2 - p.z * 1.2, 2.0 + uT * 0.3));
        float drop = 1.0 - (s.g * 2.0 - 1.0);
        float e = 1.0 - smoothstep(w * 0.6, w, abs(dx));
        float b = smoothstep(0.42, 0.75, n) * (0.55 + 0.9 * drop) + 0.25 * e;
        b += 1.3 * e * exp(-pow((along - uPulse) / 0.09, 2.0));       // surge after a flare
        b += 1.2 * e * (1.0 - smoothstep(0.0, 0.12, uFlow - along));          // leading edge on ignition
        c = vec3(0.2, 0.03, 0.34) * e + vec3(0.75, 0.2, 0.72) * b;
        c.g += 0.6 * smoothstep(0.75, 1.1, b);
      }
    }
  }
  c *= s.b;
  if (pool) c = (c * 0.3 * (0.3 + 0.7 * shimmer) + water) * fade;

  // the plasma itself, summed along the view ray up to the first surface
  float mid = dot(TC - org, dir);
  if (length(TC - org - dir * mid) < 1.8 && uIgnite > 0.0) {
    float e = 0.0, hot = 0.0, st = 0.045;
    for (float q = max(0.0, mid - 1.8); q < min(depth, mid + 1.8); q += st) {
      vec2 v = plasma(org + dir * q) * st;
      e += v.x; hot += v.y;
    }
    float k = pool ? 0.3 * fade * shimmer : 1.0;
    e *= 0.66 * glow; hot *= 0.82 * glow;
    c = c * exp(-e * 1.1) + k * (vec3(0.85, 0.1, 0.82) * e + hot * hot * vec3(0.5, 0.8 * hot, 0.5));
  }
  o.rgb = c * (1.0 - smoothstep(${f(BAKE.h - 50)}, ${f(BAKE.h - 4)}, float(px.y))); // no hard edge where the baked picture ends
}`;

export const BRIGHT = `${HEAD}
uniform sampler2D uTex;
out vec4 o;
void main() {
  vec3 c = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0).rgb;
  o = vec4(min(c, 1.6) * smoothstep(0.5, 1.0, max(c.r, max(c.g, c.b))), 1.0);
}`;

/** Quarter-size copy for the wide glow. */
export const DOWN = `${HEAD}
uniform sampler2D uTex;
out vec4 o;
void main() {
  vec2 s = 1.0 / vec2(textureSize(uTex, 0)), p = gl_FragCoord.xy * 4.0;
  o = 0.25 * (texture(uTex, (p + vec2(-1, -1)) * s) + texture(uTex, (p + vec2(1, -1)) * s)
            + texture(uTex, (p + vec2(-1, 1)) * s) + texture(uTex, (p + vec2(1, 1)) * s));
}`;

export const BLUR = `${HEAD}
uniform sampler2D uTex;
uniform ivec2 uDir;
uniform float uSigma;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(uTex, 0) - 1;
  vec3 c = vec3(0.0); float t = 0.0;
  for (int i = -8; i <= 8; i++) {
    float w = exp(-float(i * i) / (2.0 * uSigma * uSigma));
    c += w * texelFetch(uTex, clamp(p + uDir * i, ivec2(0), top), 0).rgb; t += w;
  }
  o = vec4(c / t, 1.0);
}`;

const PALETTE =
  '0b0c10 11121c 171a2b 1f2440 2a3158 3b4677 5b6aa3 1a1028 2a123f 3a1452 561f7c 6d2a9a 8f36b0 b03fc4 d14fc8 ec5fc8 ' +
  'ff85d2 ffb0e2 fff0fa 10303f 1c5a70 2a8ca3 4cc4d4 a8f4f7 3a1d18 7a3a22 c86a30 ffb35c ffe0a8 3a3f63 6f78a8 b4bde0';
const COLOURS = PALETTE.split(' ').map((h) => [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)) as Vec3);

/** Add the glow, then reduce to 32 colours with a 4×4 ordered dither. */
export const FINAL = `${HEAD}
uniform sampler2D uTex, uSmall, uWide;
uniform float uRows;
out vec4 o;
const vec3 PAL[${COLOURS.length}] = vec3[](${COLOURS.map(v3).join(',')});
const float BAYER[16] = float[](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main() {
  ivec2 p = ivec2(gl_FragCoord.x, uRows - gl_FragCoord.y);
  vec3 c = texelFetch(uTex, p, 0).rgb + texelFetch(uSmall, p, 0).rgb * 0.28
    + texture(uWide, (vec2(p) + 0.5) / 4.0 / vec2(textureSize(uWide, 0))).rgb * 0.3;
  c = PAL[0] + (255.0 - PAL[0]) * pow(max(vec3(0.0), 1.0 - exp(-c * 1.35)), vec3(1.0 / 1.45));
  float t = (BAYER[(p.y & 3) * 4 + (p.x & 3)] + 0.5) / 16.0 - 0.5;
  c += t * min(26.0, 1.0 + 0.3 * (max(c.r, max(c.g, c.b)) - 12.0));
  float best = 1e9; vec3 pick = PAL[0];
  for (int i = 0; i < ${COLOURS.length}; i++) {
    vec3 d = c - PAL[i]; float e = dot(d * d, vec3(0.35, 0.45, 0.2));
    if (e < best) { best = e; pick = PAL[i]; }
  }
  o = vec4(pick / 255.0, 1.0);
}`;

/** Single scene pixels: stars, sparks and droplets (added as light), sprites (drawn last, flat). */
export const DOTS_V = `${HEAD}
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec3 aCol;
uniform vec2 uSize;
uniform float uFlip;
out vec3 vCol;
void main() {
  vec2 p = (floor(aPos) + 0.5) / uSize * 2.0 - 1.0;
  gl_Position = vec4(p.x, p.y * uFlip, 0.0, 1.0);
  gl_PointSize = 1.0;
  vCol = aCol;
}`;
export const DOTS_F = `${HEAD}
in vec3 vCol;
out vec4 o;
void main() { o = vec4(vCol, 1.0); }`;
