// Pixel Sprite Lab: selfcheck-fx-dasar.mjs, called by selfcheck.mjs (npm test).
// ELYVANE Sesi 4, manifest 1.25: the four basic skills' new art (--fx-basic, manifest.fxBasic, drawn by fx-dasar.mjs) and the Koin and
// potion icons (--icons hud). Checks the block, the strips against the drawn frames, the damage events against the presets' own hit
// times, that the presets and every older part stay as they were, the 1.25 sample, the command line, and each rule failing on a mutant.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { FPS, PIECES, SIZE } from './skills/pixel-sprite-lab/fx-dasar.mjs';
import { decodePNG, sha1 } from './skills/pixel-sprite-lab/fx-sheets.mjs';
import { is25, is26 } from './selfcheck-p2.mjs';

const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), STEP = 1000 / FPS;
// sha1 over every strip's name, size and pixels: the art Farhan approved
const ART = '412d6e13afa0970e51b3592a9de565e4299f0aee';
// sha1 of the icons' pixels, approved with it
const ICONS = { koin: 'aa66162e6c3ce238a9a8cc37d739ffa89b705a39', ramuan: 'f29a27ec4c366b83cf581243a733be28db088082' };
// piece -> [at, the fields it needs]
const SHAPE = { cast: ['hand', []], fly: ['projectile', ['loopFrom']], ground: ['target', ['lead']], ground_party: ['target', ['lead']] };
const NEED = { fireball: 'cast,fly,ground', icespike: 'cast,ground', thunder: 'cast,ground,ground_party', poisonrain: 'cast,ground,ground_party' };
// the hits a skill's preset lands, ms after its first one; the travel moves them all together
const hits = (SE, id) => { const h = SE.Skills.timeline(SE.Skills.byId(id)).hits; return h.map((t) => t - h[0]); };

// manifest.fxBasic and icons.hud (called by validateManifest for every manifest)
export function validateFxBasic(man, need, pngSize, SE) {
  const on = 'fxBasic' in man, X = man.fxBasic, C = man.conventions || {};
  need((man.minorVersion === 25) === (is25(man) && !is26(man)) && on === (typeof C.fxBasic === 'string'), `minorVersion ${man.minorVersion} with${on ? '' : 'out'} fxBasic (1.25: fxBasic with its convention, or icons.hud)`);
  if (!on) return;
  const S = obj(X) && obj(X.skills) ? X.skills : {};
  need(X.fps === FPS && Object.keys(S).join() === Object.keys(NEED).join(), 'fxBasic: fps or skills');
  for (const [id, pieces] of Object.entries(S)) {
    need(Object.keys(pieces).join() === NEED[id], `fxBasic ${id}: pieces ${Object.keys(pieces)}`);
    for (const [name, P] of Object.entries(pieces)) {
      const tag = `fxBasic ${id} ${name}`, [at, extra] = SHAPE[name] || ['', []];
      need(P.at === at && ['lead', 'loopFrom'].every((k) => (k in P) === extra.includes(k) && (!(k in P) || (Number.isInteger(P[k]) && P[k] > 0 && P[k] < P.count))), `${tag}: at, lead or loopFrom`);
      need(obj(P.front), `${tag}: no front layer`);
      const ev = [];
      for (const l of ['back', 'front']) {
        const s = P[l]; if (!s) continue;
        const d = pngSize(s.sheet);
        need(s.sheet === `fx-basic/${id}-${name}-${l}.png` && d && d.w === s.sheetW && d.h === s.sheetH && Math.max(d.w, d.h) <= 2048, `${tag} ${l}: sheet, its size, or over 2048 px`);
        const used = new Set();
        need(s.frames.length === P.count && s.frames.every((f) => f.w === s.frameW && f.h === s.frameH && f.x % f.w === 0 && f.y % f.h === 0 && f.x >= 0 && f.y >= 0 && f.x + f.w <= s.sheetW && f.y + f.h <= s.sheetH && f.duration === STEP && !used.has(`${f.x},${f.y}`) && used.add(`${f.x},${f.y}`)), `${tag} ${l}: frames`);
        need(Number.isInteger(s.anchor.x) && Number.isInteger(s.anchor.y), `${tag} ${l}: anchor`);
        s.frames.forEach((f, i) => { for (const e of f.events || []) ev.push([i, e.type, l, e.x === s.anchor.x && e.y === s.anchor.y]); });
      }
      const want = at === 'target' ? hits(SE, id).map((ms) => [P.lead + ms / STEP, id === 'poisonrain' ? 'tick' : 'impact', 'front', true]) : [];
      need(JSON.stringify(ev) === JSON.stringify(want), `${tag}: damage events ${JSON.stringify(ev)}, the preset hits at ${JSON.stringify(want)}`);
    }
  }
}

