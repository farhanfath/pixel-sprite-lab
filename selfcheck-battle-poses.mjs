// node selfcheck-battle-poses.mjs : the battle frames of the classes (Poses.BATTLE) and the chapter 1 foes (Foes.BATTLE): frame counts, the timing the game keeps, frame bounds, palette, mirror.
// selfcheck.mjs (npm test) also calls validateBattlePoses and checkBattlePoses: the export (--battle-poses, manifest 1.26).
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { decodePNG, sha1 } from './skills/pixel-sprite-lab/fx-sheets.mjs';
import { is27 } from './selfcheck-p2.mjs';
const SE = createRequire(import.meta.url)('./skills/pixel-sprite-lab/engine/node-load.cjs');
const chars = ['rpg', 'advanced'].flatMap((f) => JSON.parse(fs.readFileSync(new URL(`./skills/pixel-sprite-lab/examples/${f}.json`, import.meta.url), 'utf8')));
const OLD = SE.Poses.POSES, sum = (a) => a.reduce((s, x) => s + x, 0), eventOf = (B, pose) => (B.release ?? B.hit);
const WANT = {
  warrior: { idle: 6, attack: 7, hurt: 4, run: 5, home: 6, cast: 7 },
  wizard: { idle: 6, attack: 7, cast: 7, hurt: 4 },
  archer: { idle: 6, attack: 7, cast: 7, hurt: 4 },
};
WANT.paladin = WANT.berserker = WANT.warrior;
WANT.archmage = WANT.priest = WANT.wizard;
WANT.hunter = WANT.archer;
WANT.thief = { ...WANT.archer, stab: 7, run: 5, home: 6 };  // the only Archer class that strikes in melee, with a knife
const BASE = (cls) => SE.Rpg.classes[cls].base ?? cls;
// a shot flies from its release point: moving it sideways would move the damage in time
const RELEASE = { 'warrior cast': [7, 24], 'wizard cast': [7, 24], 'wizard attack': [3, 24], 'archer attack': [7, 25], 'archer cast': [7, 24] };

