// Pixel Sprite Lab: selfcheck-npcs.mjs, called by selfcheck.mjs (npm test).
// ELYVANE chapter 1 villagers, manifest 1.22 (--npcs): Mbah Darmo, Pak Wiryo, Nyi Laras and Tole with idle and walk in four
// directions and both sizes (manifest.villagers), and Si Belang, Tole's goat (manifest.animals). Checks the block (names, sheets,
// rects, durations), every frame is its render, the walks move, Tole stands about two thirds as tall as the grown-ups, --village is
// unchanged beside it, the 1.22 sample is exact, the command line, and each rule failing on a mutant.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { winsAll } from './selfcheck-p2.mjs';

const SIZES = { L: '32x48', S: '24x32' }, POSES = ['idle', 'walk'];

// manifest.villagers and manifest.animals (called by validateManifest for every manifest): 1.22 exactly when they are there
export function validateVillagers(man, need, pngSize, SE) {
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const on = 'villagers' in man, DIRS = SE.Poses.DIRS, names = POSES.flatMap((p) => DIRS.map((d) => `${p}_${d}`));
  need((man.minorVersion === 22) === (on && !winsAll(man, SE)) && on === ('animals' in man) && on === (typeof man.conventions.villagers === 'string'), `minorVersion ${man.minorVersion} with${on ? '' : 'out'} villagers (1.22, villagers, animals and conventions.villagers come together)`);
  if (!on) return;
  const V = man.villagers, ids = SE.EnvHutan.VILLAGERS.map((v) => v.preset.id);
  need(obj(V) && Object.keys(V).join() === ids.join(), `villagers: should be exactly ${ids.join(', ')}`);
  const inSheet = (f, s) => obj(f) && f.x >= 0 && f.y >= 0 && f.w > 0 && f.h > 0 && f.x + f.w <= s.sheetW && f.y + f.h <= s.sheetH;
  for (const v of SE.EnvHutan.VILLAGERS) {
    const e = obj(V) ? V[v.preset.id] : null, id = v.preset.id;
    need(obj(e) && e.name === v.preset.name && e.role === v.role && e.accent === v.preset.accent && obj(e.sizes) && Object.keys(e.sizes).join() === Object.values(SIZES).join(), `villager ${id}: name, role, accent or sizes`);
    if (!obj(e) || !obj(e.sizes)) continue;
    for (const [k, label] of Object.entries(SIZES)) {
      const s = e.sizes[label], M = SE.METRICS[k], d = obj(s) && pngSize(s.sheet), A = obj(s) && obj(s.animations) ? s.animations : {};
      need(obj(s) && s.sheet === `villagers-${label}/${id}.png` && d && d.w === s.sheetW && d.h === s.sheetH && s.frameW === M.W && s.frameH === M.H && same(s.anchor, { x: M.cx, y: M.footY + 1 }) && Object.keys(A).join() === names.join(), `villager ${id} ${label}: sheet, frame size, anchor or animation names`);
      if (!obj(s)) continue;
      names.forEach((n, row) => {
        const a = A[n], [pose, dir] = n.split('_'), P = SE.Poses.POSES[pose];
        need(obj(a) && a.pose === pose && a.dir === dir && a.loop === P.loop && Array.isArray(a.frames) && a.frames.length === P.frames.length
          && a.frames.every((f, i) => inSheet(f, s) && same(f, { x: i * M.W, y: row * M.H, w: M.W, h: M.H, duration: P.frames[i] })), `villager ${id} ${label} ${n}: frames, rects or durations`);
      });
    }
  }
  const G = obj(man.animals) ? man.animals['si-belang'] : null, gd = obj(G) && pngSize(G.sheet), GA = obj(G) && obj(G.animations) ? G.animations : {};
  need(obj(man.animals) && Object.keys(man.animals).join() === 'si-belang' && obj(G) && G.name === 'Si Belang' && G.sheet === 'animals/si-belang.png' && gd && gd.w === G.sheetW && gd.h === G.sheetH
    && G.frameW === 24 && G.frameH === 24 && same(G.anchor, { x: 12, y: 22 }) && Object.keys(GA).join() === names.join(), 'animals: exactly si-belang, 24x24, its sheet, anchor or animation names');
  if (!obj(G)) return;
  names.forEach((n, row) => {
    const a = GA[n], [pose, dir] = n.split('_'), ms = pose === 'idle' ? [420, 420] : [140, 140, 140, 140];
    need(obj(a) && a.item === `hutan_npc_belang_${dir}` && a.loop === true && Array.isArray(a.frames) && a.frames.length === ms.length
      && a.frames.every((f, i) => inSheet(f, G) && same(f, { x: i * 24, y: row * 24, w: 24, h: 24, duration: ms[i] })), `si-belang ${n}: item, frames, rects or durations`);
  });
}