export function checkFxBasic({ SE, HERE, need, buildAll, parseVfx, parseIcons, vErrors }) {
  const MUT = [], none = parseVfx('none');
  // ..., icons, village, battleBg, hutan, lights, ambient, npcs, portraits, moss, battleBgHutan, battleUi, fxBasic
  const build = (fx, icons = null, o = {}) => buildAll([], none, undefined, o.skills || null, o.sheets || null, o.foes || null, null, null, false, false, false, icons, false, !!o.bg, false, false, false, !!o.npcs, !!o.npcs, !!o.foes, false, !!o.ui, fx);
  // fx-sheets PNGs are copied as bytes, so their size is in the header
  const dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : b.sounds[rel] ? { w: b.sounds[rel].readUInt32BE(16), h: b.sounds[rel].readUInt32BE(20) } : null), errs = (b, m = b.manifest) => vErrors(m, dims(b), 0);
  const hud = parseIcons('hud'), B = build(true, hud), man = B.manifest, X = man.fxBasic, strips = Object.keys(B.files).filter((f) => f.startsWith('fx-basic/'));
  { const e = errs(B); need(man.minorVersion === 25 && e.length === 0, `1.25 export: ${man.minorVersion} ${e.slice(0, 3).join('; ')}`); }
  // every strip frame, put back on its anchor, is the frame drawn; nothing is cut at the canvas' sides or bottom
  let frames = 0;
  const { W, H, OX, OY } = SIZE;
  for (const id in PIECES) for (const [name, { art, at }] of Object.entries(PIECES[id]())) for (const l of ['back', 'front']) {
    const s = X.skills[id][name][l], tag = `fxBasic ${id} ${name} ${l}`;
    let bad = 0, cut = 0;
    art.forEach((L, i) => {
      const back = new Uint8Array(W * H * 4), d = L[l].d;
      if (s) { const f = s.frames[i], I = B.files[s.sheet], x0 = OX - s.anchor.x, y0 = OY - s.anchor.y + (at === 'target' ? 1 : 0); for (let y = 0; y < f.h; y++) back.set(I.data.subarray(((f.y + y) * I.w + f.x) * 4, ((f.y + y) * I.w + f.x + f.w) * 4), ((y0 + y) * W + x0) * 4); }
      if (!Buffer.from(back).equals(Buffer.from(d))) bad++;
      for (let y = 0; y < H; y++) if (d[(y * W) * 4 + 3] || d[(y * W + W - 1) * 4 + 3]) cut++;
      for (let x = 0; x < W; x++) if (d[((H - 1) * W + x) * 4 + 3]) cut++;
      if (s) frames++;
    });
    need(bad === 0, `${tag}: ${bad} frames are not the drawn ones`);
    need(cut === 0, `${tag}: ${cut} pixels on the canvas edge (clipped)`);
  }
  // Farhan's rule for the ball in flight: nothing but the glow (alpha under 200) further back than 1.5 of the ball (17 px)
  PIECES.fireball().fly.art.forEach(({ front }, f) => { let back = 0; front.d.forEach((v, o) => { if (o % 4 === 3 && v > 200) back = Math.max(back, OX - (o >> 2) % W); }); need(back - 8.5 <= 1.5 * 17, `fireball fly frame ${f}: a tail of ${back - 8.5} px`); });
  const art = sha1(strips.map((f) => `${f} ${B.files[f].w}x${B.files[f].h} ${sha1(Buffer.from(B.files[f].data))}`).join('\n'));
  need(art === ART, `the basic skill effects changed (sha1 ${art}); if that is intended, look at them and update ART`);
  // the warning fits before the hit: no ground piece has to start before the turn does (a ball needs its longest flight, 150 px)
  for (const [id, S] of Object.entries(X.skills)) {
    const t = SE.Skills.timeline(SE.Skills.byId(id), { travel: 150 });
    need(t.hits[0] - S.ground.lead * STEP >= 0, `fxBasic ${id}: ${S.ground.lead} lead frames do not fit before the hit at ${t.hits[0]} ms`);
    need((S.cast.count - 1) * STEP < t.trigger && S.cast.count * STEP >= t.trigger, `fxBasic ${id}: cast is ${S.cast.count * STEP} ms, the wind-up ${t.trigger}`);
  }
  // opt-in: beside every other part, --fx-basic and --icons hud only add their own keys and files (the presets and fxSheets included)
  const skills = Object.fromEntries(SE.Skills.BUILTIN.map((s) => [s.id, s]));
  for (const o of [{}, { bg: true, ui: true }, { skills, sheets: ['fireball-blast'] }, { npcs: true, foes: [SE.Foes.byId('babi-hutan-raja')] }]) {
    // the last one: the villagers, their portraits and the boss's moss (1.22, 1.23)
    const on = build(true, hud, o), off = build(false, null, o), c = JSON.parse(JSON.stringify(on.manifest)), e = errs(on);
    need(e.length === 0 && on.manifest.minorVersion === 25 && off.manifest.minorVersion < 25, `1.25 beside ${Object.keys(o)}: ${e.slice(0, 3).join('; ')}`);
    c.minorVersion = off.manifest.minorVersion; delete c.fxBasic; delete c.conventions.fxBasic; delete c.icons; delete c.conventions.icons;
    const same = (a, b) => Object.keys(a).every((f) => Buffer.from(a[f].data || a[f]).equals(Buffer.from(b[f].data || b[f])));
    need(JSON.stringify(c) === JSON.stringify(off.manifest) && same(off.files, on.files) && same(off.sounds, on.sounds) && Object.keys(on.files).filter((f) => !off.files[f]).sort().join() === [...strips, 'icons-hud.png'].sort().join(), `--fx-basic changed something outside its own keys and files (beside ${Object.keys(o)})`);
  }
  { const i = build(false, hud), f = build(true); need(i.manifest.minorVersion === 25 && errs(i).length === 0 && !('fxBasic' in i.manifest) && f.manifest.minorVersion === 25 && errs(f).length === 0 && !('icons' in f.manifest), '--icons hud and --fx-basic alone'); }
  need(!parseIcons('all').includes('hud'), '--icons all: exports hud (it is by name only)');
  // the icons: inside the frame, each easy to tell from the other and from the EXP star beside them
  { const px = (r) => { const s = []; for (let i = 0; i < 256; i++) s.push(r.data[i * 4 + 3] ? [r.data[i * 4], r.data[i * 4 + 1], r.data[i * 4 + 2]] : null); return s; };
    const L = [px(SE.Icons.render('hud', 'koin')), px(SE.Icons.render('hud', 'ramuan')), px(SE.BattleUi.render('exp'))];
    for (const [id, want] of Object.entries(ICONS)) { const got = sha1(Buffer.from(SE.Icons.render('hud', id).data)); need(got === want, `hud icon ${id} changed (sha1 ${got}); if that is intended, look at it and update ICONS`); }
    for (const p of L) need(p.filter(Boolean).length >= 60, 'hud icon: nearly empty');
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) { let n = 0; for (let i = 0; i < 256; i++) if (!L[a][i] !== !L[b][i] || (L[a][i] && Math.hypot(...[0, 1, 2].map((c) => L[a][i][c] - L[b][i][c])) > 60)) n++; need(n >= 90, `hud icons ${a} and ${b}: only ${n} px apart`); } }
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.25.json'), 'utf8'))) === JSON.stringify(man), 'fixtures/manifest-v1.25.json differs from the current export (regenerate it if the change is intended)');
  // the command line
  { const out = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-fxb-')), r = spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--vfx', 'none', '--fx-basic', '--icons', 'hud', '--out', out], { cwd: os.tmpdir(), encoding: 'utf8' });
    const m = r.status === 0 ? JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')) : {};
    need(r.status === 0 && m.minorVersion === 25 && JSON.stringify(m.fxBasic) === JSON.stringify(X) && JSON.stringify(m.icons) === JSON.stringify(man.icons), `1.25 from the command line: exit ${r.status} ${r.stderr}`);
    if (r.status === 0) for (const f of [...strips, 'icons-hud.png']) need(Buffer.from(decodePNG(fs.readFileSync(path.join(out, f))).data).equals(Buffer.from(B.files[f].data)), `${f} from the command line: other pixels`);
    fs.rmSync(out, { recursive: true, force: true }); }
  // the rules on mutants
  const bad = (what, f) => { const m = JSON.parse(JSON.stringify(man)); f(m, m.fxBasic.skills); MUT.push([what, errs(B, m).join()]); };
  bad('1.25 labelled 1.24', (m) => { m.minorVersion = 24; });
  bad('1.25 without its parts', (m) => { delete m.fxBasic; delete m.conventions.fxBasic; delete m.icons; delete m.conventions.icons; });
  bad('no conventions.fxBasic', (m) => { delete m.conventions.fxBasic; });
  bad('15 fps', (m) => { m.fxBasic.fps = 15; });
  bad('a skill missing', (m, S) => { delete S.icespike; });
  bad('no narrow version', (m, S) => { delete S.thunder.ground_party; });
  bad('no lead', (m, S) => { delete S.thunder.ground.lead; });
  bad('the hit a frame late', (m, S) => { S.thunder.ground.lead++; });
  bad('no damage event', (m, S) => { delete S.icespike.ground.front.frames[S.icespike.ground.lead].events; });
  bad('one tick of three missing', (m, S) => { delete S.poisonrain.ground.front.frames[S.poisonrain.ground.lead + 2].events; });
  bad('damage twice, on both layers', (m, S) => { S.thunder.ground.back.frames[S.thunder.ground.lead].events = [{ type: 'impact', ...S.thunder.ground.back.anchor }]; });
  bad('no front layer', (m, S) => { delete S.fireball.fly.front; });
  bad('a frame missing', (m, S) => { S.fireball.ground.back.frames.pop(); });
  bad('a frame twice', (m, S) => { const f = S.fireball.ground.back.frames; f[1].x = f[0].x; });
  bad('a loop past the end', (m, S) => { S.fireball.fly.loopFrom = 99; });
  bad('another file', (m, S) => { S.fireball.cast.front.sheet = 'fx-basic/thunder-cast-front.png'; });
  for (const [what, err] of MUT) need(!!err, `1.25 mutation not caught: ${what}`);
  return { strips: strips.length, frames, mutations: MUT.length };
}
