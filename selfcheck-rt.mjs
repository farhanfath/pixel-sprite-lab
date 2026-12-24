// node selfcheck-rt.mjs : gerakan real-time contoh (engine/rt.js, rt-foes.js): lama tiap fase sama dengan prototipe-realtime-angka.md, gambar di dalam bingkai, tiap frame berbeda.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const rq = createRequire(import.meta.url), SE = rq('./skills/pixel-sprite-lab/engine/node-load.cjs');
rq('./skills/pixel-sprite-lab/engine/rt.js'); rq('./skills/pixel-sprite-lab/engine/rt-foes.js'); rq('./skills/pixel-sprite-lab/engine/rt-layers.js');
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
// angka kombo-warrior.md: radius 46, pusat 24 px di depan; delapan frame
assert.deepEqual([RT.CRACK.r, RT.CRACK.ahead, RT.CRACK.ms], [46, 24, [50, 60, 80, 160, 160, 120, 100, 80]], 'retak: radius, jarak, lama frame');
for (const f of [-1, 8, 0.5, NaN, undefined]) assert.throws(() => RT.crack(f), /no crack frame/, `retak: frame ${f}`);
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
for (const [SET, pose, want] of [[RT.BOAR, 'gore', [600, 300]], [RT.KING, 'stomp', [900, 300]], [RT.KING, 'ring', [700, 300]], [RT.KING, 'rain', [600, 150, 300]], [RT.SLIME, 'leap', [340, 410, 300]], [RT.SLIME, 'splash', [720, 180, 300]], [RT.FUNGUS, 'puff', [800, 300]], [RT.FUNGUS, 'toss', [900, 300]], ...[RT.BOAR, RT.KING, RT.SLIME, RT.FUNGUS].map((S) => [S, 'hurt', [200]])]) {
  let i = 0; const { ms, parts } = SET[pose]; assert.deepEqual(Object.values(parts).map((n) => sum(ms.slice(i, i += n))), want, pose); assert.equal(i, ms.length, pose);
}
// jalan: tapak mundur sejauh badan maju (60 dan 55 px/detik)
for (const [SET, k, speed] of [[RT.BOAR, 1, 60], [RT.KING, 1.34, 55]]) { const { ms, rigs } = SET.walk, d = (rigs[0].feet[0] - rigs[1].feet[0]) * k; assert(Math.abs(d / ms[0] * 1000 - speed) < 1, `jalan ${speed}: ${d}`); }
for (const [who, SET] of [['boar', RT.BOAR], ['elder', RT.BOAR], ['king', RT.KING], ['slime', RT.SLIME], ['fungus', RT.FUNGUS]]) for (const [pose, Q] of Object.entries(SET)) for (const dir of ['left', 'right', 'down', 'up']) {
  let prev = ''; assert.equal(Q.ms.length, Q.rigs.length, `${who} ${pose}`);
  // mati: tergeletak sebelum game memudarkannya (0,3-0,8 detik)
  if (pose === 'die') assert(sum(Q.ms.slice(0, 4)) <= 400);
  Q.ms.forEach((_, f) => {
    const r = RT[who](pose, dir, f), at = `${who} ${pose} ${dir} ${f}`, now = Buffer.from(r.data).toString('base64'); assert(!r.oob && (!r.edge || Q.rigs[f].puff && who === 'fungus'), `${at}: keluar bingkai`); assert.notEqual(now, prev, `${at}: sama`); prev = now;  // awan Kepul memang sampai tepi bingkai
    if (who === 'king') { const m = RT.kingMoss(pose, dir, f); let n = 0; for (let i = 3; i < m.data.length; i += 4) { assert(m.data[i] === 0 || m.data[i] === 255); if (m.data[i]) n++; } assert(m.w === r.w && m.h === r.h && n >= 12, `${at}: lumut ${n} piksel`); }
  });
}
// jangkar = titik kaki, sama di tiap frame; saat diam, piksel terbawah ada di situ (hadap bawah/atas: kaki depan sampai 4 px lebih rendah).
// Arah: hadap kanan, tanda muka (mata, pipi, atau moncong) ada di kanan jangkar, kiri sebaliknya, bawah terlihat, atas tidak
for (const [who, SET, draw, foot, mark] of [['warrior', RT.WARRIOR.side, (pose, dir, frame) => SE.renderCharacter(P, { rt: true, pose, dir, frame }), [48, 70], '#272233'],
  ['slime', RT.SLIME, RT.slime, [40, 50], '#cfaebe'], ['fungus', RT.FUNGUS, RT.fungus, [48, 58], '#e8a8a8'], ['boar', RT.BOAR, RT.boar, [44, 54], '#c08a78'], ['elder', RT.BOAR, RT.elder, [44, 54], '#b08a86'], ['king', RT.KING, RT.king, [64, 84], '#a07070']]) for (const dir of ['right', 'left', 'down', 'up']) {
  for (const [pose, Q] of Object.entries(SET)) Q.ms.forEach((_, f) => { const { x, y } = draw(pose, dir, f).anchor; assert.deepEqual([x, y], foot, `${who} ${pose} ${dir} ${f}: jangkar`); });
  const r = draw('idle', dir, 0), rgb = parseInt(mark.slice(1), 16); let low = 0, n = 0, sum = 0;
  for (let i = 0; i < r.w * r.h; i++) if (r.data[i * 4 + 3] === 255) { low = Math.floor(i / r.w); if ((r.data[i * 4] << 16 | r.data[i * 4 + 1] << 8 | r.data[i * 4 + 2]) === rgb) { n++; sum += i % r.w - foot[0]; } }
  assert(low >= foot[1] && low <= foot[1] + (dir === 'down' || dir === 'up' ? 4 : 0), `${who} ${dir}: kaki di baris ${low}, jangkar ${foot[1]}`);
  if (process.argv.includes('--arah')) console.log(who, dir, low, n, sum / n);
  assert(dir === 'up' ? n === 0 : n > 0 && (dir === 'down' || (dir === 'right' ? sum > 0 : sum < 0)), `${who} ${dir}: tanda muka ${n} piksel, ${sum / n} px dari jangkar`);
}
// Jamur: alasnya di lantai di tiap frame (tidak melompat), warnanya jamur battle, awan Kepul = bentuk tandanya di game: 36 px dari tepi kotak kaki 24x21 (tengahnya 9,5 px di atas jangkar), penuh sampai tepi sejak frame kena, spora lepas di tengah tanda
{ const at = (r, i) => [i % r.w - r.anchor.x + 0.5, Math.floor(i / r.w) - r.anchor.y + 0.5], F = JSON.parse(fs.readFileSync(new URL('./skills/pixel-sprite-lab/examples/foes.json', import.meta.url), 'utf8')).find((q) => q.id === 'jamur-racun');
  for (const [pose, Q] of Object.entries(RT.FUNGUS)) for (const dir of ['right', 'left', 'down', 'up']) Q.ms.forEach((_, f) => {
    const r = RT.fungus(pose, dir, f), k = `jamur ${pose} ${dir} ${f}`; let foot = 0, far = 0, rim = 0, full = 0; const seen = new Set();
    for (let i = 0; i < r.w * r.h; i++) { const [x, y] = at(r, i), d = Math.hypot(Math.max(0, Math.abs(x) - 12), Math.max(0, Math.abs(y + 9.5) - 10.5)), on = r.data[i * 4 + 3] === 255; if (d > 34 && d <= 36) { rim++; if (on) full++; } if (!on) continue; if (y > 0 && y < 1 && Math.abs(x) < 14) foot++; far = Math.max(far, d); seen.add('#' + [0, 1, 2].map((e) => r.data[i * 4 + e].toString(16).padStart(2, '0')).join('')); }
    assert(foot >= 5, `${k}: alas ${foot} piksel di lantai`); assert(seen.has(F.colors.body), `${k}: warna tudung`);
    if (Q.rigs[f].puff) { assert(f >= Q.parts.windup && far <= 36, `${k}: awan sampai ${far}`); if (f === Q.parts.windup) assert(far > 35.4 && full / rim > 0.85, `${k}: tepi awan ${full} dari ${rim}`); }
    else assert(pose !== 'puff' || f < Q.parts.windup, `${k}: tanpa awan`);
  });
  assert.equal(sum(RT.FUNGUS.toss.ms.slice(0, RT.FUNGUS.toss.off)), 450); }
