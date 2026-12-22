// Pixel Sprite Lab: selfcheck-hutan.mjs, called by selfcheck.mjs (npm test).
// ELYVANE chapter 1 Hutan Tepi, manifest 1.18 (--godot --hutan): the village and forest kit by the names agreed with the game's Godot
// Developer (2026-12-22). Checks the tiles join (path and water edges step at most 1 px across a seam; a cliff's 16x32 face covers the
// cell above only with rock), the ground tiles are opaque and the props stand on their anchor row, the river moves and its banks do
// not, the manifest block (names, sizes, footprints, objects, animations), the export is opt-in and changes nothing else, the 1.18
// sample is exact, and each rule is shown failing on a mutant.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { winsAll } from './selfcheck-p2.mjs';

// the 1.18 atlas, pinned. Changed on purpose on 2026-12-22 (was f5eb0b077638): the houses, the hut and the well redrawn to stand out
// (Farhan's feedback, after the portfolio village), the coconut's crown kept inside its frame. Same names, sizes and footprints.
// Changed again on 2026-12-22 (was 936d9eecd1cf): bridge_mid_broken with a clear gap (the middle planks gone, splintered ends,
// the rope snapped), same size, anchor and footprint.
const SHEET18 = 'af4871303bae';

const SIDES = ['center', 'n', 's', 'w', 'e', ...['outer', 'inner'].flatMap((k) => ['nw', 'ne', 'sw', 'se'].map((d) => `corner_${k}_${d}`))];
const TALL = ['s', 'corner_outer_sw', 'corner_outer_se', 'corner_inner_sw', 'corner_inner_se'];
export const HUTAN_TILES = ['grass_a', 'grass_b', 'grass_flower', ...SIDES.map((s) => `path_${s}`), ...SIDES.map((s) => `water_${s}`), ...SIDES.slice(1).map((s) => `cliff_${s}`), 'cliff_stairs',
  'tree_rindang', 'tree_cemara', 'tree_kelapa', 'bush', 'fence_h', 'fence_v', 'fence_h_broken', 'well', 'house_darmo', 'house_inn', 'house_shop', 'hut_laras',
  'thorn_bush_closed', 'thorn_bush_cut', 'bridge_end_w', 'bridge_end_e', 'bridge_mid', 'bridge_mid_broken'];
// what each prop is: size, and footprint (null = walkable); houses block their bottom two rows across their width
const PROPS = { tree_rindang: [64, 88, 1, 1], tree_cemara: [40, 80, 1, 1], tree_kelapa: [48, 96, 1, 1], bush: [16, 16, 1, 1], fence_h: [16, 16, 1, 1], fence_v: [16, 16, 1, 1], fence_h_broken: [16, 16],
  well: [32, 32, 2, 1], house_darmo: [112, 96, 7, 2], house_inn: [128, 96, 8, 2], house_shop: [112, 96, 7, 2], hut_laras: [96, 88, 6, 2], thorn_bush_closed: [16, 16, 1, 1], thorn_bush_cut: [16, 16],
  bridge_end_w: [16, 16], bridge_end_e: [16, 16], bridge_mid: [16, 16], bridge_mid_broken: [16, 16, 1, 1],
  // 1.20 (--lights)
  street_lamp: [16, 48, 1, 1], torch: [16, 32], campfire: [32, 24, 2, 1], batu_ukir_dim: [32, 40, 2, 1], batu_ukir_lit: [32, 40, 2, 1], papan_blank: [32, 32, 2, 1],
  papan_posted: [32, 32, 2, 1], segel_gua_sealed: [48, 48, 3, 1], segel_gua_lit: [48, 48, 3, 1], lumut_glow: [16, 16],
  // 1.21 (--ambient): props for density
  bench: [32, 16, 2, 1], crate: [16, 16, 1, 1], barrel: [16, 24, 1, 1], pot: [16, 16, 1, 1], woodpile: [32, 16, 2, 1], stump: [16, 16, 1, 1], rock: [16, 16, 1, 1],
  rock_big: [32, 24, 2, 1], rock_mossy: [16, 16, 1, 1], rock_standing: [16, 24, 1, 1], bridge_broken_l: [16, 16, 1, 1], bridge_broken_r: [16, 16, 1, 1], mushrooms: [16, 16], fallen_log: [48, 16, 3, 1], flowerbed: [32, 32, 2, 2], stepping_stones: [16, 16], grass_tuft: [16, 16], wildflowers: [16, 16],
  tree_pakis: [64, 88, 1, 1], tree_pakis_mossy: [64, 88, 1, 1], tree_rindang_mossy: [64, 88, 1, 1], tree_cemara_mossy: [40, 80, 1, 1] };
const OBJECTS = { thorn_bush: { closed: 'thorn_bush_closed', cut: 'thorn_bush_cut' }, bridge_mid: { intact: 'bridge_mid', broken: 'bridge_mid_broken' } };
// 1.20 (--godot --hutan --lights): the light props and the chapter 1 objects, agreed in jawaban-kontrak-ambien-spritelab.md
export const LIGHT_TILES = ['street_lamp', 'torch', 'campfire', 'batu_ukir_dim', 'batu_ukir_lit', 'papan_blank', 'papan_posted', 'segel_gua_sealed', 'segel_gua_lit', 'lumut_glow'];
const OBJECTS20 = { batu_ukir: { dim: 'batu_ukir_dim', lit: 'batu_ukir_lit' }, papan: { blank: 'papan_blank', posted: 'papan_posted' }, segel_gua: { sealed: 'segel_gua_sealed', lit: 'segel_gua_lit' }, lumut: { glow: 'lumut_glow' } };
const FIRE = ['torch', 'campfire'];
// 1.21 (--godot --hutan --lights --ambient): props for density in env.hutan, and manifest.ambient (ambient.png)
export const AMB_TILES = ['bench', 'crate', 'barrel', 'pot', 'woodpile', 'stump', 'rock', 'rock_big', 'rock_mossy', 'rock_standing', 'bridge_broken_l', 'bridge_broken_r', 'mushrooms', 'fallen_log', 'flowerbed', 'stepping_stones', 'grass_tuft', 'wildflowers', 'tree_pakis', 'tree_pakis_mossy', 'tree_rindang_mossy', 'tree_cemara_mossy'];
const SPRITES = { smoke_puff: 1, smoke_puff_s: 1, smoke_puff_l: 1, butterfly_pink: 2, butterfly_gold: 2, butterfly_blue: 2, bird: 2 }, CRITTERS = ['chicken', 'cat'];

