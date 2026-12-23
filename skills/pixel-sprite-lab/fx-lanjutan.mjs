// Pixel Sprite Lab: fx-lanjutan.mjs (Node only). The four advanced ELYVANE skills, drawn with the kit of fx-dasar.mjs: Badai Es,
// Rantai Petir, Meteor, Hujan Panah Api. Checkpoint 1: the moment of the hit only (f = 0, 1, 2.. frames after it at FPS); not
// exported yet.
// Everything faces right like fx-dasar.mjs (the caster at -x); mirror for the party. back is drawn behind the units, front over them.
// The three area skills are ONE event over the whole group: at(f, spots), spots = the foes' feet, widths and heights [{ x, y, w, h }] from the
// middle row's place. Every part is laid out on the ellipse round them (ring), so 1, 2 or 3 foes, small or boss, get one storm, one
// crater, one volley. Rantai Petir: main(f) on the first target, jump(f, from, to) for the leap and the smaller second hit.
import { rng } from './fx-forge.mjs';
import { Art, PAL, FPS, HEAT, CUT, bolt, clamp, crooked, edge, field, flake, glass, glow, hash, hot, lerp, mist, noise, shard, shock, strike } from './fx-dasar.mjs';

export const WIDE = { W: 440, H: 280, OX: 240, OY: 225 };
const TAU = Math.PI * 2, RAD = Math.PI / 180, I = PAL.ice, F = PAL.fire, Z = PAL.bolt, S = PAL.soot;
const wide = () => new Art(WIDE.W, WIDE.H, WIDE.OX, WIDE.OY), layers = () => ({ back: wide(), front: wide() });
const put = (L, x, y, fn) => { const G = layers(); fn(G); L.back.add(G.back, 1, Math.round(x), Math.round(y)); L.front.add(G.front, 1, Math.round(x), Math.round(y)); };
// the party begins here (the Warrior stands 162 px from the middle row): the foes a boss calls come this close
const ALLY = -148;
// the ellipse on the ground that holds every foe; big: the scale of what rises, by the group's width or its tallest (the Naga)
export function ring(spots) {
  const x0 = Math.min(...spots.map((s) => s.x - s.w / 2)), x1 = Math.max(...spots.map((s) => s.x + s.w / 2)), y0 = Math.min(...spots.map((s) => s.y)), y1 = Math.max(...spots.map((s) => s.y));
  const l = Math.max(x0 - 20, ALLY), e = x1 + 20;
  return { cx: (l + e) / 2, cy: (y0 + y1) / 2, rx: (e - l) / 2, ry: (y1 - y0) / 2 + 13, big: clamp(Math.max((x1 - x0) / 180 + 0.22, Math.max(...spots.map((s) => s.h)) / 62), 0.66, 1.15) };
}
// nothing burns or freezes the party: past ALLY the effect frays out, up to over their heads
function spare(L) {
  for (const A of [L.back, L.front]) for (let y = -78; y < A.h - A.oy; y++) for (let x = -A.ox; x < ALLY + 8; x++) if (x < ALLY - 6 + 14 * noise(x / 5 + 60, y / 4 + 60, 19) - clamp((-62 - y) / 16) * 40) A.d[((y + A.oy) * A.w + x + A.ox) * 4 + 3] = 0;
  return L;
}
// how much of a foe's body is near x, y: loose parts keep off it
const onFoe = (spots, x, y) => spots.some((s) => Math.abs(x - s.x) < s.w * 0.42 && y < s.y - 1 && y > s.y - s.w * 0.75);

// a small spike: too thin for glass(), so three flat faces and a real point
function fang(A, a, len, w) {
  const c = Math.cos(a * RAD), s = Math.sin(a * RAD), P = (l, o) => [c * l + s * o, s * l - c * o], G = new Art();
  G.poly([P(-2, -w), P(len, 0), P(-2, w)], I[2]); G.poly([P(-2, -w), P(len, 0), P(-2, -w * 0.1)], I[4]); G.line([P(0, -w * 0.6), P(len - 1, 0)], I[5]); A.add(edge(G, I[0], 1));
}

