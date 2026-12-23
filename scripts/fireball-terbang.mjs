// Three candidates for the Fireball's ball in flight, for Farhan to pick from; nothing exports them yet (fx-dasar.mjs fireball.fly is
// still the shipped one). The picked one replaces fireball.fly, the others and this file go.
//   node scripts/fireball-terbang.mjs <dir>   -> <dir>/fireball-fly-<id>.png + <dir>/pilihan.json (id -> the manifest's fly block)
// Same contract as fireball.fly: 20 fps, 12 frames out of the hand, then a loop of 12, flying toward +x, origin = the ball's centre.
// The ball is the main shape (15 px and its edge) and nothing but the glow reaches further back than 1.5 of it.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Art, FPS, PAL, HEAT, CUT, clamp, edge, field, glow, hot, noise, strip } from '../skills/pixel-sprite-lab/fx-dasar.mjs';
import { rng } from '../skills/pixel-sprite-lab/fx-forge.mjs';

const SE = createRequire(import.meta.url)('../skills/pixel-sprite-lab/engine/node-load.cjs');
const TAU = Math.PI * 2, F = PAL.fire, LOOP = 12, GROW = 12;
const SPEED = 150 / FPS;  // px a frame: what is left hanging in the air falls back this fast
// the first frames: the ball leaves the hand wide and settles, its tail comes after it
const settle = (f) => (f < 5 ? [1.22, 1.3, 1.12, 0.96, 0.98][f] : 1);
// a tongue: circles along a path from its root, wide and hot there, cold at the tip
const tongue = (at, w, T0 = 0.8, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, [x, y] = at(u); return [x, y, Math.max(0.5, w * (1 - u) ** 0.8), T0 * (1 - u * 0.75)]; });
// rag: how much the noise eats into them
function flames(T, circles, k, ph, rag = 0.3) {
  if (!circles.length) return T;
  const X = circles.map((c) => c[0]), Y = circles.map((c) => c[1]);
  return field(T, [Math.min(...X) - 6, Math.min(...Y) - 6, Math.max(...X) + 6, Math.max(...Y) + 6], HEAT, CUT, (x, y) => {
    let h = -1; for (const [cx, cy, r, t] of circles) { const d = Math.hypot(x - cx, y - cy) / r; if (d < 1) h = Math.max(h, t * (1.15 - d * 0.75)); }
    return h < 0 ? null : h - (noise(x / 3.2 + ph * 18 + 40, y / 2.4 + 40, k) - 0.4) * rag;
  });
}
// the round ball: R its radius, heat(x, y, r / R) its shell, then the small white core off the middle
function ball(B, R, ph, heat, core) {
  field(B, [-R - 3, -R - 3, R + 3, R + 3], HEAT, CUT, (x, y) => {
    const r = Math.hypot(x, y), a = Math.atan2(y, x) / TAU, rim = R + (noise(a * 9 + 9, ph * 6, 43, 9) - 0.5) * 1.8;
    return r > rim ? null : clamp(heat(x, y, r / rim), 0.03, 0.94);  // white only in the core
  });
  B.ell(1, -0.5, core + 1.3, core + 1.3, F[5]); B.ell(1.4, -0.9, core, core, F[6]);
  return B;
}
const front = (draw) => (f) => { const A = new Art(), ph = (f % LOOP) / LOOP; draw(A, f, ph); return { back: new Art(), front: A }; };
// sparks thrown off the hand at the release; they stay where they are while the ball leaves
function release(A, f, max) {
  if (f > 3) return; const r = rng(17);
  for (let i = 0; i < 12; i++) { const a = r() * TAU, d = (5 + r() * 5) * (1 + f * 0.35), x = Math.cos(a) * d - f * SPEED, y = Math.sin(a) * d; if (x > -max && r() > f * 0.18) { A.px(x, y, hot(0.95 - f * 0.2)); if (f < 2) A.px(x + 1, y, hot(0.7 - f * 0.2)); } }
}