// the env.hutan block of a manifest (called by validateManifest for every manifest): 1.18 exactly when it is there
export function validateHutan(man, need, pngSize, SE) {
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), own = (o, k) => obj(o) && Object.prototype.hasOwnProperty.call(o, k), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const H = obj(man.env) ? man.env.hutan : undefined, on = H !== undefined;
  const ch1 = !!man.mapFoes && typeof man.mapFoes === 'object' && Object.keys(man.mapFoes).some((id) => SE.MapFoes.chapter1.includes(id) || SE.MapFoes.boss.includes(id));
  const lit = man.conventions.lights !== undefined, amb = man.conventions.ambient !== undefined, vil = 'villagers' in man || winsAll(man, SE);  // 1.22 (--npcs), 1.23 and 1.24 win over all
  need((man.minorVersion === 21) === (amb && !vil) && amb === ('ambient' in man) && (!amb || (lit && on && typeof man.conventions.ambient === 'string')), `minorVersion ${man.minorVersion} with${amb ? '' : 'out'} conventions.ambient (1.21 exactly with --ambient: manifest.ambient, conventions.ambient, and the lights)`);
  if (amb) validateAmbient(man.ambient, need, pngSize, SE);
  need((man.minorVersion === 20) === (lit && !amb && !vil) && (!lit || (on && typeof man.conventions.lights === 'string')), `minorVersion ${man.minorVersion} with${lit ? '' : 'out'} conventions.lights (1.20 exactly with --lights, which needs env.hutan)`);
  need((man.minorVersion === 18) === (on && !ch1 && !lit && !vil) && on === (typeof man.conventions.hutan === 'string') && (!on || 'godot' in man), `minorVersion ${man.minorVersion} with${on ? '' : 'out'} env.hutan (1.18, env.hutan, conventions.hutan and godot come together)`);
  if (!on) return;
  const dim = obj(H) && typeof H.sheet === 'string' && pngSize(H.sheet), K = SE.Env.kits.hutan;
  need(obj(H) && H.sheet === 'env-hutan-godot.png' && dim && dim.w === H.sheetW && dim.h === H.sheetH && H.tile === 16, 'env.hutan: not an object, or sheet size');
  if (!obj(H)) return;
  const tiles = obj(H.tiles) ? H.tiles : {}, objs = obj(H.objects) ? H.objects : {}, anims = obj(H.animations) ? H.animations : {}, rects = [];
  const inSheet = (f) => obj(f) && f.x >= 0 && f.y >= 0 && f.w > 0 && f.h > 0 && f.x + f.w <= H.sheetW && f.y + f.h <= H.sheetH;
  const NAMES = HUTAN_TILES.concat(lit ? LIGHT_TILES : [], amb ? AMB_TILES : []), OBJ = lit ? { ...OBJECTS, ...OBJECTS20 } : OBJECTS;
  need(Object.keys(tiles).slice().sort().join() === NAMES.slice().sort().join(), `env.hutan: tiles should be exactly the agreed names (${Object.keys(tiles).length} of ${NAMES.length})`);
  // light metadata (1.20): only with --lights, and then exactly what the engine noted while drawing the item (frame 0)
  const lightsOf = (where, t, item) => {
    const R = SE.Env.render(item, 0), keys = ['lights', 'panes', 'smoke', 'flicker'];
    if (!lit) { need(keys.every((k) => t[k] === undefined), `${where}: light metadata without --lights`); return; }
    need(same(t.lights === undefined ? null : t.lights, R.lights) && same(t.panes === undefined ? null : t.panes, R.panes) && same(t.smoke === undefined ? null : t.smoke, R.smoke) && (t.flicker === undefined ? 0 : t.flicker) === R.flicker && t.flicker !== 0, `${where}: lights, panes, smoke or flicker differ from what its item notes`);
    for (const L of Array.isArray(t.lights) ? t.lights : []) need(obj(L) && Number.isInteger(L.x) && Number.isInteger(L.y) && L.x >= 0 && L.y >= 0 && L.x <= R.w && L.y <= R.h && L.rx > 0 && L.ry > 0 && L.a > 0 && L.a <= 1 && /^#[0-9a-f]{6}$/.test(L.c), `${where}: a light ${JSON.stringify(L)} off the frame or malformed`);
    for (const P of Array.isArray(t.panes) ? t.panes : []) need(obj(P) && P.x >= 0 && P.y >= 0 && P.w > 0 && P.h > 0 && P.x + P.w <= R.w && P.y + P.h <= R.h, `${where}: a pane ${JSON.stringify(P)} off the frame`);
    if (t.smoke !== undefined) need(obj(t.smoke) && t.smoke.x >= 0 && t.smoke.y >= 0 && t.smoke.x < R.w && t.smoke.y < R.h, `${where}: smoke off the frame`);
  };
  for (const [name, t] of Object.entries(tiles)) {
    const D = obj(t) && own(K.items, t.item) ? K.items[t.item] : null;
    need(!!D && t.item === `hutan_${name}`, `env.hutan tile ${name}: not its item of the Hutan Tepi kit`); if (!D) continue;
    const m = /^(path|water|cliff)_(.+)$/.exec(name), P = PROPS[name], fp = t.footprint;
    const tall = m && m[1] === 'cliff' && TALL.includes(m[2]);
    const ok = /^grass_/.test(name) && !P ? D.kind === 'tile' && D.w === 16 && D.h === 16 && fp === null
      : name === 'cliff_stairs' ? D.kind === 'tile' && D.w === 16 && D.h === 32 && fp === null
      : m && m[1] === 'path' ? D.kind === 'tile' && D.w === 16 && D.h === 16 && fp === null
      : m && m[1] === 'water' ? D.kind === 'tile' && D.w === 16 && D.h === 16 && same(fp, { w: 1, h: 1 }) && D.frames === 4
      : m ? D.kind === 'tile' && D.w === 16 && D.h === (tall ? 32 : 16) && same(fp, { w: 1, h: tall ? 2 : 1 })
      : !!P && D.kind === 'prop' && D.w === P[0] && D.h === P[1] && same(fp, P.length > 2 ? { w: P[2], h: P[3] } : null);
    need(ok, `env.hutan tile ${name}: kind, size or footprint is not what the name means`);
    need(inSheet(t) && t.w === D.w && t.h === D.h && same(t.anchor, { x: D.w >> 1, y: D.h - 1 }) && same(fp, D.footprint || null), `env.hutan tile ${name}: rect, anchor or footprint`);
    lightsOf(`env.hutan tile ${name}`, t, t.item);
    const a = (D.frames || 1) > 1 && own(anims, name) ? anims[name] : null;
    need((D.frames || 1) > 1 ? t.animation === name && !!a && (a.tile === name || (own(OBJ, a.object) && OBJ[a.object][a.state] === name)) && a.loop === true && Array.isArray(a.frames) && a.frames.length === D.frames && same(a.frames[0], { ...a.frames[0], x: t.x, y: t.y, w: t.w, h: t.h }) : t.animation === undefined, `env.hutan tile ${name}: animation`);
    if (a && Array.isArray(a.frames)) a.frames.forEach((f) => { need(inSheet(f) && f.w === t.w && f.h === t.h && Number.isInteger(f.duration) && f.duration > 0, `env.hutan tile ${name}: animation frame`); rects.push([name, f]); });
    else if (inSheet(t)) rects.push([name, t]);
  }
  need(Object.keys(objs).join() === Object.keys(OBJ).join(), `env.hutan: objects should be exactly ${Object.keys(OBJ).join(', ')}`);
  for (const [o, ob] of Object.entries(objs)) {
    const want = own(OBJ, o) ? OBJ[o] : null, P0 = want ? PROPS[Object.values(want)[0]] : null;
    need(obj(ob) && !!want && obj(ob.states) && Object.keys(ob.states).join() === Object.keys(want).join() && ob.frameW === P0[0] && ob.frameH === P0[1] && same(ob.anchor, { x: P0[0] >> 1, y: P0[1] - 1 }), `env.hutan object ${o}: unknown, states, size or anchor`);
    if (!obj(ob) || !obj(ob.states) || !want) continue;
    for (const [st, s] of Object.entries(ob.states)) {
      const a = obj(s) && own(anims, s.animation) ? anims[s.animation] : null, t = tiles[want[st]], P = PROPS[want[st]], D = K.items[`hutan_${want[st]}`], n = D.frames || 1;
      need(!!a && s.animation === `${o}_${st}` && a.object === o && a.state === st && a.loop === (n > 1) && Array.isArray(a.frames) && a.frames.length === n, `env.hutan object ${o}/${st}: animation`);
      need(obj(s) && same(s.footprint, P.length > 2 ? { w: P[2], h: P[3] } : null), `env.hutan object ${o}/${st}: footprint (${P.length > 2 ? 'blocks' : 'walkable'})`);
      if (a && Array.isArray(a.frames) && obj(t)) need(same(a.frames[0], { x: t.x, y: t.y, w: t.w, h: t.h, duration: n > 1 ? D.ms[0] : 100 }), `env.hutan object ${o}/${st}: not the pixels of tile ${want[st]}`);
      if (obj(s)) lightsOf(`env.hutan object ${o}/${st}`, s, `hutan_${want[st]}`);
    }
  }
  need(Object.keys(anims).every((n) => (obj(tiles[n]) && tiles[n].animation === n) || Object.values(objs).some((ob) => obj(ob) && obj(ob.states) && Object.values(ob.states).some((s) => obj(s) && s.animation === n))), 'env.hutan: an animation that no tile or object state uses');
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const [a, b] = [rects[i][1], rects[j][1]];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) need(false, `env.hutan: ${rects[i][0]} overlaps ${rects[j][0]}`);
  }
}