assert.deepEqual(Object.keys(SE.Poses.BATTLE).sort(), Object.keys(WANT).sort());
for (const [cls, want] of Object.entries(WANT)) {
  const P = chars.find((c) => c.id === `farhan-${cls}`), B = SE.Poses.BATTLE[cls], R = (o) => SE.renderCharacter(P, { size: 'L', battle: true, ...o });
  assert.deepEqual(Object.fromEntries(Object.entries(B).map(([p, q]) => [p, q.frames.length])), want, cls);
  for (const pose of ['idle', 'hurt']) assert.equal(sum(B[pose].frames), sum(OLD[pose].frames), `${cls} ${pose}: length`);
  for (const pose of ['attack', 'cast']) if (B[pose]) assert.equal(sum(B[pose].frames.slice(0, eventOf(B[pose], pose))), sum(OLD[pose].frames.slice(0, eventOf(OLD[pose], pose))), `${cls} ${pose}: the hit or release comes at the same ms`);
  if (B.stab) assert.deepEqual([B.stab.frames, B.stab.hit], [SE.Poses.BATTLE.warrior.attack.frames, 3], `${cls} stab: the Warrior's times`);
  if (B.run) assert.deepEqual([sum(B.run.frames), sum(B.home.frames)], [260, 300], `${cls}: the run fits the game's (skill_player.gd DASH_S + BRAKE_S, HOME_S)`);
  for (const pose of Object.keys(B)) {
    assert.equal(B[pose].rigs.length, B[pose].frames.length, `${cls} ${pose}: a rig per frame`);
    const events = {};
    for (const dir of ['left', 'right']) {
      const seen = new Set();
      B[pose].frames.forEach((_, frame) => {
        const r = R({ pose, dir, frame }), at = `${cls} ${pose}_${dir} ${frame}`, pal = new Set(r.palette.map(String));
        assert(!r.oob && !r.edge, `${at}: outside the frame`);
        for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255) assert(pal.has([...r.data.slice(i, i + 3)].join()), `${at}: colour outside the palette`);
        assert.equal(r.events.length, frame === eventOf(B[pose], pose) ? 1 : 0, `${at}: events`);
        if (r.events.length) events[dir] = r.events[0];
        seen.add(Buffer.from(r.data).toString('base64'));
      });
      if (pose !== 'home' && pose !== 'run') assert.equal(seen.size, B[pose].frames.length, `${cls} ${pose}_${dir}: two equal frames`);
    }
    if (!events.left) continue;
    assert.deepEqual([events.left.x + events.right.x, events.left.y], [31, events.right.y], `${cls} ${pose}: the event is mirrored`);
    const want = RELEASE[`${BASE(cls)} ${pose}`];
    assert.equal(events.left.type, want ? 'release' : 'hit');
    if (want) assert.deepEqual([events.left.x, events.left.y], want, `${cls} ${pose}: release point`);
  }
}
const W = (o) => () => SE.renderCharacter(chars.find((c) => c.id === 'farhan-warrior'), { battle: true, ...o });
for (const o of [{ dir: 'down', pose: 'idle' }, { dir: 'left', pose: 'walk' }, { dir: 'left', pose: 'idle', size: 'S' }]) assert.throws(W(o), /no battle frames/);
// the Mage's basic attack: a small bolt, the flash at the staff and its spark, opt-in so that no older sheet changes
for (const fx of ['magicbolt', 'spark', 'flash']) {
  assert(!SE.Vfx.list.includes(fx) && !Object.keys(SE.Vfx.buildSheet('fire', 'L').animations).some((a) => a.startsWith(fx)), `${fx}: only on request`);
  assert(Object.keys(SE.Vfx.buildSheet('#7fd8ff', 'L', { extra: true }).animations).some((a) => a.startsWith(fx)), `${fx}: on request`);
  for (const size of ['L', 'S']) for (const dir of SE.Poses.DIRS) SE.Vfx.EFFECTS[fx].frames.forEach((_, frame) => { const r = SE.Vfx.render(fx, { element: '#7fd8ff', size, dir, frame }); assert(!r.oob && !r.edge, `${fx} ${size} ${dir} ${frame}: outside the frame`); });
}
const span = (fx, frame) => { const r = SE.Vfx.render(fx, { element: '#7fd8ff', dir: 'left', frame }), on = [...Array(r.w * r.h).keys()].filter((i) => r.data[i * 4 + 3]), w = (a) => Math.max(...a) - Math.min(...a) + 1; return [w(on.map((i) => i % r.w)), w(on.map((i) => Math.floor(i / r.w)))]; };
// readable at 1x on the forest floor, and still far below the 50 px fireball the game shows
for (const f of [0, 1, 2]) { const [w, h] = span('magicbolt', f); assert(w >= 19 && w <= 24 && h === 9, `magicbolt ${f}: ${w}x${h}`); }
assert.deepEqual([span('spark', 0), span('flash', 0)], [[19, 19], [9, 9]]);
// the chapter 1 foes: same moments and strike places as their old frames, opt-in
const FOES = { 'lendir-lumut': ['idle', 'attack', 'run', 'home'], 'jamur-racun': ['idle', 'attack', 'cast', 'run', 'home'], 'babi-hutan': ['idle', 'attack', 'cast', 'run', 'home'], 'babi-hutan-raja': ['idle', 'attack', 'cast', 'run', 'home'] };
assert.deepEqual(Object.fromEntries(Object.entries(SE.Foes.BATTLE).map(([id, B]) => [id, Object.keys(B)])), FOES);
for (const [id, poses] of Object.entries(FOES)) for (const glow of id === 'babi-hutan-raja' ? [false, true] : [false]) {
  const F0 = SE.Foes.byId(id), F = glow ? { ...F0, parts: { ...F0.parts, moss: 'glow' } } : F0, box = (o) => { const r = SE.Foes.render(F, o); return SE.Atlas.opaqueBox(r.data, r.w, r.h); };
  assert.deepEqual(SE.Foes.render(F, { pose: 'idle', frame: 0, battle: true }).data, SE.Foes.render(F, { pose: 'idle', frame: 0 }).data, `${id}: idle starts on the old frame (marks, the portrait's crop)`);
  for (const pose of poses) {
    const B = SE.Foes.BATTLE[id][pose], at = eventOf(B, pose), seen = new Set(), move = { run: 260, home: 300 }[pose];
    assert.equal(B.rigs.length, B.frames.length);
    if (move) assert.deepEqual([sum(B.frames), at], [move, undefined], `${id} ${pose}: fits the game's run, no event`);
    else if (pose !== 'idle') assert.deepEqual([B.frames, at], [SE.Poses.BATTLE.warrior[pose].frames, 3], `${id} ${pose}: the characters' times, so one preset's phases fit both`);
    B.frames.forEach((_, frame) => {
      const r = SE.Foes.render(F, { pose, frame, battle: true }), pal = new Set(r.palette.map(String)), n = `${id} ${pose} ${frame}`;
      assert(!r.oob && !r.edge, `${n}: outside the frame`);
      for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255) assert(pal.has([...r.data.slice(i, i + 3)].join()), `${n}: colour outside the palette`);
      assert.deepEqual(r.events.map((e) => e.type), frame === at ? [pose === 'attack' ? 'hit' : 'release'] : [], `${n}: events`);
      seen.add(Buffer.from(r.data).toString('base64'));
    });
    if (move) { assert(seen.size > 2, `${id} ${pose}: it moves`); continue; }
    assert.equal(seen.size, B.frames.length, `${id} ${pose}: two equal frames`);
    if (!F.poses.includes(pose)) continue;
    const ev = (o) => { const { type, x, y } = SE.Foes.render(F, { pose, ...o }).events[0]; return [type, x, y]; }, old = eventOf(SE.Foes.POSES[pose], pose);
    if (pose !== 'idle') assert.deepEqual(ev({ frame: at, battle: true }), ev({ frame: old }), `${id} ${pose}: the event point`);
    // the game places a wide foe by the box of the whole pose and of its hit frame: no further out than before
    if (pose === 'attack' && SE.Foes.dims(F.size).w > 32) {
      const a = SE.Foes.render(F, { pose }).anchor, was = SE.Foes.poseBox(F, pose), hit = box({ pose, frame: at, battle: true });
      assert.equal(hit.x + hit.w - 1 - a.x, SE.Foes.poseBox(F, pose, old).x1, `${id}: the front on the hit`);
      B.frames.forEach((_, frame) => { const b = box({ pose, frame, battle: true }); assert(b.x - a.x >= was.x0 && b.x + b.w - 1 - a.x <= was.x1 && b.y - a.y >= was.y0, `${id} ${frame}: outside the old pose's box`); });
    }
  }
}
assert.throws(() => SE.Foes.render(SE.Foes.byId('lendir-lumut'), { pose: 'cast', battle: true }), /no battle frames/);
assert.throws(() => SE.Foes.render(SE.Foes.byId('golem-batu-candi'), { pose: 'idle', battle: true }), /no battle frames/);

