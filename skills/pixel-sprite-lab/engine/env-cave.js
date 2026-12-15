/* Sprite Lab — env-cave.js
 * Kit "Gua Lumut" (ELYVANE P1a), opt-in: SE.Env.addKit('cave', ...). Grid 16 px, top-down 3/4 seperti env-kit.js, tile tanpa
 * garis luar agar menyambung, warna hanya dari ramp engine (palette.js). Item tidak masuk SE.Env.list, jadi env.png default tetap.
 * Arah (side) mengikuti arah karakter: up = dinding utara (yang wajahnya terlihat), down = selatan, left = barat, right = timur.
 * - lantai a/b: jaringan sambungan batu masuk/keluar tepi di titik yang sama, jadi a dan b bisa dicampur bebas;
 * - dinding up 16x32 (tutup batu 5 px + wajah), dinding left/right/down 16x16 (permukaan atas dengan bibir ke arah ruangan);
 * - sudut dalam (cekung, sudut ruangan) dan sudut luar (cembung, ujung dinding/tonjolan batu);
 * - pintu up 32x32, down 32x16, left/right 16x32: terbuka, tertutup, tersegel (segel kawung menyala, 4 frame berulang).
 * Penempatan: gambar item dengan pojok kiri-atas di (col*16, (row+1)*16 - h), row = baris tile anchor; anchor = tengah bawah.
 * footprint { w, h } = tile yang memblok jalan, baris bawahnya baris anchor, di tengah anchor; null = bisa diinjak.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine;
  if (!SE || !SE.Env) return;
  var fill = SE.Env.util.fill;

  function mats(cv) {
    cv.def('floor', '#7c7266').def('rock', '#5c566a').def('rtop', '#3b3546')
      .def('moss', '#5f8f3a').def('moss2', '#93b33c').def('damp', '#4a5b66')
      .def('void', '#2a2232').def('door', '#7a5233').def('iron', '#4e495a')
      .def('seal', '#4fd8bc').def('gold', '#dcb44a');
  }

  /* ---------- lantai ---------- */
  // h[x] = baris sambungan mendatar, v[y] = kolom sambungan tegak; ujungnya (5 dan 11) sama di semua tile lantai
  var FLOOR = {
    a: { h: [5, 5, 5, 5, 6, 6, 6, 6, 6, 5, 5, 5, 4, 4, 5, 5], v: [11, 11, 11, 10, 10, 10, 10, 11, 11, 11, 11, 12, 12, 12, 11, 11] },
    b: { h: [5, 5, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6, 5, 5, 5, 5], v: [11, 11, 12, 12, 11, 11, 11, 10, 10, 10, 11, 11, 11, 11, 11, 11] }
  };
  function floor(cv, k) {
    var J = FLOOR[k], mossy = k === 'b', x, y;
    fill(cv, 0, 0, 16, 16, 'floor', 3);
    // tepi atas batu (di bawah sambungan mendatar, di kanan sambungan tegak) menangkap cahaya kiri-atas
    for (x = 0; x < 16; x += 2) cv.dot(x, J.h[x] + 1, 'floor', 4);
    for (y = 1; y < 16; y += 3) if (Math.abs(J.h[J.v[y]] - y) > 1) cv.dot(J.v[y] + 1, y, 'floor', 4);
    for (x = 0; x < 16; x++) { cv.dot(x, J.h[x], 'floor', 2); if (x && J.h[x] !== J.h[x - 1]) cv.dot(x, J.h[x - 1], 'floor', 2); }
    for (y = 0; y < 16; y++) { cv.dot(J.v[y], y, 'floor', 2); if (y && J.v[y] !== J.v[y - 1]) cv.dot(J.v[y - 1], y, 'floor', 2); }
    // retak halus dan kerikil, jauh dari tepi
    var crack = mossy ? [[3, 10], [4, 11], [4, 12], [5, 13]] : [[2, 2], [3, 2], [4, 3], [6, 12], [7, 12], [7, 13]];
    crack.forEach(function (p) { cv.dot(p[0], p[1], 'floor', 2); });
    (mossy ? [[14, 8], [7, 2]] : [[7, 9], [14, 13], [2, 13]]).forEach(function (p) { cv.dot(p[0], p[1], 'floor', 4); cv.dot(p[0] + 1, p[1], 'floor', 4); cv.dot(p[0], p[1] + 1, 'floor', 2); cv.dot(p[0] + 1, p[1] + 1, 'floor', 2); });
    if (!mossy) { [[8, 2], [13, 9], [4, 8]].forEach(function (p) { cv.dot(p[0], p[1], 'floor', 2); }); return; }
    // b: lumut tumbuh di sambungan dan satu hamparan kecil
    for (x = 1; x < 9; x++) cv.dot(x, J.h[x], 'moss', x % 3 ? 2 : 3);
    for (y = 8; y < 14; y++) cv.dot(J.v[y], y, 'moss', 2);
    var pm = cv.mask().ell(5.5, 9.5, 2.6, 1.8); cv.commit(pm, 'moss', { lv: 2 });
    [[4, 9], [6, 9]].forEach(function (p) { cv.dot(p[0], p[1], 'moss', 3); });
    cv.dot(5, 8, 'moss2', 3);
    [[13, 2], [2, 13]].forEach(function (p) { cv.dot(p[0], p[1], 'moss', 3); });
  }

  /* ---------- dinding ---------- */
  // permukaan atas batu (gelap): bintik tetap, periodik 16 agar menyambung
  function top(cv, x0, y0, w, h) {
    fill(cv, x0, y0, w, h, 'rtop', 3);
    for (var y = y0; y < y0 + h; y++) for (var x = x0; x < x0 + w; x++) {
      var n = (x * 7 + y * 13) % 16;
      if (n === 3) cv.dot(x, y, 'rtop', 2); else if (n === 11 && (x + y) % 3 === 0) cv.dot(x, y, 'rtop', 4);
    }
  }
  // bibir: tepi permukaan atas yang menghadap ruangan (lv 4) dengan lumut sesekali; pts = [[x, y], ...]
  function lip(cv, pts, moss) {
    pts.forEach(function (p, i) { cv.dot(p[0], p[1], 'rtop', 4); if (moss && i % 7 === 2) cv.dot(p[0], p[1], 'moss2', 3); if (moss && i % 7 === 3) cv.dot(p[0], p[1], 'moss', 3); });
  }
  function line(x0, y0, x1, y1) { var o = []; for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) o.push([x, y]); return o; }
  // tutup + wajah dinding utara di kolom x0..x0+w-1 (16x32): tutup y0-4, bayangan di bawah tutup, 3 lajur batu, kaki lembap
  var COURSE = [[7, 12, [3, 11]], [14, 20, [7, 15]], [22, 27, [2, 10]]];
  function face(cv, x0, w) {
    top(cv, x0, 0, w, 5); lip(cv, line(x0, 4, x0 + w - 1, 4), false);
    fill(cv, x0, 5, w, 23, 'rock', 3);
    cv.hdots(x0, x0 + w - 1, 5, 'rock', 1); cv.hdots(x0, x0 + w - 1, 6, 'rock', 2);
    COURSE.forEach(function (c) {
      cv.hdots(x0, x0 + w - 1, c[1] + 1, 'rock', 1);  // sambungan di bawah lajur
      for (var x = x0; x < x0 + w; x++) {
        var lx = x % 16;
        // the stone corners round off on both sides of a joint; wrap within the run so a joint on its edge stays inside
        if (c[2].indexOf(lx) >= 0) { for (var y = c[0]; y <= c[1]; y++) cv.dot(x, y, 'rock', 1); cv.dot(x0 + (x - x0 + 1) % w, c[0], 'rock', 2); cv.dot(x0 + (x - x0 + w - 1) % w, c[1], 'rock', 2); }
        else if (c[2].indexOf((lx + 15) % 16) >= 0 || c[2].indexOf((lx + 14) % 16) >= 0) cv.dot(x, c[0], 'rock', 4);  // ujung kiri-atas batu
        else if ((lx * 5 + c[0]) % 9 === 0) cv.dot(x, c[0] + 2, 'rock', 2);
      }
    });
    fill(cv, x0, 28, w, 4, 'damp', 3);
    cv.hdots(x0, x0 + w - 1, 28, 'damp', 4); cv.hdots(x0, x0 + w - 1, 31, 'damp', 1);
    for (var x = x0; x < x0 + w; x++) {
      var l = x % 16;
      if (l === 4 || l === 5 || l === 12) { cv.dot(x, 5, 'moss', 3); cv.dot(x, 6, 'moss', 2); if (l !== 5) cv.dot(x, 7, 'moss', 2); }  // lumut menjuntai dari tutup
      if (l === 4) cv.dot(x, 4, 'moss2', 4);
      if (l === 1 || l === 2 || l === 9 || l === 13 || l === 14) { cv.dot(x, 30, 'moss', 3); cv.dot(x, 29, l === 2 || l === 13 ? 'moss2' : 'moss', l === 2 || l === 13 ? 4 : 3); }
      if (l === 7 || l === 8) cv.dot(x, 26, 'damp', 2);  // rembesan
    }
  }
  // pita dinding 16x16 (barat/timur/selatan dilihat dari atas): bibir di sisi yang menghadap ruangan
  function band(cv, side) {
    top(cv, 0, 0, 16, 16);
    if (side === 'down') { lip(cv, line(0, 0, 15, 0), true); cv.hdots(0, 15, 1, 'rtop', 2); }
    else { cv.flip = side === 'right'; lip(cv, line(15, 0, 15, 15), true); cv.vdots(14, 0, 15, 'rtop', 2); }
  }

  /* ---------- pintu ---------- */
  // kusen candi (paduraksa): pilar 4 px dan ambang bertingkat; dipakai pintu utara
  function frameUp(cv) {
    face(cv, 0, 4); face(cv, 28, 4);
    var j = cv.mask().rect(0, 5, 4, 27).rect(28, 5, 4, 27); cv.commit(j, 'rock', { hi: 'l', sh: 'r' });
    var lt = cv.mask().rect(0, 3, 32, 4).rect(3, 7, 26, 3); cv.commit(lt, 'rock', { hi: 'top', sh: 'b' });
    top(cv, 4, 0, 24, 3); lip(cv, line(4, 2, 27, 2), false);
    cv.hdots(4, 27, 10, 'rock', 1);
    [1, 2, 29, 30].forEach(function (x) { cv.dot(x, 12, 'rock', 1); cv.dot(x, 20, 'rock', 1); });  // takik ukir di pilar
    fill(cv, 0, 28, 4, 4, 'damp', 3); fill(cv, 28, 28, 4, 4, 'damp', 3); cv.hdots(0, 3, 31, 'damp', 1); cv.hdots(28, 31, 31, 'damp', 1);
  }
  // kawung: empat kelopak mengelilingi satu titik; glow 0..1 dari segel (null = ukiran biasa di kayu)
  function kawung(cv, cx, cy, mat, lvl) {
    [[0, -2], [0, 2], [-2, 0], [2, 0]].forEach(function (d) { cv.dot(cx + d[0], cy + d[1], mat, lvl); cv.dot(cx + d[0] + (d[0] ? 0 : 1), cy + d[1] + (d[0] ? 1 : 0), mat, lvl); });
    cv.dot(cx, cy, mat, Math.min(4, lvl + 1)); cv.dot(cx + 1, cy + 1, mat, Math.min(4, lvl + 1));
  }
  // daun pintu kayu di kotak (x, y, w, h): papan tegak, dua pita besi, ukiran kawung
  function leaf(cv, x, y, w, h, vertical) {
    var m = cv.mask().rect(x, y, w, h); cv.commit(m, 'door', { hi: 'tl', sh: 'br' });
    if (vertical) for (var yy = y + 3; yy < y + h - 1; yy += 4) cv.hdots(x + 1, x + w - 2, yy, 'door', 2);
    else for (var xx = x + 4; xx < x + w - 1; xx += 4) cv.vdots(xx, y + 1, y + h - 2, 'door', 2);
    return m;
  }
  // segel: rajah menyala di kusen, kawung besar di tengah, cahaya berdenyut per frame (4 frame berulang)
  var PULSE = [2, 3, 4, 3];
  function seal(cv, f, pts, cx, cy) {
    var p = PULSE[f % 4];
    pts.forEach(function (q, i) { cv.dot(q[0], q[1], 'seal', (i + f) % 4 === 0 ? 4 : Math.max(2, p - 1)); });
    kawung(cv, cx, cy, 'seal', p);
    [[-4, -4], [5, -4], [-4, 5], [5, 5]].forEach(function (d, i) { if ((i + f) % 2 === 0) cv.dot(cx + d[0], cy + d[1], 'gold', 4); });
  }

  function doorUp(cv, state, f) {
    frameUp(cv);
    if (state === 'open') {
      fill(cv, 4, 11, 24, 21, 'void', 3);
      for (var y = 11; y < 32; y++) { var t = (y - 11) / 20; cv.hdots(4, 27, y, 'void', t < 0.4 ? 1 : t < 0.75 ? 2 : 3); }
      fill(cv, 6, 27, 20, 5, 'floor', 2); cv.hdots(6, 25, 27, 'floor', 1); cv.hdots(8, 23, 31, 'floor', 3);
      [[9, 29], [15, 30], [21, 28]].forEach(function (q) { cv.dot(q[0], q[1], 'floor', 3); });
      return;
    }
    fill(cv, 4, 11, 24, 21, 'void', 1);
    leaf(cv, 5, 11, 22, 21, false);
    cv.vdots(15, 11, 31, 'door', 1); cv.vdots(16, 11, 31, 'door', 2);
    var bands = cv.mask().rect(5, 15, 22, 2).rect(5, 26, 22, 2); cv.commit(bands, 'iron', { hi: 'top', sh: 'b' });
    [7, 12, 19, 24].forEach(function (x) { cv.dot(x, 15, 'iron', 4); cv.dot(x, 26, 'iron', 4); });
    if (state === 'closed') { kawung(cv, 15, 20, 'door', 1); cv.dot(13, 21, 'gold', 3); cv.dot(18, 21, 'gold', 3); return; }
    // tersegel: rantai cahaya melintang dan rajah di pilar
    var rune = [], x;
    for (x = 5; x < 27; x++) rune.push([x, 21 + ((x % 4) === 0 ? -1 : (x % 4) === 2 ? 1 : 0)]);
    for (var y = 12; y < 30; y += 2) { rune.push([1, y]); rune.push([30, y]); }
    seal(cv, f, rune, 15, 20);
  }
  // pintu di pita selatan (32x16): kusen = ujung pita dengan bibir, celah di tengah
  function doorDown(cv, state, f) {
    top(cv, 0, 0, 32, 16);
    lip(cv, line(0, 0, 5, 0), true); lip(cv, line(26, 0, 31, 0), true);
    lip(cv, line(5, 1, 5, 15), false); lip(cv, line(26, 1, 26, 15), false);
    fill(cv, 6, 0, 20, 16, 'floor', 3);
    for (var y = 0; y < 16; y++) { var t = y / 15; cv.hdots(6, 25, y, t < 0.45 ? 'floor' : 'void', t < 0.25 ? 3 : t < 0.45 ? 2 : t < 0.7 ? 2 : 1); }
    cv.hdots(6, 25, 0, 'floor', 4);
    if (state === 'open') return;
    // daun pintu dilihat dari atas: balok kayu tebal melintang celah
    leaf(cv, 6, 3, 20, 5, false);
    cv.hdots(6, 25, 3, 'door', 4); cv.hdots(6, 25, 7, 'door', 1);
    var ir = cv.mask().rect(9, 3, 2, 5).rect(21, 3, 2, 5); cv.commit(ir, 'iron', { hi: 'tl', sh: 'br' });
    if (state === 'closed') return;
    var rune = [];
    for (var x = 6; x < 26; x++) { rune.push([x, 9 + (x % 3 === 0 ? 1 : 0)]); if (x % 2) rune.push([x, 1]); }
    seal(cv, f, rune, 15, 5);
  }
  // pintu di pita barat (16x32, timur = cermin): celah 2 tile, bibir di ujung pita
  function doorSide(cv, side, state, f) {
    cv.flip = side === 'right';
    top(cv, 0, 0, 16, 32);
    lip(cv, line(15, 0, 15, 4), true); lip(cv, line(15, 28, 15, 31), true);
    lip(cv, line(0, 4, 14, 4), false); cv.hdots(0, 14, 27, 'rtop', 1);
    fill(cv, 0, 5, 16, 22, 'floor', 3);
    for (var x = 0; x < 16; x++) { var t = x / 15; cv.vdots(x, 5, 26, t > 0.55 ? 'floor' : 'void', t > 0.8 ? 3 : t > 0.55 ? 2 : t > 0.3 ? 2 : 1); }
    cv.vdots(15, 5, 26, 'floor', 4); cv.hdots(0, 15, 5, 'floor', 1);
    if (state === 'open') return;
    leaf(cv, 6, 5, 5, 22, true);
    cv.vdots(6, 5, 26, 'door', 4); cv.vdots(10, 5, 26, 'door', 1);
    var ir = cv.mask().rect(6, 9, 5, 2).rect(6, 21, 5, 2); cv.commit(ir, 'iron', { hi: 'tl', sh: 'br' });
    if (state === 'closed') return;
    var rune = [];
    for (var y = 6; y < 26; y++) { rune.push([12 + (y % 3 === 0 ? 1 : 0), y]); if (y % 2) rune.push([3, y]); }
    seal(cv, f, rune, 8, 15);
  }

  /* ---------- sudut ---------- */
  // sudut dalam (cekung): atas = pita barat/timur setinggi dinding utara, bibir mulai dari garis tutup; bawah = takik di pojok
  function cornerIn(cv, pos) {
    var up = pos.indexOf('up') === 0;
    cv.flip = /right$/.test(pos);
    if (up) { top(cv, 0, 0, 16, 32); lip(cv, line(15, 4, 15, 31), true); cv.vdots(14, 5, 31, 'rtop', 2); return; }
    top(cv, 0, 0, 16, 16); lip(cv, [[15, 0], [14, 0], [15, 1]], true); cv.dot(14, 1, 'rtop', 2);
  }
  // sudut luar (cembung) sebongkah batu atau ujung dinding: atas = pojok permukaan atas (bibir di atas dan di sisi luar),
  // bawah = ujung wajah (16x32) di bawahnya; sisi kiri menangkap cahaya, sisi kanan gelap (tidak dicerminkan)
  function cornerOut(cv, pos) {
    var right = /right$/.test(pos), ex = right ? 15 : 0, ix = right ? 14 : 1;
    if (pos.indexOf('up') === 0) {
      top(cv, 0, 0, 16, 16); lip(cv, line(0, 0, 15, 0).concat(line(ex, 1, ex, 15)), true);
      cv.hdots(0, 15, 1, 'rtop', 2); cv.vdots(ix, 2, 15, 'rtop', 2);
      return;
    }
    face(cv, 0, 16);
    lip(cv, line(ex, 0, ex, 4), false);
    if (right) { cv.vdots(15, 5, 31, 'rock', 1); cv.vdots(14, 7, 27, 'rock', 2); cv.dot(15, 28, 'damp', 1); }
    else { cv.vdots(0, 5, 31, 'rock', 4); cv.vdots(1, 7, 27, 'rock', 3); cv.dot(0, 28, 'damp', 4); cv.dot(0, 5, 'rock', 2); }
  }

  var ITEMS = {}, BLOCK1 = { w: 1, h: 1 };
  function add(id, o) { o.kind = 'tile'; o.anchor = o.anchor || { x: o.w >> 1, y: o.h - 1 }; ITEMS[id] = o; }
  add('cave_floor_a', { w: 16, h: 16, name: 'Lantai batu A', footprint: null, draw: function (cv) { floor(cv, 'a'); } });
  add('cave_floor_b', { w: 16, h: 16, name: 'Lantai batu B (lumut)', footprint: null, draw: function (cv) { floor(cv, 'b'); } });
  add('cave_wall_up', { w: 16, h: 32, side: 'up', name: 'Dinding utara (wajah)', footprint: { w: 1, h: 2 }, draw: function (cv) { face(cv, 0, 16); } });
  ['down', 'left', 'right'].forEach(function (s) {
    add('cave_wall_' + s, { w: 16, h: 16, side: s, name: 'Dinding ' + { down: 'selatan', left: 'barat', right: 'timur' }[s], footprint: BLOCK1, draw: function (cv) { band(cv, s); } });
  });
  ['up_left', 'up_right', 'down_left', 'down_right'].forEach(function (p) {
    var up = p.indexOf('up') === 0, nm = { up_left: 'barat laut', up_right: 'timur laut', down_left: 'barat daya', down_right: 'tenggara' }[p];
    add('cave_corner_in_' + p, { w: 16, h: up ? 32 : 16, side: p, name: 'Sudut dalam ' + nm, footprint: up ? { w: 1, h: 2 } : BLOCK1, draw: function (cv) { cornerIn(cv, p.replace('_', '')); } });
    add('cave_corner_out_' + p, { w: 16, h: up ? 16 : 32, side: p, name: 'Sudut luar ' + nm, footprint: up ? BLOCK1 : { w: 1, h: 2 }, draw: function (cv) { cornerOut(cv, p.replace('_', '')); } });
  });
  var DOOR = { up: [32, 32, 'utara'], down: [32, 16, 'selatan'], left: [16, 32, 'barat'], right: [16, 32, 'timur'] };
  ['open', 'closed', 'sealed'].forEach(function (st) {
    Object.keys(DOOR).forEach(function (s) {
      var D = DOOR[s], fp = st === 'open' ? null : { w: D[0] / 16, h: D[1] / 16 };
      add('cave_door_' + s + '_' + st, { w: D[0], h: D[1], side: s, state: st, frames: st === 'sealed' ? 4 : undefined, footprint: fp,
        name: 'Pintu ' + D[2] + ' ' + { open: 'terbuka', closed: 'tertutup', sealed: 'tersegel' }[st],
        draw: function (cv, f) { if (s === 'up') doorUp(cv, st, f); else if (s === 'down') doorDown(cv, st, f); else doorSide(cv, s, st, f); } });
    });
  });

  /* ---------- batu dan objek (Ronde B, --godot): prop bergaris luar, ukuran pas (pad 0), latar transparan ----------
     Di luar list kit, jadi env-cave.png (--env cave) tidak berubah; dikemas ke env-cave-godot.png bersama tile. */
  var TILE_IDS = Object.keys(ITEMS);
  function prop(id, o) { o.kind = 'prop'; o.pad = 0; o.anchor = { x: o.w >> 1, y: o.h - 1 }; ITEMS[id] = o; }
  // batu candi tegak 16x32 (rintangan 'o', blok 1x2): tutup terang, wajah berlajur, lumut menjuntai, kaki lembap
  function rock(cv) {
    var face = cv.mask().rrect(1, 7, 14, 24, 2); cv.commit(face, 'rock', { hi: 'l', sh: 'br' });
    cv.hdots(2, 13, 15, 'rock', 1); cv.hdots(2, 13, 23, 'rock', 1);
    cv.vdots(9, 9, 14, 'rock', 1); cv.vdots(5, 16, 22, 'rock', 1); cv.vdots(11, 24, 28, 'rock', 1);
    [[10, 9], [6, 16], [12, 24], [2, 16]].forEach(function (q) { cv.dot(q[0], q[1], 'rock', 4); });
    var cap = cv.mask().rrect(2, 2, 12, 7, 3); cv.commit(cap, 'rock', { lv: 4 });
    cv.hdots(3, 12, 8, 'rock', 3); cv.dot(5, 4, 'rock', 3); cv.dot(10, 5, 'rock', 3);
    [[3, 7], [4, 7], [4, 8], [4, 9], [5, 7], [10, 6], [11, 7], [11, 8], [11, 9], [11, 10], [12, 7]].forEach(function (q, i) { cv.dot(q[0], q[1], i % 3 ? 'moss' : 'moss2', i % 4 ? 3 : 2); });
    fill(cv, 2, 28, 12, 2, 'damp', 3); cv.hdots(2, 13, 30, 'damp', 2); cv.dot(3, 27, 'moss', 3); cv.dot(12, 28, 'moss', 2);
  }
  // peti kayu 16x16: lid = 0 tertutup, 1 terangkat, 2 terbuka (tutup tegak di belakang, isi berkilau)
  function chest(cv, lid, relic) {
    var mat = relic ? 'rock' : 'door', trim = relic ? 'gold' : 'iron';
    var body = cv.mask().rect(2, 8, 12, 7); cv.commit(body, mat, { hi: 'l', sh: 'br' });
    if (lid === 0) {
      var top = cv.mask().rrect(1, 3, 14, 6, 2); cv.commit(top, mat, { hi: 'top', sh: 'b' });
      cv.hdots(2, 13, 8, mat, 1);
    } else {
      var back = lid === 1 ? cv.mask().rrect(1, 1, 14, 5, 2) : cv.mask().rect(2, 1, 12, 5); cv.commit(back, mat, lid === 1 ? { hi: 'top', sh: 'b' } : { lv: 2 });
      var inside = cv.mask().rect(3, lid === 1 ? 6 : 6, 10, 3); cv.commit(inside, 'void', { lv: lid === 1 ? 1 : 2 });
      if (relic) { cv.hdots(4, 11, 7, 'seal', lid === 1 ? 2 : 4); cv.dot(7, 6, 'seal', 4); cv.dot(8, 6, 'seal', 3); }
      else { cv.dot(5, 7, 'gold', 4); cv.dot(8, 6, 'gold', 3); cv.dot(10, 7, 'gold', 4); }
    }
    cv.hdots(2, 13, 11, mat, 2);
    var bands = cv.mask().rect(4, lid === 0 ? 3 : 8, 2, lid === 0 ? 12 : 7).rect(10, lid === 0 ? 3 : 8, 2, lid === 0 ? 12 : 7); cv.commit(bands, trim, { hi: 'tl', sh: 'br' });
    if (relic) kawung(cv, 7, 11, 'seal', lid === 0 ? 3 : 4);
    else { var lock = cv.mask().rect(7, 8, 2, 3); cv.commit(lock, 'gold', { hi: 'tl', sh: 'br' }); cv.dot(7, 9, 'iron', 1); }
  }
  // api unggun 16x24: cincin batu, dua kayu bersilang, lidah api berkedip (4 frame berulang), bara melayang
  var FLAME = [[9, 6, 7], [11, 7, 6], [8, 5, 8], [10, 8, 6]];
  function campfire(cv, f) {
    cv.def('fire', '#e0704a').def('flame', '#ffd86b');
    var logs = cv.mask().seg(3, 20, 12, 17, 1.6).seg(12, 20, 3, 17, 1.6); cv.commit(logs, 'door', { hi: 'top', sh: 'b' });
    [[2.5, 20.5], [6, 21.5], [10, 21.5], [13.5, 20.5], [3, 18], [13, 18]].forEach(function (q) { var m = cv.mask().ell(q[0], q[1], 1.8, 1.3); cv.commit(m, 'rock', { hi: 'tl', sh: 'br' }); });
    var H = FLAME[f % 4], base = 18;
    var outer = cv.mask().poly([[4, base], [5, base - H[1]], [7, base - 4], [8, base - H[0]], [10, base - 4], [11, base - H[2]], [12, base]]); cv.commit(outer, 'fire', { hi: 'top', sh: 'none' });
    var core = cv.mask().poly([[6, base], [7, base - 3], [8, base - H[0] + 4], [9, base - 3], [10, base]]); cv.commit(core, 'flame', { lv: 4 });
    cv.hdots(6, 10, base, 'flame', 3);
    [[3 + f, 3 + (f % 2)], [12 - f, 5 - (f % 2)], [7 + (f % 3), 1 + f % 2]].forEach(function (q, i) { if ((i + f) % 3 !== 2) cv.dot(q[0], q[1], i % 2 ? 'fire' : 'flame', 4); });
  }
  prop('cave_rock', { w: 16, h: 32, name: 'Batu candi berlumut', footprint: { w: 1, h: 2 }, draw: function (cv) { rock(cv); } });
  prop('cave_chest_closed', { w: 16, h: 16, state: 'closed', name: 'Peti (tertutup)', footprint: BLOCK1, draw: function (cv) { chest(cv, 0, false); } });
  prop('cave_chest_open', { w: 16, h: 16, state: 'open', frames: 3, ms: [100, 100, 200], hold: true, name: 'Peti (membuka)', footprint: BLOCK1, draw: function (cv, f) { chest(cv, f ? 2 : 1, false); if (f === 1) cv.dot(8, 4, 'gold', 4); } });
  prop('cave_chest_relic_closed', { w: 16, h: 16, state: 'closed', name: 'Peti relik (tertutup)', footprint: BLOCK1, draw: function (cv) { chest(cv, 0, true); } });
  prop('cave_chest_relic_open', { w: 16, h: 16, state: 'open', frames: 3, ms: [100, 100, 200], hold: true, name: 'Peti relik (membuka)', footprint: BLOCK1, draw: function (cv, f) { chest(cv, f ? 2 : 1, true); if (f === 1) { cv.dot(8, 4, 'seal', 4); cv.dot(6, 3, 'seal', 3); } } });
  prop('cave_campfire_lit', { w: 16, h: 24, state: 'lit', frames: 4, ms: [120, 100, 140, 110], loop: true, name: 'Api unggun (menyala)', footprint: BLOCK1, draw: function (cv, f) { campfire(cv, f); } });

  /* ---------- tangga turun (1.12, --godot --floors): ruang boss yang sudah kalah menjadi tangga (GDD v0.5 bagian 3) ----------
     2x2 tile datar tanpa garis luar seperti lantai: bibir batu candi di barat, utara dan timur, lima anak tangga turun ke utara
     (makin jauh makin gelap) sampai gelap di kaki dinding dalam, sisi selatan rata dengan lantai (tempat masuk). Bisa diinjak
     (footprint null): game memicu pindah lantai saat party masuk. glow: debu emas naik dari bawah dan kawung di bibir utara
     berdenyut (4 frame berulang), untuk saat tangga baru terbuka. Di luar list kit dan di luar extra, jadi env-cave.png dan
     atlas 1.11 tidak berubah; --floors menaruhnya di bawah atlas itu. */
  var STEP = [[24, 31, 3], [19, 23, 3], [15, 18, 2], [12, 14, 2], [9, 11, 1]];  // [y0, y1, lv tapak] dari selatan ke utara
  function stairs(cv, f, glow) {
    fill(cv, 0, 0, 32, 32, 'floor', 3);
    // anak tangga turun ke utara: tepi utara tiap tapak = bibir yang menangkap cahaya, ujung selatan tapak berikutnya (lebih
    // rendah) di bawah bibir itu gelap; tapak pertama rata dengan lantai
    STEP.forEach(function (s, k) {
      fill(cv, 3, s[0], 26, s[1] - s[0] + 1, 'floor', s[2]);
      cv.hdots(3, 28, s[0], 'floor', Math.min(4, s[2] + 1));
      if (k) cv.hdots(3, 28, s[1], k > 2 ? 'void' : 'floor', k > 2 ? 2 : 1);
      [[6 + k * 5, s[0] + 2], [19 + k * 3, s[0] + 2]].forEach(function (p) { if (p[1] < s[1]) cv.dot(p[0] % 26 + 3, p[1], 'floor', Math.max(1, s[2] - 1)); });
    });
    // dinding dalam utara (wajahnya terlihat) dan gelap di kakinya
    fill(cv, 3, 4, 26, 4, 'rock', 2); cv.hdots(3, 28, 4, 'rock', 3); cv.hdots(3, 28, 7, 'rock', 1);
    fill(cv, 3, 8, 26, 1, 'void', 1);
    [9, 17, 24].forEach(function (x) { cv.vdots(x, 4, 7, 'rock', 1); });
    // sisi dalam: barat gelap (membelakangi cahaya kiri-atas), timur terang
    cv.vdots(3, 8, 31, 'rock', 1); cv.vdots(4, 9, 23, 'void', 2); cv.vdots(28, 8, 31, 'rock', 3);
    // bibir batu candi di barat, utara, timur: permukaan atas gelap, tepi ke lubang terang, sambungan blok
    top(cv, 0, 0, 3, 32); top(cv, 29, 0, 3, 32); top(cv, 3, 0, 26, 4);
    lip(cv, line(3, 3, 28, 3), true); lip(cv, line(2, 4, 2, 31), true); lip(cv, line(29, 4, 29, 31), false);
    [10, 20].forEach(function (y) { cv.hdots(0, 1, y, 'rtop', 1); cv.hdots(30, 31, y, 'rtop', 1); });
    [11, 21].forEach(function (x) { cv.vdots(x, 0, 2, 'rtop', 1); });
    // lumut di bibir dan di kaki tangga atas
    [[1, 6, 'moss2', 3], [1, 7, 'moss', 3], [0, 8, 'moss', 2], [30, 25, 'moss', 3], [31, 26, 'moss', 2], [25, 1, 'moss2', 4], [26, 2, 'moss', 3], [5, 29, 'moss', 2], [26, 30, 'moss', 2]].forEach(function (m) { cv.dot(m[0], m[1], m[2], m[3]); });
    kawung(cv, 15, 2, 'rtop', 4);
    if (!glow) return;
    // menyala: kawung di bibir berdenyut emas, debu emas naik dari gelap, cahaya di tapak bawah
    var p = PULSE[f % 4];
    kawung(cv, 15, 2, 'gold', p);
    cv.hdots(3 + (f % 2), 28, 8, 'gold', 2);
    [[7, 10], [13, 13], [20, 11], [25, 14], [10, 17], [17, 19], [23, 22], [6, 21]].forEach(function (q, i) {
      var y = q[1] - ((f + i) % 4) * 2; if (y > 8) cv.dot(q[0], y, 'gold', (i + f) % 4 === 0 ? 4 : 3);
    });
  }

  /* Nama untuk game (Godot, --godot): tile -> item kit; objek -> state -> item (frame dan durasinya). */
  var TILES = { floor_a: 'cave_floor_a', floor_b: 'cave_floor_b', rock: 'cave_rock' };
  var COMPASS = { n: 'up', s: 'down', w: 'left', e: 'right' }, CORNER = { nw: 'up_left', ne: 'up_right', sw: 'down_left', se: 'down_right' };
  Object.keys(COMPASS).forEach(function (k) { TILES['wall_straight_' + k] = 'cave_wall_' + COMPASS[k]; });
  Object.keys(CORNER).forEach(function (k) { TILES['wall_corner_outer_' + k] = 'cave_corner_out_' + CORNER[k]; TILES['wall_corner_inner_' + k] = 'cave_corner_in_' + CORNER[k]; });
  var OBJECTS = {};
  ['up', 'down', 'left', 'right'].forEach(function (s) {
    OBJECTS['door_' + s] = {};
    ['open', 'closed', 'sealed'].forEach(function (st) { TILES['door_' + s + '_' + st] = OBJECTS['door_' + s][st] = 'cave_door_' + s + '_' + st; });
  });
  OBJECTS.chest = { closed: 'cave_chest_closed', open: 'cave_chest_open' };
  OBJECTS.chest_relic = { closed: 'cave_chest_relic_closed', open: 'cave_chest_relic_open' };
  OBJECTS.campfire = { lit: 'cave_campfire_lit' };
  // 1.12 (--floors): tangga turun, diam dan menyala; nama tile = nama animasinya seperti pintu
  var PROP_IDS = Object.keys(ITEMS).filter(function (k) { return TILE_IDS.indexOf(k) < 0; });
  add('cave_stairs_down', { w: 32, h: 32, state: 'still', name: 'Tangga turun', footprint: null, draw: function (cv) { stairs(cv, 0, false); } });
  add('cave_stairs_down_glow', { w: 32, h: 32, state: 'glow', frames: 4, ms: [160, 120, 160, 120], name: 'Tangga turun (menyala)', footprint: null, draw: function (cv, f) { stairs(cv, f, true); } });
  var STAIRS = { stairs_down: 'cave_stairs_down', stairs_down_glow: 'cave_stairs_down_glow' }, STAIRS_OBJECTS = { stairs_down: { still: 'cave_stairs_down', glow: 'cave_stairs_down_glow' } };

  /* Ruangan contoh 12x8 tile untuk galeri dan bukti: dinding, empat sudut dalam, sebongkah batu 2x3 (empat sudut luar),
     empat pintu (utara tersegel, timur tersegel, barat terbuka, selatan tertutup) -> [{ id, col, row }] (row = baris anchor) */
  function sampleRoom() {
    var W = 12, H = 8, out = [], c, r;
    for (r = 2; r < H - 1; r++) for (c = 1; c < W - 1; c++) out.push({ id: (c * 5 + r * 3) % 11 === 0 || (c * 3 + r) % 13 === 0 ? 'cave_floor_b' : 'cave_floor_a', col: c, row: r });
    out.push({ id: 'cave_corner_in_up_left', col: 0, row: 1 }, { id: 'cave_corner_in_up_right', col: W - 1, row: 1 });
    for (c = 1; c < W - 1; c++) if (c < 5 || c > 6) out.push({ id: 'cave_wall_up', col: c, row: 1 });
    out.push({ id: 'cave_door_up_sealed', col: 5, row: 1 });
    for (r = 2; r < H - 1; r++) if (r < 3 || r > 4) { out.push({ id: 'cave_wall_left', col: 0, row: r }, { id: 'cave_wall_right', col: W - 1, row: r }); }
    out.push({ id: 'cave_door_left_open', col: 0, row: 4 }, { id: 'cave_door_right_sealed', col: W - 1, row: 4 });
    out.push({ id: 'cave_corner_in_down_left', col: 0, row: H - 1 }, { id: 'cave_corner_in_down_right', col: W - 1, row: H - 1 });
    for (c = 1; c < W - 1; c++) if (c < 5 || c > 6) out.push({ id: 'cave_wall_down', col: c, row: H - 1 });
    out.push({ id: 'cave_door_down_closed', col: 5, row: H - 1 });
    out.push({ id: 'cave_corner_out_up_left', col: 8, row: 2 }, { id: 'cave_corner_out_up_right', col: 9, row: 2 });
    out.push({ id: 'cave_corner_out_down_left', col: 8, row: 4 }, { id: 'cave_corner_out_down_right', col: 9, row: 4 });
    return { cols: W, rows: H, tiles: out };
  }
  // pojok kiri-atas gambar sebuah item yang anchor-nya di tile (col, row)
  function place(id, col, row) { var it = ITEMS[id]; return { x: col * 16, y: (row + 1) * 16 - it.h }; }

  SE.Env.addKit('cave', { name: 'Gua Lumut', mats: mats, items: ITEMS, list: TILE_IDS });
  SE.EnvCave = { sampleRoom: sampleRoom, place: place, FLOOR: FLOOR, TILES: TILES, OBJECTS: OBJECTS, extra: PROP_IDS,
    // 1.12 (--floors): items packed below the 1.11 atlas, and their names
    added: Object.keys(ITEMS).filter(function (k) { return TILE_IDS.indexOf(k) < 0 && PROP_IDS.indexOf(k) < 0; }), STAIRS: STAIRS, STAIRS_OBJECTS: STAIRS_OBJECTS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
