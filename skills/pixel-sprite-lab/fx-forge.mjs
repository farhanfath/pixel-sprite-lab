// Pixel Sprite Lab: fx-forge.mjs (Node only)
// Our own sheet effects (engine/vfx-sheet.js entries with lib 'spritelab'): drawn here, frame by frame, and written in the
// same sheet layout as the pixelfx renders, so the RPG Kit, the exporter (--fx-sheets) and docs/godot/fx_sheet.gd read
// both alike. Everything is written for Sprite Lab; no third-party code. Techniques (general ones, credited in docs/reference.md):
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

/* ---------- round 5. Each brings a motion the others lack; timed to its opt-in preset (engine/skills.js OPTIN). ---------- */

// Meteor, on one target (the battle plays it on every foe, 200 ms apart). A shadow spreads on the ground and its rim heats
// up while the meteor's light grows; the meteor drops in steeply from the upper left, a dark rock with a molten face and a
// tapering flame tail that sheds sparks. It strikes (frame 9): a white flash, a crown of flame thrown up and out, a
// ring of fire and dust running out along the ground, rock chunks in arcs that bounce and cool, then a glowing crater
// that smokes and dims.
function meteorRain(rand, ramp) {
  const W = 148, H = 172, G = 150, CX = 82, TI = 9 / FPS, FALL = 0.33, A = [CX - 46, G - 116];
  const heat = (T) => (T > 0.86 ? 6 : T > 0.66 ? 5 : T > 0.46 ? 4 : T > 0.3 ? 3 : T > 0.16 ? 2 : T > 0.06 ? 1 : 0);
  const C = (i) => ramp[i].map((v) => v / 255), core = C(5), hot = C(3);
  const path = (u) => { const p = Math.pow(clamp(u), 1.5); return [lerp(A[0], CX - 1, p), lerp(A[1], G - 4, p)]; };
  const tail = [], chunks = [], sparks = [], dust = [], crown = [], smoke = [], cracks = [];
  for (let k = 0; k < 26; k++) tail.push({ ox: (rand() - 0.5) * 3, vy: -10 - rand() * 30, vx: -6 + rand() * 12, t0: TI - FALL + rand() * FALL * 0.95, life: 0.12 + rand() * 0.18 });
  for (let k = 0; k < 12; k++) { const s = rand() < 0.5 ? -1 : 1; chunks.push({ x: CX + s * rand() * 4, y: G - 4, z: (rand() - 0.5) * 10, vx: s * (34 + rand() * 70), vy: -(70 + rand() * 80), size: rand() < 0.4 ? 2 : 1, cool: 0.35 + rand() * 0.4, down: 0, bounce: 0 }); }
  for (let k = 0; k < 30; k++) { const a = -Math.PI * (0.08 + 0.84 * rand()), s = 90 + rand() * 150; sparks.push({ x: CX, y: G - 5, vx: Math.cos(a) * s, vy: Math.sin(a) * s, px: CX, py: G - 5, life: 0.14 + rand() * 0.3 }); }
  for (let k = 0; k < 26; k++) { const th = (k + rand() * 0.6) * TAU / 26; dust.push({ th, d: 4, v: 118 + rand() * 40, r: 3 + rand() * 2.4, life: 0.5 + rand() * 0.3, rise: 3 + rand() * 6 }); }
  [-1.2, -0.72, -0.34, 0, 0.36, 0.7, 1.16].forEach((a) => crown.push({ a: -Math.PI / 2 + a + (rand() - 0.5) * 0.12, len: (30 - Math.abs(a) * 9) * (0.8 + rand() * 0.4), w: 3.2 + rand() * 1.4, ph: rand() * TAU }));
  for (let k = 0; k < 7; k++) smoke.push({ x: CX + (rand() - 0.5) * 14, y: G - 4, vx: (rand() - 0.5) * 12, vy: -(26 + rand() * 18), r: 3 + rand() * 2, t0: TI + 0.2 + k * 0.06, life: 0.55 + rand() * 0.2 });
  for (let k = 0; k < 7; k++) { const a = (k + rand() * 0.5) * TAU / 7, pts = [[0, 0]]; for (let j = 1; j <= 4; j++) { const b = a + (rand() - 0.5) * 0.6, r = (5 + j * 4.5) * (0.8 + rand() * 0.3); pts.push([Math.cos(b) * r, Math.sin(b) * r * 0.32]); } cracks.push(pts); }
  return {
    W, H, pivot: [CX, G],
    step(dt, t) {
      for (const p of tail) if (t >= p.t0) { p.age = (p.age || 0) + dt; if (p.x === undefined) { const q = path((p.t0 - (TI - FALL)) / FALL); p.x = q[0] + p.ox; p.y = q[1]; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 40 * dt; }
      if (t < TI) return;
      for (const c of chunks) {
        if (c.down) { c.down += dt; continue; }
        c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 760 * dt; c.vx *= Math.exp(-0.6 * dt);
        if (c.y >= G + c.z && c.vy > 0) { c.y = G + c.z; if (c.bounce++ < 1) { c.vy *= -0.32; c.vx *= 0.5; } else c.down = dt; }
      }
      for (const p of sparks) { p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-3 * dt); p.vy = p.vy * Math.exp(-3 * dt) + 260 * dt; }
      for (const d of dust) { d.d += d.v * dt; d.v *= Math.exp(-3.2 * dt); }
      for (const s of smoke) if (t >= s.t0) { s.age = (s.age || 0) + dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy *= Math.exp(-1.2 * dt); }
    },
    draw(F, t) {
      const tt = t - TI;
      if (tt < 0) {
        // the mark: a shadow spreading where it will land, its rim heating up, light from above as it nears
        const g = smooth(0, 0.35, t), near = smooth(TI - FALL - 0.1, TI, t), rx = 6 + 13 * g, ry = rx * 0.32;
        F.ell(CX, G, rx, ry, 0, 0.55 + 0.4 * g);
        F.ell(CX, G, rx * 0.6, ry * 0.6, 0, 0.9);
        for (let a = 0; a < TAU; a += 0.09) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 26 + a * 3);
          F.px(CX + Math.cos(a) * (rx + 0.6), G + Math.sin(a) * (ry + 0.4), near > 0.5 ? 4 : 3, clamp(g * 2) * (0.6 + 0.4 * pulse));
          if (near > 0.2) F.px(CX + Math.cos(a) * (rx * 0.62), G + Math.sin(a) * (ry * 0.62), 2, near * pulse);
        }
        F.glow(CX, G, rx + 12, hot, 0.4 * g + 0.7 * near, ry + 7);
        for (let k = 0; k < 6; k++) { const h = (t * 40 + k * 7) % 14; F.px(CX + (hash(k, 3, 1) - 0.5) * rx * 1.4, G - h, h < 7 ? 3 : 2, clamp(g * 2) * (1 - h / 14)); }
        if (t < TI - FALL) return;
        // the meteor: tail first (fading as it goes back), then the rock with its molten face
        const u = (t - (TI - FALL)) / FALL, [hx, hy] = path(u), dx = hx - A[0], dy = hy - A[1], L = Math.hypot(dx, dy) || 1, ex = dx / L, ey = dy / L, len = 26 + 30 * u;
        F.fill(hx - len - 8, hy - len - 8, hx + 8, hy + 8, (x, y) => {
          const ax = x - hx, ay = y - hy, s = -(ax * ex + ay * ey), n = Math.abs(ax * ey - ay * ex);
          if (s < -2 || s > len) return null;
          const v = Math.max(0, s) / len, w = 7.5 * Math.pow(1 - v, 0.8) + 0.6 + Math.sin(s * 0.7 + t * 50) * 0.6 * v;
          if (n > w) return null;
          return [heat(1 - v * 0.85 - n / w * 0.28 + (BAYER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] / 16 - 0.5) * 0.12), v > 0.6 ? clamp((1 - v) * 2.6) : 1];
        });
        F.disc(hx, hy, 6, 0); F.disc(hx - ex, hy - ey, 4.4, 1);
        F.fill(hx - 7, hy - 7, hx + 7, hy + 7, (x, y) => { const f = (x - hx) * ex + (y - hy) * ey, d = Math.hypot(x - hx, y - hy); return d <= 6.2 && f > 2.2 ? (f > 4.2 ? 6 : 5) : d <= 6.2 && f > 0.6 ? 3 : null; });
        F.glow(hx, hy, 16, core, 0.7); F.glow(hx, hy, 30, hot, 0.25 + 0.3 * u);
        if (u < 0.2) F.glow(hx, hy, 10, [1, 1, 1], 0.9 * (1 - u / 0.2));  // it lights up as it drops in
        for (const p of tail) if (p.age > 0 && p.age < p.life) { const q = 1 - p.age / p.life; F.px(p.x, p.y, q > 0.6 ? 5 : q > 0.3 ? 3 : 2); }
        return;
      }
      // the crater: a dark scorch with a molten heart and glowing cracks that cool
      const cool = 1 - smooth(0.1, 0.72, tt);
      F.ell(CX, G, 15, 4.6, 0, 0.95 * (1 - smooth(0.55, 0.73, tt)));
      for (const pts of cracks) for (let j = 0; j < pts.length - 1; j++) if (smooth(0, 0.08, tt) * 4 > j) F.line(CX + pts[j][0], G + pts[j][1], CX + pts[j + 1][0], G + pts[j + 1][1], heat(cool * (0.9 - j * 0.12)), clamp(cool * 3));
      if (cool > 0.05) { F.ell(CX, G - 0.5, 6, 2, heat(cool * 0.95)); F.ell(CX, G - 0.5, 3, 1, heat(cool * 1.1)); F.glow(CX, G - 1, 14, hot, 0.5 * cool, 6); }
      // a ring of fire and dust running out on the ground (back half behind the crown, front half over it)
      const ring = (front) => {
        const rx = 6 + 58 * (1 - Math.exp(-4.2 * tt)), fire = 1 - smooth(0.06, 0.34, tt);
        if (fire > 0) for (let a = 0; a < TAU; a += 0.045) {
          if ((Math.sin(a) > 0) !== front) continue;
          const x = CX + Math.cos(a) * rx, y = G + Math.sin(a) * rx * 0.3, f = 0.5 + 0.5 * Math.sin(a * 13 + tt * 40);
          F.px(x, y, heat(fire * 0.95)); F.px(x, y - 1, heat(fire * 0.8 * f), clamp(fire * 3)); if (f > 0.7 && fire > 0.4) F.px(x, y - 2, heat(fire * 0.6), 0.8);
        }
        for (const d of dust) {
          if ((Math.sin(d.th) > 0) !== front) continue;
          const u = tt / d.life; if (u >= 1) continue;
          const x = CX + Math.cos(d.th) * d.d, y = G + Math.sin(d.th) * d.d * 0.3 - d.r * 0.4 - d.rise * u;
          F.haze(x, y, d.r * (1 + u), 1, 0.75 * Math.min(1, u * 6) * (1 - u));
          F.haze(x - 0.6, y - d.r * 0.4, d.r * 0.6, 4, 0.3 * (1 - u));
        }
      };
      ring(false);
      for (const s of smoke) { if (!s.age) continue; const u = s.age / s.life; if (u >= 1) continue; F.haze(s.x, s.y, s.r * (1 + u * 1.4), 0, 0.7 * Math.min(1, u * 5) * (1 - u)); F.haze(s.x, s.y + s.r * 0.3, s.r * 0.7, 2, 0.35 * (1 - u) * cool); }
      // the crown: tongues of flame thrown up and out, falling back
      const cr = smooth(0, 0.1, tt) * (1 - smooth(0.22, 0.5, tt));
      if (cr > 0.02) for (const c of crown) {
        const len = c.len * (0.4 + 0.6 * smooth(0, 0.12, tt)), ex = Math.cos(c.a), ey = Math.sin(c.a);
        F.fill(CX - 40, G - 44, CX + 40, G, (x, y) => {
          const ax = x - CX, ay = y - (G - 3), s = ax * ex + ay * ey, n = ax * -ey + ay * ex;
          if (s < 0 || s > len) return null;
          const v = s / len, w = c.w * Math.pow(1 - v, 0.6) * (1 + 0.3 * Math.sin(v * 8 + tt * 30 + c.ph));
          if (Math.abs(n + Math.sin(v * 5 + tt * 20 + c.ph) * v * 2) > w) return null;
          return [heat(cr * (1.05 - v * 0.75) + (Math.abs(n) < w * 0.4 ? 0.1 : -0.05)), clamp(cr * 3 * (1 - v * 0.6))];
        });
      }
      for (const ch of chunks) {
        const T = ch.down ? Math.max(0, 1 - ch.down / ch.cool) : 1, a = 1 - smooth(0.6, 0.72, tt);
        F.px(ch.x, ch.y, 0, a); if (ch.size > 1) { F.px(ch.x + 1, ch.y, 1, a); F.px(ch.x, ch.y - 1, 1, a); }
        if (T > 0.1) { F.px(ch.x + (ch.vx > 0 ? -1 : 1), ch.y, heat(T * 0.8 + 0.1), a); if (T > 0.5) F.glow(ch.x, ch.y, 3, hot, 0.3 * T); }
      }
      for (const p of sparks) { const T = 1 - tt / p.life; if (T <= 0) continue; F.line(p.x - (p.x - p.px) * 2, p.y - (p.y - p.py) * 2, p.x, p.y, T > 0.6 ? 4 : 3, clamp(T * 2)); F.px(p.x, p.y, T > 0.5 ? 6 : 5); }
      ring(true);
      // the strike: a white-hot flash and a big warm light
      if (tt < 0.07) { F.ell(CX, G - 7, 15, 9, 5); F.ell(CX, G - 8, 10, 6, 6); }
      F.glow(CX, G - 10, 46, core, 1.1 * (1 - smooth(0, 0.14, tt)), 30);
      F.glow(CX, G, 62, hot, 0.45 * (1 - smooth(0.04, 0.5, tt)), 12);
    }
  };
}

