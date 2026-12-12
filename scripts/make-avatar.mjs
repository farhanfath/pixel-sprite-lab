// Pixel Sprite Lab: scripts/make-avatar.mjs
// A larger bust portrait (80x80) for avatars, profile pictures and logos, drawn with the engine's own
// canvas (materials, automatic shading, ambient occlusion, selective outline). Pure pixels, no anti-aliasing.
// Reads the same character JSON as export-sheet.mjs. Supported: top.style flannel or tee (other tops are drawn
// as a plain tee), hair.style textured, crop, frenchcrop, quiff or comma (others fall back to crop), acc watch and sling,
// face v1, v2 or v3 (see BUST_FACES; default v1).
// Usage: node scripts/make-avatar.mjs --chars <file.json> --out <dir> [--bg #rrggbb]
// Per character it writes, scaled only by whole numbers (nearest neighbour):
//   <id>/avatar-80.png (native), avatar-400.png (5x), avatar-400-bg.png (5x on a solid colour),
//   avatar-512.png (6x, centred), avatar-256.png (3x, centred), logo.png + logo-8x.png (bust trimmed to its pixels),
//   wave-80.png (waving pose), favicon-16/32/48.png and favicon.ico (head of the 32x48 sprite at 1x/2x/3x).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { loadChars } from '../skills/pixel-sprite-lab/export-sheet.mjs';

const require = createRequire(import.meta.url);
const SE = require('../skills/pixel-sprite-lab/engine/node-load.cjs');
const { Image, encodePNG } = SE.Atlas;
export const BUST = 80;

const col = (v, table, fb) => (!v ? fb : table && table[v] ? table[v] : v);

function defMats(cv, P) {
  const PAL = SE.PAL, c = P.colors || {};
  const skin = col(P.skin, PAL.skin, PAL.skin.sawo), hair = col(P.hair.color, PAL.hair, PAL.hair.hitam);
  cv.def('skin', skin, { tint: '#6b2f45', ol: 0.34 });
  cv.def('blush', SE.mixHex(skin, '#ff6f86', 0.32));
  cv.def('hair', hair);
  cv.def('fade', SE.mixHex(hair, skin, 0.45));
  cv.def('eye', col(P.eye, PAL.eye, PAL.eye.cokelat));
  cv.def('white', '#f6f1e8');
  cv.def('mouth', '#7a2f38');
  cv.def('tongue', '#d0606a');
  cv.def('top', col(P.top.color, PAL.cloth));
  cv.def('top2', col(P.top.color2, PAL.cloth, '#25212a'));
  cv.def('shirt', col(P.top.shirt, PAL.cloth, '#eeeae2'));
  cv.def('bag', col(c.bag, PAL.cloth, '#5a5866'));
  cv.def('metal', '#c9c6c0');
  cv.def('gear', '#3d404b');
  cv.def('accent', col(P.accent, PAL.team, '#d9a441'));
}

