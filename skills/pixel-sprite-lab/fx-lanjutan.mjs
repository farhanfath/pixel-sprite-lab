// Pixel Sprite Lab: fx-lanjutan.mjs (Node only). The four advanced ELYVANE skills, drawn with the kit of fx-dasar.mjs: Badai Es,
// Rantai Petir, Meteor, Hujan Panah Api; fx-lanjutan-sheets.mjs cuts them into sheets.
// Everything faces right like fx-dasar.mjs (the caster at -x); mirror for the party. back is drawn behind the units, front over them.
// Time: f counts frames at FPS from the first hit, LEAD before it to HITS after it. The wind-up in the hand is the basic skill's.
// The three area skills are ONE event over the whole group: at(f, spots), spots = the foes' feet, widths and heights
// [{ x, y, w, h }] from the middle row's place, in the order they are hit. Every part is laid out on the ellipse round them (ring),
// so 1, 2 or 3 foes, small or boss, get one storm, one crater, one volley. What belongs to one foe comes at its own hit (STEP frames
// after the one before it, the game's stagger). Rantai Petir: main(f, y) on the first target, jump(f, from, to, foot) to the second.
import { rng } from './fx-forge.mjs';
import { Art, PAL, FPS, HEAT, CUT, bolt, clamp, crooked, ease, edge, field, flake, glass, glow, hash, hot, lerp, melt, mist, noise, shard, shock, sigil, strike } from './fx-dasar.mjs';

export const WIDE = { W: 504, H: 337, OX: 288, OY: 225 };
const TAU = Math.PI * 2, RAD = Math.PI / 180, I = PAL.ice, F = PAL.fire, Z = PAL.bolt, S = PAL.soot;
// rounded on the 240 the art was approved on: another origin rounds a point that lies on a pixel's edge the other way
class Wide extends Art { px(x, y, c, a) { super.px(Math.floor(x + 240) - 240, y, c, a); } }
const wide = () => new Wide(WIDE.W, WIDE.H, WIDE.OX, WIDE.OY), layers = () => ({ back: wide(), front: wide() });
const put = (L, x, y, fn) => { const G = { back: new Art(), front: new Art() }; fn(G); L.back.add(G.back, 1, Math.round(x), Math.round(y)); L.front.add(G.front, 1, Math.round(x), Math.round(y)); };
// fx-dasar's shock runs round 0, 0
const shockAt = (L, x, y, ...a) => { const G = layers(); shock(G, ...a); L.back.add(G.back, 1, Math.round(x), Math.round(y)); L.front.add(G.front, 1, Math.round(x), Math.round(y)); };
// the party begins here (the Warrior stands 162 px from the middle row): the foes a boss calls come this close
const ALLY = -148;
// the ellipse on the ground that holds every foe; big: the scale of what rises, by the group's width or its tallest (the Naga)
export function ring(spots) {
  const x0 = Math.min(...spots.map((s) => s.x - s.w / 2)), x1 = Math.max(...spots.map((s) => s.x + s.w / 2)), y0 = Math.min(...spots.map((s) => s.y)), y1 = Math.max(...spots.map((s) => s.y)), l = Math.max(x0 - 20, ALLY), e = x1 + 20;
  return { cx: (l + e) / 2, cy: (y0 + y1) / 2, rx: (e - l) / 2, ry: (y1 - y0) / 2 + 13, big: clamp(Math.max((x1 - x0) / 180 + 0.22, Math.max(...spots.map((s) => s.h)) / 62), 0.66, 1.15) };
}
// nothing burns or freezes the party: past ALLY the effect frays out, up to over their heads
function spare(L) {
  for (const A of [L.back, L.front]) for (let y = -78; y < A.h - A.oy; y++) for (let x = -A.ox; x < ALLY + 8; x++) if (x < ALLY - 6 + 14 * noise(x / 5 + 60, y / 4 + 60, 19) - clamp((-62 - y) / 16) * 40) A.d[((y + A.oy) * A.w + x + A.ox) * 4 + 3] = 0;
  return L;
}
// near a foe's body: loose parts keep off it
const onFoe = (spots, x, y) => spots.some((s) => Math.abs(x - s.x) < s.w * 0.45 && y < s.y - 1 && y > s.y - s.h - 4);

