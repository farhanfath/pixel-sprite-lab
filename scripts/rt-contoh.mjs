// node scripts/rt-contoh.mjs <folder hasil> [1|2|3|4|pose|pasang|warrior|jalan|musuh|lapisan|archer] (archer = lembar Archer saja; lapisan = badan, wajah, rambut, dan tabel warna Warrior saja, warrior = lembar pose dan lembar game Warrior saja, jalan = jalan dan debu saja, musuh = Lendir, Jamur Racun beserta spora dan genangannya, Babi Hutan, Babi Taring Tua, Raja beserta serpihan lumutnya) [nama lembar, mis. tangkis,api: hanya itu yang dibuat untuk game, tanpa lapisan]. Selain pasang penuh, entrinya ditambahkan ke anim_realtime.usulan.json yang sudah ada. Hasil: GIF 1x dan 3x (480x270, 50 fps) dan lembar pose kunci dari engine/rt.js. Butuh ffmpeg.
// Contoh gaya saja: debu, uap, keringat, bayangan gerak, dan tanda lantai di sini menggantikan yang nanti digambar game.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const rq = createRequire(import.meta.url), SE = rq('../skills/pixel-sprite-lab/engine/node-load.cjs');
rq('../skills/pixel-sprite-lab/engine/rt.js'); rq('../skills/pixel-sprite-lab/engine/rt-foes.js'); rq('../skills/pixel-sprite-lab/engine/rt-layers.js'); rq('../skills/pixel-sprite-lab/engine/rt-archer.js');
const RT = SE.RT, OUT = process.argv[2], ONLY = process.argv[3], PICK = process.argv[4]?.split(','), W = 480, H = 270, TICK = 20;
const MODES = ['1', '2', '3', '4', 'pose', 'pasang', 'warrior', 'jalan', 'musuh', 'lapisan', 'archer'], FULL = !PICK && (!ONLY || ONLY === 'pasang');
if (!OUT || ONLY && !MODES.includes(ONLY)) throw new Error(`usage: node scripts/rt-contoh.mjs <out dir> [${MODES.join('|')}] [sheet names]${ONLY ? `; no mode ${ONLY}` : ''}`);
fs.mkdirSync(OUT, { recursive: true });
const CAST = JSON.parse(fs.readFileSync(new URL('../skills/pixel-sprite-lab/examples/rpg.json', import.meta.url), 'utf8')), HERO = CAST.find((c) => c.id === 'farhan-warrior');
// angka dari prototipe-realtime-angka.md
const RUN = 95, DODGE = 56, LUNGE = { light1: 6, light2: 6, light3: 10 }, CHARGE = 130, LANE = [150, 28];
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const sum = (a) => a.reduce((s, x) => s + x, 0);
const heroSet = (pose, dir) => RT.WARRIOR[dir === 'down' || dir === 'up' ? dir : 'side'][pose];
const heroImg = (pose, dir, frame) => once(`h${pose}${dir}${frame}`, () => SE.renderCharacter(HERO, { rt: true, pose, dir, frame }));
// sapuan diputar seperti di game: poros 11 px di atas kaki, kiri = cermin
const slash = (pose, dir, f) => once(`s${pose}${dir}${f}`, () => {
  const r = RT.slash(pose, f - heroSet(pose, dir).hit); if (!r) return null;
  const n = r.w, d = new Uint8ClampedArray(r.data.length), c = r.anchor.x;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; if (!r.data[k + 3]) continue; const u = x - c, v = y - c, [a, b] = { right: [u, v], left: [-u, v], down: [-v, u], up: [v, -u] }[dir]; d.set(r.data.subarray(k, k + 4), ((b + c) * n + a + c) * 4); }
  return { ...r, data: d, anchor: { x: c, y: c + 11 } };
});
const boarImg = (pose, dir, f) => once(`b${pose}${dir}${f}`, () => RT.boar(pose, dir, f)), REST = RT.BOAR.idle;
const at = (ms, t, loop) => { if (loop) t %= sum(ms); let i = 0; while (i < ms.length - 1 && t >= ms[i]) t -= ms[i++]; return i; };

/* ---------- gambar ke layar 480x270 ---------- */
let S = null;
const px = (x, y, c, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; for (let k = 0; k < 3; k++) S[i + k] = Math.round(S[i + k] * (1 - a) + c[k] * a); };
const blit = (r, x, y, o = {}) => { x = Math.round(x); y = Math.round(y); for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { const k = (j * r.w + i) * 4, a = r.data[k + 3]; if (!a || (o.solid && a < 255)) continue; px(x + i, y + j, o.tint || [r.data[k], r.data[k + 1], r.data[k + 2]], (o.a ?? 1) * a / 255); } };
const stand = (r, x, y, o) => blit(r, Math.round(x) - r.anchor.x, Math.round(y) - r.anchor.y, o);
const disc = (x, y, r, c, a) => { for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i * i + j * j <= r * r + 0.3) px(x + i, y + j, c, a); };

