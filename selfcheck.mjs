// Pixel Sprite Lab: selfcheck.mjs (npm test)
// Renders EVERY preset x pose x direction x frame x 2 sizes in Node (no DOM) and checks:
//  frame size, frame not empty, no pixels outside the frame or touching its edge, feet on the anchor,
//  animations actually move, the environment kit, and the manifest (in memory + export/ on disk if present).
// The example --chars files get the same frame checks, plus style checks (flannel check pattern, sling and watch sides).
// Also: the cast pose's release event, every VFX frame (element x size x effect x direction), manifest 1.1 fields
// (hitbox, events, vfx) and that unchanged version-1.0 and 1.1 manifests (fixtures/) still validate.
// RPG kit (1.2): the attack/hurt/jump/ko poses and their events, slash and arrow effects, weapons and the three classes
// on several characters including the mascot (frame checks, gear drawn, face and base preset untouched), --class,
// and that every local script/stylesheet in the HTML pages carries the ?v= hash of its current content.
// Element skills (1.3): icespike, thunder, poisonrain and heal (frame counts and sizes, impact/tick events on the right
// frames, inside the frame and inside a damage hitbox, ground anchors), the skill registry (SE.Rpg.skills), the light
// element, and that an unchanged 1.2 manifest (fixtures/) still validates with its rects in place.
// Stage 4 (1.4): status overlays (burn, freeze, poison, stun, buff: frame count and size, inside the frame, palette, on the
// body of the mascot and another character in every direction and size), skill presets (schema, the built-in presets valid,
// equal to examples/skills.json and consistent with the pose/effect/skill registries, rejected mistakes, phase timing),
// the turn-based battle rules (same seed = same fight, statuses tick/skip, a winner), procedural SFX (valid, deterministic,
// not silent, no clipping or NaN, valid 16-bit WAV, presets without sfx still valid) and that a 1.3 manifest still validates.
// Stage 5 (1.5): sheet effects rendered from pixelfx (fx-sheets/) pass the VFX sheet rules (fx-sheets.mjs: size and frames as
// their JSON says, 15 fps one-shot ending empty, impact/tick events, no pixel outside a frame cell or on its edge, no marker colour,
// coloured pixels near the element's hue, PNG sha1 as rendered, licence and notice present); each rule is shown to fail on a
// mutated copy; --fx-sheets exports them (manifest.fxSheets) and a 1.4 manifest still validates. Sheet effects keep alpha and glow,
// so they are not held to the character palette rule below.
// Original sheet effects (1.6): drawn by fx-forge.mjs, they pass the same rules plus their own (layout in meta.sheet, never under
// pixelfx's name or in its notice, seed recorded, ramp = the element's, hits on the registry's frames, each shown to fail on a
// mutated copy), are drawn again byte for byte, and their opt-in presets (keris, wayang) are valid; the 1.5 and 1.6 samples validate.
// Round 5 (1.7): meteor rain, flash cut, arrow rain and black hole pass the same rules plus one more (a multi-strike original's events
// strike with its preset's multiHit, shown to fail on a mutated copy); the new preset fields (area, multiHit, moves, projectile.path)
// refuse their mistakes; an area skill hits every living foe and replays with its seed; the 1.6 sample still validates and 1.7 is exact.
// Round A1 (1.8): non-human foes (engine/foes.js: blob and quadruped, the four slice foes) pass the foe frame rules (inside the
// frame, palette only, same bytes twice, feet on the anchor, ko ends on a held, non-empty frame, attack "hit" / cast "release" on
// frame 2 inside the frame, hurt differs from idle, idle moves), each rule shown to fail on a mutated render; their sheets and
// presets (examples/foes.json), mistakes refused by field name, their skill presets valid; --foes adds manifest.foes; 1.7 still
// validates and 1.8 is exact.
// Round A2: the flyer (Kelelawar Gua) and golem (Golem Batu Candi) pass the same rules; the bat hovers (4+ clear rows in idle,
// attack, hurt) and falls to the floor on ko, the golem's cast lights its relief, each shown to fail on a mutated render; the
// battle line-ups (SE.Foes.ROSTERS) hold 1-3 known foes placed inside the enemy half of the stage, every one plays to a winner on
// 10 seeds, and the battle's default (no ?foes) code path keeps its numbers, effect point, melee gap and Heroes default.
// ELYVANE map P1a (1.10): the cave kit (engine/env-cave.js, opt-in) passes the kit rules (every pixel opaque and one ramp step of a
// cave material, nothing outside the item, anchor bottom centre, footprint inside the item, floor joints meet at every edge, sealed
// doors pulse and differ from closed ones, east mirrors west, lips face the room), each rule shown to fail on a mutated render; the
// Lendir map walk (engine/foes-map.js) passes its own (four directions, palette only, inside the frame, feet on the anchor, the hop
// lifts it, up has no face, eyes and lean to the side it goes) and the battle foe sheets stay pinned; the leaders' attack in four
// directions is in the 32x48 sheets, not empty, and each the right direction; --env and --map-foes write 1.10 only when asked and
// refuse prototype names; the 1.10 sample is exact and validateManifest reports every broken 1.10 field it is given (no crash).
// Advanced classes (1.13): selfcheck-advanced.mjs (Paladin, Berserker, Archmage, Priest, Hunter, Thief; see its header).
// Map foe bodies (1.14, --body): selfcheck-body.mjs (the touch box = the opaque idle pixels; see its header).
// Palette: every pixel of every frame (presets, examples, all classes on every preset, VFX, status overlays) and of the exported sheets
// comes from the engine palette, and no debug marker colour (magenta/cyan event dots, red marks) reaches a sheet.
// ELYVANE wave 1 (1.12): the stairs down pass the kit rules and go down (treads darker going north), the glow pulses gold; Golem
// Penjaga passes the foe rules and reads as a boss (clearly bigger than the golem, gold in every frame) while --foes builtin and the
// seven pinned sheets stay (its sheet and every stairs frame are pinned too; from a file it is the same 1.12 export as by id); level-up is a UI sheet (no hit, not in "all", drawn again byte for byte); --floors only adds (the 1.11
// sample plus its keys, the 1.11 atlas the top of the new one byte for byte); the 1.12 sample is exact, and each 1.12 rule (stairs
// names and items, walkable stairs, the glow loop, foe boxes on the feet and from the idle pixels, 1.12 only with its reasons) is
// shown to catch a sample broken its own way.
// Run: node selfcheck.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { buildAll, loadChars, loadSkills, loadFoes, foeIds, parseVfx, parseFxSheets, parseEnvKits, parseMapFoes, parseIcons, withClass, SIZES, DEFAULT_VFX, scale2x, PORTRAIT, PLATES, plateAt } from './skills/pixel-sprite-lab/export-sheet.mjs';
import os from 'node:os';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { readSheet, checkSheet, sha1, DIR as FX_DIR } from './skills/pixel-sprite-lab/fx-sheets.mjs';
import { forgeSheet } from './skills/pixel-sprite-lab/fx-forge.mjs';
import { checkAdvanced } from './selfcheck-advanced.mjs';
import { checkBody } from './selfcheck-body.mjs';
import { checkElyvane } from './selfcheck-elyvane.mjs';
import { checkWave2 } from './selfcheck-wave2.mjs';
import { checkBattleBg, checkBattleBgHutan, validateBattleBgs } from './selfcheck-battle-bg.mjs';
import { checkHutan, validateHutan } from './selfcheck-hutan.mjs';
import { checkMapWalk } from './selfcheck-mapwalk.mjs';
import { checkVillagers, validateVillagers } from './selfcheck-npcs.mjs';
import { checkP2, validateP2, winsAll } from './selfcheck-p2.mjs';
import { checkFxBasic, validateFxBasic } from './selfcheck-fx-dasar.mjs';
import './selfcheck-keys.mjs';  // no manifest key of 1.8 on has gone missing: throws on import when one has
import './selfcheck-webp.mjs';  // the WebP writer: throws on import when it is wrong
import { checkFxAdvanced, validateFxAdvanced } from './selfcheck-fx-lanjutan.mjs';  // also throws on import when the advanced skills' effects or their cut sheets are wrong
import { checkBattlePoses, validateBattlePoses } from './selfcheck-battle-poses.mjs';  // also throws on import when the battle frames are wrong

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SE = require('./skills/pixel-sprite-lab/engine/node-load.cjs');

const fails = [];
let capture = null;  // set to an array to collect failures quietly (manifest mutations below)
function fail(msg) { if (capture) { capture.push(msg); return; } if (fails.length < 40) console.log('  FAIL: ' + msg); fails.push(msg); }

let combos = 0, checks = 0, palettePx = 0, wave1 = { mutations: 0 };
const t0 = Date.now();

// Every pixel a render or sheet holds must come from the engine's palette: an opaque pixel is one ramp step of a material
// the render defined (r.palette), a semi-transparent one is the ground shadow. Debug colours (the magenta/cyan event dots
// and red frame marks of preview overlays) must never reach a sheet, even if some material happened to produce them.
const MARKERS = new Set([0xff00ff, 0x00ffff, 0xff0000]);
// the cave tiles and objects agreed with the game (round B, 1.11): names, and what nw/ne/sw/se and n/s/w/e mean in the kit
const GODOT_DIR = { n: 'up', s: 'down', w: 'left', e: 'right', nw: 'up_left', ne: 'up_right', sw: 'down_left', se: 'down_right' };
const GODOT_TILES = ['floor_a', 'floor_b', 'rock', ...['n', 's', 'w', 'e'].map((d) => `wall_straight_${d}`), ...['outer', 'inner'].flatMap((k) => ['nw', 'ne', 'sw', 'se'].map((d) => `wall_corner_${k}_${d}`)),
  ...['up', 'down', 'left', 'right'].flatMap((d) => ['open', 'closed', 'sealed'].map((st) => `door_${d}_${st}`))];
const GODOT_OBJECTS = ['door_up', 'door_down', 'door_left', 'door_right', 'chest', 'chest_relic', 'campfire'];
// 1.12 (--godot --floors): the stairs down a beaten boss room becomes, by the game's names, and the item each object state shows
const GODOT_STAIRS = ['stairs_down', 'stairs_down_glow'], STAIRS_ITEM = { still: 'cave_stairs_down', glow: 'cave_stairs_down_glow' };
const same0 = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const SHADOW = (SE.Canvas.SHADOW[0] << 16) | (SE.Canvas.SHADOW[1] << 8) | SE.Canvas.SHADOW[2];
function offPalette(tag, data, w, palette) {
  const legal = new Set(palette.map((c) => (c[0] << 16) | (c[1] << 8) | c[2]));
  let n = 0, first = '';
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]; if (!a) continue;
    palettePx++;
    const c = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    if ((a === 255 ? legal.has(c) : c === SHADOW) && !MARKERS.has(c)) continue;
    if (!n++) first = ` (first #${c.toString(16).padStart(6, '0')}${MARKERS.has(c) ? ', a debug marker colour' : ''} at ${(i / 4) % w},${Math.floor(i / 4 / w)})`;
  }
  checks++; if (n) fail(`${tag}: ${n} pixels outside the engine palette${first}`);
}
const EXAMPLES = ['characters.json', 'farhan.json', 'rpg.json'].flatMap((f) => loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples', f)));
for (const p of [...SE.PRESETS, ...EXAMPLES]) {
  for (const size of Object.keys(SIZES)) {
    const M = SE.METRICS[size];
    for (const pose of SE.Poses.list) {
      const PD = SE.Poses.POSES[pose];
      for (const dir of SE.Poses.DIRS) {
        const sigs = new Set();
        for (let f = 0; f < PD.frames.length; f++) {
          combos++;
          const tag = `${p.id}/${SIZES[size]}/${pose}_${dir}#${f}`;
          let r;
          try { r = SE.renderCharacter(p, { size, pose, dir, frame: f }); }
          catch (e) { fail(`${tag}: error ${e.message}`); continue; }
          checks++; if (r.w !== M.W || r.h !== M.H || r.data.length !== M.W * M.H * 4) fail(`${tag}: frame size ${r.w}x${r.h}`);
          offPalette(tag, r.data, r.w, r.palette);
          checks++; if (r.oob) fail(`${tag}: ${r.oob} pixels outside the frame`);
          let opaque = 0, edge = 0, feet = 0;
          for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
            const a = r.data[(y * r.w + x) * 4 + 3];
            if (a !== 255) continue;
            opaque++;
            if (x === 0 || y === 0 || x === r.w - 1 || y === r.h - 1) edge++;
            if (y >= M.footY - 1 && y <= M.footY + 1) feet++;
          }
          checks++; if (opaque < (size === 'L' ? 300 : 150)) fail(`${tag}: frame (nearly) empty (${opaque} px)`);
          checks++; if (edge) fail(`${tag}: ${edge} pixels touching the frame edge`);
          const legsHidden = ((pose === 'sit' || pose === 'type') && dir === 'up') || (PD.air || []).includes(f);  // jump: airborne frames
          checks++; if (!legsHidden && feet === 0) fail(`${tag}: feet not on anchor y=${M.footY + 1}`);
          sigs.add(Buffer.from(r.data.buffer, r.data.byteOffset, r.data.length).toString('base64'));
        }
        checks++; if (PD.frames.length > 1 && sigs.size < 2) fail(`${p.id}/${SIZES[size]}/${pose}_${dir}: all frames identical (not animated)`);
      }
    }
  }
}

// every style and accessory is drawn by at least one preset or example
const used = (k) => new Set([...SE.PRESETS, ...EXAMPLES].flatMap(k));
for (const [what, all, got] of [['hair', SE.Hair.list, used((p) => [p.hair.style])], ['top', Object.keys(SE.Outfit.tops), used((p) => [p.top.style])],
  ['bottom', Object.keys(SE.Outfit.bottoms), used((p) => [p.bottom.style])], ['shoes', Object.keys(SE.Outfit.shoes), used((p) => [p.shoes.style])], ['acc', SE.Acc.list, used((p) => p.acc || [])]])
  for (const k of all) { checks++; if (!got.has(k)) fail(`${what} "${k}" is not used by any preset or example, so it is never rendered`); }

// style checks on the Farhan examples (flannel, textured hair, sling, watch)
{
  const rampSet = (hex) => new Set(SE.color.ramp(hex).slice(1).map((c) => c.join(',')));
  const count = (r, set, x0 = 0, x1 = r.w) => { let n = 0; for (let y = 0; y < r.h; y++) for (let x = x0; x < x1; x++) { const i = (y * r.w + x) * 4; if (r.data[i + 3] === 255 && set.has(`${r.data[i]},${r.data[i + 1]},${r.data[i + 2]}`)) n++; } return n; };
  const need = (c, m) => { checks++; if (!c) fail(m); };
  for (const p of EXAMPLES.filter((e) => e.top.style === 'flannel' && !e.class)) for (const size of Object.keys(SIZES)) {
    const M = SE.METRICS[size], tag = `${p.id}/${SIZES[size]}`, R = (pose, dir, frame = 0) => SE.renderCharacter(p, { size, pose, dir, frame });
    const red = rampSet(p.top.color), black = rampSet(p.top.color2), bag = rampSet(p.colors.bag), gear = rampSet('#3d404b');
    for (const dir of SE.Poses.DIRS) { const r = R('idle', dir); need(count(r, red) >= 8 && count(r, black) >= 8, `${tag}/idle_${dir}: flannel check needs both colours`); }
    // the check moves with the body (idle frame 1 is 1 px lower above the hips), not fixed to the screen
    const a = R('idle', 'down', 0), b = R('idle', 'down', 1), row = (r, y) => Buffer.from(r.data.subarray(y * r.w * 4, (y + 1) * r.w * 4)).toString('hex');
    for (let y = M.torso.y + 1; y < M.torso.y + M.torso.h - 3; y++) need(row(a, y) === row(b, y + 1), `${tag}: flannel row ${y} does not follow the body`);
    // sling: pouch in front and on the near side when facing right (right hip); back view shows only the strap
    const [bd, bu, bl, br] = SE.Poses.DIRS.map((d) => count(R('idle', d), bag));
    need(bd > bu && bu > 0, `${tag}: sling front ${bd} px should exceed back (strap only) ${bu} px`);
    need(br > bl && bl > 0, `${tag}: sling facing right ${br} px should exceed facing left ${bl} px`);
    // watch on the LEFT wrist: screen right from the front, screen left from the back, near side facing left, hidden facing right
    const half = M.W / 2, wd = R('idle', 'down'), wu = R('idle', 'up');
    need(count(wd, gear, half) > 0 && count(wd, gear, 0, half) === 0, `${tag}: watch should be on screen right (left wrist) facing down`);
    need(count(wu, gear, 0, half) > 0 && count(wu, gear, half) === 0, `${tag}: watch should be on screen left facing up`);
    need(count(R('idle', 'left'), gear) > 0 && count(R('idle', 'right'), gear) === 0, `${tag}: watch visible facing left, hidden facing right`);
  }
}

// haircuts on one body (Farhan C): each draws hair above the skull in every direction and size, no two look alike,
// and the front view keeps the eye row clear of hair; the bust draws each one its own way too
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const C = EXAMPLES.find((e) => e.id === 'farhan-c'), CUTS = ['textured', 'crop', 'frenchcrop', 'quiff', 'comma'];
  const hairSet = new Set(SE.color.ramp(SE.PAL.hair.hitam).slice(1).map((c) => c.join(',')));
  const isHair = (r, x, y) => { const i = (y * r.w + x) * 4; return r.data[i + 3] === 255 && hairSet.has(`${r.data[i]},${r.data[i + 1]},${r.data[i + 2]}`); };
  for (const size of Object.keys(SIZES)) for (const dir of SE.Poses.DIRS) {
    const M = SE.METRICS[size], h = M.head, sigs = new Set();
    for (const style of CUTS) {
      const tag = `hair ${style}/${SIZES[size]}/${dir}`, r = SE.renderCharacter({ ...C, hair: { ...C.hair, style } }, { size, pose: 'idle', dir, frame: 0 });
      let top = 0; for (let x = 0; x < r.w; x++) if (isHair(r, x, h.y - 1)) top++;
      need(top >= h.w / 2, `${tag}: no hair above the skull (${top} px)`);
      if (dir === 'down') { let eye = 0; for (let x = h.x + 2; x < h.x + h.w - 2; x++) if (isHair(r, x, M.eyeY)) eye++; need(eye === 0, `${tag}: hair covers the eye row`); }
      sigs.add(Buffer.from(r.data.subarray(0, (h.y + h.h) * r.w * 4)).toString('base64'));
    }
    need(sigs.size === CUTS.length, `hair ${SIZES[size]}/${dir}: only ${sigs.size} of ${CUTS.length} haircuts look different`);
  }
  const AV = await import('./scripts/make-avatar.mjs');
  need(CUTS.every((s) => AV.BUST_HAIR_STYLES.includes(s)), 'bust: a haircut falls back to crop');
  const busts = new Set(CUTS.map((style) => Buffer.from(AV.renderBust({ ...C, hair: { ...C.hair, style } }).data).toString('base64')));
  need(busts.size === CUTS.length, `bust: only ${busts.size} of ${CUTS.length} haircuts look different`);
  // bust sides of the head: flat tones, no checkerboard (a 2x2 cell with equal diagonals that differ from each other)
  const rgb = (r, x, y) => Array.from(r.data.subarray((y * r.w + x) * 4, (y * r.w + x) * 4 + 4)).join(',');
  for (const style of CUTS) {
    const r = AV.renderBust({ ...C, hair: { ...C.hair, style } });
    let cells = 0;
    for (const x0 of [18, 54]) for (let y = 18; y < 33; y++) for (let x = x0; x < x0 + 7; x++) {
      const a = rgb(r, x, y), b = rgb(r, x + 1, y);
      if (a !== b && a === rgb(r, x + 1, y + 1) && b === rgb(r, x, y + 1)) cells++;
    }
    need(cells === 0, `bust ${style}: ${cells} checkerboard cells on the sides of the head`);
  }
  // bust faces (as on the 32x48 sprite): each eye has a light glint and a dark iris, the smile shows no teeth,
  // and the three faces differ
  const lum = (r, x, y) => { const i = (y * r.w + x) * 4; return r.data[i] * 0.3 + r.data[i + 1] * 0.59 + r.data[i + 2] * 0.11; };
  const faces = new Set();
  for (const face of Object.keys(AV.BUST_FACES)) {
    const r = AV.renderBust({ ...C, hair: { ...C.hair, style: 'quiff' }, face }), box = (x0, x1, y0, y1, f) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (f(lum(r, x, y))) n++; return n; };
    for (const [x0, x1] of [[28, 34], [45, 51]]) {
      need(box(x0, x1, 30, 32, (v) => v > 220) >= 2, `bust face ${face}: eye at x ${x0} has no glint`);
      need(box(x0, x1, 30, 34, (v) => v < 50) >= 8, `bust face ${face}: eye at x ${x0} has no dark iris`);
    }
    need(box(32, 47, 36, 43, (v) => v > 200) === 0, `bust face ${face}: teeth in the smile`);
    faces.add(Buffer.from(r.data).toString('base64'));
  }
  need(faces.size === Object.keys(AV.BUST_FACES).length, 'bust: two faces look the same');
  // favicon 16x16: hair reaches the top row and both side columns (nothing cut off), the mouth is still in
  for (const style of CUTS) {
    const f = AV.faviconHead({ ...C, hair: { ...C.hair, style } }), A = (x, y) => f.data[(y * 16 + x) * 4 + 3];
    const has = (pts) => pts.some(([x, y]) => A(x, y)), span = [...Array(16).keys()];
    need(f.w === 16 && f.h === 16, `favicon ${style}: ${f.w}x${f.h}`);
    const r = SE.renderCharacter({ ...C, hair: { ...C.hair, style } }, { size: 'L', pose: 'idle', dir: 'down', frame: 0 });
    const opaque = (row) => row.filter(Boolean).length, sRows = [...Array(r.h).keys()].map((y) => [...Array(r.w).keys()].map((x) => r.data[(y * r.w + x) * 4 + 3]));
    need(Math.abs(opaque(span.map((x) => A(x, 0))) - opaque(sRows.find((row) => opaque(row)))) <= 2, `favicon ${style}: top of the hair cut off`);
    need(has(span.map((x) => [x, 0])) && has(span.map((y) => [0, y])) && has(span.map((y) => [15, y])), `favicon ${style}: hair cut off or window too big`);
    const isMouth = (i) => f.data[i * 4 + 3] && SE.color.hex2rgb('#a5474a').every((v, k) => Math.abs(v - f.data[i * 4 + k]) < 60);
    need(span.some((x) => [13, 14, 15].some((y) => isMouth(y * 16 + x))), `favicon ${style}: no mouth in the bottom rows`);
  }
}

// cast: one release event on the release frame only, inside the frame, in front of the body when seen from the side,
// mirrored between left and right
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const CAST = SE.Poses.POSES.cast;
  for (const p of [...SE.PRESETS, ...EXAMPLES]) for (const size of Object.keys(SIZES)) {
    const M = SE.METRICS[size], rel = {};
    for (const dir of SE.Poses.DIRS) for (let f = 0; f < CAST.frames.length; f++) {
      const tag = `${p.id}/${SIZES[size]}/cast_${dir}#${f}`, ev = SE.renderCharacter(p, { size, pose: 'cast', dir, frame: f }).events;
      if (f !== CAST.release) { need(ev.length === 0, `${tag}: event on a non-release frame`); continue; }
      need(ev.length === 1 && ev[0].type === 'release', `${tag}: expected one release event`);
      const e = ev[0] || {}; rel[dir] = e;
      need(e.x >= 0 && e.x < M.W && e.y >= 0 && e.y < M.H, `${tag}: release point outside the frame`);
    }
    if (rel.left && rel.right) {
      need(rel.left.x < M.cx && rel.right.x > M.cx, `${p.id}/${SIZES[size]}: side release should be in front of the body`);
      need(rel.left.x + rel.right.x === M.W - 1 && rel.left.y === rel.right.y, `${p.id}/${SIZES[size]}: left/right release points not mirrored`);
    }
  }
}

// RPG poses: frame counts, one-shot, events. attack: one "hit" (or "release" with a bow) on the contact frame only,
// inside the frame, in front of the body from the side, mirrored left/right, hitbox inside the frame;
// jump: takeoff on frame 1 and land on frame 3, feet off the ground in between; hurt and ko carry no events; ko holds.
const RPG_POSES = { attack: 4, hurt: 3, jump: 4, ko: 4 };
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  for (const [pose, n] of Object.entries(RPG_POSES)) {
    const PD = SE.Poses.POSES[pose];
    need(PD && PD.frames.length === n && PD.loop === false, `${pose}: expected ${n} frames, one-shot`);
    need(SE.Poses.list.indexOf(pose) > SE.Poses.list.indexOf('cast'), `${pose}: new poses must come after cast so older rects do not move`);
  }
  need(SE.Poses.POSES.ko.hold === true, 'ko: should hold its last frame');
  const farhan = EXAMPLES.find((e) => e.id === 'farhan');
  const CAST = [farhan, ...SE.PRESETS.slice(0, 3), ...['wizard', 'warrior', 'archer'].map((c) => SE.Rpg.applyClass(farhan, c))];
  for (const p of CAST) for (const size of Object.keys(SIZES)) {
    const M = SE.METRICS[size], hits = {}, shoot = p.weapon && SE.Rpg.weapons[p.weapon].grip === 'shoot';
    for (const dir of SE.Poses.DIRS) for (const pose of Object.keys(RPG_POSES)) {
      const PD = SE.Poses.POSES[pose];
      for (let f = 0; f < PD.frames.length; f++) {
        const tag = `${p.id}${p.class ? '+' + p.class : ''}/${SIZES[size]}/${pose}_${dir}#${f}`, ev = SE.renderCharacter(p, { size, pose, dir, frame: f }).events;
        const want = pose === 'attack' && f === PD.hit ? [shoot ? 'release' : 'hit'] : pose === 'jump' && f === PD.takeoff ? ['takeoff'] : pose === 'jump' && f === PD.land ? ['land'] : [];
        need(JSON.stringify(ev.map((e) => e.type)) === JSON.stringify(want), `${tag}: events ${JSON.stringify(ev.map((e) => e.type))}, expected ${JSON.stringify(want)}`);
        for (const e of ev) {
          need(e.x >= 0 && e.x < M.W && e.y >= 0 && e.y < M.H, `${tag}: ${e.type} outside the frame`);
          if (e.hitbox) need(e.hitbox.x >= 0 && e.hitbox.y >= 0 && e.hitbox.w > 0 && e.hitbox.h > 0 && e.hitbox.x + e.hitbox.w <= M.W && e.hitbox.y + e.hitbox.h <= M.H, `${tag}: ${e.type} hitbox outside the frame`);
          need(e.type !== 'hit' || !!e.hitbox, `${tag}: hit without a damage area`);
          if (pose === 'attack') hits[dir] = e;
        }
      }
    }
    if (hits.left && hits.right) {
      need(hits.left.x < M.cx && hits.right.x > M.cx, `${p.id}${p.class || ''}/${SIZES[size]}: side attack should land in front of the body`);
      need(hits.left.x + hits.right.x === M.W - 1 && hits.left.y === hits.right.y, `${p.id}${p.class || ''}/${SIZES[size]}: left/right attack points not mirrored`);
    }
  }
}

// classes: on several characters (the mascot, a hijab, a cap + backpack, a beanie + long hair, a bun + skirt) every
// pose x direction x frame x size stays inside the frame with feet on the anchor; the class's gear and weapon are
// drawn; the front-view face (below the brows to the mouth) is unchanged; the base preset is not modified; unknown names throw.
let classFrames = 0;
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const farhan = EXAMPLES.find((e) => e.id === 'farhan');
  const BASES = [farhan, ...['maya', 'rafi', 'sora', 'nova'].map((id) => SE.presetById(id))];
  // frame and palette checks on the mascot and every preset; gear and face checks on BASES
  const ALL = [...BASES, ...SE.PRESETS.filter((p) => !BASES.includes(p))];
  const rampSet = (hex) => new Set(SE.color.ramp(hex).slice(1).map((c) => c.join(',')));
  const count = (r, set) => { let n = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255 && set.has(`${r.data[i]},${r.data[i + 1]},${r.data[i + 2]}`)) n++; return n; };
  const GEARMAT = { wizard: '#4b3d8f', warrior: '#a9b2bf', archer: '#7a4e2e' };
  for (const base of ALL) {
    const before = JSON.stringify(base), full = BASES.includes(base);
    for (const cls of SE.Rpg.classList) {
      const p = SE.Rpg.applyClass(base, cls), C = SE.Rpg.classes[cls];
      need(p.class === cls && p.weapon === C.weapon && JSON.stringify(p.gear) === JSON.stringify(C.gear), `${base.id}+${cls}: class fields`);
      need((p.acc || []).every((a) => !C.replace.includes(a)) && (base.acc || []).filter((a) => !C.replace.includes(a)).every((a) => p.acc.includes(a)), `${base.id}+${cls}: accessories kept except the ones the class replaces`);
      for (const size of Object.keys(SIZES)) {
        const M = SE.METRICS[size];
        for (const pose of SE.Poses.list) for (const dir of SE.Poses.DIRS) SE.Poses.POSES[pose].frames.forEach((_, f) => {
          classFrames++;
          const tag = `${base.id}+${cls}/${SIZES[size]}/${pose}_${dir}#${f}`, r = SE.renderCharacter(p, { size, pose, dir, frame: f });
          need(!r.oob && !r.edge, `${tag}: pixels outside the frame or on its edge`);
          offPalette(tag, r.data, r.w, r.palette);
          const air = (SE.Poses.POSES[pose].air || []).includes(f) || ((pose === 'sit' || pose === 'type') && dir === 'up');
          if (!air) { let feet = 0; for (let y = M.footY - 1; y <= M.footY + 1; y++) for (let x = 0; x < M.W; x++) if (r.data[(y * M.W + x) * 4 + 3] === 255) feet++; need(feet > 0, `${tag}: feet not on the anchor`); }
        });
        if (!full) continue;
        // gear in the class colour, summed over the 4 directions (long hair or a hijab may cover it in one of them)
        const gearPx = SE.Poses.DIRS.reduce((n, dir) => n + count(SE.renderCharacter(p, { size, pose: 'idle', dir, frame: 0 }), rampSet(GEARMAT[cls])), 0);
        need(gearPx >= (size === 'L' ? 40 : 16), `${base.id}+${cls}/${SIZES[size]}: class gear not drawn (${gearPx} px)`);
        // the face (outer eye corners, eyes to mouth) stays pixel-identical
        const a = SE.renderCharacter(base, { size, pose: 'idle', dir: 'down', frame: 0 }), b = SE.renderCharacter(p, { size, pose: 'idle', dir: 'down', frame: 0 });
        const x0 = M.cx - M.eyeIn - M.eyeW - 1, x1 = M.cx + M.eyeIn + M.eyeW + 1;
        const face = (r) => { let o = ''; for (let y = M.eyeY; y <= M.mouthY; y++) o += Buffer.from(r.data.subarray((y * M.W + x0) * 4, (y * M.W + x1) * 4)).toString('hex'); return o; };
        need(face(a) === face(b), `${base.id}+${cls}/${SIZES[size]}: the class changes the face`);
      }
    }
    need(JSON.stringify(base) === before, `${base.id}: applyClass modified the base preset`);
  }
  for (const bad of [() => SE.Rpg.applyClass(farhan, 'mage'), () => SE.renderCharacter({ ...farhan, weapon: 'axe' }, { size: 'L' })]) { let t = 0; try { bad(); } catch (e) { t = 1; } need(t, 'unknown class or weapon should throw'); }
  // a preset with only "class" set renders the same as one with the class applied
  need(Buffer.compare(Buffer.from(SE.renderCharacter({ ...farhan, class: 'wizard' }, { size: 'L', pose: 'attack', dir: 'left', frame: 2 }).data), Buffer.from(SE.renderCharacter(SE.Rpg.applyClass(farhan, 'wizard'), { size: 'L', pose: 'attack', dir: 'left', frame: 2 }).data)) === 0, 'class field alone should apply the class');
}

// VFX: every element x size x effect x direction x frame has the declared size, is not empty, stays inside the frame
// (1 px margin for the outline), and its hitbox lies inside the frame; elements differ in colour.
// Events: only the element skills carry them, on the frames below (index = frame), each inside the frame and inside
// that frame's hitbox; the older effects have none, so 1.1/1.2 frames stay byte-identical.
const VFX_SPEC = {
  fireball: { n: 4, L: [16, 16] }, explosion: { n: 6, L: [32, 32] }, slash: { n: 4, L: [32, 32] }, arrow: { n: 2, L: [16, 16] },
  icespike: { n: 6, L: [32, 32], S: [24, 24], ev: { 2: 'impact' } },
  thunder: { n: 5, L: [32, 64], S: [24, 48], ev: { 1: 'impact' } },
  poisonrain: { n: 6, L: [48, 60], S: [36, 45], ev: { 2: 'tick', 3: 'tick', 4: 'tick' } },
  heal: { n: 6, L: [32, 48], S: [24, 36], ev: { 2: 'tick', 3: 'tick' } }
};
let vfxFrames = 0;
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const ELS = [...Object.keys(SE.Vfx.ELEMENTS), '#9a6ae0'];
  need(SE.Vfx.list.every((fx) => VFX_SPEC[fx]), `vfx: add new effects to VFX_SPEC in selfcheck.mjs (${SE.Vfx.list.join(', ')})`);
  for (const el of ELS) for (const size of Object.keys(SIZES)) for (const fx of SE.Vfx.list) {
    const E = SE.Vfx.EFFECTS[fx], W = E.size[size], H = E.h ? E.h[size] : W, spec = VFX_SPEC[fx] || {};
    need(E.frames.length === spec.n, `vfx ${fx}: ${E.frames.length} frames`);
    if (spec[size]) need(W === spec[size][0] && H === spec[size][1], `vfx ${fx}/${SIZES[size]}: frame ${W}x${H}, expected ${spec[size].join('x')}`);
    for (const dir of E.dirs ? SE.Poses.DIRS : ['down']) {
      const sigs = new Set();
      for (let f = 0; f < E.frames.length; f++) {
        vfxFrames++;
        const tag = `vfx ${el}/${SIZES[size]}/${fx}_${dir}#${f}`, r = SE.Vfx.render(fx, { element: el, size, dir, frame: f });
        need(r.w === W && r.h === H && r.data.length === W * H * 4, `${tag}: frame size ${r.w}x${r.h}`);
        need(!r.oob && !r.edge, `${tag}: pixels outside the frame or on its edge`);
        offPalette(tag, r.data, r.w, r.palette);
        let op = 0; for (let i = 3; i < r.data.length; i += 4) if (r.data[i] === 255) op++;
        need(op >= 6, `${tag}: empty`);
        const hb = r.hitbox;
        if (hb) need(hb.x >= 0 && hb.y >= 0 && hb.x + hb.w <= W && hb.y + hb.h <= H && hb.w > 0 && hb.h > 0, `${tag}: hitbox outside the frame`);
        need(!E.projectile || !!hb, `${tag}: a projectile frame needs a hitbox`);
        const want = (spec.ev || {})[f];
        need(JSON.stringify(r.events.map((e) => e.type)) === JSON.stringify(want ? [want] : []), `${tag}: events ${JSON.stringify(r.events.map((e) => e.type))}, expected ${want || 'none'}`);
        for (const e of r.events) need(Number.isInteger(e.x) && Number.isInteger(e.y) && e.x >= 0 && e.x < W && e.y >= 0 && e.y < H && hb && e.x >= hb.x && e.x < hb.x + hb.w && e.y >= hb.y && e.y < hb.y + hb.h, `${tag}: ${e.type} outside the frame or its hitbox`);
        need(r.anchor.x >= 0 && r.anchor.x < W && r.anchor.y >= 0 && r.anchor.y < H, `${tag}: anchor outside the frame`);
        // ground effects: the anchor is the ground point, so nothing (but the outline) is drawn more than 3 px below it
        if (E.ground) { let low = 0; for (let y = r.anchor.y + 4; y < H; y++) for (let x = 0; x < W; x++) if (r.data[(y * W + x) * 4 + 3]) low++; need(!low, `${tag}: ${low} pixels below the ground anchor`); }
        sigs.add(Buffer.from(r.data).toString('base64'));
      }
      need(sigs.size === E.frames.length, `vfx ${el}/${SIZES[size]}/${fx}_${dir}: frames repeat`);
    }
  }
  for (const fx of SE.Vfx.list) {
    const core = (el) => Buffer.from(SE.Vfx.render(fx, { element: el, frame: 1 }).data).toString('base64');
    need(new Set(ELS.map(core)).size === ELS.length, `vfx ${fx}: elements should differ in colour`);
  }
  need(SE.Vfx.list.slice(0, 4).join() === 'fireball,explosion,slash,arrow', 'vfx: new effects must come after fireball, explosion, slash and arrow so older rects do not move');
  // the element skills: each names a real pose with its trigger event, real effects and a built-in element
  const SK = SE.Rpg.skills, sigs = new Set();
  need(SE.Rpg.skillList.join() === 'fireball,icespike,thunder,poisonrain,heal', `skills: ${SE.Rpg.skillList.join()}`);
  for (const [id, s] of Object.entries(SK)) {
    need(SE.Poses.POSES[s.pose] && SE.renderCharacter(SE.PRESETS[0], { size: 'L', pose: s.pose, dir: 'right', frame: SE.Poses.POSES[s.pose].release }).events.some((e) => e.type === s.on), `skill ${id}: pose ${s.pose} has no "${s.on}" event`);
    need([s.projectile, s.impact].filter(Boolean).every((fx) => SE.Vfx.EFFECTS[fx]) && !!s.impact, `skill ${id}: unknown effect`);
    need(!!SE.Vfx.ELEMENTS[s.element], `skill ${id}: unknown element ${s.element}`);
    need(s.projectile ? !s.at : s.at === 'target' || s.at === 'self', `skill ${id}: needs a projectile or at: target/self`);
    need(['hit', 'freeze', 'shock', 'poison', 'heal'].includes(s.react), `skill ${id}: unknown react ${s.react}`);
    sigs.add(s.impact);
  }
  need(sigs.size === SE.Rpg.skillList.length, 'skills: every element should have its own effect');
  need(Object.values(SE.Rpg.classes).every((c) => SK[c.skill] || ['slash', 'arrow'].includes(c.skill)), 'classes: unknown skill');
  let bad = 0; try { SE.Vfx.render('fireball', { element: 'lava' }); } catch (e) { bad = 1; }
  need(bad, 'vfx: unknown element should throw');
  need(JSON.stringify(parseVfx('fire,arcane=#9a6ae0')) === '[{"name":"fire","element":"fire"},{"name":"arcane","element":"#9a6ae0"}]' && parseVfx('none').length === 0, 'vfx: --vfx parsing');
}

