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
  constructor(w, h, ramp, fade) { this.w = w; this.h = h; this.ci = new Int8Array(w * h).fill(-1); this.L = new Float32Array(w * h * 3); this.hi = new Int8Array(w * h).fill(-1); this.ha = new Float32Array(w * h); this.ramp = ramp; this.fade = fade; this.clip = false; }
  // haze: a translucent layer under the colour pixels (smoke), one ramp step per pixel, alpha laid over what is there
  haze(cx, cy, r, i, a) {
    a *= this.fade; if (a <= 0) return;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (d >= 1) continue;
      if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) { this.clip = this.clip || [x, y]; continue; }
      const p = y * this.w + x, k = a * Math.min(1, (1 - d) * 2.2);
      this.ha[p] = k + this.ha[p] * (1 - k); this.hi[p] = i;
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
  // -> straight-alpha RGBA. onSolid: how much light brightens a colour pixel. Translucent pixels in steps of 8, alpha < 12 dropped.
  composite(onSolid) {
    const out = new Uint8Array(this.w * this.h * 4), R = this.ramp;
    for (let p = 0; p < this.w * this.h; p++) {
      const o = p * 4, l = p * 3, i = this.ci[p];
      if (i >= 0) {
        for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(R[i][c] + this.L[l + c] * 255 * onSolid));
        out[o + 3] = 255;
        continue;
      }
      // light and haze: premultiplied colour = haze colour * its alpha + light; alpha = haze alpha + the light's strength
      const ha = this.hi[p] >= 0 ? this.ha[p] : 0, hc = ha ? R[this.hi[p]] : null;
      const P = [0, 1, 2].map((c) => (hc ? (hc[c] / 255) * ha : 0) + this.L[l + c]), m = Math.max(P[0], P[1], P[2]);
      const A = Math.min(1, ha + Math.max(this.L[l], this.L[l + 1], this.L[l + 2]) * (1 - ha));
      if (m <= 0 || A * 255 < 12) continue;
      for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(Math.min(1, P[c] / A) * 255 / 8) * 8);
      out[o + 3] = Math.min(248, Math.round(A * 255 / 8) * 8);
    }
    return out;
  }
}

/* ---------- the effects. Each: canvas w x h, pivot (ground or contact point), n frames, seed, onSolid, make(rand, ramp)
   -> { step(dt, t), draw(F, t, i) }. Ramp steps: 0..4 the element ramp dark -> light, 5 its core colour, 6 white. ---------- */