const SHADE = [0.7, 0.8, 0.79];  // rumput kit -> warna hutan di prototipe (diukur dari GIF titik cek 2)
const env = (id) => once(id, () => { const r = SE.Env.render(id, 0), d = r.data.slice(); for (let i = 0; i < d.length; i++) if (i % 4 < 3) d[i] *= SHADE[i % 4]; return { ...r, data: d }; });
let ground = null;  // digambar sekali
function stage() {
  if (ground) return (S = ground.slice());
  S = new Uint8Array(W * H * 3);
  for (let r = 0; r < 17; r++) for (let c = 0; c < 30; c++) {
    const p = r === 5 ? 'path_n' : r === 6 ? 'path_s' : `grass_${(c * 7 + r * 3) % 11 === 0 ? 'flower' : (c + r * 2) % 5 === 0 ? 'a' : 'b'}`;
    blit(env('hutan_' + p), c * 16, r * 16);
  }
  ground = S.slice();
}
const PROPS = [['hutan_tree_rindang_mossy', 0, 2], ['hutan_tree_cemara_mossy', 5, 1], ['hutan_tree_pakis_mossy', 9, 1], ['hutan_tree_rindang', 15, 1], ['hutan_tree_cemara', 20, 1], ['hutan_tree_rindang_mossy', 25, 2], ['hutan_bush', 4, 3], ['hutan_bush', 23, 3],
  ['hutan_tree_cemara_mossy', 0, 9], ['hutan_tree_pakis', 26, 10], ['hutan_bush', 3, 15], ['hutan_bush', 28, 13], ['hutan_tree_rindang', -1, 17]];

/* ---------- satu adegan: daftar langkah menghasilkan keadaan tiap 20 ms ---------- */
const TAN = [[196, 176, 128], [150, 128, 88]], MIST = [[236, 240, 240], [196, 208, 212]], DROP = [[190, 232, 255], [110, 170, 226]];
class Scene {
  constructor(hero, boar) { this.t = 0; this.hero = hero; this.boar = boar; this.bits = []; this.ghosts = []; this.frames = []; this.n = 0; }
  rnd() { const v = Math.sin(++this.n * 127.1) * 43758.5453; return v - Math.floor(v); }
  puff(x, y, n, dx, kind = 'dust') { for (let i = 0; i < n; i++) this.bits.push({ kind, x: x + (this.rnd() - 0.5) * 8, y: y - this.rnd() * 2, vx: dx * (0.4 + this.rnd()) + (this.rnd() - 0.5) * 14, vy: -6 - this.rnd() * 16, r: 1.4 + this.rnd() * 1.8, t0: this.t, life: 260 + this.rnd() * 220 }); }
  steam(x, y, d) { for (let i = 0; i < 4; i++) this.bits.push({ kind: 'mist', x, y, vx: d * (22 + this.rnd() * 26), vy: 4 - this.rnd() * 16, r: 1 + this.rnd() * 1.3, t0: this.t, life: 240 + this.rnd() * 160 }); }
  sweat(x, y) { for (const s of [-1, 1]) this.bits.push({ kind: 'drop', x: x + s * 3, y, vx: s * (16 + this.rnd() * 14), vy: -34 - this.rnd() * 12, g: 150, t0: this.t, life: 380 }); }
  snap(o = {}) {
    const { hero: h, boar: b } = this; stage();
    const acts = PROPS.map(([id, c, r]) => { const p = SE.EnvHutan.place(id, c, r); return { y: (r + 1) * 16, d: () => blit(env(id), p.x, p.y) }; });
    if (b && b.lane !== undefined) {  // tanda lantai: jalur, terisi sampai penuh; berkedip saat mengunci
      const s = b.dir === 'right' ? 1 : -1, x0 = b.x0 + s * 16;
      for (let i = 0; i < LANE[0]; i++) for (let j = 0; j < LANE[1]; j++) { const edge = i === 0 || j === 0 || i === LANE[0] - 1 || j === LANE[1] - 1; px(x0 + s * i, b.y - LANE[1] / 2 + j - 4, b.blink ? [255, 240, 200] : [240, 140, 40], edge ? 0.8 : i / LANE[0] < b.lane ? 0.42 : 0.16); }
    }
    if (h) acts.push({ y: h.y, d: () => { this.ghosts.forEach((g) => { const age = this.t - g.t0; if (age < 120 && g.who === 'h') stand(g.img, g.x, g.y, { solid: true, tint: [126, 176, 226], a: 0.42 * (1 - age / 120) }); }); const s = h.dir === 'up' && slash(h.pose, h.dir, h.f); if (s) stand(s, h.x, h.y); stand(heroImg(h.pose, h.dir, h.f), h.x, h.y); } });
    if (b) acts.push({ y: b.y, d: () => { this.ghosts.forEach((g) => { const age = this.t - g.t0; if (age < 100 && g.who === 'b') stand(g.img, g.x, g.y, { solid: true, tint: [92, 52, 40], a: 0.4 * (1 - age / 100) }); });
      if (b.streak) for (let i = 0; i < 7; i++) { const y = b.y - 5 - i * 4, l = 26 + ((i * 37) % 40), s = b.dir === 'right' ? -1 : 1; for (let k = 0; k < l; k++) px(b.x + s * (16 + ((i * 23) % 13) + k), y, [240, 232, 208], 0.75 * (1 - k / l)); }
      stand(boarImg(b.pose, b.dir, b.f), b.x, b.y, o.flash ? { tint: [255, 255, 255] } : undefined); } });
    acts.sort((p, q) => p.y - q.y).forEach((a) => a.d());
    if (h && h.dir !== 'up') { const s = slash(h.pose, h.dir, h.f); if (s) stand(s, h.x, h.y); }
    for (const p of this.bits) { const age = this.t - p.t0; if (age < 0 || age > p.life) continue; const u = age / p.life, s = age / 1000, x = p.x + p.vx * s, y = p.y + p.vy * s + (p.g || 0) * s * s; if (p.kind === 'drop') { px(x, y, DROP[0]); px(x, y + 1, DROP[1]); } else { const c = p.kind === 'mist' ? MIST : TAN, r = p.r * (1 - u * 0.6); disc(x, y + 0.6, r, c[1], 0.8); disc(x - 0.4, y - 0.2, r - 0.7, c[0], 0.9); } }
    this.frames.push(Buffer.from(S));
  }
  tick(o) { this.snap(o); this.t += TICK; }
  // dorong satu langkah: aksi hero dan babi berjalan bersamaan; masing-masing generator yang dipanggil tiap 20 ms
  play(...acts) { let live = acts.map((a) => a[Symbol.iterator]()); for (;;) { live = live.filter((a) => !a.next().done); if (!live.length) return; this.tick(); if (this.stop) { for (let i = 0; i < this.stop; i += TICK) this.snap({ flash: true }); this.stop = 0; } } }