/* ---------- Badai Es: one frozen field, three clusters of crystals behind the group, a blizzard turning round all of it ---------- */
// a small spike: too thin for glass(), so three flat faces and a real point
function fang(A, a, len, w) {
  const c = Math.cos(a * RAD), s = Math.sin(a * RAD), P = (l, o) => [c * l + s * o, s * l - c * o], G = new Art();
  G.poly([P(-2, -w), P(len, 0), P(-2, w)], I[2]); G.poly([P(-2, -w), P(len, 0), P(-2, -w * 0.1)], I[4]); G.line([P(0, -w * 0.6), P(len - 1, 0)], I[5]); A.add(edge(G, I[0], 1));
}
const GROW = [0, 0.16, 0.42, 0.72, 1.07, 1.02, 1];
export const badai_es = {
  LEAD: 12, HITS: 36, STEP: 0,
  at(f, spots) {
    const L = layers(), { back, front } = L, t = f / FPS, { cx, cy, rx, ry, big } = ring(spots), u = clamp(1 + f / 12), open = f < 0 ? 0.2 + 0.8 * ease(u) : 1, blow = f < 0 ? ease(u) : 1 - clamp((f - 17) / 12), grown = (late) => GROW[clamp(f + 4 - (f < 0 ? late : 0), 0, 6)];
    // the ground: a torn, spiked sheet of ice under everyone, opening from the middle
    { const G = layers(), rX = rx * open, rY = ry * open; field(G.back, [cx - rX - 16, cy - rY - 8, cx + rX + 16, cy + rY + 8], [I[2], I[3], I[4]], [0, 0.13, 0.5], (x, y) => { const dx = (x - cx) / rX, dy = (y - cy) / rY, a = Math.atan2(dy, dx) / TAU; return 1.1 - Math.hypot(dx, dy) - Math.abs(noise(a * 26 + 26, 1, 11, 26) - 0.5) * 0.5 - noise(x / 9, y / 3.4, 12) * 0.3; }, 235);
      const r = rng(5); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + r() * 0.3, p = crooked(r, [cx + Math.cos(a) * rX * 0.2, cy + Math.sin(a) * rY * 0.2], [cx + Math.cos(a) * rX * 0.85, cy + Math.sin(a) * rY * 0.85], 2, 3); G.back.line(p, I[5], 210); }
      back.add(melt(G.back, clamp((f - 24) / 12))); }
    for (const f0 of [0, 14]) { const q = (f - f0 + 1) / 9; if (q > 0 && q < 1) { const e = ease(q); shockAt(L, cx, cy, rx * (0.7 + 0.62 * e), ry * (0.7 + 0.75 * e), f0 ? 2 : 3, [I[5], I[3], I[2]], 0.16 + q * 0.5, 31 + f0); } }
    // cold, dark air: by day the white wind needs it behind
    if (blow > 0) for (const [y, k, a] of [[-34, 36, 120], [-78, 39, 104]]) mist(back, cx + Math.sin(t * 2 + k) * 6, cy + y * big, rx * 1.32, 46 * big, t * 1.4 + 9, [I[1], I[1], I[0]], a * blow, k);
    // the wind: gusts that climb round the group, white on a dark blue underside, thick in the middle, torn at the edges
    const wind = (near) => { const A = near ? front : back; for (let k = 0; k < 15; k++) {
      const h = (q) => hash(k, q, 14), a0 = k * 2.4 + h(1) * 2 + t * (7.5 + h(7) * 4), span = 0.7 + h(2) * 1.25, y0 = (2 + k * 7.6) * big, rise = (4 + h(3) * 26) * big, R = rx * (0.72 + 0.022 * k + h(4) * 0.36), tilt = (h(5) - 0.5) * 0.34, thick = (near ? 4 + h(6) * 4 : 7 + h(6) * 9) * (0.6 + 0.4 * big) * blow;
      for (let i = 0; i <= 620; i++) { const q0 = i / 620, a = a0 + q0 * span; if (Math.sin(a) > 0 !== near) continue; const x = cx + Math.cos(a) * R * (1 + q0 * 0.14), y = cy + Math.sin(a) * ry * 0.85 - y0 - q0 * rise + Math.cos(a) * R * tilt, w = Math.sin(Math.PI * q0 ** 0.7) ** 0.8 * thick; if (w < 0.5 || (near && onFoe(spots, x, y))) continue;
        for (let q = 0; q <= w; q++) { if (noise(a * 7 + 90 - t * 6, q * 0.7 + k * 7, 15) < 0.3 + q / thick * 0.44) continue; const c = q / w; A.px(x, y + q, c < 0.42 ? I[5] : c < 0.7 ? I[4] : c < 0.9 ? I[3] : I[1], c < 0.42 ? 250 : near ? 185 : 215); } }
    } };
    // snow: streaks that fly along the wind, each with a blue shadow
    const snow = (near) => { const A = near ? front : back, n = Math.round(380 * big); for (let i = 0; i < n; i++) { const h = (q) => hash(i, q, 17); if (h(6) > blow) continue; const a = h(1) * TAU + t * (6 + 5 * h(2)); if (Math.sin(a) > 0 !== near) continue; const lift = (h(3) * 126 + 200 - t * 34) % 126, R = rx * (0.6 + 0.62 * h(4)), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * ry * 0.95 - lift * big, l = 2 + Math.floor(h(5) * 8), vx = -Math.sin(a), vy = Math.cos(a) * 0.3 + 0.22; if (near && onFoe(spots, x, y)) continue; for (let q = 0; q < l; q++) A.px(x - vx * q, y - vy * q + 1, I[1], 150); for (let q = 0; q < l; q++) A.px(x - vx * q, y - vy * q, q < l * 0.6 ? I[5] : I[4]); if (i % 12 === 0) flake(A, x, y, 2 + (i % 2)); } };
    wind(false); snow(false);
    mist(back, cx, cy - 10, rx * 1.1, 24, t * 1.3 + 3, [I[3], I[4], I[5]], 124 * (f < 0 ? u : 1 - clamp((f - 24) / 12)), 33);
    // three clusters, each with one tall crystal and its own lean; the middle one stands off the middle
    const C = []; [[-0.6, 0.66, -18, 6], [-0.06, 1, 8, 7], [0.55, 0.84, 24, 6]].forEach(([u0, top, lean, n], g) => { const m = Math.max(2, Math.round(n * clamp(rx / 90, 0.5, 1.4))); for (let i = 0; i < m; i++) {
      const h = (q) => hash(g * 20 + i, q, 21), o = i ? (i % 2 ? -1 : 1) * Math.ceil(i / 2) / (m / 2) : 0, v = clamp(u0 + o * 0.27 + (h(1) - 0.5) * 0.05, -0.96, 0.96), len = (i ? (30 + 58 * h(2)) * (1.12 - Math.abs(o) * 0.5) : 100 + 14 * h(2)) * top * big;
      C.push([cx + v * rx * 0.9, cy - ry * (0.3 + 0.52 * Math.sqrt(1 - v * v)) + h(3) * 7, -90 + lean + o * 30 + (h(4) - 0.5) * 16, Math.max(12, len), clamp(len * (0.095 + 0.05 * h(5)), 2.8, 11), g * 20 + i]); } });
    const pieces = [];
    C.sort((a, b) => a[1] - b[1]).forEach(([x, y, a, len, w, id]) => {
      const g = grown(id % 3 === 1 ? 1 : 0), b = 14 + Math.floor(hash(id, 9, 77) * 5); if (!g) return;
      if (f < b) { put(L, x, y, (G) => glass(G.back, [0, 0, a, len * g, w * (0.6 + 0.4 * Math.min(1, g))], 60 + id, f > 0 ? f >> 1 : 0)); return; }
      const q = (f - b) / FPS, c = Math.cos(a * RAD), z = Math.sin(a * RAD); if (q < 0.6) put(L, x, y, (G) => { fang(G.back, a, 5 + len * 0.16, w * 0.8); melt(G.back, q / 0.3 - 1); });
      for (let j = 0, n = 2 + Math.round(len / 13); j < n; j++) { const h = (k) => hash(id * 20 + j, k, 78), k = 1 - q / (0.4 + h(2) * 0.4); if (k <= 0) continue; const l = len * (0.15 + 0.85 * (j + h(1) * 0.6) / n), X = x + c * l + (c * 24 + (h(3) - 0.5) * 84) * q, Y = Math.min(y + 4, y + z * l - (18 + h(4) * 50) * q + 115 * q * q); pieces.push([X, Y, a + h(7) * 120 + q * (h(8) - 0.5) * 900, (1.8 + h(6) ** 2 * (3 + w * 0.7)) * Math.min(1, k * 2)]); }
    });
    pieces.forEach(([x, y, a, s]) => (s > 1.6 ? put(L, x, y, (G) => shard(G.back, 0, 0, a, s, 0.5)) : back.px(x, y, I[5])));
    // small ones bite at the near rim and at every foe's feet
    const near = [], n = Math.round(rx / 9); for (let i = 0; i < n; i++) { if (hash(i, 9, 22) < 0.3) continue; const a = Math.PI * (0.06 + 0.88 * (i + hash(i, 3, 22) * 0.7) / n), c = Math.cos(a); near.push([cx + c * rx * 0.92, cy + Math.sin(a) * ry * 0.92, -90 + c * 48 + (hash(i, 4, 22) - 0.5) * 20, 7 + hash(i, 5, 22) ** 2 * 19, 2.6 + hash(i, 6, 22) * 2.4]); }
    spots.forEach((s, i) => [-1, 1].forEach((d) => near.push([s.x + d * s.w * 0.4, s.y + 3, -90 + d * 38, 9 + hash(i, d + 5, 23) * 6, 2.8])));
    near.sort((a, b) => a[1] - b[1]).forEach(([x, y, a, len, w], i) => { const g = grown(i % 2); if (g && f < 32) put(L, x, y, (G) => { fang(G.front, a, len * 1.1 * g, w * 1.25); melt(G.front, clamp((f - 18 - (i % 4)) / 9)); }); });
    // the burst out of the ground
    const r = rng(19); for (let i = 0; i < 34; i++) { const a = -Math.PI * (0.06 + 0.88 * r()), v = 70 + r() * 130, q = t + 0.1, k = 1 - q / (0.3 + r() * 0.35), e = (1 - Math.exp(-3.4 * q)) / 3.4; if (q <= 0 || k <= 0) continue; const x = cx + Math.cos(a) * (rx * 0.6 + v * e), y = cy + Math.sin(a) * v * e + 130 * q * q, A = i % 3 || onFoe(spots, x, y) ? back : front; A.px(x, y, I[5]); A.px(x + 1, y, I[4]); if (i % 2) A.px(x, y + 1, I[3]); }
    mist(front, cx, cy + ry * 0.75, rx * 1.05, 11, t * 1.6 + 5, [I[3], I[4]], 92 * (f < 0 ? u : 1 - clamp((f - 24) / 12)), 34);
    wind(true); snow(true);
    return spare(L);
  }
};

