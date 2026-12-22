// Pixel Sprite Lab: fx-dasar.mjs (Node only). New art for the four basic ELYVANE skills (fireball, icespike, thunder, poisonrain).
// Key poses only (4 per skill), for the direction check; not wired into the registry, the exporter or any preset yet.
// Drawn as flat shapes in 5 to 7 colour bands with one dark coloured outline, like the sprites, instead of particle clouds.
// Everything faces right (the caster stands at -x); mirror for the party. Lit from the upper right, so the mirrored art
// (the party's, seen most) is lit from the upper left like the sprites and the forest. Origin: the target's feet, y up is negative.
// pose(skill, 0..3) -> { back, front, cast }: back is drawn behind the units, front over them, cast at the caster's hand.
import { rng } from './fx-forge.mjs';

const W = 260, H = 270, OX = 150, OY = 220, TAU = Math.PI * 2, RAD = Math.PI / 180;
export const SIZE = { W, H, OX, OY };
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// dark -> light; 0 is the outline
export const PAL = {
  fire: ['#4a1522', '#9c2328', '#dc4526', '#f5832a', '#fdbd3c', '#ffe97a', '#fffdf0'],
  ice: ['#1f3568', '#2f66ad', '#4a9edb', '#85d3f2', '#c4f1fc', '#ffffff'],
  bolt: ['#35205f', '#7a3fc0', '#f09a28', '#ffd93b', '#fff4a0', '#ffffff'],
  acid: ['#2b1240', '#542478', '#8440ab', '#b673d2', '#5f9e2a', '#a5dc3a', '#e6fb8c'],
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
function splinter(A, x, y, a, len, w) {
  const I = PAL.ice, c = Math.cos(a * RAD), s = Math.sin(a * RAD), P = (l, o) => [x + c * l - s * o, y + s * l + c * o], G = new Art();
  G.poly([P(-len, 0), P(-len * 0.1, -w), P(len, 0), P(0, w)], I[2]); G.poly([P(-len, 0), P(-len * 0.1, -w), P(len, 0)], I[4]);
  A.add(G.outline(I[0]));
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
// a wall of thrown liquid along half an ellipse: n peaks, leaning outward; from: -1 = the rear half, 1 = the front half
function splash(from, rx, ry, low, high, n, turn) {
  const at = (u, k) => { const a = from < 0 ? Math.PI + u * Math.PI : Math.PI - u * Math.PI, pk = Math.abs(Math.cos((u * n + turn) * Math.PI)) ** 2.6, h = (low + (high - low) * pk * (0.72 + 0.28 * Math.sin(u * 17 + turn * 9))) * k; return [Math.cos(a) * (rx + h * 0.42), Math.sin(a) * ry - h]; };
  const A = new Art(), N = 90, us = Array.from({ length: N + 1 }, (_, i) => i / N), base = us.map((u) => at(u, 0)).reverse().map(([x, y]) => [x, y + 3]);
  [[1, Q[2]], [0.9, Q[4]], [0.64, Q[5]]].forEach(([k, c]) => A.poly([...us.map((u) => at(u, k)), ...base], c));
  us.forEach((u, i) => { if (i % 9 === 4) A.line([at(u, 0.12), at(u, 0.5)], Q[6]); });
  return A.outline(Q[0]);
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
  fireball: [
    ({ back, front, cast }, r) => {
      // a ring of small flames opens around the target; the rear ones stand behind it
      back.halo(0, 0, 36, 11, F[3], 46);
      const ring = (lo, hi) => { const l = []; for (let k = 0; k < 16; k++) { const a = (k + 0.5) * TAU / 16, s = Math.sin(a); if (s < lo || s >= hi) continue; l.push([Math.cos(a) * 31, s * 9, -90 + Math.cos(a) * 14, 9 + (k * 7 % 5) * 1.6, 2.7, k % 2 ? 0.5 : -0.5]); } return l; };
      back.add(flames(ring(-1, 0), FIRE.slice(1), ring(-1, 0).map((t) => [t[0], t[1], 5, 2])).outline(F[0]));
      front.add(flames(ring(0, 1.1), FIRE.slice(1), ring(0, 1.1).map((t) => [t[0], t[1], 5, 2])).outline(F[0]));
      // three flames wind into the hand
      cast.halo(0, 0, 12, 12, F[4], 40);
      cast.add(flames([0, 1, 2].map((k) => { const a = k * TAU / 3 + 0.5; return [Math.cos(a) * 3.4, Math.sin(a) * 3.4, a / RAD + 62, 11, 2.8, -1.7]; }), FIRE, [[0, 0, 5, 5]]).outline(F[0]));
      cast.ell(0, 0, 2, 2, F[6]);
      for (let k = 0; k < 7; k++) { const a = r() * TAU, d = 11 + r() * 5; cast.px(Math.cos(a) * d, Math.sin(a) * d, F[4]); cast.px(Math.cos(a) * (d + 1), Math.sin(a) * (d + 1), F[2]); }
    },
    ({ back, front }) => {
      // the ball: white-hot, its tail five licking tongues
      const x = -50, y = -12;
      back.halo(x + 2, 1, 24, 6, F[3], 50);
      front.halo(x, y, 22, 19, F[4], 34);
      const A = flames([[x + 1, y - 6, 184, 44, 6, 0.12, 0.35], [x, y, 180, 62, 8, 0, -0.3], [x + 1, y + 6, 176, 40, 5.4, -0.15, -0.4], [x + 3, y - 9, 190, 24, 4, 0.1, 0.5], [x + 3, y + 8, 170, 22, 3.8, -0.1, -0.5]], FIRE, [[x, y, 13, 12.4]], [1, 0.8, 0.62, 0.45, 0.3]);
      A.outline(F[0]); A.ell(x + 2, y, 8.4, 7.8, F[5]); A.ell(x + 3.4, y - 0.4, 5.6, 5, F[6]);
      front.add(A);
      front.add(flames([[x - 60, y - 7, 180, 9, 2.4, 0.4], [x - 52, y + 9, 180, 8, 2.2, -0.4], [x - 38, y - 14, 184, 7, 2, 0.4]], FIRE.slice(1, 4)).outline(F[0]));
    },
    ({ back, front }, r) => {
      // one crown of fire, narrow at the foot and opening over the neighbours' heads
      back.halo(0, 0, 50, 13, F[3], 60);
      front.halo(0, -42, 47, 50, F[4], 26);
      const T = [[2, -36, -88, 68, 13, 0.15, 0.4], [-9, -40, -112, 46, 10.5, 0.5, -0.35], [10, -40, -66, 44, 10.5, -0.55, 0.35], [-10, -36, -136, 32, 8, 0.95], [11, -36, -44, 30, 8, -0.95], [-4, -44, -98, 50, 9, 0.2, 0.45],
        [-15, -3, -152, 24, 6, 0.75], [15, -3, -30, 21, 6, -0.75], [-23, 1, -172, 17, 3.6, 0.8], [24, 1, -6, 19, 3.6, -0.8], [-9, 4, 172, 16, 3, 0.5]];
      const lobes = [[0, -20, 19, 20], [-11, -13, 11, 11], [11, -14, 11, 11], [-9, -34, 12, 11], [9, -35, 12, 11], [0, -46, 16, 14], [-16, -2, 11, 6.5], [15, -1, 12, 6.5], [-2, 1, 15, 6]];
      front.add(flames(T, FIRE, lobes, [1, 0.83, 0.66, 0.5, 0.35]).outline(F[0]));
      // the white heart, with its own small tongues
      const w = [[0, -17, 11, 10], [-5, -25, 5, 6], [5, -24, 5, 6]]; for (const [x, y, rx, ry] of w) front.ell(x, y, rx + 1.6, ry + 1.6, F[5]); front.poly(tongue([1, -24, -88, 34, 7.6, 0.1, 0.5]), F[5]); for (const q of w) front.ell(...q, F[6]); front.poly(tongue([1, -24, -88, 25, 5, 0.1, 0.5]), F[6]);
      // torn-off flames above
      front.add(flames([[-41, -64, -112, 11, 3, 0.7], [41, -68, -66, 11, 3, -0.7], [-22, -97, -100, 10, 2.8, 0.7], [22, -103, -80, 10, 2.8, -0.6]], FIRE.slice(1, 4)).outline(F[0]));
      for (const [x, y, s] of [[-40, -44, 2], [43, -50, 2], [-43, -20, 1.5], [32, -92, 1.5], [-29, -84, 1.5]]) { const G = new Art(); G.poly([[x - s, y], [x, y - s], [x + s + 1, y], [x, y + s + 1]], PAL.soot[2]); G.px(x - 1, y, F[3]); front.add(G.outline(PAL.soot[0])); }
    },
    ({ back, front }, r) => {
      // scorched ground with glowing cracks, three last flames, embers coming down, two thin threads of smoke
      const S = PAL.soot, e = Array.from({ length: 26 }, (_, i) => 30 + (i % 2 ? -5 : 3) * r());
      star(back, 0, 1, e, 0.3, S[1], 1, 0.1); star(back, 0, 1, e, 0.3, S[0], 0.76, 0.1);
      for (const a of [0.35, 1.5, 2.7, 3.6, 5.5]) { const p = zig(r, [Math.cos(a) * 5, 1 + Math.sin(a) * 1.5], [Math.cos(a) * 27, 1 + Math.sin(a) * 8], 4, 1.8); back.line(p.map(([x, y]) => [x, y + 1]), F[1]); back.line(p, F[3]); back.line(p.slice(0, 3), F[5]); }
      thread(front, -9, -22, 46, 2.6, 4, S[2], 0.5); thread(front, 12, -20, 34, 2.2, -3.4, S[2], 0.45);
      front.add(flames([[-22, 3, -92, 14, 4, 0.7], [-17, 4, -80, 9, 3, -0.6], [21, 4, -95, 16, 4, -0.7], [4, 7, -88, 10, 3.2, 0.6]], FIRE, [[-20, 3, 6, 2.4], [21, 4, 5, 2.2], [4, 7, 4, 2]]).outline(F[0]));
      for (const [x, y] of [[-27, -34], [-14, -52], [9, -43], [24, -28], [30, -52], [-32, -13], [16, -66]]) { front.px(x, y, F[5]); front.px(x + 1, y, F[3]); front.px(x, y - 1, F[2]); front.px(x + 1, y - 1, F[2]); }
    }
  ],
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
    ({ back, front }, r) => {
      // the cage: tall crystals behind, short ones in front, the target locked between them
      const I = PAL.ice;
      frost(back, 40, r, 1);
      back.halo(0, -40, 40, 46, I[3], 34);
      [[-24, -3, -112, 45, 6], [25, -3, -70, 42, 6], [-13, -5, -101, 70, 8.5], [15, -5, -79, 62, 8], [1, -5, -91, 92, 11]].forEach((c) => crystal(back, ...c));
      [[-30, 2, -128, 25, 4.4], [30, 2, -52, 23, 4.4], [-22, 5, -108, 31, 5.4], [23, 5, -73, 29, 5.2], [-11, 8, -99, 19, 4.4], [11, 8, -82, 21, 4.4], [0, 9, -90, 13, 3.6]].forEach((c) => crystal(front, ...c));
      for (const [x, y, s] of [[-16, -60, 3], [20, -48, 2], [3, -84, 3]]) twinkle(front, x, y, s, I[5], I[4]);
      for (const [x, y, a] of [[-38, -42, -140], [39, -45, -40], [-30, -70, -120], [29, -74, -60]]) splinter(front, x, y, a, 4.5, 1.8);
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
    ({ back, front }, r) => {
      // the strike: one thick bolt, two real branches, a flat star where it lands
      back.halo(0, 0, 52, 14, Z[3], 66);
      front.halo(0, -10, 34, 28, Z[4], 34);
      const G = new Art(), s = [44, 24, 36, 23, 40, 24, 34, 24, 46, 24, 35, 23, 41, 24, 36, 24];
      star(G, 0, 1, s, 0.34, Z[2]); star(G, 0, 1, s, 0.34, Z[3], 0.82); star(G, 0, 1, s, 0.34, Z[4], 0.6); star(G, 0, 1, s, 0.34, Z[5], 0.4); back.add(G.outline(Z[0]));
      const p = [[18, -222], [4, -184], [21, -170], [-3, -128], [17, -114], [-8, -74], [12, -62], [0, -2]];
      const B = lightning([[p, 8.5, 6.5], [[p[3], [-18, -112], [-15, -102], [-33, -82], [-28, -76], [-41, -58]], 3.6, 0.8], [[p[4], [30, -97], [25, -90], [41, -70], [37, -63], [47, -51]], 3.4, 0.8], [[p[1], [-13, -168], [-9, -162], [-25, -145]], 2.4, 0.7]]);
      front.add(B);
      const K = new Art(), u = [[-40, -13], [-15, -8], [-31, -31], [-9, -17], [-13, -42], [0, -22], [15, -44], [10, -17], [33, -29], [16, -7], [41, -11], [15, 4], [0, 9], [-15, 4]];
      const kk = (k) => u.map(([x, y]) => [x * k, -3 + (y + 3) * k]); K.poly(kk(1), Z[2]); K.poly(kk(0.84), Z[3]); K.poly(kk(0.6), Z[5]); front.add(K.outline(Z[0]));
      front.add(lightning([[zig(r, [-18, 5], [-58, 4], 6, 3), 1.6, 0.6], [zig(r, [18, 5], [57, 6], 6, 3), 1.6, 0.6], [zig(r, [-8, 8], [-28, 14], 4, 2.4), 1.1, 0.5], [zig(r, [9, 8], [31, 14], 4, 2.4), 1.1, 0.5]]));
      for (const [x, y] of [[-26, -22], [25, -27], [-33, -36], [34, -18], [-15, -34], [18, -41]]) { front.px(x, y, Z[5]); front.px(x + 1, y, Z[3]); front.px(x, y + 1, Z[2]); }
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
    ({ back, front }) => {
      // the downpour: heavy drops, and one crown of poison thrown up around the target
      back.halo(0, 0, 48, 13, Q[2], 60);
      puddle(back, 39, 10.5, 2);
      back.add(splash(-1, 27, 8, 9, 38, 5, 0.5));
      drop(front, -24, -44, 3.2, 14); drop(front, -10, -31, 3.8, 17); drop(front, 3, -49, 3.4, 15); drop(front, 14, -28, 3.8, 17); drop(front, 26, -47, 3.2, 14);
      front.add(splash(1, 28, 8, 4, 19, 5, 0.5));
      front.add(bigCloud(-80, 1));
      for (const [x, y] of [[-43, -20], [42, -22], [-33, -40], [31, -43], [-14, -50], [12, -53]]) { const G = new Art(); G.ell(x, y, 2, 2, Q[4]); G.px(x, y - 1, Q[6]); front.add(G.outline(Q[0])); }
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

export function pose(skill, i) {
  const L = { back: new Art(), front: new Art(), cast: new Art() };
  DRAW[skill][i](L, rng(7 + i));
  return L;
}
