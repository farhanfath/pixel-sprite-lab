/* Sprite Lab — rt.js
 * Gerakan real-time ELYVANE (contoh gaya, titik cek 1): Warrior tampak samping dan depan, Babi Hutan tampak samping.
 * Belum masuk eksporter atau halaman; hanya scripts/rt-contoh.mjs yang memuatnya.
 *
 * ms = lama tiap frame. hit = frame pertama fase kena: jumlah ms sebelum frame itu = ancang-ancang di prototipe-realtime-angka.md.
 * Rig samping memakai format Poses.BATTLE (menghadap kiri; kanan = cermin). Rig depan: feet/hand/far dari tengah atau bahunya sendiri,
 * hand = tangan pedang (kiri layar), tw = bahu kiri layar turun dan bahu kanan naik.
 * Tambahan: spin = seluruh badan berputar (derajat, + = ke depan) lalu diturunkan ke lantai, air = tinggi dari lantai,
 * reach = panjang bilah (memendek saat mengarah ke/menjauhi kamera), wz = 'behind' | 'front', view = tampak lain untuk satu frame.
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

  var WARRIOR = {
    side: {
      idle: { ms: [160, 120, 160, 160, 120, 160], loop: true, rigs: [
        { body: 3, hip: 2, lean: -1, feet: [-4, 4], hand: [-4.4, 5.6], far: [2, 7], blade: [-0.86, -0.5] },
        { body: 2, hip: 2, lean: -1, head: [0, 1], feet: [-4, 4], hand: [-4.6, 5.2], far: [2.2, 7.2], blade: [-0.83, -0.56] },
        { body: 1, hip: 1, lean: -1, head: [0, 1], feet: [-4, 4], hand: [-4.8, 4.8], far: [2.6, 7.4], blade: [-0.78, -0.62] },
        { body: 1, hip: 1, lean: -1, feet: [-4, 4], hand: [-4.8, 4.4], far: [2.8, 7.4], blade: [-0.74, -0.67] },
        { body: 2, hip: 1, lean: -1, head: [0, -1], feet: [-4, 4], hand: [-4.6, 4.8], far: [2.4, 7.2], blade: [-0.78, -0.62], eyes: 'blink' },
        { body: 3, hip: 2, lean: -1, head: [0, -1], feet: [-4, 4], hand: [-4.4, 5.4], far: [2, 7], blade: [-0.83, -0.56] }] },
      // 95 px/detik: tapak yang menapak mundur 5,7 px per frame, jadi tidak meluncur di tanah
      run: { ms: [60, 60, 60, 60, 60, 60, 60, 60], loop: true, rigs: [
        { body: 2, hip: 1, lean: -4, feet: [-8, [8, 5]], hand: [6, 4], far: [-6.6, 3], blade: [0.93, 0.36] },
        { body: 4, hip: 2, lean: -4, head: [0, 1], feet: [-2.3, [5, 6]], hand: [5, 5.4], far: [-5, 4.6], blade: [0.88, 0.48] },
        { body: 2, hip: 1, lean: -5, feet: [3.4, [-3, 5]], hand: [1.6, 7], far: [0, 7], blade: [0.84, 0.54] },
        { body: 0, hip: 0, lean: -5, head: [0, -1], feet: [[8, 2], [-7, 4]], hand: [-1.6, 7], far: [4, 5.6], blade: [0.9, 0.44] },
        { body: 2, hip: 1, lean: -4, feet: [[8, 5], -8], hand: [-3.6, 6.2], far: [6, 4], blade: [0.95, 0.3] },
        { body: 4, hip: 2, lean: -4, head: [0, 1], feet: [[5, 6], -2.3], hand: [-2.6, 6.6], far: [5, 5], blade: [0.92, 0.4] },
        { body: 2, hip: 1, lean: -5, feet: [[-3, 5], 3.4], hand: [1, 7], far: [0.6, 7], blade: [0.86, 0.5] },
        { body: 0, hip: 0, lean: -5, head: [0, -1], feet: [[-7, 4], [8, 2]], hand: [4.6, 5.4], far: [-4, 5], blade: [0.92, 0.38] }] },
      // 1: tebas turun; 2 menyambung dari pedang yang tertinggal di bawah belakang; 3 menyambung dari pedang di atas belakang
      light1: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { body: 3, hip: 3, shift: 2, lean: 3, head: [-2, 0], feet: [[-4, 2], 5], hand: [5, -5], far: [-6.4, 3], blade: [0.8, -0.6], brow: -1, over: true },
        { body: 2, hip: 2, shift: -1, lean: 0, feet: [-8, 6], hand: [-1.6, -8.4], far: [-3, 5], blade: [-0.1, -0.99], brow: -1, mouth: 'open', over: true },
        { body: 4, hip: 3, shift: -2, lean: -4, feet: [-10, 7], hand: [-8.6, 0.6], far: [5, 4], blade: [-0.97, 0.24], brow: -1, mouth: 'wide' },
        { body: 5, hip: 4, shift: -2, lean: -5, head: [0, 1], feet: [-10, 7], hand: [-5, 7], far: [7, 2], blade: [-0.5, 0.87], brow: -1, mouth: 'wide' },
        { body: 6, hip: 4, shift: -2, lean: -5, head: [0, 1], feet: [-10, 7], hand: [1.4, 8.4], far: [7, 0.6], blade: [0.7, 0.71], brow: -1 },
        { body: 5, hip: 4, shift: -2, lean: -4, feet: [-9, 6], hand: [4, 7], far: [5.6, 3], blade: [0.93, 0.36], brow: -1 },
        { body: 5, hip: 4, shift: -1, lean: -3, feet: [-8, 6], hand: [5.2, 6.2], far: [2, 6], blade: [0.98, 0.2], brow: -1 }] },
      light2: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { body: 7, hip: 5, shift: 1, lean: -1, head: [-1, 1], feet: [-6, 7], hand: [6, 5.4], far: [-6, 4], blade: [0.98, 0.17], brow: -1 },
        { body: 6, hip: 4, shift: -1, lean: -3, feet: [[-9, 1], 7], hand: [0, 8.6], far: [-2, 6.6], blade: [0.2, 0.98], brow: -1, mouth: 'open' },
        { body: 3, hip: 3, shift: -2, lean: -3, feet: [-10, 7], hand: [-8.8, 1.6], far: [5, 4.6], blade: [-0.98, -0.2], brow: -1, mouth: 'wide' },
        { body: 1, hip: 2, shift: -2, lean: 0, head: [0, -1], feet: [-10, 7], hand: [-5.4, -6.6], far: [6.4, 4], blade: [-0.52, -0.85], brow: -1, mouth: 'wide', over: true },
        { body: 0, hip: 1, shift: -1, lean: 2, head: [-1, 0], feet: [-9, 6], hand: [0.6, -8.8], far: [6, 5], blade: [0.42, -0.91], brow: -1, over: true },
        { body: 1, hip: 2, shift: -1, lean: 2, head: [-1, 0], feet: [-8, 6], hand: [3.6, -7.6], far: [2, 6.6], blade: [0.83, -0.56], brow: -1, over: true },
        { body: 2, hip: 2, shift: 0, lean: 2, head: [-1, 0], feet: [-7, 6], hand: [4.6, -6.6], far: [-3, 6], blade: [0.93, -0.36], brow: -1, over: true }] },
      light3: { ms: [60, 60, 40, 60, 60, 80, 80, 60], hit: 2, rigs: [
        { body: 5, hip: 5, shift: 3, lean: 3, head: [-2, 1], feet: [-3, 7], hand: [6, -4], far: [4, -3], blade: [0.97, 0.24], brow: -1, over: true },
        { body: -1, hip: -2, shift: -1, lean: 3, head: [-1, -1], feet: [[-7, 6], [6, 3]], hand: [2.4, -8.6], far: [1, -8], blade: [0.86, -0.5], brow: -1, mouth: 'open', over: true },
        { body: 4, hip: 3, shift: -3, lean: -5, head: [0, 1], feet: [-12, 8], hand: [-8.6, 1.4], far: [-8, 2.6], blade: [-0.93, 0.36], brow: -1, mouth: 'wide' },
        { body: 8, hip: 6, shift: -3, lean: -7, head: [1, 2], feet: [-12, 8], hand: [-6.4, 6], far: [-6, 6.6], blade: [-0.83, 0.56], brow: -1, mouth: 'wide' },
        { body: 9, hip: 7, shift: -3, lean: -7, head: [1, 2], feet: [-12, 8], hand: [-5.4, 6.4], far: [-5, 7], blade: [-0.9, 0.44], brow: -1 },
        { body: 8, hip: 6, shift: -3, lean: -6, head: [1, 1], feet: [-12, 8], hand: [-5.6, 6.6], far: [-2, 7.4], blade: [-0.92, 0.38], brow: -1 },
        { body: 5, hip: 4, shift: -2, lean: -3, feet: [-8, 6], hand: [-3, 7.6], far: [3, 7], blade: [-0.98, 0.2], brow: -1 },
        { body: 4, hip: 3, shift: 0, lean: -2, feet: [-5, 5], hand: [-4, 6.4], far: [2.4, 7], blade: [-0.94, -0.34] }] },
      // berguling: 5 frame = 0,22 detik perpindahan, 2 frame = 0,10 pulih
      dodge: { ms: [40, 40, 40, 40, 60, 40, 60], move: 5, rigs: [
        { body: 7, hip: 5, shift: -3, lean: -8, head: [-1, 2], feet: [-7, [9, 1]], hand: [2, 8], far: [-7, 5.6], blade: [0.98, 0.2], brow: -1 },
        { body: 8, hip: 7, lean: -6, head: [1, 3], feet: [[-4, 3], [3, 3]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 65, air: 2, reach: 12 },
        { body: 9, hip: 8, lean: -6, head: [2, 4], feet: [[-5, 4], [-1, 4]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 150, reach: 12 },
        { body: 9, hip: 8, lean: -6, head: [2, 4], feet: [[-5, 4], [-1, 4]], hand: [-5, 6], far: [-5.6, 6], blade: [0.8, 0.6], eyes: 'blink', spin: 240, reach: 12 },
        { body: 9, hip: 7, lean: -5, head: [1, 3], feet: [[-6, 2], [1, 3]], hand: [-3, 7], far: [-6, 5], blade: [0.9, 0.44], brow: -1, spin: 325, reach: 13 },
        { body: 9, hip: 7, shift: 1, lean: -3, head: [0, 1], feet: [-7, 7], hand: [4, 7], far: [-6, 5], blade: [0.98, -0.2], brow: -1 },
        { body: 5, hip: 4, shift: 1, lean: -1, feet: [-5, 5], hand: [0, 8], far: [-2, 7], blade: [-0.6, 0.8], brow: -1 }] }
    },
    down: {
      idle: { ms: [160, 120, 160, 160, 120, 160], loop: true, rigs: [
        { body: 3, hip: 2, lean: -1, feet: [-5, 5], hand: [-3.6, 7], far: [2.4, 6.6], blade: [-0.8, 0.6], tw: 1 },
        { body: 2, hip: 2, lean: -1, head: [0, 1], feet: [-5, 5], hand: [-3.8, 6.8], far: [2.6, 6.6], blade: [-0.84, 0.54], tw: 1 },
        { body: 1, hip: 1, lean: -1, head: [0, 1], feet: [-5, 5], hand: [-4.2, 6.6], far: [2.8, 6.8], blade: [-0.88, 0.47], tw: 1 },
        { body: 1, hip: 1, lean: 0, feet: [-5, 5], hand: [-4.4, 6.4], far: [2.8, 7], blade: [-0.9, 0.42], tw: 1 },
        { body: 2, hip: 1, lean: 0, head: [0, -1], feet: [-5, 5], hand: [-4.2, 6.6], far: [2.6, 6.8], blade: [-0.88, 0.47], tw: 1, eyes: 'blink' },
        { body: 3, hip: 2, lean: -1, head: [0, -1], feet: [-5, 5], hand: [-3.8, 6.8], far: [2.4, 6.6], blade: [-0.84, 0.54], tw: 1 }] },
      run: { ms: [60, 60, 60, 60, 60, 60, 60, 60], loop: true, rigs: [
        { body: 3, hip: 1, lean: 1, head: [0, 1], feet: [[-3.4, 0, 2], [3.4, 7]], hand: [-4, 4], far: [-1.6, 5], blade: [-0.7, -0.71], tw: -1, reach: 13 },
        { body: 4, hip: 2, lean: 1, head: [0, 1], feet: [-3, [3.6, 8]], hand: [-4.6, 4.8], far: [-0.6, 5.6], blade: [-0.8, -0.6], tw: -1, reach: 13 },
        { body: 2, hip: 1, lean: 0, feet: [[-3, 0, -2], [3.4, 5]], hand: [-4.4, 6], far: [2, 6], blade: [-0.92, -0.4], reach: 14 },
        { body: 0, hip: 0, lean: -1, head: [0, -1], feet: [[-3.4, 3, -2], [3.2, 2]], hand: [-3.8, 6.8], far: [3, 5], blade: [-0.98, -0.2], tw: 1, reach: 14 },
        { body: 3, hip: 1, lean: -1, head: [0, 1], feet: [[-3.4, 7], [3.4, 0, 2]], hand: [-3, 7], far: [4, 4], blade: [-0.98, 0.17], tw: 1 },
        { body: 4, hip: 2, lean: -1, head: [0, 1], feet: [[-3.6, 8], 3], hand: [-3.2, 7], far: [4.4, 4.6], blade: [-0.97, 0.26], tw: 1 },
        { body: 2, hip: 1, lean: 0, feet: [[-3.4, 5], [3, 0, -2]], hand: [-4, 6.2], far: [2.6, 6], blade: [-0.98, -0.1], reach: 14 },
        { body: 0, hip: 0, lean: 1, head: [0, -1], feet: [[-3.2, 2], [3.4, 3, -2]], hand: [-4.2, 5], far: [0, 6], blade: [-0.86, -0.5], tw: -1, reach: 14 }] },
      light1: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { body: 3, hip: 3, shift: -1, lean: -3, head: [1, 0], feet: [-6, [5, 2]], hand: [-4.6, -5.6], far: [-2, 4.4], blade: [0.2, -0.98], tw: -2, brow: -1, wz: 'behind', reach: 13 },
        { body: 2, hip: 2, lean: -2, feet: [-6, [5, 1, 2]], hand: [-7.4, -3.4], far: [0, 5], blade: [-0.93, -0.36], tw: -1, brow: -1, mouth: 'open' },
        { body: 5, hip: 3, shift: 1, lean: 1, head: [0, 1], feet: [-6, [6, 0, 3]], hand: [1.4, 7.4], far: [4, 4], blade: [-0.3, 0.95], tw: 2, brow: -1, mouth: 'wide', reach: 17 },
        { body: 6, hip: 4, shift: 1, lean: 3, head: [0, 1], feet: [-6, [6, 0, 3]], hand: [7, 6], far: [5.4, 2], blade: [0.72, 0.7], tw: 3, brow: -1, mouth: 'wide', reach: 16 },
        { body: 6, hip: 4, shift: 1, lean: 4, head: [-1, 1], feet: [-6, [6, 0, 3]], hand: [8.6, 2.6], far: [6, 2.4], blade: [0.99, 0.1], tw: 3, brow: -1 },
        { body: 5, hip: 4, shift: 1, lean: 3, head: [-1, 0], feet: [-6, [6, 0, 2]], hand: [8.8, 1.4], far: [5, 4], blade: [0.95, -0.3], tw: 2, brow: -1 },
        { body: 5, hip: 4, shift: 1, lean: 3, head: [-1, 0], feet: [-6, [6, 0, 2]], hand: [8.8, 1], far: [4, 5.4], blade: [0.9, -0.44], tw: 2, brow: -1, reach: 14 }] },
      light2: { ms: [40, 40, 40, 40, 40, 60, 60], hit: 2, rigs: [
        { body: 7, hip: 5, shift: 2, lean: 4, head: [-1, 1], feet: [[-6, 1], [7, 0, 1]], hand: [9, 0.4], far: [6, 3], blade: [0.8, -0.6], tw: 2, brow: -1, reach: 13 },
        { body: 6, hip: 4, shift: 1, lean: 3, head: [-1, 0], feet: [[-6, 1, 2], [6, 0, 1]], hand: [8.6, 4], far: [6, 2], blade: [0.95, 0.3], tw: 2, brow: -1, mouth: 'open' },
        { body: 5, hip: 4, shift: -1, lean: 0, head: [0, 1], feet: [[-7, 0, 3], 6], hand: [2, 7.6], far: [5, 5], blade: [0.25, 0.97], tw: 0, brow: -1, mouth: 'wide', reach: 17 },
        { body: 5, hip: 4, shift: -2, lean: -3, feet: [[-7, 0, 3], 6], hand: [-6.6, 5.4], far: [3, 6], blade: [-0.84, 0.54], tw: -1, brow: -1, mouth: 'wide', reach: 16 },
        { body: 3, hip: 3, shift: -2, lean: -4, head: [1, 0], feet: [[-7, 0, 3], 6], hand: [-8.4, -1], far: [1, 6], blade: [-0.92, -0.4], tw: -3, brow: -1 },
        { body: 2, hip: 2, shift: -1, lean: -3, head: [1, 0], feet: [[-6, 0, 2], 6], hand: [-6.6, -5], far: [-1, 5.6], blade: [-0.6, -0.8], tw: -3, brow: -1 },
        { body: 2, hip: 2, shift: -1, lean: -2, head: [1, 0], feet: [[-6, 0, 1], 5], hand: [-5, -6.8], far: [-2, 5], blade: [-0.26, -0.97], tw: -3, brow: -1, reach: 14 }] },
      light3: { ms: [60, 60, 40, 60, 60, 80, 80, 60], hit: 2, rigs: [
        { body: 6, hip: 5, lean: -2, head: [1, 1], feet: [-7, 6], hand: [-3.4, -7.6], far: [-3, 3], blade: [0.5, -0.87], tw: -3, brow: -1, wz: 'behind', reach: 13 },
        { body: 0, hip: -1, lean: 0, head: [0, -1], feet: [[-6, 6], [6, 6]], hand: [-1, -9], far: [1, -8.6], blade: [0.16, -0.99], tw: 0, brow: -1, mouth: 'open', wz: 'behind', reach: 15 },
        { body: 5, hip: 4, lean: 0, head: [0, 2], feet: [[-8, 0, 3], [7, 0, 0]], hand: [3, 7.4], far: [-7, 6.6], blade: [-0.4, 0.92], brow: -1, mouth: 'wide', reach: 19 },
        { body: 9, hip: 7, lean: 0, head: [0, 3], feet: [[-9, 0, 2], [9, 0, 1]], shift: 1, hand: [7.6, 6.6], far: [-3.4, 8], blade: [0.5, 0.87], tw: 2, brow: -1, mouth: 'wide', reach: 18 },
        { body: 10, hip: 8, lean: 0, head: [0, 3], feet: [[-9, 0, 2], [9, 0, 1]], shift: 1, hand: [8.4, 5.4], far: [-2, 8], blade: [0.8, 0.6], tw: 3, brow: -1, reach: 16 },
        { body: 8, hip: 7, lean: 0, head: [0, 2], feet: [[-9, 0, 2], [9, 0, 1]], shift: 1, hand: [8, 5.6], far: [2, 7.6], blade: [0.72, 0.69], tw: 2, brow: -1, reach: 15 },
        { body: 5, hip: 4, lean: -1, head: [0, 1], feet: [[-7, 0, 1], 7], hand: [0, 8], far: [2, 7], blade: [-0.5, 0.87], brow: -1 },
        { body: 4, hip: 3, lean: -1, feet: [-5, 5], hand: [-3, 7.4], far: [2.4, 6.6], blade: [-0.74, 0.67], tw: 1 }] },
      // berguling ke arah kamera: ubun-ubun, punggung (terbalik), lalu wajah lagi
      dodge: { ms: [40, 40, 40, 40, 60, 40, 60], move: 5, rigs: [
        { body: 9, hip: 6, head: [0, 4], feet: [[-6, 0], [6, 3]], hand: [-5, 6], far: [5, 6], blade: [-0.9, -0.44], brow: -1, reach: 13 },
        { body: 11, hip: 8, head: [0, 9], feet: [[-4, 5], [4, 5]], hand: [-3, 8], far: [3, 8], blade: [-0.94, 0.34], eyes: 'blink', reach: 12, air: 2, wz: 'behind' },
        { view: 'up', body: 11, hip: 8, head: [0, 5], feet: [[-4, 3], [4, 3]], hand: [2, 7], far: [-2, 7], blade: [0.94, -0.34], spin: 180, reach: 12 },
        { view: 'up', body: 12, hip: 7, head: [0, 9], feet: [[-5, 1], [5, 1]], hand: [2, 7], far: [-2, 7], blade: [0.94, 0.2], spin: 180, reach: 12 },
        { body: 13, hip: 10, head: [0, 3], feet: [[-6, 4, 3], [6, 4, 3]], hand: [-5, 5], far: [5, 5], blade: [-0.98, 0.2], eyes: 'blink', reach: 13 },
        { body: 10, hip: 7, lean: -1, head: [0, 2], feet: [-8, 8], hand: [-6, 5], far: [4, 6], blade: [-0.98, -0.2], brow: -1 },
        { body: 5, hip: 4, lean: -1, head: [0, 1], feet: [-6, 6], hand: [-4.4, 6.4], far: [2.8, 6.8], blade: [-0.9, 0.42], brow: -1, tw: 1 }] }
    }
  };

  // sendi tengah: ruas sama panjang l, menekuk ke sisi `out` (tanda x)
  function mid(a, b, l, out) {
    var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.1, Math.hypot(dx, dy)), q = Math.sqrt(Math.max(0, l * l - d * d / 4));
    var nx = -dy / d, ny = dx / d; if (nx * out < 0) { nx = -nx; ny = -ny; }
    return [(a[0] + b[0]) / 2 + nx * q, (a[1] + b[1]) / 2 + ny * q];
  }
  function frontRig(q, back) {
    var sh = q.shift || 0, lean = q.lean || 0, tw = q.tw || 0, r = { arms: [], legs: [], sit: false, sway: 0, prop: null };
    [-1, 1].forEach(function (s, i) {
      var f = q.feet[i], x = f.length ? f[0] : f, lift = f[1] || 0, hx = M.cx + s * 3.5, hy = M.hipY + 2 + q.hip, foot = [M.cx + x - sh, M.footY - lift + (f[2] || 0)];
      r.legs.push({ who: i ? 'B' : 'A', pts: [[hx, hy], mid([hx, hy], foot, lift ? 5.2 : Math.min(5.2, Math.hypot(foot[0] - hx, foot[1] - hy) * 0.53), s), foot], foot: foot, lift: lift, dl: lift > 4 ? -1 : 0 });
    });
    [-1, 1].forEach(function (s, i) {
      var from = [M.cx + s * (7.5 - Math.abs(tw) * 0.3) + sh + lean, M.shoulderY + q.body + (i ? -tw : tw) * 0.5], h = i ? q.far : q.hand, w = [from[0] + h[0], from[1] + h[1]];
      r.arms.push({ who: (i === 0) !== back ? 'R' : 'L', z: h[1] < -3 ? 'over' : back ? 'back' : 'front', pts: [from, mid(from, w, 4.6, s), w] });
    });
    r.hold = r.arms[0]; r.pads = [r.arms[0].pts[0], r.arms[1].pts[0]];
    return r;
  }

  // satu frame untuk character.js: { M, dir (tampak yang digambar), rig, reach, count }
  function frame(cls, pose, dir, f) {
    var side = dir === 'left' || dir === 'right', T = cls === 'warrior' && WARRIOR[side ? 'side' : dir], P = T && T[pose];
    if (!P) throw new Error('no real-time frames: ' + cls + ' ' + pose + ' ' + dir);
    f = f % P.ms.length;
    var q = P.rigs[f], r = side ? SE.Poses.battleRig(M, P2B(P), dir, f) : frontRig(q, q.view === 'up');
    if (!side) { r.body = q.body; r.hipDy = q.hip; r.shift = q.shift || 0; r.lean = q.lean || 0; r.head = q.head || [0, 0]; r.tilt = 0; r.eyes = q.eyes || 'open'; r.mouth = q.mouth || 'closed'; r.brow = q.brow || 0; r.blade = q.blade; r.draw = {}; }
    r.wz = q.wz; r.grim = q.brow < 0; r.spin = q.spin; r.air = q.air || 0;
    return { M: M, dir: q.view || dir, rig: r, reach: q.reach || REACH, count: P.ms.length };
  }
  function P2B(P) { return { frames: P.ms, rigs: P.rigs }; }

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

  /* ---------- sapuan pedang: lembar terpisah dari badan, frame sejajar dengan frame serangan ----------
     Sabit tidak simetris: kepala tebal dan terang, ekor tipis dan pecah. Lapisan: bayangan biru, badan, inti putih, garis angin, percik.
     from/to = sudut (derajat, 0 = depan, + = ke bawah layar), r = jari-jari luar = jangkauan + 7 (setengah kotak kaki), ky = gepeng,
     at = pusat dari titik kaki, steps[frame] = [ekor, kepala, luruh] (0..1) */
  var FX = {
    side: {
      light1: { from: -98, to: 62, r: 37, ky: 0.8, tilt: -6, w: 13, at: [0, -17], steps: { 2: [0, 0.74, 0], 3: [0.2, 1, 0.12], 4: [0.52, 1, 0.42], 5: [0.78, 1, 0.7] } },
      light2: { from: 96, to: -78, r: 37, ky: 0.62, tilt: -16, w: 11, at: [0, -17], steps: { 2: [0, 0.7, 0], 3: [0.24, 1, 0.12], 4: [0.56, 1, 0.42], 5: [0.8, 1, 0.7] } },
      light3: { from: -140, to: 58, r: 41, ky: 0.94, tilt: 4, w: 18, at: [0, -18], warm: true, steps: { 2: [0.08, 0.86, 0], 3: [0.32, 1, 0.1], 4: [0.58, 1, 0.36], 5: [0.8, 1, 0.66] } }
    },
    down: {
      light1: { from: 78, to: -72, r: 37, ky: 0.84, tilt: 8, w: 13, at: [0, -16], steps: { 2: [0, 0.7, 0], 3: [0.2, 1, 0.12], 4: [0.52, 1, 0.42], 5: [0.78, 1, 0.7] } },
      light2: { from: -76, to: 84, r: 37, ky: 0.7, tilt: -10, w: 11, at: [0, -13], steps: { 2: [0, 0.7, 0], 3: [0.24, 1, 0.12], 4: [0.56, 1, 0.42], 5: [0.8, 1, 0.7] } },
      light3: { from: 74, to: -62, r: 41, ky: 1, tilt: 3, w: 19, at: [0, -16], warm: true, steps: { 2: [0, 0.8, 0], 3: [0.2, 1, 0.1], 4: [0.5, 1, 0.36], 5: [0.76, 1, 0.66] } }
    }
  };
  function hash(a, b) { var n = Math.imul(a * 374761 + b * 668265 + 1274, 1103515245); return ((n ^ (n >>> 15)) >>> 0) % 1000 / 1000; }
  var FW = 120, FXC = ['#33548f', '#7fb4e6', '#cfeaff', '#ffffff'], WARM = ['#7a4a6e', '#8fb6e0', '#ffe9b0', '#ffffff'];
  // dir: left | right (cermin) | down. -> { w, h, data, anchor } atau null bila frame itu tanpa sapuan
  function slash(pose, dir, f) {
    var side = dir !== 'down', S = (FX[side ? 'side' : 'down'] || {})[pose], st = S && S.steps[f];
    if (!st) return null;
    var data = new Uint8ClampedArray(FW * FW * 4), ax = FW / 2, ay = 74, cx = ax + S.at[0], cy = ay + S.at[1], col = (S.warm ? WARM : FXC).map(SE.color.hex2rgb);
    var D = Math.PI / 180, tl = S.tilt * D, span = S.to - S.from, aim = side ? 0 : 90, seed = pose.charCodeAt(5) * 7 + (side ? 0 : 3);
    function put(x, y, lv, al) {
      x = Math.round(x); y = Math.round(y); if (dir === 'left') x = FW - x; if (x < 0 || y < 0 || x >= FW || y >= FW) return;
      var i = (y * FW + x) * 4; if (data[i + 3] > al) return;
      data[i] = col[lv][0]; data[i + 1] = col[lv][1]; data[i + 2] = col[lv][2]; data[i + 3] = al;
    }
    // sudut layar dari t; di tampak depan sudut 0 = ke bawah
    function pt(t, r) { var an = (S.from + span * t) * D, x = Math.cos(an) * r, y = Math.sin(an) * r * S.ky, z = tl + aim * D; return [cx + x * Math.cos(z) - y * Math.sin(z), cy + x * Math.sin(z) + y * Math.cos(z)]; }
    var n = 520;
    for (var k = 0; k <= n; k++) {
      var v = k / n, t = st[0] + (st[1] - st[0]) * v;                      // v = 0 ekor, 1 kepala
      var wide = S.w * Math.pow(v, 0.85) * (1 - Math.pow(Math.max(0, (v - 0.86) / 0.14), 2) * 0.8) * (1 - st[2] * 0.75);
      var cell = t * 11, rag = (cell % 1) * (0.35 + 0.65 * hash(Math.floor(cell), seed));  // tepi dalam seperti sapuan kuas: tiap helai meruncing, panjangnya beda
      for (var d = -1.6; d < wide; d += 0.5) {
        var u = d / Math.max(1, wide), r = S.r - d;
        if (u > 0.45 + rag * 0.6) break;
        if (st[2] && hash(Math.floor(t * 24), Math.floor(d / 1.6) + seed) < st[2] * (1.25 - v * 0.6)) continue;  // luruh dari ekor
        var p = pt(t, r), lv = d < 0 ? 0 : u < 0.14 ? 1 : u < 0.5 && v > 0.35 ? 3 : u < 0.72 ? 2 : 1;
        if (v < 0.3 && lv > 1) lv = 1;
        put(p[0], p[1], st[2] > 0.5 && lv === 3 ? 2 : lv, lv === 0 ? 150 : v < 0.18 ? 170 : 255);
      }
    }
    // garis angin: tiga busur tipis di jari-jari dan panjang berbeda
    [[1.1, 0.1, 0.62, 1], [0.66, 0.3, 0.86, 2], [0.54, 0.46, 0.74, 1]].forEach(function (w, j) {
      for (var q = 0; q <= 200; q++) { var v2 = w[1] + (w[2] - w[1]) * q / 200, t2 = st[0] + (st[1] - st[0]) * v2; if (st[2] > 0.5 && q % 40 > 22) continue; var c = pt(t2, Math.min(S.r + 2, S.r * w[0])); put(c[0], c[1], w[3], j ? 200 : 170); }
    });
    // percik terlempar dari kepala sapuan, makin jauh makin kecil
    var age = f - Math.min.apply(null, Object.keys(S.steps)), cnt = S.warm ? 11 : 7;
    for (var s = 0; s < cnt; s++) {
      var tt = 0.45 + 0.55 * hash(s, seed + 1), rr = Math.min(S.r + 6 + age, S.r - 5 + hash(s, seed + 2) * 9 + age * 2), o = pt(Math.min(1, tt + age * 0.05), rr);
      if (hash(s, seed + 3) < age * 0.22) continue;
      put(o[0], o[1], 3, 255); if (age < 2) { var o2 = pt(tt - 0.02 + age * 0.05, rr); put(o2[0], o2[1], 2, 255); }
    }
    return { w: FW, h: FW, data: data, anchor: { x: ax, y: ay } };
  }

  SE.RT = { M: M, WARRIOR: WARRIOR, BOAR: BOAR, FX: FX, frame: frame, settle: settle, boar: boar, slash: slash };
})(typeof globalThis !== 'undefined' ? globalThis : this);
