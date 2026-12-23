// node selfcheck-rt.mjs : gerakan real-time contoh (engine/rt.js, rt-foes.js): lama tiap fase sama dengan prototipe-realtime-angka.md, gambar di dalam bingkai, tiap frame berbeda.
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const rq = createRequire(import.meta.url), SE = rq('./skills/pixel-sprite-lab/engine/node-load.cjs');
rq('./skills/pixel-sprite-lab/engine/rt.js'); rq('./skills/pixel-sprite-lab/engine/rt-foes.js');
const RT = SE.RT, sum = (a) => a.reduce((s, x) => s + x, 0), P = JSON.parse(fs.readFileSync(new URL('./skills/pixel-sprite-lab/examples/rpg.json', import.meta.url), 'utf8')).find((c) => c.id === 'farhan-warrior');
const ACTIVE = 2;  // jumlah frame fase kena
const LIGHT = { light1: [80, 80, 160], light2: [80, 80, 160], light3: [120, 100, 280], heavy: [350, 100, 350], spin: [150, 100, 300], thrust: [100, 100, 250] };  // ancang-ancang, kena, pulih (ms)
for (const [view, T] of Object.entries(RT.WARRIOR)) {
  for (const [pose, want] of Object.entries(LIGHT)) { const { ms, hit } = T[pose]; assert.deepEqual([sum(ms.slice(0, hit)), sum(ms.slice(hit, hit + ACTIVE)), sum(ms.slice(hit + ACTIVE))], want, `${view} ${pose}`); }
  assert.deepEqual([sum(T.dodge.ms.slice(0, T.dodge.move)), sum(T.dodge.ms.slice(T.dodge.move))], [220, 100], `${view} hindar`);
  // tangkis (jendela, pulih), api (ancang-ancang, pulih), kena, mati (6 x 150 ms, lalu ditahan)
  for (const [pose, want] of Object.entries({ parry: [180, 300], cast: [250, 250], hurt: [250], die: [900] })) { let i = 0; const { ms, parts } = T[pose]; assert.deepEqual(Object.values(parts).map((n) => sum(ms.slice(i, i += n))), want, `${view} ${pose}`); assert.equal(i, ms.length); }
  // hadap bawah/atas: mulai dan selesai dengan lengan rapat; tangkis dan kena rapat terus
  if (view !== 'side') { for (const pose of ['parry', 'cast', 'hurt']) for (const q of [T[pose].rigs[0], T[pose].rigs.at(-1)]) assert(q.tuck, `${view} ${pose}: lengan`); assert(T.die.rigs[0].tuck && [...T.parry.rigs, ...T.hurt.rigs].every((q) => q.tuck), `${view}: lengan rapat`); }
  for (const [pose, Q] of Object.entries(T)) for (const dir of view === 'side' ? ['left', 'right'] : [view]) {
    assert.equal(Q.ms.length, Q.rigs.length);
    let prev = '';
    Q.ms.forEach((_, frame) => {
      const r = SE.renderCharacter(P, { rt: true, pose, dir, frame }), at = `${pose} ${dir} ${frame}`, now = Buffer.from(r.data).toString('base64');
      assert(!r.oob && !r.edge, `${at}: keluar bingkai`); assert.notEqual(now, prev, `${at}: sama dengan frame sebelumnya`); prev = now;
    });
  }
}
// jalan: kaki tumpuan mundur sama rata tiap frame, sejauh hero maju (95 px/detik)
const px = [];
for (const [view, back] of [['side', 0], ['down', -1], ['up', 1]]) for (const leg of [0, 1]) {
  const { ms, rigs } = RT.WARRIOR[view].run, at = rigs.map((q) => { const f = q.feet[leg]; return !f.length ? f : f[1] || back === 0 ? null : f[2]; });
  let n = 0; at.forEach((y, i) => { const z = at[i + 1]; if (y == null || z == null) return; const d = back ? (z - y) * back : z - y; assert(Math.abs(d / ms[i] * 1000 - 95) < 1, `${view} kaki ${leg} frame ${i}: ${d} px`); px.push(d); n++; });
  assert.equal(n, back ? 1 : 3, `${view} kaki ${leg}: frame menapak`);
}
assert.equal(new Set(px).size, 1);
// irama (referensi Han): satu putaran 560-640 ms, langkah 30 px, ada frame melayang dengan kaki terbuka lebar
{ const { ms, rigs } = RT.WARRIOR.side.run, air = rigs.filter((q) => q.feet.every((f) => f.length)); assert(sum(ms) >= 560 && sum(ms) <= 640); assert(Math.abs(sum(ms) * 0.095 / 2 - 30) < 1);
  assert.equal(air.length, 4); air.forEach((q) => assert(Math.abs(q.feet[0][0] - q.feet[1][0]) >= 19, 'melayang: kaki kurang terbuka')); }
