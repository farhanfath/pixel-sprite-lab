// Pixel Sprite Lab: selfcheck-p2.mjs, called by selfcheck.mjs (npm test).
// ELYVANE chapter 1 P2, manifest 1.23: dialogue portraits (--portraits, manifest.portraits), the Babi Hutan Raja's map walk
// (--map-foes ...,babi-hutan-raja) and the glowing moss on its back as its own layer (--moss, foes[id].sizes[size].moss and
// mapFoes[id].moss). Checks the blocks, every portrait against its character's sprite, the moss layer (only moss, on the back, every
// frame, the body sheets unchanged), the 1.23 sample, the command line, and each rule failing on a mutant.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

// 1.23 is there when one of its parts is
export function isP23(man, SE) {
  return 'portraits' in man || (obj(man.conventions) && 'moss' in man.conventions) || (obj(man.mapFoes) && SE.MapFoes.boss.some((id) => id in man.mapFoes));
}

// manifest.portraits, the moss layers and the boss's map walk (called by validateManifest for every manifest)
export function validateP2(man, need, pngSize, SE) {
  const on = isP23(man, SE), C = man.conventions || {};
  need((man.minorVersion === 23) === on, `minorVersion ${man.minorVersion} with${on ? '' : 'out'} a 1.23 part (portraits, the moss layer or the boss's map walk: 1.23 exactly then)`);
  // portraits: one 48x48 face per character (and villager), on the sheet's 48 px grid
  const P = man.portraits;
  need(('portraits' in man) === (typeof C.portraits === 'string'), 'portraits and conventions.portraits come together');
  if ('portraits' in man) {
    const d = obj(P) && pngSize(P.sheet), F = obj(P) && obj(P.faces) ? P.faces : {};
    need(obj(P) && P.sheet === 'portraits.png' && P.size === 48 && d && d.w === P.sheetW && d.h === P.sheetH, 'portraits: sheet portraits.png, size 48 and its pixel size');
    const want = [...Object.keys(man.characters || {}), ...Object.keys(man.villagers || {})];
    need(Object.keys(F).join() === want.join(), `portraits: a face for each character${'villagers' in man ? ' and villager' : ''}, in their order (${want.join(', ')})`);
    const at = new Set();
    for (const [id, f] of Object.entries(F)) {
      need(obj(f) && typeof f.name === 'string' && f.w === 48 && f.h === 48 && f.x % 48 === 0 && f.y % 48 === 0 && f.x >= 0 && f.y >= 0 && f.x + 48 <= P.sheetW && f.y + 48 <= P.sheetH && !at.has(`${f.x},${f.y}`), `portrait ${id}: a 48x48 cell of its own on the sheet`);
      if (obj(f)) at.add(`${f.x},${f.y}`);
    }
  }
  // the moss layer: only on the foes that carry it, a sheet beside each of their sheets at the same size
  const layers = [];
  for (const [id, e] of Object.entries(obj(man.foes) ? man.foes : {})) for (const s of Object.values(obj(e.sizes) ? e.sizes : {})) if (obj(s) && 'moss' in s) layers.push([`foe ${id}`, id, s]);
  for (const [id, e] of Object.entries(obj(man.mapFoes) ? man.mapFoes : {})) if (obj(e) && 'moss' in e) layers.push([`map foe ${id}`, id, e]);
  need((layers.length > 0) === (typeof C.moss === 'string'), 'moss layers and conventions.moss come together');
  for (const [what, id, s] of layers) {
    const d = obj(s.moss) && pngSize(s.moss.sheet);
    need(SE.MapFoes.boss.includes(id) && obj(s.moss) && Object.keys(s.moss).join() === 'sheet' && s.moss.sheet === String(s.sheet).replace(/\.png$/, '-moss.png') && d && d.w === s.sheetW && d.h === s.sheetH, `${what}: moss { sheet } beside its sheet, same size, only on ${SE.MapFoes.boss.join(', ')}`);
  }
  if (typeof C.moss === 'string') for (const id of SE.MapFoes.boss) {
    if (obj(man.mapFoes) && obj(man.mapFoes[id])) need('moss' in man.mapFoes[id], `map foe ${id}: no moss layer with --moss`);
    if (obj(man.foes) && obj(man.foes[id])) need(Object.values(man.foes[id].sizes || {}).every((s) => 'moss' in s), `foe ${id}: no moss layer with --moss`);
  }
  // the boss's map walk is said in conventions.mapWalk
  if (obj(man.mapFoes)) for (const id of SE.MapFoes.boss) if (id in man.mapFoes) need(typeof C.mapWalk === 'string' && C.mapWalk.includes(id), `conventions.mapWalk does not say how ${id} walks`);
}

