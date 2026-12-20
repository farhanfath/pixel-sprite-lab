// Pixel Sprite Lab: selfcheck-wave2.mjs, called by selfcheck.mjs (npm test).
// ELYVANE wave 2, manifest 1.16: the equipment and skill tree icons (--icons weapon,armor,accessory,node) and Desa Watu (--village:
// the 480x270 backdrop and two villagers). Checks: the ids are the game's (copied below from data/equipment.json and
// data/skill_tree.json, farhanfath/elyvane branch gelombang2, 2026-12-20); every icon is 16x16, inside its frame with its outline,
// opaque or empty, in its own palette, big and light enough for a dark panel and unlike every other icon of its group; an upgrade is
// its skill's icon plus the same mark; node.lindungi is skill.lindungi; the backdrop is opaque and leaves the villagers outside the
// game's menu; the villagers breathe and blink; the export is opt-in by name ("--icons all" stays 1.15, byte for byte), the 1.16
// sample is exact, and each rule is shown failing on a mutant.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const GAME = {
  weapon: ['pedang_besi', 'pedang_baja', 'pedang_lumut', 'keris_naga', 'tongkat_kayu', 'tongkat_kristal', 'tongkat_akar', 'tongkat_naga', 'busur_kayu', 'busur_tanduk', 'busur_gua', 'busur_taring'],
  armor: ['zirah_1', 'zirah_2', 'zirah_3', 'zirah_4', 'jubah_1', 'jubah_2', 'jubah_3', 'jubah_4', 'baju_kulit_1', 'baju_kulit_2', 'baju_kulit_3', 'baju_kulit_4'],
  accessory: ['jimat_es', 'sabuk_tenaga', 'gunungan_kecil', 'cincin_lumut', 'kalung_taring'],
  node: ['keris', 'kulit_baja', 'teriakan_perang', 'flashcut', 'icespike', 'heal', 'mana_tenang', 'meteor', 'poisonrain', 'mata_elang', 'langkah_ringan', 'arrowrain',
    'tebasan_suci', 'perisai_doa', 'bertahan_kokoh', 'lindungi', 'aura_teguh', 'cahaya_penghakiman', 'keris_plus', 'wayang', 'tebasan_darah', 'amukan', 'haus_darah', 'badai_pedang',
    'thunder', 'fireball_plus', 'batu_bara', 'rantai_petir', 'badai_es', 'blackhole', 'heal_plus', 'berkah', 'penyucian', 'doa_bersama', 'tongkat_suci', 'kebangkitan',
    'arrow_plus', 'panah_api', 'panah_es', 'bidik_mantap', 'naluri_pemburu', 'hujan_panah_api', 'racun_pekat', 'tusukan_bayangan', 'curi', 'kantong_ramuan', 'lincah', 'tarian_bayangan',
    'fireball', 'arrow', 'plus']  // not nodes: two start skills the upgrades grow from, and the mark
};
// the nodes of type "upgrade" and the skill each one changes
const UPGRADES = { keris_plus: 'keris', fireball_plus: 'fireball', heal_plus: 'heal', arrow_plus: 'arrow', racun_pekat: 'poisonrain' };
const NPC_IDS = ['npc-penginapan', 'npc-toko'];
const MENU = [140, 340];  // x range of the game's Desa Watu menu panel (src/map/dungeon.gd, DesaMenu)

