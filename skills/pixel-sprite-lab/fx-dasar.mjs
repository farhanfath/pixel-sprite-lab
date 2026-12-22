// Pixel Sprite Lab: fx-dasar.mjs (Node only). New art for the four basic ELYVANE skills (fireball, icespike, thunder, poisonrain),
// for the direction check; not wired into the registry, the exporter or any preset yet.
// Layers that move on their own (core, flames or crystals, particles, mist, ground), never one mirrored shape. Flames, mist
// and liquid are a heat field cut by flowing noise into flat colour bands, so their outline is new on every frame. Only the
// main mass has a dark edge; particles, glow and mist have none.
// Everything faces right (the caster stands at -x); mirror for the party. Lit from the upper right, so the mirrored art
// (the party's, seen most) is lit from the upper left like the sprites and the forest.
// Origin: the target's feet (y up is negative), the ball's centre for fly, the hand for cast. Layers: back is drawn behind
// the units, front over them.
// fireball: mark(f), cast(f), fly(f), hit(f), FPS frames a second. pose(skill, 0..3) -> { back, front, cast }: the other three.
import { rng } from './fx-forge.mjs';

const W = 260, H = 270, OX = 150, OY = 220, TAU = Math.PI * 2, RAD = Math.PI / 180;
export const SIZE = { W, H, OX, OY };
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// dark -> light; 0 is the outline
export const PAL = {
  fire: ['#4a1522', '#9c2328', '#dc4526', '#f5832a', '#fdbd3c', '#ffe97a', '#fffdf0'],
  ice: ['#143660', '#1c66a4', '#2aa7dc', '#74dff5', '#c6f6ff', '#ffffff'],
  bolt: ['#24176b', '#7a4be6', '#35b4f2', '#93e6ff', '#d8f6ff', '#ffffff'],
  acid: ['#0c2a20', '#154532', '#1f6a40', '#369a48', '#4fae2c', '#a6ea38', '#f0ffa6'],
  soot: ['#33252b', '#4d3a3c', '#6b5450']
};
for (const k in PAL) PAL[k] = PAL[k].map(hex);

export class Art {
  constructor() { this.d = new Uint8Array(W * H * 4); }
  px(x, y, c, a = 255) {
    x = Math.floor(x + OX); y = Math.floor(y + OY); if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 4, k = a / 255, b = this.d[o + 3] / 255, A = k + b * (1 - k); if (!A) return;
    for (let i = 0; i < 3; i++) this.d[o + i] = Math.round((c[i] * k + this.d[o + i] * b * (1 - k)) / A);
    this.d[o + 3] = Math.round(A * 255);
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
    const s = this.d.slice(), on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s[(y * W + x) * 4 + 3] > 200;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.px(x - OX, y - OY, c);
    return this;
  }
  add(b, a = 1) { for (let p = 0; p < W * H; p++) if (b.d[p * 4 + 3]) this.px(p % W - OX, Math.floor(p / W) - OY, b.d.subarray(p * 4, p * 4 + 3), b.d[p * 4 + 3] * a); return this; }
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
  const s = A.d.slice(), on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s[(y * W + x) * 4 + 3] > 200;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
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
// a flame tongue: [x, y, angle in degrees (-90 = up), length, half-width, curl in radians, S-bend]; k scales the inner bands
function tongue([x, y, a, len, w, curl = 0, sway = 0], k = 1) {
  const L = [], R = [], n = 14; let px = x, py = y;
  for (let i = 0; i <= n; i++) {
    const u = i / n, h = a * RAD + curl * (u * 1.7 - 0.45) + sway * Math.sin(u * 5.2), hw = w * k * Math.pow(1 - u, 0.85) * (0.8 + 1.1 * u);
    if (i) { px += Math.cos(h) * len * k ** 0.8 / n; py += Math.sin(h) * len * k ** 0.8 / n; }
    L.push([px + Math.sin(h) * hw, py - Math.cos(h) * hw]); R.unshift([px - Math.sin(h) * hw, py + Math.cos(h) * hw]);
  }
  return L.concat(R);
}
// a fire: every tongue's outer band first, then the next band in, so the tongues melt into one shape
function flames(list, cols, blobs = [], ks = [1, 0.78, 0.57, 0.37, 0.2]) {
  const A = new Art();
  cols.forEach((c, i) => { for (const [x, y, rx, ry] of blobs) A.ell(x, y, rx * ks[i], ry * ks[i], c); for (const t of list) if (t[4] * ks[i] >= 0.8) A.poly(tongue(t, ks[i]), c); });
  return A;
}
const F = PAL.fire, FIRE = [F[1], F[2], F[3], F[4], F[5]];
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
// a jagged path from a to b: n kinks thrown sideways by amp, alternating
function zig(r, a, b, n, amp) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, p = [a];
  for (let i = 1; i < n; i++) { const u = (i + (r() - 0.5) * 0.5) / n, o = (i % 2 ? 1 : -1) * amp * (0.55 + r() * 0.6); p.push([a[0] + dx * u - dy / l * o, a[1] + dy * u + dx / l * o]); }
  p.push(b); return p;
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
const Z = PAL.bolt;
function lightning(paths) { // [path, w0, w1]
  const A = new Art();
  [[1, Z[2]], [0.68, Z[3]], [0.36, Z[5]]].forEach(([k, c], i) => { for (const [p, a, b] of paths) { bolt(A, p, a * k, b * k, c); if (i === 0 || (i === 1 && a > 1)) A.line(p, i ? Z[3] : Z[2]); if (i === 2) A.line(p, a > 1.6 ? Z[5] : Z[4]); } });
  return A.outline(Z[0]);
}
// a star of spikes, squashed onto the ground
function star(A, x, y, rs, sq, c, k = 1, turn = 0) { A.poly(rs.map((r, i) => { const a = turn + i * TAU / rs.length; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k * sq]; }), c); }
const Q = PAL.acid;
// a cloud: one dark mass, a lit upper side, highlights only on the lobes marked as lit ([x, y, r, lit])
function cloud(lobes) {
  const A = new Art();
  for (const [x, y, r] of lobes) A.ell(x, y, r, r * 0.86, Q[1]);
  for (const [x, y, r, lit] of lobes) if (lit) A.ell(x + r * 0.1, y - r * 0.14, r * 0.86, r * 0.7, Q[2]);
  for (const [x, y, r, lit] of lobes) if (lit > 1) { A.ell(x + r * 0.26, y - r * 0.36, r * 0.52, r * 0.34, Q[3]); A.ell(x + r * 0.1, y - r * 0.12, r * 0.56, r * 0.3, Q[2]); }
  return A;
}
// smoke or vapour: a thread that winds upward, thick in the middle, one flat tone
function thread(A, x, y, h, w, amp, c, a) {
  const G = new Art(); for (let k = 0; k <= h * 2; k++) { const u = k / (h * 2), r = w * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)) ** 0.8; G.ell(x + Math.sin(u * 6.5) * amp * (0.4 + u), y - u * h, Math.max(0.7, r), Math.max(0.7, r * 0.8), c); }
  A.add(G, a);
}
function drop(A, x, y, r, len) {
  const G = new Art();
  G.poly([[x - r, y], [x - 0.4, y - len], [x + 0.6, y - len], [x + r, y]], Q[4]); G.ell(x, y, r, r, Q[4]);
  G.poly([[x - r * 0.55, y], [x, y - len * 0.7], [x + r * 0.5, y]], Q[5]); G.ell(x + r * 0.12, y - r * 0.1, r * 0.66, r * 0.7, Q[5]); G.ell(x + r * 0.3, y - r * 0.1, Math.max(0.8, r * 0.3), Math.max(0.8, r * 0.36), Q[6]);
  A.add(G.outline(Q[0]));
}
function bubble(A, x, y, r) { const G = new Art(); G.ell(x, y, r, r, Q[4]); G.ell(x + r * 0.1, y - r * 0.15, r * 0.7, r * 0.66, Q[5]); G.px(x + r * 0.35, y - r * 0.5, Q[6]); G.px(x + r * 0.35 - 1, y - r * 0.5, Q[6]); A.add(G.outline(Q[0])); }
// a puddle with a wavy edge
function puddle(A, rx, ry, seed, y = 1) {
  const e = (k) => Array.from({ length: 40 }, (_, i) => { const a = i * TAU / 40, w = 1 + 0.09 * Math.sin(a * 5 + seed) + 0.06 * Math.sin(a * 8 + seed * 2); return [Math.cos(a) * rx * w * k, y + Math.sin(a) * ry * w * k]; });
  const G = new Art(); G.poly(e(1), Q[2]); G.poly(e(0.9), Q[4]); G.poly(e(0.66).map(([a, b]) => [a + rx * 0.06, b - ry * 0.1]), Q[5]); A.add(G.outline(Q[0]));
}