/* ---------- hair ---------- */
// Per style: dome [cy, ry] of the volume ellipse, the forehead hairline line(x), extra shapes, faded sides,
// dark strand strokes [x, y, dx per 3 rows, length], highlight pixels, and an optional after() pass.
const tidyQuiff = (mk) => mk.ell(36, 10.5, 10, 2.6);
const BUST_HAIR = {
  textured: {
    dome: [24.5, 16.5],
    line: (x) => 22 + [0, 1, 2, 1, 0, 1, 3, 1][x % 8],
    // thick clumps standing up along the crown, with small blunt tips
    extra: (mk) => {
      [[23, 12, 4, 4], [28, 8.5, 4.2, 4], [34, 6.5, 4.4, 4], [40, 6, 4.4, 4], [46, 6.5, 4.4, 4], [52, 8.5, 4.2, 4], [57, 12, 4, 4]]
        .forEach(([x, y, rx, ry]) => mk.ell(x, y, rx, ry));
      [[27, 5.5], [33, 3.5], [39, 3], [45, 3.5], [51, 5.5]].forEach(([x, y]) => mk.poly([[x - 2, y + 3], [x + 0.5, y - 0.5], [x + 2.5, y + 3]]));
    },
    strokes: [[25, 11, -1, 5], [31, 6, -1, 7], [37, 5, 0, 7], [43, 5, 1, 7], [49, 6, 1, 7], [55, 10, 1, 5], [28, 16, -1, 4], [34, 13, 0, 5], [40, 12, 0, 5], [46, 13, 1, 5], [52, 16, 1, 4], [31, 20, 0, 3], [43, 19, 0, 3], [49, 20, 1, 3]],
    hl: [[26, 7], [27, 8], [28, 7], [32, 4], [33, 4], [34, 5], [38, 3], [39, 3], [22, 12], [23, 11], [29, 11], [30, 12], [35, 9], [36, 10], [44, 4], [45, 4]],
    // fringe strands falling onto the forehead
    after: (cv) => [[31, 25], [32, 26], [46, 25], [47, 26], [39, 24]].forEach(([x, y]) => cv.dot(x, y, 'hair', 2))
  },
  crop: {
    dome: [25, 15.5], fade: true,
    line: (x) => (x < 31 || x > 50 ? 23 : 22 + ((x - 31) % 6 === 0 ? 1 : 0)),
    extra: tidyQuiff,  // a smooth lift at the front-left
    strokes: [[27, 14, 1, 4], [33, 12, 1, 4], [39, 11, 1, 5], [45, 12, 1, 4], [51, 14, 1, 4], [30, 18, 1, 3], [42, 17, 1, 3], [48, 18, 1, 3]],
    hl: [[28, 11], [29, 11], [30, 10], [31, 10], [32, 10], [26, 13], [27, 12], [36, 9], [37, 9]]
  },
  // flat textured top, blunt fringe low on the forehead, faded sides
  frenchcrop: {
    dome: [25.5, 15], fade: true,
    line: (x) => 25 - [0, 1, 0, 0, 1, 0, 0, 0][x % 8],
    extra: (mk) => mk.rrect(24, 10, 32, 8, 3),
    strokes: [27, 30, 33, 36, 39, 42, 45, 48, 51].map((x, i) => [x, 20 + (i % 2), 0, 4]),
    hl: [[27, 12], [28, 11], [29, 11], [30, 11], [31, 11], [33, 11], [34, 11], [35, 11], [36, 11], [26, 13]],
    after: (cv) => { for (let y = 12; y < 19; y++) for (let x = 25; x < 56; x++) if ((x * 3 + y * 5) % 7 === 0 && cv.matAt(x, y) === 'hair') cv.shade(x, y, -1, 'hair'); }
  },
  // short sides, the front swept up and back into a low quiff, forehead open. Drawn after the 32x48 sprite:
  // flat-topped lift front-left, a shoulder where it sweeps back on the right, stacked light arcs on top
  quiff: {
    dome: [26, 14], fade: true,
    line: (x) => (x >= 29 && x <= 50 ? 21 : x >= 26 && x <= 53 ? 23 : 25),
    extra: (mk) => mk.poly([[20, 22], [20, 13], [22, 9.5], [25, 6.5], [28.5, 4.5], [31, 3], [43.5, 3], [47, 4.5], [49.5, 7], [50.5, 8.5], [56, 8.5], [59, 10.5], [60, 13], [60, 22]]),
    // strands combed up and back to the right, between the light bands and the hairline
    strokes: [[34, 12, -3, 7], [40, 12, -3, 7], [46, 12, -3, 7], [52, 11, -3, 7], [57, 12, -2, 5]],
    hl: [],
    after: (cv) => {
      // two broad light bands arcing over the lift, the sprite's grey streaks at 2.2x
      const band = (pts) => pts.forEach(([x0, x1, y]) => { for (let x = x0; x <= x1; x++) cv.dot(x, y, 'hair', 4, true); });
      band([[32, 42, 5], [31, 43, 6], [28, 31, 7], [27, 30, 8], [25, 26, 9], [24, 25, 10], [23, 23, 11], [22, 22, 12]]);
      band([[33, 42, 10], [32, 42, 11], [28, 31, 12], [27, 30, 13], [53, 55, 11], [52, 54, 12], [47, 48, 8]]);
      // dark band under the front lift, along the hairline
      for (let x = 25; x <= 54; x++) for (const y of [18, 19, 20, 21, 22]) if (cv.matAt(x, y) === 'hair' && cv.matAt(x, y + 1) === 'skin') { cv.shade(x, y, -2, 'hair'); cv.shade(x, y - 1, -1, 'hair'); }
    }
  },
  // fringe swept to screen left from a part on the right, its tip curling in like a comma
  comma: {
    dome: [24.5, 16], fade: true,
    line: (x) => (x <= 34 ? 25 : x <= 46 ? 25 - Math.round((x - 34) / 3) : 22),
    extra: (mk) => mk.path([[47, 15], [38, 18.5], [32, 22], [29.5, 25], [30.5, 27.5], [33, 27.5], [34, 25.5]], 2),
    strokes: [[44, 12, -2, 7], [38, 12, -2, 8], [33, 14, -2, 7], [52, 14, -1, 5], [42, 18, -2, 4]],
    hl: [[30, 10], [31, 10], [32, 9], [33, 9], [34, 9], [27, 12], [28, 11], [31, 21], [32, 20], [34, 19], [29, 25], [30, 26]],
    after: (cv) => { for (let y = 11; y < 22; y++) { cv.shade(48, y, -1, 'hair'); cv.shade(49, y, 1, 'hair'); } }
  }
};
export const BUST_HAIR_STYLES = Object.keys(BUST_HAIR);