/* ---------- Rantai Petir: one great bolt into the first target, and a current that leaps from its body to the second ---------- */
// where a bolt lands: uneven rays, small, so the body still shows
const burst = (A, x, y, k, seed) => { for (const [q, c] of [[1.07, Z[1]], [0.94, Z[2]], [0.8, Z[3]], [0.62, Z[4]], [0.48, Z[5]]]) A.poly(Array.from({ length: 22 }, (_, i) => { const a = i * TAU / 22 + 0.07, l = (i % 2 ? 9 + hash(i, 5, seed) ** 1.5 * 34 : 5 + hash(i, 6, seed) * 2) * q * k; return [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.85]; }), c); };
const arc = (A, r, a, b, n, amp, c = Z[3]) => { const p = crooked(r, a, b, n, amp); A.line(p.map(([x, y]) => [x, y + 1]), Z[1]); A.line(p, c); };
const crawl = (L, r, rx, n) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d0 = rx * (0.2 + r() * 0.3), d = d0 + rx * (0.4 + r() * 0.6); arc(Math.sin(a) < 0 ? L.back : L.front, r, [Math.cos(a) * d0, 1 + Math.sin(a) * d0 * 0.29], [Math.cos(a) * d, 1 + Math.sin(a) * d * 0.29], 3, 4, Z[i % 3 ? 3 : 5]); } };
export const rantai_petir = {
  LEAD: 11, HITS: 26, STEP: 3, JUMP: 1, JUMPS: 20,
  // y = the middle of the target's body from its feet: the bolt goes into the body, the current runs on the ground
  // s squeezes it sideways like fx-dasar's NARROW, for a target close to the party
  main(f, y, s = 1) {
    const L = layers(), { back, front } = L, r = rng(700 + f), t = f / FPS, RX = 54 * s;
    if (f < 0) { // the charge: a wider mark than Thunder's, current climbing off it and closing in, then the feeler
      const u = 1 + f / 11; glow(back, 0, 1, RX * (0.5 + 0.7 * u), 6 + 13 * u, Z[3], 40 + 60 * u, t); { const G = layers(); sigil(G, RX, RX * 0.29, t, clamp(u * 1.7 + 0.1)); back.add(G.back); front.add(G.front); }
      for (let i = 0; i < Math.floor(u * 8); i++) { const a = r() * TAU, x = Math.cos(a) * RX, y0 = Math.sin(a) * RX * 0.29; arc(y0 < 0 ? back : front, r, [x, y0], [x * (0.75 + r() * 0.3), y0 - (8 + 14 * u) * (0.5 + r() * 0.6)], 2, 4, Z[i % 2 ? 3 : 4]); }
      const q = rng(41); for (let i = 0; i < 34; i++) { const a = q() * TAU, v = (u * 1.6 + q()) % 1, d = (1 - v) * (30 + q() * 34) * s, y0 = -8 - q() * 34; if (v < u * 1.4) front.px(Math.cos(a + v * 2) * d, y0 + Math.sin(a + v * 2) * d * 0.5, Z[2 + (i + f + 99) % 4]); }
      if (f >= -2) { const k = f === -2 ? 0.6 : 1, p = crooked(r, [12, -232], [0, lerp(-232, y, k)], 4, 13), G = wide(); G.line(p.map(([a, b]) => [a + 1, b]), Z[3]); G.line(p, Z[5]); front.add(edge(G, Z[0], 5)); }
      return L;
    }
    const cool = clamp(1 - f / 22), P = [1.34, 1.24, 0.86, 0.42, 0, 0.56, 0.2][f] || 0;
    { const G = wide(); field(G, [-48, -14, 48, 16], [S[1], S[0]], [0.14, 0.44], (x, q) => 1 - Math.hypot(x / (42 * s), (q - 1) / 11.5) - noise(x / 5, q / 2.2, 52) * 0.55, 215); back.add(melt(G, clamp((f - 13) / 12))); }
    if (f < 17) glow(back, 0, 1, RX * 1.4 * (0.6 + 0.4 * cool), 21 * (0.6 + 0.4 * cool), Z[3], (f % 3 ? 96 : 60) * cool, t);
    if (f < 12) { const G = layers(); sigil(G, RX, RX * 0.29, t, 1); back.add(melt(G.back, (f - 5) / 6)); front.add(melt(G.front, (f - 5) / 6)); }
    for (const f0 of [0, 3]) { const w = (f - f0 + 1) / 10; if (w > 0 && w < 1) { const e = ease(w); shockAt(L, 0, 0, (20 + 66 * e) * s, (20 + 66 * e) * 0.28, w < 0.4 ? 3 : 2, w < 0.4 ? [Z[5], Z[3], Z[1]] : [Z[3], Z[1]], 0.12 + w * 0.6, 37 + f0); } }
    if (P) put(L, 0, y, (G) => strike(G, r, P, s, 0));
    if (f < 4) burst(front, 0, y, [0.62, 0.52, 0.38, 0.22][f], 4 + f);
    crawl(L, r, RX, Math.round(12 * cool));
    if (f > 1 && f < 19) for (let i = 0; i < Math.round(5 * cool); i++) { const a = r() * TAU, x = Math.cos(a) * RX, y0 = Math.sin(a) * RX * 0.29; arc(y0 < 0 ? back : front, r, [x, y0], [x * (0.75 + r() * 0.3), y0 - 18 * (0.5 + r() * 0.6)], 2, 4, Z[i % 2 ? 3 : 4]); }
    const q = rng(43); for (let i = 0; i < 48; i++) { const a = -Math.PI * (0.04 + 0.92 * q()), v = 70 + q() * 150, k = 1 - t / (0.25 + q() * 0.6), e = (1 - Math.exp(-3 * t)) / 3, x = Math.cos(a) * (12 + v * e) * s, y0 = Math.min(6 - q() * 8, y + Math.sin(a) * v * e + 130 * t * t); if (k <= 0) continue; const c = Z[k > 0.7 ? 5 : k > 0.4 ? 3 : 2]; if (i < 18 && k > 0.4) front.line([[x, y0], [x - Math.cos(a) * 4 * k, y0 - Math.sin(a) * 4 * k + t * 5]], c); else front.px(x, y0, c); }
    return L;
  },
  // the leap, f from the FIRST hit: out of the first body at JUMP, level, in the second one at STEP (its damage). from, to = where it
  // leaves and enters the bodies, foot = the second one's feet, all from the first one's feet
  jump(f, from, to, foot) {
    const L = layers(), { back, front } = L, r = rng(820 + f), g = f - rantai_petir.STEP, len = Math.hypot(to[0] - from[0], to[1] - from[1]), at = (u) => [lerp(from[0], to[0], u), lerp(from[1], to[1], u) - Math.sin(Math.PI * u) * (3 + len * 0.06)];
    const reach = [0.45, 0.82][f - rantai_petir.JUMP] || 1, P = g < 0 ? 0.85 : [1, 1, 0.8, 0.5, 0, 0.55, 0.3][g] || 0;
    if (P) { const n = Math.max(3, Math.round(len / 15)), K = Array.from({ length: n + 1 }, (_, i) => { const [x, y] = at(i / n * reach); return [x, y + (i % n ? (i % 2 ? -1 : 1) * (2.5 + r() * 4) : 0)]; }), T = K.slice(1).reduce((q, k, i) => q.concat(crooked(r, K[i], k, 1, 2.6).slice(1)), [K[0]]), G = wide();
      T.forEach(([x, y], i) => i % 2 || glow(back, x, y, 12, 9, Z[3], 50 * P, i)); arc(front, r, at(0.05), at(reach * 0.6), 4, 11); arc(front, r, at(reach * 0.35), at(reach * 0.97), 4, 10);
      for (const u of [0.3, 0.6]) { const q = at(u * reach); arc(front, r, q, [q[0] + (r() - 0.5) * 20, q[1] - 9 - r() * 9], 3, 4, Z[4]); }
      for (const [k, c] of [[1, Z[2]], [0.74, Z[3]], [0.42, Z[5]]]) bolt(G, T, 4 * k * P, 2.7 * k * P, c); front.add(edge(G, Z[0], P > 0.4 ? 12 : 8)); }
    if (g < 0) { const q = at(reach); front.ell(...q, 2, 2, Z[5]); return L; }
    const cool = clamp(1 - g / 14); if (g < 3) burst(front, to[0], to[1], [0.4, 0.34, 0.2][g], 14 + f);
    { const G = layers(); if (g < 9) glow(G.back, 0, 1, 32, 10, Z[3], 84 * cool, f); const w = (g + 1) / 8; if (w < 1) { const e = ease(w); shock(G, 10 + 26 * e, (10 + 26 * e) * 0.29, w < 0.4 ? 2 : 1, [Z[4], Z[2]], 0.12 + w * 0.6, 41); } crawl(G, r, 24, Math.round(5 * cool)); back.add(G.back, 1, ...foot.map(Math.round)); front.add(G.front, 1, ...foot.map(Math.round)); }
    const q = rng(47); for (let i = 0; i < 18; i++) { const a = -Math.PI * q(), v = 50 + q() * 90, t = g / FPS, k = 1 - t / (0.2 + q() * 0.35), e = (1 - Math.exp(-3 * t)) / 3; if (k > 0) front.px(to[0] + Math.cos(a) * (6 + v * e), to[1] + Math.sin(a) * v * e + 120 * t * t, Z[k > 0.6 ? 5 : 3]); }
    return L;
  }
};

