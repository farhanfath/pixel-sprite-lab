// Pixel Sprite Lab: export-sheet.mjs
// Writes one PNG sheet per character per size, an environment atlas and manifest.json.
// No dependencies: the engine is loaded through engine/node-load.cjs, PNGs are written by the engine's
// own encoder with Node's built-in zlib.
// Usage: node export-sheet.mjs [--chars characters.json] [--out dir] [--vfx fire,ice,...] [--class wizard] [--hitbox] [--skills file.json|builtin] [--fx-sheets all|id,id] [--foes file.json|builtin|id,id] [--env cave] [--map-foes builtin|id,id] [--godot] [--floors] [--body] [--icons all|group,...] [--village] [--battle-bg] [--hutan] [--lights] [--ambient] [--npcs] [--portraits] [--moss] [--battle-bg-hutan] [--battle-ui] [--fx-basic] [--battle-poses]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';

const require = createRequire(import.meta.url);
const SE = require('./engine/node-load.cjs');
import { readSheet, manifestEntry, sheetJson } from './fx-sheets.mjs';
import { buildFxBasic } from './fx-dasar.mjs';
import { buildFxAdvanced } from './fx-lanjutan-sheets.mjs';

export const SIZES = { L: '32x48', S: '24x32' };

export const DEFAULT_VFX = Object.keys(SE.Vfx.ELEMENTS);

const USAGE = `Usage: node export-sheet.mjs [--chars <file.json>] [--out <dir>] [--vfx <list>] [--class <id>] [--hitbox] [--skills <file.json>] [--fx-sheets <list>] [--foes <file.json>|<list>] [--env <kits>] [--map-foes <list>] [--godot] [--floors] [--body] [--icons all|group,...] [--village] [--battle-bg] [--hutan] [--lights] [--ambient] [--npcs] [--portraits] [--moss] [--battle-bg-hutan] [--battle-ui] [--fx-basic] [--battle-poses] [--fx-advanced]
  --chars  JSON array of character definitions (same fields as presets.js). Default: the built-in presets.
  --out    output folder. Default: ./export in the current directory.
  --vfx    comma-separated effect colours: ${DEFAULT_VFX.join(', ')} or name=#hex (e.g. arcane=#9a6ae0); "none" skips (--godot still adds one for each skill element).
           Default: ${DEFAULT_VFX.join(',')}. Each writes vfx-32x48/<name>.png and vfx-24x32/<name>.png (${SE.Vfx.list.join(', ')}).
  --class  RPG class for every character that has no "class" of its own: ${SE.Rpg.classList.join(', ')}, or an advanced class:
           ${SE.Rpg.advancedList.map((c) => `${c} (${SE.Rpg.classes[c].base})`).join(', ')} (manifest 1.13, see examples/advanced.json).
           A class only adds layers (weapon, clothes, hat); it does not change the character underneath.
  --hitbox add a hitbox { x, y, w, h } to every frame in the manifest (off by default: it makes the manifest about 1.6x larger).
  --skills skill presets ("pixel-sprite-skill" v1: one object or an array) to check and copy into manifest.skills;
           "builtin" copies the ${SE.Skills.BUILTIN.length} built-in presets. A preset that fails the check stops the export.
           Also writes each skill's and status's procedural sounds to sfx/*.wav (16-bit PCM mono, 44.1 kHz) and manifest.sfx.
  --fx-sheets  sheet effects, opt-in: "all" (the spell effects: ${SE.VfxSheet.spells.join(', ')}) or a comma list of any of them.
           Only by name, never in "all": ${SE.VfxSheet.list.filter((id) => SE.VfxSheet.SHEETS[id].ui).join(', ')} (a UI effect with no hit: 1.12), ${SE.VfxSheet.list.filter((id) => SE.VfxSheet.SHEETS[id].named && !SE.VfxSheet.SHEETS[id].variant).join(', ')}
           and the ELYVANE skill variants (an effect in another colour): ${SE.VfxSheet.variants.join(', ')}.
           Rendered from pixelfx (MIT): ${SE.VfxSheet.pixelfx.join(', ')}; the rest are our own.
           Copies fx-sheets/<id>.png and <id>.json (the sheet JSON docs/godot/fx_sheet.gd reads, with meta.spriteLab.at) (and
           fx-sheets/NOTICE.md with any pixelfx sheet: keep it with them) and adds manifest.fxSheets.
  --foes   non-human foes ("pixel-sprite-foe" v1: one object or an array), opt-in; "builtin" = ${SE.Foes.list.join(', ')}.
           Or a comma list of built-in ids and "builtin", which may name the floor bosses too (${SE.Foes.BOSSES.map((f) => f.id).join(', ')}; 1.12),
           e.g. builtin,golem-penjaga. Floor bosses (GDD v0.5): ${SE.Foes.FLOOR_BOSSES.join(', ')} for floors 1, 2, 3.
           Each writes foes-<WxH>/<id>.png (facing right only) and manifest.foes; their skill presets go into manifest.skills.
  --env    extra environment kits for the dungeon map, opt-in: ${Object.keys(SE.Env.kits).join(', ')}. Each writes env-<kit>.png and
           manifest.envKits[kit] (items as in manifest.env, plus side and state). env.png itself never changes.
  --map-foes  map walk sprites for roaming foes, opt-in: "builtin" = ${SE.MapFoes.list.join(', ')}, "chapter1" =
           ${SE.MapFoes.chapter1.join(', ')} (1.19), or a comma list of: ${SE.MapFoes.all.join(', ')}, and the chapter 1 boss
           ${SE.MapFoes.boss.join(', ')} (1.23, by id).
           Each writes map-foes/<id>.png (idle and walk in four directions) and manifest.mapFoes.
  --godot  data for a Godot 4 game that loads this folder at runtime (res://assets/sprite_lab/, no .tres or import step), opt-in:
           env-cave-godot.png + manifest.env.cave (tiles and interactive objects by the game's names), status-icons.png +
           manifest.status.icons, manifest.godot, a collision box (footprint) on every map foe and "at" on every sheet effect.
  --floors with --godot, opt-in (1.12): the 3-floor adventure (GDD v0.5): env.cave gets the stairs down (tile stairs_down and
           stairs_down_glow, object stairs_down: still, glow) packed below the 1.11 atlas, so every 1.11 rect stays where it was,
           every foe gets a collision box (footprint) for standing on the map, and manifest.godot.floors is true.
  --body   with --godot and --map-foes, opt-in (1.14): every map foe gets body, the box whose touch starts a fight (GDD v0.5
           section 11): { x, y, w, h } px from the frame top-left, the bounding box of the opaque pixels (alpha 255, so not the
           soft ground shadow) of all its idle frames in the four directions, not shrunk (footprint stays the hit, wall and spacing box).
  --icons  16x16 HUD icons, opt-in (1.15): "all" or a comma list of groups (${SE.Icons.groups.map((g) => `${g}: ${SE.Icons.list(g).join(', ')}`).join('; ')}).
           Each group writes icons-<group>.png (one row) and manifest.icons[group].icons[id] = { x, y, w, h }.
           Only by name, never in "all" (1.16): ${SE.Icons.named.map((g) => `${g} (${SE.Icons.list(g).length})`).join(', ')}: ELYVANE's equipment and
           skill tree nodes by the game's ids, e.g. --icons all,weapon,armor,accessory,node.
           Also only by name (1.25): ${SE.Icons.named125.map((g) => `${g} (${SE.Icons.list(g).join(', ')})`).join(', ')}: Koin and one potion for the battle result and the map HUD.
  --village  ELYVANE's hub ${SE.Village.name}, opt-in (1.16): village-${SE.Village.id}.png (the ${SE.Village.W}x${SE.Village.H} backdrop) + manifest.village (with the
           villagers' standing spots), and npcs-<WxH>/<id>.png + manifest.npcs: ${SE.Village.NPCS.map((p) => p.id).join(', ')} (idle, four directions).
  --battle-bg  ELYVANE's battle backdrop ${SE.BattleBg.name}, opt-in (1.17): battle-${SE.BattleBg.id}.png (${SE.BattleBg.W}x${SE.BattleBg.H}, one for every cave floor) + manifest.battleBg (floorY = where the wall ends).
  --hutan  with --godot, ELYVANE chapter 1 ${SE.Env.kits.hutan.name}, opt-in (1.18): env-hutan-godot.png + manifest.env.hutan, the village and forest
           tileset by the game's names (grass, dirt path, river water, cliff, three trees, bush, thorn bush, fence, bridge, well, three
           houses, the hunter's hut), the same shape as env.cave.
  --lights  with --godot --hutan, opt-in (1.20): adds street_lamp, torch and campfire, the chapter 1 objects batu_ukir (dim, lit), papan
           (blank, posted), segel_gua (sealed, lit) and lumut (glow), and on every tile and state that shines: lights, panes, smoke, flicker.
  --ambient  with --godot --hutan --lights, opt-in (1.21): adds props for density to env.hutan (bench, crate, barrel, pot, woodpile, stump,
           rock, rock_big, rock_mossy, rock_standing, bridge_broken_l, bridge_broken_r, mushrooms, fallen_log, flowerbed, stepping_stones, grass_tuft (3 frames), wildflowers), the forest trees tree_pakis
           (tree fern) and the mossy tree_pakis_mossy, tree_rindang_mossy, tree_cemara_mossy, and ambient.png +
           manifest.ambient: sprites smoke_puff_s|smoke_puff|smoke_puff_l, butterfly_pink|gold|blue, bird; critters chicken and cat (idle and walk, left and right).
  --npcs  ELYVANE chapter 1 villagers, opt-in (1.22): villagers-<WxH>/<id>.png + manifest.villagers: ${SE.EnvHutan.VILLAGERS.map((v) => v.preset.id).join(', ')}
           (idle and walk, four directions, both sizes; Tole a child), and animals/si-belang.png + manifest.animals (Tole's goat, 24x24).
  --portraits [id,id]  dialogue portraits, opt-in (1.23): portraits.png + manifest.portraits, a 48x48 head and shoulders of every exported
           character (and, with --npcs, every villager), from its own 32x48 sprite, on a plate in its class colour; a list keeps only those ids.
  --moss   the glowing moss on the back of ${SE.MapFoes.boss.join(', ')}, opt-in (1.23), as its own layer over the foe's sheets: needs that foe
           in --foes or --map-foes; writes <sheet>-moss.png beside its sheet and a moss entry with it.
  --battle-bg-hutan  the forest's battle backdrops, opt-in (1.24): ${SE.BattleBgHutan.list.map((id) => `battle-${id}.png`).join(', ')} + manifest.battleBgs (by id, each like battleBg).
  --battle-ui  battle HUD pieces, opt-in (1.24): battle-ui.png + manifest.battleUi: ${SE.BattleUi.list.join(', ')} (the plate behind a critical hit's number, the EXP icon).
  --fx-basic  the new art of ELYVANE's four basic skills (fireball, icespike, thunder, poisonrain), opt-in (1.25): fx-basic/*.png +
           manifest.fxBasic: 20 fps strips in a back and a front layer, with the frames before the hit and the damage events.
           Changes no preset and no other effect; how to play it: docs/godot-mapping.md section 3c.
  --battle-poses  battle frames, opt-in (1.26): chars-battle-32x48/<id>.png for every exported character with a class (idle, attack,
           cast, hurt, and run, home or stab where the class has them; left and right), foes-battle-<WxH>/<id>.png for the foes
           ${Object.keys(SE.Foes.BATTLE).join(', ')} in --foes, and manifest.battlePoses with the preset phases that fit them.
           Also adds the Mage's basic attack: manifest.skills.magicbolt with its sounds, and its effects in the 7fd8ff sheets.
           The other sheets stay as they are; docs/godot-mapping.md section 3d.
  --fx-advanced  ELYVANE's Badai Es, Rantai Petir, Meteor and Hujan Panah Api for chapter 1, opt-in (1.27): fx-advanced/*.webp (lossless,
           12.5 MB, about two minutes to draw), one set for every row of foes and every part of it still standing, the index
           fx-advanced.json and manifest.fxAdvanced. Do not commit them to this repo; docs/godot-mapping.md section 3e.
  Status overlays (${SE.Status.list.join(', ')}) are always written: status-32x48.png and status-24x32.png.`;