export function checkVillagers(T) {
  const { SE, HERE, need, vErrors, buildAll, loadChars, parseVfx } = T;
  const none = parseVfx('none'), MUT = [];
  const build = (chars = [], village = false) => buildAll(chars, none, undefined, null, null, null, null, null, false, false, false, null, village, false, false, false, false, true);
  const dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : null);
  const N = build(), man = N.manifest;
  need(man.minorVersion === 22, `--npcs: minorVersion ${man.minorVersion}`);
  const E = vErrors(man, dims(N), 0); need(E.length === 0, `--npcs export: ${E.slice(0, 3).join('; ')}`);
  const cut = (img, f) => { const o = new Uint8ClampedArray(f.w * f.h * 4); for (let y = 0; y < f.h; y++) o.set(img.data.subarray(((f.y + y) * img.w + f.x) * 4, ((f.y + y) * img.w + f.x + f.w) * 4), y * f.w * 4); return Buffer.from(o); };
  const rows = (buf, w, h) => { let top = h, bot = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (buf[(y * w + x) * 4 + 3] === 255) { top = Math.min(top, y); bot = y; } return { top, bot, h: bot - top + 1 }; };
  // every grown-up frame is its render, every walk moves, Tole is about two thirds as tall and stands on the same feet
  for (const v of SE.EnvHutan.VILLAGERS) for (const [k, label] of Object.entries(SIZES)) {
    const s = man.villagers[v.preset.id].sizes[label], img = N.files[s.sheet], p = v.cls ? SE.Rpg.applyClass(v.preset, v.cls) : v.preset;
    for (const [n, a] of Object.entries(s.animations)) {
      const keys = a.frames.map((f) => cut(img, f).toString('base64'));
      // the body's front and back walks pass the same middle pose twice (frames 0 and 2), as the heroes' do; next frames must differ
      if (a.pose === 'walk') need(keys.every((x, i) => x !== keys[(i + 1) % keys.length]), `villager ${v.preset.id} ${label} ${n}: two walk frames in a row the same`);
      if (!(v.child && k === 'L')) a.frames.forEach((f, i) => need(cut(img, f).equals(Buffer.from(SE.renderCharacter(p, { size: k, pose: a.pose, dir: a.dir, frame: i }).data)), `villager ${v.preset.id} ${label} ${n} frame ${i} is not its render`));
    }
  }
  const tall = (id) => { const s = man.villagers[id].sizes['32x48'], f = s.animations.idle_down.frames[0]; return rows(cut(N.files[s.sheet], f), f.w, f.h); };
  const tole = tall('tole'), darmo = tall('mbah-darmo'), ratio = tole.h / darmo.h;
  need(ratio > 0.6 && ratio < 0.75 && Math.abs(tole.bot - darmo.bot) <= 1, `Tole should stand about two thirds as tall as Mbah Darmo on the same feet (${tole.h} vs ${darmo.h} px, feet at ${tole.bot} and ${darmo.bot})`);
  const G = man.animals['si-belang'], gimg = N.files[G.sheet];
  for (const [n, a] of Object.entries(G.animations)) {
    const from = n.startsWith('walk') ? 2 : 0;
    a.frames.forEach((f, i) => need(cut(gimg, f).equals(Buffer.from(SE.Env.render(a.item, from + i).data)), `si-belang ${n} frame ${i} is not its item`));
    need(new Set(a.frames.map((f) => cut(gimg, f).toString('base64'))).size === a.frames.length, `si-belang ${n}: two frames the same`);
    // it stands on its anchor: the hooves' last opaque row is anchor.y, as every other sprite's feet (the CTO found it 1 px above)
    a.frames.forEach((f, i) => { const r = rows(cut(gimg, f), f.w, f.h); need(r.bot === G.anchor.y, `si-belang ${n} frame ${i}: hooves end on row ${r.bot}, anchor ${G.anchor.y}`); });
  }
  // --village beside --npcs: its block and files as without --npcs
  const VL = buildAll([], none, undefined, null, null, null, null, null, false, false, false, null, true), VN = build([], true);
  need(JSON.stringify(VL.manifest.npcs) === JSON.stringify(VN.manifest.npcs) && JSON.stringify(VL.manifest.village) === JSON.stringify(VN.manifest.village)
    && Object.keys(VL.files).filter((f) => f.startsWith('npcs-') || f.startsWith('village-')).every((f) => Buffer.from(VL.files[f].data).equals(Buffer.from(VN.files[f].data))), '--npcs changed the --village villagers');
  need(vErrors(VN.manifest, dims(VN), 0).length === 0, '--village --npcs: not a valid manifest');
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.22.json'), 'utf8'))) === JSON.stringify(man), 'fixtures/manifest-v1.22.json differs from the current --npcs export (regenerate it if the change is intended)');
  // the command line
  const out = path.join(os.tmpdir(), `psl-npcs-${process.pid}`), X = path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs');
  const one = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'one.json'), JSON.stringify(one));
  const ok = spawnSync(process.execPath, [X, '--chars', path.join(out, 'one.json'), '--vfx', 'none', '--npcs', '--out', path.join(out, 'x')], { cwd: os.tmpdir(), encoding: 'utf8' });
  need(ok.status === 0 && fs.existsSync(path.join(out, 'x/villagers-32x48/tole.png')) && fs.existsSync(path.join(out, 'x/animals/si-belang.png'))
    && JSON.stringify(JSON.parse(fs.readFileSync(path.join(out, 'x/manifest.json'), 'utf8'))) === JSON.stringify(build(one).manifest), `--npcs from the command line: exit ${ok.status} ${ok.stderr}`);
  fs.rmSync(out, { recursive: true, force: true });
  // the rules on mutants
  const bad = (what, f) => { const m = JSON.parse(JSON.stringify(man)); f(m); MUT.push([what, vErrors(m, dims(N), 0).join()]); };
  bad('the villagers labelled 1.21', (m) => { m.minorVersion = 21; });
  bad('1.22 without conventions.villagers', (m) => { delete m.conventions.villagers; });
  bad('1.22 without the goat', (m) => { delete m.animals; });
  bad('Tole missing', (m) => { delete m.villagers.tole; });
  bad('a walk of 3 frames', (m) => { m.villagers['pak-wiryo'].sizes['32x48'].animations.walk_left.frames.pop(); });
  bad('a frame off its sheet', (m) => { m.villagers['nyi-laras'].sizes['24x32'].animations.idle_up.frames[0].y = 9999; });
  bad('a villager on another sheet', (m) => { m.villagers['mbah-darmo'].sizes['32x48'].sheet = 'villagers-32x48/tole.png'; });
  bad('the goat walking left on its right frames', (m) => { m.animals['si-belang'].animations.walk_left.item = 'hutan_npc_belang_right'; });
  bad('the goat walking too slowly', (m) => { m.animals['si-belang'].animations.walk_down.frames[0].duration = 400; });
  bad('a villager without a role', (m) => { delete m.villagers['pak-wiryo'].role; });
  for (const [what, err] of MUT) need(!!err, `villager mutation not caught: ${what}`);
  return { villagers: Object.keys(man.villagers).length, frames: Object.values(man.villagers).reduce((n, e) => n + Object.values(e.sizes).reduce((m, s) => m + Object.values(s.animations).reduce((q, a) => q + a.frames.length, 0), 0), 0), ratio: ratio.toFixed(2), mutations: MUT.length };
}
