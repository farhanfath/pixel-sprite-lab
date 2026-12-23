// Pixel Sprite Lab: fx-dasar.mjs (Node only). New art for the four basic ELYVANE skills (fireball, icespike, thunder, poisonrain),
// exported by export-sheet.mjs --fx-basic (manifest.fxBasic, 1.25); no preset and no other effect uses it.
// Layers that move on their own (core, flames or crystals, particles, mist, ground), never one mirrored shape. Flames, mist
// and liquid are a heat field cut by flowing noise into flat colour bands, so their outline is new on every frame. Only the
// main mass has a dark edge; particles, glow and mist have none.
// Everything faces right (the caster stands at -x); mirror for the party. Lit from the upper right, so the mirrored art
// (the party's, seen most) is lit from the upper left like the sprites and the forest.
// Origin: the target's feet (y up is negative), the ball's centre for fly, the hand for cast. Layers: back is drawn behind
// the units, front over them.
// FPS frames a second. fireball: mark, cast, fly, hit. thunder, icespike, poisonrain: cast(f, k) and at(f, s), see below.
import { rng } from './fx-forge.mjs';

const W = 260, H = 270, OX = 150, OY = 220, TAU = Math.PI * 2, RAD = Math.PI / 180;
export const SIZE = { W, H, OX, OY };
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// dark -> light; 0 is the outline
export const PAL = {
  fire: ['#4a1522', '#9c2328', '#dc4526', '#f5832a', '#fdbd3c', '#ffe97a', '#fffdf0'],
  ice: ['#143660', '#1c66a4', '#2aa7dc', '#74dff5', '#c6f6ff', '#ffffff'],
  bolt: ['#7a3410', '#c4611a', '#f09a28', '#ffd93b', '#fff4a0', '#ffffff'],
  acid: ['#0c2a20', '#154532', '#1f6a40', '#369a48', '#4fae2c', '#a6ea38', '#f0ffa6'],
  soot: ['#33252b', '#4d3a3c', '#6b5450']
};
for (const k in PAL) PAL[k] = PAL[k].map(hex);

export class Art {
  // its own size and origin: the area skills (fx-lanjutan.mjs) need a wider canvas
  constructor(w = W, h = H, ox = OX, oy = OY) { Object.assign(this, { w, h, ox, oy, d: new Uint8Array(w * h * 4), x0: w, y0: h, x1: -1, y1: -1 }); }  // x0 to y1: the box drawn on so far, so that nobody has to look through the empty rest
  px(x, y, c, a = 255) {
    const W = this.w; x = Math.floor(x + this.ox); y = Math.floor(y + this.oy); if (x < 0 || y < 0 || x >= W || y >= this.h) return;
    const o = (y * W + x) * 4, k = a / 255, b = this.d[o + 3] / 255, A = k + b * (1 - k); if (!A) return;
    for (let i = 0; i < 3; i++) this.d[o + i] = Math.round((c[i] * k + this.d[o + i] * b * (1 - k)) / A);
    this.d[o + 3] = Math.round(A * 255);
    if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y;
  }
  // nonzero polygon, sampled at pixel centres
  poly(p, c, a) {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      let n = 0; const X = x + 0.5, Y = y + 0.5;
      for (let i = 0; i < p.length; i++) {
        const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length];
        if ((ay <= Y) === (by <= Y)) continue;
        if (ax + (Y - ay) * (bx - ax) / (by - ay) > X) n += by > ay ? 1 : -1;
      }
      if (n) this.px(x, y, c, a);
    }
  }
  ell(cx, cy, rx, ry, c, a) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.px(x, y, c, a);
  }
  line(pts, c, a) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let k = 0; k <= n; k++) this.px(lerp(x0, x1, k / n), lerp(y0, y1, k / n), c, a);
    }
  }
  // one coloured outline pixel around everything opaque drawn so far
  outline(c) {
    const { w: W, h: H, ox: OX, oy: OY } = this, s = this.d.slice(), on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s[(y * W + x) * 4 + 3] > 200;
    const { x0, y0, x1, y1 } = this; for (let y = Math.max(0, y0 - 1); y <= Math.min(H - 1, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(W - 1, x1 + 1); x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.px(x - OX, y - OY, c);
    return this;
  }
  add(b, a = 1, dx = 0, dy = 0) { const { x0, y0, x1, y1 } = b; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const o = (y * b.w + x) * 4; if (b.d[o + 3]) this.px(x - b.ox + dx, y - b.oy + dy, b.d.subarray(o, o + 3), b.d[o + 3] * a); } return this; }
  // light in three flat steps, no gradient
  halo(cx, cy, rx, ry, c, a) { for (const k of [1, 0.74, 0.48]) this.ell(cx, cy, rx * k, ry * k, c, a); return this; }
}

export const FPS = 20;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)];
const hash = (x, y, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// value noise, 0..1; wrap: the period in x (a loop scrolls by a whole number of periods)
function noise(x, y, k, wrap = 0) {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = (i) => (wrap ? ((i % wrap) + wrap) % wrap : i);
  return lerp(lerp(hash(m(X), Y, k), hash(m(X + 1), Y, k), a), lerp(hash(m(X), Y + 1, k), hash(m(X + 1), Y + 1, k), a), b);
}
// paint fn(x, y) -> heat in bands: cuts[i] is where cols[i] starts; null or below the first cut = nothing
function field(A, [x0, y0, x1, y1], cols, cuts, fn, a) {
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
    const h = fn(x + 0.5, y + 0.5); if (h === null || h < cuts[0]) continue;
    let i = 0; while (i + 1 < cuts.length && h >= cuts[i + 1]) i++;
    A.px(x, y, cols[i], a);
  }
  return A;
}
// a dark edge only where there is mass behind it: loose tongues and scraps stay bare
function edge(A, c, min = 17) {
  const { w: W, h: H, ox: OX, oy: OY } = A, s = A.d.slice(), on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s[(y * W + x) * 4 + 3] > 200, { x0, y0, x1, y1 } = A;
  for (let y = Math.max(0, y0 - 1); y <= Math.min(H - 1, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(W - 1, x1 + 1); x++) {
    if (on(x, y) || !(on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) continue;
    let n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) n += on(x + i, y + j);
    if (n >= min) A.px(x - OX, y - OY, c);
  }
  return A;
}
// glow: two flat steps, the outer one dithered out; its rim wavers with t
function glow(A, cx, cy, rx, ry, c, a, t = 0) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const an = Math.atan2((y - cy) / ry, (x - cx) / rx), d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) * (1 + 0.16 * (noise(an / TAU * 7 + 7, t * 5, 91, 7) - 0.5));
    if (d < 0.62) A.px(x, y, c, a); else if (d < 1 && bayer(x, y) > (d - 0.62) / 0.38) A.px(x, y, c, a * 0.55);
  }
}
// a ring running out over the ground, torn by noise; back and front halves on their own layers
function shock(L, rx, ry, w, cols, tear, k, y0 = 0) {
  for (let i = 0; i < 520; i++) {
    const a = i * TAU / 520, n = noise(a / TAU * 14, tear * 3, k, 14); if (n < tear) continue;
    const j = 1 + (noise(a / TAU * 9, 5, k + 1, 9) - 0.5) * 0.12, A = Math.sin(a) < 0 ? L.back : L.front;
    for (let q = 0; q < w; q++) A.px(Math.cos(a) * (rx * j - q), y0 + Math.sin(a) * (ry * j - q * 0.35), cols[Math.min(cols.length - 1, q)]);
  }
}

