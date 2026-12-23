// node selfcheck-battle-poses.mjs : the battle frames of the base classes (Poses.BATTLE): frame counts, the timing the game keeps, frame bounds, palette, mirror.
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const SE = createRequire(import.meta.url)('./skills/pixel-sprite-lab/engine/node-load.cjs');
const chars = JSON.parse(fs.readFileSync(new URL('./skills/pixel-sprite-lab/examples/rpg.json', import.meta.url), 'utf8'));
const OLD = SE.Poses.POSES, sum = (a) => a.reduce((s, x) => s + x, 0), eventOf = (B, pose) => (B.release ?? B.hit);
const WANT = {
  warrior: { idle: 6, attack: 7, hurt: 4, run: 5, home: 6, cast: 7 },
  wizard: { idle: 6, attack: 7, cast: 7, hurt: 4 },
  archer: { idle: 6, attack: 7, cast: 7, hurt: 4 },
};
// a shot flies from its release point: moving it sideways would move the damage in time
const RELEASE = { 'warrior cast': [7, 24], 'wizard cast': [7, 24], 'wizard attack': [3, 24], 'archer attack': [7, 25], 'archer cast': [7, 24] };

assert.deepEqual(Object.keys(SE.Poses.BATTLE), Object.keys(WANT));
for (const [cls, want] of Object.entries(WANT)) {
  const P = chars.find((c) => c.id === `farhan-${cls}`), B = SE.Poses.BATTLE[cls], R = (o) => SE.renderCharacter(P, { size: 'L', battle: true, ...o });
  assert.deepEqual(Object.fromEntries(Object.entries(B).map(([p, q]) => [p, q.frames.length])), want, cls);
  for (const pose of ['idle', 'hurt']) assert.equal(sum(B[pose].frames), sum(OLD[pose].frames), `${cls} ${pose}: length`);
  for (const pose of ['attack', 'cast']) if (B[pose]) assert.equal(sum(B[pose].frames.slice(0, eventOf(B[pose], pose))), sum(OLD[pose].frames.slice(0, eventOf(OLD[pose], pose))), `${cls} ${pose}: the hit or release comes at the same ms`);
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
    const want = RELEASE[`${cls} ${pose}`];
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
console.log('selfcheck-battle-poses OK');
