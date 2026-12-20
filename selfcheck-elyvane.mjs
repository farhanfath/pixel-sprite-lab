// Pixel Sprite Lab: selfcheck-elyvane.mjs, called by selfcheck.mjs (npm test).
// ELYVANE wave 2 assets (GDD v0.5 6c and 9): the 15 skill variants and the Paladin's Lindungi shield icon (manifest 1.15).
// Variants: 13 sheet effects (engine/vfx-sheet.js VARIANTS) plus Panah Api / Panah Es, which are the fire and ice arrows the
// default export already has (a projectile, not a one-shot sheet). Checks: the GDD list (names, classes, base effects), each
// variant is named only (never in "all"), takes its base's skill, place and hits, and is its base's frames in other colours:
// the opaque pixels of every frame, measured from the pivot, are exactly the base's (re-drawn for an fx-forge base, the engine
// effect for an engine base); its colours are the GDD's word (emas, merah, kuning, putih, ungu: hue ranges on the ramp); exported
// by name with its JSON and "at", the manifest version unchanged. Icon: 16x16, the shield shape (symmetric, pointed bottom, gold
// rim, blue face, gold cross), --icons only, 1.15 only with it, the 1.15 sample exact; 1.15 wins
// over 14 (--body) and 13, and --icons with --body only adds the icons to the --body export. Each rule is shown failing on a mutant.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { forgeSheet } from './skills/pixel-sprite-lab/fx-forge.mjs';
import { decodePNG, readSheet, checkSheet } from './skills/pixel-sprite-lab/fx-sheets.mjs';

// GDD v0.5 6c, the skills labelled "varian": id -> [class, GDD name, base, colour word]
export const GDD = {
  'tebasan-suci': ['paladin', 'Tebasan Suci', 'slash', 'emas'], 'perisai-doa': ['paladin', 'Perisai Doa', 'heal', 'emas'],
  'tebasan-darah': ['berserker', 'Tebasan Darah', 'slash', 'merah'], 'badai-pedang': ['berserker', 'Badai Pedang', 'flash-cut', 'merah'],
  'rantai-petir': ['archmage', 'Rantai Petir', 'thunder', null], 'badai-es': ['archmage', 'Badai Es', 'icespike', null],
  'berkah': ['priest', 'Berkah', 'heal', 'kuning'], 'penyucian': ['priest', 'Penyucian', 'heal', 'putih'], 'doa-bersama': ['priest', 'Doa Bersama', 'heal', null],
  'panah-api': ['hunter', 'Panah Api', 'arrow', 'merah'], 'panah-es': ['hunter', 'Panah Es', 'arrow', 'biru'], 'hujan-panah-api': ['hunter', 'Hujan Panah Api', 'arrow-rain', null],
  'tusukan-bayangan': ['thief', 'Tusukan Bayangan', 'keris-batik', 'ungu'], 'curi': ['thief', 'Curi', 'slash', null], 'tarian-bayangan': ['thief', 'Tarian Bayangan', 'wayang-gunungan', 'ungu']
};
// the arrows: the default export's own element sheets (vfx.<element>.arrow_<dir>)
export const ARROWS = { 'panah-api': 'fire', 'panah-es': 'ice' };
// colour words -> what the ramp's mid step (index 3, the element's base) must be: hue range (degrees) or, for white, low saturation
const WORDS = { emas: [30, 48], merah: [345, 380], kuning: [46, 62], ungu: [260, 300], biru: [195, 225], putih: 'white' };