  * act(pose, dir, ms, vx = 0, vy = 0) {  // idle / run
    const P = heroSet(pose, dir), h = this.hero; let last = -1;
    for (let t = 0; t < ms; t += TICK) { h.pose = pose; h.dir = dir; h.f = at(P.ms, t, true); if (pose === 'run' && h.f !== last && h.f % 6 === 0) this.puff(h.x, h.y, 2, -Math.sign(vx) * 10); last = h.f; h.x += vx * TICK / 1000; h.y += vy * TICK / 1000; yield; }
  }
  * hit(pose, dir, onHit) {
    const P = heroSet(pose, dir), h = this.hero, len = sum(P.ms), wind = sum(P.ms.slice(0, P.hit)), step = LUNGE[pose] / wind * TICK, d = { left: [-1, 0], right: [1, 0], down: [0, 1], up: [0, -1] }[dir];
    for (let t = 0; t < len; t += TICK) { h.pose = pose; h.dir = dir; h.f = at(P.ms, t); if (t < wind) { h.x += d[0] * step; h.y += d[1] * step; } if (t === wind) { this.puff(h.x + d[0] * 8, h.y, pose === 'light3' ? 9 : 3, d[0] * 22); if (onHit) onHit(pose); } yield; }
  }
  * combo(dir, onHit) { for (const p of ['light1', 'light2', 'light3']) yield* this.hit(p, dir, onHit); }
  * dodge(dir) {
    const P = heroSet('dodge', dir), h = this.hero, len = sum(P.ms), mv = sum(P.ms.slice(0, P.move)), x = h.x, y = h.y, d = { left: [-1, 0], right: [1, 0], down: [0, 1], up: [0, -1] }[dir];
    this.puff(h.x, h.y, 6, -d[0] * 26);
    for (let t = 0; t < len; t += TICK) { h.pose = 'dodge'; h.dir = dir; h.f = at(P.ms, t); const k = DODGE * (1 - Math.pow(1 - Math.min(1, t / mv), 1.35)); h.x = x + d[0] * k; h.y = y + d[1] * k; if (t < mv && t % 40 === 0) this.ghosts.push({ who: 'h', img: heroImg('dodge', dir, h.f), x: h.x, y: h.y, t0: this.t }); if (t === mv) this.puff(h.x, h.y, 5, d[0] * 20); yield; }
  }
  * rest(ms) { const b = this.boar; for (let t = 0; t < ms; t += TICK) { b.pose = 'idle'; b.f = at(REST.ms, t, true); yield; } }
  * charge() {
    const b = this.boar, WU = RT.BOAR.windup, DA = RT.BOAR.dash, TI = RT.BOAR.tired, s = b.dir === 'right' ? 1 : -1, wu = sum(WU.ms), all = wu + sum(DA.ms), lock = sum(WU.ms.slice(0, WU.lock)); let last = -1;
    b.x0 = b.x;
    for (let t = 0; t < all; t += TICK) {
      b.lane = (t + TICK) / all; b.blink = t >= lock && t < lock + 60;
      if (t < wu) { b.pose = 'windup'; b.f = at(WU.ms, t); if (b.f !== last) { if (b.f === 3 || b.f === 5) this.puff(b.x + s * 2, b.y, 7, -s * 46); if (b.f === 1 || b.f === 6 || b.f === 8) { const n = boarImg('windup', b.dir, b.f); this.steam(b.x - n.anchor.x + n.snout[0] + s * 3, b.y - n.anchor.y + n.snout[1], s); } } last = b.f; }
      else { b.pose = 'dash'; b.streak = true; b.f = at(DA.ms, t - wu); b.x = b.x0 + s * CHARGE * Math.min(1, (t - wu + TICK) / 150); this.ghosts.push({ who: 'b', img: boarImg('dash', b.dir, b.f), x: b.x - s * 14, y: b.y, t0: this.t }); this.puff(b.x - s * 12, b.y, 4, -s * 30); }
      yield;
    }
    b.lane = undefined; b.streak = false; last = -1;
    for (let t = 0; t < sum(TI.ms); t += TICK) {
      b.pose = 'tired'; b.f = at(TI.ms, t);
      if (b.f < 2) { b.x += s * (b.f ? 0.6 : 1.6); this.puff(b.x + s * 10, b.y, 2, s * 34); }
      if (b.f !== last && b.f >= 3 && b.f <= 10) { const n = boarImg('tired', b.dir, b.f), nx = b.x - n.anchor.x + n.snout[0]; if (b.f % 2) this.sweat(b.x + s * 5, b.y - 25); else this.steam(nx + s * 3, b.y - n.anchor.y + n.snout[1] + 1, s * 0.7); }
      last = b.f; yield;
    }
  }
}