// Flash cut, on one target. The cut lines cross the target from the points the warrior blinks to (the preset's moves),
// one per hit, two frames apart: a white edge on a blue blade of light that thins and stays in the air, crackling. A
// column of light marks each arrival and streaks the dash between points. When the warrior is back home, the four cuts
// flare together and shatter into shards. Pivot = the target's feet.
function flashCut(rand, ramp) {
  const W = 106, H = 104, G = 84, CX = 53, BODY = 20, HIT = [1, 3, 5, 7], FLARE = 9 / FPS;
  const S = SE.Skills.byId('flashcut'), pts = S.moves.filter((m) => m.do === 'blink').map((m) => [CX + m.x, G + m.y]);
  const C = (i) => ramp[i].map((v) => v / 255), blue = C(3), pale = C(5);
  // a cut through the body, half-length 24, starting on the side the warrior strikes from; the four angles cross into a star
  const ANG = [28, 152, 70, -165], DY = [-2, -5, 1, 3];
  const cuts = pts.map((_, k) => { const a = ANG[k] * Math.PI / 180, ex = Math.cos(a), ey = Math.sin(a), cx = CX, cy = G - BODY + DY[k]; return { a: [cx - ex * 24, cy - ey * 24], b: [cx + ex * 24, cy + ey * 24], t0: HIT[k] / FPS }; });
  const shards = [], sparks = [];
  cuts.forEach((c, k) => {
    const ang = Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0]);
    for (let j = 0; j < 6; j++) { const u = (j + 0.5) / 6, x = lerp(c.a[0], c.b[0], u), y = lerp(c.a[1], c.b[1], u), d = Math.hypot(x - CX, y - G + BODY) || 1, s = 40 + rand() * 50; shards.push({ x, y, vx: (x - CX) / d * s, vy: (y - G + BODY) / d * s - 8, ang: ang + (rand() - 0.5) * 0.6, len: 1.5 + rand() * 2, life: 0.18 + rand() * 0.18 }); }
    for (let j = 0; j < 7; j++) { const u = 0.35 + rand() * 0.4, n = ang + (rand() < 0.5 ? 1 : -1) * Math.PI / 2 + (rand() - 0.5) * 0.9, s = 50 + rand() * 70; sparks.push({ k, x: lerp(c.a[0], c.b[0], u), y: lerp(c.a[1], c.b[1], u), vx: Math.cos(n) * s, vy: Math.sin(n) * s, life: 0.1 + rand() * 0.12 }); }
  });
  const bolt = (F, x0, y0, x1, y1, seed, i) => { let px = x0, py = y0; for (let j = 1; j <= 4; j++) { const u = j / 4, x = lerp(x0, x1, u) + (j < 4 ? (hash(seed, j, 7) - 0.5) * 6 : 0), y = lerp(y0, y1, u) + (j < 4 ? (hash(seed, j, 9) - 0.5) * 6 : 0); F.line(px, py, x, y, i); px = x; py = y; } };
  const blade = (F, c, w, i0, i1, a) => {
    const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], L = Math.hypot(dx, dy), ex = dx / L, ey = dy / L;
    F.fill(Math.min(c.a[0], c.b[0]) - 4, Math.min(c.a[1], c.b[1]) - 4, Math.max(c.a[0], c.b[0]) + 4, Math.max(c.a[1], c.b[1]) + 4, (x, y) => {
      const ax = x - c.a[0], ay = y - c.a[1], s = (ax * ex + ay * ey) / L, n = Math.abs(ax * -ey + ay * ex);
      if (s < 0 || s > 1) return null;
      const hw = w * Math.pow(Math.sin(Math.PI * s), 0.7);  // thickest mid-way, sharp tips
      return n <= hw * 0.42 ? [i1, a] : n <= hw ? [i0, a] : null;
    });
  };
  return {
    W, H, pivot: [CX, G],
    step(dt, t) {
      for (const p of sparks) if (t >= cuts[p.k].t0) { p.age = (p.age || 0) + dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-7 * dt); p.vy = p.vy * Math.exp(-7 * dt) + 60 * dt; }
      if (t >= FLARE) for (const s of shards) { s.age = (s.age || 0) + dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= Math.exp(-3 * dt); s.vy = s.vy * Math.exp(-3 * dt) + 50 * dt; }
    },
    draw(F, t, i) {
      // arrivals: a column of light where the warrior appears, a streak along the dash from the last point
      pts.forEach(([x, y], k) => {
        const f = i - (HIT[k] - 1); if (f < 0 || f > 2) return;
        const a = 1 - f / 3;
        F.line(x, y - 28 + f * 5, x, y - 4 - f * 2, f ? 4 : 6, a); if (!f) { F.line(x - 1, y - 22, x - 1, y - 8, 4, 0.8); F.line(x + 1, y - 22, x + 1, y - 8, 4, 0.8); }
        F.glow(x, y - 16, 10, pale, 0.5 * a, 16);
        for (let j = 0; j < 5; j++) { const b = hash(k, j, 2) * TAU, r = 3 + f * 3 + hash(k, j, 5) * 3; F.px(x + Math.cos(b) * r, y - 12 + Math.sin(b) * r * 1.6, f ? 4 : 6, a); }
        if (k && f < 2) { const [px, py] = pts[k - 1]; F.line(lerp(px, x, 0.2), py - 16, lerp(px, x, 0.8), y - 16, f ? 2 : 3, f ? 0.5 : 0.85); }
      });
      // the cuts: bright on their frame, then thinner, lingering until the flare
      cuts.forEach((c, k) => {
        const age = t - c.t0; if (age < -0.001) return;
        if (t < FLARE - 0.001) {
          const f = Math.round(age * FPS);
          if (f === 0) { blade(F, c, 3.4, 4, 6, 1); F.glow(CX, G - BODY, 20, pale, 0.9); F.glow(lerp(c.a[0], c.b[0], 0.5), lerp(c.a[1], c.b[1], 0.5), 30, blue, 0.4, 16); }
          else if (f === 1) { blade(F, c, 2.4, 3, 5, 1); F.glow(CX, G - BODY, 14, blue, 0.4); }
          else blade(F, c, 1.6, 3, 4, 0.9);
          if (f >= 1 && f <= 2) for (let j = 0; j < 2; j++) { const u = 0.2 + hash(k, f, j) * 0.6, x = lerp(c.a[0], c.b[0], u), y = lerp(c.a[1], c.b[1], u); bolt(F, x, y, x + (hash(k, j, f) - 0.5) * 16, y + (hash(j, k, f) - 0.5) * 12, k * 10 + f * 3 + j, f === 1 ? 5 : 4); }
        } else if (Math.round((t - FLARE) * FPS) === 0) { blade(F, c, 3, 5, 6, 1); F.glow(lerp(c.a[0], c.b[0], 0.5), lerp(c.a[1], c.b[1], 0.5), 24, pale, 0.5, 12); }
      });
      for (const p of sparks) { if (!p.age || p.age > p.life) continue; const u = p.age / p.life; F.line(p.x - p.vx * 0.012, p.y - p.vy * 0.012, p.x, p.y, u < 0.5 ? 5 : 3); }
      if (t >= FLARE - 0.001) {
        const f = (t - FLARE) * FPS;
        if (f < 1.5) { F.glow(CX, G - BODY, 30, pale, 0.7 * (1 - f / 1.5)); F.glow(CX, G - BODY, 48, blue, 0.35 * (1 - f / 1.5), 30); }
        for (const s of shards) { if (!s.age || s.age > s.life) continue; const u = s.age / s.life, ex = Math.cos(s.ang) * s.len, ey = Math.sin(s.ang) * s.len; F.line(s.x - ex, s.y - ey, s.x + ex, s.y + ey, u < 0.35 ? 6 : u < 0.7 ? 4 : 3, clamp((1 - u) * 2)); }
      }
    }
  };
}