/* ---------- Badai Es: one frozen field, one ridge of crystals behind the group, a blizzard turning round all of it ---------- */
export const badai_es = {
  at(f, spots) {
    const L = layers(), { back, front } = L, t = f / FPS, { cx, cy, rx, ry, big } = ring(spots);
    // the ground: a torn, spiked sheet of ice under everyone
    field(back, [cx - rx - 16, cy - ry - 8, cx + rx + 16, cy + ry + 8], [I[2], I[3], I[4]], [0, 0.13, 0.5], (x, y) => { const dx = (x - cx) / rx, dy = (y - cy) / ry, a = Math.atan2(dy, dx) / TAU; return 1.1 - Math.hypot(dx, dy) - Math.abs(noise(a * 26 + 26, 1, 11, 26) - 0.5) * 0.5 - noise(x / 9, y / 3.4, 12) * 0.3; }, 235);
    { const r = rng(5); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + r() * 0.3, p = crooked(r, [cx + Math.cos(a) * rx * 0.2, cy + Math.sin(a) * ry * 0.2], [cx + Math.cos(a) * rx * 0.85, cy + Math.sin(a) * ry * 0.85], 2, 3); back.line(p, I[5], 210); } }
    shockAt(L, cx, cy, rx * 1.16, ry * 1.25, 3, [I[5], I[3], I[2]], 0.34, 31);
    // cold, dark air: by day white snow needs it behind
    mist(back, cx, cy - 52 * big, rx * 1.35, 74 * big, t + 9, [I[2], I[1], I[0]], 92, 36);
    // the wind: seven gusts that climb round the group, each its own height, tilt and reach, thick in the middle and torn at the edge
    const wind = (near) => { const A = near ? front : back; for (let k = 0; k < 7; k++) {
      const h = (q) => hash(k, q, 14), a0 = k * 2.4 + h(1) + t * 5, span = 2.3 + h(2) * 2, y0 = (6 + k * 15) * big, rise = (16 + h(3) * 26) * big, R = rx * (0.78 + 0.1 * k * (k > 2) * 0.6 + h(4) * 0.2), tilt = (h(5) - 0.5) * 0.3, thick = (6 + h(6) * 7) * (0.6 + 0.4 * big);
      for (let i = 0; i <= 620; i++) { const u = i / 620, a = a0 + u * span; if (Math.sin(a) > 0 !== near) continue; const x = cx + Math.cos(a) * R * (1 + u * 0.16), y = cy + Math.sin(a) * ry * 0.8 - y0 - u * rise + Math.cos(a) * R * tilt, w = Math.sin(Math.PI * u) ** 0.7 * thick; if (near && onFoe(spots, x, y)) continue;
        for (let q = 0; q < w; q++) { if (noise(a * 9 + 90, q * 0.8 + k * 7, 15) < 0.24 + q / thick * 0.5) continue; A.px(x, y + q, q < 1 ? I[5] : q < w * 0.5 ? I[4] : I[3], q < 1 ? 245 : near ? 165 : 185); } }
    } };
    wind(false); mist(back, cx, cy - 12, rx * 1.1, 26, t * 1.3 + 3, [I[3], I[4], I[5]], 120, 33);
    // the ridge: one mass of crystals, tallest off the middle, leaning out toward its ends
    const N = Math.round(rx / 7.5), C = [];
    for (let i = 0; i < N; i++) { const u = (i + 0.5) / N * 2 - 1, j = hash(i, 1, 21), peak = Math.exp(-(((u + 0.16) / 0.5) ** 2)), y = cy - ry * (0.35 + 0.5 * Math.sqrt(1 - u * u)) + j * 5; C.push([cx + u * rx * 0.88, y, -90 + u * 36 + (j - 0.5) * 26, ((i % 2 ? 20 : 32) + 22 * hash(i, 7, 21) + peak * (i % 2 ? 40 : 74) * (0.8 + 0.35 * hash(i, 2, 21))) * big, (4 + 6.5 * peak * (i % 2 ? 0.6 : 1)) * big]); }
    C.sort((a, b) => a[1] - b[1]).forEach(([x, y, a, len, w], i) => put(L, x, y, (G) => glass(G.back, [0, 0, a, len, w], 60 + i, 0)));
    // small ones bite at the near rim and at every foe's feet
    const near = []; for (let i = 0; i < Math.round(rx / 9); i++) { if (hash(i, 9, 22) < 0.3) continue; const a = Math.PI * (0.06 + 0.88 * (i + hash(i, 3, 22) * 0.7) / Math.round(rx / 9)), c = Math.cos(a); near.push([cx + c * rx * 0.92, cy + Math.sin(a) * ry * 0.92, -90 + c * 48 + (hash(i, 4, 22) - 0.5) * 20, 7 + hash(i, 5, 22) ** 2 * 19, 2.6 + hash(i, 6, 22) * 2.4]); }
    spots.forEach((s, i) => [-1, 1].forEach((d) => near.push([s.x + d * s.w * 0.38, s.y + 3, -90 + d * 38, 10 + hash(i, d + 5, 23) * 6, 2.8])));
    near.sort((a, b) => a[1] - b[1]).forEach(([x, y, a, len, w], i) => put(L, x, y, (G) => fang(G.front, a, len * 1.1, w * 1.25)));
    mist(front, cx, cy + ry * 0.7, rx * 1.05, 12, t * 1.6 + 5, [I[3], I[4]], 96, 34);
    wind(true);
    // splinters and snow carried round by the same wind
    const r = rng(17); for (let i = 0; i < 26 * big + 150; i++) { const a = r() * TAU + t * 3, u = r(), R = rx * (0.75 + 0.5 * u), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * ry * 0.8 - 6 - u * 118 * big, A = Math.sin(a) < 0 ? back : front, z = r(); if (A === front && onFoe(spots, x, y)) continue; if (i < 26 * big) put(L, x, y, (G) => shard(A === back ? G.back : G.front, 0, 0, z * 60 - 30 + (Math.sin(a) < 0 ? 180 : 0), 3 + z * 5, 0.42)); else if (i % 7 === 0) flake(A, x, y, 2); else { const n = 1 + Math.floor(z * 5); for (let q = 0; q < n; q++) A.px(x + q * Math.sign(-Math.sin(a) || 1), y + q * 0.3, I[q ? 4 : 5], 240 - q * 25); } }
    return spare(L);
  }
};
// fx-dasar's shock runs round 0, 0
function shockAt(L, x, y, rx, ry, w, cols, tear, k) { put(L, x, y, (G) => shock(G, rx, ry, w, cols, tear, k)); }

