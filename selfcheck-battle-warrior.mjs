// node selfcheck-battle-warrior.mjs : the Warrior's battle frames (Poses.BATTLE): frame counts, the timing the game keeps, frame bounds, palette, mirror.
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const SE = createRequire(import.meta.url)('./skills/pixel-sprite-lab/engine/node-load.cjs');
const chars = JSON.parse(fs.readFileSync(new URL('./skills/pixel-sprite-lab/examples/rpg.json', import.meta.url), 'utf8'));
const P = chars.find((c) => c.id === 'farhan-warrior'), B = SE.Poses.BATTLE.warrior, OLD = SE.Poses.POSES;
const sum = (a) => a.reduce((s, x) => s + x, 0), R = (o) => SE.renderCharacter(P, { size: 'L', battle: true, ...o });

assert.deepEqual(Object.entries(B).map(([p, q]) => [p, q.frames.length, q.rigs.length]), [['idle', 6, 6], ['attack', 7, 7], ['hurt', 4, 4]]);
assert.equal(sum(B.idle.frames), sum(OLD.idle.frames), 'idle loop length');
assert.equal(sum(B.hurt.frames), sum(OLD.hurt.frames), 'hurt length');
assert.equal(sum(B.attack.frames.slice(0, B.attack.hit)), sum(OLD.attack.frames.slice(0, OLD.attack.hit)), 'the hit comes at the same ms');
for (const pose of Object.keys(B)) for (const dir of ['left', 'right']) {
  const seen = new Set();
  B[pose].frames.forEach((_, frame) => {
    const r = R({ pose, dir, frame }), at = `${pose}_${dir} ${frame}`, pal = new Set(r.palette.map(String));
    assert(!r.oob && !r.edge, `${at}: outside the frame`);
    for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255) assert(pal.has([...r.data.slice(i, i + 3)].join()), `${at}: colour outside the palette`);
    assert.deepEqual(r.events.map((e) => e.type), pose === 'attack' && frame === B.attack.hit ? ['hit'] : [], `${at}: events`);
    seen.add(Buffer.from(r.data).toString('base64'));
  });
  assert.equal(seen.size, B[pose].frames.length, `${pose}_${dir}: two equal frames`);
}
const hitL = R({ pose: 'attack', dir: 'left', frame: 3 }).events[0], hitR = R({ pose: 'attack', dir: 'right', frame: 3 }).events[0];
assert.deepEqual([hitL.x + hitR.x, hitL.y], [31, hitR.y], 'the hit is mirrored');
for (const o of [{ dir: 'down', pose: 'idle' }, { dir: 'left', pose: 'walk' }, { dir: 'left', pose: 'idle', size: 'S' }]) assert.throws(() => R(o), /no battle frames/);
assert.throws(() => SE.renderCharacter(chars.find((c) => c.class === 'wizard'), { pose: 'idle', dir: 'left', battle: true }), /no battle frames/);
console.log('selfcheck-battle-warrior OK');
