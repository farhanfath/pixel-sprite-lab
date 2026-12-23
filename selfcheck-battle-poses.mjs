// node selfcheck-battle-poses.mjs : the battle frames of the classes (Poses.BATTLE) and the chapter 1 foes (Foes.BATTLE): frame counts, the timing the game keeps, frame bounds, palette, mirror.
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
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
console.log('selfcheck-battle-poses OK');