// home runs away from the fight and faces the foe again at its end; run goes to it. Which way a frame looks = which of two older frames,
// one looking left and one right, it is closest to at any shift (a character's head; a foe's whole body, its map walk)
const shift = (a, b, rows) => { const B = SE.Atlas.opaqueBox(b.data, b.w, b.h); let best = Infinity;
  for (let dy = -8; dy <= 8; dy++) for (let dx = -14; dx <= 14; dx++) { let n = 0;
    for (let y = B.y; y < B.y + Math.min(rows, B.h); y++) for (let x = B.x; x < B.x + B.w; x++) { const p = (y * b.w + x) * 4, X = x + dx, Y = y + dy, q = (Y * a.w + X) * 4; if (b.data[p + 3] === 255 && (X < 0 || Y < 0 || X >= a.w || Y >= a.h || a.data[q] !== b.data[p] || a.data[q + 1] !== b.data[p + 1] || a.data[q + 2] !== b.data[p + 2])) n++; }
    best = Math.min(best, n); }
  return best; };
const looks = (r, [left, right], rows) => { const l = shift(r, left, rows), d = shift(r, right, rows); return l === d ? '?' : l < d ? 'L' : 'R'; };
for (const [cls, want] of Object.entries(WANT)) if (want.home) {
  const R = (o) => SE.renderCharacter(chars.find((c) => c.id === `farhan-${cls}`), { size: 'L', battle: true, ...o }), ref = ['left', 'right'].map((dir) => R({ pose: 'idle', dir, frame: 0 }));
  const way = (pose, dir) => SE.Poses.BATTLE[cls][pose].frames.map((_, frame) => looks(R({ pose, dir, frame }), ref, 18)).join('');
  // the first frame of home still faces the foe: it is the turn
  assert.deepEqual([way('run', 'left'), way('run', 'right'), way('home', 'left'), way('home', 'right')], ['LLLLL', 'RRRRR', 'RLLLLR', 'LRRRRL'], `${cls}: run and home look the wrong way`);
}
for (const id of Object.keys(FOES)) {
  const F = SE.Foes.byId(id), ref = ['left', 'right'].map((d) => SE.Foes.render(F, { pose: `map_walk_${d}`, frame: 0 })), way = (pose) => SE.Foes.BATTLE[id][pose].frames.map((_, frame) => looks(SE.Foes.render(F, { pose, frame, battle: true }), ref, 99)).join('');
  assert.deepEqual([way('run'), way('home'), SE.Foes.BATTLE[id].home.dir, SE.Foes.BATTLE[id].run.dir], ['RRRR', 'LLLR', 'left', undefined], `${id}: run and home look the wrong way`);
}
// how long the foes breathe, frame by frame, as approved
assert.deepEqual(Object.fromEntries(Object.keys(FOES).map((id) => [id, [SE.Foes.BATTLE[id].idle.frames.join(), SE.Foes.BATTLE[id].idle.loop]])), { 'lendir-lumut': ['220,160,240,140,200,160', true], 'jamur-racun': ['260,200,260,160,220,200', true], 'babi-hutan': ['340,260,340,200,160,300', true], 'babi-hutan-raja': ['420,320,420,240,180,380', true] });