// genangan: lingkaran penuh radius 24 di fase loop, tepi putus-putus, tidak ada merah, putaran tidak meloncat (isi dan tepi diam), frame terakhir kosong
{ const P = RT.POOL, get = (f) => RT.pool(f), full = []; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (Math.hypot(x - 23.5, y - 23.5) <= 24) full.push(y * 48 + x);
  assert.deepEqual([P.r, P.w, P.h, P.x, P.y, P.parts, P.ms.length], [24, 48, 48, 24, 24, { muncul: 4, loop: 8, hilang: 4 }, 16]);
  for (const f of [-1, 16, 0.5, NaN]) assert.throws(() => get(f), /no pool frame/);
  P.ms.forEach((_, f) => { const { data } = get(f); let n = 0; for (let i = 0; i < 48 * 48; i++) { const a = data[i * 4 + 3]; assert(a === 0 || a === 255); if (!a) continue; n++; assert(full.includes(i), `genangan ${f}: di luar radius`); assert(data[i * 4 + 1] > data[i * 4], `genangan ${f}: bukan hijau`); }
    if (f >= 3 && f < 12) assert.equal(n, full.length, `genangan ${f}: bolong`); assert.equal(n === 0, f === 15, `genangan ${f}`); });
  const rim = full.filter((i) => Math.hypot(i % 48 - 23.5, Math.floor(i / 48) - 23.5) > 22.5), a = get(4).data; for (let f = 5; f < 12; f++) { const b = get(f).data; assert(rim.every((i) => a[i * 4] === b[i * 4]), `genangan ${f}: tepi bergerak`); assert.notDeepEqual(a, b); }
  const s = RT.SPORE.ms.map((_, f) => Buffer.from(RT.spore(f).data).toString('hex')); assert.equal(new Set(s).size, 4, 'spora: empat frame berbeda'); }
// gambar Jamur, spora, genangan, ketiga Babi, lumut Raja, dan serpihannya terkunci (disetujui 24 Des 2026), piksel penuh saja: tanpa bayangan, seperti lembar game. Sengaja diubah: ambil sidik baru dengan --sidik
{ const FINAL = { idle: 'd2658181d8', walk: 'aabc1d6b44', puff: '50c756de3f', toss: '860b1b593f', tired: 'bbcdcd2a62', hurt: 'b2eeb5151a', die: '7eb18547e2', spora: '3772251ced', genangan: '02bad932a0',
    tua_windup: '174bbd19d6', tua_dash: 'b47a647fc3', tua_tired: '47e140b885', tua_idle: '0216516dd1', tua_walk: 'fc2103598e', tua_gore: 'a9e4b0aaa7', tua_hurt: 'cc9bb3723f', tua_die: '1874867fbd', serpihan: 'c0de241ca4',
    babi_windup: '311212a31c', babi_dash: 'fe6dde949a', babi_tired: 'e1ed5e04b9', babi_idle: '5be3b20556', babi_walk: 'c40dc84f87', babi_gore: '4541aa59e3', babi_hurt: 'bf69fe75c5', babi_die: 'f6b6671dd7',
    raja_idle: '872d757ad1', raja_walk: 'cd8ea39854', raja_windup: 'e51e06263b', raja_dash: '0d9cf05c49', raja_stomp: '2daa387c9c', raja_ring: '2e68b2f3c2', raja_rain: 'b58c3bfc96', raja_roar: '483f49b7d8', raja_tired: 'f9512c2724', raja_hurt: '9de76dcac0', raja_die: '4d3f2fc284',
    lumut_idle: '7856426662', lumut_walk: '094c18d8ff', lumut_windup: '952c47bc78', lumut_dash: 'da003b20cd', lumut_stomp: '2ea9bc6392', lumut_ring: 'a977a14507', lumut_rain: '13b803628b', lumut_roar: '13ee297b10', lumut_tired: '9077e5e902', lumut_hurt: '5e47ad7da3', lumut_die: 'd6de1129b8' };
  const sha = (list) => { const h = createHash('sha1'); for (const { data } of list) h.update(data.map((v, i) => data[i | 3] === 255 ? v : 0)); return h.digest('hex').slice(0, 10); };
  const each = (ms, draw) => sha(['right', 'down', 'up'].flatMap((dir) => ms.map((_, f) => draw(dir, f)))), poses = (SET, draw, tag) => Object.fromEntries(Object.entries(SET).map(([pose, Q]) => [tag + pose, each(Q.ms, (dir, f) => draw(pose, dir, f))]));
  const got = { ...poses(RT.FUNGUS, RT.fungus, ''), ...poses(RT.BOAR, RT.elder, 'tua_'), ...poses(RT.BOAR, RT.boar, 'babi_'), ...poses(RT.KING, RT.king, 'raja_'), ...poses(RT.KING, RT.kingMoss, 'lumut_'), serpihan: each(RT.FLAKES.ms, RT.flakes), spora: sha(RT.SPORE.ms.map((_, f) => RT.spore(f))), genangan: sha(RT.POOL.ms.map((_, f) => RT.pool(f))) };
  if (process.argv.includes('--sidik')) console.log(JSON.stringify(got));
  assert.deepEqual(got, FINAL, 'musuh: gambar final berubah'); }
