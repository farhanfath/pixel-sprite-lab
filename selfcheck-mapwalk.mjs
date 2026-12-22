// Pixel Sprite Lab: selfcheck-mapwalk.mjs, called by selfcheck.mjs (npm test).
// ELYVANE chapter 1 map walks, manifest 1.19 (--map-foes chapter1: Jamur Racun, Babi Hutan). The per-frame rules (palette, feet on
// the anchor, face on the side it faces, back view without a face, mirrored side views) run in selfcheck.mjs for every map foe;
// this file checks the export: 1.19 exactly when a chapter 1 foe is in, "builtin" and every older export unchanged, the chapter 1
// foes add only their own entries, files and convention, they work with --godot and --body, the 1.19 sample is exact, the command
// line, and the version rule failing on mutants.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function checkMapWalk(T) {
  const { SE, HERE, need, vErrors, buildAll, loadChars, parseVfx, parseMapFoes } = T;
  const none = parseVfx('none'), MUT = [];
  const build = (list, godot = false, body = false) => buildAll([], none, undefined, null, null, null, null, parseMapFoes(list), godot, false, body);
  const dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : null);
  const c1 = build('chapter1'), b1 = build('builtin'), all = build(SE.MapFoes.all.join()), g1 = build('chapter1', true), gb = build('chapter1', true, true);
  need([c1, b1, all, g1, gb, build('lendir-lumut,babi-hutan')].map((b) => b.manifest.minorVersion).join() === '19,10,19,19,19,19', `map walk versions ${[c1, b1, all, g1, gb].map((b) => b.manifest.minorVersion).join()}: 1.19 exactly with a chapter 1 foe`);
  for (const [what, b] of [['chapter1', c1], ['all three', all], ['chapter1 --godot', g1], ['chapter1 --godot --body', gb]]) {
    const E = vErrors(b.manifest, dims(b), 0); need(E.length === 0, `--map-foes ${what}: ${E.slice(0, 3).join('; ')}`);
  }
  need(Object.keys(c1.manifest.mapFoes).join() === 'jamur-racun,babi-hutan' && Object.keys(c1.files).filter((f) => f.startsWith('map-foes/')).join() === 'map-foes/jamur-racun.png,map-foes/babi-hutan.png', '--map-foes chapter1: entries or files');
  need(['jamur-racun', 'babi-hutan'].every((id) => gb.manifest.mapFoes[id].footprint && gb.manifest.mapFoes[id].body), '--godot --body: a chapter 1 foe without footprint or body');
  // adding the chapter 1 foes to the Lendir changes nothing of the Lendir's export: strip them and it is the 1.10 one, file for file
  const s = JSON.parse(JSON.stringify(all.manifest)); s.minorVersion = 10; delete s.conventions.mapWalk; for (const id of SE.MapFoes.chapter1) delete s.mapFoes[id];
  need(JSON.stringify(s) === JSON.stringify(b1.manifest) && Object.keys(b1.files).every((f) => Buffer.from(b1.files[f].data).equals(Buffer.from(all.files[f].data))), 'the chapter 1 map foes changed something outside their own entries, files and convention');
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.19.json'), 'utf8'))) === JSON.stringify(g1.manifest), 'fixtures/manifest-v1.19.json differs from the current --map-foes chapter1 --godot export (regenerate it if the change is intended)');
  // the command line
  const out = path.join(os.tmpdir(), `psl-mapwalk-${process.pid}`), X = path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs');
  const one = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'one.json'), JSON.stringify(one));
  const cli = (extra) => spawnSync(process.execPath, [X, '--chars', path.join(out, 'one.json'), '--vfx', 'none', ...extra, '--out', path.join(out, 'x')], { cwd: os.tmpdir(), encoding: 'utf8' });
  const ok = cli(['--map-foes', 'chapter1', '--godot']), got = path.join(out, 'x/manifest.json');
  need(ok.status === 0 && fs.existsSync(path.join(out, 'x/map-foes/babi-hutan.png')) && JSON.stringify(JSON.parse(fs.readFileSync(got, 'utf8'))) === JSON.stringify(buildAll(one, none, undefined, null, null, null, null, parseMapFoes('chapter1'), true).manifest), `--map-foes chapter1 --godot from the command line: exit ${ok.status} ${ok.stderr}`);
  fs.rmSync(path.join(out, 'x'), { recursive: true, force: true });
  // a flyer has no map walk (the crowned boss has one since 1.23, checked in selfcheck-p2.mjs)
  const fly = cli(['--map-foes', 'kelelawar-gua']);
  need(fly.status === 1 && /kelelawar-gua has no map walk yet/.test(fly.stderr) && !fs.existsSync(path.join(out, 'x')), `--map-foes kelelawar-gua: exit ${fly.status} ${fly.stderr}`);
  fs.rmSync(out, { recursive: true, force: true });
  // the version rule on mutants
  const bad = (what, b, f) => { const m = JSON.parse(JSON.stringify(b.manifest)); f(m); MUT.push([what, vErrors(m, dims(b), 0).join()]); };
  bad('chapter 1 foes labelled 1.18', c1, (m) => { m.minorVersion = 18; });
  bad('chapter 1 foes labelled 1.11', g1, (m) => { m.minorVersion = 11; });
  bad('1.19 without conventions.mapWalk', c1, (m) => { delete m.conventions.mapWalk; });
  bad('1.19 with the Lendir only', b1, (m) => { m.minorVersion = 19; m.conventions.mapWalk = 'x'; });
  bad('the Lendir export with conventions.mapWalk', b1, (m) => { m.conventions.mapWalk = 'x'; });
  bad('the boss among the map foes', c1, (m) => { m.mapFoes['babi-hutan-raja'] = { ...m.mapFoes['babi-hutan'], size: '64x40' }; });
  bad('the boar without its walk up', c1, (m) => { delete m.mapFoes['babi-hutan'].animations.walk_up; });
  for (const [what, err] of MUT) need(!!err, `map walk mutation not caught: ${what}`);
  return { foes: Object.keys(all.manifest.mapFoes).length, mutations: MUT.length };
}