// manifest.ambient (1.21): sprites and critters on ambient.png, each frame the pixels of its item, none overlapping
function validateAmbient(A, need, pngSize, SE) {
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), own = (o, k) => obj(o) && Object.prototype.hasOwnProperty.call(o, k), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const K = SE.Env.kits.hutan, dim = obj(A) && typeof A.sheet === 'string' && pngSize(A.sheet), rects = [];
  need(obj(A) && A.sheet === 'ambient.png' && dim && dim.w === A.sheetW && dim.h === A.sheetH, 'ambient: not an object, or sheet size');
  if (!obj(A)) return;
  const inSheet = (f) => obj(f) && f.x >= 0 && f.y >= 0 && f.w > 0 && f.h > 0 && f.x + f.w <= A.sheetW && f.y + f.h <= A.sheetH;
  const run = (where, item, fr, from, n) => {
    const D = own(K.items, item) ? K.items[item] : null;
    need(!!D && Array.isArray(fr) && fr.length === n, `${where}: item or frame count`); if (!D || !Array.isArray(fr)) return D;
    fr.forEach((f, i) => { need(inSheet(f) && f.w === D.w && f.h === D.h && f.duration === ((D.frames || 1) > 1 ? D.ms[from + i] : 100), `${where}: frame ${i} rect or duration`); if (inSheet(f)) rects.push([where, f]); });
    return D;
  };
  const sp = obj(A.sprites) ? A.sprites : {}, cr = obj(A.critters) ? A.critters : {};
  need(Object.keys(sp).join() === Object.keys(SPRITES).join() && Object.keys(cr).join() === CRITTERS.join(), `ambient: sprites should be ${Object.keys(SPRITES).join(', ')} and critters ${CRITTERS.join(', ')}`);
  for (const [name, s] of Object.entries(sp)) {
    if (!obj(s)) { need(false, `ambient sprite ${name}: not an object`); continue; }
    const D = run(`ambient sprite ${name}`, s.item, s.frames, 0, SPRITES[name] || 0);
    need(s.item === `hutan_amb_${name}` && !!D && s.w === D.w && s.h === D.h && same(s.anchor, { x: D.w >> 1, y: D.h - 1 }) && s.loop === ((D.frames || 1) > 1), `ambient sprite ${name}: item, size, anchor or loop`);
  }
  for (const [name, c] of Object.entries(cr)) {
    const an = obj(c) && obj(c.animations) ? c.animations : {};
    need(obj(c) && c.sheet === A.sheet && c.frameW === 16 && c.frameH === 16 && same(c.anchor, { x: 8, y: 15 }) && Object.keys(an).sort().join() === 'idle_left,idle_right,walk_left,walk_right', `ambient critter ${name}: size, anchor or animations`);
    for (const [k, a] of Object.entries(an)) {
      const [pose, dir] = k.split('_');
      need(obj(a) && a.item === `hutan_amb_${name}_${dir}` && a.loop === true, `ambient critter ${name} ${k}: item or loop`);
      if (obj(a)) run(`ambient critter ${name} ${k}`, a.item, a.frames, pose === 'idle' ? 0 : 2, pose === 'idle' ? 2 : 4);
    }
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const [a, b] = [rects[i][1], rects[j][1]];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) need(false, `ambient: ${rects[i][0]} overlaps ${rects[j][0]}`);
  }
}