// the battle art Farhan approved (1.26): sha1 over every frame's size and pixels, per unit; the bolt with its spark and flash. Change one only with him
const APPROVED = {
  warrior: '896a0f3e2d524a7e6e4a8aa1a49399450cf3c79f',
  wizard: 'e847770bf7beb09e89ac485a264fc52cf3bf3d43',
  archer: '27bf978b2d2393614061c3b52a188be01e466222',
  berserker: '55e70a3f75044d03e6a65b7269da06cfe7311c9a',
  paladin: '602245662b739651b238e0e45fd06aff435a4e67',
  priest: 'b7800e00b3102b24ebab9595dee9dc3aad2a3238',
  archmage: '38c8f5fa9a9e6fc3e48bb6b795c2b099061131ed',
  hunter: 'cce17b4f4d7ca0aff86313f49249694eb83d4428',
  thief: '8289d52ff6c3f9054bdeba8c6e95a13e7ff65a4c',
  'lendir-lumut': 'e07097048076f45009087e1463663fcb47fcc4e4',
  'jamur-racun': '4b175d950d257f3f2f40021e2e393b488ff14544',
  'babi-hutan': '86d7a95e195853a8b48fa27579ce937e35590ba4',
  'babi-hutan-raja': '898e5b6b88359470417d094c1d1e9f3fa2172c69',
  magicbolt: 'dd87932cfcc042bd0dccfc059800fbdb579159ad',
};
const lock = (rs) => sha1(rs.map((r) => `${r.w}x${r.h} ${sha1(Buffer.from(r.data))}`).join()), ART = {};
for (const cls of Object.keys(WANT)) ART[cls] = lock(Object.entries(SE.Poses.BATTLE[cls]).flatMap(([pose, B]) => ['left', 'right'].flatMap((dir) => B.frames.map((_, frame) => SE.renderCharacter(chars.find((c) => c.id === `farhan-${cls}`), { size: 'L', battle: true, pose, dir, frame })))));
for (const id of Object.keys(FOES)) { const F = SE.Foes.byId(id); ART[id] = lock((id === 'babi-hutan-raja' ? [F, { ...F, parts: { ...F.parts, moss: 'glow' } }] : [F]).flatMap((G) => Object.entries(SE.Foes.BATTLE[id]).flatMap(([pose, B]) => B.frames.map((_, frame) => SE.Foes.render(G, { pose, frame, battle: true }))))); }
ART.magicbolt = lock(['magicbolt', 'spark', 'flash'].flatMap((fx) => ['L', 'S'].flatMap((size) => SE.Poses.DIRS.flatMap((dir) => SE.Vfx.EFFECTS[fx].frames.map((_, frame) => SE.Vfx.render(fx, { element: SE.Skills.BATTLE[0].element, size, dir, frame }))))));
assert.deepEqual(ART, APPROVED, 'approved battle art changed');
console.log('selfcheck-battle-poses OK');