// Fireball, landing. A flame dome of hot cells that cool through the ramp, tongues of flame licking up from the ground,
// an ember fountain whose embers fall, lie on the ground and cool, cracks that glow and go dark, and dark smoke rolling out.
function fireballBlast(rand, ramp) {
  const S = 1.4, W = 216, G = 142, CX = 108, cells = [], embers = [], smoke = [], cracks = [], tongues = [];
  const heat = (T) => (T > 0.88 ? 6 : T > 0.68 ? 5 : T > 0.6 ? 4 : T > 0.44 ? 3 : T > 0.3 ? 2 : T > 0.15 ? 1 : 0);
  const yellow = ramp[5].map((v) => v / 255), orange = ramp[3].map((v) => v / 255), white = [1, 1, 1];
  for (let k = 0; k < 72; k++) {
    const a = -Math.PI * (0.1 + 0.8 * rand()), sp = (50 + rand() * 100) * S;
    cells.push({ x: CX + (rand() - 0.5) * 8 * S, y: G - (3 + rand() * 4) * S, vx: Math.cos(a) * sp * 0.95, vy: Math.sin(a) * sp, r0: (2.6 + rand() * 3.6) * S, life: 0.42 + rand() * 0.42, smoke: 0.35 + rand() * 0.35, age: -rand() * 0.07 });
  }
  for (let k = 0; k < 40; k++) {
    const a = -Math.PI * (0.14 + 0.72 * rand()), s = (90 + rand() * 90) * S;
    embers.push({ x: CX + (rand() - 0.5) * 10 * S, y: G - 6 * S, vx: Math.cos(a) * s * 0.55, vy: Math.sin(a) * s, age: -0.02 - rand() * 0.1, cool: 0.45 + rand() * 0.4, z: (rand() - 0.5) * 7 * S, down: -1, px: 0, py: 0 });
  }
  for (let k = 0; k < 8; k++) {
    const a = (k + rand() * 0.6) * TAU / 8, len = (15 + rand() * 13) * S, pts = [[0, 0]];
    for (let j = 1; j <= 5; j++) { const r = len * j / 5, b = a + (rand() - 0.5) * 0.5; pts.push([Math.cos(b) * r, Math.sin(b) * r * 0.3]); }
    cracks.push({ pts, len });
  }
  [-27, -18, -9, 0, 9, 18, 27].forEach((dx, k) => tongues.push({ x: CX + (dx * 1.15 + (rand() - 0.5) * 3) * S, h: (50 - Math.abs(dx) * 0.8) * (0.8 + rand() * 0.35) * S, w: (3.2 + rand() * 1.6) * S, ph: rand() * TAU, t0: 0.02 + Math.abs(dx) * 0.0015 + rand() * 0.04 }));
  for (let k = 0; k < 10; k++) smoke.push({ x: CX + (k % 2 ? 1 : -1) * (6 + rand() * 6) * S, y: G - 2, vx: (k % 2 ? 1 : -1) * (32 + rand() * 26) * S, vy: (-3 - rand() * 4) * S, r: (2.5 + rand() * 1.5) * S, t0: 0.08 + rand() * 0.08, life: 0.75 + rand() * 0.2, ground: true });
  for (let k = 0; k < 13; k++) smoke.push({ x: CX + (rand() - 0.5) * 30 * S, y: G - (18 + rand() * 18) * S, vx: (rand() - 0.5) * 14 * S, vy: (-14 - rand() * 10) * S, r: (2.5 + rand() * 2) * S, t0: 0.28 + rand() * 0.25, life: 0.55 + rand() * 0.25 });
  return {
    W, H: 176, pivot: [CX, G],
    step(dt) {
      for (const c of cells) { c.age += dt; if (c.age < 0) continue; c.x += c.vx * dt; c.y += c.vy * dt; const d = Math.exp((c.age < 0.16 ? -4.8 : -1.8) * dt); c.vx *= d; c.vy *= d; if (c.age > 0.1) c.vy -= (c.age > c.life ? 45 : 95) * S * dt; }
      for (const e of embers) {
        e.age += dt; if (e.age < 0) continue;
        e.px = e.x; e.py = e.y;
        if (e.down < 0) { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 300 * S * dt; e.vx *= Math.exp(-0.9 * dt); if (e.y >= G + e.z && e.vy > 0) { e.y = G + e.z; e.down = e.age; } }
      }
      for (const s of smoke) { if (s.t0 > 0) { s.t0 -= dt; continue; } s.age = (s.age || 0) + dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= Math.exp(-2.2 * dt); if (s.ground) s.vy -= 6 * S * dt; }
    },
    draw(F, t) {
      // scorch under everything, then smoke (behind the flames)
      F.ell(CX, G + 0.5, 24 * S, 4.6 * S, 0, smooth(0.06, 0.12, t) * (1 - smooth(0.6, 1.05, t)) * 0.95);
      for (const s of smoke) {
        if (s.t0 > 0) continue;
        const u = s.age / s.life; if (u >= 1) continue;
        const r = s.r * (1 + u * 1.1), a = (u < 0.15 ? u / 0.15 : 1) * (1 - u);
        F.haze(s.x, s.y, r, u < 0.2 ? 1 : 0, 0.8 * a);
      }
      // cracks: grow out from the hit, glow white-hot, then cool down the ramp and go dark
      for (const c of cracks) {
        const grow = smooth(0.02, 0.16, t), T = 1 - smooth(0.1, 0.95, t), seg = grow * (c.pts.length - 1);
        if (T <= 0.03) continue;
        for (let j = 0; j < Math.floor(seg); j++) {
          const p = c.pts[j], q = c.pts[j + 1];
          F.line(CX + p[0], G + p[1], CX + q[0], G + q[1], heat(T * (1 - j * 0.08)), clamp(T * 3));
          if (j % 2 === 0) F.glow(CX + q[0], G + q[1], 5 * S, orange, T * 0.25, 3 * S);
        }
      }
      // tongues: tapered flames that lick and sway, hot at the root
      for (const g of tongues) {
        const life = smooth(g.t0, g.t0 + 0.12, t) * (1 - smooth(0.32, 0.62, t)), h = g.h * life;
        if (h < 2) continue;
        F.fill(g.x - g.w - 8, G - h - 1, g.x + g.w + 8, G, (x, y) => {
          const u = (G - y) / h; if (u < 0 || u > 1) return null;
          const sway = Math.sin(u * 3.2 + t * 15 + g.ph) * u * 3.4 * S, hw = g.w * Math.pow(1 - u, 0.75) * (1 + 0.25 * Math.sin(u * 9 + t * 22 + g.ph));
          const dx = Math.abs(x - g.x - sway); if (dx > hw) return null;
          const T = (1 - u) * (0.7 + 0.2 * life) + (dx < hw * 0.4 ? 0.16 : 0);
          return [Math.min(5, heat(T)), clamp((1 - u) * 4 * life)];
        });
        F.glow(g.x, G - h * 0.4, h * 0.6, yellow, 0.18 * life);
      }
      // flame dome: cooler cells first, hot ones on top. Each cell is hotter at its centre, stepped down the ramp with
      // ordered dithering between steps; a cell that has burnt out turns into dark smoke that keeps rising and thins out
      const live = cells.filter((c) => c.age >= 0 && c.age < c.life + c.smoke).map((c) => ({ c, T: 1 - c.age / c.life })).sort((a, b) => a.T - b.T);
      for (const { c, T } of live) {
        const grow = Math.min(1, c.age / 0.1);
        if (T <= 0) {
          const u = -T * c.life / c.smoke;
          F.haze(c.x, c.y, c.r0 * (1.1 + u * 0.9), u < 0.15 ? 1 : 0, 0.75 * (1 - u));
          continue;
        }
        const r = c.r0 * (0.6 + 0.6 * grow) * (T < 0.3 ? 0.75 + T : 1);
        F.fill(c.x - r, c.y - r, c.x + r, c.y + r, (x, y) => {
          const d = Math.hypot(x - c.x, y - c.y) / r + (hash(x, y, c.r0) - 0.5) * 0.3; if (d > 1) return null;
          const j = (BAYER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)] / 16 - 0.5) * 0.14;
          return heat(T - 0.12 + (1 - d) * 0.3 + j);
        });
        if (T > 0.5) F.glow(c.x, c.y, r * 2.2, yellow, 0.14 * T);
      }
      // embers: a hot dot with a light streak while flying; on the ground they cool through the ramp
      for (const e of embers) {
        if (e.age < 0) continue;
        if (e.down < 0) {
          const T = 1 - e.age * 0.7;
          F.px(e.x, e.y, heat(T + 0.1));
          F.glow(e.x, e.y, 2.6, yellow, 0.35);
          F.glow((e.x + e.px) / 2, (e.y + e.py) / 2, 2.2, orange, 0.3);
        } else {
          const T = 1 - (e.age - e.down) / e.cool; if (T <= 0) continue;
          F.px(e.x, e.y, heat(T * 0.8 + 0.1), clamp(T * 3));
          if (T > 0.4) F.glow(e.x, e.y, 3 * S, orange, 0.25 * T, 2 * S);
        }
      }
      // the strike: a flat white flash on the ground, then a big warm light that fades
      if (t < 0.1) { F.ell(CX, G - 7 * S, 11 * S, 8 * S, 5); F.ell(CX - 1, G - 8 * S, 7 * S, 5.5 * S, 6); }
      F.glow(CX, G - 10 * S, 46 * S, yellow, 1.1 * (1 - smooth(0, 0.14, t)), 30 * S);
      F.glow(CX, G - 16 * S, 58 * S, yellow, 0.7 * (1 - smooth(0.05, 0.6, t)), 34 * S);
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
  // parang: diagonal bands of slanted S hooks in dark soga on cream, divided by a soga line with mlinjon dots; drawn at 3x3
  // samples per pixel and the step most samples land on is kept, so the hooks stay whole at 1:1
  function parang0(x, y) {
    const u = (x - y) / Math.SQRT2, v = (x + y) / Math.SQRT2, P = 12, L = 12;
    const band = Math.floor(u / P), uc = u - band * P - P / 2, vv = v + band * L * 0.5;
    if (Math.abs(uc) > P / 2 - 1.5) return Math.abs(uc) > P / 2 - 0.7 ? 1 : (((Math.floor(vv / 2.2) % 2) + 2) % 2 ? 3 : 5);
    const ph = ((vv % L) + L) % L, q = Math.abs(uc - 3 * Math.sin(ph / L * TAU));
    return ph < 1.4 ? 5 : q < 1.5 ? 0 : q < 2.4 ? 3 : 5;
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
  'fireball-blast': { make: fireballBlast, n: 19, seed: 11, onSolid: 0.45 },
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
    raw.push(F.composite(D.onSolid));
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