// status overlays: 4 looping frames per direction, the size of a character frame with its foot anchor, inside the frame,
// palette colours only, every frame different; drawn around the body (most opaque pixels within a few px of the character's
// own pixels) on the mascot and on Nova; the 7x7 HUD icons use the palette too
let statusFrames = 0;
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  need(SE.Status.list.join() === 'burn,freeze,poison,stun,buff', `status: ${SE.Status.list.join()}`);
  const farhan = EXAMPLES.find((e) => e.id === 'farhan'), bodies = [farhan, SE.presetById('nova')];
  for (const id of SE.Status.list) {
    const S = SE.Status.STATUS[id];
    need(S.frames.length === 4 && S.frames.every((d) => Number.isInteger(d) && d >= 16), `status ${id}: 4 frames in whole ms`);
    let el = 1; try { SE.Vfx.element(S.element); } catch (e) { el = 0; } need(el, `status ${id}: unknown element ${S.element}`);
    need([S.tick, S.atk].every((v) => v === undefined || (typeof v === 'number' && v > 0 && v < 3)) && (S.skip === undefined || S.skip === true), `status ${id}: tick/skip/atk`);
    const ic = SE.Status.icon(id); offPalette(`status icon ${id}`, ic.data, ic.w, ic.palette);
    for (const size of Object.keys(SIZES)) {
      const M = SE.METRICS[size];
      for (const dir of SE.Poses.DIRS) {
        const sigs = new Set();
        for (let f = 0; f < S.frames.length; f++) {
          statusFrames++;
          const tag = `status ${id}/${SIZES[size]}/${dir}#${f}`, r = SE.Status.render(id, { size, dir, frame: f });
          need(r.w === M.W && r.h === M.H && r.anchor.x === M.cx && r.anchor.y === M.footY + 1, `${tag}: frame ${r.w}x${r.h}, anchor ${r.anchor.x},${r.anchor.y}`);
          need(!r.oob && !r.edge, `${tag}: pixels outside the frame or on its edge`);
          offPalette(tag, r.data, r.w, r.palette);
          let op = 0; for (let i = 3; i < r.data.length; i += 4) if (r.data[i] === 255) op++;
          need(op >= (size === 'L' ? 12 : 6), `${tag}: (nearly) empty (${op} px)`);
          for (const b of bodies) {
            const c = SE.renderCharacter(b, { size, pose: 'idle', dir, frame: 0 }), near = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < M.W && Y < M.H && c.data[(Y * M.W + X) * 4 + 3] === 255) return true; } return false; };
            let on = 0; for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (r.data[(y * M.W + x) * 4 + 3] === 255 && near(x, y)) on++;
            need(on >= op * 0.85, `${tag} on ${b.id}: only ${on} of ${op} px near the body`);
          }
          sigs.add(Buffer.from(r.data).toString('base64'));
        }
        need(sigs.size === S.frames.length, `status ${id}/${SIZES[size]}/${dir}: frames repeat`);
      }
    }
  }
  let bad = 0; try { SE.Status.render('sleepy'); } catch (e) { bad = 1; } need(bad, 'status: unknown id should throw');
}

// skill presets: the built-in list is valid, equals examples/skills.json, covers the skill registry and the class moves,
// agrees with it (element, pose, trigger, effects, where it lands, reaction) and with the pose/effect frame timings;
// broken presets are refused with the field named; timelines are ordered and hit-stop pauses playback
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const B = SE.Skills.BUILTIN, file = JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/skills.json'), 'utf8'));
  need(JSON.stringify(file) === JSON.stringify(B), 'examples/skills.json differs from SE.Skills.BUILTIN');
  need(new Set(B.map((s) => s.id)).size === B.length, 'skills: duplicate built-in id');
  for (const s of B) need(SE.Skills.validate(s).length === 0, `skill ${s.id}: ${SE.Skills.validate(s).join('; ')}`);
  for (const id of [...SE.Rpg.skillList, ...Object.values(SE.Rpg.classes).map((c) => c.skill)]) need(B.some((s) => s.id === id), `skills: no preset for "${id}"`);
  for (const s of B) {
    const R = SE.Rpg.skills[s.id], PD = SE.Poses.POSES[s.pose];
    const ph = [...s.phases.windup.frames, ...s.phases.impact.frames, ...s.phases.recovery.frames];
    need(JSON.stringify(ph) === JSON.stringify(PD.frames), `skill ${s.id}: phase frames ${ph} differ from ${s.pose} ${PD.frames}`);
    if (s.effect) need(JSON.stringify(s.effect.frames) === JSON.stringify(SE.Vfx.EFFECTS[s.effect.id].frames), `skill ${s.id}: effect frames differ from ${s.effect.id}`);
    if (!R) continue;
    need(s.element === R.element && s.pose === R.pose && s.trigger === R.on && s.react === R.react, `skill ${s.id}: element/pose/trigger/react differ from SE.Rpg.skills`);
    need((s.projectile && s.projectile.effect) === R.projectile && (s.effect && s.effect.id) === R.impact, `skill ${s.id}: effects differ from SE.Rpg.skills`);
    need((s.effect && s.effect.at) === (R.at || 'contact'), `skill ${s.id}: effect.at ${s.effect && s.effect.at}, registry ${R.at || 'contact'}`);
  }
  // mistakes are refused, each naming the field
  const fb = SE.Skills.byId('fireball'), slash = SE.Skills.byId('slash');
  const mut = (base, fn) => { const s = JSON.parse(JSON.stringify(base)); fn(s); return SE.Skills.validate(s); };
  for (const [what, base, fn, field] of [
    ['unknown field', fb, (s) => { s.colour = 'red'; }, 'colour'],
    ['format', fb, (s) => { s.format = 'skill'; }, 'format'],
    ['version', fb, (s) => { s.version = 2; }, 'version'],
    ['frame too short', fb, (s) => { s.phases.windup.frames[0] = 5; }, 'phases.windup.frames[0]'],
    ['fractional ms', fb, (s) => { s.phases.impact.frames[0] = 120.5; }, 'phases.impact.frames[0]'],
    ['windup must end on the trigger frame', fb, (s) => { s.phases.windup.frames = [180]; s.phases.impact.frames = [140, 120]; }, 'phases.windup.frames'],
    ['all pose frames', fb, (s) => { s.phases.recovery.frames = [260, 100]; }, 'phases'],
    ['effect frame count', fb, (s) => { s.effect.frames.pop(); }, 'effect.frames'],
    ['unknown effect', fb, (s) => { s.effect.id = 'meteor'; }, 'effect.id'],
    ['projectile as effect', fb, (s) => { s.effect.id = 'arrow'; }, 'effect.id'],
    ['unknown projectile', fb, (s) => { s.projectile.effect = 'explosion'; }, 'projectile.effect'],
    ['ground effect on contact', fb, (s) => { s.effect = { id: 'icespike', at: 'contact', delay: 0, frames: [70, 70, 110, 160, 90, 110] }; }, 'effect.at'],
    ['unknown pose', fb, (s) => { s.pose = 'dance'; }, 'pose'],
    ['pose without trigger', fb, (s) => { s.pose = 'idle'; }, 'pose'],
    ['wrong trigger', fb, (s) => { s.trigger = 'hit'; }, 'trigger'],
    ['unknown element', fb, (s) => { s.element = 'lava'; }, 'element'],
    ['unknown status', fb, (s) => { s.status.id = 'sleep'; }, 'status.id'],
    ['status chance', fb, (s) => { s.status.chance = 1.5; }, 'status.chance'],
    ['hit-stop range', fb, (s) => { s.hitStop = 900; }, 'hitStop'],
    ['shake range', fb, (s) => { s.shake.amp = 20; }, 'shake.amp'],
    ['heal on an enemy', SE.Skills.byId('heal'), (s) => { s.target = 'enemy'; }, 'target'],
    ['nothing to show', slash, (s) => { delete s.effect; }, 'skill'],
    ['contact without hit', fb, (s) => { delete s.projectile; }, 'effect.at'],
    ['bow release without bow', SE.Skills.byId('arrow'), (s) => { delete s.weapon; }, 'weapon'],
    // round 5 fields: area, multiHit, moves, projectile.path
    ['area on self', SE.Skills.byId('meteor'), (s) => { s.target = 'self'; }, 'area'],
    ['area stagger too long', SE.Skills.byId('meteor'), (s) => { s.area.stagger = 5000; }, 'area.stagger'],
    ['unknown area field', SE.Skills.byId('meteor'), (s) => { s.area.radius = 3; }, 'area.radius'],
    ['one strike is no multiHit', SE.Skills.byId('flashcut'), (s) => { s.multiHit.count = 1; }, 'multiHit.count'],
    ['multiHit on an effect with hits', SE.Skills.byId('arrowrain'), (s) => { s.effect.id = 'poisonrain'; s.effect.frames = SE.Skills.byId('poisonrain').effect.frames; }, 'multiHit'],
    ['moves out of order', SE.Skills.byId('flashcut'), (s) => { s.moves[1].at = 10; }, 'moves[1].at'],
    ['blink without y', SE.Skills.byId('flashcut'), (s) => { delete s.moves[0].y; }, 'moves[0].y'],
    ['unknown move', SE.Skills.byId('flashcut'), (s) => { s.moves[0].do = 'spin'; }, 'moves[0].do'],
    ['pull without ms', SE.Skills.byId('blackhole'), (s) => { delete s.moves[0].ms; }, 'moves[0].ms'],
    ['caster home with x', SE.Skills.byId('flashcut'), (s) => { s.moves[4].x = 3; }, 'moves[4].x'],
    ['shot up without a ground effect', SE.Skills.byId('arrowrain'), (s) => { delete s.effect; }, 'projectile.path'],
    ['unknown path', SE.Skills.byId('arrowrain'), (s) => { s.projectile.path = 'arc'; }, 'projectile.path']
  ]) { const e = mut(base, fn); need(e.some((m) => m.startsWith(field + ':')), `skills: "${what}" not refused at ${field} (${e.join('; ') || 'no errors'})`); }
  need(SE.Skills.parse('{').errors[0].startsWith('JSON:'), 'skills: bad JSON text');
  // timelines: phases follow each other, hits land in the impact phase after the trigger, hit-stop pauses the clock
  for (const s of B) for (const travel of [40, 140]) {
    const tl = SE.Skills.timeline(s, { travel, dir: 'left' }), P = tl.phases, tag = `skill ${s.id} timeline (travel ${travel})`;
    need(P.windup[0] === 0 && P.windup[1] === tl.trigger && P.impact[0] === tl.trigger && P.impact[1] === P.recovery[0] && P.recovery[1] === tl.end && tl.total === tl.end + s.hitStop, `${tag}: phases`);
    need(tl.trigger === s.phases.windup.frames.reduce((a, b) => a + b, 0), `${tag}: trigger time`);
    need(tl.hits.length === SE.Skills.hitCount(s) && tl.hits.every((h) => h >= tl.trigger && h <= P.impact[1]), `${tag}: hits ${tl.hits}`);
    need(!s.projectile || (tl.projectile.to - tl.projectile.from === Math.round(travel / s.projectile.speed * 1000) && tl.projectile.anim === `${s.projectile.effect}_left`), `${tag}: projectile flight`);
    need(tl.casterAnim === `${s.pose}_left` && (!tl.effect || tl.effect.anim === s.effect.id + (SE.Vfx.EFFECTS[s.effect.id].dirs ? '_left' : '')), `${tag}: animation names`);
    const h = tl.hitStop.at;
    need(SE.Skills.clock(tl, h - 1) === h - 1 && SE.Skills.clock(tl, h + Math.max(0, s.hitStop - 1)) === h && SE.Skills.clock(tl, h + s.hitStop + 10) === h + 10, `${tag}: hit-stop clock`);
    let last = -1, ok = true;
    for (let u = 0; u < tl.poseIdle; u += 10) { const f = SE.Skills.poseFrame(tl, u); if (f < last) ok = false; last = f; }
    need(ok && last === SE.Poses.POSES[s.pose].frames.length - 1 && SE.Skills.poseFrame(tl, tl.poseIdle) === -1, `${tag}: caster frames out of order`);
  }
  // --skills: built-in list loads; a broken file stops with the preset named
  need(Object.keys(loadSkills('builtin')).length === B.length, '--skills builtin');
  const tmp = path.join(HERE, 'export-skill-check.json');
  fs.writeFileSync(tmp, JSON.stringify([{ ...fb, id: 'bad', hitStop: -1 }]));
  let msg = ''; try { loadSkills(tmp); } catch (e) { msg = e.message; } finally { fs.unlinkSync(tmp); }
  need(/\[0\] \(bad\): hitStop:/.test(msg), `--skills: a broken preset should stop the export (${msg})`);
}

// procedural SFX: every kit, status and built-in sound is valid, renders the same samples twice, lasts its duration,
// is not silent, never clips and has no NaN; its WAV has a valid 16-bit mono 44.1 kHz header and decodes to the same
// level; bad sounds are refused with the field named; presets without sfx stay valid and fall back to their kit
let sfxCount = 0;
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const X = SE.Sfx, all = [];
  for (const [k, kit] of Object.entries(X.KITS)) for (const [e, snd] of Object.entries(kit)) all.push([`kit ${k}.${e}`, snd]);
  for (const id of SE.Status.list) all.push([`status ${id}`, SE.Status.STATUS[id].sfx]);
  for (const S of SE.Skills.BUILTIN) { need(!!S.sfx && X.validate(S.sfx, S).length === 0, `sfx: built-in ${S.id} has no valid sfx`); for (const [e, snd] of Object.entries(S.sfx || {})) all.push([`skill ${S.id}.${e}`, snd]); }
  for (const [tag, snd] of all) {
    const errs = X.validateSound(snd, tag); need(errs.length === 0, `sfx ${tag}: ${errs.join('; ')}`); if (errs.length) continue;
    const a = X.synth(snd), b = X.synth(snd), n = Math.round(X.duration(snd) / 1000 * X.RATE);
    let same = a.length === b.length, nan = 0, peak = 0, sq = 0;
    for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) same = false; if (!Number.isFinite(a[i])) nan++; peak = Math.max(peak, Math.abs(a[i])); sq += a[i] * a[i]; }
    const rms = Math.sqrt(sq / a.length);
    need(same, `sfx ${tag}: two renders differ`);
    need(a.length === n, `sfx ${tag}: ${a.length} samples, expected ${n}`);
    need(nan === 0 && peak < 0.99, `sfx ${tag}: NaN ${nan}, peak ${peak.toFixed(3)} (clips)`);
    need(rms > 0.02 && peak > 0.1, `sfx ${tag}: too quiet (rms ${rms.toFixed(4)}, peak ${peak.toFixed(3)})`);
    const w = Buffer.from(X.wav(a)), str = (o, l) => w.toString('latin1', o, o + l);
    need(w.length === 44 + 2 * n && str(0, 4) === 'RIFF' && w.readUInt32LE(4) === 36 + 2 * n && str(8, 4) === 'WAVE' && str(12, 4) === 'fmt ' && w.readUInt32LE(16) === 16, `sfx ${tag}: RIFF header`);
    need(w.readUInt16LE(20) === 1 && w.readUInt16LE(22) === 1 && w.readUInt32LE(24) === 44100 && w.readUInt32LE(28) === 88200 && w.readUInt16LE(32) === 2 && w.readUInt16LE(34) === 16, `sfx ${tag}: fmt is not PCM 16-bit mono 44.1 kHz`);
    need(str(36, 4) === 'data' && w.readUInt32LE(40) === 2 * n, `sfx ${tag}: data chunk`);
    let wsq = 0, wpk = 0; for (let i = 0; i < n; i++) { const v = w.readInt16LE(44 + 2 * i) / 32767; wsq += v * v; wpk = Math.max(wpk, Math.abs(v)); }
    need(Math.abs(Math.sqrt(wsq / n) - rms) < 1e-3 && wpk < 1, `sfx ${tag}: WAV level differs from the samples`);
    sfxCount++;
  }
  need(new Set(all.filter(([t]) => t.startsWith('status')).map(([, s]) => JSON.stringify(s))).size === SE.Status.list.length, 'sfx: two statuses share a sound');
  // presets without sfx (made before sounds) stay valid; they play their element's kit
  for (const S of SE.Skills.BUILTIN) {
    const old = JSON.parse(JSON.stringify(S)); delete old.sfx;
    need(SE.Skills.validate(old).length === 0, `sfx: ${S.id} without sfx is refused`);
    const kit = X.forSkill(old); need(X.validate(kit, old).length === 0 && !!kit.cast && !!kit.impact && !!kit.travel === !!S.projectile, `sfx: fallback kit for ${S.id}`);
    // timeline sounds: cast as the wind-up starts, travel as the projectile leaves, impact on every hit
    const tl = SE.Skills.timeline(S, { travel: 100 }), at = (e) => tl.sounds.filter((x) => x.event === e).map((x) => x.at);
    need(at('cast').join() === '0' && at('travel').join() === (S.projectile ? String(tl.trigger) : '') && at('impact').join() === tl.hits.join(), `sfx: ${S.id} timeline sounds ${JSON.stringify(tl.sounds)}`);
  }
  const fb = SE.Skills.byId('fireball'), ice = SE.Skills.byId('icespike');
  for (const [what, base, fn, field] of [
    ['unknown sound field', fb, (s) => { s.sfx.cast.pitch = 2; }, 'sfx.cast.pitch'],
    ['unknown wave', fb, (s) => { s.sfx.cast.wave = 'pulse'; }, 'sfx.cast.wave'],
    ['freq range', fb, (s) => { s.sfx.impact.freq = 0; }, 'sfx.impact.freq'],
    ['volume range', fb, (s) => { s.sfx.impact.volume = 2; }, 'sfx.impact.volume'],
    ['filter range', fb, (s) => { s.sfx.impact.filter = 50; }, 'sfx.impact.filter'],
    ['too short', fb, (s) => { Object.assign(s.sfx.cast, { attack: 0, hold: 0, release: 5 }); }, 'sfx.cast'],
    ['not a number', fb, (s) => { s.sfx.cast.slide = '12'; }, 'sfx.cast.slide'],
    ['unknown event', fb, (s) => { s.sfx.land = s.sfx.cast; }, 'sfx.land'],
    ['empty sfx', fb, (s) => { s.sfx = {}; }, 'sfx'],
    ['travel without projectile', ice, (s) => { s.sfx.travel = fb.sfx.travel; }, 'sfx.travel']
  ]) { const s = JSON.parse(JSON.stringify(base)); fn(s); const e = SE.Skills.validate(s); need(e.some((m) => m.startsWith(field + ':')), `sfx: "${what}" not refused at ${field} (${e.join('; ') || 'no errors'})`); }
  // --skills writes every skill's and status's sound as a WAV listed in manifest.sfx
  const r = buildAll(SE.PRESETS.slice(0, 1), [], undefined, loadSkills('builtin')), names = Object.keys(r.manifest.sfx.sounds);
  const want = SE.Skills.BUILTIN.reduce((n, S) => n + Object.keys(S.sfx).length, 0) + SE.Status.list.length;
  need(names.length === want && Object.keys(r.sounds).length === want, `--skills: ${names.length} sounds, expected ${want}`);
  for (const [name, e] of Object.entries(r.manifest.sfx.sounds)) need(r.sounds[e.file] && r.sounds[e.file].length === 44 + 2 * Math.round(e.ms / 1000 * 44100) && e.file === `sfx/${name}.wav`, `--skills: sound ${name}`);
  need(Object.keys(buildAll(SE.PRESETS.slice(0, 1), []).sounds).length === 0, 'sfx: written without --skills');
}

// battle rules: the same seed replays the same fight, another seed changes it; statuses tick and skip turns; defending
// halves damage; bad targets throw; every fight ends with a winner
let battleTurns = 0;
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const skills = Object.fromEntries(SE.Skills.BUILTIN.map((s) => [s.id, s]));
  const team = () => ({ skills, party: [{ name: 'Farhan', hp: 100, spd: 12, attack: 'slash', skills: ['fireball', 'icespike', 'thunder'] }, { name: 'Rafi', hp: 120, spd: 9, attack: 'slash', skills: ['heal'] }, { name: 'Sora', hp: 95, spd: 14, attack: 'arrow', skills: ['poisonrain'] }],
    enemies: [{ name: 'A', hp: 110, spd: 10, attack: 'slash', skills: ['thunder'] }, { name: 'B', hp: 90, spd: 11, attack: 'arrow', skills: ['poisonrain', 'heal'] }, { name: 'C', hp: 100, spd: 8, attack: 'slash', skills: ['icespike'] }] });
  const fight = (seed) => {
    const b = SE.Battle.create({ ...team(), seed });
    for (let n = 0; n < 400 && !SE.Battle.winner(b); n++) {
      battleTurns++;
      const st = SE.Battle.begin(b), u = SE.Battle.current(b);
      if (!st.skip && !st.ko) { const a = SE.Battle.ai(b, u.key); SE.Battle.act(b, u.key, a.skill, a.target); }
      SE.Battle.next(b);
    }
    return b;
  };
  const logs = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => fight(seed));
  need(logs.every((b) => !!SE.Battle.winner(b)), 'battle: a fight did not end');
  need(JSON.stringify(fight(7).log) === JSON.stringify(logs[6].log), 'battle: the same seed should replay the same fight');
  need(new Set(logs.map((b) => b.log.join('|'))).size >= 6, 'battle: different seeds should give different fights');
  need(logs.some((b) => b.log.some((l) => / skips \(/.test(l))) && logs.some((b) => b.log.some((l) => / (burn|poison)-\d/.test(l))), 'battle: statuses never skipped a turn or ticked');
  need(new Set(logs.map((b) => SE.Battle.winner(b))).size === 2, 'battle: one side always wins (tune the teams)');
  // the order inside a round follows speed
  const b = SE.Battle.create({ ...team(), seed: 1 });
  need(b.order.map((k) => SE.Battle.unit(b, k).spd).every((v, i, a) => !i || a[i - 1] >= v), 'battle: turn order should follow speed');
  // statuses: frozen loses the turn and thaws; burning loses 6% each turn; defending halves a hit; a bad target throws
  const u = SE.Battle.current(b); u.status = { freeze: 1, burn: 2 };
  const st = SE.Battle.begin(b);
  need(st.skip === 'freeze' && st.ticks.length === 1 && st.ticks[0].amount === Math.round(u.maxHp * 0.06) && !u.status.freeze && u.status.burn === 1, 'battle: freeze/burn at turn start');
  const foe = b.units.find((x) => x.side !== u.side), one = (def) => { const c = SE.Battle.create({ ...team(), seed: 3 }), t = c.units.find((x) => x.key === foe.key); t.defend = def; return SE.Battle.act(c, u.key, 'slash', foe.key).amount; };
  need(Math.abs(one(true) - one(false) / 2) <= 1, `battle: defend should halve damage (${one(true)} vs ${one(false)})`);
  let threw = 0; try { SE.Battle.act(b, u.key, 'slash', u.key); } catch (e) { threw = 1; } need(threw, 'battle: attacking an ally should throw');
  const r = SE.Battle.act(SE.Battle.create({ ...team(), seed: 9 }), 'p2', 'poisonrain', 'e0');
  need(r.parts.length === 3 && r.parts.reduce((a, c) => a + c, 0) === r.amount, 'battle: poison rain damage should split over its 3 ticks');
  // round 5: an area skill hits every living foe (own roll each, unit order), replays with the seed; multiHit splits over its strikes
  const opt = () => { const t = team(); SE.Skills.OPTIN.forEach((s) => { t.skills[s.id] = s; }); t.party[0].skills = ['meteor', 'blackhole']; t.party[2].skills = ['arrowrain']; return t; };
  const area = (seed, ko) => { const c = SE.Battle.create({ ...opt(), seed }); if (ko) c.units.find((x) => x.key === 'e1').hp = 0; return { c, r: SE.Battle.act(c, 'p0', 'meteor') }; };
  const a1 = area(5), a2 = area(5), ak = area(5, true);
  need(a1.r.all.map((x) => x.target).join() === 'e0,e1,e2' && a1.r.all.every((x) => x.amount > 0 && x.actor === 'p0') && a1.r.target === 'e0', `battle: meteor should hit e0, e1, e2 (${a1.r.all.map((x) => x.target)})`);
  need(JSON.stringify(a1.r) === JSON.stringify(a2.r) && JSON.stringify(a1.c.log) === JSON.stringify(a2.c.log), 'battle: an area skill should replay with the seed');
  need(ak.r.all.map((x) => x.target).join() === 'e0,e2', 'battle: an area skill should skip a KO foe');
  threw = 0; try { SE.Battle.act(SE.Battle.create({ ...opt(), seed: 5 }), 'p0', 'meteor', 'p1'); } catch (e) { threw = 1; } need(threw, 'battle: an area skill aimed at an ally should throw');
  const fc = SE.Battle.act(SE.Battle.create({ ...opt(), seed: 5 }), 'p2', 'arrowrain');
  need(fc.all.length === 3 && fc.all.every((x) => x.parts.length === 3 && x.parts.reduce((a, c) => a + c, 0) === x.amount), 'battle: arrow rain should split each foe\'s damage over its 3 strikes');
  // ELYVANE ults (wave 2): cahaya strikes every living foe once (its pillar's one impact), kebangkitan heals every living ally
  // in two ticks (its ray's frames 10 and 11); a KO ally is skipped (reviving it is the game's logic)
  const ely = () => { const t = opt(); SE.Skills.ELYVANE.forEach((s) => { t.skills[s.id] = s; }); t.party[0].skills = ['cahaya']; t.party[1].skills = ['kebangkitan']; return t; };
  const ca = SE.Battle.act(SE.Battle.create({ ...ely(), seed: 5 }), 'p0', 'cahaya');
  need(ca.all.map((x) => x.target).join() === 'e0,e1,e2' && ca.all.every((x) => x.amount > 0 && x.parts.length === 1), `battle: cahaya should strike e0, e1, e2 once each (${ca.all.map((x) => x.target)})`);
  const kc = SE.Battle.create({ ...ely(), seed: 5 }); kc.units.forEach((x) => { if (x.side === 'party') x.hp = 40; }); kc.units.find((x) => x.key === 'p2').hp = 0;
  const kb = SE.Battle.act(kc, 'p1', 'kebangkitan');
  need(kb.all.map((x) => x.target).join() === 'p0,p1' && kb.all.every((x) => x.parts.length === 2 && x.parts[0] + x.parts[1] === x.amount) && kc.units.find((x) => x.key === 'p2').hp === 0, `battle: kebangkitan should heal p0 and p1 in two ticks and skip the KO p2 (${kb.all.map((x) => x.target)})`);
}

// the RPG Kit page (rpg.js) and the landing teaser (lab.js) carry a copy of the mascot from examples/farhan.json: keep them equal
for (const f of ['rpg.js', 'lab.js']) {
  const m = fs.readFileSync(path.join(HERE, f), 'utf8').match(/var MASCOT = (\{.*\});/);
  checks++; if (!m || JSON.stringify(JSON.parse(m[1])) !== JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json'), 'utf8'))[0])) fail(`${f} MASCOT differs from examples/farhan.json[0]`);
}

// every page's nav has the same tabs in the same order, and marks its own tab as the current page
const NAV = [['./', 'Sprite Lab', 'index.html'], ['rpg.html', 'RPG Kit'], ['foes.html', 'Foes'], ['map.html', 'Map']];
function navErrors(html, page) {
  const nav = (html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/) || [])[1];
  if (!nav) return 'no nav';
  const tabs = [...nav.matchAll(/<a href="([^"]+)"( aria-current="page")?>([^<]*)<\/a>/g)].filter((m) => !/^https?:/.test(m[1]));
  const want = NAV.map(([h, t]) => `${h} ${t}`).join(', '), got = tabs.map((m) => `${m[1]} ${m[3]}`).join(', ');
  if (got !== want) return `the nav tabs should be ${want} (got ${got || 'none'})`;
  const cur = tabs.filter((m) => m[2]).map((m) => m[1]), self = NAV.find(([h, , f]) => (f || h) === page)[0];
  return cur.length === 1 && cur[0] === self ? '' : `the nav should mark ${self} (only) as the current page (marks ${cur.join(', ') || 'none'})`;
}
// the nav rule catches a page that lost its Map tab, a renamed tab, and a page that marks another tab as current
{
  const idx = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
  for (const [what, html, page] of [
    ['Map tab removed', idx.replace(/\s*<a href="map\.html">Map<\/a>/, ''), 'index.html'],
    ['tab renamed', idx.replace('>Foes</a>', '>Bestiary</a>'), 'index.html'],
    ['wrong current tab', idx, 'rpg.html']]) {
    checks++; if (!navErrors(html, page)) fail(`nav mutation not caught: ${what}`);
  }
}