// Arrow rain, on one target (the battle plays it on every foe, 100 ms apart). High above, the arrow shot up bursts in a pale
// flash with splinters and feathers. Then three salvos, one on each of the preset's hits (frames 4, 6 and 8): in each, three
// parallel arrows drop steeply on one crisp streak, one strikes the target with a white spark and stays stuck, two stick in
// the ground beside it with a dark notch and a puff of dust. Each arrow is long enough to read at 1:1: a white barbed head,
// a dark shaft with a light rim (it shows on a pale wall and on a dark floor) and pale fletching. Then all of them fade.
// Pivot = the target's feet.
function arrowRain(rand, ramp) {
  const W = 124, H = 150, G = 134, CX = 74, B = [CX - 30, G - 106], L = 15, SLANT = 0.26;
  const C = (i) => ramp[i].map((v) => v / 255), pale = C(5), wood = C(3);
  const arrows = [];
  // salvo k lands on hit frame 4 + 2k: the hitter on the body (shoulder, chest, hip), two in the ground within 15 px, one
  // each side (the battle's foes stand about 22 px apart: a wider volley would run into the next foe's)
  [[[-3, -27], [-12, 2], [10, 4]], [[4, -19], [-7, 5], [14, 2]], [[-1, -11], [-15, 4], [6, 6]]].forEach((salvo, k) => salvo.forEach(([dx, dy], j) => arrows.push({ hit: j === 0, to: [CX + dx, G + dy], land: (4 + 2 * k) / FPS, k })));
  for (const a of arrows) { const top = B[1] + 8 + rand() * 6; a.from = [a.to[0] - (a.to[1] - top) * SLANT, top]; a.fall = 0.2; const dx = a.to[0] - a.from[0], dy = a.to[1] - a.from[1], n = Math.hypot(dx, dy); a.e = [dx / n, dy / n]; }
  const bits = [], dust = [];
  for (let k = 0; k < 14; k++) { const a = rand() * TAU, s = 30 + rand() * 60, fe = k < 5; bits.push({ x: B[0], y: B[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, fe, life: fe ? 0.3 + rand() * 0.2 : 0.2 + rand() * 0.15 }); }
  arrows.forEach((a, k) => { for (let j = 0; j < (a.hit ? 4 : 3); j++) { const b = -Math.PI / 2 + (rand() - 0.5) * 2.2, s = 30 + rand() * 40; dust.push({ k, x: a.to[0], y: a.to[1], vx: Math.cos(b) * s, vy: Math.sin(b) * s, life: 0.15 + rand() * 0.12 }); } });
  // one arrow, tip at (x, y) heading along e; `buried` px of it from the tip are hidden (in the body or the ground)
  const arrow = (F, x, y, e, buried, a) => {
    const n = [-e[1], e[0]];
    for (let s = buried; s <= L; s += 0.5) {
      const px = x - e[0] * s, py = y - e[1] * s;
      if (s < 1) F.px(px, py, 6, a);  // the point
      else if (s < 3.5) { F.px(px, py, 5, a); if (s >= 2.5) { F.px(px + n[0] * 1.2, py + n[1] * 1.2, 4, a); F.px(px - n[0] * 1.2, py - n[1] * 1.2, 4, a); } }  // head and barbs
      else if (s < L - 4) { F.px(px, py, 0, a); F.px(px - n[0], py - n[1], 4, a); }  // shaft: dark core, light rim
      else { F.px(px, py, 3, a); F.px(px + n[0] * 1.3, py + n[1] * 1.3, 5, a); F.px(px - n[0] * 1.3, py - n[1] * 1.3, 4, a); }  // fletching
    }
  };
  return {
    W, H, pivot: [CX, G],
    step(dt, t) {
      for (const b of bits) { b.age = (b.age || 0) + dt; b.x += b.vx * dt; b.y += b.vy * dt; const d = Math.exp((b.fe ? -4 : -2) * dt); b.vx *= d; b.vy = b.vy * d + (b.fe ? 18 : 120) * dt; }
      for (const c of dust) if (t >= arrows[c.k].land) { c.age = (c.age || 0) + dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 300 * dt; }
    },
    draw(F, t) {
      const out = 1 - smooth(0.95, 1.2, t);
      // the burst high above
      if (t < 0.2) {
        const k = 1 - t / 0.2;
        F.disc(B[0], B[1], 3 * k + 0.5, t < 0.07 ? 6 : 5); F.glow(B[0], B[1], 16, pale, 0.9 * k); F.glow(B[0], B[1], 26, wood, 0.3 * k);
        for (let j = 0; j < 6; j++) { const b = j * TAU / 6 + 0.3; F.line(B[0] + Math.cos(b) * 3, B[1] + Math.sin(b) * 3, B[0] + Math.cos(b) * (5 + 9 * (1 - k)), B[1] + Math.sin(b) * (5 + 9 * (1 - k)), 5, k); }
      }
      for (const b of bits) { const u = b.age / b.life; if (u >= 1) continue; if (b.fe) { F.px(b.x, b.y, 5, clamp((1 - u) * 2)); F.px(b.x + 1, b.y, 4, clamp((1 - u) * 1.5)); } else F.px(b.x, b.y, u < 0.5 ? 3 : 1); }
      for (const a of arrows) {
        const t0 = a.land - a.fall;
        if (t < t0) continue;
        if (t < a.land) {
          const u = Math.pow((t - t0) / a.fall, 1.25), x = lerp(a.from[0], a.to[0], u), y = lerp(a.from[1], a.to[1], u);
          // one crisp streak of cut air behind the fletching, and a glint on the point
          for (let s = 0; s < 12; s++) { const qx = x - a.e[0] * (L + 1 + s), qy = y - a.e[1] * (L + 1 + s); if (qy > 2) F.px(qx, qy, s < 5 ? 4 : 3, 0.85 * (1 - s / 12)); }
          arrow(F, x, y, a.e, 0, 1);
          F.glow(x, y, 4, pale, 0.5);
          continue;
        }
        const f = Math.round((t - a.land) * FPS);
        arrow(F, a.to[0] + a.e[0] * 3, a.to[1] + a.e[1] * 3, a.e, a.hit ? 4 : 5, out);
        if (a.hit && f <= 2) {  // the hit spark: a white star, then a smaller pale one, then two glints
          const r = [5, 3, 2][f], i = [6, 5, 4][f];
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) F.line(a.to[0] + dx, a.to[1] + dy, a.to[0] + dx * r, a.to[1] + dy * r, i);
          if (f < 2) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) F.px(a.to[0] + dx * (r - 2), a.to[1] + dy * (r - 2), 5);
          F.glow(a.to[0], a.to[1], 12, pale, [1, 0.5, 0.2][f]);
        }
        if (!a.hit) {
          F.px(a.to[0], a.to[1] + 1, 0, out); F.px(a.to[0] - 1, a.to[1] + 1, 1, out);  // the notch it cut
          if (f < 5) { const u = f / 5; F.haze(a.to[0], a.to[1] - 2 - u * 3, 3 + u * 4, 2, 0.7 * (1 - u)); F.haze(a.to[0] - 1, a.to[1] - 3 - u * 3, 2 + u * 2, 4, 0.4 * (1 - u)); }
        }
      }
      for (const c of dust) { if (!c.age || c.age > c.life) continue; F.px(c.x, c.y, arrows[c.k].hit ? (c.age < c.life / 2 ? 6 : 4) : 2); }
    }
  };
}

