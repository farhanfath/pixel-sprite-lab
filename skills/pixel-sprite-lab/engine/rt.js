/* Sprite Lab — rt.js
 * Gerakan real-time ELYVANE: Warrior tampak samping, depan, dan belakang. Musuhnya di rt-foes.js.
 * Belum masuk eksporter atau halaman; hanya scripts/rt-contoh.mjs yang memuatnya.
 *
 * ms = lama tiap frame. hit = frame pertama fase kena: jumlah ms sebelum frame itu = ancang-ancang di prototipe-realtime-angka.md.
 * Rig samping memakai format Poses.BATTLE (menghadap kiri; kanan = cermin). Rig depan: feet/hand/far dari tengah atau bahunya sendiri,
 * hand = tangan pedang (kiri layar), tw = bahu kiri layar turun dan bahu kanan naik.
 * Tambahan: spin = seluruh badan berputar (derajat, + = ke depan) lalu diturunkan ke lantai, air = tinggi dari lantai,
 * reach = panjang bilah (memendek saat mengarah ke/menjauhi kamera), wz = 'behind' | 'front', hair = [geser puncak rambut, turun], tail = geser ujung flanel.
 * name (di tampak side) = nama gerakan di game. Itu satu-satunya daftar gerakan: lembar, lapisan (rt-layers.js), dan tes membacanya dari sini.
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
  // 2 melayang dengan kaki terbuka lebar. Bawah/atas (catatan Han): selalu satu kaki menapak, 6 frame,
  // lurus dari pinggul ke lantai sepanjang kaki saat diam; kaki lain melangkah 2-4 px di atas lantai. Mundurnya kaki tumpuan hampir tidak terlihat dari sudut ini (1 px). Lintasan satu kaki ditulis sekali; kaki lain sama, enam frame kemudian. Lengan berlawanan dengan kaki.
  // side: x atau [x, angkat], minus = depan. down: [angkat, turun di layar] (kedalaman); up memakai lintasan yang dibalik.
  var STRIDE_MS = [53, 53, 53, 53, 53, 53, 53, 53, 53, 53, 53, 53], STRIDE = {
    side: [-8, -3, 2, 7, [11, 3], [13, 6], [13, 8], [9, 9], [3, 8], [-3, 7], [-8, 6], [-11, 3]],
    down: [[0, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [3, 0], [4, 0], [4, 0], [3, 0], [3, 1], [2, 1]],
    up: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 1], [2, 0], [3, 0], [4, 0], [4, 0], [4, 0], [2, -1]],
    body: { side: [2, 3, 3, 1, 0, 0], down: [3, 2, 1, 1, 1, 2], up: [2, 1, 1, 1, 2, 3] },
    hip: { side: [1, 1, 1, 0, 0, 0], down: [2, 1, 1, 1, 1, 1], up: [1, 1, 1, 1, 1, 2] }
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
        out.push({ tuck: true, straight: true, body: y, hip: STRIDE.hip[view][k % 6], lean: w, head: [0, up ? 0 : 1], feet: [[-3.6].concat(a), [3.6].concat(b)], hand: [-1.2, up ? 5.9 + 2.5 * c : 4.9 + 2.7 * c], far: [!up && c > 0.6 ? -2.6 : up ? -0.3 : 0.3, up ? 5.9 - 2.5 * c : 4.9 - 2.7 * c], blade: [-0.5, 0.87], reach: 13, tw: -2 * w, hair: [Math.round(-1.2 * Math.cos((k - 1) * Math.PI / 6)), Math.max(-1, Math.min(1, late))], tail: [Math.round(-1.6 * Math.cos((k - 2) * Math.PI / 6)), later - 3] });
      }
    }
    return out;
  }

  var WARRIOR = {
    side: {
      idle: { name: 'diam', ms: [160, 120, 160, 160, 120, 160], loop: true, rigs: [
        { body: 3, hip: 2, lean: -1, feet: [-4, 4], hand: [-4.4, 5.6], far: [2, 7], blade: [-0.86, -0.5] },
        { body: 2, hip: 2, lean: -1, head: [0, 1], feet: [-4, 4], hand: [-4.6, 5.2], far: [2.2, 7.2], blade: [-0.83, -0.56] },
        { body: 1, hip: 1, lean: -1, head: [0, 1], feet: [-4, 4], hand: [-4.8, 4.8], far: [2.6, 7.4], blade: [-0.78, -0.62] },
        { body: 1, hip: 1, lean: -1, feet: [-4, 4], hand: [-4.8, 4.4], far: [2.8, 7.4], blade: [-0.74, -0.67] },
        { body: 2, hip: 1, lean: -1, head: [0, -1], feet: [-4, 4], hand: [-4.6, 4.8], far: [2.4, 7.2], blade: [-0.78, -0.62], eyes: 'blink' },
        { body: 3, hip: 2, lean: -1, head: [0, -1], feet: [-4, 4], hand: [-4.4, 5.4], far: [2, 7], blade: [-0.83, -0.56] }] },
      run: { name: 'jalan', ms: STRIDE_MS, loop: true, rigs: stride('side') },
      // tiga jenis: 1 sabetan mendatar rendah, 2 tebasan naik dengan badan meregang, 3 lompat lalu hantam ke tanah dengan dua tangan
      light1: { name: 'ringan_1', ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { body: 6, hip: 5, shift: 2, lean: 2, head: [-2, 1], feet: [-6, 6], hand: [3, 1], far: [-6.4, 2], blade: [0.92, -0.38], brow: -1, wz: 'behind', reach: 17, tail: [-1, 0] },
        { body: 7, hip: 6, shift: -1, lean: -3, feet: [[-10, 1], 7], hand: [-4.4, 0], far: [-3, 4], blade: [-0.5, -0.5], brow: -1, mouth: 'open', reach: 9, tail: [2, -1] },
        { body: 8, hip: 6, shift: -3, lean: -7, head: [0, 1], feet: [-13, 9], hand: [-9, 2], far: [7.4, -1], blade: [-1, 0.06], brow: -1, mouth: 'wide', reach: 16, hair: [2, 0], tail: [5, -3] },
        { body: 8, hip: 6, shift: -3, lean: -7, head: [0, 1], feet: [-13, 9], hand: [-7, 5.4], far: [7.4, 0], blade: [-0.7, 0.6], brow: -1, mouth: 'wide', reach: 14, hair: [1, 0], tail: [4, -2] },
        { body: 8, hip: 6, shift: -3, lean: -6, head: [0, 1], feet: [-13, 9], hand: [0, 8], far: [6, 2], blade: [0.7, 0.6], brow: -1, reach: 13, hair: [-1, 0], tail: [-1, 0] },
        { body: 7, hip: 6, shift: -2, lean: -4, feet: [-11, 8], hand: [4.4, 6.4], far: [4, 4], blade: [0.93, 0.36], brow: -1, tail: [0, 0] },
        { body: 7, hip: 6, shift: -1, lean: -3, feet: [-9, 7], hand: [5, 6], far: [0, 6], blade: [0.95, 0.3], brow: -1, tail: [1, 0] }] },
      light2: { name: 'ringan_2', ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { body: 9, hip: 7, shift: 1, lean: -2, head: [-1, 1], feet: [-7, 7], hand: [4.4, 7], far: [-6, 4], blade: [0.86, 0.5], brow: -1, reach: 13, tail: [0, 0] },
        { body: 7, hip: 6, shift: -1, lean: -5, head: [0, 1], feet: [[-10, 1], 7], hand: [-3, 8.4], far: [-4, 5], blade: [-0.5, 0.86], brow: -1, mouth: 'open', reach: 11, tail: [2, 1] },
        { body: 0, hip: 0, shift: -3, lean: -2, head: [1, -1], feet: [-9, 7], hand: [-8.8, -2.6], far: [6.6, 5], blade: [-0.8, -0.6], brow: -1, mouth: 'wide', reach: 15, hair: [1, 1], tail: [3, 2] },
        { body: -4, hip: -3, shift: -3, lean: 2, head: [1, -1], feet: [[-6, 1], [7, 4]], hand: [-6, -8.4], far: [6.6, 5.4], blade: [-0.3, -0.95], brow: -1, mouth: 'wide', reach: 19, over: true, hair: [1, 1], tail: [2, 3] },
        { body: -4, hip: -3, shift: -2, lean: 3, head: [0, -1], feet: [[-6, 1], [6, 3]], hand: [-3.6, -9.4], far: [6, 6], blade: [0.14, -0.99], brow: -1, reach: 17, over: true, tail: [1, 1] },
        { body: -1, hip: 0, shift: -1, lean: 2, head: [-1, 0], feet: [-6, 6], hand: [-1, -9.4], far: [3, 6], blade: [0.5, -0.87], brow: -1, over: true, hair: [0, -1], tail: [0, -1] },
        { body: 1, hip: 1, lean: 2, head: [-1, 0], feet: [-5, 6], hand: [1.6, -9], far: [-1, 6], blade: [0.76, -0.65], brow: -1, over: true, tail: [0, 0] }] },
      light3: { name: 'ringan_3', ms: [60, 60, 40, 60, 60, 80, 80, 60], hit: 2, rigs: [
        { body: 5, hip: 5, shift: 2, lean: 3, head: [-1, 1], feet: [-4, 7], hand: [3, -8.6], far: [1, -8], blade: [0.94, -0.34], brow: -1, over: true, tail: [0, 1] },
        { body: -7, hip: -8, shift: -2, lean: 2, head: [-1, -1], feet: [[-7, 12], [6, 9]], hand: [0.6, -9.6], far: [-1, -9], blade: [0.5, -0.87], brow: -1, mouth: 'open', over: true, reach: 17, hair: [1, 0], tail: [2, -1] },
        { body: 9, hip: 7, shift: -3, lean: -8, head: [1, 2], feet: [-13, 9], hand: [-8, 4.6], far: [-7.6, 5.4], blade: [-0.84, 0.54], brow: -1, mouth: 'wide', reach: 19, hair: [1, -1], tail: [4, -4] },
        { body: 11, hip: 8, shift: -3, lean: -8, head: [1, 2], feet: [-13, 9], hand: [-7.4, 5], far: [-7, 5.8], blade: [-0.9, 0.44], brow: -1, mouth: 'wide', reach: 17, hair: [0, 1], tail: [3, -2] },
        { body: 11, hip: 8, shift: -3, lean: -8, head: [1, 2], feet: [-13, 9], hand: [-7.2, 5], far: [-6.8, 5.8], blade: [-0.92, 0.38], brow: -1, tail: [1, 0] },
        { body: 9, hip: 7, shift: -3, lean: -6, head: [1, 1], feet: [-12, 8], hand: [-6.4, 6], far: [-4, 7], blade: [-0.94, 0.34], brow: -1, tail: [0, 0] },
        { body: 6, hip: 4, shift: -2, lean: -3, feet: [-8, 6], hand: [-3, 7.6], far: [3, 7], blade: [-0.98, 0.2], brow: -1 },
        { body: 4, hip: 3, shift: 0, lean: -2, feet: [-5, 5], hand: [-4, 6.4], far: [2.4, 7], blade: [-0.94, -0.34] }] },
      // berat: pedang ditarik jauh ke belakang dan ditahan (kilat di ujungnya), kaki depan terangkat, lalu menghentak dan menebas penuh
      heavy: { name: 'berat', ms: [60, 70, 70, 90, 60, 40, 60, 70, 90, 100, 90], hit: 5, rigs: [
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
      spin: { name: 'tebas_putar', ms: [75, 75, 50, 50, 50, 50, 80, 120], hit: 2, rigs: turn('right', [
        { body: 6, hip: 5, shift: 1, lean: 1, feet: [-5, 6], hand: [2, 4], far: [-4, 5], blade: [0.95, 0.3], brow: -1, reach: 13, tail: [-1, 0] },
        { body: 9, hip: 8, shift: 2, lean: 2, head: [-1, 2], feet: [-7, 8], hand: [4.4, 2.6], far: [-5, 4], blade: [0.97, -0.24], brow: -1, reach: 17, wz: 'behind', hair: [-1, 0], tail: [-2, 0] }], [
        { body: 8, hip: 7, shift: -1, lean: -3, head: [0, 1], feet: [-9, 8], hand: [1, 7.4], far: [3, 5.6], blade: [-0.5, 0.86], brow: -1, reach: 12, hair: [-1, 0], tail: [-2, 1] },
        { body: 4, hip: 3, lean: -1, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.88, -0.48] }]) },
      // tusukan: badan di belakang pedang, lengan lurus; ujung bilah 21 px dari poros (jangkauan kena)
      thrust: { name: 'tusukan', ms: [40, 60, 50, 50, 60, 70, 120], hit: 2, rigs: [
        { body: 6, hip: 5, shift: 3, lean: 0, head: [-1, 1], feet: [-5, 7], hand: [5, 3.4], far: [-5, 3], blade: [-0.98, 0.17], brow: -1, reach: 13, tail: [-1, 0] },
        { body: 8, hip: 7, shift: 4, lean: -1, head: [-1, 2], feet: [[-7, 3], 9], hand: [6.6, 1.6], far: [-6, 2], blade: [-1, 0.05], brow: -1, reach: 13, hair: [-1, 0], tail: [-1, 0] },
        { body: 8, hip: 6, shift: 4, lean: -6, head: [0, 2], feet: [[-7, 5], [15, 4]], hand: [-7.4, -0.6], far: [7, 3], blade: [-1, 0], brow: -1, mouth: 'wide', reach: 10, hair: [3, 0], tail: [6, -4] },
        { body: 9, hip: 7, shift: 4, lean: -6, head: [0, 2], feet: [[-9, 2], [14, 6]], hand: [-7.4, -1.4], far: [7, 2], blade: [-1, 0], brow: -1, mouth: 'wide', reach: 10, hair: [2, 1], tail: [6, -2] },
        { body: 10, hip: 8, shift: 2, lean: -5, head: [0, 2], feet: [-10, 11], hand: [-8, 0], far: [6, 4], blade: [-1, 0.05], brow: -1, reach: 12, hair: [-1, 0], tail: [1, 1] },
        { body: 8, hip: 6, shift: 1, lean: -4, head: [0, 1], feet: [-8, 8], hand: [-6, 3.6], far: [4, 6], blade: [-0.98, 0.2], brow: -1, reach: 13, tail: [-1, 0] },
        { body: 4, hip: 3, lean: -2, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.88, -0.48] }] },
      // balas kilat: melesat di udara, tebas dari bahu ke bawah, berhenti berlutut dengan pedang terangkat di belakang
      riposte: { name: 'balas_kilat', ms: [50, 60, 60, 60, 60, 80], hit: 1, rigs: [
        { body: 10, hip: 9, shift: 3, lean: 1, head: [-1, 2], feet: [-6, [9, 2]], hand: [1, -4], far: [-4, 1], blade: [0.8, -0.6], brow: -1, over: true, reach: 15, hair: [-1, 0], tail: [-2, 1] },
        { body: 4, hip: 2, shift: -1, lean: -3, head: [2, 0], feet: [[-13, 6], [13, 9]], hand: [-6, 1], far: [6, -3], blade: [-0.8, 0.6], brow: -1, mouth: 'wide', reach: 11, hair: [3, 0], tail: [7, -5] },
        { body: 8, hip: 6, shift: -1, lean: -4, head: [2, 1], feet: [-13, [12, 3]], hand: [-4, 7], far: [-6, 3], blade: [-0.4, 0.92], brow: -1, mouth: 'wide', reach: 13, hair: [2, 0], tail: [6, -3] },
        { body: 13, hip: 11, shift: -2, lean: -4, head: [1, 2], feet: [-10, 11], hand: [8, 0], far: [-6, 5], blade: [0.7, -0.71], brow: -1, reach: 17, wz: 'behind', hair: [-1, 0], tail: [1, 1] },
        { body: 12, hip: 10, shift: -2, lean: -5, head: [0, 1], feet: [-9, 10], hand: [7, 1], far: [-5, 5], blade: [0.78, -0.62], brow: -1, reach: 17, wz: 'behind', tail: [-1, 0] },
        { body: 6, hip: 5, lean: -2, feet: [-6, 6], hand: [1, 6], far: [1, 7], blade: [0.5, 0.86], brow: -1, reach: 11, tail: [0, 0] }] },
      // tarikan: pedang dijulurkan jauh dan mengait, lalu seluruh badan jatuh ke belakang menyentaknya ke pinggang
      pull: { name: 'tarikan', ms: [50, 50, 50, 50, 50, 60, 90, 100], hit: 3, rigs: [
        { body: 4, hip: 3, shift: 1, lean: 0, feet: [-5, 6], hand: [-3, -3], far: [2, 5], blade: [-0.5, -0.87], brow: -1, reach: 15, tail: [-1, 0] },
        { body: 6, hip: 5, shift: -3, lean: -6, feet: [-10, 9], hand: [-9, -3], far: [5, 4], blade: [-0.94, -0.34], brow: -1, mouth: 'open', reach: 19, hair: [2, 0], tail: [4, -2] },
        { body: 7, hip: 5, shift: -4, lean: -7, head: [0, 1], feet: [-11, 9], hand: [-9.4, 0], far: [-7, 2], blade: [-0.9, 0.43], brow: -1, mouth: 'open', reach: 19, hair: [1, 0], tail: [3, -1] },
        { body: 6, hip: 5, shift: 3, lean: 5, head: [-1, 1], feet: [-10, 9], hand: [4, 5], far: [1.6, 6], blade: [-0.98, -0.2], brow: -1, mouth: 'wide', reach: 17, hair: [-3, 0], tail: [-4, -2] },
        { body: 8, hip: 6, shift: 5, lean: 6, head: [-1, 1], feet: [-10, 10], hand: [6.4, 4], far: [4, 6], blade: [-0.9, -0.43], brow: -1, mouth: 'wide', reach: 17, hair: [-2, 0], tail: [-7, -3] },
        { body: 8, hip: 6, shift: 4, lean: 5, head: [-1, 1], feet: [-9, 9], hand: [6, 5], far: [3.4, 6.6], blade: [-0.94, -0.34], brow: -1, reach: 16, hair: [1, 0], tail: [-6, -3] },
        { body: 6, hip: 5, shift: 2, lean: 2, feet: [-7, 7], hand: [2, 6.4], far: [2, 7], blade: [-0.98, -0.2], brow: -1, reach: 14, tail: [-4, -2] },
        { body: 4, hip: 3, lean: -1, feet: [-5, 5], hand: [-3, 6.4], far: [2.2, 7], blade: [-0.9, -0.44], tail: [0, 0] }] },
      // hantaman: diangkat dua tangan setinggi-tingginya (kilat di ujung), dihunjamkan 24 px di depan, lalu tertahan bertumpu di gagang
      slam: { name: 'hantaman', ms: [80, 90, 100, 100, 40, 40, 50, 50, 120, 120, 80, 70, 60], hit: 6, rigs: [
        { body: 7, hip: 6, shift: 1, lean: 1, head: [-1, 1], feet: [-6, 7], hand: [3, 7], far: [0, 7.6], blade: [0.8, 0.6], brow: -1, reach: 13, tail: [-1, 0] },
        { body: 2, hip: 2, shift: 1, lean: 1, feet: [-6, 7], hand: [-8, -4], far: [-7.4, -3], blade: [-0.3, -0.95], brow: -1, reach: 17, tail: [0, 1] },
        { body: -1, hip: 0, shift: 2, lean: 4, head: [-1, 0], feet: [[-6, 2], 7], hand: [1, -9.6], far: [-0.4, -9.4], blade: [0.64, -0.77], brow: -1, mouth: 'open', reach: 19, over: true, hair: [-1, 0], tail: [-1, 1] },
        { body: -2, hip: 0, shift: 2, lean: 5, head: [-1, 0], feet: [[-7, 3], 7], hand: [1.4, -9.6], far: [0, -9.4], blade: [0.72, -0.69], brow: -1, mouth: 'open', reach: 19, over: true, glint: true, hair: [-1, 0], tail: [-1, 2] },
        { body: 1, hip: 1, shift: -1, lean: 0, feet: [[-11, 2], 8], hand: [-2, -9.6], far: [-3, -9.2], blade: [0.1, -0.99], brow: -1, mouth: 'wide', reach: 18, over: true, hair: [1, 0], tail: [2, 1] },
        { body: 6, hip: 5, shift: -3, lean: -5, head: [0, 1], feet: [-13, 9], hand: [-8, -4], far: [-7.6, -3], blade: [-0.87, -0.5], brow: -1, mouth: 'wide', reach: 17, hair: [2, -1], tail: [4, -3] },
        { body: 12, hip: 9, shift: -4, lean: -8, head: [1, 2], feet: [-14, 10], hand: [-8.6, 0], far: [-8, 1], blade: [-0.5, 0.87], brow: -1, mouth: 'wide', reach: 11, hair: [2, -1], tail: [6, -5] },
        { body: 13, hip: 10, shift: -4, lean: -9, head: [1, 3], feet: [-14, 10], hand: [-8.6, -0.4], far: [-8, 0.6], blade: [-0.5, 0.87], brow: -1, mouth: 'wide', reach: 10, hair: [1, 1], tail: [4, -3] },
        { body: 13, hip: 10, shift: -4, lean: -9, head: [1, 4], feet: [-14, 10], hand: [-8.6, -0.4], far: [-8, 0.6], blade: [-0.5, 0.87], brow: -1, reach: 10, hair: [0, 1], tail: [1, 0] },
        { body: 12, hip: 10, shift: -4, lean: -8, head: [1, 3], feet: [-14, 10], hand: [-8.6, 0], far: [-8, 1], blade: [-0.5, 0.87], brow: -1, reach: 11, tail: [0, 0] },
        { body: 9, hip: 8, shift: -3, lean: -5, head: [0, 1], feet: [-12, 9], hand: [-7, 2], far: [-5, 4], blade: [-0.8, 0.6], brow: -1, reach: 13, tail: [0, 0] },
        { body: 6, hip: 5, shift: -2, lean: -3, feet: [-8, 7], hand: [-4, 6], far: [1, 7], blade: [-0.98, 0.17], brow: -1, reach: 14, tail: [0, 0] },
        { body: 4, hip: 3, lean: -2, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.9, -0.44] }] },
      // berguling: 5 frame = 0,22 detik perpindahan, 2 frame = 0,10 pulih
      dodge: { name: 'hindar', ms: [40, 40, 40, 40, 60, 40, 60], move: 5, rigs: [
        { body: 7, hip: 5, shift: -3, lean: -8, head: [-1, 2], feet: [-7, [9, 1]], hand: [2, 8], far: [-7, 5.6], blade: [0.98, 0.2], brow: -1 },
        { body: 8, hip: 7, lean: -6, head: [1, 3], feet: [[-4, 3], [3, 3]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 65, air: 2, reach: 12 },
        { body: 9, hip: 8, lean: -6, head: [2, 4], feet: [[-5, 4], [-1, 4]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 150, reach: 12 },
        { body: 9, hip: 8, lean: -6, head: [2, 4], feet: [[-5, 4], [-1, 4]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 240, reach: 12 },
        { body: 9, hip: 7, lean: -5, head: [1, 3], feet: [[-6, 2], [1, 3]], hand: [-3, 7], far: [-6, 5], blade: [0.9, 0.44], brow: -1, spin: 325, reach: 13 },
        { body: 9, hip: 7, shift: 1, lean: -3, head: [0, 1], feet: [-7, 7], hand: [4, 7], far: [-6, 5], blade: [0.98, -0.2], brow: -1 },
        { body: 5, hip: 4, shift: 1, lean: -1, feet: [-5, 5], hand: [0, 8], far: [-2, 7], blade: [-0.6, 0.8], brow: -1 }] },
      // tangkis: pedang tegak di depan badan sejak frame pertama (menangkis sejak tombol ditekan); parts = jumlah frame tiap fase
      parry: { name: 'tangkis', ms: [40, 60, 80, 60, 80, 80, 80], parts: { window: 3, recover: 4 }, rigs: [
        { body: 5, hip: 4, shift: 1, lean: -1, head: [1, 1], feet: [-5, 6], hand: [-7.4, 2], far: [-3, 4], blade: [-0.5, -0.87], brow: -1, reach: 15, tail: [1, 0] },
        { body: 7, hip: 6, shift: 2, lean: -1, head: [3, 1], feet: [-7, 8], hand: [-9, 0.4], far: [-8.4, 3.6], blade: [-0.1, -0.99], brow: -1, reach: 17, glint: true, hair: [1, 0], tail: [2, -1] },
        { body: 8, hip: 7, shift: 3, lean: -1, head: [3, 1], feet: [-7, 8], hand: [-9, 0], far: [-8.4, 3.4], blade: [-0.06, -1], brow: -1, reach: 17, hair: [0, 1], tail: [0, -3] },
        { body: 8, hip: 7, shift: 0, lean: -5, head: [0, 2], feet: [-9, 7], hand: [-7, 4.6], far: [-3, 6], blade: [-0.88, 0.48], brow: -1, mouth: 'open', reach: 14, hair: [2, 0], tail: [3, -1] },
        { body: 9, hip: 7, shift: -1, lean: -5, head: [0, 2], feet: [-9, 7], hand: [-4, 7.6], far: [2, 6.6], blade: [-0.7, 0.71], brow: -1, reach: 12, hair: [0, 1], tail: [1, -3] },
        { body: 6, hip: 5, shift: 0, lean: -3, head: [0, 1], feet: [-7, 6], hand: [-3.6, 7], far: [2.4, 7], blade: [-0.96, 0.28], brow: -1, reach: 13, tail: [-1, -1] },
        { body: 4, hip: 3, lean: -2, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.9, -0.44] }] },
      // api: tangan kosong terangkat memanggil api, lalu dihantamkan ke depan tepat saat ledakan jatuh (frame pertama recover); pedang tetap di belakang
      cast: { name: 'api', ms: [50, 60, 60, 80, 70, 60, 60, 60], parts: { windup: 4, recover: 4 }, rigs: [
        { body: 5, hip: 4, lean: -1, head: [0, 1], feet: [-5, 5], hand: [-1, 7], far: [-4, 5], blade: [-0.5, 0.86], brow: -1, reach: 12, tail: [0, 0] },
        { body: 7, hip: 6, shift: 2, lean: 1, head: [-1, 1], feet: [-5, 7], hand: [3, 6], far: [-7, 2], blade: [0.8, 0.6], brow: -1, reach: 13, tail: [-1, -2] },
        { body: 3, hip: 3, shift: 2, lean: -1, head: [3, 0], feet: [[-6, 2], 7], hand: [5, 5], far: [-11, -3.6], blade: [0.95, 0.3], brow: -1, mouth: 'open', reach: 15, hair: [0, 1], tail: [0, 2] },
        { body: 1, hip: 2, shift: 3, lean: -1, head: [4, 0], feet: [[-6, 5], 7], hand: [5.4, 4], far: [-12, -7.4], blade: [0.97, 0.1], brow: -1, mouth: 'open', reach: 16, hair: [-1, 0], tail: [-1, 1] },
        { body: 9, hip: 7, shift: -3, lean: -7, head: [1, 1], feet: [-13, 9], hand: [6, 1], far: [-10, 0.6], blade: [0.93, -0.36], brow: -1, mouth: 'wide', reach: 17, hair: [2, 0], tail: [6, -4] },
        { body: 9, hip: 7, shift: -3, lean: -6, head: [1, 2], feet: [-13, 9], hand: [6, 3], far: [-9.6, 1.6], blade: [0.98, -0.1], brow: -1, mouth: 'open', reach: 16, hair: [1, 1], tail: [4, -1] },
        { body: 7, hip: 5, shift: -1, lean: -4, head: [0, 1], feet: [-9, 7], hand: [1, 7.4], far: [-5, 5], blade: [-0.3, 0.95], brow: -1, reach: 11, hair: [-1, 0], tail: [0, -1] },
        { body: 4, hip: 3, lean: -2, feet: [-5, 5], hand: [-4.4, 6], far: [2.2, 7], blade: [-0.9, -0.44], tail: [0, 0] }] },
      // kena: frame pertama = badan tersentak (game berhenti sebentar di sini), kaki dan lengan masih di tempat pose dasar
      hurt: { name: 'kena', ms: [50, 50, 70, 80], parts: { play: 4 }, rigs: [
        { body: 4, hip: 3, shift: 1, lean: 4, head: [2, 0], feet: [[-6, 2], 5], hand: [-4, 5], far: [-3, 5], blade: [-0.8, 0.6], eyes: 'hurt', mouth: 'wide', reach: 12, hair: [-2, 0], tail: [-3, 0] },
        { body: 7, hip: 6, shift: 2, lean: 2, head: [1, 1], feet: [[-6, 3], 9], hand: [-3, 7], far: [-4, 6], blade: [-0.6, 0.8], eyes: 'hurt', mouth: 'wide', reach: 12, hair: [-1, -1], tail: [-3, -1] },
        { body: 8, hip: 6, shift: 1, lean: -4, head: [-1, 2], feet: [-5, 8], hand: [-3, 7], far: [-2, 6], blade: [-0.8, 0.6], eyes: 'hurt', reach: 12, hair: [1, 1], tail: [2, -2] },
        { body: 5, hip: 4, lean: -2, head: [0, 1], feet: [-5, 5], hand: [-4.4, 6], far: [2, 7], blade: [-0.96, -0.2], brow: -1, reach: 14, tail: [1, 0] }] },
      // mati: tersentak, terhuyung, lutut menyerah, bertumpu pada pedang, lalu roboh ke depan; frame terakhir ditahan
      die: { name: 'mati', ms: [70, 90, 110, 130, 140, 80, 60, 80, 140], parts: { play: 9 }, hold: true, rigs: [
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
      riposte: { ms: [50, 60, 60, 60, 60, 80], hit: 1, rigs: [
        { body: 10, hip: 8, shift: 1, lean: 2, head: [-1, 2], feet: [[-6, 0, 1], [6, 2, -2]], hand: [9, -3], far: [0.4, 4], blade: [0.5, -0.87], tw: 3, brow: -1, wz: 'behind', reach: 15, hair: [-1, 0], tail: [-1, 1] },
        { body: 3, hip: 1, lean: 0, head: [0, 2], feet: [[-8, 7, -3], [7, 4, 3]], hand: [5, 7], far: [8, 0], blade: [-0.2, 0.98], tw: 2, brow: -1, mouth: 'wide', reach: 16, hair: [0, -2], tail: [1, -6] },
        { body: 9, hip: 7, shift: -1, lean: -4, head: [0, 3], feet: [[-9, 0, 3], [8, 3, -3]], hand: [-7, 5], far: [7, 1], blade: [-0.8, 0.6], tw: -3, brow: -1, mouth: 'wide', reach: 16, hair: [1, -1], tail: [3, -4] },
        { body: 13, hip: 10, shift: -1, lean: -4, head: [1, 2], feet: [[-9, 0, 2], [9, 0, -2]], hand: [-10, -1], far: [4, 6], blade: [-0.6, -0.8], tw: -3, brow: -1, reach: 17, hair: [-1, 0], tail: [1, 0] },
        { body: 12, hip: 9, shift: -1, lean: -3, head: [1, 1], feet: [[-8, 0, 2], [8, 0, -1]], hand: [-9, 0], far: [3, 6.6], blade: [-0.7, -0.71], tw: -2, brow: -1, reach: 16, tail: [0, 0] },
        { tuck: true, body: 6, hip: 5, lean: -1, feet: [-6, 6], hand: [-1.6, 7.4], far: [0.2, 7.6], blade: [-0.7, 0.71], tw: -1, brow: -1, reach: 12, tail: [0, 0] }] },
      pull: { ms: [50, 50, 50, 50, 50, 60, 90, 100], hit: 3, rigs: [
        { tuck: true, body: 5, hip: 4, lean: 0, feet: [-5, 5], hand: [1, 3], far: [0.2, 6], blade: [0.2, 0.98], tw: 1, brow: -1, reach: 12, tail: [0, 0] },
        { body: 7, hip: 5, lean: 1, head: [0, 2], feet: [[-6, 0, 2], 6], hand: [5, 7], far: [1, 6], blade: [0.04, 1], tw: 2, brow: -1, mouth: 'open', reach: 17, hair: [0, -1], tail: [0, -3] },
        { body: 8, hip: 6, lean: 1, head: [0, 3], feet: [[-7, 0, 3], 7], hand: [5.4, 8], far: [-6, 7.4], blade: [-0.14, 0.99], tw: 2, brow: -1, mouth: 'open', reach: 17, hair: [0, -1], tail: [0, -2] },
        { body: 2, hip: 2, lean: 0, head: [0, -1], feet: [[-6, 0, 2], [7, 0, -1]], hand: [2, 2], far: [-5, 3], blade: [0.1, 0.99], tw: -1, brow: -1, mouth: 'wide', reach: 15, hair: [0, 2], tail: [0, 3] },
        { body: 1, hip: 2, lean: -1, head: [0, -2], feet: [[-6, 0, 2], [7, 0, -2]], hand: [-1, 1], far: [-4, 3], blade: [0.24, 0.97], tw: -2, brow: -1, mouth: 'wide', reach: 15, hair: [0, 2], tail: [0, 3] },
        { body: 3, hip: 3, lean: -1, head: [0, -1], feet: [[-6, 0, 1], [7, 0, -1]], hand: [-1, 2], far: [-3, 4], blade: [0.2, 0.98], tw: -1, brow: -1, reach: 14, hair: [0, 0], tail: [0, 0] },
        { tuck: true, body: 5, hip: 4, feet: [-6, 6], hand: [0, 5], far: [0.2, 6.6], blade: [-0.2, 0.98], brow: -1, reach: 12, tail: [0, 0] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }] },
      slam: { ms: [80, 90, 100, 100, 40, 40, 50, 50, 120, 120, 80, 70, 60], hit: 6, rigs: [
        { body: 8, hip: 6, lean: 0, head: [0, 2], feet: [-6, 6], hand: [5, 7], far: [-5, 7], blade: [0.2, 0.98], brow: -1, reach: 11, tail: [0, 0] },
        { body: 3, hip: 2, lean: 0, feet: [-6, 6], hand: [-2, -3], far: [2, -3], blade: [-0.4, -0.92], brow: -1, reach: 16, tail: [0, 1] },
        { body: -1, hip: 0, lean: 0, head: [0, 1], feet: [-6, 6], hand: [0.6, -9.6], far: [-0.6, -9.6], blade: [0.5, -0.87], brow: -1, mouth: 'open', wz: 'behind', reach: 23, tail: [0, -1] },
        { body: -2, hip: -1, lean: 0, head: [0, 1], feet: [-6, 6], hand: [0.8, -9.8], far: [-0.8, -9.8], blade: [0.56, -0.83], brow: -1, mouth: 'open', wz: 'behind', reach: 23, glint: true, tail: [0, -2] },
        { body: 1, hip: 1, lean: 0, head: [0, 1], feet: [-7, [7, 2, 1]], hand: [0.8, -9.4], far: [-0.8, -9.4], blade: [0.3, -0.95], brow: -1, mouth: 'wide', wz: 'behind', reach: 21, hair: [0, 1], tail: [0, -2] },
        { body: 6, hip: 5, lean: 0, head: [0, 3], feet: [[-8, 0, 1], [8, 0, 1]], hand: [6.4, 1], far: [-6.4, 1], blade: [0.02, 1], brow: -1, mouth: 'wide', reach: 10, hair: [0, -1], tail: [0, -4] },
        { body: 11, hip: 8, lean: 0, head: [0, 4], feet: [[-10, 0, 2], [10, 0, 2]], hand: [6.6, 6], far: [-6.6, 6], blade: [0, 1], brow: -1, mouth: 'wide', reach: 19, hair: [0, -2], tail: [0, -6] },
        { body: 13, hip: 9, lean: 0, head: [0, 5], feet: [[-10, 0, 2], [10, 0, 2]], hand: [6.6, 5], far: [-6.6, 5], blade: [0, 1], brow: -1, mouth: 'wide', reach: 18, hair: [0, 1], tail: [0, -4] },
        { body: 13, hip: 9, lean: 0, head: [0, 6], feet: [[-10, 0, 2], [10, 0, 2]], hand: [6.6, 5], far: [-6.6, 5], blade: [0, 1], brow: -1, reach: 18, hair: [0, 1], tail: [0, 0] },
        { body: 12, hip: 9, lean: 0, head: [0, 4], feet: [[-10, 0, 2], [10, 0, 2]], hand: [6.6, 5.4], far: [-6.6, 5.4], blade: [0, 1], brow: -1, reach: 18, hair: [0, 0], tail: [0, 0] },
        { body: 9, hip: 7, lean: 0, head: [0, 2], feet: [[-9, 0, 1], [9, 0, 1]], hand: [5, 6], far: [-5, 6], blade: [-0.1, 0.99], brow: -1, reach: 12, tail: [0, 0] },
        { tuck: true, body: 6, hip: 5, lean: 0, head: [0, 1], feet: [-7, 7], hand: [0, 7], far: [0.2, 7.6], blade: [-0.3, 0.95], brow: -1, reach: 12, tail: [0, 0] },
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
        // kepala menunduk ke balik bahu: ujung sapuan (21 px) terlihat di atas rambut, dan ujung pedang berhenti di situ juga
        { body: 11, hip: 8, lean: 2, head: [4, 5], feet: [[-4, 4, 3], [5, 0, -2]], hand: [-3.6, -4], far: [1, 6], blade: [0.05, -1], tw: 2, wz: 'front', reach: 15, hair: [0, 1], tail: [0, 5] },
        { body: 12, hip: 9, lean: 2, head: [4, 5], feet: [[-5, 0, -3], [4, 4, 3]], hand: [-3.6, -5], far: [1, 6], blade: [0.05, -1], tw: 2, wz: 'front', reach: 15, hair: [0, 0], tail: [1, 4] },
        { body: 12, hip: 9, lean: 1, head: [3, 4], feet: [[-7, 0, 2], [7, 0, -2]], hand: [-3.6, -5], far: [1, 6.6], blade: [0.05, -1], tw: 1, wz: 'front', reach: 14, hair: [0, -1], tail: [0, 1] },
        { body: 7, hip: 6, feet: [[-6, 0, 1], [6, 0, -1]], hand: [-3.4, 3], far: [0.6, 7], blade: [-0.94, 0.34], wz: 'front', reach: 12, tail: [0, 0] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }] },
      riposte: { ms: [50, 60, 60, 60, 60, 80], hit: 1, rigs: [
        { body: 10, hip: 8, shift: 1, lean: 2, head: [-1, 2], feet: [[-6, 0, -1], [6, 2, 2]], hand: [9, -1], far: [0.4, 4], blade: [0.6, 0.8], tw: 3, wz: 'front', reach: 14, hair: [-1, 0], tail: [-1, 1] },
        { body: 6, hip: 3, lean: 0, head: [0, 4], feet: [[-8, 4, 3], [7, 7, -3]], hand: [6, -7], far: [7, 0], blade: [0.3, -0.95], tw: 2, reach: 15, hair: [0, 1], tail: [1, 6] },
        { body: 10, hip: 8, shift: -1, lean: -4, head: [0, 4], feet: [[-9, 0, -3], [8, 3, 3]], hand: [-8, -4], far: [7, 1], blade: [-0.8, -0.6], tw: -3, reach: 16, hair: [1, 0], tail: [3, 3] },
        { body: 13, hip: 10, shift: -1, lean: -4, head: [1, 2], feet: [[-9, 0, -2], [9, 0, 2]], hand: [-10, 2], far: [4, 6], blade: [-0.8, 0.6], tw: -3, wz: 'front', reach: 17, hair: [-1, 0], tail: [1, 0] },
        { body: 12, hip: 9, shift: -1, lean: -3, head: [1, 1], feet: [[-8, 0, -2], [8, 0, 1]], hand: [-9, 3], far: [3, 6.6], blade: [-0.7, 0.71], tw: -2, wz: 'front', reach: 16, tail: [0, 0] },
        { tuck: true, body: 6, hip: 5, lean: -1, feet: [-6, 6], hand: [-1.6, 7.4], far: [0.2, 7.6], blade: [-0.5, 0.87], tw: -1, reach: 12, tail: [0, 0] }] },
      pull: { ms: [50, 50, 50, 50, 50, 60, 90, 100], hit: 3, rigs: [
        { tuck: true, body: 5, hip: 4, feet: [-5, 5], hand: [-2, 3], far: [0.2, 6], blade: [-0.3, -0.95], tw: -1, wz: 'front', reach: 12, tail: [0, 0] },
        { body: 5, hip: 4, lean: 1, head: [1, 0], feet: [[-6, 0, -2], 6], hand: [-4, -5], far: [1, 6], blade: [-0.1, -0.99], tw: 2, wz: 'front', reach: 19, hair: [0, 1], tail: [0, 3] },
        { body: 6, hip: 5, lean: 1, head: [1, 1], feet: [[-7, 0, -3], 7], hand: [-4, -6], far: [5, -3], blade: [0.2, -0.98], tw: 2, wz: 'front', reach: 18, hair: [0, 1], tail: [0, 2] },
        { body: 9, hip: 6, lean: -1, head: [0, 1], feet: [[-7, 0, -2], [7, 0, 2]], hand: [-5, 5], far: [4, 4], blade: [-0.2, -0.98], tw: -2, wz: 'front', reach: 17, hair: [0, -2], tail: [0, -3] },
        { body: 10, hip: 7, lean: -2, head: [0, 2], feet: [[-7, 0, -2], [8, 0, 3]], hand: [-6, 7], far: [3, 6], blade: [-0.34, -0.94], tw: -3, wz: 'front', reach: 17, hair: [0, -1], tail: [0, -3] },
        { body: 9, hip: 7, lean: -1, head: [0, 1], feet: [[-7, 0, -1], [7, 0, 2]], hand: [-5.4, 6.6], far: [3, 6.4], blade: [-0.3, -0.95], tw: -2, wz: 'front', reach: 16, hair: [0, 0], tail: [0, 0] },
        { tuck: true, body: 6, hip: 5, feet: [-6, 6], hand: [-3, 6.4], far: [0.2, 7], blade: [-0.6, -0.8], tw: -1, wz: 'front', reach: 13, tail: [0, 0] },
        { tuck: true, body: 4, hip: 3, feet: [-5, 5], hand: [-1.2, 7.8], far: [0.2, 7.6], reach: 12, blade: [-0.5, 0.87], tail: [0, 0] }] },
      slam: { ms: [80, 90, 100, 100, 40, 40, 50, 50, 120, 120, 80, 70, 60], hit: 6, rigs: [
        { body: 8, hip: 6, head: [0, 1], feet: [-6, 6], hand: [-1, 6], far: [1, 6], blade: [-0.7, 0.71], reach: 12, tail: [0, 0] },
        { body: 3, hip: 2, feet: [-6, 6], hand: [-2, -5], far: [2, -5], blade: [-0.3, -0.95], reach: 16, tail: [0, 1] },
        { body: -1, hip: 0, head: [0, -1], feet: [-6, 6], hand: [1, -9.6], far: [-1, -9.6], blade: [0.5, -0.87], over: true, reach: 23, tail: [0, -1] },
        { body: -2, hip: -1, head: [0, -1], feet: [-6, 6], hand: [1, -9.8], far: [-1, -9.8], blade: [0.56, -0.83], over: true, reach: 23, glint: true, tail: [0, -2] },
        { body: 1, hip: 1, feet: [-7, [7, 2, -1]], hand: [1, -9.4], far: [-1, -9.4], blade: [0.3, -0.95], over: true, reach: 21, hair: [0, 0], tail: [0, 1] },
        { body: 5, hip: 4, lean: -1, head: [0, 1], feet: [[-8, 0, -1], [8, 0, -1]], hand: [-6, -7], far: [-8, -6], blade: [-0.3, -0.95], reach: 13, hair: [0, 1], tail: [0, 3] },
        { body: 10, hip: 8, lean: 2, head: [4, 3], feet: [[-10, 0, -1], [10, 0, 1]], hand: [-4.6, -7.4], far: [-9, -4], blade: [-0.12, 0.99], reach: 14, hair: [0, 1], tail: [0, 5] },
        { body: 12, hip: 9, lean: 2, head: [4, 4], feet: [[-10, 0, -1], [10, 0, 1]], hand: [-4.6, -7.4], far: [-9, -4], blade: [-0.12, 0.99], reach: 13, hair: [0, 1], tail: [0, 3] },
        { body: 12, hip: 9, lean: 2, head: [4, 5], feet: [[-10, 0, -1], [10, 0, 1]], hand: [-4.6, -7.4], far: [-9, -4], blade: [-0.12, 0.99], reach: 13, hair: [0, 0], tail: [0, 0] },
        { body: 11, hip: 9, lean: 2, head: [4, 3], feet: [[-10, 0, -1], [10, 0, 1]], hand: [-4.6, -6.6], far: [-9, -3.4], blade: [-0.12, 0.99], reach: 13, tail: [0, 0] },
        { body: 8, hip: 7, lean: 0, head: [1, 1], feet: [[-9, 0, -1], [9, 0, 1]], hand: [-8, 0], far: [0, 4], blade: [-0.2, 0.98], reach: 13, tail: [0, 0] },
        { tuck: true, body: 6, hip: 5, head: [0, 1], feet: [-7, 7], hand: [-2.4, 7], far: [0.2, 7.6], blade: [-0.5, 0.87], reach: 12, tail: [0, 0] },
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
      // straight: lutut di garis pinggul-kaki, tidak keluar ke samping
      r.legs.push({ who: i ? 'B' : 'A', near: near, pts: [[hx, hy], q.straight ? [(hx + foot[0]) / 2, (hy + foot[1]) / 2] : mid([hx, hy], foot, Math.min(5.2, Math.hypot(foot[0] - hx, foot[1] - hy) * 0.53 + (lift ? 0.5 : 0)), s), foot], foot: foot, lift: lift, dl: 0 });
    });
    r.legs.sort(function (a, b) { return a.near - b.near; });
    [-1, 1].forEach(function (s0, i) {
      var s = s0 * m, tuck = q.tuck, from = [M.cx + s * ((tuck ? 6.6 : 7.5) - Math.abs(tw) * 0.3) + sh + lean, M.shoulderY + q.body + (i ? -tw : tw) * 0.5], h = i ? q.far : q.hand, w = [from[0] + h[0] * m, from[1] + h[1]];
      // tuck: lengan rapat, siku lurus di bawah bahu, tangan naik di depan badan atau turun di sampingnya (dari belakang: terayun ke depan = tertutup badan)
      var bend = i ? q.farBend : q.bend, elbow = bend ? [from[0] + bend[0] * m, from[1] + bend[1]] : tuck ? [from[0] + s * 0.3, from[1] + 4.2] : mid(from, w, 4.6, s);
      r.arms.push({ who: i ? 'L' : 'R', z: back ? (q.over ? 'over' : tuck && h[1] > 6 ? 'front' : 'back') : h[1] < -3 ? 'over' : 'front', pts: [from, elbow, w] });
    });
    r.hold = r.arms[0]; r.pads = [r.arms[0].pts[0], r.arms[1].pts[0]]; if (back) r.pads.reverse();
    r.shift = sh; r.lean = lean; r.head = [(q.head || [0, 0])[0] * m, (q.head || [0, 0])[1]]; r.blade = [q.blade[0] * m, q.blade[1]];
    r.hair = [(q.hair || [0, 0])[0] * m, (q.hair || [0, 0])[1]]; r.tail = [(q.tail || [0, 0])[0] * m, (q.tail || [0, 0])[1]];
    return r;
  }

  // satu frame untuk character.js: { M, dir (tampak yang digambar), rig, reach, count }
  function frame(cls, pose, dir, f) {
    var side = dir === 'left' || dir === 'right', S = SE.RT.SETS[cls], T = S && S[side ? 'side' : dir], P = T && T[pose];
    if (!P) throw new Error('no real-time frames: ' + cls + ' ' + pose + ' ' + dir);
    f = f % P.ms.length;
    // satu frame boleh memakai tampak lain (tebas putar); hadap kiri = cermin hadap kanan
    var q = P.rigs[f];
    if (q.view) { dir = dir === 'left' && (q.view === 'left' || q.view === 'right') ? (q.view === 'left' ? 'right' : 'left') : q.view; side = dir === 'left' || dir === 'right'; }
    var r = side ? SE.Poses.battleRig(M, P2B(P), dir, f) : frontRig(q, dir === 'up');
    if (!side) { r.body = q.body; r.hipDy = q.hip; r.tilt = 0; r.eyes = q.eyes || 'open'; r.mouth = q.mouth || 'closed'; r.brow = q.brow || 0; r.draw = {}; if (P.bow) r.hold = r.arms[1]; }
    else { r.hair = q.hair || [0, 0]; r.tail = q.tail || [0, 0]; }
    if (P.bow) r.draw = Object.assign({}, WOOD, q.draw);
    r.wz = q.wz; r.grim = q.brow < 0; r.spin = q.spin; r.air = q.air || 0; r.glint = q.glint;
    return { M: M, dir: dir, rig: r, reach: q.reach || REACH, count: P.ms.length };
  }
  function P2B(P) { return { frames: P.ms, rigs: P.rigs, swap: P.bow }; }
  var WOOD = { big: true, wood: 'staff' };  // busur battle dengan kayu terang: di depan celana gelap yang gelap tidak terbaca

  // ujung flanel di bawah zirah: bagian baju sendiri, tertinggal dari gerak badan (rig.tail = geser ujungnya)
  function tails(cv, V, rig) {
    var t = M.torso, y = M.hipY + 1, d = rig.tail, o = { hi: 'l', sh: 'br' };
    if (V.side) { var x = M.torsoSide.x + M.torsoSide.w - 4; cv.commit(cv.mask().poly([[x, y - 1], [x + 4.4, y - 1], [x + 5.4 + d[0], y + 5 + d[1]], [x + 1.6 + d[0], y + 5.6 + d[1]]]), 'top', o); return; }
    if (V.back) { cv.commit(cv.mask().poly([[t.x, y - 1], [t.x + t.w, y - 1], [t.x + t.w + 0.4 + d[0] * 0.6, y + 2.6 + d[1] * 0.5], [M.cx + d[0] * 0.6, y + 1.2 + d[1] * 0.3], [t.x - 0.4 + d[0] * 0.6, y + 2.6 + d[1] * 0.5]]), 'top', { hi: 'none', sh: 'br' }); return; }
    [-1, 1].forEach(function (s) { var x = M.cx + s * (t.w / 2 - 1); cv.commit(cv.mask().poly([[x - 1.8, y - 1], [x + 1.8, y - 1], [x + s * 1.6 + 1.6 + d[0], y + 5 + d[1]], [x + s * 1.6 - 1.4 + d[0], y + 5 + d[1]]]), 'top', o); });
  }

  // putar gambar (bahan + tingkat, sebelum garis luar) di tengah kotaknya, lalu turunkan sampai piksel terbawah di lantai: garis tetap 1 px
  function settle(cv, deg, air, floor, flip, turn) {
    var w = cv.w, h = cv.h, x0 = w, x1 = 0, y0 = h, y1 = 0, x, y, i;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (cv.m[y * w + x] >= 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    var cx = turn ? turn.cx : (x0 + x1) / 2, cy = turn ? turn.cy : (y0 + y1) / 2, a = (flip ? 1 : -1) * deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), low = 0;
    var m = cv.m.slice(), l = cv.l.slice(), p = cv.p.slice(), at = new Int32Array(w * h).fill(-1);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var dx = x - cx, dy = y - cy, u = Math.round(cx + c * dx + s * dy), v = Math.round(cy - s * dx + c * dy);
      if (u >= 0 && v >= 0 && u < w && v < h && m[v * w + u] >= 0) { at[y * w + x] = v * w + u; low = y; }
    }
    if (turn) low = turn.low;
    var d = floor - air - low;
    cv.m.fill(-1); cv.p.fill(-1);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = (y - d) * w + x; if (y - d >= 0 && y - d < h && at[i] >= 0) { var o = y * w + x, k = at[i]; cv.m[o] = m[k]; cv.l[o] = l[k]; cv.p[o] = p[k]; } }
    return { cx: cx, cy: cy, low: low };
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
    thrust: { kind: 'lane', r: 21, width: 18, frames: 5 },
    riposte: { kind: 'bolt', r: 23, arc: 120, frames: 5 }
  };
  function hash(a, b) { var n = Math.imul(a * 374761 + b * 668265 + 1274, 1103515245); return ((n ^ (n >>> 15)) >>> 0) % 1000 / 1000; }
  var FW = 104, FC = 52, COOL = ['#33548f', '#7fb4e6', '#cfeaff', '#ffffff'], WARM = ['#8a4a3a', '#e8963c', '#ffe08a', '#ffffff'], RED = ['#5a1524', '#d23a22', '#ffb347', '#fff6d0'], BOLT = ['#2f4a9e', '#ffc933', '#fff09a', '#ffffff'];
  // -> { w, h, data, anchor } atau null bila gerakan atau frame itu tanpa sapuan; frame terakhir kosong
  function slash(pose, f) {
    var S = FX[pose]; if (!S || !(f >= 0 && f < S.frames)) return null;
    var half = (S.arc || 0) / 2 * Math.PI / 180, col = (S.kind === 'slam' ? WARM : S.kind === 'cleave' ? RED : S.kind === 'bolt' ? BOLT : COOL).map(SE.color.hex2rgb), data = new Uint8ClampedArray(FW * FW * 4), j, k, p;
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
      // mata tombak padat di depan badan, lalu lorong selebar pukulan di belakangnya. Mulai 27 px di belakang poros: hadap bawah, kepala ada di antaranya
      var x, y, tip = S.r, open = [0, 0, 0.45, 0.75][f], back = [36, 50, 50, 50][f];
      for (x = 3; x <= tip && f < 3; x++) for (y = -9; y <= 9; y++) {
        var edge = 9.4 * Math.sqrt((tip + 0.6 - x) / 13), ay = Math.abs(y), inner = x < 9 ? 6 + (9 - x) / 5 : 0;
        if (ay > Math.min(9, edge) || ay < inner || open && hash(x >> 1, y + 60) < open + 0.15) continue;
        put(FC + x, FC + y, ay > Math.min(9, edge) - 1.2 || x === tip ? 0 : f > 1 ? 1 : ay > Math.min(9, edge) - 2.6 ? 1 : ay < inner + 1.2 && x < 9 ? 2 : 3);
      }
      for (y = -9; y <= 9; y++) {
        var rail = Math.abs(y) === 9, near = Math.abs(y) === 8, to = back - (rail ? 0 : Math.round(12 * hash(y + 9, 53))) - Math.abs(y) % 2;
        if (!rail && !near && hash(y + 9, 55) < 0.45 + open / 2) continue;
        for (x = 27 + (rail || near ? 0 : Math.round(5 * hash(y + 9, 56))) + [0, 0, 6, 14][f]; x <= to; x++) if (!(open && hash(x >> 2, y + 80) < open)) put(FC - x, FC + y, rail ? 0 : near ? 1 : f < 2 && y % 3 === 0 ? 3 : 2);
      }
    } else if (S.kind === 'bolt') {
      // kilat: tepi luar mengikuti busur, tepi dalamnya patah-patah seperti petir; penuh di dua frame kena karena ia masih melesat
      var r, d, t;
      for (k = 0; k <= 700; k++) {
        var u = -1 + k / 350; t = (u + 1) / 2 * 7; var saw = t % 1, thick = (1.5 + 8.5 * Math.pow(Math.sin(Math.PI * Math.pow(k / 700, 1.35)), 1.2)) * (0.45 + 0.75 * (Math.floor(t) % 2 ? saw : 1 - saw)) * [1, 1, 0.6, 0.4][f];
        if (f === 1 && u < -0.75 || f > 1 && (u < [0, 0, -0.35, 0.2][f] || hash(Math.floor(t * 3), 61) < [0, 0, 0.3, 0.5][f])) continue;
        for (d = 0; d < thick || d < 1; d += 0.5) { p = pt(u, S.r - d); put(p[0], p[1], d < 1 ? 0 : d < 2 || d > thick - 1.2 ? 1 : f < 2 ? 3 : 2); }
      }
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

  /* ---------- lantai retak (hantaman): efek di lantai, di bawah semua tokoh; satu baris, tidak diputar ----------
     Lingkaran r = radius area kena, jangkar = pusatnya (ahead px di depan hero). Frame 0 = frame kena: bibir penuh supaya areanya terbaca. Tidak ada piksel di luar r. */
  var CRACK = { r: 46, ahead: 24, w: 96, h: 96, x: 48, y: 48, ms: [50, 60, 80, 160, 160, 120, 100, 80] };
  function crack(f) {
    if (!(Number.isInteger(f) && f >= 0 && f < CRACK.ms.length)) throw new Error('no crack frame: ' + f + ' (0 to ' + (CRACK.ms.length - 1) + ')');
    var C = CRACK, col = ['#2b1a18', '#5a3a28', '#a87848', '#e8b878', '#fff0c8'].map(SE.color.hex2rgb), data = new Uint8ClampedArray(C.w * C.h * 4), i, k, a, r;
    var grow = [0.55, 1, 1, 1, 1, 0.8, 0.55, 0][f], rim = [1, 1, 0.72, 0.5, 0.34, 0.2, 0, 0][f];
    function put(x, y, lv, under) {
      x = Math.round(x); y = Math.round(y); if (Math.hypot(x, y) > C.r + 0.3) return;
      var j = ((y + C.y) * C.w + x + C.x) * 4; if (under && data[j + 3]) return;
      data[j] = col[lv][0]; data[j + 1] = col[lv][1]; data[j + 2] = col[lv][2]; data[j + 3] = 255;
    }
    function done() { return { w: C.w, h: C.h, data: data, anchor: { x: C.x, y: C.y } }; }
    if (f === C.ms.length - 1) return done();
    // garis patah dari (a, r0) ke r1; tebal menipis ke ujung, tepi bawahnya kena cahaya
    function split(a0, r0, r1, seed, fat) {
      var a = a0, px = Math.cos(a) * r0, py = Math.sin(a) * r0, n = Math.max(2, Math.round((r1 - r0) / 6)), stop = r0 + (r1 - r0) * grow;
      for (var s = 1; s <= n; s++) {
        var q = r0 + (r1 - r0) * s / n, b = a0 + (hash(s, seed) - 0.5) * 0.36, x = Math.cos(b) * q, y = Math.sin(b) * q;
        for (var t = 0; t <= 12; t++) { var u = px + (x - px) * t / 12, v = py + (y - py) * t / 12, d = Math.hypot(u, v); if (d > stop) return; var w = fat * (1 - (d - r0) / (r1 - r0 + 6)); for (var e = 0; e <= w; e += 0.7) { put(u, v + e, 0); if (e) put(u + e * 0.6, v, 0); } put(u, v + Math.max(0, w) + 1, f < 2 ? 3 : 2, true); }
        px = x; py = y;
      }
    }
    for (i = 0; i < 9; i++) {
      a = (i + 0.5 * hash(i, 71)) * Math.PI * 2 / 9; split(a, 3, 46, 80 + i, 2.2);
      r = 16 + 12 * hash(i, 72); split(a + 0.16, r, r + 14 + 6 * hash(i, 73), 90 + i, 1);
      if (i % 2) split(a - 0.2, r + 8, 45, 100 + i, 0.8);
    }
    // bibir: lempeng yang terangkat di tepi area
    for (k = 0; k < 720; k++) { a = k / 720 * Math.PI * 2; if (hash(Math.floor(k / 20), 61) > rim) continue; put(Math.cos(a) * 46, Math.sin(a) * 46, f < 2 ? 3 : 1); put(Math.cos(a) * 45, Math.sin(a) * 45, f < 1 ? 4 : f < 3 ? 2 : 0); if (f < 2 && k % 40 < 24) put(Math.cos(a) * 44, Math.sin(a) * 44, 2); }
    // kawah kecil di titik hunjam dan kilat pertama
    for (var y = -5; y <= 5; y++) for (var x = -7; x <= 7; x++) if (x * x / 49 + y * y / 25 <= 1 - 0.3 * hash(x + 9, y + 70) && grow > 0.6) put(x, y, y > 2 ? 1 : 0);
    if (f < 2) for (i = 0; i < 12; i++) { a = i * Math.PI / 6 + 0.2; for (r = 6; r < (i % 2 ? 15 : 24) * (f ? 0.7 : 1); r += 0.5) { put(Math.cos(a) * r, Math.sin(a) * r, 4); if (r < 12) put(Math.cos(a) * r, Math.sin(a) * r + 1, 3); } }
    // kerikil terlempar lalu jatuh
    if (f < 5) for (i = 0; i < 16; i++) { a = hash(i, 63) * Math.PI * 2; r = 16 + 26 * hash(i, 64); var up = [5, 9, 6, 0, 0][f] * hash(i, 65); put(Math.cos(a) * r, Math.sin(a) * r - up, 3); put(Math.cos(a) * r + 1, Math.sin(a) * r - up, 2); put(Math.cos(a) * r, Math.sin(a) * r - up + 1, 1); }
    return done();
  }

  SE.RT = { SETS: { warrior: WARRIOR }, CRACK: CRACK, crack: crack, DUST: DUST, dust: dust, tails: tails, M: M, WARRIOR: WARRIOR, FX: FX, frame: frame, settle: settle, mid: mid, slash: slash };
})(typeof globalThis !== 'undefined' ? globalThis : this);
