// Pixel Sprite Lab: fx-forge.mjs (Node only)
// Our own sheet effects (engine/vfx-sheet.js entries with lib 'spritelab'): drawn here, frame by frame, and written in the
// same sheet layout as the pixelfx renders, so the RPG Kit, the exporter (--fx-sheets) and docs/godot/fx_sheet.gd read
// both alike. Everything is written for Sprite Lab; no third-party code. Techniques (general ones, credited in the README):
//  - two layers per frame: a colour layer of opaque pixels, each one step of the element's effect ramp (crisp pixel art,
//    ordered 4x4 Bayer dithering for fades), and an additive light layer for glow. Composited to straight alpha: over a
//    colour pixel the light brightens it, on its own the light becomes a translucent pixel of its colour.
//  - particles stepped at 60 Hz (4 steps per 15 fps frame), with drag, gravity and buoyancy, seeded (mulberry32), so a
//    render is the same bytes every time.
//  - each effect is timed in beats (wind-up, strike, hold, recovery) that line up with its skill preset's hit.
// forgeSheet(id) -> { png, json, frames }; scripts/render-fx-sheets.mjs writes them to fx-sheets/, npm test renders them again
// and compares the bytes.
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { sha1 } from './fx-sheets.mjs';

const SE = createRequire(import.meta.url)('./engine/node-load.cjs');
const FPS = SE.VfxSheet.FPS, SUB = 4, DT = 1 / (FPS * SUB), STEP = Math.round(1000 / FPS);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const TAU = Math.PI * 2;

// mulberry32: a small public-domain seeded generator -> () => [0, 1)
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
// 0 before a, 1 after b, smooth in between
const smooth = (a, b, t) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// a fixed pseudo-random value per pixel and key, 0..1 (ragged edges)
const hash = (x, y, k) => { const v = Math.sin(Math.floor(x) * 12.9898 + Math.floor(y) * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };

/* One frame: ci = ramp step per pixel (-1 = empty), L = additive light (RGB, 0..1+). fade scales every alpha (the driver
   fades the last frames). Drawing outside the canvas sets clip (the forge refuses a clipped effect). */
class Frame {
  constructor(w, h, ramp, fade) { this.w = w; this.h = h; this.ci = new Int8Array(w * h).fill(-1); this.L = new Float32Array(w * h * 3); this.hc = new Float32Array(w * h * 3); this.ha = new Float32Array(w * h); this.ramp = ramp; this.fade = fade; this.clip = false; }
  // haze: a translucent layer under the colour pixels (smoke): ramp step i at alpha a laid over what is there (colours blend)
  haze(cx, cy, r, i, a) {
    a *= this.fade; if (a <= 0) return;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (d >= 1) continue;
      if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) { this.clip = this.clip || [x, y]; continue; }
      const p = y * this.w + x, k = a * Math.min(1, (1 - d) * 2.2), c = this.ramp[i];
      this.ha[p] = k + this.ha[p] * (1 - k);
      for (let q = 0; q < 3; q++) this.hc[p * 3 + q] = (c[q] / 255) * k + this.hc[p * 3 + q] * (1 - k);
    }
  }
  px(x, y, i, a = 1) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) { this.clip = this.clip || [x, y]; return; }
    a *= this.fade;
    if (a <= 0 || (a < 1 && a * 16 <= BAYER[(y & 3) * 4 + (x & 3)])) return;
    this.ci[y * this.w + x] = i;
  }
  // per-pixel painter over a box: fn(x + .5, y + .5) -> ramp step, [step, alpha] or null
  fill(x0, y0, x1, y1, fn) {
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      const v = fn(x + 0.5, y + 0.5);
      if (v === null || v === undefined) continue;
      if (Array.isArray(v)) this.px(x, y, v[0], v[1]); else this.px(x, y, v);
    }
  }
  ell(cx, cy, rx, ry, i, a = 1) {
    if (rx < 0.75 && ry < 0.75) { this.px(cx, cy, i, a); return; }
    this.fill(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 ? [i, a] : null));
  }
  disc(cx, cy, r, i, a = 1) { this.ell(cx, cy, r, r, i, a); }
  line(x0, y0, x1, y1, i, a = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let k = 0; k <= n; k++) this.px(lerp(x0, x1, k / n), lerp(y0, y1, k / n), i, a);
  }
  // additive light: rgb (0..1 each) * amp, falling off as (1 - d/r)^2; ry squashes it into an ellipse
  glow(cx, cy, r, rgb, amp, ry = r) {
    amp *= this.fade; if (amp <= 0 || r <= 0) return;
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(this.h - 1, Math.ceil(cy + ry)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(this.w - 1, Math.ceil(cx + r)); x++) {
      const d = Math.hypot((x + 0.5 - cx) / r, (y + 0.5 - cy) / ry); if (d >= 1) continue;
      if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) { this.clip = this.clip || [x, y]; continue; }
      const k = amp * (1 - d) * (1 - d), o = (y * this.w + x) * 3;
      this.L[o] += rgb[0] * k; this.L[o + 1] += rgb[1] * k; this.L[o + 2] += rgb[2] * k;
    }
  }
  // -> straight-alpha RGBA. onSolid: how much light brightens a colour pixel. Translucent pixels in steps of q (8 unless the
  // effect asks for coarser steps: fewer distinct colours, a smaller PNG), alpha < 12 dropped.
  composite(onSolid, q = 8) {
    const out = new Uint8Array(this.w * this.h * 4), R = this.ramp;
    for (let p = 0; p < this.w * this.h; p++) {
      const o = p * 4, l = p * 3, i = this.ci[p];
      if (i >= 0) {
        for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(R[i][c] + this.L[l + c] * 255 * onSolid));
        out[o + 3] = 255;
        continue;
      }
      // light and haze: premultiplied colour = haze colour * its alpha + light; alpha = haze alpha + the light's strength
      const ha = this.ha[p];
      const P = [0, 1, 2].map((c) => this.hc[l + c] + this.L[l + c]), m = Math.max(P[0], P[1], P[2]);
      const A = Math.min(1, ha + Math.max(this.L[l], this.L[l + 1], this.L[l + 2]) * (1 - ha));
      if (m <= 0 || A * 255 < 12) continue;
      for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(Math.min(1, P[c] / A) * 255 / q) * q);
      out[o + 3] = Math.min(256 - q, Math.round(A * 255 / q) * q);
    }
    return out;
  }
}