function drawHair(cv, P) {
  const st = BUST_HAIR[P.hair.style] || BUST_HAIR.crop;
  const mk = cv.mask();
  // dome (thick volume above the skull)
  mk.ell(40, st.dome[0], 21, st.dome[1]);
  mk.clipY(-99, 29);
  // short sides above the ears + sideburns
  mk.rect(20, 20, 5, 9).rect(55, 20, 5, 9).rect(21, 29, 3, 4).rect(56, 29, 3, 4);
  // forehead: cut the face window below the hairline
  mk.cut();
  for (let x = 25; x <= 55; x++) mk.vline(x, st.line(x), 40);
  mk.add();
  st.extra(mk);
  cv.commit(mk, 'hair', { hi: 'tl', sh: 'br' });
  // short sides sit in the shade of the volume above
  for (let y = 20; y < 33; y++) for (const x of [20, 21, 22, 23, 24, 55, 56, 57, 58, 59]) if (cv.matAt(x, y) === 'hair') cv.shade(x, y, -1, 'hair');
  if (st.fade) {
    // faded sides: flat blocks, dark hair above, one fade tone at the sideburn (no dither, it reads as a pattern)
    for (let y = 22; y <= 32; y++) for (const x0 of [19, 55]) for (let x = x0; x < x0 + 6; x++)
      if (cv.matAt(x, y) === 'hair') { if (y > 27) cv.dot(x, y, 'fade', 2, true); else cv.dot(x, y, 'hair', 1, true); }
  }
  // texture: dark strand strokes + light tips, deterministic
  st.strokes.forEach(([x, y, dx, n]) => {
    for (let i = 0; i < n; i++) cv.shade(x + Math.round(dx * i / 3), y + i, -1, 'hair');
  });
  // highlight ring (light from the top left)
  st.hl.forEach(([x, y]) => cv.shade(x, y, 1, 'hair'));
  if (st.after) st.after(cv);
}

