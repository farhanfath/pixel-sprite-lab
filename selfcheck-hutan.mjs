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

const SIDES = ['center', 'n', 's', 'w', 'e', ...['outer', 'inner'].flatMap((k) => ['nw', 'ne', 'sw', 'se'].map((d) => `corner_${k}_${d}`))];
const TALL = ['s', 'corner_outer_sw', 'corner_outer_se', 'corner_inner_sw', 'corner_inner_se'];
export const HUTAN_TILES = ['grass_a', 'grass_b', 'grass_flower', ...SIDES.map((s) => `path_${s}`), ...SIDES.map((s) => `water_${s}`), ...SIDES.slice(1).map((s) => `cliff_${s}`), 'cliff_stairs',
  'tree_rindang', 'tree_cemara', 'tree_kelapa', 'bush', 'fence_h', 'fence_v', 'fence_h_broken', 'well', 'house_darmo', 'house_inn', 'house_shop', 'hut_laras',
  'thorn_bush_closed', 'thorn_bush_cut', 'bridge_end_w', 'bridge_end_e', 'bridge_mid', 'bridge_mid_broken'];
// what each prop is: size, and footprint (null = walkable); houses block their bottom two rows across their width
const PROPS = { tree_rindang: [64, 88, 1, 1], tree_cemara: [40, 80, 1, 1], tree_kelapa: [48, 96, 1, 1], bush: [16, 16, 1, 1], fence_h: [16, 16, 1, 1], fence_v: [16, 16, 1, 1], fence_h_broken: [16, 16],
  well: [32, 32, 2, 1], house_darmo: [112, 96, 7, 2], house_inn: [128, 96, 8, 2], house_shop: [112, 96, 7, 2], hut_laras: [96, 88, 6, 2], thorn_bush_closed: [16, 16, 1, 1], thorn_bush_cut: [16, 16],
  bridge_end_w: [16, 16], bridge_end_e: [16, 16], bridge_mid: [16, 16], bridge_mid_broken: [16, 16, 1, 1] };
const OBJECTS = { thorn_bush: { closed: 'thorn_bush_closed', cut: 'thorn_bush_cut' }, bridge_mid: { intact: 'bridge_mid', broken: 'bridge_mid_broken' } };

