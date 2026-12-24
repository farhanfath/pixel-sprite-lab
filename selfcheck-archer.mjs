// node selfcheck-archer.mjs : gerakan real-time Archer (engine/rt-archer.js), diukur dari piksel. --ukur mencetak angkanya.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const rq = createRequire(import.meta.url), SE = rq('./skills/pixel-sprite-lab/engine/node-load.cjs');
rq('./skills/pixel-sprite-lab/engine/rt.js'); rq('./skills/pixel-sprite-lab/engine/rt-archer.js');
const RT = SE.RT, A = RT.ARCHER, W = 96, H = 88, SHOW = process.argv.includes('--ukur'), sum = (a) => a.reduce((s, x) => s + x, 0), say = (...a) => SHOW && console.log(...a);
const P = JSON.parse(fs.readFileSync(new URL('./skills/pixel-sprite-lab/examples/rpg.json', import.meta.url), 'utf8')).find((c) => c.id === 'farhan-archer');
const VIEW = { right: 'side', left: 'side', down: 'down', up: 'up' }, memo = {}, draw = (pose, dir, frame) => memo[[pose, dir, frame]] ??= SE.renderCharacter(P, { rt: true, pose, dir, frame, part: A.side[pose].part });
const on = (r, x, y) => r.data[(y * W + x) * 4 + 3] === 255, rgb = (r, x, y) => [0, 1, 2].map((e) => r.data[(y * W + x) * 4 + e]), light = (r, x, y) => on(r, x, y) && Math.min(...rgb(r, x, y)) > 140;
// lama fase dan kecepatan (format bagian 14)
{ const { ms, hit, parts } = A.side.quick; assert.deepEqual([sum(ms.slice(0, hit)), ms[hit], sum(ms.slice(hit + 1))], [100, 50, 200], 'J: ancang-ancang, kena, pulih'); assert.deepEqual(parts, { windup: 3, active: 1, recover: 4 }); }
A.side.run.ms.forEach((ms) => assert(Math.abs(5 / ms * 1000 - 105) < 1, 'jalan: 105 px/detik'));
assert.deepEqual([RT.bob('legsRun'), RT.bob('legsWalk')], [[0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, -1], [0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1]], 'bob: badan naik turun 1-2 px, berdiri 0');
for (const [view, T] of Object.entries(A)) {
  assert.deepEqual(Object.fromEntries(Object.entries(T).map(([k, q]) => [k, [q.name, q.part, q.ms, q.px, q.stand]])), Object.fromEntries(Object.entries(A.side).map(([k, q]) => [k, [q.name, q.part, q.ms, q.px, q.stand]])), `${view}: lembar sama di tiap arah`);
  for (const pose of ['legsRun', 'legsWalk']) assert.deepEqual(T[pose].rigs.map((q) => q.body - 1), RT.bob(pose), `${view} ${pose}: bob sama di tiap arah`);
  // busur dibawa tenang: letak dan miringnya terhadap badan sama di semua frame jalan
  for (const q of T.run.rigs) assert.deepEqual([q.far, q.blade], [T.run.rigs[0].far, T.run.rigs[0].blade], `${view}: busur bergetar`);
}
// kaki boleh sama dua frame berturut-turut (puncak ayunan)
for (const [pose, Q] of Object.entries(A.side)) for (const dir of Object.keys(VIEW)) { let prev, same = 0; Q.ms.forEach((_, f) => { const r = draw(pose, dir, f), now = Buffer.from(r.data); assert(!r.oob && !r.edge, `${pose} ${dir} ${f}: keluar bingkai`); assert.deepEqual([r.anchor.x, r.anchor.y], [48, 70]); same = prev?.equals(now) ? same + 1 : 0; assert(same <= (Q.part === 'legs' ? 1 : 0), `${pose} ${dir} ${f}: sama dengan frame sebelumnya`); prev = now; }); }
// kaki samping: tapak mundur tepat stride_px tiap frame; lari 4 frame menapak, pelan 6 (2,5 px, dibulatkan)
for (const [pose, n] of [['run', 4], ['legsRun', 4], ['legsWalk', 6]]) for (const i of [0, 1]) {
  const at = A.side[pose].rigs.slice(A.side[pose].stand || 0).map((q) => q.feet[i]), px = pose === 'legsWalk' ? 2.5 : 5, flat = at.map((x) => typeof x === 'number'); assert.equal(flat.filter(Boolean).length, n, `${pose}: frame menapak`);
  at.forEach((x, k) => { const z = at[(k + 1) % 12]; if (flat[k] && flat[(k + 1) % 12]) assert(Math.abs(z - x - px) <= (px % 1), `${pose} kaki ${i} frame ${k}`); });
}
// tiap frame: kedua sepatu terlihat; hadap bawah/atas kaki tumpu lurus (selebar satu piksel) dan panjangnya tetap
for (const pose of ['run', 'legsRun', 'legsWalk']) for (const dir of ['right', 'down', 'up']) { const size = [], long = [];
  A[VIEW[dir]][pose].rigs.forEach((_, f) => { const r = draw(pose, dir, f), { rig } = RT.frame('archer', pose, dir, f), at = `${pose} ${dir} ${f}`;
    rig.legs.forEach((g, i) => { let n = 0; const fx = Math.round(g.foot[0] + (rig.shift || 0)), fy = Math.round(g.foot[1]), x0 = dir === 'right' ? 95 - fx : fx;
      for (let y = fy - 3; y <= fy + 2; y++) for (let x = x0 - 5; x <= x0 + 5; x++) if (light(r, x, y) && (dir === 'right' || (x < 48) === (fx < 48))) n++;
      size.push(n); assert(n >= 6, `${at}: sepatu ${i} ${n} piksel`);
      if (dir === 'right' || A[dir][pose].stand && !f || g.lift) return;
      const [a, k, b] = g.pts; assert(Math.abs(k[0] - (a[0] + b[0]) / 2) < 1, `${at}: kaki tumpu bengkok`); long.push(Math.hypot(b[0] - a[0], b[1] - a[1])); }); });
  say(pose, dir, 'sepatu', Math.min(...size), Math.max(...size), 'kaki tumpu', long.length && [Math.min(...long), Math.max(...long)]);
  if (dir !== 'right') assert.equal(Math.min(...size), Math.max(...size), `${pose} ${dir}: sepatu berubah ukuran`);
  if (long.length) assert(Math.max(...long) - Math.min(...long) <= 2, `${pose} ${dir}: panjang kaki tumpu`); }