export function checkHutan(T) {
  const { SE, HERE, need, vErrors, buildAll, loadChars, parseVfx } = T;
  const K = SE.Env.kits.hutan, HT = SE.EnvHutan, MUT = [];
  const cv = new SE.Canvas(1, 1); K.mats(cv);
  const MAT = new Map(); cv.mats.forEach((m) => m.ramp.forEach((c) => MAT.set((c[0] << 16) | (c[1] << 8) | c[2], m.name)));
  const matAt = (d, w, x, y) => { const i = (y * w + x) * 4; return d[i + 3] === 255 ? MAT.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) || '?' : null; };
  const r = (name, f = 0) => SE.Env.render(`hutan_${name}`, f);

  // ground tiles cover their cell (and a 16x32 one the cell above it too)
  function ruleOpaque(rs) {
    for (const [n, x] of rs) for (let i = 3; i < x.data.length; i += 4) if (x.data[i] !== 255) return `${n} has a hole at ${((i - 3) / 4) % x.w},${Math.floor((i - 3) / 4 / x.w)}`;
    return '';
  }
  // a prop stands on its anchor row (lowest solid pixel within 3 rows of the bottom) and has a silhouette (its top row mostly clear)
  function ruleProps(rs) {
    for (const [n, x] of rs) {
      let low = -1, clear = 0;
      for (let y = 0; y < x.h; y++) for (let k = 0; k < x.w; k++) { const a = x.data[(y * x.w + k) * 4 + 3]; if (a === 255) low = y; else if (y === 0) clear++; }
      if (low < x.h - 3) return `${n} floats (lowest solid row ${low} of ${x.h})`;
      if (clear < x.w / 4) return `${n} fills its top row (a block, not a prop)`;
    }
    return '';
  }
  // a terrain map (cells true = terrain t) composed with the game's rule: name from the neighbour cells, ground first, 16x32 last
  const nameOf = (m, c, r0) => {
    const at = (x, y) => (x < 0 || y < 0 || y >= m.length || x >= m[0].length ? true : m[y][x]);
    const n = at(c, r0 - 1), s = at(c, r0 + 1), w = at(c - 1, r0), e = at(c + 1, r0);
    if (!n && !w) return 'corner_outer_nw'; if (!n && !e) return 'corner_outer_ne'; if (!s && !w) return 'corner_outer_sw'; if (!s && !e) return 'corner_outer_se';
    if (!n) return 'n'; if (!s) return 's'; if (!w) return 'w'; if (!e) return 'e';
    if (!at(c - 1, r0 - 1)) return 'corner_inner_nw'; if (!at(c + 1, r0 - 1)) return 'corner_inner_ne'; if (!at(c - 1, r0 + 1)) return 'corner_inner_sw'; if (!at(c + 1, r0 + 1)) return 'corner_inner_se';
    return 'center';
  };
  // a ring 7x7 with a one-cell hole and a notch: every one of the 13 names, the inner corners around the hole and the notch
  const RING = Array.from({ length: 10 }, (_, y) => Array.from({ length: 10 }, (_, x) => x >= 1 && x <= 8 && y >= 2 && y <= 8 && !(x === 4 && y === 5) && !(x === 8 && y === 2)));
  function compose(t, map, swap = {}) {
    const W = map[0].length * 16, Hh = map.length * 16, d = new Uint8ClampedArray(W * Hh * 4), used = new Set(), tall = [];
    const put = (x, px, py) => { for (let y = 0; y < x.h; y++) for (let k = 0; k < x.w; k++) { const s = (y * x.w + k) * 4, o = ((py + y) * W + px + k) * 4; if (py + y >= 0) for (let c = 0; c < 4; c++) d[o + c] = x.data[s + c]; } };
    map.forEach((row, y) => row.forEach((v, x) => {
      let name = v ? `${t}_${nameOf(map, x, y)}` : 'grass_b';
      if (t === 'cliff' && name === 'cliff_center') name = 'grass_b';
      used.add(name);
      const it = swap[name] || r(name);
      if (it.h > 16) tall.push([it, x, y, name]); else put(it, x * 16, y * 16);
    }));
    const before = Uint8ClampedArray.from(d);
    tall.forEach(([it, x, y]) => put(it, x * 16, (y + 1) * 16 - it.h));
    return { d, W, H: Hh, used, tall, before };
  }
  // path and water: where a tile's edge meets its neighbour's, the terrain line steps at most 1 px (no straight cut along a seam)
  function ruleSeams(C, terr) {
    const cls = (x, y) => terr.includes(matAt(C.d, C.W, x, y));
    for (let s = 16; s < C.W; s += 16) { let run = 0; for (let y = 0; y < C.H; y++) { run = cls(s - 1, y) !== cls(s, y) ? run + 1 : 0; if (run > 1) return `a cut along the seam x ${s} at y ${y}`; } }
    for (let s = 16; s < C.H; s += 16) { let run = 0; for (let x = 0; x < C.W; x++) { run = cls(x, s - 1) !== cls(x, s) ? run + 1 : 0; if (run > 1) return `a cut along the seam y ${s} at x ${x}`; } }
    return '';
  }
  // cliff: a 16x32 tile changes the cell above it only with rock (its face or rim), and every face starts on the same row
  function ruleCliff(C) {
    for (let i = 0; i < C.d.length; i += 4) if (C.d[i] !== C.before[i] || C.d[i + 1] !== C.before[i + 1] || C.d[i + 2] !== C.before[i + 2]) {
      const x = (i / 4) % C.W, y = Math.floor(i / 4 / C.W), cellTop = C.tall.some(([it, cx, cy]) => x >= cx * 16 && x < cx * 16 + 16 && y >= cy * 16 - 16 && y < cy * 16);
      const m = matAt(C.d, C.W, x, y), rim = m === 'grass' && matAt(C.d, C.W, x, y + 1) === 'rock';  // the lit lip just above the face
      if (cellTop && m !== 'rock' && m !== 'moss' && !rim) return `a 16x32 cliff tile repaints grass of the cell above at ${x},${y}`;
    }
    const tops = new Set();
    for (const [it, cx, cy, name] of C.tall) if (/_(s|corner_outer_s[we])$/.test(name)) { for (let y = (cy - 1) * 16; y < (cy + 1) * 16; y++) if (matAt(C.d, C.W, cx * 16 + 8, y) === 'rock') { tops.add(y - cy * 16); break; } }
    return tops.size === 1 ? '' : `the faces start on ${tops.size} different rows`;
  }
  // the river moves (every frame differs) and its bank and grass stay still
  function ruleWater(frames) {
    const keys = new Set(frames.map((x) => Buffer.from(x.data).toString('base64')));
    if (keys.size !== frames.length) return 'two river frames are the same';
    const d0 = frames[0].data;
    for (const x of frames) for (let i = 0; i < d0.length; i += 4) { const m = MAT.get((d0[i] << 16) | (d0[i + 1] << 8) | d0[i + 2]); if (m !== 'water' && m !== 'foam' && (x.data[i] !== d0[i] || x.data[i + 1] !== d0[i + 1] || x.data[i + 2] !== d0[i + 2])) return 'the bank or the grass moves'; }
    return '';
  }

  const ground = HUTAN_TILES.filter((n) => !PROPS[n]).flatMap((n) => Array.from({ length: K.items[`hutan_${n}`].frames || 1 }, (_, f) => [n, r(n, f)]));
  const props = Object.keys(PROPS).map((n) => [n, r(n)]);
  const C = { path: compose('path', RING), water: compose('water', RING), cliff: compose('cliff', RING) };
  for (const [n, e] of [['opaque', ruleOpaque(ground)], ['props', ruleProps(props)], ['path seams', ruleSeams(C.path, ['dirt', 'stone'])], ['water seams', ruleSeams(C.water, ['water', 'foam'])], ['cliff', ruleCliff(C.cliff)]]) need(e === '', `Hutan Tepi (${n}): ${e}`);
  for (const t of ['path', 'water', 'cliff']) need(SIDES.filter((s) => t !== 'cliff' || s !== 'center').every((s) => C[t].used.has(`${t}_${s}`)), `Hutan Tepi: the ${t} test map does not use every name`);
  for (const s of SIDES) need(ruleWater([0, 1, 2, 3].map((f) => r(`water_${s}`, f))) === '', `Hutan Tepi (water_${s}): ${ruleWater([0, 1, 2, 3].map((f) => r(`water_${s}`, f)))}`);
  const sm = HT.sampleMap(); need(sm.cols === 30 && sm.rows === 17 && sm.ground.length === 30 * 17 && sm.ground.concat(sm.props).every((t) => K.items[t.id]), 'Hutan Tepi: the sample screen is not 30x17 tiles of kit items');

  // render mutants
  const copy = (x, f) => { const d = Uint8ClampedArray.from(x.data); f(d, x.w); return { ...x, data: d }; };
  MUT.push(['a hole in a grass tile', ruleOpaque([['grass_a', copy(r('grass_a'), (d) => { d[3 + 4 * 37] = 0; })]])]);
  MUT.push(['a floating tree', ruleProps([['tree_cemara', copy(r('tree_cemara'), (d, w) => { for (let i = (80 - 6) * w * 4; i < d.length; i++) d[i] = 0; })]])]);
  MUT.push(['a bush drawn as a block', ruleProps([['bush', copy(r('bush'), (d) => { for (let i = 0; i < d.length; i += 4) { d[i] = 95; d[i + 1] = 156; d[i + 2] = 72; d[i + 3] = 255; } })]])]);
  const shifted = (n) => copy(r(n), (d, w) => { d.copyWithin(w * 4 * 3, 0, d.length - w * 4 * 3); });
  MUT.push(['a path edge 3 px off', ruleSeams(compose('path', RING, { path_n: shifted('path_n') }), ['dirt', 'stone'])]);
  MUT.push(['a river corner from another tile', ruleSeams(compose('water', RING, { water_corner_outer_nw: r('water_corner_outer_ne') }), ['water', 'foam'])]);
  MUT.push(['a cliff face 3 px lower', ruleCliff(compose('cliff', RING, { cliff_s: shifted('cliff_s') }))]);
  MUT.push(['a 16x32 cliff tile with grass on top', ruleCliff(compose('cliff', RING, { cliff_corner_outer_sw: copy(r('cliff_corner_outer_sw'), (d, w) => { for (let i = 0; i < w * 4 * 4; i += 4) { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; } }) }))]);
  MUT.push(['a still river', ruleWater([0, 0, 0, 0].map(() => r('water_n', 0)))]);
  MUT.push(['a moving bank', ruleWater([0, 1, 2, 3].map((f) => (f === 2 ? copy(r('water_n', 2), (d) => { d[0] = (d[0] + 40) & 255; }) : r('water_n', f))))]);

  /* ---------- export ---------- */
  const none = parseVfx('none');
  const build = (on, chars = []) => buildAll(chars, none, undefined, null, null, null, null, null, true, false, false, null, false, false, on);
  const dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : null);
  const on = build(true), off = build(false);
  need([on, off].map((b) => b.manifest.minorVersion).join() === '18,11', `versions ${[on, off].map((b) => b.manifest.minorVersion).join()}: 1.18 only with --hutan`);
  let refused = ''; try { buildAll([], none, undefined, null, null, null, null, null, false, false, false, null, false, false, true); } catch (e) { refused = e.message; }
  need(/--hutan needs --godot/.test(refused), '--hutan without --godot was not refused');
  const e0 = vErrors(on.manifest, dims(on), 0); need(e0.length === 0, `--hutan export: ${e0.slice(0, 3).join('; ')}`);
  const c = JSON.parse(JSON.stringify(on.manifest)); c.minorVersion = 11; delete c.env.hutan; delete c.conventions.hutan;
  need(JSON.stringify(c) === JSON.stringify(off.manifest) && Object.keys(on.files).filter((f) => !off.files[f]).join() === 'env-hutan-godot.png' && Object.keys(off.files).every((f) => Buffer.from(off.files[f].data).equals(Buffer.from(on.files[f].data))), '--hutan changed something outside its own key and file');
  // every frame in the sheet is its item's render, pixel for pixel
  const HB = on.manifest.env.hutan, sheet = on.files['env-hutan-godot.png'];
  const cut = (f) => { const o = new Uint8ClampedArray(f.w * f.h * 4); for (let y = 0; y < f.h; y++) o.set(sheet.data.subarray(((f.y + y) * sheet.w + f.x) * 4, ((f.y + y) * sheet.w + f.x + f.w) * 4), y * f.w * 4); return o; };
  for (const [name, t] of Object.entries(HB.tiles)) {
    const frames = t.animation ? HB.animations[t.animation].frames : [t];
    frames.forEach((f, i) => need(Buffer.from(cut(f)).equals(Buffer.from(SE.Env.render(t.item, i).data)), `env-hutan-godot.png: ${name} frame ${i} is not its item`));
  }
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.18.json'), 'utf8'))) === JSON.stringify(on.manifest), 'fixtures/manifest-v1.18.json differs from the current export (regenerate it if the change is intended)');
  const one = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1), out = path.join(os.tmpdir(), `psl-hutan-${process.pid}`);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'one.json'), JSON.stringify(one));
  const cli = (extra) => spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--chars', path.join(out, 'one.json'), '--vfx', 'none', ...extra, '--out', path.join(out, 'x')], { cwd: os.tmpdir(), encoding: 'utf8' });
  const ok = cli(['--godot', '--hutan']), got = path.join(out, 'x/manifest.json');
  need(ok.status === 0 && fs.existsSync(path.join(out, 'x/env-hutan-godot.png')) && JSON.stringify(JSON.parse(fs.readFileSync(got, 'utf8'))) === JSON.stringify(build(true, one).manifest), `--godot --hutan from the command line: exit ${ok.status} ${ok.stderr}`);
  fs.rmSync(path.join(out, 'x'), { recursive: true, force: true });
  const bare = cli(['--hutan']); need(bare.status !== 0 && /--hutan needs --godot/.test(bare.stderr) && !fs.existsSync(path.join(out, 'x')), `--hutan without --godot from the command line: exit ${bare.status} ${bare.stderr}`);
  fs.rmSync(out, { recursive: true, force: true });
  const bad = (what, f) => { const m = JSON.parse(JSON.stringify(on.manifest)); f(m, m.env.hutan); MUT.push([what, vErrors(m, dims(on), 0).join()]); };
  bad('the kit labelled 1.17', (m) => { m.minorVersion = 17; });
  bad('1.18 without the kit', (m) => { delete m.env.hutan; delete m.conventions.hutan; });
  bad('no conventions.hutan', (m) => { delete m.conventions.hutan; });
  bad('a tile missing', (_, h) => { delete h.tiles.water_corner_inner_se; });
  bad('a tile under another name', (_, h) => { h.tiles.cliff_south = h.tiles.cliff_s; delete h.tiles.cliff_s; });
  bad('a river you can walk on', (_, h) => { h.tiles.water_center.footprint = null; });
  bad('a dirt path that blocks', (_, h) => { h.tiles.path_n.footprint = { w: 1, h: 1 }; });
  bad('a cliff face blocking one row', (_, h) => { h.tiles.cliff_s.footprint = { w: 1, h: 1 }; });
  bad('a house blocking its roof', (_, h) => { h.tiles.house_inn.footprint = { w: 6, h: 4 }; });
  bad('a tree anchored on its left', (_, h) => { h.tiles.tree_rindang.anchor = { x: 0, y: 63 }; });
  bad('water_n pointing at water_s', (_, h) => { h.tiles.water_n.item = 'hutan_water_s'; });
  bad('a river of 3 frames', (_, h) => { h.animations.water_e.frames.pop(); });
  bad('a cut thorn bush that blocks', (_, h) => { h.objects.thorn_bush.states.cut.footprint = { w: 1, h: 1 }; });
  bad('a broken bridge you can cross', (_, h) => { h.objects.bridge_mid.states.broken.footprint = null; });
  bad('an object state with a made-up name', (_, h) => { h.objects.bridge_mid.states.fixed = h.objects.bridge_mid.states.intact; });
  bad('an object state on the wrong pixels', (_, h) => { h.animations.thorn_bush_cut.frames[0].x = h.tiles.thorn_bush_closed.x; h.animations.thorn_bush_cut.frames[0].y = h.tiles.thorn_bush_closed.y; });
  bad('two tiles on the same pixels', (_, h) => { Object.assign(h.tiles.grass_b, { x: h.tiles.grass_a.x, y: h.tiles.grass_a.y }); });
  bad('a sheet that is not there', (_, h) => { h.sheet = 'env-hutan.png'; });
  bad('an animation nobody uses', (_, h) => { h.animations.spare = h.animations.water_n; });

  /* ---------- 1.20 (--lights): light props, chapter 1 objects and the light metadata ---------- */
  // the 1.18 atlas keeps its pixels: noting lights draws nothing, and the 1.20 items stay out of it (sha1 of the 1.18 sheet at 90693e2)
  need(crypto.createHash('sha1').update(on.files['env-hutan-godot.png'].data).digest('hex').slice(0, 12) === SHEET18, 'env-hutan-godot.png (1.18) changed its pixels');
  need(HT.V20.join() === LIGHT_TILES.map((n) => `hutan_${n}`).join() && K.list.every((id) => !HT.V20.includes(id)), 'Hutan Tepi: the 1.20 items should be exactly the agreed ones, and out of the 1.18 list');
  const luma = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  let panes = 0, lamps = 0;
  for (const id of Object.keys(K.items)) {
    const n = K.items[id].frames || 1;
    for (let f = 0; f < n; f++) {
      const x = SE.Env.render(id, f), tag = `${id}#${f}`;
      for (const P of x.panes || []) {
        let bright = 0; for (let y = P.y; y < P.y + P.h; y++) for (let k = P.x; k < P.x + P.w; k++) { const i = (y * x.w + k) * 4; if (x.data[i + 3] === 255 && luma(x.data, i) >= 170) bright++; }
        need(bright >= P.w * P.h * 0.75, `${tag}: a pane on dark pixels (${bright} of ${P.w * P.h} bright)`); if (f === 0) panes++;
      }
      for (const L of x.lights || []) { need(L.x >= 0 && L.y >= 0 && L.x <= x.w && L.y <= x.h, `${tag}: a light off its frame`); if (f === 0) lamps++; }
      if (x.smoke) need(x.smoke.x >= 0 && x.smoke.x < x.w && x.smoke.y >= 0 && x.smoke.y < x.h, `${tag}: smoke off its frame`);
      if (f === 0) need(!x.flicker || n > 1, `${tag}: flickers but has one frame`);
    }
  }
  const R0 = (n) => SE.Env.render(`hutan_${n}`, 0), glows = (n) => !!(R0(n).lights && R0(n).lights.length);
  need(['house_darmo', 'house_inn', 'house_shop'].every((n) => (R0(n).panes || []).length === 2) && ['street_lamp'].every((n) => (R0(n).panes || []).length === 1), 'Hutan Tepi: each house window and the lamp glass should be a pane');
  need(['street_lamp', 'torch', 'campfire', 'batu_ukir_lit', 'segel_gua_sealed', 'segel_gua_lit', 'lumut_glow', 'house_darmo', 'house_inn', 'house_shop', 'hut_laras'].every(glows)
    && !['batu_ukir_dim', 'papan_blank', 'papan_posted', 'tree_rindang', 'well', 'bush', 'grass_a', 'water_center'].some(glows), 'Hutan Tepi: lights on what shines (lamps, fire, windows, lit jade), none on the dim stone, the board or the plants');
  need(FIRE.every((n) => R0(n).flicker === 1 && (K.items[`hutan_${n}`].frames || 1) === 4) && Object.keys(K.items).filter((id) => SE.Env.render(id, 0).flicker).length === 2, 'Hutan Tepi: the torch and the campfire flicker (4 frames), nothing else');
  need(['campfire', 'house_darmo', 'house_inn'].every((n) => !!R0(n).smoke) && Object.keys(K.items).filter((id) => SE.Env.render(id, 0).smoke).length === 3, 'Hutan Tepi: smoke from the campfire and the two kitchens only');
  need(['batu_ukir_lit', 'segel_gua_sealed', 'segel_gua_lit', 'lumut_glow'].every((n) => R0(n).lights.every((L) => L.c === '#5fd0b8')) && R0('torch').lights.every((L) => L.c === '#ffa04a'), 'Hutan Tepi: jade light from the Gua Lumut things, fire light from fire');
  // the 1.20 export: opt-in, 1.20 exactly, valid, every frame its item, the 1.20 sample, the command line
  const buildL = (chars = []) => buildAll(chars, none, undefined, null, null, null, null, null, true, false, false, null, false, false, true, true);
  const L20 = buildL(), LB = L20.manifest.env.hutan, lsheet = L20.files['env-hutan-godot.png'];
  need(L20.manifest.minorVersion === 20 && Object.keys(LB.tiles).length === HUTAN_TILES.length + LIGHT_TILES.length && Object.keys(LB.objects).join() === 'thorn_bush,bridge_mid,batu_ukir,papan,segel_gua,lumut', `--lights: version ${L20.manifest.minorVersion} or names`);
  const e20 = vErrors(L20.manifest, dims(L20), 0); need(e20.length === 0, `--lights export: ${e20.slice(0, 3).join('; ')}`);
  let refusedL = ''; try { buildAll([], none, undefined, null, null, null, null, null, true, false, false, null, false, false, false, true); } catch (e) { refusedL = e.message; }
  need(/--lights needs --godot --hutan/.test(refusedL), '--lights without --hutan was not refused');
  const cutL = (f) => { const o = new Uint8ClampedArray(f.w * f.h * 4); for (let y = 0; y < f.h; y++) o.set(lsheet.data.subarray(((f.y + y) * lsheet.w + f.x) * 4, ((f.y + y) * lsheet.w + f.x + f.w) * 4), y * f.w * 4); return o; };
  for (const [name, t] of Object.entries(LB.tiles)) (t.animation ? LB.animations[t.animation].frames : [t]).forEach((f, i) => need(Buffer.from(cutL(f)).equals(Buffer.from(SE.Env.render(t.item, i).data)), `env-hutan-godot.png (1.20): ${name} frame ${i} is not its item`));
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.20.json'), 'utf8'))) === JSON.stringify(L20.manifest), 'fixtures/manifest-v1.20.json differs from the current --godot --hutan --lights export (regenerate it if the change is intended)');
  const outL = path.join(os.tmpdir(), `psl-lights-${process.pid}`), oneL = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1);
  fs.mkdirSync(outL, { recursive: true }); fs.writeFileSync(path.join(outL, 'one.json'), JSON.stringify(oneL));
  const cliL = (extra) => spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--chars', path.join(outL, 'one.json'), '--vfx', 'none', ...extra, '--out', path.join(outL, 'x')], { cwd: os.tmpdir(), encoding: 'utf8' });
  const okL = cliL(['--godot', '--hutan', '--lights']);
  need(okL.status === 0 && JSON.stringify(JSON.parse(fs.readFileSync(path.join(outL, 'x/manifest.json'), 'utf8'))) === JSON.stringify(buildL(oneL).manifest), `--godot --hutan --lights from the command line: exit ${okL.status} ${okL.stderr}`);
  fs.rmSync(path.join(outL, 'x'), { recursive: true, force: true });
  const bareL = cliL(['--godot', '--lights']); need(bareL.status !== 0 && /--lights needs --godot --hutan/.test(bareL.stderr) && !fs.existsSync(path.join(outL, 'x')), `--lights without --hutan from the command line: exit ${bareL.status}`);
  fs.rmSync(outL, { recursive: true, force: true });
  const badL = (what, f) => { const m = JSON.parse(JSON.stringify(L20.manifest)); f(m, m.env.hutan); MUT.push([what, vErrors(m, dims(L20), 0).join()]); };
  badL('the lights labelled 1.18', (m) => { m.minorVersion = 18; });
  badL('1.20 without conventions.lights', (m) => { delete m.conventions.lights; });
  badL('a lamp whose glass moved', (_, h) => { h.tiles.street_lamp.panes[0].y += 6; });
  badL('a window light gone', (_, h) => { h.tiles.house_inn.lights.pop(); });
  badL('a flickering stone', (_, h) => { h.objects.batu_ukir.states.lit.flicker = 1; });
  badL('the dim stone glowing', (_, h) => { h.objects.batu_ukir.states.dim.lights = h.objects.batu_ukir.states.lit.lights; });
  badL('smoke from the well', (_, h) => { h.tiles.well.smoke = { x: 16, y: 2 }; });
  badL('a light with no colour', (_, h) => { delete h.tiles.torch.lights[0].c; });
  badL('the moss missing', (_, h) => { delete h.objects.lumut; });
  badL('a lit seal you can walk into', (_, h) => { h.objects.segel_gua.states.lit.footprint = null; });
  badL('a torch of 3 frames', (_, h) => { h.animations.torch.frames.pop(); });
  bad('light metadata in the 1.18 kit', (_, h) => { h.tiles.house_inn.panes = [{ x: 32, y: 63, w: 12, h: 12 }]; });
  // the 1.21 export (--ambient): on top of --lights only, 1.21 exactly, valid, every prop and ambient frame its item, the critters and
  // butterflies move, the 1.21 sample, the command line
  const buildA = (chars = []) => buildAll(chars, none, undefined, null, null, null, null, null, true, false, false, null, false, false, true, true, true);
  const A21 = buildA(), AB = A21.manifest.env.hutan, AM = A21.manifest.ambient;
  need(A21.manifest.minorVersion === 21 && Object.keys(AB.tiles).length === HUTAN_TILES.length + LIGHT_TILES.length + AMB_TILES.length && Object.keys(AB.objects).join() === Object.keys(LB.objects).join() && AB.animations.grass_tuft.frames.length === 3, `--ambient: version ${A21.manifest.minorVersion}, names or the grass tuft`);
  const e21 = vErrors(A21.manifest, dims(A21), 0); need(e21.length === 0, `--ambient export: ${e21.slice(0, 3).join('; ')}`);
  let refusedA = ''; try { buildAll([], none, undefined, null, null, null, null, null, true, false, false, null, false, false, true, false, true); } catch (e) { refusedA = e.message; }
  need(/--ambient needs --godot --hutan --lights/.test(refusedA), '--ambient without --lights was not refused');
  const cutA = (sh, f) => { const o = new Uint8ClampedArray(f.w * f.h * 4); for (let y = 0; y < f.h; y++) o.set(sh.data.subarray(((f.y + y) * sh.w + f.x) * 4, ((f.y + y) * sh.w + f.x + f.w) * 4), y * f.w * 4); return Buffer.from(o); };
  const isItem = (sh, f, item, i) => cutA(sh, f).equals(Buffer.from(SE.Env.render(item, i).data));
  for (const n of AMB_TILES) { const t = AB.tiles[n]; (t.animation ? AB.animations[t.animation].frames : [t]).forEach((f, i) => need(isItem(A21.files['env-hutan-godot.png'], f, t.item, i), `env-hutan-godot.png (1.21): ${n} frame ${i} is not its item`)); }
  const ash = A21.files['ambient.png'];
  for (const [n, sp] of Object.entries(AM.sprites)) sp.frames.forEach((f, i) => need(isItem(ash, f, sp.item, i), `ambient.png: sprite ${n} frame ${i} is not its item`));
  for (const [n, c] of Object.entries(AM.critters)) for (const [k, a] of Object.entries(c.animations)) a.frames.forEach((f, i) => need(isItem(ash, f, a.item, (k.startsWith('walk') ? 2 : 0) + i), `ambient.png: ${n} ${k} frame ${i} is not its item`));
  const moves = (fr, sh = ash) => new Set(fr.map((f) => cutA(sh, f).toString('base64'))).size === fr.length;
  need(Object.values(AM.critters).every((c) => Object.values(c.animations).every((a) => moves(a.frames))) && ['butterfly_pink', 'butterfly_gold', 'butterfly_blue', 'bird'].every((n) => moves(AM.sprites[n].frames)) && moves(AB.animations.grass_tuft.frames, A21.files['env-hutan-godot.png']), 'ambient: a critter, butterfly, bird or the grass tuft has two frames the same');
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.21.json'), 'utf8'))) === JSON.stringify(A21.manifest), 'fixtures/manifest-v1.21.json differs from the current --godot --hutan --lights --ambient export (regenerate it if the change is intended)');
  const outA = path.join(os.tmpdir(), `psl-ambient-${process.pid}`);
  fs.mkdirSync(outA, { recursive: true }); fs.writeFileSync(path.join(outA, 'one.json'), JSON.stringify(oneL));
  const cliA = (extra) => spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--chars', path.join(outA, 'one.json'), '--vfx', 'none', ...extra, '--out', path.join(outA, 'x')], { cwd: os.tmpdir(), encoding: 'utf8' });
  const okA = cliA(['--godot', '--hutan', '--lights', '--ambient']);
  need(okA.status === 0 && fs.existsSync(path.join(outA, 'x/ambient.png')) && JSON.stringify(JSON.parse(fs.readFileSync(path.join(outA, 'x/manifest.json'), 'utf8'))) === JSON.stringify(buildA(oneL).manifest), `--godot --hutan --lights --ambient from the command line: exit ${okA.status} ${okA.stderr}`);
  fs.rmSync(path.join(outA, 'x'), { recursive: true, force: true });
  const bareA = cliA(['--godot', '--hutan', '--ambient']); need(bareA.status !== 0 && /--ambient needs --godot --hutan --lights/.test(bareA.stderr) && !fs.existsSync(path.join(outA, 'x')), `--ambient without --lights from the command line: exit ${bareA.status}`);
  fs.rmSync(outA, { recursive: true, force: true });
  const badA = (what, f) => { const m = JSON.parse(JSON.stringify(A21.manifest)); f(m, m.env.hutan, m.ambient); MUT.push([what, vErrors(m, dims(A21), 0).join()]); };
  badA('the ambient labelled 1.20', (m) => { m.minorVersion = 20; });
  badA('1.21 without manifest.ambient', (m) => { delete m.ambient; });
  badA('1.21 without conventions.ambient', (m) => { delete m.conventions.ambient; });
  badA('a butterfly with one frame', (_, h, a) => { a.sprites.butterfly_pink.frames.pop(); });
  badA('a cat walking on the hen\'s frames', (_, h, a) => { a.critters.cat.animations.walk_left = a.critters.chicken.animations.walk_left; });
  badA('a cat that cannot idle right', (_, h, a) => { delete a.critters.cat.animations.idle_right; });
  badA('a bird off its sheet', (_, h, a) => { a.sprites.bird.frames[0].x = a.sheetW; });
  badA('a smoke puff on the bird', (_, h, a) => { Object.assign(a.sprites.smoke_puff.frames[0], { x: a.sprites.bird.frames[0].x, y: a.sprites.bird.frames[0].y }); });
  badA('a bench you walk through', (_, h) => { h.tiles.bench.footprint = null; });
  badA('a still grass tuft', (_, h) => { delete h.tiles.grass_tuft.animation; });
  badA('the density props missing', (_, h) => { delete h.tiles.fallen_log; });
  badA('a critter on another sheet', (_, h, a) => { a.critters.chicken.sheet = 'env-hutan-godot.png'; });
  badA('a butterfly too slow', (_, h, a) => { a.sprites.butterfly_gold.frames[1].duration = 400; });
  for (const [what, err] of MUT) need(!!err, `Hutan Tepi mutation not caught: ${what}`);
  return { tiles: Object.keys(HB.tiles).length, objects: Object.keys(HB.objects).length, items: Object.keys(K.items).length, frames: ground.length + props.length, sheet: `${HB.sheetW}x${HB.sheetH}`, mutations: MUT.length, lit: LIGHT_TILES.length, panes, lamps, sheet20: `${LB.sheetW}x${LB.sheetH}`, amb: AMB_TILES.length, sprites: Object.keys(AM.sprites).length, critters: Object.keys(AM.critters).length, ambSheet: `${AM.sheetW}x${AM.sheetH}`, sheet21: `${AB.sheetW}x${AB.sheetH}` };
}