/* ---------- face ---------- */
// The face follows the 32x48 sprite at about 2.2x: big eyes (dark upper lid, white on the outer side, a light
// glint top-left of the iris), short straight brows, one-pixel nose, small closed smile. Faces (P.face):
// v1 closed smile as on the sprite (default), v2 a slightly wider smile, lips parted, no teeth,
// v3 the v1 smile with a bolder brow and a lash flick at the outer corner.
// Eye grids, screen-left eye (outer corner left); '#' lid, 'W'/'w' white, '1'-'3' iris, 'H' glint, '.' skin untouched.
const EYE = ['#######', 'WWWH111', 'WWWH112', 'WWw1122', 'ww12233', '.w2333.'];
const SMILE = [[35, 38, 1, 3], [44, 38, 1, 3], [36, 39, 1, 2], [43, 39, 1, 2], [37, 40, 6, 1]];
export const BUST_FACES = {
  v1: { brow: [[27, 25, 33, 25], [28, 26, 33, 26]], mouth: SMILE },
  v2: { brow: [[27, 25, 33, 25], [28, 26, 33, 26]], mouth: [[33, 37, 1, 2], [46, 37, 1, 2], [34, 38, 2, 1], [44, 38, 2, 1], [36, 39, 8, 0], [37, 40, 6, 0], [39, 40, 2, 2, 'tongue'], [38, 41, 4, 1]] },
  v3: { brow: [[27, 25, 34, 24], [27, 26, 34, 25], [28, 27, 32, 27]], lash: true, mouth: SMILE }
};
function drawFace(cv, P, o) {
  const F = BUST_FACES[P.face] || BUST_FACES.v1, mirror = (x) => 79 - x;
  // brows: hair coloured, [x0, y0, x1, y1] lines on the left, mirrored on the right
  F.brow.forEach(([x0, y0, x1, y1], row) => {
    for (let x = x0; x <= x1; x++) {
      const y = Math.round(y0 + (y1 - y0) * (x - x0) / Math.max(1, x1 - x0)), lv = row ? 1 : 2;
      cv.dot(x, y, 'hair', lv); cv.dot(mirror(x), y, 'hair', lv);
    }
  });
  const X0 = 28, Y0 = 29;
  if (o.blink) {
    // happy closed eyes: upward arcs
    for (const m of [(x) => x, mirror]) { cv.dot(m(X0), 32, 'eye', 0); cv.hdots(Math.min(m(X0 + 1), m(X0 + 5)), Math.max(m(X0 + 1), m(X0 + 5)), 31, 'eye', 0); cv.dot(m(X0 + 6), 32, 'eye', 0); }
  } else {
    const MAT = { '#': ['eye', 0], W: ['white', 4], w: ['white', 2], H: ['white', 4], 1: ['eye', 1], 2: ['eye', 2], 3: ['eye', 3] };
    const iris = EYE[1].indexOf('H');
    EYE.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return;
      cv.dot(X0 + i, Y0 + j, ...MAT[c]);
      // right eye: mirrored, but the glint stays top-left of the iris (light from the top left)
      cv.dot(mirror(X0 + i), Y0 + j, ...MAT[c === 'H' ? '1' : c]);
    }));
    EYE.forEach((row, j) => { if (row[iris] === 'H') cv.dot(mirror(X0 + row.length - 1), Y0 + j, 'white', 4); });
    if (F.lash) for (const m of [(x) => x, mirror]) { cv.dot(m(X0 - 1), Y0, 'eye', 0); cv.dot(m(X0 - 2), Y0 - 1, 'eye', 0); }
  }
  // nose: one shaded pixel pair like the sprite's
  cv.dot(40, 35, 'skin', 2); cv.dot(40, 36, 'skin', 1);
  // mouth: [x, y, length, level, material] runs
  F.mouth.forEach(([x, y, n, lv, mat = 'mouth']) => cv.hdots(x, x + n - 1, y, mat, lv));
}

/* ---------- clothes ---------- */
function torsoMask(cv) { return cv.mask().rrect(8, 52, 64, 40, 13); }

