// Pixel Sprite Lab: fx-sheets.mjs (Node only)
// Sheet effects: big one-shot spell effects committed as fx-sheets/<id>.png + <id>.json, either rendered offline from pixelfx
// (MIT, see fx-sheets/NOTICE.md) or drawn by our own fx-forge.mjs (original, no notice), both by scripts/render-fx-sheets.mjs.
// This module reads them and holds the
// VFX sheet rules npm test applies. These rules are separate from the strict palette rule for characters on purpose:
// sheet effects keep alpha and glow, so their pixels are checked against the element's hue, not against ramp steps.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const SE = require('./engine/node-load.cjs');
export const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fx-sheets');

// RGBA, 8 bits per channel, not interlaced: what the engine's encodePNG (and pixelfx) write
export function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let p = 8, w = 0, h = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4);
      if (d[8] !== 8 || d[9] !== 6 || d[12] !== 0) throw new Error('only 8-bit RGBA, non-interlaced PNGs');
    } else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), out = new Uint8Array(w * h * 4), row = w * 4;
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= 4 ? out[o + x - 4] : 0, b = y ? out[o - row + x] : 0, c = x >= 4 && y ? out[o - row + x - 4] : 0;
      let v = raw[s + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[o + x] = v & 255;
    }
  }
  return { w, h, data: out };
}

export const sha1 = (b) => crypto.createHash('sha1').update(b).digest('hex');

// fx-sheets/<id>.json + .png -> { id, json, png (bytes), img (decoded) }; ids from the registry (SE.VfxSheet.list)
export function readSheet(id, dir = DIR) {
  const json = JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8'));
  const png = fs.readFileSync(path.join(dir, json.meta.image));
  return { id, json, png, img: decodePNG(png) };
}

function hsl(r, g, b) { return SE.color.rgb2hsl(r, g, b); }
// hue distance in degrees, wrapping at 360
const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
export const MARKERS = new Set([0xff00ff, 0x00ffff, 0xff0000]);
// the hue rule: a coloured pixel (saturation >= SAT, alpha >= ALPHA) must be within HUE degrees of a step of the element's ramp;
// near-white and grey pixels (glow cores, smoke) carry no hue and pass. At most OFF of the coloured pixels may miss.
export const HUE_RULE = { SAT: 0.25, ALPHA: 48, HUE: 24, OFF: 0.02 };
// hues of the element's effect ramp (steps with any colour; white and pure greys have none)
export function rampHues(element) { return SE.VfxSheet.ramp(element).map((h) => hsl(...SE.color.hex2rgb(h))).filter((c) => c[1] >= 0.05).map((c) => c[0]); }
// a pixel the hue rule counts as coloured and finds off every ramp hue
export function offHue(r, g, b, hues) {
  const c = hsl(r, g, b);
  if (c[1] < HUE_RULE.SAT || c[2] <= 0.08 || c[2] >= 0.92) return null;
  return !hues.some((h) => hueGap(h, c[0]) <= HUE_RULE.HUE);
}

/* The VFX sheet rules. s = { id, json, png, img }, notice = text of fx-sheets/NOTICE.md (null = not checked).
   -> array of problems, empty when the sheet passes. */