/* ---------- shapes ---------- */
const F = PAL.fire;
// an ice crystal: foot, angle, length, half-width; a lit face, a shaded face, a bright ridge and a chipped shoulder
function crystal(A, x, y, a, len, w, cut = 0) {
  const I = PAL.ice, c = Math.cos(a * RAD), s = Math.sin(a * RAD), P = (l, o) => [x + c * l + s * o, y + s * l - c * o];
  const G = new Art(), sh = len * 0.68, tip = cut ? [P(len * 0.62, -w), P(len * 0.74, -w * 0.3), P(len * 0.6, 0), P(len * 0.7, w * 0.6), P(len * 0.52, w)] : [P(sh, -w), P(len, -w * 0.15), P(sh * 0.92, w)];
  G.poly([P(-2, -w * 0.75), ...tip, P(-2, w * 0.75)], I[2]);
  if (!cut) {
    G.poly([P(-2, -w * 0.75), P(sh, -w), P(len, -w * 0.15), P(sh * 0.86, -w * 0.1), P(-2, 0)], I[3]);
    G.poly([P(sh * 0.86, -w * 0.1), P(len, -w * 0.15), P(sh * 0.92, w)], I[1]);
    G.poly([P(-2, w * 0.1), P(sh * 0.45, w * 0.35), P(-2, w * 0.75)], I[1]);
    if (w > 3) { G.poly([P(len * 0.2, -w * 0.62), P(sh, -w * 0.95), P(len * 0.95, -w * 0.18), P(sh * 0.95, -w * 0.5)], I[4]); G.line([P(sh * 0.4, -w * 0.62), P(sh, -w * 0.72), P(len * 0.93, -w * 0.15)], I[5]); }
    else G.line([P(len * 0.3, -w * 0.5), P(len * 0.9, -w * 0.1)], I[4]);
  } else { G.poly([P(-2, -w * 0.75), P(len * 0.62, -w), P(len * 0.74, -w * 0.3), P(-2, 0)], I[3]); G.line(tip, I[5]); }
  A.add(G.outline(I[0]));
}
// a loose splinter
function splinter(A, x, y, a, len, w, bare = false) {
  const I = PAL.ice, c = Math.cos(a * RAD), s = Math.sin(a * RAD), P = (l, o) => [x + c * l - s * o, y + s * l + c * o], G = new Art();
  G.poly([P(-len, 0), P(-len * 0.1, -w), P(len, 0), P(0, w)], I[2]); G.poly([P(-len, 0), P(-len * 0.1, -w), P(len, 0)], I[4]);
  A.add(bare ? G : G.outline(I[0]));
}
// a bolt along a path: hard-cornered, w0 wide at the start, w1 at the end
function bolt(A, p, w0, w1, c) {
  p.slice(1).forEach((q, i) => {
    const a = p[i], dx = q[0] - a[0], dy = q[1] - a[1], l = Math.hypot(dx, dy) || 1, u = lerp(w0, w1, i / (p.length - 1)), v = lerp(w0, w1, (i + 1) / (p.length - 1));
    const nx = Math.abs(dx) > Math.abs(dy) * 1.2 ? 0 : 1, ny = 1 - nx;  // widened along one axis: the corners stay sharp
    A.poly(dy * nx - dx * ny >= 0 ? [[a[0] - nx * u, a[1] - ny * u], [q[0] - nx * v, q[1] - ny * v], [q[0] + nx * v, q[1] + ny * v], [a[0] + nx * u, a[1] + ny * u]] : [[a[0] + nx * u, a[1] + ny * u], [q[0] + nx * v, q[1] + ny * v], [q[0] - nx * v, q[1] - ny * v], [a[0] - nx * u, a[1] - ny * u]], c);
    if (l < 1) A.px(q[0], q[1], c);
  });
}
const Z = PAL.bolt, VIO = [122, 63, 192];
// a star of spikes, squashed onto the ground
function star(A, x, y, rs, sq, c, k = 1, turn = 0) { A.poly(rs.map((r, i) => { const a = turn + i * TAU / rs.length; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k * sq]; }), c); }
const Q = PAL.acid;
function bubble(A, x, y, r) { const G = new Art(); G.ell(x, y, r, r, Q[4]); G.ell(x + r * 0.1, y - r * 0.15, r * 0.7, r * 0.66, Q[5]); G.px(x + r * 0.35, y - r * 0.5, Q[6]); G.px(x + r * 0.35 - 1, y - r * 0.5, Q[6]); A.add(G.outline(Q[0])); }
// only the outline of a drawing
function rim(G, c) { const o = new Art().add(G).outline(c); for (let p = 3; p < o.d.length; p += 4) if (G.d[p]) o.d[p] = 0; return o; }
// a clear crystal: see-through facets, a refracted patch, a glowing line of energy inside, one bright ridge
function glass(A, [x, y, a, len, w], k, e0 = 0) {
  const I = PAL.ice, c = Math.cos(a * RAD), s = Math.sin(a * RAD), P = (l, o) => [x + c * l + s * o, y + s * l - c * o], G = new Art();
  const j = (i) => hash(i, k, 8), s1 = len * (0.6 + j(1) * 0.16), s2 = len * (0.5 + j(2) * 0.2), rx = w * (j(3) - 0.5) * 0.7, base = w * 0.72;
  G.poly([P(-2, -base), P(s1, -w), P(len, rx), P(s2, w), P(-2, base)], I[2]);
  G.poly([P(-2, -base), P(s1, -w), P(len, rx), P(s1 * 0.8, rx), P(-2, -w * 0.05)], I[3]);
  G.poly([P(s1 * 0.8, rx), P(len, rx), P(s2, w), P(s2 * 0.55, w * 0.55)], I[1]);
  G.poly([P(len * 0.1, w * 0.1), P(s2 * 0.6, w * 0.5), P(len * 0.02, base)], I[1]);
  if (w > 4) { // refraction: a slice of light shifted sideways
    const u = len * (0.22 + j(4) * 0.16); G.poly([P(u, -w * 0.7), P(u + w * 1.3, -w * 0.1), P(u + w * 1.9, w * 0.5), P(u + w * 0.7, w * 0.25)], I[4], 170);
    G.poly([P(s1 * 0.62, -w * 0.9), P(s1, -w * 0.95), P(len * 0.95, rx), P(s1 * 0.9, -w * 0.35)], I[4]);
    const e = []; for (let i = 0; i <= 6; i++) e.push(P(len * (0.08 + i * 0.125), (i % 2 ? 0.34 : -0.12) * w + (j(10 + i + e0 * 7) - 0.5) * w * 0.7)); G.line(e, I[5]);
  }
  G.line([P(len * 0.12, -base), P(s1, -w * 0.92), P(len * 0.97, rx)], I[5]);
  A.add(G, w > 4 ? 0.88 : 0.95); A.add(rim(G, I[0]));
}
function flake(A, x, y, q) { const I = PAL.ice; for (let i = -q; i <= q; i++) { A.px(x + i, y, I[4]); A.px(x, y + i, I[4]); } A.px(x, y, I[5]); if (q > 2) for (const [i, j] of [[-2, -2], [2, 2], [-2, 2], [2, -2]]) A.px(x + i, y + j, I[3]); }
// splinters and snow on two tilted orbits round the crystals, with a fading wake
function orbiters(A, front, turn, s) {
  const I = PAL.ice;
  for (const [cy, rx, ry, tilt, ph] of [[-29, 38, 8, 0.16, 0.4], [-52, 28, 5.5, -0.24, 2.2]]) for (let n = 0; n < 4; n++) {
    const a0 = ph + n * 1.57 + turn, at = (a) => [Math.cos(a) * rx * s, cy + Math.sin(a) * ry + Math.cos(a) * rx * tilt]; if (Math.sin(a0) > 0 !== front) continue;
    for (let q = 1; q < 13; q++) { const [x, y] = at(a0 - q * 0.06); A.px(x, y, I[q < 5 ? 4 : 3], 230 - q * 15); }
    const [x, y] = at(a0); splinter(A, x, y, n * 70 - 40 + turn * 60, 4.5, 2, false);
  }
}
// mist: flat bands of swirling noise in a low ellipse, see-through, no edge
function mist(A, cx, cy, rx, ry, t, cols, a, k) {
  field(A, [cx - rx, cy - ry, cx + rx, cy + ry], cols, [0.02, 0.26, 0.5].slice(0, cols.length), (x, y) => { const w = noise(x / 13, y / 6 + t, k) * 9; return 1 - Math.hypot((x - cx) / rx, (y - cy) / ry) - noise((x + w) / 9 + t, (y + w * 0.4) / 3.6, k + 1) * 0.74; }, a);
}
// a crooked path by halving: n halvings, each kink half as wide as the last
function crooked(r, a, b, n, amp) {
  let p = [a, b]; for (let i = 0; i < n; i++) { const q = [p[0]]; for (let j = 1; j < p.length; j++) { const [x0, y0] = p[j - 1], [x1, y1] = p[j], l = Math.hypot(x1 - x0, y1 - y0) || 1, u = 0.35 + r() * 0.3, o = (r() < 0.5 ? -1 : 1) * amp * (0.45 + r() * 0.55); q.push([lerp(x0, x1, u) - (y1 - y0) / l * o, lerp(y0, y1, u) + (x1 - x0) / l * o * 0.6], p[j]); } p = q; amp *= 0.6; }
  return p;
}
// the mark on the ground: two rings with teeth between them, turning; k = 0..1 how much of it is drawn
function sigil(L, rx, ry, t, k) {
  for (const [sh, c0, c1] of [[1, Z[1], Z[1]], [0, Z[4], Z[3]]]) for (let i = 0; i < 480 * k; i++) {
    const a = i * TAU / 480 + 0.6, A = Math.sin(a) < 0 ? L.back : L.front, p = (q, b = a) => [Math.cos(b) * rx * q, Math.sin(b) * ry * q + sh];
    A.px(...p(1), c0); if (i % 80 < 62) A.px(...p(0.7, a - t * 2), c1);
    if (i % 60 === 9) A.line([p(0.98), p(0.74, a + 0.13), p(0.98, a + 0.26)], c0);
  }
}
function raindrop(A, x, y, q, len) {
  if (q < 1.7) { A.line([[x, y], [x + 1, y - len]], Q[4], 210); A.px(x, y, Q[6]); A.px(x, y - 1, Q[5]); return; }
  A.poly([[x - q, y], [x + 1, y - len], [x + 1.8, y - len], [x + q, y]], Q[4], 205); A.ell(x, y, q, q * 1.1, Q[4], 225); A.poly([[x - q * 0.4, y], [x + 0.8, y - len * 0.6], [x + q * 0.6, y]], Q[5]); A.ell(x, y, q * 0.62, q * 0.7, Q[5]); A.ell(x + 0.2, y, Math.max(0.6, q * 0.3), q * 0.4, Q[6]);
}
// a puddle: torn rim, lime light in patches, rings where drops land
function pool(A, rx, ry, t) {
  const G = new Art(); field(G, [-rx - 4, -ry - 3, rx + 4, ry + 4], [Q[2], Q[3], Q[4], Q[5]], [0.1, 0.24, 0.42, 0.72], (x, y) => 1.12 - Math.hypot(x / rx, (y - 1) / ry) - noise(x / 8, y / 2.6 + t, 53) * 0.42 + (noise(x / 6 + t * 1.4, y / 2 - t * 2, 54) - 0.5) * 0.4);
  A.add(edge(G, Q[0], 12));
}
// g = how far it has gathered, e = how far it has come apart. The poison cloud: puffs shaded one by one, nearly black green, lit lime from inside and below, a see-through ragged rim. Its own colours, darker than the rain, violet at the rim, or by day it reads as a tree
const CLOUD = ['#0e1e19', '#153025', '#1f452f', '#2e5c38', '#478436', '#7cba30', '#d6f27a'].map(hex), DUSK = ['#5c3a7c', '#382350'].map(hex);
function storm(A, cx, cy, rx, ry, t, g, e, s) {
  const puffs = [[-0.86, 0.36, 9], [0.88, 0.3, 10], [-0.56, 0.02, 14], [0.6, -0.04, 13], [-0.2, -0.36, 16], [0.24, -0.5, 14], [0.02, 0.06, 17], [-0.34, 0.42, 11], [0.36, 0.4, 12], [0.66, 0.5, 8], [-0.68, 0.56, 7]].map(([a, b, q], i) => [cx + a * rx * (0.55 + 0.45 * g) + Math.sin(t * 2 + i * 1.7) * 1.8, cy + b * ry * g + Math.cos(t * 1.6 + i) * 1.4 - e * 5, q * 0.85 * (0.35 + 0.65 * s) * clamp(g * 1.5 - (i * 7 % 11) * 0.05) * (0.94 + 0.12 * Math.sin(t * 4 + i * 2.1))]);
  // -> [depth inside the nearest puff, how much it faces the light]
  const at = (x, y) => { const wx = x + (noise(x / 5 + t, y / 5, 57) - 0.5) * 5, wy = y + (noise(x / 5, y / 5 + t, 58) - 0.5) * 4; let m = -9, l = 0; for (const [px, py, q] of puffs) { const d = 1 - Math.hypot(wx - px, (wy - py) * 1.12) / q; if (d * q ** 0.5 > m) { m = d * q ** 0.5; l = 1 - Math.hypot(wx - px - q * 0.32, wy - py + q * 0.42) / q; } } return [m - e * (0.6 + 4.6 * noise(x / 7 + t, y / 6, 63)), l]; };
  field(A, [cx - rx - 18, cy - ry - 12, cx + rx + 18, cy + ry + 14], DUSK, [-1.5, -0.7], (x, y) => { const m = at(x, y)[0] - noise(x / 4 + t * 2, y / 3, 59) * 1.5; return m > 0.1 ? null : m; }, 118);
  const G = new Art(), B = [cx - rx - 14, cy - ry - 10, cx + rx + 14, cy + ry + 12];
  field(G, B, [DUSK[1], ...CLOUD.slice(0, 4)], [-2, -0.5, 0.12, 0.46, 0.78], (x, y) => { const [m, l] = at(x, y); return m < 0 ? null : l + (noise(x / 5, y / 4 + t, 60) - 0.5) * 0.22; });
  // light: lime from the bellies of the puffs, strongest low and near a pulse off the middle
  field(G, B, CLOUD.slice(3), [0.72, 0.9, 1.12, 1.4], (x, y) => { const [m, l] = at(x, y); if (m < 0) return null; const c = clamp(1 - Math.hypot((x - cx - 6) / rx, (y - cy - 7) / ry)); return clamp(0.35 - l, 0, 0.9) * 0.62 + (y - cy) / ry * 0.42 + c * (0.62 + 0.3 * Math.sin(t * 9)) + (noise(x / 6, y / 4 + t * 2, 61) - 0.5) * 0.4; });
  A.add(edge(G, DUSK[1], 20));
  if (g > 0.8 && !e) for (let i = 0; i < 11; i++) { const x = cx - rx * 0.8 + i * rx * 0.16, h = 2 + hash(i, Math.floor(t * 10), 62) * 9, y = cy + ry * (0.86 - 0.3 * Math.abs(i - 5) / 5); A.line([[x, y], [x + 1, y + h]], Q[4]); A.px(x + 1, y + h, Q[6]); }
}
// frost on the ground: a spiked patch with bright veins
function frost(A, rx, r, k) {
  const I = PAL.ice, e = Array.from({ length: 22 }, (_, i) => (i % 2 ? rx * 0.72 : rx) * (0.88 + r() * 0.24));
  star(A, 0, 1, e, 0.3, I[2], 1); star(A, 0, 1, e, 0.3, I[3], 0.88); star(A, 0, 1, e, 0.3, I[4], 0.62);
  for (let i = 0; i < 11; i++) { const a = i * 2 * TAU / 22; A.line([[Math.cos(a) * rx * 0.2, 1 + Math.sin(a) * rx * 0.06], [Math.cos(a) * rx * 0.8 * k, 1 + Math.sin(a) * rx * 0.24 * k]], I[5]); }
}
/* ---------- Fireball, frame by frame ---------- */
const HEAT = [F[1], F[2], F[3], F[4], F[5], F[6]], CUT = [0.02, 0.17, 0.35, 0.55, 0.76, 0.95];
const hot = (T) => (T > 0.86 ? F[6] : T > 0.68 ? F[5] : T > 0.48 ? F[4] : T > 0.28 ? F[3] : T > 0.12 ? F[2] : F[1]);
const layers = () => ({ back: new Art(), front: new Art() });
// a small fire on the ground: x, y its foot, h its height now
function flamelet(A, x, y, h, w, t, k) {
  if (h < 1.5) return;
  field(A, [x - w - 4, y - h - 2, x + w + 4, y + 1], HEAT, CUT, (px, py) => {
    const u = (y + 1 - py) / h; if (u < 0 || u > 1) return null;
    const c = x + (noise(u * 2 - t * 5, k, 3) - 0.5) * 7 * u, d = Math.abs(px - c) / (w * (1.05 - u) ** 0.65 + 0.4);
    return 1.02 - d * 0.8 - u * 0.45 - noise(px / 3.2, py / 5 + t * 9, k) * 0.55;
  });
}
const AIR = 150 / FPS;  // the ball's speed (the preset's) in px a frame: what hangs in the air falls back this much
// a scrap of fire: circles [x, y, radius, heat], the hottest wins; rag = how much the noise eats into them
function scrap(A, circles, k, rag) {
  const X = circles.map((c) => c[0]), Y = circles.map((c) => c[1]);
  field(A, [Math.min(...X) - 6, Math.min(...Y) - 6, Math.max(...X) + 6, Math.max(...Y) + 6], HEAT, CUT, (x, y) => {
    let h = -1; for (const [cx, cy, r, t] of circles) { const d = Math.hypot(x - cx, y - cy) / r; if (d < 1) h = Math.max(h, t * (1.15 - d * 0.75)); }
    return h < 0 ? null : h - (noise(x / 3.2 + 40, y / 2.4 + 40, k) - 0.4) * rag;
  });
}
export const fireball = {
  GROW: 12, LOOP: 12, HITS: 40,
  // the ground under the target heats up; f counts from the start of the cast, k = 0..1 how close the ball is
  mark(f, k) {
    const L = layers(), t = f / FPS, rx = 29, ry = 8.4;
    glow(L.back, 0, 0, rx + 5, ry + 3, F[2], 26 + 44 * k, t);
    for (let i = 0; i < 260; i++) {
      const a = i * TAU / 260, u = a / TAU, on = noise(u * 11 + 3, t * 1.6, 21, 11); if (on > 0.25 + 0.75 * k) continue;
      const j = 1 + (noise(u * 8, 2, 22, 8) - 0.5) * 0.22, x = Math.cos(a) * rx * j, y = Math.sin(a) * ry * j, A = Math.sin(a) < 0 ? L.back : L.front;
      const h = (1 + 11 * k) * noise(u * 26 + t * 2, t * 7, 23, 0) ** 1.6;
      for (let q = 0; q <= h; q++) A.px(x + (noise(q / 4 - t * 6, u * 9, 24) - 0.5) * q * 0.7, y - q, hot(0.8 - q / (h + 1) * 0.72));
    }
    return L;
  },
  // fire winds into the hand; k = 0..1 through the wind-up
  cast(f, k) {
    const L = layers(), A = L.front, t = f / FPS, R = 4 + 6 * k;
    glow(A, 0, 0, R + 7, R + 7, F[3], 50, t);
    field(A, [-R - 3, -R - 3, R + 3, R + 3], HEAT, CUT, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x) / TAU; return 1.18 - r / R - noise(a * 4 + r * 0.16 + t * 7, r / 5 - t * 6, 31, 4) * 0.75; });
    A.ell(0, 0, 1.2 + 1.3 * k, 1.2 + 1.3 * k, F[6]);
    const r = rng(5); for (let i = 0; i < 14; i++) { const b = r(), a0 = r() * TAU, u = (t * 2.6 + b) % 1, d = (1 - u) * (16 + r() * 8); A.px(Math.cos(a0 + u * 2.6) * d, Math.sin(a0 + u * 2.6) * d, hot(0.25 + u * 0.7)); }
    return L;
  },
  // the ball: 12 frames out of the hand, then a loop of 12; it flies toward +x. The ball (17 px with its edge) is the main shape and
  // has no tail: it leaves torn scraps of fire hanging in the air, which rise, shrink and cool there, at most 1.5 balls behind it
  fly(f) {
    const L = layers(), A = L.front, n = f % 12, ph = n / 12, roll = ph * TAU, S = new Art();
    const R = 7.6 * (f < 5 ? [1.22, 1.3, 1.12, 0.96, 0.98][f] : 1);  // it leaves the hand wide and settles
    glow(A, 0, 0, R + 6, R + 6, F[3], 62, 0);
    // one scrap a frame, big and small by turns, alive for 4 frames; age in frames
    for (let age = Math.min(4, f); age >= 1; age--) {
      const id = (n - age + 12) % 12, r = rng(60 + id), u = age / 4, y = [-3.4, 2.6, 0.4, -1.6, 3.8, -4.2, 1.4, -0.6, 4.2, -2.8, 2, -3.8][id], q = (id % 2 ? 3.3 : 5) * (1 - u * 0.5), x = -(age - 1) * (AIR - 1.4) - 7;
      const p = Array.from({ length: 4 }, (_, i) => [x - i * q * 0.5, y - u * 3 + Math.sin(i * 1.3 + id) * 1.6 - i * u * 0.8, q * (1 - i * 0.22), 0.98 - u * 0.36 - i * 0.09]);
      if (x - q * 2.2 < -31) p.length = 2;
      scrap(age === 1 ? S : A, p, 121 + id, 0.75 - u * 0.55);
      if (age < 3) { const ex = x - 3 + r() * 6, ey = y + (r() < 0.5 ? -1 : 1) * (q + 1 + r() * 2) - u * 2; A.px(ex, ey, hot(0.9 - u * 0.6)); }
    }
    // the ball rolls: its patches of heat turn once a loop, its rim is noise; white only in the small core
    field(S, [-R - 3, -R - 3, R + 3, R + 3], HEAT, CUT, (x, y) => {
      const r = Math.hypot(x, y), a = Math.atan2(y, x) / TAU, rim = R + (noise(a * 9 + 9, ph * 6, 43, 9) - 0.5) * 1.8, c = Math.cos(roll), s = Math.sin(roll);
      return r > rim ? null : clamp(0.92 - r / rim * 0.55 + (noise((x * c + y * s) / 3 + 30, (y * c - x * s) / 3 + 30, 45) - 0.5) * 0.95, 0.03, 0.94);
    });
    S.ell(1, -0.5, 3, 3, F[5]); S.ell(1.4, -0.9, 1.7, 1.7, F[6]);
    A.add(edge(S, F[0], 18));
    // sparks thrown off the hand at the release: they stay there while the ball leaves
    if (f < 4) { const r = rng(17); for (let i = 0; i < 12; i++) { const a = r() * TAU, d = (5 + r() * 5) * (1 + f * 0.35), x = Math.cos(a) * d - f * AIR, y = Math.sin(a) * d; if (x > -26 && r() > f * 0.18) { A.px(x, y, hot(0.95 - f * 0.2)); if (f < 2) A.px(x + 1, y, hot(0.7 - f * 0.2)); } } }
    return L;
  },
  hit(f) {
    const L = layers(), { back, front } = L, t = f / FPS, S = PAL.soot, r = rng(23);
    // the ground: scorch that fades out in a dither, cracks that cool
    if (f > 0) {
      const fade = clamp((t - 1.05) / 0.85), grow = clamp(t / 0.12);
      field(back, [-40, -12, 40, 14], [S[1], S[0]], [0.12, 0.42], (x, y) => { const d = Math.hypot(x / 36, (y - 1) / 10.5) / grow; return bayer(x, y) < fade ? null : 1 - d - noise(x / 6, y / 2.4, 51) * 0.5; }, 225);
      const T = 1 - t / 1.35; if (T > 0) for (let i = 0; i < 7; i++) {
        let a = (i % 2 ? 0 : Math.PI) + (r() - 0.5) * 2, x = 0, y = 1; const n = 9 + r() * 15;
        for (let j = 0; j < n; j++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 1.5; y += Math.sin(a) * 0.45; if (j / n < T * 1.4) back.px(x, y, hot(T * 0.95 - j / n * 0.35)); }
      }
    }
    if (f === 0) {
      // the flash: one uneven star of light, no edge, gone on the next frame
      const st = (k, c) => { const p = []; for (let i = 0; i < 22; i++) { const a = i * TAU / 22 + 0.1, big = i % 2, l = (big ? 22 + hash(i, 1, 7) * 34 : 12 + hash(i, 2, 7) * 5) * k; p.push([-3 + Math.cos(a) * l, -18 + Math.sin(a) * l * (Math.sin(a) > 0 ? 0.62 : 1)]); } front.poly(p, c); };
      glow(front, -2, -18, 52, 44, F[5], 80, 0); st(1, F[4]); st(0.84, F[5]); st(0.64, F[6]);
      shock(L, 24, 7, 3, [F[6], F[5]], 0, 61);
      return L;
    }
    // the shockwave runs out over the ground, thinner and more torn each frame
    const w = t / 0.42; if (w < 1) { const e = 1 - (1 - w) ** 2.6; shock(L, 18 + 58 * e, (18 + 58 * e) * 0.29, w < 0.3 ? 4 : w < 0.6 ? 3 : 2, w < 0.3 ? [F[6], F[5], F[4], F[3]] : w < 0.6 ? [F[5], F[4], F[2]] : [F[3], F[2]], 0.12 + w * 0.6, 61); }
    if (t < 0.4) glow(front, -2, -26, 46, 42, F[3], 54 * (1 - t / 0.4), t);
    // smoke: two flat greys eaten away by noise, drifting off to one side
    for (let i = 0; i < 15; i++) {
      const b = 0.12 + r() * 0.3, a = -Math.PI * (0.2 + 0.62 * r()), d = 12 + r() * 20, vy = 26 + r() * 26, u = (t - b) / (0.6 + r() * 0.45), dx = r() * 14 - 4; if (u <= 0 || u >= 1) continue;
      const x = Math.cos(a) * d * (1 - Math.exp(-(t - b) * 6)) + dx * u + Math.sin(t * 5 + i) * 1.6, y = -20 + Math.sin(a) * d - (1 - Math.exp(-(t - b) * 1.5)) * vy, R = 5 + 7 * u;
      field(front, [x - R, y - R, x + R, y + R], [S[2], S[1]], [0.05, 0.42], (px, py) => 1 - Math.hypot(px - x, (py - y) * 1.15) / R - noise(px / 4.5, py / 4 + t * 4, 70 + i) * (0.35 + 1.1 * u), 112);
    }
    // the blast: lumps of fire thrown out, each pointed where it flies, cooling and torn apart by rising noise
    const lumps = [[1, -17, 12.5, 0.24, 0, 0, 0, 1], [2, -26, 9.2, 0.3, 0, -1, 24, 1]];
    for (let i = 0; i < 30; i++) {
      const a = -Math.PI * (0.05 + 0.9 * (i + r() * 0.6) / 30), up = -Math.sin(a), d = (24 + 54 * up ** 1.4) * (0.65 + r() * 0.55) * (up < 0.6 && Math.cos(a) < 0 ? 0.55 : 1.05), life = 0.3 + r() * 0.34, e = 1 - Math.exp(-(t + 0.03) * (9 + r() * 5));
      lumps.push([Math.cos(a) * d * e + (r() - 0.5) * 6, -13 + Math.sin(a) * d * e - 34 * t * t * up + (r() - 0.5) * 6, 4 + r() ** 1.6 * 5, life, Math.cos(a), Math.sin(a), d, 0]);
    }
    const live = lumps.map(([x, y, R, life, ax, ay, sp, core]) => ({ x, y, T: 1 - t / life, R: R * clamp(0.55 + t * 7) * clamp((1 - t / life) * 2.2) ** 0.5, ax, ay, k: 1 + 1.5 * Math.exp(-t * 3) * (sp ? 1 : 0), core })).filter((b) => b.T > 0);
    const B = new Art();
    if (live.length) field(B, [-60, -112, 60, 8], HEAT, CUT, (x, y) => {
      const wx = x + (noise(x / 11, y / 9 + t * 8, 81) - 0.5) * 9, wy = y + (noise(x / 9, y / 11 + t * 8, 82) - 0.5) * 7; let S0 = 0, ST = 0;
      for (const b of live) { const dx = wx - b.x, dy = wy - b.y; if (Math.abs(dx) > b.R * 2 || Math.abs(dy) > b.R * 2) continue; const q = (dx * b.ax + dy * b.ay) / b.k, p = b.ax || b.ay ? (-dx * b.ay + dy * b.ax) / Math.max(0.35, 1 - 0.5 * q / b.R) : 0, dd = b.ax || b.ay ? q * q + p * p : dx * dx + dy * dy, g = 1 - dd / (b.R * b.R); if (g > 0) { S0 += g * g; ST += g * g * b.T; } }
      if (S0 < 0.02 || y > 5) return null;
      // rising curls: ridged noise cuts dark veins between the tongues, more of them as it cools
      const n = noise(wx / 7, y / 12 + t * 9, 83) * 0.6 + noise(wx / 3.4, y / 6.5 + t * 15, 84) * 0.4, v = 1 - Math.abs(noise(wx / 8.5 + 40, wy / 15 + t * 7, 85) * 2 - 1);
      // narrow beside the target on the caster's side, where its neighbour stands; free above the heads
      const waist = clamp((y + 50) / 8) * Math.max(0, -13 - x) / 7;
      return Math.min(1, S0 * 1.3) * (0.5 + 0.72 * ST / S0) - n * (0.55 + 0.8 * t) - v ** 4 * (0.42 + 0.6 * t) + clamp(1 - Math.hypot(x, (y + 20) * 0.8) / 11) * (0.4 - t * 1.1) - waist;
    });
    front.add(t < 0.18 ? edge(B, F[0], 21) : B);
    // small fires left behind, each with its own life, uneven around the target
    for (const [x, y, h, w1, b, life, k] of [[-26, 1, 13, 4, 0.12, 0.85, 1], [-15, 6, 8, 3, 0.2, 0.55, 2], [9, 7, 11, 3.6, 0.15, 1.05, 3], [27, 3, 16, 4.4, 0.1, 1.2, 4], [33, 0, 7, 2.6, 0.25, 0.7, 5], [-6, -7, 9, 3, 0.2, 0.6, 6], [18, -6, 11, 3.4, 0.18, 0.8, 7]]) {
      const u = (t - b) / life; if (u <= 0 || u >= 1) continue; const A = y < 0 ? back : front;
      flamelet(A, x, y, h * clamp(u * 7) * (1 - u) ** 0.55 * (0.8 + 0.4 * noise(t * 9, k, 7)), w1 * (1 - u * 0.4), t, 90 + k);
    }
    // burning scraps on arcs with a short tail, and embers that fall, land and go out
    for (let i = 0; i < 46; i++) {
      const scrap = i < 11, a = -Math.PI * (0.05 + 0.9 * r()), v = (scrap ? 95 : 60) + r() * 105, g = scrap ? 250 : 150, dr = 1.6, z = (r() - 0.5) * 16, life = 0.45 + r() * (scrap ? 0.4 : 0.95), b = r() * 0.09;
      const at = (q) => { const e = (1 - Math.exp(-dr * q)) / dr; return [Math.cos(a) * v * 0.62 * e, -16 + Math.sin(a) * v * e + g * q * q / 2]; }, q = t - b; if (q <= 0 || q > life) continue;
      const T = 1 - q / life; let [x, y] = at(q); if (Math.hypot(x, y + 16) < 17) continue; const down = y > z; if (down) { y = z; if (scrap) continue; }
      if (scrap) { for (let j = 4; j >= 0; j--) { const [tx, ty] = at(Math.max(0, q - j * 0.014)); front.px(tx, ty, hot(T * 1.05 - j * 0.15)); if (j < 2) front.px(tx + 1, ty, hot(T * 0.9 - j * 0.2)); if (j < 2) front.px(tx, ty - 1, hot(T * 0.75 - j * 0.2)); } }
      else { if (hash(i, f, 3) > T + 0.45) continue; const d = down ? 0 : (hash(i, 4, 4) - 0.5) * 9 * q; front.px(x + d, y, hot(T)); if (T > 0.6 && !down) front.px(x + d, y - 1, hot(T - 0.3)); }
    }
    return L;
  }
};