/* ---------- Rantai Petir ---------- */
// where a bolt lands: uneven rays, flat below
const burst = (A, x, y, k, seed) => { for (const [q, c] of [[1.07, Z[1]], [0.94, Z[2]], [0.8, Z[3]], [0.62, Z[4]], [0.48, Z[5]]]) A.poly(Array.from({ length: 26 }, (_, i) => { const a = i * TAU / 26 + 0.07, l = (i % 2 ? 10 + hash(i, 5, seed) ** 1.5 * 34 : 7 + hash(i, 6, seed) * 3) * q * k; return [x + Math.cos(a) * l, y + Math.sin(a) * l * (Math.sin(a) > 0 ? 0.45 : 0.9)]; }), c); };
const arc = (A, r, a, b, n, amp, c = Z[3]) => { const p = crooked(r, a, b, n, amp); A.line(p.map(([x, y]) => [x, y + 1]), Z[1]); A.line(p, c); };
const crawl = (L, r, rx, n) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d0 = rx * (0.2 + r() * 0.3), d = d0 + rx * (0.4 + r() * 0.6); arc(Math.sin(a) < 0 ? L.back : L.front, r, [Math.cos(a) * d0, 1 + Math.sin(a) * d0 * 0.29], [Math.cos(a) * d, 1 + Math.sin(a) * d * 0.29], 3, 4, Z[i % 3 ? 3 : 5]); } };
export const rantai_petir = {
  // the first target: two bolts out of the sky that meet in it, and a wide field of current on the ground
  main(f) {
    const L = layers(), { back, front } = L, r = rng(700 + f), t = f / FPS;
    field(back, [-50, -14, 50, 16], [S[1], S[0]], [0.14, 0.44], (x, y) => 1 - Math.hypot(x / 44, (y - 1) / 12) - noise(x / 5, y / 2.2, 52) * 0.55, 215);
    glow(back, 0, 1, 70, 21, Z[3], 96, t); shock(L, 56, 16, 3, [Z[5], Z[3], Z[1]], 0.16, 37); shock(L, 36, 10, 2, [Z[4], Z[2]], 0.3, 39);
    // the second bolt comes in from the caster's side, behind the first, and joins it above the target
    const G = wide(), p = crooked(r, [-78, -222], [-30, -118], 3, 13).concat(crooked(r, [-30, -118], [2, -44], 3, 9).slice(1));
    for (let i = 0; i < p.length; i += 2) glow(back, p[i][0], p[i][1], 13, 11, Z[3], 40, i);
    for (const [k, c] of [[1, Z[2]], [0.72, Z[3]], [0.42, Z[5]]]) bolt(G, p, 4.6 * k, 3.6 * k, c); back.add(edge(G, Z[0], 14));
    for (const [i, dx, dy] of [[3, -34, 30], [6, -30, 34], [10, -26, 22]]) arc(back, r, p[i], [p[i][0] + dx, p[i][1] + dy], 4, 8, Z[4]);
    const T = { back: new Art(), front: new Art() }; strike(T, r, 1.14, 1); back.add(T.back); front.add(T.front);
    glow(front, 0, -12, 50, 38, Z[4], 60, f); burst(front, 0, -10, 1.12, 4 + f); crawl(L, r, 52, 11);
    for (let i = 0; i < 34; i++) { const a = -Math.PI * r(), d = 26 + r() * 46, x = Math.cos(a) * d, y = -10 + Math.sin(a) * d * 0.9; front.line([[x, y], [x - Math.cos(a) * 4, y - Math.sin(a) * 4]], Z[i % 3 ? 5 : 3]); }
    return L;
  },
  // the leap: out of the first body, up over whatever stands between, down into the second; from, to = body centres from the
  // first target's feet, foot = the second one's feet
  jump(f, from, to, foot) {
    const L = layers(), { back, front } = L, r = rng(820 + f), dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy), lift = 18 + len * 0.3, at = (u) => [lerp(from[0], to[0], u), lerp(from[1], to[1], u) - Math.sin(Math.PI * u) * lift];
    const n = Math.max(3, Math.round(len / 17)), K = Array.from({ length: n + 1 }, (_, i) => { const [x, y] = at(i / n), o = i % n ? (i % 2 ? -1 : 1) * (4 + r() * 5) : 0; return [x, y + o]; }), T = K.slice(1).reduce((q, k, i) => q.concat(crooked(r, K[i], k, 1, 3).slice(1)), [K[0]]);
    T.forEach(([x, y], i) => i % 2 || glow(back, x, y, 13, 10, Z[3], 44, i));
    for (const [a, b] of [[0.05, 0.5], [0.42, 0.95]]) { const q = at(a), k = at(b); arc(front, r, q, k, 4, 13, Z[3]); }
    for (const u of [0.3, 0.55, 0.75]) { const q = at(u); arc(front, r, q, [q[0] + (r() - 0.5) * 24, q[1] - 14 - r() * 12], 3, 5, Z[4]); }
    const G = wide(); for (const [k, c] of [[1, Z[2]], [0.74, Z[3]], [0.42, Z[5]]]) bolt(G, T, 4.6 * k, 2.8 * k, c); front.add(edge(G, Z[0], 12));
    put(L, ...foot, (Q) => { glow(Q.back, 0, 1, 34, 11, Z[3], 84, f); shock(Q, 27, 8, 2, [Z[4], Z[2]], 0.2, 41); crawl(Q, r, 24, 5); });
    burst(front, to[0], to[1] + 2, 0.6, 14 + f);
    return L;
  }
};