const SCENES = {
  '1-warrior-samping'() {
    const s = new Scene({ x: 90, y: 168 });
    s.play(s.act('idle', 'right', 880)); s.play(s.act('run', 'right', 960, RUN)); s.play(s.combo('right')); s.play(s.act('idle', 'right', 440));
    s.play(s.act('run', 'right', 480, RUN)); s.play(s.dodge('right')); s.play(s.hit('light1', 'right')); s.play(s.act('idle', 'right', 440));
    s.play(s.act('run', 'left', 960, -RUN)); s.play(s.combo('left')); s.play(s.dodge('left')); s.play(s.act('run', 'left', 220, -RUN)); s.play(s.act('idle', 'left', 440));
    return s;
  },
  '2-warrior-bawah'() {
    const s = new Scene({ x: 240, y: 84 });
    s.play(s.act('idle', 'down', 880)); s.play(s.act('run', 'down', 480, 0, RUN)); s.play(s.combo('down')); s.play(s.act('idle', 'down', 300)); s.play(s.dodge('down')); s.play(s.hit('light1', 'down')); s.play(s.act('idle', 'down', 880));
    return s;
  },
  '3-babi-hutan'() {
    const s = new Scene(null, { x: 150, y: 176, dir: 'right' });
    s.play(s.rest(800)); s.play(s.charge()); s.play(s.rest(500)); s.boar.dir = 'left'; s.play(s.rest(500)); s.play(s.charge()); s.play(s.rest(300));
    return s;
  },
  '4-gabungan'() {
    const s = new Scene({ x: 262, y: 160, pose: 'idle', dir: 'left', f: 0 }, { x: 150, y: 164, dir: 'right' });
    const strike = () => { s.stop = 40; };
    s.play(s.act('idle', 'left', 700), s.rest(700));
    s.play(s.charge(), (function* () {
      yield* s.act('idle', 'left', 560); yield* s.dodge('down');
      yield* s.act('run', 'left', 460, -45, -83); yield* s.act('run', 'right', 120, 30, -90);
      yield* s.combo('right', strike); yield* s.act('idle', 'right', 400);
    })());
    s.play(s.act('idle', 'right', 440), s.rest(440));
    return s;
  }
};

const ff = (args, feed) => new Promise((ok, no) => { const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['pipe', 'inherit', 'inherit'] }); p.on('error', no); p.on('close', (c) => c ? no(new Error('ffmpeg ' + c)) : ok()); (async () => { for (const b of feed) if (!p.stdin.write(b)) await new Promise((r) => p.stdin.once('drain', r)); p.stdin.end(); })(); });
const raw = (w, h, fps) => ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, ...(fps ? ['-r', fps] : []), '-i', '-'];
for (const [name, make] of Object.entries(SCENES)) {
  if (ONLY && !name.startsWith(ONLY)) continue;
  const s = make();
  await ff([...raw(W, H, 50), '-filter_complex', 'split=3[a][b][c];[a]palettegen=reserve_transparent=0,split[p][q];[b][p]paletteuse=dither=none:diff_mode=rectangle[x];[c]scale=iw*3:-1:flags=neighbor[d];[d][q]paletteuse=dither=none:diff_mode=rectangle[z]', '-map', '[x]', path.join(OUT, `${name}-1x.gif`), '-map', '[z]', path.join(OUT, `${name}-3x.gif`)], s.frames);
  console.log(name, s.frames.length * TICK + ' ms');
}

