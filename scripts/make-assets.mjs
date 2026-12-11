// Pixel Sprite Lab: scripts/make-assets.mjs (npm run assets)
// Renders the page's favicon, apple-touch-icon and social preview image with the engine itself.
// Writes favicon.ico (root), assets/favicon-32.png, assets/apple-touch-icon.png, assets/og.png.
// No dependencies: PNGs come from the engine's own encoder with Node's zlib.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const SE = require('../skills/pixel-sprite-lab/engine/node-load.cjs');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Image, encodePNG } = SE.Atlas;

const BG = [29, 25, 30];          // --bg in lab.css
const GOLD = [232, 176, 74];      // --gold
const GOLD_DARK = [107, 74, 28];
const MUTED = [184, 169, 155];    // --muted
const ICON_CHAR = 'kai';         // preset used for the icons

const png = (img) => Buffer.from(encodePNG(img.w, img.h, img.data, (b) => zlib.deflateSync(b, { level: 9 })));
const frame = (id, pose = 'idle', dir = 'down', f = 0) => SE.renderCharacter(SE.presetById(id), { size: 'L', pose, dir, frame: f });

// copy a w x h window of a rendered frame (x, y may be negative: transparent outside)
function crop(r, x, y, w, h) {
  const out = new Image(w, h);
  out.blit(r.data, r.w, r.h, -x, -y, 1);
  return out;
}

// 5x7 pixel font (7 rows of 5), only the letters the preview uses
const FONT = {
  'A': '.###. #...# #...# ##### #...# #...# #...#',
  'B': '####. #...# #...# ####. #...# #...# ####.',
  'C': '.###. #...# #.... #.... #.... #...# .###.',
  'D': '####. #...# #...# #...# #...# #...# ####.',
  'E': '##### #.... #.... ####. #.... #.... #####',
  'H': '#...# #...# #...# ##### #...# #...# #...#',
  'I': '##### ..#.. ..#.. ..#.. ..#.. ..#.. #####',
  'L': '#.... #.... #.... #.... #.... #.... #####',
  'O': '.###. #...# #...# #...# #...# #...# .###.',
  'P': '####. #...# #...# ####. #.... #.... #....',
  'R': '####. #...# #...# ####. #.#.. #..#. #...#',
  'S': '.#### #.... #.... .###. ....# ....# ####.',
  'T': '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  'U': '#...# #...# #...# #...# #...# #...# .###.',
  'X': '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  '-': '..... ..... ..... .###. ..... ..... .....',
  ' ': '..... ..... ..... ..... ..... ..... .....'
};
function text(img, str, x, y, s, color) {
  for (const ch of str) {
    const g = (FONT[ch] || '').replace(/ /g, ''); assert.ok(g.length === 35, `no glyph for "${ch}"`);
    for (let i = 0; i < 35; i++) if (g[i] === '#') img.fillRect(x + (i % 5) * s, y + Math.floor(i / 5) * s, s, s, color);
    x += 6 * s;
  }
}
const textW = (str, s) => str.length * 6 * s - s;

// favicon: the head, 16x16 window at 2x
function favicon() {
  const out = new Image(32, 32);
  const head = crop(frame(ICON_CHAR), 8, 4, 16, 16);
  out.blit(head.data, 16, 16, 0, 0, 2);
  return out;
}

// apple-touch-icon: the whole head on the page background, 22x22 window at 8x = 176, centred in 180
function appleIcon() {
  const out = new Image(180, 180, BG);
  const bust = crop(frame(ICON_CHAR), 5, 1, 22, 22);
  out.blit(bust.data, 22, 22, 2, 2, 8);
  return out;
}

// social preview 1200x630: pixel-font title over a lineup standing on the engine's wood floor
function ogImage() {
  const W = 1200, H = 630, S = 5, img = new Image(W, H, BG);
  const floorY = 440;
  const tile = SE.Env.render('floor_wood_a', 0);
  for (let y = floorY; y < H; y += tile.h * S) for (let x = 0; x < W; x += tile.w * S) img.blit(tile.data, tile.w, tile.h, x, y, S);
  img.fillRect(0, floorY, W, S, [20, 17, 21]);
  const title = 'PIXEL SPRITE LAB', ts = 10, tx = (W - textW(title, ts)) / 2;
  text(img, title, tx + ts, 56 + ts, ts, GOLD_DARK);
  text(img, title, tx, 56, ts, GOLD);
  const sub = 'PROCEDURAL PIXEL-ART CHARACTERS', ss = 4;
  text(img, sub, (W - textW(sub, ss)) / 2, 156, ss, MUTED);
  const cast = [['aria', 'walk', 'right', 1], ['milo', 'talk', 'down', 1], ['nova', 'idle', 'down', 0], ['kai', 'cheer', 'down', 0],
    ['luna', 'read', 'down', 0], ['zara', 'stretch', 'down', 1], ['theo', 'walk', 'left', 3]];
  const step = 160, x0 = (W - cast.length * step) / 2, feet = 540;
  cast.forEach(([id, pose, dir, f], i) => {
    const r = frame(id, pose, dir, f);
    img.blit(r.data, r.w, r.h, x0 + i * step, feet - r.anchor.y * S, S);
  });
  return img;
}

// ICO holding one PNG (supported by every current browser)
function ico(pngBuf, size) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
  head[6] = size; head[7] = size; head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);
  head.writeUInt32LE(pngBuf.length, 14); head.writeUInt32LE(22, 18);
  return Buffer.concat([head, pngBuf]);
}

const outputs = { 'assets/favicon-32.png': favicon(), 'assets/apple-touch-icon.png': appleIcon(), 'assets/og.png': ogImage() };
fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
for (const [rel, img] of Object.entries(outputs)) fs.writeFileSync(path.join(ROOT, rel), png(img));
fs.writeFileSync(path.join(ROOT, 'favicon.ico'), ico(png(outputs['assets/favicon-32.png']), 32));

// self-check: sizes on disk and something actually drawn
const want = { 'assets/favicon-32.png': [32, 32], 'assets/apple-touch-icon.png': [180, 180], 'assets/og.png': [1200, 630] };
for (const [rel, [w, h]] of Object.entries(want)) {
  const b = fs.readFileSync(path.join(ROOT, rel));
  assert.equal(b.readUInt32BE(16), w, rel); assert.equal(b.readUInt32BE(20), h, rel);
  assert.ok(outputs[rel].data.some((v, i) => i % 4 === 3 && v === 255), `${rel} is empty`);
}
assert.equal(fs.readFileSync(path.join(ROOT, 'favicon.ico')).readUInt16LE(2), 1);
console.log('wrote favicon.ico, ' + Object.keys(outputs).join(', '));