/* ---------- fire ---------- */
// a rock: broken faces (every pixel belongs to its nearest seed), dark on top, lit by the fire under it, cracks alight between
// some of them; r its radius, warm = how hot the cracks still are
// rim: the colour of a lit upper edge
function rock(A, x, y, r, k, warm = 1, rim = null) {
  const G = wide(), n = r > 6 ? 10 : 6, V = Array.from({ length: n }, (_, i) => { const a = (i + hash(i, 1, k) * 0.6) / n * TAU, l = r * (0.8 + 0.42 * hash(i, 2, k)); return [x + Math.cos(a) * l, y + Math.sin(a) * l]; }), q = r > 6 ? 13 : 4;
  const P = Array.from({ length: q }, (_, i) => { const a = i * 2.4 + hash(i, 5, k), l = r * Math.sqrt((i + 0.4) / q); return [x + Math.cos(a) * l, y + Math.sin(a) * l, (Math.sin(a) * l) / r + (hash(i, 6, k) - 0.5) * 0.5]; });
  G.poly(V, S[1]); for (let py = Math.floor(y - r * 1.4); py < y + r * 1.4; py++) for (let px = Math.floor(x - r * 1.4); px < x + r * 1.4; px++) {
    const o = ((py + G.oy) * G.w + px + G.ox) * 4; if (px < -G.ox || px >= G.w - G.ox || !G.d[o + 3]) continue; const D = P.map(([a, b, low], i) => [Math.hypot(px + 0.5 - a, py + 0.5 - b), low, i]).sort((a, b) => a[0] - b[0]), low = D[0][1];
    G.px(px, py, r > 6 && D[1][0] - D[0][0] < 1.1 && hash(Math.min(D[0][2], D[1][2]), Math.max(D[0][2], D[1][2]), k) < 0.55 * Math.min(1, warm * 1.6) ? hot(warm * (low > 0 ? 0.8 : 0.45)) : low > 0.7 ? (warm > 0.4 ? F[3] : F[1]) : low > 0.42 ? F[1] : low > 0.05 ? S[2] : low > -0.5 ? S[1] : S[0]);
  }
  if (rim) { const on = (px, py) => G.d[((py + G.oy) * G.w + px + G.ox) * 4 + 3] > 0, E = []; for (let py = Math.floor(y - r * 1.4); py < y + r * 0.3; py++) for (let px = Math.floor(x - r * 1.4); px < x + r * 1.4; px++) if (on(px, py) && !(on(px, py - 1) && on(px - 1, py) && on(px + 1, py))) E.push([px, py]); E.forEach(([a, b]) => G.px(a, b, rim)); }
  A.add(edge(G, F[0], 1));
}
// drops what hangs loose: only fire that still touches the box [x0, y0, x1, y1] stays
function rooted(A, [x0, y0, x1, y1]) {
  const seen = new Uint8Array(A.w * A.h), Q = [], see = (x, y) => { const o = y * A.w + x; if (x >= 0 && y >= 0 && x < A.w && y < A.h && !seen[o] && A.d[o * 4 + 3]) { seen[o] = 1; Q.push([x, y]); } };
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) see(x + A.ox, y + A.oy);
  while (Q.length) { const [x, y] = Q.pop(); see(x - 1, y); see(x + 1, y); see(x, y - 1); see(x, y + 1); }
  for (let o = 0; o < seen.length; o++) if (!seen[o]) A.d[o * 4 + 3] = 0;
  return A;
}
// the fire a falling thing drags: from its head back along the unit vector d, len long, w half-wide
function tail(A, x, y, d, len, w, t, k) {
  const G = wide(), x1 = x + d[0] * len, y1 = y + d[1] * len;
  field(G, [Math.min(x, x1) - w * 1.6, Math.max(-G.oy, Math.min(y, y1) - w * 1.6), Math.max(x, x1) + w * 1.6, Math.max(y, y1) + w * 1.6], HEAT, CUT, (px, py) => { const dx = px - x, dy = py - y, s = dx * d[0] + dy * d[1], o = dx * d[1] - dy * d[0], q = s / len; if (q > 1) return null; const c = Math.sin(s * 0.075 + k - t * 20) * 0.05 * Math.max(0, s), v = s < 0 ? Math.sqrt(Math.max(0.1, w * w * 1.25 - s * s)) : w * 1.1 * (1 - q) ** 0.9 + 0.6, n = noise(s / (w * 1.5) + 40 - t * 14, o / (w * 0.42) + 40, k) * 0.6 + noise(s / 6 + 40 - t * 26, o / 3 + 40, k + 1) * 0.4; return 1.22 - Math.abs(o - c) / v * 0.8 - Math.max(0, q) * 0.45 - (n - 0.3) * (0.5 + 0.5 * Math.max(0, q)); });
  A.add(edge(G, F[0], 21));
}
// a flame on the ground: a round foot, a belly, one or two tongues that bend their own way; h high, w half-wide
function blaze(A, x, y, h, w, t, k) {
  if (h < 1.5) return; const j = (i) => hash(k, i, 47) - 0.5, two = j(1) > -0.1, bend = (u, i) => (j(2 + i) * 1.5 * u * u + Math.sin(u * 4 - t * 9 + k + i) * 0.35 * u) * w;
  field(A, [x - w * 2.2, y - h - 1, x + w * 2.2, y + 2], HEAT, CUT, (px, py) => {
    const u = (y + 1.5 - py) / h; if (u < 0 || u > 1) return null; let m = -1;
    for (const [i, o, z] of two ? [[0, -0.35, 1], [1, 0.5, 0.62]] : [[0, 0, 1]]) { const v = u / z; if (v > 1) continue; const d = Math.abs(px - x - o * w - bend(v, i)) / (w * (two ? 0.72 : 1) * Math.min(1, 0.55 + v * 3) * (1 - v) ** 0.8 + 0.3); m = Math.max(m, 1.12 - d * 0.8 - v * 0.42); }
    return m - noise(px / 3.4 + 40, py / 5 + t * 9 + 40, k) * 0.4;
  });
}
// how high a flame stands: q its age in frames, up in two, then down over its life
const burn = (q, life) => (q < 0 || q >= life ? 0 : Math.min(1, (q + 1) / 3) * (1 - q / life) ** 0.6);
// scorched ground under the whole group with cracks that run out from px, py and cool
function scorch(L, { cx, cy, rx, ry }, spots, px, py, n, k, f, end) {
  const G = wide(), g = clamp((f + 1) / 4); field(G, [cx - rx - 8, cy - ry - 5, cx + rx + 8, cy + ry + 5], [S[1], S[0]], [0.1, 0.4], (x, y) => 1.12 - Math.hypot((x - cx) / rx, (y - cy) / ry) / g - noise(x / 7, y / 2.8, k) * 0.5 - clamp(1.3 - Math.min(...spots.map((s) => Math.hypot((x - s.x) / (s.w * 0.52), (y - s.y + s.h * 0.4) / (s.h * 0.5 + 3))))) * 2.4, 225);
  const r = rng(k), T0 = 1 - f / (end * 0.8); for (let i = 0; i < n; i++) { const a = (i + r() * 0.6) / n * TAU, p = crooked(r, [px, py], [cx + Math.cos(a) * rx * 0.9, cy + Math.sin(a) * ry * 0.9], 3, 6); for (let j = 1; j < p.length; j++) { const T = T0 * (1 - j / p.length * 0.72); if (j / p.length > (f + 1) / 5 || T < 0.08) break; G.line([[p[j - 1][0], p[j - 1][1] + 1], [p[j][0], p[j][1] + 1]], hot(T - 0.35)); G.line([p[j - 1], p[j]], hot(T)); } }
  L.back.add(melt(G, clamp((f - end + 12) / 11)));
}
// smoke: flat greys eaten away by noise, drifting to the far side; born = frames, wide = how far they spread
function smoke(A, x0, y0, wide0, n, t, from, k) {
  for (let i = 0; i < n; i++) { const h = (q) => hash(i, q, k), b = from + h(1) * 0.4, u = (t - b) / (0.55 + h(2) * 0.5); if (u <= 0 || u >= 1) continue; const x = x0 + (h(3) - 0.5) * wide0 + 16 * u, y = y0 - h(4) * 22 - u * 40, R = 5 + 8 * u; field(A, [x - R, y - R, x + R, y + R], [S[2], S[1]], [0.05, 0.42], (px, py) => 1 - Math.hypot(px - x, (py - y) * 1.15) / R - noise(px / 4.5, py / 4 + t * 4, 70 + i) * (0.35 + 1.1 * u), 112); }
}