// Black hole, once at the centre of the foes (the battle puts it on the middle of their feet and pulls them in). A pinprick
// of dark appears and the light around it bends into rings that close in; it grows into a black disc with a bright photon
// edge and a tilted disc of glowing matter that orbits faster the closer it gets, with dust and sparks spiralling in from
// far out. Then it collapses to a white point and bursts (frame 17): a flash, a ring and rays thrown out, the matter it
// swallowed flung back on trails, and a dark haze that clears.
function blackHole(rand, ramp) {
  const W = 168, H = 112, G = 96, CX = 84, V = [CX, G - 28], HIT = 17 / FPS, CRUSH = HIT - 0.17;
  const C = (i) => ramp[i].map((v) => v / 255), pink = C(5), vio = C(3), white = [1, 1, 1];
  const R = (t) => (t < CRUSH ? 15 * smooth(0.1, 0.72, t) * (1 + 0.04 * Math.sin(t * 30)) : 15 * Math.pow(1 - smooth(CRUSH, HIT - 0.01, t), 1.6));
  const disk = [], inflow = [], dust = [], burst = [], rays = [];
  for (let k = 0; k < 110; k++) disk.push({ a: rand() * TAU, r: 1.15 + rand() * 1.6, z: rand() < 0.5 ? 1 : 0 });
  for (let k = 0; k < 44; k++) inflow.push({ a: rand() * TAU, r: 46 + rand() * 34, t0: 0.12 + rand() * 0.6, x: 0, y: 0, px: 0, py: 0 });
  for (let k = 0; k < 18; k++) { const s = rand() < 0.5 ? -1 : 1; dust.push({ x: CX + s * (26 + rand() * 46), y: G - rand() * 3, t0: 0.25 + rand() * 0.5, r: 2.4 + rand() * 2 }); }
  for (let k = 0; k < 46; k++) { const a = rand() * TAU, s = 70 + rand() * 120; burst.push({ x: V[0], y: V[1], vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.75, px: V[0], py: V[1], life: 0.25 + rand() * 0.4, hot: rand() < 0.4 }); }
  for (let k = 0; k < 12; k++) rays.push({ a: (k + rand() * 0.5) * TAU / 12, len: 40 + rand() * 26 });
  return {
    W, H, pivot: [CX, G],
    step(dt, t) {
      if (t < HIT) {
        const suck = t > CRUSH ? 5 : 0;
        for (const p of disk) { p.a += dt * 7 / Math.pow(p.r, 1.5); p.r = Math.max(1.02, p.r - dt * (0.12 + suck * p.r)); }
        for (const p of inflow) if (t >= p.t0) {
          p.px = p.x; p.py = p.y; p.a += dt * 160 / Math.max(6, p.r); p.r = Math.max(0, p.r - dt * (26 + 900 / Math.max(8, p.r)) * (1 + suck));
          p.x = V[0] + Math.cos(p.a) * p.r; p.y = V[1] + Math.sin(p.a) * p.r * 0.45; if (!p.px) { p.px = p.x; p.py = p.y; }
        }
        for (const d of dust) if (t >= d.t0) { const dx = V[0] - d.x, dy = V[1] - d.y, L = Math.hypot(dx, dy); if (L > 6) { const s = Math.min(150, 2400 / L) * dt; d.x += dx / L * s; d.y += dy / L * s * 0.6; } }
      } else for (const p of burst) { p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-2.6 * dt); p.vy = p.vy * Math.exp(-2.6 * dt) + 20 * dt; }
    },
    draw(F, t) {
      const r = R(t);
      if (t < HIT) {
        // the light around it bends: rings that close in, a violet glow that never lights the dark middle (onSolid 0)
        F.glow(V[0], V[1], 30 + r * 2, vio, 0.35 * smooth(0, 0.3, t), 18 + r);
        for (let k = 0; k < 2; k++) { const q = (t * 1.6 + k * 0.5) % 1, rr = 40 * (1 - q) + r + 2; if (t < 0.85) for (let a = 0; a < TAU; a += 0.06) F.px(V[0] + Math.cos(a) * rr, V[1] + Math.sin(a) * rr * 0.62, q > 0.6 ? 4 : 2, 0.45 * q * smooth(0, 0.25, t)); }
        // dust off the floor, sliding in and lifting; sparks spiralling in
        for (const d of dust) if (t >= d.t0 && Math.hypot(V[0] - d.x, V[1] - d.y) > 8) F.haze(d.x, d.y, d.r, 1, 0.6 * smooth(d.t0, d.t0 + 0.1, t));
        for (const p of inflow) if (p.x && t >= p.t0 && p.r > r * 0.8 && p.r > 1) { F.line(p.px, p.py, p.x, p.y, p.r < 24 ? 4 : 2, 0.9); F.px(p.x, p.y, p.r < 20 ? 6 : 5); }
        // the disc of matter: its back half, the hole and its photon edge, then its front half
        // the disc: a tilted band of matter, swirling, white-hot at its inner edge; a few bright clumps orbit in it
        const ring = (front) => {
          if (r < 1.5) return;
          const r0 = r * 1.25, r1 = r * 2.8;
          F.fill(V[0] - r1, V[1] - r1 * 0.32, V[0] + r1, V[1] + r1 * 0.32, (x, y) => {
            const dx = x - V[0], dy = (y - V[1]) / 0.32, e = Math.hypot(dx, dy);
            if (e < r0 || e > r1 || (dy > 0) !== front) return null;
            const q = (e - r0) / (r1 - r0), sw = Math.sin(Math.atan2(dy, dx) * 2 + Math.log(e) * 7 - t * 16);
            return [q < 0.16 ? 6 : q < 0.38 ? 5 : sw > 0.2 ? 4 : 3, Math.pow(1 - q, 0.8) * (sw > -0.5 ? 1 : 0.55)];
          });
          for (const p of disk) {
            if (p.z !== (front ? 1 : 0) || p.r > 2.2) continue;
            const rr = p.r * r * 1.25, sn = Math.sin(p.a);
            if ((sn > 0) !== front) continue;
            F.px(V[0] + Math.cos(p.a) * rr, V[1] + sn * rr * 0.32, 6);
          }
        };
        ring(false);
        if (r >= 0.8) {
          F.disc(V[0], V[1], r + 1.6, 5, 0.85); F.disc(V[0], V[1], r + 0.8, 6); F.disc(V[0], V[1], r, 0);
          F.fill(V[0] - r, V[1] - r, V[0] + r, V[1] + r, (x, y) => { const d = Math.hypot(x - V[0], y - V[1]) / r; return d > 0.72 && d <= 1 && hash(x, y, Math.floor(t * 15)) < 0.35 ? 1 : null; });
          F.glow(V[0], V[1], r * 2.4 + 6, pink, 0.5 * smooth(0.05, 0.5, t));
        } else F.px(V[0], V[1], 6);
        ring(true);
        if (t > CRUSH) { const k = smooth(CRUSH, HIT, t); F.glow(V[0], V[1], 10 + 20 * k, white, 0.4 + 0.8 * k); }
        return;
      }
      // the burst
      const tt = t - HIT, f = Math.round(tt * FPS);
      if (f === 0) { F.disc(V[0], V[1], 11, 5); F.disc(V[0], V[1], 7, 6); }
      F.glow(V[0], V[1], 50, pink, 1.1 * (1 - smooth(0, 0.18, tt)), 34);
      F.glow(V[0], V[1], 76, vio, 0.5 * (1 - smooth(0.04, 0.5, tt)), 40);
      const rr = 10 + 58 * (1 - Math.exp(-5 * tt)), rk = 1 - smooth(0.08, 0.45, tt);
      if (rk > 0) for (let a = 0; a < TAU; a += 0.012) { const x = V[0] + Math.cos(a) * rr, y = V[1] + Math.sin(a) * rr * 0.55; if (x > 2 && x < W - 3 && y > 2 && y < H - 3) { F.px(x, y, rk > 0.6 ? 6 : 5, clamp(rk * 2)); F.px(x - Math.cos(a), y - Math.sin(a) * 0.55, 4, clamp(rk * 1.5)); } }
      const gr = 8 + 62 * (1 - Math.exp(-4.4 * tt)), gk = 1 - smooth(0.12, 0.55, tt);  // along the floor
      if (gk > 0) for (let a = 0; a < TAU; a += 0.02) F.px(CX + Math.cos(a) * gr, G + Math.sin(a) * gr * 0.16, gk > 0.5 ? 4 : 2, clamp(gk * 2));
      if (tt < 0.2) for (const y of rays) { const k = 1 - tt / 0.2, L = y.len * (0.4 + 0.6 * smooth(0, 0.08, tt)); F.line(V[0] + Math.cos(y.a) * 8, V[1] + Math.sin(y.a) * 8 * 0.7, V[0] + Math.cos(y.a) * L, V[1] + Math.sin(y.a) * L * 0.6, k > 0.5 ? 6 : 4, k); }
      for (const p of burst) { const T = 1 - tt / p.life; if (T <= 0) continue; F.line(p.px - (p.x - p.px) * 2, p.py - (p.y - p.py) * 2, p.x, p.y, p.hot ? 5 : 3, clamp(T * 2)); F.px(p.x, p.y, T > 0.5 ? 6 : 4); }
      const hz = 1 - smooth(0.15, 0.62, tt);
      if (hz > 0) { F.haze(V[0], V[1], 14 + tt * 26, 0, 0.55 * hz * smooth(0.02, 0.1, tt)); F.haze(V[0] - 10, V[1] + 4, 10 + tt * 20, 1, 0.4 * hz * smooth(0.02, 0.1, tt)); }
    }
  };
}