/* ---------- the effects. Each: canvas w x h, pivot (ground or contact point), n frames, seed, onSolid, make(rand, ramp)
   -> { step(dt, t), draw(F, t, i) }. Ramp steps: 0..4 the element ramp dark -> light, 5 its core colour, 6 white. ---------- */

// Fireball, landing. The ball arrives with its tail, bursts in a white-hot flash, and a dome of hot cells boils up and
// cools through the ramp into a column of smoke that spreads into a cap. Tongues of flame lick up from the ground and
// leave small fires behind; sharp sparks shoot out on short tails; a ring of dust and stone chips rolls out over the
// ground; embers fall and cool where they land; cracks glow and go dark.
function fireballBlast(rand, ramp) {
  const S = 2, W = 252, H = 226, G = 170, CX = 126, TI = 1 / FPS, CAP = 60;
  // saturated heat ramp: white, the yellow core, orange, red, dark red, darkest (step 4, the pastel, is left out)
  const heat = (T) => (T > 0.86 ? 6 : T > 0.66 ? 5 : T > 0.44 ? 3 : T > 0.28 ? 2 : T > 0.13 ? 1 : 0);
  const C = (i) => ramp[i].map((v) => v / 255), yellow = C(5), orange = C(3);
  const cells = [], sparks = [], embers = [], chips = [], dust = [], smoke = [], cracks = [], tongues = [], fires = [];
  const out = (o, dt) => { const s = o.x < CX ? -1 : 1; if (o.y < CAP + 22) { o.vy *= Math.exp(-5 * dt); o.vx += s * 34 * S * dt; } };
  for (let k = 0; k < 84; k++) {
    const a = -Math.PI * (0.06 + 0.88 * rand()), sp = (36 + rand() * 90) * S;
    cells.push({ x: CX + (rand() - 0.5) * 10 * S, y: G - (3 + rand() * 5) * S, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 1.1, r0: (2.6 + rand() * 3.4) * S, life: 0.34 + rand() * 0.44, smoke: 0.4 + rand() * 0.35, age: -TI - rand() * 0.06 });
  }
  for (let k = 0; k < 60; k++) {
    const up = rand() < 0.75, a = up ? -Math.PI * (0.04 + 0.92 * rand()) : (rand() < 0.5 ? -0.12 : Math.PI + 0.12) + (rand() - 0.5) * 0.2;
    const s = (110 + rand() * 130) * S, late = k >= 46;
    sparks.push({ x: CX + (rand() - 0.5) * 8 * S, y: G - (4 + rand() * 6) * S, vx: Math.cos(a) * s * (late ? 0.3 : 0.8), vy: Math.sin(a) * s * (late ? 0.35 : 1), life: (late ? 0.35 : 0.18) + rand() * 0.3, age: late ? -0.2 - rand() * 0.35 : -TI - rand() * 0.05, px: 0, py: 0 });
  }
  for (let k = 0; k < 30; k++) {
    const a = -Math.PI * (0.12 + 0.76 * rand()), s = (80 + rand() * 80) * S;
    embers.push({ x: CX + (rand() - 0.5) * 10 * S, y: G - 6 * S, vx: Math.cos(a) * s * 0.42, vy: Math.sin(a) * s, age: -TI - rand() * 0.1, cool: 0.4 + rand() * 0.45, z: (rand() - 0.5) * 10 * S, down: -1 });
  }
  // the ring on the ground: dust puffs and stone chips thrown out along an ellipse (depth = sin of the angle)
  for (let k = 0; k < 34; k++) {
    const th = (k + rand() * 0.7) * TAU / 34;
    dust.push({ th, d: 5 * S, v: (95 + rand() * 30) * S, r: (2.8 + rand() * 1.6) * S, age: -TI - 0.02 - rand() * 0.05, life: 0.7 + rand() * 0.3, rise: rand() * 5 * S });
  }
  for (let k = 0; k < 40; k++) {
    const th = rand() * TAU;
    chips.push({ th, d: 4 * S, v: (55 + rand() * 50) * S, z: 0, vz: (40 + rand() * 70) * S, age: -TI - rand() * 0.04, hot: rand() < 0.5, cool: 0.35 + rand() * 0.4 });
  }
  for (let k = 0; k < 18; k++) smoke.push({ x: CX + (rand() - 0.5) * 12 * S, y: G - (8 + rand() * 8) * S, vx: (rand() - 0.5) * 16 * S, vy: -(62 + rand() * 30) * S, r: (3.4 + rand() * 2) * S, t0: TI + 0.08 + k * 0.024 + rand() * 0.03, life: 0.7 + rand() * 0.2 });
  for (let k = 0; k < 7; k++) smoke.push({ x: CX + (rand() - 0.5) * 8 * S, y: G - 6 * S, vx: (rand() - 0.5) * 8 * S, vy: -(30 + rand() * 14) * S, r: (3 + rand() * 1.5) * S, t0: 0.34 + k * 0.05 + rand() * 0.03, life: 0.55 + rand() * 0.15 });
  for (let k = 0; k < 8; k++) {
    const a = (k + rand() * 0.6) * TAU / 8, len = (16 + rand() * 14) * S, pts = [[0, 0]];
    for (let j = 1; j <= 5; j++) { const r = len * j / 5, b = a + (rand() - 0.5) * 0.5; pts.push([Math.cos(b) * r, Math.sin(b) * r * 0.3]); }
    cracks.push({ pts });
  }
  [-33, -24, -11, -4, 7, 13, 26, 35].forEach((dx) => tongues.push({ x: CX + (dx + (rand() - 0.5) * 3) * S, h: (44 - Math.abs(dx) * 0.7) * (0.55 + rand() * 0.6) * S, w: (3.4 + rand() * 1.4) * S, ph: rand() * TAU, t0: TI + Math.abs(dx) * 0.002 + rand() * 0.04 }));
  for (let k = 0; k < 7; k++) { const th = (k + 0.3 + rand() * 0.4) * TAU / 7, d = (14 + rand() * 18) * S; fires.push({ x: CX + Math.cos(th) * d, y: G + Math.sin(th) * d * 0.3, h: (4 + rand() * 4) * S, ph: rand() * TAU, t0: 0.3 + rand() * 0.15 }); }
  const puff = (F, x, y, r, a, lit) => { F.haze(x, y, r, 0, a); if (lit > 0) F.haze(x - r * 0.2, y - r * 0.3, r * 0.62, 6, a * lit); };
  const flame = (F, x, h, w, ph, t, life, base = G) => F.fill(x - w - 8, base - h - 1, x + w + 8, base, (px, py) => {
    const u = (base - py) / h; if (u < 0 || u > 1) return null;
    const sway = Math.sin(u * 3.2 + t * 15 + ph) * u * 3 * S, hw = w * Math.pow(1 - u, 0.7) * (1 + 0.25 * Math.sin(u * 9 + t * 22 + ph));
    const dx = Math.abs(px - x - sway); if (dx > hw) return null;
    return [heat((1 - u) * (0.78 + 0.2 * life) + (dx < hw * 0.4 ? 0.14 : 0) - 0.04), clamp((1 - u) * 4 * life)];
  });
  return {
    W, H, pivot: [CX, G],
    step(dt) {
      for (const c of cells) { c.age += dt; if (c.age < 0) continue; c.x += c.vx * dt; c.y += c.vy * dt; const d = Math.exp((c.age < 0.15 ? -4.6 : -1.7) * dt); c.vx *= d; c.vy *= d; if (c.age > 0.1) c.vy -= (c.age > c.life ? 50 : 100) * S * dt; out(c, dt); }
      for (const p of sparks) { p.age += dt; if (p.age < 0) continue; p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-3.5 * dt); p.vy = p.vy * Math.exp(-3.5 * dt) + 200 * S * dt; }
      for (const e of embers) { e.age += dt; if (e.age < 0 || e.down >= 0) continue; e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 300 * S * dt; e.vx *= Math.exp(-0.9 * dt); if (e.y >= G + e.z && e.vy > 0) { e.y = G + e.z; e.down = e.age; } }
      for (const d of dust) { d.age += dt; if (d.age < 0) continue; d.d += d.v * dt; d.v *= Math.exp(-2.7 * dt); }
      for (const c of chips) { c.age += dt; if (c.age < 0) continue; c.d += c.v * dt; c.v *= Math.exp(-1.2 * dt); c.z += c.vz * dt; c.vz -= 420 * S * dt; if (c.z < 0) { c.z = 0; c.vz = -c.vz * 0.35; c.v *= 0.55; } }
      for (const s of smoke) { if (s.t0 > 0) { s.t0 -= dt; continue; } s.age = (s.age || 0) + dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= Math.exp(-1.4 * dt); s.vy *= Math.exp(-1.5 * dt); out(s, dt); }
    },
    draw(F, t) {
      const tt = t - TI;
      if (tt < 0) {
        // the ball arriving from the caster's side, its tail behind it, and its light on the ground
        const bx = CX - 6 * S, by = G - 12 * S;
        for (let k = 6; k >= 1; k--) F.disc(bx - k * 3.2 * S, by - k * 1.4 * S, (6.5 - k * 0.8) * S, k > 4 ? 2 : k > 2 ? 3 : 5);
        F.disc(bx, by, 7.5 * S, 3); F.disc(bx + 0.6 * S, by + 0.3 * S, 5.6 * S, 5); F.disc(bx + 1.4 * S, by + 0.6 * S, 3.2 * S, 6);
        F.glow(bx, by, 22 * S, yellow, 0.9); F.glow(bx, G, 26 * S, orange, 0.5, 5 * S);
        return;
      }
      // scorch and cracks on the ground
      F.ell(CX, G + 0.5, 26 * S, 5 * S, 0, smooth(0.02, 0.1, tt) * 0.95 * (1 - smooth(0.6, 1.05, tt)));
      for (const c of cracks) {
        const T = 1 - smooth(0.05, 0.95, tt), seg = smooth(0, 0.12, tt) * (c.pts.length - 1);
        if (T <= 0.03) continue;
        for (let j = 0; j < Math.floor(seg); j++) {
          const p = c.pts[j], q = c.pts[j + 1];
          F.line(CX + p[0], G + p[1], CX + q[0], G + q[1], heat(T * (1 - j * 0.07)), clamp(T * 3));
          if (j % 2 === 0) F.glow(CX + q[0], G + q[1], 5 * S, orange, T * 0.25, 3 * S);
        }
      }
      // the ring, back half (behind the fire): dust, then chips
      const ring = (front) => {
        for (const d of dust) {
          if (d.age < 0 || (Math.sin(d.th) > 0) !== front) continue;
          const u = d.age / d.life; if (u >= 1) continue;
          const x = CX + Math.cos(d.th) * d.d, y = G + Math.sin(d.th) * d.d * 0.3 - d.r * 0.5 - d.rise * u, r = d.r * (1 + u * 1.3);
          puff(F, x, y, r, 0.9 * Math.min(1, u * 8) * (1 - u) ** 1.2, 0.4);
          if (u < 0.35) F.haze(x, y + r * 0.3, r * 0.6, 2, 0.5 * (1 - u / 0.35));
        }
        for (const c of chips) {
          if (c.age < 0 || (Math.sin(c.th) > 0) !== front) continue;
          const x = CX + Math.cos(c.th) * c.d, y = G + Math.sin(c.th) * c.d * 0.3 - c.z;
          if (c.hot) { const T = 1 - c.age / c.cool; if (T <= 0) continue; F.px(x, y, heat(T * 0.75 + 0.2)); F.px(x - Math.sign(Math.cos(c.th)), y, heat(T * 0.5 + 0.1), 0.7); if (T > 0.5) F.glow(x, y, 2.5 * S, orange, 0.3 * T); }
          else { F.px(x, y, 0, 1 - smooth(0.7, 1.1, tt)); F.px(x, y - 1, 1, 1 - smooth(0.6, 1, tt)); }
        }
      };
      ring(false);
      // smoke behind the fire: a column that spreads into a cap, lit warm from below while the fire burns
      for (const s of smoke) {
        if (s.t0 > 0) continue;
        const u = s.age / s.life; if (u >= 1) continue;
        puff(F, s.x, s.y, s.r * (1 + u * 1.2), 0.88 * Math.min(1, u * 6) * (1 - u) ** 0.9, 0.24);
        if (u < 0.3) F.haze(s.x, s.y + s.r * 0.4, s.r * 0.7, 2, 0.4 * (1 - u / 0.3));
      }
      // tongues of flame, then the small fires they leave on the ground
      for (const g of tongues) {
        const life = smooth(g.t0, g.t0 + 0.1, t) * (1 - smooth(0.34, 0.66, t)), h = g.h * life;
        if (h < 2) continue;
        flame(F, g.x, h, g.w, g.ph, t, life);
        F.glow(g.x, G - h * 0.4, h * 0.55, yellow, 0.16 * life);
      }
      for (const f of fires) {
        const life = smooth(f.t0, f.t0 + 0.12, t) * (1 - smooth(0.95, 1.25, t)), h = f.h * life * (0.8 + 0.2 * Math.sin(t * 31 + f.ph));
        if (h < 2) continue;
        flame(F, f.x, h, 1.6 * S, f.ph, t, life, f.y);
        F.glow(f.x, f.y - h * 0.4, 4 * S, orange, 0.3 * life);
      }
      // the dome: cooler cells first, hot ones on top; a burnt-out cell becomes smoke that keeps rising
      const live = cells.filter((c) => c.age >= 0 && c.age < c.life + c.smoke).map((c) => ({ c, T: 1 - c.age / c.life })).sort((a, b) => a.T - b.T);
      for (const { c, T } of live) {
        if (T <= 0) { const u = -T * c.life / c.smoke; puff(F, c.x, c.y, c.r0 * (1.15 + u), 0.82 * (1 - u), 0.22); continue; }
        const r = c.r0 * (0.6 + 0.6 * Math.min(1, c.age / 0.08)) * (T < 0.3 ? 0.75 + T : 1);
        F.fill(c.x - r, c.y - r, c.x + r, c.y + r, (x, y) => {
          const d = Math.hypot(x - c.x, y - c.y) / r + (hash(x, y, c.r0) - 0.5) * 0.16; if (d > 1) return null;
          if (d > 0.74 && x - c.x + (y - c.y) * 1.4 > r * 0.3) return heat(T - 0.4);
          return heat(T - 0.1 + (1 - d) * 0.32 + (BAYER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] / 16 - 0.5) * 0.14);
        });
        if (T > 0.5) F.glow(c.x, c.y, r * 2, yellow, 0.12 * T);
      }
      // sparks: a white or yellow head on a short tail, cooling down the ramp
      for (const p of sparks) {
        if (p.age < 0) continue;
        const T = 1 - p.age / p.life; if (T <= 0) continue;
        const hd = heat(0.3 + T * 0.75);
        F.line(p.x - (p.x - p.px) * 2.2, p.y - (p.y - p.py) * 2.2, p.x, p.y, hd === 6 ? 5 : hd === 5 ? 3 : 2, clamp(T * 2.5));
        F.px(p.x, p.y, hd);
        if (T > 0.4) F.glow(p.x, p.y, 2.5, yellow, 0.3 * T);
      }
      // embers: fall, lie on the ground and cool
      for (const e of embers) {
        if (e.age < 0) continue;
        if (e.down < 0) { F.px(e.x, e.y, heat(1.05 - e.age * 0.6)); F.glow(e.x, e.y, 2.6, yellow, 0.3); }
        else { const T = 1 - (e.age - e.down) / e.cool; if (T <= 0) continue; F.px(e.x, e.y, heat(T * 0.8 + 0.1), clamp(T * 3)); if (T > 0.4) F.glow(e.x, e.y, 3 * S, orange, 0.22 * T, 2 * S); }
      }
      ring(true);
      // the strike: a white-hot flash with a yellow rim, then a big warm light that fades
      if (tt < 0.05) { F.ell(CX, G - 9 * S, 17 * S, 12 * S, 5); F.ell(CX - S, G - 10 * S, 12 * S, 8.5 * S, 6); }
      F.glow(CX, G - 12 * S, 40 * S, yellow, 1 * (1 - smooth(0, 0.12, tt)), 28 * S);
      F.glow(CX, G - 18 * S, 44 * S, yellow, 0.3 * (1 - smooth(0.04, 0.45, tt)), 32 * S);
      F.glow(CX, G, 56 * S, orange, 0.4 * (1 - smooth(0.05, 0.45, tt)), 10 * S);
    }
  };
}