function drawClothes(cv, P, o) {
  const flannel = P.top.style === 'flannel', open = flannel && P.top.open !== false;
  const shirtMat = flannel ? 'shirt' : 'top';
  cv.commit(torsoMask(cv), shirtMat, { hi: 'top', sh: 'br' });
  // crew neck of the tee
  if (!flannel || open) { cv.hdots(35, 45, 52, shirtMat, 1); cv.hdots(34, 46, 53, shirtMat, 2); cv.dot(34, 52, shirtMat, 1); cv.dot(46, 52, shirtMat, 1); }
  if (flannel) {
    const mk = torsoMask(cv);
    if (open) mk.cut().poly([[32.5, 50], [47.5, 50], [45, 81], [35, 81]]);
    cv.commit(mk, 'top', { hi: 'top', sh: 'br' });
    if (open) {
      // panel edges: left catches the light, right falls into shadow
      for (let y = 56; y < 80; y++) { const k = (y - 50) * 2.5 / 31; cv.dot(Math.round(32.5 + k), y, 'top', 4, true); cv.dot(Math.round(46.5 - k), y, 'top', 2, true); }
      // collar lying open
      const cl = cv.mask().poly([[26, 52], [33, 50], [37, 61], [33, 59], [30, 56]]), cr = cv.mask().poly([[54, 52], [47, 50], [43, 61], [47, 59], [50, 56]]);
      cv.commit(cl, 'top', { hi: 'tl', sh: 'br' }); cv.commit(cr, 'top', { hi: 'tl', sh: 'br', dl: -1 });
    } else {
      // buttoned: shirt collar points + placket and buttons
      const cl = cv.mask().poly([[31, 50], [40, 53], [37, 60]]), cr = cv.mask().poly([[49, 50], [40, 53], [43, 60]]);
      cv.commit(cl, 'top', { hi: 'tl', sh: 'br' }); cv.commit(cr, 'top', { hi: 'tl', sh: 'br', dl: -1 });
      cv.vdots(40, 59, 79, 'top', 1, true);
      [63, 70, 77].forEach((y) => { cv.dot(41, y, 'white', 3); cv.dot(41, y + 1, 'white', 2); });
    }
    // chest pockets with flaps
    [[18, 63], [50, 63]].forEach(([x, y]) => { cv.hdots(x, x + 9, y, 'top', 1, true); cv.hdots(x + 1, x + 8, y + 1, 'top', 4, true); cv.vdots(x, y + 1, y + 8, 'top', 2, true); cv.vdots(x + 9, y + 1, y + 8, 'top', 2, true); });
  }
  // arm seams (arms hang along the sides)
  for (let y = 60; y < 80; y++) { cv.shade(16, y, -1); cv.shade(63, y, -1); }
  // fabric folds
  [[22, 74], [23, 75], [57, 73], [56, 74], [58, 76]].forEach(([x, y]) => cv.shade(x, y, -1));
}

function drawSling(cv) {
  // strap from the character's LEFT shoulder (screen right) across the chest, down to the right hip
  const s = cv.mask().seg(58, 51, 21, 81, 3.4);
  cv.commit(s, 'bag', { hi: 'tl', sh: 'br' });
  for (let i = 0; i < 14; i++) cv.dot(56 - i * 2.47, 52.6 + i * 2, 'bag', 4, true);
  // buckle
  cv.commit(cv.mask().rect(37, 64, 5, 4), 'metal', { hi: 'tl', sh: 'br' });
  cv.hdots(38, 40, 65, 'gear', 2);
}

