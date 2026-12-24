// node selfcheck-rt.mjs : gerakan real-time contoh (engine/rt.js, rt-foes.js): lama tiap fase sama dengan prototipe-realtime-angka.md, gambar di dalam bingkai, tiap frame berbeda.
import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const rq = createRequire(import.meta.url), SE = rq('./skills/pixel-sprite-lab/engine/node-load.cjs');
rq('./skills/pixel-sprite-lab/engine/rt.js'); rq('./skills/pixel-sprite-lab/engine/rt-foes.js');
const RT = SE.RT, sum = (a) => a.reduce((s, x) => s + x, 0), P = JSON.parse(fs.readFileSync(new URL('./skills/pixel-sprite-lab/examples/rpg.json', import.meta.url), 'utf8')).find((c) => c.id === 'farhan-warrior');
const finite = (v) => typeof v === 'number' ? Number.isFinite(v) : !v || typeof v !== 'object' || Object.values(v).every(finite);
const ACTIVE = 2;  // jumlah frame fase kena
const LIGHT = { light1: [80, 80, 160], light2: [80, 80, 160], light3: [120, 100, 280], heavy: [350, 100, 350], spin: [150, 100, 300], thrust: [100, 100, 250], riposte: [50, 120, 200], pull: [150, 100, 250], slam: [450, 100, 450] };  // ancang-ancang, kena, pulih (ms)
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
      assert(finite(RT.frame('warrior', pose, dir, frame).rig), `${at}: angka rangka tidak berhingga`);  // NaN = bagian badan hilang tanpa galat
    });
  }
}
// jalan samping: kaki tumpuan mundur sama rata tiap frame, sejauh hero maju (95 px/detik)
for (const leg of [0, 1]) {
  const { ms, rigs } = RT.WARRIOR.side.run, at = rigs.map((q) => q.feet[leg]);
  let n = 0; at.forEach((x, i) => { const z = at[i + 1]; if (x?.length || z === undefined || z.length) return; assert(Math.abs((z - x) / ms[i] * 1000 - 95) < 1, `side kaki ${leg} frame ${i}: ${z - x} px`); n++; });
  assert.equal(n, 3, `side kaki ${leg}: frame menapak`);
}
// irama (referensi Han): satu putaran 560-640 ms, langkah 30 px, ada frame melayang dengan kaki terbuka lebar
{ const { ms, rigs } = RT.WARRIOR.side.run, air = rigs.filter((q) => q.feet.every((f) => f.length)); assert(sum(ms) >= 560 && sum(ms) <= 640); assert(Math.abs(sum(ms) * 0.095 / 2 - 30) < 1);
  assert.equal(air.length, 4); air.forEach((q) => assert(Math.abs(q.feet[0][0] - q.feet[1][0]) >= 19, 'melayang: kaki kurang terbuka')); }