// Keris, from the warrior. The wavy blade (seven luk, pamor flecks) sweeps a crescent whose wavy ribbon is printed with
// parang; the cloth then frays into kawung flowers that drift away. Pivot = the contact point.
function kerisBatik(rand) {
  const W = 132, H = 128, P = [70, 62], R = 38, C = [P[0] - R, P[1] + 2], A0 = -1.38, A1 = 1.3;
  const lead = (t) => A0 + (A1 - A0) * (1 - Math.pow(1 - clamp(t / 0.2), 3));
  const tail = (t) => A0 + (lead(t) - A0) * smooth(0.06, 0.5, t);
  const cream = [0.97, 0.91, 0.78], white = [1, 1, 1], flowers = [], flecks = [];
  for (let k = 0; k < 7; k++) {
    const a = lerp(-1.05, 1.05, (k + 0.3 + rand() * 0.4) / 7), r = R + (rand() - 0.5) * 8;
    flowers.push({ x: C[0] + Math.cos(a) * r, y: C[1] + Math.sin(a) * r, vx: Math.cos(a) * (14 + rand() * 12), vy: Math.sin(a) * (14 + rand() * 12) - 6, rot: rand() * 0.8, spin: (rand() - 0.5) * 5, t0: 0.22 + k * 0.025, life: 0.42 + rand() * 0.12 });
  }
  for (let k = 0; k < 12; k++) { const a = (rand() - 0.5) * 2.6; flecks.push({ x: P[0], y: P[1], vx: Math.cos(a) * (60 + rand() * 70), vy: Math.sin(a) * (60 + rand() * 70), t0: 0.06 + rand() * 0.03, life: 0.16 + rand() * 0.12 }); }
  // parang: diagonal bands, all slanting one way, each a dark soga divider strip with cream mlinjon dots and a row of
  // slanted blades (the parang's knife shapes) leaning off it, dark on cream. Sized for 1:1: a band is 6.4 px, a blade 5 px;
  // drawn at 3x3 samples per pixel and the step most samples land on is kept
  function parang0(x, y) {
    const u = (x - y) / Math.SQRT2, v = (x + y) / Math.SQRT2, P = 6.4, L = 5;
    const band = Math.floor(u / P), uc = u - band * P, vv = v + band * L * 0.5, ph = ((vv % L) + L) % L;
    if (uc < 1.5) return (((Math.floor(vv / 2.5) % 2) + 2) % 2) && uc > 0.35 && uc < 1.15 ? 4 : 0;
    const tooth = 3.4 * Math.sqrt(1 - ph / L);  // a curved blade: round back, sharp tip
    return uc - 1.5 < tooth - 0.9 ? 1 : uc - 1.5 < tooth ? 0 : 5;
  }
  function parang(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    const n = [0, 0, 0, 0, 0, 0, 0]; let best = 5;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const k = parang0(x + (i + 0.5) / 3, y + (j + 0.5) / 3); if (++n[k] > n[best]) best = k; }
    return best;
  }
  return {
    W, H, pivot: P,
    step(dt) {
      for (const f of flowers) { if (f.t0 > 0) { f.t0 -= dt; continue; } f.age = (f.age || 0) + dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.exp(-2.5 * dt); f.vy = f.vy * Math.exp(-2.5 * dt) + 20 * dt; f.rot += f.spin * dt; }
      for (const f of flecks) { if (f.t0 > 0) { f.t0 -= dt; continue; } f.age = (f.age || 0) + dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.exp(-6 * dt); f.vy = f.vy * Math.exp(-6 * dt) + 90 * dt; }
    },
    draw(F, t) {
      const a1 = lead(t), a0 = tail(t), span = a1 - a0, fadeT = smooth(0.24, 0.5, t);
      const thick = 21 * smooth(0, 0.1, t) * (1 - 0.55 * smooth(0.2, 0.5, t));
      // the ribbon, in polar coordinates around C; its edges wave like the luk of the blade
      if (span > 0.05 && fadeT < 1) F.fill(C[0], C[1] - R - 16, C[0] + R + 16, C[1] + R + 16, (x, y) => {
        const dx = x - C[0], dy = y - C[1], a = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
        if (a < a0 || a > a1) return null;
        const v = (a - a0) / span, w = thick * Math.pow(Math.sin(Math.PI * clamp(v * 0.92 + 0.04)), 0.6) * (0.55 + 0.45 * v);
        const wave = 2 * Math.sin(a * 9 - t * 8), rin = R - w / 2 + wave, rout = R + w / 2 + wave * 0.6;
        if (r < rin || r > rout || w < 1.2) return null;
        // fraying: the tail end goes first, in a dithered cut
        const keep = 1 - clamp(fadeT * 1.7 - v * 0.7);
        if (keep < 1 && keep * 16 <= BAYER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)]) return null;
        if (r > rout - 1.3) return t < 0.22 ? 6 : 4;  // pamor edge
        if (r < rin + 1.3) return 0;
        return parang(x, y);
      });
      if (t < 0.3) for (let a = a0; a <= a1; a += 0.12) F.glow(C[0] + Math.cos(a) * (R + 6), C[1] + Math.sin(a) * (R + 6), 6, cream, 0.12 * (1 - t / 0.3));
      // the keris itself on the leading edge: wavy blade, ganja at the base, a dark hilt
      if (t <= 0.24) {
        const a = a1, ex = Math.cos(a), ey = Math.sin(a), nx = -ey, ny = ex, L = 33, b0 = R - 22;
        F.fill(C[0] - 6, C[1] - R - 16, C[0] + R + 16, C[1] + R + 16, (x, y) => {
          const dx = x - C[0], dy = y - C[1], s = (dx * ex + dy * ey - b0) / L, n = dx * nx + dy * ny;
          if (s < -0.24 || s > 1) return null;
          if (s < 0) { const q = Math.abs(n + 2 * Math.sin(s * 9)); return q < 1.9 ? (q < 0.9 ? 2 : 1) : null; }  // hulu (hilt), bent like a bird's head
          const mid = 1.8 * Math.sin(s * Math.PI * 7) * (1 - s * 0.5), hw = (s < 0.1 ? 4.2 : 3 * Math.pow(1 - s, 0.7)) + 0.3;
          const off = s < 0.1 ? n - 0.8 : n - mid;
          if (Math.abs(off) > hw) return null;
          if (s < 0.1) return Math.abs(off) > hw - 1 ? 0 : 3;  // ganja
          if (off > hw - 1.1) return 6;  // the bright cutting edge on the swing side
          if (off < -hw + 1) return 0;
          return (Math.floor(s * 22 + off * 1.5) % 3 + 3) % 3 === 0 ? 4 : 2;  // pamor: light nickel lines in the iron
        });
        F.glow(C[0] + ex * (b0 + L), C[1] + ey * (b0 + L), 7, white, 0.5);
      }
      // the strike at the contact point
      if (t > 0.04 && t < 0.2) { const k = 1 - smooth(0.04, 0.2, t); F.glow(P[0], P[1], 16, white, 0.9 * k); F.glow(P[0], P[1], 26, cream, 0.35 * k, 16); }
      for (const f of flecks) { if (f.t0 > 0 || f.age > f.life) continue; const u = f.age / f.life; F.px(f.x, f.y, u < 0.4 ? 6 : 5); if (u < 0.6) F.glow(f.x, f.y, 2.5, cream, 0.4); }
      // kawung: four petals around a dot, turning as they drift and fade
      for (const f of flowers) {
        if (f.t0 > 0) continue;
        const u = f.age / f.life; if (u >= 1) continue;
        const a = clamp((1 - u) * 2.2), s = 1 - u * 0.35;
        for (let k = 0; k < 4; k++) {
          const b = f.rot + k * Math.PI / 2 + Math.PI / 4, ox = Math.cos(b) * 2.9 * s, oy = Math.sin(b) * 2.9 * s;
          F.fill(f.x + ox - 4, f.y + oy - 4, f.x + ox + 4, f.y + oy + 4, (x, y) => {
            const lx = (x - f.x - ox) * Math.cos(b) + (y - f.y - oy) * Math.sin(b), ly = -(x - f.x - ox) * Math.sin(b) + (y - f.y - oy) * Math.cos(b);
            const e = (lx / (2.7 * s)) ** 2 + (ly / (1.6 * s)) ** 2;
            return e <= 1 ? [e < 0.35 ? 5 : 3, a] : null;
          });
        }
        F.px(f.x, f.y, 1, a);
      }
    }
  };
}