// --fx-sheets: "all" or a comma list of registry ids -> [id]
export function parseFxSheets(list) {
  if (list === 'all') return SE.VfxSheet.spells.slice();  // a UI sheet (level-up) only by name, so "all" exports what it did
  const ids = list.split(',').map((t) => t.trim()).filter(Boolean);
  for (const id of ids) if (!SE.VfxSheet.SHEETS[id]) throw new Error(`--fx-sheets: unknown sheet effect "${id}" (one of: ${SE.VfxSheet.list.join(', ')}, or all)`);
  if (!ids.length) throw new Error('--fx-sheets: no sheet effects named');
  return ids;
}

// --skills: reads presets from a file ("builtin" = the built-in list) and checks each one; -> { id: preset }
export function loadSkills(file) {
  let list = SE.Skills.BUILTIN;
  if (file !== 'builtin') {
    let raw;
    try { raw = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error(`--skills: ${e.message}`); }
    list = Array.isArray(raw) ? raw : [raw];
    if (!list.length) throw new Error(`--skills ${file}: no presets`);
  }
  const out = {};
  list.forEach((s, i) => {
    const label = `${file}[${i}]${s && s.id ? ` (${s.id})` : ''}`, errs = SE.Skills.validate(s);
    if (errs.length) throw new Error(`${label}: ${errs.join('; ')}`);
    if (out[s.id]) throw new Error(`${label}: duplicate skill id "${s.id}"`);
    out[s.id] = s;
  });
  return out;
}

// --icons: a comma list of icon groups and "all" (the 1.15 groups; the ELYVANE ones, SE.Icons.named, only by name) -> [group]
export function parseIcons(list) {
  const ids = [...new Set(list.split(',').map((t) => t.trim()).filter(Boolean).flatMap((t) => (t === 'all' ? SE.Icons.groups : [t])))];
  for (const id of ids) if (!own(SE.Icons.GROUPS, id)) throw new Error(`--icons: unknown icon group "${id}" (one of: ${SE.Icons.groups.concat(SE.Icons.named, SE.Icons.named125).join(', ')}, or all)`);
  if (!ids.length) throw new Error('--icons: no icon groups named');
  return ids;
}
// --icons: one row of 16x16 icons per group -> { img, block } (manifest.icons[group])
function buildIcons(group) {
  const ids = SE.Icons.list(group), S = SE.Icons.SIZE, img = new SE.Atlas.Image(S * ids.length, S), icons = {};
  ids.forEach((id, i) => { const r = SE.Icons.render(group, id); img.blit(r.data, r.w, r.h, i * S, 0, 1); icons[id] = { x: i * S, y: 0, w: r.w, h: r.h }; });
  return { img, block: { sheet: `icons-${group}.png`, sheetW: img.w, sheetH: img.h, frameW: S, frameH: S, icons } };
}

// --village: a villager's sheet, idle only: row = direction, column = frame; animations "idle_<dir>" as a character's
function buildNpcSheet(p, size) {
  const M = SE.METRICS[size], dirs = SE.Poses.DIRS, img = new SE.Atlas.Image(SE.Poses.POSES.idle.frames.length * M.W, dirs.length * M.H), animations = {};
  dirs.forEach((d, row) => {
    const a = SE.Atlas.buildAnimation(p, size, 'idle', d, row);
    a.renders.forEach((r, f) => img.blit(r.data, r.w, r.h, f * M.W, row * M.H, 1));
    animations[`idle_${d}`] = a.anim;
  });
  return { image: img, frameW: M.W, frameH: M.H, anchor: { x: M.cx, y: M.footY + 1 }, animations };
}

// --env: comma list of kit names -> [name]
// own keys only: "constructor", "__proto__" or "toString" are not kits even though every object answers to them
function envKit(id) {
  if (!Object.prototype.hasOwnProperty.call(SE.Env.kits, id)) throw new Error(`--env: unknown kit "${id}" (one of: ${Object.keys(SE.Env.kits).join(', ')})`);
  return SE.Env.kits[id];
}
export function parseEnvKits(list) {
  const ids = list.split(',').map((t) => t.trim()).filter(Boolean);
  ids.forEach(envKit);
  if (!ids.length) throw new Error('--env: no kits named');
  return [...new Set(ids)];
}
// --map-foes: "builtin" or a comma list of built-in foe ids that have a map walk -> [preset]
// "chapter1" = ELYVANE chapter 1's roamers (1.19: Jamur Racun, Babi Hutan); names can be mixed in a list
export function parseMapFoes(list) {
  // the words builtin and chapter1 stand for their lists, also inside a comma list (chapter1,babi-hutan-raja)
  const ids = [...new Set(list.split(',').map((t) => t.trim()).filter(Boolean).flatMap((t) => t === 'builtin' ? SE.MapFoes.list : t === 'chapter1' ? SE.MapFoes.chapter1 : [t]))];
  if (!ids.length) throw new Error('--map-foes: no foes named');
  return ids.map((id) => {
    const F = SE.Foes.byId(id);
    if (!F) throw new Error(`--map-foes: unknown foe "${id}" (one of: ${SE.Foes.list.join(', ')})`);
    if (!SE.MapFoes.supports(F)) throw new Error(`--map-foes: ${id} has no map walk yet (so far: ${[...SE.MapFoes.all, ...SE.MapFoes.boss].join(', ')})`);
    return F;
  });
}

// --foes "builtin,golem-penjaga": a comma list of "builtin" and built-in foe or floor boss ids -> [preset], else null (a file name)
export function foeIds(arg) {
  const ids = arg.split(',').map((t) => t.trim()).filter(Boolean);
  if (!ids.length || !ids.every((id) => id === 'builtin' || SE.Foes.byId(id))) return null;
  return [...new Set(ids.flatMap((id) => (id === 'builtin' ? SE.Foes.list : [id])))].map(SE.Foes.byId);
}
// --foes: reads foe presets from a file ("builtin" = the built-in list, or a list foeIds reads) and checks each one; -> [preset]
export function loadFoes(file) {
  let list = SE.Foes.BUILTIN;
  if (file !== 'builtin' && foeIds(file)) list = foeIds(file);
  else if (file !== 'builtin') {
    let raw;
    try { raw = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error(`--foes: ${e.message}`); }
    list = Array.isArray(raw) ? raw : [raw];
    if (!list.length) throw new Error(`--foes ${file}: no presets`);
  }
  const ids = new Set();
  list.forEach((f, i) => {
    const label = `${file}[${i}]${f && f.id ? ` (${f.id})` : ''}`, errs = SE.Foes.validate(f);
    if (errs.length) throw new Error(`${label}: ${errs.join('; ')}`);
    if (ids.has(f.id)) throw new Error(`${label}: duplicate foe id "${f.id}"`);
    ids.add(f.id);
  });
  return list;
}

// "fire,arcane=#9a6ae0" -> [{ name: 'fire', element: 'fire' }, { name: 'arcane', element: '#9a6ae0' }]
export function parseVfx(list) {
  if (list === 'none') return [];
  return list.split(',').map((t) => t.trim()).filter(Boolean).map((t) => {
    const [name, color] = t.split('=');
    if (!/^[a-z0-9-]+$/i.test(name)) throw new Error(`--vfx: bad name "${name}"`);
    const element = color || name;
    SE.Vfx.element(element);  // throws on an unknown name or bad hex
    return { name: name.toLowerCase(), element };
  });
}

function png(img) { return Buffer.from(SE.Atlas.encodePNG(img.w, img.h, img.data, (b) => zlib.deflateSync(b, { level: 9 }))); }

// own keys only: "constructor" or "__proto__" are not styles, classes or weapons even though every object answers to them
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

// Reads a --chars file: fills id/accent/team defaults and renders one frame of each so bad input fails early with its name.
export function loadChars(file) {
  const list = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(list) || !list.length) throw new Error(`${file}: expected a non-empty JSON array of characters`);
  const ids = new Set();
  return list.map((c, i) => {
    const label = `${file}[${i}]${c && c.name ? ` (${c.name})` : ''}`;
    if (!c || typeof c.name !== 'string' || !c.name.trim()) throw new Error(`${label}: "name" is required`);
    for (const k of ['hair', 'top', 'bottom', 'shoes']) if (!c[k] || typeof c[k].style !== 'string') throw new Error(`${label}: "${k}.style" is required`);
    const p = { accent: '#d9a441', team: 'custom', teamName: 'Custom', acc: [], ...c };
    p.id = String(c.id || c.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!p.id) throw new Error(`${label}: cannot make a file name from id/name`);
    if (ids.has(p.id)) throw new Error(`${label}: duplicate id "${p.id}"`);
    ids.add(p.id);
    if (!own(SE.Hair.styles, p.hair.style)) throw new Error(`${label}: unknown hair.style "${p.hair.style}" (one of: ${SE.Hair.list.join(', ')})`);
    if (!own(SE.Outfit.shoes, p.shoes.style)) throw new Error(`${label}: unknown shoes.style "${p.shoes.style}" (one of: ${Object.keys(SE.Outfit.shoes).join(', ')})`);
    if (p.class !== undefined && !own(SE.Rpg.classes, p.class)) throw new Error(`${label}: unknown class "${p.class}" (one of: ${Object.keys(SE.Rpg.classes).join(', ')})`);
    if (p.weapon !== undefined && !own(SE.Rpg.weapons, p.weapon)) throw new Error(`${label}: unknown weapon "${p.weapon}" (one of: ${SE.Rpg.weaponList.join(', ')})`);
    // "gear" skips the class (character.js), so an advanced class would lose its one head piece: refuse instead
    if (p.gear !== undefined && p.class !== undefined && SE.Rpg.classes[p.class].base) throw new Error(`${label}: "gear" cannot be combined with the advanced class "${p.class}" (it brings its own gear and head piece); remove "gear"`);
    try { SE.renderCharacter(p, { size: 'L', pose: 'idle', dir: 'down', frame: 0 }); }
    catch (e) { throw new Error(`${label}: ${e.message}`); }
    return p;
  });
}

// Environment atlas: simple shelf packing, 256 px wide, every animation frame is its own cell. kit = an opt-in kit (--env).
function buildEnv(kit, list) {
  const W = 256, cells = [], K = kit ? envKit(kit) : { list: SE.Env.list, items: SE.Env.items };
  (list || K.list).forEach((id) => {
    const it = K.items[id];
    for (let f = 0; f < (it.frames || 1); f++) cells.push({ id, f, r: SE.Env.render(id, f) });
  });
  const order = cells.slice().sort((a, b) => b.r.h - a.r.h || a.id.localeCompare(b.id));
  let x = 0, y = 0, rowH = 0;
  order.forEach((c) => {
    if (x + c.r.w > W) { x = 0; y += rowH; rowH = 0; }
    c.x = x; c.y = y; x += c.r.w; rowH = Math.max(rowH, c.r.h);
  });
  const img = new SE.Atlas.Image(W, y + rowH);
  const items = {};
  cells.forEach((c) => {
    img.blit(c.r.data, c.r.w, c.r.h, c.x, c.y, 1);
    const it = K.items[c.id];
    const e = items[c.id] || (items[c.id] = {
      name: it.name, kind: it.kind, frames: [],
      anchor: c.r.anchor, footprint: c.r.footprint, seats: c.r.seats ? c.r.seats.map((s) => ({ id: s.id, dx: s.dx, dy: s.dy, dir: s.dir })) : null,
      onDesk: c.r.onDesk, loop: (it.frames || 1) > 1, ...(kit && { side: c.r.side, state: c.r.state })
    });
    e.frames.push({ x: c.x, y: c.y, w: c.r.w, h: c.r.h, duration: (it.frames || 1) > 1 ? 260 : 0 });
  });
  return { img, items };
}