// lembar pose: satu baris per gerakan, satu kolom per frame, durasi di bawahnya; bingkai kuning = frame kena atau tanda mengunci
async function sheet(name, rows, cw, ch, foot, z) {
  if (ONLY && ONLY !== 'pose' && !(ONLY === 'warrior' && name.includes('warrior')) && !(ONLY === 'jalan' && name.includes('jalan')) && !(ONLY === 'musuh' && name.startsWith('pose-musuh'))) return;
  const n = Math.max(...rows.map((r) => r.cells.length)), w = cw * n, h = (ch + 8) * rows.length, buf = new Uint8Array(w * h * 3), text = [];
  for (let i = 0; i < w * h; i++) buf.set((Math.floor(i / w) % (ch + 8)) >= ch ? [30, 34, 30] : (Math.floor((i % w) / cw)) % 2 ? [84, 138, 60] : [92, 148, 66], i * 3);
  rows.forEach((r, j) => r.cells.forEach((c, i) => {
    c.imgs.filter(Boolean).forEach((m) => { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const k = (y * m.w + x) * 4, a = m.data[k + 3] / 255, X = cw / 2 + x - m.anchor.x, Y = foot + y - m.anchor.y; if (!a || X < 0 || X >= cw || Y < 0 || Y >= ch) continue; const q = ((j * (ch + 8) + Y) * w + i * cw + X) * 3; for (let e = 0; e < 3; e++) buf[q + e] = buf[q + e] * (1 - a) + m.data[k + e] * a; } });
    if (c.mark) for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (!x || !y || x === cw - 1 || y === ch - 1) buf.set([255, 220, 90], ((j * (ch + 8) + y) * w + i * cw + x) * 3);
    text.push(`drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':fontsize=16:fontcolor=${c.mark ? '0xffdc5a' : 'white'}:x=${(i * cw + 3) * z}:y=${(j * (ch + 8) + ch) * z + 4}:text='${(i ? '' : r.name + '  ') + c.ms + ' ms' + (c.mark ? ' ' + c.mark : '')}'`);
  }));
  await ff([...raw(w, h), '-vf', [`scale=iw*${z}:-1:flags=neighbor`, ...text].join(','), '-frames:v', '1', path.join(OUT, name)], [Buffer.from(buf)]);
}
const heroRows = (dir) => Object.entries(RT.WARRIOR[dir === 'right' ? 'side' : dir]).map(([pose, P]) => ({ name: heroSet(pose, 'right').name, cells: P.ms.map((ms, f) => ({ ms, mark: f === P.hit ? 'KENA' : pose === 'cast' && f === P.parts.windup ? 'API' : pose === 'parry' && f < P.parts.window ? 'JAGA' : '', imgs: dir === 'up' ? [slash(pose, dir, f), heroImg(pose, dir, f)] : [heroImg(pose, dir, f), slash(pose, dir, f)] })) }));
await sheet('pose-warrior-samping.png', heroRows('right'), 104, 112, 66, 2);
await sheet('pose-warrior-bawah.png', heroRows('down'), 104, 112, 60, 2);
await sheet('pose-warrior-atas.png', heroRows('up'), 104, 112, 72, 2);
// jalan: dua baris enam frame per arah, garis tanah terlihat dari bayangan; 4x
const strideRows = ['right', 'down', 'up'].flatMap((dir) => [0, 6].map((from) => ({ name: { right: 'samping', down: 'bawah', up: 'atas' }[dir], cells: heroSet('run', dir).ms.slice(from, from + 6).map((ms, i) => ({ ms, mark: i ? '' : 'MENAPAK', imgs: [heroImg('run', dir, from + i)] })) })));
await sheet('semua-frame-jalan.png', strideRows, 64, 60, 54, 4);
// musuh: satu baris per gerakan (paling banyak 10 frame), KENA = damage jatuh, KUNCI = arah seruduk terkunci
const FOES = [['lendir-lumut', RT.SLIME, RT.slime, 64, 48, 40], ['jamur-racun', RT.FUNGUS, RT.fungus, 80, 86, 46], ['babi-hutan', RT.BOAR, RT.boar, 72, 60, 52], ['babi-taring-tua', RT.BOAR, RT.elder, 72, 60, 52], ['babi-hutan-raja', RT.KING, (p, d, f) => RT.king(p, d, f, true), 92, 92, 82]];
const FOE_NAME = { idle: 'diam', walk: 'jalan', windup: 'seruduk siap', dash: 'seruduk', gore: 'sabet', stomp: 'hentak', ring: 'cincin', rain: 'hujan', roar: 'raungan', leap: 'lompat', splash: 'cipratan', puff: 'kepul', toss: 'lempar', tired: 'istirahat', hurt: 'kena', die: 'mati' };
for (const [id, SET, draw, cw, ch, foot] of FOES) for (const [dir, way] of [['right', 'samping'], ['down', 'bawah'], ['up', 'atas']]) {
  const rows = Object.entries(SET).flatMap(([pose, P]) => { const hit = P.parts?.recover ? P.ms.length - P.parts.recover : -1, c = P.ms.map((ms, f) => ({ ms, mark: f === P.lock ? 'KUNCI' : f === hit ? 'KENA' : '', imgs: [draw(pose, dir, f)] })), out = []; for (let i = 0; i < c.length; i += 10) out.push({ name: FOE_NAME[pose], cells: c.slice(i, i + 10) }); return out; });
  await sheet(`pose-musuh-${id}-${way}.png`, rows, cw, ch, foot, 2);
}