/* ---------- fire ---------- */
// a rock: broken faces (every pixel belongs to its nearest seed), dark on top, lit by the fire under it, cracks alight between
// some of them; r its radius
function rock(A, x, y, r, k) {
  const G = wide(), n = r > 6 ? 10 : 6, V = Array.from({ length: n }, (_, i) => { const a = (i + hash(i, 1, k) * 0.6) / n * TAU, l = r * (0.8 + 0.42 * hash(i, 2, k)); return [x + Math.cos(a) * l, y + Math.sin(a) * l]; }), q = r > 6 ? 13 : 4;
  const P = Array.from({ length: q }, (_, i) => { const a = i * 2.4 + hash(i, 5, k), l = r * Math.sqrt((i + 0.4) / q); return [x + Math.cos(a) * l, y + Math.sin(a) * l, (Math.sin(a) * l) / r + (hash(i, 6, k) - 0.5) * 0.5]; });
  G.poly(V, S[1]); for (let py = Math.floor(y - r * 1.4); py < y + r * 1.4; py++) for (let px = Math.floor(x - r * 1.4); px < x + r * 1.4; px++) {
    if (!G.d[((py + G.oy) * G.w + px + G.ox) * 4 + 3]) continue; const D = P.map(([a, b, low], i) => [Math.hypot(px + 0.5 - a, py + 0.5 - b), low, i]).sort((a, b) => a[0] - b[0]), low = D[0][1];
    G.px(px, py, r > 6 && D[1][0] - D[0][0] < 1.1 && hash(Math.min(D[0][2], D[1][2]), Math.max(D[0][2], D[1][2]), k) < 0.55 ? F[low > 0 ? 5 : 3] : low > 0.7 ? F[3] : low > 0.42 ? F[1] : low > 0.05 ? S[2] : low > -0.5 ? S[1] : S[0]);
  }
  A.add(edge(G, F[0], 1));
}
// a flame on the ground: a round foot, a belly, one or two tongues that bend their own way; h high, w half-wide
function blaze(A, x, y, h, w, t, k) {
  const j = (i) => hash(k, i, 47) - 0.5, two = j(1) > -0.1, bend = (u, i) => (j(2 + i) * 1.5 * u * u + Math.sin(u * 4 - t * 9 + k + i) * 0.35 * u) * w;
  field(A, [x - w * 2.2, y - h - 1, x + w * 2.2, y + 2], HEAT, CUT, (px, py) => {
    const u = (y + 1.5 - py) / h; if (u < 0 || u > 1) return null; let m = -1;
    for (const [i, o, z] of two ? [[0, -0.35, 1], [1, 0.5, 0.62]] : [[0, 0, 1]]) { const v = u / z; if (v > 1) continue; const d = Math.abs(px - x - o * w - bend(v, i)) / (w * (two ? 0.72 : 1) * Math.min(1, 0.55 + v * 3) * (1 - v) ** 0.8 + 0.3); m = Math.max(m, 1.12 - d * 0.8 - v * 0.42); }
    return m - noise(px / 3.4 + 40, py / 5 + t * 9 + 40, k) * 0.4;
  });
}
// the fire a falling thing drags: from its head back along the unit vector d, len long, w half-wide
function tail(A, x, y, d, len, w, t, k) {
  const G = wide(), x1 = x + d[0] * len, y1 = y + d[1] * len;
  field(G, [Math.min(x, x1) - w * 1.6, Math.min(y, y1) - w * 1.6, Math.max(x, x1) + w * 1.6, Math.max(y, y1) + w * 1.6], HEAT, CUT, (px, py) => { const dx = px - x, dy = py - y, s = dx * d[0] + dy * d[1], o = dx * d[1] - dy * d[0], q = clamp(s / len), c = Math.sin(s * 0.075 + k - t * 20) * 0.05 * Math.max(0, s), v = s < 0 ? Math.sqrt(Math.max(0.1, w * w * 1.25 - s * s)) : w * 1.1 * (1 - q) ** 0.8 + 0.6; const n = noise(s / (w * 1.5) + 40 - t * 14, o / (w * 0.42) + 40, k) * 0.6 + noise(s / 6 + 40 - t * 26, o / 3 + 40, k + 1) * 0.4; return 1.22 - Math.abs(o - c) / v * 0.8 - q * 0.45 - (n - 0.3) * (0.5 + 1.1 * q); });
  A.add(edge(G, F[0], 21));
}
// scorched ground under the whole group with cracks still alight
function scorch(A, { cx, cy, rx, ry }, px, py, n, k) {
  field(A, [cx - rx - 8, cy - ry - 5, cx + rx + 8, cy + ry + 5], [S[1], S[0]], [0.1, 0.4], (x, y) => 1.12 - Math.hypot((x - cx) / rx, (y - cy) / ry) - noise(x / 7, y / 2.8, k) * 0.5, 225);
  const r = rng(k); for (let i = 0; i < n; i++) { const a = (i + r() * 0.6) / n * TAU, p = crooked(r, [px, py], [cx + Math.cos(a) * rx * 0.9, cy + Math.sin(a) * ry * 0.9], 3, 6); for (let j = 1; j < p.length; j++) { const T = 1 - j / p.length * 0.72; A.line([[p[j - 1][0], p[j - 1][1] + 1], [p[j][0], p[j][1] + 1]], hot(T - 0.35)); A.line([p[j - 1], p[j]], hot(T)); } }
}