/* ---------- shared by the three ground skills ---------- */
// at(f, s): the whole effect on the target, one frame; f = 0 is the hit, f = -LEAD..-1 leads up to it, up to HITS - 1 after it.
// s squeezes it sideways: 1 for the foes, NARROW for a party member (they stand 22 px apart).
export const NARROW = 0.56;
// take pixels away in a dither, k = 0..1
function melt(A, k) { const { w: W, h: H } = A; if (k > 0) for (let p = 0; p < W * H; p++) if (A.d[p * 4 + 3] && bayer(p % W, Math.floor(p / W)) < k) A.d[p * 4 + 3] = 0; return A; }
// what rises beside the target goes behind the units: its neighbours stand there
const aside = (L, x, y) => (Math.abs(x) > 17 && y < -10 ? L.back : L.front);
const ease = (u) => 1 - (1 - clamp(u)) ** 3;

/* ---------- Thunder: white core, yellow body, dark orange edge ---------- */
// a trunk from the sky that never runs straight, forks, and thin arcs that leave it and join it again; p = thickness 0..1
function strike(L, r, p, s, y1 = -4) {
  const { back, front } = L, n = 9, K = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [i === n ? 0 : ((i % 2 ? 1 : -1) * (5 + r() * 9) + (1 - u) * 16) * (0.4 + 0.6 * s), lerp(-222, y1, clamp(u + (i % n ? (r() - 0.5) * 0.07 : 0)))]; });
  const T = K.slice(1).reduce((q, k, i) => q.concat(crooked(r, K[i], k, 1, 3.4).slice(1)), [K[0]]), P = (u) => T[Math.min(T.length - 1, Math.round(u * (T.length - 1)))];
  if (p > 0.5) for (let i = 0; i < T.length; i += 2) glow(back, T[i][0], T[i][1], 17 * s + 3, 13, Z[3], 46, i);
  const side = []; for (const [a, b, o] of [[0.12, 0.38, -21], [0.3, 0.6, 22], [0.5, 0.8, -20], [0.7, 0.96, 17]]) { const q = P(a), k = P(b), m = [(q[0] + k[0]) / 2 + o * s * (0.7 + r() * 0.5), (q[1] + k[1]) / 2]; side.push(crooked(r, q, m, 3, 5).concat(crooked(r, m, k, 3, 5))); }
  const out = [[0.18, -40, 34], [0.42, 44, 40], [0.58, -45, 40], [0.76, 34, 20]].map(([u, dx, dy]) => { const q = P(u + (r() - 0.5) * 0.1), k = [q[0] + dx * s * (0.7 + r() * 0.4), q[1] + dy], l = crooked(r, q, k, 4, 8 * s + 1), m = l[l.length >> 1]; side.push(crooked(r, m, [m[0] + dx * 0.25 * s, m[1] + dy * 0.9], 3, 5 * s)); return l; });
  for (const q of side) { front.line(q.map(([x, y]) => [x + 1, y]), Z[1]); front.line(q, Z[3]); }
  const B = new Art(); for (const [k, c] of [[1, Z[2]], [0.74, Z[3]], [0.5, Z[4]], [0.32, Z[5]]]) { bolt(B, T, 7.4 * k * p * (0.6 + 0.4 * s), 4.8 * k * p * (0.6 + 0.4 * s), c); out.forEach((q, i) => bolt(B, q, (3.3 - i * 0.3) * k * p, 0.5, c)); }
  if (p < 0.4) B.line(T, Z[5]);
  front.add(edge(B, Z[0], p > 0.4 ? 14 : 9));
}
export const thunder = {
  LEAD: 11, HITS: 24,
  cast(f, k) {
    const L = layers(), A = L.front, r = rng(400 + f), G = new Art(); glow(A, 0, 0, 8 + 7 * k, 8 + 7 * k, Z[3], 60, f);
    for (let i = 0; i < 3 + 4 * k; i++) { const a = i * 2.4 + r() * 1.6, d = 6 + r() * (5 + 9 * k), p = crooked(r, [Math.cos(a) * 2, Math.sin(a) * 2], [Math.cos(a) * d, Math.sin(a) * d], 2, 4); A.line(p.map(([x, y]) => [x + 1, y + 1]), Z[1]); A.line(p, Z[i % 2 ? 3 : 4]); }
    const R = 2 + 2.6 * k; G.ell(0, 0, R, R, Z[3]); G.ell(0, 0, R * 0.68, R * 0.68, Z[5]); A.add(G.outline(Z[0])); return L;
  },
  at(f, s = 1) {
    const L = layers(), { back, front } = L, t = f / FPS, r = rng(300 + f), RX = 38 * s;
    const arc = (A, a, b, n, amp, c = Z[3]) => { const p = crooked(r, a, b, n, amp); A.line(p.map(([x, y]) => [x, y + 1]), Z[1]); A.line(p, c); };
    const upright = (n, h) => { for (let i = 0; i < n; i++) { const a = r() * TAU, x = Math.cos(a) * RX, y = Math.sin(a) * RX * 0.29; arc(y < 0 ? back : front, [x, y], [x * (0.75 + r() * 0.3), y - h * (0.5 + r() * 0.6)], 2, 4, Z[i % 2 ? 3 : 4]); } };
    if (f < 0) { // charge: the sigil draws itself, current climbs off it and closes in, then a thin feeler comes down
      const u = 1 + f / 11; glow(back, 0, 1, RX * (0.5 + 0.7 * u), 5 + 10 * u, Z[3], 40 + 60 * u, t); sigil(L, RX, RX * 0.29, t, clamp(u * 1.7 + 0.1));
      upright(Math.floor(u * 6), 7 + 12 * u);
      const q = rng(41); for (let i = 0; i < 26; i++) { const a = q() * TAU, v = (u * 1.6 + q()) % 1, d = (1 - v) * (26 + q() * 24) * s, y0 = -8 - q() * 34; if (v < u * 1.4) front.px(Math.cos(a + v * 2) * d, y0 + Math.sin(a + v * 2) * d * 0.5, i % 9 ? Z[2 + (i + f + 99) % 4] : VIO); }
      if (f >= -2) { const n = f === -2 ? 5 : 8, p = [[(14 * s), -222]]; for (let i = 1; i <= n; i++) p.push([((i % 2 ? -1 : 1) * (3 + r() * 7)) * (0.4 + 0.6 * s), -222 + i * 22]); const T = p.slice(1).reduce((q0, k, i) => q0.concat(crooked(r, p[i], k, 2, 3).slice(1)), [p[0]]), G = new Art(); G.line(T.map(([x, y]) => [x + 1, y]), Z[3]); G.line(T, Z[5]); front.add(edge(G, Z[0], 5)); for (const j of [2, 4, 6]) if (p[j]) arc(front, p[j], [p[j][0] + (j % 4 ? 20 : -20) * s, p[j][1] + 24], 3, 5); }
      return L;
    }
    const cool = clamp(1 - f / 20), P = [1, 0.94, 0.66, 0.3, 0, 0.46, 0.16][f] || 0;
    { const G = new Art(), S = PAL.soot; field(G, [-34, -10, 34, 12], [S[1], S[0]], [0.14, 0.44], (x, y) => 1 - Math.hypot(x / (29 * s), (y - 1) / 8.4) - noise(x / 5, y / 2.2, 52) * 0.55, 215); back.add(melt(G, clamp((f - 11) / 12))); }
    if (f < 15) glow(back, 0, 1, RX * 1.45 * (0.6 + 0.4 * cool), 15 * (0.6 + 0.4 * cool), Z[3], (f % 3 ? 100 : 62) * cool, t);
    if (f < 12) { const G = layers(); sigil(G, RX, RX * 0.29, t, 1); back.add(melt(G.back, (f - 5) / 6)); front.add(melt(G.front, (f - 5) / 6)); }
    const w = (f + 1) / 9; if (w < 1) { const e = ease(w); shock(L, (16 + 48 * e) * s, (16 + 48 * e) * 0.28, w < 0.4 ? 3 : 2, w < 0.4 ? [Z[5], Z[3], Z[1]] : [Z[3], Z[1]], 0.1 + w * 0.6, 37); }
    if (P) strike(L, r, P, s);
    if (f < 4) { // where it lands: uneven rays, flatter below, new ones every frame
      const z = [1.3, 1, 0.66, 0.36][f], ray = (k, c) => front.poly(Array.from({ length: 26 }, (_, i) => { const a = i * TAU / 26 + 0.07, l = (i % 2 ? 11 + hash(i, 5, 4 + f) ** 1.5 * 32 : 8 + hash(i, 6, 4 + f) * 3) * k * z; return [Math.cos(a) * l * (0.35 + 0.65 * s), -9 + Math.sin(a) * l * (Math.sin(a) > 0 ? 0.4 : 0.9)]; }), c);
      if (f < 2) glow(front, 0, -12, 46 * s, 36, Z[4], 70, f); ray(1.07, Z[1]); ray(0.94, Z[2]); ray(0.8, Z[3]); ray(0.62, Z[4]); ray(0.5, Z[5]);
    }
    for (let i = 0, n = Math.round(7 * cool); i < n; i++) { const a = r() * TAU, d0 = (6 + r() * 14) * s, d = d0 + (12 + r() * 26) * s * (0.5 + 0.5 * cool); arc(Math.sin(a) < 0 ? back : front, [Math.cos(a) * d0, 1 + Math.sin(a) * d0 * 0.29], [Math.cos(a) * d, 1 + Math.sin(a) * d * 0.29], 3, 3.4, Z[i % 3 ? 3 : 5]); }
    if (f > 1 && f < 17) { upright(Math.round(4 * cool), 16); for (let i = 0; i < 2; i++) { const x = (r() - 0.5) * 34 * s, y = -4 - r() * 22; arc(front, [x, y], [x + (r() - 0.5) * 22 * s, y - 6 - r() * 8], 2, 5, Z[4]); } }
    const q = rng(43); for (let i = 0; i < 44; i++) { const a = -Math.PI * (0.04 + 0.92 * q()), v = 60 + q() * 130, life = 0.25 + q() * 0.6, k = 1 - t / life, e = (1 - Math.exp(-3 * t)) / 3, x = Math.cos(a) * (8 + v * e) * (0.4 + 0.6 * s), y = Math.min(6 - q() * 8, -10 + Math.sin(a) * v * e + 130 * t * t); if (k <= 0) continue; const c = i % 11 || f < 2 ? Z[k > 0.7 ? 5 : k > 0.4 ? 3 : 2] : VIO; if (i < 16 && k > 0.4) front.line([[x, y], [x - Math.cos(a) * 4 * k, y - Math.sin(a) * 4 * k + t * 5]], c); else front.px(x, y, c); }
    return L;
  }
};