// arm for the wave: the character's LEFT arm, raised beside the head (screen right)
const WAVE = [
  { elbow: [71, 58], wrist: [70, 41], hand: [70, 35] },
  { elbow: [71, 58], wrist: [73, 42], hand: [74, 36] }
];
function drawWaveArm(cv, P, f) {
  const a = WAVE[f % WAVE.length];
  const roll = !!(P.top.sleeve && P.top.sleeve.roll);
  const sleeveMat = 'top';
  const sh = [61, 64];
  cv.commit(cv.mask().seg(sh[0], sh[1], a.elbow[0], a.elbow[1], 10).seg(a.elbow[0], a.elbow[1], a.wrist[0], a.wrist[1], 8), 'skin', { hi: 'l', sh: 'br' });
  // hand: palm towards the viewer, four fingers + thumb
  const hx = a.hand[0], hy = a.hand[1];
  const h = cv.mask().rrect(hx - 4, hy - 3, 8, 8, 3)
    .rect(hx - 4, hy - 7, 2, 5).rect(hx - 2, hy - 8, 2, 6).rect(hx, hy - 8, 2, 6).rect(hx + 2, hy - 7, 2, 5)
    .rect(hx - 6, hy, 3, 2);
  cv.commit(h, 'skin', { hi: 'tl', sh: 'br' });
  // gaps between the fingers + palm crease
  [[-2, -7], [-2, -6], [-2, -5], [0, -7], [0, -6], [0, -5], [2, -6], [2, -5]].forEach(([dx, dy]) => cv.dot(hx + dx, hy + dy, 'skin', 1));
  cv.hdots(hx - 2, hx + 1, hy + 1, 'skin', 2);
  // sleeve: full to the wrist, or rolled to just below the elbow
  const ex = a.elbow, wx = a.wrist, t = roll ? 0.02 : 0.82;
  const cuff = [ex[0] + (wx[0] - ex[0]) * t, ex[1] + (wx[1] - ex[1]) * t];
  cv.commit(cv.mask().seg(sh[0], sh[1], ex[0], ex[1], 11).seg(ex[0], ex[1], cuff[0], cuff[1], 9.4), sleeveMat, { hi: 'l', sh: 'br' });
  if (roll) {
    const rb = cv.mask().seg(cuff[0], cuff[1] + 1.5, cuff[0] + (wx[0] - ex[0]) * 0.1, cuff[1] - 1.5, 10.4);
    cv.commit(rb, sleeveMat, { lv: 3, cast: false });
    for (let dx = -6; dx <= 6; dx++) cv.shade(Math.round(cuff[0] + dx), Math.round(cuff[1] + 2), -2, sleeveMat);
  }
  return a;
}
function drawWatch(cv, a) {
  // watch on the left wrist, just below the hand
  const x = Math.round(a.wrist[0]), y = Math.round(a.wrist[1]) + 1;
  cv.commit(cv.mask().rect(x - 4, y, 9, 3), 'gear', { hi: 'top', sh: 'br' });
  cv.commit(cv.mask().rrect(x - 2, y - 1, 5, 5, 1), 'metal', { hi: 'tl', sh: 'br' });
  cv.dot(x, y + 1, 'gear', 2); cv.dot(x + 1, y + 1, 'accent', 4);
}

// block-sized check measured from the body (dy = breathing offset) so it moves with the bust
function buffalo(cv, block, dy) {
  cv.patternMat('top', 'top2', (x, y) => (Math.floor(x / block) + Math.floor((y - dy + 80) / block)) % 2 === 1);
  const b = cv.mi('top2');
  for (let i = 0; i < cv.m.length; i++) if (cv.m[i] === b && cv.l[i] === 4) cv.l[i] = 3;
}

// renderBust(preset, { pose: 'idle' | 'wave', frame }) -> { w, h, data }
export function renderBust(P, o = {}) {
  const cv = new SE.Canvas(BUST, BUST);
  defMats(cv, P);
  const pose = o.pose || 'idle', f = o.frame || 0;
  const acc = P.acc || [];
  const bob = pose === 'idle' && f === 1 ? 1 : 0;
  cv.oy = bob;
  drawClothes(cv, P, o);
  if (acc.includes('sling')) drawSling(cv);
  // neck + head
  cv.commit(cv.mask().rect(35, 43, 10, 11), 'skin', { lv: 2 });
  cv.hdots(35, 44, 46, 'skin', 1, true);
  const ears = cv.mask().rrect(18, 29, 5, 8, 2).rrect(57, 29, 5, 8, 2);
  cv.commit(ears, 'skin', { hi: 'none', sh: 'b' });
  cv.vdots(20, 31, 34, 'skin', 2); cv.vdots(59, 31, 34, 'skin', 2);
  cv.commit(cv.mask().rrect(22, 12, 36, 32, 14).rrect(23, 24, 34, 22, 11), 'skin', { hi: 'tl', sh: 'br' });
  drawFace(cv, P, { blink: pose === 'idle' && f === 3 });
  drawHair(cv, P);
  if (pose === 'wave') {
    cv.oy = 0;
    const a = drawWaveArm(cv, P, f);
    if (acc.includes('watch')) drawWatch(cv, a);
  }
  if (P.top.style === 'flannel') buffalo(cv, 4, bob);
  cv.oy = 0;
  return { w: BUST, h: BUST, data: cv.render() };
}
export const BUST_FRAMES = { idle: [700, 450, 700, 130], wave: [260, 260] };

