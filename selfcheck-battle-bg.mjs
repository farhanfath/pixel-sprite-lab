// Pixel Sprite Lab: selfcheck-battle-bg.mjs, called by selfcheck.mjs (npm test).
// ELYVANE's battle backdrop Gua Lumut, manifest 1.17 (--battle-bg). Checks, at the game's own positions (copied below from
// src/view/battle.gd and src/ui/hud.gd, farhanfath/elyvane main 915e515): opaque 480x270, always the same; dark, and calm where units
// stand and behind the turn queue; the wall ends at floorY; the dark foes' outlines and the HP bar's two colours stand out from it;
// the export is opt-in and changes nothing else, the 1.17 sample is exact, and each rule is shown failing on a mutant.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { decodePNG, sha1 } from './skills/pixel-sprite-lab/fx-sheets.mjs';
import { is25, is26 } from './selfcheck-p2.mjs';

const PARTY = [[310, 146], [332, 168], [354, 190]];
// the foe's feet: the middle one at x 148, the others beside it (foe_spot)
const DARK_FOES = { 'naga-gua': [[148, 168]], 'kelelawar-gua': [[180, 146], [148, 168], [196, 146], [100, 190]], 'babi-hutan-raja': [[148, 168]] };
const QUEUE = [172, 3, 130, 20], STAND = [84, 136, 292, 60];  // x, y, w, h
const HP_BAR = ['#1d1820', '#d0605e'];  // its track and its colour