// the env.hutan block of a manifest (called by validateManifest for every manifest): 1.18 exactly when it is there
export function validateHutan(man, need, pngSize, SE) {
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), own = (o, k) => obj(o) && Object.prototype.hasOwnProperty.call(o, k), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const H = obj(man.env) ? man.env.hutan : undefined, on = H !== undefined;
  const ch1 = !!man.mapFoes && typeof man.mapFoes === 'object' && Object.keys(man.mapFoes).some((id) => SE.MapFoes.chapter1.includes(id));
  need((man.minorVersion === 18) === (on && !ch1) && on === (typeof man.conventions.hutan === 'string') && (!on || 'godot' in man), `minorVersion ${man.minorVersion} with${on ? '' : 'out'} env.hutan (1.18, env.hutan, conventions.hutan and godot come together)`);
  if (!on) return;
  const dim = obj(H) && typeof H.sheet === 'string' && pngSize(H.sheet), K = SE.Env.kits.hutan;
  need(obj(H) && H.sheet === 'env-hutan-godot.png' && dim && dim.w === H.sheetW && dim.h === H.sheetH && H.tile === 16, 'env.hutan: not an object, or sheet size');
  if (!obj(H)) return;
  const tiles = obj(H.tiles) ? H.tiles : {}, objs = obj(H.objects) ? H.objects : {}, anims = obj(H.animations) ? H.animations : {}, rects = [];
  const inSheet = (f) => obj(f) && f.x >= 0 && f.y >= 0 && f.w > 0 && f.h > 0 && f.x + f.w <= H.sheetW && f.y + f.h <= H.sheetH;
  need(Object.keys(tiles).slice().sort().join() === HUTAN_TILES.slice().sort().join(), `env.hutan: tiles should be exactly the agreed names (${Object.keys(tiles).length} of ${HUTAN_TILES.length})`);
  for (const [name, t] of Object.entries(tiles)) {
    const D = obj(t) && own(K.items, t.item) ? K.items[t.item] : null;
    need(!!D && t.item === `hutan_${name}`, `env.hutan tile ${name}: not its item of the Hutan Tepi kit`); if (!D) continue;
    const m = /^(path|water|cliff)_(.+)$/.exec(name), P = PROPS[name], fp = t.footprint;
    const tall = m && m[1] === 'cliff' && TALL.includes(m[2]);
    const ok = /^grass_/.test(name) ? D.kind === 'tile' && D.w === 16 && D.h === 16 && fp === null
      : name === 'cliff_stairs' ? D.kind === 'tile' && D.w === 16 && D.h === 32 && fp === null
      : m && m[1] === 'path' ? D.kind === 'tile' && D.w === 16 && D.h === 16 && fp === null
      : m && m[1] === 'water' ? D.kind === 'tile' && D.w === 16 && D.h === 16 && same(fp, { w: 1, h: 1 }) && D.frames === 4
      : m ? D.kind === 'tile' && D.w === 16 && D.h === (tall ? 32 : 16) && same(fp, { w: 1, h: tall ? 2 : 1 })
      : !!P && D.kind === 'prop' && D.w === P[0] && D.h === P[1] && same(fp, P.length > 2 ? { w: P[2], h: P[3] } : null);
    need(ok, `env.hutan tile ${name}: kind, size or footprint is not what the name means`);
    need(inSheet(t) && t.w === D.w && t.h === D.h && same(t.anchor, { x: D.w >> 1, y: D.h - 1 }) && same(fp, D.footprint || null), `env.hutan tile ${name}: rect, anchor or footprint`);
    const a = (D.frames || 1) > 1 && own(anims, name) ? anims[name] : null;
    need((D.frames || 1) > 1 ? t.animation === name && !!a && a.tile === name && a.loop === true && Array.isArray(a.frames) && a.frames.length === D.frames && same(a.frames[0], { ...a.frames[0], x: t.x, y: t.y, w: t.w, h: t.h }) : t.animation === undefined, `env.hutan tile ${name}: animation`);
    if (a && Array.isArray(a.frames)) a.frames.forEach((f) => { need(inSheet(f) && f.w === t.w && f.h === t.h && Number.isInteger(f.duration) && f.duration > 0, `env.hutan tile ${name}: animation frame`); rects.push([name, f]); });
    else if (inSheet(t)) rects.push([name, t]);
  }
  need(Object.keys(objs).join() === Object.keys(OBJECTS).join(), `env.hutan: objects should be exactly ${Object.keys(OBJECTS).join(', ')}`);
  for (const [o, ob] of Object.entries(objs)) {
    const want = own(OBJECTS, o) ? OBJECTS[o] : null;
    need(obj(ob) && !!want && obj(ob.states) && Object.keys(ob.states).join() === Object.keys(want).join() && ob.frameW === 16 && ob.frameH === 16 && same(ob.anchor, { x: 8, y: 15 }), `env.hutan object ${o}: unknown, states, size or anchor`);
    if (!obj(ob) || !obj(ob.states) || !want) continue;
    for (const [st, s] of Object.entries(ob.states)) {
      const a = obj(s) && own(anims, s.animation) ? anims[s.animation] : null, t = tiles[want[st]];
      const blocks = st === 'closed' || st === 'broken';
      need(!!a && s.animation === `${o}_${st}` && a.object === o && a.state === st && a.loop === false && Array.isArray(a.frames) && a.frames.length === 1, `env.hutan object ${o}/${st}: animation`);
      need(obj(s) && same(s.footprint, blocks ? { w: 1, h: 1 } : null), `env.hutan object ${o}/${st}: footprint (${blocks ? 'blocks' : 'walkable'})`);
      if (a && Array.isArray(a.frames) && obj(t)) need(same(a.frames[0], { x: t.x, y: t.y, w: t.w, h: t.h, duration: 100 }), `env.hutan object ${o}/${st}: not the pixels of tile ${want[st]}`);
    }
  }
  need(Object.keys(anims).every((n) => (obj(tiles[n]) && tiles[n].animation === n) || Object.values(objs).some((ob) => obj(ob) && obj(ob.states) && Object.values(ob.states).some((s) => obj(s) && s.animation === n))), 'env.hutan: an animation that no tile or object state uses');
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const [a, b] = [rects[i][1], rects[j][1]];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) need(false, `env.hutan: ${rects[i][0]} overlaps ${rects[j][0]}`);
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
  for (const [what, err] of MUT) need(!!err, `Hutan Tepi mutation not caught: ${what}`);
  return { tiles: Object.keys(HB.tiles).length, objects: Object.keys(HB.objects).length, items: Object.keys(K.items).length, frames: ground.length + props.length, sheet: `${HB.sheetW}x${HB.sheetH}`, mutations: MUT.length };
}