// cache busting: Pages caches for 10 minutes, so every local script and stylesheet in the pages is loaded as
// file?v=<first 8 hex of its sha1>; a stale hash means new HTML could run with old JS. Fix with: npm run stamp
for (const page of ['index.html', 'rpg.html', 'foes.html', 'map.html']) {
  const html = fs.readFileSync(path.join(HERE, page), 'utf8'), refs = [...html.matchAll(/(?:src|href)="([^"#:?]+\.(?:js|css))(\?v=([0-9a-f]+))?"/g)];
  checks++; if (!refs.length) fail(`${page}: no scripts found`);
  for (const [, file, , v] of refs) {
    const want = crypto.createHash('sha1').update(fs.readFileSync(path.join(HERE, file), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
    checks++; if (v !== want) fail(`${page}: ${file}?v=${v || '(none)'} should be ?v=${want} (run npm run stamp)`);
  }
  checks++; const nav = navErrors(html, page); if (nav) fail(`${page}: ${nav}`);
}

// the RPG Kit's two sheet galleries: the page's own rpg-sheets.js in a stand-in page. Every effect gets its figure, no caption says
// undefined or null, nothing is drawn with an error, and no sheet is fetched that is not shown (the variants are not)
async function galleryErrors(src) {
  const E = [], asked = [], els = {}, VS = SE.VfxSheet, ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  const el = () => { const n = { children: [], dataset: {}, textContent: '', innerHTML: '', setAttribute() {}, addEventListener() {}, appendChild(c) { n.children.push(c); }, getContext: () => ctx }; return n; };
  const K = { SE: { ...SE, VfxSheet: { ...VS, load: async (id) => { asked.push(id); return { id, img: {}, json: JSON.parse(fs.readFileSync(path.join(FX_DIR, `${id}.json`), 'utf8')) }; } } }, still: false, dummy: {}, total: (fr) => fr.reduce((a, b) => a + b, 0), frameIn: () => 0,
    fxSprite: (fx, element, dir, frame) => ({ meta: SE.Vfx.render(fx, { element, size: 'L', dir, frame }) }), loop: (_, draw) => { [0, 500, 1500].forEach(draw); return {}; } };
  vm.runInNewContext(src, { window: { RpgKit: K }, document: { getElementById: (id) => (els[id] = els[id] || el()), createElement: el }, Promise });
  await new Promise((ok) => setImmediate(ok));
  const shown = new Set();
  for (const [grid, note, want] of [['sheetGrid', 'sheetNote', VS.pixelfx], ['ownGrid', 'ownNote', VS.own.filter((id) => !VS.SHEETS[id].variant)]]) {
    const caps = els[grid].children.map((f) => f.children[1].innerHTML), ids = caps.map((c) => (/<b>([^<]+)<\/b>/.exec(c) || [])[1]);
    want.forEach((id) => { shown.add(id); if (VS.SHEETS[id].vs) shown.add(VS.SHEETS[id].vs); });
    if (ids.join() !== want.join() || els[note].textContent) E.push(`${grid}: ${ids.length} of ${want.length} effects shown (${els[note].textContent || ids.join()})`);
    caps.forEach((c, i) => { if (/\b(undefined|null|NaN)\b/.test(c)) E.push(`${grid}: the caption of ${ids[i]} says ${/\b(undefined|null|NaN)\b/.exec(c)[0]}`); });
    const ray = caps[ids.indexOf('sinar-turun')]; if (ray && !ray.includes('every ally')) E.push(`${grid}: sinar-turun heals every ally, its caption does not say so`);
  }
  const extra = [...new Set(asked)].filter((id) => !shown.has(id)); if (extra.length) E.push(`fetches sheets it does not show: ${extra.join(', ')}`);
  return E;
}
{
  const src = fs.readFileSync(path.join(HERE, 'rpg-sheets.js'), 'utf8'), E = await galleryErrors(src);
  checks++; if (E.length) fail(`rpg-sheets.js: ${E.join('; ')}`);
  for (const [what, a, b, re] of [['a UI sheet read as a skill', "(S ? ' · for <code>' + S.id + '</code>' + (SE", "(true ? ' · for <code>' + S.id + '</code>' + (SE", /ownGrid: 6 of /],
    ['the variants in the gallery', 'return !VS.SHEETS[id].variant;', 'return true;', /says undefined.*fetches sheets it does not show/]]) {
    checks++; const M = src.split(a).length === 2 ? (await galleryErrors(src.replace(a, b))).join('; ') : 'pattern not found'; if (!re.test(M)) fail(`gallery mutation not caught: ${what} (${M || 'no error'})`);
  }
}

// environment kit
let envFrames = 0;
for (const id of SE.Env.list) {
  const it = SE.Env.items[id];
  for (let f = 0; f < (it.frames || 1); f++) {
    envFrames++;
    try {
      const r = SE.Env.render(id, f);
      let op = 0; for (let i = 3; i < r.data.length; i += 4) if (r.data[i]) op++;
      checks++; if (!op) fail(`env ${id}#${f}: empty`);
      checks++; if (r.oob) fail(`env ${id}#${f}: ${r.oob} pixels outside`);
      checks++; if (r.anchor.x < 0 || r.anchor.x > r.w || r.anchor.y < 0 || r.anchor.y > r.h) fail(`env ${id}: anchor outside the sprite`);
    } catch (e) { fail(`env ${id}#${f}: error ${e.message}`); }
  }
}

// manifest: version 1.0 (no minorVersion) and 1.1 (optional hitbox, events, vfx); the animation count follows the
// manifest's own conventions.poses, so a 1.0 file without the cast pose stays valid
// hitbox: true = every frame must have one (--hitbox), false = none may (default export), undefined = either (1.0 fixture)
function validateManifest(man, pngSize, label, nChars = SE.PRESETS.length, hitbox) {
  const need = (c, m) => { checks++; if (!c) fail(`${label}: ${m}`); };
  need(man.format === 'pixel-sprite-atlas' && man.version === 1 && [undefined, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27].includes(man.minorVersion), 'format/version');
  const poses = man.conventions.poses;
  need(poses.every((p) => SE.Poses.POSES[p]), 'unknown pose in conventions');
  need(Object.keys(man.characters).length === nChars, 'character count');
  const inFrame = (b, w, h) => b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0 && b.x + b.w <= w && b.y + b.h <= h;
  for (const [id, ch] of Object.entries(man.characters)) {
    // 1.13: an advanced class names its base class; a base class does not
    const C = ch.class === undefined ? null : Object.prototype.hasOwnProperty.call(SE.Rpg.classes, ch.class) ? SE.Rpg.classes[ch.class] : undefined;
    need(C !== undefined, `${id}: unknown class ${ch.class}`);
    need(C && C.base ? ch.baseClass === C.base && man.minorVersion >= 13 : ch.baseClass === undefined, `${id}: baseClass ${ch.baseClass} (class ${ch.class}${C && C.base ? `: should be ${C.base}, minorVersion 13+` : ': none for a base class'})`);
    for (const label2 of Object.values(SIZES)) {
      const s = ch.sizes[label2];
      need(!!s, `${id} missing size ${label2}`); if (!s) continue;
      const dim = pngSize(s.sheet);
      need(dim && dim.w === s.sheetW && dim.h === s.sheetH, `${id}/${label2}: sheet size mismatch`);
      need(s.anchor.x > 0 && s.anchor.x < s.frameW && s.anchor.y > 0 && s.anchor.y <= s.frameH, `${id}/${label2}: anchor`);
      need(Object.keys(s.animations).length === poses.length * SE.Poses.DIRS.length, `${id}/${label2}: animation count`);
      for (const [an, a] of Object.entries(s.animations)) {
        need(an === `${a.pose}_${a.dir}` && a.frames.length > 0, `${id}/${an}: name/frames`);
        for (const fr of a.frames) {
          need(fr.x >= 0 && fr.y >= 0 && fr.x + fr.w <= s.sheetW && fr.y + fr.h <= s.sheetH && fr.w === s.frameW && fr.h === s.frameH && fr.duration > 0, `${id}/${an}: rect/duration`);
          if (hitbox !== undefined) need((fr.hitbox !== undefined) === hitbox, `${id}/${an}: hitbox ${hitbox ? 'missing (--hitbox)' : 'present without --hitbox'}`);
          if (fr.hitbox !== undefined) need(fr.hitbox === null || inFrame(fr.hitbox, fr.w, fr.h), `${id}/${an}: hitbox outside the frame`);
          if (fr.events !== undefined) need(Array.isArray(fr.events) && fr.events.every((e) => typeof e.type === 'string' && e.x >= 0 && e.x < fr.w && e.y >= 0 && e.y < fr.h), `${id}/${an}: event outside the frame`);
          for (const e of fr.events || []) {
            if (hitbox === false) need(e.hitbox === undefined, `${id}/${an}: event hitbox present without --hitbox`);
            if (e.hitbox !== undefined) need(inFrame(e.hitbox, fr.w, fr.h), `${id}/${an}: event hitbox outside the frame`);
          }
        }
      }
      if (man.minorVersion >= 1 && poses.includes('cast')) for (const d of SE.Poses.DIRS) {
        const ev = s.animations[`cast_${d}`].frames.flatMap((fr, i) => (fr.events || []).map((e) => [i, e.type]));
        need(ev.length === 1 && ev[0][0] === SE.Poses.POSES.cast.release && ev[0][1] === 'release', `${id}/${label2}/cast_${d}: release event`);
      }
      if (man.minorVersion >= 2 && poses.includes('attack')) for (const d of SE.Poses.DIRS) {
        const ev = s.animations[`attack_${d}`].frames.flatMap((fr, i) => (fr.events || []).map((e) => [i, e.type]));
        const want = ch.weapon && SE.Rpg.weapons[ch.weapon].grip === 'shoot' ? 'release' : 'hit';
        need(ev.length === 1 && ev[0][0] === SE.Poses.POSES.attack.hit && ev[0][1] === want, `${id}/${label2}/attack_${d}: ${want} event`);
        need(s.animations[`ko_${d}`].hold === true && s.animations[`ko_${d}`].loop === false, `${id}/${label2}/ko_${d}: hold`);
      }
    }
  }
  const e = man.env; const ed = pngSize(e.sheet);
  need(ed && ed.w === e.sheetW && ed.h === e.sheetH, 'env: atlas size');
  need(Object.keys(e.items).length === SE.Env.list.length, 'env: item count');
  const boxes = [];
  for (const [id, it] of Object.entries(e.items)) for (const fr of it.frames) {
    need(fr.x >= 0 && fr.y >= 0 && fr.x + fr.w <= e.sheetW && fr.y + fr.h <= e.sheetH, `env ${id}: rect outside the atlas`);
    boxes.push([id, fr]);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i][1], b = boxes[j][1];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) need(false, `env: ${boxes[i][0]} overlaps ${boxes[j][0]}`);
  }
  // 1.4: status overlays (always) and skill presets (with --skills)
  if (man.minorVersion >= 4) {
    need(!!man.status && Object.keys(man.status.effects).join() === SE.Status.list.join(), 'status: effects');
    for (const label2 of Object.values(SIZES)) {
      const s = man.status && man.status.sizes[label2], dim = s && pngSize(s.sheet);
      need(dim && dim.w === s.sheetW && dim.h === s.sheetH, `status/${label2}: sheet size mismatch`); if (!s) continue;
      need(Object.keys(s.animations).length === SE.Status.list.length * SE.Poses.DIRS.length, `status/${label2}: animation count`);
      for (const [an, a] of Object.entries(s.animations)) {
        need(an === `${a.status}_${a.dir}` && a.loop === true && a.frames.length === SE.Status.STATUS[a.status].frames.length, `status/${an}: name/loop/frames`);
        for (const fr of a.frames) need(fr.x + fr.w <= s.sheetW && fr.y + fr.h <= s.sheetH && fr.w === s.frameW && fr.h === s.frameH && fr.duration > 0 && fr.hitbox === undefined, `status/${an}: rect/duration`);
      }
    }
  }
  // 1.5: sheet effects (with --fx-sheets)
  for (const [id, x] of Object.entries(man.fxSheets || {})) {
    const dim = pngSize(x.sheet);
    need(man.minorVersion >= 5 && SE.VfxSheet.SHEETS[id] && dim && dim.w === x.sheetW && dim.h === x.sheetH, `fxSheets ${id}: unknown or sheet size mismatch`);
    need(x.fps === SE.VfxSheet.FPS && x.loop === false && x.anchor.x >= 0 && x.anchor.x < x.frameW && x.anchor.y >= 0 && x.anchor.y < x.frameH, `fxSheets ${id}: fps/loop/anchor`);
    const own = SE.VfxSheet.SHEETS[id] && SE.VfxSheet.SHEETS[id].lib === 'spritelab';
    need(x.source && x.source.license === 'MIT' && (own ? x.source.lib === 'pixel-sprite-lab' && Number.isInteger(x.source.seed) && !x.source.notice && man.minorVersion >= 6 : x.source.lib === 'pixelfx' && x.source.notice === 'fx-sheets/NOTICE.md'), `fxSheets ${id}: source/licence`);
    // 1.12: a UI sheet (level-up) strikes nothing: no skill, no events
    if (SE.VfxSheet.SHEETS[id] && SE.VfxSheet.SHEETS[id].ui) need(man.minorVersion >= 12 && x.skill === null && x.frames.every((f) => f.events === undefined), `fxSheets ${id}: a UI sheet (1.12) has skill null and no events`);
    else need(x.frames.some((f) => f.events && f.events.length), `fxSheets ${id}: no impact/tick event`);
    for (const f of x.frames) {
      need(f.x >= 0 && f.y >= 0 && f.x + f.w <= x.sheetW && f.y + f.h <= x.sheetH && f.w === x.frameW && f.h === x.frameH && f.duration === Math.round(1000 / x.fps), `fxSheets ${id}: rect/duration`);
      for (const e of f.events || []) need(['impact', 'tick'].includes(e.type) && e.x >= 0 && e.x < f.w && e.y >= 0 && e.y < f.h, `fxSheets ${id}: event`);
    }
  }
  for (const [id, sk] of Object.entries(man.skills || {})) need(sk.id === id && SE.Skills.validate(sk).length === 0, `skill ${id}: invalid preset`);
  // 1.8: foes (with --foes): one size each, facing right, rows = the poses it has, its skills in manifest.skills; 1.9: a boss
  // (poses lists "phase2") then has every pose again in phase 2 ("<pose>_p2_right", phase 2) and the held "phase2_right"
  for (const [id, f] of Object.entries(man.foes || {})) {
    const p2 = f.poses.includes('phase2');
    need(man.minorVersion >= (SE.Foes.BOSSES.some((b) => b.id === id) ? 12 : p2 ? 9 : 8) && f.directions.join() === 'right' && SE.Foes.NEED.every((p) => f.poses.includes(p)) && f.skills.every((s) => man.skills && man.skills[s]), `foe ${id}: version, directions, poses or skills`);
    const sizes = Object.entries(f.sizes);
    need(sizes.length === 1, `foe ${id}: one size`);
    for (const [wh, s] of sizes) {
      const dim = pngSize(s.sheet), [w, h] = wh.split('x').map(Number);
      need(dim && dim.w === s.sheetW && dim.h === s.sheetH && s.sheet === `foes-${wh}/${id}.png` && s.frameW === w && s.frameH === h, `foe ${id}: sheet`);
      need([s.anchor, s.center, s.top].every((p) => p.x >= 0 && p.x < w && p.y >= 0 && p.y < h) && s.anchor.y === h - 2 && s.top.y < s.center.y && s.center.y < s.anchor.y, `foe ${id}: anchor/center/top`);
      // 1.12 (--floors): where it stands on the map, a box on its feet: under the anchor, at least 8 px wide, at most half the frame high
      const b = s.footprint;
      need(man.godot && man.godot.floors === true ? !!b && typeof b === 'object' && b.w >= 8 && b.h >= 2 && b.h * 2 <= h && b.x >= 0 && b.x + b.w <= w && b.y + b.h === s.anchor.y + 1 && b.x <= s.anchor.x && s.anchor.x < b.x + b.w : b === undefined,
        `foe ${id}: footprint (with --floors a box on the feet under the anchor; none without)`);
      need(Object.keys(s.animations).join() === SE.Foes.rows(f).map(([p, ph]) => `${p}${ph === 2 ? '_p2' : ''}_right`).join() && s.sheetH === SE.Foes.rows(f).length * h, `foe ${id}: animations`);
      for (const [an, a] of Object.entries(s.animations)) {
        const PD = SE.Foes.POSES[a.pose];
        need(an === `${a.pose}${a.phase === 2 ? '_p2' : ''}_right` && (a.phase === undefined || (a.phase === 2 && p2 && a.pose !== 'phase2')) && a.dir === 'right' && a.loop === PD.loop && !!a.hold === !!PD.hold && a.frames.length === PD.frames.length, `foe ${id}/${an}: name/phase/loop/hold/frames`);
        a.frames.forEach((fr, i) => {
          need(fr.x + fr.w <= s.sheetW && fr.y + fr.h <= s.sheetH && fr.w === w && fr.h === h && fr.duration === PD.frames[i], `foe ${id}/${an}: rect/duration`);
          if (hitbox === false) need(fr.hitbox === undefined && (fr.events || []).every((e) => e.hitbox === undefined), `foe ${id}/${an}: hitbox present without --hitbox`);
          const want = a.pose === 'attack' && i === PD.hit ? 'hit' : a.pose === 'cast' && i === PD.release ? 'release' : null;
          need((fr.events || []).map((e) => e.type).join() === (want || '') && (fr.events || []).every((e) => e.x >= 0 && e.x < w && e.y >= 0 && e.y < h), `foe ${id}/${an}#${i}: events`);
        });
      }
    }
  }
  // 1.10: environment kits (--env) and map walk sprites (--map-foes). Names come from the file: own keys only, so
  // "constructor" or "__proto__" is an unknown kit, item or pose and never reaches Object.prototype
  const obj = (o) => !!o && typeof o === 'object', own = (o, k) => obj(o) && Object.prototype.hasOwnProperty.call(o, k), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  need(man.minorVersion !== 10 || !!(man.envKits || man.mapFoes), '1.10 without envKits or mapFoes');
  for (const key of ['envKits', 'mapFoes']) if (key in man) need(obj(man[key]) && !Array.isArray(man[key]), `${key}: not an object (${JSON.stringify(man[key])})`);
  for (const [kit, k] of Object.entries(man.envKits || {})) {
    need(obj(k), `envKits ${kit}: not an object`); if (!obj(k)) continue;
    const K = own(SE.Env.kits, kit) ? SE.Env.kits[kit] : null, dim = k && typeof k.sheet === 'string' && pngSize(k.sheet), items = k && k.items && typeof k.items === 'object' ? k.items : {};
    need(man.minorVersion >= 10 && K && k.sheet === `env-${kit}.png` && dim && dim.w === k.sheetW && dim.h === k.sheetH && k.tile === 16, `envKits ${kit}: unknown kit, version or sheet`);
    if (!K) continue;
    need(Object.keys(items).join() === K.list.join(), `envKits ${kit}: items`);
    const boxes = [];
    for (const [id, it] of Object.entries(items)) {
      const D = own(K.items, id) ? K.items[id] : null, n = (D && D.frames) || 1, fr0 = it && Array.isArray(it.frames) && it.frames[0];
      need(!!D && !!fr0, `envKits ${kit}/${id}: not an item of the kit, or no frames`); if (!D || !fr0) continue;
      need(it.frames.length === n && it.loop === (n > 1) && it.kind === 'tile' && it.side === (D.side || null) && it.state === (D.state || null), `envKits ${kit}/${id}: frames, loop, kind, side or state differ from the kit`);
      need(fr0.w === D.w && fr0.h === D.h && same(it.anchor, { x: D.w >> 1, y: D.h - 1 }) && same(it.anchor, D.anchor), `envKits ${kit}/${id}: size or anchor (should be ${D.w}x${D.h}, bottom centre)`);
      need(same(it.footprint, D.footprint || null) && (it.footprint === null || (it.footprint.w >= 1 && it.footprint.h >= 1 && it.footprint.w * 16 <= D.w && it.footprint.h * 16 <= D.h)), `envKits ${kit}/${id}: footprint differs from the kit or lies outside the item`);
      for (const fr of it.frames) { need(obj(fr), `envKits ${kit}/${id}: a frame is not an object`); if (!obj(fr)) continue; need(fr.x >= 0 && fr.y >= 0 && fr.w === D.w && fr.h === D.h && fr.x + fr.w <= k.sheetW && fr.y + fr.h <= k.sheetH && fr.duration === (n > 1 ? 260 : 0), `envKits ${kit}/${id}: rect/duration`); boxes.push([id, fr]); }
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i][1], b = boxes[j][1];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) need(false, `envKits ${kit}: ${boxes[i][0]} overlaps ${boxes[j][0]}`);
    }
  }
  for (const [id, f] of Object.entries(man.mapFoes || {})) {
    need(obj(f), `mapFoes ${id}: not an object`); if (!obj(f)) continue;
    const F = SE.Foes.byId(id), dim = f && typeof f.sheet === 'string' && pngSize(f.sheet), [w, h] = (f && typeof f.size === 'string' ? f.size : '').split('x').map(Number);
    need(man.minorVersion >= 10 && F && SE.MapFoes.supports(F) && f.size === F.size && f.frameW === w && f.frameH === h && f.sheet === `map-foes/${id}.png` && dim && dim.w === f.sheetW && dim.h === f.sheetH, `mapFoes ${id}: version, size or sheet`);
    need(Array.isArray(f.directions) && f.directions.join() === SE.MapFoes.DIRS.join() && same(f.anchor, { x: w >> 1, y: h - 2 }), `mapFoes ${id}: directions/anchor`);
    const anims = f.animations && typeof f.animations === 'object' ? f.animations : {};
    need(Object.keys(anims).join() === Object.keys(SE.MapFoes.POSES).flatMap((p) => SE.MapFoes.DIRS.map((d) => `${p}_${d}`)).join(), `mapFoes ${id}: animations`);
    for (const [an, a] of Object.entries(anims)) {
      const PD = a && own(SE.MapFoes.POSES, a.pose) ? SE.MapFoes.POSES[a.pose] : null;
      need(!!PD && an === `${a.pose}_${a.dir}` && SE.MapFoes.DIRS.includes(a.dir) && a.loop === true && Array.isArray(a.frames) && a.frames.length === PD.frames.length, `mapFoes ${id}/${an}: pose, name, loop or frames`);
      if (!PD || !Array.isArray(a.frames)) continue;
      a.frames.forEach((fr, i) => need(obj(fr) && fr.x >= 0 && fr.y >= 0 && fr.x + fr.w <= f.sheetW && fr.y + fr.h <= f.sheetH && fr.w === w && fr.h === h && fr.duration === PD.frames[i] && fr.hitbox === undefined && fr.events === undefined, `mapFoes ${id}/${an}: rect/duration`));
    }
  }
  // 1.11 (--godot): env.cave by the game's names, status icons, map foe collision boxes, "at" on every sheet effect. Checked against
  // the agreed names and their meaning (side, state, size), not against the engine's own name table, so a wrong mapping is caught
  need(man.minorVersion !== 11 || 'godot' in man, '1.11 without godot');
  need(man.minorVersion !== 12 || !!(man.godot && man.godot.floors) || Object.keys(man.fxSheets || {}).some((id) => SE.VfxSheet.SHEETS[id] && SE.VfxSheet.SHEETS[id].ui) || Object.keys(man.foes || {}).some((id) => SE.Foes.BOSSES.some((b) => b.id === id)), '1.12 without --floors, a UI sheet or a floor boss');
  need(man.conventions.floors === undefined ? !(obj(man.godot) && man.godot.floors) : typeof man.conventions.floors === 'string' && obj(man.godot) && man.godot.floors === true, 'conventions.floors with godot.floors, and only then');
  need(man.minorVersion !== 13 || Object.values(man.characters).some((c) => c.baseClass), '1.13 without an advanced class');
  // 1.14 (--body): conventions.body in a 1.14 --godot export with map foes, and only there; then every map foe has its body
  const BODY = man.conventions.body !== undefined;
  need(man.minorVersion !== 14 || BODY, '1.14 without --body (conventions.body)');
  need(!BODY || (typeof man.conventions.body === 'string' && man.minorVersion >= 14 && 'godot' in man && obj(man.mapFoes)), 'conventions.body only in a 1.14 --godot export with map foes');
  // 1.15 (--icons): 16x16 icons by group, one row per group sheet. 1.16: a wave 2 icon group or the village; 1.15 exactly when there
  // are icons and nothing of 1.16. 1.17 (--battle-bg): the battle backdrop, which wins over both
  const W2 = 'village' in man || 'npcs' in man || Object.keys(man.icons || {}).some((g) => SE.Icons.named.includes(g));
  const BG = 'battleBg' in man;
  // 1.18 (--godot --hutan): the chapter 1 kit, which wins over all of them
  const HUT = obj(man.env) && man.env.hutan !== undefined;
  validateHutan(man, need, pngSize, SE);
  // 1.19 (--map-foes chapter1): Jamur Racun or Babi Hutan among the map foes, with conventions.mapWalk; it wins over all of them
  const LIT = man.conventions.lights !== undefined;  // 1.20 (--lights), checked in validateHutan; it wins over all of them
  const VIL = 'villagers' in man || winsAll(man, SE);  // 1.22 (--npcs), 1.23 to 1.27, checked in validateVillagers, validateP2, validateBattleBgs, validateFxBasic, validateBattlePoses and validateFxAdvanced; they win over all of these
  validateVillagers(man, need, pngSize, SE);
  validateP2(man, need, pngSize, SE);
  validateBattleBgs(man, need, pngSize, SE);
  validateFxBasic(man, need, pngSize, SE);
  validateBattlePoses(man, need, pngSize, SE);
  validateFxAdvanced(man, need);
  const CH1 = obj(man.mapFoes) && Object.keys(man.mapFoes).some((id) => SE.MapFoes.chapter1.includes(id) || SE.MapFoes.boss.includes(id));
  need((man.minorVersion === 19) === (CH1 && !LIT && !VIL) && CH1 === (typeof man.conventions.mapWalk === 'string'), `minorVersion ${man.minorVersion} with${CH1 ? '' : 'out'} a chapter 1 map foe (1.19, a chapter 1 map foe and conventions.mapWalk come together)`);
  need((man.minorVersion === 17) === (BG && !HUT && !CH1 && !LIT && !VIL) && BG === (typeof man.conventions.battleBg === 'string'), `minorVersion ${man.minorVersion} with${BG ? '' : 'out'} battleBg (1.17, battleBg and conventions.battleBg come together)`);
  if (BG) {
    const b = man.battleBg, bd = obj(b) && typeof b.sheet === 'string' && pngSize(b.sheet);
    need(obj(b) && b.id === SE.BattleBg.id && b.sheet === `battle-${b.id}.png` && b.w === 480 && b.h === 270 && b.floorY === SE.BattleBg.floorY && bd && bd.w === b.w && bd.h === b.h, 'battleBg: id, sheet, size or floorY');
  }
  need((man.minorVersion === 16) === (W2 && !BG && !HUT && !CH1 && !LIT && !VIL), `minorVersion ${man.minorVersion} with${W2 ? '' : 'out'} a wave 2 icon group or the village (1.16 exactly then)`);
  need((man.minorVersion === 15) === ('icons' in man && !W2 && !BG && !HUT && !CH1 && !LIT && !VIL), `minorVersion ${man.minorVersion} with${'icons' in man ? '' : 'out'} icons (1.15 exactly when --icons)`);
  need(('village' in man) === ('npcs' in man) && ('village' in man) === (typeof man.conventions.village === 'string'), 'village, npcs and conventions.village come together');
  if (obj(man.village) && obj(man.npcs)) {
    const v = man.village, vd = pngSize(v.sheet), S = obj(v.spots) ? v.spots : {};
    need(v.id === SE.Village.id && v.sheet === `village-${v.id}.png` && v.w === 480 && v.h === 270 && vd && vd.w === v.w && vd.h === v.h, 'village: id, sheet or size');
    need(Object.keys(man.npcs).join() === SE.Village.NPCS.map((p) => p.id).join() && Object.keys(S).join() === Object.keys(man.npcs).join() && Object.values(S).every((p) => obj(p) && p.x >= 0 && p.y >= 0 && p.x < v.w && p.y < v.h), 'village: villagers or their spots');
    for (const [id, n] of Object.entries(man.npcs)) for (const label of Object.values(SIZES)) {
      const z = n.sizes[label], d = z && pngSize(z.sheet), A = z ? z.animations : {};
      need(z && z.sheet === `npcs-${label}/${id}.png` && `${z.frameW}x${z.frameH}` === label && d && d.w === z.sheetW && d.h === z.sheetH && z.anchor.x < z.frameW && z.anchor.y < z.frameH && Object.keys(A).join() === SE.Poses.DIRS.map((k) => `idle_${k}`).join(), `npcs ${id} ${label}: sheet, size or animations`);
      for (const [an, a] of Object.entries(A)) need(a.pose === 'idle' && an === `idle_${a.dir}` && a.loop === true && a.frames.length === SE.Poses.POSES.idle.frames.length && a.frames.every((f, i) => f.w === z.frameW && f.h === z.frameH && f.x >= 0 && f.y >= 0 && f.x + f.w <= z.sheetW && f.y + f.h <= z.sheetH && f.duration === SE.Poses.POSES.idle.frames[i]), `npcs ${id} ${label} ${an}: frames`);
    }
  }
  for (const [g, b] of Object.entries(man.icons || {})) {
    const dim = pngSize(b.sheet), ids = SE.Icons.GROUPS[g] ? SE.Icons.list(g) : null;
    need(!!ids && Object.keys(b.icons).join() === ids.join() && b.sheet === `icons-${g}.png` && dim && dim.w === b.sheetW && dim.h === b.sheetH && b.frameW === 16 && b.frameH === 16, `icons ${g}: unknown group, ids, sheet or size`);
    for (const [id, r] of Object.entries(b.icons)) need(r.w === 16 && r.h === 16 && r.y === 0 && r.x === (ids || []).indexOf(id) * 16 && r.x + r.w <= b.sheetW, `icons ${g}.${id}: rect ${JSON.stringify(r)}`);
  }
  if ('godot' in man) {
    const G = man.godot;
    need(obj(G) && G.root === 'res://assets/sprite_lab/' && G.fps === 10 && G.textureFilter === 'nearest' && man.minorVersion >= 11 && (G.floors === undefined || (G.floors === true && man.minorVersion >= 12)), 'godot: root, fps, textureFilter or version');
    const FL = obj(G) && G.floors === true, TN = GODOT_TILES.concat(FL ? GODOT_STAIRS : []), ON = GODOT_OBJECTS.concat(FL ? ['stairs_down'] : []);
    const C = obj(man.env) && man.env.cave, dim = obj(C) && typeof C.sheet === 'string' && pngSize(C.sheet);
    need(obj(C) && C.sheet === 'env-cave-godot.png' && dim && dim.w === C.sheetW && dim.h === C.sheetH && C.tile === 16, 'env.cave: missing, or sheet size');
    const K = SE.Env.kits.cave, tiles = obj(C) && obj(C.tiles) ? C.tiles : {}, objs = obj(C) && obj(C.objects) ? C.objects : {}, anims = obj(C) && obj(C.animations) ? C.animations : {};
    const inSheet = (f) => obj(f) && f.x >= 0 && f.y >= 0 && f.w > 0 && f.h > 0 && f.x + f.w <= C.sheetW && f.y + f.h <= C.sheetH;
    need(Object.keys(tiles).slice().sort().join() === TN.slice().sort().join(), `env.cave: tiles should be exactly the agreed names (${Object.keys(tiles).length} of ${TN.length})`);
    const rects = new Map();
    for (const [name, t] of Object.entries(tiles)) {
      const D = obj(t) && own(K.items, t.item) ? K.items[t.item] : null;
      need(!!D, `env.cave tile ${name}: not an item of the cave kit`); if (!D) continue;
      const m = /^(wall_straight|wall_corner_outer|wall_corner_inner|door)_(\w+?)(?:_(open|closed|sealed))?$/.exec(name);
      const ok = GODOT_STAIRS.includes(name) ? FL && /^cave_stairs_down/.test(t.item) && D.kind === 'tile' && D.w === 32 && D.h === 32 && !D.footprint && D.state === (name === 'stairs_down' ? 'still' : 'glow')
        : name === 'rock' ? D.kind === 'prop' && !D.side && D.w === 16 && D.h === 32 && same(D.footprint, { w: 1, h: 2 })
        : /^floor_[ab]$/.test(name) ? /^cave_floor_/.test(t.item) && !D.footprint
        : m && m[1] === 'wall_straight' ? /^cave_wall_/.test(t.item) && D.side === GODOT_DIR[m[2]]
        : m && m[1] !== 'door' ? t.item.startsWith(m[1] === 'wall_corner_outer' ? 'cave_corner_out_' : 'cave_corner_in_') && D.side === GODOT_DIR[m[2]]
        : !!m && /^cave_door_/.test(t.item) && D.side === m[2] && D.state === m[3];
      need(ok, `env.cave tile ${name}: item ${t.item} is not that tile (side, state or size)`);
      need(inSheet(t) && t.w === D.w && t.h === D.h && same(t.anchor, { x: D.w >> 1, y: D.h - 1 }) && same(t.footprint, D.footprint || null), `env.cave tile ${name}: rect, anchor or footprint`);
      need((D.frames || 1) > 1 ? t.animation === name && own(anims, name) && same(anims[name].frames[0], { ...anims[name].frames[0], x: t.x, y: t.y, w: t.w, h: t.h }) : t.animation === undefined, `env.cave tile ${name}: animation`);
      if (inSheet(t)) rects.set(`${t.x},${t.y},${t.w},${t.h}`, name);
    }
    need(Object.keys(objs).slice().sort().join() === ON.slice().sort().join(), `env.cave: objects should be exactly ${ON.join(', ')}`);
    const STATES = { door: 'open,closed,sealed', chest: 'closed,open', chest_relic: 'closed,open', campfire: 'lit', ...(FL && { stairs_down: 'still,glow' }) };
    for (const [o, ob] of Object.entries(objs)) {
      const want = own(STATES, o.startsWith('door_') ? 'door' : o) ? STATES[o.startsWith('door_') ? 'door' : o] : null, door = o.startsWith('door_');
      need(obj(ob) && !!want && obj(ob.states) && Object.keys(ob.states).join() === want && ob.frameW > 0 && ob.frameH > 0 && same(ob.anchor, { x: ob.frameW >> 1, y: ob.frameH - 1 }), `env.cave object ${o}: unknown, states or anchor`);
      if (!obj(ob) || !obj(ob.states)) continue;
      for (const [st, s] of Object.entries(ob.states)) {
        const a = obj(s) && own(anims, s.animation) ? anims[s.animation] : null;
        need(!!a && s.animation === `${o}_${st}` && a.object === o && a.state === st, `env.cave object ${o}/${st}: animation`);
        need(obj(s) && ((door && st === 'open') || o === 'stairs_down' ? s.footprint === null : obj(s.footprint) && s.footprint.w >= 1 && s.footprint.h >= 1 && s.footprint.w * 16 <= ob.frameW && s.footprint.h * 16 <= ob.frameH), `env.cave object ${o}/${st}: footprint`);
        if (!a || !Array.isArray(a.frames)) continue;
        const kind = st === 'sealed' || st === 'lit' || st === 'glow' ? 'loop' : st === 'open' && !door ? 'hold' : 'still';
        need(kind === 'loop' ? a.loop === true && !a.hold && a.frames.length >= 2 : kind === 'hold' ? a.loop === false && a.hold === true && a.frames.length >= 2 : a.loop === false && !a.hold && a.frames.length === 1, `env.cave object ${o}/${st}: loop, hold or frame count`);
        need(a.frames.every((f) => inSheet(f) && f.w === ob.frameW && f.h === ob.frameH && Number.isInteger(f.duration) && f.duration > 0), `env.cave object ${o}/${st}: frame rect or duration`);
        for (const f of a.frames) if (inSheet(f)) rects.set(`${f.x},${f.y},${f.w},${f.h}`, `${o}_${st}`);
      }
    }
    need(Object.keys(anims).every((n) => Object.values(objs).some((ob) => obj(ob) && obj(ob.states) && Object.values(ob.states).some((s) => obj(s) && s.animation === n))), 'env.cave: an animation that no object state uses');
    const R = [...rects].map(([k, n]) => [n, k.split(',').map(Number)]);
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const [a, b] = [R[i][1], R[j][1]];
      if (a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]) need(false, `env.cave: ${R[i][0]} overlaps ${R[j][0]}`);
    }
    const I = obj(man.status) && man.status.icons, idim = obj(I) && typeof I.sheet === 'string' && pngSize(I.sheet);
    need(obj(I) && I.sheet === 'status-icons.png' && idim && idim.w === I.sheetW && idim.h === I.sheetH && I.frameW === 7 && I.frameH === 7 && obj(I.icons) && Object.keys(I.icons).join() === SE.Status.list.join()
      && Object.values(I.icons).every((r) => obj(r) && r.w === 7 && r.h === 7 && r.x >= 0 && r.y >= 0 && r.x + 7 <= I.sheetW && r.y + 7 <= I.sheetH), 'status.icons: sheet, size or icons');
  } else need(!(obj(man.env) && 'cave' in man.env) && !(obj(man.status) && 'icons' in man.status), 'env.cave or status.icons without --godot');
  for (const [id, f] of Object.entries(man.mapFoes || {})) if (obj(f)) {
    const b = f.footprint;
    need('godot' in man ? obj(b) && b.w === Math.round(f.frameW * 3 / 8) * 2 && b.h === Math.round(f.frameH * 2 / 3) && b.x >= 0 && b.y >= 0 && b.x + b.w <= f.frameW && b.y + b.h === f.anchor.y + 1 && b.x * 2 + b.w === f.anchor.x * 2 : b === undefined,
      `mapFoes ${id}: footprint (with --godot a box 3/4 of the frame wide and 2/3 high, centred on the feet; none without)`);
    const B = f.body, I = Number.isInteger;
    need(BODY ? obj(B) && I(B.x) && I(B.y) && I(B.w) && I(B.h) && B.x >= 0 && B.y >= 0 && B.w >= 1 && B.h >= 1 && B.x + B.w <= f.frameW && B.y + B.h <= f.frameH : B === undefined,
      `mapFoes ${id}: body ${JSON.stringify(B)} (with --body whole px, at least 1x1, inside the frame; none without)`);
    // with the sheet's pixels at hand (pngSize gives { w, h, data }): exactly the box of the opaque pixels of the idle frames
    const img = obj(B) && typeof f.sheet === 'string' && pngSize(f.sheet), A = obj(f.animations) ? f.animations : {};
    const idle = SE.MapFoes.DIRS.flatMap((d) => (own(A, `idle_${d}`) && Array.isArray(A[`idle_${d}`].frames) ? A[`idle_${d}`].frames : []));
    if (img && img.data && idle.length === SE.MapFoes.DIRS.length * SE.MapFoes.POSES.idle.frames.length && idle.every((r) => obj(r) && r.x >= 0 && r.y >= 0 && r.x + r.w <= img.w && r.y + r.h <= img.h)) {
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (const r of idle) for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (img.data[((r.y + y) * img.w + r.x + x) * 4 + 3] === 255) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      need(same(B, { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }), `mapFoes ${id}: body ${JSON.stringify(B)} is not the box of the opaque idle pixels (x ${x0}..${x1}, y ${y0}..${y1})`);
    }
  }
  for (const [id, x] of Object.entries(man.fxSheets || {})) if (SE.VfxSheet.SHEETS[id]) {
    const at = SE.VfxSheet.SHEETS[id].at || 'ground';
    need('godot' in man ? x.at === at : x.at === (at === 'group' ? 'group' : undefined), `fxSheets ${id}: at ${x.at} (${'godot' in man ? 'should be ' + at : 'only "group" without --godot'})`);
  }
  // what SpriteLab.frames_of (the game's importer) builds a SpriteFrames from: a sheet and frames inside it that last (duration > 0)
  if ('godot' in man) {
    const entries = [];
    for (const [id, ch] of Object.entries(man.characters)) for (const [k, s] of Object.entries(ch.sizes)) entries.push([`characters ${id}/${k}`, s]);
    for (const [id, f] of Object.entries(man.foes || {})) for (const [k, s] of Object.entries(f.sizes)) entries.push([`foes ${id}/${k}`, s]);
    for (const [k, s] of Object.entries(man.status.sizes)) entries.push([`status/${k}`, s]);
    for (const [id, f] of Object.entries(man.mapFoes || {})) entries.push([`mapFoes ${id}`, f]);
    for (const [id, v] of Object.entries(man.vfx || {})) for (const [k, s] of Object.entries(v.sizes)) entries.push([`vfx ${id}/${k}`, s]);
    for (const k of ['characters', 'foes']) for (const [id, e] of Object.entries((man.battlePoses || {})[k] || {})) entries.push([`battlePoses ${k} ${id}`, e]);
    if (obj(man.env) && obj(man.env.cave)) entries.push(['env.cave', man.env.cave]);
    for (const [tag, e] of entries) {
      const d = obj(e) && typeof e.sheet === 'string' && pngSize(e.sheet), A = obj(e) && obj(e.animations) ? Object.values(e.animations) : [];
      need(!!d && A.length > 0 && A.every((a) => obj(a) && Array.isArray(a.frames) && a.frames.length > 0 && a.frames.every((f) => obj(f) && f.x >= 0 && f.y >= 0 && f.x + f.w <= d.w && f.y + f.h <= d.h && f.duration > 0)), `godot import ${tag}: a sheet with frames inside it that last`);
    }
  }
  for (const [name, v] of Object.entries(man.vfx || {})) for (const label2 of Object.values(SIZES)) {
    const s = v.sizes[label2], dim = s && pngSize(s.sheet);
    need(dim && dim.w === s.sheetW && dim.h === s.sheetH, `vfx ${name}/${label2}: sheet size mismatch`); if (!s) continue;
    // 1.1 has fireball + explosion; 1.2 adds slash + arrow; 1.3 the element skills (appended, so the older rects stay put)
    const fxs = 'battlePoses' in man && name === SE.Skills.BATTLE[0].element.slice(1) ? Object.keys(SE.Vfx.EFFECTS) : man.minorVersion >= 3 ? SE.Vfx.list : SE.Vfx.list.slice(0, man.minorVersion >= 2 ? 4 : 2);
    const want = fxs.reduce((n, fx) => n + (SE.Vfx.EFFECTS[fx].dirs ? SE.Poses.DIRS.length : 1), 0);
    need(Object.keys(s.animations).length === want && Object.values(s.animations).every((a) => fxs.includes(a.effect)), `vfx ${name}/${label2}: animation count`);
    for (const [an, a] of Object.entries(s.animations)) {
      const sz = label2 === '32x48' ? 'L' : 'S', E = SE.Vfx.EFFECTS[a.effect], W = E && E.size[sz], H = E && (E.h ? E.h[sz] : W);
      need(E && a.frames.length === E.frames.length && a.frameW === W && a.frameH === H, `vfx ${name}/${an}: frame count/size`);
      need(a.anchor.x >= 0 && a.anchor.x < a.frameW && a.anchor.y >= 0 && a.anchor.y < a.frameH, `vfx ${name}/${an}: anchor`);
      for (const fr of a.frames) {
        need(fr.x + fr.w <= s.sheetW && fr.y + fr.h <= s.sheetH && fr.w === a.frameW && fr.h === a.frameH && fr.duration > 0, `vfx ${name}/${an}: rect/duration`);
        if (fr.hitbox) need(inFrame(fr.hitbox, fr.w, fr.h), `vfx ${name}/${an}: hitbox outside the frame`);
        if (hitbox === false) need(fr.hitbox === undefined, `vfx ${name}/${an}: hitbox present without --hitbox`);
        if (fr.events !== undefined) need(Array.isArray(fr.events) && fr.events.length > 0 && fr.events.every((e) => typeof e.type === 'string' && e.x >= 0 && e.x < fr.w && e.y >= 0 && e.y < fr.h && e.hitbox === undefined), `vfx ${name}/${an}: event outside the frame`);
      }
    }
  }
}
// an unchanged manifest written by the version-1.0 exporter (one character from examples/characters.json); the
// PNGs are not committed, so sheet sizes are taken as declared
{
  const v10 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.0.json'), 'utf8')), dims = {};
  for (const ch of Object.values(v10.characters)) for (const s of Object.values(ch.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  dims[v10.env.sheet] = { w: v10.env.sheetW, h: v10.env.sheetH };
  checks++; if (v10.minorVersion !== undefined || v10.conventions.poses.includes('cast')) fail('fixtures/manifest-v1.0.json is not a 1.0 manifest');
  validateManifest(v10, (rel) => dims[rel], 'fixtures/manifest-v1.0.json', 1);
}
// an unchanged manifest written by the version-1.1 exporter (Robin, --vfx fire, no hitboxes); its rects, frames and
// events must equal the ones the current exporter writes for the same poses and effects
{
  const v11 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.1.json'), 'utf8')), dims = {};
  for (const ch of Object.values(v11.characters)) for (const s of Object.values(ch.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  for (const v of Object.values(v11.vfx)) for (const s of Object.values(v.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  dims[v11.env.sheet] = { w: v11.env.sheetW, h: v11.env.sheetH };
  checks++; if (v11.minorVersion !== 1 || v11.conventions.poses.includes('attack')) fail('fixtures/manifest-v1.1.json is not a 1.1 manifest');
  validateManifest(v11, (rel) => dims[rel], 'fixtures/manifest-v1.1.json', 1, false);
  const now = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire')).manifest;
  const rects = (m) => JSON.stringify([Object.values(m.characters).map((c) => Object.values(c.sizes).map((s) => v11.conventions.poses.flatMap((p) => SE.Poses.DIRS.map((d) => s.animations[`${p}_${d}`])))),
    Object.values(m.vfx).map((v) => Object.values(v.sizes).map((s) => ['fireball_down', 'fireball_up', 'fireball_left', 'fireball_right', 'explosion'].map((k) => s.animations[k])))]);
  checks++; if (rects(now) !== rects(v11)) fail('a 1.1 rect, frame or event moved in the current export');
}
// an unchanged manifest written by the version-1.2 exporter (Robin, --vfx fire, no hitboxes): its rects, frames and
// events (attack/hurt/jump/ko, slash, arrow included) must equal the current export's
{
  const v12 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.2.json'), 'utf8')), dims = {};
  for (const ch of Object.values(v12.characters)) for (const s of Object.values(ch.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  for (const v of Object.values(v12.vfx)) for (const s of Object.values(v.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  dims[v12.env.sheet] = { w: v12.env.sheetW, h: v12.env.sheetH };
  checks++; if (v12.minorVersion !== 2 || Object.values(v12.vfx.fire.sizes['32x48'].animations).some((a) => a.effect === 'icespike')) fail('fixtures/manifest-v1.2.json is not a 1.2 manifest');
  validateManifest(v12, (rel) => dims[rel], 'fixtures/manifest-v1.2.json', 1, false);
  const now = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire')).manifest;
  const rects = (m) => JSON.stringify([Object.values(m.characters).map((c) => Object.values(c.sizes).map((s) => v12.conventions.poses.flatMap((p) => SE.Poses.DIRS.map((d) => s.animations[`${p}_${d}`])))),
    Object.values(m.vfx).map((v) => Object.values(v.sizes).map((s) => Object.keys(v12.vfx.fire.sizes['32x48'].animations).map((k) => s.animations[k])))]);
  checks++; if (rects(now) !== rects(v12)) fail('a 1.2 rect, frame or event moved in the current export');
}
// an unchanged manifest written by the version-1.3 exporter (Robin, --vfx fire, no hitboxes): its rects, frames and events
// (element skills included) must equal the current export's; 1.4 only adds status overlays and optional skills
{
  const v13 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.3.json'), 'utf8')), dims = {};
  for (const ch of Object.values(v13.characters)) for (const s of Object.values(ch.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  for (const v of Object.values(v13.vfx)) for (const s of Object.values(v.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  dims[v13.env.sheet] = { w: v13.env.sheetW, h: v13.env.sheetH };
  checks++; if (v13.minorVersion !== 3 || v13.status) fail('fixtures/manifest-v1.3.json is not a 1.3 manifest');
  validateManifest(v13, (rel) => dims[rel], 'fixtures/manifest-v1.3.json', 1, false);
  const now = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire')).manifest;
  const strip = (m) => JSON.stringify({ ...m, minorVersion: 0, status: undefined, conventions: { ...m.conventions, status: undefined } });
  checks++; if (strip(now) !== strip(v13)) fail('a 1.3 rect, frame, event or convention changed in the current export');
}
// an unchanged manifest written by the version-1.4 exporter (Robin, --vfx fire): equal to the current export but for minorVersion
// (1.5 only adds manifest.fxSheets, with --fx-sheets)
{
  const v14 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.4.json'), 'utf8')), dims = {};
  for (const ch of Object.values(v14.characters)) for (const s of Object.values(ch.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  for (const v of Object.values(v14.vfx)) for (const s of Object.values(v.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  for (const s of Object.values(v14.status.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  dims[v14.env.sheet] = { w: v14.env.sheetW, h: v14.env.sheetH };
  checks++; if (v14.minorVersion !== 4 || v14.fxSheets) fail('fixtures/manifest-v1.4.json is not a 1.4 manifest');
  validateManifest(v14, (rel) => dims[rel], 'fixtures/manifest-v1.4.json', 1, false);
  const now = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire')).manifest;
  checks++; if (JSON.stringify({ ...now, minorVersion: 4 }) !== JSON.stringify(v14)) fail('a 1.4 rect, frame, event or convention changed in the current export');
}
// the 1.5 sample (Robin, --vfx fire, --fx-sheets with the seven pixelfx sheets): still valid, and the current exporter writes the
// same sheets, rects, frames and events for it (1.6 only adds original sheets and says so in the fxSheets convention)
{
  const v15 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.5.json'), 'utf8'));
  const m = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire'), undefined, null, SE.VfxSheet.pixelfx.slice());
  const size = (rel) => (m.files[rel] ? { w: m.files[rel].w, h: m.files[rel].h } : m.sounds[rel] ? { w: m.sounds[rel].readUInt32BE(16), h: m.sounds[rel].readUInt32BE(20) } : null);
  validateManifest(v15, size, 'fixtures/manifest-v1.5.json', 1, false);
  checks++; if (v15.minorVersion !== 5 || Object.keys(v15.fxSheets || {}).join() !== SE.VfxSheet.pixelfx.join()) fail('fixtures/manifest-v1.5.json is not a 1.5 manifest with the pixelfx sheets');
  const now = { ...m.manifest, minorVersion: 5, conventions: { ...m.manifest.conventions, fxSheets: v15.conventions.fxSheets } };
  checks++; if (JSON.stringify(now) !== JSON.stringify(v15)) fail('a 1.5 fxSheets rect, frame, event or field changed in the current --fx-sheets export');
}
// the 1.6 sample (Robin, --vfx fire, --fx-sheets with the ten sheets of 1.6): still valid, and the current exporter writes the
// same entries for those sheets (1.7 adds round-5 sheets, fxSheets[id].at "group" and says so in the conventions)
{
  const v16 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.6.json'), 'utf8'));
  const ids = Object.keys(v16.fxSheets || {});
  const m = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire'), undefined, null, ids.filter((id) => SE.VfxSheet.SHEETS[id]));
  const size = (rel) => (m.files[rel] ? { w: m.files[rel].w, h: m.files[rel].h } : m.sounds[rel] ? { w: m.sounds[rel].readUInt32BE(16), h: m.sounds[rel].readUInt32BE(20) } : null);
  validateManifest(v16, size, 'fixtures/manifest-v1.6.json', 1, false);
  checks++; if (v16.minorVersion !== 6 || ids.length !== 10 || ids.some((id) => !SE.VfxSheet.SHEETS[id])) fail('fixtures/manifest-v1.6.json is not a 1.6 manifest with the ten 1.6 sheets');
  const now = { ...m.manifest, minorVersion: 6, conventions: { ...m.manifest.conventions, fxSheets: v16.conventions.fxSheets } };
  checks++; if (JSON.stringify(now) !== JSON.stringify(v16)) fail('a 1.6 fxSheets rect, frame, event or field changed in the current --fx-sheets export');
}
// the 1.7 sample (Robin, --vfx fire, --fx-sheets all): the current exporter writes exactly this
{
  const v17 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.7.json'), 'utf8'));
  const m = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire'), undefined, null, parseFxSheets('all'));
  const size = (rel) => (m.files[rel] ? { w: m.files[rel].w, h: m.files[rel].h } : m.sounds[rel] ? { w: m.sounds[rel].readUInt32BE(16), h: m.sounds[rel].readUInt32BE(20) } : null);
  validateManifest(v17, size, 'fixtures/manifest-v1.7.json', 1, false);
  checks++; if (v17.minorVersion !== 7 || Object.keys(v17.fxSheets || {}).join() !== SE.VfxSheet.spells.join() || v17.fxSheets['black-hole'].at !== 'group') fail('fixtures/manifest-v1.7.json is not a 1.7 manifest with every sheet effect (black-hole at "group")');
  checks++; if (JSON.stringify({ ...m.manifest, minorVersion: 7 }) !== JSON.stringify(v17)) fail('fixtures/manifest-v1.7.json differs from the current --fx-sheets export but for minorVersion (1.8 only adds foes, with --foes)');
  checks++; if (!m.sounds['fx-sheets/NOTICE.md'] || SE.VfxSheet.spells.some((id) => !m.sounds[`fx-sheets/${id}.png`])) fail('--fx-sheets: sheets or NOTICE.md not exported');
  const mo = buildAll([], [], undefined, null, SE.VfxSheet.own.slice());
  checks++; if (mo.sounds['fx-sheets/NOTICE.md'] || Object.values(mo.manifest.fxSheets).some((x) => x.source.lib !== 'pixel-sprite-lab')) fail('--fx-sheets with only original sheets should carry no pixelfx notice');
  let threw = 0; try { parseFxSheets('fire-burst,nope'); } catch (e) { threw = 1; } checks++; if (!threw) fail('--fx-sheets: an unknown id should be rejected');
}
// the 1.8 sample (Robin, --vfx fire, --foes builtin): the current exporter writes exactly this
{
  const v18 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.8.json'), 'utf8'));
  // pinned to the four round-A1 foes: later foes (A2 on) add to --foes builtin; A2 added Raungan to the elite, so its skills and
  // manifest.skills grew, its sheet pixels did not
  const A1 = ['lendir-lumut', 'jamur-racun', 'babi-hutan', 'babi-hutan-raja'];
  const m = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire'), undefined, null, null, loadFoes('builtin').filter((f) => A1.includes(f.id)));
  const size = (rel) => (m.files[rel] ? { w: m.files[rel].w, h: m.files[rel].h } : null);
  validateManifest(v18, size, 'fixtures/manifest-v1.8.json', 1, false);
  checks++; if (v18.minorVersion !== 8 || Object.keys(v18.foes || {}).join() !== A1.join() || !v18.conventions.foes) fail('fixtures/manifest-v1.8.json is not a 1.8 manifest with the four built-in foes');
  checks++; if (JSON.stringify(m.manifest) !== JSON.stringify(v18)) fail('fixtures/manifest-v1.8.json differs from the current --foes export (regenerate it if the change is intended)');
  for (const id of A1) { const img = m.files[`foes-${SE.Foes.byId(id).size}/${id}.png`]; offPalette(`sheet foes/${id}`, img.data, img.w, img.palette); }
}
// the 1.9 sample (Robin, --vfx fire, --foes builtin with the boss): written as 1.9 only because the boss has a phase 2; the 1.8
// sample above (no boss) is still written as 1.8, byte for byte
{
  const v19 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.9.json'), 'utf8'));
  const m = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire'), undefined, null, null, loadFoes('builtin'));
  const size = (rel) => (m.files[rel] ? { w: m.files[rel].w, h: m.files[rel].h } : null);
  validateManifest(v19, size, 'fixtures/manifest-v1.9.json', 1, false);
  const N = v19.foes && v19.foes['naga-gua'], an = N && N.sizes['96x80'].animations;
  checks++; if (v19.minorVersion !== 9 || Object.keys(v19.foes).join() !== SE.Foes.list.join() || !an || !an.idle_p2_right || an.idle_p2_right.phase !== 2 || !an.phase2_right || !an.phase2_right.hold || N.sizes['96x80'].sheetH !== 11 * 80) fail('fixtures/manifest-v1.9.json is not a 1.9 manifest with the boss (11 rows: 5 poses, 5 in phase 2, the transition)');
  checks++; if (JSON.stringify(m.manifest) !== JSON.stringify(v19)) fail('fixtures/manifest-v1.9.json differs from the current --foes builtin export (regenerate it if the change is intended)');
  const img = m.files['foes-96x80/naga-gua.png']; offPalette('sheet foes/naga-gua', img.data, img.w, img.palette);
  // a 1.9 manifest is refused as 1.8 when it holds a phase 2, and a phase-2 row without the phase is refused
  const bad = (edit, re, what) => { const c = JSON.parse(JSON.stringify(v19)); edit(c); const before = fails.length, log = console.log; console.log = () => {}; validateManifest(c, size, 'mut', 1, false); console.log = log; const got = fails.splice(before); checks++; if (!got.some((f) => re.test(f))) fail(`manifest mutation "${what}" was not caught (${got.slice(0, 2).join('; ') || 'accepted'})`); };
  bad((c) => { c.minorVersion = 8; }, /foe naga-gua: version/, 'phase 2 in a 1.8 manifest');
  bad((c) => { delete c.foes['naga-gua'].sizes['96x80'].animations.idle_p2_right.phase; }, /naga-gua\/idle_p2_right: name\/phase/, 'p2 row without phase');
  bad((c) => { delete c.foes['naga-gua'].sizes['96x80'].animations.phase2_right; }, /foe naga-gua: animations/, 'transition missing');
}
// sheet effects: every registered sheet passes the VFX sheet rules, nothing unregistered sits in fx-sheets/, the licence is there
let fxSheetPx = 0, fxMutations = 0, fxOwnFrames = 0;
{
  const notice = fs.readFileSync(path.join(FX_DIR, 'NOTICE.md'), 'utf8'), sheets = {};
  for (const id of SE.VfxSheet.list) {
    let s; try { s = sheets[id] = readSheet(id); } catch (e) { fail(`fx-sheets/${id}: ${e.message}`); continue; }
    fxSheetPx += s.img.w * s.img.h;
    checks++; for (const e of checkSheet(s, notice)) fail(`fx-sheets/${e}`);
  }
  const known = new Set(['NOTICE.md', ...SE.VfxSheet.list.flatMap((id) => [`${id}.png`, `${id}.json`])]);
  for (const f of fs.readdirSync(FX_DIR)) { checks++; if (!known.has(f)) fail(`fx-sheets/${f}: not a registered sheet effect`); }
  const lic = fs.readFileSync(path.join(HERE, 'third_party/pixelfx/LICENSE'), 'utf8'), tpn = fs.readFileSync(path.join(HERE, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  checks++; if (!lic.includes('MIT License') || !lic.includes('Copyright (c) 2026 Patch') || !lic.includes('Copyright (c) 2026 Hugo Duprez')) fail('third_party/pixelfx/LICENSE: not the pixelfx MIT licence');
  checks++; if (!fs.readFileSync(path.join(HERE, 'third_party/pixelfx/NOTICE.md'), 'utf8').includes('Hollow Crown')) fail('third_party/pixelfx/NOTICE.md: missing');
  checks++; if (!tpn.includes('fx-sheets') || !tpn.includes('third_party/pixelfx/LICENSE')) fail('THIRD_PARTY_NOTICES.md must point to the sheets and the pixelfx licence');
  // mutation test: each rule must catch a copy broken in its own way (and the unbroken copy passes)
  const base = sheets['ice-fall'];
  if (base) {
    const copy = () => ({ id: base.id, json: JSON.parse(JSON.stringify(base.json)), png: base.png, img: { ...base.img, data: Uint8Array.from(base.img.data) } });
    const px = (s, f, x, y, rgba) => { const r = s.json.frames[f].frame; s.img.data.set(rgba, ((r.y + y) * s.img.w + r.x + x) * 4); };
    const fw = base.json.meta.pixelfx.frameSize[0], fh = base.json.meta.pixelfx.frameSize[1], last = base.json.frames.length - 1;
    const MUT = [
      ['marker colour', /debug marker/, (s) => px(s, 3, fw >> 1, fh >> 1, [255, 0, 255, 255])],
      ['pixel on the frame edge', /frame edge/, (s) => px(s, 3, 0, fh >> 1, [200, 220, 255, 255])],
      ['last frame not empty', /last frame/, (s) => px(s, last, fw >> 1, fh >> 1, [200, 220, 255, 255])],
      ['hue off the element', /off the ice hue/, (s) => { const d = s.img.data; for (let i = 0; i < d.length; i += 4) { const r = d[i]; d[i] = d[i + 2]; d[i + 2] = r; } }],
      ['events removed', /no impact or tick/, (s) => s.json.frames.forEach((f) => delete f.events)],
      ['event outside the frame', /event .* inside the frame/, (s) => { s.json.frames.find((f) => f.events).events[0].x = fw + 3; }],
      ['size differs from the JSON', /JSON says/, (s) => { s.json.meta.size.w++; }],
      ['frame count differs', /frames, JSON says/, (s) => { s.json.meta.pixelfx.frames++; }],
      ['30 fps', /fps 30/, (s) => { s.json.meta.pixelfx.fps = 30; }],
      ['frame duration', /duration/, (s) => { s.json.frames[2].duration = 33; }],
      ['looping', /one-shot/, (s) => { s.json.meta.pixelfx.loop = true; }],
      ['PNG changed after rendering', /sha1/, (s) => { s.png = Buffer.concat([s.png, Buffer.from([0])]); }],
      ['source not credited', /source must name/, (s) => { delete s.json.meta.spriteLab.source.commit; }],
      ['missing from NOTICE.md', /NOTICE\.md does not credit/, (s) => { s.notice = notice.replace('`ice-fall`', '`ice-x`'); }]
    ];
    checks++; if (checkSheet(copy(), notice).length) fail('fx-sheets mutation test: the unmutated copy should pass');
    for (const [what, re, mutate] of MUT) {
      const s = copy(); mutate(s); fxMutations++;
      const errs = checkSheet(s, s.notice || notice);
      checks++; if (!errs.some((e) => re.test(e))) fail(`fx-sheets mutation "${what}" was not caught (${errs.join('; ') || 'no error'})`);
    }
    checks++; if (sha1(base.png) !== base.json.meta.spriteLab.sha1) fail('fx-sheets: sha1');
  }
  // original sheets: fx-forge.mjs draws them again, byte for byte (deterministic for their seed, no pixelfx needed)
  for (const id of SE.VfxSheet.own) {
    const s = sheets[id]; if (!s) continue;
    const r = forgeSheet(id); fxOwnFrames += r.frames.length;
    checks++; if (!r.png.equals(s.png) || JSON.stringify(r.json) !== JSON.stringify(s.json)) fail(`fx-sheets/${id}: fx-forge.mjs draws different bytes than the committed sheet (run npm run fx-sheets if the change is intended)`);
  }
  // their own rules: each catches an original broken in its own way
  const ob = sheets['keris-batik'];
  if (ob) {
    const copy = () => ({ id: ob.id, json: JSON.parse(JSON.stringify(ob.json)), png: ob.png, img: { ...ob.img, data: Uint8Array.from(ob.img.data) } });
    const OMUT = [
      ['original under pixelfx\'s name', /meta\.sheet/, (s) => { s.json.meta.pixelfx = s.json.meta.sheet; delete s.json.meta.sheet; }],
      ['original credited to pixelfx', /must name pixel-sprite-lab/, (s) => { s.json.meta.spriteLab.source.lib = 'pixelfx'; }],
      ['original without its seed', /its seed/, (s) => { delete s.json.meta.spriteLab.source.seed; }],
      ['original listed in NOTICE.md', /lists this original/, (s) => { s.notice = notice + '\n| `keris-batik` | ours |'; }],
      ['hit on another frame', /the registry says/, (s) => { const f = s.json.frames; f[2].events = f[1].events; delete f[1].events; }],
      ['ramp not the element\'s', /ramp differs/, (s) => { s.json.meta.spriteLab.ramp[0] = '#000000'; }],
      ['hue off the batik ramp', /off the batik hue/, (s) => { const d = s.img.data; for (let i = 0; i < d.length; i += 4) { const r = d[i]; d[i] = d[i + 2]; d[i + 2] = r; } }],
      ['last frame not empty', /last frame/, (s) => { const r = s.json.frames[s.json.frames.length - 1].frame; s.img.data.set([200, 150, 100, 255], ((r.y + 5) * s.img.w + r.x + 5) * 4); }]
    ];
    checks++; if (checkSheet(copy(), notice).length) fail('fx-sheets original mutation test: the unmutated copy should pass');
    for (const [what, re, mutate] of OMUT) {
      const s = copy(); mutate(s); fxMutations++;
      const errs = checkSheet(s, s.notice || notice);
      checks++; if (!errs.some((e) => re.test(e))) fail(`fx-sheets mutation "${what}" was not caught (${errs.join('; ') || 'no error'})`);
    }
  }
  // round 5: a flash cut whose last cut moved two frames (sheet and registry agree) no longer strikes with its preset's multiHit
  const fc = sheets['flash-cut'];
  if (fc) {
    const s = { id: fc.id, json: JSON.parse(JSON.stringify(fc.json)), png: fc.png, img: fc.img }, f = s.json.frames, R = SE.VfxSheet.SHEETS['flash-cut'], keep = R.hits;
    f[9].events = f[7].events; delete f[7].events; R.hits = [1, 3, 5, 9]; fxMutations++;
    try { const errs = checkSheet(s, notice); checks++; if (!errs.some((e) => /strike with the flashcut preset/.test(e))) fail(`fx-sheets mutation "cut off the preset's beat" was not caught (${errs.join('; ') || 'no error'})`); } finally { R.hits = keep; }
  }
  // the opt-in presets the originals are timed by: valid, not built-in, equal to examples/skills-sheets.json
  const opt = JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/skills-sheets.json'), 'utf8'));
  checks++; if (JSON.stringify(opt) !== JSON.stringify(SE.Skills.OPTIN)) fail('examples/skills-sheets.json differs from SE.Skills.OPTIN');
  for (const S of SE.Skills.OPTIN) {
    checks++; if (SE.Skills.validate(S).length || SE.Skills.BUILTIN.some((b) => b.id === S.id)) fail(`opt-in skill ${S.id}: invalid or also built-in`);
    checks++; if (!SE.VfxSheet.DEMO[S.id] || SE.VfxSheet.SHEETS[SE.VfxSheet.DEMO[S.id]].skill !== S.id) fail(`opt-in skill ${S.id}: no sheet effect for it`);
  }
  // ELYVANE wave 2: the ults cahaya and kebangkitan, equal to examples/skills-elyvane.json, each with its own named-only sheet
  const ely = JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/skills-elyvane.json'), 'utf8'));
  checks++; if (JSON.stringify(ely) !== JSON.stringify(SE.Skills.ELYVANE) || ely.map((S) => S.id).join() !== 'cahaya,kebangkitan') fail('examples/skills-elyvane.json differs from SE.Skills.ELYVANE');
  for (const S of SE.Skills.ELYVANE) {
    const R = SE.VfxSheet.SHEETS[SE.VfxSheet.DEMO[S.id]];
    checks++; if (SE.Skills.validate(S).length || SE.Skills.BUILTIN.concat(SE.Skills.OPTIN).some((b) => b.id === S.id)) fail(`ELYVANE skill ${S.id}: invalid or also built-in / opt-in`);
    checks++; if (!R || R.skill !== S.id || !R.named || SE.VfxSheet.spells.includes(SE.VfxSheet.DEMO[S.id])) fail(`ELYVANE skill ${S.id}: needs its own named-only sheet effect`);
  }
  for (const id of SE.VfxSheet.own) { const R = SE.VfxSheet.SHEETS[id]; checks++; if (!(R.ui ? R.skill === null : SE.Skills.byId(R.skill)) || !(R.vs ? SE.VfxSheet.SHEETS[R.vs] && SE.VfxSheet.SHEETS[R.vs].lib === 'pixelfx' : R.origin)) fail(`${id}: needs its skill preset and a pixelfx sheet to compare (vs) or an origin`); }
}
// foes (round A1): the frame rules as one checker, run on every built-in foe x pose x frame, then on renders broken one way each
let foeFrames = 0, foeMutations = 0;
function foeErrors(F, R) {
  const E = [], { w, h } = SE.Foes.dims(F.size), air = SE.Foes.FAMILIES[F.family].air;
  const sig = (r) => Buffer.from(r.data.buffer, r.data.byteOffset, r.data.length).toString('base64');
  const opaque = (r, y0 = 0, y1 = h - 1) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) if (r.data[(y * w + x) * 4 + 3] === 255) n++; return n; };
  const first = {};
  // a boss (round A3) is checked on every row of its sheet: each pose, each pose in phase 2 and the transition
  for (const [pose, ph] of SE.Foes.rows(F)) {
    const PD = SE.Foes.POSES[pose], sigs = new Set(), name = `${pose}${ph === 2 ? '_p2' : ''}_right`;
    for (let f = 0; f < PD.frames.length; f++) {
      const tag = `${F.id}/${name}#${f}`, r = R(pose, f, ph);
      if (r.w !== w || r.h !== h || r.data.length !== w * h * 4) { E.push(`${tag}: frame size ${r.w}x${r.h}`); continue; }
      const legal = new Set(r.palette.map((c) => (c[0] << 16) | (c[1] << 8) | c[2]));
      let off = 0, edge = 0;
      for (let i = 0; i < r.data.length; i += 4) {
        const a = r.data[i + 3]; if (!a) continue;
        const c = (r.data[i] << 16) | (r.data[i + 1] << 8) | r.data[i + 2], x = (i / 4) % w, y = Math.floor(i / 4 / w);
        if (!((a === 255 ? legal.has(c) : c === SHADOW) && !MARKERS.has(c))) off++;
        if (a === 255 && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) edge++;
      }
      if (off) E.push(`${tag}: ${off} pixels outside the palette`);
      if (r.oob || edge) E.push(`${tag}: ${r.oob} pixels outside the frame, ${edge} on its edge`);
      if (sig(r) !== sig(R(pose, f, ph))) E.push(`${tag}: not deterministic`);
      if (opaque(r) < w * h / 12) E.push(`${tag}: frame (nearly) empty`);
      if (!(air[pose] || []).includes(f) && !opaque(r, h - 4, h - 2)) E.push(`${tag}: feet not on the anchor y=${h - 2}`);
      if (r.anchor.x !== w >> 1 || r.anchor.y !== h - 2) E.push(`${tag}: anchor not the bottom centre`);
      const want = pose === 'attack' && f === PD.hit ? 'hit' : pose === 'cast' && f === PD.release ? 'release' : '';
      if (r.events.map((e) => e.type).join() !== want) E.push(`${tag}: events [${r.events.map((e) => e.type)}], want [${want}]`);
      for (const e of r.events) if (!(e.x >= 0 && e.x < w && e.y >= 0 && e.y < h) || (e.hitbox && !(e.hitbox.x >= 0 && e.hitbox.y >= 0 && e.hitbox.w > 0 && e.hitbox.h > 0 && e.hitbox.x + e.hitbox.w <= w && e.hitbox.y + e.hitbox.h <= h))) E.push(`${tag}: event or its hitbox outside the frame`);
      sigs.add(sig(r)); if (!f && ph === 1) first[pose] = sig(r);
      if ((pose === 'ko' || pose === 'phase2') && f === PD.frames.length - 1 && opaque(r) < w * h / 16) E.push(`${tag}: the held ${pose} frame is (nearly) empty`);
    }
    if (sigs.size < 2) E.push(`${F.id}/${name}: all frames identical (not animated)`);
    if ((pose === 'ko' || pose === 'phase2') && !PD.hold) E.push(`${F.id}/${name}: not held`);
  }
  if (first.hurt && first.hurt === first.idle) E.push(`${F.id}: hurt looks the same as idle`);
  return E;
}
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const R0 = (F) => (pose, frame, phase) => SE.Foes.render(F, phase === 2 ? { pose, frame, phase } : { pose, frame });
  for (const F of SE.Foes.BUILTIN.concat(SE.Foes.BOSSES)) {
    need(SE.Foes.validate(F).length === 0, `foe ${F.id}: invalid preset (${SE.Foes.validate(F).join('; ')})`);
    for (const e of foeErrors(F, R0(F))) fail(e);
    foeFrames += SE.Foes.rows(F).reduce((n, [p]) => n + SE.Foes.POSES[p].frames.length, 0);
    const sh = SE.Foes.buildSheet(F), { w, h } = SE.Foes.dims(F.size);
    offPalette(`foe sheet ${F.id}`, sh.image.data, sh.image.w, sh.image.palette);
    need(sh.image.w === 4 * w && sh.image.h === SE.Foes.rows(F).length * h && sh.frameW === w && sh.frameH === h, `foe sheet ${F.id}: size`);
  }
  // the elite's boss markers: a gold crown above the head and tusks that reach past the plain boar's snout line, in every frame
  {
    const R = SE.Foes.byId('babi-hutan-raja'), gold = new Set(SE.color.ramp('#e8c25a').map((c) => c.join(','))), tusk = new Set(SE.color.ramp(R.colors.tusk).slice(1).map((c) => c.join(',')));
    for (const p of R.poses) SE.Foes.POSES[p].frames.forEach((_, f) => {
      const r = SE.Foes.render(R, { pose: p, frame: f }); let g = 0, t = 0;
      for (let i = 0; i < r.data.length; i += 4) { const k = `${r.data[i]},${r.data[i + 1]},${r.data[i + 2]}`; if (r.data[i + 3] === 255 && gold.has(k)) g++; if (r.data[i + 3] === 255 && tusk.has(k)) t++; }
      need(g >= 8 && t >= 20, `babi-hutan-raja/${p}#${f}: boss markers missing (${g} crown px, ${t} tusk px)`);
    });
  }
  need(new Set(SE.Foes.BUILTIN.map((f) => f.family)).size === Object.keys(SE.Foes.FAMILIES).length, 'foes: a family has no built-in foe, so it is never rendered');
  // each rule catches a render broken in its own way (and the unbroken one passes)
  const L = SE.Foes.byId('lendir-lumut'), J = SE.Foes.byId('jamur-racun'), B = SE.Foes.byId('babi-hutan');
  const wrap = (F, fn) => (pose, frame, phase) => { const r = SE.Foes.render(F, phase === 2 ? { pose, frame, phase } : { pose, frame }); const c = { ...r, data: Uint8ClampedArray.from(r.data), events: r.events.map((e) => ({ ...e })) }; fn(c, pose, frame, phase); return c; };
  const put = (r, x, y, rgba) => r.data.set(rgba, (y * r.w + x) * 4);
  let n = 0;
  const FMUT = [
    ['marker colour', B, /outside the palette/, (r, p, f) => p === 'idle' && f === 1 && put(r, 20, 12, [255, 0, 255, 255])],
    ['pixel on the frame edge', B, /on its edge/, (r, p, f) => p === 'hurt' && f === 0 && put(r, 0, 10, [r.data[(22 * r.w + 20) * 4], r.data[(22 * r.w + 20) * 4 + 1], r.data[(22 * r.w + 20) * 4 + 2], 255])],
    ['not deterministic', L, /not deterministic/, (r, p, f) => p === 'idle' && f === 2 && (n++ % 2) && put(r, 16, 16, [0, 0, 0, 0])],
    ['floating above the anchor', L, /feet not on the anchor/, (r, p, f) => p === 'hurt' && f === 1 && r.data.fill(0, (r.h - 5) * r.w * 4)],
    ['empty ko end', B, /held ko frame/, (r, p, f) => p === 'ko' && f === 3 && r.data.fill(0)],
    ['hit event removed', B, /events \[\], want \[hit\]/, (r, p, f) => p === 'attack' && (r.events = [])],
    ['release on the wrong frame', J, /want \[release\]|want \[\]/, (r, p, f) => p === 'cast' && f === 1 && r.events.push({ type: 'release', x: 10, y: 10 })],
    ['event outside the frame', B, /outside the frame/, (r, p, f) => p === 'attack' && r.events.forEach((e) => { e.x = r.w + 2; })],
    ['idle frozen', J, /idle_right: all frames identical/, (r, p, f) => p === 'idle' && r.data.set(SE.Foes.render(J, { pose: 'idle', frame: 0 }).data)],
    ['hurt same as idle', L, /hurt looks the same as idle/, (r, p, f) => p === 'hurt' && f === 0 && r.data.set(SE.Foes.render(L, { pose: 'idle', frame: 0 }).data)],
    ['anchor moved', J, /anchor not the bottom centre/, (r, p, f) => p === 'ko' && (r.anchor = { x: 3, y: 3 })]
  ];
  for (const [what, F, re, mutate] of FMUT) {
    foeMutations++;
    const errs = foeErrors(F, wrap(F, mutate));
    need(errs.some((e) => re.test(e)), `foe mutation "${what}" was not caught (${errs.slice(0, 3).join('; ') || 'no error'})`);
  }
  // round A2, the flyer: every idle, attack and hurt frame its family lists as in the air keeps 4+ clear rows above the floor
  // (it hovers), and the last two ko frames lie on it; the golem: its cast lights the relief (glow pixels at the release, 4x the idle's eyes)
  const lowest = (r) => { for (let y = r.h - 1; y >= 0; y--) for (let x = 0; x < r.w; x++) if (r.data[(y * r.w + x) * 4 + 3] === 255) return y; return -1; };
  const hoverErrors = (F, R) => {
    const E = [], { h } = SE.Foes.dims(F.size), air = SE.Foes.FAMILIES[F.family].air;
    for (const pose of F.poses) SE.Foes.POSES[pose].frames.forEach((_, f) => {
      const low = lowest(R(pose, f)), n = SE.Foes.POSES[pose].frames.length;
      if (pose !== 'ko' && (air[pose] || []).includes(f) && low > h - 6) E.push(`${F.id}/${pose}#${f}: touches the floor (lowest row ${low}), a flyer hovers`);
      if (pose === 'ko' && f >= n - 2 && low < h - 4) E.push(`${F.id}/ko#${f}: still in the air (lowest row ${low}), it should fall to the floor`);
    });
    return E;
  };
  const K = SE.Foes.byId('kelelawar-gua'), G = SE.Foes.byId('golem-batu-candi');
  for (const F of SE.Foes.BUILTIN.filter((f) => f.family === 'flyer')) for (const e of hoverErrors(F, R0(F))) fail(e);
  need(SE.Foes.FAMILIES.flyer.air.idle.length === 4 && SE.Foes.FAMILIES.flyer.air.attack.length === 4, 'flyer: idle and attack should be in the air in every frame');
  const glowSet = new Set(SE.color.ramp(G.colors.glow).map((c) => c.join(',')));
  const glowPx = (r) => { let n = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255 && glowSet.has(`${r.data[i]},${r.data[i + 1]},${r.data[i + 2]}`)) n++; return n; };
  const castGlow = (R) => glowPx(R('cast', SE.Foes.POSES.cast.release)) >= 4 * Math.max(1, glowPx(R('idle', 0)));
  need(castGlow(R0(G)), 'golem: the cast does not light the relief');
  // their mutations: a bat with its feet on the floor, a ko bat that stays up, a cast without its glow
  for (const [what, F, re, mutate] of [
    ['flyer on the floor', K, /a flyer hovers/, (r, p, f) => p === 'idle' && f === 1 && put(r, 16, r.h - 3, [60, 48, 68, 255])],
    ['ko flyer stays up', K, /should fall to the floor/, (r, p, f) => p === 'ko' && f === 3 && r.data.set(SE.Foes.render(K, { pose: 'idle', frame: 0 }).data)]
  ]) { foeMutations++; const errs = hoverErrors(F, wrap(F, mutate)); need(errs.some((e) => re.test(e)), `foe mutation "${what}" was not caught (${errs.join('; ') || 'no error'})`); }
  foeMutations++; need(!castGlow(wrap(G, (r, p) => p === 'cast' && r.data.set(SE.Foes.render(G, { pose: 'idle', frame: 0 }).data))), 'foe mutation "golem cast without glow" was not caught');
  // round A3, the boss: phase 2 lights the crown (pale gold; also a fire rim and fire-tipped fins) in every frame of every "_p2" pose and
  // at the end of the transition, never in phase 1, and the transition starts unlit; its idle moves enough to read at 1x (the
  // top of the head rises 2+ px and 150+ pixels change across the loop; the spike's moved 1.8 px)
  const N = SE.Foes.byId('naga-gua');
  const mixc = (a, b, t) => '#' + [1, 3, 5].map((i) => { const A = parseInt(a.slice(i, i + 2), 16), B = parseInt(b.slice(i, i + 2), 16), v = Math.round(A + (B - A) * t); return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  const litSet = new Set(SE.color.ramp(mixc(N.colors.accent, '#fff09a', 0.55)).map((c) => c.join(',')));  // the lit crown's ramp
  const litPx = (r) => { let n = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255 && litSet.has(`${r.data[i]},${r.data[i + 1]},${r.data[i + 2]}`)) n++; return n; };
  const top = (r) => { for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255) return Math.floor(i / 4 / r.w); return -1; };
  const bossErrors = (F, R) => {
    const E = [], ph2 = SE.Foes.POSES.phase2.frames.length;
    for (const p of F.poses.filter((q) => q !== 'phase2')) SE.Foes.POSES[p].frames.forEach((_, f) => {
      const a = litPx(R(p, f, 1)), b = litPx(R(p, f, 2));
      if (b < 40 || b < a + 30) E.push(`${F.id}/${p}_p2#${f}: the crown is not lit in phase 2 (${b} lit px, phase 1 ${a})`);
      if (a > 12) E.push(`${F.id}/${p}#${f}: lit in phase 1 (${a} px)`);
    });
    if (litPx(R('phase2', 0, 1)) > 12 || litPx(R('phase2', ph2 - 1, 1)) < 40) E.push(`${F.id}/phase2: should start unlit and end lit`);
    const idle = [0, 1, 2, 3].map((f) => R('idle', f, 1)), tops = idle.map(top);
    let moved = 0; for (let i = 0; i < idle[0].data.length; i += 4) if (idle[0].data[i + 3] !== idle[2].data[i + 3]) moved++;
    if (Math.max(...tops) - Math.min(...tops) < 2 || moved < 150) E.push(`${F.id}/idle: moves too little to read at 1x (head ${Math.max(...tops) - Math.min(...tops)} px, ${moved} px change)`);
    return E;
  };
  for (const e of bossErrors(N, R0(N))) fail(e);
  for (const [what, mutate, re] of [
    ['phase 2 drawn as phase 1', (r, p, f, ph) => ph === 2 && r.data.set(SE.Foes.render(N, { pose: p, frame: f }).data), /not lit in phase 2/],
    ['boss idle barely moving', (r, p, f, ph) => p === 'idle' && f && r.data.set(SE.Foes.render(N, { pose: 'idle', frame: 0 }).data), /moves too little/],
    ['transition never lights up', (r, p, f) => p === 'phase2' && r.data.set(SE.Foes.render(N, { pose: 'idle', frame: 0 }).data), /start unlit and end lit/]
  ]) { foeMutations++; const errs = bossErrors(N, wrap(N, mutate)); need(errs.some((e) => re.test(e)), `foe mutation "${what}" was not caught (${errs.slice(0, 2).join('; ') || 'no error'})`); }
  { let msg = ''; try { SE.Foes.render(L, { pose: 'idle', frame: 0, phase: 2 }); } catch (e) { msg = e.message; } need(/has no phase 2/.test(msg), 'render: phase 2 of a foe without one should throw'); }
  { const P2 = SE.Foes.PHASE2['naga-gua'], NA = SE.Foes.skillById('napas-api');
    need(Object.keys(SE.Foes.PHASE2).every((id) => SE.Foes.byId(id).poses.includes('phase2')) && P2.at === 0.5 && P2.spd === 13 && P2.summon.join() === 'lendir-lumut,lendir-lumut', 'boss: phase 2 at half HP, speed 13, 2 Lendir (GDD v0.2)');
    need(NA.area && NA.target === 'enemy' && NA.damage.power === 12 && NA.pose === 'cast' && NA.status.id === 'burn' && SE.Vfx.EFFECTS[NA.effect.id], 'boss skill napas-api: an area fire breath of power 12 with Burn, an existing effect'); }
  // the battle line-ups: known foes, 1 to 3 each, every frame inside the enemy half of the 288x132 stage (clear of the left edge
  // by 2 px, of the party's front at x 198, the top and the floor's bottom); SE.Foes.SPOTS is the battle's enemy SPOTS
  const BW = 288, BH = 132, rs = fs.readFileSync(path.join(HERE, 'rpg-skills.js'), 'utf8');
  need(rs.includes(`enemy: ${JSON.stringify(SE.Foes.SPOTS).replace(/,/g, ', ')}`), 'SE.Foes.SPOTS differs from the enemy SPOTS of rpg-skills.js');
  need(new Set(SE.Foes.ROSTERS.map((r) => r.id)).size === SE.Foes.ROSTERS.length && SE.Foes.ROSTERS.length >= 6, 'foe rosters: ids not unique');
  for (const R of SE.Foes.ROSTERS) {
    const list = R.foes.map((id) => SE.Foes.byId(id));
    need(list.length >= 1 && list.length <= 3 && list.every(Boolean), `roster ${R.id}: 1 to 3 known foes`);
    const at = SE.Foes.place(list);
    list.forEach((F, i) => {
      const { w, h } = SE.Foes.dims(F.size), [x, y] = at[i];
      need(x - (w >> 1) >= 2 && x + (w >> 1) <= BW / 2 + 54 && y - (h - 2) >= 0 && y < BH && SE.Foes.SPOTS.some((s) => s[1] === y), `roster ${R.id}: ${F.id} at ${x},${y} leaves the enemy side of the stage`);
    });
    need(new Set(at.map((p) => p[1])).size === at.length, `roster ${R.id}: two foes on one row`);
    const us = SE.Foes.units(R.foes);
    need(new Set(us.map((u) => u.name)).size === us.length && us.every((u, i) => u.attack === list[i].skills[0] && u.hp === list[i].stats.hp && u.spd === list[i].stats.spd), `roster ${R.id}: battle units (names, attack, stats)`);
    // each line-up plays to a winner against the battle's heroes on 10 seeds (the RPG Kit's party: 100/125/95 HP)
    const sk = Object.fromEntries(SE.Skills.BUILTIN.concat(SE.Foes.SKILLS).map((s) => [s.id, s]));
    const party = [{ name: 'Farhan', hp: 100, spd: 12, attack: 'slash', skills: ['fireball', 'icespike', 'thunder'] }, { name: 'Nova', hp: 125, spd: 9, attack: 'slash', skills: ['heal'] }, { name: 'Maya', hp: 95, spd: 14, attack: 'arrow', skills: ['poisonrain'] }];
    for (let seed = 1; seed <= 10; seed++) {
      const b = SE.Battle.create({ party, enemies: us, skills: sk, seed }); let rounds = 0;
      while (!SE.Battle.winner(b) && rounds < 400) { const r = SE.Battle.begin(b); if (!r.skip && !r.ko) { const a = SE.Battle.ai(b, r.unit); SE.Battle.act(b, r.unit, a.skill, a.target); } SE.Battle.next(b); rounds++; }
      need(!!SE.Battle.winner(b), `roster ${R.id}, seed ${seed}: no winner after 400 turns`);
    }
  }
  for (const [what, fn, re] of [['unknown foe in a roster', () => SE.Foes.units(['naga-raja']), /unknown foe: naga-raja/], ['4 foes placed', () => SE.Foes.place([K, K, K, K]), /1 to 3 foes/]]) {
    let msg = ''; try { fn(); } catch (e) { msg = e.message; } foeMutations++; need(re.test(msg), `foe mutation "${what}" was not caught (${msg || 'accepted'})`);
  }
  // round A3, the boss line-ups: the boss alone in the middle slot; with its summons, they stand in the gap in front of it, clear
  // of its frame by BOSS_GAP px (it hides none of them, and a hero striking it stands on none of them) and of the party's front; every frame of every row (both phases) stays on the
  // 288x132 stage, and its damage numbers (rising 14 px, a crit 4 more) stay on it while A2 foes keep theirs where they were
  {
    const NG = SE.Foes.byId('naga-gua'), rsrc = rs, numOk = /return Math\.max\(20, V\.y - mk\.anchor\.y \+ mk\.top\.y - 16\); \}/.test(rsrc);
    const bossR = SE.Foes.ROSTERS.filter((r) => r.foes.includes('naga-gua'));
    need(bossR.map((r) => r.id).join() === 'naga,naga-p2' && bossR[1].phase === 2 && bossR[0].foes.length === 1 && bossR[1].foes.filter((id) => id === 'lendir-lumut').length === 2, 'boss line-ups: the boss alone, and phase 2 with its 2 Lendir');
    const bossErr = (list, at) => {
      const E = [], bi = list.indexOf(NG), b = SE.Foes.dims(NG.size), bx1 = at[bi][0] + (b.w >> 1);
      if (at[bi][0] !== SE.Foes.SPOTS[1][0] || at[bi][1] !== SE.Foes.SPOTS[1][1]) E.push(`boss not in the middle slot (${at[bi]})`);
      list.forEach((F, i) => { if (i === bi) return; const x0 = at[i][0] - (SE.Foes.dims(F.size).w >> 1); if (x0 < bx1 + SE.Foes.BOSS_GAP) E.push(`${F.id} at ${at[i]} is behind the boss or where a hero strikes it (its frame from ${x0}, the boss's to ${bx1})`); });
      return E;
    };
    for (const R of bossR) { const list = R.foes.map((id) => SE.Foes.byId(id)); for (const e of bossErr(list, SE.Foes.place(list))) fail(`roster ${R.id}: ${e}`); }
    foeMutations++; { const list = bossR[1].foes.map((id) => SE.Foes.byId(id)); need(bossErr(list, [[74, 80], [52, 102], [30, 124]]).length === 2, 'foe mutation "summons on the usual slots, behind the boss" was not caught'); }
    for (const R of SE.Foes.ROSTERS) R.foes.forEach((id, i) => {
      const F = SE.Foes.byId(id), [x, y] = SE.Foes.place(R.foes.map((q) => SE.Foes.byId(q)))[i], mk = SE.Foes.marks(F), ph = R.phase === 2 && SE.Foes.PHASE2[id] ? [1, 2] : [1];
      let top = 1e9; for (const [p, rph] of SE.Foes.rows(F)) if (ph.includes(rph)) SE.Foes.POSES[p].frames.forEach((_, f) => { top = Math.min(top, SE.Foes.poseBox(F, p, f).y0); });
      const raw = y - mk.anchor.y + mk.top.y - 16, ny = Math.max(20, raw);
      need(y + top >= 0 && x - (mk.w >> 1) >= 0 && x + (mk.w >> 1) <= BW && y + 2 <= BH, `roster ${R.id}: ${id} leaves the stage (top ${y + top})`);
      need(ny - 18 >= 0 && (F.family === 'serpent' || ny === raw), `roster ${R.id}: ${id}'s damage numbers leave the stage or moved (${raw} -> ${ny})`);
    });
    need(numOk, 'rpg-skills.js: a foe\'s damage numbers start at y 20 or lower');
    // phase 2 as the RPG Kit plays it (rpg-skills.js phase2Check after every act and turn start): never above half HP, once, at
    // speed 13 from the next round's order; the phase-2 line-up starts there (half HP, speed 13 in round 1)
    const skAll = Object.fromEntries(SE.Skills.BUILTIN.concat(SE.Foes.SKILLS).map((x) => [x.id, x]));
    const partyU = [{ name: 'Farhan', hp: 100, spd: 12, attack: 'slash', skills: ['fireball', 'icespike', 'thunder'] }, { name: 'Nova', hp: 125, spd: 9, attack: 'slash', skills: ['heal'] }, { name: 'Maya', hp: 95, spd: 14, attack: 'arrow', skills: ['poisonrain'] }];
    let entered = 0;
    const phaseErrors = (due) => {
      const E = [];
      for (let seed = 1; seed <= 10; seed++) {
        const b = SE.Battle.create({ party: partyU, enemies: SE.Foes.units(['naga-gua']), skills: skAll, seed }), boss = b.units.find((u) => u.foe);
        let n = 0, at = null, round = 0;
        const check = () => b.units.forEach((u) => { if (due(u)) { if (u.hp > u.maxHp / 2) E.push(`seed ${seed}: phase 2 at ${u.hp}/${u.maxHp}`); SE.Foes.enterPhase2(u); n++; at = b.round; } });
        while (!SE.Battle.winner(b) && round++ < 400) { const r = SE.Battle.begin(b); check(); if (!r.skip && !r.ko) { const a = SE.Battle.ai(b, r.unit); SE.Battle.act(b, r.unit, a.skill, a.target); check(); } SE.Battle.next(b); if (at != null && b.round > at && b.turn === 0 && boss.hp > 0 && boss.spd !== 13) E.push(`seed ${seed}: phase 2 speed not ${13}`); }
        if (boss.hp <= 0 || boss.hp <= boss.maxHp / 2) { if (n !== 1) E.push(`seed ${seed}: phase 2 entered ${n} times`); } else if (n) E.push(`seed ${seed}: phase 2 above half HP`);
        if (n) entered++;
      }
      return E;
    };
    for (const e of phaseErrors(SE.Foes.phase2Due)) fail(`boss battle ${e}`);
    need(entered >= 5, `boss battle: phase 2 reached in only ${entered} of 10 seeds`);
    foeMutations++; need(phaseErrors((u) => u.foe && u.phase !== 2 && u.hp > 0 && u.hp < u.maxHp).length > 0, 'foe mutation "phase 2 on the first hit" was not caught');
    need(/var p2 = roster && roster\.phase === 2;/.test(rsrc) && /if \(p2\) enemies\.forEach\(function \(e\) \{ var P = SE\.Foes\.PHASE2\[e\.foe\.id\]; if \(P\) e\.spd = P\.spd; \}\);/.test(rsrc) && (rsrc.match(/if \(roster\) phase2(Check|Shown)\(/g) || []).length === 3 && /!\(run\.hold > now\)/.test(rsrc), 'rpg-skills.js: phase 2 runs only in a foe roster, and the phase-2 line-up starts at speed 13');
    // a status on a foe: its overlay fitted to the foe's box (palette, deterministic, near the box), as well as tint and icon
    for (const F of SE.Foes.BUILTIN) { const mk = SE.Foes.marks(F); for (const id of SE.Status.list) SE.Status.STATUS[id].frames.forEach((_, f) => {
      const r = SE.Status.render(id, { marks: mk, frame: f }), r2 = SE.Status.render(id, { marks: mk, frame: f }); let n = 0, far = 0;
      offPalette(`foe status ${F.id}/${id}#${f}`, r.data, r.w, r.palette);
      for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3]) { n++; const x = (i / 4) % r.w, y = Math.floor(i / 4 / r.w); if (x < mk.box.x - 10 || x > mk.box.x + mk.box.w + 10 || y < mk.box.y - 10 || y > Math.max(mk.box.y + mk.box.h, mk.anchor.y) + 3) far++; }  // a flyer's ring and ice lie on the floor below it
      need(r.w === mk.w && r.h === mk.h && n >= 8 && !far && Buffer.from(r.data).equals(Buffer.from(r2.data)), `foe status ${F.id}/${id}#${f}: overlay missing, not deterministic or off its box (${n} px, ${far} far)`);
    }); }
    need(/sts\.forEach\(function \(id\) \{ g\.drawImage\(foeStatus\(U\.foe, id, /.test(rsrc), 'rpg-skills.js: a foe\'s status overlay is not drawn');
    // ... sized from the foe: on the boss the buff ring and the frost round the feet span most of its box (a character-sized
    // ring or stance would cover a third of it)
    { const mk = SE.Foes.marks(NG); for (const id of ['buff', 'freeze']) { let x0 = 1e9, x1 = -1; SE.Status.STATUS[id].frames.forEach((_, f) => { const r = SE.Status.render(id, { marks: mk, frame: f }); for (let y = mk.anchor.y - 1; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.data[(y * r.w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }); need(x1 - x0 + 1 >= 0.7 * mk.box.w, `foe status naga-gua/${id}: spans ${x1 - x0 + 1} px at its feet, not most of its ${mk.box.w} px box`); } }
    // render takes phase 1 or 2 only (a "2" string is refused, not drawn as phase 1), and a boss's pose box (strikeX) holds both
    // phases: its lit crown reaches higher in phase 2
    { let msg = ''; try { SE.Foes.render(NG, { pose: 'idle', frame: 0, phase: '2' }); } catch (e) { msg = e.message; } need(/phase must be 1 or 2/.test(msg), 'SE.Foes.render: phase "2" (a string) is not refused'); }
    { const pb = SE.Foes.poseBox(NG, 'idle'), a = SE.Foes.marks(NG).anchor; let y0 = 1e9; SE.Foes.POSES.idle.frames.forEach((_, f) => { const r = SE.Foes.render(NG, { pose: 'idle', frame: f, phase: 2 }); y0 = Math.min(y0, SE.Atlas.opaqueBox(r.data, r.w, r.h).y - a.y); }); need(pb.y0 <= y0, `SE.Foes.poseBox: the boss's idle box (top ${pb.y0}) leaves out its phase-2 crown (top ${y0})`); }
    // phase2Due: a knocked-out boss does not enter phase 2, and only a boss listed in PHASE2 itself does (not a key every object
    // inherits, even if something adds "at" to Object.prototype)
    need(!SE.Foes.phase2Due({ foe: NG, hp: 0, maxHp: 400 }) && SE.Foes.phase2Due({ foe: NG, hp: 200, maxHp: 400 }) && !SE.Foes.phase2Due({ foe: NG, hp: 200, maxHp: 400, phase: 2 }), 'SE.Foes.phase2Due: a knocked-out boss or one already in phase 2 enters phase 2');
    try { Object.prototype.at = 1; need(['constructor', 'toString', '__proto__'].every((id) => !SE.Foes.phase2Due({ foe: { id }, hp: 1, maxHp: 10 })), 'SE.Foes.phase2Due: an inherited key counts as a boss'); } finally { delete Object.prototype.at; }
    // the battle as the page plays it (scripts/battle-node.cjs runs rpg-skills.js in Node): on these seeds the boss reaches half HP
    // from a hit or from a burn/poison tick at its own turn start. The transition starts only once that HP is shown, the phase2
    // pose fills its whole time and no turn begins or acts until it is over; before it the boss draws phase-1 sprites, after it only "_p2"
    // ones (the turn-order head too, a serpent's from its front end)
    const BN = require('./scripts/battle-node.cjs'), P2T = SE.Foes.POSES.phase2.frames.reduce((a, b) => a + b, 0);
    const run1 = (H, draws, seed, each) => { const L = H.battle; L.at = 0; H.newBattle(seed); draws(); for (let t = 0; t <= 240000; t += 50) { L.at = t; L.redraw(); const f = H.fight(); each(t, f, draws()); if (f.run.step === 'over' && t - f.run.banner.at > 1000) return; } };
    const nagaKey = (d) => d.key && d.key.startsWith('foe|naga-gua|') && !/\|(s\||marks)/.test(d.key);
    {
      const { H, draws } = BN.load('?foes=naga');
      let reached = 0, ticked = 0;
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 22, 23, 25, 28, 33, 34, 41, 43, 59, 70, 77, 86, 99, 101, 105, 106, 112, 119]) {
        let p2 = null, bad = [];
        run1(H, draws, seed, (t, f, ds) => {
          const b = f.B.units.find((u) => u.foe), A = f.run.act, nk = ds.filter(nagaKey);
          if (!p2 && b.p2At > 0) { p2 = { at: t, p2At: b.p2At, act: A && f.run.step === 'act' ? A : null, turn: f.B.round + '/' + f.B.turn }; if (b.shown > b.maxHp / 2) bad.push(`transition at ${t} while it still shows ${b.shown}/${b.maxHp}`); if (!p2.act) ticked++; }
          if (!p2) { if (nk.some((d) => d.key.endsWith('|p2'))) bad.push(`phase-2 sprite at ${t} before phase 2`); return; }
          if (A && A.t0 > p2.at && A.t0 < p2.p2At + P2T) bad.push(`${A.unit.name} acts at ${A.t0}, during the transition (${p2.p2At}..${p2.p2At + P2T})`);
          if (t < p2.p2At + P2T && f.B.round + '/' + f.B.turn !== p2.turn) bad.push(`the next turn begins at ${t}, during the transition`);
          const scene = nk.filter((d) => d.args.length === 2);
          if (b.hp > 0 && t >= p2.p2At && t < p2.p2At + P2T && !scene.some((d) => d.key.startsWith('foe|naga-gua|phase2'))) bad.push(`no phase2 pose at ${t}`);
          if (t >= p2.p2At + P2T && nk.some((d) => !d.key.endsWith('|p2') && !d.key.startsWith('foe|naga-gua|phase2'))) bad.push(`phase-1 sprite at ${t} in phase 2 (${nk.map((d) => d.key).join(' ')})`);
          ds.filter((d) => nagaKey(d) && d.args.length === 8 && d.args[2] === 18).forEach((d) => { const r = d.img.r, [sx, sy] = d.args; let xm = -1; for (let y = sy; y < sy + 16; y++) for (let x = 0; x < r.w; x++) if (r.data[(y * r.w + x) * 4 + 3]) xm = Math.max(xm, x); if (xm >= sx + 18) bad.push(`turn-order head cut from x ${sx}, not its front end (x ${xm})`); });
        });
        if (p2) reached++;
        for (const e of [...new Set(bad)].slice(0, 3)) fail(`boss battle seed ${seed} (page): ${e}`);
      }
      need(reached >= 25 && ticked >= 3, `boss battle (page): phase 2 reached in ${reached} seeds, ${ticked} of them from a tick (want 25+ and 3+)`);
    }
    // the phase-2 line-up: the boss at half HP, phase 2 and speed 13 from the start, lit, no transition; a hero striking it in
    // melee stands on none of the living Lendir in front of it
    {
      const { H, draws } = BN.load('?foes=naga-p2'), mkL = SE.Foes.marks(SE.Foes.byId('lendir-lumut'));
      let melee = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const bad = [];
        run1(H, draws, seed, (t, f, ds) => {
          const b = f.B.units.find((u) => u.foe && u.foe.id === 'naga-gua'), A = f.run.act;
          if (t === 0 && (b.hp !== 200 || b.phase !== 2 || b.spd !== 13 || !ds.some((d) => nagaKey(d) && d.key.endsWith('|p2')) || ds.some((d) => nagaKey(d) && d.key.startsWith('foe|naga-gua|phase2')))) bad.push(`starts at ${b.hp}/${b.maxHp}, phase ${b.phase}, spd ${b.spd}, not lit or replaying its transition`);
          if (A && f.run.step === 'act' && A.unit.side === 'party' && A.tgt === b && A.stand !== A.home && A.state(t - A.t0).casterX === A.stand) {
            melee++; const hb = SE.Foes.heroBody(A.stand, A.caster.y);
            f.B.units.filter((u) => u.foe && u !== b && u.hp > 0).forEach((u) => { const x0 = u.view.x - mkL.anchor.x + mkL.box.x, y0 = u.view.y - mkL.anchor.y + mkL.box.y; if (hb.x1 >= x0 && hb.x0 <= x0 + mkL.box.w - 1 && hb.y1 >= y0 && hb.y0 <= y0 + mkL.box.h - 1) bad.push(`${A.unit.name} strikes the boss standing on ${u.name} (${A.stand},${A.caster.y})`); });
          }
        });
        for (const e of [...new Set(bad)].slice(0, 3)) fail(`boss phase-2 line-up seed ${seed} (page): ${e}`);
      }
      need(melee > 0, 'boss phase-2 line-up (page): no hero struck the boss in melee in 12 seeds');
    }
  }
  // a charging foe (round A2 fix): against each party slot it stops with its hit-frame body 2+ px short of the target's, never
  // nearer than its skill's own blink, and with no frame of its pose on another hero it shares 8+ rows with; a foe wider than a
  // character leaves a light trail (1 copy, alpha <= 0.3), a character-sized one the character trail. Each shown to catch the
  // old behaviour (stand at the skill's blink distance, three full copies)
  const PARTY = [[214, 80], [236, 102], [258, 124]];
  const strikeErrors = (F, strike) => {
    const E = [], sk = SE.Foes.skillById(F.skills.find((id) => (SE.Foes.skillById(id).moves || []).some((m) => m.do === 'blink'))), bl = sk.moves.find((m) => m.do === 'blink');
    const pb = SE.Foes.poseBox(F, sk.pose), hb = SE.Foes.poseBox(F, sk.pose, SE.Foes.POSES[sk.pose].hit);
    PARTY.forEach(([tx, ty], i) => {
      const others = PARTY.filter((_, j) => j !== i).map(([x, y]) => SE.Foes.heroBody(x, y)), tb = SE.Foes.heroBody(tx, ty);
      const x = strike(F, sk.pose, { x: tx, y: ty, half: 9 }, others, 1, bl.x);
      if (x > tx + bl.x) E.push(`${F.id} on p${i}: nearer than its skill's blink (${tx - x} < ${-bl.x})`);
      if (x + hb.x1 > tb.x0 - 2) E.push(`${F.id} on p${i}: its body reaches the target's (front ${x + hb.x1}, target from ${tb.x0})`);
      others.forEach((o) => { const rows = Math.min(ty + pb.y1, o.y1) - Math.max(ty + pb.y0, o.y0) + 1, cols = Math.min(x + pb.x1, o.x1) - Math.max(x + pb.x0, o.x0) + 1; if (rows >= 8 && cols > 0) E.push(`${F.id} on p${i}: covers another hero (${cols} columns, ${rows} rows)`); });
    });
    return E;
  };
  const chargers = SE.Foes.BUILTIN.filter((F) => F.skills.some((id) => (SE.Foes.skillById(id).moves || []).some((m) => m.do === 'blink')));
  need(chargers.length >= 5, 'foe strike: the charging foes are missing');
  for (const F of chargers) for (const e of strikeErrors(F, SE.Foes.strikeX)) fail(e);
  const GB = SE.Foes.byId('golem-batu-candi');
  foeMutations++; { const errs = strikeErrors(GB, (F, p, t, o, sg, dx) => t.x + dx * sg); need(errs.some((e) => /covers another hero/.test(e)) && errs.some((e) => /reaches the target/.test(e)), `foe mutation "golem strikes from its skill's blink distance" was not caught (${errs.join('; ') || 'no error'})`); }
  const trailErrors = (F, tr) => { const t = tr(F), wide = SE.Foes.dims(F.size).w > 32; return wide ? (!t || t.copies.length > 1 || t.copies.some((c) => c[2] > 0.3) || t.smear.some((x) => x[2] > 0.6) ? [`${F.id}: a wide foe's blink trail is not limited`] : []) : (t ? [`${F.id}: a character-sized foe should keep the character trail`] : []); };
  for (const F of SE.Foes.BUILTIN) for (const e of trailErrors(F, SE.Foes.trail)) fail(e);
  foeMutations++; need(trailErrors(GB, () => ({ smear: [[26, 5, 0.9], [17, 4, 0.7], [8, 3, 0.5]], copies: [[0.15, 2, 0.3], [0.4, 3, 0.45], [0.65, 4, 0.65]] })).length === 1, 'foe mutation "golem with the full character trail" was not caught');
  // and the battle uses them only for foes: a character's blink and trail are as before
  need(rs.includes("p.x = A.blinkX != null ? A.blinkX : A.target.x + m.x * A.sign;") && rs.includes("(tr ? tr.smear : [[26, 5, 0.9], [17, 4, 0.7], [8, 3, 0.5]])") && rs.includes("(tr ? tr.copies : [[0.15, 2, 0.3], [0.4, 3, 0.45], [0.65, 4, 0.65]])") && /var tr = A\.caster\.foe && /.test(rs) && /if \(bl\) this\.blinkX = /.test(rs) && /var bl = caster\.foe && /.test(rs), 'rpg-skills.js: the strike point and trail of foes must leave a character\'s blink and trail as they were');
  // the battle's default (no ?foes) draws as before: a character's numbers at y - 52, effects at y - 22, melee 22 px away
  // foe skills join a roster battle as "foe:<id>": a saved skill with a foe skill's id ("My Hantam" saved as hantam) is not
  // replaced in a roster battle, and without a roster the party menu hides nothing (as on main)
  need(rs.includes("m['foe:' + id] = FOE_SKILL[id]") && rs.includes("filter(function (id) { return id.indexOf('foe:') !== 0; })") && !/m\[id\] = FOE_SKILL\[id\]|!FOE_SKILL\[id\]/.test(rs) && SE.Foes.SKILLS.every((S) => SE.Skills.validate({ ...S, id: 'foe:' + S.id }).some((e) => e.startsWith('id:'))), 'rpg-skills.js: foe skills must sit under "foe:<id>" keys, apart from saved skills, and only those keys leave the party menu');
  // an area skill on allies plays and heals on every ally also when its caster is the first of them (the page's own Action)
  {
    const { H } = require('./scripts/battle-node.cjs').load(''), L = H.battle; H.newBattle(5);
    const { B, run } = H.fight(), p0 = B.units.find((x) => x.key === 'p0'); let act = null;
    SE.Skills.ELYVANE.forEach((S) => { B.skills[S.id] = S; }); p0.skills = ['kebangkitan']; p0.hp = p0.shown = 30;
    for (let t = 0; t < 60000 && !act; t += 50) { L.at = t; L.redraw(); p0.hp = run.act && run.act.unit === p0 ? p0.hp : 30; if (run.act && run.act.unit === p0) act = run.act; }
    need(!!act && act.S.id === 'kebangkitan' && act.tg.length >= 2 && act.fxAts.length === act.tg.length && act.tg.every((T) => T.hitAt.length === 2), `rpg-skills.js: kebangkitan cast by the first ally should play on every ally (${act ? `${act.S.id}: ${act.fxAts.length} effects on ${act.tg.length} targets` : 'never cast'})`);
  }
  // ELYVANE wave 2: with "Sheet effects" on, the battle offers the ults with the opt-ins (warriors cahaya, wizards kebangkitan)
  { const oc = /var OPT_CLASS = (\{.*\});/.exec(rs), cls = oc && JSON.parse(oc[1].replace(/'/g, '"').replace(/(\w+):/g, '"$1":'));
    need(rs.includes('var OPT = SE.Skills.OPTIN.concat(SE.Skills.ELYVANE);') && /OPT\.every\(/.test(rs) && /if \(on\) OPT\.forEach\(/.test(rs) && !!cls && cls.warrior.includes('cahaya') && cls.wizard.includes('kebangkitan'), 'rpg-skills.js: the battle does not offer cahaya / kebangkitan with "Sheet effects" on'); }
  need(/if \(r\.heal && !S\.damage\.power\)/.test(rs) && !SE.Skills.BUILTIN.concat(SE.Skills.OPTIN).some((s) => s.damage.kind === 'heal' && !s.damage.power), 'rpg-skills.js: a buff-only heal (power 0) should show its status, and no built-in skill may take that path');
  need(/function numY\(V\) \{ if \(!V\.foe\) return V\.y - 52;/.test(rs) && /if \(!V\.foe\) return \{ x: V\.x, y: V\.y - 22 \};/.test(rs) && /: 22;/.test(rs) && /<option value="">Heroes<\/option>/.test(fs.readFileSync(path.join(HERE, 'rpg.html'), 'utf8')), 'rpg-skills.js: the default battle path changed (numbers, effect point, melee gap or the Heroes default)');
  // preset mistakes are refused, naming the field
  const bad = (F, edit, re, what) => { const c = JSON.parse(JSON.stringify(F)); edit(c); const errs = SE.Foes.validate(c); need(errs.some((e) => re.test(e)), `foe preset "${what}" not refused by field name (${errs.join('; ') || 'no error'})`); };
  bad(L, (c) => { c.format = 'pixel-sprite-skill'; }, /^format:/, 'wrong format');
  bad(L, (c) => { c.version = 2; }, /^version:/, 'version 2');
  bad(L, (c) => { c.id = 'Lendir Lumut'; }, /^id:/, 'id with spaces');
  bad(L, (c) => { c.family = 'dragon'; }, /^family: "dragon" must be one of: blob, quadruped/, 'unknown family');
  bad(L, (c) => { c.size = '200x20'; }, /^size: 200x20/, 'size too big');
  bad(L, (c) => { c.size = 'big'; }, /^size: "big" must be "WxH"/, 'size not WxH');
  bad(B, (c) => { c.size = '32x24'; }, /^size: .*quadruped needs at least 40x28/, 'quadruped too small');
  bad(L, (c) => { c.element = 'mud'; }, /^element:/, 'unknown element');
  bad(L, (c) => { delete c.colors.body; }, /^colors\.body:/, 'colour missing');
  bad(L, (c) => { c.colors.fur = '#123456'; }, /^colors\.fur: unknown field/, 'unknown colour');
  bad(B, (c) => { c.colors.tusk = 'white'; }, /^colors\.tusk: "white" must be a colour/, 'colour not hex');
  bad(L, (c) => { c.parts.cap = 'hat'; }, /^parts\.cap: "hat" must be one of/, 'unknown part value');
  bad(B, (c) => { c.parts.wings = 'bat'; }, /^parts\.wings: unknown field/, 'unknown part');
  bad(B, (c) => { c.parts.crown = 'silver'; }, /^parts\.crown: "silver" must be one of: none, gold/, 'unknown crown');
  bad(L, (c) => { c.stats.hp = 0; }, /^stats\.hp:/, 'hp 0');
  bad(L, (c) => { c.stats.atk = 6; }, /^stats\.atk: unknown field/, 'atk in stats');
  bad(L, (c) => { c.poses = ['idle', 'attack', 'hurt']; }, /^poses: needs idle, hurt, ko \(missing ko\)/, 'ko missing');
  bad(L, (c) => { c.poses = ['idle', 'idle', 'hurt', 'ko', 'attack']; }, /^poses\[1\]: "idle" is listed twice/, 'pose twice');
  bad(L, (c) => { c.poses.push('walk'); }, /^poses\[4\]: "walk" must be one of/, 'unknown pose');
  bad(L, (c) => { c.poses.push('phase2'); }, /^poses\[4\]: a blob has no phase2 pose/, 'phase 2 on a blob');
  bad(N, (c) => { c.size = '64x56'; }, /^size: 64x56: the idle pose \(frame 2\) draws pixels on or past the frame edge/, 'boss too small for its idle');
  bad(N, (c) => { c.size = '80x64'; }, /^size: 80x64: the idle pose in phase 2 \(frame 2\) draws pixels on or past the frame edge/, 'boss too low for its lit crown');
  bad(N, (c) => { c.size = '80x72'; }, /^size: 80x72: the idle pose in phase 2 \(frame 2\) draws pixels on or past the frame edge/, 'boss whose phase-2 crown flames reach the top (phase 1 fits)');
  // names of Object.prototype members are refused by field, never read off the prototype (a TypeError before)
  bad(L, (c) => { c.family = 'constructor'; }, /^family: "constructor" must be one of/, 'family "constructor"');
  bad(L, (c) => { c.family = '__proto__'; }, /^family: "__proto__" must be one of/, 'family "__proto__"');
  bad(L, (c) => { c.parts = { toString: 'x' }; }, /^parts\.toString: unknown field/, 'parts.toString');
  bad(L, (c) => { c.element = 'constructor'; }, /^element: unknown element: constructor/, 'element "constructor"');
  // a pose the family has no frames for (a flyer has no cast): refused by field, never a TypeError from the renderer
  bad(SE.Foes.byId('kelelawar-gua'), (c) => { c.poses = ['idle', 'attack', 'cast', 'hurt', 'ko']; }, /^poses\[2\]: a flyer has no cast pose/, 'flyer with a cast pose');
  bad(SE.Foes.byId('kelelawar-gua'), (c) => { c.poses = ['idle', 'cast', 'hurt', 'ko']; c.skills = ['kulit-batu']; }, /^poses\[1\]: a flyer has no cast pose/, 'flyer with a cast pose and a cast skill');
  bad(J, (c) => { c.poses = ['idle', 'attack', 'hurt', 'ko']; }, /^skills\[0\]: semburan-spora uses the cast pose, which poses does not list/, 'skill pose missing');
  bad(L, (c) => { c.skills = []; }, /^skills:/, 'no skills');
  bad(L, (c) => { c.skills = ['gigit']; }, /^skills\[0\]: "gigit" is not a skill preset/, 'unknown skill');
  bad(L, (c) => { c.scale = 2; }, /^scale: unknown field/, 'unknown field');
  bad(L, (c) => { c.size = '032x24'; }, /^size: "032x24" must be "WxH"/, 'size with a leading zero');
  bad(L, (c) => { c.skills = ['tabrak', 'tabrak']; }, /^skills\[1\]: "tabrak" is listed twice/, 'skill twice');
  // the size has to hold every listed pose off the frame edge: a mushroom's spores (cast) and ko need height, a slime's squash width
  bad(J, (c) => { c.size = '32x28'; }, /^size: 32x28: the cast pose \(frame 3\) draws pixels on or past the frame edge/, 'mushroom too low for its spores');
  bad(J, (c) => { c.size = '32x29'; }, /^size: 32x29: the ko pose \(frame 3\) draws pixels on or past the frame edge/, 'mushroom too low for its ko');
  bad(L, (c) => { c.size = '31x24'; }, /^size: 31x24: the attack pose \(frame 0\) draws pixels on or past the frame edge/, 'slime too narrow for its attack');
  // larger is not always safer (the docs/reference.md examples): fit depends on width and height together and on the poses listed
  bad(L, (c) => { c.size = '35x96'; }, /^size: 35x96: the hurt pose \(frame 0\) draws pixels on or past the frame edge/, 'tall odd-width slime');
  bad(B, (c) => { c.size = '60x28'; c.poses.push('cast'); }, /^size: 60x28: the cast pose \(frame 2\) draws pixels on or past/, 'wide low quadruped with a cast');
  // and what it accepts really fits: every size around those limits is either refused or passes the frame rules; the boss's
  // are sizes the validator accepts next to refused ones (80x74, 86x74), so each is drawn in both phases, none skipped
  const bossFit = ['78x74', '80x75', '82x74', '84x74', '86x75', '96x80'];
  need(bossFit.every((size) => !SE.Foes.validate({ ...N, size }).length), `the boss sizes near its limit (${bossFit.join(', ')}) should all be accepted`);
  for (const [F, sizes] of [[J, ['32x26', '32x28', '32x29', '32x30', '24x30', '48x30']], [L, ['30x24', '31x24', '32x22', '33x24', '34x24']], [N, bossFit]]) for (const size of sizes) {
    const c = { ...F, size };
    if (!SE.Foes.validate(c).length) for (const e of foeErrors(c, R0(c))) fail(`accepted size ${size}: ${e}`); else checks++;
  }
  // --skills may not replace a foe's skill with another preset of the same id (the foe would export with a skill it was not checked with)
  { const T = SE.Foes.skillById('tabrak'); let msg = '';
    try { buildAll(SE.PRESETS.slice(0, 1), [], undefined, { tabrak: { ...T, pose: 'cast' } }, null, [L]); } catch (e) { msg = e.message; }
    need(/--skills: "tabrak" would replace the skill of foe lendir-lumut/.test(msg), `--skills over a foe skill should stop the export (${msg || 'accepted'})`);
    let ok = true; try { buildAll(SE.PRESETS.slice(0, 1), [], undefined, { tabrak: JSON.parse(JSON.stringify(T)) }, null, [L]); } catch (e) { ok = false; }
    need(ok, '--skills holding the same foe skill unchanged should be accepted'); }
  need(SE.Foes.validate(null).length === 1, 'foe preset: null refused');
  // their skill presets: valid, not built-in or opt-in (the battle and examples/skills.json stay as they were), pose and event fit the foe
  for (const S of SE.Foes.SKILLS) {
    need(SE.Skills.validate(S).length === 0 && !SE.Skills.byId(S.id), `foe skill ${S.id}: invalid, or also a hero skill`);
    need(SE.Foes.BUILTIN.some((f) => f.skills.includes(S.id)), `foe skill ${S.id}: no foe uses it`);
  }
  need(JSON.stringify(SE.Foes.SKILLS.find((s) => s.id === 'semburan-spora').effect.id) === '"poisonrain"' && SE.Foes.SKILLS.filter((s) => s.pose === 'attack' && s.target === 'enemy').every((s) => s.moves.map((m) => m.do).join() === 'blink,home'), 'foe skills: the attack-pose hits (Tabrak, Seruduk, Gigitan, Hantam) blink and go home, Semburan Spora is a poison rain');
  { const KB = SE.Foes.skillById('kulit-batu');
    need(KB.target === 'self' && KB.pose === 'cast' && KB.damage.kind === 'heal' && KB.damage.power === 0 && KB.status.id === 'buff' && KB.status.chance === 1 && !KB.moves && G.skills.includes('kulit-batu') && G.poses.includes('cast'), 'foe skill kulit-batu: a self buff cast by the golem'); }
  // Raungan (the elite): buff on itself and every living ally, kept in place (no dash), and it does that in a battle
  { const RG = SE.Foes.skillById('raungan'), raja = SE.Foes.byId('babi-hutan-raja');
    need(RG.target === 'ally' && RG.area && RG.damage.kind === 'heal' && RG.status.id === 'buff' && RG.status.chance === 1 && RG.moves.length === 1 && RG.moves[0].do === 'home' && raja.skills.includes('raungan'), 'foe skill raungan: an ally-area buff of the elite that stays home');
    const b = SE.Battle.create({ party: [{ name: 'P', hp: 100, spd: 1, attack: 'slash', skills: [] }], enemies: SE.Foes.units(['kelelawar-gua', 'babi-hutan-raja', 'kelelawar-gua']), skills: Object.fromEntries(SE.Skills.BUILTIN.concat(SE.Foes.SKILLS).map((s) => [s.id, s])), seed: 3 });
    const r = SE.Battle.act(b, 'e1', 'raungan', null);
    need(r.all.length === 3 && r.all.every((x) => x.status === 'buff') && b.units.filter((u) => u.side === 'enemy').every((u) => u.status.buff === 2), 'foe skill raungan: should buff the elite and both bats'); }
  // GDD v0.2 section 5 numbers, as given
  const GDD = { 'lendir-lumut': [30, 8, 6, '32x24'], 'jamur-racun': [35, 7, 4, '32x32'], 'babi-hutan': [60, 9, 14, '48x32'], 'babi-hutan-raja': [160, 11, 18, '64x40'], 'kelelawar-gua': [28, 15, 7, '32x32'], 'golem-batu-candi': [90, 5, 12, '48x48'], 'naga-gua': [400, 10, 20, '96x80'] };
  for (const [id, [hp, spd, power, size]] of Object.entries(GDD)) { const F = SE.Foes.byId(id); need(F && F.stats.hp === hp && F.stats.spd === spd && F.size === size && SE.Foes.skillById(F.skills[0]).damage.power === power, `foe ${id}: stats, size or power differ from the GDD`); }
  // examples/foes.json = the built-ins; --foes reads it, and a broken file stops with the field named
  const ex = path.join(HERE, 'skills/pixel-sprite-lab/examples/foes.json');
  need(JSON.stringify(JSON.parse(fs.readFileSync(ex, 'utf8'))) === JSON.stringify(SE.Foes.BUILTIN), 'examples/foes.json differs from SE.Foes.BUILTIN');
  need(JSON.stringify(loadFoes(ex)) === JSON.stringify(loadFoes('builtin')), '--foes examples/foes.json differs from --foes builtin');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-foes-')), bf = path.join(tmp, 'bad.json');
  for (const [body, re] of [[[{ ...L, size: '8x8' }], /\(lendir-lumut\): size: 8x8/], [[L, L], /duplicate foe id "lendir-lumut"/], [[{ ...SE.Foes.byId('kelelawar-gua'), poses: ['idle', 'attack', 'cast', 'hurt', 'ko'] }], /\(kelelawar-gua\): poses\[2\]: a flyer has no cast pose/], [[{ ...L, family: 'toString' }], /\(lendir-lumut\): family: "toString" must be one of/], [[{ ...L, poses: L.poses.concat('phase2') }], /\(lendir-lumut\): poses\[4\]: a blob has no phase2 pose/], [[{ ...SE.Foes.byId('naga-gua'), size: '64x56' }], /\(naga-gua\): size: 64x56: the idle pose/]]) {
    fs.writeFileSync(bf, JSON.stringify(body));
    let msg = ''; try { loadFoes(bf); } catch (e) { msg = e.message; }
    need(re.test(msg), `--foes: a broken file should be refused (${msg || 'accepted'})`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  // with --foes and --hitbox: every frame of a foe has its opaque box, the hit its damage area
  const hb = buildAll([], [], { hitbox: true }, null, null, [B]).manifest.foes['babi-hutan'].sizes['48x32'].animations;
  need(Object.values(hb).every((a) => a.frames.every((f) => f.hitbox && f.hitbox.w > 0)) && hb.attack_right.frames[2].events[0].hitbox.w > 0, 'foes --hitbox: frame or hit hitbox missing');
}

const { manifest, files } = buildAll();
validateManifest(manifest, (rel) => files[rel] && { w: files[rel].w, h: files[rel].h }, 'manifest (memory)', SE.PRESETS.length, false);
// the exported sheets themselves (the bytes the PNGs are encoded from) hold only palette colours
const sheetCheck = (fs2) => { for (const [rel, img] of Object.entries(fs2)) if (img.palette) offPalette(`sheet ${rel}`, img.data, img.w, img.palette); };
sheetCheck(files);
checks++; if (Object.keys(files).filter((k) => files[k].palette).length !== SE.PRESETS.length * 2 + DEFAULT_VFX.length * 2 + 2) fail('sheets without a palette');
// --hitbox (two characters to keep the run short): every frame has one, and the default manifest is much smaller
let hitboxRatio = 0;
{
  const two = SE.PRESETS.slice(0, 2), hb = buildAll(two, undefined, { hitbox: true }), plain = buildAll(two);
  validateManifest(hb.manifest, (rel) => hb.files[rel] && { w: hb.files[rel].w, h: hb.files[rel].h }, 'manifest --hitbox (memory)', 2, true);
  const size = (m) => JSON.stringify(m, null, 1).length;
  hitboxRatio = size(plain.manifest) / size(hb.manifest);
  checks++; if (hitboxRatio > 0.75) fail(`default manifest is ${(hitboxRatio * 100).toFixed(0)}% of the --hitbox one: hitboxes should be off by default`);
}
JSON.parse(JSON.stringify(manifest));
// --class: the manifest records class and weapon; a character with its own class keeps it
{
  const two = withClass([SE.PRESETS[0], { ...SE.PRESETS[1], class: 'archer' }], 'wizard'), m = buildAll(two, parseVfx('fire'));
  const [a, b] = Object.values(m.manifest.characters);
  validateManifest(buildAll(two.slice(0, 1), [], undefined, loadSkills('builtin')).manifest, (rel) => m.files[rel] && { w: m.files[rel].w, h: m.files[rel].h }, 'manifest --skills (memory)', 1, false);
  checks++; if (a.class !== 'wizard' || a.weapon !== 'staff' || b.class !== 'archer' || b.weapon !== 'bow') fail('--class: manifest class/weapon');
  validateManifest(m.manifest, (rel) => m.files[rel] && { w: m.files[rel].w, h: m.files[rel].h }, 'manifest --class (memory)', 2, false);
  sheetCheck(m.files);
}

// ELYVANE map P1a: the cave kit, the Lendir map walk, the leaders' attack in four directions, 1.10
let caveFrames = 0, caveMutations = 0, mapFrames = 0, manifestMutations = 0;
// leader frames in a sheet: pixels differing in the top 20 rows (head and shoulders), and the x centre of the opaque pixels
function leadPx(img, fr, x, y) { const i = ((fr.y + y) * img.w + fr.x + x) * 4; return img.data[i + 3] ? (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2] : -1; }
function leadDist(img, A, B) { let n = 0; for (let y = 0; y < 20; y++) for (let x = 0; x < A.w; x++) if (leadPx(img, A, x, y) !== leadPx(img, B, x, y)) n++; return n; }
function leadCx(img, fr) { let t = 0, n = 0; for (let y = 0; y < fr.h; y++) for (let x = 0; x < fr.w; x++) if (leadPx(img, fr, x, y) >= 0) { t += x; n++; } return t / n; }
// kit rules for one rendered cave item: r = SE.Env.render() result (palette = the ramps of the kit's materials)
function caveErrors(r) {
  const E = [], legal = new Set(r.palette.map((c) => (c[0] << 16) | (c[1] << 8) | c[2]));
  let off = 0, holes = 0, first = '';
  for (let i = 0; i < r.data.length; i += 4) {
    if (r.data[i + 3] !== 255) { holes++; continue; }
    const c = (r.data[i] << 16) | (r.data[i + 1] << 8) | r.data[i + 2];
    if (!legal.has(c) || MARKERS.has(c)) { if (!off++) first = ` (first #${c.toString(16).padStart(6, '0')} at ${(i / 4) % r.w},${Math.floor(i / 4 / r.w)})`; }
  }
  if (off) E.push(`${off} pixels that are not a ramp step of a cave material${first}`);
  if (holes) E.push(`${holes} pixels not fully opaque (a tile must cover its whole cell)`);
  if (r.oob) E.push(`${r.oob} pixels drawn outside the item`);
  if (r.w % 16 || r.h % 16) E.push(`size ${r.w}x${r.h} is not whole tiles`);
  if (r.anchor.x !== r.w >> 1 || r.anchor.y !== r.h - 1) E.push(`anchor ${r.anchor.x},${r.anchor.y} is not the bottom centre`);
  if (r.footprint && (r.footprint.w * 16 > r.w || r.footprint.h * 16 > r.h || r.footprint.w < 1 || r.footprint.h < 1)) E.push('footprint outside the item');
  return E;
}
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const K = SE.Env.kits.cave, sig = (r) => crypto.createHash('sha1').update(r.data).digest('hex');
  need(K && K.list.length >= 10 && K.list.every((id) => id.startsWith('cave_')) && K.list.every((id) => !SE.Env.list.includes(id)), 'cave kit: missing, ids without cave_, or items in the default list');
  for (const id of K.list) {
    const it = K.items[id];
    for (let f = 0; f < (it.frames || 1); f++) {
      caveFrames++;
      let r; try { r = SE.Env.render(id, f); } catch (e) { fail(`cave ${id}#${f}: error ${e.message}`); continue; }
      for (const e of caveErrors(r)) fail(`cave ${id}#${f}: ${e}`);
      palettePx += r.w * r.h;
    }
  }
  // what each kind of item must be: floors walkable, walls and closed doors block, open doors walkable, four sides each
  const st = (id) => K.items[id];
  for (const s of ['up', 'down', 'left', 'right']) {
    need(st(`cave_wall_${s}`) && st(`cave_wall_${s}`).footprint, `cave: wall ${s} missing or walkable`);
    for (const state of ['open', 'closed', 'sealed']) {
      const d = st(`cave_door_${s}_${state}`);
      need(d && d.side === s && d.state === state && (state === 'open') === !d.footprint && (state === 'sealed') === (d.frames === 4), `cave: door ${s} ${state} (side, state, footprint, frames)`);
    }
    // sealed: every frame differs from the others (it pulses) and from the closed door by a clear number of pixels
    const closed = SE.Env.render(`cave_door_${s}_closed`, 0), seal = [0, 1, 2, 3].map((f) => SE.Env.render(`cave_door_${s}_sealed`, f));
    need(new Set(seal.map(sig)).size === 4, `cave: sealed ${s} door frames are not all different`);
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) n++; return n; };
    need(seal.every((r) => diff(r, closed) >= 24), `cave: sealed ${s} door too close to the closed one (${Math.min(...seal.map((r) => diff(r, closed)))} px differ)`);
  }
  // east is west mirrored: every *_right item (wall, inner corners, doors) is nearer the mirror image of its *_left twin
  // than the twin itself (only the shading may differ: up to 8 px on doors and corners, a quarter of a wall, whose top speckle is
  // not symmetric), and a wall band's bright lip is on the edge that faces the room
  const pdiff = (a, b, mirror) => { let n = 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4, j = (y * a.w + (mirror ? a.w - 1 - x : x)) * 4; if (a.data[i] !== b.data[j] || a.data[i + 1] !== b.data[j + 1] || a.data[i + 2] !== b.data[j + 2]) n++; } return n; };
  for (const id of K.list.filter((i) => /_left/.test(i) && !/corner_out/.test(i))) for (let f = 0; f < (K.items[id].frames || 1); f++) {
    const A = SE.Env.render(id, f), B = SE.Env.render(id.replace('_left', '_right'), f), mi = pdiff(A, B, true), di = pdiff(A, B, false);
    need(A.w === B.w && A.h === B.h && mi < di && mi <= (/^cave_wall_/.test(id) ? (A.w * A.h) >> 2 : 8), `cave: ${id.replace('_left', '_right')}#${f} is not the mirror of ${id} (${mi} px off the mirror, ${di} off the copy)`);
  }
  const lum = (r, pts) => pts.reduce((t, [x, y]) => { const i = (y * r.w + x) * 4; return t + r.data[i] + r.data[i + 1] + r.data[i + 2]; }, 0);
  const col = (x) => [...Array(16)].map((_, y) => [x, y]), row = (y) => [...Array(16)].map((_, x) => [x, y]);
  for (const [s, near, far] of [['left', col(15), col(0)], ['right', col(0), col(15)], ['down', row(0), row(15)]]) {
    const r = SE.Env.render(`cave_wall_${s}`, 0);
    need(lum(r, near) > lum(r, far) * 1.15, `cave: wall ${s} has its lip on the wrong edge (the room side should be the bright one)`);
  }
  // the seal pulses: the frames' brightness rises to one peak and falls back, by a clear amount (not only the runes turning)
  for (const s of ['up', 'down', 'left', 'right']) {
    const L4 = [0, 1, 2, 3].map((f) => { const r = SE.Env.render(`cave_door_${s}_sealed`, f); return lum(r, [...Array(r.w * r.h)].map((_, i) => [i % r.w, Math.floor(i / r.w)])); });
    const turns = L4.filter((v, i) => Math.sign(v - L4[(i + 3) % 4]) !== Math.sign(L4[(i + 1) % 4] - v)).length;
    need(Math.max(...L4) - Math.min(...L4) >= Math.min(...L4) * 0.015 && L4.every((v, i) => v !== L4[(i + 1) % 4]) && turns === 2, `cave: sealed ${s} door does not pulse (brightness per frame ${L4.join(', ')})`);
  }
  for (const id of ['cave_floor_a', 'cave_floor_b']) need(st(id).footprint === null && !st(id).side, `cave: ${id} should be walkable`);
  // floors join in any mix: every variant's joints cross the edges at the same place (left/right row, top/bottom column)
  const J = Object.values(SE.EnvCave.FLOOR);
  need(J.every((j) => j.h.length === 16 && j.v.length === 16 && j.h[0] === J[0].h[0] && j.h[15] === J[0].h[0] && j.v[0] === J[0].v[0] && j.v[15] === J[0].v[0]), 'cave floors: joints do not meet at the tile edges');
  const ea = SE.Env.render('cave_floor_a', 0), eb = SE.Env.render('cave_floor_b', 0), px = (r, x, y) => r.data.slice((y * 16 + x) * 4, (y * 16 + x) * 4 + 3).join();
  need(px(ea, 0, J[0].h[0]) === px(eb, 0, J[0].h[0]) && px(ea, 15, J[0].h[0]) === px(eb, 15, J[0].h[0]) && px(ea, J[0].v[0], 0) === px(eb, J[0].v[0], 0), 'cave floors: joint pixels at the edges differ between a and b');
  // the sample room: known items, inside its 12x8 grid, the four sides closed by walls or doors
  const room = SE.EnvCave.sampleRoom();
  need(room.cols === 12 && room.rows === 8 && room.tiles.every((t) => K.items[t.id] && t.col >= 0 && t.row >= 0 && t.col * 16 + K.items[t.id].w <= 192 && (t.row + 1) * 16 <= 128 && (t.row + 1) * 16 - K.items[t.id].h >= 0), 'cave: sample room has unknown or misplaced items');
  need(['up', 'down', 'left', 'right'].every((s) => room.tiles.some((t) => K.items[t.id].side === s && K.items[t.id].state)) && room.tiles.some((t) => K.items[t.id].state === 'sealed'), 'cave: sample room should have a door on each side, one sealed');
  // each rule catches a render broken its own way, and the unbroken render passes
  const base = SE.Env.render('cave_wall_up', 0);
  need(caveErrors(base).length === 0, 'cave mutations: the unbroken wall fails');
  const mut = (fn) => { const c = { ...base, data: Uint8ClampedArray.from(base.data), anchor: { ...base.anchor }, footprint: base.footprint && { ...base.footprint } }; fn(c); return caveErrors(c); };
  const wall = SE.Env.render('wall', 0), tint = (c) => { const v = c.data; v[0] = (v[0] + 1) % 256; };
  for (const [what, fn, re] of [
    ['an off-ramp colour', tint, /not a ramp step/],
    ['a colour from another kit (office wall)', (c) => { c.data.set(wall.data.slice(40 * 4, 40 * 4 + 4), 8 * 4); }, /not a ramp step/],
    ['a debug marker colour', (c) => { c.data.set([255, 0, 255, 255], 20 * 4); c.palette = c.palette.concat([[255, 0, 255]]); }, /not a ramp step/],
    ['a transparent hole', (c) => { c.data[3] = 0; }, /not fully opaque/],
    ['a half-transparent pixel', (c) => { c.data[7] = 128; }, /not fully opaque/],
    ['pixels drawn outside', (c) => { c.oob = 3; }, /outside the item/],
    ['an anchor off the bottom centre', (c) => { c.anchor.y -= 2; }, /bottom centre/],
    ['a footprint larger than the item', (c) => { c.footprint.h = 3; }, /footprint outside/],
    ['a size that is not whole tiles', (c) => { c.w = 15; }, /whole tiles/]]) {
    const E = mut(fn); caveMutations++;
    need(E.some((e) => re.test(e)), `cave mutation not caught: ${what} (${E.join('; ') || 'no error'})`);
  }
  // map walks (Lendir Lumut since 1.10; chapter 1, 1.19: Jamur Racun, Babi Hutan): own rules on every frame of each sheet's poses
  need(SE.MapFoes.list.join() === 'lendir-lumut' && SE.MapFoes.chapter1.join() === 'jamur-racun,babi-hutan' && SE.MapFoes.all.join() === 'lendir-lumut,jamur-racun,babi-hutan' && SE.MapFoes.boss.join() === 'babi-hutan-raja' && SE.MapFoes.supports(SE.Foes.byId('babi-hutan-raja')), 'map foes: builtin = the Lendir, chapter1 = Jamur and Babi, all without the boss, boss = the Babi Hutan Raja (1.23)');
  // the Lendir's map sheet as it was on main before 1.19 (sha1 of its pixels), so the chapter 1 views cannot leak into it
  need(crypto.createHash('sha1').update(SE.MapFoes.buildSheet(SE.Foes.byId('lendir-lumut')).image.data).digest('hex').slice(0, 12) === 'ce7ee39624bd', 'map lendir: the sheet changed');
  for (const L of [...SE.MapFoes.all, ...SE.MapFoes.boss].map((id) => SE.Foes.byId(id))) {
  const { w, h } = SE.Foes.dims(L.size), blob = L.family === 'blob', nm = `map ${L.id}`;
  const top = (r) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (r.data[(y * w + x) * 4 + 3] === 255) return y; return h; };
  const EYE = new Set(SE.color.ramp(L.colors.eye).slice(1).map((c) => c.join()));
  const isEye = (d, i) => EYE.has(`${d[i]},${d[i + 1]},${d[i + 2]}`);
  const eyePx = (r) => { let n = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255 && isEye(r.data, i)) n++; return n; };
  for (const pose of Object.keys(SE.MapFoes.POSES)) for (const d of SE.MapFoes.DIRS) {
    const R = (f) => SE.Foes.render(L, { pose: `map_${pose}_${d}`, frame: f }), n = SE.MapFoes.POSES[pose].frames.length, sigs = new Set();
    for (let f = 0; f < n; f++) {
      const r = R(f), tag = `${nm} ${pose}_${d}#${f}`; mapFrames++;
      const legal = new Set(r.palette.map((c) => (c[0] << 16) | (c[1] << 8) | c[2]));
      let off = 0, edge = 0, feet = 0;
      for (let i = 0; i < r.data.length; i += 4) {
        const a = r.data[i + 3]; if (!a) continue;
        const c = (r.data[i] << 16) | (r.data[i + 1] << 8) | r.data[i + 2], x = (i / 4) % w, y = Math.floor(i / 4 / w);
        if (!((a === 255 ? legal.has(c) : c === SHADOW) && !MARKERS.has(c))) off++;
        if (a === 255 && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) edge++;
        if (a === 255 && y >= h - 4) feet++;
      }
      need(!off && !edge && !r.oob, `${tag}: ${off} off-palette, ${edge} on the frame edge, ${r.oob} outside`);
      need(r.w === w && r.h === h && r.anchor.x === w >> 1 && r.anchor.y === h - 2, `${tag}: size/anchor`);
      if (pose === 'idle' || f === 0 || f === 3 || !blob) need(feet > 0, `${tag}: feet not on the anchor`);
      need((d === 'up') === (eyePx(r) === 0), `${tag}: ${d === 'up' ? 'the back view shows a face' : 'no face'}`);
      sigs.add(crypto.createHash('sha1').update(r.data).digest('hex'));
    }
    need(sigs.size === n, `${nm} ${pose}_${d}: frames not all different`);
    if (pose === 'walk' && blob) need(top(R(0)) - top(R(2)) >= 4, `${nm} walk_${d}: the hop lifts it only ${top(R(0)) - top(R(2))} px`);
  }
  const side = (d) => crypto.createHash('sha1').update(SE.Foes.render(L, { pose: `map_walk_${d}`, frame: 1 }).data).digest('hex');
  need(new Set(SE.MapFoes.DIRS.map(side)).size === 4, `${nm}: the four directions should look different`);
  // walking left or right a blob leans the way it goes (down: in the middle); every foe's eyes sit on the side it faces
  const cx = (r, eyes) => { let t = 0, n = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255 && (!eyes || isEye(r.data, i))) { t += (i / 4) % w; n++; } return n ? t / n : NaN; };
  if (blob) for (const f of [1, 2]) {
    const W = (d) => SE.Foes.render(L, { pose: 'map_walk_' + d, frame: f }), base = cx(W('down'));
    need(cx(W('right')) - base >= 0.5 && base - cx(W('left')) >= 0.5, `${nm} walk#${f}: does not lean the way it walks (left ${(cx(W('left')) - base).toFixed(2)}, right ${(cx(W('right')) - base).toFixed(2)})`);
  }
  for (const pose of Object.keys(SE.MapFoes.POSES)) {
    const R = (d) => SE.Foes.render(L, { pose: `map_${pose}_${d}`, frame: 0 }), off = (d) => cx(R(d), true) - cx(R(d));
    need(off('right') >= 1.5 && off('left') <= -1.5 && Math.abs(off('down')) <= 1 && Math.abs(off('right') + off('left')) <= 1.2, `${nm} ${pose}: face on the wrong side or not mirrored (eyes off the body centre: left ${off('left').toFixed(2)}, down ${off('down').toFixed(2)}, right ${off('right').toFixed(2)})`);
  }
  // a quadruped's left is its right drawn on a mirrored plan: the same outline, mirrored, give or take a column
  if (!blob) for (const pose of Object.keys(SE.MapFoes.POSES)) {
    const a = (d) => { const r = SE.Foes.render(L, { pose: `map_${pose}_${d}`, frame: 0 }); return (x, y) => x >= 0 && x < w && r.data[(y * w + x) * 4 + 3] === 255; };
    const Lf = a('left'), Rt = a('right'); let diff = 0, all = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Rt(x, y)) { all++; if (!Lf(w - 1 - x, y) && !Lf(w - 2 - x, y) && !Lf(w - x, y)) diff++; }
    need(diff <= all * 0.02, `${nm} ${pose}: left is not the right view mirrored (${diff} of ${all} px)`);
  }
  const msh = SE.MapFoes.buildSheet(L);
  offPalette(`sheet map-foes/${L.id}`, msh.image.data, msh.image.w, msh.image.palette);
  need(msh.image.w === 4 * w && msh.image.h === 8 * h, `${nm}: sheet size`);
  }
  // battle foe sheets stay as they were on main (b81b6bd; naga-gua as #13 put it on main, ee287f0): pixels pinned, so the map
  // poses cannot leak into them
  const PIN = {
    'lendir-lumut': 'cac651aab9f83690', 'jamur-racun': '111c181453c07cbc', 'babi-hutan': '0555374eaff126f6', 'babi-hutan-raja': 'ef32594ef4cf2682',
    'kelelawar-gua': 'c4a03171c92ed6c9', 'golem-batu-candi': '6636d2754178ae9b', 'naga-gua': 'bbabc06541e03d0c',
    'golem-penjaga': '6a282d3cfb153774' };  // the floor-1 boss (wave 1, 1.12), pinned the same way
  for (const [id, want] of Object.entries(PIN)) {
    const sh = SE.Foes.buildSheet(SE.Foes.byId(id)), got = crypto.createHash('sha256').update(Buffer.from(sh.image.data)).digest('hex').slice(0, 16);
    need(got === want, `battle foe sheet ${id}: pixels changed (${got}, pinned ${want})`);
  }
  // leaders on the map swing in the way they face: attack_<dir> in the 32x48 sheet of each class, four frames, not empty, all
  // four directions different
  const rpg = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/rpg.json')).filter((c) => /^Farhan /.test(c.name));
  need(rpg.map((c) => c.class).sort().join() === 'archer,warrior,wizard', 'leaders: examples/rpg.json should hold the three Farhan classes');
  const lm = buildAll(rpg, []);
  for (const c of rpg) {
    const s = lm.manifest.characters[c.id].sizes['32x48'], img = lm.files[s.sheet], sigs = [];
    for (const d of SE.Poses.DIRS) {
      const a = s.animations[`attack_${d}`];
      need(a && a.frames.length === SE.Poses.POSES.attack.frames.length, `leader ${c.id}: attack_${d} missing`);
      if (!a) continue;
      let all = '';
      for (const fr of a.frames) {
        let op = 0; for (let y = fr.y; y < fr.y + fr.h; y++) for (let x = fr.x; x < fr.x + fr.w; x++) { const i = (y * img.w + x) * 4; if (img.data[i + 3] === 255) op++; all += img.data[i + 3] ? img.data[i] : '-'; }
        need(op >= 200, `leader ${c.id}: attack_${d} frame at ${fr.x},${fr.y} (nearly) empty (${op} px)`);
      }
      sigs.push(crypto.createHash('sha1').update(all).digest('hex'));
    }
    need(new Set(sigs).size === 4, `leader ${c.id}: attack frames the same in two directions`);
    // each direction is the right one: the wind-up and the recovery (frames 0 and 3; from the back, up, every frame) are nearest
    // the idle of the same direction (head and shoulders, top 20 rows); in the swing (1, 2) the body and the hit point move to the
    // side it faces, and the down hit lands lower in the frame than the up one
    const ds = (an, i) => SE.Poses.DIRS.map((e) => leadDist(img, an.frames[i], s.animations[`idle_${e}`].frames[0]));
    for (const d of SE.Poses.DIRS) {
      const a = s.animations[`attack_${d}`]; if (!a) continue;
      for (const i of d === 'up' ? [0, 1, 2, 3] : [0, 3]) {
        const D = ds(a, i), mine = D[SE.Poses.DIRS.indexOf(d)];
        need(D.every((v, k) => SE.Poses.DIRS[k] === d || v > mine), `leader ${c.id}: attack_${d}#${i} looks like another direction (to idle ${SE.Poses.DIRS.join('/')}: ${D.join('/')})`);
      }
      if (d === 'left' || d === 'right') {
        const sgn = d === 'right' ? 1 : -1, idle = leadCx(img, s.animations[`idle_${d}`].frames[0]), ev = a.frames.flatMap((fr) => fr.events || [])[0];
        need([1, 2].every((i) => (leadCx(img, a.frames[i]) - idle) * sgn >= 0.3) && ev && (ev.x - s.frameW / 2) * sgn > 4, `leader ${c.id}: attack_${d} swings to the wrong side`);
      }
    }
    const evY = (d) => { const e = (s.animations[`attack_${d}`] || { frames: [] }).frames.flatMap((fr) => fr.events || [])[0]; return e ? e.y : NaN; };
    need(evY('down') > evY('up'), `leader ${c.id}: the down swing does not land below the up one (hit y ${evY('down')}, ${evY('up')})`);
  }
  // the test above catches a sheet whose left and right swings trade places
  {
    const s = JSON.parse(JSON.stringify(lm.manifest.characters[rpg[0].id].sizes['32x48'])), img = lm.files[s.sheet];
    [s.animations.attack_left, s.animations.attack_right] = [s.animations.attack_right, s.animations.attack_left];
    const caught = ['left', 'right'].some((d) => { const D = SE.Poses.DIRS.map((e) => leadDist(img, s.animations[`attack_${d}`].frames[0], s.animations[`idle_${e}`].frames[0])); return !D.every((v, k) => SE.Poses.DIRS[k] === d || v > D[SE.Poses.DIRS.indexOf(d)]); });
    need(caught, 'leader attack mutation not caught: attack_left and attack_right swapped');
    // and, from the back, a swing frame taken from the front: attack_up frame 1 replaced by attack_down frame 1, each class
    for (const c of rpg) {
      const t = JSON.parse(JSON.stringify(lm.manifest.characters[c.id].sizes['32x48'])), im = lm.files[t.sheet];
      t.animations.attack_up.frames[1] = t.animations.attack_down.frames[1];
      const D = SE.Poses.DIRS.map((e) => leadDist(im, t.animations.attack_up.frames[1], t.animations[`idle_${e}`].frames[0]));
      need(!D.every((v, k) => SE.Poses.DIRS[k] === 'up' || v > D[SE.Poses.DIRS.indexOf('up')]), `leader attack mutation not caught: ${c.id} attack_up#1 drawn facing down`);
    }
  }
  // --env / --map-foes: refuse unknown names; write 1.10 only when used
  let threw = 0; try { parseEnvKits('cave,nope'); } catch (e) { threw++; } try { parseMapFoes('kelelawar-gua'); } catch (e) { threw++; } try { parseMapFoes('nope'); } catch (e) { threw++; } try { parseEnvKits(''); } catch (e) { threw++; }
  need(threw === 4, '--env/--map-foes: unknown or unsupported names should be refused');
  // names every object answers to are not kits, foes or items: refused with the field named, at parse time and in buildAll
  for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    let e1 = '', e2 = '', e3 = '', e4 = '';
    try { parseEnvKits(`cave,${name}`); } catch (e) { e1 = e.message; }
    try { buildAll([], [], undefined, null, null, null, [name]); } catch (e) { e2 = e.message; }
    try { parseMapFoes(name); } catch (e) { e3 = e.message; }
    try { SE.Env.render(name, 0); } catch (e) { e4 = e.message; }
    need(e1.startsWith(`--env: unknown kit "${name}"`) && e2.startsWith(`--env: unknown kit "${name}"`) && e3.startsWith(`--map-foes: unknown foe "${name}"`) && e4 === `unknown environment item: ${name}`,
      `--env/--map-foes ${name}: not refused with a clear message (${[e1, e2, e3, e4].map((e) => e || 'accepted').join('; ')})`);
  }
  need(buildAll([], []).manifest.minorVersion === 8 && !('envKits' in buildAll([], []).manifest), 'an export without --env/--map-foes should stay 1.8');
  // the 1.10 sample (Robin, --vfx fire, --env cave, --map-foes builtin): the current exporter writes exactly this
  const v110 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.10.json'), 'utf8'));
  const m = buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire'), undefined, null, null, null, parseEnvKits('cave'), parseMapFoes('builtin'));
  validateManifest(v110, (rel) => (m.files[rel] ? { w: m.files[rel].w, h: m.files[rel].h } : null), 'fixtures/manifest-v1.10.json', 1, false);
  need(v110.minorVersion === 10 && Object.keys(v110.envKits).join() === 'cave' && Object.keys(v110.mapFoes).join() === 'lendir-lumut' && v110.conventions.envKits && v110.conventions.mapFoes, 'fixtures/manifest-v1.10.json is not a 1.10 manifest with the cave kit and the Lendir');
  need(JSON.stringify(m.manifest) === JSON.stringify(v110), 'fixtures/manifest-v1.10.json differs from the current --env cave --map-foes export (regenerate it if the change is intended)');
  // the boss and the map together: 1.10 wins over 1.9, and the boss's phase 2 and conventions.foes stay as a 1.9 export has them
  {
    const robin = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1);
    const both = buildAll(robin, parseVfx('fire'), undefined, null, null, loadFoes('builtin'), parseEnvKits('cave'), parseMapFoes('builtin'));
    const boss = buildAll(robin, parseVfx('fire'), undefined, null, null, loadFoes('builtin')).manifest;
    need(boss.minorVersion === 9 && both.manifest.minorVersion === 10, `--foes with --env/--map-foes: minorVersion ${both.manifest.minorVersion} (boss alone ${boss.minorVersion}), should be 10 (9)`);
    need(JSON.stringify(both.manifest.foes) === JSON.stringify(boss.foes) && both.manifest.conventions.foes === boss.conventions.foes && both.manifest.foes['naga-gua'], '--foes with --env/--map-foes: the foes or conventions.foes differ from the 1.9 export');
    validateManifest(both.manifest, (rel) => both.files[rel] && { w: both.files[rel].w, h: both.files[rel].h }, 'manifest boss + map (memory)', 1, false);
  }
  // validateManifest on a broken 1.10 file: each break is reported (never a crash), the unbroken file passes
  const vErrors = (man) => { capture = []; try { validateManifest(man, (rel) => (m.files[rel] ? { w: m.files[rel].w, h: m.files[rel].h } : null), 'mutant', 1, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; };
  need(vErrors(v110).length === 0, 'manifest mutations: the unbroken 1.10 sample fails');
  const rekey = (o, from, to) => JSON.parse(JSON.stringify(o).split(`"${from}":`).join(`"${to}":`));
  for (const [what, fn, re] of [
    ['kit named constructor', (x) => rekey(x, 'cave', 'constructor'), /envKits constructor: unknown kit/],
    ['kit named __proto__', (x) => rekey(x, 'cave', '__proto__'), /envKits __proto__: unknown kit/],
    ['item named toString', (x) => rekey(x, 'cave_floor_a', 'toString'), /envKits cave(: items|\/toString: not an item)/],
    ['map pose constructor', (x) => { x.mapFoes['lendir-lumut'].animations.idle_down.pose = 'constructor'; return x; }, /idle_down: pose/],
    ['map pose __proto__', (x) => rekey(x, 'idle_up', '__proto__'), /mapFoes lendir-lumut: animations/],
    ['wall on the wrong side', (x) => { x.envKits.cave.items.cave_wall_left.side = 'right'; return x; }, /cave_wall_left: .*side or state/],
    ['side missing', (x) => { delete x.envKits.cave.items.cave_wall_up.side; return x; }, /cave_wall_up: .*side or state/],
    ['sealed door marked closed', (x) => { x.envKits.cave.items.cave_door_up_sealed.state = 'closed'; return x; }, /cave_door_up_sealed: .*side or state/],
    ['door with a made-up state', (x) => { x.envKits.cave.items.cave_door_left_open.state = 'ajar'; return x; }, /cave_door_left_open: .*side or state/],
    ['anchor one row up', (x) => { x.envKits.cave.items.cave_wall_up.anchor.y--; return x; }, /cave_wall_up: size or anchor/],
    ['anchor off centre', (x) => { x.envKits.cave.items.cave_door_down_closed.anchor.x = 0; return x; }, /cave_door_down_closed: size or anchor/],
    ['footprint smaller than the wall', (x) => { x.envKits.cave.items.cave_wall_up.footprint = { w: 1, h: 1 }; return x; }, /cave_wall_up: footprint/],
    ['open door that blocks', (x) => { x.envKits.cave.items.cave_door_up_open.footprint = { w: 2, h: 1 }; return x; }, /cave_door_up_open: footprint/],
    ['closed door you can walk through', (x) => { x.envKits.cave.items.cave_door_right_closed.footprint = null; return x; }, /cave_door_right_closed: footprint/],
    ['map anchor off the feet', (x) => { x.mapFoes['lendir-lumut'].anchor.y = 0; return x; }, /lendir-lumut: directions\/anchor/],
    ['a foe without a map walk', (x) => rekey(x, 'lendir-lumut', 'jamur-racun'), /mapFoes jamur-racun: version, size or sheet/],
    ['kit null', (x) => { x.envKits.cave = null; return x; }, /envKits cave: not an object/],
    ['envKits null', (x) => { x.envKits = null; return x; }, /envKits: not an object/],
    ['mapFoes null', (x) => { x.mapFoes = null; return x; }, /mapFoes: not an object/],
    ['mapFoes a list', (x) => { x.mapFoes = [x.mapFoes['lendir-lumut']]; return x; }, /mapFoes: not an object/],
    ['item null', (x) => { x.envKits.cave.items.cave_wall_up = null; return x; }, /cave_wall_up: not an item of the kit, or no frames/],
    ['item frame null', (x) => { x.envKits.cave.items.cave_door_up_sealed.frames[2] = null; return x; }, /cave_door_up_sealed: a frame is not an object/],
    ['map foe null', (x) => { x.mapFoes['lendir-lumut'] = null; return x; }, /mapFoes lendir-lumut: not an object/],
    ['map animation null', (x) => { x.mapFoes['lendir-lumut'].animations.walk_left = null; return x; }, /walk_left: pose, name, loop or frames/],
    ['map frame null', (x) => { x.mapFoes['lendir-lumut'].animations.walk_up.frames[1] = null; return x; }, /walk_up: rect\/duration/]]) {
    const E = vErrors(fn(JSON.parse(JSON.stringify(v110)))); manifestMutations++;
    need(E.length > 0 && !E.some((e) => e.startsWith('CRASH')) && E.some((e) => re.test(e)), `manifest mutation not caught: ${what} (${E.slice(0, 3).join('; ') || 'no error'})`);
  }
  sheetCheck(m.files);
  const { envKits: _e, mapFoes: _m, ...rest } = m.manifest, { envKits: _e2, mapFoes: _m2, ...conv } = rest.conventions;
  need(JSON.stringify({ ...rest, minorVersion: 8, conventions: conv }) === JSON.stringify(buildAll(loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1), parseVfx('fire')).manifest), '--env/--map-foes changed something outside envKits and mapFoes');
}

// Round B (1.11, --godot): the rock and the interactive objects of the cave kit, the Godot block, the sheet JSON copies, fx_sheet.gd
let propFrames = 0, propMutations = 0, godotMutations = 0;
// rules for one rendered cave rock or object (a prop: outlined, transparent around it, its own exact size)
function propErrors(r) {
  const E = [], legal = new Set(r.palette.map((c) => (c[0] << 16) | (c[1] << 8) | c[2]));
  let off = 0, soft = 0, op = 0;
  for (let i = 0; i < r.data.length; i += 4) {
    const a = r.data[i + 3]; if (!a) continue;
    if (a !== 255) { soft++; continue; }
    op++;
    const c = (r.data[i] << 16) | (r.data[i + 1] << 8) | r.data[i + 2];
    if (!legal.has(c) || MARKERS.has(c)) off++;
  }
  if (off) E.push(`${off} pixels that are not a ramp step of its materials`);
  if (soft) E.push(`${soft} half-transparent pixels`);
  if (op < 40) E.push(`only ${op} opaque pixels`);
  if (r.oob) E.push(`${r.oob} pixels drawn outside the item`);
  if (r.w % 16 || r.h % 8) E.push(`size ${r.w}x${r.h} is not whole tiles wide and half tiles high`);
  if (r.anchor.x !== r.w >> 1 || r.anchor.y !== r.h - 1) E.push(`anchor ${r.anchor.x},${r.anchor.y} is not the bottom centre`);
  if (!r.footprint || r.footprint.w * 16 > r.w || r.footprint.h * 16 > r.h || r.footprint.w < 1 || r.footprint.h < 1) E.push('footprint missing or outside the item');
  return E;
}
// a copied sheet JSON (export-sheet.mjs --fx-sheets) is the repo's JSON plus meta.spriteLab.at
function fxJsonErrors(id, text) {
  let j; try { j = JSON.parse(text); } catch (e) { return [`${id}: not JSON`]; }
  const want = JSON.parse(JSON.stringify(readSheet(id).json)), at = SE.VfxSheet.SHEETS[id].at || 'ground';
  const E = [];
  if (!j.meta || !j.meta.spriteLab || j.meta.spriteLab.at !== at) E.push(`${id}: meta.spriteLab.at ${j.meta && j.meta.spriteLab && j.meta.spriteLab.at} (should be ${at})`);
  want.meta.spriteLab.at = at;
  if (JSON.stringify(j) !== JSON.stringify(want)) E.push(`${id}: differs from fx-sheets/${id}.json beyond meta.spriteLab.at`);
  return E;
}
// docs/godot/fx_sheet.gd: load_sheet checks its input with push_error + return (release builds strip assert) and returns "at"
function gdErrors(text) {
  const body = (text.replace(/\r\n/g, '\n').split('static func load_sheet')[1] || '').split('\nstatic func')[0], E = [];
  if (!body) return ['no load_sheet'];
  if (/\bassert\s*\(/.test(body)) E.push('load_sheet still uses assert');
  if (!/if not \(parsed is Dictionary[^\n]*\):\n\t\tpush_error\([^\n]*\)\n\t\treturn \{\}/.test(body)) E.push('load_sheet: no push_error + return {} on a bad file');
  if (!/"at": str\(sl\.get\("at", ""\)\)/.test(body)) E.push('load_sheet: does not return "at"');
  return E;
}
// SpriteLab.vfx_name (src/view/sprite_lab.gd in the game): a built-in element as itself, a hex one as its lower-case hex
const vfxName = (vfx, el) => (own0(vfx, el) ? el : own0(vfx, el.replace(/^#/, '').toLowerCase()) ? el.replace(/^#/, '').toLowerCase() : null);
function own0(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const K = SE.Env.kits.cave, X = SE.EnvCave.extra;
  need(X.join() === 'cave_rock,cave_chest_closed,cave_chest_open,cave_chest_relic_closed,cave_chest_relic_open,cave_campfire_lit' && X.every((id) => !K.list.includes(id) && K.items[id].kind === 'prop'), 'cave props: rock and objects missing, or inside the kit atlas list (env-cave.png would change)');
  const R = (id, f = 0) => SE.Env.render(id, f), sig = (r) => crypto.createHash('sha1').update(r.data).digest('hex');
  for (const id of X) {
    const n = K.items[id].frames || 1, sigs = new Set();
    for (let f = 0; f < n; f++) { propFrames++; const r = R(id, f); for (const e of propErrors(r)) fail(`cave ${id}#${f}: ${e}`); palettePx += r.w * r.h; sigs.add(sig(r)); }
    need(sigs.size === n, `cave ${id}: frames not all different`);
    if (n > 1) need(K.items[id].ms && K.items[id].ms.length === n && K.items[id].ms.every((v) => v > 0), `cave ${id}: ms per frame`);
  }
  need(R('cave_rock').w === 16 && R('cave_rock').h === 32 && same0(K.items.cave_rock.footprint, { w: 1, h: 2 }), 'cave rock: 16x32 with a 1x2 footprint (the template obstacle)');
  for (const c of ['cave_chest', 'cave_chest_relic']) {
    need(K.items[`${c}_open`].hold && !K.items[`${c}_open`].loop && sig(R(`${c}_open`, 2)) !== sig(R(`${c}_closed`)), `${c}: opening should hold on an open frame unlike the closed one`);
  }
  need(sig(R('cave_chest_closed')) !== sig(R('cave_chest_relic_closed')), 'cave: the relic chest looks like the plain one');
  const fireRamp = new Set(SE.color.ramp('#e0704a').concat(SE.color.ramp('#ffd86b')).map((c) => c.join()));
  for (let f = 0; f < 4; f++) { const r = R('cave_campfire_lit', f); let n = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] && fireRamp.has(r.data.slice(i, i + 3).join())) n++; need(n >= 20, `cave campfire#${f}: only ${n} flame pixels`); }
  // each prop rule catches a render broken its own way
  const base = R('cave_chest_closed');
  need(propErrors(base).length === 0, 'prop mutations: the unbroken chest fails');
  const mut = (fn) => { const c = { ...base, data: Uint8ClampedArray.from(base.data), anchor: { ...base.anchor }, footprint: base.footprint && { ...base.footprint } }; fn(c); return propErrors(c); };
  const firstOp = [...Array(base.data.length / 4).keys()].find((i) => base.data[i * 4 + 3] === 255) * 4;
  for (const [what, fn, re] of [
    ['an off-ramp colour', (c) => { c.data[firstOp] = (c.data[firstOp] + 1) % 256; }, /not a ramp step/],
    ['a debug marker colour', (c) => { c.data.set([255, 0, 255, 255], firstOp); c.palette = c.palette.concat([[255, 0, 255]]); }, /not a ramp step/],
    ['a half-transparent pixel', (c) => { c.data[firstOp + 3] = 128; }, /half-transparent/],
    ['an empty render', (c) => { c.data.fill(0); }, /opaque pixels/],
    ['pixels drawn outside', (c) => { c.oob = 2; }, /outside the item/],
    ['an anchor off the bottom centre', (c) => { c.anchor.x += 1; }, /bottom centre/],
    ['no footprint', (c) => { c.footprint = null; }, /footprint missing/],
    ['a size off the grid', (c) => { c.w = 17; }, /whole tiles/]]) {
    const E = mut(fn); propMutations++;
    need(E.some((e) => re.test(e)), `prop mutation not caught: ${what} (${E.join('; ') || 'no error'})`);
  }
  // the copied sheet JSONs: every --fx-sheets export writes fx-sheets/<id>.json next to the PNG, the repo's JSON plus "at"
  const fx = buildAll([], [], undefined, null, parseFxSheets('all'));
  for (const id of SE.VfxSheet.spells) { const b = fx.sounds[`fx-sheets/${id}.json`]; need(!!b, `--fx-sheets: fx-sheets/${id}.json not copied`); if (b) for (const e of fxJsonErrors(id, b.toString('utf8'))) fail(`--fx-sheets copy ${e}`); }
  need(JSON.parse(fx.sounds['fx-sheets/black-hole.json']).meta.spriteLab.at === 'group' && JSON.parse(fx.sounds['fx-sheets/keris-batik.json']).meta.spriteLab.at === 'contact', '--fx-sheets copy: black-hole should be "group" and keris-batik "contact"');
  const bh = fx.sounds['fx-sheets/black-hole.json'].toString('utf8');
  for (const [what, text, re] of [
    ['at dropped', bh.replace(/,\s*"at": "group"/, ''), /at undefined/], ['at changed', bh.replace('"at": "group"', '"at": "ground"'), /should be group/],
    ['a frame moved', bh.replace('"x": 142', '"x": 143'), /beyond meta/], ['not JSON', bh.slice(0, -3), /not JSON/]]) {
    godotMutations++; const E = fxJsonErrors('black-hole', text);
    need(E.some((e) => re.test(e)), `sheet JSON copy mutation not caught: ${what} (${E.join('; ') || 'no error'})`);
  }
  // fx_sheet.gd: no assert in load_sheet, a plain check instead, and "at" returned
  const gd = fs.readFileSync(path.join(HERE, 'docs/godot/fx_sheet.gd'), 'utf8').replace(/\r\n/g, '\n'); // a Windows autocrlf checkout has CRLF; the mutations below match \n
  for (const e of gdErrors(gd)) fail(`docs/godot/fx_sheet.gd: ${e}`); checks++;
  for (const [what, text, re] of [
    ['assert back', gd.replace(/\tif not \(parsed[\s\S]*?return \{\}\n/, '\tassert(parsed is Dictionary, "not a sprite sheet JSON")\n'), /assert|push_error/],
    ['check without return', gd.replace(/\n\t\treturn \{\}\n/, '\n'), /push_error \+ return/], ['no at', gd.replace('"at": str(sl.get("at", "")), ', ''), /"at"/]]) {
    godotMutations++; const E = gdErrors(text);
    need(E.some((e) => re.test(e)), `fx_sheet.gd mutation not caught: ${what} (${E.join('; ') || 'no error'})`);
  }
  // hex elements: --vfx <hex>=#<hex> gives an effect sheet SpriteLab.vfx_name finds; --godot adds one for every skill element missing
  const presets = JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/skills.json'), 'utf8')).concat(JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/skills-sheets.json'), 'utf8')));
  const skills = Object.fromEntries(presets.map((p) => [p.id, p])), hex = [...new Set(presets.map((p) => p.element).filter((e) => e.startsWith('#')))];
  const listed = buildAll([], parseVfx(['fire', 'ice', 'electric', 'poison', 'light'].concat(hex.map((h) => `${h.slice(1)}=${h}`)).join(',')), undefined, skills).manifest;
  need(hex.length >= 6 && presets.every((p) => { const n = vfxName(listed.vfx, p.element); return n && (p.element.startsWith('#') ? listed.vfx[n].base === p.element.toLowerCase() : true) && listed.vfx[n].sizes['32x48'].sheet === `vfx-32x48/${n}.png`; }), '--vfx hex=#hex: a preset element without its effect sheet');
  const autoB = buildAll([], parseVfx('fire'), undefined, skills, null, loadFoes('builtin'), null, null, true), auto = autoB.manifest, plain = buildAll([], parseVfx('fire'), undefined, skills, null, loadFoes('builtin')).manifest;
  need(Object.values(auto.skills).every((s) => { const n = vfxName(auto.vfx, s.element); return n && auto.vfx[n].base === (SE.Vfx.ELEMENTS[s.element] ? SE.Vfx.ELEMENTS[s.element].base : s.element.toLowerCase()); }), '--godot: a skill element (presets and foes) without its effect sheet');
  need(Object.keys(plain.vfx).join() === 'fire', 'without --godot the effect sheets are only the ones --vfx names');
  // the boss on the Godot path: the 96x80 Naga sheet with its 11 animations (phase 2 "_p2" and the held "phase2_right")
  const naga = auto.foes['naga-gua'].sizes['96x80'];
  need(Object.keys(naga.animations).length === 11 && naga.animations.phase2_right.hold === true && Object.keys(naga.animations).filter((a) => a.includes('_p2_')).length === 5, `godot: the Naga should carry 11 animations, 5 in phase 2 and the held phase2_right (${Object.keys(naga.animations).join(', ')})`);

  // the 1.11 sample (Robin, --vfx fire, --fx-sheets keris-batik,black-hole, --map-foes builtin, --godot): the exporter writes exactly this
  const robin = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1);
  const g = buildAll(robin, parseVfx('fire'), undefined, null, parseFxSheets('keris-batik,black-hole'), null, null, parseMapFoes('builtin'), true);
  const size = (rel) => (g.files[rel] ? { w: g.files[rel].w, h: g.files[rel].h } : g.sounds[rel] && /\.png$/.test(rel) ? { w: g.sounds[rel].readUInt32BE(16), h: g.sounds[rel].readUInt32BE(20) } : null);
  const v111 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.11.json'), 'utf8'));
  validateManifest(v111, size, 'fixtures/manifest-v1.11.json', 1, false);
  validateManifest(g.manifest, size, 'manifest --godot (memory)', 1, false);
  need(v111.minorVersion === 11 && v111.env.cave && v111.status.icons && v111.godot && v111.mapFoes['lendir-lumut'].footprint, 'fixtures/manifest-v1.11.json is not a 1.11 manifest');
  need(JSON.stringify(g.manifest) === JSON.stringify(v111), 'fixtures/manifest-v1.11.json differs from the current --godot export (regenerate it if the change is intended)');
  validateManifest(auto, (rel) => autoB.files[rel] && { w: autoB.files[rel].w, h: autoB.files[rel].h }, 'manifest --godot with foes (memory)', 0, false);
  // every registry sheet with --godot, so "at" is checked on the sheets the fixture does not carry too
  const fxAll = buildAll([], [], undefined, null, parseFxSheets('all'), null, null, null, true);
  need(Object.keys(fxAll.manifest.fxSheets).join() === SE.VfxSheet.spells.join(), '--godot --fx-sheets all: a sheet missing');
  validateManifest(fxAll.manifest, (rel) => fxAll.sounds[rel] && /\.png$/.test(rel) ? { w: fxAll.sounds[rel].readUInt32BE(16), h: fxAll.sounds[rel].readUInt32BE(20) } : fxAll.files[rel] && { w: fxAll.files[rel].w, h: fxAll.files[rel].h }, 'manifest --godot --fx-sheets all (memory)', 0, false);
  // the pixels behind each name: a tile rect is the render of its item, an object frame the render of the agreed item
  // (a door the tile of that side and state, the others cave_<object>_<state>), an icon rect SE.Status.icon of that id
  const godotPixelErrors = (man, files) => {
    const E = [], C = man.env.cave, A = files['env-cave-godot.png'], S = files['status-icons.png'];
    const cut = (img, f) => { const o = new Uint8ClampedArray(f.w * f.h * 4); for (let j = 0; j < f.h; j++) o.set(img.data.subarray(((f.y + j) * img.w + f.x) * 4, ((f.y + j) * img.w + f.x + f.w) * 4), j * f.w * 4); return o; };
    const is = (img, f, r) => r.w === f.w && r.h === f.h && Buffer.compare(Buffer.from(cut(img, f)), Buffer.from(r.data)) === 0;
    for (const [n, t] of Object.entries(C.tiles)) if (!is(A, t, SE.Env.render(t.item, 0))) E.push(`env.cave tile ${n}: pixels are not ${t.item}`);
    for (const [o, ob] of Object.entries(C.objects)) for (const [st, s] of Object.entries(ob.states)) {
      const id = o.startsWith('door_') ? C.tiles[`${o}_${st}`].item : o === 'stairs_down' ? STAIRS_ITEM[st] : `cave_${o}_${st}`;
      C.animations[s.animation].frames.forEach((f, i) => { if (!is(A, f, SE.Env.render(id, i))) E.push(`env.cave object ${o}/${st}#${i}: pixels are not ${id}`); });
    }
    for (const [id, r] of Object.entries(man.status.icons.icons)) if (!is(S, r, SE.Status.icon(id))) E.push(`status.icons ${id}: pixels are not that icon`);
    return E;
  };
  for (const [tag, b] of [['--godot', g], ['--godot with foes', autoB], ['--godot --fx-sheets all', fxAll]]) for (const e of godotPixelErrors(b.manifest, b.files)) fail(`${tag}: ${e}`);
  checks++;
  const Cg = (x) => x.env.cave;
  for (const [what, fn, re] of [
    ['status icons rotated', (x) => { const I = x.status.icons.icons, ids = Object.keys(I), r0 = I[ids[0]]; ids.forEach((id, i) => { I[id] = I[ids[i + 1]] || r0; }); }, /status.icons \w+: pixels/],
    ['relic chest opening on the plain chest', (x) => { Cg(x).animations.chest_relic_open.frames = Cg(x).animations.chest_open.frames; }, /chest_relic\/open#0: pixels are not cave_chest_relic_open/],
    ['floor tiles swapped', (x) => { const t = Cg(x).tiles; [t.floor_a.x, t.floor_a.y, t.floor_b.x, t.floor_b.y] = [t.floor_b.x, t.floor_b.y, t.floor_a.x, t.floor_a.y]; }, /tile floor_a: pixels/],
    ['left door object opening on the right door', (x) => { Cg(x).animations.door_left_open.frames = Cg(x).animations.door_right_open.frames; }, /door_left\/open#0: pixels/]]) {
    const x = JSON.parse(JSON.stringify(g.manifest)); fn(x); godotMutations++;
    const E = godotPixelErrors(x, g.files);
    need(E.some((e) => re.test(e)), `godot pixel mutation not caught: ${what} (${E.slice(0, 2).join('; ') || 'no error'})`);
  }
  sheetCheck(g.files);
  offPalette('sheet env-cave-godot.png', g.files['env-cave-godot.png'].data, g.files['env-cave-godot.png'].w, g.files['env-cave-godot.png'].palette || [].concat(...K.list.concat(X).map((id) => R(id).palette)));
  // --godot only adds: without its keys the manifest is the same export without --godot, byte for byte, and the files too
  const ng = buildAll(robin, parseVfx('fire'), undefined, null, parseFxSheets('keris-batik,black-hole'), null, null, parseMapFoes('builtin'));
  const strip = (m) => { const x = JSON.parse(JSON.stringify(m)); delete x.godot; delete x.env.cave; delete x.status.icons; delete x.conventions.godot; x.minorVersion = 10; for (const f of Object.values(x.mapFoes)) delete f.footprint; for (const [id, f] of Object.entries(x.fxSheets)) if (f.at !== 'group') delete f.at; return JSON.stringify(x); };
  need(strip(g.manifest) === JSON.stringify(ng.manifest), '--godot changed something outside its own keys');
  need(Object.keys(g.files).filter((k) => !ng.files[k]).sort().join() === 'env-cave-godot.png,status-icons.png' && Object.keys(ng.files).every((k) => g.files[k] && Buffer.compare(Buffer.from(g.files[k].data), Buffer.from(ng.files[k].data)) === 0), '--godot: files other than env-cave-godot.png and status-icons.png added or changed');
  // the agreed format, written down: tiles and objects by name (also what docs/reference.md and SKILL.md list)
  need(GODOT_TILES.every((t) => own0(v111.env.cave.tiles, t)) && GODOT_OBJECTS.every((o) => own0(v111.env.cave.objects, o)), 'env.cave: an agreed tile or object name missing');
  // validateManifest on a broken 1.11 file: each break is reported (never a crash), the unbroken file passes
  const vE = (man) => { capture = []; try { validateManifest(man, size, 'mutant', 1, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; };
  need(vE(v111).length === 0, 'godot mutations: the unbroken 1.11 sample fails');
  const C = (x) => x.env.cave;
  for (const [what, fn, re] of [
    ['no godot block', (x) => { delete x.godot; return x; }, /1.11 without godot/],
    ['godot root absolute', (x) => { x.godot.root = 'D:/game/assets/sprite_lab/'; return x; }, /godot: root/],
    ['a 1.10 with godot data', (x) => { x.minorVersion = 10; return x; }, /godot: root, fps, textureFilter or version/],
    ['tile name missing', (x) => { delete C(x).tiles.rock; return x; }, /agreed names/],
    ['tile name extra', (x) => { C(x).tiles.lava = C(x).tiles.floor_a; return x; }, /agreed names/],
    ['inner corner on the outer item', (x) => { C(x).tiles.wall_corner_inner_ne.item = 'cave_corner_out_up_right'; return x; }, /wall_corner_inner_ne: item/],
    ['corners swapped nw/ne', (x) => { const t = C(x).tiles; [t.wall_corner_outer_nw, t.wall_corner_outer_ne] = [t.wall_corner_outer_ne, t.wall_corner_outer_nw]; return x; }, /wall_corner_outer_(nw|ne): item/],
    ['north wall on the south item', (x) => { C(x).tiles.wall_straight_n.item = 'cave_wall_down'; return x; }, /wall_straight_n: item/],
    ['door state wrong', (x) => { C(x).tiles.door_left_closed.item = 'cave_door_left_sealed'; return x; }, /door_left_closed: item/],
    ['rock as a wall', (x) => { C(x).tiles.rock.item = 'cave_wall_up'; return x; }, /tile rock: item/],
    ['tile outside the atlas', (x) => { C(x).tiles.floor_b.x = C(x).sheetW; return x; }, /floor_b: rect/],
    ['tile anchor off the feet', (x) => { C(x).tiles.rock.anchor.y = 16; return x; }, /tile rock: rect, anchor/],
    ['wall you can walk through', (x) => { C(x).tiles.wall_straight_w.footprint = null; return x; }, /wall_straight_w: rect, anchor or footprint/],
    ['sealed tile without its animation', (x) => { delete C(x).tiles.door_up_sealed.animation; return x; }, /door_up_sealed: animation/],
    ['tile over another', (x) => { C(x).tiles.floor_b.x = C(x).tiles.floor_a.x + 4; C(x).tiles.floor_b.y = C(x).tiles.floor_a.y; return x; }, /overlaps/],
    ['object missing', (x) => { delete C(x).objects.campfire; return x; }, /objects should be exactly/],
    ['object state missing', (x) => { delete C(x).objects.chest.states.open; return x; }, /object chest: unknown, states/],
    ['object anchor off', (x) => { C(x).objects.chest_relic.anchor.y = 3; return x; }, /chest_relic: unknown, states or anchor/],
    ['open door that blocks', (x) => { C(x).objects.door_up.states.open.footprint = { w: 2, h: 2 }; return x; }, /door_up\/open: footprint/],
    ['chest you can walk through', (x) => { C(x).objects.chest.states.closed.footprint = null; return x; }, /chest\/closed: footprint/],
    ['state on another animation', (x) => { C(x).objects.chest.states.open.animation = 'chest_closed'; return x; }, /chest\/open: animation/],
    ['chest opening loops', (x) => { C(x).animations.chest_open.loop = true; return x; }, /chest\/open: loop, hold/],
    ['seal that does not pulse', (x) => { C(x).animations.door_up_sealed.frames.length = 1; return x; }, /door_up\/sealed: loop, hold|door_up_sealed/],
    ['zero-length frame', (x) => { C(x).animations.chest_closed.frames[0].duration = 0; return x; }, /chest\/closed: frame rect or duration|godot import env.cave/],
    ['animation frame off the atlas', (x) => { C(x).animations.campfire_lit.frames[2].y = C(x).sheetH; return x; }, /campfire\/lit: frame rect|godot import env.cave/],
    ['unused animation', (x) => { C(x).animations.spare = C(x).animations.chest_closed; return x; }, /no object state uses/],
    ['cave null', (x) => { x.env.cave = null; return x; }, /env.cave: missing/],
    ['status icons missing', (x) => { delete x.status.icons; return x; }, /status.icons/],
    ['status icon not 7x7', (x) => { x.status.icons.icons.burn.w = 8; return x; }, /status.icons/],
    ['map foe box off the feet', (x) => { x.mapFoes['lendir-lumut'].footprint.y -= 1; return x; }, /lendir-lumut: footprint/],
    ['map foe box missing', (x) => { delete x.mapFoes['lendir-lumut'].footprint; return x; }, /lendir-lumut: footprint/],
    ['map foe box 3/4 high', (x) => { const b = x.mapFoes['lendir-lumut'].footprint; b.h += 2; b.y -= 2; return x; }, /lendir-lumut: footprint/],
    ['map foe box the frame wide', (x) => { const b = x.mapFoes['lendir-lumut'].footprint; b.w += 8; b.x -= 4; return x; }, /lendir-lumut: footprint/],
    ['door object missing', (x) => { delete C(x).objects.door_down; return x; }, /objects should be exactly/],
    ['door object extra', (x) => { C(x).objects.door_middle = C(x).objects.door_up; return x; }, /objects should be exactly/],
    ['contact sheet marked ground', (x) => { x.fxSheets['keris-batik'].at = 'ground'; return x; }, /keris-batik: at/],
    ['group sheet without at', (x) => { delete x.fxSheets['black-hole'].at; return x; }, /black-hole: at/],
    ['character frame that never shows', (x) => { x.characters.robin.sizes['32x48'].animations.walk_down.frames[1].duration = 0; return x; }, /rect\/duration|godot import characters/]]) {
    const E = vE(fn(JSON.parse(JSON.stringify(v111)))); godotMutations++;
    need(E.length > 0 && !E.some((e) => e.startsWith('CRASH')) && E.some((e) => re.test(e)), `godot manifest mutation not caught: ${what} (${E.slice(0, 3).join('; ') || 'no error'})`);
  }
  // and the other way: a 1.10 manifest carrying godot data is refused
  const v110 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.10.json'), 'utf8'));
  v110.mapFoes['lendir-lumut'].footprint = { x: 4, y: 7, w: 24, h: 16 }; godotMutations++;
  capture = []; try { validateManifest(v110, () => ({ w: 1e5, h: 1e5 }), 'mutant', 1, false); } catch (e) { capture.push('CRASH ' + e.message); }
  const E10 = capture; capture = null;
  need(E10.some((e) => /lendir-lumut: footprint/.test(e)), `godot manifest mutation not caught: a 1.10 map foe with a footprint (${E10.slice(0, 2).join('; ') || 'no error'})`);
  // --godot from the command line: refused with a value (exit 2, nothing written), accepted alone
  const cli = spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--godot', 'foo'], { cwd: os.tmpdir(), encoding: 'utf8' });
  need(cli.status === 2 && /Unknown or incomplete argument: foo/.test(cli.stderr), `--godot foo: should exit 2 (exit ${cli.status})`);
  let threw = 0; try { buildAll([], [], undefined, null, null, null, null, null, true); } catch (e) { threw++; }
  need(threw === 0 && buildAll([], [], undefined, null, null, null, null, null, true).manifest.minorVersion === 11 && buildAll([], []).manifest.minorVersion === 8, '--godot: 1.11 with it, 1.8 without');

  // ---------- ELYVANE wave 1 (1.12, GDD v0.5): stairs down (--godot --floors), level-up (a UI sheet), the floor boss Golem Penjaga ----------
  // the stairs: two 32x32 walkable tiles of the cave kit, outside env-cave.png and outside the 1.11 atlas; the kit rules on every
  // frame; the treads get darker going north (they go down); the glow has gold in every frame, the still one none
  const A = SE.EnvCave.added, goldSet = new Set(SE.color.ramp('#dcb44a').map((c) => c.join()));
  const goldPx = (r) => { let n = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255 && goldSet.has(r.data.slice(i, i + 3).join())) n++; return n; };
  // the five treads as drawn (rows from the south, x 5..26): mean lightness falls tread by tread going north
  const stairsErrors = (r) => {
    const T = [[24, 31], [19, 23], [15, 18], [12, 14], [9, 11]].map(([y0, y1]) => { let s = 0; for (let y = y0; y <= y1; y++) for (let x = 5; x < 27; x++) { const i = (y * r.w + x) * 4; s += r.data[i] + r.data[i + 1] + r.data[i + 2]; } return Math.round(s / ((y1 - y0 + 1) * 22)); });
    return T.every((v, k) => !k || v < T[k - 1]) && T[4] < T[0] * 0.7 ? [] : [`treads do not get darker going north (mean lightness south to north: ${T.join(', ')})`];
  };
  need(A.join() === 'cave_stairs_down,cave_stairs_down_glow' && A.every((id) => !K.list.includes(id) && !X.includes(id) && K.items[id].kind === 'tile' && K.items[id].footprint === null && K.items[id].w === 32 && K.items[id].h === 32), 'stairs: two 32x32 walkable tiles outside env-cave.png and the 1.11 atlas');
  for (const id of A) {
    const n = K.items[id].frames || 1, sigs = new Set();
    for (let f = 0; f < n; f++) {
      const r = R(id, f); caveFrames++; palettePx += r.w * r.h; sigs.add(sig(r));
      for (const e of caveErrors(r).concat(n > 1 ? [] : stairsErrors(r))) fail(`cave ${id}#${f}: ${e}`);  // the glow's gold motes may sit on any tread
      if (n > 1) need(goldPx(r) >= 10, `cave ${id}#${f}: only ${goldPx(r)} gold glow pixels`);
    }
    need(sigs.size === n, `cave ${id}: frames not all different`);
  }
  need(goldPx(R('cave_stairs_down')) === 0 && K.items.cave_stairs_down_glow.frames === 4 && K.items.cave_stairs_down_glow.ms.length === 4 && K.items.cave_stairs_down_glow.ms.every((v) => v > 0), 'stairs: the still one has no glow, the glow one 4 timed frames');
  // the stairs pixels, every frame in order, pinned like the foe sheets (the rules above do not see a reordered glow)
  { const h = crypto.createHash('sha256'); for (const [id, n] of [['cave_stairs_down', 1], ['cave_stairs_down_glow', 4]]) for (let f = 0; f < n; f++) h.update(Buffer.from(R(id, f).data));
    const got = h.digest('hex').slice(0, 16); need(got === '09f3b3916f639274', `stairs: pixels changed (${got}, pinned 09f3b3916f639274; every frame in order)`); }
  let w1Mutations = 0;
  {
    const r = R('cave_stairs_down'), c = { ...r, data: Uint8ClampedArray.from(r.data) };
    for (let y = 0; y < r.h; y++) c.data.set(r.data.subarray((r.h - 1 - y) * r.w * 4, (r.h - y) * r.w * 4), y * r.w * 4);
    w1Mutations++; need(stairsErrors(c).length > 0, 'stairs mutation not caught: treads going up (flipped)');
  }
  // the floor bosses (GDD v0.5): Golem Penjaga new and opt-in by id, kept out of BUILTIN; Babi Hutan Raja and the Naga the built-in
  // ones, unchanged (pinned above). A floor boss reads as one: clearly bigger than the foe it is drawn from, gold in every frame
  const GP = SE.Foes.byId('golem-penjaga'), GB = SE.Foes.byId('golem-batu-candi'), crown = new Set(SE.color.ramp('#e8c25a').map((c) => c.join()));
  const bossErrors = (F, base) => {
    const E = [], box = (G) => { const r = SE.Foes.render(G, { pose: 'idle', frame: 0 }); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < r.w * r.h; i++) if (r.data[i * 4 + 3] === 255) { const x = i % r.w, y = (i - x) / r.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return (x1 - x0 + 1) * (y1 - y0 + 1); };
    if (box(F) < 1.5 * box(base)) E.push(`${F.id}: idle not clearly bigger than ${base.id} (${box(F)} vs ${box(base)} px box)`);
    for (const p of F.poses) SE.Foes.POSES[p].frames.forEach((_, f) => {
      const r = SE.Foes.render(F, { pose: p, frame: f }); let g = 0;
      for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255 && crown.has(r.data.slice(i, i + 3).join())) g++;
      if (g < 12) E.push(`${F.id}/${p}#${f}: ${g} gold crown px (a floor boss wears gold)`);
    });
    return E;
  };
  need(SE.Foes.FLOOR_BOSSES.join() === 'golem-penjaga,babi-hutan-raja,naga-gua' && SE.Foes.FLOOR_BOSSES.every((id) => SE.Foes.byId(id)), 'floor bosses: the three GDD v0.5 ids, each a foe');
  need(!!GP && SE.Foes.BOSSES.map((f) => f.id).join() === 'golem-penjaga' && !SE.Foes.list.includes('golem-penjaga') && SE.Foes.list.length === 7, 'golem-penjaga: a floor boss kept out of BUILTIN (--foes builtin, the battle and the bestiary stay)');
  for (const e of bossErrors(GP, GB)) fail(e);
  for (const [what, G2, re] of [['boss at the base size', { ...GP, size: '48x48' }, /not clearly bigger/], ['boss without its crown', { ...GP, parts: { ...GP.parts, crown: 'none' } }, /gold crown px/]]) {
    w1Mutations++; const E = bossErrors(G2, GB);
    need(E.some((e) => re.test(e)), `boss mutation not caught: ${what} (${E.slice(0, 2).join('; ') || 'no error'})`);
  }
  // --foes: a list of "builtin" and ids (floor bosses too); anything else is a file name
  need(loadFoes('builtin,golem-penjaga').map((f) => f.id).join() === SE.Foes.list.concat('golem-penjaga').join() && loadFoes('golem-penjaga,golem-penjaga').length === 1 && foeIds('lendir-lumut,nope') === null && foeIds('builtin').length === SE.Foes.list.length, '--foes: a list of built-in ids, floor bosses and "builtin"');
  threw = 0; try { loadFoes('golem-penjaga,nope'); } catch (e) { threw = /^--foes: /.test(e.message) ? 1 : 2; }
  need(threw === 1, '--foes with an unknown id: read as a file and refused');
  // level-up: a UI sheet, exported only by name (--fx-sheets all is as before), no hit
  const LU = SE.VfxSheet.SHEETS['level-up'];
  need(!!LU && LU.ui === true && LU.skill === null && LU.hit === null && SE.VfxSheet.list.includes('level-up') && !SE.VfxSheet.spells.includes('level-up') && !parseFxSheets('all').includes('level-up') && parseFxSheets('level-up').join() === 'level-up', 'level-up: a UI sheet, named only (not in "all")');
  {
    const s = readSheet('level-up'), c = { ...s, json: JSON.parse(JSON.stringify(s.json)) }; c.json.frames[4].events = [{ type: 'impact', x: 2, y: 2 }]; w1Mutations++;
    need(checkSheet(c, null).some((e) => /UI sheet/.test(e)), 'fx-sheets mutation "level-up with a hit" was not caught');
  }
  // 1.12 only when asked: each new asset alone writes 12, an export without them stays what it was
  need(buildAll([], [], undefined, null, parseFxSheets('level-up')).manifest.minorVersion === 12 && buildAll([], [], undefined, null, null, loadFoes('golem-penjaga')).manifest.minorVersion === 12
    && buildAll([], [], undefined, null, null, loadFoes('builtin')).manifest.minorVersion === 9 && buildAll([], [], undefined, null, parseFxSheets('all')).manifest.minorVersion === 8, '1.12 with level-up or a floor boss, the old version without');
  // a floor boss from a file is the same foe as by id, so the same 1.12 manifest (the version goes by id, not by object)
  { const bd = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-boss-')), bf2 = path.join(bd, 'boss.json'); fs.writeFileSync(bf2, JSON.stringify([GP]));
    const byFile = buildAll([], [], undefined, null, null, loadFoes(bf2)).manifest, byId = buildAll([], [], undefined, null, null, loadFoes('golem-penjaga')).manifest;
    fs.rmSync(bd, { recursive: true, force: true });
    need(byFile.minorVersion === 12 && JSON.stringify(byFile) === JSON.stringify(byId), `--foes file.json with golem-penjaga: not the manifest --foes golem-penjaga writes (minorVersion ${byFile.minorVersion})`); }
  threw = 0; try { buildAll([], [], undefined, null, null, null, null, null, false, true); } catch (e) { threw = /--floors needs --godot/.test(e.message) ? 1 : 2; }
  const fOut = path.join(os.tmpdir(), `psl-floors-${process.pid}`), fcli = spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--floors', '--vfx', 'none', '--out', fOut], { cwd: os.tmpdir(), encoding: 'utf8' });
  need(threw === 1 && fcli.status === 1 && /--floors needs --godot/.test(fcli.stderr) && !fs.existsSync(fOut), `--floors without --godot: refused (exit 1), nothing written (exit ${fcli.status})`);
  // --floors only adds: the 1.11 sample's command with --floors is that sample plus its own keys, and env-cave-godot.png is the
  // 1.11 atlas byte for byte with the stairs strip below it; every other file the same
  const g12 = buildAll(robin, parseVfx('fire'), undefined, null, parseFxSheets('keris-batik,black-hole'), null, null, parseMapFoes('builtin'), true, true);
  const strip12 = (m) => { const x = JSON.parse(JSON.stringify(m)), Cx = x.env.cave; delete x.godot.floors; delete x.conventions.floors; x.minorVersion = 11; for (const n of GODOT_STAIRS) delete Cx.tiles[n]; delete Cx.objects.stairs_down; for (const n of Object.keys(Cx.animations)) if (n.startsWith('stairs_down_')) delete Cx.animations[n]; Cx.sheetH = v111.env.cave.sheetH; return JSON.stringify(x); };
  need(g12.manifest.minorVersion === 12 && g12.manifest.godot.floors === true && strip12(g12.manifest) === JSON.stringify(v111), '--floors changed something outside its own keys (the 1.11 sample + stairs, godot.floors, conventions.floors)');
  const A11 = g.files['env-cave-godot.png'], A12 = g12.files['env-cave-godot.png'];
  need(A12.w === A11.w && A12.h === A11.h + 32 && Buffer.compare(Buffer.from(A12.data.subarray(0, A11.data.length)), Buffer.from(A11.data)) === 0, '--floors: the 1.11 atlas is not the top of env-cave-godot.png byte for byte (a 1.11 rect moved)');
  need(Object.keys(g12.files).join() === Object.keys(g.files).join() && Object.keys(g.files).every((k) => k === 'env-cave-godot.png' || Buffer.compare(Buffer.from(g12.files[k].data), Buffer.from(g.files[k].data)) === 0), '--floors: a file other than env-cave-godot.png changed');
  // the 1.12 sample (Robin, --vfx fire, --fx-sheets keris-batik,black-hole,level-up, --foes golem-penjaga,babi-hutan-raja, --map-foes
  // builtin, --godot --floors): the exporter writes exactly this; names, pixels behind them and the foe boxes checked
  const w1 = buildAll(robin, parseVfx('fire'), undefined, null, parseFxSheets('keris-batik,black-hole,level-up'), loadFoes('golem-penjaga,babi-hutan-raja'), null, parseMapFoes('builtin'), true, true);
  const size12 = (rel) => (w1.files[rel] ? { w: w1.files[rel].w, h: w1.files[rel].h } : w1.sounds[rel] && /\.png$/.test(rel) ? { w: w1.sounds[rel].readUInt32BE(16), h: w1.sounds[rel].readUInt32BE(20) } : null);
  const v112 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.12.json'), 'utf8'));
  validateManifest(v112, size12, 'fixtures/manifest-v1.12.json', 1, false);
  need(v112.minorVersion === 12 && v112.godot.floors === true && !!v112.env.cave.tiles.stairs_down && !!v112.fxSheets['level-up'] && !!v112.foes['golem-penjaga'].sizes['64x64'].footprint, 'fixtures/manifest-v1.12.json is not a 1.12 manifest with the stairs, level-up and the boss');
  need(JSON.stringify(w1.manifest) === JSON.stringify(v112), 'fixtures/manifest-v1.12.json differs from the current export (regenerate it if the change is intended)');
  // a foe's box: as wide as the opaque pixels of its idle frame 0 in the exported sheet, a third of their height, on the anchor row
  const footErrors = (man, files) => {
    const E = [];
    for (const [id, f] of Object.entries(man.foes || {})) for (const s of Object.values(f.sizes)) {
      const img = files[s.sheet], fr = s.animations.idle_right.frames[0]; let x0 = 1e9, x1 = -1, y0 = 1e9;
      for (let y = 0; y < fr.h; y++) for (let x = 0; x < fr.w; x++) if (img.data[((fr.y + y) * img.w + fr.x + x) * 4 + 3] === 255) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
      const h = Math.round((s.anchor.y + 1 - y0) / 3);
      if (!same0(s.footprint, { x: x0, y: s.anchor.y + 1 - h, w: x1 - x0 + 1, h })) E.push(`foe ${id}: footprint ${JSON.stringify(s.footprint)} is not the idle frame's box on the feet`);
    }
    return E;
  };
  for (const e of godotPixelErrors(w1.manifest, w1.files).concat(footErrors(w1.manifest, w1.files))) fail(`--godot --floors: ${e}`);
  checks++;
  sheetCheck(w1.files);
  for (const e of fxJsonErrors('level-up', w1.sounds['fx-sheets/level-up.json'].toString('utf8'))) fail(`--fx-sheets copy ${e}`);
  // each 1.12 rule catches a sample broken its own way (never a crash); the unbroken sample passes
  const vE12 = (man, sz = size12) => { capture = []; try { validateManifest(man, sz, 'mutant', 1, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; };
  need(vE12(v112).length === 0, 'wave-1 mutations: the unbroken 1.12 sample fails');
  const C12 = (x) => x.env.cave;
  for (const [what, fn, re] of [
    ['stairs tile missing', (x) => { delete C12(x).tiles.stairs_down; }, /agreed names/],
    ['stairs that block', (x) => { C12(x).tiles.stairs_down.footprint = { w: 2, h: 2 }; }, /stairs_down: rect, anchor or footprint/],
    ['glow tile on the still item', (x) => { C12(x).tiles.stairs_down_glow.item = 'cave_stairs_down'; }, /stairs_down_glow: item/],
    ['stairs object that blocks', (x) => { C12(x).objects.stairs_down.states.still.footprint = { w: 1, h: 1 }; }, /stairs_down\/still: footprint/],
    ['glow that does not loop', (x) => { C12(x).animations.stairs_down_glow.loop = false; }, /stairs_down\/glow: loop/],
    ['stairs object missing', (x) => { delete C12(x).objects.stairs_down; }, /objects should be exactly/],
    ['floors in a 1.11', (x) => { x.minorVersion = 11; }, /godot: root, fps, textureFilter or version/],
    ['floors flag dropped', (x) => { delete x.godot.floors; }, /agreed names/],
    ['conventions.floors dropped', (x) => { delete x.conventions.floors; }, /conventions\.floors/],
    ['level-up with a hit', (x) => { x.fxSheets['level-up'].frames[4].events = [{ type: 'impact', x: 2, y: 2 }]; }, /level-up: a UI sheet/],
    ['level-up with a skill', (x) => { x.fxSheets['level-up'].skill = 'heal'; }, /level-up: a UI sheet/],
    ['boss box off the feet', (x) => { x.foes['golem-penjaga'].sizes['64x64'].footprint.y -= 1; }, /golem-penjaga: footprint/],
    ['boss box missing', (x) => { delete x.foes['babi-hutan-raja'].sizes['64x40'].footprint; }, /babi-hutan-raja: footprint/],
    ['boss box beside the feet', (x) => { const b = x.foes['golem-penjaga'].sizes['64x64'].footprint; b.x = 0; b.w = 8; }, /golem-penjaga: footprint/],
    ['boss in a 1.11 file', (x) => { x.minorVersion = 11; delete x.godot.floors; for (const n of GODOT_STAIRS) delete C12(x).tiles[n]; delete C12(x).objects.stairs_down; delete C12(x).animations.stairs_down_still; delete C12(x).animations.stairs_down_glow; for (const f of Object.values(x.foes)) for (const s of Object.values(f.sizes)) delete s.footprint; delete x.fxSheets['level-up']; }, /foe golem-penjaga: version/],
    ['stairs over a 1.11 tile', (x) => { const t = C12(x).tiles; t.stairs_down.x = t.floor_a.x; t.stairs_down.y = t.floor_a.y; }, /overlaps/]]) {
    const x = JSON.parse(JSON.stringify(v112)); fn(x); w1Mutations++; const E = vE12(x);
    need(E.length > 0 && !E.some((e) => e.startsWith('CRASH')) && E.some((e) => re.test(e)), `wave-1 manifest mutation not caught: ${what} (${E.slice(0, 3).join('; ') || 'no error'})`);
  }
  { const x = JSON.parse(JSON.stringify(v111)); x.minorVersion = 12; w1Mutations++; const E = vE12(x, size); need(E.some((e) => /1\.12 without/.test(e)), `wave-1 manifest mutation not caught: 1.12 with nothing of 1.12 (${E.slice(0, 2).join('; ') || 'no error'})`); }
  for (const [what, fn, re] of [
    ['glow playing the still frame', (x) => { const a = C12(x).animations.stairs_down_glow; a.frames = a.frames.map((f) => ({ ...C12(x).animations.stairs_down_still.frames[0], duration: f.duration })); }, /stairs_down\/glow#\d: pixels/],
    ['stairs tile on the door rect', (x) => { const t = C12(x).tiles; t.stairs_down = { ...t.stairs_down, x: t.door_up_open.x, y: t.door_up_open.y }; }, /tile stairs_down: pixels/],
    ['boss box a column narrow', (x) => { x.foes['golem-penjaga'].sizes['64x64'].footprint.w -= 1; }, /golem-penjaga: footprint/]]) {
    const x = JSON.parse(JSON.stringify(w1.manifest)); fn(x); w1Mutations++;
    const E = godotPixelErrors(x, w1.files).concat(footErrors(x, w1.files));
    need(E.some((e) => re.test(e)), `wave-1 pixel mutation not caught: ${what} (${E.slice(0, 2).join('; ') || 'no error'})`);
  }
  wave1 = { mutations: w1Mutations };
}

const ADVANCED = checkAdvanced({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, offPalette, buildAll, loadChars, withClass, parseVfx, SIZES,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });

const BODYCHECK = checkBody({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, parseVfx, parseFxSheets, parseMapFoes, loadFoes,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const ELYVANE = checkElyvane({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, withClass, parseVfx, parseFxSheets, parseMapFoes, parseIcons,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const WAVE2 = checkWave2({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, parseVfx, parseIcons, offPalette,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const BATTLEBG = checkBattleBg({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, parseVfx, parseIcons,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const FXBASIC = checkFxBasic({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, parseVfx, parseIcons,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const BATTLEBGHUTAN = checkBattleBgHutan({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, loadFoes, parseMapFoes, parseVfx,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const BATTLEPOSES = checkBattlePoses({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, parseVfx, parseIcons,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const FXADVANCED = checkFxAdvanced({ need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, parseVfx, parseIcons,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });

const MAPWALK = checkMapWalk({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, parseVfx, parseMapFoes,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const VILLAGERS = checkVillagers({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, parseVfx,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const P2 = checkP2({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, loadFoes, parseMapFoes, parseVfx, scale2x, PORTRAIT, PLATES, plateAt,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });
const HUTAN = checkHutan({ SE, HERE, need: (c, m) => { checks++; if (!c) fail(m); }, buildAll, loadChars, parseVfx,
  vErrors: (man, size, n) => { capture = []; try { validateManifest(man, size, 'mutant', n, false); } catch (e) { capture.push('CRASH ' + e.message); } const E = capture; capture = null; return E; } });

const outDir = path.join(HERE, 'export'), mf = path.join(outDir, 'manifest.json');
let disk = 'not present (run export-sheet.mjs)';
if (fs.existsSync(mf)) {
  const man = JSON.parse(fs.readFileSync(mf, 'utf8'));
  const readPng = (rel) => {
    const p = path.join(outDir, rel); if (!fs.existsSync(p)) return null;
    const b = fs.readFileSync(p);
    if (b.readUInt32BE(0) !== 0x89504e47) return null;
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  };
  validateManifest(man, readPng, 'export/manifest.json', SE.PRESETS.length, man.conventions.hitbox !== undefined);
  checks++; if (JSON.stringify(man) !== JSON.stringify(manifest)) fail('export/manifest.json is stale: run export-sheet.mjs again');
  disk = 'valid';
}

const ms = Date.now() - t0;
console.log(`Pixel Sprite Lab self-check`);
console.log(`  wave 1 (1.12): stairs down (${SE.EnvCave.added.length} items, --godot --floors), level-up (UI sheet, named only), floor boss golem-penjaga (${SE.Foes.BOSSES.length} opt-in) and foe boxes; ${wave1.mutations} mutations each caught`);
console.log(`  characters: ${SE.PRESETS.length} presets + ${EXAMPLES.length} examples x ${SE.Poses.list.length} poses x ${SE.Poses.DIRS.length} directions x ${Object.keys(SIZES).length} sizes = ${combos} frames rendered`);
console.log(`  classes: ${SE.Rpg.classList.length} classes x ${SE.PRESETS.length + 1} characters (the mascot + every preset), every pose = ${classFrames} frames rendered (gear and face checks on 5)`);
console.log(`  vfx: ${Object.keys(SE.Vfx.ELEMENTS).length} elements + 1 custom colour x ${SE.Vfx.list.length} effects x 2 sizes = ${vfxFrames} frames rendered`);
console.log(`  palette: ${palettePx} pixels of frames and exported sheets checked against the engine palette (no debug marker colours)`);
console.log(`  status: ${SE.Status.list.length} overlays x 4 directions x 2 sizes = ${statusFrames} frames rendered (on the mascot and Nova); skills: ${SE.Skills.BUILTIN.length} built-in presets; battle: ${battleTurns} simulated turns; sfx: ${sfxCount} sounds rendered and checked as WAV`);
console.log(`  sheet effects: ${SE.VfxSheet.pixelfx.length} from pixelfx + ${SE.VfxSheet.own.length} original (${(fxSheetPx / 1e6).toFixed(2)} Mpx) passed the VFX sheet rules; the originals drawn again by fx-forge.mjs (${fxOwnFrames} frames), byte for byte; ${fxMutations} mutations each caught`);
console.log(`  foes: ${SE.Foes.BUILTIN.length} built-in (${Object.keys(SE.Foes.FAMILIES).join(', ')}) = ${foeFrames} frames checked against the foe frame rules; ${foeMutations} mutations each caught; ${SE.Foes.SKILLS.length} foe skill presets; ${SE.Foes.ROSTERS.length} battle line-ups, each played to a winner on 10 seeds`);
console.log(`  environment: ${SE.Env.list.length} items, ${envFrames} frames; cave kit (opt-in): ${SE.Env.kits.cave.list.length} items, ${caveFrames} frames checked against the kit rules, ${caveMutations} render and ${manifestMutations} manifest mutations each caught; map walk: ${mapFrames} frames of ${SE.MapFoes.all.join(", ")}`);
console.log(`  godot (1.11, --godot): cave rock and objects ${SE.EnvCave.extra.length} items, ${propFrames} frames checked against the prop rules, ${propMutations} render mutations each caught; ${GODOT_TILES.length} tiles and ${GODOT_OBJECTS.length} objects by the game's names (pixels tied to their items), sheet JSON copies, fx_sheet.gd and the 1.11 manifest: ${godotMutations} mutations each caught`);
console.log(`  advanced classes (1.13): ${SE.Rpg.advancedList.length} classes (${SE.Rpg.advancedList.join(', ')}) = ${ADVANCED.frames} frames checked (every pose on 5 characters and examples/advanced.json, idle on every preset); exactly one head piece each (preset head pieces replaced), drawn on the head in every direction and size, face kept, only its own head piece drawing, nothing on the top row, Archmage in the stage 13 concept hat (pointed, wide brim, tall peak), the Mage's silhouette (XOR 0) in another colour (220/100+ px) on every character, Thief accents and key colours; 1.13 export (own weapon ok, gear refused, prototype names unknown) and sample; ${ADVANCED.mutations} mutations each caught`);
console.log(`  map foe bodies (1.14, --body): ${BODYCHECK.foes} map foes and a bigger test slime checked against their opaque idle pixels; ${BODYCHECK.mutations} mutations each caught; opt-in (1.11 and older exports unchanged)`);
console.log(`  ELYVANE wave 2 (GDD v0.5 6c): ${ELYVANE.variants} variant sheets (${ELYVANE.frames} frames) + Panah Api / Panah Es (the fire / ice arrows) = the GDD's 15, each its base's frames in the GDD's colour, named only; Lindungi icon (--icons, 1.15); ${ELYVANE.effects} new effects (pilar-cahaya rises from the ground, sinar-turun comes down from above) for the cahaya / kebangkitan presets; ${ELYVANE.mutations} mutations each caught`);
console.log(`  ELYVANE wave 2 (1.16): ${WAVE2.icons} icons with the game's ids (12 weapons, 12 armours, 5 accessories, 48 nodes, fireball, arrow, plus), the closest pair ${WAVE2.closest[1]} ${WAVE2.closest[0]} px apart; Desa Watu backdrop 480x270 and ${SE.Village.NPCS.length} villagers (${WAVE2.npcFrames} idle frames); named only; ${WAVE2.mutations} mutations each caught`);
console.log(`  basic skill effects (1.25, --fx-basic): ${FXBASIC.strips} strips, ${FXBASIC.frames} frames at 20 fps, damage events on the presets' own hits; Koin and potion icons; ${FXBASIC.mutations} mutations each caught`);
console.log(`  forest battle backdrops (1.24): luminance of the floor, mean RGB distance of each foe (the worst spot, poison included): hutan-tepi ${BATTLEBGHUTAN['hutan-tepi']}; hutan-gelap ${BATTLEBGHUTAN['hutan-gelap']}; crit plate and EXP icon; ${BATTLEBGHUTAN.mutations} mutations each caught`);
console.log(`  battle backdrop (1.17, --battle-bg): ${SE.BattleBg.id} 480x270, ${BATTLEBG.colors} colours, floor ${BATTLEBG.floor} and wall ${BATTLEBG.wall} in luminance (0-255); the dark foes\' outlines differ from it by ${BATTLEBG.contrast}; ${BATTLEBG.mutations} mutations each caught`);
console.log(`  Hutan Tepi (1.18, --godot --hutan): ${HUTAN.tiles} tiles and ${HUTAN.objects} objects by the game's names (${HUTAN.items} items, ${HUTAN.frames} frames, sheet ${HUTAN.sheet}): ground opaque, props on their feet, path and river edges joined, cliff faces aligned, the river moving and its banks still; ${HUTAN.mutations} mutations each caught; with --lights (1.20): ${HUTAN.lit} more items (lamp, torch, campfire, batu_ukir, papan, segel_gua, lumut), ${HUTAN.lamps} lights and ${HUTAN.panes} panes noted while drawing, panes on bright glass, sheet ${HUTAN.sheet20}, the 1.18 sheet pinned; with --ambient (1.21): ${HUTAN.amb} props for density and forest trees (sheet ${HUTAN.sheet21}) and ambient.png ${HUTAN.ambSheet} with ${HUTAN.sprites} sprites and ${HUTAN.critters} critters, every frame its item and moving`);
console.log(`  chapter 1 villagers (1.22, --npcs): ${VILLAGERS.villagers} villagers with idle and walk in four directions and both sizes (${VILLAGERS.frames} frames, each its render), Tole ${VILLAGERS.ratio} of Mbah Darmo's height, Si Belang 24x24; --village unchanged beside it; ${VILLAGERS.mutations} mutations caught`);
console.log(`  battle frames (1.26, --battle-poses): ${BATTLEPOSES.units} units, ${BATTLEPOSES.frames} frames as drawn; phases that keep every preset's hits and turn length; the Mage's bolt; ${BATTLEPOSES.mutations} mutations each caught`);
console.log(`  advanced skill effects (1.27, --fx-advanced): the ${FXADVANCED.rows} rows of foes of chapter 1 with every part still standing (${FXADVANCED.formations} formations), sheets as drawn; ${FXADVANCED.mutations} mutations each caught`);
console.log(`  chapter 1 P2 (1.23, --portraits, --moss, --map-foes ...,babi-hutan-raja): ${P2.faces} portraits 48x48, each its sprite's head doubled with Scale2x on its class plate; the Babi Hutan Raja walks the map with its crown; its moss as a layer on ${P2.mossFrames} frames (battle and map), the body sheets unchanged; ${P2.mutations} mutations caught`);
console.log(`  chapter 1 map walks (1.19, --map-foes chapter1): ${MAPWALK.foes} map foes in one export, Jamur Racun and Babi Hutan beside the Lendir unchanged; ${MAPWALK.mutations} manifest mutations caught`);
console.log(`  manifest: memory valid=${!fails.some((f) => f.startsWith('manifest (memory)'))}, 1.0 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.0'))}, 1.1 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.1.json') || f.includes('1.1 rect'))}, 1.2 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.2') || f.includes('1.2 rect'))}, 1.3 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.3') || f.includes('1.3 rect'))}, 1.4 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.4') || f.includes('1.4 rect'))}, 1.5 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.5'))}, 1.6 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.6'))}, 1.7 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.7'))}, 1.8 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.8'))}, 1.9 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.9'))}, 1.11 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.11'))}, 1.12 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.12'))}, 1.13 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.13'))}, 1.14 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.14'))}, 1.15 fixture valid=${!fails.some((f) => f.startsWith('fixtures/manifest-v1.15'))}, --hitbox valid=${!fails.some((f) => f.startsWith('manifest --hitbox'))} (default is ${(hitboxRatio * 100).toFixed(0)}% of its size), disk ${disk}`);
console.log(`  checks: ${checks}, failed: ${fails.length}, time ${ms} ms`);
console.log(fails.length ? 'RESULT: FAIL' : 'RESULT: PASS');
process.exit(fails.length ? 1 : 0);
