/* Sprite Lab — rt.js
 * Gerakan real-time ELYVANE (contoh gaya, titik cek 1): Warrior tampak samping, depan, dan belakang, Babi Hutan tampak samping.
 * Belum masuk eksporter atau halaman; hanya scripts/rt-contoh.mjs yang memuatnya.
 *
 * ms = lama tiap frame. hit = frame pertama fase kena: jumlah ms sebelum frame itu = ancang-ancang di prototipe-realtime-angka.md.
 * Rig samping memakai format Poses.BATTLE (menghadap kiri; kanan = cermin). Rig depan: feet/hand/far dari tengah atau bahunya sendiri,
 * hand = tangan pedang (kiri layar), tw = bahu kiri layar turun dan bahu kanan naik.
 * Tambahan: spin = seluruh badan berputar (derajat, + = ke depan) lalu diturunkan ke lantai, air = tinggi dari lantai,
 * reach = panjang bilah (memendek saat mengarah ke/menjauhi kamera), wz = 'behind' | 'front', hair = [geser puncak rambut, turun], tail = geser ujung flanel.
 * Badan, kulit, wajah, rambut, baju, dan senjata tetap digambar sebagai bagian terpisah oleh character.js, jadi ekspor lapisan bisa menyusul.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine, L = SE.METRICS.L;

  // badan skala L dalam bingkai yang lebih lapang (ayunan pedang butuh ruang): 96x88, kaki di (48, 70)
  var DX = 32, DY = 24, M = JSON.parse(JSON.stringify(L));
  M.W = 96; M.H = 88; M.cx += DX;
  [M.head, M.torso, M.torsoSide].forEach(function (b) { b.x += DX; if (b.y !== undefined) b.y += DY; });
  ['legX', 'legSideX'].forEach(function (k) { M[k] += DX; });
  ['eyeY', 'browY', 'noseY', 'mouthY', 'blushY', 'earY', 'neckY', 'shoulderY', 'hipY', 'footY'].forEach(function (k) { M[k] += DY; });
  M.shadow.cy += DY;
  var REACH = 15;  // pedang battle 9,5: di 1x di atas rumput terlalu pendek untuk terbaca

  // tebas putar: satu putaran searah jarum jam, dilihat dari atas; pedang di tangan kanan terentang ke samping
  var ORDER = ['right', 'down', 'left', 'up'], SPIN = {
    right: { body: 9, hip: 7, shift: 0, lean: -2, head: [0, 2], feet: [-9, 9], hand: [-3, 6], far: [7, 2], blade: [-0.34, 0.94], brow: -1, mouth: 'wide', reach: 15, hair: [2, 0], tail: [5, -3] },
    down: { body: 9, hip: 7, lean: -2, head: [0, 2], feet: [[-9, 0, 1], [9, 0, 1]], hand: [-9, 1], far: [6, 4], blade: [-1, 0.06], tw: -2, brow: -1, mouth: 'wide', reach: 18, hair: [2, 0], tail: [4, -2] },
    left: { body: 9, hip: 7, shift: 0, lean: -2, head: [0, 2], feet: [-9, 9], hand: [4, -2], far: [-6, 4], blade: [0.7, -0.71], brow: -1, mouth: 'wide', wz: 'behind', reach: 16, hair: [2, 0], tail: [5, -3] },
    up: { body: 9, hip: 7, lean: -2, head: [0, 1], feet: [[-9, 0, 1], [9, 0, 1]], hand: [-9, 1], far: [6, 4], blade: [-1, 0.06], tw: -2, reach: 18, hair: [2, 0], tail: [4, 1] }
  };
  function turn(from, coil, end) { return coil.concat([1, 2, 3, 4].map(function (k) { var v = ORDER[(ORDER.indexOf(from) + k) % 4]; return Object.assign({ view: v }, SPIN[v]); }), end); }

  // jalan: 12 frame x 53 ms = 636 ms satu putaran, 30 px tiap langkah (95 px/detik). Tiap kaki menapak rata 5 px per frame. Samping: 4 frame menapak,
  // 2 melayang dengan kaki terbuka lebar. Bawah/atas: 2 menapak, 4 melayang, karena mundurnya terlihat sebagai panjang kaki di layar. Lintasan satu kaki ditulis sekali; kaki lain sama, enam frame kemudian. Lengan berlawanan dengan kaki.
  // side: x atau [x, angkat], minus = depan. down: [angkat, turun di layar] (kedalaman); up memakai lintasan yang dibalik.
  var STRIDE_MS = [53, 53, 53, 53, 53, 53, 53, 53, 53, 53, 53, 53], STRIDE = {
    side: [-8, -3, 2, 7, [11, 3], [13, 6], [13, 8], [9, 9], [3, 8], [-3, 7], [-8, 6], [-11, 3]],
    down: [[0, 0], [0, -5], [2, -3], [3, -1], [4, 0], [4, 0], [4, 1], [4, 1], [4, 1], [3, 1], [2, 0], [1, 0]],
    up: [[0, -5], [0, 0], [1, 0], [2, 0], [3, 1], [4, 1], [4, 1], [4, 1], [4, 0], [4, 0], [3, -1], [1, -3]],
    body: { side: [2, 3, 3, 1, 0, 0], down: [2, 1, 1, 0, 0, 1], up: [1, 2, 1, 0, 0, 1] },
    hip: { side: [1, 1, 1, 0, 0, 0], down: [1, 0, 0, 0, 0, 0], up: [0, 1, 0, 0, 0, 0] }
  };
  function stride(view) {
    var out = [], path = STRIDE[view], B = STRIDE.body[view], body = function (k) { return B[(k + 12) % 6]; };
    for (var k = 0; k < 12; k++) {
      var c = Math.cos((k + 0.5) * Math.PI / 6), s = Math.sin((k + 0.5) * Math.PI / 6), a = path[k], b = path[(k + 6) % 12], y = body(k);
      // rambut dan kain berada di tempat badan satu dan dua frame sebelumnya
      var late = body(k - 1) - y, later = Math.max(-3, Math.min(3, body(k - 2) - y));
      if (view === 'side') out.push({ body: y, hip: STRIDE.hip[view][k % 6], lean: k % 6 > 3 ? -6 : -5, feet: [a, b], hand: [0.4 + 5.4 * c, 5.4 - 2 * Math.abs(c)], far: [-5.6 * c, 5 - 2.4 * Math.abs(c)], blade: [0.94, 0.18 - 0.34 * c], hair: [k % 6 > 3 ? 2 : 1, Math.max(-1, Math.min(1, late))], tail: [4 + (k % 6 > 2 ? 1 : -1), later - 2] });
      else {
        var up = view === 'up', w = c > 0.3 ? 1 : c < -0.3 ? -1 : 0;
        out.push({ tuck: true, body: y, hip: STRIDE.hip[view][k % 6], lean: w, head: [0, up ? 0 : 1], feet: [[-3.6].concat(a), [3.6].concat(b)], hand: [-1.2, up ? 5.9 + 2.5 * c : 4.9 + 2.7 * c], far: [!up && c > 0.6 ? -2.6 : up ? -0.3 : 0.3, up ? 5.9 - 2.5 * c : 4.9 - 2.7 * c], blade: [-0.5, 0.87], reach: 13, tw: -2 * w, hair: [Math.round(-1.2 * Math.cos((k - 1) * Math.PI / 6)), Math.max(-1, Math.min(1, late))], tail: [Math.round(-1.6 * Math.cos((k - 2) * Math.PI / 6)), later - 3] });
      }
    }
    return out;
  }

  var WARRIOR = {
    side: {
      idle: { ms: [160, 120, 160, 160, 120, 160], loop: true, rigs: [
        { body: 3, hip: 2, lean: -1, feet: [-4, 4], hand: [-4.4, 5.6], far: [2, 7], blade: [-0.86, -0.5] },
        { body: 2, hip: 2, lean: -1, head: [0, 1], feet: [-4, 4], hand: [-4.6, 5.2], far: [2.2, 7.2], blade: [-0.83, -0.56] },
        { body: 1, hip: 1, lean: -1, head: [0, 1], feet: [-4, 4], hand: [-4.8, 4.8], far: [2.6, 7.4], blade: [-0.78, -0.62] },
        { body: 1, hip: 1, lean: -1, feet: [-4, 4], hand: [-4.8, 4.4], far: [2.8, 7.4], blade: [-0.74, -0.67] },
        { body: 2, hip: 1, lean: -1, head: [0, -1], feet: [-4, 4], hand: [-4.6, 4.8], far: [2.4, 7.2], blade: [-0.78, -0.62], eyes: 'blink' },
        { body: 3, hip: 2, lean: -1, head: [0, -1], feet: [-4, 4], hand: [-4.4, 5.4], far: [2, 7], blade: [-0.83, -0.56] }] },
      run: { ms: STRIDE_MS, loop: true, rigs: stride('side') },
      // tiga jenis: 1 sabetan mendatar rendah, 2 tebasan naik dengan badan meregang, 3 lompat lalu hantam ke tanah dengan dua tangan
      light1: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { body: 6, hip: 5, shift: 2, lean: 2, head: [-2, 1], feet: [-6, 6], hand: [3, 1], far: [-6.4, 2], blade: [0.92, -0.38], brow: -1, wz: 'behind', reach: 17, tail: [-1, 0] },
        { body: 7, hip: 6, shift: -1, lean: -3, feet: [[-10, 1], 7], hand: [-4.4, 0], far: [-3, 4], blade: [-0.5, -0.5], brow: -1, mouth: 'open', reach: 9, tail: [2, -1] },
        { body: 8, hip: 6, shift: -3, lean: -7, head: [0, 1], feet: [-13, 9], hand: [-9, 2], far: [7.4, -1], blade: [-1, 0.06], brow: -1, mouth: 'wide', reach: 16, hair: [2, 0], tail: [5, -3] },
        { body: 8, hip: 6, shift: -3, lean: -7, head: [0, 1], feet: [-13, 9], hand: [-7, 5.4], far: [7.4, 0], blade: [-0.7, 0.6], brow: -1, mouth: 'wide', reach: 14, hair: [1, 0], tail: [4, -2] },
        { body: 8, hip: 6, shift: -3, lean: -6, head: [0, 1], feet: [-13, 9], hand: [0, 8], far: [6, 2], blade: [0.7, 0.6], brow: -1, reach: 13, hair: [-1, 0], tail: [-1, 0] },
        { body: 7, hip: 6, shift: -2, lean: -4, feet: [-11, 8], hand: [4.4, 6.4], far: [4, 4], blade: [0.93, 0.36], brow: -1, tail: [0, 0] },
        { body: 7, hip: 6, shift: -1, lean: -3, feet: [-9, 7], hand: [5, 6], far: [0, 6], blade: [0.95, 0.3], brow: -1, tail: [1, 0] }] },
      light2: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { body: 9, hip: 7, shift: 1, lean: -2, head: [-1, 1], feet: [-7, 7], hand: [4.4, 7], far: [-6, 4], blade: [0.86, 0.5], brow: -1, reach: 13, tail: [0, 0] },
        { body: 7, hip: 6, shift: -1, lean: -5, head: [0, 1], feet: [[-10, 1], 7], hand: [-3, 8.4], far: [-4, 5], blade: [-0.5, 0.86], brow: -1, mouth: 'open', reach: 11, tail: [2, 1] },
        { body: 0, hip: 0, shift: -3, lean: -2, head: [1, -1], feet: [-9, [7, 0]], hand: [-8.8, -2.6], far: [6.6, 5], blade: [-0.8, -0.6], brow: -1, mouth: 'wide', reach: 15, hair: [1, 1], tail: [3, 2] },
        { body: -4, hip: -3, shift: -3, lean: 2, head: [1, -1], feet: [[-6, 1], [7, 4]], hand: [-6, -8.4], far: [6.6, 5.4], blade: [-0.3, -0.95], brow: -1, mouth: 'wide', reach: 19, over: true, hair: [1, 1], tail: [2, 3] },
        { body: -4, hip: -3, shift: -2, lean: 3, head: [0, -1], feet: [[-6, 1], [6, 3]], hand: [-3.6, -9.4], far: [6, 6], blade: [0.14, -0.99], brow: -1, reach: 17, over: true, tail: [1, 1] },
        { body: -1, hip: 0, shift: -1, lean: 2, head: [-1, 0], feet: [-6, 6], hand: [-1, -9.4], far: [3, 6], blade: [0.5, -0.87], brow: -1, over: true, hair: [0, -1], tail: [0, -1] },
        { body: 1, hip: 1, lean: 2, head: [-1, 0], feet: [-5, 6], hand: [1.6, -9], far: [-1, 6], blade: [0.76, -0.65], brow: -1, over: true, tail: [0, 0] }] },
      light3: { ms: [60, 60, 40, 60, 60, 80, 80, 60], hit: 2, rigs: [
        { body: 5, hip: 5, shift: 2, lean: 3, head: [-1, 1], feet: [-4, 7], hand: [3, -8.6], far: [1, -8], blade: [0.94, -0.34], brow: -1, over: true, tail: [0, 1] },
        { body: -7, hip: -8, shift: -2, lean: 2, head: [-1, -1], feet: [[-7, 12], [6, 9]], hand: [0.6, -9.6], far: [-1, -9], blade: [0.5, -0.87], brow: -1, mouth: 'open', over: true, reach: 17, hair: [1, 0], tail: [2, -1] },
        { body: 9, hip: 7, shift: -3, lean: -8, head: [1, 2], feet: [-13, 9], hand: [-8, 4.6], far: [-7.6, 5.4], blade: [-0.84, 0.54], brow: -1, mouth: 'wide', reach: 19, hair: [1, -1], tail: [4, -4] },
        { body: 11, hip: 8, shift: -3, lean: -8, head: [1, 2], feet: [-13, 9], hand: [-7.4, 5], far: [-7, 5.8], blade: [-0.9, 0.44], brow: -1, mouth: 'wide', reach: 17, hair: [0, 1], tail: [3, -2] },
        { body: 11, hip: 8, shift: -3, lean: -8, head: [1, 2], feet: [-13, 9], hand: [-7.2, 5], far: [-6.8, 5.8], blade: [-0.92, 0.38], brow: -1, tail: [1, 0] },
        { body: 9, hip: 7, shift: -3, lean: -6, head: [1, 1], feet: [-12, 8], hand: [-6.4, 6], far: [-4, 7], blade: [-0.94, 0.34], brow: -1, tail: [0, 0] },
        { body: 6, hip: 4, shift: -2, lean: -3, feet: [-8, 6], hand: [-3, 7.6], far: [3, 7], blade: [-0.98, 0.2], brow: -1 },
        { body: 4, hip: 3, shift: 0, lean: -2, feet: [-5, 5], hand: [-4, 6.4], far: [2.4, 7], blade: [-0.94, -0.34] }] },
      // berat: pedang ditarik jauh ke belakang dan ditahan (kilat di ujungnya), kaki depan terangkat, lalu menghentak dan menebas penuh
      heavy: { ms: [60, 70, 70, 90, 60, 40, 60, 70, 90, 100, 90], hit: 5, rigs: [
        { body: 5, hip: 4, shift: 1, head: [-1, 1], lean: 0, feet: [-5, 6], hand: [2, 3], far: [-1, 5], blade: [0.6, -0.8], brow: -1, reach: 14, tail: [-1, 0] },
        { body: 7, hip: 6, shift: 3, lean: 3, head: [-2, 1], feet: [[-5, 3], 8], hand: [4.4, 0], far: [1, 3], blade: [0.93, -0.36], brow: -1, wz: 'behind', reach: 17, hair: [-1, 0], tail: [-2, 0] },
        { body: 8, hip: 7, shift: 4, lean: 4, head: [-3, 1], feet: [[-6, 6], 9], hand: [5.4, -1], far: [2.4, 2], blade: [0.98, 0.17], brow: -1, wz: 'behind', reach: 18, tail: [-1, 1] },
        { body: 9, hip: 8, shift: 4, lean: 4, head: [-3, 1], feet: [[-7, 8], 9], hand: [5.4, -1], far: [2.4, 2], blade: [0.97, 0.26], brow: -1, wz: 'behind', reach: 18, glint: true, tail: [0, 0] },
        { body: 6, hip: 5, shift: 0, lean: -2, feet: [[-13, 3], 8], hand: [3, -6], far: [0, -5], blade: [0.7, -0.71], brow: -1, mouth: 'open', over: true, reach: 17, hair: [2, 0], tail: [3, -1] },
        { body: 9, hip: 7, shift: -4, lean: -8, head: [1, 2], feet: [-14, 10], hand: [-9, -0.6], far: [-8.4, 0.6], blade: [-0.98, 0.17], brow: -1, mouth: 'wide', reach: 19, hair: [2, 0], tail: [6, -4] },
        { body: 11, hip: 8, shift: -4, lean: -9, head: [1, 3], feet: [-14, 10], hand: [-4, 7], far: [-5, 6.4], blade: [-0.62, 0.78], brow: -1, mouth: 'wide', reach: 13, hair: [1, 1], tail: [5, -2] },
        { body: 10, hip: 8, shift: -4, lean: -8, head: [1, 2], feet: [-14, 10], hand: [3, 6.4], far: [-1, 7.4], blade: [0.95, 0.3], brow: -1, reach: 18, hair: [-1, 0], tail: [-2, 0] },
        { body: 10, hip: 8, shift: -4, lean: -7, head: [1, 2], feet: [-13, 10], hand: [4, 6], far: [0, 7.4], blade: [0.98, 0.17], brow: -1, reach: 17, tail: [0, 0] },
        { body: 7, hip: 5, shift: -2, lean: -4, head: [0, 1], feet: [-9, 7], hand: [-1, 7.6], far: [3, 6.6], blade: [-0.64, 0.77], brow: -1, reach: 12, tail: [1, 0] },
        { body: 4, hip: 3, lean: -2, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.9, -0.44] }] },
      // tebas putar: gulung badan ke arah berlawanan, lalu satu putaran penuh (turn() mengisi empat tampak), pedang terentang
      spin: { ms: [75, 75, 50, 50, 50, 50, 80, 120], hit: 2, rigs: turn('right', [
        { body: 6, hip: 5, shift: 1, lean: 1, feet: [-5, 6], hand: [2, 4], far: [-4, 5], blade: [0.95, 0.3], brow: -1, reach: 13, tail: [-1, 0] },
        { body: 9, hip: 8, shift: 2, lean: 2, head: [-1, 2], feet: [-7, 8], hand: [4.4, 2.6], far: [-5, 4], blade: [0.97, -0.24], brow: -1, reach: 17, wz: 'behind', hair: [-1, 0], tail: [-2, 0] }], [
        { body: 8, hip: 7, shift: -1, lean: -3, head: [0, 1], feet: [-9, 8], hand: [1, 7.4], far: [3, 5.6], blade: [-0.5, 0.86], brow: -1, reach: 12, hair: [-1, 0], tail: [-2, 1] },
        { body: 4, hip: 3, lean: -1, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.88, -0.48] }]) },
      // tusukan: badan di belakang pedang, lengan lurus; ujung bilah 21 px dari poros (jangkauan kena)
      thrust: { ms: [40, 60, 50, 50, 60, 70, 120], hit: 2, rigs: [
        { body: 6, hip: 5, shift: 3, lean: 0, head: [-1, 1], feet: [-5, 7], hand: [5, 3.4], far: [-5, 3], blade: [-0.98, 0.17], brow: -1, reach: 13, tail: [-1, 0] },
        { body: 8, hip: 7, shift: 4, lean: -1, head: [-1, 2], feet: [[-7, 3], 9], hand: [6.6, 1.6], far: [-6, 2], blade: [-1, 0.05], brow: -1, reach: 13, hair: [-1, 0], tail: [-1, 0] },
        { body: 8, hip: 6, shift: 4, lean: -6, head: [0, 2], feet: [[-7, 5], [15, 4]], hand: [-7.4, -0.6], far: [7, 3], blade: [-1, 0], brow: -1, mouth: 'wide', reach: 10, hair: [3, 0], tail: [6, -4] },
        { body: 9, hip: 7, shift: 4, lean: -6, head: [0, 2], feet: [[-9, 2], [14, 6]], hand: [-7.4, -1.4], far: [7, 2], blade: [-1, 0], brow: -1, mouth: 'wide', reach: 10, hair: [2, 1], tail: [6, -2] },
        { body: 10, hip: 8, shift: 2, lean: -5, head: [0, 2], feet: [-10, 11], hand: [-8, 0], far: [6, 4], blade: [-1, 0.05], brow: -1, reach: 12, hair: [-1, 0], tail: [1, 1] },
        { body: 8, hip: 6, shift: 1, lean: -4, head: [0, 1], feet: [-8, 8], hand: [-6, 3.6], far: [4, 6], blade: [-0.98, 0.2], brow: -1, reach: 13, tail: [-1, 0] },
        { body: 4, hip: 3, lean: -2, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.88, -0.48] }] },
      // berguling: 5 frame = 0,22 detik perpindahan, 2 frame = 0,10 pulih
      dodge: { ms: [40, 40, 40, 40, 60, 40, 60], move: 5, rigs: [
        { body: 7, hip: 5, shift: -3, lean: -8, head: [-1, 2], feet: [-7, [9, 1]], hand: [2, 8], far: [-7, 5.6], blade: [0.98, 0.2], brow: -1 },
        { body: 8, hip: 7, lean: -6, head: [1, 3], feet: [[-4, 3], [3, 3]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 65, air: 2, reach: 12 },
        { body: 9, hip: 8, lean: -6, head: [2, 4], feet: [[-5, 4], [-1, 4]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 150, reach: 12 },
        { body: 9, hip: 8, lean: -6, head: [2, 4], feet: [[-5, 4], [-1, 4]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 240, reach: 12 },
        { body: 9, hip: 7, lean: -5, head: [1, 3], feet: [[-6, 2], [1, 3]], hand: [-3, 7], far: [-6, 5], blade: [0.9, 0.44], brow: -1, spin: 325, reach: 13 },
        { body: 9, hip: 7, shift: 1, lean: -3, head: [0, 1], feet: [-7, 7], hand: [4, 7], far: [-6, 5], blade: [0.98, -0.2], brow: -1 },
        { body: 5, hip: 4, shift: 1, lean: -1, feet: [-5, 5], hand: [0, 8], far: [-2, 7], blade: [-0.6, 0.8], brow: -1 }] },
      // tangkis: pedang tegak di depan badan sejak frame pertama (menangkis sejak tombol ditekan); parts = jumlah frame tiap fase
      parry: { ms: [40, 60, 80, 60, 80, 80, 80], parts: { window: 3, recover: 4 }, rigs: [
        { body: 5, hip: 4, shift: 1, lean: -1, head: [1, 1], feet: [-5, 6], hand: [-7.4, 2], far: [-3, 4], blade: [-0.5, -0.87], brow: -1, reach: 15, tail: [1, 0] },
        { body: 7, hip: 6, shift: 2, lean: -1, head: [3, 1], feet: [-7, 8], hand: [-9, 0.4], far: [-8.4, 3.6], blade: [-0.1, -0.99], brow: -1, reach: 17, glint: true, hair: [1, 0], tail: [2, -1] },
        { body: 8, hip: 7, shift: 3, lean: -1, head: [3, 1], feet: [-7, 8], hand: [-9, 0], far: [-8.4, 3.4], blade: [-0.06, -1], brow: -1, reach: 17, hair: [0, 1], tail: [0, -3] },
        { body: 8, hip: 7, shift: 0, lean: -5, head: [0, 2], feet: [-9, 7], hand: [-7, 4.6], far: [-3, 6], blade: [-0.88, 0.48], brow: -1, mouth: 'open', reach: 14, hair: [2, 0], tail: [3, -1] },
        { body: 9, hip: 7, shift: -1, lean: -5, head: [0, 2], feet: [-9, 7], hand: [-4, 7.6], far: [2, 6.6], blade: [-0.7, 0.71], brow: -1, reach: 12, hair: [0, 1], tail: [1, -3] },
        { body: 6, hip: 5, shift: 0, lean: -3, head: [0, 1], feet: [-7, 6], hand: [-3.6, 7], far: [2.4, 7], blade: [-0.96, 0.28], brow: -1, reach: 13, tail: [-1, -1] },
        { body: 4, hip: 3, lean: -2, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.9, -0.44] }] },
      // api: tangan kosong terangkat memanggil api, lalu dihantamkan ke depan tepat saat ledakan jatuh (frame pertama recover); pedang tetap di belakang
      cast: { ms: [50, 60, 60, 80, 70, 60, 60, 60], parts: { windup: 4, recover: 4 }, rigs: [
        { body: 5, hip: 4, lean: -1, head: [0, 1], feet: [-5, 5], hand: [-1, 7], far: [-4, 5], blade: [-0.5, 0.86], brow: -1, reach: 12, tail: [0, 0] },
        { body: 7, hip: 6, shift: 2, lean: 1, head: [-1, 1], feet: [-5, 7], hand: [3, 6], far: [-7, 2], blade: [0.8, 0.6], brow: -1, reach: 13, tail: [-1, -2] },
        { body: 3, hip: 3, shift: 2, lean: -1, head: [3, 0], feet: [[-6, 2], 7], hand: [5, 5], far: [-11, -3.6], blade: [0.95, 0.3], brow: -1, mouth: 'open', reach: 15, hair: [0, 1], tail: [0, 2] },
        { body: 1, hip: 2, shift: 3, lean: -1, head: [4, 0], feet: [[-6, 5], 7], hand: [5.4, 4], far: [-12, -7.4], blade: [0.97, 0.1], brow: -1, mouth: 'open', reach: 16, hair: [-1, 0], tail: [-1, 1] },
        { body: 9, hip: 7, shift: -3, lean: -7, head: [1, 1], feet: [-13, 9], hand: [6, 1], far: [-10, 0.6], blade: [0.93, -0.36], brow: -1, mouth: 'wide', reach: 17, hair: [2, 0], tail: [6, -4] },
        { body: 9, hip: 7, shift: -3, lean: -6, head: [1, 2], feet: [-13, 9], hand: [6, 3], far: [-9.6, 1.6], blade: [0.98, -0.1], brow: -1, mouth: 'open', reach: 16, hair: [1, 1], tail: [4, -1] },
        { body: 7, hip: 5, shift: -1, lean: -4, head: [0, 1], feet: [-9, 7], hand: [1, 7.4], far: [-5, 5], blade: [-0.3, 0.95], brow: -1, reach: 11, hair: [-1, 0], tail: [0, -1] },
        { body: 4, hip: 3, lean: -2, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.9, -0.44], tail: [0, 0] }] },
      // kena: frame pertama = badan tersentak (game berhenti sebentar di sini), kaki dan lengan masih di tempat pose dasar
      hurt: { ms: [50, 50, 70, 80], parts: { play: 4 }, rigs: [
        { body: 4, hip: 3, shift: 1, lean: 4, head: [2, 0], feet: [[-6, 2], 5], hand: [-4, 5], far: [-3, 5], blade: [-0.8, 0.6], eyes: 'hurt', mouth: 'wide', reach: 12, hair: [-2, 0], tail: [-3, 0] },
        { body: 7, hip: 6, shift: 2, lean: 2, head: [1, 1], feet: [[-6, 3], 9], hand: [-3, 7], far: [-4, 6], blade: [-0.6, 0.8], eyes: 'hurt', mouth: 'wide', reach: 12, hair: [-1, -1], tail: [-3, -1] },
        { body: 8, hip: 6, shift: 1, lean: -4, head: [-1, 2], feet: [-5, 8], hand: [-3, 7], far: [-2, 6], blade: [-0.8, 0.6], eyes: 'hurt', reach: 12, hair: [1, 1], tail: [2, -2] },
        { body: 5, hip: 4, lean: -2, head: [0, 1], feet: [-5, 5], hand: [-4.4, 6], far: [2, 7], blade: [-0.96, -0.2], brow: -1, reach: 14, tail: [1, 0] }] },
      // mati: tersentak, terhuyung, lutut menyerah, bertumpu pada pedang, lalu roboh ke depan; frame terakhir ditahan
      die: { ms: [70, 90, 110, 130, 140, 80, 60, 80, 140], parts: { play: 9 }, hold: true, rigs: [
        { body: 4, hip: 3, shift: 1, lean: 5, head: [2, -1], feet: [[-6, 2], 5], hand: [-4, 5], far: [-3, 5], blade: [-0.8, 0.6], eyes: 'hurt', mouth: 'wide', reach: 12, hair: [-2, 0], tail: [-3, 0] },
        { body: 7, hip: 6, shift: 3, lean: 2, head: [1, 1], feet: [-4, 10], hand: [-2, 8], far: [-4, 6], blade: [-0.5, 0.87], eyes: 'hurt', mouth: 'wide', reach: 11, hair: [-1, 0], tail: [-3, -1] },
        { body: 10, hip: 8, shift: 1, lean: -3, head: [1, 2], feet: [-6, 9], hand: [-9, 2], far: [-8, 3], blade: [-0.1, 0.99], eyes: 'hurt', mouth: 'open', reach: 11, hair: [1, -1], tail: [2, -4] },
        { body: 13, hip: 10, shift: 0, lean: -4, head: [1, 2], feet: [-6, 9], hand: [-9.4, -1], far: [-8.6, 0.4], blade: [-0.06, 1], eyes: 'hurt', reach: 11, hair: [0, 1], tail: [1, -6] },
        { body: 13, hip: 10, shift: 0, lean: -5, head: [0, 4], feet: [-6, 9], hand: [-9, -0.6], far: [-3, 5], blade: [-0.2, 0.98], eyes: 'blink', reach: 11, hair: [-1, 1], tail: [0, -6] },
        { body: 12, hip: 10, lean: -5, head: [-1, 2], feet: [-5, 7], hand: [-8, 1], far: [-6, 5], blade: [-0.9, -0.44], eyes: 'blink', mouth: 'open', reach: 13, spin: 28, hair: [2, 0], tail: [3, -6] },
        { body: 3, hip: 2, lean: -2, feet: [-2, 4], hand: [-7, -8], far: [3, 7], blade: [-0.1, -0.99], eyes: 'ko', mouth: 'open', reach: 13, spin: 82, hair: [2, 0], tail: [3, 0] },
        { body: 3, hip: 2, lean: -2, feet: [-1, 5], hand: [-7, -8], far: [3, 7], blade: [-0.16, -0.99], eyes: 'ko', reach: 13, spin: 84, air: 2, hair: [-1, 0], tail: [0, 2] },
        { body: 3, hip: 2, lean: -1, feet: [-2, 4], hand: [-7, -8], far: [3, 7], blade: [0, -1], eyes: 'ko', reach: 13, spin: 90, tail: [0, 0] }] }
    },
    down: {
      // diam dan jalan hadap bawah/atas: lengan rapat ke badan dan pedang ke bawah (catatan Han); awal dan akhir gerakan lain kembali ke sini
      idle: { ms: [160, 120, 160, 160, 120, 160], loop: true, rigs: [
        { tuck: true, body: 3, hip: 2, feet: [-4, 4], hand: [-1.2, 8.2], far: [0.2, 8], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 2, hip: 2, head: [0, 1], feet: [-4, 4], hand: [-1.2, 8.2], far: [0.2, 8], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 1, hip: 1, head: [0, 1], feet: [-4, 4], hand: [-1.2, 8.4], far: [0.2, 8.2], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 1, hip: 1, feet: [-4, 4], hand: [-1.2, 8.6], far: [0.2, 8.4], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 2, hip: 1, head: [0, -1], feet: [-4, 4], hand: [-1.2, 8.4], far: [0.2, 8.2], blade: [-0.46, 0.89], reach: 12, eyes: 'blink' },
        { tuck: true, body: 3, hip: 2, head: [0, -1], feet: [-4, 4], hand: [-1.2, 8.2], far: [0.2, 8], blade: [-0.46, 0.89], reach: 12 }] },
      run: { ms: STRIDE_MS, loop: true, rigs: stride('down') },
      light1: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { tuck: true, body: 6, hip: 5, shift: 2, lean: 3, head: [-1, 1], feet: [[-5, 1], 7], hand: [9, 4], far: [0.2, 6.6], blade: [0.7, 0.71], tw: 3, brow: -1, reach: 12, tail: [-1, 0] },
        { body: 7, hip: 5, shift: 1, lean: 2, head: [0, 1], feet: [[-6, 1, 2], 7], hand: [11, 4], far: [6, 3], blade: [0.95, 0.3], tw: 2, brow: -1, mouth: 'open', reach: 15, tail: [-1, -1] },
        { body: 8, hip: 6, shift: 0, lean: 0, head: [0, 2], feet: [[-8, 0, 3], 9], hand: [4, 7], far: [7, 0], blade: [0.05, 1], tw: 0, brow: -1, mouth: 'wide', reach: 18, hair: [1, 0], tail: [2, -3] },
        { body: 8, hip: 6, shift: -1, lean: -4, head: [0, 2], feet: [[-8, 0, 3], 9], hand: [-6, 5.4], far: [7, 0], blade: [-0.72, 0.69], tw: -3, brow: -1, mouth: 'wide', reach: 19, hair: [1, 0], tail: [3, -2] },
        { body: 8, hip: 6, shift: -1, lean: -5, head: [1, 1], feet: [[-8, 0, 3], 9], hand: [-9, 1], far: [6, 2], blade: [-0.98, -0.2], tw: -3, brow: -1, reach: 16, hair: [-1, 0], tail: [1, 0] },
        { body: 7, hip: 5, shift: -1, lean: -4, head: [1, 1], feet: [[-7, 0, 2], 8], hand: [-4, 6.6], far: [1, 7], reach: 13, blade: [-0.7, 0.71], tw: -2, brow: -1, tail: [0, 0] },
        { tuck: true, body: 7, hip: 5, shift: -1, lean: -3, head: [1, 1], feet: [[-6, 0, 1], 7], hand: [-1.2, 7.8], far: [0.2, 7.6], blade: [-0.5, 0.87], tw: -2, brow: -1, reach: 12, tail: [0, 0] }] },
      light2: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { tuck: true, body: 9, hip: 7, shift: -1, lean: -3, head: [1, 2], feet: [[-7, 0, 1], 7], hand: [-1.6, 7.4], far: [0.2, 7.6], blade: [-0.5, 0.87], tw: -2, brow: -1, reach: 12, tail: [0, 0] },
        { body: 8, hip: 6, lean: 0, head: [0, 2], feet: [-7, [7, 1, 2]], hand: [2, 8], far: [6, 4], blade: [0.2, 0.98], tw: 0, brow: -1, mouth: 'open', reach: 12, tail: [0, 1] },
        { body: 0, hip: 0, shift: 1, lean: 2, head: [0, -1], feet: [-5, [6, 0, 3]], hand: [13, 5], far: [4, 5], blade: [0.72, 0.69], tw: 2, brow: -1, mouth: 'wide', reach: 19, hair: [0, 1], tail: [-1, 2] },
        { body: -4, hip: -3, shift: 1, lean: 2, head: [-1, -1], feet: [[-5, 3], [5, 1, 2]], hand: [16, -6], far: [6, 5], blade: [0.5, -0.87], tw: 3, brow: -1, mouth: 'wide', reach: 19, hair: [0, 1], tail: [-1, 3] },
        { body: -4, hip: -3, shift: 1, lean: 2, head: [-1, -1], feet: [[-5, 2], [5, 1, 2]], hand: [16, -7], far: [5, 6], blade: [0.3, -0.95], tw: 3, brow: -1, reach: 18, tail: [0, 1] },
        { tuck: true, body: -1, hip: 0, shift: 1, lean: 1, head: [-1, 0], feet: [-5, [6, 0, 1]], hand: [4, 3.4], far: [0.2, 7], blade: [-0.3, 0.95], tw: 3, brow: -1, reach: 13, hair: [0, -1], tail: [0, -1] },
        { tuck: true, body: 1, hip: 1, lean: 0, feet: [-6, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], blade: [-0.5, 0.87], tw: -1, brow: -1, reach: 12, tail: [0, 0] }] },
      light3: { ms: [60, 60, 40, 60, 60, 80, 80, 60], hit: 2, rigs: [
        { tuck: true, body: 6, hip: 5, lean: -1, head: [0, 1], feet: [-7, 6], hand: [1, 3], far: [-4, 4], blade: [-0.8, -0.6], brow: -1, reach: 14, tail: [0, 1] },
        { body: -7, hip: -8, lean: 0, head: [0, -1], feet: [[-6, 11], [6, 10]], hand: [1, -9.6], far: [-1, -9.4], blade: [0.1, -0.99], brow: -1, mouth: 'open', wz: 'behind', reach: 17, tail: [0, -2] },
        { body: 8, hip: 6, lean: 0, head: [0, 3], feet: [[-9, 0, 2], [9, 0, 2]], hand: [6.6, 7], far: [-6.6, 7], blade: [0, 1], brow: -1, mouth: 'wide', reach: 19, hair: [0, -1], tail: [0, -4] },
        { body: 11, hip: 8, lean: 0, head: [0, 4], feet: [[-10, 0, 2], [10, 0, 2]], hand: [6.6, 5], far: [-6.6, 5], blade: [0, 1], brow: -1, mouth: 'wide', reach: 17, hair: [0, 1], tail: [0, -2] },
        { body: 11, hip: 8, lean: 0, head: [0, 4], feet: [[-10, 0, 2], [10, 0, 2]], hand: [6.6, 5], far: [-6.6, 5], blade: [0.06, 1], brow: -1, reach: 16, tail: [0, 0] },
        { body: 9, hip: 7, lean: 0, head: [0, 2], feet: [[-9, 0, 2], [9, 0, 1]], hand: [5, 7], far: [-5, 7], blade: [0, 1], brow: -1, reach: 14, tail: [0, 0] },
        { tuck: true, body: 5, hip: 4, lean: -1, head: [0, 1], feet: [[-7, 0, 1], 7], hand: [-2, 7.4], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], brow: -1 },
        { tuck: true, body: 4, hip: 3, lean: -1, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tw: 1 }] },
      heavy: { ms: [60, 70, 70, 90, 60, 40, 60, 70, 90, 100, 90], hit: 5, rigs: [
        { tuck: true, body: 5, hip: 4, shift: 1, lean: 1, head: [0, 1], feet: [-5, 5], hand: [6, 2], far: [0.2, 5], blade: [0.85, -0.5], tw: 2, brow: -1, reach: 12, tail: [0, 0] },
        { body: 6, hip: 5, shift: 2, lean: 2, head: [-1, 1], feet: [[-6, 1], 7], hand: [14, -1], far: [0, -1.6], blade: [0.8, -0.6], tw: 3, brow: -1, wz: 'behind', reach: 16, tail: [-1, 0] },
        { body: 8, hip: 6, shift: 3, lean: 3, head: [-2, 2], feet: [[-6, 4], 7], hand: [15, -2], far: [0.6, -3], blade: [0.62, -0.78], tw: 3, brow: -1, wz: 'behind', reach: 19, tail: [-1, 1] },
        { body: 9, hip: 7, shift: 3, lean: 3, head: [-2, 2], feet: [[-6, 6], 7], hand: [15, -2], far: [0.6, -3], blade: [0.7, -0.71], tw: 3, brow: -1, wz: 'behind', reach: 19, glint: true, tail: [0, 0] },
        { body: 2, hip: 2, shift: 1, lean: 1, feet: [[-7, 5], [7, 1]], hand: [0.6, -9.4], far: [0, -9.4], blade: [0.4, -0.92], brow: -1, mouth: 'open', wz: 'behind', reach: 17, tail: [0, -2] },
        { body: 10, hip: 8, lean: -1, head: [1, 2], feet: [[-10, 0, 3], [10, 0, -1]], hand: [4, 5.6], far: [-10, 5], blade: [-0.14, 0.99], brow: -1, mouth: 'wide', reach: 18, hair: [0, -2], tail: [1, -5] },
        { body: 11, hip: 8, shift: -1, lean: -5, head: [0, 3], feet: [[-10, 0, 3], [10, 0, -1]], hand: [-7, 4], far: [-12, 5], blade: [-0.9, 0.43], tw: -3, brow: -1, mouth: 'wide', reach: 20, hair: [1, 0], tail: [3, -3] },
        { body: 11, hip: 8, shift: -1, lean: -6, head: [1, 3], feet: [[-10, 0, 3], [10, 0, -1]], hand: [-9, 0], far: [-4, 6], blade: [-0.97, -0.24], tw: -3, brow: -1, reach: 18, hair: [-1, 0], tail: [1, 0] },
        { body: 10, hip: 7, shift: -1, lean: -5, head: [1, 2], feet: [[-10, 0, 3], [9, 0, 0]], hand: [-7, 4], far: [0, 7], blade: [-0.94, 0.34], tw: -2, brow: -1, reach: 16, tail: [0, 0] },
        { body: 6, hip: 5, shift: -1, lean: -2, head: [0, 1], feet: [-7, 7], hand: [-2.6, 6.8], far: [0.6, 7.4], blade: [-0.6, 0.8], brow: -1, reach: 12, tail: [0, 0] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }] },
      spin: { ms: [75, 75, 50, 50, 50, 50, 80, 120], hit: 2, rigs: turn('down', [
        { tuck: true, body: 6, hip: 5, shift: 1, lean: 2, head: [0, 1], feet: [-5, 6], hand: [6, 4], far: [0.2, 6], blade: [0.8, 0.6], tw: 3, brow: -1, reach: 12, tail: [-1, 0] },
        { body: 9, hip: 7, shift: 1, lean: 2, head: [-1, 2], feet: [-8, 8], hand: [12, 3], far: [0.6, 5], blade: [0.98, 0.17], tw: 3, brow: -1, reach: 17, hair: [-1, 0], tail: [-2, 0] }], [
        { body: 8, hip: 6, lean: -1, head: [0, 1], feet: [-8, 8], hand: [-2.6, 6.8], far: [1, 6.6], blade: [-0.7, 0.71], brow: -1, reach: 13, hair: [-1, 0], tail: [-2, 1] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }]) },
      thrust: { ms: [40, 60, 50, 50, 60, 70, 120], hit: 2, rigs: [
        { tuck: true, body: 7, hip: 5, shift: -1, lean: -1, head: [0, 1], feet: [-5, 5], hand: [-1.4, 3], far: [0.2, 6], blade: [0.2, 0.98], tw: -2, brow: -1, reach: 11, tail: [0, 0] },
        { tuck: true, body: 9, hip: 7, shift: -1, lean: -2, head: [0, 2], feet: [[-6, 2, -2], [6, 0, 2]], hand: [-1.4, 0.6], far: [0.2, 5], blade: [0.25, 0.97], tw: -3, brow: -1, reach: 11, tail: [0, 1] },
        { body: 8, hip: 6, lean: 2, head: [0, 2], feet: [[-5, 5, -3], [5, 0, 2]], hand: [6, 6.4], far: [1, 5.6], blade: [0.04, 1], tw: 3, brow: -1, mouth: 'wide', reach: 16, hair: [0, -2], tail: [0, -6] },
        { body: 9, hip: 7, lean: 2, head: [0, 2], feet: [[-6, 0, 3], [5, 5, -3]], hand: [6, 6], far: [1, 5.6], blade: [0.04, 1], tw: 3, brow: -1, mouth: 'wide', reach: 15, hair: [0, -1], tail: [1, -5] },
        { body: 10, hip: 8, lean: 1, head: [0, 3], feet: [[-8, 0, 2], [8, 0, -1]], hand: [5.4, 6], far: [1, 6.6], blade: [0, 1], tw: 2, brow: -1, reach: 12, hair: [0, 1], tail: [0, 0] },
        { body: 8, hip: 6, head: [0, 1], feet: [[-6, 0, 1], 6], hand: [1, 6.6], far: [0.6, 7], blade: [-0.3, 0.95], brow: -1, reach: 12, tail: [0, 1] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }] },
      // meluncur rendah: wajah, kaki, dan pedang terbaca di tiap frame (berguling ke arah kamera hanya terlihat seperti bola); lengan tetap rapat, terbuka hanya saat memukul (Han)
      dodge: { ms: [40, 40, 40, 40, 60, 40, 60], move: 5, rigs: [
        { tuck: true, body: 8, hip: 6, lean: -2, head: [0, 2], feet: [[-6, 0], [5, 4, -1]], hand: [-2, 6.6], far: [0.4, 6], blade: [-0.6, 0.8], tw: -2, brow: -1, reach: 13, tail: [0, -1] },
        { tuck: true, body: 9, hip: 7, lean: 2, head: [1, 2], feet: [[-6, 1, -2], [5, 1, 5]], hand: [-1.8, 4.4], far: [0.2, 4], blade: [-0.88, 0.48], tw: 2, brow: -1, mouth: 'open', reach: 12, hair: [0, -1], tail: [-1, -5] },
        { tuck: true, body: 11, hip: 9, lean: 4, head: [2, 1], feet: [[-8, 0, -2], [6, 0, 6]], hand: [-2.2, 2.4], far: [0.2, 3], blade: [-0.98, 0.17], tw: 3, brow: -1, mouth: 'open', reach: 12, hair: [0, -1], tail: [-2, -5] },
        { tuck: true, body: 11, hip: 9, lean: 4, head: [2, 2], feet: [[-9, 0, -2], [6, 0, 6]], hand: [-2.2, 2.2], far: [0.2, 3.4], blade: [-0.99, 0.1], tw: 3, brow: -1, reach: 12, hair: [-1, -1], tail: [-2, -4] },
        { tuck: true, body: 10, hip: 8, lean: 2, head: [1, 2], feet: [[-8, 0, -1], [7, 0, 4]], hand: [-1.8, 4], far: [0.2, 5.4], blade: [-0.88, 0.48], tw: 2, brow: -1, reach: 12, tail: [-1, -2] },
        { tuck: true, body: 8, hip: 6, lean: 0, head: [0, 2], feet: [-7, [7, 0, 1]], hand: [-1.4, 7.4], far: [0.2, 7], blade: [-0.6, 0.8], brow: -1, reach: 12, hair: [0, 1], tail: [0, 1] },
        { tuck: true, body: 5, hip: 4, lean: -1, head: [0, 1], feet: [-6, 6], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], brow: -1, tw: 1 }] },
      parry: { ms: [40, 60, 80, 60, 80, 80, 80], parts: { window: 3, recover: 4 }, rigs: [
        { tuck: true, body: 5, hip: 4, head: [0, 1], feet: [-5, 5], hand: [-2.4, 3], far: [0.2, 5], blade: [-0.8, -0.6], brow: -1, reach: 14, tail: [0, 0] },
        { tuck: true, body: 7, hip: 5, head: [0, 1], feet: [[-7, 0, 1], 7], hand: [-3.6, 1], far: [0.2, 3], blade: [-0.14, -0.99], brow: -1, reach: 20, glint: true, hair: [0, 0], tail: [0, -1] },
        { tuck: true, body: 8, hip: 6, head: [0, 0], feet: [[-7, 0, 1], 7], hand: [-3.6, 0.4], far: [0.2, 3], blade: [-0.1, -0.99], brow: -1, reach: 20, hair: [0, 1], tail: [0, -2] },
        { tuck: true, body: 8, hip: 6, lean: -2, head: [0, 2], feet: [[-7, 0, 2], 7], hand: [-2.4, 4.4], far: [0.2, 5], blade: [-0.94, 0.34], tw: -2, brow: -1, mouth: 'open', reach: 14, tail: [1, -2] },
        { tuck: true, body: 9, hip: 7, lean: -2, head: [0, 2], feet: [[-7, 0, 1], 7], hand: [-1.4, 6.8], far: [0.3, 7], blade: [-0.4, 0.92], tw: -2, brow: -1, reach: 11, hair: [0, 1], tail: [0, -3] },
        { tuck: true, body: 6, hip: 5, lean: -1, head: [0, 1], feet: [-6, 6], hand: [-1.2, 7.6], far: [0.2, 7.6], blade: [-0.3, 0.95], brow: -1, reach: 12, tail: [0, -1] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], blade: [-0.5, 0.87], reach: 12, tail: [0, 0] }] },
      cast: { ms: [50, 60, 60, 80, 70, 60, 60, 60], parts: { windup: 4, recover: 4 }, rigs: [
        { tuck: true, body: 5, hip: 4, head: [0, 1], feet: [-5, 5], hand: [-1.4, 7], far: [0.2, 4], blade: [-0.6, 0.8], tw: 1, brow: -1, reach: 12, tail: [0, 0] },
        { tuck: true, body: 7, hip: 5, lean: -1, head: [0, 1], feet: [-6, 6], hand: [-2, 6.4], far: [1, 0.6], blade: [-0.8, 0.6], tw: 2, brow: -1, reach: 13, tail: [0, -1] },
        { body: 2, hip: 2, lean: -2, head: [-1, 0], feet: [-6, [6, 2]], hand: [-3, 7], far: [4, -6], blade: [-0.9, 0.44], tw: 3, brow: -1, mouth: 'open', reach: 14, hair: [0, 1], tail: [0, 2] },
        { body: 0, hip: 1, shift: -1, lean: -2, head: [-1, 0], feet: [-6, [6, 5]], hand: [-4, 6.6], far: [4, -9.6], blade: [-0.96, 0.28], tw: 3, brow: -1, mouth: 'open', reach: 15, hair: [0, -1], tail: [-1, 1] },
        { body: 9, hip: 7, shift: 1, lean: 2, head: [0, 2], feet: [[-9, 0, -1], [8, 0, 3]], hand: [-8, 1], far: [4.4, 7], blade: [-0.9, -0.44], tw: -3, brow: -1, mouth: 'wide', reach: 17, hair: [0, -2], tail: [1, -5] },
        { body: 9, hip: 7, shift: 1, lean: 2, head: [0, 3], feet: [[-9, 0, -1], [8, 0, 3]], hand: [-7.6, 3], far: [4, 7.8], blade: [-0.97, -0.24], tw: -3, brow: -1, mouth: 'open', reach: 16, hair: [0, 1], tail: [1, -1] },
        { body: 7, hip: 5, lean: 1, head: [0, 1], feet: [-7, [7, 0, 1]], hand: [-3, 6.8], far: [-0.4, 7.4], blade: [-0.8, 0.6], tw: -1, brow: -1, reach: 12, tail: [0, -1] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], blade: [-0.5, 0.87], reach: 12, tail: [0, 0] }] },
      hurt: { ms: [50, 50, 70, 80], parts: { play: 4 }, rigs: [
        { tuck: true, body: 3, hip: 3, lean: 2, head: [1, -2], feet: [[-5, 1], 5], hand: [-1.6, 5.4], far: [0.4, 5], blade: [-0.7, 0.71], tw: 2, eyes: 'hurt', mouth: 'wide', reach: 12, hair: [-1, 1], tail: [-1, -1] },
        { tuck: true, body: 6, hip: 5, shift: 1, lean: 3, head: [1, -1], feet: [[-6, 3], [7, 0, -2]], hand: [-1.8, 5], far: [0.4, 4.6], blade: [-0.86, 0.5], tw: 3, eyes: 'hurt', mouth: 'wide', reach: 12, hair: [-1, 0], tail: [-2, -1] },
        { tuck: true, body: 8, hip: 6, lean: -1, head: [-1, 2], feet: [-6, 7], hand: [-1.4, 6.8], far: [0.2, 6.4], blade: [-0.6, 0.8], tw: -1, eyes: 'hurt', mouth: 'o', reach: 12, hair: [1, 1], tail: [1, -2] },
        { tuck: true, body: 5, hip: 4, head: [0, 1], feet: [-5, 5], hand: [-1.2, 7.6], far: [0.2, 7.4], blade: [-0.5, 0.87], brow: -1, reach: 12, tail: [0, 0] }] },
      die: { ms: [70, 90, 110, 130, 140, 80, 60, 80, 140], parts: { play: 9 }, hold: true, rigs: [
        { tuck: true, body: 3, hip: 3, lean: 2, head: [1, -2], feet: [[-5, 1], 5], hand: [-1.6, 5.4], far: [0.4, 5], blade: [-0.7, 0.71], tw: 2, eyes: 'hurt', mouth: 'wide', reach: 12, hair: [-1, 1], tail: [-1, -1] },
        { tuck: true, body: 7, hip: 5, shift: 1, lean: 3, head: [2, 0], feet: [[-6, 3], [8, 0, -2]], hand: [-1.8, 5.6], far: [0.6, 5], blade: [-0.6, 0.8], tw: 3, eyes: 'hurt', mouth: 'wide', reach: 11, hair: [-1, 0], tail: [-2, -1] },
        { tuck: true, body: 10, hip: 8, lean: -1, head: [-1, 2], feet: [-6, 7], hand: [-1.6, 3.4], far: [0.2, 6], blade: [-0.2, 0.98], tw: -1, eyes: 'hurt', mouth: 'open', reach: 11, hair: [1, -1], tail: [1, -4] },
        { tuck: true, body: 13, hip: 10, lean: -2, head: [-1, 2], feet: [-7, 7], hand: [-2, -0.4], far: [0.2, 5], blade: [-0.12, 0.99], tw: -2, eyes: 'hurt', brow: -1, reach: 12, hair: [0, 1], tail: [0, -6] },
        { tuck: true, body: 13, hip: 10, lean: -4, head: [-2, 4], feet: [-7, 7], hand: [-2, -0.2], far: [0.2, 6], blade: [-0.24, 0.97], tw: -3, eyes: 'blink', brow: -1, reach: 12, hair: [-1, 1], tail: [0, -6] },
        { tuck: true, body: 12, hip: 10, lean: -4, head: [-2, 3], feet: [-6, 6], hand: [-3, 0], far: [0.2, 6], blade: [-0.8, -0.6], tw: -3, eyes: 'blink', mouth: 'open', reach: 12, spin: 26, hair: [2, 0], tail: [2, -1] },
        { body: 4, hip: 3, lean: -1, head: [-1, 1], feet: [-3, 4], hand: [-3, -8], far: [0.4, 9.2], blade: [-0.1, -0.99], eyes: 'ko', mouth: 'open', reach: 13, spin: 78, hair: [2, 0], tail: [2, 0] },
        { body: 4, hip: 3, lean: -1, head: [-1, 1], feet: [-3, 5], hand: [-3, -8], far: [1.6, 9], blade: [-0.16, -0.99], eyes: 'ko', reach: 13, spin: 84, air: 2, hair: [-1, 0], tail: [0, 1] },
        { body: 4, hip: 3, lean: -1, head: [-1, 1], feet: [-3, 4], hand: [-3, -8], far: [0.4, 9.2], blade: [0, -1], eyes: 'ko', reach: 13, spin: 90, tail: [0, 0] }] }
    },
    // dari belakang: ditulis dengan tangan pedang di kiri seperti `down`, lalu frontRig mencerminkannya (tangan kanan = kanan layar)
    up: {
      // diam dan jalan hadap bawah/atas: lengan rapat ke badan dan pedang ke bawah (catatan Han); awal dan akhir gerakan lain kembali ke sini
      idle: { ms: [160, 120, 160, 160, 120, 160], loop: true, rigs: [
        { tuck: true, body: 3, hip: 2, feet: [-4, 4], hand: [-1.2, 8.2], far: [0.2, 8], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 2, hip: 2, head: [0, 1], feet: [-4, 4], hand: [-1.2, 8.2], far: [0.2, 8], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 1, hip: 1, head: [0, 1], feet: [-4, 4], hand: [-1.2, 8.4], far: [0.2, 8.2], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 1, hip: 1, feet: [-4, 4], hand: [-1.2, 8.6], far: [0.2, 8.4], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 2, hip: 1, head: [0, -1], feet: [-4, 4], hand: [-1.2, 8.4], far: [0.2, 8.2], blade: [-0.46, 0.89], reach: 12 },
        { tuck: true, body: 3, hip: 2, head: [0, -1], feet: [-4, 4], hand: [-1.2, 8.2], far: [0.2, 8], blade: [-0.46, 0.89], reach: 12 }] },
      run: { ms: STRIDE_MS, loop: true, rigs: stride('up') },
      light1: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { tuck: true, body: 6, hip: 5, shift: 2, lean: 3, head: [-1, 1], feet: [-6, [6, 0, 2]], hand: [9, 4], far: [0.2, 6.6], blade: [0.7, 0.71], tw: 3, reach: 12, tail: [-1, 0] },
        { body: 7, hip: 5, shift: 1, lean: 2, head: [0, 1], feet: [[-6, 0, 2], [7, 1, -1]], hand: [14, -1], far: [6, 4], blade: [0.95, -0.3], tw: 2, reach: 17, tail: [-1, 1] },
        { body: 8, hip: 6, shift: -1, lean: -1, head: [0, 0], feet: [[-8, 0, 2], [9, 0, -2]], hand: [-6.6, -7], far: [6, 3], blade: [-0.3, -0.95], tw: 0, reach: 19, hair: [1, 1], tail: [2, 2] },
        { body: 8, hip: 6, shift: -1, lean: -4, head: [0, 0], feet: [[-8, 0, 2], [9, 0, -2]], hand: [-8, -3], far: [7, 0], blade: [-0.92, -0.38], tw: -3, reach: 19, hair: [1, 0], tail: [3, 1] },
        { body: 8, hip: 6, shift: -1, lean: -5, head: [1, 1], feet: [[-8, 0, 2], [9, 0, -2]], hand: [-9, 2], far: [6, 3], blade: [-0.98, 0.2], tw: -3, reach: 16, hair: [-1, 0], tail: [1, 0] },
        { body: 7, hip: 5, shift: -1, lean: -4, head: [1, 1], feet: [[-7, 0, 1], [8, 0, -1]], hand: [-4, 6.6], far: [1, 7], reach: 13, blade: [-0.7, 0.71], tw: -2, tail: [0, 0] },
        { tuck: true, body: 7, hip: 5, shift: -1, lean: -3, head: [1, 1], feet: [-6, 7], hand: [-1.2, 7.8], far: [0.2, 7.6], blade: [-0.5, 0.87], tw: -2, reach: 12, tail: [0, 0] }] },
      light2: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { tuck: true, body: 9, hip: 7, shift: -1, lean: -3, head: [1, 2], feet: [-7, 7], hand: [-1.6, 7.4], far: [0.2, 7.6], blade: [-0.5, 0.87], tw: -2, reach: 12, tail: [0, 0] },
        { body: 8, hip: 6, lean: -2, head: [0, 2], feet: [-7, [7, 1, -2]], hand: [-9, 2], far: [5, 5], blade: [-0.95, -0.3], tw: -1, reach: 16, tail: [0, 1] },
        { body: 0, hip: 0, shift: 1, lean: 1, head: [0, -1], feet: [-5, [6, 0, -2]], hand: [8, -8], far: [6, 5], blade: [0.5, -0.87], tw: 1, reach: 20, hair: [0, 1], tail: [-1, 3] },
        { body: -4, hip: -3, shift: 1, lean: 2, head: [-1, -1], feet: [[-5, 3], [5, 1, -1]], hand: [16, -5], far: [6, 6], blade: [0.87, -0.5], tw: 3, reach: 19, hair: [0, 1], tail: [-1, 4] },
        { body: -4, hip: -3, shift: 1, lean: 2, head: [-1, -1], feet: [[-5, 2], [5, 1, -1]], hand: [16, -8], far: [5, 6.4], blade: [0.4, -0.92], tw: 3, reach: 18, tail: [0, 2] },
        { tuck: true, body: -1, hip: 0, shift: 1, lean: 1, head: [-1, 0], feet: [-5, 6], hand: [4, 3.4], far: [0.2, 7], blade: [-0.5, 0.87], tw: 3, reach: 13, hair: [0, -1], tail: [0, -1] },
        { tuck: true, body: 1, hip: 1, lean: 0, feet: [-6, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], blade: [-0.5, 0.87], tw: 2, reach: 12, tail: [0, 0] }] },
      light3: { ms: [60, 60, 40, 60, 60, 80, 80, 60], hit: 2, rigs: [
        { tuck: true, body: 6, hip: 5, lean: -1, head: [0, 1], feet: [-7, 6], hand: [1, 3], far: [-4, 4], blade: [-0.8, -0.6], reach: 14, tail: [0, 1] },
        { body: -7, hip: -8, head: [0, -1], feet: [[-6, 9], [6, 11]], hand: [1, -10], far: [-1, -10], blade: [0.14, -0.99], over: true, reach: 17, tail: [0, -2] },
        { body: 7, hip: 6, lean: -1, head: [1, -1], feet: [[-9, 0, -1], [9, 0, 2]], hand: [-7, -6.6], far: [-9, -7], blade: [-0.24, -0.97], reach: 20, hair: [0, -1], tail: [0, 4] },
        { body: 10, hip: 8, lean: -1, head: [1, 0], feet: [[-10, 0, -1], [10, 0, 2]], hand: [-7.4, -5], far: [-9, -6], blade: [-0.3, -0.95], reach: 18, hair: [0, 1], tail: [0, 2] },
        { body: 10, hip: 8, lean: -1, head: [1, 0], feet: [[-10, 0, -1], [10, 0, 2]], hand: [-7.4, -4.8], far: [-9, -6], blade: [-0.34, -0.94], reach: 17, tail: [0, 0] },
        { body: 8, hip: 7, lean: -1, head: [0, 0], feet: [[-9, 0, -1], [9, 0, 1]], hand: [-7.4, -2], far: [3, 4], blade: [-0.5, -0.87], reach: 15, tail: [0, 0] },
        { tuck: true, body: 5, hip: 4, lean: -1, feet: [-7, 6], hand: [-2, 7.4], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87] },
        { tuck: true, body: 4, hip: 3, lean: -1, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tw: 1 }] },
      heavy: { ms: [60, 70, 70, 90, 60, 40, 60, 70, 90, 100, 90], hit: 5, rigs: [
        { tuck: true, body: 5, hip: 4, shift: 1, lean: 1, feet: [-5, 5], hand: [6, 2], far: [0.2, 5], blade: [0.85, -0.5], tw: 2, reach: 12, tail: [0, 0] },
        { body: 6, hip: 5, shift: 2, lean: 2, feet: [[-6, 1], 7], hand: [13, -4], far: [0, -4], blade: [0.1, 0.99], tw: 3, over: true, wz: 'front', reach: 14, tail: [-1, 0] },
        { body: 8, hip: 6, shift: 3, lean: 3, head: [-1, 1], feet: [[-6, 4], 7], hand: [13, -5], far: [0, -6], blade: [-0.5, 0.87], tw: 3, over: true, wz: 'front', reach: 18, tail: [-1, 1] },
        { body: 9, hip: 7, shift: 3, lean: 3, head: [-1, 1], feet: [[-6, 6], 7], hand: [13, -5], far: [0, -6], blade: [-0.6, 0.8], tw: 3, over: true, wz: 'front', reach: 18, glint: true, tail: [0, 0] },
        { body: 2, hip: 2, shift: 1, lean: 1, head: [0, -1], feet: [[-7, 5], [7, 1]], hand: [9, -9], far: [-5, -9], blade: [0.4, -0.92], over: true, reach: 17, tail: [0, -2] },
        { body: 9, hip: 7, lean: -1, head: [1, 0], feet: [[-10, 0, 2], [10, 0, -2]], hand: [-5, -7], far: [-12, -7], blade: [-0.2, -0.98], reach: 20, hair: [0, -1], tail: [1, 4] },
        { body: 10, hip: 8, shift: -1, lean: -4, head: [1, 1], feet: [[-10, 0, 2], [10, 0, -2]], hand: [-9, -3], far: [-9, 0], blade: [-0.9, -0.43], tw: -3, reach: 20, hair: [1, 0], tail: [3, 2] },
        { body: 10, hip: 8, shift: -1, lean: -5, head: [1, 1], feet: [[-10, 0, 2], [10, 0, -2]], hand: [-9, 2], far: [-2, 6], blade: [-0.98, 0.2], tw: -3, reach: 18, hair: [-1, 0], tail: [1, 0] },
        { body: 9, hip: 7, shift: -1, lean: -4, head: [1, 1], feet: [[-10, 0, 2], [9, 0, -2]], hand: [-7, 4], far: [0, 7], blade: [-0.9, 0.43], tw: -2, reach: 16, tail: [0, 0] },
        { body: 6, hip: 5, shift: -1, lean: -2, head: [0, 1], feet: [-7, 7], hand: [-2.6, 6.8], far: [0.6, 7.4], blade: [-0.6, 0.8], reach: 12, tail: [0, 0] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }] },
      spin: { ms: [75, 75, 50, 50, 50, 50, 80, 120], hit: 2, rigs: turn('up', [
        { tuck: true, body: 6, hip: 5, shift: 1, lean: 2, head: [0, 1], feet: [-5, 6], hand: [6, 4], far: [0.2, 6], blade: [0.8, 0.6], tw: 3, reach: 12, tail: [-1, 0] },
        { body: 9, hip: 7, shift: 1, lean: 2, head: [-1, 2], feet: [-8, 8], hand: [12, 3], far: [0.6, 5], blade: [0.98, 0.17], tw: 3, reach: 17, hair: [-1, 0], tail: [-2, 0] }], [
        { body: 8, hip: 6, lean: -1, head: [0, 1], feet: [-8, 8], hand: [-2.6, 6.8], far: [1, 6.6], blade: [-0.7, 0.71], reach: 13, hair: [-1, 0], tail: [-2, 1] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }]) },
      thrust: { ms: [40, 60, 50, 50, 60, 70, 120], hit: 2, rigs: [
        { tuck: true, body: 7, hip: 5, shift: -1, lean: -1, feet: [-5, 5], hand: [-2, 3], far: [0.2, 6], blade: [-0.3, -0.95], tw: -2, wz: 'front', reach: 11, tail: [0, 0] },
        { tuck: true, body: 9, hip: 7, shift: -1, lean: -1, head: [0, 1], feet: [[-6, 2, 1], [6, 0, -2]], hand: [-3, 4], far: [0.2, 5], blade: [-0.2, -0.98], tw: -3, wz: 'front', reach: 11, tail: [0, 1] },
        { body: 7, hip: 6, lean: 1, head: [1, 0], feet: [[-4, 4, 3], [5, 0, -2]], hand: [-3.6, -4], far: [1, 6], blade: [0.05, -1], tw: 2, wz: 'front', reach: 18, hair: [0, 2], tail: [0, 5] },
        { body: 8, hip: 6, lean: 1, head: [1, 0], feet: [[-5, 0, -3], [4, 4, 3]], hand: [-3.6, -5], far: [1, 6], blade: [0.05, -1], tw: 2, wz: 'front', reach: 18, hair: [0, 1], tail: [1, 4] },
        { body: 9, hip: 7, lean: 0, head: [1, 1], feet: [[-7, 0, 2], [7, 0, -2]], hand: [-3.6, -5], far: [1, 6.6], blade: [0.05, -1], tw: 1, wz: 'front', reach: 16, hair: [0, -1], tail: [0, 1] },
        { body: 7, hip: 6, feet: [[-6, 0, 1], [6, 0, -1]], hand: [-3.4, 3], far: [0.6, 7], blade: [-0.94, 0.34], wz: 'front', reach: 12, tail: [0, 0] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }] },
      dodge: { ms: [40, 40, 40, 40, 60, 40, 60], move: 5, rigs: [
        { tuck: true, body: 8, hip: 6, lean: -2, head: [0, 1], feet: [[-6, 0], [5, 4, 2]], hand: [-2, 6.6], far: [0.4, 6], blade: [-0.6, 0.8], tw: -2, reach: 13, tail: [0, 1] },
        { tuck: true, body: 9, hip: 7, lean: 2, head: [1, -1], feet: [[-6, 0, 3], [6, 2, -3]], hand: [-1.8, 4.6], far: [0.2, 4], blade: [-0.88, 0.48], tw: 2, reach: 12, hair: [0, 1], tail: [-1, 4] },
        { tuck: true, body: 11, hip: 9, lean: 4, head: [2, -1], feet: [[-8, 0, 4], [6, 1, -3]], hand: [-2.2, 2.6], far: [0.2, 3], blade: [-0.98, 0.17], tw: 3, reach: 12, hair: [0, 1], tail: [-2, 4] },
        { tuck: true, body: 11, hip: 9, lean: 4, head: [2, 0], feet: [[-9, 0, 4], [6, 0, -3]], hand: [-2.2, 2.4], far: [0.2, 3.4], blade: [-0.99, 0.1], tw: 3, reach: 12, hair: [-1, 1], tail: [-2, 3] },
        { tuck: true, body: 10, hip: 8, lean: 2, head: [1, 0], feet: [[-8, 0, 3], [7, 0, -2]], hand: [-1.8, 4.4], far: [0.2, 5.4], blade: [-0.88, 0.48], tw: 2, reach: 12, tail: [-1, 1] },
        { tuck: true, body: 8, hip: 6, lean: 0, head: [0, 1], feet: [-7, 7], hand: [-1.4, 7.4], far: [0.2, 7], blade: [-0.6, 0.8], reach: 12, hair: [0, 1], tail: [0, 0] },
        { tuck: true, body: 5, hip: 4, lean: -1, feet: [-6, 6], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tw: 1 }] },
      parry: { ms: [40, 60, 80, 60, 80, 80, 80], parts: { window: 3, recover: 4 }, rigs: [
        { tuck: true, body: 5, hip: 4, head: [0, 0], feet: [-5, 5], hand: [-2, 3], far: [0.2, 5], blade: [-0.8, -0.6], wz: 'behind', reach: 14, tail: [0, 0] },
        { tuck: true, body: 7, hip: 5, head: [0, 0], feet: [-7, [7, 0, -1]], hand: [-3, 1], far: [0.2, 3], blade: [-0.16, -0.99], wz: 'behind', reach: 20, glint: true, tail: [0, -1] },
        { tuck: true, body: 8, hip: 6, head: [0, 1], feet: [-7, [7, 0, -1]], hand: [-3, 0.4], far: [0.2, 3], blade: [-0.12, -0.99], wz: 'behind', reach: 20, hair: [0, 1], tail: [0, -2] },
        { tuck: true, body: 8, hip: 6, lean: -2, head: [0, -1], feet: [-7, [7, 0, -2]], hand: [-3, 3.4], far: [0.2, 5], blade: [-0.86, -0.5], tw: -2, reach: 14, tail: [1, -2] },
        { tuck: true, body: 9, hip: 7, lean: -2, head: [0, 0], feet: [-7, [7, 0, -1]], hand: [-2, 6.6], far: [0.2, 7], blade: [-0.94, 0.34], tw: -2, reach: 12, hair: [0, 1], tail: [0, -3] },
        { tuck: true, body: 6, hip: 5, lean: -1, head: [0, 1], feet: [-6, 6], hand: [-1.4, 7.4], far: [0.2, 7.6], blade: [-0.7, 0.71], reach: 12, tail: [0, -1] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], blade: [-0.5, 0.87], reach: 12, tail: [0, 0] }] },
      cast: { ms: [50, 60, 60, 80, 70, 60, 60, 60], parts: { windup: 4, recover: 4 }, rigs: [
        { tuck: true, body: 5, hip: 4, head: [0, 1], feet: [-5, 5], hand: [-1.4, 7], far: [0.2, 6.6], blade: [-0.6, 0.8], tw: 1, reach: 12, tail: [0, 0] },
        { tuck: true, body: 7, hip: 5, lean: -1, head: [0, 1], feet: [-6, 6], hand: [-2, 6.6], far: [2, 6.6], blade: [-0.8, 0.6], tw: 2, reach: 13, tail: [0, -1] },
        { body: 3, hip: 3, lean: -2, head: [0, 1], feet: [-6, [6, 2]], hand: [-3, 7], far: [6, 0], blade: [-0.9, 0.44], tw: 3, reach: 14, hair: [0, 1], tail: [0, 2] },
        { body: 1, hip: 2, shift: -1, lean: -2, head: [0, 1], feet: [-6, [6, 5]], hand: [-4, 6.6], far: [6, -6], blade: [-0.96, 0.28], tw: 3, reach: 15, hair: [0, -1], tail: [-1, 1] },
        { body: 7, hip: 6, shift: 1, lean: 2, head: [-1, -1], feet: [[-9, 0, 2], [8, 0, -3]], hand: [-8, 3], far: [2.6, -10], blade: [-0.9, 0.44], tw: -3, reach: 17, hair: [0, 1], tail: [1, -2] },
        { body: 8, hip: 6, shift: 1, lean: 2, head: [-1, 0], feet: [[-9, 0, 2], [8, 0, -3]], hand: [-7.6, 4], far: [3, -8], blade: [-0.94, 0.34], tw: -3, reach: 16, hair: [0, 1], tail: [1, -2] },
        { body: 7, hip: 5, lean: 1, head: [0, 0], feet: [-7, [7, 0, -1]], hand: [-3, 6.8], far: [3, 3], blade: [-0.8, 0.6], tw: -1, reach: 12, tail: [0, -1] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], blade: [-0.5, 0.87], reach: 12, tail: [0, 0] }] },
      hurt: { ms: [50, 50, 70, 80], parts: { play: 4 }, rigs: [
        { tuck: true, body: 3, hip: 3, lean: 2, head: [1, 2], feet: [[-5, 1], 5], hand: [-1.6, 5.4], far: [0.4, 5], blade: [-0.7, 0.71], tw: 2, reach: 12, hair: [-1, -1], tail: [-1, -1] },
        { tuck: true, body: 6, hip: 5, shift: 1, lean: 3, head: [1, 2], feet: [[-6, 3], [7, 0, 1]], hand: [-1.8, 5], far: [0.4, 4.6], blade: [-0.86, 0.5], tw: 3, reach: 12, hair: [-1, 0], tail: [-2, -1] },
        { tuck: true, body: 8, hip: 6, lean: -1, head: [-1, 2], feet: [-6, 7], hand: [-1.4, 6.8], far: [0.2, 6.4], blade: [-0.6, 0.8], tw: -1, reach: 12, hair: [1, 1], tail: [1, -2] },
        { tuck: true, body: 5, hip: 4, head: [0, 1], feet: [-5, 5], hand: [-1.2, 7.6], far: [0.2, 7.4], blade: [-0.5, 0.87], reach: 12, tail: [0, 0] }] },
      die: { ms: [70, 90, 110, 130, 140, 80, 60, 80, 140], parts: { play: 9 }, hold: true, rigs: [
        { tuck: true, body: 3, hip: 3, lean: 2, head: [1, 2], feet: [[-5, 1], 5], hand: [-1.6, 5.4], far: [0.4, 5], blade: [-0.7, 0.71], tw: 2, reach: 12, hair: [-1, -1], tail: [-1, -1] },
        { tuck: true, body: 7, hip: 5, shift: 1, lean: 3, head: [2, 0], feet: [[-6, 3], [8, 0, 1]], hand: [-1.8, 5.6], far: [0.6, 5], blade: [-0.6, 0.8], tw: 3, reach: 11, hair: [-1, 0], tail: [-2, -1] },
        { tuck: true, body: 10, hip: 8, lean: -1, head: [-1, 2], feet: [-6, 7], hand: [-1.6, 3.4], far: [0.2, 6], blade: [-0.2, 0.98], tw: -1, reach: 11, hair: [1, -1], tail: [1, -4] },
        { tuck: true, body: 13, hip: 10, lean: -2, head: [-1, 2], feet: [-7, 7], hand: [-2, -0.4], far: [0.2, 5], blade: [-0.12, 0.99], tw: -2, brow: -1, reach: 12, hair: [0, 1], tail: [0, -6] },
        { tuck: true, body: 13, hip: 10, lean: -4, head: [-2, 4], feet: [-7, 7], hand: [-2, -0.2], far: [0.2, 6], blade: [-0.24, 0.97], tw: -3, brow: -1, reach: 12, hair: [-1, 1], tail: [0, -6] },
        { tuck: true, body: 12, hip: 10, lean: -4, head: [-2, 3], feet: [-6, 6], hand: [-3, 0], far: [0.2, 6], blade: [-0.8, -0.6], tw: -3, reach: 12, spin: -26, hair: [2, 0], tail: [2, -1] },
        { body: 4, hip: 3, lean: -1, head: [-1, 1], feet: [-3, 4], hand: [-3, -8], far: [0.4, 9.2], blade: [-0.1, -0.99], reach: 13, spin: -78, hair: [2, 0], tail: [2, 0] },
        { body: 4, hip: 3, lean: -1, head: [-1, 1], feet: [-3, 5], hand: [-3, -8], far: [1.6, 9], blade: [-0.16, -0.99], reach: 13, spin: -84, air: 2, hair: [-1, 0], tail: [0, 1] },
        { body: 4, hip: 3, lean: -1, head: [-1, 1], feet: [-3, 4], hand: [-3, -8], far: [0.4, 9.2], blade: [0, -1], reach: 13, spin: -90, tail: [0, 0] }] }
    }
  };

  // sendi tengah: ruas sama panjang l, menekuk ke sisi `out` (tanda x)
  function mid(a, b, l, out) {
    var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.1, Math.hypot(dx, dy)), q = Math.sqrt(Math.max(0, l * l - d * d / 4));
    var nx = -dy / d, ny = dx / d; if (nx * out < 0) { nx = -nx; ny = -ny; }
    return [(a[0] + b[0]) / 2 + nx * q, (a[1] + b[1]) / 2 + ny * q];
  }
  // back = tampak belakang; seluruh x dicerminkan (m) supaya pedang tetap di tangan kanan
  function frontRig(q, back) {
    var m = back ? -1 : 1, sh = (q.shift || 0) * m, lean = (q.lean || 0) * m, tw = q.tw || 0, r = { arms: [], legs: [], sit: false, sway: 0, prop: null };
    [-1, 1].forEach(function (s0, i) {
      var s = s0 * m, f = q.feet[i], x = (f.length ? f[0] : f) * m, lift = f[1] || 0, hx = M.cx + s * 3.5, hy = M.hipY + 2 + q.hip, foot = [M.cx + x - sh, M.footY - lift + (f[2] || 0)];
      var near = (f[2] || 0) - lift * 0.6 > (q.feet[1 - i][2] || 0) - (q.feet[1 - i][1] || 0) * 0.6;
      r.legs.push({ who: i ? 'B' : 'A', near: near, pts: [[hx, hy], mid([hx, hy], foot, Math.min(5.2, Math.hypot(foot[0] - hx, foot[1] - hy) * 0.53 + (lift ? 0.5 : 0)), s), foot], foot: foot, lift: lift, dl: 0 });
    });
    r.legs.sort(function (a, b) { return a.near - b.near; });
    [-1, 1].forEach(function (s0, i) {
      var s = s0 * m, tuck = q.tuck, from = [M.cx + s * ((tuck ? 6.6 : 7.5) - Math.abs(tw) * 0.3) + sh + lean, M.shoulderY + q.body + (i ? -tw : tw) * 0.5], h = i ? q.far : q.hand, w = [from[0] + h[0] * m, from[1] + h[1]];
      // tuck: lengan rapat, siku lurus di bawah bahu, tangan naik di depan badan atau turun di sampingnya (dari belakang: terayun ke depan = tertutup badan)
      var elbow = tuck ? [from[0] + s * 0.3, from[1] + 4.2] : mid(from, w, 4.6, s);
      r.arms.push({ who: i ? 'L' : 'R', z: back ? (q.over ? 'over' : tuck && h[1] > 6 ? 'front' : 'back') : h[1] < -3 ? 'over' : 'front', pts: [from, elbow, w] });
    });
    r.hold = r.arms[0]; r.pads = [r.arms[0].pts[0], r.arms[1].pts[0]]; if (back) r.pads.reverse();
    r.shift = sh; r.lean = lean; r.head = [(q.head || [0, 0])[0] * m, (q.head || [0, 0])[1]]; r.blade = [q.blade[0] * m, q.blade[1]];
    r.hair = [(q.hair || [0, 0])[0] * m, (q.hair || [0, 0])[1]]; r.tail = [(q.tail || [0, 0])[0] * m, (q.tail || [0, 0])[1]];
    return r;
  }

  // satu frame untuk character.js: { M, dir (tampak yang digambar), rig, reach, count }
  function frame(cls, pose, dir, f) {
    var side = dir === 'left' || dir === 'right', T = cls === 'warrior' && WARRIOR[side ? 'side' : dir], P = T && T[pose];
    if (!P) throw new Error('no real-time frames: ' + cls + ' ' + pose + ' ' + dir);
    f = f % P.ms.length;
    // satu frame boleh memakai tampak lain (tebas putar); hadap kiri = cermin hadap kanan
    var q = P.rigs[f];
    if (q.view) { dir = dir === 'left' && (q.view === 'left' || q.view === 'right') ? (q.view === 'left' ? 'right' : 'left') : q.view; side = dir === 'left' || dir === 'right'; }
    var r = side ? SE.Poses.battleRig(M, P2B(P), dir, f) : frontRig(q, dir === 'up');
    if (!side) { r.body = q.body; r.hipDy = q.hip; r.tilt = 0; r.eyes = q.eyes || 'open'; r.mouth = q.mouth || 'closed'; r.brow = q.brow || 0; r.draw = {}; }
    else { r.hair = q.hair || [0, 0]; r.tail = q.tail || [0, 0]; }
    r.wz = q.wz; r.grim = q.brow < 0; r.spin = q.spin; r.air = q.air || 0; r.glint = q.glint;
    return { M: M, dir: dir, rig: r, reach: q.reach || REACH, count: P.ms.length };
  }
  function P2B(P) { return { frames: P.ms, rigs: P.rigs }; }

  // ujung flanel di bawah zirah: bagian baju sendiri, tertinggal dari gerak badan (rig.tail = geser ujungnya)
  function tails(cv, V, rig) {
    var t = M.torso, y = M.hipY + 1, d = rig.tail, o = { hi: 'l', sh: 'br' };
    if (V.side) { var x = M.torsoSide.x + M.torsoSide.w - 4; cv.commit(cv.mask().poly([[x, y - 1], [x + 4.4, y - 1], [x + 5.4 + d[0], y + 5 + d[1]], [x + 1.6 + d[0], y + 5.6 + d[1]]]), 'top', o); return; }
    if (V.back) { cv.commit(cv.mask().poly([[t.x, y - 1], [t.x + t.w, y - 1], [t.x + t.w + 0.4 + d[0] * 0.6, y + 2.6 + d[1] * 0.5], [M.cx + d[0] * 0.6, y + 1.2 + d[1] * 0.3], [t.x - 0.4 + d[0] * 0.6, y + 2.6 + d[1] * 0.5]]), 'top', { hi: 'none', sh: 'br' }); return; }
    [-1, 1].forEach(function (s) { var x = M.cx + s * (t.w / 2 - 1); cv.commit(cv.mask().poly([[x - 1.8, y - 1], [x + 1.8, y - 1], [x + s * 1.6 + 1.6 + d[0], y + 5 + d[1]], [x + s * 1.6 - 1.4 + d[0], y + 5 + d[1]]]), 'top', o); });
  }

  // putar gambar (bahan + tingkat, sebelum garis luar) di tengah kotaknya, lalu turunkan sampai piksel terbawah di lantai: garis tetap 1 px
  function settle(cv, deg, air, floor, flip) {
    var w = cv.w, h = cv.h, x0 = w, x1 = 0, y0 = h, y1 = 0, x, y, i;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (cv.m[y * w + x] >= 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = (flip ? 1 : -1) * deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), low = 0;
    var m = cv.m.slice(), l = cv.l.slice(), p = cv.p.slice(), at = new Int32Array(w * h).fill(-1);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var dx = x - cx, dy = y - cy, u = Math.round(cx + c * dx + s * dy), v = Math.round(cy - s * dx + c * dy);
      if (u >= 0 && v >= 0 && u < w && v < h && m[v * w + u] >= 0) { at[y * w + x] = v * w + u; low = y; }
    }
    var d = floor - air - low;
    cv.m.fill(-1); cv.p.fill(-1);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = (y - d) * w + x; if (y - d >= 0 && y - d < h && at[i] >= 0) { var o = y * w + x, k = at[i]; cv.m[o] = m[k]; cv.l[o] = l[k]; cv.p[o] = p[k]; } }
  }

  /* ---------- Babi Hutan, tampak samping (menghadap kanan; kiri = cermin) ----------
     Warna dan ukuran sama dengan Foes (rancangan 48x32), tetapi badan bisa miring (pitch, + = depan turun), memanjang (len), kepala
     menunduk sendiri (nod), dan tiap kaki punya lutut. Bingkai 80x56, kaki di (40, 50).
     px/py badan; feet = [depan dekat, depan jauh, belakang dekat, belakang jauh], masing-masing x atau [x, angkat] dari tempatnya;
     fur = tinggi surai, tail/ear sudut, jaw buka mulut, tongue, eye open|glow|half|shut, belly = napas */
  var BW = 80, BH = 56, BX = 40, BY = 49;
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
      { px: 0, py: -1, pitch: -5, nod: -8, feet: [0, 1, 0, 0], fur: 1.2, ear: -6, tail: 30, eye: 'open' }] }
  };
  var BOAR_COL = { body: '#6e4a32', snout: '#c08a78', mane: '#33231c', tusk: '#f1e6cc', hoof: '#2e2228', eye: '#e0a040' };

  function boar(pose, dir, f) {
    var P = BOAR[pose]; if (!P) throw new Error('no real-time frames: boar ' + pose);
    var q = P.rigs[f % P.ms.length], cv = new SE.Canvas(BW, BH), len = q.len || 1, left = dir === 'left';
    cv.def('body', BOAR_COL.body, { tint: '#3b2448' });
    Object.keys(BOAR_COL).forEach(function (k) { if (k !== 'body') cv.def(k, BOAR_COL[k]); });
    cv.def('glow', '#ff5a3a').def('tongue', '#d8606a');
    cv.flip = left;
    var px = q.px || 0, py = q.py || 0;
    cv.groundShadow(left ? BW - 1 - (BX + px * 0.5) : BX + px * 0.5, BY + 1.3, 18 * len, 1.9, 84);
    // titik badan: dari tengah badan (rancangan 24,20 -> kaki 29), dipanjangkan lalu dimiringkan
    var a = q.pitch * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    function B(x, y) { var u = (x + 4) * len, v = y + 11; return [BX - 4 + px + u * ca - v * sa, BY + py - 11 + u * sa + v * ca]; }
    var N = B(3.5, -15), b = a + q.nod * Math.PI / 180, cb = Math.cos(b), sb = Math.sin(b);
    // kepala digambar dari pangkal leher (3.5,-15) dan menunduk sendiri; tidak menembus lantai
    var dip = Math.max(0, N[1] + 15 * sb + 9.5 * cb - BY);
    function H(x, y) { var u = x - 3.5, v = y + 15; return [N[0] + u * cb - v * sb, N[1] + u * sb + v * cb - dip]; }
    function all(fn, list) { return list.map(function (p) { return fn(p[0], p[1]); }); }
    function ground(mk) { mk.cut().rect(-20, BY + 1, BW + 40, BH); return mk.add(); }
    function leg(x, hy, ft, far, hind) {
      var fx = BX + x + (ft.length ? ft[0] : ft), up = ft[1] || 0, top = B(x, hy), foot = [fx, BY - up];
      var kn = mid([top[0], top[1]], foot, Math.max(4.6, Math.hypot(foot[0] - top[0], foot[1] - top[1]) / 2 + 0.25), hind ? 1 : -1);
      kn[1] = Math.min(kn[1], BY - 2);
      var dl = far ? -2 : -1;
      cv.commit(ground(cv.mask().seg(top[0], top[1], kn[0], kn[1], hind ? 5 : 4.2).seg(kn[0], kn[1], foot[0], foot[1] - 1, 3)), 'body', { hi: 'none', sh: 'r', dl: dl });
      cv.commit(ground(cv.mask().rect(fx - 1.5, BY - up - 1, 4, 2)), 'hoof', { lv: far ? 2 : 3 });
    }
    leg(8, -7, q.feet[1], true, false); leg(-9, -7, q.feet[3], true, true);
    // ekor
    var t0 = B(-17.5, -14), ta = q.tail * Math.PI / 180, t1 = [t0[0] - 3 * Math.cos(ta * 0.6), t0[1] - 3 * Math.sin(ta * 0.6)], t2 = [t1[0] - 2.6 * Math.cos(ta), t1[1] - 2.6 * Math.sin(ta)];
    cv.commit(cv.mask().path([t0, t1, t2], 1.2), 'body', { lv: 2 }); cv.dot(t2[0], t2[1], 'mane', 2);
    // surai di belakang badan: duri dari tengkuk ke punggung, tegak saat marah, rebah saat lelah
    for (var i = 0; i < 9; i++) {
      var u = 5 - i * 2.2, base = B(u, i < 5 ? -21 + i * 0.5 : -19 + (i - 5) * 0.9), hgt = (i < 4 ? 3.6 : 3 - (i - 4) * 0.25) * q.fur * (i % 2 ? 0.8 : 1), back = 1.6 + 1.2 / Math.max(0.5, q.fur);
      cv.commit(cv.mask().poly([[base[0] - 2, base[1] + 2.5], [base[0] + 1.8, base[1] + 2.5], [base[0] - back, base[1] - hgt]]), 'mane', { hi: 'none', sh: 'r' });
    }
    // badan: pinggul, perut, bahu
    var e1 = B(-10, -11), e2 = B(-4, -8.6), e3 = B(1, -13), bl = q.belly || 0;
    var bd = cv.mask().ell(e1[0], e1[1], 8.5 * len, 6.6).ell(e2[0], e2[1] + bl * 0.5, 9.5 * len, 4.9 + bl * 0.7).ell(e3[0], e3[1], 9 * len, 8.7);
    var pid = cv.commit(ground(bd), 'body', { hi: 'top', sh: 'br', deep: true });
    form(cv, pid);
    leg(-7, -7, q.feet[2], false, true); leg(10 - 3, -7, q.feet[0], false, false);
    // rahang bawah dan lidah lebih dulu, lalu kepala
    var jaw = q.jaw || 0;
    if (jaw) cv.commit(ground(cv.mask().poly(all(H, [[9, -7], [16, -6.4], [15.4, -4.4 + jaw], [11, -4.4 + jaw]]))), 'body', { lv: 2 });
    if (q.tongue) { var tg = H(15, -5.4 + jaw); cv.commit(ground(cv.mask().seg(tg[0], tg[1], tg[0] + 0.6, tg[1] + 1 + q.tongue, 1.8)), 'tongue', { hi: 'tl', sh: 'br', cast: false }); }
    var hc = H(6, -14.5);
    var hm = cv.mask().poly(all(H, [[5, -20], [9, -19], [12.5, -15.5], [15.5, -11.5], [17.5, -9.5], [17.5, -6], [14.5, -4.6], [10, -5.5], [6, -8], [3.5, -14]])).ell(hc[0] - 1, hc[1], 4.6, 6);
    form(cv, cv.commit(ground(hm), 'body', { hi: 'tl', sh: 'br' }));
    // telinga, moncong, mulut
    var ea = (q.ear || 0) * Math.PI / 180, e0 = H(5.8, -18.5), ed = [-0.25 * Math.cos(ea) - Math.sin(ea), -Math.cos(ea) + 0.25 * Math.sin(ea)];
    cv.commit(cv.mask().poly([[e0[0] - 2, e0[1] + 0.8], [e0[0] + 2.2, e0[1] + 1], [e0[0] + ed[0] * 6, e0[1] + ed[1] * 6]]), 'body', { hi: 'tl', sh: 'r' });
    var s0 = H(17, -10), s1 = H(17, -6.4);
    cv.commit(ground(cv.mask().seg(s0[0], s0[1] + 0.8, s1[0], s1[1] - 0.6, 3)), 'snout', { hi: 'tl', sh: 'br' });
    var ns = H(17.8, -8.6); cv.dot(ns[0], ns[1], 'snout', 1, true);
    for (var mx = 11; mx <= 15; mx++) { var mp = H(mx, -6); cv.dot(mp[0], mp[1], 'body', 1, true); }
    // taring lebih besar dari sprite lama supaya terbaca di 1x
    cv.commit(ground(cv.mask().path(all(H, [[11, -4.8], [13.4, -4.8], [14.8, -7.4], [14.4, -11]]), 1.5)), 'tusk', { hi: 'tl', sh: 'br', cast: false });
    // mata di bawah alis tebal
    var ey = H(9.4, -14.4), k = q.eye;
    if (k === 'shut') { cv.dot(ey[0] - 1, ey[1], 'mane', 1, true); cv.dot(ey[0], ey[1] + 1, 'mane', 1, true); cv.dot(ey[0] + 1, ey[1], 'mane', 1, true); }
    else if (k === 'half') { cv.hdots(ey[0] - 1, ey[0] + 1, ey[1], 'mane', 1, true); cv.dot(ey[0], ey[1] + 1, 'eye', 3, true); }
    else { var em = k === 'glow' ? 'glow' : 'eye'; cv.dot(ey[0], ey[1], em, 4, true); cv.dot(ey[0] + 1, ey[1], em, k === 'glow' ? 4 : 2, true); if (k === 'glow') cv.dot(ey[0] + 1, ey[1] + 1, em, 3, true); }
    if (k !== 'half') [8, 9, 10, 11, 11.8].forEach(function (x, j) { var p = H(x, -16.4 + j * 0.35); cv.dot(p[0], p[1], 'mane', 1, true); });
    var data = cv.render();
    return { w: BW, h: BH, data: data, anchor: { x: BX, y: BY + 1 }, snout: [left ? BW - 1 - Math.round(s0[0]) : Math.round(s0[0]), Math.round(s0[1])], palette: cv.palette(), oob: cv.oob, edge: !!cv.edgeTouch };
  }
  // sisi bawah dan kanan satu tingkat lebih gelap (cahaya kiri atas)
  function form(cv, pid) {
    var x, y, i, x0 = cv.w, x1 = 0, y0 = cv.h, y1 = 0;
    for (y = 0; y < cv.h; y++) for (x = 0; x < cv.w; x++) if (cv.p[y * cv.w + x] === pid) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) { i = y * cv.w + x; if (cv.p[i] === pid && cv.l[i] === 3 && (y - y0 > (y1 - y0) * 0.68 || (x - x0 > (x1 - x0) * 0.88 && y - y0 > (y1 - y0) * 0.3))) cv.l[i] = 2; }
  }

  /* ---------- sapuan pedang: lembar efek sendiri (format-animasi-realtime.md bagian 10), frame ke-0 = frame kena ----------
     Selalu menghadap kanan dengan poros di tengah bingkai; game memutar dan membaliknya. Tepi luar = r (reach + 7), lebar = arc, dari
     rt_sim.gd swing_poly; tidak ada piksel di luar area itu. Tiap jenis punya bentuk sendiri: flat = lensa rata yang simetris, rise = kait
     dengan helai yang berpilin keluar dari dekat kaki, slam = pecahan hangat menjari, cleave = sabit tebal merah, ring = cincin penuh,
     lane = mata tombak dengan ekor angin. Celah antara pedang dan tepi luar diisi garis angin (wind) ke arah dalam. */
  var FX = {
    light1: { kind: 'flat', r: 37, arc: 110, frames: 5 },
    light2: { kind: 'rise', r: 37, arc: 110, frames: 5 },
    light3: { kind: 'slam', r: 41, arc: 130, frames: 6 },
    heavy: { kind: 'cleave', r: 45, arc: 140, frames: 6 },
    spin: { kind: 'ring', r: 36, arc: 360, frames: 5 },
    thrust: { kind: 'lane', r: 21, width: 18, frames: 5 }
  };
  function hash(a, b) { var n = Math.imul(a * 374761 + b * 668265 + 1274, 1103515245); return ((n ^ (n >>> 15)) >>> 0) % 1000 / 1000; }
  var FW = 104, FC = 52, COOL = ['#33548f', '#7fb4e6', '#cfeaff', '#ffffff'], WARM = ['#8a4a3a', '#e8963c', '#ffe08a', '#ffffff'], RED = ['#5a1524', '#d23a22', '#ffb347', '#fff6d0'];
  // -> { w, h, data, anchor } atau null bila gerakan atau frame itu tanpa sapuan; frame terakhir kosong
  function slash(pose, f) {
    var S = FX[pose]; if (!S || !(f >= 0 && f < S.frames)) return null;
    var half = (S.arc || 0) / 2 * Math.PI / 180, col = (S.kind === 'slam' ? WARM : S.kind === 'cleave' ? RED : COOL).map(SE.color.hex2rgb), data = new Uint8ClampedArray(FW * FW * 4), j, k, p;
    function put(x, y, lv) {
      x = Math.round(x); y = Math.round(y);
      var dx = x - FC, dy = y - FC;
      if (S.width ? dx > S.r || Math.abs(dy) > S.width / 2 || x < 0 : Math.hypot(dx, dy) > S.r + 0.3 || Math.abs(Math.atan2(dy, dx)) > half + 0.02) return;
      var i = (y * FW + x) * 4; data[i] = col[lv][0]; data[i + 1] = col[lv][1]; data[i + 2] = col[lv][2]; data[i + 3] = 255;
    }
    function pt(u, r) { return [FC + Math.cos(u * half) * r, FC + Math.sin(u * half) * r]; }  // u = -1 atas .. 1 bawah
    // pita di tepi luar dari ekor u0 ke kepala u1, tebal w(v); gone = bagian yang sudah luruh, mulai dari ekor
    function band(u0, u1, w, gone, seed) {
      for (var k = 0; k <= 900; k++) {
        var v = k / 900, u = u0 + (u1 - u0) * v, wide = w(v), rag = wide * 0.4 * hash(Math.floor(v * 22), seed);
        if (gone && hash(Math.floor(v * 17), seed + 5) < gone * (1.3 - v)) continue;
        for (var d = 0; d < wide - rag || d < 1; d += 0.5) { var q = d / wide, p = pt(u, S.r - d); put(p[0], p[1], d < 1 ? 0 : q < 0.24 ? 1 : q < 0.62 && f < 3 ? 3 : 2); }
      }
    }
    function lens(m) { return function (v) { return 1 + m * Math.pow(Math.sin(Math.PI * v), 0.7); }; }
    function koma(m) { return function (v) { return 1 + m * Math.pow(v, 1.4) * (v > 0.9 ? Math.sqrt((1 - v) / 0.1) : 1); }; }
    function line(r, u0, u1, lv) { for (var k = 0; k <= 160; k++) { var p = pt(u0 + (u1 - u0) * k / 160, r); put(p[0], p[1], lv); } }
    // garis angin dari r0 (dekat pedang) sampai r1 (tepi dalam sapuan), melebar ke luar, di sekitar arah pedang uc
    function wind(r0, r1, uc, wide, seed) {
      for (var r = r0, n = 0; r <= r1; r += 2, n++) { var q = (r - r0) / (r1 - r0), h = wide * (0.35 + 0.65 * q), a = uc - h * (0.7 + 0.5 * hash(n, seed)), b = uc + h * (0.5 + 0.5 * hash(n, seed + 1)); line(r, Math.max(-1, a), Math.min(1, b), n % 2 ? 1 : 2); }
    }
    if (f === S.frames - 1) return { w: FW, h: FW, data: data, anchor: { x: FC, y: FC } };
    if (S.kind === 'flat') {
      wind([19, 20, 25][f] || 99, 30, [0, 0.45, 0.8][f], [0.62, 0.5, 0.25][f], 7);
      band([-1, -0.6, -0.1, 0.4][f], 1, lens([8, 7, 4, 2][f]), [0, 0, 0.35, 0.6][f], 1);
    } else if (S.kind === 'rise') {
      band([1, 0.6, 0, -0.5][f], -1, koma([15, 15, 9, 4][f]), [0, 0, 0.35, 0.6][f], 2);
      // tiga helai dari dekat kaki, berpilin keluar dan menebal sampai menyatu dengan kepala sapuan
      for (j = 0; j < 3 && f < 3; j++) for (k = 0; k <= 240; k++) {
        var v = k / 240; if (v < [0, 0.3, 0.6][f] + j * 0.06) continue;
        for (var d = 0; d < 1 + v * 2.4; d += 0.5) { p = pt(0.95 - 1.75 * v, 13 + j * 6 + (S.r - 22 - j * 3) * Math.pow(v, 1.2) - d); put(p[0], p[1], d < 0.6 ? 1 : f < 2 ? 3 : 2); }
      }
    } else if (S.kind === 'cleave') {
      if (f < 3) wind([20, 21, 28][f], 32, [0.1, 0.55, 0.85][f], [0.5, 0.42, 0.2][f], 11);
      band([-1, -0.7, -0.2, 0.3, 0.6][f], 1, function (v) { return 1 + [17, 16, 9, 4, 2][f] * Math.pow(Math.sin(Math.PI * Math.pow(v, 1.3)), 0.6); }, [0, 0, 0.35, 0.6, 0.75][f], 4);
      for (j = 0; j < 16 && f; j++) if (hash(j, 33) > f * 0.17) { p = pt(-0.95 + 1.9 * hash(j, 31), S.r - 18 + f * 3 + 6 * hash(j, 32)); put(p[0], p[1], 2); put(p[0] + 1, p[1], 1); put(p[0], p[1] + 1, 1); }
    } else if (S.kind === 'ring') {
      // kepala cincin mengikuti pedang: seperempat putaran tiap frame, mulai di belakang (180 derajat dari arah pukulan)
      var head = Math.PI * (1 + f / 2), span = [2, 1.7, 1.1, 0.55][f] * Math.PI;
      for (k = 0; k <= 1400; k++) {
        var t = k / 1400, a = head - t * span, w = 1.6 + [8, 7.5, 5, 3][f] * Math.pow(1 - t, 1.3) * Math.min(1, t * 14 + 0.3);
        if (f > 1 && hash(Math.floor(t * 19), 41) < (f - 1) * 0.35 * (0.4 + t)) continue;
        w -= w * 0.35 * hash(Math.floor(t * 40), 42);
        for (d = 0; d < Math.max(w, f < 2 ? 2 : 1); d += 0.5) put(FC + Math.cos(a) * (S.r - d), FC + Math.sin(a) * (S.r - d), d < 1 ? 0 : d / w < 0.3 ? 1 : d / w < 0.7 && f < 3 ? 3 : 2);
      }
      for (j = 0; j < 4 && f < 3; j++) for (k = 0; k <= 200; k++) { a = head - 0.05 - (0.35 + 0.28 * j) * k / 200 * (f < 2 ? 1 : 0.6); put(FC + Math.cos(a) * (20 + j * 2.2), FC + Math.sin(a) * (20 + j * 2.2), j % 2 ? 1 : 2); }
    } else if (S.kind === 'lane') {
      // mata tombak: dua sisi melengkung bertemu di ujung; ekor angin hanya di jalur yang sudah dilewati
      var tip = S.r, back = [16, 34, 40, 44][f], open = [0, 0, 0.5, 0.75][f];
      for (k = 0; k <= 300 && f < 3; k++) { var x = tip - k / 300 * 19, y = 8.6 * Math.sqrt((tip - x) / 19); if (open && hash(Math.floor(k / 14), 51) < open) continue; [-1, 1].forEach(function (s) { put(FC + x, FC + s * y, 0); put(FC + x - 1, FC + s * (y - 1), 1); if (f < 2) { put(FC + x - 2, FC + s * (y - 1.2), 3); put(FC + x - 3, FC + s * (y - 1.6), 2); } }); }
      if (f < 2) for (k = 0; k <= 60; k++) { var x2 = tip - k / 60 * 8; for (y = -1.6; y <= 1.6; y += 0.4) if (Math.abs(y) <= (tip - x2) * 0.4 + 0.3) put(FC + x2, FC + y, 3); }
      [-8, -5, 5, 8, -2, 2].forEach(function (y, n) { var from = (Math.abs(y) < 8 ? -34 : -9) - 5 * hash(n, 52) - [0, 2, 12, 22][f], to = -back + 8 * hash(n, 53); for (var x = from; x >= to; x--) if (!(open && hash(Math.floor(-x / 4), 54 + n) < open)) put(FC + x, FC + y, n % 2 ? 1 : 2); });
    } else {
      // pecahan runcing dari tepi ke dalam: panjang dan jaraknya tidak rata; yang searah pedang sampai ke ujung bilah, yang lain berhenti 24 px dari poros supaya wajah tidak tertutup
      if (f < 3) band(-1, 1, lens([8, 6, 3][f]), f === 2 ? 0.45 : 0, 3);
      for (j = 0; j < 9; j++) {
        if (f > 2 && j % 2) continue;
        var um = -0.86 + j * 0.215 + (hash(j, 3) - 0.5) * 0.1, len = (j % 2 ? 9 : 17) + 5 * hash(j, 4) + (Math.abs(j - 4) < 2 ? 6 : 0), out = S.r - [0, 0, 3, 5, 7][f], inn = Math.max(Math.abs(j - 4) < 2 ? 18 : 24, out - len * [1, 1.1, 0.7, 0.35, 0.15][f]), fat = [0.12, 0.1, 0.05, 0.02, 0.01][f];
        for (var r = inn; r <= out; r += 0.5) for (w = -1; w <= 1; w += 0.1) { var c = pt(um + w * fat * (r - inn) / (out - inn), r); put(c[0], c[1], f > 2 ? 1 : Math.abs(w) > 0.7 ? 1 : f < 2 && r > inn + 4 ? 3 : 2); }
      }
      for (j = 0; j < 12 && f; j++) if (hash(j, 23) > f * 0.2) { var b = pt(-0.9 + 1.8 * hash(j, 21), S.r - 15 + f * 3 + 6 * hash(j, 22)); put(b[0], b[1], 2); put(b[0] + 1, b[1], 1); }
    }
    return { w: FW, h: FW, data: data, anchor: { x: FC, y: FC } };
  }

  /* ---------- debu langkah: lembar efek sendiri, baris right/down/up, jangkar = titik kaki hero (format bagian 11); frame terakhir kosong ----------
     Kepulan tertinggal di tanah (tidak ikut hero): mekar 2 frame, naik dan mundur, lalu pecah. Hadap kiri = cermin kanan. at = letak kepulan di belakang kaki
     pertama di `steps`; game mencerminkan baris down dan up untuk kaki kedua. */
  var DUST = { w: 48, h: 32, x: 24, y: 26, ms: [50, 50, 60, 70, 80, 60], steps: [0, 6], at: { right: [3, 0], down: [-9, 3], up: [5, -2] } };
  function dust(dir, f) {
    var w = DUST.w, h = DUST.h, data = new Uint8ClampedArray(w * h * 4), col = ['#a39a80', '#cfc7ac', '#f2ecd8'].map(SE.color.hex2rgb), t = f / 4, X = DUST.x + DUST.at[dir][0], Y = DUST.y + DUST.at[dir][1];
    if (f < 5) [[-2, 0, 2.6], [-6, -1, 2.2], [1, -1, 1.7], [-4, -3, 1.9]].forEach(function (b, n) {
      var r = b[2] * [0.75, 1.15, 1.1, 0.8, 0.45][f], go = 1 + 1.1 * t, u = b[0] * go, up = b[1] * (0.6 + t) - 2.2 * t * (1 + n % 2 * 0.6), cx = X, cy = Y + up - r * 0.7;
      if (dir === 'right') cx += u; else { cx += [-3, 3, 0.5, -0.5][n] * (0.7 + 0.8 * t); cy += dir === 'down' ? -1 + u * 0.35 : 1 - u * 0.4; }
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); if (d > r + 0.2 || f > 2 && hash(x + n * 9, y) < (f - 2) * 0.22) continue;
        var i = (y * w + x) * 4, c = col[d > r - 0.7 && dy > 0 ? 0 : dx + dy < -r * 0.1 ? 2 : 1]; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
      }
    });
    return { w: w, h: h, data: data, anchor: { x: DUST.x, y: DUST.y } };
  }

  SE.RT = { DUST: DUST, dust: dust, tails: tails, M: M, WARRIOR: WARRIOR, BOAR: BOAR, FX: FX, frame: frame, settle: settle, boar: boar, slash: slash };
})(typeof globalThis !== 'undefined' ? globalThis : this);