/* ---------- Ice Spike ---------- */
// a loose piece of ice: uneven four-sided, one lit face
function shard(A, x, y, a, len, fat) {
  const I = PAL.ice, c = Math.cos(a * RAD), s = Math.sin(a * RAD), w = len * fat, P = (l, o) => [x + c * l - s * o, y + s * l + c * o], G = new Art(), p = [P(-len * 0.8, -w * 0.25), P(len * 0.05, -w), P(len, w * 0.1), P(-len * 0.35, w * 0.9)];
  G.poly(p, I[2]); G.poly([p[0], p[1], p[2]], I[4]); if (len > 4) G.line([p[1], p[2]], I[5]); A.add(len > 3 ? G.outline(I[0]) : G);
}
const CAGE = [[-27, -4, -118, 40, 5], [30, -5, -58, 34, 4.6], [-17, -6, -103, 66, 8], [21, -6, -74, 72, 9], [-3, -7, -95, 101, 11.5], [9, -4, -84, 55, 6], [35, 2, -38, 19, 3.6], [27, 4, -62, 33, 5.4], [-34, 2, -139, 24, 4], [-24, 5, -112, 37, 5.6], [16, 7, -80, 21, 4.6], [-12, 9, -97, 15, 3.6], [6, 10, -101, 12, 3]].map(([x, y, a, len, w]) => [x * 0.92, y, a, len * 0.83, w * 0.83]);
export const icespike = {
  LEAD: 12, HITS: 38,
  cast(f, k) {
    const I = PAL.ice, L = layers(), A = L.front, t = f / FPS, G = new Art(), R = 3 + 6 * k; glow(A, 0, 0, 7 + 8 * k, 7 + 8 * k, I[3], 60, t);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * 2.4, c = Math.cos(a), s = Math.sin(a); G.line([[0, 0], [c * R, s * R]], I[4]); if (k > 0.35) for (const b of [-0.75, 0.75]) G.line([[c * R * 0.56, s * R * 0.56], [c * R * 0.56 + Math.cos(a + b) * R * 0.36, s * R * 0.56 + Math.sin(a + b) * R * 0.36]], I[3]); }
    G.ell(0, 0, 1 + k, 1 + k, I[5]); A.add(G.outline(I[0]));
    const r = rng(6); for (let i = 0; i < 12; i++) { const b = r(), a = r() * TAU, u = (t * 2.4 + b) % 1, d = (1 - u) * (14 + r() * 9); A.px(Math.cos(a + u * 2.4) * d, Math.sin(a + u * 2.4) * d, I[3 + i % 3]); } return L;
  },
  at(f, s = 1) {
    const I = PAL.ice, L = layers(), { back, front } = L, t = f / FPS, lead = f < 0, u = 1 + f / 12, fog = lead ? ease(u) : clamp(1 - (f - 20) / 17);
    { const G = new Art(); frost(G, 37 * s * (lead ? 0.2 + 0.8 * ease(u) : 1), rng(12), 1); back.add(melt(G, clamp((f - 23) / 14))); }
    // frost ring: gathers as it opens, bursts at the hit, and once more as the crystals break
    if (lead) shock(L, (10 + 40 * u) * s, 3 + 11.5 * u, 1, [I[5]], 0.3 + 0.2 * u, 31); else for (const [f0, len, w, k] of [[0, 8, 3, 31], [10, 7, 2, 35]]) { const q = (f - f0 + 1) / len; if (q > 0 && q < 1) { const e = ease(q); shock(L, (24 + 40 * e) * s, (24 + 40 * e) * 0.285, w, [I[5], I[3], I[2]], 0.12 + q * 0.55, k); } }
    if (f > -3 && f < 14) { glow(back, 2, -34, 40 * s, 42, I[3], 50, t); orbiters(back, false, t * 3.4, s); }
    mist(back, 0, -7, 56 * s, 21, t * 1.3 + 3, [I[3], I[4], I[5]], 126 * fog, 33);
    CAGE.forEach(([x, y, a, len, w], i) => {
      const A = i < 10 ? back : front, late = i % 3 === 1 ? 1 : 0, g = [0, 0.16, 0.42, 0.72, 1.07, 1.02, 1][clamp(f + 4 - (f < 0 ? late : 0), 0, 6)], b = 8 + Math.floor(hash(i, 1, 77) * 4), c = Math.cos(a * RAD), z = Math.sin(a * RAD);
      if (!g) return; x *= s;
      if (f < b) { glass(A, [x, y, a, len * g, w * (0.6 + 0.4 * Math.min(1, g)) * (0.4 + 0.6 * s)], 40 + i, Math.max(0, f >> 1)); return; }
      // broken: a stump that melts, and pieces thrown out that turn to powder
      const q = (f - b) / FPS, G = new Art(); if (q < 0.7) { crystal(G, x, y, a, 5 + len * 0.17, w * 0.85, 1); A.add(melt(G, q / 0.35 - 1)); }
      for (let j = 0, n = 2 + Math.round(len / 15); j < n; j++) {
        const h = (k) => hash(i * 20 + j, k, 78), l = len * (0.2 + 0.8 * (j + h(1) * 0.6) / n), life = 0.35 + h(2) * 0.45, k = 1 - q / life; if (k <= 0) continue;
        const vx = c * 24 + (h(3) - 0.5) * 78 * s, vy = -18 - h(4) * 50, X = x + c * l + vx * q, Y = Math.min(8 - h(5) * 9, y + z * l + vy * q + 105 * q * q), S = (1.4 + h(6) ** 2 * (3 + w * 0.8)) * Math.min(1, k * 2), D = aside(L, X, Y);
        if (S > 1.6) shard(D, X, Y, a + h(7) * 120 + q * (h(8) - 0.5) * 900, S, 0.4 + h(9) * 0.35); else D.px(X, Y, I[5]);
        for (let m = 0; m < 3; m++) if (q > 0.06 + m * 0.07) D.px(X - vx * 0.1 + (hash(j, m, 79) - 0.5) * 9, Y - 5 * m + Math.sin(t * 7 + m) * 2, I[3 + (m + j) % 3]);
      }
    });
    mist(front, 2, 4, 62 * s, 14, t * 1.6 + 5, [I[3], I[4], I[5]], 126 * fog, 34);
    if (f > -2 && f < 12) orbiters(front, true, t * 3.4, s);
    if (f === 0 || f === 1) { const F0 = (k, c) => front.poly(Array.from({ length: 16 }, (_, i) => { const a = i * TAU / 16 + 0.2 + f, l = (i % 2 ? 8 + hash(i, 3, 5 + f) * 20 : 3.4) * k * (f ? 0.6 : 1); return [-10 * s + Math.cos(a) * l, -91 + Math.sin(a) * l]; }), c); glow(front, -10 * s, -90, 19, 17, I[4], 84, 2); F0(1, I[3]); F0(0.72, I[5]); }
    // the burst out of the ground, then snow that hangs and sinks
    const r = rng(17); for (let i = 0; i < 30; i++) { const a = -Math.PI * (0.08 + 0.84 * r()), v = 70 + r() * 120, q = t + 0.1, life = 0.3 + r() * 0.35, e = (1 - Math.exp(-3.4 * q)) / 3.4, k = 1 - q / life; if (q <= 0 || k <= 0) continue; const x = Math.cos(a) * (18 + v * e) * s, y = Math.sin(a) * v * e + 130 * q * q; if (i < 11) splinter(front, x, y, a / RAD + q * 300, 2 + 2.6 * k, 1.2, true); else front.px(x, y, I[3 + i % 3]); }
    for (let i = 0; i < 44; i++) { const x = (r() - 0.5) * 108, b = r(), v = 7 + r() * 13, y0 = r(), on = lead ? b < u * 0.8 : b < fog * 1.2; if (!on) continue; const y = 6 - ((y0 * 100 - t * v + 400) % (lead ? 20 + 60 * u : 100)), X = (x + Math.sin(t * 2.4 + i) * 4) * s; if (i < 7) flake(front, X, y, i % 2 ? 2 : 3); else front.px(X, y, I[3 + i % 3]); }
    return L;
  }
};