// manifest.battlePoses (called by validateManifest for every manifest)
export function validateBattlePoses(man, need, pngSize, S) {
  const on = 'battlePoses' in man, X = man.battlePoses;
  need((man.minorVersion === 26) === (on && !is27(man)) && on === (typeof man.conventions.battlePoses === 'string') && on === !!(man.skills && man.skills.magicbolt), `minorVersion ${man.minorVersion} with${on ? '' : 'out'} battlePoses (1.26, with its convention and the skill magicbolt)`);
  if (!on) return;
  const units = [...Object.entries(X.characters).map(([id, e]) => [id, e, S.Poses.BATTLE[e.class], (man.characters[id] || { sizes: {} }).sizes['32x48'], ['left', 'right']]),
    ...Object.entries(X.foes).map(([id, e]) => [id, e, S.Foes.BATTLE[id], ((man.foes || {})[id] || { sizes: {} }).sizes[e.size]])];
  need(units.length > 0, 'battlePoses: empty');
  need(Object.keys(X.characters).join() === Object.keys(man.characters).filter((id) => Object.hasOwn(S.Poses.BATTLE, man.characters[id].class)).join() && Object.keys(X.foes).join() === Object.keys(man.foes || {}).filter((id) => Object.hasOwn(S.Foes.BATTLE, id)).join(), 'battlePoses: not every unit that has battle frames');
  for (const [id, e, B, base, dirs] of units) {
    const d = pngSize(e.sheet), m = e.moss && pngSize(e.moss.sheet);
    if (!B || !base) { need(false, `battlePoses ${id}: no such unit`); continue; }
    need(d && d.w === e.sheetW && d.h === e.sheetH && e.frameW === base.frameW && e.frameH === base.frameH && JSON.stringify(e.anchor) === JSON.stringify(base.anchor), `battlePoses ${id}: sheet size, or not the frame and anchor of its other sheet`);
    need(!!e.moss === !!base.moss && (!e.moss || (m && m.w === e.sheetW && m.h === e.sheetH)), `battlePoses ${id}: moss`);
    need(Object.keys(e.animations).join() === Object.keys(B).flatMap((p) => (dirs || [B[p].dir || 'right']).map((x) => `${p}_${x}`)).join(), `battlePoses ${id}: animations`);
    const used = new Set();
    for (const [name, a] of Object.entries(e.animations)) {
      const P = B[a.pose], at = P && (P.release ?? P.hit);
      need(P && name === `${a.pose}_${a.dir}` && a.loop === P.loop && a.frames.map((f) => f.duration).join() === P.frames.join(), `battlePoses ${id} ${name}: frames`);
      a.frames.forEach((f, i) => {
        need(f.w === e.frameW && f.h === e.frameH && f.x >= 0 && f.y >= 0 && f.x + f.w <= e.sheetW && f.y + f.h <= e.sheetH && !used.has(`${f.x},${f.y}`), `battlePoses ${id} ${name} ${i}: rect`);
        need((f.events || []).length === (i === at ? 1 : 0) && (f.events || []).every((v) => ['hit', 'release'].includes(v.type) && v.x >= 0 && v.x < f.w && v.y >= 0 && v.y < f.h), `battlePoses ${id} ${name} ${i}: events`);
        used.add(`${f.x},${f.y}`);
      });
    }
    need(Object.keys(e.phases).join() === Object.keys(B).filter((p) => (B[p].release ?? B[p].hit) !== undefined).join(), `battlePoses ${id}: phases`);
    for (const [pose, p] of Object.entries(e.phases)) need(p.windup.frames.length === (B[pose].release ?? B[pose].hit) && sum(p.windup.frames) === sum(OLD[pose === 'stab' ? 'attack' : pose].frames.slice(0, 2)) && p.windup.frames.length + p.impact.frames.length + p.recovery.frames.length === B[pose].frames.length, `battlePoses ${id} ${pose}: phases do not hold its frames or move the hit`);
  }
}