// Wayang: the blencong lamp flares, the shadow of a gunungan (kayon) rises from a pool of shadow on the ground, sways, is
// twirled edge-on (the strike) and falls apart into shadow leaves and lamp sparks. Its carving lets the lamp light through:
// the tree of life, its branches, a ring of tatah holes and the gate at its foot. Pivot = the target's feet.
function wayangGunungan(rand, ramp) {
  const W = 104, H = 132, G = 120, CX = 52, HG = 74, HW = 24, LAMP = [CX, G - 98];
  const amber = ramp[5].map((v) => v / 255), white = [1, 1, 1], leaves = [], sparks = [];
  const rise = (t) => smooth(0.05, 0.34, t), sway = (t) => 0.16 * Math.sin((t - 0.3) * 13) * smooth(0.3, 0.38, t) * (1 - smooth(0.5, 0.56, t));
  const turn = (t) => Math.cos(Math.PI * smooth(0.48, 0.66, t)), broken = (t) => smooth(0.62, 0.86, t);
  for (let k = 0; k < 46; k++) leaves.push({ u: (rand() - 0.5) * 1.5, v: 0.08 + rand() * 0.85, vx: (rand() - 0.5) * 70, vy: -10 - rand() * 30, spin: rand() * TAU, lit: rand() < 0.3, life: 0.35 + rand() * 0.3, age: 0 });
  for (let k = 0; k < 18; k++) { const a = -Math.PI * rand(); sparks.push({ x: CX, y: G - 30, vx: Math.cos(a) * (50 + rand() * 60), vy: Math.sin(a) * (40 + rand() * 50), life: 0.25 + rand() * 0.25, age: 0 }); }
  // half-width of the silhouette at height v (0 = foot, 1 = tip), in units of HW: a flat foot, a rounded body widest at a
  // third of its height, a pointed top; small flame scallops along the outline
  function half(v) {
    if (v < 0 || v > 1) return 0;
    const body = v < 0.3 ? 0.86 + 0.14 * Math.sin((v / 0.3) * Math.PI / 2) : Math.pow(Math.cos(((v - 0.3) / 0.7) * Math.PI / 2), 0.85);
    return body + (v > 0.05 ? 0.04 * Math.sin(v * 70) : 0);
  }
  // the carving at (x, y) in puppet pixels (x from the centre line, y up from the foot): a ramp step (5/6 = lamp light through a hole)
  function carve(x, y, w) {
    const ax = Math.abs(x), v = y / HG, gw = HW * 0.34, gh = HG * 0.15;
    if (ax > w - 1.3) return 2;  // rim
    if (v < 0.03) return 1;  // foot
    // the gate (kori): a roof, a frame, two doors; a guardian's eye on each side
    if (ax < gw + 1.5 && y < gh + 0.6 * (gw + 1.5 - ax) + 1.2) {
      if (y > gh - 0.5 && y < gh + 0.6 * (gw + 1.5 - ax) + 0.2 && y > gh + 0.6 * (gw + 1.5 - ax) - 1.2) return 5;  // roof line
      if (ax < gw && y < gh) return Math.abs(ax - gw + 0.6) < 0.8 || ax < 0.6 || y > gh - 1.2 ? 5 : 0;
      return 0;
    }
    if (Math.abs(ax - gw - 5) < 1 && Math.abs(y - gh * 0.55) < 1) return 6;
    if (ax > w - 3.6 && ax < w - 2.4) return Math.floor(y) % 3 === 0 ? 5 : 0;  // tatah holes along the rim
    if (ax < 1 && v < 0.84) return 5;  // the tree's trunk
    for (let k = 0; k < 3; k++) {  // three pairs of branches sweeping up and out, each ending in a curl
      const y0 = HG * (0.27 + k * 0.17), len = w0(y0 / HG) * HW * (0.74 - k * 0.1), by = y0 + ax * 0.55 + (ax * ax) / (len * 1.4);
      const ex = len, ey = y0 + len * 0.55 + len / 1.4, d = Math.hypot(ax - ex, y - ey - 1.6);
      if (ax < ex && Math.abs(y - by) < 0.8) return 5;
      if (Math.abs(d - 1.7) < 0.7) return 5;
    }
    // lace: a fine grid of small holes, the punched leather of the puppet
    if ((Math.floor(x + 99) + Math.floor(y)) % 4 === 0 && (Math.floor(x + 99) - Math.floor(y) + 400) % 4 === 0) return 3;
    return 0;
  }
  function w0(v) { return half(v); }
  return {
    W, H, pivot: [CX, G],
    step(dt, t) {
      if (t > 0.62) for (const l of leaves) { l.age += dt; l.vx *= Math.exp(-1.6 * dt); l.vy += 55 * dt; l.spin += dt * 6; }
      if (t > 0.6) for (const s of sparks) { s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= Math.exp(-3 * dt); s.vy = s.vy * Math.exp(-3 * dt) + 60 * dt; }
    },
    draw(F, t) {
      const on = smooth(-0.1, 0.14, t) * (1 - smooth(0.82, 1.08, t));
      // the screen lit by the lamp behind, the lamp's flame, the shadow pool on the ground
      F.glow(CX, G - 50, 44, amber, 0.22 * on, 58);
      F.glow(LAMP[0], LAMP[1], 9, white, 0.8 * on * (0.85 + 0.15 * Math.sin(t * 40)));
      F.glow(LAMP[0], LAMP[1], 20, amber, 0.55 * on);
      F.ell(CX, G - 0.5, 26 * smooth(0, 0.2, t), 4.5, 0, 0.9 * (1 - smooth(0.75, 1.05, t)));
      F.ell(CX, G - 0.5, 14 * smooth(0, 0.2, t), 2.5, 1, 0.9 * (1 - smooth(0.7, 0.95, t)));
      const e = rise(t), rot = sway(t), sx = turn(t), br = broken(t), foot = G - 7 + (1 - e) * (HG + 7);
      if (e > 0 && br < 1) {
        const cs = Math.cos(rot), sn = Math.sin(rot), wx = Math.max(Math.abs(sx), 0.08);
        F.fill(CX - HW - 6, foot - HG - 6, CX + HW + 6, G - 1, (x, y) => {
          // into the puppet's frame: rotate about its foot, undo the twirl's squash
          const dx = x - CX, dy = foot - y, lx = (dx * cs + dy * sn) / wx, ly = -dx * sn + dy * cs;
          if (ly < 0 || ly > HG) return null;
          const w = half(ly / HG) * HW; if (Math.abs(lx) > w) return null;
          if (br > 0) { const n = ((Math.floor(x) * 7 + Math.floor(y) * 13) % 17) / 17; if (n < br * 1.25 - (1 - ly / HG) * 0.25) return null; }
          const c = carve(lx, ly, w);
          return wx < 0.35 && c >= 4 ? 2 : c;  // edge-on: the light no longer shows through
        });
        // the gapit, the rod the dalang holds it by, down to the ground
        if (foot < G - 1 && br < 0.5) { const bx = CX - Math.sin(rot) * (G - foot); F.line(CX, foot, bx, G - 1, 1); F.line(CX + 1, foot, bx + 1, G - 1, 0); }
        // the carving glows: soft lamp light through the holes, strongest while it faces the screen
        const lit = (1 - br) * Math.abs(sx) * e;
        for (let k = 0; k < 5; k++) { const gy = foot - HG * (0.25 + k * 0.13); if (gy < G - 14) F.glow(CX + Math.sin(rot) * HG * (0.25 + k * 0.13), gy, 12 - k, amber, 0.13 * lit); }
      }
      // the strike: the twirl flashes edge-on, a ring of shadow and lamp sparks fly off
      if (t > 0.55 && t < 0.75) { const k = 1 - Math.abs(t - 0.6) / 0.15; F.glow(CX, G - 34, 30, amber, 0.7 * k, 40); F.glow(CX, G - 34, 10, white, 0.6 * k); }
      if (t > 0.6) for (const s of sparks) { const u = s.age / s.life; if (u >= 1) continue; F.px(s.x, s.y, u < 0.5 ? 6 : 5); F.glow(s.x, s.y, 2.5, amber, 0.4 * (1 - u)); }
      if (br > 0) for (const l of leaves) {
        const u = l.age / l.life; if (u >= 1 || l.age <= 0) continue;
        const x = CX + l.u * HW + l.vx * l.age, y = G - l.v * HG + l.vy * l.age + 0.5 * 55 * l.age * l.age, a = clamp((1 - u) * 2);
        const ox = Math.cos(l.spin) * 1.6, oy = Math.sin(l.spin) * 0.8;
        F.line(x - ox, y - oy, x + ox, y + oy, 0, a);
        F.px(x + ox, y + oy, l.lit ? 5 : 2, a);
      }
    }
  };
}