/* ---------- Poison Rain ---------- */
function bead(A, x, y, q) { const G = new Art(); G.ell(x, y, q, q, Q[4]); if (q > 1.2) G.ell(x + q * 0.15, y - q * 0.15, q * 0.62, q * 0.62, Q[5]); G.px(x + q * 0.3, y - q * 0.45, Q[6]); A.add(q > 1.7 ? G.outline(Q[1]) : G); }
// a crown of thrown liquid: a low wide wall with a rolled, wavy lip, round beads on it and round beads let go; a = age 0..1
function crown(L, cx, cy, a, R, H, k, s) {
  const R1 = R * (0.5 + 0.62 * Math.sqrt(a)), h1 = H * Math.sin(Math.PI * Math.min(1, 0.16 + a * 0.84)), X = (th, d) => cx + Math.cos(th) * d * s, wall = (th) => { const j = (th / TAU + 1) * 13 + k * 0.37, i = Math.floor(j), d = Math.abs(j - i - 0.35 - 0.3 * hash(i % 13, 1, k)) * 13; return h1 * (0.3 + 0.12 * noise(th / TAU * 8 + 8, a * 2, k, 8) + (0.25 + 0.75 * hash(i % 13, 2, k)) * Math.max(0, 1 - (d / 3.6) ** 2) ** 0.7) * (Math.sin(th) > 0 ? 0.8 : 1.15); }, torn = 0.18 + (a > 0.45 ? (a - 0.45) * 1.3 : 0);
  for (const A of [L.back, L.front]) {
    const far = A === L.back, G = new Art();
    for (let i = 0; i <= 200; i++) {
      const th = (far ? -1 : 1) * Math.PI * i / 200, h = wall(th), y0 = cy + Math.sin(th) * R1 * 0.3; if (noise(th / TAU * 13 + 13, 4, k + 2, 13) < torn) continue;
      for (let q = -1.5; q <= h; q += 0.8) { const v = q / h, n = (noise(th * 7 + 30, q / 7 - a * 3, k + 1) - 0.5) * 0.9 + (Math.cos(th + 0.6) > 0.1 ? 0.14 : 0); G.ell(X(th, R1 + q * 0.75), y0 - q, 1.35, 1.2, v > 0.88 || (!far && v + n > 0.86) ? Q[5] : v + n > (far ? 0.7 : 0.42) ? Q[4] : v + n > 0.08 ? Q[3] : Q[2]); }
    }
    for (let i = 0; i <= 200; i++) { const th = (far ? -1 : 1) * Math.PI * i / 200, h = wall(th); if (Math.cos(th + 0.9) > 0.1 && noise(th / TAU * 13 + 13, 4, k + 2, 13) >= torn) G.px(X(th, R1 + h * 0.75), cy + Math.sin(th) * R1 * 0.3 - h - 0.6, Q[6]); }
    edge(G, Q[1], 15); for (let p = 0; p < W * H; p++) if (G.d[p * 4 + 3]) { const x = p % W - OX, y = Math.floor(p / W) - OY; (far ? A : aside(L, x, y)).px(x, y, G.d.subarray(p * 4, p * 4 + 3), G.d[p * 4 + 3] * 0.94); }
    for (let j = 0; j < 13; j++) { // beads: on the lip first, then away on their own arcs
      const th = (j + 0.35 + 0.3 * hash(j, 1, k) - k * 0.37) / 13 * TAU; if (Math.sin(th) < 0 !== far) continue; const q = 1.7 + hash(j, 2, k) * 1.6, b = Math.max(0, a - 0.22 - hash(j, 3, k) * 0.12), h = wall(th), v = 1 + hash(j, 4, k);
      bead(A === L.front ? aside(L, X(th, R1), -h - b * 30) : A, X(th, R1 + h * 0.75 + b * 17 * v), Math.min(cy + 8, cy + Math.sin(th) * R1 * 0.3 - h - 1 - b * 34 * v + b * b * 62), q * (1 - a * 0.35));
    }
  }
}
export const poisonrain = {
  LEAD: 13, HITS: 44,
  cast(f, k) {
    const L = layers(), A = L.front, t = f / FPS, R = 4 + 7 * k, G = new Art(); glow(A, 0, 0, R + 6, R + 6, Q[5], 50, t);
    field(G, [-R - 2, -R - 2, R + 2, R + 2], [Q[1], Q[2], Q[3], Q[4], Q[5]], [0.08, 0.24, 0.42, 0.6, 0.78], (x, y) => { const d = Math.hypot(x, y), a = Math.atan2(y, x) / TAU; return 1.25 - d / R - noise(a * 3 + d * 0.2 - t * 5 + 30, d / 5, 32, 3) * 0.7; }); A.add(edge(G, Q[0], 14)); A.ell(0.5, -0.5, 1 + k, 1 + k, Q[6]);
    for (let i = 0; i < 6; i++) { const u = (t * 1.7 + hash(i, 1, 33)) % 1, x = (hash(i, 2, 33) - 0.5) * 22, y = 6 - u * 20; if (k > 0.2) bead(A, x, y, 0.8 + hash(i, 3, 33) * 1.1); } return L;
  },
  at(f, s = 1) {
    const L = layers(), { back, front } = L, t = f / FPS, lead = f < 0, u = 1 + f / 13, wet = clamp((f + 3) / 7), dry = clamp((f - 27) / 15), fog = lead ? clamp(u * 1.3 - 0.35) : 1 - clamp((f - 24) / 19);
    glow(back, 0, 1, 52 * s, 15, Q[3], 92 * (lead ? u : 1 - dry), t);
    if (wet) { const G = new Art(); pool(G, 42 * s * (0.3 + 0.7 * wet), 11 * (0.3 + 0.7 * wet), t); back.add(melt(G, dry)); }
    for (const [f0, k] of [[0, 43], [4, 44]]) { const q = (f - f0 + 1) / 11; if (q > 0 && q < 1) { const e = ease(q); shock(L, (18 + 42 * e) * s, (18 + 42 * e) * 0.28, q < 0.4 ? 2 : 1, [Q[5], Q[3]], 0.15 + q * 0.5, k); } }
    mist(back, 3, -10, 60 * s, 23, t * 0.9 + 2, [Q[2], Q[3], Q[4]], 126 * fog, 45);
    // dark, bubbling spots mark the place before the rain, and bubbles go on swelling and bursting in the pool
    for (let i = 0; i < 13; i++) { const h = (k) => hash(i, k, 63), per = 0.45 + h(1) * 0.4, v = (t + 1 + h(2)) / per, c = Math.floor(v), q = v - c, a = hash(i, c, 64) * TAU, d = Math.sqrt(hash(i, c, 65)) * 34 * s, x = Math.cos(a) * d, y = 1 + Math.sin(a) * d * 0.27 / s ** 0.5, A = Math.sin(a) < 0 ? back : front, R = 1.2 + h(3) * 2.6; if (h(4) > (lead ? u * 0.7 : 1 - dry * 1.4)) continue; if (q < 0.78) { const z = R * Math.min(1, q * 2); if (z > 0.8) bubble(A, x, y - q * 3, z); } else for (let j = 0; j < 6; j++) A.px(x + Math.cos(j * 1.05) * R * 1.5, y - 3 + Math.sin(j * 1.05) * R * 1.2, Q[5 + j % 2]); }
    // rain: every drop has its own size and speed and lands in a ring
    for (let i = 0; i < 46; i++) {
      const h = (k) => hash(i, k, 66), z = h(1), per = 0.42 - z * 0.13, v = (t + 0.25 - h(2) * per) / per, c = Math.floor(v), q = v - c, born = c * per - 0.25 + h(2) * per, k = (n, m = c) => hash(i * 50 + m, n, 67), spot = (m) => { const a = k(1, m) * TAU, d = Math.sqrt(k(2, m)) * 37 * s; return [Math.cos(a) * d, 1 + Math.sin(a) * 10.5 * Math.sqrt(k(2, m))]; };
      if (c >= 0 && born < 0.72) { const [x, y] = spot(c), Y = lerp(-64, y, q ** 1.25); raindrop(y < 0 ? back : aside(L, x, Y), x + (1 - q) * 3, Y, i % 3 ? 1.2 : 1.7 + z * z * 1.9, 5 + z * 9); }
      if (c >= 1 && born - per < 0.72 && q < 0.5) { const [x, y] = spot(c - 1), A = y < 0 ? back : front, R = 2 + q * 11; for (let a = 0; a < TAU; a += 0.16) A.px(x + Math.cos(a) * R * (0.4 + 0.6 * s), y + Math.sin(a) * R * 0.32, Q[q < 0.25 ? 6 : 5], 220); if (q < 0.3) for (const o of [-1, 1]) A.ell(x + o * (1.5 + q * 13), y - 2 - Math.sin(q * 10) * 4, 1, 1, Q[5]); }
    }
    // the three hits, 100 ms apart: each throws up its own crown
    for (const [f0, cx, cy, R, H, k] of [[0, -2, 0, 21, 9, 91], [2, 3, 1, 27, 11, 94], [4, 0, 1, 32, 12.5, 97]]) { const a = (f - f0 + 0.6) / 9; if (a >= 0 && a < 1) crown(L, cx * s, cy, a, R, H, k, s); }
    // vapour climbing off the pool
    for (let i = 0; i < 12; i++) { const h = (k) => hash(i, k, 68), b = 0.25 + h(1) * 0.9, q = (t - b) / (0.75 + h(2) * 0.4); if (q <= 0 || q >= 1) continue; const x = ((h(3) - 0.5) * 60 + Math.sin(t * 3 + i) * 4) * s, y = -4 - q * (30 + h(4) * 26), R = (5 + 5 * q) * (0.5 + 0.5 * s); field(front, [x - R, y - R * 1.5, x + R, y + R * 1.5], [Q[2], Q[3]], [0.05, 0.42], (px, py) => 1 - Math.hypot(px - x, (py - y) / 1.5) / R - noise(px / 4.5, py / 5 + t * 4, 70 + i) * (0.35 + 1.1 * q), 104); }
    mist(front, 2, 2, 60 * s, 16, t * 1.1 + 4, [Q[3], Q[4], Q[5]], 124 * fog, 47);
    { const e = clamp((f - 13) / 13); if (e < 1) storm(front, 0, -81 - 4 * (1 - s), 37.5 * s, 19.5 * (0.4 + 0.6 * s), t + 3, lead ? 0.3 + 0.7 * ease(u * 1.15) : 1, e, s); }
    // spores
    for (let i = 0; i < 46; i++) { const h = (k) => hash(i, k, 69); if (h(1) > (lead ? u * 0.7 : 1 - dry)) continue; const x = ((h(2) - 0.5) * 104 + Math.sin(t * 2 + i) * 6) * s, y = 5 - ((h(3) * 78 + (t + 1) * (6 + h(4) * 14)) % 78); front.px(x, y, Q[3 + (i + Math.floor(t * 6 + 9)) % 4]); if (i < 10) { front.px(x + 1, y, Q[4]); front.px(x, y + 1, Q[4]); } }
    return L;
  }
};