export function checkBattlePoses({ SE: S, HERE, need, buildAll, loadChars, parseVfx, parseIcons, vErrors }) {
  const none = parseVfx('none'), adv = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/advanced.json')), rpg = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/rpg.json'));
  const raja = S.Foes.byId('babi-hutan-raja'), foes = Object.keys(S.Foes.BATTLE).map(S.Foes.byId), MUT = [];
  // ..., icons, village, battleBg, hutan, lights, ambient, npcs, portraits, moss, battleBgHutan, battleUi, fxBasic, battlePoses
  const build = (cs, fs2, on, o = {}) => buildAll(cs, o.vfx || none, { hitbox: !!o.hitbox }, o.skills || null, null, fs2, null, null, false, false, false, o.all ? parseIcons('hud') : null, false, false, false, false, false, !!o.all, !!o.all, !!o.moss, false, !!o.all, !!o.all, on);
  const dims = (b) => (rel) => (b.files[rel] ? { w: b.files[rel].w, h: b.files[rel].h } : null), errs = (b, n, m = b.manifest) => vErrors(m, dims(b), n);
  const cut = (img, f) => { const o = Buffer.alloc(f.w * f.h * 4); for (let y = 0; y < f.h; y++) o.set(img.data.subarray(((f.y + y) * img.w + f.x) * 4, ((f.y + y) * img.w + f.x + f.w) * 4), y * f.w * 4); return o; };
  const cs = [...rpg, ...adv], all = build(cs, foes, true, { moss: true });
  { const e = errs(all, cs.length); need(e.length === 0, `1.26 export: ${e.slice(0, 3).join('; ')}`); }
  // every cell is the frame the engine draws, and the moss layer over the boss is the boss with its moss
  let frames = 0;
  const X = all.manifest.battlePoses;
  for (const c of cs) for (const [n, a] of Object.entries(X.characters[c.id].animations)) a.frames.forEach((f, frame) => {
    frames++; need(cut(all.files[X.characters[c.id].sheet], f).equals(Buffer.from(S.renderCharacter(c, { battle: true, pose: a.pose, dir: a.dir, frame }).data)), `battlePoses ${c.id} ${n} ${frame}: other pixels`);
  });
  for (const F of foes) for (const [n, a] of Object.entries(X.foes[F.id].animations)) a.frames.forEach((f, frame) => {
    const e = X.foes[F.id], body = cut(all.files[e.sheet], f); frames++;
    need(body.equals(Buffer.from(S.Foes.render(F, { battle: true, pose: a.pose, frame }).data)), `battlePoses ${F.id} ${n} ${frame}: other pixels`);
    if (!e.moss) return;
    const over = cut(all.files[e.moss.sheet], f); let px = 0;
    for (let i = 0; i < over.length; i += 4) if (over[i + 3]) { over.copy(body, i, i, i + 4); px++; }
    need(px > 0 && body.equals(Buffer.from(S.Foes.render({ ...F, parts: { ...F.parts, moss: 'glow' } }, { battle: true, pose: a.pose, frame }).data)), `battlePoses ${F.id} ${n} ${frame}: the moss layer`);
  });
  // the phases keep every preset's moments: hits, trigger, moves and turn length, near and far
  for (const P of S.Skills.BUILTIN.concat(S.Skills.OPTIN, S.Skills.ELYVANE, S.Skills.BATTLE)) for (const e of [...Object.values(X.characters), ...Object.values(X.foes)]) for (const pose of P.pose === 'attack' ? ['attack', 'stab'] : ['cast']) {
    const ph = (X.skillPhases[P.id] || {})[pose] || e.phases[pose];
    if (ph) for (const travel of [20, 160, 260]) { const t = (p) => { const l = S.Skills.timeline({ ...P, phases: p }, { travel, targets: 3 }); return JSON.stringify([l.trigger, l.strikes, l.moves, l.poseIdle, l.total]); }; need(t(ph) === t(P.phases), `battlePoses phases ${pose} move the preset ${P.id}`); }
  }
  // opt-in: alone and beside the newest other parts it only adds its own keys, files and the bolt (its skill, sounds and effect rows)
  const thief = [adv.find((c) => c.id === 'farhan-thief')], elem = S.Skills.BATTLE[0].element, name = elem.slice(1);
  for (const [what, cs2, fs2, o] of [['alone', thief, null, {}], ['1.22 to 1.25', [], [raja], { all: true, moss: true }], ['the bolt\'s colour already there', [], foes.slice(0, 1), { vfx: parseVfx(`fire,${name}=${elem}`) }]]) {
    const on = build(cs2, fs2, true, o), off = build(cs2, fs2, false, o), m = JSON.parse(JSON.stringify(on.manifest)), w = off.manifest, e = errs(on, cs2.length);
    need(e.length === 0 && m.minorVersion === 26 && w.minorVersion < 26, `--battle-poses, ${what}: ${e.slice(0, 3).join('; ')}`);
    m.minorVersion = w.minorVersion; delete m.battlePoses; delete m.conventions.battlePoses; delete m.skills.magicbolt;
    if (!w.skills) { delete m.skills; delete m.sfx; delete m.conventions.skills; delete m.conventions.sfx; } else for (const k of Object.keys(m.sfx.sounds)) if (k.startsWith('magicbolt_')) delete m.sfx.sounds[k];
    const sheets = [];
    for (const [k, z] of Object.entries(m.vfx[name].sizes)) {
      const old = w.vfx && w.vfx[name] && w.vfx[name].sizes[k]; sheets.push(z.sheet);
      if (old) { for (const a of Object.keys(z.animations)) if (!old.animations[a]) delete z.animations[a]; z.sheetH = old.sheetH; const a = off.files[z.sheet], b = on.files[z.sheet]; need(a.w === b.w && Buffer.from(b.data.subarray(0, a.data.length)).equals(Buffer.from(a.data)), `--battle-poses, ${what}: an old effect row moved`); }
    }
    if (!w.vfx) delete m.vfx; else if (!w.vfx[name]) delete m.vfx[name];
    need(JSON.stringify(m) === JSON.stringify(w), `--battle-poses, ${what}: the manifest changed outside its own keys`);
    const other = Object.entries({ ...off.files, ...off.sounds }).filter(([f]) => !sheets.includes(f)), now = { ...on.files, ...on.sounds };
    need(other.every(([f, v]) => now[f] && Buffer.from(v.data || v).equals(Buffer.from(now[f].data || now[f]))), `--battle-poses, ${what}: a file changed`);
    need(Object.keys(now).filter((f) => !off.files[f] && !off.sounds[f]).every((f) => /^(chars|foes)-battle-|^sfx\/magicbolt_/.test(f) || (!w.skills && f.startsWith('sfx/status_')) || sheets.includes(f)), `--battle-poses, ${what}: other new files`);
  }
  { const h = build(thief, null, true, { hitbox: true }).manifest.battlePoses.characters['farhan-thief']; need(Object.values(h.animations).every((a) => a.frames.every((f) => f.hitbox && f.hitbox.w > 0)) && h.animations.stab_left.frames[3].events[0].hitbox, '--battle-poses --hitbox: hitboxes'); }
  for (const [cs2, fs2] of [[[], null], [S.PRESETS.slice(0, 1), [S.Foes.byId('naga-kecil') || S.Foes.byId('golem-batu-candi')]]]) { let m = ''; try { build(cs2, fs2, true); } catch (e) { m = e.message; } need(/^--battle-poses needs/.test(m), '--battle-poses with nothing to draw is refused'); }
  { let m = ''; try { build(thief, null, true, { skills: { magicbolt: { ...S.Skills.byId('magicbolt'), hitStop: 41 } } }); } catch (e) { m = e.message; } need(/would replace/.test(m), '--skills with another magicbolt is refused'); }
  // the sample and the command line
  const B = build(thief, [raja], true, { moss: true }), man = B.manifest;
  need(JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.26.json'), 'utf8'))) === JSON.stringify(man), 'fixtures/manifest-v1.26.json differs from the current export (regenerate it if the change is intended)');
  { const out = fs.mkdtempSync(path.join(os.tmpdir(), 'psl-bp-')), one = path.join(out, 'one.json'); fs.writeFileSync(one, JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/advanced.json'), 'utf8')).filter((c) => c.id === 'farhan-thief')));
    const r = spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs'), '--chars', one, '--vfx', 'none', '--foes', 'babi-hutan-raja', '--moss', '--battle-poses', '--out', out], { cwd: os.tmpdir(), encoding: 'utf8' });
    need(r.status === 0 && fs.readFileSync(path.join(out, 'manifest.json'), 'utf8') === JSON.stringify(man, null, 1), `1.26 from the command line: exit ${r.status} ${r.stderr}`);
    if (r.status === 0) for (const f of Object.keys(B.files).filter((x) => x.includes('-battle-'))) need(Buffer.from(decodePNG(fs.readFileSync(path.join(out, f))).data).equals(Buffer.from(B.files[f].data)), `${f} from the command line: other pixels`);
    fs.rmSync(out, { recursive: true, force: true }); }
  // the rules on mutants
  const bad = (what, f) => { const m = JSON.parse(JSON.stringify(man)); f(m, m.battlePoses.characters['farhan-thief'], m.battlePoses.foes['babi-hutan-raja']); MUT.push([what, errs(B, 1, m).join()]); };
  bad('1.26 labelled 1.25', (m) => { m.minorVersion = 25; });
  bad('1.26 without battlePoses', (m) => { delete m.battlePoses; delete m.conventions.battlePoses; });
  bad('no convention', (m) => { delete m.conventions.battlePoses; });
  bad('no magicbolt', (m) => { delete m.skills.magicbolt; });
  bad('a unit missing', (m) => { delete m.battlePoses.foes['babi-hutan-raja']; });
  bad('another anchor', (m, c) => { c.anchor.y--; });
  bad('no moss', (m, c, f) => { delete f.moss; });
  bad('no stab', (m, c) => { delete c.animations.stab_left; });
  bad('the hit a frame early', (m, c) => { const f = c.animations.stab_left.frames; f[2].events = f[3].events; delete f[3].events; });
  bad('a frame twice', (m, c) => { const f = c.animations.idle_left.frames; f[1].x = f[0].x; });
  bad('another duration', (m, c, f) => { f.animations.attack_right.frames[0].duration++; });
  bad('phases that move the hit', (m, c, f) => { f.phases.attack.windup.frames[0]++; });
  bad('phases with a frame missing', (m, c) => { c.phases.cast.recovery.frames.pop(); });
  bad('no bolt in the effects', (m) => { delete m.vfx[name].sizes['32x48'].animations.magicbolt_left; });
  for (const [what, err] of MUT) need(!!err, `1.26 mutation not caught: ${what}`);
  return { units: Object.keys(X.characters).length + Object.keys(X.foes).length, frames, mutations: MUT.length };
}