// Level up (1.12, a UI effect, no hit), anchored on the hero's feet and drawn over the hero (32x48 frame, head ~40 px up).
// A ring of gold light flashes at the feet and spreads; a soft column of light and thin streaks rise through the body; motes
// stream up on a slight sway; then small four-point stars pop one after another above the head, twinkle and drift up. Mostly
// glow (onSolid 0.35), so the hero shows through; the opaque pixels are thin streaks, motes and the stars' crosses.
function levelUp(rand, ramp) {
  const W = 72, H = 112, G = 92, CX = 36;
  const C = (i) => ramp[i].map((v) => v / 255), gold = C(3), cream = C(5), white = [1, 1, 1];
  const inb = (x, y) => x >= 2 && y >= 2 && x < W - 2 && y < H - 2;
  const motes = [], streaks = [], stars = [];
  for (let k = 0; k < 34; k++) motes.push({ x: CX + (rand() - 0.5) * 26, y: G - rand() * 10, vy: -(46 + rand() * 46), ph: rand() * 6.3, t0: 0.04 + rand() * 0.5, life: 0.45 + rand() * 0.4 });
  for (let k = 0; k < 9; k++) streaks.push({ x: CX + (k - 4) * 2.6 + (rand() - 0.5) * 1.5, t0: 0.03 + rand() * 0.22, v: 150 + rand() * 70, len: 8 + rand() * 9 });
  [[-9, 50, 0.34], [7, 58, 0.44], [-2, 66, 0.55], [12, 46, 0.62], [-13, 61, 0.7]].forEach((s) => stars.push({ x: CX + s[0], y: G - s[1], t0: s[2], life: 0.42 + rand() * 0.12 }));
  return {
    W, H, pivot: [CX, G],
    step(dt, t) { for (const m of motes) if (t >= m.t0) { m.y += m.vy * dt; m.vy *= Math.exp(-0.9 * dt); } },
    draw(F, t) {
      // the ring at the feet: a bright ellipse that spreads and fades, glow under it
      const rr = 4 + 20 * (1 - Math.exp(-7 * t)), rk = 1 - smooth(0.1, 0.42, t);
      if (rk > 0) { for (let a = 0; a < TAU; a += 0.03) { F.px(CX + Math.cos(a) * rr, G + Math.sin(a) * rr * 0.3, rk > 0.6 ? 6 : 5, clamp(rk * 1.6)); F.px(CX + Math.cos(a) * (rr - 1.5), G + Math.sin(a) * (rr - 1.5) * 0.3, 3, clamp(rk * 1.3)); } F.glow(CX, G, rr + 6, cream, 0.9 * rk, (rr + 6) * 0.4); }
      // the column of light through the body, then fading from the bottom up
      const ck = smooth(0, 0.12, t) * (1 - smooth(0.45, 0.95, t));
      if (ck > 0) { F.glow(CX, G - 26, 16, gold, 0.85 * ck, 34); F.glow(CX, G - 22, 7, white, 0.3 * ck, 26); }
      // streaks: thin lines shooting up
      for (const s of streaks) { const tt = t - s.t0; if (tt < 0 || tt > 0.5) continue; const y = G - 4 - s.v * tt, k = 1 - tt / 0.5; if (y - s.len < 4) continue; F.line(s.x, y, s.x, y - s.len * (0.5 + 0.5 * k), k > 0.5 ? 4 : 3, clamp(k * 1.5)); F.px(s.x, y - s.len * (0.5 + 0.5 * k), 6); }
      // motes rising on a sway
      for (const m of motes) { const tt = t - m.t0; if (tt < 0 || tt > m.life) continue; const x = m.x + Math.sin(m.ph + tt * 9) * 1.6, k = 1 - tt / m.life; if (!inb(x, m.y)) continue; F.px(x, m.y, k > 0.6 ? 6 : k > 0.3 ? 5 : 4, clamp(k * 2)); if (k > 0.6) F.px(x, m.y + 1, 4, clamp(k * 2)); if (k > 0.4) F.glow(x, m.y, 3.5, gold, 0.6 * k); }
      // stars over the head: pop in, twinkle, drift up, fade
      for (const s of stars) {
        const tt = t - s.t0; if (tt < 0 || tt > s.life) continue;
        const u = tt / s.life, sz = u < 0.2 ? smooth(0, 0.2, u) * 3 : 3 - u * 1.6 + (Math.floor(tt * 15) % 2 ? 0 : 0.6), y = s.y - tt * 14, a = clamp((1 - u) * 2.2);
        const n = Math.max(1, Math.round(sz));
        for (let d = 1; d <= n; d++) { const c = d === n ? 3 : 5; F.px(s.x + d, y, c, a); F.px(s.x - d, y, c, a); F.px(s.x, y + d, c, a); F.px(s.x, y - d, c, a); }
        F.px(s.x, y, 6, a); F.glow(s.x, y, 4 + n, cream, 0.5 * a);
      }
    }
  };
}