/* ---------- the sheets (export-sheet.mjs --fx-basic, manifest 1.25) ---------- */
// every piece as one strip of frames: at = where its anchor goes, lead = the ground frame that is the first hit (the frames before
// it lead up to it), loopFrom = play on from this frame until the ball lands. ground_party is the narrow one, for the skills foes cast.
const HITS = { fireball: ['impact', [0]], icespike: ['impact', [0]], thunder: ['impact', [0]], poisonrain: ['tick', [0, 2, 4]] }, WINDUP = 320 * FPS / 1000, MARK = 26;
const run = (n, fn) => Array.from({ length: n }, (_, f) => fn(f));
export const PIECES = {
  fireball: () => ({ cast: { at: 'hand', art: run(7, (f) => fireball.cast(f, f / WINDUP)) }, fly: { at: 'projectile', loopFrom: fireball.GROW, art: run(fireball.GROW + fireball.LOOP, fireball.fly) },
    ground: { at: 'target', lead: MARK, art: run(MARK, (f) => fireball.mark(f, (f / MARK) ** 1.3)).concat(run(fireball.HITS, fireball.hit)) } })
};
for (const [id, fx, party] of [['icespike', icespike], ['thunder', thunder, true], ['poisonrain', poisonrain, true]]) {
  const ground = (s) => ({ at: 'target', lead: fx.LEAD, art: run(fx.LEAD + fx.HITS, (f) => fx.at(f - fx.LEAD, s)) });
  PIECES[id] = () => ({ cast: { at: 'hand', art: run(7, (f) => fx.cast(f, f / WINDUP)) }, ground: ground(1), ...(party && { ground_party: ground(NARROW) }) });
}
// one layer of a piece, every frame cut to the same box (the box of all its pixels) -> { image, block }, null when it is empty
function strip(arts, foot, events, sheet) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (const { d } of arts) for (let p = 0; p < W * H; p++) if (d[p * 4 + 3]) { const x = p % W, y = (p - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, cols = Math.min(arts.length, Math.floor(2048 / w)), sheetW = cols * w, sheetH = Math.ceil(arts.length / cols) * h, data = new Uint8ClampedArray(sheetW * sheetH * 4), anchor = { x: OX - x0, y: OY - y0 + foot };
  const frames = arts.map(({ d }, i) => {
    const x = i % cols * w, y = Math.floor(i / cols) * h;
    for (let j = 0; j < h; j++) data.set(d.subarray(((y0 + j) * W + x0) * 4, ((y0 + j) * W + x0 + w) * 4), ((y + j) * sheetW + x) * 4);
    return { x, y, w, h, duration: 1000 / FPS, ...(events[i] && { events: [{ type: events[i], ...anchor }] }) };
  });
  return { image: { w: sheetW, h: sheetH, data }, block: { sheet, sheetW, sheetH, frameW: w, frameH: h, anchor, frames } };
}
let built = null;
// -> { files: { rel: { w, h, data } }, block: manifest.fxBasic }; the art never changes, so it is drawn once
export function buildFxBasic() {
  if (built) return built;
  const files = {}, skills = {};
  for (const id in PIECES) {
    skills[id] = {};
    for (const [name, { art, at, ...rest }] of Object.entries(PIECES[id]())) {
      const [type, hits] = HITS[id], ev = 'lead' in rest ? Object.fromEntries(hits.map((h) => [rest.lead + h, type])) : {}, P = skills[id][name] = { at, count: art.length, ...rest };
      for (const l of ['back', 'front']) {
        // drawn one pixel above the feet's row; events only on the front layer
        const rel = `fx-basic/${id}-${name}-${l}.png`, s = strip(art.map((L) => L[l]), at === 'target' ? 1 : 0, l === 'front' ? ev : {}, rel);
        if (s) { files[rel] = s.image; P[l] = s.block; }
      }
    }
  }
  return (built = { files, block: { fps: FPS, skills } });
}

// the drawing kit, for fx-lanjutan.mjs
export { clamp, crooked, bolt, ease, edge, field, flake, glass, glow, hash, hot, lerp, melt, mist, noise, shard, shock, sigil, strike, HEAT, CUT };