export function checkSheet(s, notice) {
  const E = [], { json, img } = s, err = (m) => E.push(`${s.id}: ${m}`);
  const reg = SE.VfxSheet.SHEETS[s.id], m = json.meta || {}, px = m.sheet || m.pixelfx || {}, sl = m.spriteLab || {};
  if (!reg) return [`${s.id}: not in the registry (SE.VfxSheet.SHEETS)`];
  const own = reg.lib === 'spritelab';
  // an original sheet keeps its layout in meta.sheet and never under pixelfx's name; a pixelfx render keeps meta.pixelfx
  if (own ? m.pixelfx || !m.sheet : !m.pixelfx) err(own ? 'an original sheet keeps its layout in meta.sheet, with no meta.pixelfx' : 'a pixelfx sheet keeps its layout in meta.pixelfx');
  // size and frames as the JSON says
  if (!m.size || img.w !== m.size.w || img.h !== m.size.h) err(`PNG is ${img.w}x${img.h}, JSON says ${m.size && m.size.w}x${m.size && m.size.h}`);
  const [fw, fh] = px.frameSize || [], fr = json.frames || [];
  if (px.fps !== SE.VfxSheet.FPS) err(`fps ${px.fps}, sheet effects are ${SE.VfxSheet.FPS} fps`);
  if (!fr.length || fr.length !== px.frames) err(`${fr.length} frames, JSON says ${px.frames}`);
  if (px.loop !== false) err('sheet effects are one-shot (loop: false)');
  const [ax, ay] = px.pivot || [];
  if (!(ax >= 0 && ax < fw && ay >= 0 && ay < fh)) err(`pivot ${px.pivot} outside the ${fw}x${fh} frame`);
  const step = Math.round(1000 / SE.VfxSheet.FPS), cells = new Uint8Array(img.w * img.h);
  fr.forEach((f, i) => {
    const r = f.frame || {};
    if (r.w !== fw || r.h !== fh || r.x < 0 || r.y < 0 || r.x + r.w > img.w || r.y + r.h > img.h) err(`frame ${i}: rect ${JSON.stringify(r)} is not a ${fw}x${fh} cell inside the sheet`);
    else for (let y = r.y; y < r.y + r.h; y++) cells.fill(1, y * img.w + r.x, y * img.w + r.x + r.w);
    if (f.duration !== step) err(`frame ${i}: duration ${f.duration}, ${SE.VfxSheet.FPS} fps is ${step} ms`);
    for (const e of f.events || []) if (!['impact', 'tick'].includes(e.type) || !(e.x >= 0 && e.x < fw && e.y >= 0 && e.y < fh)) err(`frame ${i}: event ${JSON.stringify(e)} is not an impact/tick inside the frame`);
  });
  // events: at least one impact or tick (the turn's hits come from them); a UI sheet (ui, 1.12: level-up) hits nothing, so none
  const evs = fr.flatMap((f, i) => (f.events || []).map((e) => [i, e.type]));
  if (reg.ui) { if (evs.length || reg.skill !== null || reg.hit !== null) err('a UI sheet has no skill, no hit and no events'); }
  else if (!evs.length) err('no impact or tick event');
  if (evs.some((e) => e[1] !== reg.hit)) err(`events should all be "${reg.hit}" (registry)`);
  // pixels: none outside a frame cell, none on a frame's edge (a clipped effect), no debug marker colours, the last frame empty,
  // coloured pixels near the element's hue
  const hues = rampHues(reg.element);
  let stray = 0, marker = 0, coloured = 0, off = 0, edge = 0;
  const d = img.data;
  for (let i = 0, n = img.w * img.h; i < n; i++) {
    const a = d[i * 4 + 3]; if (!a) continue;
    if (!cells[i]) { stray++; continue; }
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    if (MARKERS.has((r << 16) | (g << 8) | b)) marker++;
    const o = a >= HUE_RULE.ALPHA ? offHue(r, g, b, hues) : null;
    if (o !== null) { coloured++; if (o) off++; }
  }
  if (stray) err(`${stray} pixels outside every frame cell`);
  if (marker) err(`${marker} pixels in a debug marker colour`);
  if (coloured && off / coloured > HUE_RULE.OFF) err(`${(off / coloured * 100).toFixed(1)}% of coloured pixels are off the ${reg.element} hue (max ${HUE_RULE.OFF * 100}%)`);
  fr.forEach((f, i) => {
    const r = f.frame; if (!r || r.w !== fw) return;
    let any = 0;
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      if (!d[((r.y + y) * img.w + r.x + x) * 4 + 3]) continue;
      any++;
      if (x === 0 || y === 0 || x === r.w - 1 || y === r.h - 1) edge++;
    }
    if (i === fr.length - 1 && any) err(`last frame has ${any} pixels: a one-shot must end empty`);
    if (i === 0 && !any && !(f.events || []).length) err('first frame is empty');
  });
  if (edge) err(`${edge} pixels on a frame edge (the effect is clipped)`);
  // determinism and attribution: the PNG is the one the render script wrote, and the notice credits its source
  if (sl.sha1 !== sha1(s.png)) err('PNG sha1 differs from the one recorded at render time (meta.spriteLab.sha1)');
  const src = sl.source || {};
  if (own) {
    if (src.lib !== 'pixel-sprite-lab' || src.effect !== s.id || !Number.isInteger(src.seed) || src.license !== 'MIT' || src.generator !== 'skills/pixel-sprite-lab/fx-forge.mjs') err('meta.spriteLab.source must name pixel-sprite-lab, fx-forge.mjs, this effect, its seed and MIT');
    if (notice !== null && notice !== undefined && notice.includes(`\`${s.id}\``)) err('fx-sheets/NOTICE.md lists this original sheet as pixelfx work');
  } else {
    if (src.lib !== 'pixelfx' || src.effect !== reg.src || !src.commit || src.license !== 'MIT') err('meta.spriteLab.source must name pixelfx, the effect, the commit and MIT');
    if (notice !== null && notice !== undefined && !(notice.includes(`\`${s.id}\``) && notice.includes(reg.src) && notice.includes('Copyright (c) 2026 Patch') && notice.includes('Copyright (c) 2026 Hugo Duprez'))) err('fx-sheets/NOTICE.md does not credit this sheet (id, pixelfx effect, both copyright lines)');
  }
  if (sl.element !== reg.element || sl.skill !== reg.skill) err('element/skill differ from the registry');
  if (own && JSON.stringify(sl.ramp) !== JSON.stringify(SE.VfxSheet.ramp(reg.element))) err(`ramp differs from the ${reg.element} effect ramp`);
  if (own) {
    const hits = fr.flatMap((f, i) => (f.events ? [i] : [])); if (hits.join() !== (reg.hits || []).join()) err(`events on frames ${hits.join()}, the registry says ${(reg.hits || []).join()}`);
    // round 5: a multi-strike original (multiHit) strikes when its preset does, each event within half a frame of the preset's hit
    const S = SE.Skills.byId(reg.skill), tl = S && SE.Skills.timeline(S), d = (k) => (hits[k] - hits[0]) * 1000 / SE.VfxSheet.FPS - (tl.hits[k] - tl.hits[0]);
    if (tl && (tl.hits.length !== hits.length || hits.some((h, k) => Math.abs(d(k)) > 500 / SE.VfxSheet.FPS))) err(`events on frames ${hits.join()} do not strike with the ${reg.skill} preset's hits (${tl.hits.map((h) => h - tl.hits[0]).join(', ')} ms)`);
  }
  return E;
}