/* ---------- the skills: four poses each (gather, arrive, strike, remains) ---------- */
const DRAW = {
  icespike: [
    ({ back, front, cast }, r) => {
      const I = PAL.ice;
      frost(back, 32, r, 0.85); 
      for (const [x, y, a, l, w] of [[-27, -3, -100, 9, 2], [26, -4, -78, 10, 2.2]]) crystal(back, x, y, a, l, w);
      for (const [x, y, a, l, w] of [[-19, 7, -98, 9, 2.2], [17, 7, -80, 11, 2.4], [22, 6, -66, 7, 1.8]]) crystal(front, x, y, a, l, w);
      // a snow crystal opening in the hand, splinters drawn in
      cast.halo(0, 0, 12, 12, I[3], 46);
      const G = new Art(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + TAU / 12, c = Math.cos(a), s = Math.sin(a); G.line([[0, 0], [c * 8, s * 8]], I[4]); for (const b of [-0.75, 0.75]) G.line([[c * 4.5, s * 4.5], [c * 4.5 + Math.cos(a + b) * 3, s * 4.5 + Math.sin(a + b) * 3]], I[3]); }
      G.ell(0, 0, 2, 2, I[5]); cast.add(G.outline(I[0]));
      for (const [a, d] of [[20, 14], [140, 13], [255, 15]]) splinter(cast, Math.cos(a * RAD) * d, Math.sin(a * RAD) * d, a + 180, 3, 1.4);
    },
    ({ back, front }, r) => {
      // spikes break out one after another toward the target, each bigger, leaning into the run
      const I = PAL.ice;
      frost(back, 30, r, 0.6);
      back.poly([[-112, 1], [-96, -2], [-70, -3], [-20, -5], [-16, 6], [-64, 7], [-90, 5]], I[3], 150); back.poly([[-104, 1], [-70, -1], [-22, -2], [-24, 4], [-66, 4]], I[4], 190);
      [[-106, 0, -76, 9, 2.2], [-95, 2, -70, 14, 3], [-83, -2, -80, 19, 3.6], [-72, 2, -64, 21, 3.8], [-60, -2, -76, 30, 5], [-48, 3, -58, 27, 4.6], [-37, -1, -70, 42, 6.4], [-27, 4, -52, 27, 5]].forEach((c) => crystal(front, ...c));
      for (const [x, y, a] of [[-52, -36, -50], [-30, -47, -70], [-70, -27, -110], [-20, -28, -30]]) splinter(front, x, y, a, 4, 1.6);
    },
    (L, r) => {
      // the cage, the moment it stands: clear crystals of uneven size and lean, frost mist, splinters and snow circling it
      const I = PAL.ice, { back, front } = L;
      frost(back, 41, r, 1); shock(L, 58, 16.5, 3, [I[5], I[3], I[2]], 0.34, 31); glow(back, 2, -40, 46, 50, I[3], 52, 1);
      orbiters(back, false);
      [[-27, -4, -118, 40, 5], [30, -5, -58, 34, 4.6], [-17, -6, -103, 66, 8], [21, -6, -74, 72, 9], [-3, -7, -95, 101, 11.5], [9, -4, -84, 55, 6], [35, 2, -38, 19, 3.6], [27, 4, -62, 33, 5.4]].forEach((c, i) => glass(back, c, 40 + i));
      mist(back, 0, -4, 46, 15, 3, [I[2], I[3]], 105, 33);
      [[-34, 2, -139, 24, 4], [-24, 5, -112, 37, 5.6], [16, 7, -80, 21, 4.6], [-12, 9, -97, 15, 3.6], [6, 10, -101, 12, 3]].forEach((c, i) => glass(front, c, 60 + i));
      mist(front, -3, 6, 44, 8, 5, [I[3], I[4]], 100, 34);
      orbiters(front, true);
      // the flash at full height, on the tallest tip only
      const F0 = (k, c) => front.poly(Array.from({ length: 16 }, (_, i) => { const a = i * TAU / 16 + 0.2, l = (i % 2 ? 7 + hash(i, 3, 5) * 17 : 3) * k; return [-12 + Math.cos(a) * l, -106 + Math.sin(a) * l]; }), c); glow(front, -12, -106, 20, 18, I[4], 80, 2); F0(1, I[3]); F0(0.7, I[5]);
      for (let i = 0; i < 13; i++) { const a = -Math.PI * r(), d = 34 + r() * 26; splinter(front, Math.cos(a) * d * 0.95, -22 + Math.sin(a) * d * 1.05, a / RAD, 2.5 + r() * 3.5, 1 + r() * 1.2, true); }
      for (let i = 0; i < 34; i++) { const x = (r() - 0.5) * 104, y = 4 - r() * 100; if (i < 6) flake(front, x, y, i % 2 ? 2 : 3); else front.px(x, y, I[3 + i % 3]); }
    },
    ({ back, front }, r) => {
      // snapped stumps on frost, splinters thrown out and falling
      const I = PAL.ice;
      frost(back, 36, r, 0.8);
      [[-15, -4, -101, 25, 7, 1], [16, -4, -79, 20, 6.4, 1]].forEach((c) => crystal(back, ...c));
      [[-25, 4, -112, 15, 4.6, 1], [24, 5, -70, 14, 4.6, 1], [3, 8, -88, 9, 4, 1]].forEach((c) => crystal(front, ...c));
      for (const [x, y, a, l, w] of [[-33, -30, -150, 7, 2.6], [-19, -52, -115, 8, 2.8], [2, -64, -80, 6, 2.2], [21, -49, -50, 8, 2.8], [35, -35, -25, 6, 2.4], [-41, -10, 160, 5, 2], [41, -11, 20, 5, 2], [-6, -40, -100, 5, 2], [11, -32, -60, 5, 2]]) splinter(front, x, y, a, l, w);
      for (const [x, y, s] of [[-27, -44, 2], [12, -56, 2], [30, -21, 1]]) twinkle(front, x, y, s, I[5], I[3]);
      for (let k = 0; k < 10; k++) front.px(-38 + r() * 76, -8 - r() * 58, I[5]);
    }
  ],
  thunder: [
    ({ back, front, cast }, r) => {
      // a broken, hard-cornered ring of current on the ground
      back.halo(0, 0, 36, 11, Z[3], 40);
      const ring = (a0, a1, n) => { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), d = 30 + (i % 2 ? 4 : -2); p.push([Math.cos(a) * d, Math.sin(a) * d * 0.3]); } return p; };
      back.add(lightning([[ring(3.3, 4.5, 6), 1.3, 1.3], [ring(4.9, 6.1, 6), 1.3, 1.3]])); front.add(lightning([[ring(0.25, 1.35, 6), 1.4, 1.4], [ring(1.75, 2.95, 6), 1.4, 1.4]]));
      front.add(lightning([[zig(r, [-29, 3], [-33, -15], 3, 2.5), 1, 0.5], [zig(r, [28, 4], [31, -13], 3, 2.5), 1, 0.5]]));
      cast.halo(0, 0, 12, 12, Z[3], 42);
      cast.add(lightning([0, 1, 2, 3, 4].map((k) => { const a = k * TAU / 5 + 0.3; return [zig(r, [Math.cos(a) * 3, Math.sin(a) * 3], [Math.cos(a) * (9 + k % 2 * 4), Math.sin(a) * (9 + k % 2 * 4)], 3, 2.2), 1, 0.4]; })));
      const G = new Art(); G.ell(0, 0, 3.8, 3.8, Z[3]); G.ell(0, 0, 2.5, 2.5, Z[5]); cast.add(G.outline(Z[0]));
    },
    ({ back, front }, r) => {
      // the leader: a thin feeler from the sky that forks and stops short of the target
      back.halo(0, 0, 28, 8, Z[3], 60);
      const p = [[14, -222], [5, -192], [17, -176], [2, -148], [13, -132], [-3, -106], [8, -92], [-4, -68], [3, -56], [-1, -44]];
      front.add(lightning([[p, 1.3, 0.7], [zig(r, p[3], [-22, -118], 4, 3.5), 0.8, 0.4], [zig(r, p[6], [30, -66], 4, 3.5), 0.8, 0.4], [zig(r, p[7], [-20, -46], 3, 3), 0.7, 0.4]]));
      const g = [zig(r, [-24, 4], [-9, -17], 4, 3), zig(r, [23, 4], [9, -20], 4, 3)]; front.add(lightning(g.map((q) => [q, 1.2, 0.5])));
    },
    (L, r) => {
      // the strike: a trunk that never runs straight, side arcs that leave it and join it again, a field of current on the ground
      const { back, front } = L;
      glow(back, 0, 2, 60, 17, Z[1], 105, 1); sigil(L, 37, 10.6, 0.5); shock(L, 57, 16, 3, [Z[5], Z[3], Z[1]], 0.36, 37);
      const K = [[27, -222], [6, -179], [22, -170], [9, -139], [14, -131], [-13, -92], [10, -79], [3, -49], [9, -43], [-1, -4]], T = K.slice(1).reduce((p, q, i) => p.concat(crooked(r, K[i], q, 1, 3.4).slice(1)), [K[0]]), P = (u) => T[Math.min(T.length - 1, Math.round(u * (T.length - 1)))];
      for (let i = 0; i < T.length; i += 2) glow(back, T[i][0], T[i][1], 19, 13, Z[1], 40, i);
      glow(back, 0, -18, 46, 38, Z[2], 84, 3);
      const side = []; for (const [a, b, o] of [[0.12, 0.38, -21], [0.3, 0.6, 22], [0.5, 0.8, -20], [0.7, 0.96, 17]]) { const p = P(a), q = P(b), m = [(p[0] + q[0]) / 2 + o, (p[1] + q[1]) / 2]; side.push(crooked(r, p, m, 3, 5).concat(crooked(r, m, q, 3, 5))); }
      const out = [[0.2, -40, 34], [0.44, 44, 40], [0.6, -47, 44], [0.78, 40, 22]].map(([u, dx, dy]) => { const p = P(u), q = [p[0] + dx, p[1] + dy], l = crooked(r, p, q, 4, 9), m = l[l.length >> 1]; side.push(crooked(r, m, [m[0] + dx * 0.25, m[1] + dy * 0.9], 3, 5)); return l; });
      for (const p of side) { front.line(p.map(([x, y]) => [x + 1, y]), Z[1]); front.line(p, Z[3]); }
      const B = new Art(); for (const [k, c] of [[1, Z[1]], [0.72, Z[2]], [0.46, Z[4]], [0.26, Z[5]]]) { bolt(B, T, 7.4 * k, 4.6 * k, c); out.forEach((p, i) => bolt(B, p, (3.4 - i * 0.3) * k, 0.5, c)); }
      T.forEach(([x, y], i) => { if (hash(i, 1, 9) > 0.62) { const l = 3 + hash(i, 2, 9) * 7, d = hash(i, 3, 9) > 0.5 ? 1 : -1; B.line([[x, y], [x + d * l, y + l * 0.8]], Z[3]); } });
      front.add(edge(B, Z[0], 14));
      // where it lands: uneven rays of light, flatter below, no edge
      const ray = (k, c) => front.poly(Array.from({ length: 26 }, (_, i) => { const a = i * TAU / 26 + 0.07, l = (i % 2 ? 13 + hash(i, 5, 4) ** 1.5 * 34 : 9 + hash(i, 6, 4) * 3) * k; return [Math.cos(a) * l, -8 + Math.sin(a) * l * (Math.sin(a) > 0 ? 0.45 : 0.85)]; }), c); ray(1.06, Z[1]); ray(0.92, Z[2]); ray(0.76, Z[4]); ray(0.56, Z[5]);
      for (let i = 0; i < 9; i++) { const a = i * 0.72 + r() * 0.4, d = 34 + r() * 27, A = Math.sin(a) < 0 ? back : front, p = crooked(r, [Math.cos(a) * 14, Math.sin(a) * 4], [Math.cos(a) * d, Math.sin(a) * d * 0.29], 3, 3.4); A.line(p.map(([x, y]) => [x, y + 1]), Z[1]); A.line(p, i % 3 ? Z[3] : Z[5]); }
      for (let i = 0; i < 46; i++) { const a = -Math.PI * r(), d = 20 + r() * 38, x = Math.cos(a) * d, y = -8 + Math.sin(a) * d * 0.95, c = Z[2 + i % 4]; front.px(x, y, c); if (i < 16) front.line([[x, y], [x - Math.cos(a) * 4, y - Math.sin(a) * 4]], c); }
    },
    ({ back, front }, r) => {
      // the burn mark and the current still jumping in it; the bolt is gone but for a few violet pieces
      const S = PAL.soot, s = [36, 12, 20, 10, 27, 10, 20, 12, 37, 12, 20, 10, 28, 10, 20, 12]; star(back, 0, 1, s, 0.3, S[1]); star(back, 0, 1, s, 0.3, S[0], 0.7);
      front.add(lightning([[zig(r, [-34, 5], [-12, 8], 4, 2.8), 1.2, 0.6], [zig(r, [11, 8], [36, 4], 5, 2.8), 1.2, 0.6], [zig(r, [-16, -3], [-13, -28], 4, 3.4), 1, 0.5], [zig(r, [15, -8], [20, -31], 4, 3.4), 1, 0.5]]));
      const q0 = [[18, -222], [4, -184], [21, -170], [-3, -128], [17, -114], [-8, -74], [12, -62], [4, -30]];
      const V = new Art(); bolt(V, q0, 3.4, 1.8, Z[1]); V.line(q0, Z[3]); for (let y = -222; y < -20; y++) if (((y % 19) + 19) % 19 > 11) for (let x = -20; x < 30; x++) V.d[((y + OY) * W + x + OX) * 4 + 3] = 0;
      front.add(V, 0.9);
      for (const [x, y] of [[-25, -14], [27, -17], [-6, -40], [9, -47], [-31, -29], [33, -36]]) { front.px(x, y, Z[4]); front.px(x, y + 1, Z[2]); }
    }
  ],
  poisonrain: [
    ({ back, front, cast }, r) => {
      // the first thin cloud overhead; dark spots and bubbles come up where the rain will land
      const G = new Art(); for (const a of [0.2, 1.25, 2.3, 3.35, 4.4, 5.45]) for (let k = 0; k <= 8; k++) { const b = a + k * 0.085; G.ell(Math.cos(b) * 31, Math.sin(b) * 9, 2, 1.2, Q[5]); } back.halo(0, 0, 34, 10, Q[2], 60); back.add(G.outline(Q[0]));
      bubble(back, -20, -6, 2.6); bubble(front, -13, 8, 3); bubble(front, 21, 6, 2.6); bubble(front, 5, 9, 2);
      front.add(cloud([[-17, -70, 6, 1], [16, -70, 7, 1], [-7, -74, 9, 2], [7, -76, 10, 2], [0, -69, 8, 0]]).outline(Q[0]));
      cast.halo(0, 0, 12, 12, Q[5], 40);
      const C = new Art(); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; C.poly(tongue([Math.cos(a) * 3.4, Math.sin(a) * 3.4, a / RAD + 62, 11, 2.8, -1.7]), Q[2]); } C.ell(0, 0, 4.8, 4.8, Q[4]); C.ell(0.5, -0.6, 3.4, 3.4, Q[5]); C.ell(1.4, -1.6, 1.2, 1, Q[6]); cast.add(C.outline(Q[0]));
      bubble(cast, -10, -7, 1.6); bubble(cast, 8, -10, 2); bubble(cast, 8, 9, 1.4);
    },
    ({ back, front }) => {
      puddle(back, 20, 5, 1);
      drop(front, -17, -33, 3, 13); drop(front, 5, -46, 3.6, 15); drop(front, 19, -26, 3, 13); drop(front, -4, -14, 3, 12);
      front.add(bigCloud(-78, 0.88));
    },
    (L, r) => {
      // the downpour: a churning cloud with light pulsing inside, rain of every size, splashes, ripples, mist and spores
      const { back, front } = L;
      glow(back, 0, 1, 52, 15, Q[3], 90, 1); pool(back, 41, 11); shock(L, 56, 15.5, 2, [Q[5], Q[3]], 0.38, 43); shock(L, 46, 13, 1, [Q[6]], 0.55, 44);
      mist(back, 4, -9, 50, 17, 2, [Q[2], Q[3]], 110, 45);
      jets(back, [[-25, -2, -116, 33, 7, -0.55], [-15, -5, -101, 21, 7, -0.3], [-3, -6, -96, 42, 8.5, -0.3], [9, -6, -80, 25, 7, 0.4], [21, -4, -64, 37, 7.5, 0.55], [30, -1, -42, 17, 5, 0.4], [21, 6, -40, 11, 5, -0.4]], [[-20, -2, 12, 6], [0, -4, 18, 7], [20, -2, 13, 6]]);
      // rain: thin far streaks behind, heavy glowing drops in front
      for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 62, y = -66 + r() * 62, l = 3 + r() * 6; back.line([[x, y], [x + 1, y - l]], i % 3 ? Q[3] : Q[4], 190); }
      jets(front, [[-31, 1, -146, 15, 5, -0.5], [-20, 5, -114, 18, 6, -0.45], [-6, 8, -99, 9, 5, 0.3], [9, 8, -84, 9, 5, 0.4]], [[-21, 5, 11, 4.4], [0, 8, 17, 4.4], [17, 7, 10, 3.4]]);
      for (let i = 0; i < 15; i++) { const x = -31 + i * 4.4 + (r() - 0.5) * 4, y = -60 + r() * 52, k = r(); if (x < 20) raindrop(front, x, y, 1 + k * k * 2.6, 6 + k * 11); }
      // the small splashes of single drops around it
      for (const [x, y, q] of [[-36, 5, 7], [-19, 12, 5], [32, 9, 6], [42, 1, 5], [12, 13, 5]]) { for (let a = 0; a < TAU; a += 0.09) if (noise(a * 2, q, 56) > 0.3) front.px(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.32, Q[6]); front.ell(x, y - 2, 1.2, 2.4, Q[5]); for (const o of [-1, 1]) { const l = 2.5 + r() * 2.5; front.px(x + o * l, y - 3 - r() * 4, Q[5]); front.px(x + o * (l + 1.5), y - 1 - r() * 5, Q[6]); } }
      mist(front, -6, 5, 47, 9, 4, [Q[3], Q[4]], 96, 47);
      for (const [x, y, q] of [[-29, -17, 2.6], [31, -23, 3.2], [-41, -8, 1.8], [24, 6, 2.6], [-9, 9, 2.2], [44, -14, 1.6]]) { front.ell(x, y, q, q, Q[4], 130); for (let a = 0; a < TAU; a += 0.3) front.px(x + Math.cos(a) * q, y + Math.sin(a) * q, Q[5]); front.px(x + q * 0.4, y - q * 0.5, Q[6]); }
      storm(front, 0, -84, 44, 23, 3);
      for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 108, y = 5 - r() * 78; front.px(x, y, Q[3 + i % 4]); if (i < 9) { front.px(x + 1, y, Q[4]); front.px(x, y + 1, Q[4]); } }
    },
    ({ back, front }) => {
      // the pool boils down; bubbles swell and burst, thin vapour climbs
      puddle(back, 33, 8.5, 3);
      thread(front, -16, -14, 46, 2.8, 4, Q[3], 0.55); thread(front, 3, -30, 40, 2.6, -4, Q[3], 0.5); thread(front, 19, -12, 38, 2.4, 3.6, Q[3], 0.5);
      bubble(back, -24, -4, 3.4); bubble(back, 23, -5, 3); bubble(front, -13, 6, 4.6); bubble(front, 9, 8, 3.4); bubble(front, 22, 4, 2.6); bubble(front, -1, 9, 2);
      const G = new Art(); for (const [x, y] of [[-26, -13], [-21, -16], [-16, -12], [15, -9], [19, -12], [24, -9]]) G.ell(x, y, 1.2, 1.2, Q[5]); front.add(G.outline(Q[0]));
    }
  ]
};
// only the outline of a drawing
function rim(G, c) { const o = new Art().add(G).outline(c); for (let p = 3; p < o.d.length; p += 4) if (G.d[p]) o.d[p] = 0; return o; }
// a clear crystal: see-through facets, a refracted patch, a glowing line of energy inside, one bright ridge
function glass(A, [x, y, a, len, w], k) {
  const I = PAL.ice, c = Math.cos(a * RAD), s = Math.sin(a * RAD), P = (l, o) => [x + c * l + s * o, y + s * l - c * o], G = new Art();
  const j = (i) => hash(i, k, 8), s1 = len * (0.6 + j(1) * 0.16), s2 = len * (0.5 + j(2) * 0.2), rx = w * (j(3) - 0.5) * 0.7, base = w * 0.72;
  G.poly([P(-2, -base), P(s1, -w), P(len, rx), P(s2, w), P(-2, base)], I[2]);
  G.poly([P(-2, -base), P(s1, -w), P(len, rx), P(s1 * 0.8, rx), P(-2, -w * 0.05)], I[3]);
  G.poly([P(s1 * 0.8, rx), P(len, rx), P(s2, w), P(s2 * 0.55, w * 0.55)], I[1]);
  G.poly([P(len * 0.1, w * 0.1), P(s2 * 0.6, w * 0.5), P(len * 0.02, base)], I[1]);
  if (w > 4) { // refraction: a slice of light shifted sideways
    const u = len * (0.22 + j(4) * 0.16); G.poly([P(u, -w * 0.7), P(u + w * 1.3, -w * 0.1), P(u + w * 1.9, w * 0.5), P(u + w * 0.7, w * 0.25)], I[4], 170);
    G.poly([P(s1 * 0.62, -w * 0.9), P(s1, -w * 0.95), P(len * 0.95, rx), P(s1 * 0.9, -w * 0.35)], I[4]);
    const e = []; for (let i = 0; i <= 6; i++) e.push(P(len * (0.08 + i * 0.125), (i % 2 ? 0.34 : -0.12) * w + (j(10 + i) - 0.5) * w * 0.4)); G.line(e, I[5]);
  }
  G.line([P(len * 0.12, -base), P(s1, -w * 0.92), P(len * 0.97, rx)], I[5]);
  A.add(G, w > 4 ? 0.88 : 0.95); A.add(rim(G, I[0]));
}
function flake(A, x, y, q) { const I = PAL.ice; for (let i = -q; i <= q; i++) { A.px(x + i, y, I[4]); A.px(x, y + i, I[4]); } A.px(x, y, I[5]); if (q > 2) for (const [i, j] of [[-2, -2], [2, 2], [-2, 2], [2, -2]]) A.px(x + i, y + j, I[3]); }
// splinters and snow on two tilted orbits round the crystals, with a fading wake
function orbiters(A, front) {
  const I = PAL.ice;
  for (const [cy, rx, ry, tilt, ph] of [[-34, 43, 9, 0.16, 0.4], [-62, 32, 6.5, -0.24, 2.2]]) for (let n = 0; n < 4; n++) {
    const a0 = ph + n * 1.63, at = (a) => [Math.cos(a) * rx, cy + Math.sin(a) * ry + Math.cos(a) * rx * tilt]; if (Math.sin(a0) > 0 !== front) continue;
    for (let q = 1; q < 13; q++) { const [x, y] = at(a0 - q * 0.06); A.px(x, y, I[q < 5 ? 4 : 3], 230 - q * 15); }
    const [x, y] = at(a0); splinter(A, x, y, n * 70 - 40, 4.5, 2, false);
  }
}
// mist: flat bands of swirling noise in a low ellipse, see-through, no edge
function mist(A, cx, cy, rx, ry, t, cols, a, k) {
  field(A, [cx - rx, cy - ry, cx + rx, cy + ry], cols, [0.06, 0.34], (x, y) => { const w = noise(x / 13, y / 6 + t, k) * 9; return 1 - Math.hypot((x - cx) / rx, (y - cy) / ry) - noise((x + w) / 9 + t, (y + w * 0.4) / 3.6, k + 1) * 0.95; }, a);
}
// a crooked path by halving: n halvings, each kink half as wide as the last
function crooked(r, a, b, n, amp) {
  let p = [a, b]; for (let i = 0; i < n; i++) { const q = [p[0]]; for (let j = 1; j < p.length; j++) { const [x0, y0] = p[j - 1], [x1, y1] = p[j], l = Math.hypot(x1 - x0, y1 - y0) || 1, u = 0.35 + r() * 0.3, o = (r() < 0.5 ? -1 : 1) * amp * (0.45 + r() * 0.55); q.push([lerp(x0, x1, u) - (y1 - y0) / l * o, lerp(y0, y1, u) + (x1 - x0) / l * o * 0.6], p[j]); } p = q; amp *= 0.6; }
  return p;
}
// the mark on the ground: two broken rings with ticks between them
function sigil(L, rx, ry, t) {
  for (let i = 0; i < 420; i++) { const u = i / 420, a = u * TAU, A = Math.sin(a) < 0 ? L.back : L.front, on = noise(u * 16, t * 4, 71, 16); if (on > 0.3) { A.px(Math.cos(a) * rx, Math.sin(a) * ry, Z[3]); A.px(Math.cos(a) * rx, Math.sin(a) * ry + 1, Z[1]); } if (on < 0.62) A.px(Math.cos(a) * rx * 0.74, Math.sin(a) * ry * 0.74, Z[2]); if (i % 35 === 9) A.line([[Math.cos(a) * rx * 0.78, Math.sin(a) * ry * 0.78], [Math.cos(a + 0.09) * rx * 0.96, Math.sin(a + 0.09) * ry * 0.96]], Z[4]); }
}
// thrown liquid: jets of uneven height melting into one sheet, a round bead at each tip and one or two torn off beyond it
function jets(A, list, sheet) {
  const G = flames(list, [Q[2], Q[3], Q[4], Q[5], Q[6]], sheet, [1, 0.84, 0.64, 0.4, 0.18]), tips = list.map((t) => tongue(t)[14]);
  tips.forEach(([x, y], i) => { G.ell(x, y, 2.4, 2.4, Q[4]); G.ell(x + 0.4, y - 0.4, 1.5, 1.5, Q[5]); G.px(x + 0.6, y - 1, Q[6]); });
  A.add(edge(G, Q[0], 13), 0.95);
  tips.forEach(([x, y], i) => { const a = (list[i][2] + list[i][5] * 45) * RAD, d = 6 + hash(i, 1, 2) * 5, q = 1.1 + hash(i, 2, 2); A.ell(x + Math.cos(a) * d, y + Math.sin(a) * d, q, q * 1.2, Q[5]); A.px(x + Math.cos(a) * d, y + Math.sin(a) * d - 0.5, Q[6]); A.px(x + Math.cos(a + 0.4) * d * 1.8, y + Math.sin(a + 0.4) * d * 1.8, Q[5]); });
}
function raindrop(A, x, y, q, len) {
  if (q < 1.7) { A.line([[x, y], [x + 1, y - len]], Q[4], 210); A.px(x, y, Q[6]); A.px(x, y - 1, Q[5]); return; }
  A.poly([[x - q, y], [x + 1, y - len], [x + 1.8, y - len], [x + q, y]], Q[4], 205); A.ell(x, y, q, q * 1.1, Q[4], 225); A.poly([[x - q * 0.4, y], [x + 0.8, y - len * 0.6], [x + q * 0.6, y]], Q[5]); A.ell(x, y, q * 0.62, q * 0.7, Q[5]); A.ell(x + 0.2, y, Math.max(0.6, q * 0.3), q * 0.4, Q[6]);
}
// a puddle: torn rim, lime light in patches, rings where drops land
function pool(A, rx, ry) {
  const G = new Art(); field(G, [-rx - 4, -ry - 3, rx + 4, ry + 4], [Q[2], Q[3], Q[4], Q[5]], [0.1, 0.24, 0.42, 0.72], (x, y) => 1.12 - Math.hypot(x / rx, (y - 1) / ry) - noise(x / 8, y / 2.6, 53) * 0.42 + (noise(x / 6, y / 2, 54) - 0.5) * 0.4);
  A.add(edge(G, Q[0], 12));
  for (const [x, y, q] of [[-21, 3, 8], [17, -3, 10], [6, 6, 6]]) for (let a = 0; a < TAU; a += 0.12) if (noise(a, q, 55) > 0.25) A.px(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.3, Q[6]);
}
// the poison cloud: puffs shaded one by one, nearly black green, lit lime from inside and below, a see-through ragged rim
function storm(A, cx, cy, rx, ry, t) {
  const puffs = [[-0.86, 0.36, 9], [0.88, 0.3, 10], [-0.56, 0.02, 14], [0.6, -0.04, 13], [-0.2, -0.36, 16], [0.24, -0.5, 14], [0.02, 0.06, 17], [-0.34, 0.42, 11], [0.36, 0.4, 12], [0.66, 0.5, 8], [-0.68, 0.56, 7]].map(([a, b, q], i) => [cx + a * rx + Math.sin(t * 2 + i * 1.7) * 1.5, cy + b * ry + Math.cos(t * 1.6 + i) * 1.2, q * (0.94 + 0.12 * Math.sin(t * 3 + i * 2.1))]);
  // -> [depth inside the nearest puff, how much it faces the light]
  const at = (x, y) => { const wx = x + (noise(x / 5 + t, y / 5, 57) - 0.5) * 5, wy = y + (noise(x / 5, y / 5 + t, 58) - 0.5) * 4; let m = -9, l = 0; for (const [px, py, q] of puffs) { const d = 1 - Math.hypot(wx - px, (wy - py) * 1.12) / q; if (d * q ** 0.5 > m) { m = d * q ** 0.5; l = 1 - Math.hypot(wx - px - q * 0.32, wy - py + q * 0.42) / q; } } return [m, l]; };
  field(A, [cx - rx - 18, cy - ry - 12, cx + rx + 18, cy + ry + 14], [Q[2], Q[1]], [-1.5, -0.7], (x, y) => { const m = at(x, y)[0] - noise(x / 4 + t * 2, y / 3, 59) * 1.5; return m > 0.1 ? null : m; }, 118);
  const G = new Art(), B = [cx - rx - 14, cy - ry - 10, cx + rx + 14, cy + ry + 12];
  field(G, B, [Q[0], Q[1], Q[2], Q[3]], [-2, 0.08, 0.42, 0.72], (x, y) => { const [m, l] = at(x, y); return m < 0 ? null : l + (noise(x / 5, y / 4 + t, 60) - 0.5) * 0.22; });
  // light: lime from the bellies of the puffs, strongest low and near a pulse off the middle
  field(G, B, [Q[3], Q[4], Q[5], Q[6]], [0.6, 0.76, 0.98, 1.34], (x, y) => { const [m, l] = at(x, y); if (m < 0) return null; const c = clamp(1 - Math.hypot((x - cx - 6) / rx, (y - cy - 7) / ry)); return clamp(0.35 - l, 0, 0.9) * 0.62 + (y - cy) / ry * 0.42 + c * 0.75 + (noise(x / 6, y / 4 + t * 2, 61) - 0.5) * 0.4; });
  A.add(edge(G, Q[0], 20));
  for (let i = 0; i < 11; i++) { const x = cx - rx * 0.8 + i * rx * 0.16, h = 2 + hash(i, 3, 62) * 9, y = cy + ry * (0.86 - 0.3 * Math.abs(i - 5) / 5); A.line([[x, y], [x + 1, y + h]], Q[4]); A.px(x + 1, y + h, Q[6]); }
}
function twinkle(A, x, y, s, c, d) { for (let k = -s; k <= s; k++) { A.px(x + k, y, Math.abs(k) > s / 2 ? d : c); A.px(x, y + k, Math.abs(k) > s / 2 ? d : c); } }
// frost on the ground: a spiked patch with bright veins
function frost(A, rx, r, k) {
  const I = PAL.ice, e = Array.from({ length: 22 }, (_, i) => (i % 2 ? rx * 0.72 : rx) * (0.88 + r() * 0.24));
  star(A, 0, 1, e, 0.3, I[2], 1); star(A, 0, 1, e, 0.3, I[3], 0.88); star(A, 0, 1, e, 0.3, I[4], 0.62);
  for (let i = 0; i < 11; i++) { const a = i * 2 * TAU / 22; A.line([[Math.cos(a) * rx * 0.2, 1 + Math.sin(a) * rx * 0.06], [Math.cos(a) * rx * 0.8 * k, 1 + Math.sin(a) * rx * 0.24 * k]], I[5]); }
}
function bigCloud(y, k) {
  const A = cloud([[-33, 5, 6, 1], [34, 4, 7, 1], [-24, 0, 10, 1], [25, -1, 10, 2], [-13, -7, 12, 2], [13, -8, 11, 1], [3, -13, 14, 2], [-14, 6, 9, 0], [1, 5, 11, 0], [15, 6, 9, 0]].map(([x, dy, r, l]) => [x * k, y + dy * k, r * k, l]));
  A.outline(Q[0]);
  // poison gathering under the belly
  const G = new Art(); for (const [x, w, h] of [[-21, 5, 5], [-8, 6, 8], [6, 6, 6], [19, 5, 7]]) { G.ell(x * k, y + 10 * k, w * k, 3 * k, Q[4]); G.poly([[(x - w * 0.6) * k, y + 10 * k], [(x + w * 0.6) * k, y + 10 * k], [x * k + 0.5, y + (12 + h) * k]], Q[4]); G.ell(x * k - 1, y + 9.5 * k, w * k * 0.55, 1.6 * k, Q[5]); }
  return new Art().add(G.outline(Q[0])).add(A);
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
export const fireball = {
  GROW: 8, LOOP: 12, HITS: 40,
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
    const L = layers(), A = L.front, t = f / FPS, R = 5 + 9 * k;
    glow(A, 0, 0, R + 7, R + 7, F[3], 50, t);
    field(A, [-R - 3, -R - 3, R + 3, R + 3], HEAT, CUT, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x) / TAU; return 1.18 - r / R - noise(a * 4 + r * 0.16 + t * 7, r / 5 - t * 6, 31, 4) * 0.75; });
    A.ell(0, 0, 1.4 + 2 * k, 1.4 + 2 * k, F[6]);
    const r = rng(5); for (let i = 0; i < 14; i++) { const b = r(), a0 = r() * TAU, u = (t * 2.6 + b) % 1, d = (1 - u) * (16 + r() * 8); A.px(Math.cos(a0 + u * 2.6) * d, Math.sin(a0 + u * 2.6) * d, hot(0.25 + u * 0.7)); }
    return L;
  },
  // the ball: 8 frames while its tail grows out of the hand, then a loop of 12; it flies toward +x
  fly(f) {
    const L = layers(), A = L.front, ph = (f % 12) / 12, S = Math.sin(ph * TAU), g = clamp((f + 1) / 9), LEN = 14 + 70 * g;
    glow(A, -5, 0, 25 + S, 18 + S, F[3], 46, 0); glow(A, 0, 0, 16, 14, F[4], 50, 0);
    // the tail: flames torn off by the wind
    const T = new Art();
    field(T, [-LEN - 6, -24, 14, 24], HEAT, CUT, (x, y) => {
      const s = -x, q = clamp(s / LEN), c = (Math.sin(s * 0.1 - ph * TAU * 2) * 0.05 + Math.sin(s * 0.052 - ph * TAU + 1) * 0.045) * Math.max(0, s), w = s < 0 ? Math.sqrt(Math.max(0.1, 95 - s * s)) : 9 * (1 - q) ** 0.62 + 2.2 * Math.min(1, q * 5) + 1;
      const n = noise(s / 13 - ph * 6, y / 5, 41, 6) * 0.55 + noise(s / 6.5 - ph * 12, y / 3, 42, 12) * 0.45;
      return 1.24 - Math.abs(y - c) / w * 0.8 - q * 0.3 - (n - 0.3) * (0.6 + 1.9 * q) * Math.min(1, 0.35 + Math.max(0, s) / 14);
    });
    A.add(edge(T, F[0], 22));
    // tendrils on three tilted orbits: the far side goes under the core, the near side crosses it
    const orbit = (front) => { for (let j = 0; j < 3; j++) { const tilt = [0.35, 1.5, 2.5][j], a0 = ph * TAU * (j === 1 ? -1 : 1) + j * 2.1, dir = j === 1 ? 1 : -1; for (let i = 0; i < 34; i++) { const a = a0 + dir * i * 0.07, z = Math.sin(a); if (z > 0 !== front) continue; const ex = Math.cos(a) * (13.5 - i * 0.06), ey = z * 5, x = ex * Math.cos(tilt) - ey * Math.sin(tilt), y = ex * Math.sin(tilt) + ey * Math.cos(tilt), u = i / 34, c = hot(front ? 0.4 - u * 0.25 : 0.85 - u * 0.5); A.px(x, y, c); if (u < 0.55) A.px(x, y + 1, c); if (u < 0.2) A.px(x + 1, y, F[5]); } } };
    orbit(false);
    // the core boils: its rim is noise, and it swells and shrinks
    field(A, [-13, -13, 13, 13], HEAT, CUT, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x) / TAU, R = 8.8 + S * 0.6 + (noise(a * 7 + ph * 7, 3, 43, 7) - 0.5) * 4; return r > R ? null : 1.42 - r / R * 0.95; });
    orbit(true);
    // embers and burning scraps shed all the way
    const r = rng(9); for (let i = 0; i < 30; i++) {
      const u = (ph + r()) % 1, y0 = (r() - 0.5) * 19, v = (48 + r() * 46) * g, up = (r() - 0.6) * 16, x = -4 - u * v, y = y0 * (1 + u) + up * u + Math.sin((u * 2 + r()) * TAU) * 1.5, c = hot(0.95 - u * 0.85), big = i < 7;
      A.px(x, y, c); if (u < 0.55) A.px(x - 1, y, hot(0.7 - u * 0.7)); if (big) { A.px(x, y - 1, c); A.px(x - 1, y - 1, hot(0.6 - u * 0.5)); A.px(x - 2, y, hot(0.45 - u * 0.4)); }
    }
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
    const lumps = [[2, -18, 25, 0.36, 0, 0, 0, 1], [3, -30, 19, 0.42, 0, -1, 24, 1]];
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI * (0.06 + 0.88 * (i + r()) / 24), up = -Math.sin(a), d = (16 + 48 * up ** 1.5) * (0.65 + r() * 0.55) * (up < 0.6 && Math.cos(a) < 0 ? 0.55 : 1.05), life = 0.3 + r() * 0.34, e = 1 - Math.exp(-t * (8 + r() * 4));
      lumps.push([Math.cos(a) * d * e + (r() - 0.5) * 6, -13 + Math.sin(a) * d * e - 34 * t * t * up + (r() - 0.5) * 6, 8 + r() * 6.5, life, Math.cos(a), Math.sin(a), d, 0]);
    }
    const live = lumps.map(([x, y, R, life, ax, ay, sp, core]) => ({ x, y, T: 1 - t / life, R: R * clamp(0.55 + t * 7) * clamp((1 - t / life) * 2.2) ** 0.5, ax, ay, k: 1 + 0.5 * Math.exp(-t * 6) * (sp ? 1 : 0), core })).filter((b) => b.T > 0);
    const B = new Art();
    if (live.length) field(B, [-60, -112, 60, 8], HEAT, CUT, (x, y) => {
      const wx = x + (noise(x / 11, y / 9 + t * 8, 81) - 0.5) * 9, wy = y + (noise(x / 9, y / 11 + t * 8, 82) - 0.5) * 7; let S0 = 0, ST = 0;
      for (const b of live) { const dx = wx - b.x, dy = wy - b.y; if (Math.abs(dx) > b.R * 2 || Math.abs(dy) > b.R * 2) continue; const q = (dx * b.ax + dy * b.ay) / b.k, p = b.ax || b.ay ? (-dx * b.ay + dy * b.ax) / Math.max(0.35, 1 - 0.5 * q / b.R) : 0, dd = b.ax || b.ay ? q * q + p * p : dx * dx + dy * dy, g = 1 - dd / (b.R * b.R); if (g > 0) { S0 += g * g; ST += g * g * b.T; } }
      if (S0 < 0.02 || y > 5) return null;
      // rising curls: ridged noise cuts dark veins between the tongues, more of them as it cools
      const n = noise(wx / 7, y / 12 + t * 9, 83) * 0.6 + noise(wx / 3.4, y / 6.5 + t * 15, 84) * 0.4, v = 1 - Math.abs(noise(wx / 8.5 + 40, wy / 15 + t * 7, 85) * 2 - 1);
      // narrow beside the target on the caster's side, where its neighbour stands; free above the heads
      const waist = clamp((y + 50) / 8) * Math.max(0, -13 - x) / 7;
      return Math.min(1, S0 * 1.3) * (0.5 + 0.72 * ST / S0) - n * (0.42 + 0.75 * t) - v ** 5 * (0.3 + 0.5 * t) + clamp(1 - Math.hypot(x, (y + 20) * 0.8) / 20) * (0.4 - t * 1.1) - waist;
    });
    front.add(t < 0.32 ? edge(B, F[0], 21) : B);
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

export function pose(skill, i) {
  const L = { back: new Art(), front: new Art(), cast: new Art() };
  DRAW[skill][i](L, rng(7 + i));
  return L;
}