export function checkElyvane(T) {
  const { SE, HERE, need, vErrors, buildAll, loadChars, withClass, parseVfx, parseFxSheets, parseMapFoes, parseIcons } = T;
  const VS = SE.VfxSheet;
  let mutations = 0, frames = 0;
  const hsl = (hex) => SE.color.rgb2hsl(...SE.color.hex2rgb(hex));

  /* ---------- rules: each returns '' or what is wrong ---------- */
  // the registry against the GDD: the 13 sheets and the two arrows make the GDD's 15, each with its class, name and base
  function ruleList(R = VS.SHEETS, arrows = ARROWS) {
    const ids = Object.keys(R).filter((id) => R[id].variant), all = ids.concat(Object.keys(arrows)).sort();
    if (all.join() !== Object.keys(GDD).sort().join()) return `variants ${all.join()} are not the GDD's 15`;
    for (const id of ids) {
      const V = R[id], G = GDD[id];
      if (V.variant.class !== G[0] || V.variant.name !== G[1] || V.of !== G[2]) return `${id}: ${V.variant.class} ${V.variant.name} of ${V.of}, the GDD says ${G[0]} ${G[1]} of ${G[2]}`;
      if (!V.named || VS.spells.includes(id)) return `${id}: in "all" (a variant is exported by name only)`;
      const B = R[V.of] || null, E = SE.Vfx.EFFECTS[V.of];
      if (!B && !E) return `${id}: base ${V.of} is neither a sheet nor an engine effect`;
      if (B && (V.skill !== B.skill || V.hit !== B.hit || V.hits.join() !== B.hits.join() || (V.at || '') !== (B.at || '') || B.variant)) return `${id}: skill, hit, hits or at differ from ${V.of}`;
      if (E && V.size !== (id === 'curi' ? 'S' : 'L')) return `${id}: size ${V.size} (Curi is the small slash, the rest full size)`;
    }
    for (const [id, el] of Object.entries(arrows)) if (!SE.Vfx.ELEMENTS[el] || GDD[id][2] !== 'arrow') return `${id}: ${el} is not an engine element`;
    return '';
  }
  // the colour: the GDD's word on the ramp's base step; no word = the base's own colour (a numbers variant); a coloured variant
  // differs from its base's colour
  function ruleColour(id, el) {
    const G = GDD[id], w = WORDS[G[3]], ramp = VS.ramp(el), c = hsl(ramp[3]);
    const baseEl = VS.SHEETS[G[2]] ? VS.SHEETS[G[2]].element : SE.Skills.byId(G[2]).element;
    // no colour word: the base's own colour, except Hujan Panah Api ("api", Arrow rain + Burn): the fire element
    if (!G[3]) return el === (id === 'hujan-panah-api' ? 'fire' : baseEl) ? '' : `${id}: ${el}, the GDD gives no colour (keep ${baseEl})`;
    if (w === 'white') return c[1] <= 0.25 && c[2] >= 0.6 ? '' : `${id}: ${ramp[3]} is not white (s ${c[1].toFixed(2)}, l ${c[2].toFixed(2)})`;
    const h = c[0] < w[0] - 30 ? c[0] + 360 : c[0];
    if (!(h >= w[0] && h <= w[1] && c[1] >= 0.35)) return `${id}: ${ramp[3]} (hue ${c[0].toFixed(0)}) is not ${G[3]}`;
    return el === baseEl ? `${id}: ${el} is its base's own colour, the GDD says ${G[3]}` : '';
  }
  // the frames: every opaque pixel (alpha 255) of every frame, as (frame, x, y) from the pivot -> a sorted key list
  const opaque = (fr, pv, w, h) => { const o = []; fr.forEach((d, f) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] === 255) o.push(`${f},${x - pv[0]},${y - pv[1]}`); }); return o.sort().join(';'); };
  const sheetOpaque = (r) => { const m = VS.info(r.json); return opaque(r.frames, m.pivot, m.frameSize[0], m.frameSize[1]); };
  // the base drawn as the variant would be, in its own colours: an fx-forge base re-drawn, an engine base in its skill's element
  function baseOpaque(V) {
    if (VS.SHEETS[V.of]) return sheetOpaque(forgeSheet(V.of));
    const el = SE.Skills.byId(V.skill).element, out = [], E = SE.Vfx.EFFECTS[V.of];
    let k = 0;
    E.frames.forEach((ms, f) => {
      const r = SE.Vfx.render(V.of, { element: el, size: V.size, dir: 'right', frame: f });
      const n = Math.max(1, Math.round(ms / Math.round(1000 / VS.FPS)));
      for (let j = 0; j < n; j++, k++) for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.data[(y * r.w + x) * 4 + 3] === 255) out.push(`${k},${x - r.anchor.x},${y - r.anchor.y}`);
    });
    return out.sort().join(';');
  }
  const ruleFrames = (id, r) => (sheetOpaque(r) === baseOpaque(VS.SHEETS[id]) ? '' : `${id}: its opaque pixels are not ${VS.SHEETS[id].of}'s (a variant is the same frames in other colours)`);

  need(ruleList() === '', ruleList());
  const drawn = {};
  for (const id of VS.variants) {
    const r = drawn[id] = forgeSheet(id), s = readSheet(id);
    frames += r.frames.length;
    need(r.png.equals(s.png), `${id}: the committed sheet is not what fx-forge.mjs draws`);
    need(ruleColour(id, VS.SHEETS[id].element) === '', ruleColour(id, VS.SHEETS[id].element));
    need(ruleFrames(id, r) === '', ruleFrames(id, r));
    const sv = s.json.meta.spriteLab.variant;
    need(sv && sv.of === VS.SHEETS[id].of && sv.name === GDD[id][1] && sv.class === GDD[id][0], `${id}: meta.spriteLab.variant ${JSON.stringify(sv)}`);
  }
  for (const [id, el] of Object.entries(ARROWS)) need(ruleColour(id, el) === '', ruleColour(id, el));
  // the arrows are in every default export: vfx.fire and vfx.ice, arrow_<dir>
  const def = buildAll([], parseVfx('fire,ice'));
  need(Object.values(ARROWS).every((el) => SE.Poses.DIRS.every((d) => def.manifest.vfx[el].sizes['32x48'].animations[`arrow_${d}`])), 'Panah Api / Panah Es: vfx.fire / vfx.ice arrow_<dir> missing');

  // export: by name, JSON with "at", the manifest version unchanged (an fxSheets entry of the same shape), never by "all"
  const ids = VS.variants.join(), x = buildAll([], [], undefined, null, parseFxSheets(ids)), xg = buildAll([], [], undefined, null, parseFxSheets(ids), null, null, null, true);
  need(x.manifest.minorVersion === 8 && xg.manifest.minorVersion === 11 && Object.keys(x.manifest.fxSheets).join() === ids && !parseFxSheets('all').some((id) => VS.SHEETS[id].variant), 'variants: exported by name only, version unchanged (8, 11 with --godot)');
  for (const id of VS.variants) {
    const j = JSON.parse(xg.sounds[`fx-sheets/${id}.json`].toString('utf8')), e = xg.manifest.fxSheets[id];
    need(j.meta.spriteLab.at === (VS.SHEETS[id].at || 'ground') && e.at === j.meta.spriteLab.at && e.skill === VS.SHEETS[id].skill && xg.sounds[`fx-sheets/${id}.png`].equals(readSheet(id).png), `${id}: exported JSON/at/skill/PNG`);
  }
  need(vErrors(xg.manifest, (rel) => (xg.files[rel] ? { w: xg.files[rel].w, h: xg.files[rel].h } : xg.sounds[rel] ? { w: xg.sounds[rel].readUInt32BE(16), h: xg.sounds[rel].readUInt32BE(20) } : null), 0).length === 0, 'variants export: invalid manifest');

  /* ---------- icon: Lindungi ---------- */
  function ruleIcon(r) {
    if (r.w !== 16 || r.h !== 16) return `size ${r.w}x${r.h}`;
    const a = (x, y) => r.data[(y * 16 + x) * 4 + 3], c = (x, y) => Array.from(r.data.subarray((y * 16 + x) * 4, (y * 16 + x) * 4 + 3));
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (!!a(x, y) !== !!a(15 - x, y)) return `not symmetric at ${x},${y}`;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (a(x, y) && a(x, y) !== 255) return 'translucent pixel';
    const width = (y) => { let n = 0; for (let x = 0; x < 16; x++) if (a(x, y)) n++; return n; };
    if (width(2) < 14 || width(15) > 2 || width(15) < 1 || !(width(4) > width(11) && width(11) > width(14))) return 'not a shield (wide top, pointed bottom)';
    const hue = (x, y) => SE.color.rgb2hsl(...c(x, y));
    const blue = (x, y) => { const h = hue(x, y); return h[0] > 190 && h[0] < 240 && h[1] > 0.3; }, gold = (x, y) => { const h = hue(x, y); return h[0] > 25 && h[0] < 55 && h[1] > 0.3; };
    if (!blue(3, 3) || !blue(10, 9) || !gold(7, 3) || !gold(5, 5) || !gold(8, 10) || !gold(1, 1)) return 'colours: gold rim and cross, blue face';
    return '';
  }
  const icon = SE.Icons.render('skill', 'lindungi');
  need(ruleIcon(icon) === '', `icon skill.lindungi: ${ruleIcon(icon)}`);
  // export: --icons only, 1.15 only with it; the sample is exact
  const ic = buildAll([], parseVfx('none'), undefined, null, null, null, null, null, false, false, false, parseIcons('all')), plain = buildAll([], parseVfx('none'));
  need(ic.manifest.minorVersion === 15 && !('icons' in plain.manifest) && plain.manifest.minorVersion === 8 && Buffer.from(ic.files['icons-skill.png'].data).equals(Buffer.from(icon.data)), '--icons: 1.15 and icons-skill.png only with it');
  const dims = (m) => (rel) => (m.files[rel] ? { w: m.files[rel].w, h: m.files[rel].h } : null);
  need(vErrors(ic.manifest, dims(ic), 0).length === 0, `--icons manifest: ${vErrors(ic.manifest, dims(ic), 0).join('; ')}`);
  const fx = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.15.json'), 'utf8'));
  need(JSON.stringify(fx) === JSON.stringify(ic.manifest), 'fixtures/manifest-v1.15.json differs from the current --icons export (regenerate it if the change is intended)');
  let threw = 0; for (const bad of ['nope', 'constructor', '']) try { parseIcons(bad); } catch (e) { threw++; }
  need(threw === 3, '--icons: unknown groups (and prototype names, and none) refused');

  // with --body (1.14), --floors and an advanced class: 1.15 with both blocks, the --body export plus the icons, also from the command line
  const one = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1), hero = withClass(one, 'thief');
  const combo = (body, icons) => buildAll(hero, parseVfx('none'), undefined, null, null, null, null, parseMapFoes('builtin'), true, true, body, icons);
  const bi = combo(true, parseIcons('all')), bo = combo(true, null), io = combo(false, parseIcons('all'));
  need(bi.manifest.minorVersion === 15 && bo.manifest.minorVersion === 14 && io.manifest.minorVersion === 15, `--body and --icons 1.15, --body 1.14, --icons 1.15 (an advanced class in each): ${[bi, bo, io].map((b) => b.manifest.minorVersion).join()}`);
  need(!('icons' in bo.manifest) && !('body' in io.manifest.conventions) && Object.values(io.manifest.mapFoes).every((f) => !f.body), '--body writes no icons, --icons no body');
  const noIcons = (m) => { const c = JSON.parse(JSON.stringify(m)); c.minorVersion = 14; delete c.icons; delete c.conventions.icons; return JSON.stringify(c); };
  need(noIcons(bi.manifest) === JSON.stringify(bo.manifest) && JSON.stringify(bi.manifest.icons) === JSON.stringify(ic.manifest.icons), '--icons with --body changed something outside its own keys');
  const biErr = vErrors(bi.manifest, (rel) => bi.files[rel] || null, hero.length);
  need(biErr.length === 0, `--body --icons manifest: ${biErr.slice(0, 3).join('; ')}`);
  const out = path.join(os.tmpdir(), `psl-icons-${process.pid}`);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'hero.json'), JSON.stringify(one));
  const cli = spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--chars', path.join(out, 'hero.json'), '--class', 'thief', '--vfx', 'none', '--map-foes', 'builtin', '--godot', '--floors', '--body', '--icons', 'all', '--out', out], { cwd: os.tmpdir(), encoding: 'utf8' });
  need(cli.status === 0 && fs.existsSync(path.join(out, 'icons-skill.png')) && JSON.stringify(JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'))) === JSON.stringify(bi.manifest), `--body --icons from the command line: not the same manifest (exit ${cli.status} ${cli.stderr})`);
  fs.rmSync(out, { recursive: true, force: true });

  /* ---------- mutations: each rule fails on a broken copy ---------- */
  const MUT = [];
  const reg = (f) => { const R = JSON.parse(JSON.stringify(VS.SHEETS)); f(R); return ruleList(R); };
  MUT.push(['a variant missing', reg((R) => { delete R.berkah; })]);
  MUT.push(['a variant of the wrong base', reg((R) => { R['badai-es'].of = 'thunder'; })]);
  MUT.push(['a variant with another hit frame', reg((R) => { R['badai-pedang'].hits = [1, 3, 5, 9]; })]);
  MUT.push(['a variant under another class', reg((R) => { R.curi.variant.class = 'hunter'; })]);
  MUT.push(['Curi full size', reg((R) => { R.curi.size = 'L'; })]);
  MUT.push(['the arrows dropped', ruleList(VS.SHEETS, {})]);
  MUT.push(['merah drawn blue', ruleColour('tebasan-darah', 'ice')]);
  MUT.push(['emas drawn as the base steel', ruleColour('tebasan-suci', '#d3dae3')]);
  MUT.push(['kuning drawn gold', ruleColour('berkah', 'gold')]);
  MUT.push(['putih drawn yellow', ruleColour('penyucian', 'yellow')]);
  MUT.push(['ungu drawn as batik', ruleColour('tusukan-bayangan', 'batik')]);
  MUT.push(['a numbers variant recoloured', ruleColour('rantai-petir', 'purple')]);
  MUT.push(['Panah Es red', ruleColour('panah-es', 'fire')]);
  { const r = drawn['tebasan-suci'], f = r.frames.map((d) => Uint8Array.from(d)), i = f[1].findIndex((v, k) => k % 4 === 3 && v === 255); f[1][i] = 0; MUT.push(['a variant pixel moved', ruleFrames('tebasan-suci', { ...r, frames: f })]); }
  { const r = drawn['badai-pedang']; MUT.push(['a variant from other frames', ruleFrames('badai-pedang', { ...r, frames: r.frames.slice(1).concat([r.frames[0]]) })]); }
  MUT.push(['Curi drawn from the full-size slash', ruleFrames('curi', drawn['tebasan-suci'])]);
  const ico = (f) => { const d = Uint8Array.from(icon.data); f(d); return ruleIcon({ w: 16, h: 16, data: d }); };
  MUT.push(['icon not symmetric', ico((d) => { d[(8 * 16 + 1) * 4 + 3] = 0; })]);
  MUT.push(['icon square bottom', ico((d) => { for (let x = 1; x < 15; x++) d.set([90, 60, 20, 255], (15 * 16 + x) * 4); })]);
  MUT.push(['icon face gold', ico((d) => { for (let i = 0; i < d.length; i += 4) if (d[i + 2] > d[i]) d.set([217, 162, 58], i); })]);
  MUT.push(['icon translucent', ico((d) => { d[(5 * 16 + 3) * 4 + 3] = 128; })]);
  { const m = { ...ic.manifest }; delete m.icons; MUT.push(['icon 1.15 without icons', vErrors(m, dims(ic), 0).join()]); }
  MUT.push(['icon rect moved', vErrors({ ...ic.manifest, icons: { skill: { ...ic.manifest.icons.skill, icons: { lindungi: { x: 1, y: 0, w: 16, h: 16 } } } } }, dims(ic), 0).join()]);
  MUT.push(['icons on a 1.13 manifest', vErrors({ ...ic.manifest, minorVersion: 13 }, dims(ic), 0).join()]);
  MUT.push(['--body --icons labelled 1.14', vErrors({ ...bi.manifest, minorVersion: 14 }, (rel) => bi.files[rel] || null, hero.length).join()]);
  // a variant sheet broken the way checkSheet guards (ramp of its base, not its own)
  { const s = readSheet('tebasan-darah'), c = { ...s, json: JSON.parse(JSON.stringify(s.json)) }; c.json.meta.spriteLab.ramp = VS.ramp('#d3dae3'); MUT.push(['variant ramp of its base', checkSheet(c, null).join()]); }

  /* ---------- two new effects: pilar-cahaya (cahaya) and sinar-turun (kebangkitan) ---------- */
  // a sheet as alpha planes, one per frame (w x h, measured from the pivot [px, py])
  const planes = (sh) => sh.json.frames.map((f) => { const r = f.frame, A = new Uint8Array(r.w * r.h); for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) A[y * r.w + x] = sh.img.data[((r.y + y) * sh.img.w + r.x + x) * 4 + 3]; return A; });
  const shape = (sh) => { const [w, h] = sh.json.meta.sheet.frameSize, [px, py] = sh.json.meta.sheet.pivot; return { w, h, px, py, F: planes(sh), hit: sh.json.frames.findIndex((f) => f.events) }; };
  const top = (S, A) => { for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (A[y * S.w + x] >= 128) return y; return S.h; };
  const bottom = (S, A) => { for (let y = S.h - 1; y >= 0; y--) for (let x = 0; x < S.w; x++) if (A[y * S.w + x] >= 128) return y; return -1; };
  // solid from the ground up to y0 at the pivot's x (within 3 px): one unbroken column
  const column = (S, A, y0) => { for (let y = S.py - 2; y >= y0; y--) { let k = 0; for (let x = S.px - 3; x <= S.px + 3; x++) if (A[y * S.w + x] >= 128) k++; if (!k) return y; } return null; };
  // the pillar rises from the ground: nothing higher than 64 px above the feet before the hit (the seal and its thread), on the
  // hit frame an unbroken column at the pivot from the ground through three quarters of the height above it
  function rulePillar(S) {
    if (S.hit < 1) return 'no hit frame';
    for (let i = 0; i < S.hit; i++) if (top(S, S.F[i]) < S.py - 64) return `frame ${i}: light high above the ground before the column`;
    const gap = column(S, S.F[S.hit], Math.round(S.py * 0.25));
    return gap === null ? '' : `hit frame ${S.hit}: no column from the ground at the pivot (gap at y ${gap})`;
  }
  // the ray comes down: the first frame is only the halo high above (top quarter, and two heroes = 96 px
  // or more over the feet: the sheet is cropped to its light, so a low halo is still in its top quarter), the light's lowest pixel never rises before
  // the hit, and on the hit frame it reaches the feet as one unbroken ray at the pivot
  function ruleRay(S) {
    if (S.hit < 1) return 'no hit frame';
    if (bottom(S, S.F[0]) > S.py * 0.25) return 'frame 0: not a halo high above';
    if (S.py - bottom(S, S.F[0]) < 96) return `frame 0: the halo is only ${S.py - bottom(S, S.F[0])} px above the feet`;
    for (let i = 1; i <= S.hit; i++) if (bottom(S, S.F[i]) < bottom(S, S.F[i - 1])) return `frame ${i}: the ray goes back up before the hit`;
    if (bottom(S, S.F[S.hit]) < S.py - 3) return `hit frame ${S.hit}: the ray does not reach the feet`;
    const gap = column(S, S.F[S.hit], Math.round(S.py * 0.25));
    return gap === null ? '' : `hit frame ${S.hit}: the ray is broken at y ${gap}`;
  }
  const PIL = shape(readSheet('pilar-cahaya')), RAY = shape(readSheet('sinar-turun'));
  need(rulePillar(PIL) === '', `pilar-cahaya: ${rulePillar(PIL)}`);
  need(ruleRay(RAY) === '', `sinar-turun: ${ruleRay(RAY)}`);
  // both named only, each the sheet of its ELYVANE preset (DEMO), exported by name with that preset: 8 (11 with --godot)
  const NEW = ['pilar-cahaya', 'sinar-turun'], ely = Object.fromEntries(SE.Skills.ELYVANE.map((S) => [S.id, S]));
  const nx = buildAll([], [], undefined, ely, parseFxSheets(NEW.join())), ng = buildAll([], [], undefined, ely, parseFxSheets(NEW.join()), null, null, null, true);
  need(NEW.every((id) => VS.SHEETS[id].named && !VS.spells.includes(id) && !parseFxSheets('all').includes(id) && VS.DEMO[VS.SHEETS[id].skill] === id && SE.Skills.ELYVANE.some((S) => S.id === VS.SHEETS[id].skill)), 'pilar-cahaya / sinar-turun: named only, the sheets of cahaya / kebangkitan');
  need(nx.manifest.minorVersion === 8 && ng.manifest.minorVersion === 11 && Object.keys(ng.manifest.fxSheets).join() === NEW.join() && NEW.every((id) => ng.sounds[`fx-sheets/${id}.png`].equals(readSheet(id).png)), `new effects export: version ${nx.manifest.minorVersion}/${ng.manifest.minorVersion}, sheets exact`);
  const ndims = (rel) => (ng.files[rel] ? { w: ng.files[rel].w, h: ng.files[rel].h } : ng.sounds[rel] ? { w: ng.sounds[rel].readUInt32BE(16), h: ng.sounds[rel].readUInt32BE(20) } : null);
  need(vErrors(ng.manifest, ndims, 0).length === 0, `new effects export: ${vErrors(ng.manifest, ndims, 0).join('; ')}`);
  // mutants: each rule shown failing
  const mut = (S, f) => ({ ...S, F: f(S.F.map((A) => Uint8Array.from(A))) });
  const flipV = (S) => (F) => F.map((A) => { const B = new Uint8Array(A.length); for (let y = 0; y < S.h; y++) B.set(A.subarray(y * S.w, (y + 1) * S.w), (S.h - 1 - y) * S.w); return B; });
  const shiftX = (S, i, d) => (F) => { const A = F[i], B = new Uint8Array(A.length); for (let y = 0; y < S.h; y++) for (let x = 0; x + d < S.w; x++) B[y * S.w + x + d] = A[y * S.w + x]; F[i] = B; return F; };
  MUT.push(['pillar falls from the sky (flipped)', rulePillar(mut(PIL, flipV(PIL)))]);
  MUT.push(['pillar beside the foe (hit frame 12 px off)', rulePillar(mut(PIL, shiftX(PIL, PIL.hit, 12)))]);
  MUT.push(['pillar a frame late (hit frame empty)', rulePillar(mut(PIL, (F) => { F[PIL.hit] = new Uint8Array(F[0].length); return F; }))]);
  MUT.push(['ray rises from the ground (flipped)', ruleRay(mut(RAY, flipV(RAY)))]);
  const low = (S, n = Math.max(0, S.py - 60), k = Math.round(S.py * 0.25) * S.w) => ({ ...S, h: S.h - n, py: S.py - n, F: S.F.map((A) => { const B = new Uint8Array(A.length - n * S.w); B.set(A.subarray(0, k)); B.set(A.subarray(k + n * S.w), k); return B; }) });  // rows cut under the halo, as the cropped sheet of a low one
  MUT.push(['halo opens at the chest', ruleRay(low(RAY))]);
  MUT.push(['ray played backwards', ruleRay(mut(RAY, (F) => F.slice().reverse()))]);
  MUT.push(['ray stops short of the feet', ruleRay(mut(RAY, (F) => { const A = F[RAY.hit]; A.fill(0, (RAY.py - 20) * RAY.w); return F; }))]);
  for (const [what, err] of MUT) { mutations++; need(!!err, `elyvane mutation not caught: ${what}`); }
  return { frames, mutations, variants: VS.variants.length, effects: NEW.length };
}