// fx-sheets/<id>.json -> the manifest entry (pixel-sprite-atlas 1.6, manifest.fxSheets[id]); rel = the PNG's path in the export.
// source: pixelfx renders { lib 'pixelfx', effect, commit, license, notice }; originals (1.6) { lib 'pixel-sprite-lab', effect, seed, license }
// allAt (--godot, 1.11): every entry names where it plays, "ground" (the default), "contact" or "group"; else only "group" does
export const sheetAt = (id) => SE.VfxSheet.SHEETS[id].at || 'ground';
export function manifestEntry(s, rel, allAt = false) {
  const { json } = s, px = SE.VfxSheet.info(json), sl = json.meta.spriteLab, at = sheetAt(s.id);
  return {
    sheet: rel, sheetW: json.meta.size.w, sheetH: json.meta.size.h, element: sl.element, skill: sl.skill,
    fps: px.fps, loop: px.loop, frameW: px.frameSize[0], frameH: px.frameSize[1], anchor: { x: px.pivot[0], y: px.pivot[1] },
    blend: 'mix', hitStop: sl.hitStop, shake: sl.shake, ...((allAt || at === 'group') && { at }),
    frames: json.frames.map((f) => ({ ...f.frame, duration: f.duration, ...(f.events && { events: f.events }) })),
    source: sl.source.lib === 'pixelfx' ? { lib: 'pixelfx', effect: sl.source.effect, commit: sl.source.commit, license: 'MIT', notice: 'fx-sheets/NOTICE.md' }
      : { lib: 'pixel-sprite-lab', effect: sl.source.effect, seed: sl.source.seed, license: 'MIT' }
  };
}

// the sheet JSON as export-sheet.mjs copies it next to its PNG (read by docs/godot/fx_sheet.gd): meta.spriteLab.at added
export function sheetJson(s) {
  const json = JSON.parse(JSON.stringify(s.json));
  json.meta.spriteLab.at = sheetAt(s.id);
  return JSON.stringify(json, null, 1) + '\n';
}