export function checkP2(T) {
  const { SE, HERE, need, vErrors, buildAll, loadChars, loadFoes, parseMapFoes, parseVfx, scale2x, PORTRAIT } = T;
  const none = parseVfx('none'), MUT = [], boss = SE.MapFoes.boss[0];
  // buildAll(presets, vfx, opt, skills, fxSheets, foes, envKits, mapFoes, godot, floors, body, icons, village, battleBg, hutan, lights, ambient, npcs, portraits, moss)
  const build = (chars, o = {}) => buildAll(chars, none, undefined, null, null, o.foes ? loadFoes(o.foes) : null, null, o.map ? parseMapFoes(o.map) : null,
    false, false, false, null, false, false, false, false, false, !!o.npcs, !!o.portraits, !!o.moss);
  const dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : null);
  const cut = (img, f) => { const o = new Uint8ClampedArray(f.w * f.h * 4); for (let y = 0; y < f.h; y++) o.set(img.data.subarray(((f.y + y) * img.w + f.x) * 4, ((f.y + y) * img.w + f.x + f.w) * 4), y * f.w * 4); return o; };
  const rpg = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/rpg.json'));
  const all = { foes: boss, map: `chapter1,${boss}`, npcs: true, portraits: true, moss: true };
  const B = build(rpg, all), man = B.manifest;
  need(man.minorVersion === 23, `1.23: minorVersion ${man.minorVersion}`);
  const E = vErrors(man, dims(B), rpg.length); need(E.length === 0, `1.23 export: ${E.slice(0, 3).join('; ')}`);
  // portraits: a character's face is its own 32x48 idle_down frame 0, head and shoulders, doubled with Scale2x; a villager's is its
  // grown-up body's (Tole as well); no colour is added, and the figure keeps about four times its pixels
  const c = PORTRAIT.crop, sheet = B.files['portraits.png'];
  let faces = 0;
  for (const [id, f] of Object.entries(man.portraits.faces)) {
    const ch = man.characters[id], v = SE.EnvHutan.VILLAGERS.find((x) => x.preset.id === id);
    let src;
    if (ch) { const s = ch.sizes['32x48'], fr = s.animations.idle_down.frames[0]; src = cut(B.files[s.sheet], { x: fr.x + c.x, y: fr.y + c.y, w: c.w, h: c.h }); }
    else { const r = SE.renderCharacter(v.cls ? SE.Rpg.applyClass(v.preset, v.cls) : v.preset, { size: 'L', pose: 'idle', dir: 'down', frame: 0 }); src = cut(r, { ...c }); }
    const got = cut(sheet, f), want = scale2x(src, c.w, c.h), cols = (d) => { const s = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3]) s.add(d.slice(i, i + 4).join()); return s; };
    need(Buffer.from(got).equals(Buffer.from(want)), `portrait ${id}: not its sprite's head doubled with Scale2x`);
    const sc = cols(src); need([...cols(got)].every((k) => sc.has(k)), `portrait ${id}: a colour its sprite does not have`);
    const n = (d) => { let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] === 255) k++; return k; };
    need(n(got) >= 3.6 * n(src) && n(got) <= 4.4 * n(src), `portrait ${id}: ${n(got)} px for ${n(src)} in the sprite`);
    faces++;
  }
  need(faces === rpg.length + SE.EnvHutan.VILLAGERS.length, `portraits: ${faces} faces`);
  // Scale2x on its own: a flat image stays flat, a 45-degree step gets its corner filled from the matching neighbours
  { const A = [10, 20, 30, 255], Z = [0, 0, 0, 0], img = (px) => Uint8ClampedArray.from(px.flat());
    need(Buffer.from(scale2x(img([A, A, A, A]), 2, 2)).equals(Buffer.from(img(Array(16).fill(A)))), 'scale2x: a flat image changed');
    const st = scale2x(img([A, Z, A, A]), 2, 2), px = (x, y) => Array.from(st.subarray((y * 4 + x) * 4, (y * 4 + x) * 4 + 4)).join();
    need(px(2, 1) === A.join() && px(3, 0) === Z.join() && px(1, 1) === A.join(), 'scale2x: the step corner is not filled'); }
  // the moss layer: on every frame of the boss's battle and map sheets, moss colours (green; the glow jade), on the upper part of
  // the body, and the body sheets as they are without --moss
  const plain = build(rpg, { foes: boss, map: `chapter1,${boss}` });
  let mossFrames = 0;
  for (const [what, e] of [['battle', man.foes[boss].sizes[SE.Foes.byId(boss).size]], ['map', man.mapFoes[boss]]]) {
    const body = B.files[e.sheet], layer = B.files[e.moss.sheet];
    need(Buffer.from(body.data).equals(Buffer.from(plain.files[e.sheet].data)), `${what} ${boss}: --moss changed the body sheet`);
    for (const [n, a] of Object.entries(e.animations)) a.frames.forEach((f, i) => {
      const L = cut(layer, f), Bd = cut(body, f); let px = 0, glow = 0, low = 0, other = 0, top = f.h, bot = 0;
      for (let k = 0; k < Bd.length; k += 4) if (Bd[k + 3] === 255) { const y = (k / 4 / f.w) | 0; top = Math.min(top, y); bot = Math.max(bot, y); }
      for (let k = 0; k < L.length; k += 4) {
        if (!L[k + 3]) continue;
        const y = (k / 4 / f.w) | 0; px++;
        if (!(L[k + 1] > L[k] && L[k + 1] >= L[k + 2] - 8)) other++;
        if (L[k + 2] > L[k] + 40 && L[k + 1] > 160) glow++;
        if (y > top + (bot - top) * 0.6) low++;
      }
      // a few body pixels next to the moss take its shade (not green); lying flat (ko) the whole boar is low, so that pose is not asked
      need(px >= 8 && glow >= 2 && other <= px * 0.05 && (n.startsWith('ko') || !low), `${what} ${boss} ${n}#${i}: moss layer ${px} px (${glow} glowing, ${other} not green, ${low} low on the body)`);
      mossFrames++;
    });
  }
  need(!('moss' in plain.manifest.mapFoes[boss]) && !plain.files[man.mapFoes[boss].moss.sheet] && !('moss' in plain.manifest.conventions), 'without --moss: no moss layer');
  let threw = ''; try { build(rpg, { foes: 'babi-hutan', moss: true }); } catch (e) { threw = e.message; }
  need(/--moss needs/.test(threw), '--moss without the boss: not refused');
  threw = ''; try { build([{ ...rpg[0], id: SE.EnvHutan.VILLAGERS[3].preset.id }], { npcs: true, portraits: true }); } catch (e) { threw = e.message; }
  need(/two faces named/.test(threw), '--portraits: a character id equal to a villager id not refused');
  // the 1.19 map walks and every older export stay as they were: --map-foes chapter1 alone is still 1.19 without the boss
  const c1 = build([], { map: 'chapter1' }).manifest;
  need(c1.minorVersion === 19 && !(boss in c1.mapFoes) && !c1.conventions.mapWalk.includes(boss), '--map-foes chapter1: no longer the 1.19 export');
  // the sample (one character, the boss in battle and on the map, the villagers, portraits and moss)
  const one = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1), S = build(one, all).manifest;
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.23.json'), 'utf8'))) === JSON.stringify(S), 'fixtures/manifest-v1.23.json differs from the current 1.23 export (regenerate it if the change is intended)');
  // the command line
  const out = path.join(os.tmpdir(), `psl-p2-${process.pid}`), X = path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs');
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'one.json'), JSON.stringify(one));
  const run = (...a) => spawnSync(process.execPath, [X, '--chars', path.join(out, 'one.json'), '--vfx', 'none', ...a], { cwd: os.tmpdir(), encoding: 'utf8' });
  const ok = run('--foes', boss, '--map-foes', `chapter1,${boss}`, '--npcs', '--portraits', '--moss', '--out', path.join(out, 'x'));
  need(ok.status === 0 && fs.existsSync(path.join(out, 'x/portraits.png')) && fs.existsSync(path.join(out, `x/map-foes/${boss}-moss.png`)) && fs.existsSync(path.join(out, `x/foes-64x40/${boss}-moss.png`))
    && JSON.stringify(JSON.parse(fs.readFileSync(path.join(out, 'x/manifest.json'), 'utf8'))) === JSON.stringify(S), `1.23 from the command line: exit ${ok.status} ${ok.stderr}`);
  const no = run('--foes', 'babi-hutan', '--moss', '--out', path.join(out, 'y'));
  need(no.status === 1 && !fs.existsSync(path.join(out, 'y')), `--moss without the boss from the command line: exit ${no.status}`);
  fs.rmSync(out, { recursive: true, force: true });
  // the rules on mutants
  const bad = (what, f) => { const m = JSON.parse(JSON.stringify(man)); f(m); MUT.push([what, vErrors(m, dims(B), rpg.length).join()]); };
  bad('1.23 labelled 1.22', (m) => { m.minorVersion = 22; });
  bad('portraits without conventions.portraits', (m) => { delete m.conventions.portraits; });
  bad('a character without a portrait', (m) => { delete m.portraits.faces['farhan-archer']; });
  bad('a portrait of 40 px', (m) => { m.portraits.faces.tole.w = 40; });
  bad('two portraits in one cell', (m) => { m.portraits.faces.tole.x = m.portraits.faces['nyi-laras'].x; m.portraits.faces.tole.y = m.portraits.faces['nyi-laras'].y; });
  bad('a portrait off its sheet', (m) => { m.portraits.faces['farhan-wizard'].y = 9999; });
  bad('a moss layer on the plain boar', (m) => { m.mapFoes['babi-hutan'].moss = { sheet: 'map-foes/babi-hutan-moss.png' }; });
  bad('the moss layer named for another sheet', (m) => { m.mapFoes[boss].moss.sheet = 'map-foes/babi-hutan.png'; });
  bad('the boss on the map without its moss', (m) => { delete m.mapFoes[boss].moss; });
  bad('moss layers without conventions.moss', (m) => { delete m.conventions.moss; });
  bad('conventions.mapWalk silent on the boss', (m) => { m.conventions.mapWalk = 'mapFoes (1.19)'; });
  for (const [what, err] of MUT) need(!!err, `1.23 mutation not caught: ${what}`);
  return { faces, mossFrames, mutations: MUT.length };
}