// langkah pelan dan berdiri: kaki rapat, hampir lurus, dan paling tinggi 3 px (samping) di atas tanah
for (const dir of ['right', 'down', 'up']) A.side.legsWalk.rigs.forEach((_, f) => { const { rig } = RT.frame('archer', 'legsWalk', dir, f), at = `legsWalk ${dir} ${f}`;
  for (const g of rig.legs) { const [a, k, b] = g.pts, far = Math.hypot(b[0] - a[0], b[1] - a[1]), bend = Math.abs((b[0] - a[0]) * (k[1] - a[1]) - (b[1] - a[1]) * (k[0] - a[0])) / far; assert(bend <= 1.2, `${at}: lutut menekuk ${bend.toFixed(1)} px`); if (dir === 'right') assert(g.lift <= 3, `${at}: kaki terangkat ${g.lift} px`); }
  assert(Math.abs(rig.legs[0].foot[0] - rig.legs[1].foot[0]) <= 14, `${at}: kaki terbuka lebar`); });
for (const view of ['down', 'up']) for (const q of A[view].idle.rigs) assert(q.straight, `diam ${view}: kaki lurus`);
// lengan hadap bawah/atas tidak terlalu lebar: siku dan tangan dekat badan (bahu di 6,6 px dari tengah)
for (const view of ['down', 'up']) for (const pose of ['idle', 'run', 'quick']) { const wide = Math.max(...A[view][pose].rigs.map((_, f) => Math.max(...RT.frame('archer', pose, view, f).rig.arms.flatMap((a) => a.pts.map((p) => Math.abs(p[0] - 48)))))); say(pose, view, 'lengan', wide); assert(wide <= 12, `${pose} ${view}: lengan ${wide} px`); }
// busur terbaca: latar terlihat di antara tali dan kayu (di lembar badan atas, bagian di atas kaki dihitung juga)
const wood = ([r, g, b]) => r > g && g > b && r - b > 30 && r < 190, isString = (c) => Math.min(...c) > 200 && Math.max(...c) - Math.min(...c) < 30;
for (const pose of ['idle', 'run', 'quick']) for (const dir of ['right', 'down', 'up']) { const gap = A.side[pose].ms.map((_, f) => { const r = draw(pose, dir, f); let n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!on(r, x, y)) { const see = (dx, dy) => { for (let k = 1; k < 9; k++) { const u = x + dx * k, v = y + dy * k; if (u < 0 || v < 0 || u >= W || v >= H) return; if (on(r, u, v)) { for (let e = 0; e < 3; e++) { const c = rgb(r, u + dx * e, v + dy * e); if (isString(c)) return 's'; if (wood(c)) return 'w'; } return; } } };
    if ([[1, 0], [0, 1]].some(([a, b]) => [see(a, b), see(-a, -b)].sort().join('') === 'sw')) n++; } return n; });
  say(pose, dir, 'celah', gap.join(' ')); gap.forEach((n, f) => assert(n >= (pose !== 'quick' ? 6 : f > 0 && f < 6 ? 5 : 1), `${pose} ${dir} ${f}: celah busur ${n} piksel`)); }