// fire at every foe's feet, in front of it: it stands in the fire, not before a picture of it
const licks = (A, spots, t) => spots.forEach((s, i) => [-0.42, -0.12, 0.26, 0.46].forEach((o, j) => blaze(A, s.x + o * s.w, s.y + 3 + (j % 2), (7 + 9 * hash(i, j, 44)) * clamp(s.w / 40, 0.75, 1.5), 3 + 4 * hash(i, j, 46), t, 130 + i * 4 + j)));

/* ---------- Meteor: one rock behind the group, its fire over all of it ---------- */
export const meteor = {
  at(f, spots) {
    const L = layers(), { back, front } = L, t = f / FPS, E = ring(spots), { cx, cy, rx, ry, big } = E, px = cx - 4, py = cy - ry * 0.45, r = rng(23), d = [-0.5, -0.866];
    scorch(back, E, px, py, 11, 51); glow(back, px, py - 34 * big, rx * 1.05, 70 * big, F[3], 52, t);
    shockAt(L, cx, cy, rx * 1.2, ry * 1.32, 4, [F[6], F[5], F[4], F[3]], 0.42, 61);
    // two smaller ones still falling behind it
    for (const [x, y, q, len] of [[px + rx * 0.62, py - 96 * big, 5, 44], [px - rx * 0.86, py - 74 * big, 4, 34]]) { tail(back, x, y, d, len, q * 1.3, t, 71 + q); rock(back, x, y, q, 30 + q); }
    const Y = py - 54 * big, R = 17 * big; tail(back, px, Y, d, 190, R * 1.35, t, 75);
    // the blast: tongues thrown out along the whole ellipse, highest at the rock, low at the ends
    const B = wide(), T = []; for (let i = 0; i < 46; i++) { const a = -Math.PI * (0.02 + 0.96 * (i + r() * 0.7) / 46), up = -Math.sin(a), l = (0.55 + r() * 0.6), D = [Math.cos(a) * rx * 1.02 * l, Math.sin(a) * (20 + 58 * up) * big * l]; T.push([px + D[0], py - 5 + D[1], (5 + r() ** 1.5 * 8) * big, D[0] / (Math.hypot(...D) || 1), D[1] / (Math.hypot(...D) || 1), 0.5 + r() * 0.5]); }
    field(B, [cx - rx * 1.5, py - 110 * big, cx + rx * 1.5, py + 7], HEAT, CUT, (x, y) => {
      const wx = x + (noise(x / 11, y / 9 + t * 8, 81) - 0.5) * 9, wy = y + (noise(x / 9, y / 11 + t * 8, 82) - 0.5) * 7; let S0 = 0, ST = 0;
      for (const [bx, by, q, ax, ay, h] of T) { const u = ((wx - bx) * ax + (wy - by) * ay) / 2.3, p = (-(wx - bx) * ay + (wy - by) * ax) / Math.max(0.35, 1 - 0.5 * u / q), g = 1 - (u * u + p * p) / (q * q); if (g > 0) { S0 += g * g; ST += g * g * h; } }
      const base = clamp(1 - Math.hypot((x - px) / (rx * 0.8), (y - py + 6) / (17 * big))) * 1.5; S0 += base; ST += base * 0.9; if (S0 < 0.02) return null;
      const n = noise(wx / 7, y / 12 + t * 9, 83) * 0.6 + noise(wx / 3.4, y / 6.5 + t * 15, 84) * 0.4, v = 1 - Math.abs(noise(wx / 8.5 + 40, wy / 15 + t * 7, 85) * 2 - 1); return Math.min(1, S0 * 1.3) * (0.52 + 0.7 * ST / S0) - n * 0.6 - v ** 4 * 0.5; });
    back.add(edge(B, F[0], 21)); rock(back, px, Y, R, 41);
    // where rock meets ground: a low white-hot lip in front of it
    field(back, [px - 34 * big, py - 34 * big, px + 34 * big, py + 3], HEAT, CUT, (x, y) => { const a = Math.atan2(y - py, x - px); return 1.35 - Math.hypot((x - px) / (28 * big), (y - py) / (24 * big)) * (0.75 + 0.5 * noise(a * 5 + 20, 1 + t * 4, 88)); });
    // fire on the rim, all round the group: tall behind, low in front
    for (let i = 0, n = Math.round(rx / 6); i < n; i++) { const a = (i + hash(i, 1, 43) * 0.7) / n * TAU, x = cx + Math.cos(a) * rx * 0.96, y = cy + Math.sin(a) * ry * 0.96, near = Math.sin(a) > 0.1; blaze(near ? front : back, x, y, (near ? 13 : 20) * (0.35 + hash(i, 2, 43)), (near ? 5 : 6.5) * (0.6 + 0.8 * hash(i, 3, 43)), t, 90 + i); }
    licks(front, spots, t);
    // broken rock and embers thrown up
    for (let i = 0; i < 15; i++) { const a = -Math.PI * (0.06 + 0.88 * (i + r()) / 15), l = 0.75 + r() * 0.5, x = px + Math.cos(a) * rx * 1.05 * l, y = py - 8 + Math.sin(a) * 82 * big * l, A = onFoe(spots, x, y) ? back : i % 3 ? back : front; const D = [-Math.cos(a), -Math.sin(a) * 0.9]; for (let q = 9; q > 0; q--) { A.px(x + D[0] * q, y + D[1] * q, hot(0.85 - q * 0.08)); if (q < 6) A.px(x + D[0] * q + 1, y + D[1] * q, hot(0.7 - q * 0.08)); } rock(A, x, y, 2 + r() * 2.2, 50 + i); }
    for (let i = 0; i < 70; i++) { const a = -Math.PI * r(), l = 0.5 + r() * 0.85, x = px + Math.cos(a) * rx * 1.15 * l, y = py - 6 + Math.sin(a) * 100 * big * l, A = i % 3 || onFoe(spots, x, y) ? back : front, c = hot(1 - r() * 0.75); A.px(x, y, c); if (i % 2) A.px(x, y - 1, c); if (i % 4 === 0) A.px(x + 1, y, c); }
    return spare(L);
  }
};