// --godot: the cave kit by the names the game uses (SE.EnvCave.TILES, OBJECTS), packed with its rock and objects in one atlas.
// animations "<object>_<state>" are SpriteFrames-ready (frames { x, y, w, h, duration ms }, loop, hold); a door tile is named like its
// animation. A still frame lasts 100 ms (a 0 would be a zero-length frame at 10 fps).
// floors (--floors, 1.12): the stairs packed in their own strip below that atlas (every 1.11 rect stays where it was) and named.
function buildGodotCave(floors) {
  const K = envKit('cave'), e = buildEnv('cave', K.list.concat(SE.EnvCave.extra));
  if (floors) {
    const s = buildEnv('cave', SE.EnvCave.added), img = new SE.Atlas.Image(e.img.w, e.img.h + s.img.h);
    img.blit(e.img.data, e.img.w, e.img.h, 0, 0, 1); img.blit(s.img.data, s.img.w, s.img.h, 0, e.img.h, 1);
    for (const [id, it] of Object.entries(s.items)) e.items[id] = { ...it, frames: it.frames.map((f) => ({ ...f, y: f.y + e.img.h })) };
    e.img = img;
  }
  const anim = (id) => {
    const it = K.items[id], n = it.frames || 1;
    return { loop: n > 1 && !it.hold, ...(it.hold && { hold: true }), frames: e.items[id].frames.map((f, i) => ({ x: f.x, y: f.y, w: f.w, h: f.h, duration: n > 1 ? (it.ms ? it.ms[i] : f.duration) : 100 })) };
  };
  const tiles = {}, objects = {}, animations = {};
  for (const [name, id] of Object.entries({ ...SE.EnvCave.TILES, ...(floors && SE.EnvCave.STAIRS) })) {
    const g = e.items[id], f = g.frames[0];
    tiles[name] = { item: id, x: f.x, y: f.y, w: f.w, h: f.h, anchor: g.anchor, footprint: g.footprint, ...(g.frames.length > 1 && { animation: name }) };
  }
  for (const [obj, states] of Object.entries({ ...SE.EnvCave.OBJECTS, ...(floors && SE.EnvCave.STAIRS_OBJECTS) })) {
    const o = objects[obj] = { frameW: 0, frameH: 0, anchor: null, states: {} };
    for (const [st, id] of Object.entries(states)) {
      const g = e.items[id];
      o.frameW = g.frames[0].w; o.frameH = g.frames[0].h; o.anchor = g.anchor;
      o.states[st] = { animation: `${obj}_${st}`, footprint: g.footprint };
      animations[`${obj}_${st}`] = { object: obj, state: st, ...anim(id) };
    }
  }
  return { img: e.img, block: { name: K.name, sheet: 'env-cave-godot.png', sheetW: e.img.w, sheetH: e.img.h, tile: SE.Env.TILE, tiles, objects, animations } };
}
// --hutan (1.18): the chapter 1 kit by the game's names (SE.EnvHutan.TILES, OBJECTS), all its items in one atlas, shaped like env.cave.
// An animated tile that is not an object state (the river) gets animations[name] = { tile: name, loop, frames }.
// An animated object state (1.20: batu_ukir_lit, lumut_glow) shares its name with its tile: tiles[name].animation is that object animation.
// --lights (1.20) packs the 1.20 items too (SE.EnvHutan.V20: light props and chapter 1 objects) and writes the light metadata the
// engine noted while drawing: lights, panes, smoke and flicker on tiles and object states, only where an item has them.
// --ambient (1.21) also packs the 1.21 props (SE.EnvHutan.V21: bench, crate, barrel, rocks, grass tufts... for density).
function buildGodotHutan(lights = false, ambient = false) {
  const K = envKit('hutan'), H = SE.EnvHutan, ids = K.list.concat(lights ? H.V20 : [], ambient ? H.V21 : []), e = buildEnv('hutan', ids), has = (id) => ids.includes(id);
  const lit = (id) => {
    if (!lights) return {};
    const r = SE.Env.render(id, 0);
    return { ...(r.lights && { lights: r.lights }), ...(r.panes && { panes: r.panes }), ...(r.smoke && { smoke: r.smoke }), ...(r.flicker && { flicker: 1 }) };
  };
  const frames = (id) => { const it = K.items[id], n = it.frames || 1; return e.items[id].frames.map((f, i) => ({ x: f.x, y: f.y, w: f.w, h: f.h, duration: n > 1 ? it.ms[i] : 100 })); };
  const tiles = {}, objects = {}, animations = {};
  for (const [name, id] of Object.entries(H.TILES)) {
    if (!has(id)) continue;
    const g = e.items[id], f = g.frames[0];
    tiles[name] = { item: id, x: f.x, y: f.y, w: f.w, h: f.h, anchor: g.anchor, footprint: g.footprint, ...(g.frames.length > 1 && { animation: name }), ...lit(id) };
    if (g.frames.length > 1) animations[name] = { tile: name, loop: true, frames: frames(id) };
  }
  for (const [obj, states] of Object.entries(H.OBJECTS)) {
    if (!Object.values(states).some(has)) continue;
    const o = objects[obj] = { frameW: 0, frameH: 0, anchor: null, states: {} };
    for (const [st, id] of Object.entries(states)) {
      const g = e.items[id];
      o.frameW = g.frames[0].w; o.frameH = g.frames[0].h; o.anchor = g.anchor;
      o.states[st] = { animation: `${obj}_${st}`, footprint: g.footprint, ...lit(id) };
      animations[`${obj}_${st}`] = { object: obj, state: st, loop: (K.items[id].frames || 1) > 1, frames: frames(id) };
    }
  }
  return { img: e.img, block: { name: K.name, sheet: 'env-hutan-godot.png', sheetW: e.img.w, sheetH: e.img.h, tile: SE.Env.TILE, tiles, objects, animations } };
}
// --ambient (1.21): the things that move about on their own (SE.EnvHutan.AMBIENT), on ambient.png and in manifest.ambient. sprites: a
// loop the game moves along a path (butterflies, a bird) or scales and fades (smoke_puff); critters: a hen and a cat that idle and walk
// left or right, frames 0-1 of their item idle and 2-5 walk.
// --portraits (1.23): a 48x48 dialogue portrait = the head and shoulders of the 32x48 idle_down frame 0 (PORTRAIT.crop), doubled
// with Scale2x (EPX: a corner takes a neighbour's colour when the two neighbours there match and the other two do not), so the
// outline stays round and no colour is added
export const PORTRAIT = { size: 48, crop: { x: 4, y: 1, w: 24, h: 24 } };
export function scale2x(src, w, h) {
  const o = new Uint8ClampedArray(w * h * 16), at = (x, y) => (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4;
  const eq = (a, b) => src[a] === src[b] && src[a + 1] === src[b + 1] && src[a + 2] === src[b + 2] && src[a + 3] === src[b + 3];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1), q = [P, P, P, P];
    if (eq(C, A) && !eq(C, D) && !eq(A, B)) q[0] = A;
    if (eq(A, B) && !eq(A, C) && !eq(B, D)) q[1] = B;
    if (eq(D, C) && !eq(D, B) && !eq(C, A)) q[2] = C;
    if (eq(B, D) && !eq(B, A) && !eq(D, C)) q[3] = D;
    q.forEach((i, j) => o.set(src.subarray(i, i + 4), ((y * 2 + (j >> 1)) * w * 2 + x * 2 + (j & 1)) * 4));
  }
  return o;
}
export function portraitOf(p) {
  const r = SE.renderCharacter(p, { size: 'L', pose: 'idle', dir: 'down', frame: 0 }), c = PORTRAIT.crop, o = new Uint8ClampedArray(c.w * c.h * 4);
  for (let y = 0; y < c.h; y++) o.set(r.data.subarray(((c.y + y) * r.w + c.x) * 4, ((c.y + y) * r.w + c.x + c.w) * 4), y * c.w * 4);
  return onPlate(scale2x(o, c.w, c.h), p.class);
}
// the plate behind a face tells the classes apart where the heroes share one look (ELYVANE's Warrior and Archer are both Farhan):
// fill and a 1 px edge in the class colour where the figure is transparent, the four corners cut
export const PLATES = { warrior: ['#4a2428', '#8a4048'], wizard: ['#262c52', '#4a5aa0'], archer: ['#22402a', '#447a4c'], none: ['#34303a', '#5a5462'] };
export function plateAt(x, y, S = PORTRAIT.size) {
  const cx = Math.min(x, S - 1 - x), cy = Math.min(y, S - 1 - y);
  return cx + cy < 2 ? -1 : Math.min(cx, cy) === 0 || cx + cy === 2 ? 1 : 0;  // -1 cut corner, 1 edge, 0 fill
}
function onPlate(face, cls) {
  const S = PORTRAIT.size, P = (PLATES[cls] || PLATES.none).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(255));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, k = plateAt(x, y); if (!face[i + 3] && k >= 0) face.set(P[k], i); }
  return face;
}
function buildPortraits(list) {
  const seen = new Set();
  for (const e of list) { if (seen.has(e.id)) throw new Error(`--portraits: two faces named "${e.id}" (a character id is also a villager's; rename it)`); seen.add(e.id); }
  const S = PORTRAIT.size, per = 8, img = new SE.Atlas.Image(Math.min(list.length, per) * S, Math.ceil(list.length / per) * S), faces = {};
  list.forEach((e, i) => { const x = (i % per) * S, y = Math.floor(i / per) * S; img.blit(portraitOf(e.preset), S, S, x, y, 1); faces[e.id] = { name: e.name, x, y, w: S, h: S }; });
  return { img, block: { sheet: 'portraits.png', sheetW: img.w, sheetH: img.h, size: S, faces } };
}
// --moss (1.23): the foes whose back carries the glowing moss (ELYVANE chapter 1's boss). The layer = the pixels where the foe drawn
// with parts.moss "glow" differs from the foe as it is, so the foe's own sheet keeps its pixels and the game can drop the moss
export const MOSS_FOES = ['babi-hutan-raja'];
const withMoss = (F) => ({ ...F, parts: { ...F.parts, moss: 'glow' } });
function layerDiff(base, over) {
  const o = new SE.Atlas.Image(base.w, base.h), a = base.data, b = over.data;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) o.data.set(b.subarray(i, i + 4), i);
  return o;
}