// lembar untuk game (fath-game-design/format-animasi-realtime.md): kolom = frame, baris = arah, tanpa bayangan dan tanpa sapuan (sapuan punya lembar sendiri)
if (!ONLY || ['pasang', 'warrior', 'jalan', 'musuh', 'lapisan', 'archer'].includes(ONLY)) {
  const share = (ms) => { const all = sum(ms); let t = 0; return ms.map((d) => { const a = Math.round(t / all * 1000) / 1000; t += d; return a; }); };
  const phase = (ms, from, to) => ({ frames: ms.slice(from, to).map((_, i) => from + i), at: share(ms.slice(from, to)) });
  const units = {};
  async function put(unit, action, rows, anchor, phases, group = 'actions') {
    const n = rows[0].imgs.length, { w, h } = rows[0].imgs[0], buf = Buffer.alloc(n * w * rows.length * h * 4), dir = path.join(OUT, 'assets/realtime', unit);
    rows.forEach((r, j) => r.imgs.forEach((m, i) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; if (m.data[k + 3] === 255) buf.set(m.data.subarray(k, k + 4), ((j * h + y) * n * w + i * w + x) * 4); } }));
    fs.mkdirSync(dir, { recursive: true });
    await ff(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${n * w}x${rows.length * h}`, '-i', '-', '-frames:v', '1', '-pix_fmt', 'rgba', path.join(dir, action + '.png')], [buf]);
    const entry = { sheet: `${unit}/${action}.png`, size: [w, h], anchor: [anchor.x, anchor.y] }, u = units[unit] ??= { actions: {} };
    if (group === 'actions') u.actions[action] = { new: { ...entry, rows: rows.map((r) => r.dir), phases } };
    else (u.sapuan ??= {})[action.replace('sapuan_', '')] = { ...entry, reach: group.r, ...(group.width ? { width: group.width } : { arc: group.arc }), phases };
  }
  for (const [pose, { name }] of Object.entries(RT.WARRIOR.side)) {
    if (ONLY === 'archer' || ONLY === 'musuh' || ONLY === 'lapisan' || ONLY === 'jalan' && pose !== 'run' || PICK && !PICK.includes(name)) continue;
    const { ms, hit, move, parts, hold } = heroSet(pose, 'right'), F = RT.FX[pose], rows = ['right', 'down', 'up'].map((dir) => ({ dir, imgs: ms.map((_, f) => heroImg(pose, dir, f)) }));
    let from = 0; const split = parts && Object.fromEntries(Object.entries(parts).map(([k, n]) => [k, hold ? { frames: ms.map((_, i) => i), ms, loop: false } : phase(ms, from, from += n)]));
    await put('farhan-warrior', name, rows, rows[0].imgs[0].anchor, split ? split : hit ? { windup: phase(ms, 0, hit), active: phase(ms, hit, hit + 2), recover: phase(ms, hit + 2, ms.length) }
      : move ? { active: phase(ms, 0, move), recover: phase(ms, move, ms.length) } : { loop: { frames: ms.map((_, i) => i), ms } });
    if (F) { const after = phase(ms, hit + 2, hit + F.frames); await put('farhan-warrior', 'sapuan_' + name, [{ imgs: Array.from({ length: F.frames }, (_, f) => RT.slash(pose, f)) }], RT.slash(pose, 0).anchor, { active: { frames: [0, 1] }, recover: { frames: after.frames.map((f) => f - hit), at: after.at } }, F); }
  }
  // lantai retak: di bawah semua tokoh, pusatnya `ahead` px di depan hero saat kena; radius = area kena
  if (!['musuh', 'jalan', 'lapisan', 'archer'].includes(ONLY) && (!PICK || PICK.includes('hantaman'))) {
    const C = RT.CRACK;
    await put('farhan-warrior', 'lantai_hantaman', [{ dir: 'right', imgs: C.ms.map((_, f) => RT.crack(f)) }], { x: C.x, y: C.y }, { play: { frames: C.ms.map((_, f) => f), ms: C.ms } });
    const u = units['farhan-warrior'], { phases, rows, ...e } = u.actions.lantai_hantaman.new; delete u.actions.lantai_hantaman; u.lantai = { hantaman: { ...e, radius: C.r, ahead: C.ahead, phases } };
  }
  // debu langkah (format bagian 11): satu kepulan tiap kaki menapak, tinggal di lantai
  if (!PICK && !['musuh', 'lapisan', 'archer'].includes(ONLY)) {
  const D = RT.DUST, ROWS = ['right', 'down', 'up'];
  await put('farhan-warrior', 'debu_jalan', ROWS.map((dir) => ({ dir, imgs: D.ms.map((_, f) => RT.dust(dir, f)) })), { x: D.x, y: D.y }, { play: { frames: D.ms.map((_, f) => f), ms: D.ms } });
  { const u = units['farhan-warrior'], { phases, ...e } = u.actions.debu_jalan.new; delete u.actions.debu_jalan; u.debu = { ...e, steps: D.steps, phases }; }
  }
  if (!['warrior', 'jalan', 'lapisan', 'archer'].includes(ONLY)) for (const [id, SET] of FOES) {
    const king = SET === RT.KING, draw = { 'lendir-lumut': RT.slime, 'jamur-racun': RT.fungus, 'babi-hutan': RT.boar, 'babi-taring-tua': RT.elder, 'babi-hutan-raja': RT.king }[id], every = (ms, from = 0) => ({ frames: ms.map((_, i) => from + i), ms });
    // cells: [gerakan, frame]; lumut Raja jadi lembar kedua ("glow") dengan susunan yang sama
    const add = async (name, cells, phases) => {
      if (PICK && !PICK.includes(name)) return;
      const rows = (fn) => ['right', 'down', 'up'].map((dir) => ({ dir, imgs: cells.map(([p, f]) => fn(p, dir, f)) })), base = rows(draw);
      if (king) await put(id, name + '_lumut', rows(RT.kingMoss), base[0].imgs[0].anchor, phases);
      await put(id, name, base, base[0].imgs[0].anchor, phases);
      if (king) { delete units[id].actions[name + '_lumut']; units[id].actions[name].new.glow = `${id}/${name}_lumut.png`; }
    };
    const cells = (pose, a = 0, b) => SET[pose].ms.slice(a, b).map((_, i) => [pose, a + i]);
    for (const [pose, name] of [['idle', 'diam'], ['walk', 'jalan'], ['roar', 'raungan']]) if (SET[pose]) await add(name, cells(pose), { loop: every(SET[pose].ms) });
    for (const [pose, name] of [['gore', 'sabet'], ['stomp', 'hentak'], ['ring', 'cincin'], ['rain', 'hujan'], ['leap', 'lompat'], ['splash', 'cipratan'], ['puff', 'kepul'], ['toss', 'lempar']]) if (SET[pose]) {
      const { ms, parts } = SET[pose]; let from = 0; const phases = Object.fromEntries(Object.entries(parts).map(([k, n]) => [k, phase(ms, from, from += n)]));
      if (pose === 'rain') phases.windup = every(ms.slice(0, parts.windup));  // berulang selama lumut turun
      await add(name, cells(pose), phases);
    }
    // seruduk: 0-9 bersiap, 10-12 lari, 13-15 mengerem. recover mulai dengan frame lari terakhir (taring terentang): di situ damage jatuh
    if (SET.dash) await add('seruduk', [...cells('windup'), ...cells('dash'), ...cells('tired', 0, 3)], { windup: phase(SET.windup.ms, 0, 10), active: { frames: [10, 11, 12], at: share(SET.dash.ms) }, recover: { frames: [12, 13, 14, 15], at: share([40, 80, 80, 100]) } });
    // istirahat: terengah (berulang), dua frame terakhir bangkit di 0,20 detik terakhir
    const T = SET.tired.ms, a = SET.dash ? 3 : 0, breath = T.slice(a, -2);
    await add('istirahat', cells('tired', a), { loop: every(breath), bangkit: { frames: [breath.length, breath.length + 1], at: share(T.slice(-2)) } });
    for (const [pose, name] of [['hurt', 'kena'], ['die', 'mati']]) await add(name, cells(pose), { play: { ...every(SET[pose].ms), loop: false } });
  }
  // efek Jamur, satu baris, tidak diputar: spora terbang (jangkar = tengahnya) dan genangan di lantai (jangkar = pusat). Entrinya sejajar dengan `actions`, seperti debu dan lantai
  if (!['warrior', 'jalan', 'lapisan', 'archer'].includes(ONLY)) for (const [name, D, draw] of [['spora', RT.SPORE, RT.spore], ['genangan', RT.POOL, RT.pool]]) {
    if (PICK && !PICK.includes(name)) continue;
    let from = 0; const T = RT.FUNGUS.toss, phases = Object.fromEntries(Object.entries(D.parts || { loop: D.ms.length }).map(([k, n]) => [k, { frames: D.ms.slice(from, from + n).map((_, i) => from + i), ms: D.ms.slice(from, from += n), ...(k !== 'loop' && { loop: false }) }]));
    await put('jamur-racun', name, [{ dir: 'right', imgs: D.ms.map((_, f) => draw(f)) }], D, phases);
    const u = units['jamur-racun'], { rows, phases: ph, ...e } = u.actions[name].new; delete u.actions[name];
    // lepas: bagian windup `lempar` saat spora lepas, dan letak pucuk tudung saat itu
    u[name] = { ...e, ...(name === 'genangan' ? { radius: D.r } : { lepas: { at: share(T.ms.slice(0, T.parts.windup))[T.off], ...Object.fromEntries(['right', 'down', 'up'].map((dir) => { const r = RT.fungus('toss', dir, T.off); return [dir, [r.crown[0] - r.anchor.x, r.crown[1] - r.anchor.y]]; })) } }), phases: ph };
  }
  // serpihan lumut Raja (sekali, saat menabrak): jangkar dan bingkai Raja, digambar di atasnya
  if (!['warrior', 'jalan', 'lapisan', 'archer'].includes(ONLY) && (!PICK || PICK.includes('serpihan'))) {
    const D = RT.FLAKES, id = 'babi-hutan-raja';
    await put(id, 'serpihan', ['right', 'down', 'up'].map((dir) => ({ dir, imgs: D.ms.map((_, f) => RT.flakes(dir, f)) })), D, { play: { frames: D.ms.map((_, f) => f), ms: D.ms, loop: false } });
    const u = units[id]; u.serpihan = u.actions.serpihan.new; delete u.actions.serpihan;
  }
  // Archer (format bagian 14): badan utuh, badan atas saja, atau kaki saja; game menumpuk dua yang terakhir
  if (FULL || ['pasang', 'archer'].includes(ONLY)) for (const [pose, { name, part, ms, loop, parts, px, stand = 0, hit }] of Object.entries(RT.ARCHER.side)) {
    if (PICK && !PICK.includes(name)) continue;
    const A = CAST.find((c) => c.id === 'farhan-archer'), rows = ['right', 'down', 'up'].map((dir) => ({ dir, imgs: ms.map((_, frame) => SE.renderCharacter(A, { rt: true, pose, dir, frame, part })) })), all = ms.map((_, i) => i);
    let from = 0; const phases = loop ? { loop: { frames: all, ms } } : px ? { ...(stand && { stand: { frames: all.slice(0, stand) } }), walk: { frames: all.slice(stand) } } : Object.fromEntries(Object.entries(parts).map(([k, n]) => [k, phase(ms, from, from += n)]));
    await put('farhan-archer', name, rows, rows[0].imgs[0].anchor, phases);
    const u = units['farhan-archer'].actions, { phases: ph, ...e } = u[name].new;
    if (part) u[name] = { part, ...(part === 'upper' && { like: 'ringan_1' }), new: { ...e, ...(px ? { stride_px: px, bob: RT.bob(pose).slice(stand) } : { lepas: Object.fromEntries(rows.map((r) => [r.dir, [r.imgs[hit].tip[0] - r.imgs[hit].anchor.x, r.imgs[hit].tip[1] - r.imgs[hit].anchor.y]])) }), phases: ph } };
  }
  // lapisan: satu PNG abu-abu 8 bit per pilihan, berisi semua gerakan RT.WARRIOR bersusun ke bawah (tiap gerakan tiga baris, kolom = frame)
  if (FULL || ONLY === 'lapisan') {
    const L = RT.layers, ROWS = ['right', 'down', 'up'], { W: w, H: h, cx, footY } = RT.M, acts = Object.entries(RT.WARRIOR.side), wide = Math.max(...acts.map(([, a]) => a.ms.length)) * w;
    const sheets = {}, actions = {}, blit = (id, m, col, row) => { const b = sheets[id] ??= Buffer.alloc(wide * h * ROWS.length * acts.length); for (let y = 0; y < h; y++) b.set(m.subarray(y * w, y * w + w), (row * h + y) * wide + col * w); };
    acts.forEach(([pose, { name, ms }], i) => {
      actions[name] = { row: i * ROWS.length, frames: ms.length };
      ROWS.forEach((dir, j) => ms.forEach((_, frame) => {
        const at = { pose, dir, frame }, body = L.body(HERO, at), put = (id, m) => blit(id, m, frame, i * ROWS.length + j);
        put('badan', body.index);
        for (const id in L.FACES) put('wajah_' + id, L.face(HERO, at, id, body));
        for (const id of SE.Hair.list) put('rambut_' + id, L.hair(HERO, at, id, body));
      }));
    });
    const dir = 'farhan-warrior/lapisan', file = (id) => `${dir}/${id}.png`; fs.mkdirSync(path.join(OUT, 'assets/realtime', dir), { recursive: true });
    for (const [id, b] of Object.entries(sheets)) await ff(['-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${wide}x${b.length / wide}`, '-i', '-', '-frames:v', '1', '-pix_fmt', 'gray', '-compression_level', '9', path.join(OUT, 'assets/realtime', file(id))], [b]);
    const C = L.colors(HERO), hex = (r) => r.map((c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')), group = (g) => Object.fromEntries(Object.entries(g).map(([id, o]) => [id, Object.fromEntries(Object.entries(o).map(([m, r]) => [m, hex(r)]))]));
    (units['farhan-warrior'] ??= { actions: {} }).lapisan = {
      size: [w, h], anchor: [cx, footY + 1], rows: ROWS, order: ['badan', 'wajah', 'rambut'], dark: L.DARK, clear: L.CLEAR, actions,
      badan: file('badan'), wajah: Object.fromEntries(Object.keys(L.FACES).map((id) => [id, file('wajah_' + id)])), rambut: Object.fromEntries(SE.Hair.list.map((id) => [id, file('rambut_' + id)])),
      bawaan: { wajah: 'senyum', rambut: HERO.hair.style, warna: { kulit: HERO.skin, rambut: HERO.hair.color, mata: HERO.eye, baju: HERO.top.color } },
      alis_gelap: L.DARK_BROW, bahan: C.base.map(hex), warna: { kulit: group(C.skin), rambut: group(C.hair), rambut_alis_gelap: group(C.hairDarkBrow), mata: group(C.eye), baju: group(C.top) }
    };
  }
  // sebagian saja: entri lain di manifes yang sudah ada tetap
  const file = path.join(OUT, 'anim_realtime.usulan.json'), all = !FULL && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).units : {};
  for (const [id, u] of Object.entries(units)) { const was = all[id] || {}; all[id] = { ...was, ...u, actions: { ...was.actions, ...u.actions }, sapuan: (was.sapuan || u.sapuan) && { ...was.sapuan, ...u.sapuan } }; }
  fs.writeFileSync(file, JSON.stringify({ units: all }, null, 1).replace(/\[[^[\]{}]*\]/g, (s) => s.replace(/\s+/g, ' ')) + '\n');
}