// Pillar of light (ELYVANE, the Paladin's ult Cahaya Penghakiman), on each foe's feet, element gold. A seal of light is drawn
// on the ground under the foe: two rings turning opposite ways, four marks and motes drawn up out of the floor; a thread of
// light flickers up from its middle. On the hit (frame 8) a column of light shoots up out of the seal: a white core, cream and
// gold edges, bright streaks racing up inside it and a flare at its foot; the seal bursts into a ring that runs out along the
// floor and shards of light fly up the column's sides. Then the column thins from its edges and breaks into rising motes.
function pilarCahaya(rand, ramp) {
  const W = 84, H = 164, G = 146, CX = 42, HIT = 8 / FPS, TOP = 22, HW = 9;
  const C = (i) => ramp[i].map((v) => v / 255), gold = C(3), cream = C(5), white = [1, 1, 1];
  const motes = [], streaks = [], shards = [];
  for (let k = 0; k < 26; k++) motes.push({ a: rand() * TAU, r: 6 + rand() * 18, t0: 0.02 + rand() * 0.42, v: 18 + rand() * 22, ph: rand() * TAU });
  for (let k = 0; k < 16; k++) streaks.push({ x: (rand() - 0.5) * 1.6, t0: HIT + rand() * 0.42, v: 300 + rand() * 160, len: 10 + rand() * 16 });
  for (let k = 0; k < 22; k++) { const s = rand() < 0.5 ? -1 : 1; shards.push({ x: CX + s * (HW - 1 + rand() * 3), y: G - 2 - rand() * 30, vx: s * (14 + rand() * 30), vy: -(110 + rand() * 120), life: 0.25 + rand() * 0.3 }); }
  for (const s of shards) { s.px = s.x; s.py = s.y; }
  const rise = [];
  for (let k = 0; k < 30; k++) rise.push({ x: CX + (rand() - 0.5) * HW * 1.6, y: G - 10 - rand() * (G - TOP - 20), vy: -(30 + rand() * 40), t0: HIT + 0.3 + rand() * 0.35, life: 0.3 + rand() * 0.3, ph: rand() * TAU });
  // the column's half width: already open on the hit frame, full a frame later, holds, thins away
  const half = (t) => (t < HIT - 0.04 ? 0 : HW * smooth(HIT - 0.04, HIT + 0.07, t) * (1 - smooth(HIT + 0.3, HIT + 0.75, t)));
  return {
    W, H, pivot: [CX, G],
    step(dt, t) {
      for (const s of shards) if (t >= HIT) { s.px = s.x; s.py = s.y; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= Math.exp(-3 * dt); s.vy *= Math.exp(-2.2 * dt); }
      for (const m of rise) if (t >= m.t0) { m.y += m.vy * dt; m.vy *= Math.exp(-0.8 * dt); }
    },
    draw(F, t) {
      // the seal: two rings of dashes turning opposite ways and four marks; it grows in, then bursts at the hit
      const sk = smooth(-0.12, 0.28, t) * (1 - smooth(HIT + 0.02, HIT + 0.2, t));
      if (sk > 0) {
        const r = 20 * smooth(-0.12, 0.3, t);
        for (let a = 0; a < TAU; a += 0.045) {
          if (Math.floor((a + t * 2.4) / 0.32) % 2) F.px(CX + Math.cos(a) * r, G + Math.sin(a) * r * 0.3, 4, sk);
          if (Math.floor((a - t * 3.2) / 0.22) % 3) F.px(CX + Math.cos(a) * r * 0.62, G + Math.sin(a) * r * 0.62 * 0.3, 3, sk);
        }
        for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + t * 1.2; for (let d = 0; d < 3; d++) F.px(CX + Math.cos(a) * (r + 1 + d), G + Math.sin(a) * (r + 1 + d) * 0.3, d ? 5 : 6, sk); }
        F.glow(CX, G, r + 8, gold, 0.55 * sk, (r + 8) * 0.34);
        // a thread of light flickers up out of the middle just before the column
        if (t > HIT - 0.2 && t < HIT && Math.floor(t * 30) % 2 === 0) F.line(CX, G - 1, CX, G - 50 * smooth(HIT - 0.2, HIT, t), 5, 0.7);
      }
      // motes drawn up out of the floor around the seal
      for (const m of motes) { const tt = t - m.t0; if (tt < 0 || t > HIT + 0.05) continue; const x = CX + Math.cos(m.a) * m.r * (1 - 0.4 * tt), y = G + Math.sin(m.a) * m.r * 0.3 - m.v * tt; if (y < 6) continue; F.px(x, y, tt < 0.15 ? 6 : 4, clamp(1.6 - tt * 2)); }
      // the column
      const hw = half(t);
      if (hw > 0.4) {
        const top = TOP + 4 * (1 - smooth(HIT, HIT + 0.12, t)), fade = (y) => clamp((y - top) / 34);  // the top dissolves into dither
        F.fill(CX - hw - 1, top, CX + hw + 1, G, (x, y) => {
          const u = Math.abs(x - CX) / hw; if (u > 1) return null;
          const k = fade(y) * (u > 0.8 ? 0.75 : 1);
          return [u < 0.32 ? 6 : u < 0.62 ? 5 : u < 0.86 ? 4 : 3, k];
        });
        F.glow(CX, (G + top) / 2, hw * 3 + 8, gold, 0.6 * hw / HW, (G - top) / 2 + 8);
        F.glow(CX, (G + top) / 2, hw + 2, white, 0.45 * hw / HW, (G - top) / 2);
        // streaks racing up inside it
        for (const s of streaks) { const tt = t - s.t0; if (tt < 0) continue; const y = G - 4 - s.v * tt; if (y - s.len < top + 6) continue; F.line(CX + s.x * hw * 0.5, y, CX + s.x * hw * 0.5, y - s.len, 6); }
      }
      // the flash at its foot and the ring that runs out along the floor
      const tt = t - HIT;
      if (tt >= 0) {
        F.glow(CX, G - 4, 26, cream, 1.2 * (1 - smooth(0, 0.25, tt)), 12);
        const rr = 10 + 30 * (1 - Math.exp(-6 * tt)), rk = 1 - smooth(0.05, 0.4, tt);
        if (rk > 0) for (let a = 0; a < TAU; a += 0.02) { F.px(CX + Math.cos(a) * rr, G + Math.sin(a) * rr * 0.28, rk > 0.55 ? 6 : 4, clamp(rk * 2)); F.px(CX + Math.cos(a) * (rr - 2), G + Math.sin(a) * (rr - 2) * 0.28, 2, clamp(rk * 1.4)); }
        for (const s of shards) { const k = 1 - tt / s.life; if (k <= 0 || s.y < 6) continue; F.line(s.px, s.py, s.x, s.y, k > 0.5 ? 5 : 3, clamp(k * 2)); F.px(s.x, s.y, 6, clamp(k * 2)); }
      }
      // it breaks into motes that rise and fade
      for (const m of rise) { const u = t - m.t0; if (u < 0 || u > m.life || m.y < 6) continue; const k = 1 - u / m.life, x = m.x + Math.sin(m.ph + u * 10) * 1.2; F.px(x, m.y, k > 0.6 ? 6 : k > 0.3 ? 5 : 3, clamp(k * 2)); if (k > 0.5) F.glow(x, m.y, 3, gold, 0.5 * k); }
    }
  };
}