export function checkBattleBg(T) {
  const { SE, HERE, need, vErrors, buildAll, loadChars, parseVfx, parseIcons } = T;
  const B = SE.BattleBg, bg = B.render(), W = 480, H = 270, MUT = [];
  const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  const stats = (r, [x0, y0, w, h]) => { let n = 0, s = 0, q = 0, max = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const v = lum(r.data, (y * W + x) * 4); n++; s += v; q += v * v; if (v > max) max = v; } return { mean: s / n, sd: Math.sqrt(Math.max(0, q / n - (s / n) ** 2)), max }; };

  function ruleSheet(r) {
    if (r.w !== W || r.h !== H || r.data.length !== W * H * 4) return `size ${r.w}x${r.h}`;
    for (let i = 3; i < r.data.length; i += 4) if (r.data[i] !== 255) return 'a hole';
    return '';
  }
  // dark: no pixel near the numbers' and effects' light colours; calm: little variation under the units and behind the queue
  function ruleDark(r) {
    const a = stats(r, [0, 0, W, H]), st = stats(r, STAND), q = stats(r, QUEUE);
    if (a.max > 115) return `a pixel of luminance ${a.max.toFixed(0)}`;
    if (st.mean < 70 || st.mean > 95) return `the floor under the units has luminance ${st.mean.toFixed(0)}`;
    if (st.sd > 8) return `the floor under the units is busy (${st.sd.toFixed(1)})`;
    return q.sd > 12 ? `busy behind the turn queue (${q.sd.toFixed(1)})` : '';
  }
  // the wall ends at floorY: the rows below are lighter than those above, and every foot is below the line
  function ruleFloor(r, y) {
    const up = stats(r, [0, y - 14, W, 12]).mean, down = stats(r, [0, y + 4, W, 12]).mean;
    if (down - up < 8) return `no edge at y ${y}`;
    return PARTY.concat(...Object.values(DARK_FOES)).some((p) => p[1] <= y + 20) ? 'feet at the wall' : '';
  }
  // the mean difference in luminance between a foe's outer pixels and the backdrop pixel next to each
  function contrast(r, id, [fx, fy]) {
    const s = SE.Foes.render(SE.Foes.BUILTIN.find((f) => f.id === id), { pose: 'idle', frame: 0 }), solid = (x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.data[(y * s.w + x) * 4 + 3] === 255;
    let n = 0, sum = 0;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (solid(x, y)) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!solid(x + i, y + j)) {
      const bx = fx - s.anchor.x + x + i, by = fy - s.anchor.y + y + j;
      n++; sum += Math.abs(lum(s.data, (y * s.w + x) * 4) - lum(r.data, (by * W + bx) * 4));
    }
    return sum / n;
  }
  function ruleFoes(r) {
    for (const [id, spots] of Object.entries(DARK_FOES)) for (const p of spots) if (contrast(r, id, p) < 28) return `${id} at ${p}: outline only ${contrast(r, id, p).toFixed(0)} from the backdrop`;
    return '';
  }
  function ruleBar(r) {
    const c = HP_BAR.map((h) => lum(SE.color.hex2rgb(h), 0)), m = stats(r, STAND).mean;
    return c.some((v) => Math.abs(v - m) < 25) ? 'an HP bar colour sinks into the floor' : '';
  }
  for (const [n, e] of [['sheet', ruleSheet(bg)], ['dark', ruleDark(bg)], ['floor', ruleFloor(bg, B.floorY)], ['foes', ruleFoes(bg)], ['bar', ruleBar(bg)]]) need(e === '', `battle backdrop (${n}): ${e}`);
  need(Buffer.from(B.render().data).equals(Buffer.from(bg.data)) && B.floorY === 110, 'battle backdrop: not the same twice, or floorY is not 110');
  const mut = (f) => { const d = Uint8ClampedArray.from(bg.data); for (let i = 0; i < d.length; i += 4) f(d, i, (i / 4) % W, Math.floor(i / 4 / W)); return { w: W, h: H, data: d }; };
  const scale = (k) => mut((d, i) => { d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; });
  MUT.push(['a hole', ruleSheet(mut((d, i, x, y) => { if (x === 9 && y === 9) d[i + 3] = 0; }))]);
  MUT.push(['another size', ruleSheet({ w: W, h: 269, data: bg.data.subarray(0, W * 269 * 4) })]);
  MUT.push(['a bright backdrop', ruleDark(scale(1.5))]);
  MUT.push(['a lamp in the wall', ruleDark(mut((d, i, x, y) => { if (x > 60 && x < 70 && y > 50 && y < 60) d[i] = d[i + 1] = d[i + 2] = 220; }))]);
  MUT.push(['a checkered floor', ruleDark(mut((d, i, x, y) => { if (y > 110 && ((x >> 4) + (y >> 4)) % 2) { d[i] *= 0.7; d[i + 1] *= 0.7; d[i + 2] *= 0.7; } }))]);
  MUT.push(['a pattern behind the queue', ruleDark(mut((d, i, x, y) => { if (y < 24 && (x >> 2) % 2) d[i] = d[i + 1] = d[i + 2] = 90; }))]);
  MUT.push(['no edge between wall and floor', ruleFloor(mut((d, i) => { d[i] = d[i + 1] = d[i + 2] = 70; }), B.floorY)]);
  MUT.push(['the wall down to the feet', ruleFloor(bg, 150)]);
  MUT.push(['foes lost in the dark', ruleFoes(scale(0.45))]);
  MUT.push(['an HP bar lost on the floor', ruleBar(scale(1.35))]);

  /* ---------- export ---------- */
  const none = parseVfx('none'), ALL = parseIcons('all,weapon,armor,accessory,node');
  const build = (on, all = false, chars = []) => buildAll(chars, none, undefined, null, null, null, null, null, false, false, false, all ? ALL : null, all, on);
  const dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : null);
  const on = build(true), off = build(false), full = build(true, true), old = build(false, true);
  need([on, off, full, old].map((b) => b.manifest.minorVersion).join() === '17,8,17,16', `versions ${[on, off, full, old].map((b) => b.manifest.minorVersion).join()}: 1.17 only with --battle-bg`);
  for (const [n, b] of Object.entries({ on, full })) { const e = vErrors(b.manifest, dims(b), 0); need(e.length === 0, `--battle-bg export (${n}): ${e.slice(0, 3).join('; ')}`); }
  for (const [a, b] of [[on, off], [full, old]]) {
    const c = JSON.parse(JSON.stringify(a.manifest)); c.minorVersion = b.manifest.minorVersion; delete c.battleBg; delete c.conventions.battleBg;
    need(JSON.stringify(c) === JSON.stringify(b.manifest) && Object.keys(a.files).filter((f) => !b.files[f]).join() === 'battle-gua-lumut.png' && Object.keys(b.files).every((f) => Buffer.from(b.files[f].data).equals(Buffer.from(a.files[f].data))), '--battle-bg changed something outside its own key and file');
  }
  need(Buffer.from(on.files['battle-gua-lumut.png'].data).equals(Buffer.from(bg.data)), 'battle-gua-lumut.png is not the backdrop');
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.17.json'), 'utf8'))) === JSON.stringify(on.manifest), 'fixtures/manifest-v1.17.json differs from the current export (regenerate it if the change is intended)');
  const one = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1), out = path.join(os.tmpdir(), `psl-battlebg-${process.pid}`);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'one.json'), JSON.stringify(one));
  const cli = spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--chars', path.join(out, 'one.json'), '--vfx', 'none', '--battle-bg', '--out', path.join(out, 'x')], { cwd: os.tmpdir(), encoding: 'utf8' }), got = path.join(out, 'x/manifest.json');
  need(cli.status === 0 && fs.existsSync(path.join(out, 'x/battle-gua-lumut.png')) && JSON.stringify(JSON.parse(fs.readFileSync(got, 'utf8'))) === JSON.stringify(build(true, false, one).manifest), `--battle-bg from the command line: exit ${cli.status} ${cli.stderr}`);
  fs.rmSync(out, { recursive: true, force: true });
  const bad = (what, f) => { const m = JSON.parse(JSON.stringify(on.manifest)); f(m); MUT.push([what, vErrors(m, dims(on), 0).join()]); };
  bad('the backdrop labelled 1.16', (m) => { m.minorVersion = 16; });
  bad('1.17 without its backdrop', (m) => { delete m.battleBg; delete m.conventions.battleBg; });
  bad('no conventions.battleBg', (m) => { delete m.conventions.battleBg; });
  bad('another floor line', (m) => { m.battleBg.floorY = 120; });
  bad('a sheet that is not there', (m) => { m.battleBg.sheet = 'battle.png'; });
  for (const [what, err] of MUT) need(!!err, `battle backdrop mutation not caught: ${what}`);
  const colors = new Set(); for (let i = 0; i < bg.data.length; i += 4) colors.add((bg.data[i] << 16) | (bg.data[i + 1] << 8) | bg.data[i + 2]);
  return { colors: colors.size, floor: stats(bg, STAND).mean.toFixed(0), wall: stats(bg, [0, 0, W, 110]).mean.toFixed(0), mutations: MUT.length,
    contrast: Object.entries(DARK_FOES).map(([id, s]) => `${id} ${Math.min(...s.map((p) => contrast(bg, id, p))).toFixed(0)}`).join(', ') };
}