// sambungan pinggang: setiap badan atas di atas setiap frame kaki, digeser bob, tanpa lubang di badan dan panggul
for (const legs of ['legsRun', 'legsWalk']) for (const to of Object.keys(VIEW)) A.side[legs].rigs.forEach((_, f) => { const low = draw(legs, to, f), bob = RT.bob(legs)[f];
  for (const aim of Object.keys(VIEW)) A.side.quick.rigs.forEach((_, k) => { const top = draw('quick', aim, k); for (let y = 48; y < 60; y++) for (let x = 45; x <= 50; x++) assert(on(low, x, y) || on(top, x, y - bob), `${legs} ${to} ${f} + panah_cepat ${aim} ${k}: lubang di ${x},${y}`); }); });
say('lepas', ['right', 'down', 'up'].map((d) => { const r = draw('quick', d, 3); return [d, r.tip[0] - 48, r.tip[1] - 70].join(' '); }).join('; '));
// gambar yang disetujui Farhan (24 Des 2026) terkunci; kalau diubah dengan sengaja, ambil sidik baru dengan --sidik
const FINAL = { diam: '7cb6fa3fbd', jalan: 'bedcdcf1ca', panah_cepat: '8be5fb37df', kaki_lari: 'c3645a4192', kaki_pelan: 'a5e7f14284' };
const got = Object.fromEntries(Object.entries(A.side).map(([pose, Q]) => { const sha = createHash('sha1'); for (const dir of ['right', 'down', 'up']) Q.ms.forEach((_, f) => { const { data } = draw(pose, dir, f); sha.update(data.map((v, i) => data[i | 3] === 255 ? v : 0)); }); return [Q.name, sha.digest('hex').slice(0, 10)]; }));
if (process.argv.includes('--sidik')) console.log(JSON.stringify(got));
assert.deepEqual(got, FINAL, 'gambar final Archer berubah');
// berkas: rt-contoh.mjs archer menulis lima lembar, entri format bagian 14, dan gambar yang sama dengan mesin
if (spawnSync('ffmpeg', ['-version']).status !== 0) { assert(!process.env.CI, 'CI butuh ffmpeg'); console.log('selfcheck-archer: tanpa ffmpeg, keluaran rt-contoh.mjs dilewati'); }
else { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-archer-'));
  try {
    const run = (dir, ...args) => new Promise((ok) => { const p = spawn(process.execPath, [fileURLToPath(new URL('./scripts/rt-contoh.mjs', import.meta.url)), dir, ...args], { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', (c) => { err += c; }); p.on('close', (code) => ok({ code, err })); });
    const names = Object.values(A.side).map((Q) => Q.name), game = path.join(tmp, 'pasang'); for (const r of await Promise.all([run(tmp, 'archer'), run(game, 'pasang', names.join())])) assert.equal(r.code, 0, r.err);
    const U = 'farhan-archer', { units } = JSON.parse(fs.readFileSync(path.join(tmp, 'anim_realtime.usulan.json'), 'utf8')), M = units[U].actions, n = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
    const e = (name, phases, rest = {}) => ({ sheet: `${U}/${name}.png`, size: [96, 88], anchor: [48, 70], rows: ['right', 'down', 'up'], ...rest, phases });
    assert.deepEqual(units, { [U]: { actions: {
      diam: { new: e('diam', { loop: { frames: n(0, 6), ms: [160, 120, 160, 160, 120, 160] } }) }, jalan: { new: e('jalan', { loop: { frames: n(0, 12), ms: Array(12).fill(48) } }) },
      kaki_lari: { part: 'legs', new: e('kaki_lari', { walk: { frames: n(0, 12) } }, { stride_px: 5, bob: [0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, -1] }) },
      kaki_pelan: { part: 'legs', new: e('kaki_pelan', { stand: { frames: [0] }, walk: { frames: n(1, 13) } }, { stride_px: 2.5, bob: [1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1] }) },
      panah_cepat: { part: 'upper', like: 'ringan_1', new: e('panah_cepat', { windup: { frames: [0, 1, 2], at: [0, 0.33, 0.66] }, active: { frames: [3], at: [0] }, recover: { frames: [4, 5, 6, 7], at: [0, 0.2, 0.45, 0.75] } }, { lepas: { right: [15, -18], down: [1, -4], up: [-4, -49] } }) }
    } } }, 'entri manifes');
    // pasang (yang disalin ke game) membawa entri dan lembar yang sama
    { const sheets = path.join('assets/realtime', U), read = (d, f) => fs.readFileSync(path.join(d, sheets, f)), all = JSON.parse(fs.readFileSync(path.join(game, 'anim_realtime.usulan.json'), 'utf8')).units;
      assert.deepEqual(all[U], units[U], 'pasang: entri Archer'); for (const d of [tmp, game]) assert.deepEqual(fs.readdirSync(path.join(d, sheets)).sort(), names.map((f) => f + '.png').sort()); for (const f of names) assert(read(tmp, f + '.png').equals(read(game, f + '.png')), `pasang: ${f}`); }
    for (const [pose, Q] of Object.entries(A.side)) { const w = W * Q.ms.length, b = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(tmp, 'assets/realtime', M[Q.name].new.sheet), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1e8 }).stdout; assert.equal(b.length, w * H * 3 * 4, Q.name);
      ['right', 'down', 'up'].forEach((dir, j) => Q.ms.forEach((_, f) => { const r = draw(pose, dir, f); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = ((j * H + y) * w + f * W + x) * 4, q = (y * W + x) * 4, solid = on(r, x, y); assert(solid ? b.readUInt32BE(k) === Buffer.from(r.data.buffer, r.data.byteOffset + q, 4).readUInt32BE() : !b[k + 3], `${Q.name} ${dir} ${f}: piksel ${x},${y}`); } })); }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); } }
console.log('selfcheck-archer OK');