// Ray from above (ELYVANE, the Priest's ult Kebangkitan), on each ally's feet, element white. A soft halo opens high above the
// ally and gathers light; a ray comes down out of it, narrow at the top and widening to the ground, with motes drifting down
// inside it. When it reaches the floor (frame 10, the heal tick) a pool of light spreads under the feet, a cross of light
// glints where it lands and small stars rise around the body. Then the ray fades from the top down and the pool sinks away.
function sinarTurun(rand, ramp) {
  const W = 72, H = 168, G = 150, CX = 36, HIT = 10 / FPS, TOPY = 24, DOWN = 0.36;
  const C = (i) => ramp[i].map((v) => v / 255), pale = C(4), mist = C(3), white = [1, 1, 1];
  const front = (t) => lerp(TOPY + 4, G, smooth(DOWN, HIT, t));                 // the ray's bottom, coming down
  const tail = (t) => lerp(TOPY + 2, G, smooth(HIT + 0.35, HIT + 0.85, t));      // its top, following down as it fades
  const width = (y) => 2.5 + 9 * clamp((y - TOPY) / (G - TOPY));                 // narrow at the top, wide at the floor
  const drops = [], stars = [];
  for (let k = 0; k < 30; k++) drops.push({ x: (rand() - 0.5) * 1.7, y0: TOPY + rand() * 40, v: 50 + rand() * 50, t0: DOWN + rand() * 0.7, life: 0.5 + rand() * 0.5 });
  [[-10, 14, 0.02], [9, 22, 0.08], [-5, 33, 0.14], [12, 38, 0.2], [-12, 28, 0.26], [3, 44, 0.32]].forEach((s) => stars.push({ x: CX + s[0], y: G - s[1], t0: HIT + s[2], life: 0.4 + rand() * 0.15 }));
  return {
    W, H, pivot: [CX, G],
    step() {},
    draw(F, t) {
      // the halo high above: an opening ring of light that gathers, then fades with the ray
      const hk = smooth(-0.12, 0.3, t) * (1 - smooth(HIT + 0.3, HIT + 0.7, t));
      if (hk > 0) {
        const r = 9 * smooth(-0.12, 0.35, t);
        for (let a = 0; a < TAU; a += 0.05) F.px(CX + Math.cos(a) * r, TOPY + Math.sin(a) * r * 0.32, Math.sin(a + t * 6) > 0 ? 6 : 4, hk);
        F.glow(CX, TOPY, r + 10, pale, 0.8 * hk, (r + 10) * 0.45);
        F.glow(CX, TOPY, r * 0.6 + 2, white, 0.6 * hk, 3);
      }
      // the ray
      const y1 = front(t), y0 = tail(t);
      if (t > DOWN && y1 - y0 > 2) {
        F.fill(CX - 12, y0, CX + 12, y1, (x, y) => {
          const w = width(y), u = Math.abs(x - CX) / w; if (u > 1) return null;
          const k = clamp((y - y0) / 14) * clamp((y1 - y) / 4 + 0.35);  // soft top as it fades, bright leading edge
          return [u < 0.26 ? 6 : u < 0.58 ? 5 : u < 0.84 ? 4 : 2, k * (u < 0.26 ? 0.8 : u < 0.84 ? 0.5 : 0.35)];  // see-through: the ally stays visible
        });
        F.glow(CX, (y0 + y1) / 2, 16, mist, 0.5, (y1 - y0) / 2 + 6);
        if (t < HIT) F.glow(CX, y1, 7, white, 0.9, 4);  // the bright tip coming down
        // motes drifting down inside it
        for (const d of drops) { const u = t - d.t0; if (u < 0 || u > d.life) continue; const y = d.y0 + d.v * u; if (y > y1 - 2 || y < y0 + 2) continue; const k = 1 - u / d.life; F.px(CX + d.x * width(y) * 0.6, y, k > 0.5 ? 6 : 4, clamp(k * 2)); }
      }
      // it lands: a pool of light under the feet, a cross that glints, stars rising round the body
      const tt = t - HIT;
      if (tt >= 0) {
        const pk = 1 - smooth(0.15, 0.85, tt), pr = 6 + 14 * (1 - Math.exp(-7 * tt));
        if (pk > 0) {
          F.fill(CX - pr, G - pr * 0.3, CX + pr, G + pr * 0.3, (x, y) => { const d = Math.hypot((x - CX) / pr, (y - G) / (pr * 0.3)); return d > 1 ? null : [d < 0.45 ? 6 : d < 0.8 ? 5 : 3, pk * (d < 0.8 ? 0.9 : 0.6)]; });
          F.glow(CX, G - 2, pr + 10, pale, 0.9 * pk, (pr + 10) * 0.4);
        }
        const ck = 1 - smooth(0, 0.3, tt);
        if (ck > 0) { const L = 3 + 8 * smooth(0, 0.06, tt) * ck; F.line(CX - L, G - 3, CX + L, G - 3, 6, ck); F.line(CX, G - 3 - L * 1.4, CX, G - 3 + L * 0.5, 6, ck); F.glow(CX, G - 3, L + 4, white, 0.8 * ck); }
        for (const s of stars) {
          const u = t - s.t0; if (u < 0 || u > s.life) continue;
          const q = u / s.life, a = clamp((1 - q) * 2.2), y = s.y - u * 18, n = q < 0.25 ? 1 : 2 - (Math.floor(u * 15) % 2);
          for (let d = 1; d <= n; d++) { const c = d === n ? 4 : 5; F.px(s.x + d, y, c, a); F.px(s.x - d, y, c, a); F.px(s.x, y + d, c, a); F.px(s.x, y - d, c, a); }
          F.px(s.x, y, 6, a); F.glow(s.x, y, 3 + n, pale, 0.5 * a);
        }
      }
    }
  };
}