// --npcs (1.22): the chapter 1 villagers (SE.EnvHutan.VILLAGERS) as a character sheet with idle and walk only (rows idle_<dir>,
// then walk_<dir>, in SE.Poses.DIRS order). A child is rendered with the small body and placed in the large frame on the same foot
// anchor. And Si Belang, Tole's goat: 24x24, the same rows, frames 0-1 of its items idle and 2-5 walk.
const NPC_POSES = ['idle', 'walk'];
function buildVillagerSheet(v, size) {
  const M = SE.METRICS[size], body = v.child ? 'S' : size, B = SE.METRICS[body], dx = M.cx - B.cx, dy = M.footY - B.footY, dirs = SE.Poses.DIRS;
  const cols = Math.max(...NPC_POSES.map((q) => SE.Poses.POSES[q].frames.length)), img = new SE.Atlas.Image(cols * M.W, NPC_POSES.length * dirs.length * M.H), animations = {};
  const p = v.cls ? SE.Rpg.applyClass(v.preset, v.cls) : v.preset;
  let row = 0;
  for (const pose of NPC_POSES) for (const d of dirs) {
    const a = SE.Atlas.buildAnimation(p, body, pose, d, row);
    a.renders.forEach((r, f) => img.blit(r.data, r.w, r.h, f * M.W + dx, row * M.H + dy, 1));
    animations[`${pose}_${d}`] = { ...a.anim, frames: a.anim.frames.map((f, i) => ({ x: i * M.W, y: row * M.H, w: M.W, h: M.H, duration: f.duration })) };
    row++;
  }
  return { image: img, frameW: M.W, frameH: M.H, anchor: { x: M.cx, y: M.footY + 1 }, animations };
}
function buildBelang() {
  const K = envKit('hutan'), dirs = SE.Poses.DIRS, img = new SE.Atlas.Image(4 * 24, NPC_POSES.length * dirs.length * 24), animations = {};
  let row = 0;
  for (const pose of NPC_POSES) for (const d of dirs) {
    const id = `hutan_npc_belang_${d}`, it = K.items[id], from = pose === 'idle' ? 0 : 2, n = pose === 'idle' ? 2 : 4, frames = [];
    for (let i = 0; i < n; i++) { const r = SE.Env.render(id, from + i); img.blit(r.data, r.w, r.h, i * 24, row * 24, 1); frames.push({ x: i * 24, y: row * 24, w: 24, h: 24, duration: it.ms[from + i] }); }
    animations[`${pose}_${d}`] = { item: id, loop: true, frames };
    row++;
  }
  return { image: img, frameW: 24, frameH: 24, anchor: { x: 12, y: 22 }, animations };  // the hooves' last row
}
function buildAmbient() {
  const K = envKit('hutan'), A = SE.EnvHutan.AMBIENT, e = buildEnv('hutan', Object.values(A));
  const frames = (id, from = 0, to) => { const it = K.items[id], n = it.frames || 1; return e.items[id].frames.slice(from, to).map((f, i) => ({ x: f.x, y: f.y, w: f.w, h: f.h, duration: n > 1 ? it.ms[from + i] : 100 })); };
  const sprites = {}, critters = {};
  for (const [name, id] of Object.entries(A)) {
    const m = /^(chicken|cat)_(left|right)$/.exec(name), g = e.items[id];
    if (!m) { sprites[name] = { item: id, w: g.frames[0].w, h: g.frames[0].h, anchor: g.anchor, loop: g.frames.length > 1, frames: frames(id) }; continue; }
    const c = critters[m[1]] || (critters[m[1]] = { sheet: 'ambient.png', frameW: g.frames[0].w, frameH: g.frames[0].h, anchor: g.anchor, animations: {} });
    c.animations[`idle_${m[2]}`] = { item: id, loop: true, frames: frames(id, 0, 2) };
    c.animations[`walk_${m[2]}`] = { item: id, loop: true, frames: frames(id, 2) };
  }
  return { img: e.img, block: { sheet: 'ambient.png', sheetW: e.img.w, sheetH: e.img.h, sprites, critters } };
}
// --floors: a battle foe's collision box where it stands on the map (a boss in its room, a guard), px from the frame top-left: as
// wide as its idle frame 0 (opaque pixels, not the soft ground shadow), a third of that height, bottom on the anchor row
export function foeFootprint(F, anchor) {
  const r = SE.Foes.render(F, { pose: 'idle', frame: 0 });
  let x0 = r.w, x1 = -1, y0 = r.h;
  for (let i = 0; i < r.w * r.h; i++) if (r.data[i * 4 + 3] === 255) { const x = i % r.w, y = (i - x) / r.w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
  const h = Math.round((anchor.y + 1 - y0) / 3);
  return { x: x0, y: anchor.y + 1 - h, w: x1 - x0 + 1, h };
}
// --godot: the 7x7 HUD icons of the statuses in one row
function buildStatusIcons() {
  const img = new SE.Atlas.Image(7 * SE.Status.list.length, 7), icons = {};
  SE.Status.list.forEach((id, i) => { const r = SE.Status.icon(id); img.blit(r.data, r.w, r.h, i * 7, 0, 1); icons[id] = { x: i * 7, y: 0, w: r.w, h: r.h }; });
  return { img, block: { sheet: 'status-icons.png', sheetW: img.w, sheetH: img.h, frameW: 7, frameH: 7, icons } };
}
// --battle-poses (1.26): one sheet, row = pose x direction, column = frame; draw(pose, dir, frame) -> a render
function buildBattleSheet(B, dirsOf, draw, opt) {
  const rows = Object.keys(B).flatMap((pose) => dirsOf(pose).map((dir) => [pose, dir])), r0 = draw(...rows[0], 0), { w, h } = r0;
  const image = new SE.Atlas.Image(w * Math.max(...Object.values(B).map((p) => p.frames.length)), h * rows.length), animations = {};
  rows.forEach(([pose, dir], row) => {
    animations[`${pose}_${dir}`] = { pose, dir, loop: B[pose].loop, frames: B[pose].frames.map((duration, i) => {
      const r = draw(pose, dir, i), events = r.events.map(({ type, x, y, hitbox }) => ({ type, x, y, ...(opt.hitbox && hitbox && { hitbox }) }));
      image.blit(r.data, w, h, i * w, row * h, 1);
      return { x: i * w, y: row * h, w, h, duration, ...(opt.hitbox && { hitbox: SE.Atlas.opaqueBox(r.data, w, h) }), ...(events.length && { events }) };
    }) };
  });
  return { image, entry: { sheetW: image.w, sheetH: image.h, frameW: w, frameH: h, anchor: r0.anchor, animations } };
}
// a skill preset's phases on these frames, pose by pose: the presets' own moments (hit at 200 ms, release at 320 ms) and turn length.
// The frame after the hit gets 20 ms because the player holds it until the impact phase is over
function battlePhases(B) {
  return Object.fromEntries(Object.entries(B).flatMap(([pose, { frames, hit, release }]) => {
    const e = release ?? hit;
    return e === undefined ? [] : [[pose, { windup: { frames: frames.slice(0, e) }, impact: { frames: [frames[e], 20] }, recovery: { frames: frames.slice(e + 2), rest: 240 } }]];
  }));
}
// --godot: a map foe's collision box in px from the frame top-left, on its feet: 3/4 of the frame wide, 2/3 high, bottom on the anchor row
export function mapFootprint(sh) {
  const w = Math.round(sh.frameW * 3 / 8) * 2, h = Math.round(sh.frameH * 2 / 3);
  return { x: sh.anchor.x - w / 2, y: sh.anchor.y + 1 - h, w, h };
}
// --body: a map foe's touch box, the bounding box of every opaque pixel (alpha 255: the soft ground shadow does not count) of its
// idle frames as exported, all four directions together (one box whichever way it faces); the game shrinks it if it wants
export function mapBody(sh) {
  let x0 = sh.frameW, y0 = sh.frameH, x1 = -1, y1 = -1;
  for (const d of SE.MapFoes.DIRS) for (const f of sh.animations[`idle_${d}`].frames) {
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (sh.image.data[((f.y + y) * sh.image.w + f.x + x) * 4 + 3] === 255) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// --class <id>: a copy of each character with the class applied, unless it already has one (the base stays untouched)
export function withClass(presets, cls) {
  if (!cls) return presets;
  if (!own(SE.Rpg.classes, cls)) throw new Error(`--class: unknown class "${cls}" (one of: ${Object.keys(SE.Rpg.classes).join(', ')})`);
  return presets.map((p) => (p.class ? p : SE.Rpg.applyClass(p, cls)));
}

export function buildAll(presets = SE.PRESETS, vfx = parseVfx(DEFAULT_VFX.join(',')), opt = { hitbox: false }, skills = null, fxSheets = null, foes = null, envKits = null, mapFoes = null, godot = false, floors = false, body = false, icons = null, village = false, battleBg = false, hutan = false, lights = false, ambient = false, npcs = false, portraits = false, moss = false, battleBgHutan = false, battleUi = false, fxBasic = false, battlePoses = false, fxAdvanced = false /* true = chapter 1, or a list of rows */) {
  if (hutan && !godot) throw new Error('--hutan needs --godot (it adds env.hutan to the Godot data)');
  if (lights && !hutan) throw new Error('--lights needs --godot --hutan (it adds to env.hutan)');
  if (ambient && !lights) throw new Error('--ambient needs --godot --hutan --lights (it adds to env.hutan after its lights)');
  if (floors && !godot) throw new Error('--floors needs --godot (it adds to the Godot data)');
  if (body && !(godot && mapFoes)) throw new Error('--body needs --godot and --map-foes (it adds to the map foes in the Godot data)');
  if (moss && ![...(foes || []), ...(mapFoes || [])].some((F) => MOSS_FOES.includes(F.id))) throw new Error(`--moss needs ${MOSS_FOES.join(' or ')} in --foes or --map-foes (it adds a layer to its sheets)`);
  const hasBattle = (p) => own(SE.Poses.BATTLE, p.class), battleFoes = (foes || []).filter((f) => own(SE.Foes.BATTLE, f.id));
  if (battlePoses && !presets.some(hasBattle) && !battleFoes.length) throw new Error(`--battle-poses needs a character with a class (--chars or --class) or one of ${Object.keys(SE.Foes.BATTLE).join(', ')} in --foes`);
  const files = {}, raw = {};
  // a foe's skills travel with it: added to manifest.skills (and their sounds to manifest.sfx)
  // a --skills preset with the same id must be that skill unchanged: the foe was validated against its own
  const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));  // key order does not matter
  if (foes) for (const f of foes) for (const id of f.skills) {
    const own = SE.Foes.skillById(id);
    if (skills && skills[id] && canon(skills[id]) !== canon(own)) throw new Error(`--skills: "${id}" would replace the skill of foe ${f.id}; give the --skills preset another id`);
    if (!(skills && skills[id])) skills = { ...skills, [id]: own };
  }
  if (battlePoses) for (const S of SE.Skills.BATTLE) {  // the Mage's bolt travels with the battle frames, like a foe's skills
    if (skills && skills[S.id] && canon(skills[S.id]) !== canon(S)) throw new Error(`--skills: "${S.id}" would replace the skill of --battle-poses; give the --skills preset another id`);
    if (!(skills && skills[S.id])) skills = { ...skills, [S.id]: S };
  }
  // minorVersion 1 added optional fields (frame hitbox/events, the cast pose, vfx); minorVersion 2 appends the attack,
  // hurt, jump and ko poses, more events, the slash and arrow effects and optional class/weapon per character;
  // minorVersion 3 appends the element skills icespike, thunder, poisonrain and heal (with frame events) and the light element;
  // minorVersion 4 adds status overlays (manifest.status, own sheets) and, with --skills, skill presets (manifest.skills);
  // minorVersion 5 adds, with --fx-sheets, sheet effects rendered from pixelfx (manifest.fxSheets, own sheets);
  // minorVersion 6 lets fxSheets hold our original effects too (source.lib "pixel-sprite-lab" with a seed, no notice);
  // minorVersion 7 adds fxSheets[id].at "group" and, in skill presets, area, multiHit, moves and projectile.path (round 5);
  // minorVersion 8 adds, with --foes, non-human foes (manifest.foes, own sheets foes-<WxH>/<id>.png; round A1);
  // minorVersion 9 adds a boss's phase 2 (pose "phase2", animations "<pose>_p2_right" with phase 2; round A3). It is written
  // only when a foe has a phase 2, so a manifest without one stays a 1.8 manifest, byte for byte.
  // minorVersion 10 adds, with --env and --map-foes, the dungeon map: environment kits (manifest.envKits, env-<kit>.png) and map
  // walk sprites (manifest.mapFoes, map-foes/<id>.png). Written only when one of the two is asked for; it wins over 9 (a 1.10
  // reader knows phase 2), so an export with neither stays 1.8 or 1.9, byte for byte.
  // minorVersion 11 adds, with --godot, data for a Godot game that builds its SpriteFrames at runtime (round B): env.cave (tiles and
  // objects by the game's names, env-cave-godot.png), status.icons (status-icons.png), godot, mapFoes[id].footprint and
  // fxSheets[id].at on every sheet. Written only with --godot; it wins over 10, 9 and 8 (a 1.11 reader knows them all).
  // minorVersion 12 adds the ELYVANE wave-1 assets (GDD v0.5), each opt-in: with --godot --floors, env.cave's stairs down (tiles
  // stairs_down, stairs_down_glow; object stairs_down) in a strip below the 1.11 atlas, foes[id].sizes[WxH].footprint and
  // godot.floors; with --fx-sheets level-up, a UI sheet effect (skill null, no events, conventions.uiSheets); with --foes naming
  // a floor boss (golem-penjaga), that foe. Written only when one of them is in the export; it wins over 11, 10, 9 and 8, so an
  // export with none of them is the 1.11 (or older) one, byte for byte.
  // minorVersion 13 adds advanced classes (engine/rpg-advanced.js): characters[id].baseClass = the base class an advanced class
  // grows from (paladin -> warrior). Written only when a character has one; it wins over 12 and below (a 1.13 reader knows them
  // all), so an export without an advanced class stays what it was, byte for byte.
  // minorVersion 14 adds, with --godot --map-foes --body, mapFoes[id].body (GDD v0.5 section 11: the touch box, the opaque pixels
  // of the idle frames). Written only with --body; it wins over 13 and below, so an export without it stays what it was, byte for byte.
  // minorVersion 15 adds, with --icons, 16x16 HUD icons by group (manifest.icons[group], icons-<group>.png; ELYVANE: the Paladin's
  // Lindungi shield). Written only with --icons; it wins over 14 and below, so an export without it stays what it was, byte for byte.
  // minorVersion 16 adds the ELYVANE wave 2 assets, each opt-in by name: the icon groups weapon, armor, accessory and node (--icons)
  // and, with --village, the hub's backdrop and villagers (manifest.village, manifest.npcs). Written only with one of them; it wins
  // over 15 and below, so "--icons all" and every older export stay what they were, byte for byte.
  // minorVersion 17 adds, with --battle-bg, the battle backdrop (manifest.battleBg). Written only with --battle-bg; it wins over 16 and
  // below, so an export without it stays what it was, byte for byte.
  // minorVersion 18 adds, with --godot --hutan, ELYVANE chapter 1's village and forest kit (manifest.env.hutan, env-hutan-godot.png).
  // Written only with --hutan; it wins over 17 and below, so an export without it stays what it was, byte for byte.
  // minorVersion 20 adds, with --godot --hutan --lights, the chapter 1 lights and objects in env.hutan (street_lamp, torch, campfire;
  // objects batu_ukir, papan, segel_gua, lumut) and the light metadata on tiles and object states (lights, panes, smoke, flicker) with
  // conventions.lights. Written only with --lights; it wins over 19 and below, so an export without it stays what it was, byte for byte.
  // minorVersion 22 adds, with --npcs, the chapter 1 villagers (manifest.villagers: idle and walk, both sizes) and Si Belang
  // (manifest.animals) with conventions.villagers. Written only with --npcs; it wins over 21 and below. --village is unchanged.
  // minorVersion 27 adds, with --fx-advanced, the four advanced skills' effects for chapter 1 (manifest.fxAdvanced, fx-advanced/*.webp,
  // fx-advanced.json, conventions.fxAdvanced). Written only with it; it wins over 26 and below. fxSheets, their old look, is unchanged.
  // minorVersion 26 adds, with --battle-poses, the battle frames (manifest.battlePoses, chars-battle-32x48/, foes-battle-<WxH>/,
  // conventions.battlePoses) and the skill magicbolt with its effects appended to the 7fd8ff sheets. Written only with it; it wins over 25 and below.
  // minorVersion 25 adds, with --fx-basic, the four basic skills' new art (manifest.fxBasic, fx-basic/*.png, conventions.fxBasic) and, with
  // --icons hud, the Koin and potion icons (icons.hud). Written only with one of them; it wins over 24 and below. fxSheets, vfx and skills are unchanged.
  // minorVersion 24 adds, with --battle-bg-hutan, the forest's battle backdrops (manifest.battleBgs by id, conventions.battleBgs) and, with
  // --battle-ui, the crit plate and the EXP icon (manifest.battleUi, conventions.battleUi). Written only with one of them; it wins over 23 and below. battleBg (Gua Lumut) is unchanged.
  // minorVersion 23 adds ELYVANE chapter 1's P2: with --portraits, manifest.portraits (48x48 dialogue portraits) and
  // conventions.portraits; the boss babi-hutan-raja in --map-foes (its map walk, conventions.mapWalk says so); with --moss, a moss
  // layer on that boss's sheets (foes[id].sizes[size].moss, mapFoes[id].moss) and conventions.moss. It wins over 22 and below.
  // minorVersion 21 adds, with --godot --hutan --lights --ambient, props for density in env.hutan and manifest.ambient (ambient.png:
  // sprites and critters) with conventions.ambient. Written only with --ambient; it wins over 20 and below.
  // minorVersion 19 adds the chapter 1 map walks (--map-foes chapter1: jamur-racun, babi-hutan; a quadruped's down/up are a front and
  // a back view) and conventions.mapWalk. Written only when one of them is in mapFoes; it wins over 18 and below, so "--map-foes
  // builtin" and every older export stay what they were, byte for byte.
  // Every rect an older reader uses stays where it was; readers ignore fields they do not know.
  const phase2 = !!foes && foes.some((f) => f.poses.includes('phase2'));
  const mapped = !!(envKits || mapFoes);
  const raja = !!mapFoes && mapFoes.some((F) => SE.MapFoes.boss.includes(F.id)), p23 = portraits || moss || raja;
  const ch1 = !!mapFoes && mapFoes.some((F) => SE.MapFoes.chapter1.includes(F.id) || SE.MapFoes.boss.includes(F.id));
  const ui = !!fxSheets && fxSheets.some((id) => SE.VfxSheet.SHEETS[id].ui), boss = !!foes && foes.some((f) => SE.Foes.BOSSES.some((b) => b.id === f.id));
  const advanced = presets.some((p) => p.class && SE.Rpg.classes[p.class] && SE.Rpg.classes[p.class].base);
  const wave2 = !!icons && icons.some((g) => SE.Icons.named.includes(g));
  const hud = !!icons && icons.includes('hud');
  const manifest = {
    format: 'pixel-sprite-atlas', version: 1, minorVersion: fxAdvanced ? 27 : battlePoses ? 26 : fxBasic || hud ? 25 : battleBgHutan || battleUi ? 24 : p23 ? 23 : npcs ? 22 : ambient ? 21 : lights ? 20 : ch1 ? 19 : hutan ? 18 : battleBg ? 17 : wave2 || village ? 16 : icons ? 15 : body ? 14 : advanced ? 13 : floors || ui || boss ? 12 : godot ? 11 : mapped ? 10 : phase2 ? 9 : 8, generator: 'export-sheet.mjs',
    conventions: {
      directions: SE.Poses.DIRS,
      poses: SE.Poses.list,
      animationName: '<pose>_<dir>',
      sheetLayout: 'row = pose x direction (poses order, then directions order), column = frame',
      anchor: 'foot point (bottom centre of the feet) from the frame top-left; place it on the floor and use its y for depth sorting',
      durationUnit: 'ms', tile: SE.Env.TILE,
      ...(opt.hitbox && { hitbox: 'frames[i].hitbox: { x, y, w, h } from the frame top-left; characters: opaque pixels without the ground shadow; vfx: damage area, absent when the frame does no damage' }),
      events: 'frames[i].events: [{ type, x, y }] from the frame top-left; "release" (cast, bow attack) = spawn the projectile with its anchor on (x, y) when this frame starts; "hit" (attack) = contact point, apply damage and play the slash there' + (opt.hitbox ? ' (its hitbox is the damage area)' : '') + '; "takeoff"/"land" (jump) = leaves/touches the ground, move the sprite up in between; vfx: "impact" (icespike, thunder) = the effect strikes now, damage what its frame hitbox covers; "tick" (poisonrain, heal) = one damage or heal pulse',
      vfxAnchor: 'projectiles: their centre; explosion: its centre; slash: the contact point; icespike, thunder, poisonrain, heal: the ground point, put it on the target\'s foot anchor (heal: the caster\'s)',
      hold: 'animations with hold: true (ko) stop on their last frame instead of returning to idle',
      status: 'status.sizes[size].animations["<status>_<dir>"]: a looping overlay the size of a character frame with the same foot anchor; draw it over the character, facing the same way, while the status lasts. status.effects[id]: tick = share of max HP lost each turn, skip = the turn is lost, atk = damage multiplier',
      ...(skills && { skills: 'skills[id]: a "pixel-sprite-skill" v1 preset (pose, trigger event, projectile/effect animations, per-phase frame ms, hit-stop, shake, damage, status, sfx; optional area = every foe, multiHit = strikes on one target, moves = caster/target keyframes, projectile.path "up"); see docs/godot-mapping.md' }),
      ...(fxSheets && { fxSheets: 'fxSheets[id]: a one-shot spell effect, source.lib "pixel-sprite-lab" (our own, drawn by fx-forge.mjs) or "pixelfx" (rendered from pixelfx, MIT; keep fx-sheets/NOTICE.md with it): one sheet, frames { x, y, w, h, duration } at fps, anchor = the effect origin (ground point or contact point), drawn facing right (mirror for left), straight alpha with glow (blend "mix"; "add" glows more on dark stages). Frame events "impact"/"tick" are its hits; line the first one up with the skill preset\'s first hit (a multiHit or area preset: every event is a strike, with hit-stop and shake on each). at "group": play it once on the middle of the targets\' feet; otherwise an area skill plays it on each target, area.stagger ms apart. hitStop/shake are suggestions, the preset decides' }),
      ...(foes && { foes: 'foes[id]: a non-human foe ("pixel-sprite-foe" v1): family, element, stats { hp, spd } (power is in its skills), skills = ids in manifest.skills, poses. Drawn facing right only (directions ["right"]), one size: sizes["WxH"] with its own sheet, row = pose (idle, attack, cast, hurt, ko: the ones it has), column = frame, animations "<pose>_right" with the character events (attack "hit", cast "release" on frame 2) and ko hold. anchor = bottom centre of the feet, put it on the characters\' floor line; center = where an effect at the target lands; top = the top of the body, draw damage numbers and the status icon above it' + (phase2 ? '. A boss (poses lists "phase2") has after those rows the same poses in phase 2 ("<pose>_p2_right", phase: 2) and last the one-shot "phase2_right" (held): play phase2 once when it enters phase 2, then use the _p2 animations' : '') }),
      ...(envKits && { envKits: 'envKits[kit]: an opt-in environment atlas for the top-down 3/4 dungeon map, built like env (16 px grid, items with frames, anchor, footprint), plus side (up = the north wall whose face shows, down, left, right; corners up_left ...) and state (doors: open, closed, sealed; sealed loops its glow). Tiles have no outline and join edge to edge. Put an item with its top-left at (col * 16, (row + 1) * 16 - h): col = its leftmost tile, row = its bottom tile; anchor = bottom centre (y-sort); footprint = the w x h tiles that block walking, bottom row on row, from col; null = walkable' }),
      ...(mapFoes && { mapFoes: 'mapFoes[id]: map walk sprite of the battle foe manifest.foes[id] would describe (same creature, same frame size): sheet, frameW/frameH, anchor (feet), directions down, up, left, right, animations "idle_<dir>" and "walk_<dir>" (loop; walk = one hop per cycle, move it while it plays). The frames carry the battle sprite\'s soft ground shadow' }),
      ...(ch1 && { mapWalk: 'mapFoes (1.19): blobs (lendir-lumut, jamur-racun) hop once per walk cycle; a quadruped (babi-hutan) trots one stride per cycle, its "left"/"right" the battle side view (mirrored for left, light still top left), "down" a front view and "up" a back view. One walk cycle is 460 ms' + (raja ? '. The boss babi-hutan-raja (1.23) trots the same way at 64x40, its gold crown drawn in every view' : '') }),
      ...(advanced && { baseClass: 'characters[id].baseClass: set when class is an advanced class (same poses as its base class warrior, wizard or archer, plus one head piece; weapon and its events as for any character: the class weapon unless the character sets weapon); a reader that only knows the base classes treats the character as its baseClass' }),
      ...(godot && { godot: 'godot: how the Godot importer reads this folder: root = res:// path of the folder, fps = SpriteFrames speed (a frame lasts duration / (1000 / fps) of a frame), textureFilter. env.cave: the cave kit by the game\'s names; tiles[name] = { item (kit id), x, y, w, h (frame 0 in sheet), anchor, footprint (tiles, as in envKits; null = walkable), animation (when it animates) }; objects[name] = { frameW, frameH, anchor (feet), states[state] = { animation, footprint } }; animations["<object>_<state>"] = { object, state, loop, hold, frames } on env.cave.sheet (a door tile has its animation\'s name). status.icons: 7x7 HUD icons. mapFoes[id].footprint: collision box { x, y, w, h } px from the frame top-left, on the feet. fxSheets[id].at: ground (on the target\'s feet), contact (on the contact point) or group (once on the middle of the targets\' feet)' }),
      ...(floors && { floors: 'godot.floors (--floors): env.cave.tiles stairs_down (still) and stairs_down_glow (looping glow, animation of the same name) and env.cave.objects.stairs_down (states still, glow): 32x32, the boss room once its boss is beaten; walkable (footprint null), the game moves the party down a floor when it steps on it. foes[id].sizes[WxH].footprint: collision box { x, y, w, h } px from the frame top-left where the foe stands on the map (idle frame 0 width, a third of its height, bottom on the anchor row)' }),
      ...(body && { body: 'mapFoes[id].body (--body): the box whose touch starts a fight (the foe moves first), { x, y, w, h } px from the frame top-left like footprint, same anchor: the bounding box of the opaque pixels (alpha 255, the soft ground shadow does not count) of all its idle frames, the four directions together, not shrunk. footprint stays the box that is hit, stops at walls and keeps foes apart' }),
      ...(ui && { uiSheets: 'fxSheets[id] with skill null and no events (level-up): a UI effect, not a hit; level-up plays once with its anchor on the hero\'s foot anchor, drawn over the hero (light rising, small stars above the head, no text: the game writes "Level Up!" itself)' }),
      ...(icons && { icons: 'icons[group]: 16x16 HUD icons in one row of sheet; icons[id] = { x, y, w, h } in it. skill.lindungi: the shield over the ally a Paladin guards (Lindungi) for the round, drawn above that ally\'s head' + (wave2 ? '. weapon, armor, accessory: ELYVANE\'s equipment by item id (data/equipment.json); node: its skill tree by node id (data/skill_tree.json), plus fireball and arrow (start skills) and plus (a plus sign standing alone, larger than the one on an upgrade and without its plate); an upgrade node is its skill\'s icon with a small plus on a dark plate in the bottom right corner' : '') + (hud ? '. hud (1.25): koin (a Koin) and ramuan (one potion)' : '') }),
      ...(village && { village: 'village: ELYVANE\'s hub: sheet = one opaque w x h backdrop, drawn at (0, 0) 1:1 on a 480x270 screen; spots[npc id] = where that villager\'s foot anchor goes on it. npcs[id]: a villager, the shape of characters[id].sizes with the idle pose only (row = direction, animations "idle_<dir>", loop)' }),
      ...(portraits && { portraits: 'portraits (--portraits, 1.23): dialogue portraits in one sheet, faces[id] = { name, x, y, w, h } (48x48: the figure on a plate in its class colour, warrior red, wizard blue, archer green, others grey, corners cut); id = a character\'s id in manifest.characters' + (npcs ? ' or a villager\'s in manifest.villagers' : '') + '. The head and shoulders of its 32x48 idle_down frame, doubled with Scale2x (no new colours), so it matches the sprite on the map; draw it 1:1 beside the dialogue box (nearest), the face looking at the viewer' }),
      ...(battleBgHutan && { battleBgs: 'battleBgs: more battle backdrops by id, each with the shape and use of battleBg (one opaque w x h picture at (0, 0) 1:1 behind the units; everything below y = floorY is flat floor). ELYVANE chapter 1: hutan-tepi, the forest\'s edge by day; hutan-gelap, the deep forest, the same picture darker with glowing moss' }),
      ...(battleUi && { battleUi: 'battleUi: battle HUD pieces in one sheet, sprites[id] = { x, y, w, h }. crit_plate goes behind a critical hit\'s number, whose centre is the centre of crit_plate.text (px from the plate\'s top-left); exp is the 16x16 EXP icon' }),
      ...(fxBasic && { fxBasic: 'fxBasic (--fx-basic, 1.25): the art of the skills fireball, icespike, thunder and poisonrain themselves (not of skills that borrow their preset). skills[id][piece] = { at, count, lead, loopFrom, back, front }; back (drawn behind the units) and front (over them) = { sheet, sheetW, sheetH, frameW, frameH, anchor, frames } hold the same count frames at fps, played together; a missing layer is empty. at: hand (where the caster gathers the element: the Mage\'s staff tip, 11 px in front of the foot anchor and 34 above it), projectile (the ball\'s centre), target (the target\'s foot anchor). cast: from the start of the wind-up to the release. fly: while the ball travels, once through, then again from frame loopFrom. ground: frame lead is the first hit, so start it lead / fps seconds before the preset\'s first hit (the frames before it are the warning), and play on to the end. ground_party: ground made narrow for a target in the party, whose members stand close. Events on the front frames (impact, tick for poisonrain) are the damage. Drawn facing right; mirror both layers for left' }),
      ...(battlePoses && { battlePoses: 'battlePoses (--battle-poses, 1.26): more frames for the battle stage only, on their own sheets; the idle, walk and other poses of characters and foes (map, village) are not changed. characters[id] and foes[id] = { sheet, sheetW, sheetH, frameW, frameH, anchor, animations "<pose>_<dir>", phases }, the same frame size, anchor and events as the unit\'s other sheet. Characters: left and right, poses idle, attack, cast, hurt, and for those who strike in melee run (to the target, 260 ms) and home (back, 300 ms: home_<dir> runs towards dir, the side opposite to the fight, and its last frame faces the enemy again; do not mirror it); stab (thief) is a knife thrust for a skill that hits in melee, in place of attack. Foes: drawn as in foes (facing right, animations "<pose>_right"; home_left runs back and turns round on its last frame), without the poses hurt and ko, and cast only where listed: take those from foes[id]. phases[pose] replaces the phases of a skill preset with that pose for this unit (its 7 frames in order), so hits, releases and turn length stay the preset\'s; skillPhases[skill id][pose] wins over it. skills.magicbolt is the basic attack of the wizard family: when the attack releases, play the effect flash once at the staff (the release event) and send magicbolt; spark at the contact point; all three are in the vfx sheet 7fd8ff' + (moss ? '. moss: as in foes' : '') }),
      ...(fxAdvanced && { fxAdvanced: 'fxAdvanced (--fx-advanced, 1.27): the art of ELYVANE\'s badai_es, rantai_petir, meteor and hujan_panah_api for the foes of chapter 1. index = a JSON file { fps, pieces, rows }; its sheets are lossless WebP. rows["id,id,id"] = one row of foes in the fight\'s order (back, middle, front; a boss that calls has calls more ids after it): formations[key] = the area skills\' piece for the foes still standing, key = one character per foe, 1 standing, 0 not (a fallen foe leaves the others where they are); bolts[i] = the bolt on foe i; leaps["i-j"] = the leap from foe i to foe j. Pieces: "badai_es-<formation>", "meteor-<formation>", "hujan_panah_api-<formation>", "rantai_petir-<bolt or leap>", "hujan_panah_api-loose" (at the bow). pieces[name] = { skill, at, lead, count, back, front }: frame lead is the first hit; back is drawn behind the units, front over them, a missing layer is empty; a layer\'s frame = { x, y, w, h } in its sheet and { ox, oy }, its top left pixel from the anchor. at: middle (the feet of the middle place of the row, whoever stands there), target (the struck foe\'s feet; a leap: the first one\'s), hand (the bow). Drawn facing right; mirrored, the left edge is at -(ox + w - 1). A row that is not in rows plays the skill\'s old sheet in fxSheets' }),
      ...(moss && { moss: 'moss (--moss, 1.23): the glowing moss on the back of ' + MOSS_FOES.join(', ') + ' (ELYVANE chapter 1) as its own layer. foes[id].sizes[size].moss and mapFoes[id].moss = { sheet }: the same size and frame rects as that entry\'s sheet, holding only the moss (and the body pixels it covers), transparent elsewhere; draw frame i of it over frame i of the body with the same position and anchor. Hide it when the moss falls off (the boss beaten); the body sheet alone is the foe without moss. Its glow points are jade (#8ff0cc); a light of the Gua Lumut jade (#5fd0b8) over the back suits the night' }),
      ...(npcs && { villagers: 'villagers[id] (--npcs, 1.22): ELYVANE chapter 1 villagers, { name, role, accent, sizes }; sizes as a character\'s, with the poses idle and walk only: rows idle_<dir> then walk_<dir> (directions down, up, left, right), animations "idle_<dir>" and "walk_<dir>" (loop). Tole is a child: his large frames hold the small body on the same foot anchor, so he stands two thirds as tall (in the small size everyone has the small body). animals[id]: { name, sheet, sheetW, sheetH, frameW, frameH, anchor, animations } with the same eight animations; si-belang is Tole\'s goat, 24x24. Separate from village and npcs (--village)' }),
      ...(ambient && { ambient: 'ambient (--ambient, 1.21): ambient.png holds things that move about on their own; the game places, moves and spawns them. sprites[name] = { item, w, h, anchor, loop, frames [{ x, y, w, h, duration }] }: smoke_puff_s, smoke_puff and smoke_puff_l (5, 8 and 14 px, one frame each; rise a puff from a smoke point, swap it for the next size as it grows, fade it), butterfly_pink|gold|blue (wings open and folded, 110 ms) and bird (wings up and down, 160 ms), to move along a path. critters[name] = { sheet, frameW, frameH, anchor, animations { idle_left, idle_right, walk_left, walk_right: { item, loop, frames } } }: chicken and cat; the game walks them a few px per walk frame and lets them idle. None of them blocks or carries a light. env.hutan also gains props for density and the forest trees tree_pakis (tree fern, for the forest screens instead of tree_kelapa) and the mossy tree_pakis_mossy, tree_rindang_mossy, tree_cemara_mossy (near the moss\'s source), all with an outline and a soft ground shadow (footprint as given, null = walkable); grass_tuft sways in 3 frames (animations.grass_tuft)' }),
      ...(lights && { lights: 'env.hutan (--lights, 1.20): tiles[name] and objects[obj].states[state] may carry lights [{ x, y, rx, ry, a, c }] (px from the frame top-left; an elliptic pool of colour c, strength a 0..1, that the game adds after dark; rx/ry may reach past the frame), panes [{ x, y, w, h }] (glass that stays lit: do not darken it), smoke { x, y } (where smoke rises) and flicker: 1 (fire: vary the light). Absent = none. The pixels are the day look; the frames carry their own soft ground shadow, so add none' }),
      ...(hutan && { hutan: 'env.hutan (--hutan): ELYVANE chapter 1 Hutan Tepi, shaped like env.cave (tiles, objects, animations on its own sheet; same placement, anchor and footprint rules). Terrain by position, picked from the neighbour cells: <t>_center (all four sides the same terrain), <t>_n|s|w|e (that side is not), <t>_corner_outer_<nw|ne|sw|se> (both those sides are not), <t>_corner_inner_<d> (all four sides are, only diagonal d is not), for t = path (dirt on grass, walkable), water (river, blocks, 4 frames looping: animations[name] = { tile, loop, frames }) and cliff (the raised ground\'s rim, blocks; its south side is a rock face, so cliff_s, cliff_corner_outer_sw|se and cliff_corner_inner_sw|se are 16x32 with footprint 1x2; the inside of the raised ground is grass). cliff_stairs (16x32, walkable) replaces one cliff_s. Props have an outline and a transparent background; footprint = the tiles that block (houses: their bottom two rows), null = walkable. objects: thorn_bush { closed (blocks), cut (walkable) }, bridge_mid { intact (walkable), broken (blocks) }; bridge_end_w and bridge_end_e are plain tiles; the bridge goes over water tiles' }),
      ...(battleBg && { battleBg: 'battleBg: the battle stage\'s backdrop: sheet = one opaque w x h picture, drawn at (0, 0) 1:1 on a 480x270 screen behind the units. The wall ends at y = floorY; everything below it is flat floor, so foot anchors go anywhere under that line' }),
      ...(skills && { sfx: 'sfx.sounds[name]: a WAV file; "<skill>_cast" plays as the wind-up starts, "<skill>_travel" as the projectile leaves, "<skill>_impact" on every hit, "status_<id>" when the status lands, ticks or costs a turn' })
    },
    teams: {},
    characters: {},
    env: null
  };
  presets.forEach((p0) => {
    const p = p0.class && !p0.gear ? SE.Rpg.applyClass(p0, p0.class) : p0;  // "class" in a --chars file: weapon and gear
    if (!manifest.teams[p.team]) manifest.teams[p.team] = { name: p.teamName, accent: p.accent };
    const ch = { name: p.name, team: p.team, teamName: p.teamName, accent: p.accent, ...(p.class && { class: p.class }), ...(p.class && SE.Rpg.classes[p.class].base && { baseClass: SE.Rpg.classes[p.class].base }), ...(p.weapon && { weapon: p.weapon }), sizes: {} };
    for (const [k, label] of Object.entries(SIZES)) {
      const sh = SE.Atlas.buildCharacterSheet(p, k, opt);
      const rel = `chars-${label}/${p.id}.png`;
      files[rel] = sh.image;
      ch.sizes[label] = { sheet: rel, sheetW: sh.image.w, sheetH: sh.image.h, frameW: sh.frameW, frameH: sh.frameH, anchor: sh.anchor, animations: sh.animations };
    }
    manifest.characters[p.id] = ch;
  });
  const env = buildEnv();
  files['env.png'] = env.img;
  manifest.env = { sheet: 'env.png', sheetW: env.img.w, sheetH: env.img.h, tile: SE.Env.TILE, items: env.items };
  // --godot: every skill's element (presets and foes) gets its effect sheet, a hex one as <hex>=#<hex> (what SpriteLab.vfx_name finds)
  if (godot && skills) for (const S of Object.values(skills)) {
    const name = S.element.startsWith('#') ? S.element.slice(1).toLowerCase() : S.element;
    if (!vfx.some((v) => v.name === name)) vfx = vfx.concat([{ name, element: S.element }]);
  }
  const bolt = battlePoses && SE.Skills.BATTLE[0].element, boltName = bolt && bolt.slice(1);
  if (bolt && !vfx.some((v) => v.name === boltName)) vfx = vfx.concat([{ name: boltName, element: bolt }]);
  if (vfx.length) manifest.vfx = {};
  for (const v of vfx) {
    const E = SE.Vfx.element(v.element), entry = manifest.vfx[v.name] = { base: E.base, core: E.core, sizes: {} };
    for (const [k, label] of Object.entries(SIZES)) {
      const sh = SE.Vfx.buildSheet(v.element, k, v.name === boltName ? { ...opt, extra: true } : opt), rel = `vfx-${label}/${v.name}.png`;
      files[rel] = sh.image;
      entry.sizes[label] = { sheet: rel, sheetW: sh.image.w, sheetH: sh.image.h, animations: sh.animations };
    }
  }
  if (godot) {
    const c = buildGodotCave(floors);
    files['env-cave-godot.png'] = c.img;
    manifest.env.cave = c.block;
  }
  if (hutan) {
    const h = buildGodotHutan(lights, ambient);
    files['env-hutan-godot.png'] = h.img;
    manifest.env.hutan = h.block;
  }
  if (npcs) {
    manifest.villagers = {};
    for (const v of SE.EnvHutan.VILLAGERS) {
      const e = manifest.villagers[v.preset.id] = { name: v.preset.name, role: v.role, accent: v.preset.accent, sizes: {} };
      for (const [k, label] of Object.entries(SIZES)) {
        const sh = buildVillagerSheet(v, k), sheet = `villagers-${label}/${v.preset.id}.png`;
        files[sheet] = sh.image;
        e.sizes[label] = { sheet, sheetW: sh.image.w, sheetH: sh.image.h, frameW: sh.frameW, frameH: sh.frameH, anchor: sh.anchor, animations: sh.animations };
      }
    }
    const g = buildBelang();
    files['animals/si-belang.png'] = g.image;
    manifest.animals = { 'si-belang': { name: 'Si Belang', sheet: 'animals/si-belang.png', sheetW: g.image.w, sheetH: g.image.h, frameW: g.frameW, frameH: g.frameH, anchor: g.anchor, animations: g.animations } };
  }
  if (portraits) {
    let list = [...presets.map((p) => ({ id: p.id, name: p.name, preset: p })),
      ...(npcs ? SE.EnvHutan.VILLAGERS.map((v) => ({ id: v.preset.id, name: v.preset.name, preset: v.cls ? SE.Rpg.applyClass(v.preset, v.cls) : v.preset })) : [])];
    if (Array.isArray(portraits)) {
      for (const id of portraits) if (!list.some((e) => e.id === id)) throw new Error(`--portraits: no character${npcs ? ' or villager' : ''} "${id}"`);
      list = list.filter((e) => portraits.includes(e.id));
      if (!list.length) throw new Error('--portraits: an empty list');
    }
    const pt = buildPortraits(list);
    files['portraits.png'] = pt.img;
    manifest.portraits = pt.block;
  }
  if (ambient) {
    const a = buildAmbient();
    files['ambient.png'] = a.img;
    manifest.ambient = a.block;
  }
  manifest.status = { effects: {}, sizes: {} };
  for (const id of SE.Status.list) {
    const S = SE.Status.STATUS[id];
    manifest.status.effects[id] = { name: S.name, ...(S.tick && { tick: S.tick }), ...(S.skip && { skip: true }), ...(S.atk && { atk: S.atk }) };
  }
  for (const [k, label] of Object.entries(SIZES)) {
    const sh = SE.Status.buildSheet(k), rel = `status-${label}.png`;
    files[rel] = sh.image;
    manifest.status.sizes[label] = { sheet: rel, sheetW: sh.image.w, sheetH: sh.image.h, frameW: sh.frameW, frameH: sh.frameH, anchor: sh.anchor, animations: sh.animations };
  }
  if (godot) { const ic = buildStatusIcons(); files['status-icons.png'] = ic.img; manifest.status.icons = ic.block; }
  if (fxSheets) {
    manifest.fxSheets = {};
    for (const id of fxSheets) {
      const s = readSheet(id), rel = `fx-sheets/${s.json.meta.image}`;
      raw[rel] = s.png;
      raw[`fx-sheets/${id}.json`] = Buffer.from(sheetJson(s));
      manifest.fxSheets[id] = manifestEntry(s, rel, godot);
    }
    if (fxSheets.some((id) => SE.VfxSheet.SHEETS[id].lib === 'pixelfx')) raw['fx-sheets/NOTICE.md'] = fs.readFileSync(new URL('./fx-sheets/NOTICE.md', import.meta.url));
  }
  if (foes) {
    manifest.foes = {};
    for (const f of foes) {
      const sh = SE.Foes.buildSheet(f, opt), rel = `foes-${f.size}/${f.id}.png`, mossy = moss && MOSS_FOES.includes(f.id);
      files[rel] = sh.image;
      if (mossy) files[rel.replace('.png', '-moss.png')] = layerDiff(sh.image, SE.Foes.buildSheet(withMoss(f), opt).image);
      manifest.foes[f.id] = { name: f.name, family: f.family, element: f.element, ...(f.stats && { stats: f.stats }), skills: f.skills, poses: SE.Foes.ORDER.filter((p) => f.poses.includes(p)), directions: ['right'],
        sizes: { [f.size]: { sheet: rel, sheetW: sh.image.w, sheetH: sh.image.h, frameW: sh.frameW, frameH: sh.frameH, anchor: sh.anchor, center: sh.center, top: sh.top, ...(floors && { footprint: foeFootprint(f, sh.anchor) }), ...(mossy && { moss: { sheet: rel.replace('.png', '-moss.png') } }), animations: sh.animations } } };
    }
  }
  if (battlePoses) {
    const X = manifest.battlePoses = { characters: {}, foes: {}, skillPhases: {} };
    for (const p of presets.filter(hasBattle)) {
      const B = SE.Poses.BATTLE[p.class], sheet = `chars-battle-${SIZES.L}/${p.id}.png`;
      const sh = buildBattleSheet(B, () => ['left', 'right'], (pose, dir, frame) => ({ ...SE.renderCharacter(p, { size: 'L', battle: true, pose, dir, frame }), anchor: { x: SE.METRICS.L.cx, y: SE.METRICS.L.footY + 1 } }), opt);
      files[sheet] = sh.image;
      X.characters[p.id] = { class: p.class, sheet, ...sh.entry, phases: battlePhases(B) };
    }
    for (const f of battleFoes) {
      const B = SE.Foes.BATTLE[f.id], sheet = `foes-battle-${f.size}/${f.id}.png`, mossy = moss && MOSS_FOES.includes(f.id);
      const build = (F) => buildBattleSheet(B, (pose) => [B[pose].dir || 'right'], (pose, dir, frame) => SE.Foes.render(F, { battle: true, pose, frame }), opt), sh = build(f);
      files[sheet] = sh.image;
      if (mossy) files[sheet.replace('.png', '-moss.png')] = layerDiff(sh.image, build(withMoss(f)).image);
      X.foes[f.id] = { size: f.size, sheet, ...sh.entry, ...(mossy && { moss: { sheet: sheet.replace('.png', '-moss.png') } }), phases: battlePhases(B) };
    }
    // flashcut holds its hit frame through the four cuts
    const [from, to] = SE.Skills.timeline(SE.Skills.byId('flashcut')).phases.impact;
    X.skillPhases.flashcut = { attack: { ...battlePhases(SE.Poses.BATTLE.warrior).attack, impact: { frames: [to - from - 90, 90] } } };
  }
  for (const kit of envKits || []) {
    const e = buildEnv(kit), rel = `env-${kit}.png`;
    files[rel] = e.img;
    (manifest.envKits || (manifest.envKits = {}))[kit] = { name: envKit(kit).name, sheet: rel, sheetW: e.img.w, sheetH: e.img.h, tile: SE.Env.TILE, items: e.items };
  }
  if (mapFoes) {
    manifest.mapFoes = {};
    for (const F of mapFoes) {
      const sh = SE.MapFoes.buildSheet(F), rel = `map-foes/${F.id}.png`, mossy = moss && MOSS_FOES.includes(F.id);
      files[rel] = sh.image;
      if (mossy) files[rel.replace('.png', '-moss.png')] = layerDiff(sh.image, SE.MapFoes.buildSheet(withMoss(F)).image);
      manifest.mapFoes[F.id] = { name: F.name, size: F.size, directions: SE.MapFoes.DIRS, sheet: rel, sheetW: sh.image.w, sheetH: sh.image.h, frameW: sh.frameW, frameH: sh.frameH, anchor: sh.anchor, ...(godot && { footprint: mapFootprint(sh) }), ...(body && { body: mapBody(sh) }), ...(mossy && { moss: { sheet: rel.replace('.png', '-moss.png') } }), animations: sh.animations };
    }
  }
  for (const group of icons || []) {
    const ic = buildIcons(group);
    files[ic.block.sheet] = ic.img;
    (manifest.icons || (manifest.icons = {}))[group] = ic.block;
  }
  if (battleBg) {
    const B = SE.BattleBg, r = B.render(), rel = `battle-${B.id}.png`, img = files[rel] = new SE.Atlas.Image(r.w, r.h);
    img.blit(r.data, r.w, r.h, 0, 0, 1);
    manifest.battleBg = { id: B.id, name: B.name, sheet: rel, w: r.w, h: r.h, floorY: B.floorY };
  }
  if (battleBgHutan) {
    const B = SE.BattleBgHutan;
    manifest.battleBgs = {};
    for (const id of B.list) {
      const r = B.render(id), rel = `battle-${id}.png`, img = files[rel] = new SE.Atlas.Image(r.w, r.h);
      img.blit(r.data, r.w, r.h, 0, 0, 1);
      manifest.battleBgs[id] = { id, name: B.names[id], sheet: rel, w: r.w, h: r.h, floorY: B.floorY };
    }
  }
  if (battleUi) {
    const U = SE.BattleUi, rs = U.list.map((id) => [id, U.render(id)]), sheetW = rs.reduce((n, [, r]) => n + r.w, 0), sheetH = Math.max(...rs.map(([, r]) => r.h));
    const img = files['battle-ui.png'] = new SE.Atlas.Image(sheetW, sheetH), sprites = {};
    let x = 0;
    for (const [id, r] of rs) { img.blit(r.data, r.w, r.h, x, 0, 1); sprites[id] = { x, y: 0, w: r.w, h: r.h, ...(U.items[id].text && { text: U.items[id].text }) }; x += r.w; }
    manifest.battleUi = { sheet: 'battle-ui.png', sheetW, sheetH, sprites };
  }
  if (fxBasic) {
    const B = buildFxBasic();
    Object.assign(files, B.files);
    manifest.fxBasic = B.block;
  }
  if (fxAdvanced) {
    const A = buildFxAdvanced(fxAdvanced === true ? undefined : fxAdvanced);
    Object.assign(raw, A.files);
    manifest.fxAdvanced = A.block;
  }
  if (village) {
    const V = SE.Village, r = V.render(), rel = `village-${V.id}.png`, img = files[rel] = new SE.Atlas.Image(r.w, r.h);
    img.blit(r.data, r.w, r.h, 0, 0, 1);
    manifest.village = { id: V.id, name: V.name, sheet: rel, w: r.w, h: r.h, spots: V.spots };
    manifest.npcs = {};
    for (const p of V.NPCS) {
      const e = manifest.npcs[p.id] = { name: p.name, accent: p.accent, sizes: {} };
      for (const [k, label] of Object.entries(SIZES)) {
        const sh = buildNpcSheet(p, k), sheet = `npcs-${label}/${p.id}.png`;
        files[sheet] = sh.image;
        e.sizes[label] = { sheet, sheetW: sh.image.w, sheetH: sh.image.h, frameW: sh.frameW, frameH: sh.frameH, anchor: sh.anchor, animations: sh.animations };
      }
    }
  }
  if (godot) manifest.godot = { root: 'res://assets/sprite_lab/', fps: 10, textureFilter: 'nearest', ...(floors && { floors: true }) };
  const sounds = {};
  if (skills) {
    manifest.skills = skills;
    // procedural SFX: the preset's sfx (else its element's kit) and each status's sound, as 16-bit mono WAV
    manifest.sfx = { rate: SE.Sfx.RATE, bits: 16, channels: 1, sounds: {} };
    const add = (name, s) => { const rel = `sfx/${name}.wav`; sounds[rel] = SE.Sfx.wav(SE.Sfx.synth(s)); manifest.sfx.sounds[name] = { file: rel, ms: SE.Sfx.duration(s) }; };
    for (const [id, S] of Object.entries(skills)) for (const [ev, s] of Object.entries(SE.Sfx.forSkill(S))) add(`${id}_${ev}`, s);
    for (const id of SE.Status.list) add(`status_${id}`, SE.Status.STATUS[id].sfx);
  }
  return { manifest, files, sounds: { ...sounds, ...raw } };
}

function main(argv) {
  let out = path.resolve('export'), chars = null, vfxArg = DEFAULT_VFX.join(','), hitbox = false, cls = null, skillsArg = null, fxArg = null, foesArg = null, envArg = null, mapArg = null, godot = false, floors = false, body = false, iconsArg = null, village = false, battleBg = false, hutan = false, lights = false, ambient = false, npcs = false, portraits = false, moss = false, battleBgHutan = false, battleUi = false, fxBasic = false, battlePoses = false, fxAdvanced = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { console.log(USAGE); return 0; }
    if (a === '--hitbox') { hitbox = true; continue; }
    if (a === '--godot') { godot = true; continue; }
    if (a === '--floors') { floors = true; continue; }
    if (a === '--body') { body = true; continue; }
    if (a === '--village') { village = true; continue; }
    if (a === '--battle-bg') { battleBg = true; continue; }
    if (a === '--hutan') { hutan = true; continue; }
    if (a === '--lights') { lights = true; continue; }
    if (a === '--ambient') { ambient = true; continue; }
    if (a === '--npcs') { npcs = true; continue; }
    if (a === '--portraits') { portraits = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i].split(',').filter(Boolean) : true; continue; }
    if (a === '--moss') { moss = true; continue; }
    if (a === '--battle-bg-hutan') { battleBgHutan = true; continue; }
    if (a === '--battle-ui') { battleUi = true; continue; }
    if (a === '--fx-basic') { fxBasic = true; continue; }
    if (a === '--battle-poses') { battlePoses = true; continue; }
    if (a === '--fx-advanced') { fxAdvanced = true; continue; }
    if ((a === '--out' || a === '--chars' || a === '--vfx' || a === '--class' || a === '--skills' || a === '--fx-sheets' || a === '--foes' || a === '--env' || a === '--map-foes' || a === '--icons') && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      if (a === '--icons') iconsArg = argv[++i]; else if (a === '--env') envArg = argv[++i]; else if (a === '--map-foes') mapArg = argv[++i];
      else if (a === '--out') out = path.resolve(argv[++i]); else if (a === '--vfx') vfxArg = argv[++i]; else if (a === '--class') cls = argv[++i];
      else if (a === '--skills') skillsArg = argv[++i]; else if (a === '--fx-sheets') fxArg = argv[++i]; else if (a === '--foes') foesArg = argv[++i]; else chars = path.resolve(argv[++i]);
    } else { console.error(`Unknown or incomplete argument: ${a}\n${USAGE}`); return 2; }
  }
  let presets, vfx, skills = null, fxSheets = null, foes = null, envKits = null, mapFoes = null, icons = null;
  try { presets = withClass(chars ? loadChars(chars) : SE.PRESETS, cls); vfx = parseVfx(vfxArg); if (skillsArg) skills = loadSkills(skillsArg === 'builtin' ? 'builtin' : path.resolve(skillsArg)); if (fxArg) fxSheets = parseFxSheets(fxArg); if (foesArg) foes = loadFoes(foesArg === 'builtin' || foeIds(foesArg) ? foesArg : path.resolve(foesArg)); if (envArg) envKits = parseEnvKits(envArg); if (mapArg) mapFoes = parseMapFoes(mapArg); if (iconsArg) icons = parseIcons(iconsArg); }
  catch (e) { console.error(`Error: ${e.message}`); return 1; }
  let built;
  try { built = buildAll(presets, vfx, { hitbox }, skills, fxSheets, foes, envKits, mapFoes, godot, floors, body, icons, village, battleBg, hutan, lights, ambient, npcs, portraits, moss, battleBgHutan, battleUi, fxBasic, battlePoses, fxAdvanced); } catch (e) { console.error(`Error: ${e.message}`); return 1; }  // --skills over a foe skill
  const { manifest, files, sounds } = built;
  let n = 0, bytes = 0;
  for (const [rel, img] of Object.entries(files)) {
    const p = path.join(out, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const b = png(img); fs.writeFileSync(p, b); n++; bytes += b.length;
  }
  let w = 0;
  for (const [rel, b] of Object.entries(sounds)) { const p = path.join(out, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); if (rel.endsWith('.wav')) w++; bytes += b.length; }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
  console.log(`exported ${presets.length} characters, ${Object.keys(manifest.vfx || {}).length} VFX, ${SE.Status.list.length} statuses${foes ? `, ${foes.length} foes` : ''}${envKits ? `, env kits ${envKits.join(', ')}` : ''}${mapFoes ? `, ${mapFoes.length} map foes` : ''}${godot ? `, Godot data${floors ? ' with the floors' : ''}${body ? ' and map foe bodies' : ''}` : ''}${icons ? `, icons ${icons.join(', ')}` : ''}${village ? `, village ${SE.Village.id} with ${SE.Village.NPCS.length} NPCs` : ''}${battleBg ? `, battle backdrop ${SE.BattleBg.id}` : ''}${npcs ? `, ${SE.EnvHutan.VILLAGERS.length} chapter 1 villagers and Si Belang` : ''}${portraits ? `, ${Object.keys(manifest.portraits.faces).length} portraits` : ''}${moss ? ', the moss layer' : ''}${hutan ? `, ${SE.Env.kits.hutan.name} kit${lights ? ` with its lights and objects${ambient ? ', the 1.21 props and the ambient sheet' : ''}` : ''}` : ''}${fxBasic ? ', the basic skill effects' : ''}${fxAdvanced ? `, the advanced skill effects (${manifest.fxAdvanced.sheets} WebP) for ${manifest.fxAdvanced.rows.length} rows of foes` : ''}${battlePoses ? `, battle frames of ${Object.keys(manifest.battlePoses.characters).length} characters and ${Object.keys(manifest.battlePoses.foes).length} foes` : ''}${manifest.skills ? `, ${Object.keys(manifest.skills).length} skills` : ''}${fxSheets ? `, ${fxSheets.length} sheet effects${fxSheets.some((id) => SE.VfxSheet.SHEETS[id].lib === 'pixelfx') ? ' (pixelfx ones, MIT: see fx-sheets/NOTICE.md)' : ''}` : ''}: ${n + (fxSheets ? fxSheets.length : 0)} PNG${w ? ` + ${w} WAV` : ''} (${(bytes / 1024).toFixed(0)} KB) + manifest.json -> ${path.relative(process.cwd(), out) || out}`);
  return 0;
}

// realpath on both sides: an installed skill is often reached through a symlink or junction
const isMain = process.argv[1] && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) process.exitCode = main(process.argv.slice(2));