export function checkWave2(T) {
  const { SE, HERE, need, vErrors, buildAll, loadChars, parseVfx, parseIcons, offPalette } = T;
  const I = SE.Icons, V = SE.Village, none = parseVfx('none'), MUT = [];
  let mutations = 0;

  /* ---------- icons ---------- */
  const sorted = (a) => a.slice().sort().join();
  const ruleIds = (G) => Object.keys(GAME).map((g) => (G[g] && sorted(Object.keys(G[g])) === sorted(GAME[g]) ? '' : `${g}: ids are not the game's`)).filter(Boolean).join('; ');
  const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  function ruleIcon(r) {
    if (r.w !== 16 || r.h !== 16) return `size ${r.w}x${r.h}`;
    let opaque = 0, light = 0;
    for (let i = 0; i < r.data.length; i += 4) {
      if (r.data[i + 3] && r.data[i + 3] !== 255) return 'translucent pixel';
      if (r.data[i + 3]) { opaque++; if (lum(r.data, i) >= 100) light++; }
    }
    if (opaque < 70) return `only ${opaque} opaque pixels`;
    return light < 24 ? `only ${light} pixels light enough for a dark panel` : '';
  }
  // the drawing itself stays off the outer pixel: the outline goes there, so nothing is cut off
  function ruleFrame(draw) {
    const cv = new SE.Canvas(16, 16); draw(cv);
    if (cv.oob) return `${cv.oob} pixels outside the frame`;
    for (let k = 0; k < 16; k++) if (cv.at(k, 0) || cv.at(k, 15) || cv.at(0, k) || cv.at(15, k)) return 'touches the frame edge (no room for the outline)';
    return '';
  }
  // two icons of a group differ in at least 40 of 256 pixels (a colour step of 40 or more, or drawn against empty)
  const differ = (a, b) => { let n = 0; for (let i = 0; i < 1024; i += 4) if (a.data[i + 3] !== b.data[i + 3] || Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) >= 40) n++; return n; };
  const ruleDistinct = (a, b) => (differ(a, b) >= 40 ? '' : `only ${differ(a, b)} pixels apart`);
  const corner = (x, y) => x >= 7 && y >= 7;
  function ruleUpgrade(u, base, mark) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) for (let c = 0; c < 4; c++) {
      const i = (y * 16 + x) * 4 + c;
      if (!corner(x, y) && u.data[i] !== base.data[i]) return `differs from its skill at ${x},${y}`;
      if (x >= 8 && y >= 8 && x < 15 && y < 15 && ((x > 8 && x < 14) || (y > 8 && y < 14)) && u.data[i] !== mark.data[i]) return `its mark differs at ${x},${y}`;
    }
    const at = (x, y) => lum(u.data, (y * 16 + x) * 4);
    for (let k = 9; k < 14; k++) if (at(11, k) < 180 || at(k, 11) < 180) return 'no light "+"';
    return at(9, 9) > 80 || at(13, 13) > 80 ? 'the "+" has no dark plate' : '';
  }
  need(ruleIds(I.GROUPS) === '', ruleIds(I.GROUPS));
  need(I.groups.join() === 'skill' && I.list('skill').join() === 'lindungi' && sorted(I.named) === sorted(Object.keys(GAME)), 'icon groups: "all" is not the 1.15 one (skill: lindungi), or a wave 2 group is not named-only');
  need(JSON.stringify(I.UPGRADES) === JSON.stringify(UPGRADES), 'icon upgrades are not the skill tree\'s');
  const R = {};
  let icons = 0, closest = [999];
  for (const g of Object.keys(GAME)) {
    const G = R[g] = {};
    for (const id of I.list(g)) {
      const r = G[id] = I.render(g, id), e = ruleIcon(r) || ruleFrame(I.GROUPS[g][id]);
      icons++;
      need(!e || id === 'plus', `icon ${g}.${id}: ${e}`);
      offPalette(`icon ${g}.${id}`, r.data, 16, r.palette);
      for (const o of Object.keys(G)) if (o !== id && !(UPGRADES[id] === o || UPGRADES[o] === id)) {
        const n = differ(r, G[o]); if (n < closest[0]) closest = [n, `${g}.${o}/${id}`];
        need(ruleDistinct(r, G[o]) === '', `icons ${g}.${o} and ${id}: ${ruleDistinct(r, G[o])}`);
      }
    }
  }
  for (const [u, b] of Object.entries(UPGRADES)) need(ruleUpgrade(R.node[u], R.node[b], R.node.keris_plus) === '', `icon node.${u}: ${ruleUpgrade(R.node[u], R.node[b], R.node.keris_plus)}`);
  need(differ(R.node.lindungi, I.render('skill', 'lindungi')) === 0, 'node.lindungi is not skill.lindungi');
  { const G = { ...I.GROUPS, weapon: { ...I.GROUPS.weapon } }; G.weapon['keris-naga'] = G.weapon.keris_naga; delete G.weapon.keris_naga; MUT.push(['an id spelled another way', ruleIds(G)]); }
  { const G = { ...I.GROUPS, node: { ...I.GROUPS.node } }; delete G.node.curi; MUT.push(['a node without an icon', ruleIds(G)]); }
  const mut = (r, f) => { const d = Uint8ClampedArray.from(r.data); f(d); return { w: 16, h: 16, data: d }; };
  MUT.push(['a translucent icon', ruleIcon(mut(R.node.heal, (d) => { d[(5 * 16 + 5) * 4 + 3] = 90; }))]);
  MUT.push(['a tiny icon', ruleIcon(mut(R.node.heal, (d) => { d.fill(0, 6 * 64); }))]);
  MUT.push(['an icon too dark for the panel', ruleIcon(mut(R.weapon.pedang_besi, (d) => { for (let i = 0; i < d.length; i++) if (i % 4 < 3) d[i] *= 0.3; }))]);
  MUT.push(['an icon drawn to the edge', ruleFrame((cv) => { cv.ox = -1; I.GROUPS.node.arrow(cv); cv.ox = 0; })]);
  MUT.push(['an icon drawn past the edge', ruleFrame((cv) => { cv.ox = 4; I.GROUPS.node.arrow(cv); cv.ox = 0; })]);
  MUT.push(['one icon under two ids', ruleDistinct(R.armor.zirah_1, R.armor.zirah_1)]);
  MUT.push(['an upgrade of another skill', ruleUpgrade(R.node.heal_plus, R.node.fireball, R.node.keris_plus)]);
  MUT.push(['an upgrade without its mark', ruleUpgrade(R.node.heal, R.node.heal, R.node.keris_plus)]);
  MUT.push(['a mark of its own', ruleUpgrade(R.node.heal_plus, R.node.heal, mut(R.node.keris_plus, (d) => { d[(11 * 16 + 11) * 4] = 0; }))]);

  /* ---------- Desa Watu ---------- */
  const bg = V.render();
  function ruleBackdrop(r) {
    if (r.w !== 480 || r.h !== 270 || r.data.length !== 480 * 270 * 4) return `size ${r.w}x${r.h}`;
    for (let i = 3; i < r.data.length; i += 4) if (r.data[i] !== 255) return `a hole at ${((i - 3) / 4) % 480},${Math.floor((i - 3) / 4 / 480)}`;
    return '';
  }
  // each villager stands whole on the screen, beside the menu, apart from the other
  function ruleSpots(spots) {
    if (sorted(Object.keys(spots)) !== sorted(NPC_IDS)) return 'spots are not the villagers\'';
    const b = NPC_IDS.map((id) => [spots[id].x - 16, spots[id].y - 46]);
    for (const [x, y] of b) if (x < 0 || y < 0 || x + 32 > 480 || y + 48 > 270) return 'a villager off the screen';
    for (const [x] of b) if (x + 32 > MENU[0] && x < MENU[1]) return 'a villager behind the menu';
    return Math.abs(b[0][0] - b[1][0]) < 32 ? 'the villagers overlap' : '';
  }
  // idle: frame 1 breathes (the head moves down), frame 3 blinks (seen from the front), 0 and 2 are the rest pose
  const same = (a, b) => Buffer.from(a.data).equals(Buffer.from(b.data));
  const ruleIdle = (f) => (!same(f[0], f[2]) ? 'the rest frames differ' : same(f[0], f[1]) ? 'does not breathe' : same(f[0], f[3]) ? 'does not blink' : '');
  need(ruleBackdrop(bg) === '', `village: ${ruleBackdrop(bg)}`);
  need(ruleSpots(V.spots) === '', `village: ${ruleSpots(V.spots)}`);
  need(V.NPCS.map((p) => p.id).join() === NPC_IDS.join(), `villagers ${V.NPCS.map((p) => p.id).join()}`);
  const front = {};
  let npcFrames = 0;
  for (const p of V.NPCS) for (const size of ['L', 'S']) for (const dir of SE.Poses.DIRS) {
    const f = [0, 1, 2, 3].map((frame) => SE.renderCharacter(p, { size, pose: 'idle', dir, frame }));
    npcFrames += 4;
    f.forEach((r, i) => { need(!r.oob && !r.edge, `${p.id} ${size} ${dir}#${i}: cut off at the frame`); offPalette(`${p.id} ${size} ${dir}#${i}`, r.data, r.w, r.palette); });
    if (dir === 'down') { need(ruleIdle(f) === '', `${p.id} ${size}: ${ruleIdle(f)}`); front[p.id + size] = f; }
    else need(!same(f[0], f[1]), `${p.id} ${size} ${dir}: does not breathe`);
  }
  need(!same(front['npc-tokoL'][0], front['npc-penginapanL'][0]), 'the two villagers look the same');
  { const d = Uint8ClampedArray.from(bg.data); d[(100 * 480 + 7) * 4 + 3] = 0; MUT.push(['a hole in the backdrop', ruleBackdrop({ ...bg, data: d })]); }
  MUT.push(['a backdrop of another size', ruleBackdrop({ w: 480, h: 269, data: bg.data.subarray(0, 480 * 269 * 4) })]);
  MUT.push(['a villager behind the menu', ruleSpots({ ...V.spots, 'npc-toko': { x: 300, y: 240 } })]);
  MUT.push(['a villager off the screen', ruleSpots({ ...V.spots, 'npc-toko': { x: 470, y: 240 } })]);
  MUT.push(['a spot for nobody', ruleSpots({ 'npc-toko': V.spots['npc-toko'] })]);
  { const f = front['npc-tokoL']; MUT.push(['a villager who stands still', ruleIdle([f[0], f[0], f[0], f[3]])]); MUT.push(['a villager who never blinks', ruleIdle([f[0], f[1], f[0], f[0]])]); }

  /* ---------- export ---------- */
  const build = (i, v, chars = []) => buildAll(chars, none, undefined, null, null, null, null, null, false, false, false, i && parseIcons(i), v);
  const ALL = 'all,weapon,armor,accessory,node', dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : null);
  const full = build(ALL, true), old = build('all', false), plain = build(null, false), vill = build(null, true), eq = build('weapon', false);
  need([full, old, plain, vill, eq].map((b) => b.manifest.minorVersion).join() === '16,15,8,16,16', `versions ${[full, old, plain, vill, eq].map((b) => b.manifest.minorVersion).join()}: 1.16 only with a wave 2 group or --village, "--icons all" 1.15`);
  for (const [n, b] of Object.entries({ full, old, plain, vill, eq })) { const e = vErrors(b.manifest, dims(b), 0); need(e.length === 0, `wave 2 export (${n}): ${e.slice(0, 3).join('; ')}`); }
  need(!('village' in eq.manifest) && !('npcs' in eq.manifest) && !('icons' in vill.manifest) && Object.keys(eq.manifest.icons).join() === 'weapon', '--icons writes no village, --village no icons, a group only itself');
  // without its own keys the 1.16 manifest is the 1.15 one, and every older file is the same
  const strip = (m) => { const c = JSON.parse(JSON.stringify(m)); c.minorVersion = 15; for (const g of I.named) delete c.icons[g]; delete c.village; delete c.npcs; delete c.conventions.village; c.conventions.icons = old.manifest.conventions.icons; return JSON.stringify(c); };
  need(strip(full.manifest) === JSON.stringify(old.manifest) && full.manifest.conventions.icons.startsWith(old.manifest.conventions.icons), 'the wave 2 opt-ins changed something outside their own keys');
  need(Object.keys(old.files).every((f) => Buffer.from(old.files[f].data).equals(Buffer.from(full.files[f].data))), 'the wave 2 opt-ins changed an older file');
  // the sheets hold what the engine drew, where the manifest says
  const cut = (img, r) => { const d = Buffer.alloc(r.w * r.h * 4); for (let y = 0; y < r.h; y++) Buffer.from(img.data.buffer, img.data.byteOffset, img.data.length).copy(d, y * r.w * 4, ((r.y + y) * img.w + r.x) * 4, ((r.y + y) * img.w + r.x + r.w) * 4); return d; };
  for (const g of Object.keys(GAME)) for (const id of GAME[g]) need(cut(full.files[`icons-${g}.png`], full.manifest.icons[g].icons[id]).equals(Buffer.from(R[g][id].data)), `icons-${g}.png: ${id} is not where the manifest says`);
  need(Buffer.from(full.files['village-desa-watu.png'].data).equals(Buffer.from(bg.data)), 'village-desa-watu.png is not the backdrop');
  for (const id of NPC_IDS) { const z = full.manifest.npcs[id].sizes['32x48']; front[id + 'L'].forEach((r, i) => need(cut(full.files[z.sheet], z.animations.idle_down.frames[i]).equals(Buffer.from(r.data)), `${z.sheet}: idle_down#${i} is not where the manifest says`)); }
  const fx = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.16.json'), 'utf8'));
  need(JSON.stringify(fx) === JSON.stringify(full.manifest), 'fixtures/manifest-v1.16.json differs from the current export (regenerate it if the change is intended)');
  // every opt-in together, from the command line
  const one = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json')).slice(0, 1), out = path.join(os.tmpdir(), `psl-wave2-${process.pid}`);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'one.json'), JSON.stringify(one));
  const cli = (...a) => spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--chars', path.join(out, 'one.json'), '--vfx', 'none', ...a], { cwd: os.tmpdir(), encoding: 'utf8' });
  const c1 = cli('--icons', ALL, '--village', '--out', path.join(out, 'x')), c2 = cli('--icons', 'weapon,senjata', '--out', path.join(out, 'bad')), got = path.join(out, 'x/manifest.json');
  need(c1.status === 0 && fs.existsSync(got) && JSON.stringify(JSON.parse(fs.readFileSync(got, 'utf8'))) === JSON.stringify(build(ALL, true, one).manifest) && Object.keys(full.files).every((f) => fs.existsSync(path.join(out, 'x', f))), `--icons ${ALL} --village from the command line: exit ${c1.status} ${c1.stderr}`);
  need(c2.status === 1 && /unknown icon group "senjata"/.test(c2.stderr) && !fs.existsSync(path.join(out, 'bad')), '--icons: an unknown group among known ones is not refused');
  fs.rmSync(out, { recursive: true, force: true });
  // broken manifests
  const bad = (what, f) => { const m = JSON.parse(JSON.stringify(full.manifest)); f(m); MUT.push([what, vErrors(m, dims(full), 0).join()]); };
  bad('wave 2 labelled 1.15', (m) => { m.minorVersion = 15; });
  bad('1.16 with nothing of 1.16', (m) => { for (const g of I.named) delete m.icons[g]; delete m.village; delete m.npcs; delete m.conventions.village; });
  bad('the village without its villagers', (m) => { delete m.npcs; });
  bad('a village sheet of another size', (m) => { m.village.h = 272; });
  bad('a villager without a spot', (m) => { delete m.village.spots['npc-toko']; });
  bad('a villager without idle_up', (m) => { delete m.npcs['npc-toko'].sizes['32x48'].animations.idle_up; });
  bad('a villager frame outside its sheet', (m) => { m.npcs['npc-toko'].sizes['24x32'].animations.idle_down.frames[3].x += 24; });
  bad('an icon rect moved', (m) => { m.icons.node.icons.curi.x += 16; });
  bad('an icon id missing', (m) => { delete m.icons.armor.icons.zirah_4; });
  bad('no conventions.village', (m) => { delete m.conventions.village; });
  for (const [what, err] of MUT) { mutations++; need(!!err, `wave 2 mutation not caught: ${what}`); }
  return { icons, closest, npcFrames, mutations };
}