// Babi Taring Tua: gerakan dan badan Babi Hutan, tetapi ubannya terlihat di tiap frame dan warnanya tidak ada di Babi Hutan
for (const [pose, Q] of Object.entries(RT.BOAR)) for (const dir of ['right', 'left', 'down', 'up']) Q.ms.forEach((_, f) => {
  const pale = (r) => { let n = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] === 255 && Math.min(r.data[i], r.data[i + 1], r.data[i + 2]) > 185) n++; return n; }, a = pale(RT.elder(pose, dir, f)), b = pale(RT.boar(pose, dir, f));
  assert(a >= 18 && a > b * 2, `taring tua ${pose} ${dir} ${f}: ${a} piksel uban, Babi Hutan ${b}`);
});
// serpihan lumut Raja: 0,4 detik, di bingkai dan jangkar Raja, hijau semua, jatuh dari punggung sampai lantai
{ const D = RT.FLAKES; assert.deepEqual([sum(D.ms), D.w, D.h, D.x, D.y], [400, 128, 104, 64, 84]); for (const f of [-1, 6, 0.5]) assert.throws(() => RT.flakes('right', f), /no moss flake/);
  for (const dir of ['right', 'left', 'down', 'up']) { const mid = D.ms.map((_, f) => { const r = RT.flakes(dir, f); let n = 0, y = 0; assert(!r.oob && !r.edge, `serpihan ${dir} ${f}`); for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3]) { n++; y += Math.floor(i / 4 / D.w); } assert(n >= 25, `serpihan ${dir} ${f}: ${n}`); return y / n; });
    assert(mid[5] - mid[0] > 20 && [2, 3, 4, 5].every((f) => mid[f] > mid[f - 1]), `serpihan ${dir}: ${mid}`); } }