export const FORGE = {
  'fireball-blast': { make: fireballBlast, n: 21, seed: 11, onSolid: 0.25, q: 24 },
  'keris-batik': { make: kerisBatik, n: 12, seed: 3, onSolid: 0.3 },
  'wayang-gunungan': { make: wayangGunungan, n: 18, seed: 5, onSolid: 0 }
};

/* -> { png, json, frames } for a registry entry with lib 'spritelab': RGBA frames from the effect, the last two fading
   (the last one empty), cropped to the pixels used (+1 px), packed in a grid like the pixelfx renders. */
export function forgeSheet(id) {
  const R = SE.VfxSheet.SHEETS[id], D = FORGE[id];
  if (!R || R.lib !== 'spritelab' || !D) throw new Error(`${id}: not an original sheet effect`);
  const hexRamp = SE.VfxSheet.ramp(R.element), ramp = hexRamp.map(hex), rand = rng(D.seed), fx = D.make(rand, ramp);
  const { W, H, pivot } = fx, n = D.n, raw = [];
  let step = 0;
  for (let i = 0; i < n; i++) {
    const t = i / FPS;
    for (; step < i * SUB; step++) fx.step(DT, step * DT);
    const F = new Frame(W, H, ramp, i === n - 1 ? 0 : i === n - 2 ? 0.5 : 1);
    fx.draw(F, t, i);
    if (F.clip) throw new Error(`${id}: frame ${i} draws outside its ${W}x${H} canvas (at ${F.clip})`);
    raw.push(F.composite(D.onSolid, D.q));
  }
  // crop to the pixels any frame uses, 1 px clear on every side, the pivot inside
  let x0 = pivot[0], y0 = pivot[1], x1 = x0, y1 = y0;
  raw.forEach((d) => { for (let i = 3; i < d.length; i += 4) if (d[i]) { const p = (i - 3) / 4, x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
  x0--; y0--; x1++; y1++;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, pv = [pivot[0] - x0, pivot[1] - y0];
  const cols = Math.min(n, Math.max(1, Math.ceil(Math.sqrt((n * h) / w)))), rows = Math.ceil(n / cols), SW = cols * w;
  const sheet = new Uint8Array(SW * rows * h * 4), frames = [];
  raw.forEach((d, i) => {
    const fx0 = (i % cols) * w, fy0 = Math.floor(i / cols) * h, f = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = ((y0 + y) * W + x0 + x) * 4;
      for (let c = 0; c < 4; c++) { sheet[((fy0 + y) * SW + fx0 + x) * 4 + c] = d[s + c]; f[(y * w + x) * 4 + c] = d[s + c]; }
    }
    frames.push(f);
  });
  const png = Buffer.from(SE.Atlas.encodePNG(SW, rows * h, sheet, (b) => zlib.deflateSync(b, { level: 9 })));
  const preset = SE.Skills.byId(R.skill), hits = new Set(R.hits);
  const json = {
    frames: raw.map((_, i) => ({ frame: { x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h }, duration: STEP, ...(hits.has(i) && { events: [{ type: R.hit, x: pv[0], y: pv[1] }] }) })),
    meta: {
      image: `${id}.png`, size: { w: SW, h: rows * h }, frameTags: [{ name: id, from: 0, to: n - 1, direction: 'forward' }],
      sheet: { fps: FPS, loop: false, frames: n, frameSize: [w, h], pivot: pv, columns: cols },
      spriteLab: {
        format: 'pixel-sprite-vfx-sheet', version: 1, element: R.element, skill: R.skill, ramp: hexRamp, hitStop: preset.hitStop, shake: { ...preset.shake },
        source: { lib: 'pixel-sprite-lab', generator: 'skills/pixel-sprite-lab/fx-forge.mjs', effect: id, seed: D.seed, license: 'MIT' },
        sha1: sha1(png)
      }
    }
  };
  return { png, json, frames };
}