/* ---------- Meteor: one rock behind the group, its fire rolling out over all of it ---------- */
const DOWN = [0.5, 0.866];  // the way it falls
export const meteor = {
  LEAD: 18, HITS: 44, STEP: 4,
  // the fire that breaks out under one foe as the wave reaches it, q frames after its hit: tall behind it, low before it
  foe(L, s, i, q, t) {
    if (q < 0) return; const k = clamp(s.w / 44, 0.75, 1.7);
    [[-0.52, 24], [-0.16, 17], [0.2, 34], [0.56, 20]].forEach(([o, h], j) => blaze(L.back, s.x + o * s.w, s.y - 3, (h + 0.35 * s.h) * (0.8 + 0.4 * hash(i, j, 44)) * burn(q - (j % 2), 13 + 3 * j), 8 * k, t, 130 + i * 4 + j));
    [[-0.46, 9], [0.1, 6], [0.44, 11]].forEach(([o, h], j) => blaze(L.front, s.x + o * s.w, s.y + 3 + (j % 2), h * k * burn(q, 17 + 4 * j), 3.6 * k, t, 160 + i * 4 + j));
    const r = rng(200 + i), v = q / FPS; for (let j = 0; j < 14; j++) { const a = -Math.PI * (0.1 + 0.8 * r()), e = 60 + r() * 110, T = 1 - v / (0.3 + r() * 0.4); if (T <= 0) continue; const x = s.x + Math.cos(a) * (s.w * 0.3 + e * v), y = s.y - 6 + Math.sin(a) * e * v + 150 * v * v; (j % 3 ? L.back : L.front).px(x, y, hot(T)); if (j % 2) (j % 3 ? L.back : L.front).px(x, y - 1, hot(T - 0.2)); }
  },
  group(f, spots) {
    const L = layers(), { back, front } = L, t = f / FPS, E = ring(spots), { cx, cy, rx, ry, big } = E, tall = spots.find((s) => s.h > 52);
    // it lands behind the group, a little off the middle; behind a tall boss it lands at the boss's back, clear of its head
    const px = tall ? tall.x + tall.w * 0.4 : cx + rx * 0.06, py = cy - ry * 0.5, R = 18 * big, Y = py - R * 0.72;
    if (f < 0) { // the shadow grows and the ground glows; then the rock comes down in front of its own fire
      const u = 1 + f / 18; field(back, [px - 44, py - 13, px + 44, py + 13], [S[0]], [0.1], (x, y) => 1 - Math.hypot((x - px) / (R * 1.9 * (0.35 + 0.65 * u)), (y - py) / (R * 0.55 * (0.35 + 0.65 * u))), 60 + 100 * u);
      glow(back, cx, cy, rx * (0.4 + 0.6 * u), ry * (0.4 + 0.6 * u), F[2], 26 + 46 * u, t); shockAt(L, cx, cy, rx * 1.05, ry * 1.05, 1, [hot(0.3 + 0.5 * u)], 0.75 - 0.5 * u, 24);
      const q = -f * 25; if (f >= -11) { const x = px - DOWN[0] * q, y = Y - DOWN[1] * q; glow(back, x, y, R * 2.3, R * 2.1, F[3], 52, t); tail(back, x - DOWN[0] * R * 0.7, y - DOWN[1] * R * 0.7, [-DOWN[0], -DOWN[1]], 89, R * 0.98, t, 75); rock(back, x, y, R, 41); }
      return L;
    }
    scorch(L, E, spots, px, py, 8, 51, f, 44); if (f < 14) glow(back, px, py - 30 * big, rx * 1.05, 66 * big, F[3], 58 * (1 - f / 14), t);
    { const w = (f + 1) / 11; if (w < 1) { const e = ease(w); shockAt(L, cx, cy, rx * (0.45 + 0.85 * e), ry * (0.45 + 1.0 * e), w < 0.35 ? 4 : 2, w < 0.35 ? [F[6], F[5], F[4], F[3]] : [F[5], F[3]], 0.18 + w * 0.6, 61); } }
    // the flash where it strikes: one uneven star, gone on the next frame
    if (f === 0) for (const [k, c] of [[1, F[4]], [0.82, F[5]], [0.6, F[6]]]) back.poly(Array.from({ length: 24 }, (_, i) => { const a = i * TAU / 24 + 0.1, l = (i % 2 ? 34 + hash(i, 1, 7) * 50 : 20 + hash(i, 2, 7) * 6) * k * big; return [px + Math.cos(a) * l * 1.25, py - 12 + Math.sin(a) * l * (Math.sin(a) > 0 ? 0.35 : 1)]; }), c);
    if (f < 3) tail(back, px - DOWN[0] * R * (0.7 + f * 0.9), Y - DOWN[1] * R * (0.7 + f * 0.9), [-DOWN[0], -DOWN[1]], 89 * (1 - f / 3.6), R * (0.98 - 0.2 * f), t, 75);
    // the blast: lumps of fire thrown on the way it fell (far and flat ahead, short and steep behind), torn by rising noise. Then it sinks
    // back into the crater (sink) and the fire dies from its far ends, never off its root
    const r = rng(27), T = [], sink = clamp((t - 0.17) / 0.55), home = 1 - 0.62 * sink; for (let i = 0; i < 76; i++) {
      const v = r(), ahead = r() < 0.6, a = ahead ? -Math.PI * (0.03 + 0.42 * v) : -Math.PI * (0.5 + 0.4 * v), reach = (ahead ? 0.2 + r() * 1.05 : 0.15 + r() * 0.6), life = 0.3 + r() * 0.5, e = 1 - Math.exp(-(t + 0.035) * (8 + r() * 5)), up = -Math.sin(a), k = 1 - t / life; if (k <= 0.12) { r(); r(); continue; }
      const D = [Math.cos(a) * rx * 1.15 * reach, -(14 + 78 * up) * big * (0.6 + reach * 0.7)], l = Math.hypot(...D); T.push([px + (D[0] * e + 14 * t) * home, py - 7 + (D[1] * e - 20 * t) * home + r() * 5, (5.5 + r() ** 1.5 * 9.5) * big * clamp(0.6 + t * 8) * clamp(k * 2.2) ** 0.5, D[0] / l, D[1] / l, k]);
    }
    if (T.length) { const B = wide(), low = clamp(1.2 - t / 0.6), flat = (20 + 30 * low) * big; field(B, [cx - rx * 1.5, py - 180 * big, cx + rx * 1.6, py + 6], HEAT, CUT, (x, y) => {
      const wx = x + (noise(x / 11, y / 9 + t * 8, 81) - 0.5) * 9, wy = y + (noise(x / 9, y / 11 + t * 8, 82) - 0.5) * 7; let S0 = 0, ST = 0;
      for (const [bx, by, q, ax, ay, h] of T) { const dx = wx - bx, dy = wy - by; if (Math.abs(dx) > q * 3 || Math.abs(dy) > q * 3) continue; const u = (dx * ax + dy * ay) / 2.3, p = (-dx * ay + dy * ax) / Math.max(0.35, 1 - 0.5 * u / q), g = 1 - (u * u + p * p) / (q * q); if (g > 0) { S0 += g * g; ST += g * g * h; } }
      // as it sinks every lump hangs on a stem from the crater, so no part breaks off
      if (sink) { let m = 0; for (const [bx, by, q] of T) { const X = bx - px, Y0 = by - py, u = clamp(((wx - px) * X + (wy - py) * Y0) / (X * X + Y0 * Y0)), g = 1 - Math.hypot(wx - px - X * u, wy - py - Y0 * u) / (q * (1.25 - 0.45 * u)); if (g > m) m = g; } m *= 1.5 * Math.min(1, sink * 9); S0 += m; ST += m * (0.75 - 0.35 * sink); }
      const base = clamp(1 - Math.hypot((x - px - 8) / (rx * 0.62), (y - py + 4) / (y > py - 4 ? 9 : flat))) * 1.7 * low + (sink ? clamp(1 - Math.hypot((x - px) / (rx * 0.42 * (1 - 0.5 * sink)), (y - py) / ((y > py ? 9 : 84 - 62 * sink) * big))) * 1.5 * Math.min(1, sink * 5) : 0); S0 += base; ST += base * low; if (S0 < 0.02) return null; S0 *= clamp(1.4 - Math.max(0, y - py + 6) / 9 * (0.6 + 0.8 * noise(x / 6 + 40, 3, 86)));
      const n = noise(wx / 7, y / 12 + t * 9, 83) * 0.6 + noise(wx / 3.4, y / 6.5 + t * 15, 84) * 0.4, v = 1 - Math.abs(noise(wx / 8.5 + 40, wy / 15 + t * 7, 85) * 2 - 1); return Math.min(1, S0 * 1.3) * (0.52 + 0.7 * ST / S0) - n * (0.58 + 0.7 * Math.min(t, 0.25)) - v ** 4 * (0.46 + 0.5 * Math.min(t, 0.25)) * (1 - sink) - sink * 0.95 * Math.hypot((x - px) / rx, (y - py) / (90 * big)) - clamp((sink - 0.55) / 0.45) * 0.55; });
      if (sink) rooted(B, [px - R, py - R * 1.6, px + R, py + 6]);
      back.add(edge(B, F[0], 21)); }
    smoke(back, px, py - 18, rx * 1.1, 14, t, 0.18, 66);
    // the rock itself stays in its crater, keeps its cracks and a lit rim (it must not melt into a brown foe before it), and crumbles
    if (f < 42) { const G = layers(); rock(G.back, px, Y + Math.min(3, f), R, 41, Math.max(0.55, 1 - f / 34), F[f < 14 ? 4 : f < 26 ? 3 : 2]); back.add(melt(G.back, clamp((f - 30) / 11))); }
    if (f < 26) for (let i = 0; i < 7; i++) { const o = (i / 6 - 0.5) * 2; blaze(back, px + o * R * 1.25, py + 3 - Math.abs(o) * 2, (8 + 11 * hash(i, 1, 48)) * burn(f - (i % 2), 15 + 11 * hash(i, 2, 48)), 4.4, t, 180 + i); }
    // fire on the rim: it catches as the wave gets there, taller ahead than behind
    for (let i = 0, n = Math.round(rx / 5); i < n; i++) { const h = (q) => hash(i, q, 43); if (h(5) < 0.28) continue; const a = (i + h(1) * 0.8) / n * TAU, q = 0.8 + 0.24 * h(6), x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q, near = Math.sin(a) > 0.1, late = Math.hypot((x - px) / rx, (y - py) / ry) * 4.5; blaze(near ? front : back, x, y, (near ? 7 + 9 * h(2) : 9 + 24 * h(2) ** 2) * (Math.cos(a) > 0 ? 1.15 : 0.8) * burn(f - late, 14 + 22 * h(3)), (near ? 3.6 : 5) * (0.7 + 0.8 * h(4)), t, 90 + i); }
    // broken rock on its own arcs, and embers
    for (let i = 0; i < 17; i++) { const h = (q) => hash(i, q, 49), ahead = i % 3 > 0, vx = (ahead ? 40 + 150 * h(1) : -30 - 70 * h(1)) * big, vy = -(90 + 150 * h(2)) * big, at = (q) => [px + vx * q, py - 12 + vy * q + 260 * q * q], life = 0.5 + 0.45 * h(3); if (t > life) continue; const [x, y] = at(t + 0.03); if (Math.hypot(x - px, y - Y) < R * 1.7) continue; const A = i % 4 || onFoe(spots, x, y) ? back : front; for (let q = 7; q > 0; q--) { const [a, b] = at(Math.max(0, t + 0.03 - q * 0.009)); A.px(a, b, hot((0.9 - q * 0.1) * (1 - t / life) + 0.1)); A.px(a + 1, b, hot((0.7 - q * 0.1) * (1 - t / life))); } rock(A, x, y, (2 + h(4) * 2.8) * (1 - 0.4 * t / life), 50 + i); }
    for (let i = 0; i < 80; i++) { const h = (q) => hash(i, q, 59), a = -Math.PI * h(1) ** 1.3, v = 60 + h(2) * 150, k = 1 - t / (0.4 + h(3) * 0.9), e = (1 - Math.exp(-1.8 * t - 0.06)) / 1.8; if (k <= 0) continue; const x = px + Math.cos(a) * v * 1.2 * e + 10 * t, y = Math.min(py + 14, py - 8 + Math.sin(a) * v * 1.4 * e + 60 * t * t), A = i % 3 || onFoe(spots, x, y) ? back : front, c = hot(k); if (Math.hypot(x - px, y - Y) < R * 1.3) continue; A.px(x, y, c); if (i % 2) A.px(x, y - 1, c); }
    return L;
  },
  at(f, spots) { const L = meteor.group(f, spots); spots.forEach((s, i) => meteor.foe(L, s, i, f - i * meteor.STEP, f / FPS)); return spare(L); }
};