/* ---------- Hujan Panah Api: one slanted curtain of burning arrows over the whole group, one field of fire ---------- */
const FALL = [0.42, 0.907];  // where every arrow of the volley points
function fireArrow(A, x, y, len, t, k) {
  const at = (q, o = 0) => [x - FALL[0] * q + FALL[1] * o, y - FALL[1] * q - FALL[0] * o];
  for (let q = len; q >= 0; q -= 0.5) { const u = q / len, w = 2.9 * (1 - u) ** 0.7 * (0.65 + 0.7 * noise(q / 4 - t * 12 + 40, k, 95)), c = Math.sin(q * 0.35 + k * 2 - t * 20) * 1.1 * u; for (let o = -w; o <= w; o += 0.5) A.px(...at(q, o + c), hot(0.98 - u * 0.85 - Math.abs(o) / (w + 0.5) * 0.34)); }
  for (let q = 3; q < 13; q += 0.5) A.px(...at(q), F[0]); for (const q of [11, 12, 13]) for (const o of [-1.2, 1.2]) A.px(...at(q, o), F[5]);
  for (const [q, o] of [[-1, 0], [0, 0], [1, 0], [1.4, 1], [1.4, -1], [2, 0]]) A.px(...at(q, o), F[6]);
}
function stuck(A, x, y, t, k) { // in the ground, still burning
  const n = 10 + hash(k, 1, 96) * 3, lean = FALL[0] + (hash(k, 2, 96) - 0.5) * 0.3, at = (q) => [x - lean * q, y - q]; blaze(A, x - 1, y, 7 + hash(k, 3, 96) * 5, 3, t, 110 + k);
  for (let q = 0; q < n; q += 0.5) { A.px(at(q)[0] + 1, at(q)[1], F[0]); A.px(...at(q), S[2]); } for (const q of [n - 2, n - 1, n]) { A.px(at(q)[0] - 1, at(q)[1], F[6]); A.px(at(q)[0] + 1, at(q)[1], F[4]); }
}
export const hujan_panah_api = {
  at(f, spots) {
    const L = layers(), { back, front } = L, t = f / FPS, E = ring(spots), { cx, cy, rx, ry, big } = E, r = rng(31);
    scorch(back, E, cx, cy, 7, 53); glow(back, cx, cy - 8, rx * 1.1, ry + 20, F[3], 56, t);
    // one field of fire over the ground, its flames of every size
    for (const [x, y, k] of Array.from({ length: Math.round(rx * ry / 62) }, (_, k) => { const a = k * 2.4 + 0.9, q = Math.sqrt((k + 0.5) / Math.round(rx * ry / 62)); return [cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q, k]; }).sort((a, b) => a[1] - b[1])) { const A = y > cy + ry * 0.5 && !onFoe(spots, x, y - 5) ? front : back; blaze(A, x, y, (A === back ? 12 + 20 * hash(k, 1, 45) ** 1.6 : 8 + 8 * hash(k, 1, 45)) * (0.6 + 0.4 * big), (A === back ? 6 : 4.5) + 6 * hash(k, 2, 45), t, 150 + k); }
    licks(front, spots, t);
    // the volley: the far arrows small in number behind the units, some in front, all on one slant, thick across the group
    const N = Math.round(rx / 1.75); for (let i = 0; i < N; i++) {
      const u = (i + 0.2 + r() * 0.6) / N * 2 - 1, v = r(), x0 = cx + u * rx * 0.98, h = (((i * 0.618) % 1) ** 0.9) * 150 * big + 6, x = x0 - FALL[0] / FALL[1] * h, y = cy + (v * 1.5 - 0.95) * ry * Math.sqrt(1 - u * u * 0.8) - h, A = i % 4 === 1 && !onFoe(spots, x, y) && !onFoe(spots, x - 5, y - 10) ? front : back;
      fireArrow(A, x, y, 22 + v * 24, t, i);
    }
    // one finds every foe
    spots.forEach((s, i) => fireArrow(front, s.x - 3 + 5 * hash(i, 8, 99), s.y - s.w * 0.42, 34, t, 60 + i));
    // those that landed: on the ground round the foes, each with its own fire
    for (let i = 0, n = Math.round(rx / 6); i < n; i++) { const a = i * 2.4 + 0.5, q = Math.sqrt((i + 0.7) / n), x = cx + Math.cos(a) * rx * q * 0.95, y = cy + Math.sin(a) * ry * q; stuck(y < cy + ry * 0.45 || onFoe(spots, x, y - 4) ? back : front, x, y, t, i); }
    // sparks where they strike now
    for (let i = 0; i < Math.round(rx / 13); i++) { const a = i * 2.4 + 1.7, q = 0.35 + 0.6 * hash(i, 4, 99), x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q, A = Math.sin(a) < 0 || onFoe(spots, x, y - 4) ? back : front; for (let j = 0; j < 9; j++) { const b = -Math.PI * (0.05 + 0.9 * (j + hash(i, j, 98) * 0.6) / 9), l = 5 + hash(j, i, 97) * 8; A.line([[x + Math.cos(b) * 2, y + Math.sin(b) * 2], [x + Math.cos(b) * l, y + Math.sin(b) * l * 0.9]], F[j % 2 ? 5 : 4]); } A.ell(x, y - 1, 3, 2, F[6]); }
    for (let i = 0; i < 60; i++) { const x = cx + (r() * 2 - 1) * rx * 1.08, y = cy + ry * (r() - 0.4) - r() ** 1.6 * 70 * big, A = i % 3 || onFoe(spots, x, y) ? back : front; A.px(x, y, hot(1 - r() * 0.8)); if (i % 3 === 0) A.px(x, y - 1, F[3]); }
    return spare(L);
  }
};