// ---------- 1.24: the forest's backdrops (--battle-bg-hutan, manifest.battleBgs), the crit plate and EXP icon (--battle-ui) ----------
export function validateBattleBgs(man, need, pngSize, SE) {
  const on = 'battleBgs' in man, ui = 'battleUi' in man, B = SE.BattleBgHutan, U = SE.BattleUi, obj = (v) => !!v && typeof v === 'object';
  need((man.minorVersion === 24) === ((on || ui) && !is25(man) && !is26(man)) && on === (typeof man.conventions.battleBgs === 'string') && ui === (typeof man.conventions.battleUi === 'string'), `minorVersion ${man.minorVersion} with${on ? '' : 'out'} battleBgs, with${ui ? '' : 'out'} battleUi (1.24, each with its convention)`);
  if (on) {
    need(obj(man.battleBgs) && Object.keys(man.battleBgs).join() === B.list.join(), 'battleBgs: ids');
    for (const [id, b] of Object.entries(man.battleBgs || {})) { const d = obj(b) && typeof b.sheet === 'string' && pngSize(b.sheet); need(obj(b) && b.id === id && b.sheet === `battle-${id}.png` && b.w === 480 && b.h === 270 && b.floorY === 110 && d && d.w === 480 && d.h === 270, `battleBgs ${id}: id, sheet, size or floorY`); }
  }
  if (ui) {
    const b = man.battleUi, d = obj(b) && typeof b.sheet === 'string' && pngSize(b.sheet), S = obj(b) && obj(b.sprites) ? b.sprites : {};
    need(d && d.w === b.sheetW && d.h === b.sheetH && Object.keys(S).join() === U.list.join() && U.list.every((id) => S[id].w === U.items[id].w && S[id].h === U.items[id].h && S[id].x >= 0 && S[id].y >= 0 && S[id].x + S[id].w <= b.sheetW && S[id].y + S[id].h <= b.sheetH), 'battleUi: sheet, ids or rects');
    const p = S.crit_plate || {}, t = p.text;
    need(obj(t) && t.x >= 0 && t.y >= 0 && t.x + t.w <= p.w && t.y + t.h <= p.h, 'battleUi crit_plate: text box');
  }
}
// sha1 of the pixels of the approved pictures
const SHA = { 'hutan-tepi': '4e1c55d36c85e331cbd4d8806d8c64933edbf85c', 'hutan-gelap': '7e0b5780eff6563b14e27dea032e2ea3fd39abba', crit_plate: 'd605619f269823181055bc69628ad9c320959276', exp: '28b755b0dfdec2f5c2ac8182ef0cb88b14e2b432' };
// The foes of the forest where the game puts them. A foe reads by hue as well as by light, so the measure is the mean RGB distance between
// each of its pixels and the backdrop pixel it covers; also with the game's poison tint (UnitView.set_statuses: 45% #5f9a3e).
export function checkBattleBgHutan({ SE, HERE, need, buildAll, loadChars, loadFoes, parseMapFoes, parseVfx, vErrors }) {
  const B = SE.BattleBgHutan, W = 480, H = 270, MUT = [], day = B.render('hutan-tepi').data, out = {};
  const SPOTS = [[204, 146], [148, 168], [92, 190]], FOES = ['lendir-lumut', 'jamur-racun', 'babi-hutan', 'babi-hutan-raja'], TINT = [95, 154, 62].map((v) => 1 + (v / 255 - 1) * 0.45);
  const UNITS = PARTY.concat([[188, 146], [196, 146], [148, 168], [108, 190], [100, 190]]);
  const LIMIT = { 'hutan-tepi': 70, 'hutan-gelap': 50 };  // the dark floor is nearer to the dark foes: the Babi Hutan, the closest, measures 55
  const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  const mean = (d, [x0, y0, w, h]) => { let s = 0, q = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const v = lum(d, (y * W + x) * 4); s += v; q += v * v; } const n = w * h; return { mean: s / n, sd: Math.sqrt(q / n - (s / n) ** 2) }; };
  function apart(d, id, [fx, fy], poison) {
    const s = SE.Foes.render(SE.Foes.BUILTIN.find((f) => f.id === id), { pose: 'idle', frame: 0 });
    let n = 0, sum = 0;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.data[(y * s.w + x) * 4 + 3] === 255) {
      const i = (y * s.w + x) * 4, j = ((fy - s.anchor.y + y) * W + fx - s.anchor.x + x) * 4;
      n++; sum += Math.hypot(...[0, 1, 2].map((c) => s.data[i + c] * (poison ? TINT[c] : 1) - d[j + c]));
    }
    return sum / n;
  }
  const worst = (d, id) => Math.min(...SPOTS.flatMap((p) => [apart(d, id, p, false), apart(d, id, p, true)]));
  function rule(id, d) {
    for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) return 'a hole';
    for (const [x, y] of UNITS) {  // calm behind every unit; turf, roots and leaves lie between them
      const st = mean(d, [x - 22, y - 24, 44, 30]);
      if (st.sd > 13) return `busy behind the unit at ${x}, ${y} (${st.sd.toFixed(1)})`;
    }
    const all = mean(d, [84, 136, 292, 60]).mean;  // as in Gua Lumut's ruleBar
    if (HP_BAR.some((h) => Math.abs(all - lum(SE.color.hex2rgb(h), 0)) < 25)) return `an HP bar colour sinks into the floor (${all.toFixed(0)})`;
    if (mean(d, [0, 114, W, 12]).mean - mean(d, [0, 96, W, 12]).mean < 5) return 'no edge at floorY';
    for (const f of FOES) if (worst(d, f) < LIMIT[id]) return `${f} is only ${worst(d, f).toFixed(0)} from the backdrop`;
    return '';
  }
  need(B.list.join() === 'hutan-tepi,hutan-gelap' && B.floorY === 110, 'forest backdrops: ids or floorY');
  for (const id of B.list) {
    const r = B.render(id), e = rule(id, r.data);
    need(e === '' && r.w === W && r.h === H, `${id}: ${e}`);
    need(Buffer.from(B.render(id).data).equals(Buffer.from(r.data)), `${id}: not the same twice`);
    need(sha1(r.data) === SHA[id], `${id}: the picture changed (sha1 ${sha1(r.data)}); if that is intended, look at it and update SHA`);
    out[id] = `floor ${mean(r.data, [84, 136, 292, 60]).mean.toFixed(0)}, ` + FOES.map((f) => `${f} ${worst(r.data, f).toFixed(0)}`).join(', ');
  }
  need(mean(B.render('hutan-gelap').data, [0, 0, W, H]).mean < mean(day, [0, 0, W, H]).mean * 0.7, 'hutan-gelap is not clearly darker than hutan-tepi');
  const floor = (hex) => { const d = Uint8ClampedArray.from(day), c = SE.color.hex2rgb(hex); for (let i = 110 * W * 4; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = c[k]; return d; };
  MUT.push(['a bright green floor', rule('hutan-tepi', floor('#79ad4c'))], ['a dark brown floor', rule('hutan-gelap', floor('#4a3228'))], ['a hole', rule('hutan-tepi', Uint8ClampedArray.from(day, (v, i) => (i === 43 ? 0 : v)))]);
  for (const id of SE.BattleUi.list) need(SE.BattleUi.render(id).oob === 0, `battle UI ${id}: drawn outside its frame`);

  const build = (bgs, ui, cave) => buildAll([], parseVfx('none'), undefined, null, null, null, null, null, false, false, false, null, false, cave, false, false, false, false, false, false, bgs, ui);
  const dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : null), bgFiles = B.list.map((id) => `battle-${id}.png`);
  for (const [bgs, ui, cave, files] of [[true, false, false, bgFiles], [false, true, false, ['battle-ui.png']], [true, true, true, [...bgFiles, 'battle-ui.png']]]) {
    const on = build(bgs, ui, cave), off = build(false, false, cave), e = vErrors(on.manifest, dims(on), 0), c = JSON.parse(JSON.stringify(on.manifest));
    need(on.manifest.minorVersion === 24 && e.length === 0, `1.24 export: ${on.manifest.minorVersion} ${e.slice(0, 3).join('; ')}`);
    c.minorVersion = off.manifest.minorVersion; for (const k of ['battleBgs', 'battleUi']) { delete c[k]; delete c.conventions[k]; }
    need(JSON.stringify(c) === JSON.stringify(off.manifest) && Object.keys(on.files).filter((f) => !off.files[f]).sort().join() === files.slice().sort().join() && Object.keys(off.files).every((f) => Buffer.from(off.files[f].data).equals(Buffer.from(on.files[f].data))), '--battle-bg-hutan or --battle-ui changed something outside its own keys and files');
    if (bgs) for (const id of B.list) need(Buffer.from(on.files[`battle-${id}.png`].data).equals(Buffer.from(B.render(id).data)), `battle-${id}.png is not the backdrop`);
  }
  const on = build(true, true, false);
  // battle-ui.png holds each piece's own pixels; the plate is solid behind the whole number
  { const P = on.files['battle-ui.png'], S = on.manifest.battleUi.sprites;
    for (const id of SE.BattleUi.list) {
      const r = S[id], c = Buffer.concat(Array.from({ length: r.h }, (_, y) => Buffer.from(P.data.subarray(((r.y + y) * P.w + r.x) * 4, ((r.y + y) * P.w + r.x + r.w) * 4))));
      need(c.equals(Buffer.from(SE.BattleUi.render(id).data)) && sha1(c) === SHA[id], `battle-ui.png ${id}: not the piece, or it changed (sha1 ${sha1(c)})`);
      const t = r.text; if (t) { let gap = 0; for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) if (c[(y * r.w + x) * 4 + 3] !== 255) gap++; need(gap === 0, `battle-ui.png ${id}: ${gap} see-through pixels in the text box`); }
    } }
  // 1.23 and 1.24 in one export: 1.24, both parts whole, and without its own keys and files the 1.23 export
  { const boss = 'babi-hutan-raja', one = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1);
    const both = (b) => buildAll(one, parseVfx('none'), undefined, null, null, loadFoes(boss), null, parseMapFoes(`chapter1,${boss}`), false, false, false, null, false, false, false, false, false, true, true, true, b, b);
    const a = both(true), z = both(false), e = vErrors(a.manifest, dims(a), 1), c = JSON.parse(JSON.stringify(a.manifest));
    need(a.manifest.minorVersion === 24 && z.manifest.minorVersion === 23 && e.length === 0 && 'portraits' in c && 'battleBgs' in c && 'battleUi' in c && !!c.mapFoes[boss].moss, `1.23 with 1.24: ${a.manifest.minorVersion} ${e.slice(0, 3).join('; ')}`);
    c.minorVersion = 23; for (const k of ['battleBgs', 'battleUi']) { delete c[k]; delete c.conventions[k]; }
    need(JSON.stringify(c) === JSON.stringify(z.manifest) && Object.keys(z.files).every((f) => Buffer.from(z.files[f].data).equals(Buffer.from(a.files[f].data))), '1.24 beside 1.23 changed a 1.23 part'); }
  // the command line: both options, and --battle-ui alone
  { const out = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-bg-')), X = path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs');
    const want = [...B.list.map((id) => `battle-${id}.png`), 'battle-ui.png'];
    for (const [args, has] of [[['--battle-bg-hutan', '--battle-ui'], want], [['--battle-ui'], want.slice(2)]]) {
      const d = path.join(out, args.join('')), r = spawnSync(process.execPath, [X, '--vfx', 'none', '--out', d, ...args], { cwd: out, encoding: 'utf8' }), m = r.status === 0 ? JSON.parse(fs.readFileSync(path.join(d, 'manifest.json'), 'utf8')) : {};
      need(r.status === 0 && m.minorVersion === 24 && ('battleBgs' in m) === has.includes('battle-hutan-tepi.png') && ('battleUi' in m) === has.includes('battle-ui.png') && want.every((f) => fs.existsSync(path.join(d, f)) === has.includes(f)), `${args.join(' ')} from the command line: exit ${r.status} ${r.stderr}`);
      if (r.status === 0) for (const f of has) { const p = decodePNG(fs.readFileSync(path.join(d, f))); need(Buffer.from(p.data).equals(Buffer.from(on.files[f].data)), `${f} from the command line: other pixels`); }
    }
    fs.rmSync(out, { recursive: true, force: true }); }
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.24.json'), 'utf8'))) === JSON.stringify(on.manifest), 'fixtures/manifest-v1.24.json differs from the current export (regenerate it if the change is intended)');
  for (const [what, f] of [['1.24 labelled 1.23', (m) => { m.minorVersion = 23; }], ['1.24 without its parts', (m) => { delete m.battleBgs; delete m.battleUi; }], ['another floor line', (m) => { m.battleBgs['hutan-gelap'].floorY = 120; }],
    ['a backdrop missing', (m) => { delete m.battleBgs['hutan-gelap']; }], ['a rect past the sheet', (m) => { m.battleUi.sprites.exp.x = 60; }], ['a text box past the plate', (m) => { m.battleUi.sprites.crit_plate.text.w = 60; }]]) { const m = JSON.parse(JSON.stringify(on.manifest)); f(m); MUT.push([what, vErrors(m, dims(on), 0).join()]); }
  for (const [what, err] of MUT) need(!!err, `1.24 mutation not caught: ${what}`);
  return { ...out, mutations: MUT.length };
}