// jalan hadap bawah/atas (catatan Han): satu kaki tumpu di tiap frame, lurus, sepanjang kaki saat diam, sepatunya menyentuh bayangan; kaki lain melangkah
// 2-4 px di atas lantai tanpa keluar dari lebar kaki saat diam; badan naik turun paling banyak 2 px. Diukur dari piksel; node selfcheck-rt.mjs --jalan mencetaknya.
const opaque = (r, x, y) => r.data[(y * r.w + x) * 4 + 3] === 255, white = (r, x, y) => { const k = (y * r.w + x) * 4; return opaque(r, x, y) && Math.min(r.data[k], r.data[k + 1], r.data[k + 2]) > 195; };
function leg(r, hip, left) {
  let n = 0, sole = 0, top = 0; const [a, b] = left ? [41, 47] : [48, 54];
  for (let y = 61; y < 76; y++) for (let x = a; x <= b; x++) if (white(r, x, y)) { n++; sole = y; }
  while ([...Array(b - a + 1)].some((_, i) => opaque(r, a + i, sole + 1))) sole++;  // baris terbawah = garis luar sepatu
  while (![...Array(r.w)].some((_, x) => { const v = r.data[(top * r.w + x) * 4 + 3]; return v > 0 && v < 255; })) top++;  // baris teratas bayangan
  return { n, sole, gap: Math.max(0, top - sole), long: sole - 1 - (57 + 2 + hip) };  // dari sendi pinggul ke sol
}
for (const view of ['down', 'up']) {
  const { idle, run } = RT.WARRIOR[view], draw = (pose, frame) => SE.renderCharacter(P, { rt: true, pose, dir: view, frame }), body = run.rigs.map((q) => q.body + (q.head ? q.head[1] : 0));
  assert(Math.max(...body) - Math.min(...body) <= 2, `${view}: badan naik turun`);
  const still = idle.rigs.flatMap((q, f) => [true, false].map((l) => leg(draw('idle', f), q.hip, l))), longest = Math.max(...still.map((q) => q.long)), wide = (pose, f) => Math.max(...RT.frame('warrior', pose, view, f).rig.legs.flatMap((g) => g.pts.map((p) => Math.abs(p[0] - 48))));
  let steps = [0, 0];
  run.rigs.forEach((q, frame) => {
    const r = draw('run', frame), at = `${view} ${frame}`, stand = q.feet.findIndex((f) => !f[1]), isLeft = (i) => (view === 'up') === (i === 1), a = leg(r, q.hip, isLeft(stand)), b = leg(r, q.hip, isLeft(1 - stand));
    if (process.argv.includes('--jalan')) console.log(`${at}: tumpu ${isLeft(stand) ? 'kiri' : 'kanan'} layar, panjang ${a.long} px (diam ${Math.min(...still.map((s) => s.long))}-${longest}), sepatu ke bayangan ${a.gap} px, kaki lain ${a.sole - b.sole} px lebih tinggi`);
    steps[stand]++; assert.equal(q.feet.filter((f) => !f[1]).length, 1, `${at}: satu kaki tumpu`);
    assert.equal(a.gap, 0, `${at}: sepatu tidak menyentuh bayangan`); assert.equal(a.long, longest, `${at}: kaki tumpu ${a.long} px`);
    const f = q.feet[1 - stand]; assert(f[1] >= 2 && f[1] <= 4 && b.sole < a.sole && a.sole - b.sole <= 4, `${at}: kaki melangkah`);
    assert(a.n >= 8 && b.n >= 8, `${at}: sepatu ${a.n} dan ${b.n} piksel`); assert(wide('run', frame) <= wide('idle', 0), `${at}: lutut atau kaki keluar`);
  });
  assert.deepEqual(steps, [6, 6], `${view}: frame menapak tiap kaki`);
}
// sapuan: tepi luar di jangkauan (1 px), tidak pernah lewat, ujungnya di batas busur saat kena, frame terakhir kosong
const RD = { light1: [37, 110], light2: [37, 110], light3: [41, 130], heavy: [45, 140], spin: [36, 360], riposte: [23, 120] };  // reach + 7 (spin: radius) dan arc dari data/realtime.json elyvane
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
for (const dir of ['right', 'left', 'down', 'up']) for (const frame of [2, 3]) {
  const r = SE.renderCharacter(P, { rt: true, pose: 'thrust', dir, frame }), [ax, ay] = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] }[dir]; let far = 0;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (r.data[(y * r.w + x) * 4 + 3] === 255) far = Math.max(far, (x - 48) * ax + (y - 59) * ay);
  assert(Math.abs(far - 21) <= 2, `tusukan ${dir} ${frame}: ujung pedang ${far}`);
}
// kepala utuh: hadap bawah, sapuan tusukan kosong di tempat kepala (3-26 px di belakang poros); hadap atas, sapuan di balik hero dan ujungnya tetap terlihat di samping atau di atas rambut
for (const pose of ['thrust', 'riposte']) for (const f of [0, 1]) {
  const s = RT.slash(pose, f), r = SE.renderCharacter(P, { rt: true, pose, dir: 'up', frame: RT.WARRIOR.up[pose].hit + f }); let tip = 0;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.data[(y * s.w + x) * 4 + 3]) { const u = x - s.anchor.x, v = y - s.anchor.y; if (pose === 'thrust') assert(u > 2 || u < -26, `tusukan ${f}: kepala tertutup`); if (u > 9 && r.data[((59 - u) * r.w + 48 + v) * 4 + 3] < 255) tip++; }
  if (process.argv.includes('--sapuan')) console.log(pose, f, tip); assert(tip >= 40, `${pose} atas ${f}: ujung sapuan terlihat ${tip} piksel`);
}
// tarikan dan hantaman: kedua sepatu terlihat di tiap frame
for (const pose of ['pull', 'slam']) for (const dir of ['left', 'down', 'up']) RT.WARRIOR[dir === 'left' ? 'side' : dir][pose].ms.forEach((_, frame) => {
  const { rig } = RT.frame('warrior', pose, dir, frame), r = SE.renderCharacter(P, { rt: true, pose, dir, frame });
  rig.legs.forEach((g, i) => { let n = 0; const fx = Math.round(g.foot[0] + (rig.shift || 0)), fy = Math.round(g.foot[1]); for (let y = fy - 3; y <= fy + 2; y++) for (let x = fx - 5; x <= fx + 4; x++) { const k = (y * r.w + x) * 4; if (Math.min(r.data[k], r.data[k + 1], r.data[k + 2]) > 140) n++; } assert(n >= 6, `${pose} ${dir} ${frame}: sepatu ${i} ${n} piksel`); });
});
// lantai retak: bibirnya tepat di radius 46 dan penuh berkeliling di dua frame pertama, tidak ada piksel di luar, frame terakhir kosong
RT.CRACK.ms.forEach((_, f) => {
  const r = RT.crack(f), seen = new Set(); let far = 0, n = 0;
  for (let i = 0; i < r.w * r.h; i++) { const a = r.data[i * 4 + 3]; assert(a === 0 || a === 255); if (!a) continue; n++; const x = i % r.w - r.anchor.x, y = Math.floor(i / r.w) - r.anchor.y, d = Math.hypot(x, y); far = Math.max(far, d); if (d > 44.5) seen.add(Math.floor((Math.atan2(y, x) + Math.PI) * 180 / Math.PI / 5) % 72); }
  assert(far <= 46.5, `retak ${f}: ${far}`); if (f < 2) assert(far >= 45.5 && seen.size === 72, `retak ${f}: bibir ${seen.size}/72`); assert.equal(n === 0, f === RT.CRACK.ms.length - 1);
});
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