/* ---------- output helpers ---------- */
export const png = (img) => Buffer.from(encodePNG(img.w, img.h, img.data, (b) => zlib.deflateSync(b, { level: 9 })));
export function scaled(r, k, W = r.w * k, H = r.h * k, bg) {
  const out = new Image(W, H, bg);
  out.blit(r.data, r.w, r.h, Math.floor((W - r.w * k) / 2), Math.floor((H - r.h * k) / 2), k);
  return out;
}
export function trim(r) {
  let x0 = r.w, y0 = r.h, x1 = -1, y1 = -1;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.data[(y * r.w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const out = new Image(x1 - x0 + 1, y1 - y0 + 1);
  out.blit(r.data, r.w, r.h, -x0, -y0, 1);
  return out;
}
// ICO holding PNG entries (one per size)
export function ico(entries) {
  const head = Buffer.alloc(6 + 16 * entries.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(entries.length, 4);
  let off = head.length;
  entries.forEach(([size, buf], i) => {
    const e = 6 + 16 * i;
    head[e] = size >= 256 ? 0 : size; head[e + 1] = size >= 256 ? 0 : size; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(off, e + 12); off += buf.length;
  });
  return Buffer.concat([head, ...entries.map((e) => e[1])]);
}
// favicon: the head of the 32x48 sprite at 1x/2x/3x, from the top of the hair down to the mouth and as wide as the hair
// (ears left out). When that is over 16 px (a tall quiff, wide hair) rows are dropped from inside the hair and columns
// in mirrored pairs, the most alike first, so no hair is cut off and the face stays whole and symmetric
export function faviconHead(P) {
  const r = SE.renderCharacter(P, { size: 'L', pose: 'idle', dir: 'down', frame: 0 }), M = SE.METRICS.L;
  const px = (x, y) => (x < 0 || y < 0 || x >= r.w || y >= r.h ? [0, 0, 0, 0] : r.data.subarray((y * r.w + x) * 4, (y * r.w + x) * 4 + 4));
  let top = 0; while (top < M.browY && !Array.from({ length: r.w }, (_, x) => px(x, top)[3]).some(Boolean)) top++;
  let x0 = M.cx, x1 = M.cx - 1;
  for (let y = top; y < M.browY - 1; y++) for (let x = 0; x < r.w; x++) if (px(x, y)[3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const h = Math.max(16, M.mouthY - top + 1), w = Math.max(16, x1 - x0 + 1);
  const rows = Array.from({ length: h }, (_, i) => M.mouthY - h + 1 + i);
  const cols = Array.from({ length: w }, (_, i) => Math.round((x0 + x1 + 1 - w) / 2) + i);
  const line = (a, b, other, at) => other.reduce((s, o) => s + at(a, o).reduce((t, v, k) => t + Math.abs(v - at(b, o)[k]), 0), 0);
  const rowDiff = (i) => line(rows[i], rows[i + 1], cols, (y, x) => px(x, y));
  const colDiff = (i) => line(cols[i], cols[i + 1], rows, (x, y) => px(x, y));
  const best = (from, to, cost) => { let b = from; for (let i = from; i <= to; i++) if (cost(i) < cost(b)) b = i; return b; };
  while (rows.length > 16) {  // inside the hair only: between its outline row and the brows
    const last = rows.indexOf(M.browY) - 2;
    rows.splice(best(1, Math.max(1, last), rowDiff) + 1, 1);
  }
  while (cols.length > 16) {
    const n = cols.length;
    if (n - 16 === 1) { cols.splice(best(1, n - 3, colDiff) + 1, 1); continue; }
    const k = best(1, Math.floor(n / 2) - 2, (i) => colDiff(i) + colDiff(n - 2 - i));  // drop col i+1 and its mirror n-2-i
    cols.splice(n - 2 - k, 1); cols.splice(k + 1, 1);
  }
  const out = new Image(16, 16);
  rows.forEach((y, j) => cols.forEach((x, i) => out.data.set(px(x, y), (j * 16 + i) * 4)));
  return out;
}

export function writeAvatar(P, dir, bgHex) {
  const bg = [...SE.color.hex2rgb(bgHex), 255];
  const idle = renderBust(P), wave = renderBust(P, { pose: 'wave', frame: 0 }), head = faviconHead(P), logo = trim(idle);
  const files = {
    'avatar-80.png': idle, 'avatar-400.png': scaled(idle, 5), 'avatar-400-bg.png': scaled(idle, 5, 400, 400, bg),
    'avatar-512.png': scaled(idle, 6, 512, 512), 'avatar-256.png': scaled(idle, 3, 256, 256),
    'logo.png': logo, 'logo-8x.png': scaled(logo, 8), 'wave-80.png': wave, 'wave-400.png': scaled(wave, 5),
    'favicon-16.png': head, 'favicon-32.png': scaled(head, 2), 'favicon-48.png': scaled(head, 3)
  };
  fs.mkdirSync(dir, { recursive: true });
  const bufs = {};
  for (const [rel, img] of Object.entries(files)) { bufs[rel] = png(img); fs.writeFileSync(path.join(dir, rel), bufs[rel]); }
  fs.writeFileSync(path.join(dir, 'favicon.ico'), ico([[16, bufs['favicon-16.png']], [32, bufs['favicon-32.png']], [48, bufs['favicon-48.png']]]));
  // self-check: sizes on disk and pixels drawn
  const want = { 'avatar-80.png': 80, 'avatar-400.png': 400, 'avatar-400-bg.png': 400, 'avatar-512.png': 512, 'avatar-256.png': 256, 'favicon-32.png': 32, 'favicon-48.png': 48 };
  for (const [rel, s] of Object.entries(want)) {
    const b = fs.readFileSync(path.join(dir, rel));
    assert.equal(b.readUInt32BE(16), s, rel); assert.equal(b.readUInt32BE(20), s, rel);
  }
  assert.ok(idle.data.some((v, i) => i % 4 === 3 && v === 255), 'bust is empty');
  assert.equal(fs.readFileSync(path.join(dir, 'favicon.ico')).readUInt16LE(4), 3);
  return Object.keys(files).concat('favicon.ico');
}

function main(argv) {
  let chars = null, out = path.resolve('avatar'), bg = '#efe4cf';
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = argv[i + 1];
    if (a === '--chars' && v) { chars = path.resolve(v); i++; } else if (a === '--out' && v) { out = path.resolve(v); i++; } else if (a === '--bg' && v) { bg = v; i++; }
    else { console.error(`Unknown or incomplete argument: ${a}\nUsage: node scripts/make-avatar.mjs --chars <file.json> --out <dir> [--bg #rrggbb]`); return 2; }
  }
  if (!chars) { console.error('--chars is required'); return 2; }
  const list = loadChars(chars);
  for (const p of list) { const files = writeAvatar(p, path.join(out, p.id), bg); console.log(`${p.id}: ${files.length} files -> ${path.relative(process.cwd(), path.join(out, p.id))}`); }
  return 0;
}
const isMain = process.argv[1] && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) process.exitCode = main(process.argv.slice(2));