// lumut Raja: Raja + lapisan lumut = Raja berlumut, dan lembar Raja sendiri tanpa warna lumut
for (const [pose, Q] of Object.entries(RT.KING)) for (const dir of ['right', 'left', 'down', 'up']) Q.ms.forEach((_, f) => {
  const a = RT.king(pose, dir, f), m = RT.kingMoss(pose, dir, f), all = RT.king(pose, dir, f, true), at = `raja ${pose} ${dir} ${f}`; let green = 0;
  assert.deepEqual(m.anchor, a.anchor, `${at}: jangkar lumut`);
  for (let i = 0; i < a.data.length; i += 4) {
    const top = m.data[i + 3] ? m : a; if (m.data[i + 3] && m.data[i] === 0x4f && m.data[i + 1] === 0x8a && m.data[i + 2] === 0x3a) green++;
    assert(!(a.data[i] === 0x4f && a.data[i + 1] === 0x8a && a.data[i + 2] === 0x3a), `${at}: lumut di lembar Raja`);
    if (all.data[i + 3] === 255 || top.data[i + 3] === 255) for (let e = 0; e < 4; e++) assert(top.data[i + e] === all.data[i + e], `${at}: Raja + lumut berbeda dari Raja berlumut`);
  }
  assert(green > 0, `${at}: tanpa hijau lumut`);
});
// lapisan (rt-layers.js): badan + wajah + rambut + tabel warna = gambar utuh, 0 piksel beda, di tiap gerakan RT.WARRIOR. Pilihan lain bergilir tiap frame;
// node selfcheck-rt.mjs --lapisan mencoba semua rambut x wajah (sekitar satu menit)
{
  const L = RT.layers, ALL = process.argv.includes('--lapisan'), HAIR = SE.Hair.list, FACE = Object.keys(L.FACES), C = L.colors(P), sha = {}; let turn = 0;
  const solid = (r) => r.data.map((v, i) => r.data[i | 3] === 255 ? v : 0);  // tanpa bayangan lantai
  const paint = (index, c = {}) => {
    const ramp = [...C.base]; for (const [k, id] of Object.entries(c)) for (const [m, v] of Object.entries(C[k][id])) ramp[m] = v;
    const d = new Uint8ClampedArray(index.length * 4); index.forEach((v, i) => { if (v) d.set([...ramp[Math.floor((v - 1) / 5)][(v - 1) % 5], 255], i * 4); }); return d;
  };
  const same = (a, b, at) => assert(Buffer.compare(Buffer.from(a.buffer), Buffer.from(b.buffer)) === 0, `${at}: lapisan tidak sama dengan gambar utuh`);
  // harapan yang ditulis tangan, supaya mesin tidak memeriksa dirinya sendiri
  assert.deepEqual([L.DARK, L.CLEAR, L.DARK_BROW], [255, 254, ['buzz', 'hijab']]);
  // bahan 2 tingkat 0-4 (11-15) digelapkan: hanya tingkat 2, 3, 4 yang turun; wajah menang atas badan; 0 tetap 0
  assert.deepEqual(L.compose([11, 12, 13, 14, 15, 9, 9, 9, 0], [0, 0, 0, 0, 0, 14, 14, 0, 0], [255, 255, 255, 255, 255, 254, 255, 0, 255]), [11, 12, 12, 13, 14, 0, 13, 9, 0], 'susunan: aturan 255 dan 254');
  // isi wajah saat diam hadap bawah, dari (41, 38): b alis, e mata, w putih mata, s hidung, p pipi, m mulut
  { const LETTER = { 0: 's', 1: 'p', 3: 'b', 4: 'e', 5: 'w', 6: 'm' }, eyes = ['.bbb......bbb.', '..............', '.eee......eee.', '.wwe......wew.', '.wee......eew.'], nose = '.......s......', smile = ['.....m..m.....', '......mm......'];
    const WANT = { senyum: [...eyes, nose, ...smile], tenang: [...eyes, nose, '..............', smile[1]], merona: [...eyes, '.pp....s...pp.', ...smile], lentik: [...eyes.map((q, i) => i === 2 ? 'eeee......eeee' : q), nose, ...smile] };
    assert.deepEqual(Object.keys(L.FACES), Object.keys(WANT));
    for (const [id, want] of Object.entries(WANT)) { const at = { pose: 'idle', dir: 'down', frame: 0 }, f = L.face(P, at, id, L.body(P, at)), cell = (y, x) => { const v = f[(38 + y) * 96 + 41 + x]; return v ? LETTER[Math.floor((v - 1) / 5)] : '.'; };
      assert.deepEqual(want.map((q, y) => [...q].map((_, x) => cell(y, x)).join('')), want, `wajah ${id}`); assert.equal(f.filter(Boolean).length, want.join('').replaceAll('.', '').length, `wajah ${id}: piksel di luar wajah`);
      const up = { ...at, dir: 'up' }; assert(L.face(P, up, id, L.body(P, up)).every((v) => !v), `wajah ${id}: terlihat dari belakang`); } }
  // tabel warna: nada dasar ada di tingkat 3. Bahan 2 rambut, 3 alis, 4 mata, 7 baju; alis buzz dan hijab = 40% rambut + 60% #2b2026
  { const hex = (m) => Object.fromEntries(Object.entries(m).map(([k, r]) => [k, '#' + r[3].map((v) => v.toString(16).padStart(2, '0')).join('')])), each = (g) => Object.fromEntries(Object.entries(C[g]).map(([k, m]) => [k, hex(m)]));
    const HAIRS = { hitam: ['#2f2a33', '#2d242b'], cokelatTua: ['#4e3326', '#392826'], cokelat: ['#7a4b2e', '#4b3129'], pirang: ['#d9a45a', '#71553b'], merah: ['#9c3f2c', '#582c28'], abu: ['#8d8a92', '#524a51'], biru: ['#33456e', '#2e2f43'], ungu: ['#5c3f6e', '#3f2c43'] }, pair = (f) => Object.fromEntries(Object.entries(HAIRS).map(([k, v]) => [k, f(v)]));
    assert.deepEqual(each('hair'), pair(([h]) => ({ 2: h, 3: h })), 'warna rambut'); assert.deepEqual(each('hairDarkBrow'), pair(([h, b]) => ({ 2: h, 3: b })), 'alis gelap');
    assert.deepEqual(each('eye'), { cokelat: { 4: '#4a2f22' }, hitam: { 4: '#272233' }, hijau: { 4: '#2f5a44' }, biru: { 4: '#2c4a78' } }, 'warna mata');
    const SKIN = { porselen: ['#f6d2b8', '#f9aca5'], terang: ['#efc19d', '#f5a294'], kuning: ['#e7b88a', '#f09c88'], sawo: ['#c98d5f', '#de826e'], cokelat: ['#a8693f', '#c96b5a'], gelap: ['#7a4a2c', '#ad584e'] };  // kulit, pipi; bahan 11 = kulit juga
    const TOP = { '#a3262c': '#a3262c', navy: '#2e3a5c', arang: '#3b3a42', putih: '#eeeae2', krem: '#e6d6b8', merah: '#c0453c', bata: '#b4583a', oranye: '#e08a3c', kuning: '#e7c04f', hijau: '#4f9a62', toska: '#2f9a96', biru: '#3f78c0', denim: '#4a6a9a', ungu: '#7a54a8', pink: '#e07a98', maroon: '#7d2f3f', zaitun: '#7a7f3e', abu: '#8e8c94', cokelat: '#8a5a3a', khaki: '#b89a6a', hitam: '#2b2830' };
    assert.deepEqual(each('skin'), Object.fromEntries(Object.entries(SKIN).map(([k, [a, b]]) => [k, { 0: a, 1: b, 11: a }])), 'warna kulit');
    assert.deepEqual(each('top'), Object.fromEntries(Object.entries(TOP).map(([k, v]) => [k, { 7: v }])), 'warna baju');
    assert.deepEqual([Object.keys(C.top)[0], hex(C.top['#a3262c']), Object.keys(C.top).length], ['#a3262c', { 7: '#a3262c' }, 21], 'baju bawaan'); assert.deepEqual([hex(C.base)[2], hex(C.base)[4], hex(C.base)[7]], ['#2f2a33', '#272233', '#a3262c'], 'warna bawaan'); }
  // jumlah bagian yang terpisah (bersentuhan sudut = satu)
  const parts = (on) => { const seen = new Uint8Array(on.length); let n = 0; on.forEach((v, s) => { if (!v || seen[s]) return; n++; const todo = [s]; seen[s] = 1; while (todo.length) { const i = todo.pop(); for (const d of [-97, -96, -95, -1, 1, 95, 96, 97]) if (on[i + d] && !seen[i + d]) { seen[i + d] = 1; todo.push(i + d); } } }); return n; };
  assert(C.base.length * 5 < L.CLEAR);  // nomor bahan tidak menyentuh dua nilai khusus
  assert.deepEqual(L.compose([9, 9, 9, 9, 0], [0, 14, 14, 0, 0], [L.CLEAR, L.CLEAR, L.DARK, 0, L.CLEAR]), [0, 0, 13, 9, 0], 'susunan: kosongkan dan gelapkan');
  const names = Object.values(RT.WARRIOR.side).map((Q) => Q.name); assert(names.every(Boolean) && new Set(names).size === names.length, 'tiap gerakan punya nama lembar sendiri');
  for (const [view, T] of Object.entries(RT.WARRIOR)) for (const [pose, Q] of Object.entries(T)) Q.ms.forEach((_, frame) => {
    const dir = view === 'side' ? 'right' : view, at = { pose, dir, frame }, b = L.body(P, at), whole = solid(SE.renderCharacter(P, { rt: true, ...at })), own = L.hair(P, at, P.hair.style, b);
    assert(!own.includes(L.CLEAR), `${pose} ${dir} ${frame}: Warrior bawaan tidak mengosongkan piksel`);
    same(paint(L.compose(b.index, L.face(P, at, 'senyum', b), own)), whole, `${pose} ${dir} ${frame} bawaan`);
    (sha[RT.WARRIOR.side[pose].name] ??= createHash('sha1')).update(whole);
    turn++;
    for (const [i, hair] of HAIR.entries()) { if (!ALL && (i + turn) % 5) continue; const h = L.hair(P, at, hair, b);
      assert(parts(L.compose(b.index, new Uint8Array(h.length), h)) <= parts(b.index), `${pose} ${dir} ${frame} ${hair}: rambut lepas dari kepala`);
      for (const [j, face] of FACE.entries()) { if (!ALL && (i + j + turn) % 4) continue;
        const r = SE.renderCharacter(L.wear(P, { hair, face }), { rt: true, index: true, ...at, turn: b.turn }), k = `${pose} ${dir} ${frame} ${hair} ${face}`;
        assert(!r.oob && !r.edge, `${k}: keluar bingkai`); assert.deepEqual(L.compose(b.index, L.face(P, at, face, b), h), r.index, k);
      } }
  });
  // warna: tiap pilihan lewat tabel = digambar langsung; alis rambut 'buzz' dan 'hijab' punya tabel sendiri
  const at = { pose: 'idle', dir: 'down', frame: 0 }, b = L.body(P, at);
  for (const hair of ['quiff', ...L.DARK_BROW]) for (let i = 0; i < Object.keys(C.top).length; i++) {
    const pick = (k) => Object.keys(C[k])[i % Object.keys(C[k]).length], hk = L.DARK_BROW.includes(hair) ? 'hairDarkBrow' : 'hair', c = { skin: pick('skin'), [hk]: pick('hair'), eye: pick('eye'), top: pick('top') };
    same(paint(L.compose(b.index, L.face(P, at, 'merona', b), L.hair(P, at, hair, b)), c), solid(SE.renderCharacter(L.wear(P, { ...c, hair, face: 'merona', hairColor: c[hk] }), { rt: true, ...at })), `warna ${hair} ${JSON.stringify(c)}`);
  }
  sha.lantai_hantaman = createHash('sha1'); RT.CRACK.ms.forEach((_, f) => sha.lantai_hantaman.update(RT.crack(f).data));
  // gambar yang sudah masuk main terkunci (24 Des 2026); kalau diubah dengan sengaja, ambil sidik baru dengan --sidik. Gerakan baru tidak wajib masuk sini.
  const FINAL = { diam: '10796b2676', jalan: '38c68be1e0', ringan_1: '143a0b8c25', ringan_2: '5e70a0f557', ringan_3: '23e40eccd2', berat: '8ce36ccf50', tebas_putar: 'c02ac3260b', tusukan: 'e7c8091f4f', balas_kilat: '8f81d6f4ec', hindar: '13cd90ce4e', tangkis: '5c78bc2d45', api: 'e92f9c56cf', kena: 'e9ba5d4c6b', mati: '8660d374cb', tarikan: 'dac810e79c', hantaman: 'f91ecdfec2', lantai_hantaman: 'b849baaa0a' };
  const got = Object.fromEntries(Object.entries(sha).map(([k, v]) => [k, v.digest('hex').slice(0, 10)]));
  if (process.argv.includes('--sidik')) console.log(JSON.stringify(got));
  for (const [name, want] of Object.entries(FINAL)) assert.equal(got[name], want, `${name}: gambar final berubah`);
}
// scripts/rt-contoh.mjs: 19 PNG lapisan dan entrinya dibaca seperti game membacanya; sebagian lembar tidak menulis lapisan dan tidak merusak manifes lengkap; mode salah ketik ditolak
if (spawnSync('ffmpeg', ['-version']).status !== 0) { assert(!process.env.CI, 'CI butuh ffmpeg'); console.log('selfcheck-rt: tanpa ffmpeg, keluaran rt-contoh.mjs dilewati'); }
else {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-contoh-')), L = RT.layers, U = 'farhan-warrior', dir = (d) => path.join(tmp, d), json = (d) => JSON.parse(fs.readFileSync(path.join(dir(d), 'anim_realtime.usulan.json'), 'utf8')).units;
  const walk = (p) => fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(p, e.name)) : [e.name]), list = (d) => walk(path.join(dir(d), 'assets/realtime')).sort();
  const run = (d, ...args) => new Promise((ok) => { const p = spawn(process.execPath, [fileURLToPath(new URL('./scripts/rt-contoh.mjs', import.meta.url)), dir(d), ...args], { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', (c) => { err += c; }); p.on('close', (code) => ok({ code, err })); });
  try {
    const OLD = { [U]: { actions: { diam: { new: 'lama' }, tangkis: { new: 'lama' } }, sapuan: { berat: 'lama' }, lantai: 'lama', lapisan: 'lama' }, 'babi-hutan': { actions: { jalan: 'lama' } } };
    fs.mkdirSync(dir('satu')); fs.writeFileSync(path.join(dir('satu'), 'anim_realtime.usulan.json'), JSON.stringify({ units: OLD }));
    fs.mkdirSync(dir('penuh')); fs.writeFileSync(path.join(dir('penuh'), 'anim_realtime.usulan.json'), JSON.stringify({ units: { ...OLD, 'unit-basi': { actions: {} } } }));
    const RAJA = { 'babi-hutan-raja': { actions: { diam: { new: 'lama' } }, serpihan: 'lama' } }; fs.mkdirSync(dir('serpihan')); fs.writeFileSync(path.join(dir('serpihan'), 'anim_realtime.usulan.json'), JSON.stringify({ units: { ...OLD, ...RAJA } }));
    const [all, one, typo, whole, foes, moss] = await Promise.all([run('lapisan', 'lapisan'), run('satu', 'pasang', 'tangkis'), run('salah', 'pasnag'), run('penuh', 'pasang'), run('musuh', 'musuh'), run('serpihan', 'pasang', 'serpihan')]);
    for (const r of [all, whole, foes, moss]) assert.equal(r.code, 0, r.err);
    // pasang tanpa nama lembar: manifes basi diganti seluruhnya, dan tiap PNG disebut manifes, tidak kurang dan tidak lebih
    { const got = json('penuh'), text = JSON.stringify(got), base = path.join(dir('penuh'), 'assets/realtime'), files = fs.readdirSync(base, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.png')).sort();
      assert.deepEqual(Object.keys(got).sort(), ['babi-hutan', 'babi-hutan-raja', 'babi-taring-tua', 'farhan-archer', U, 'jamur-racun', 'lendir-lumut'], 'pasang: unit'); assert(!text.includes('"lama"'), 'pasang: entri basi tertinggal');
      assert.deepEqual([...new Set(text.match(/[\w/-]+\.png/g))].sort(), files, 'pasang: berkas dan manifes');
      // semua lembar, ditulis tangan: yang hilang dari berkas dan manifes sekaligus tetap ketahuan
      const NAMA = {
        'babi-hutan': 'diam istirahat jalan kena mati sabet seruduk',
        'babi-hutan-raja': 'cincin cincin_lumut diam diam_lumut hentak hentak_lumut hujan hujan_lumut istirahat istirahat_lumut jalan jalan_lumut kena kena_lumut mati mati_lumut raungan raungan_lumut serpihan seruduk seruduk_lumut',
        'babi-taring-tua': 'diam istirahat jalan kena mati sabet seruduk',
        'farhan-archer': 'diam jalan kaki_lari kaki_pelan panah_cepat',
        [U]: 'api balas_kilat berat debu_jalan diam hantaman hindar jalan kena lantai_hantaman mati ringan_1 ringan_2 ringan_3 sapuan_balas_kilat sapuan_berat sapuan_ringan_1 sapuan_ringan_2 sapuan_ringan_3 sapuan_tebas_putar sapuan_tusukan tangkis tarikan tebas_putar tusukan',
        [`${U}/lapisan`]: 'badan rambut_bob rambut_bun rambut_buzz rambut_comma rambut_crop rambut_curly rambut_frenchcrop rambut_hijab rambut_long rambut_ponytail rambut_quiff rambut_sidepart rambut_spiky rambut_textured wajah_lentik wajah_merona wajah_senyum wajah_tenang',
        'jamur-racun': 'diam genangan istirahat jalan kena kepul lempar mati spora',
        'lendir-lumut': 'cipratan diam istirahat jalan kena lompat mati' };
      assert.deepEqual(files, Object.entries(NAMA).flatMap(([d, f]) => f.split(' ').map((x) => `${d}/${x}.png`)).sort(), 'pasang: daftar lembar');
      // efek berdiri sejajar dengan actions, tidak di dalamnya
      assert.deepEqual(Object.keys(got['babi-hutan-raja'].actions).sort().join(' '), 'cincin diam hentak hujan istirahat jalan kena mati raungan seruduk', 'pasang: actions Raja');
      // mode musuh = bagian musuh dari pasang; pasang serpihan hanya menulis serpihan dan membiarkan entri lain
      { const part = json('musuh'), at = path.join(dir('musuh'), 'assets/realtime'), mine = files.filter((f) => !f.startsWith('farhan-')); assert.deepEqual(part, Object.fromEntries(Object.entries(got).filter(([id]) => !id.startsWith('farhan-'))), 'musuh: entri');
        assert.deepEqual(fs.readdirSync(at, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.png')).sort(), mine, 'musuh: daftar lembar'); for (const f of mine) assert(fs.readFileSync(path.join(at, f)).equals(fs.readFileSync(path.join(base, f))), `musuh: ${f}`);
        assert.deepEqual(json('serpihan'), { ...OLD, 'babi-hutan-raja': { ...RAJA['babi-hutan-raja'], serpihan: got['babi-hutan-raja'].serpihan } }, 'pasang serpihan: entri'); assert.deepEqual(list('serpihan'), ['serpihan.png'], 'pasang serpihan: hanya lembar itu');
        assert(fs.readFileSync(path.join(dir('serpihan'), 'assets/realtime/babi-hutan-raja/serpihan.png')).equals(fs.readFileSync(path.join(base, 'babi-hutan-raja/serpihan.png'))), 'pasang serpihan: gambar'); }
      // entri ditulis tangan, dan sidik piksel tiap PNG sesudah dibaca lagi (ukuran + RGBA; --sidik mencetak yang baru). at = mulai tiap frame, 0..1 dari lama fasenya
      const n = (a, b) => Array.from({ length: b - a }, (_, i) => a + i), foe = (id, size, anchor) => (name, phases) => [name, { new: { sheet: `${id}/${name}.png`, size, anchor, rows: ['right', 'down', 'up'], phases } }], jamur = foe('jamur-racun', [96, 96], [48, 58]), tua = foe('babi-taring-tua', [88, 68], [44, 54]);
      const WANT = { 'jamur-racun': {
        actions: Object.fromEntries([
          jamur('diam', { loop: { frames: n(0, 6), ms: [200, 180, 200, 200, 180, 200] } }), jamur('jalan', { loop: { frames: n(0, 6), ms: [110, 110, 120, 120, 110, 130] } }),
          jamur('kepul', { windup: { frames: n(0, 8), at: [0, 0.113, 0.238, 0.363, 0.488, 0.625, 0.75, 0.875] }, recover: { frames: n(8, 12), at: [0, 0.2, 0.433, 0.7] } }),
          jamur('lempar', { windup: { frames: n(0, 8), at: [0, 0.111, 0.244, 0.378, 0.5, 0.567, 0.678, 0.833] }, recover: { frames: n(8, 11), at: [0, 0.3, 0.633] } }),
          jamur('istirahat', { loop: { frames: n(0, 6), ms: [170, 150, 170, 150, 170, 150] }, bangkit: { frames: [6, 7], at: [0, 0.45] } }),
          jamur('kena', { play: { frames: n(0, 4), ms: [50, 50, 50, 50], loop: false } }), jamur('mati', { play: { frames: n(0, 7), ms: [60, 80, 80, 90, 100, 110, 130], loop: false } })]),
        spora: { sheet: 'jamur-racun/spora.png', size: [16, 16], anchor: [8, 8], lepas: { at: 0.5, right: [7, -24], down: [0, -21], up: [0, -27] }, phases: { loop: { frames: n(0, 4), ms: [90, 90, 90, 90] } } },
        genangan: { sheet: 'jamur-racun/genangan.png', size: [48, 48], anchor: [24, 24], radius: 24, phases: { muncul: { frames: n(0, 4), ms: [60, 60, 70, 80], loop: false }, loop: { frames: n(4, 12), ms: Array(8).fill(130) }, hilang: { frames: n(12, 16), ms: [80, 80, 90, 100], loop: false } } }
      }, 'babi-taring-tua': {
        actions: Object.fromEntries([
          tua('diam', { loop: { frames: n(0, 6), ms: [220, 180, 220, 220, 180, 220] } }), tua('jalan', { loop: { frames: n(0, 8), ms: Array(8).fill(67) } }),
          tua('sabet', { windup: { frames: n(0, 6), at: [0, 0.133, 0.283, 0.433, 0.6, 0.8] }, recover: { frames: n(6, 10), at: [0, 0.233, 0.433, 0.7] } }),
          tua('seruduk', { windup: { frames: n(0, 10), at: [0, 0.114, 0.257, 0.371, 0.486, 0.6, 0.714, 0.771, 0.843, 0.929] }, active: { frames: [10, 11, 12], at: [0, 0.333, 0.667] }, recover: { frames: [12, 13, 14, 15], at: [0, 0.133, 0.4, 0.667] } }),
          tua('istirahat', { loop: { frames: n(0, 8), ms: [140, 110, 140, 110, 140, 110, 140, 110] }, bangkit: { frames: [8, 9], at: [0, 0.5] } }),
          tua('kena', { play: { frames: n(0, 4), ms: [50, 50, 50, 50], loop: false } }), tua('mati', { play: { frames: n(0, 7), ms: [60, 70, 80, 80, 90, 100, 120], loop: false } })])
      } };
      assert.deepEqual(got['babi-hutan-raja'].serpihan, { sheet: 'babi-hutan-raja/serpihan.png', size: [128, 104], anchor: [64, 84], rows: ['right', 'down', 'up'], phases: { play: { frames: n(0, 6), ms: [50, 60, 60, 70, 80, 80], loop: false } } }, 'pasang: entri serpihan');
      for (const [id, want] of Object.entries(WANT)) assert.deepEqual(got[id], want, `pasang: entri ${id}`);
      const ENTRY = { 'babi-hutan': 'be72319a90', 'babi-hutan-raja': '6ce2f5e8ea' }, entry = Object.fromEntries(Object.keys(ENTRY).map((id) => [id, createHash('sha1').update(JSON.stringify(got[id])).digest('hex').slice(0, 10)]));
      if (process.argv.includes('--sidik')) console.log(JSON.stringify(entry));
      assert.deepEqual(entry, ENTRY, 'pasang: entri Babi Hutan atau Raja berubah');
      const PNG = { 'jamur-racun/diam.png': 'af92e59988', 'jamur-racun/genangan.png': 'cf7b30b8e3', 'jamur-racun/istirahat.png': 'ba069984f8', 'jamur-racun/jalan.png': 'b052d7f4ac', 'jamur-racun/kena.png': 'afcf9d6292', 'jamur-racun/kepul.png': '2b44e52ed1', 'jamur-racun/lempar.png': 'f60bb9d724', 'jamur-racun/mati.png': '01b0fe0d50', 'jamur-racun/spora.png': '250b92ef66',
        'babi-taring-tua/diam.png': '30f349b7ea', 'babi-taring-tua/istirahat.png': '6653d2e2dd', 'babi-taring-tua/jalan.png': 'eb901ed4ad', 'babi-taring-tua/kena.png': 'c10fd0515a', 'babi-taring-tua/mati.png': '24857a54a8', 'babi-taring-tua/sabet.png': '28c5ddb17d', 'babi-taring-tua/seruduk.png': 'c23b1006e5', 'babi-hutan-raja/serpihan.png': '01129ab1c8',
        'babi-hutan/diam.png': 'cec5228460', 'babi-hutan/istirahat.png': '8638312c4b', 'babi-hutan/jalan.png': '253c2dc147', 'babi-hutan/kena.png': '7ad6200543', 'babi-hutan/mati.png': 'a3be9ffc21', 'babi-hutan/sabet.png': 'd2e6094432', 'babi-hutan/seruduk.png': 'b6174ed94f',
        'babi-hutan-raja/cincin.png': '59028e2af2', 'babi-hutan-raja/cincin_lumut.png': 'a2be5e547d', 'babi-hutan-raja/diam.png': 'b34f2391b4', 'babi-hutan-raja/diam_lumut.png': '99a713cb4d', 'babi-hutan-raja/hentak.png': '6bfc25aef6', 'babi-hutan-raja/hentak_lumut.png': 'a8c5374b15', 'babi-hutan-raja/hujan.png': '017572a2dd', 'babi-hutan-raja/hujan_lumut.png': '34e8ed5a8e', 'babi-hutan-raja/istirahat.png': '35d466087c', 'babi-hutan-raja/istirahat_lumut.png': '8822d0fc9b', 'babi-hutan-raja/jalan.png': '90082a4cdc', 'babi-hutan-raja/jalan_lumut.png': '06d317d9ce', 'babi-hutan-raja/kena.png': 'c25ceacd1f', 'babi-hutan-raja/kena_lumut.png': '0d6057ecc6', 'babi-hutan-raja/mati.png': '5ae8f35880', 'babi-hutan-raja/mati_lumut.png': '5eee0f59a5', 'babi-hutan-raja/raungan.png': '12d71040df', 'babi-hutan-raja/raungan_lumut.png': 'c5637cff4c', 'babi-hutan-raja/seruduk.png': 'fee8b218ef', 'babi-hutan-raja/seruduk_lumut.png': 'd0e4ca300e',
        'lendir-lumut/cipratan.png': '278a0aa95e', 'lendir-lumut/diam.png': '3280e28563', 'lendir-lumut/istirahat.png': '0d68473847', 'lendir-lumut/jalan.png': 'addb1634d0', 'lendir-lumut/kena.png': 'c9b5a80f2f', 'lendir-lumut/lompat.png': 'c3ff59f309', 'lendir-lumut/mati.png': '6b3cd4cf97' }, look = Object.fromEntries(files.filter((f) => !f.startsWith('farhan-')).map((f) => { const p = path.join(base, f), b = fs.readFileSync(p); return [f, createHash('sha1').update(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`).update(spawnSync('ffmpeg', ['-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e8 }).stdout).digest('hex').slice(0, 10)]; }));
      if (process.argv.includes('--sidik')) console.log(JSON.stringify(look));
      assert.deepEqual(look, PNG, 'pasang: piksel lembar berubah'); } assert.equal(one.code, 0, one.err);
    assert(typo.code !== 0 && /no mode pasnag/.test(typo.err) && !fs.existsSync(dir('salah')), 'mode salah ketik ditolak sebelum menulis');
    assert.deepEqual(list('satu'), ['tangkis.png'], 'pasang tangkis: hanya lembar itu');
    { const got = json('satu'), { sheet } = got[U].actions.tangkis.new; assert.equal(sheet, U + '/tangkis.png'); got[U].actions.tangkis.new = 'lama'; assert.deepEqual(got, OLD, 'manifes lengkap: entri lain tetap'); }
    const M = json('lapisan')[U].lapisan, FACE = ['senyum', 'tenang', 'merona', 'lentik'], HAIR = ['crop', 'sidepart', 'spiky', 'bob', 'long', 'ponytail', 'bun', 'curly', 'buzz', 'textured', 'frenchcrop', 'quiff', 'comma', 'hijab'], file = (id) => `${U}/lapisan/${id}.png`, files = (k, ids) => Object.fromEntries(ids.map((id) => [id, file(k + '_' + id)]));
    const { actions, bahan, warna, ...rest } = M;
    assert.deepEqual(rest, { size: [96, 88], anchor: [48, 70], rows: ['right', 'down', 'up'], order: ['badan', 'wajah', 'rambut'], dark: 255, clear: 254, badan: file('badan'), wajah: files('wajah', FACE), rambut: files('rambut', HAIR), bawaan: { wajah: 'senyum', rambut: 'quiff', warna: { kulit: 'sawo', rambut: 'hitam', mata: 'hitam', baju: '#a3262c' } }, alis_gelap: ['buzz', 'hijab'] }, 'entri lapisan');
    assert.deepEqual(Object.entries(warna).map(([k, v]) => [k, Object.keys(v).length]), [['kulit', 6], ['rambut', 8], ['rambut_alis_gelap', 8], ['mata', 4], ['baju', 21]]); assert.equal(warna.rambut_alis_gelap.pirang[3][3], '#71553b'); assert.equal(warna.mata.biru[4][3], '#2c4a78');
    assert.deepEqual(list('lapisan'), ['badan', ...FACE.map((f) => 'wajah_' + f), ...HAIR.map((h) => 'rambut_' + h)].map((f) => f + '.png').sort(), '19 PNG');
    const poses = Object.entries(RT.WARRIOR.side), wide = 96 * Math.max(...poses.map(([, Q]) => Q.ms.length)), high = 88 * 3 * poses.length;
    const read = (f) => { const p = path.join(dir('lapisan'), 'assets/realtime', f), b = fs.readFileSync(p); assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20), b[24], b[25]], [wide, high, 8, 0], `${f}: abu-abu 8 bit`); return spawnSync('ffmpeg', ['-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1e8 }).stdout; };
    const cell = (b, row, col) => { const c = new Uint8Array(96 * 88); for (let y = 0; y < 88; y++) c.set(b.subarray((row * 88 + y) * wide + col * 96, (row * 88 + y) * wide + col * 96 + 96), y * 96); return c; };
    const badan = read(M.badan), wajah = Object.fromEntries(FACE.map((k) => [k, read(M.wajah[k])])), rambut = Object.fromEntries(HAIR.map((k) => [k, read(M.rambut[k])])); let turn = 0;
    // satu sidik per wajah dan per gaya rambut: seluruh berkasnya, semua gerakan dan arah (--sidik mencetak yang baru)
    const LOOK = { senyum: 'cd91df98c9', tenang: 'd1c2899380', merona: 'd7b4d996d6', lentik: '9da1b7a14c', crop: 'dbcf97de5a', sidepart: '97829471b5', spiky: '6b2e7d895b', bob: 'e6b16d94d4', long: '18c7cd2d39', ponytail: '68ae3059ae', bun: 'bc1b0b2021', curly: 'd0566379ae', buzz: 'a37742dcb7', textured: 'b183992ab2', frenchcrop: 'e8e7d72042', quiff: '63d2396e13', comma: '6015fb8f57', hijab: '225ef74f38' };
    const look = Object.fromEntries([...Object.entries(wajah), ...Object.entries(rambut)].map(([k, b]) => [k, createHash('sha1').update(b).digest('hex').slice(0, 10)]));
    if (process.argv.includes('--sidik')) console.log(JSON.stringify(look));
    assert.deepEqual(look, LOOK, 'gambar wajah atau rambut berubah');
    // tabel warna di manifes = tabel mesin, semua tingkat
    { const C = L.colors(P), hex = (m) => Object.fromEntries(Object.entries(m).map(([k, r]) => [k, r.map((c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''))])), each = (g) => Object.fromEntries(Object.entries(C[g]).map(([k, m]) => [k, hex(m)]));
      assert.deepEqual(warna, { kulit: each('skin'), rambut: each('hair'), rambut_alis_gelap: each('hairDarkBrow'), mata: each('eye'), baju: each('top') }, 'warna manifes'); assert.deepEqual(bahan, Object.values(hex(C.base)), 'bahan manifes'); }
    for (const [pose, { name, ms }] of poses) { const A = actions[name]; assert.equal(A.frames, ms.length, name);
      M.rows.forEach((to, j) => { for (let f = 0; f < A.frames; f++) {
        const at = { pose, dir: to, frame: f }, k = `berkas ${name} ${to} ${f}`, row = A.row + j, r = SE.renderCharacter(P, { rt: true, ...at }), v = L.compose(cell(badan, row, f), cell(wajah.senyum, row, f), cell(rambut.quiff, row, f));
        v.forEach((q, i) => { const want = r.data[i * 4 + 3] === 255 ? '#' + [0, 1, 2].map((e) => r.data[i * 4 + e].toString(16).padStart(2, '0')).join('') : undefined; if ((q ? bahan[Math.floor((q - 1) / 5)][(q - 1) % 5] : undefined) !== want) assert.fail(`${k}: piksel ${i % 96},${Math.floor(i / 96)}`); });
        if (f) continue;  // berkas lain: satu frame tiap baris, bergilir
        const b = L.body(P, at), face = FACE[turn % 4], hair = HAIR[turn++ % 14]; assert(Buffer.from(L.face(P, at, face, b)).equals(cell(wajah[face], row, f)) && Buffer.from(L.hair(P, at, hair, b)).equals(cell(rambut[hair], row, f)), `${k}: ${face} ${hair}`);
      } }); }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
console.log('selfcheck-rt OK');