/* ---------- Hujan Panah Api: one slanted volley over the whole group; it leaves scattered fires ---------- */
const FALL = [0.42, 0.907], SPEED = 21;  // where every arrow of the volley points, px a frame
// an arrow: white steel head with a dark edge, two-pixel dark shaft, pale feathers; its fire streams behind the head and off the end
function fireArrow(A, x, y, d, len, t, k) {
  const at = (q, o = 0) => [x - d[0] * q + d[1] * o, y - d[1] * q - d[0] * o], G = wide();
  for (let q = len; q >= 4; q -= 0.5) { const u = (q - 4) / (len - 4), w = (u < 0.3 ? 2.6 : 3.1 * (1.15 - u)) * (0.6 + 0.7 * noise(q / 4 - t * 12 + 40, k, 95)), c = Math.sin(q * 0.35 + k * 2 - t * 20) * 1.3 * u; for (let o = -w; o <= w; o += 0.5) A.px(...at(q, o + c), hot(0.97 - u * 0.8 - Math.abs(o) / (w + 0.5) * 0.3)); }
  G.poly([at(4, -1), at(15, -1), at(15, 1), at(4, 1)], S[0]); G.line([at(5, 0.3), at(14, 0.3)], S[2]);
  G.poly([at(17, -2.6), at(12.5, -0.6), at(12.5, 0.6), at(17, 2.6), at(15, 0)], F[6]); G.poly([at(-1.5, 0), at(4, -2.6), at(3.2, 0), at(4, 2.6)], F[6]);
  A.add(edge(G, F[0], 1));
}
// standing in the ground, still burning; q its age in frames
function stuck(A, x, y, t, k, q, end) {
  const n = 12, lean = FALL[0] + (hash(k, 2, 96) - 0.5) * 0.3, at = (p) => [x - lean * p, y - p], G = wide(); blaze(G, x - 1, y, (7 + hash(k, 3, 96) * 7) * burn(q, end * 0.8), 3, t, 110 + k);
  for (let p = 0; p < n; p += 0.5) { G.px(at(p)[0] + 1, at(p)[1], S[0]); G.px(...at(p), S[2]); } for (const p of [n - 3, n - 2, n - 1, n]) { G.px(at(p)[0] - 1, at(p)[1], F[6]); G.px(at(p)[0] + 2, at(p)[1], F[5]); }
  A.add(melt(G, clamp((q - end + 6) / 6)));
}
const spark = (A, x, y, k, z) => { for (let j = 0; j < 9; j++) { const b = -Math.PI * (0.05 + 0.9 * (j + hash(k, j, 98) * 0.6) / 9), l = (5 + hash(j, k, 97) * 8) * z; A.line([[x + Math.cos(b) * 2, y + Math.sin(b) * 2], [x + Math.cos(b) * l, y + Math.sin(b) * l * 0.9]], F[j % 2 ? 5 : 4]); } A.ell(x, y - 1, 3 * z, 2 * z, F[6]); };
export const hujan_panah_api = {
  LEAD: 21, HITS: 40, STEP: 2, EVERY: 134 / 50,
  // out of the bow, up and away: q frames after the string is let go, from the hand
  loose(q) { const L = layers(); for (let i = 0; i < 3; i++) { const a = -(74 + i * 6) * RAD, d = [Math.cos(a), Math.sin(a)], l = (q - i * 0.8 + 0.6) * 17; if (l > 0) fireArrow(L.front, d[0] * l, d[1] * l, d, 21, q / FPS, 70 + i); } return L; },
  // the three arrows that find one foe, on its three hits; q frames after the first
  foe(L, s, i, q, t) {
    for (let k = 0; k < 3; k++) { const h = (j) => hash(i * 3 + k, j, 99), late = q - k * hujan_panah_api.EVERY, x = s.x + [-0.2, 0.22, 0.02][k] * s.w + 3 * h(1), y = s.y - s.h * [0.6, 0.45, 0.75][k]; if (late < 0 && late > -10) fireArrow(L.front, x + FALL[0] * SPEED * late, y + FALL[1] * SPEED * late, FALL, 23, t, 60 + i * 3 + k); else if (late >= 0 && late < 2) spark(L.front, x, y, i * 3 + k, late < 1 ? 0.8 : 0.5); }
    // two small fires at its feet, beside the body
    [[-0.62, 12], [0.6, 9]].forEach(([o, h], j) => blaze(L.front, s.x + o * s.w, s.y + 3 - j, h * burn(q - 1 - 2 * j, 22 + 6 * j), 3.8, t, 230 + i * 2 + j));
  },
  group(f, spots) {
    const L = layers(), { back, front } = L, t = f / FPS, E = ring(spots), { cx, cy, rx, ry, big } = E;
    if (f >= 0) { scorch(L, E, spots, cx, cy, 0, 53, f, 40); if (f < 24) glow(back, cx, cy - 6, rx * 1.05, ry + 14, F[3], 50 * (1 - f / 24), t); }
    else { const u = clamp(1 + f / 21); glow(back, cx, cy, rx * (0.5 + 0.5 * u), ry * (0.5 + 0.5 * u), F[2], 50 * u, t); shockAt(L, cx, cy, rx, ry, 1, [hot(0.25 + 0.5 * u)], 0.8 - 0.4 * u, 26); }
    // scattered fires, few of them large, none against a body: each catches where an arrow came down
    const free = (x, y) => !spots.some((s) => Math.abs(x - s.x) < s.w * 0.62 + 3 && y > s.y - 15 && y < s.y + 9), M = Math.round(rx * ry / 85), fires = [];
    for (let k = 0; k < M; k++) { const h = (q) => hash(k, q, 45), a = k * 2.4 + 0.9, q = Math.sqrt((k + 0.5) / M), x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q; if (free(x, y)) fires.push([x, y, (6 + 34 * h(1) ** 2) * (0.6 + 0.4 * big), 3.2 + 7 * h(1) ** 1.4 + 1.5 * h(2), 9 * h(3), 14 + 20 * h(4), k]); }
    fires.sort((a, b) => a[1] - b[1]).forEach(([x, y, h, w, b, life, k]) => blaze(y > cy + ry * 0.45 ? front : back, x, y, h * burn(f - b, life), w, t, 150 + k));
    // the volley: every arrow has its place and its moment; the first ones land with the first hit, the last with the last
    const last = (spots.length - 1) * hujan_panah_api.STEP + 6, N = Math.round(rx * 0.46);
    for (let i = 0; i < N; i++) { const h = (q) => hash(i, q, 31), a = i * 2.4 + 0.5, q = Math.sqrt((i + 0.7) / N), x = cx + Math.cos(a) * rx * q * 0.97, y = cy + Math.sin(a) * ry * q, land = -1.5 + (last + 2) * (((i * 0.381966) % 1) * 0.5 + h(4) * 0.5), late = f - land, up = -late * SPEED;
      if (late < 0) { if (up < 250) { const X = x - FALL[0] * up, Y = y - FALL[1] * up; fireArrow(i % 4 === 1 && !onFoe(spots, X, Y) && !onFoe(spots, X - 6, Y - 12) ? front : back, X, Y, FALL, 19 + 9 * h(1), t, i); } continue; }
      if (!free(x, y) || h(5) < 0.5) { if (late < 2) spark(onFoe(spots, x, y - 3) ? back : front, x, y, i, late < 1 ? 1 : 0.6); continue; } const A = y > cy + ry * 0.45 ? front : back; stuck(A, x, y, t, i, late, 40 - land); if (late < 2) spark(A, x, y, i, late < 1 ? 1 : 0.6); }
    smoke(back, cx, cy - 8, rx * 1.6, 12, t, 0.4, 67);
    for (let i = 0; i < 60; i++) { const h = (q) => hash(i, q, 58), b = h(1) * 0.8, k = 1 - (t - b) / (0.4 + h(2) * 0.6); if (t < b || k <= 0) continue; const x = cx + (h(3) * 2 - 1) * rx + Math.sin(t * 6 + i) * 3, y = cy + (h(4) - 0.5) * ry - (t - b) * (40 + 40 * h(5)), A = i % 3 || onFoe(spots, x, y) ? back : front; A.px(x, y, hot(k)); if (i % 3 === 0) A.px(x, y - 1, hot(k - 0.3)); }
    return L;
  },
  at(f, spots) { const L = hujan_panah_api.group(f, spots); spots.forEach((s, i) => hujan_panah_api.foe(L, s, i, f - i * hujan_panah_api.STEP, f / FPS)); return spare(L); }
};
