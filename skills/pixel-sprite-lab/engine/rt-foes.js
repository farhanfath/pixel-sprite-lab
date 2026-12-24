/* Sprite Lab — rt-foes.js
 * Musuh chapter 1 untuk mode real-time ELYVANE: Lendir Lumut, Jamur Racun, Babi Hutan, Babi Taring Tua, Babi Hutan Raja. Tiap gerakan punya tampak samping (right; left = cermin),
 * depan (down), dan belakang (up). Dimuat sesudah rt.js; hanya scripts/rt-contoh.mjs dan selfcheck-rt.mjs yang memakainya.
 *
 * Babi: satu kerangka samping untuk semua tampak. Badan bisa miring (pitch, + = depan turun) dan memanjang (len), kepala menunduk sendiri (nod),
 * tiap kaki punya lutut. Tampak depan dan belakang memproyeksikan titik yang sama: tinggi tetap, maju-mundur menjadi DEPTH ke bawah atau ke atas layar.
 * px/py badan; feet = [depan dekat, depan jauh, belakang dekat, belakang jauh], masing-masing x atau [x, angkat] dari tempatnya; vfeet = sama, khusus
 * depan/belakang (langkah penuh di layar); tx = kepala ke samping (depan/belakang saja); fur = tinggi surai, tail/ear sudut, jaw buka mulut, tongue,
 * eye open|glow|half|shut|ko, belly = napas, lit = nyala lumut Raja 0|1|2. Angka dalam rancangan Babi Hutan; Raja memperbesarnya k kali.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine, RT = SE.RT, mid = RT.mid, DEPTH = 0.28;
  function each(cv, pid, fn) { for (var y = 0; y < cv.h; y++) for (var x = 0; x < cv.w; x++) if (cv.p[y * cv.w + x] === pid) fn(x, y, y * cv.w + x); }
  // sisi bawah dan kanan satu tingkat lebih gelap (cahaya kiri atas)
  function form(cv, pid) {
    var x0 = cv.w, x1 = 0, y0 = cv.h, y1 = 0;
    each(cv, pid, function (x, y) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    each(cv, pid, function (x, y, i) { if (cv.l[i] === 3 && (y - y0 > (y1 - y0) * 0.68 || (x - x0 > (x1 - x0) * 0.88 && y - y0 > (y1 - y0) * 0.3))) cv.l[i] = 2; });
  }

  var BOAR = {
    // 0,85 detik = tanda lantai penuh. 0,50 mengikuti pemain (mengais tanah), 0,20 terkunci dan merunduk, 0,15 melesat (pose dash)
    windup: { ms: [80, 100, 80, 80, 80, 80, 40, 50, 60, 50], lock: 6, rigs: [
      { px: -1, py: -1, pitch: -10, nod: -16, feet: [0, 0, 0, 0], fur: 1.4, ear: -10, tail: 20, eye: 'open' },
      { px: -4, py: 1, pitch: -6, nod: 8, feet: [0, -1, 0, -1], fur: 1.6, ear: 10, tail: 40, eye: 'open' },
      { px: -5, py: -1, pitch: -15, nod: 20, feet: [[3, 7], -2, 0, -1], fur: 1.7, ear: 10, tail: 60, eye: 'glow' },
      { px: -3, py: 1, pitch: 4, nod: 16, feet: [[-6, 0], -1, 0, -1], fur: 1.7, ear: 14, tail: 30, eye: 'glow' },
      { px: -6, py: -1, pitch: -17, nod: 22, feet: [[3, 8], -3, 0, -1], fur: 1.8, ear: 10, tail: 60, eye: 'glow' },
      { px: -4, py: 1, pitch: 6, nod: 18, feet: [[-7, 0], -1, 0, -1], fur: 1.8, ear: 14, tail: 30, eye: 'glow' },
      { px: -6, py: 0, pitch: 16, nod: 12, feet: [-1, -4, -5, -8], fur: 2.3, ear: 24, tail: 80, eye: 'glow' },
      { px: -8, py: 1, pitch: 21, nod: 10, feet: [-2, -6, -6, -9], fur: 2.6, ear: 28, tail: 84, eye: 'glow' },
      { px: -9, py: 2, pitch: 19, nod: 8, feet: [-2, -6, -6, -9], fur: 2.5, ear: 28, tail: 76, eye: 'glow', len: 0.94 },
      { px: -10, py: 3, pitch: 16, nod: 8, feet: [-3, -7, -7, -10], fur: 2.7, ear: 30, tail: 88, eye: 'glow', len: 0.9 }] },
    dash: { ms: [50, 50, 50], rigs: [
      { px: 2, py: -2, pitch: -7, nod: 22, feet: [[9, 5], [12, 3], [-9, 0], [-12, 1]], fur: 0.8, ear: 40, tail: 10, eye: 'glow', len: 1.16 },
      { px: 3, py: -3, pitch: 8, nod: 10, feet: [[-7, 3], [-4, 4], [8, 4], [5, 5]], fur: 0.9, ear: 40, tail: 30, eye: 'glow', len: 0.96 },
      { px: 5, py: -1, pitch: -3, nod: 26, feet: [[10, 4], [13, 2], [-10, 1], [-13, 3]], fur: 0.8, ear: 44, tail: 5, eye: 'glow', len: 1.2 }] },
    // 1,5 detik: mengerem 0,30, terengah 1,00, bangkit 0,20
    tired: { ms: [90, 90, 120, 140, 110, 140, 110, 140, 110, 140, 110, 100, 100], rigs: [
      { px: -3, py: 1, pitch: -15, nod: -6, feet: [4, 7, 4, 1], fur: 1.2, ear: -20, tail: 60, eye: 'shut', jaw: 1 },
      { px: -5, py: 2, pitch: -11, nod: 4, feet: [3, 6, 3, 0], fur: 1, ear: -10, tail: 50, eye: 'shut', jaw: 1 },
      { px: 2, py: 2, pitch: 10, nod: 20, feet: [2, 6, 1, -3], fur: 0.6, ear: 50, tail: -10, eye: 'shut', jaw: 1 },
      { px: 0, py: 2, pitch: 7, nod: 26, feet: [-1, 2, 2, -4], fur: 0.3, ear: 84, tail: -40, eye: 'half', jaw: 2, tongue: 2, belly: 1.6 },
      { px: 0, py: 4, pitch: 11, nod: 30, feet: [-1, 2, 2, -4], fur: 0.3, ear: 92, tail: -46, eye: 'shut', jaw: 3, tongue: 3, belly: -0.6 },
      { px: -1, py: 1, pitch: 5, nod: 24, feet: [-1, 2, 2, -4], fur: 0.3, ear: 80, tail: -40, eye: 'half', jaw: 2, tongue: 2, belly: 1.8 },
      { px: 0, py: 4, pitch: 12, nod: 32, feet: [-1, 2, 2, -4], fur: 0.3, ear: 94, tail: -48, eye: 'shut', jaw: 3, tongue: 3, belly: -0.6 },
      { px: 1, py: 2, pitch: 6, nod: 25, feet: [-1, 2, 2, -4], fur: 0.3, ear: 84, tail: -38, eye: 'half', jaw: 2, tongue: 2, belly: 1.6 },
      { px: 0, py: 4, pitch: 11, nod: 31, feet: [-1, 2, 2, -4], fur: 0.3, ear: 92, tail: -46, eye: 'shut', jaw: 3, tongue: 3, belly: -0.5 },
      { px: -1, py: 1, pitch: 5, nod: 23, feet: [-1, 2, 2, -4], fur: 0.35, ear: 78, tail: -38, eye: 'half', jaw: 2, tongue: 2, belly: 1.6 },
      { px: 0, py: 3, pitch: 9, nod: 27, feet: [-1, 2, 1, -3], fur: 0.4, ear: 84, tail: -40, eye: 'shut', jaw: 2, tongue: 2, belly: 0 },
      { px: -1, py: 1, pitch: 1, nod: 2, feet: [0, 2, 0, -2], fur: 0.8, ear: 20, tail: 10, eye: 'shut' },
      { px: 0, py: -1, pitch: -5, nod: -8, feet: [0, 1, 0, 0], fur: 1.2, ear: -6, tail: 30, eye: 'open' }] },
    idle: { ms: [220, 180, 220, 220, 180, 220], loop: true, rigs: [
      { px: 0, py: 0, pitch: 0, nod: 0, feet: [0, 0, 0, 0], fur: 0.8, ear: 0, tail: 0, eye: 'open' },
      { px: 0, py: 1, pitch: 1, nod: 3, feet: [0, 0, 0, 0], fur: 0.8, ear: -8, tail: 8, eye: 'open', belly: 0.6 },
      { px: 0, py: 1, pitch: 2, nod: 8, feet: [0, 0, 0, 0], fur: 0.75, ear: 6, tail: 30, eye: 'open', belly: 1.2, tx: 1 },
      { px: 0, py: 1, pitch: 2, nod: 10, feet: [0, 0, 0, 0], fur: 0.75, ear: 24, tail: 44, eye: 'shut', belly: 0.8, tx: 1 },
      { px: 0, py: 0, pitch: 0, nod: 4, feet: [0, 0, 0, 0], fur: 0.8, ear: -14, tail: 24, eye: 'open', belly: 0.2 },
      { px: 0, py: 0, pitch: -1, nod: -3, feet: [0, 0, 0, 0], fur: 0.9, ear: 0, tail: 8, eye: 'open', tx: -1 }] },
    walk: { ms: beat(67), loop: true, rigs: trot({ fur: 0.9, tail: 14, eye: 'open' }, [1, 2, 1, 0], 2) },
    // sabet taring: kepala diangkat tinggi ke belakang, taring ke langit (kebalikan seruduk yang menunduk); frame ke-6 = kena
    gore: { ms: [80, 90, 90, 100, 120, 120, 70, 60, 80, 90], parts: { windup: 6, recover: 4 }, rigs: [
      { px: -1, py: 1, pitch: 3, nod: 10, feet: [0, 0, 0, 0], fur: 1.1, ear: 14, tail: 20, eye: 'open', tx: -1 },
      { px: -3, py: 1, pitch: -5, nod: -14, feet: [1, 2, -1, -1], fur: 1.4, ear: 20, tail: 40, eye: 'open', tx: -3 },
      { px: -5, py: 1, pitch: -11, nod: -34, feet: [2, 4, -2, -2], fur: 1.7, ear: 26, tail: 60, eye: 'glow', jaw: 1, tx: -5 },
      { px: -6, py: 1, pitch: -15, nod: -46, feet: [3, 5, -2, -2], fur: 1.9, ear: 34, tail: 74, eye: 'glow', jaw: 2, tx: -7 },
      { px: -6, py: 2, pitch: -14, nod: -44, feet: [3, 5, -2, -2], fur: 2, ear: 38, tail: 66, eye: 'glow', jaw: 2, tx: -7 },
      { px: -7, py: 1, pitch: -17, nod: -50, feet: [[3, 2], 5, -2, -2], fur: 2.2, ear: 42, tail: 82, eye: 'glow', jaw: 3, tx: -8 },
      { px: 6, py: 2, pitch: 12, nod: 14, feet: [8, 10, -3, -5], fur: 1.2, ear: 60, tail: 0, eye: 'glow', jaw: 2, len: 1.1, tx: 7 },
      { px: 5, py: 2, pitch: 5, nod: -6, feet: [8, 10, -2, -4], fur: 1.1, ear: 40, tail: 10, eye: 'glow', jaw: 1, len: 1.05, tx: 9 },
      { px: 3, py: 2, pitch: 6, nod: 14, feet: [5, 7, -1, -2], fur: 0.9, ear: 30, tail: 30, eye: 'open', tx: 4 },
      { px: 1, py: 1, pitch: 3, nod: 12, feet: [2, 3, 0, 0], fur: 0.8, ear: 20, tail: 20, eye: 'open', tx: 1 }] },
    hurt: { ms: [50, 50, 50, 50], parts: { play: 4 }, rigs: [
      { px: -3, py: 0, pitch: -9, nod: -20, feet: [[2, 3], 1, 0, 0], fur: 1.8, ear: 50, tail: 70, eye: 'shut', jaw: 2, len: 0.94, tx: -3 },
      { px: -4, py: 1, pitch: -5, nod: -6, feet: [1, 2, -1, -1], fur: 1.5, ear: 60, tail: 40, eye: 'shut', jaw: 1, tx: 2 },
      { px: -2, py: 1, pitch: 3, nod: 12, feet: [0, 1, 0, 0], fur: 1.1, ear: 30, tail: 10, eye: 'shut' },
      { px: -1, py: 0, pitch: 1, nod: 4, feet: [0, 0, 0, 0], fur: 0.9, ear: 10, tail: 10, eye: 'open' }] },
    // mati: lutut depan menyerah, moncong ke tanah, lalu badan rebah; terbaring di 0,4 detik karena game memudarkan sesudah itu
    die: { ms: [60, 70, 80, 80, 90, 100, 120], parts: { play: 7 }, hold: true, rigs: [
      { px: -3, py: 0, pitch: -10, nod: -22, feet: [[2, 4], 1, 0, 0], fur: 1.6, ear: 50, tail: 70, eye: 'shut', jaw: 2, tx: -3 },
      { px: -1, py: 2, pitch: 8, nod: 8, feet: [-3, -5, 0, 1], fur: 1, ear: 60, tail: 30, eye: 'shut', jaw: 2, tx: 2 },
      { px: 2, py: 4, pitch: 17, nod: 14, feet: [-6, -8, -1, 0], fur: 0.7, ear: 70, tail: 0, eye: 'shut', jaw: 1, tx: 3 },
      { px: 2, py: 6, pitch: 11, nod: 14, feet: [[7, 1], [9, 0], -3, -4], fur: 0.5, ear: 84, tail: -20, eye: 'shut', jaw: 1, len: 1.03, tx: 3 },
      { px: 1, py: 7, pitch: 2, nod: 20, feet: [[9, 1], [11, 2], [-6, 1], [-7, 2]], fur: 0.4, ear: 94, tail: -40, eye: 'ko', len: 1.06, tx: 3 },
      { px: 1, py: 6, pitch: 1, nod: 16, feet: [[9, 3], [11, 4], [-6, 2], [-7, 3]], fur: 0.4, ear: 80, tail: -30, eye: 'ko', len: 1.05, tx: 3 },
      { px: 1, py: 7, pitch: 1, nod: 22, feet: [[9, 1], [11, 2], [-6, 1], [-7, 2]], fur: 0.3, ear: 96, tail: -50, eye: 'ko', len: 1.07, belly: -0.5, tx: 3 }] }
  };
  function beat(ms) { return [ms, ms, ms, ms, ms, ms, ms, ms]; }
  // derap: kaki silang berpasangan, tumpuan mundur 4 px rancangan tiap frame (Babi 67 ms = 60 px/detik, Raja 97 ms = 55 px/detik); badan turun saat menapak
  function trot(o, bob, sway) {
    var S = [6, 2, -2, -6, [-5, 3], [0, 5], [5, 4], [8, 2]], V = [4, 0, -4, [-4, 3], [-2, 5], [1, 5], [4, 4], [5, 2]], out = [];
    for (var k = 0; k < 8; k++) {
      var a = S[k], b = S[(k + 4) % 8], va = V[k], vb = V[(k + 4) % 8], c = Math.cos(k * Math.PI / 2 - 0.6);
      out.push(Object.assign({}, o, { px: 0, py: bob[k % 4], pitch: Math.round(2 * c), nod: Math.round(4 + 3 * Math.cos(k * Math.PI / 2 - 1.6)), feet: [a, b, b, a], vfeet: [va, vb, vb, va], ear: Math.round(8 + 10 * Math.cos(k * Math.PI / 2 - 2.2)), tail: o.tail + Math.round(16 * Math.cos(k * Math.PI / 4)), tx: Math.round(sway * Math.cos(k * Math.PI / 4)) }));
    }
    return out;
  }
  function slower(P, ms, more) { return Object.assign({}, P, { ms: ms }, more, { rigs: P.rigs.map(function (q, i) { return Object.assign({}, q, more && more.each ? more.each(q, i) : null); }) }); }

  /* Raja: empat ancang-ancang dengan siluet berbeda: seruduk = kepala rendah mengais, hentak = berdiri di kaki belakang, cincin = merapat ke tanah
     dengan lumut menyala, hujan = moncong tegak ke langit; raungan = kepala lurus ke depan, mulut terbuka lebar, surai mekar */
  var KING = {
    idle: { ms: [260, 200, 260, 260, 200, 260], loop: true, rigs: [
      { px: 0, py: 0, pitch: 0, nod: 0, feet: [0, 0, 0, 0], fur: 1, ear: 0, tail: 0, eye: 'open', lit: 1 },
      { px: 0, py: 1, pitch: 1, nod: 2, feet: [0, 0, 0, 0], fur: 0.95, ear: 6, tail: 10, eye: 'open', belly: 0.7, lit: 1 },
      { px: 0, py: 1, pitch: 1, nod: 6, feet: [0, 0, 0, 0], fur: 0.9, ear: 12, tail: 26, eye: 'open', belly: 1.4, lit: 1, tx: 1 },
      { px: 0, py: 1, pitch: 2, nod: 8, feet: [0, 0, 0, 0], fur: 0.9, ear: 26, tail: 34, eye: 'shut', belly: 1, lit: 1, tx: 1 },
      { px: 0, py: 0, pitch: 0, nod: 3, feet: [0, 0, 0, 0], fur: 1, ear: -8, tail: 20, eye: 'open', belly: 0.3, lit: 1 },
      { px: 0, py: 0, pitch: -1, nod: -4, feet: [0, 0, 0, 0], fur: 1.1, ear: 0, tail: 6, eye: 'open', lit: 2, tx: -1 }] },
    walk: { ms: beat(97), loop: true, rigs: trot({ fur: 1, tail: 10, eye: 'open', lit: 1 }, [1, 2, 1, 0], 1) },
    // 0,65 detik (lanjutan 0,50): sama dengan Babi Hutan, terkunci dan merunduk di 0,15 terakhir sebelum melesat
    windup: slower(BOAR.windup, [70, 90, 70, 75, 75, 75, 45, 50, 50, 50], { lock: 7, each: function (q, i) { return { lit: i > 5 ? 2 : i % 2, jaw: i > 1 && i < 6 ? 1 : 0 }; } }),
    dash: slower(BOAR.dash, BOAR.dash.ms, { each: function () { return { lit: 2 }; } }),
    // hentak bumi: jongkok, berdiri tinggi di kaki belakang, ditahan dengan kaki depan mengais udara, lalu jatuh; frame ke-9 = kena
    stomp: { ms: [80, 90, 80, 90, 130, 130, 120, 110, 70, 80, 70, 70, 80], parts: { windup: 9, recover: 4 }, rigs: [
      { px: -2, py: 2, pitch: -4, nod: 10, feet: [0, 1, 0, 0], fur: 1.2, ear: 10, tail: 20, eye: 'glow', lit: 1 },
      { px: -4, py: 3, pitch: -14, nod: 16, feet: [-1, 0, 1, 1], fur: 1.4, ear: 20, tail: 40, eye: 'glow', lit: 1 },
      { px: -4, py: -3, pitch: -30, nod: 10, feet: [[4, 8], [7, 6], 1, 1], fur: 1.8, ear: 24, tail: 60, eye: 'glow', jaw: 1, lit: 1 },
      { px: -5, py: -7, pitch: -46, nod: 8, feet: [[1, 17], [3, 14], 1, 0], fur: 2, ear: 30, tail: 80, eye: 'glow', jaw: 2, lit: 2 },
      { px: -5, py: -8, pitch: -52, nod: 6, feet: [[1, 22], [0, 15], 1, 0], fur: 2.2, ear: 36, tail: 90, eye: 'glow', jaw: 3, lit: 2, tx: 1 },
      { px: -5, py: -8, pitch: -50, nod: 10, feet: [[-1, 16], [2, 21], 1, 0], fur: 2.1, ear: 30, tail: 84, eye: 'glow', jaw: 3, lit: 1, tx: -1 },
      { px: -5, py: -8, pitch: -53, nod: 6, feet: [[1, 22], [0, 15], 1, 0], fur: 2.3, ear: 36, tail: 92, eye: 'glow', jaw: 3, lit: 2, tx: 1 },
      { px: -4, py: -9, pitch: -55, nod: 2, feet: [[1, 23], [2, 21], 1, 0], fur: 2.4, ear: 40, tail: 96, eye: 'glow', jaw: 2, lit: 2 },
      { px: 0, py: -5, pitch: -24, nod: 16, feet: [[8, 10], [10, 9], 0, -1], fur: 2.2, ear: 50, tail: 40, eye: 'glow', lit: 2 },
      { px: 3, py: 5, pitch: 11, nod: 14, feet: [6, 9, [-3, 3], [-5, 4]], fur: 1.4, ear: 70, tail: -10, eye: 'glow', jaw: 2, lit: 2, len: 1.04 },
      { px: 2, py: 4, pitch: 7, nod: 20, feet: [6, 9, -2, -3], fur: 0.8, ear: 60, tail: 0, eye: 'glow', jaw: 1, lit: 1 },
      { px: 1, py: 2, pitch: 3, nod: 14, feet: [4, 6, -1, -2], fur: 0.9, ear: 40, tail: 10, eye: 'open', lit: 1 },
      { px: 0, py: 1, pitch: 1, nod: 8, feet: [2, 3, 0, 0], fur: 1, ear: 20, tail: 10, eye: 'open', lit: 1 }] },
    // cincin (fase 2, disusul hentak): merapat ke tanah, kedua kaki depan menekan, badan bergetar, lumut makin terang; frame ke-7 = kena
    ring: { ms: [90, 100, 100, 100, 100, 110, 100, 80, 70, 70, 80], parts: { windup: 7, recover: 4 }, rigs: [
      { px: 0, py: 4, pitch: 9, nod: 14, feet: [5, 7, -1, -2], fur: 0.9, ear: 50, tail: 10, eye: 'glow', lit: 0, flat: 1.1 },
      { px: 0, py: 6, pitch: 6, nod: 16, feet: [7, 9, -4, -5], fur: 0.6, ear: 70, tail: 0, eye: 'glow', lit: 0, flat: 1.25, belly: 1 },
      { px: -1, py: 7, pitch: 4, nod: 14, feet: [8, 10, -5, -6], fur: 0.8, ear: 74, tail: 10, eye: 'glow', lit: 1, flat: 1.3, belly: 1.6, tx: 1 },
      { px: 1, py: 7, pitch: 4, nod: 15, feet: [8, 10, -5, -6], fur: 1.1, ear: 70, tail: 24, eye: 'glow', lit: 1, flat: 1.3, belly: 2, tx: -1 },
      { px: -1, py: 7, pitch: 3, nod: 14, feet: [8, 10, -5, -6], fur: 1.5, ear: 66, tail: 40, eye: 'glow', lit: 2, flat: 1.32, belly: 2.4, tx: 1 },
      { px: 1, py: 7, pitch: 3, nod: 15, feet: [8, 10, -5, -6], fur: 1.9, ear: 60, tail: 54, eye: 'glow', lit: 2, flat: 1.32, belly: 2.8, tx: -1 },
      { px: 0, py: 3, pitch: -4, nod: 8, feet: [[7, 5], [9, 6], -3, -4], fur: 2.3, ear: 40, tail: 80, eye: 'glow', jaw: 1, lit: 2, flat: 1.15 },
      { px: 1, py: 6, pitch: 8, nod: 12, feet: [8, 11, -5, -7], fur: 2.6, ear: 80, tail: 0, eye: 'glow', jaw: 3, lit: 2, flat: 1.35, len: 1.06 },
      { px: 1, py: 5, pitch: 6, nod: 16, feet: [7, 10, -4, -5], fur: 1.4, ear: 64, tail: 10, eye: 'glow', jaw: 1, lit: 1, flat: 1.25 },
      { px: 0, py: 3, pitch: 3, nod: 14, feet: [4, 6, -2, -3], fur: 0.9, ear: 40, tail: 14, eye: 'open', lit: 1, flat: 1.1 },
      { px: 0, py: 1, pitch: 1, nod: 8, feet: [2, 3, 0, 0], fur: 1, ear: 20, tail: 10, eye: 'open', lit: 1, flat: 1 }] },
    // hujan lumut: melolong ke langit, lumut di punggung menyembur (loop 0-3), jeda antar tetes (4), lalu kepala turun
    rain: { ms: [150, 150, 150, 150, 150, 70, 70, 80, 80], parts: { windup: 4, wait: 1, recover: 4 }, rigs: [
      { px: -2, py: 1, pitch: -13, nod: -78, feet: [3, 4, 0, 0], fur: 1.6, ear: 70, tail: 50, eye: 'shut', jaw: 3, lit: 2, belly: 0.6 },
      { px: -2, py: 2, pitch: -15, nod: -84, feet: [3, 4, 0, 0], fur: 2, ear: 76, tail: 64, eye: 'shut', jaw: 4, lit: 1, belly: -0.4, tx: 1 },
      { px: -3, py: 1, pitch: -16, nod: -87, feet: [3, 4, 0, 0], fur: 2.3, ear: 80, tail: 76, eye: 'shut', jaw: 4, lit: 2, belly: 0.4 },
      { px: -2, py: 2, pitch: -14, nod: -81, feet: [3, 4, 0, 0], fur: 1.9, ear: 74, tail: 60, eye: 'shut', jaw: 3, lit: 1, belly: 1, tx: -1 },
      { px: -2, py: 1, pitch: -11, nod: -66, feet: [3, 4, 0, 0], fur: 1.5, ear: 60, tail: 46, eye: 'glow', jaw: 1, lit: 1, belly: 1.8 },
      { px: 0, py: 2, pitch: -4, nod: -24, feet: [2, 3, 0, 0], fur: 1.6, ear: 40, tail: 30, eye: 'glow', jaw: 1, lit: 2 },
      { px: 1, py: 3, pitch: 5, nod: 14, feet: [2, 3, 0, 0], fur: 1, ear: 50, tail: 10, eye: 'open', lit: 1 },
      { px: 1, py: 3, pitch: 5, nod: 18, feet: [1, 2, 0, 0], fur: 0.8, ear: 60, tail: 0, eye: 'shut', lit: 1 },
      { px: 0, py: 2, pitch: 2, nod: 10, feet: [1, 1, 0, 0], fur: 0.9, ear: 30, tail: 6, eye: 'open', lit: 1 }] },
    roar: { ms: [100, 100, 100, 100], loop: true, rigs: [
      { px: 1, py: 3, pitch: 0, nod: -36, feet: [6, 8, -4, -5], fur: 2.6, ear: 84, tail: 70, eye: 'glow', jaw: 6.5, tongue: 1, lit: 2 },
      { px: 2, py: 3, pitch: 1, nod: -33, feet: [6, 8, -4, -5], fur: 2.9, ear: 90, tail: 84, eye: 'glow', jaw: 8, tongue: 1, lit: 2, tx: 1 },
      { px: 1, py: 4, pitch: 0, nod: -38, feet: [6, 8, -4, -5], fur: 2.7, ear: 86, tail: 76, eye: 'glow', jaw: 8, tongue: 1, lit: 1 },
      { px: 0, py: 3, pitch: -1, nod: -35, feet: [6, 8, -4, -5], fur: 2.9, ear: 92, tail: 90, eye: 'glow', jaw: 6.5, tongue: 1, lit: 2, tx: -1 }] },
    tired: slower(BOAR.tired, [90, 90, 120, 180, 140, 180, 140, 180, 140, 180, 140, 100, 100], { each: function (q, i) { return { lit: i < 2 || i > 10 ? 1 : 0, fur: q.fur + 0.2, tx: i > 2 && i < 11 ? (i % 4 < 2 ? 1 : -1) : 0 }; } }),
    hurt: slower(BOAR.hurt, BOAR.hurt.ms, { each: function (q, i) { return { px: q.px * 0.5, pitch: q.pitch * 0.6, nod: q.nod * 0.7, lit: i ? 0 : 2 }; } }),
    die: slower(BOAR.die, [70, 80, 90, 80, 80, 100, 120], { each: function (q, i) { return { lit: i > 4 ? -1 : i > 2 ? 0 : 2 }; } })
  };
  var COL = { body: '#6e4a32', snout: '#c08a78', mane: '#33231c', tusk: '#f1e6cc', hoof: '#2e2228', eye: '#e0a040' };
  var BABI = { k: 1, W: 88, H: 68, X: 44, Y: 53, col: COL }, RAJA = { k: 1.34, W: 128, H: 104, X: 64, Y: 83, king: true, col: { body: '#4e3a3a', snout: '#a07070', mane: '#2a1e24', tusk: '#fff4d6', hoof: '#221a20', eye: '#ff6a3a' } };
  // Babi Taring Tua: badan dan gerakan Babi Hutan. Bulu arang, uban perak dari tengkuk ke punggung dan di dagu, luka di badan, satu taring panjang dan pasangannya patah
  var TUA = { k: 1, W: 88, H: 68, X: 44, Y: 53, old: true, col: { body: '#57505c', snout: '#b08a86', mane: '#cdc9c4', tusk: '#f0d48c', hoof: '#2a2430', eye: '#e0a040', scar: '#c8948e' } };
  // taring, dalam rancangan kepala: pendek untuk Babi; besar melingkar untuk Raja, dengan pasangannya di sisi jauh
  var TUSK = [[11, -4.8], [13.4, -4.8], [14.8, -7.4], [14.4, -11]], GREAT = [[11, -3.8], [15, -3.6], [17.8, -6], [18.4, -10], [17, -13.8], [14.4, -15.6]], GREAT2 = [[10, -4.4], [13, -4.2], [15.2, -6.6], [15.4, -9.6], [14.2, -12]];
  var LONG = [[11, -4.6], [14.6, -4.2], [17.2, -6.4], [18, -10], [17, -13.6]], SNAP = [[10, -4.8], [13.4, -4.8], [14.6, -6.8]];

  // moss = 'on' menggambar lumut di punggung Raja; lapisan "glow" game = piksel yang berubah karenanya (kingMoss)
  function pig(S, SET, pose, dir, f, moss) {
    var P = SET[pose]; if (!P) throw new Error('no real-time frames: boar ' + pose);
    var q = P.rigs[f % P.ms.length], cv = new SE.Canvas(S.W, S.H), len = q.len || 1, left = dir === 'left', k = S.k, X = S.X, Y = S.Y, end = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
    cv.def('body', S.col.body, { tint: '#3b2448' });
    Object.keys(S.col).forEach(function (c) { if (c !== 'body') cv.def(c, S.col[c]); });
    cv.def('glow', '#ff5a3a').def('tongue', '#d8606a').def('maw', '#5a1f2c').def('gold', '#e8c25a').def('moss', '#4f8a3a').def('mossGlow', '#8ff0cc');
    cv.flip = left;
    var px = (q.px || 0) * k, py = (q.py || 0) * k, tx = (q.tx || 0) * k;
    if (end) cv.groundShadow(X, Y + 1.3, 11 * k, 3.4 * k, 84); else cv.groundShadow(left ? S.W - 1 - (X + px * 0.5) : X + px * 0.5, Y + 1.3, 18 * len * k, 1.9 * k, 84);
    // titik badan: dari tengah badan (rancangan 24,20 -> kaki 29), dipanjangkan lalu dimiringkan
    var a = q.pitch * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    function B(x, y) { var u = (x + 4) * len * k, v = (y + 11) * k; return [X - 4 * k + px + u * ca - v * sa, Y + py - 11 * k + u * sa + v * ca]; }
    var N = B(3.5, -15), b = a + q.nod * Math.PI / 180, cb = Math.cos(b), sb = Math.sin(b);
    // kepala digambar dari pangkal leher (3.5,-15) dan menunduk sendiri; tidak menembus lantai
    var dip = Math.max(0, N[1] + (15 * sb + 9.5 * cb) * k - Y);
    function H(x, y) { var u = (x - 3.5) * k, v = (y + 15) * k; return [N[0] + u * cb - v * sb, N[1] + u * sb + v * cb - dip]; }
    var D = { S: S, q: q, cv: cv, k: k, len: len, X: X, Y: Y, B: B, H: H, tx: tx, end: end, moss: moss, dark: S.old ? 'hoof' : 'mane' };  // dark = garis mata dan alis
    var s0 = end ? endView(D) : sideView(D), data = cv.render();
    return { w: S.W, h: S.H, data: data, anchor: { x: X, y: Y + 1 }, snout: [left ? S.W - 1 - Math.round(s0[0]) : Math.round(s0[0]), Math.round(s0[1])], palette: cv.palette(), oob: cv.oob, edge: !!cv.edgeTouch };
  }
  function eyeDots(D, ey, s) {
    var cv = D.cv, e = D.q.eye, dark = D.dark;
    if (e === 'shut') { cv.dot(ey[0] - 1, ey[1], dark, 1, true); cv.dot(ey[0], ey[1] + 1, dark, 1, true); cv.dot(ey[0] + 1, ey[1], dark, 1, true); }
    else if (e === 'ko') [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]].forEach(function (p) { cv.dot(ey[0] + p[0], ey[1] + p[1], 'snout', 4, true); });
    else if (e === 'half') { cv.hdots(ey[0] - 1, ey[0] + 1, ey[1], dark, 1, true); cv.dot(ey[0], ey[1] + 1, 'eye', 3, true); }
    else { var em = e === 'glow' ? 'glow' : 'eye'; cv.dot(ey[0], ey[1], em, 4, true); cv.dot(ey[0] + s, ey[1], em, e === 'glow' ? 4 : 2, true); if (e === 'glow') cv.dot(ey[0] + s, ey[1] + 1, em, 3, true); if (D.S.king && e === 'glow') cv.dot(ey[0], ey[1] + 1, em, 4, true); }
  }
  // duri surai: Raja lebih banyak dan lebih tinggi; Raja dan Taring Tua berujung pucat
  function spike(D, base, hgt, back) {
    var cv = D.cv, k = D.k, mp = cv.commit(cv.mask().poly([[base[0] - 2 * k, base[1] + 2.5], [base[0] + 1.8 * k, base[1] + 2.5], [base[0] - back, base[1] - hgt]]), 'mane', { hi: 'none', sh: 'r' });
    if (D.S.king || D.S.old) each(cv, mp, function (x, y, i) { if (y <= base[1] - hgt * 0.55) cv.l[i] = 4; });
  }
  // gumpalan lumut di titik-titik punggung; lit: -1 padam, 0 redup, 1 biasa, 2 menyala dengan percik
  function lumps(D, at) {
    if (!D.moss) return;
    var cv = D.cv, k = D.k, lit = D.q.lit === undefined ? 1 : D.q.lit, mk = cv.mask();
    at.forEach(function (p, j) { mk.ell(p[0], p[1], (2.3 + (j % 3) * 0.5) * k, (1.9 + (j % 2) * 0.6) * k); });
    cv.commit(mk, 'moss', { hi: 'top', sh: 'br', cast: false });
    at.forEach(function (p, j) {
      if (lit < 0 || lit === 0 && j % 2) return;
      var x = p[0], y = p[1] - 0.6 * k;
      cv.dot(x, y, 'mossGlow', lit ? 4 : 3); if (!lit) return;
      cv.dot(x + 1, y - (j % 2), 'mossGlow', 4); if (lit < 2) return;
      cv.dot(x, y + 1, 'mossGlow', 4); cv.dot(x - 1, y, 'mossGlow', 3);
      if (j % 2 === 0) cv.dot(x - 1 + j % 3, y - (4 + (j * 7) % 5) * k, 'mossGlow', 4);
    });
  }
  // uban: gumpalan di titik-titik itu, tiap gumpalan berujung runcing ke bawah
  function grey(D, at, big) {
    var mk = D.cv.mask(); at.forEach(function (p, j) { var x = p[0], y = p[1], w = 2.3 * (big || 1); mk.ell(x, y, w, w * 0.8).poly([[x - w * 0.8, y], [x + w * 0.8, y], [x - 0.8, y + w * (j % 2 ? 2.1 : 1.4)]]); });
    D.cv.commit(mk, 'mane', { hi: 'top', sh: 'br', cast: false });
  }
  function scar(D, a, b) { [a, b].forEach(function (l) { D.cv.commit(D.cv.mask().path(l, 1), 'scar', { hi: 'none', sh: 'none', cast: false }); }); }
  function all(fn, list) { return list.map(function (p) { return fn(p[0], p[1]); }); }

  function sideView(D) {
    var q = D.q, cv = D.cv, k = D.k, len = D.len, X = D.X, Y = D.Y, B = D.B, H = D.H, king = D.S.king;
    function ground(mk) { mk.cut().rect(-20, Y + 1, D.S.W + 40, D.S.H); return mk.add(); }
    function leg(x, hy, ft, far, hind) {
      var fx = X + (x + (ft.length ? ft[0] : ft)) * k, up = (ft[1] || 0) * k, top = B(x, hy), foot = [fx, Y - up], hh = Math.round(2 * k);
      var kn = mid([top[0], top[1]], foot, Math.max(4.6 * k, Math.hypot(foot[0] - top[0], foot[1] - top[1]) / 2 + 0.25), hind ? 1 : -1);
      kn[1] = Math.min(kn[1], Y - 2);
      cv.commit(ground(cv.mask().seg(top[0], top[1], kn[0], kn[1], (hind ? 5 : 4.2) * k).seg(kn[0], kn[1], foot[0], foot[1] - 1, 3 * k)), 'body', { hi: 'none', sh: 'r', dl: far ? -2 : -1 });
      cv.commit(ground(cv.mask().rect(fx - 1.5 * k, Y - up - hh + 1, Math.round(4 * k), hh)), 'hoof', { lv: far ? 2 : 3 });
    }
    leg(8, -7, q.feet[1], true, false); leg(-9, -7, q.feet[3], true, true);
    // ekor
    var t0 = B(-17.5, -14), ta = q.tail * Math.PI / 180, t1 = [t0[0] - 3 * k * Math.cos(ta * 0.6), t0[1] - 3 * k * Math.sin(ta * 0.6)], t2 = [t1[0] - 2.6 * k * Math.cos(ta), t1[1] - 2.6 * k * Math.sin(ta)];
    cv.commit(cv.mask().path([t0, t1, t2], 1.2 * k), 'body', { lv: 2 }); cv.dot(t2[0], t2[1], 'mane', 2);
    // surai di belakang badan: duri dari tengkuk ke punggung, tegak saat marah, rebah saat lelah
    for (var i = 0; i < 9; i++) spike(D, B(5 - i * 2.2, ridge(i)), (i < 4 ? 3.6 : 3 - (i - 4) * 0.25) * q.fur * (i % 2 ? 0.8 : 1) * (king ? 1.5 : D.S.old ? 1.35 : 1), (1.6 + 1.2 / Math.max(0.5, q.fur)) * k);
    // badan: pinggul, perut, bahu
    var e1 = B(-10, -11), e2 = B(-4, -8.6), e3 = B(1, -13), bl = q.belly || 0;
    var bd = cv.mask().ell(e1[0], e1[1], 8.5 * len * k, 6.6 * k).ell(e2[0], e2[1] + bl * 0.5 * k, 9.5 * len * k, (4.9 + bl * 0.7) * k).ell(e3[0], e3[1], 9 * len * k, 8.7 * k);
    form(cv, cv.commit(ground(bd), 'body', { hi: 'top', sh: 'br', deep: true }));
    leg(-7, -7, q.feet[2], false, true); leg(10 - 3, -7, q.feet[0], false, false);
    if (D.S.old) { grey(D, [[-15, -14.6], [-12.4, -15.8], [-9.8, -16.4], [-7.2, -17], [-4.6, -18.2], [-2, -19], [0.8, -19.4], [3.4, -19]].map(function (p) { return B(p[0], p[1]); })); scar(D, [B(-6, -12.5), B(-4.6, -10), B(-4.6, -6.5)], [B(-9, -11.5), B(-7.8, -8)]); }
    lumps(D, [[-16, -15.4], [-13.4, -17], [-10.6, -17.6], [-7.6, -18.6], [-4.6, -20], [-1.8, -21], [1, -21.4], [-11.4, -14], [-3.4, -16.6]].map(function (p) { return B(p[0], p[1]); }));
    // rahang bawah dan lidah lebih dulu, lalu kepala
    var jaw = q.jaw || 0;
    if (jaw && king) cv.commit(ground(cv.mask().poly(all(H, [[8, -8], [16.4, -6.4], [15.6, -4.6 + jaw], [9, -5]]))), 'maw', { lv: 2 });
    if (jaw) cv.commit(ground(cv.mask().poly(all(H, king ? [[8, -7], [9.4, -5.8], [15.6, -5.6 + jaw], [15, -3.6 + jaw], [9.4, -3.6]] : [[9, -7], [16, -6.4], [15.4, -4.4 + jaw], [11, -4.4 + jaw]]))), 'body', { lv: 2 });
    if (q.tongue) { var tg = H(king ? 12.4 : 15, -5.4 + jaw * (king ? 0.7 : 1)); cv.commit(ground(cv.mask().seg(tg[0], tg[1], tg[0] + 0.6, tg[1] + 1 + q.tongue, 1.8)), 'tongue', { hi: 'tl', sh: 'br', cast: false }); }
    var hc = H(6, -14.5);
    var hm = cv.mask().poly(all(H, [[5, -20], [9, -19], [12.5, -15.5], [15.5, -11.5], [17.5, -9.5], [17.5, -6], [14.5, -4.6], [10, -5.5], [6, -8], [3.5, -14]])).ell(hc[0] - k, hc[1], 4.6 * k, 6 * k);
    form(cv, cv.commit(ground(hm), 'body', { hi: 'tl', sh: 'br' }));
    // telinga, moncong, mulut
    var ea = (q.ear || 0) * Math.PI / 180, e0 = H(5.8, -18.5), ed = [-0.25 * Math.cos(ea) - Math.sin(ea), -Math.cos(ea) + 0.25 * Math.sin(ea)];
    cv.commit(cv.mask().poly([[e0[0] - 2 * k, e0[1] + 0.8], [e0[0] + 2.2 * k, e0[1] + 1], [e0[0] + ed[0] * 6 * k, e0[1] + ed[1] * 6 * k]]), 'body', { hi: 'tl', sh: 'r' });
    if (D.S.old) { var bd0 = all(H, [[8.4, -7.4], [12.4, -5.6]]); cv.commit(ground(cv.mask().poly([[bd0[0][0], bd0[0][1]], [bd0[1][0], bd0[1][1]], [(bd0[0][0] + bd0[1][0]) / 2 - 0.6, bd0[1][1] + 4]])), 'mane', { hi: 'none', sh: 'br', cast: false }); }
    var s0 = H(17, -10), s1 = H(17, -6.4);
    cv.commit(ground(cv.mask().seg(s0[0], s0[1] + 0.8, s1[0], s1[1] - 0.6, 3 * k)), 'snout', { hi: 'tl', sh: 'br' });
    var ns = H(17.8, -8.6); cv.dot(ns[0], ns[1], 'snout', 1, true);
    for (var mx = 11; mx <= 15; mx++) { var mp = H(mx, -6); cv.dot(mp[0], mp[1], 'body', 1, true); }
    // taring lebih besar dari sprite lama supaya terbaca di 1x
    if (king || D.S.old) cv.commit(ground(cv.mask().path(all(H, king ? GREAT2 : SNAP), 1.5)), 'tusk', { lv: 2, cast: false });
    cv.commit(ground(cv.mask().path(all(H, king ? GREAT : D.S.old ? LONG : TUSK), king ? 2.3 : D.S.old ? 1.9 : 1.5)), 'tusk', { hi: 'tl', sh: 'br', cast: false });
    // mata di bawah alis tebal
    eyeDots(D, H(9.4, -14.4), 1);
    if (q.eye !== 'half' && q.eye !== 'ko') [8, 9, 10, 11, 11.8].forEach(function (x, j) { var p = H(x, -16.4 + j * 0.35); cv.dot(p[0], p[1], D.dark, 1, true); });
    if (king) crown(D, all(H, [[5.4, -18.6], [11, -17.4], [11.8, -20.8], [10.4, -19.8], [9.8, -23.4], [8.4, -20.4], [7, -24], [6.4, -20.8], [4.8, -22]]), H(8.4, -19.2));
    return s0;
  }
  function ridge(i) { return i < 5 ? -21 + i * 0.5 : -19 + (i - 5) * 0.9; }
  function crown(D, pts, gem) { D.cv.commit(D.cv.mask().poly(pts), 'gold', { hi: 'tl', sh: 'br' }); D.cv.dot(gem[0], gem[1], 'glow', 4, true); }

  // depan (s = 1) atau belakang (s = -1): bagian yang jauh dari kamera digambar lebih dulu
  function endView(D) {
    var q = D.q, cv = D.cv, k = D.k, X = D.X, Y = D.Y, B = D.B, H = D.H, king = D.S.king, s = D.end, tx = D.tx, hx = X - 0.5 + tx, fl = q.flat || 1;
    function E(p, x) { return [X - 0.5 + (x || 0) * k * fl, p[1] + s * DEPTH * (p[0] - X)]; }
    function T(p, x) { return [hx + (x || 0) * k, p[1] + s * DEPTH * (p[0] - X)]; }
    function leg(x, n, side, hind) {
      var ft = (q.vfeet || q.feet)[n], u = ft.length ? ft[0] : ft, up = (ft[1] || 0) * k, wide = (hind ? 5.4 : 4.6) * fl, top = E(B(x, -7), side * wide), hh = Math.round(2 * k);
      var foot = [X - 0.5 + side * (wide + (hind ? 0.4 : 0.2)) * k, Y - up + s * (q.vfeet ? u * k * 0.92 + x * k * DEPTH * 0.3 : (x + u) * k * DEPTH)];
      cv.commit(cv.mask().seg(top[0], top[1], foot[0], foot[1] - 1, (hind ? 4.6 : 4) * k), 'body', { hi: 'none', sh: 'r', dl: up > 12 * k ? 0 : hind === (s > 0) ? -2 : -1 });
      cv.commit(cv.mask().rect(foot[0] - 1.8 * k, foot[1] - hh + 1, Math.round(4 * k), hh), 'hoof', { lv: 3 });
    }
    function legs(hind) { leg(hind ? -7 : 7, hind ? 2 : 0, -1, hind); leg(hind ? -7 : 7, hind ? 3 : 1, 1, hind); }
    var e1 = E(B(-10, -11)), e2 = E(B(-4, -9.6)), e3 = E(B(1, -13)), bl = (q.belly || 0) * k * 0.7;
    function hips() { form(cv, cv.commit(cv.mask().ell(e1[0], e1[1], 8.2 * k * fl, 6.9 * k).ell(e2[0], e2[1], 8.8 * k * fl + bl, 6 * k), 'body', { hi: 'top', sh: 'br', deep: true })); }
    function shoulders() { form(cv, cv.commit(cv.mask().ell(e3[0], e3[1], 9.4 * k * fl, 8.4 * k), 'body', { hi: 'top', sh: 'br', deep: true })); }
    function mane(from, to) { for (var i = from; i !== to; i += from < to ? 1 : -1) { var o = E(B(5 - i * 2.2, ridge(i)), 0), hg = (i < 4 ? 3.4 : 2.8) * q.fur * (king ? 1.4 : D.S.old ? 1.3 : 1); [-1, 1].forEach(function (d) { spike(D, [o[0] + d * (1 + i % 2) * k, o[1] + 1], hg * (i % 2 ? 0.8 : 1), -d * 1.2 * k); }); } }
    var mossy = [[-13, -16.4, -3], [-13.4, -16, 3.4], [-9.4, -17.6, 0], [-8, -17, -5.6], [-6.6, -18, 5.4], [-4, -20, -2.4], [-2, -20.4, 3], [0.6, -20.6, -5.4], [1.6, -20, 5.8]];
    if (s < 0) mossy.reverse();
    function moss() { lumps(D, mossy.map(function (p) { return E(B(p[0], p[1]), p[2] * (fl > 1 ? 1.45 : 1)); })); }
    var sn = T(H(17.4, -8));
    function ears() {
      var ea = (q.ear || 0) * Math.PI / 180;
      [-1, 1].forEach(function (d) { var o = T(H(5.8, -18), d * 4.6), up = Math.cos(ea * 0.8), out = 0.75 + Math.sin(ea) * 0.4; cv.commit(cv.mask().poly([[o[0] - d * 2 * k, o[1] - 0.4 * k], [o[0] + d * 1.2 * k, o[1] + 2.4 * k], [o[0] + d * out * 4.4 * k, o[1] - up * 4.6 * k]]), 'body', { hi: 'tl', sh: 'r' }); });
    }
    function tusks() {
      var list = king ? [[3.4, 0], [6.6, 1], [9.2, 2], [9.6, 3], [8.6, 4], [6.6, 5]] : [[3, 0], [5, 1], [6.4, 2], [6.2, 3]], src = king ? GREAT : TUSK;
      // satu sisi panjang, satu sisi patah; sisinya sama dengan tampak samping kanan
      if (D.S.old) [[LONG, -s, [3, 5.4, 7.2, 7.8, 7]], [SNAP, s, [3, 5.2, 6.2]]].forEach(function (t) { cv.commit(cv.mask().path(t[0].map(function (p, i) { return T(H(p[0], p[1]), t[1] * t[2][i]); }), t[0] === LONG ? 1.9 : 1.5), 'tusk', { hi: 'tl', sh: 'br', cast: false }); });
      else [-1, 1].forEach(function (d) { cv.commit(cv.mask().path(list.map(function (l) { var p = src[l[1]]; return T(H(p[0], p[1]), d * l[0]); }), king ? 2.3 : 1.5), 'tusk', { hi: 'tl', sh: 'br', cast: false }); });
    }
    function skull() {
      var a = T(H(6, -14.5)), m = T(H(14.6, -8.4)), mk = cv.mask().ell(a[0], a[1], 6.4 * k, 5.8 * k).ell(m[0], m[1], 4 * k, 3.4 * k).poly([[a[0] - 6 * k, a[1]], [a[0] + 6 * k, a[1]], [m[0] + 3.8 * k, m[1]], [m[0] - 3.8 * k, m[1]]]);
      form(cv, cv.commit(mk, 'body', { hi: 'top', sh: 'br' }));
    }
    function goldTop() { if (!king) return; var o = T(H(8, -19)), w = [[-3.6, 0.8], [3.6, 0.8], [4, -2.8], [2.3, -1.4], [0, -4.8], [-2.3, -1.4], [-4, -2.8]]; crown(D, w.map(function (p) { return [o[0] + p[0] * k, o[1] + p[1] * k]; }), [o[0], o[1] - 0.6 * k]); }
    function face() {
      var jaw = Math.max(0, Math.min(5 * k, (q.jaw || 0) * k, (Y + 3 - sn[1] - 3.8 * k) / 1.3));
      if (jaw) { cv.commit(cv.mask().ell(sn[0], sn[1] + 2.4 * k + jaw * 0.5, 3.6 * k, 1.4 * k + jaw * 0.8), 'body', { lv: 2 }); cv.commit(cv.mask().ell(sn[0], sn[1] + 1.8 * k + jaw * 0.4, 2.6 * k, 0.8 * k + jaw * 0.7), 'maw', { lv: 2, cast: false }); }
      if (q.tongue) cv.commit(cv.mask().ell(sn[0], sn[1] + 2.6 * k + jaw * 0.8, 1.5 * k, 1 + q.tongue * 0.6), 'tongue', { hi: 'tl', sh: 'br', cast: false });
      var w = Math.round(3.6 * k);
      cv.commit(cv.mask().rrect(sn[0] - w, sn[1] - 2.2 * k, 2 * w + 1, Math.round(4.4 * k), 2), 'snout', { hi: 'tl', sh: 'br' });
      [-1, 1].forEach(function (d) { cv.dot(sn[0] + d * 1.6 * k, sn[1], 'snout', 1, true); });
      tusks();
      [-1, 1].forEach(function (d) { var e = T(H(10, -14), d * 3.8); eyeDots(D, e, -d); if (q.eye !== 'half' && q.eye !== 'ko') [-1.6, 0, 1.6].forEach(function (x) { cv.dot(e[0] + d * x, e[1] - 2 * k - x * 0.5, D.dark, 1, true); }); });
    }
    if (s > 0) { var back = q.pitch < -20; if (back) moss(); legs(true); hips(); mane(8, 3); shoulders(); mane(3, -1); if (D.S.old) grey(D, [[-6.4, -17], [-3.8, -19.4], [0, -20], [3.8, -19.4], [6.4, -17]].map(function (p) { return E(B(1, p[1]), p[0]); }), 1.15); legs(false); if (back) lumps(D, [[-8.6, -3], [8.6, -3], [-8, -5.6], [8, -5.6]].map(function (p) { return [e3[0] + p[0] * k, e3[1] + p[1] * k]; })); else moss(); ears(); skull(); if (D.S.old) { grey(D, [T(H(7.4, -17.6), -1.6), T(H(7.4, -17.6), 1.6)], 0.9); var ch = T(H(12, -5)); cv.commit(cv.mask().poly([[ch[0] - 3, ch[1] - 1], [ch[0] + 3, ch[1] - 1], [ch[0], Math.min(Y + 2, ch[1] + 4.4)]]), 'mane', { hi: 'none', sh: 'br' }); } face(); goldTop(); }
    else {
      // dari belakang: kepala paling jauh, terlihat di atas bahu hanya saat terangkat
      var jaw = (q.jaw || 0) * k; if (jaw && q.nod < 0) cv.commit(cv.mask().ell(sn[0], sn[1], 3.4 * k, 3 * k), 'snout', { hi: 'tl', sh: 'br' });
      tusks(); ears(); skull(); goldTop(); legs(false); shoulders(); mane(0, 4); hips(); mane(4, 9); if (D.S.old) { grey(D, [[2, -20, -3], [2, -20, 3], [-2, -19, 0], [-5, -17.6, -2], [-5, -17.6, 2], [-9, -16.4, 0], [-12.4, -15, 0]].map(function (p) { return E(B(p[0], p[1]), p[2]); }), 1.1); scar(D, [E(B(-8, -12), 4.4), E(B(-9, -7), 6)], [E(B(-9, -10.5), 2.4), E(B(-10, -7), 3.2)]); } moss(); legs(true);
      var t0 = E(B(-17.5, -14)), ta = q.tail * Math.PI / 180, t1 = [t0[0] + 1.6 * k, t0[1] + 2.4 * k * Math.cos(ta)], t2 = [t0[0] + 2.4 * k * Math.sin(ta + 0.5), t0[1] + 5 * k * Math.cos(ta)];
      cv.commit(cv.mask().path([t0, t1, t2], 1.4 * k), 'mane', { lv: 2 });
    }
    return sn;
  }
  function kingMoss(pose, dir, f) {
    var a = pig(RAJA, KING, pose, dir, f), b = pig(RAJA, KING, pose, dir, f, true), d = new Uint8ClampedArray(b.data.length);
    for (var i = 0; i < d.length; i += 4) if (b.data[i + 3] === 255 && (a.data[i + 3] !== 255 || a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2])) for (var e = 0; e < 4; e++) d[i + e] = b.data[i + e];
    return { w: b.w, h: b.h, data: d, anchor: b.anchor };
  }

  /* serpihan lumut Raja: rontok dari punggung sekali saat menabrak, 0,4 detik. Bingkai dan jangkarnya sama dengan Raja, jadi digambar di titik Raja, di atasnya.
     Tiap serpih [x, y, sisi] dalam rancangan punggung: terlontar sedikit, jatuh, rebah di lantai, lalu habis. */
  var FLAKES = { w: 128, h: 104, x: 64, y: 84, ms: [50, 60, 60, 70, 80, 80] };
  function flakes(dir, f) {
    if (!(Number.isInteger(f) && f >= 0 && f < FLAKES.ms.length)) throw new Error('no moss flake frame: ' + f);
    var cv = new SE.Canvas(FLAKES.w, FLAKES.h), k = RAJA.k, end = dir === 'down' ? 1 : dir === 'up' ? -1 : 0, t = 0.02, i;
    for (i = 0; i < f; i++) t += FLAKES.ms[i] / 1000;
    cv.def('moss', '#4f8a3a').def('mossGlow', '#8ff0cc'); cv.flip = dir === 'left';
    [[-16, -16, -4], [-12.6, -17.6, 5], [-9.6, -18, -1.5], [-7, -19.4, 6.4], [-4, -20.6, -6.4], [-1.4, -21.4, 2.4], [1.6, -21.6, -4.4], [-11, -14.4, -7.4], [-2.4, -17.4, 8]].forEach(function (p, j) {
      var w = (end ? p[2] : p[0] + 6) * k, x = FLAKES.x + w + w * (end ? 3.4 : 2) * t + (j % 2 ? 26 : -26) * t, late = j % 3 * 0.018, u = Math.max(0, t - late);
      var top = FLAKES.y + p[1] * k + end * DEPTH * p[0] * k, floor = FLAKES.y + (end ? end * DEPTH * p[0] * k + 2 : j % 3 * 2 - 1), y = top - 60 * u + 560 * u * u, down = y >= floor;
      if (!end) x -= 6 * k;
      if (down && f === 5 && j % 2) return;
      var big = (j % 3 ? 2 : 2.7) * (f === 5 ? 0.7 : 1), flat = down ? 0.5 : (j + f) % 2 ? 0.7 : 1.1; y = Math.min(y, floor);
      cv.commit(cv.mask().ell(x, y, big * (down ? 1.2 : 1.5 - flat * 0.4), Math.max(1, big * flat)), j % 3 === 1 ? 'mossGlow' : 'moss', { hi: 'tl', sh: 'br', line: !down });
      if (f < 5) { cv.dot(x, y - 0.4, 'mossGlow', f < 3 ? 4 : 3, true); if (f < 3 || j % 2) cv.dot(x - 1, y - 0.4, 'mossGlow', f < 3 ? 4 : 2, true); }
      // percik cahaya yang tertinggal di punggung
      if (f < 3 && j % 2 === 0) cv.dot(x + (j % 4 - 1) * 3, y - 5 - f * 3, 'mossGlow', 4 - f, true);
    });
    return { w: FLAKES.w, h: FLAKES.h, data: cv.render(), anchor: { x: FLAKES.x, y: FLAKES.y }, oob: cv.oob, edge: !!cv.edgeTouch };
  }

  /* ---------- Lendir Lumut: badan lunak dari satu garis luar ----------
     w setengah lebar, h tinggi, peak 0 kubah .. 1 runcing, foot lebar tapak (1 = selebar badan, > 1 melebar seperti genangan), lean puncak ke depan,
     wob goyang samping, eyes open|blink|shut|wide|half|ko, brow marah, mouth v|o|O|flat, drops = percik [x, y dari lantai, jari-jari], sag = lumut merosot */
  var LW = 80, LH = 60, LX = 40, LY = 49;
  var SLIME = {
    idle: { ms: [180, 160, 180, 180, 160, 180], loop: true, rigs: [
      { w: 10.6, h: 14 }, { w: 11.2, h: 13, wob: 0.4 }, { w: 11.8, h: 12, wob: 0.6 }, { w: 11.2, h: 13.2, wob: -0.4 }, { w: 10.2, h: 14.8, wob: -0.6, eyes: 'blink' }, { w: 10, h: 15, wob: -0.2 }] },
    // merayap: mengumpul, menjulur ke depan, lalu menarik ekornya
    walk: { ms: [90, 90, 100, 100, 100, 120], loop: true, rigs: [
      { w: 12, h: 11.4, lean: -1.5 }, { w: 10.4, h: 14.6, lean: 1 }, { w: 9.6, h: 16.4, lean: 4, foot: 0.8 }, { w: 11, h: 14, lean: 5.5, foot: 1 }, { w: 13, h: 10.8, lean: 3, foot: 1.12 }, { w: 13, h: 10, lean: 0, foot: 1.12 }] },
    // lompat: gepeng menatap sasaran, bergetar, lalu melenting tinggi; game mengangkat badannya selama active; frame ke-9 = mendarat
    leap: { ms: [60, 70, 80, 70, 60, 90, 110, 110, 100, 60, 70, 80, 90], parts: { windup: 5, active: 4, recover: 4 }, rigs: [
      { w: 12.6, h: 11, lean: -1, brow: 1 }, { w: 15, h: 7.8, foot: 1.12, lean: -1.5, brow: 1 }, { w: 16.4, h: 6.8, foot: 1.15, brow: 1, wob: 0.8 }, { w: 16, h: 7.2, foot: 1.15, brow: 1, wob: -0.8 }, { w: 8, h: 19.5, peak: 0.6, foot: 1.1, lean: 3, brow: 1, mouth: 'o' },
      { w: 8.4, h: 18, peak: 0.4, foot: 0.7, lean: 2, brow: 1, mouth: 'o' }, { w: 10.6, h: 13.6, foot: 0.55, brow: 1, mouth: 'o' }, { w: 12, h: 11.8, foot: 0.7, brow: 1, mouth: 'O' }, { w: 12.8, h: 11.4, foot: 1.05, brow: 1, mouth: 'O' },
      { w: 19, h: 6, foot: 1.2, eyes: 'shut', mouth: 'flat', drops: [[-21, 4, 1.6], [21, 4, 1.6], [-16, 9, 1.2], [16, 9, 1.2]] }, { w: 16.6, h: 7.6, foot: 1.12, eyes: 'shut', drops: [[-24, 2, 1.2], [24, 2, 1.2], [-20, 7, 1], [20, 7, 1]] }, { w: 9.4, h: 16, peak: 0.1, wob: 0.6 }, { w: 11.8, h: 12.4, wob: -0.5 }] },
    // cipratan: mengembung seperti balon dengan pipi penuh, mengempis, lalu pecah melingkar; frame ke-10 = kena
    splash: { ms: [90, 90, 100, 100, 110, 110, 120, 60, 60, 60, 70, 70, 80, 80], parts: { windup: 7, active: 3, recover: 4 }, rigs: [
      { w: 10, h: 13, mouth: 'O' }, { w: 11.4, h: 15.4, mouth: 'O' }, { w: 12.6, h: 17, eyes: 'shut', puff: 1 }, { w: 13.4, h: 18.6, eyes: 'shut', puff: 1, wob: 0.6 }, { w: 14.4, h: 20.4, eyes: 'shut', puff: 2, wob: -0.8 }, { w: 15, h: 21.6, eyes: 'shut', puff: 2, wob: 1 }, { w: 16, h: 23.2, eyes: 'shut', puff: 3, wob: -1.2 },
      { w: 12, h: 17, eyes: 'wide', puff: 1 }, { w: 14, h: 8, foot: 1.1, eyes: 'wide', mouth: 'flat' }, { w: 8.6, h: 17, peak: 0.7, foot: 1.5, eyes: 'wide', mouth: 'O' },
      { w: 17, h: 6.6, foot: 1.25, eyes: 'shut', mouth: 'O', drops: [[-26, 4, 2.2], [-22, 11, 1.8], [-14, 17, 2], [-5, 21, 1.6], [5, 21, 1.6], [14, 17, 2], [22, 11, 1.8], [26, 4, 2.2]] },
      { w: 15.6, h: 7.4, foot: 1.2, eyes: 'shut', mouth: 'O', drops: [[-28, 2, 1.7], [-25, 7, 1.4], [-17, 12, 1.5], [-6, 16, 1.2], [6, 16, 1.2], [17, 12, 1.5], [25, 7, 1.4], [28, 2, 1.7]] },
      { w: 13.4, h: 9.4, foot: 1.1, eyes: 'half', drops: [[-28, 1, 1.2], [-19, 3, 1.1], [19, 3, 1.1], [28, 1, 1.2]] }, { w: 12.4, h: 10.8, foot: 1.05, eyes: 'half', mouth: 'flat' }] },
    // lelah: meleleh, mata berat, terengah; dua frame terakhir bangkit
    tired: { ms: [160, 140, 160, 140, 160, 140, 90, 110], rigs: [
      { w: 14.4, h: 9, foot: 1.16, eyes: 'half', mouth: 'O', sag: 1 }, { w: 15.2, h: 7.8, foot: 1.2, eyes: 'half', mouth: 'o', sag: 1 }, { w: 14.2, h: 9.4, foot: 1.16, eyes: 'blink', mouth: 'O', sag: 1, wob: 0.6 }, { w: 15.4, h: 7.6, foot: 1.22, eyes: 'blink', mouth: 'o', sag: 1 }, { w: 14.4, h: 9.2, foot: 1.16, eyes: 'half', mouth: 'O', sag: 1, wob: -0.6 }, { w: 15.2, h: 7.7, foot: 1.2, eyes: 'half', mouth: 'o', sag: 1 },
      { w: 13.4, h: 9.4, foot: 1.1, eyes: 'open' }, { w: 9.8, h: 15.4, wob: 0.5 }] },
    hurt: { ms: [50, 50, 50, 50], parts: { play: 4 }, rigs: [
      { w: 8.6, h: 16.6, lean: -6, eyes: 'shut', mouth: 'O' }, { w: 13.4, h: 10, lean: -3, eyes: 'shut', mouth: 'O', wob: 1, drops: [[-15, 13, 1.2]] }, { w: 10, h: 14.6, lean: 2, eyes: 'shut', wob: -0.8 }, { w: 11.4, h: 12.8 }] },
    die: { ms: [60, 70, 70, 80, 90, 100, 130], parts: { play: 7 }, hold: true, rigs: [
      { w: 8.6, h: 17, lean: -6, eyes: 'shut', mouth: 'O' }, { w: 14, h: 15, eyes: 'ko', mouth: 'O', wob: 1.2 }, { w: 16, h: 9, foot: 1.1, eyes: 'ko', mouth: 'O', drops: [[-20, 9, 1.8], [20, 9, 1.8], [-11, 16, 1.5], [12, 15, 1.5]] }, { w: 17.4, h: 5.6, foot: 1.2, eyes: 'ko', mouth: 'flat', drops: [[-24, 4, 1.5], [24, 4, 1.5], [-16, 9, 1.2], [17, 8, 1.2]] },
      { w: 18.4, h: 4.2, foot: 1.2, eyes: 'none', drops: [[-26, 1, 1.2], [26, 1, 1.2]] }, { w: 18.8, h: 3.4, foot: 1.18, eyes: 'none' }, { w: 18, h: 3, foot: 1.15, eyes: 'none' }] }
  };
  function slime(pose, dir, f) {
    var P = SLIME[pose]; if (!P) throw new Error('no real-time frames: slime ' + pose);
    var q = P.rigs[f % P.ms.length], cv = new SE.Canvas(LW, LH), side = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, back = dir === 'up', w = q.w, h = q.h, foot = q.foot || 0.86, lean = (q.lean || 0) * side, i, y, x;
    cv.def('body', '#4fb39a', { tint: '#3b2448' }).def('belly', '#9ee0c8').def('accent', '#93b33c').def('eye', '#2a2234').def('shine', '#fbf7ee').def('mouth', '#523040').def('cheek', '#cfaebe');
    cv.groundShadow(LX, LY + 1.3, w * 0.95, 1.6, 84);
    var c = h * 0.4, pts = [], other = [];
    for (i = 0; i <= 24; i++) {
      var t = i / 24, u = t * h, r = u >= c ? w * Math.pow(Math.max(0, 1 - Math.pow((u - c) / (h - c), 2)), 0.5 + (q.peak || 0) * 0.8) : w * (foot + (1 - foot) * Math.sqrt(1 - Math.pow(1 - u / c, 2))), o = LX + lean * Math.pow(t, 1.3) + (q.wob || 0) * Math.sin(t * Math.PI * 2);
      pts.push([o - r, LY + 1 - u]); other.unshift([o + r, LY + 1 - u]);
    }
    var pid = cv.commit(cv.mask().poly(pts.concat(other)), 'body', { hi: 'top', sh: 'br', deep: true });
    var top = {}, x0 = LW, x1 = 0; each(cv, pid, function (x, y) { if (top[x] === undefined) top[x] = y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); });
    each(cv, pid, function (x, y, i) { if (cv.l[i] === 3 && (LY - y < h * 0.3 || x > LX + w * 0.45 && LY - y < h * 0.75)) cv.l[i] = 2; });
    // kilap basah kiri atas dan pantulan tipis di bawah
    var gx = LX - w * 0.5 + lean * 0.6, gy = LY - h * 0.72;
    each(cv, pid, function (x, y, i) { if (Math.pow((x - gx) / Math.max(1.3, w * 0.18), 2) + Math.pow((y - gy) / Math.max(1, h * 0.11), 2) < 1) cv.l[i] = 4; });
    cv.dot(gx - 0.5, gy - 0.5, 'shine', 4, true);
    if (h > 6) for (x = Math.round(LX - w * 0.55); x <= Math.round(LX - w * 0.1); x++) cv.shade(x, LY - 1, 1, 'body');
    // lumut di puncak: tikar tidak rata, dua gumpal; merosot saat lelah
    var mm = cv.mask(), m0 = Math.round(LX + lean * 0.9 - w * (back ? 0.8 : 0.74)), m1 = Math.round(LX + lean * 0.9 + w * (back ? 0.8 : 0.55));
    for (x = m0; x <= m1; x++) if (top[x] !== undefined) mm.rect(x, top[x], 1, Math.min(Math.max(1, Math.round(h * 0.45)), 2 + ((x - m0) % 5 === 1 || (x - m0) % 7 === 4 ? 1 : 0) + (back ? 2 : 0) + (q.sag ? (x - m0) % 4 === 0 ? 1 : 0 : 0) - (x === m0 || x === m1 ? 1 : 0)));
    [-0.45, 0.15].forEach(function (u) { var lx = Math.round(LX + lean + u * w); if (top[lx] !== undefined && h > 4) mm.ell(lx + (q.wob || 0), top[lx] + 0.2, 2.2, 1.4); });
    each(cv, cv.commit(mm, 'accent', { hi: 'top', sh: 'b', cast: false }), function (x, y, i) { if (cv.l[i] === 3 && (x * 3 + y * 5) % 7 === 0) cv.l[i] = 4; });
    if (!back && q.eyes !== 'none') {
      // wajah: mengikuti condong badan; samping menghadap ke depan
      var fx = Math.round(LX + lean * 0.6), ey = Math.round(LY + 1 - Math.max(4.4, h * (q.puff ? 0.56 : 0.6))), ex = side > 0 ? [fx - 2, fx + 5] : side < 0 ? [fx - 8, fx - 1] : [fx - 5, fx + 2], e = q.eyes || 'open', n = h < 8.5 ? 2 : 3, my = ey + n, mx = Math.round((ex[0] + ex[1]) / 2) + 1;
      ex.forEach(function (x, j) {
        var out = j ? 1 : -1;
        if (e === 'open' || e === 'wide') { var tall = e === 'wide' ? n + 1 : n; for (var b = 0; b < tall; b++) for (var a = 0; a < 3; a++) cv.dot(x + a, ey + b - (tall - n), 'eye', b === tall - 1 ? 2 : 1); cv.dot(x, ey - (tall - n), 'shine', 4); cv.dot(x + 1, ey - (tall - n), 'shine', 4); if (e === 'wide') cv.dot(x, ey, 'shine', 4); }
        else if (e === 'half') { cv.hdots(x, x + 2, ey + n - 2, 'eye', 1); cv.dot(x + 1, ey + n - 1, 'eye', 1); }
        else if (e === 'blink') cv.hdots(x, x + 2, ey + n - 1, 'eye', 1);
        else if (e === 'shut') { cv.dot(x + (j ? 2 : 0), ey, 'eye', 1); cv.dot(x + 1, ey + 1, 'eye', 1); if (n > 2) cv.dot(x + (j ? 2 : 0), ey + 2, 'eye', 1); }
        else [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(function (p) { cv.dot(x + p[0], ey + p[1] - (n < 3 ? 1 : 0), 'eye', 1); });
        if (q.brow) { cv.dot(x + 1 + out, ey - 2, 'eye', 1); cv.dot(x + 1, ey - 1, 'eye', 1); cv.dot(x + 1 - out, ey - 1, 'eye', 1); }
        var cw = Math.min(3, 1 + (q.puff || 1)); for (var p = 0; p < cw; p++) { cv.dot(j ? x + 3 + p - (q.puff ? 0 : 1) : x - 1 - p + (q.puff ? 0 : 1), my, 'cheek', 3, true); if (q.puff > 1) cv.dot(j ? x + 3 + p : x - 1 - p, my + 1, 'cheek', 3, true); }
      });
      var mo = q.mouth || (q.puff ? 'flat' : 'v');
      if (mo === 'v') { cv.dot(mx - 1, my, 'mouth', 1); cv.dot(mx, my + 1, 'mouth', 1); cv.dot(mx + 1, my, 'mouth', 1); }
      else if (mo === 'flat') cv.hdots(mx - 1, mx + 1, my, 'mouth', 1);
      else { cv.hdots(mx - (mo === 'O' ? 1 : 0), mx + 1, my, 'mouth', 1); if (LY - my > 1) cv.hdots(mx - (mo === 'O' ? 1 : 0), mx + 1, my + 1, 'mouth', mo === 'O' ? 2 : 1); }
    }
    (q.drops || []).forEach(function (d) { var id = cv.commit(cv.mask().ell(LX + d[0], LY - d[1] + 0.5, d[2], d[2]), 'body', { hi: 'tl', sh: 'br' }); if (id && d[2] > 1.4) cv.dot(LX + d[0] - 0.6, LY - d[1], 'shine', 4, true); });
    var data = cv.render();
    return { w: LW, h: LH, data: data, anchor: { x: LX, y: LY + 1 }, oob: cv.oob, edge: !!cv.edgeTouch };
  }
  /* Jamur Racun: bentuk dan warna jamur battle (foes.js, mushroom), digambar ulang di rangka yang bisa condong. Tidak berkaki: alasnya selalu menempel di lantai.
   * h tinggi tangkai, s setengah lebar tangkai, foot lebar alas, c setengah lebar tudung, k tinggi tudung, lean tudung ke arah hadap (px), tip pucuk tudung,
   * wob goyang ke samping, eyes = open|blink|shut|half|ko|wide|none, mouth, puff = awan Kepul tahap 1-4, pop = letupan kecil di pucuk, sweat. */
  var FUNGUS = {
    idle: { ms: [200, 180, 200, 200, 180, 200], loop: true, rigs: [
      { h: 11, c: 14, k: 12 }, { h: 10.4, c: 14.4, k: 11.6, tip: -0.6 }, { h: 9.6, c: 15, k: 11, tip: -1 }, { h: 10.4, c: 14.6, k: 11.6, tip: 0 }, { h: 11.6, c: 13.8, k: 12.4, tip: 1, eyes: 'blink' }, { h: 11.8, c: 13.6, k: 12.6, tip: 0.6 }] },
    // merayap: alas melebar ke depan, badan menyusul; tudung tertinggal lalu mengayun
    walk: { ms: [110, 110, 120, 120, 110, 130], loop: true, rigs: [
      { h: 10, c: 14.6, k: 11.4, lean: -1.4, tip: -1, wob: 1 }, { h: 11, c: 14, k: 12, lean: 0.4, tip: -2, foot: 1.3 }, { h: 12, c: 13.6, k: 12.4, lean: 2.4, tip: -1, wob: -1 }, { h: 11, c: 14, k: 12, lean: 3, tip: 1.6, wob: -1, foot: 1.2 }, { h: 9.6, c: 15, k: 11, lean: 1.6, tip: 2.4, foot: 1.5 }, { h: 9.4, c: 15, k: 11, lean: -0.4, tip: 1, wob: 1, foot: 1.5 }] },
    // kepul: menunduk, lalu tudung mengembung dan bergetar sampai penuh; frame ke-8 = tudung menghentak, awan spora melingkar
    puff: { ms: [90, 100, 100, 100, 110, 100, 100, 100, 60, 70, 80, 90], parts: { windup: 8, recover: 4 }, rigs: [
      { h: 9.4, c: 14, k: 11, brow: 1 }, { h: 7.4, c: 14.6, k: 9.4, brow: 1 }, { h: 7.4, c: 15, k: 10.6, eyes: 'shut' }, { h: 8, c: 15.8, k: 12.4, eyes: 'shut', wob: 0.8 }, { h: 8, c: 16.6, k: 14, eyes: 'shut', wob: -0.8 }, { h: 8.4, c: 17.4, k: 15.4, eyes: 'shut', wob: 1 }, { h: 8.4, c: 18.2, k: 16.6, eyes: 'shut', wob: -1 }, { h: 9, c: 19, k: 17.8, eyes: 'shut', wob: 1.2 },
      { h: 5.4, c: 18, k: 7.4, eyes: 'wide', puff: 1 }, { h: 6.4, c: 17, k: 8, eyes: 'wide', puff: 2 }, { h: 11.6, c: 13.4, k: 11, tip: 0.6, eyes: 'half', puff: 3 }, { h: 9.6, c: 14.4, k: 10.4, eyes: 'half', puff: 4 }] },
    // lempar: condong ke belakang membidik, tudung melecut ke depan; frame ke-5 (setengah tanda) = spora lepas, lalu ditatap sampai mendarat
    toss: { ms: [100, 120, 120, 110, 60, 100, 140, 150, 90, 100, 110], off: 4, parts: { windup: 8, recover: 3 }, rigs: [
      { h: 10, c: 14.4, k: 11.4, lean: -1.4, tip: -1, brow: 1 }, { h: 8.8, c: 14.6, k: 11, lean: -3, tip: -3, brow: 1 }, { h: 8, c: 15, k: 11.6, lean: -4, tip: -4.4, brow: 1, wob: 0.6 }, { h: 7.6, c: 15.4, k: 12, lean: -4.4, tip: -5, eyes: 'shut', wob: -0.6 },
      { h: 12.4, c: 13, k: 13, lean: 3, tip: 4.4, eyes: 'wide', mouth: 'O', pop: 1 }, { h: 10.4, c: 14.2, k: 10.6, lean: 4, tip: 4, eyes: 'wide', mouth: 'O', pop: 2 }, { h: 10.4, c: 14.4, k: 11.4, lean: 2, tip: 1.4 }, { h: 11, c: 14, k: 12, lean: 1, tip: 0.6 },
      { h: 10, c: 14.6, k: 11.2, lean: 0.4, eyes: 'blink' }, { h: 9.4, c: 15, k: 10.6, eyes: 'half' }, { h: 8.8, c: 15.2, k: 10, eyes: 'half' }] },
    // lelah: tudung layu menutupi dahi, terengah; dua frame terakhir bangkit
    tired: { ms: [170, 150, 170, 150, 170, 150, 90, 110], rigs: [
      { h: 8, c: 15.4, k: 9.2, sag: 2, eyes: 'half', mouth: 'O', sweat: 1 }, { h: 7, c: 16, k: 8.4, sag: 2.6, eyes: 'half', mouth: 'o', sweat: 2 }, { h: 8, c: 15.4, k: 9.2, sag: 2, eyes: 'blink', mouth: 'O', wob: 0.6 }, { h: 7, c: 16, k: 8.4, sag: 2.6, eyes: 'blink', mouth: 'o', sweat: 1 }, { h: 8, c: 15.4, k: 9.2, sag: 2, eyes: 'half', mouth: 'O', wob: -0.6, sweat: 2 }, { h: 7, c: 16, k: 8.4, sag: 2.6, eyes: 'half', mouth: 'o' },
      { h: 8.6, c: 14.8, k: 10.4, sag: 0.6 }, { h: 12, c: 13.4, k: 12.8, tip: 0.6 }] },
    hurt: { ms: [50, 50, 50, 50], parts: { play: 4 }, rigs: [
      { h: 9.4, c: 14.6, k: 10.4, lean: -5, tip: -4, eyes: 'shut', mouth: 'O' }, { h: 8.4, c: 15, k: 10, lean: -3.4, tip: -1, eyes: 'shut', mouth: 'O', pop: 2 }, { h: 11.4, c: 13.6, k: 12, lean: 1.4, tip: 2, eyes: 'shut' }, { h: 10.6, c: 14.2, k: 11.6, tip: 0.6 }] },
    // mati: terhuyung, layu, lalu ambruk jadi tudung pipih di lantai
    die: { ms: [60, 80, 80, 90, 100, 110, 130], parts: { play: 7 }, hold: true, rigs: [
      { h: 9.4, c: 14.6, k: 10.4, lean: -5, tip: -4, eyes: 'shut', mouth: 'O' }, { h: 10, c: 14.2, k: 11, lean: -2, tip: 2, eyes: 'ko', mouth: 'O', pop: 2 }, { h: 7.4, c: 15.4, k: 9.4, lean: 1, tip: 3, sag: 1.6, eyes: 'ko', mouth: 'O' }, { h: 5.4, c: 16.4, k: 7.6, sag: 2, eyes: 'ko', wob: 1 },
      { h: 2.4, c: 17.4, k: 6, sag: 1.4, eyes: 'none' }, { h: 1, c: 18, k: 4.8, sag: 1, eyes: 'none' }, { h: 1, c: 18.2, k: 4.2, sag: 1, eyes: 'none' }] }
  };
  // tempat spora lepas = pucuk tudung di frame toss.off; `spore` = lembar spora terbang, `pool` = genangan
  var JW = 96, JH = 96, JX = 48, JY = 57, FUN = { body: '#9a4fb8', belly: '#efe0c4', accent: '#d8f07a', eye: '#2a2234' };
  // tanda Kepul di game: 36 px dari tepi kotak kaki Jamur (24x21, tengahnya 9,5 px di atas jangkar), jadi x -48..48 dan y -56..37 dari jangkar
  var PUFF = { r: 36, w: 24, h: 21, y: -9.5 };
  function puffDist(x, y) { return Math.hypot(Math.max(0, Math.abs(x) - PUFF.w / 2), Math.max(0, Math.abs(y - PUFF.y) - PUFF.h / 2)); }
  // titik di garis berjarak R dari kotak itu; u 0..1 = sekali keliling, mulai dari sudut kiri atas
  function puffEdge(u, R) {
    var arc = R * Math.PI / 2, t = (u % 1 + 1) % 1 * (2 * (PUFF.w + PUFF.h) + 4 * arc), W = PUFF.w / 2, H = PUFF.h / 2, side = 0, x, y, a;
    for (;; side++) {
      var L = side % 2 ? PUFF.h : PUFF.w; if (t < L) { x = t - L / 2; y = -(side % 2 ? W : H) - R; break; }
      t -= L; if (t < arc || side === 3) { a = t / R; x = L / 2 + Math.sin(a) * R; y = -(side % 2 ? W : H) - Math.cos(a) * R; break; }
      t -= arc;
    }
    for (; side > 0; side--) { a = x; x = -y; y = a; }
    return [x, y + PUFF.y];
  }
  function fungus(pose, dir, f) {
    var P = FUNGUS[pose]; if (!P) throw new Error('no real-time frames: fungus ' + pose);
    var q = P.rigs[f % P.ms.length], cv = new SE.Canvas(JW, JH), side = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, back = dir === 'up', depth = side ? 0 : back ? -0.45 : 0.45;
    cv.def('body', FUN.body, { tint: '#3b2448' }).def('belly', FUN.belly).def('accent', FUN.accent).def('eye', FUN.eye).def('shine', '#fbf7ee').def('mouth', '#523040').def('cheek', '#e8a8a8').def('gill', '#bba999').def('spore', '#c9d874').def('sweat', '#a8dcec');
    var s = 5.6, lean = (q.lean || 0) * side, tip = (q.tip || 0) * side + (q.wob || 0), cx = JX + lean + (q.wob || 0) * 0.6, rim = JY + 1 - q.h + (q.lean || 0) * depth, k = Math.max(3, q.k + (side ? 0 : (q.tip || 0) * -depth * 0.8)), sag = q.sag || 0, i, x, y;
    cv.groundShadow(JX, JY + 1.3, q.c * 0.75, 1.7, 84);
    cloud(false);
    // tangkai: alas melebar, menempel di lantai
    var w = s * Math.min(1.25, Math.sqrt(11 / Math.max(5, q.h))), ft = w * (q.foot || 1.15), dx = (ft - w * 1.15) * 0.6 * side;
    var st = cv.mask().poly([[cx - w, rim - 2], [cx + w, rim - 2], [JX + w * 1.02 + dx, JY - 1.5], [JX + ft + dx, JY + 0.2], [JX + ft + dx - 1, JY + 1], [JX - ft + dx + 1, JY + 1], [JX - ft + dx, JY + 0.2], [JX - w * 1.02 + dx, JY - 1.5]]);
    form(cv, cv.commit(st, 'belly', { hi: 'tl', sh: 'br' }));
    // insang lalu tudung; pucuk condong (tip), bibir layu di kedua ujung (sag)
    cv.commit(cv.mask().ell(cx, rim, q.c * 0.78, 2), 'gill', { lv: 2 });
    var pts = [], n = 28;
    for (i = 0; i <= n; i++) { var a = Math.PI * i / n, u = Math.cos(a), v = Math.pow(Math.sin(a), 0.86); pts.push([cx - u * q.c + tip * v, rim + 1.4 - v * k + sag * Math.pow(Math.abs(u), 4)]); }
    for (i = 6; i >= -6; i--) pts.push([cx + i / 6 * q.c * 0.96, rim + 1.6 + sag * Math.pow(i / 6, 4) + (1 - Math.pow(i / 6, 2)) * (back ? 1.6 : 0.8)]);
    var cap = cv.mask().poly(pts); cap.cut().rect(0, JY + 1, JW, JH); cap.add();
    var cp = cv.commit(cap, 'body', { hi: 'top', sh: 'br', deep: true }); form(cv, cp);
    each(cv, cp, function (x, y, i) { if (Math.pow((x + 0.5 - cx + q.c * 0.42 - tip * 0.6) / (q.c * 0.2), 2) + Math.pow((y + 0.5 - rim + k * 0.68) / Math.max(1, k * 0.13), 2) < 1) cv.l[i] = 4; });
    // bintik tetap di tudung: letaknya bergeser menurut arah hadap
    (back ? [[-0.56, 0.4, 1.8], [0.02, 0.62, 2], [0.56, 0.5, 1.6], [0.3, 0.2, 1.3], [-0.2, 0.16, 1.2]] : side ? [[-0.5 * side, 0.52, 1.8], [0.14 * side, 0.76, 1.7], [0.6 * side, 0.4, 1.6], [-0.1 * side, 0.26, 1.2], [-0.84 * side, 0.14, 1.1]] : [[-0.5, 0.55, 1.9], [0.12, 0.76, 1.7], [0.58, 0.45, 1.6], [-0.08, 0.28, 1.2], [0.84, 0.14, 1.1]]).forEach(function (S) {
      cv.commit(cv.mask().ell(cx + S[0] * q.c + tip * S[1], rim + 1 - S[1] * k + sag * Math.pow(Math.abs(S[0]), 4), S[2] * q.c / 14, Math.max(0.7, S[2] * 0.85 * k / 12)), 'accent', { hi: 'tl', sh: 'none', over: true, cast: false });
    });
    if (!back && q.eyes !== 'none') {
      var ey = Math.round(rim + 3), tall = JY - ey >= 5 ? 3 : 2, e = q.eyes || 'open', fx = Math.round(cx * 0.7 + JX * 0.3) + side, my = Math.min(JY - 1, ey + tall);
      if (ey > JY - 2) ey = JY - 2;
      [fx - 4, fx + 2].forEach(function (x, j) {
        if (e === 'open' || e === 'wide') { for (y = 0; y < tall; y++) { cv.dot(x, ey + y, 'eye', 1); cv.dot(x + 1, ey + y, 'eye', y === tall - 1 ? 2 : 1); } cv.dot(x, ey, 'shine', 4); if (e === 'wide') cv.dot(x + 1, ey + 1, 'shine', 4); }
        else if (e === 'half' || e === 'blink') { cv.hdots(x, x + 1, ey + tall - 1, 'eye', 1); if (e === 'half') cv.dot(x + (j ? 0 : 1), ey + tall - 2, 'eye', 1); }
        else if (e === 'shut') { cv.dot(x + (j ? 1 : 0), ey, 'eye', 1); cv.dot(x + (j ? 0 : 1), ey + 1, 'eye', 1); if (tall > 2) cv.dot(x + (j ? 1 : 0), ey + 2, 'eye', 1); }
        else { cv.dot(x - (j ? 0 : 1), ey, 'eye', 1); cv.dot(x + (j ? 2 : 1), ey, 'eye', 1); cv.dot(x + (j ? 1 : 0), ey + 1, 'eye', 1); if (tall > 2) { cv.dot(x - (j ? 0 : 1), ey + 2, 'eye', 1); cv.dot(x + (j ? 2 : 1), ey + 2, 'eye', 1); } }
        if (q.brow) cv.dot(x + (j ? 0 : 1), ey - 1, 'eye', 1);
        if (e !== 'ko' && tall > 2) cv.dot(j ? x + 2 : x - 1, my, 'cheek', 3, true);
      });
      if (q.mouth) { cv.hdots(fx - 1, fx, my, 'mouth', 1); if (q.mouth === 'O' && my < JY) cv.hdots(fx - 1, fx, my + 1, 'mouth', 2); }
      else if (e !== 'ko') cv.hdots(fx - 1, fx, my, 'mouth', 1);
    }
    if (q.sweat && !back) { x = Math.round(cx + (side || 1) * (q.c - 2)); y = Math.round(rim + 3 + q.sweat * 2); cv.dot(x, y, 'sweat', 4); cv.dot(x, y + 1, 'sweat', 3); }
    if (q.pop) [[-3, -2], [1, -4], [4, -1], [-5, -5], [6, -5]].slice(0, q.pop === 1 ? 3 : 5).forEach(function (d, j) { cv.commit(cv.mask().ell(cx + tip + d[0] * q.pop * 0.8, rim - k + d[1] * q.pop * 0.7, 1, 1), 'spore', { lv: j % 2 ? 3 : 4, line: false }); });
    cloud(true);
    // awan Kepul: gumpalan di sepanjang tepi tanda, menyentuhnya sejak frame kena, lalu menipis di tempat; separuh belakang di balik jamur
    function cloud(front) {
      if (!q.puff) return;
      // tiap tahap: jari-jari gumpal, jumlah di tepi, jumlah di dalam. Besar dan urutan tumpuknya diacak tetap supaya tidak seperti rantai
      var T = [[9.6, 47, 20], [7.6, 40, 13], [4.2, 29, 6], [2, 22, 0]][q.puff - 1];
      for (var j = 0; j < T[1] + T[2]; j++) {
        // yang di dalam lebih dulu, di bawah gumpalan tepi
        var inner = j < T[2], o = inner ? j * 7 % T[2] : (j - T[2]) * 13 % T[1], v = (o * 7 % 5) / 4, h = Math.abs(Math.sin(o * 12.9898 + 4) * 43758.5453) % 1;
        var r = T[0] * (inner ? 0.3 + 0.32 * h : 0.6 + 0.4 * v), c = puffEdge((o + (h - 0.5) * (inner ? 0.9 : 0.3)) / (inner ? T[2] : T[1]), inner ? 13 + v * 9 + q.puff * 1.5 : PUFF.r - r - (q.puff > 2 ? v * 3 : 0)), px = JX + c[0], py = JY + 1 + c[1];
        if (c[1] > 0 !== front) continue;
        var id = cv.commit(cv.mask().ell(px, py, r, r), q.puff > 2 && o % 5 === 2 ? 'body' : 'spore', { lv: 3, cast: false, line: false });
        each(cv, id, function (x, y, i) {
          var u = (x + 0.5 - px) / r, w = (y + 0.5 - py) / r, gap = PUFF.r - puffDist(x + 0.5 - JX, y + 0.5 - JY - 1);
          if (gap < 0) { cv.m[i] = cv.p[i] = -1; return; }
          cv.l[i] = q.puff < 3 && gap < 1.2 ? 1 : Math.hypot(u + 0.25, w + 0.4) < 0.45 ? 4 : w + u * 0.35 > 0.6 ? 2 : 3;
        });
      }
    }
    return { w: JW, h: JH, data: cv.render(), anchor: { x: JX, y: JY + 1 }, crown: [Math.round(cx + tip), Math.round(rim + 1.4 - k)], oob: cv.oob, edge: !!cv.edgeTouch };
  }

  // spora terbang: bola berduri kecil yang berputar pelan, titik tengah = jangkar
  var SPORE = { w: 16, h: 16, x: 8, y: 8, ms: [90, 90, 90, 90] };
  function spore(f) {
    var cv = new SE.Canvas(SPORE.w, SPORE.h), i, a, t = (f % 4) / 4 * Math.PI / 3;
    cv.def('body', FUN.body, { tint: '#3b2448' }).def('accent', FUN.accent);
    var mk = cv.mask().ell(8, 8, 3.6, 3.6); for (i = 0; i < 6; i++) { a = i * Math.PI / 3 + t; mk.seg(8, 8, 8 + Math.cos(a) * 4.5, 8 + Math.sin(a) * 4.5, 2); }
    cv.commit(mk, 'body', { hi: 'tl', sh: 'br' });
    [[0.4, 1.8, 1], [2.6, 1.9, 0.8], [4.6, 1.7, 0.8]].forEach(function (d) { cv.commit(cv.mask().ell(8 + Math.cos(d[0] + t * 2) * d[1], 8 + Math.sin(d[0] + t * 2) * d[1], d[2], d[2]), 'accent', { hi: 'tl', sh: 'none', over: true, cast: false }); });
    return { w: SPORE.w, h: SPORE.h, data: cv.render(), anchor: { x: SPORE.x, y: SPORE.y } };
  }

  /* genangan racun: lingkaran penuh radius 24, satu lembar untuk Jamur dan Hujan Lumut. Hijau tua supaya tidak tertukar dengan tanda merah;
   * tepinya putus-putus dan diam, hanya gelembung yang bergerak. Tiap gelembung: tumbuh, pecah jadi cincin, hilang; satu putaran = 8 frame. */
  var POOL = { r: 24, w: 48, h: 48, x: 24, y: 24, ms: [60, 60, 70, 80, 130, 130, 130, 130, 130, 130, 130, 130, 80, 80, 90, 100], parts: { muncul: 4, loop: 8, hilang: 4 } };
  function pool(f) {
    if (!(Number.isInteger(f) && f >= 0 && f < POOL.ms.length)) throw new Error('no pool frame: ' + f + ' (0 to ' + (POOL.ms.length - 1) + ')');
    var col = ['#12301f', '#1d4a2b', '#2a6334', '#4f9440', '#a6d65a', '#86bd4c'].map(SE.color.hex2rgb), data = new Uint8ClampedArray(POOL.w * POOL.h * 4), t = f - 4, x, y, b;
    var size = f < 4 ? [0.35, 0.7, 0.94, 1][f] : 1, thin = f >= 12 ? [0.25, 0.5, 0.78, 1][f - 12] : 0;
    function noise(x, y) { var v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); }
    function put(x, y, lv) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= POOL.w || y >= POOL.h) return; var i = (y * POOL.w + x) * 4; if (!data[i + 3]) return; data.set(col[lv], i); }
    for (y = 0; y < POOL.h; y++) for (x = 0; x < POOL.w; x++) {
      var u = x + 0.5 - POOL.x, v = y + 0.5 - POOL.y, d = Math.hypot(u, v), a = (Math.atan2(v, u) + Math.PI) / (Math.PI * 2), R = POOL.r * size;
      if (d > R) continue;
      // hilang: mengering per petak 3x3, dari tepi ke tengah
      if (thin && noise(Math.floor(x / 3), Math.floor(y / 3)) * 0.6 + (1 - d / POOL.r) * 0.45 < thin * 1.06) continue;
      var lv = 1 + (Math.sin(u * 0.32 + v * 0.12) + Math.sin(v * 0.41 - u * 0.1) > 0.7 ? 1 : 0);
      if (d > R - 2.2) lv = Math.floor(a * 28) % 2 ? 0 : 5;  // tepi: 14 garis putus
      else if (d > R - 3.4) lv = 0;
      data.set(col[lv], (y * POOL.w + x) * 4); data[(y * POOL.w + x) * 4 + 3] = 255;
    }
    // gelembung: [x, y, jari-jari, mulai]
    if (f >= 2 && f < 14) [[-11, -7, 3, 0], [6, -12, 2.6, 3], [12, 3, 3, 5], [-3, 3, 2.6, 6], [-13, 8, 2.6, 2], [3, 13, 3, 1], [1, -4, 2, 4]].forEach(function (B) {
      var s = (((t + 8 + B[3]) % 8) + 8) % 8, r = B[2] * [0.4, 0.6, 0.8, 1, 1, 1.35, 1.6, 0][s], cx = POOL.x + B[0], cy = POOL.y + B[1] - (s < 5 ? s * 0.4 : 2);
      if (!r) return;
      for (b = 0; b < 40; b++) { var g = b / 40 * Math.PI * 2; if (s < 5 || s === 5 || b % 10 < 4) put(cx + Math.cos(g) * r - 0.5, cy + Math.sin(g) * r - 0.5, s < 5 ? 3 : s === 5 ? 4 : 3); }
      if (s < 5 && r > 1) { for (y = -2; y <= 2; y++) for (x = -2; x <= 2; x++) if (Math.hypot(x, y) < r - 0.8) put(cx + x - 0.5, cy + y - 0.5, 2); put(cx - r * 0.5 - 0.5, cy - r * 0.5 - 0.5, 4); }
    });
    return { w: POOL.w, h: POOL.h, data: data, anchor: { x: POOL.x, y: POOL.y } };
  }
  Object.assign(RT, { FUNGUS: FUNGUS, fungus: fungus, SPORE: SPORE, spore: spore, POOL: POOL, pool: pool, BOAR: BOAR, KING: KING, SLIME: SLIME, boar: function (pose, dir, f) { return pig(BABI, BOAR, pose, dir, f); }, elder: function (pose, dir, f) { return pig(TUA, BOAR, pose, dir, f); }, king: function (pose, dir, f, moss) { return pig(RAJA, KING, pose, dir, f, moss); }, kingMoss: kingMoss, PUFF: PUFF, puffDist: puffDist, FLAKES: FLAKES, flakes: flakes, slime: slime });
})(typeof globalThis !== 'undefined' ? globalThis : this);
