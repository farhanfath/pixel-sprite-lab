// node selfcheck-rt.mjs : gerakan real-time contoh (engine/rt.js): lama tiap fase sama dengan prototipe-realtime-angka.md, gambar di dalam bingkai, tiap frame berbeda.
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const rq = createRequire(import.meta.url), SE = rq('./skills/pixel-sprite-lab/engine/node-load.cjs');
rq('./skills/pixel-sprite-lab/engine/rt.js');
const RT = SE.RT, sum = (a) => a.reduce((s, x) => s + x, 0), P = JSON.parse(fs.readFileSync(new URL('./skills/pixel-sprite-lab/examples/rpg.json', import.meta.url), 'utf8')).find((c) => c.id === 'farhan-warrior');
const ACTIVE = 2;  // jumlah frame fase kena
const LIGHT = { light1: [80, 80, 160], light2: [80, 80, 160], light3: [120, 100, 280] };  // ancang-ancang, kena, pulih (ms)
for (const [view, T] of Object.entries(RT.WARRIOR)) {
  for (const [pose, want] of Object.entries(LIGHT)) { const { ms, hit } = T[pose]; assert.deepEqual([sum(ms.slice(0, hit)), sum(ms.slice(hit, hit + ACTIVE)), sum(ms.slice(hit + ACTIVE))], want, `${view} ${pose}`); assert(RT.FX[view][pose].steps[hit] && !RT.FX[view][pose].steps[hit - 1], `${view} ${pose}: sapuan mulai di frame kena`); }
  assert.deepEqual([sum(T.dodge.ms.slice(0, T.dodge.move)), sum(T.dodge.ms.slice(T.dodge.move))], [220, 100], `${view} hindar`);
  for (const [pose, Q] of Object.entries(T)) for (const dir of view === 'side' ? ['left', 'right'] : ['down']) {
    assert.equal(Q.ms.length, Q.rigs.length);
    let prev = '';
    Q.ms.forEach((_, frame) => {
      const r = SE.renderCharacter(P, { rt: true, pose, dir, frame }), at = `${pose} ${dir} ${frame}`, now = Buffer.from(r.data).toString('base64');
      assert(!r.oob && !r.edge, `${at}: keluar bingkai`); assert.notEqual(now, prev, `${at}: sama dengan frame sebelumnya`); prev = now;
    });
  }
}
const { windup, dash, tired } = RT.BOAR;
assert.deepEqual([sum(windup.ms) + sum(dash.ms), sum(dash.ms), sum(windup.ms.slice(windup.lock)) + sum(dash.ms), sum(tired.ms)], [850, 150, 350, 1500], 'babi: tanda, melesat, terkunci, istirahat');
for (const [pose, Q] of Object.entries(RT.BOAR)) for (const dir of ['left', 'right']) {
  let prev = '';
  Q.ms.forEach((_, f) => { const r = RT.boar(pose, dir, f), now = Buffer.from(r.data).toString('base64'); assert(!r.oob && !r.edge, `babi ${pose} ${dir} ${f}: keluar bingkai`); assert.notEqual(now, prev, `babi ${pose} ${f}: sama`); prev = now; });
}
console.log('selfcheck-rt OK');