export const FORGE = {
  'fireball-blast': { make: fireballBlast, n: 21, seed: 11, onSolid: 0.25, q: 24 },
  'keris-batik': { make: kerisBatik, n: 12, seed: 3, onSolid: 0.3 },
  'wayang-gunungan': { make: wayangGunungan, n: 18, seed: 5, onSolid: 0 },
  'meteor-rain': { make: meteorRain, n: 21, seed: 21, onSolid: 0.25, q: 16 },
  'flash-cut': { make: flashCut, n: 14, seed: 13, onSolid: 0.3 },
  'arrow-rain': { make: arrowRain, n: 18, seed: 17, onSolid: 0.2 },
  'black-hole': { make: blackHole, n: 28, seed: 19, onSolid: 0, q: 16 },
  'level-up': { make: levelUp, n: 18, seed: 23, onSolid: 0.35, q: 16 },
  'pilar-cahaya': { make: pilarCahaya, n: 24, seed: 29, onSolid: 0.3, q: 16 },
  'sinar-turun': { make: sinarTurun, n: 24, seed: 31, onSolid: 0.3, q: 16 }
};

/* -> { png, json, frames } for a registry entry with lib 'spritelab': RGBA frames from the effect, the last two fading
   (the last one empty), cropped to the pixels used (+1 px), packed in a grid like the pixelfx renders. */
// a variant (VfxSheet registry, R.of) of an engine effect (engine/vfx.js): its frames drawn in the element's colours, facing
// right, each held round(ms / 67) sheet frames (at least 1), padded 1 px, then one empty frame (a one-shot ends empty).
// Its strikes are the first sheet frame of each engine frame with an event. -> { W, H, pivot, raw, hits }
function engineFrames(id, R) {
  const E = SE.Vfx.EFFECTS[R.of], el = SE.VfxSheet.RAMPS[R.element] || R.element, raw = [], hits = [];
  let W = 0, H = 0, pivot = null;
  E.frames.forEach((ms, f) => {
    const r = SE.Vfx.render(R.of, { element: el, size: R.size, dir: 'right', frame: f });
    if (pivot && (pivot[0] !== r.anchor.x + 1 || pivot[1] !== r.anchor.y + 1)) throw new Error(`${id}: ${R.of} moves its anchor`);
    W = r.w + 2; H = r.h + 2; pivot = [r.anchor.x + 1, r.anchor.y + 1];
    const d = new Uint8Array(W * H * 4);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w * 4; x++) d[((y + 1) * W + 1) * 4 + x] = r.data[y * r.w * 4 + x];
    if (r.events.length) hits.push(raw.length);
    for (let k = Math.max(1, Math.round(ms / STEP)); k > 0; k--) raw.push(d);
  });
  raw.push(new Uint8Array(W * H * 4));
  return { W, H, pivot, raw, hits: hits.length ? hits : [0] };  // no event (slash): it strikes on its first frame
}

export function forgeSheet(id) {
  const R = SE.VfxSheet.SHEETS[id], D = FORGE[id] || (R && FORGE[R.of]), engine = R && R.variant && SE.Vfx.EFFECTS[R.of];
  if (!R || R.lib !== 'spritelab' || !(D || engine)) throw new Error(`${id}: not an original sheet effect`);
  const hexRamp = SE.VfxSheet.ramp(R.element), ramp = hexRamp.map(hex);
  let W, H, pivot, n, raw = [], hits = new Set(R.hits), seed = 0;
  if (engine) { const e = engineFrames(id, R); ({ W, H, pivot, raw } = e); n = raw.length; hits = new Set(e.hits); }
  else {
    // a variant of one of ours (R.of) is drawn by that effect, with its seed, in the variant's ramp
    const fx = D.make(rng(D.seed), ramp); ({ W, H, pivot } = fx); n = D.n; seed = D.seed;
    let step = 0;
    for (let i = 0; i < n; i++) {
      const t = i / FPS;
      for (; step < i * SUB; step++) fx.step(DT, step * DT);
      const F = new Frame(W, H, ramp, i === n - 1 ? 0 : i === n - 2 ? 0.5 : 1);
      fx.draw(F, t, i);
      if (F.clip) throw new Error(`${id}: frame ${i} draws outside its ${W}x${H} canvas (at ${F.clip})`);
      raw.push(F.composite(D.onSolid, D.q));
    }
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
  const preset = R.skill ? SE.Skills.byId(R.skill) : { hitStop: 0, shake: { amp: 0, ms: 0 } };  // a UI sheet: no hit
  const json = {
    frames: raw.map((_, i) => ({ frame: { x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h }, duration: STEP, ...(hits.has(i) && { events: [{ type: R.hit, x: pv[0], y: pv[1] }] }) })),
    meta: {
      image: `${id}.png`, size: { w: SW, h: rows * h }, frameTags: [{ name: id, from: 0, to: n - 1, direction: 'forward' }],
      sheet: { fps: FPS, loop: false, frames: n, frameSize: [w, h], pivot: pv, columns: cols },
      spriteLab: {
        format: 'pixel-sprite-vfx-sheet', version: 1, element: R.element, skill: R.skill, ramp: hexRamp, hitStop: preset.hitStop, shake: { ...preset.shake },
        source: { lib: 'pixel-sprite-lab', generator: 'skills/pixel-sprite-lab/fx-forge.mjs', effect: id, seed, license: 'MIT' },
        ...(R.variant && { variant: { of: R.of, ...(R.size === 'S' && { size: 'S' }), name: R.variant.name, class: R.variant.class } }),
        sha1: sha1(png)
      }
    }
  };
  return { png, json, frames };
}
