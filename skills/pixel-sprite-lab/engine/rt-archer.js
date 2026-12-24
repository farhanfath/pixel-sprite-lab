/* Sprite Lab — rt-archer.js
 * Gerakan real-time Archer (dimuat sesudah rt.js). Rig dan arah sama dengan Warrior; bow = busur di tangan `far`, tangan `hand` menarik tali.
 * Menembak sambil berjalan: game menumpuk badan atas (part 'upper', baris = arah bidik) di atas kaki (part 'legs', baris = arah jalan).
 * Supaya keduanya cocok di frame mana pun, naik turun badan (BOB) satu daftar untuk semua arah dan pinggul tidak ikut bergeser.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine, RT = SE.RT, UPPER = 1;  // tinggi badan saat badan atas digambar; bob = tinggi badan di frame kaki - UPPER

  // kaki: lintasan satu kaki, kaki lain enam frame kemudian. side: x atau [x, angkat]; down/up: [angkat, turun di layar]
  // lari: 105 px/detik, 5 px per frame; samping 4 frame menapak dan 2 melayang, seperti Warrior
  var RUN = { px: 5, body: [1, 2, 2, 1, 0, 0], hip: [1, 1, 1, 1, 0, 0], legs: {
    side: [-8, -3, 2, 7, [11, 3], [13, 5], [13, 7], [11, 6], [8, 5], [-3, 5], [-9, 5], [-11, 3]],
    down: [[0, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [3, 0], [4, 0], [4, 0], [3, 0], [3, 1], [2, 1]],
    up: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 1], [2, 0], [3, 0], [4, 0], [4, 0], [4, 0], [2, -1]] } };
  // langkah pelan: langkah pendek 15 px, kaki hampir lurus (soft); tiap kaki menapak 6 dari 12 frame, kaki lain rendah di atas tanah
  var WALK = { px: 2.5, soft: true, body: [2, 1, 1, 1, 1, 2], hip: [1, 1, 1, 1, 1, 1], legs: {
    side: [-6, -4, -1, 1, 4, 6, [8, 1], [7, 2], [3, 3], [-1, 3], [-5, 2], [-7, 1]],
    down: [[0, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [2, 0], [3, 0], [4, 0], [3, 1], [2, 1]],
    up: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 1], [2, 0], [3, 0], [4, 0], [3, 0], [2, -1]] } };
  function legs(G, view, k) {
    var a = G.legs[view][k], b = G.legs[view][(k + 6) % 12];
    return { body: G.body[k % 6], hip: view === 'side' ? G.hip[k % 6] : 1, lean: 0, feet: view === 'side' ? [a, b] : [[-3.6].concat(a), [3.6].concat(b)], straight: view !== 'side', soft: G.soft, tuck: true, hand: [0, 7], far: [0, 7], blade: [-1, 0] };
  }
  function twelve(fn) { var out = []; for (var k = 0; k < 12; k++) out.push(fn(k)); return out; }
  function run(view) {
    return twelve(function (k) {
      var q = legs(RUN, view, k), c = Math.cos((k + 0.5) * Math.PI / 6), late = RUN.body[(k + 5) % 6] - q.body, w = c > 0.3 ? 1 : c < -0.3 ? -1 : 0;
      // busur dibawa tenang: hanya tangan kosong yang mengayun penuh
      if (view === 'side') return Object.assign(q, { lean: -4, hand: [0.4 + 5 * c, 5.6 - 1.6 * Math.abs(c)], far: [-8.4, 5], blade: [-1, 0.3], hair: [1, late], tail: [3 + (k % 6 > 2 ? 1 : -1), -2] });
      return Object.assign(q, { head: [0, view === 'up' ? 0 : 1], hand: [-0.6, 5.4 + 2.5 * c], far: [3.4, 6.6], blade: [-0.98, 0.16], wz: 'front', hair: [-w, late], tail: [-w, -2] });
    });
  }
  var IDLE = [2, 2, 1, 1, 1, 2], IDLE_MS = [160, 120, 160, 160, 120, 160], RUN_MS = twelve(function () { return 48; });
  function idle(view) {
    return IDLE.map(function (y, i) {
      var q = { body: y, hip: 1, lean: view === 'side' ? -1 : 0, head: [0, [0, 1, 1, 0, -1, -1][i]], feet: [-4, 4], eyes: i === 4 ? 'blink' : 'open', tuck: true };
      return Object.assign(q, view === 'side' ? { hand: [2, 7.4], far: [-8, 6], blade: [-1, 0.16] } : { straight: true, feet: [-3.6, 3.6], hand: [-0.6, 8.2], far: [3.4, 7], blade: [-0.98, 0.16], wz: 'front' });
    });
  }

  // panah cepat, badan atas saja: 0 busur naik dan panah terpasang, 1 menarik, 2 tertarik penuh, 3 lepas (frame kena), 4 tangan tarik terlempar ke belakang,
  // 5 turun, 6 mengambil panah, 7 siap menembak lagi
  var SHOT = { name: 'panah_cepat', ms: [33, 33, 34, 50, 40, 50, 60, 50], hit: 3, parts: { windup: 3, active: 1, recover: 4 }, bow: true };
  function shot(list) { return Object.assign({}, SHOT, { rigs: list.map(function (q) { return Object.assign({ body: UPPER, hip: 1, feet: [-4, 4] }, q); }) }); }
  function set(view, rigs) {
    var out = {}, up = {
      idle: { name: 'diam', ms: IDLE_MS, loop: true, bow: true, rigs: idle(view) },
      run: { name: 'jalan', ms: RUN_MS, loop: true, bow: true, rigs: run(view) },
      quick: shot(rigs)
    };
    for (var k in up) out[k] = up[k];
    return out;
  }
  var ARCHER = {
    side: set('side', [
      { lean: -1, far: [-12.6, 5], hand: [-7.4, 5.4], blade: [-1, 0], draw: { arrow: 1 }, brow: -1 },
      { lean: 0, far: [-13.6, 4], hand: [-6, 4.4], blade: [-1, 0], draw: { pull: 2.4, arrow: 1 }, brow: -1 },
      { lean: 1, far: [-14.6, 3.6], hand: [-3.4, 3.8], bend: [4.6, 3], blade: [-1, 0], draw: { pull: 6, arrow: 1 }, brow: -1 },
      { lean: 1, far: [-14.6, 3.6], hand: [6, 2], bend: [4, 3.4], blade: [-1, 0], brow: -1, mouth: 'open' },
      { lean: 0, far: [-14, 4], hand: [6.6, 3], bend: [4.4, 2.6], blade: [-1, 0], brow: -1 },
      { lean: -1, far: [-13, 4.6], hand: [5, 0.6], bend: [4.6, 3], blade: [-1, 0.06], brow: -1 },
      { lean: -1, far: [-12.4, 5.2], hand: [0, 5], blade: [-1, 0.06], brow: -1 },
      { lean: -1, far: [-12.4, 5.2], hand: [-6.8, 5.6], blade: [-1, 0.04], draw: { arrow: 1 }, brow: -1 }]),
    // dari depan: busur mendatar di depan kaki, ujungnya lewat dari kaki supaya terlihat di atas tanah
    down: set('down', [
      { far: [-6, 12.8], farBend: [0.8, 6], hand: [6, 10], bend: [-1, 5], blade: [0, 1], draw: { thick: true, arrow: 1 }, brow: -1 },
      { far: [-6, 14], farBend: [0.8, 6], hand: [6, 8.4], bend: [-1.8, 4.4], blade: [0, 1], draw: { thick: true, pull: 2.2, arrow: 1 }, brow: -1 },
      { far: [-6, 15], farBend: [0.8, 6], hand: [6, 6], bend: [-2.6, 3.6], blade: [0, 1], draw: { thick: true, pull: 5.6, arrow: 1 }, brow: -1 },
      { far: [-6, 15], farBend: [0.8, 6], hand: [-1.4, 2.6], bend: [-2.8, 4], blade: [0, 1], draw: { thick: true }, brow: -1, mouth: 'open' },
      { far: [-6, 14.4], farBend: [0.8, 6], hand: [-1.4, 3.6], bend: [-2.8, 4], blade: [0, 1], draw: { thick: true }, brow: -1 },
      { far: [-6, 13.6], farBend: [0.8, 6], hand: [-0.6, 1.4], bend: [-2.4, 3.8], blade: [0, 1], draw: { thick: true }, brow: -1 },
      { far: [-6, 13], farBend: [0.8, 6], hand: [2, 6], bend: [-1.6, 4.6], blade: [0, 1], draw: { thick: true }, brow: -1 },
      { far: [-6, 12.8], farBend: [0.8, 6], hand: [6, 10], bend: [-1, 5], blade: [0, 1], draw: { thick: true, arrow: 1 }, brow: -1 }]),
    // dari belakang: busur di atas kepala (di balik kepala ia tidak terlihat), lengan busur naik di samping kepala
    up: set('up', [
      { head: [0, 1], far: [-3, -23.6], farBend: [4, -8], hand: [5, -17], bend: [-3.4, -8], blade: [0, -1], draw: { arrow: 1 } },
      { head: [0, 1], far: [-3, -24.2], farBend: [4, -9], hand: [4, -15], bend: [-3.6, -6], blade: [0, -1], draw: { pull: 1, arrow: 1 } },
      { head: [0, 2], far: [-3, -25], farBend: [3.6, -10], hand: [0, -10], bend: [-3.8, -3], blade: [0, -1], draw: { pull: 3, arrow: 1 } },
      { head: [0, 2], far: [-3, -25], farBend: [3.6, -10], hand: [-2, 1], bend: [-3.4, 2], blade: [0, -1] },
      { head: [0, 2], far: [-3, -24.4], farBend: [3.6, -10], hand: [-2, 2.6], bend: [-3.2, 3], blade: [0, -1] },
      { head: [0, 1], far: [-3, -24.2], farBend: [4, -9], hand: [0, -1], bend: [-2.8, 2.4], blade: [0, -1] },
      { head: [0, 1], far: [-3, -23.8], farBend: [4, -8], hand: [1, -8], bend: [-3.4, -2], blade: [0, -1] },
      { head: [0, 1], far: [-3, -23.6], farBend: [4, -8], hand: [5, -17], bend: [-3.4, -8], blade: [0, -1], draw: { arrow: 1 } }])
  };
  // lembar kaki: gerakan [set langkah, frame]; berdiri = kaki diam
  function stand(view) { return Object.assign(legs(WALK, view, 0), { body: UPPER, hip: 1, feet: view === 'side' ? [-3.6, 3.6] : [-3.6, 3.6] }); }
  ['side', 'down', 'up'].forEach(function (view) {
    ARCHER[view].legsRun = { name: 'kaki_lari', part: 'legs', px: RUN.px, ms: RUN_MS, bow: true, rigs: twelve(function (k) { return legs(RUN, view, k); }) };
    ARCHER[view].legsWalk = { name: 'kaki_pelan', part: 'legs', px: WALK.px, stand: 1, ms: [58].concat(twelve(function () { return 58; })), bow: true, rigs: [stand(view)].concat(twelve(function (k) { return legs(WALK, view, k); })) };
    ARCHER[view].quick.part = 'upper';
  });
  RT.SETS.archer = RT.ARCHER = ARCHER;
  RT.bob = function (pose) { return ARCHER.side[pose].rigs.map(function (q) { return q.body - UPPER; }); };
})(typeof globalThis !== 'undefined' ? globalThis : this);