// jalan hadap bawah/atas: kedua sepatu putih terlihat di tiap frame, yang menapak lebih rendah, badan naik turun paling banyak 2 px
for (const view of ['down', 'up']) {
  const { ms, rigs } = RT.WARRIOR[view].run, body = rigs.map((q) => q.body + (q.head ? q.head[1] : 0));
  assert(Math.max(...body) - Math.min(...body) <= 2, `${view}: badan naik turun`);
  // panjang kaki di layar (dari pinggang ke sepatu, terhadap berdiri lurus): tidak pernah lebih panjang daripada saat diam, selisih antar frame paling banyak 4 px
  const long = (q) => q.feet.map((f) => (f.length ? f[2] - f[1] : 0) - q.body), all = rigs.flatMap(long);
  assert(Math.max(...all) <= Math.max(...RT.WARRIOR[view].idle.rigs.flatMap(long)) && Math.max(...all) - Math.min(...all) <= 4, `${view}: panjang kaki ${Math.min(...all)}..${Math.max(...all)}`);
  ms.forEach((_, frame) => {
    const r = SE.renderCharacter(P, { rt: true, pose: 'run', dir: view, frame }), shoe = [[41, 47], [48, 54]].map(([a, b]) => { let n = 0, low = 0; for (let y = 61; y < 76; y++) for (let x = a; x <= b; x++) { const k = (y * r.w + x) * 4; if (r.data[k + 3] === 255 && Math.min(r.data[k], r.data[k + 1], r.data[k + 2]) > 195) { n++; low = y; } } return { n, low }; });
    shoe.forEach((q, i) => assert(q.n >= 8, `${view} ${frame}: sepatu ${i} hanya ${q.n} piksel`));
    const down = rigs[frame].feet.findIndex((f) => !f[1]), low = view === 'up' ? 1 - down : down;
    if (down >= 0 && rigs[frame].feet[down][2] >= 0) assert(shoe[low].low > shoe[1 - low].low, `${view} ${frame}: kaki tumpuan harus lebih rendah`);
  });
}
// sapuan: tepi luar di jangkauan (1 px), tidak pernah lewat, ujungnya di batas busur saat kena, frame terakhir kosong
const RD = { light1: [37, 110], light2: [37, 110], light3: [41, 130], heavy: [45, 140], spin: [36, 360] };  // reach + 7 (spin: radius) dan arc dari data/realtime.json elyvane
for (const [pose, [reach, arc]] of Object.entries(RD)) for (let f = 0; f < RT.FX[pose].frames; f++) {
  const r = RT.slash(pose, f); let far = 0, lo = 0, hi = 0, n = 0;
  for (let i = 0; i < r.w * r.h; i++) { const a = r.data[i * 4 + 3]; assert(a === 0 || a === 255); if (!a) continue; n++; const x = i % r.w - r.anchor.x, y = Math.floor(i / r.w) - r.anchor.y, d = Math.atan2(y, x) * 180 / Math.PI; far = Math.max(far, Math.hypot(x, y)); if (Math.hypot(x, y) > reach - 3) { lo = Math.min(lo, d); hi = Math.max(hi, d); } }
  assert(far <= reach + 1, `${pose} ${f}: ${far}`);
  if (f === 0) assert(far >= reach - 1 && Math.abs(lo + arc / 2) < 2.5 && Math.abs(hi - arc / 2) < 2.5, `${pose}: ${far} ${lo} ${hi}`);
  assert.equal(n === 0, f === RT.FX[pose].frames - 1);
}
// tusukan: lorong selebar 18 px, ujung tepat 21 px di depan poros; ujung pedang sendiri tidak lewat dari situ
for (let f = 0; f < RT.FX.thrust.frames; f++) {
  const r = RT.slash('thrust', f); let far = -99, wide = 0, n = 0;
  for (let i = 0; i < r.w * r.h; i++) if (r.data[i * 4 + 3]) { n++; far = Math.max(far, i % r.w - r.anchor.x); wide = Math.max(wide, Math.abs(Math.floor(i / r.w) - r.anchor.y)); }
  assert(!n || far <= 21 && wide <= 9, `tusukan ${f}: ${far} ${wide}`); if (f < 2) assert(far >= 20 && wide >= 8); assert.equal(n === 0, f === 4);
}
for (const dir of ['right', 'left', 'down']) for (const frame of [2, 3]) {
  const r = SE.renderCharacter(P, { rt: true, pose: 'thrust', dir, frame }), [ax, ay] = { right: [1, 0], left: [-1, 0], down: [0, 1] }[dir]; let far = 0;  // hadap atas: pedang terangkat di samping kepala, jadi tidak diukur
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.data[(y * r.w + x) * 4 + 3] === 255) far = Math.max(far, (x - 48) * ax + (y - 59) * ay);
  assert(Math.abs(far - 21) <= 2, `tusukan ${dir} ${frame}: ujung pedang ${far}`);
}
// hindar hadap bawah/atas: lengan rapat di semua frame (terbuka hanya saat memukul)
for (const view of ['down', 'up']) assert(RT.WARRIOR[view].dodge.rigs.every((q) => q.tuck), `${view}: hindar`);
// debu langkah: keras (alpha 0 atau 255), tidak menyentuh tepi, frame terakhir kosong
for (const dir of ['right', 'down', 'up']) RT.DUST.ms.forEach((_, f) => { const r = RT.dust(dir, f); let n = 0; for (let i = 0; i < r.w * r.h; i++) { const a = r.data[i * 4 + 3], x = i % r.w, y = Math.floor(i / r.w); assert(a === 0 || a === 255); if (a) { n++; assert(x && y && x < r.w - 1 && y < r.h - 1, `debu ${dir} ${f}: tepi`); } } assert.equal(n === 0, f === RT.DUST.ms.length - 1); });
const { windup, dash, tired } = RT.BOAR;
assert.deepEqual([sum(windup.ms) + sum(dash.ms), sum(dash.ms), sum(windup.ms.slice(windup.lock)) + sum(dash.ms), sum(tired.ms)], [850, 150, 350, 1500], 'babi: tanda, melesat, terkunci, istirahat');
// musuh: lama fase dari prototipe-realtime-angka.md bagian 3
{ const K = RT.KING; assert.deepEqual([sum(K.windup.ms), sum(K.dash.ms), sum(K.windup.ms.slice(K.windup.lock)) + sum(K.dash.ms)], [650, 150, 300], 'raja: seruduk'); }
for (const [SET, pose, want] of [[RT.BOAR, 'gore', [600, 300]], [RT.KING, 'stomp', [900, 300]], [RT.KING, 'ring', [700, 300]], [RT.KING, 'rain', [600, 150, 300]], [RT.SLIME, 'leap', [340, 410, 300]], [RT.SLIME, 'splash', [720, 180, 300]], ...[RT.BOAR, RT.KING, RT.SLIME].map((S) => [S, 'hurt', [200]])]) {
  let i = 0; const { ms, parts } = SET[pose]; assert.deepEqual(Object.values(parts).map((n) => sum(ms.slice(i, i += n))), want, pose); assert.equal(i, ms.length, pose);
}
// jalan: tapak mundur sejauh badan maju (60 dan 55 px/detik)
for (const [SET, k, speed] of [[RT.BOAR, 1, 60], [RT.KING, 1.34, 55]]) { const { ms, rigs } = SET.walk, d = (rigs[0].feet[0] - rigs[1].feet[0]) * k; assert(Math.abs(d / ms[0] * 1000 - speed) < 1, `jalan ${speed}: ${d}`); }
for (const [who, SET] of [['boar', RT.BOAR], ['king', RT.KING], ['slime', RT.SLIME]]) for (const [pose, Q] of Object.entries(SET)) for (const dir of ['left', 'right', 'down', 'up']) {
  let prev = ''; assert.equal(Q.ms.length, Q.rigs.length, `${who} ${pose}`);
  // mati: tergeletak sebelum game memudarkannya (0,3-0,8 detik)
  if (pose === 'die') assert(sum(Q.ms.slice(0, 4)) <= 400);
  Q.ms.forEach((_, f) => {
    const r = RT[who](pose, dir, f), at = `${who} ${pose} ${dir} ${f}`, now = Buffer.from(r.data).toString('base64'); assert(!r.oob && !r.edge, `${at}: keluar bingkai`); assert.notEqual(now, prev, `${at}: sama`); prev = now;
    if (who === 'king') { const m = RT.kingMoss(pose, dir, f); let n = 0; for (let i = 3; i < m.data.length; i += 4) { assert(m.data[i] === 0 || m.data[i] === 255); if (m.data[i]) n++; } assert(m.w === r.w && m.h === r.h && n >= 12, `${at}: lumut ${n} piksel`); }
  });
}
console.log('selfcheck-rt OK');