export const OPTIONS = {
  // A, the rolling ball: uneven arms of flame wind round it, one turn in 0.6 s, and whip off its back as they come round
  A: front((A, f, ph) => {
    const R = 7.6 * settle(f), roll = ph * TAU, g = clamp((f - 1) / 5), S = new Art(), c = [];
    glow(A, 0, 0, R + 6, R + 6, F[3], 62, 0);
    for (let j = 0; j < 3; j++) {
      const a0 = roll + [0, 2.35, 4.0][j], back = clamp(0.5 - 0.62 * Math.cos(a0 - 0.5)) ** 1.5, len = 1 + (17 - j * 2.5) * back * g;
      c.push(...tongue((u) => [Math.cos(a0 - u * 0.5) * (R - 2.2) - len * u, Math.sin(a0 - u * 0.5) * (R - 2.2 + u) * (1 - 0.25 * u * back)], 3.4 - j * 0.3, 0.66));
    }
    flames(S, c, 101, ph);
    ball(S, R, ph, (x, y, q) => {
      const a = Math.atan2(y, x) - roll + q * 1.9, w = 0.5 + 0.34 * Math.cos(2 * a) + 0.24 * Math.cos(3 * a + 1.3);
      return 0.98 - q * 0.5 + (w - 0.62) * 0.8;
    }, 1.7);
    A.add(edge(S, F[0], 18));
    release(A, f, 26);
    const r = rng(9); for (let i = 0; i < 7; i++) { const u = (ph + r()) % 1, y0 = (r() - 0.5) * 13; if (f < GROW && u * LOOP > f) continue; A.px(-7 - u * 19, y0 * (1 + u * 0.4), hot(0.9 - u * 0.75)); }
  }),
  // B, the breathing ball: it swells and shrinks twice a loop, and flames lick off its back one after another, curl up and tear off
  B: front((A, f, ph) => {
    const beat = Math.sin(ph * TAU * 2), R = (7.4 + beat * 0.9) * settle(f), g = clamp((f - 1) / 6), S = new Art(), c = [], loose = [];
    glow(A, 0, 0, R + 6 + beat, R + 6 + beat, F[3], 62, 0);
    for (const [y0, off, len, w, lift, k] of [[-4.2, 0, 22, 3.6, -4.5, 1], [0.6, 0.36, 27, 4.6, -1.5, 2], [4.6, 0.7, 18, 3.4, 0.5, 3]]) {
      const u0 = (ph * 2 + off) % 1, L = len * g * (0.4 + 0.6 * Math.sin(Math.min(1, u0 * 1.5) * Math.PI / 2)), at = (u) => [-1 - L * u, y0 * (1 - u * 0.3) + lift * u * u + Math.sin(u * 4.5 - u0 * TAU + k) * 2.4 * u], p = tongue(at, w, 0.7);
      if (u0 > 0.66 && g === 1) { c.push(...p.slice(0, 6)); loose.push(...p.slice(7, 10).map(([x, y, , T], i) => [x, y - 1, (2.6 - i * 0.5) * (1.45 - u0), T + 0.2])); } else c.push(...p);
    }
    flames(S, c, 111, ph); ball(S, R, ph, (x, y, q) => 1 - q * 0.68 + (noise(x / 3 + 20, y / 2.8 + 20 + Math.sin(ph * TAU) * 2, 44) - 0.5) * 0.5 + beat * 0.08 + x * 0.018, 1.8 + beat * 0.5);
    A.add(edge(S, F[0], 18)); flames(A, loose, 112, ph);
    release(A, f, 26);
  }),
  // C, the ball and its scraps: no tail on the ball; it leaves torn scraps of fire hanging in the air, which rise, shrink and cool there
  C: front((A, f, ph) => {
    const R = 7.6 * settle(f), roll = ph * TAU, n = f % LOOP, S = new Art();
    glow(A, 0, 0, R + 6, R + 6, F[3], 62, 0);
    // one scrap a frame, big and small by turns, alive for 4 frames; age in frames
    for (let age = 4; age >= 1; age--) {
      if (age > f) continue;
      const id = (n - age + LOOP) % LOOP, r = rng(60 + id), big = id % 2 ? 0.62 : 1, u = age / 4, y = [-3.4, 2.6, 0.4, -1.6, 3.8, -4.2, 1.4, -0.6, 4.2, -2.8, 2, -3.8][id], q = (5 * big) * (1 - u * 0.55), x = -(age - 1) * (SPEED - 1.4) - 7;
      const p = Array.from({ length: 4 }, (_, i) => [x - i * q * 0.5, y - u * 3 + Math.sin(i * 1.3 + id) * 1.6 - i * u * 0.8, q * (1 - i * 0.22), 0.92 - u * 0.5 - i * 0.1]);
      if (x - q * 2.2 < -31) p.length = 2;
      flames(age === 1 ? S : A, p, 121 + id, 0, 0.75);
      const ex = x - 3 + r() * 6, ey = y + (r() < 0.5 ? -1 : 1) * (q + 1 + r() * 2) - u * 2; A.px(ex, ey, hot(0.9 - u * 0.6));
    }
    ball(S, R, ph, (x, y, q) => { const X = x * Math.cos(roll) + y * Math.sin(roll), Y = -x * Math.sin(roll) + y * Math.cos(roll); return 0.92 - q * 0.55 + (noise(X / 3 + 30, Y / 3 + 30, 45) - 0.5) * 0.95; }, 1.7);
    A.add(edge(S, F[0], 18));
    release(A, f, 26);
  })
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = path.resolve(process.argv[2]), all = {}; fs.mkdirSync(out, { recursive: true });
  for (const [id, fly] of Object.entries(OPTIONS)) {
    // the promise of all three: on no frame does any flame or spark (alpha > 200; the glow is fainter) reach over 1.5 balls behind the ball
    for (let f = 0; f < GROW + LOOP; f++) { const A = fly(f).front; let x0 = 0; A.d.forEach((v, o) => { if (o % 4 === 3 && v > 200) x0 = Math.min(x0, (o >> 2) % A.w - A.ox); }); if (-x0 - 8.5 > 1.5 * 17) throw new Error(`${id} frame ${f}: tail ${-x0 - 8.5} px`); }
    const s = strip(Array.from({ length: GROW + LOOP }, (_, f) => fly(f).front), 0, {}, `fx-basic/fireball-fly-${id}.png`);
    fs.writeFileSync(path.join(out, `fireball-fly-${id}.png`), Buffer.from(SE.Atlas.encodePNG(s.image.w, s.image.h, s.image.data, (b) => zlib.deflateSync(b, { level: 9 }))));
    all[id] = { at: 'projectile', count: GROW + LOOP, loopFrom: GROW, front: s.block };
  }
  fs.writeFileSync(path.join(out, 'pilihan.json'), JSON.stringify(all));
}
