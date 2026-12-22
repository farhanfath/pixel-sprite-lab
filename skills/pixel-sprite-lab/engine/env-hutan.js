/* Sprite Lab — env-hutan.js (manifest 1.18, opt-in: --hutan with --godot)
 * Kit "Hutan Tepi" untuk chapter 1 ELYVANE (rancangan chapter 1 bagian 3 dan 11): Desa Watu dan hutan di sekitarnya, grid 16 px,
 * top-down 3/4 seperti env-cave.js, cahaya kiri-atas, warna dari ramp engine. Item tidak masuk SE.Env.list, jadi env.png tetap.
 * Medan (rumput, jalan tanah, air sungai, tebing) memakai nama per posisi seperti dinding gua; game memilihnya dari tetangga sel:
 * - <t>_center: semua tetangga medan yang sama; <t>_n/s/w/e: sisi itu bukan medan ini (tepi); <t>_corner_outer_<nw|ne|sw|se>: dua sisi
 *   itu bukan medan ini (sudut cembung); <t>_corner_inner_<d>: keempat sisi medan ini, hanya diagonal d bukan (sudut cekung).
 * - path_* dan water_* digambar di atas rumput dengan tepi bergelombang yang menyambung antar-tile; water_* 4 frame berulang (arus ke
 *   selatan) dan semuanya memblok jalan.
 * - cliff_*: dataran tinggi berumput (sel yang diblok). Sisi selatannya wajah batu 28 px: cliff_s, cliff_corner_outer_sw/se dan
 *   cliff_corner_inner_sw/se 16x32 (gambar naik ke sel di atasnya, footprint 1x2); sisi lain bibir tipis 16x16. Bagian dalam dataran
 *   = rumput biasa (bisa diinjak); cliff_stairs 16x32 menggantikan satu cliff_s sebagai tangga naik (bisa diinjak).
 * - pohon, semak, pagar, jembatan, sumur, rumah, pondok: prop bergaris luar, ukuran pas (pad 0), latar transparan, anchor tengah bawah.
 * Penempatan sama dengan gua: pojok kiri-atas gambar di (col*16, (row+1)*16 - h), row = baris tile anchor; footprint { w, h } = tile
 * yang memblok, baris bawahnya baris anchor, di tengah anchor; null = bisa diinjak.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine;
  if (!SE || !SE.Env) return;
  var fill = SE.Env.util.fill;

  var GLOW = '#ffd98a', FIRE = '#ffa04a', JADE = '#5fd0b8';  // 1.20 light colours: the lamp glass, fire, Gua Lumut's jade
  function mats(cv) {
    cv.def('grass', '#79ad4c').def('dirt', '#cda56c').def('bank', '#8a6a45').def('water', '#4f93bd').def('foam', '#d8eef2')
      .def('rock', '#9a8f80').def('moss', '#5f8f3a').def('bark', '#7a5233').def('leaf', '#5f9c48').def('leafD', '#3f7a50')
      .def('palm', '#9a7048').def('wood', '#b0713f').def('plank', '#c7a45a').def('rope', '#d9c08a').def('thorn', '#6e4a5a')
      .def('berry', '#d8483c').def('stone', '#a39c95').def('roof', '#b9553a').def('thatch', '#d2ad62').def('plaster', '#e9d3a2')
      .def('bamboo', '#d9b552').def('dark', '#4a3140').def('lamp', '#ffd98a').def('gold', '#e6b13e').def('cloth', '#3f9a8c')
      .def('flower', '#f6f0dc').def('flower2', '#f2b04a');
  }
  // a fixed hash in [0, 1) of a position: the same scatter every time
  function rnd(a, b) { var n = Math.imul(a * 374761 + b * 668265 + 1274, 1103515245); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }

  /* ---------- rumput: pola berulang tiap 16 px, jadi rumput di dalam tile tepi menyambung dengan grass_* ---------- */
  var BLADES = [[2, 3], [9, 1], [13, 6], [5, 9], [11, 12], [1, 13], [7, 14]];
  function grassPx(cv, x, y, gx, gy, v) {
    var lx = gx & 15, ly = gy & 15, lv = 3;
    BLADES.forEach(function (b, i) {
      if (v === 'a' && i % 2) return;
      if ((lx === b[0] && (ly === b[1] || ly === b[1] - 1)) || (lx === b[0] + 1 && ly === b[1] - 2)) lv = 2;
      if (lx === b[0] + 1 && ly === b[1]) lv = 4;
    });
    if (lv === 3 && rnd(lx, ly + 31) < 0.05) lv = 2;
    cv.dot(x, y, 'grass', lv);
    if (v === 'flower') {
      [[4, 4, 'flower'], [12, 10, 'flower2'], [6, 12, 'flower']].forEach(function (f) {
        if ((lx === f[0] && (ly === f[1] - 1 || ly === f[1] + 1)) || (ly === f[1] && (lx === f[0] - 1 || lx === f[0] + 1))) cv.dot(x, y, f[2], 4);
        if (lx === f[0] && ly === f[1]) cv.dot(x, y, 'flower2', f[2] === 'flower' ? 3 : 4);
      });
    }
  }
  function grass(cv, v) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) grassPx(cv, x, y, x, y, v); }

  /* ---------- medan bertetangga: nb[k] = 1 bila sel tetangga k (n, s, w, e, nw, ne, sw, se) medan yang sama ---------- */
  var SIDES = { center: '', n: 'n', s: 's', w: 'w', e: 'e' };
  function nbOf(name) {
    var nb = { n: 1, s: 1, w: 1, e: 1, nw: 1, ne: 1, sw: 1, se: 1 }, m;
    if ((m = /^corner_outer_([ns])([we])$/.exec(name))) { nb[m[1]] = nb[m[2]] = nb[m[1] + m[2]] = 0; nb[m[1] + 'w'] = nb[m[1] + 'e'] = 0; nb[(m[1] === 'n' ? 's' : 'n') + m[2]] = 0; }
    else if ((m = /^corner_inner_([ns][we])$/.exec(name))) nb[m[1]] = 0;
    else if (name !== 'center') { nb[name] = 0; ['w', 'e'].forEach(function (s) { if (name === 'n' || name === 's') nb[name + s] = 0; }); ['n', 's'].forEach(function (s) { if (name === 'w' || name === 'e') nb[s + name] = 0; }); }
    return nb;
  }
  var NAMES = ['center', 'n', 's', 'w', 'e', 'corner_outer_nw', 'corner_outer_ne', 'corner_outer_sw', 'corner_outer_se', 'corner_inner_nw', 'corner_inner_ne', 'corner_inner_sw', 'corner_inner_se'];
  // bergelombang 0/1 per baris/kolom, berulang 16: tepi tile sebelah menyambung (langkah paling banyak 1 px)
  var WOB = [0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0];
  function wob(i, k) { return WOB[(i + k) & 15]; }
  // apakah piksel (x, y) (boleh di luar 0..15) termasuk medan dengan tepi M px dari sisi yang terbuka
  function inside(nb, M, x, y) {
    var mn = M + wob(x, 0), ms = M + wob(x, 9), mw = M + wob(y, 5), me = M + wob(y, 3);
    var cx = x < 0 ? 'w' : x > 15 ? 'e' : '', cy = y < 0 ? 'n' : y > 15 ? 's' : '';
    if (cx || cy) { var k = cy + cx; if (!nb[k]) return false; }  // piksel di sel tetangga: medan bila sel itu medan
    if (!nb.n && y < mn) return false;
    if (!nb.s && y > 15 - ms) return false;
    if (!nb.w && x < mw) return false;
    if (!nb.e && x > 15 - me) return false;
    // sudut cembung membulat, sudut cekung memotong satu takik
    var r = 2.5, q = [[!nb.n && !nb.w, M + r, M + r], [!nb.n && !nb.e, 16 - M - r, M + r], [!nb.s && !nb.w, M + r, 16 - M - r], [!nb.s && !nb.e, 16 - M - r, 16 - M - r]];
    for (var i = 0; i < 4; i++) if (q[i][0]) { var dx = Math.abs(x + 0.5 - q[i][1]), dy = Math.abs(y + 0.5 - q[i][2]); if ((x + 0.5 < q[i][1]) === (i % 2 === 0) && (y + 0.5 < q[i][2]) === (i < 2) && dx * dx + dy * dy > r * r) return false; }
    var notch = [['nw', x < mw && y < mn, x + y], ['ne', x > 15 - me && y < mn, 15 - x + y], ['sw', x < mw && y > 15 - ms, x + 15 - y], ['se', x > 15 - me && y > 15 - ms, 30 - x - y]];
    for (i = 0; i < 4; i++) if (nb[notch[i][0][0]] && nb[notch[i][0][1]] && !nb[notch[i][0]] && notch[i][1] && notch[i][2] < 2 * M - 1) return false;
    return true;
  }

  // jalan tanah: tanah sedikit turun, tepi utara berbayang rumput, tepi selatan terang, kerikil
  function path(cv, name) {
    var nb = nbOf(name), x, y;
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) {
      if (!inside(nb, 3, x, y)) {
        grassPx(cv, x, y, x, y, 'b');
        if (inside(nb, 3, x, y + 1) || inside(nb, 3, x + 1, y) || inside(nb, 3, x - 1, y)) cv.dot(x, y, 'grass', 2);
        continue;
      }
      var lv = 3, q = rnd(x, y + 7);
      if (!inside(nb, 3, x, y - 1)) lv = 2; else if (!inside(nb, 3, x, y + 1)) lv = 4; else if (q < 0.06) lv = 2; else if (q > 0.95) lv = 4;
      cv.dot(x, y, 'dirt', lv);
    }
    [[5, 6], [11, 10], [3, 12]].forEach(function (p) { if (inside(nb, 3, p[0], p[1]) && inside(nb, 3, p[0] + 1, p[1] + 1) && inside(nb, 3, p[0], p[1] - 1)) { cv.dot(p[0], p[1], 'stone', 4); cv.dot(p[0] + 1, p[1], 'stone', 3); cv.dot(p[0] + 1, p[1] + 1, 'stone', 2); } });
  }

  // air sungai: tebing tanah di tepi utara (terlihat dari selatan), bibir tipis di sisi lain, buih di tepi, kilau mengalir ke selatan
  function water(cv, name, f) {
    var nb = nbOf(name), M = 2, x, y;
    for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) {
      if (!inside(nb, M, x, y)) {
        if (inside(nb, M, x, y + 1)) cv.dot(x, y, 'bank', 2);
        else if (inside(nb, M, x, y + 2)) cv.dot(x, y, 'bank', 3);
        else if (inside(nb, M, x, y + 3)) cv.dot(x, y, 'bank', 4);
        else if (inside(nb, M, x + 1, y) || inside(nb, M, x - 1, y) || inside(nb, M, x, y - 1)) cv.dot(x, y, 'bank', 3);
        else grassPx(cv, x, y, x, y, 'b');
        continue;
      }
      var edge = !inside(nb, M, x, y - 1) || !inside(nb, M, x - 1, y) || !inside(nb, M, x + 1, y) || !inside(nb, M, x, y + 1);
      var lv = 3;
      if (!inside(nb, M, x, y - 1) || !inside(nb, M, x, y - 2)) lv = 2;  // bayangan tebing di air
      if (((x * 3 + (y >> 2) * 5) & 15) < 2) lv = 2;
      if (((x + 2 * (y >> 3)) & 7) === 3 && ((y + 16 - 2 * f) & 7) === 0) lv = 4;
      if (((x + 5 + 3 * (y >> 3)) & 7) === 0 && ((y + 19 - 2 * f) & 7) === 0) lv = 4;
      cv.dot(x, y, 'water', lv);
      if (edge && inside(nb, M, x, y - 1) && ((x + y + f) % 3)) cv.dot(x, y, 'foam', (x + f) % 2 ? 3 : 4);
    }
  }

  /* ---------- tebing: dataran tinggi; sel = medan penuh, wajah batu FACE px di atas sisi selatan yang terbuka ---------- */
  var FACE = 28;
  // sel (cx, cy) relatif sel anchor: dataran atau bukan; di luar tetangga yang diketahui = dataran
  function cell(nb, cx, cy) {
    cx = Math.max(-1, Math.min(1, cx));
    if (cy < -1 || cy > 1) return true;
    var k = (cy < 0 ? 'n' : cy > 0 ? 's' : '') + (cx < 0 ? 'w' : cx > 0 ? 'e' : '');
    return k ? !!nb[k] : true;
  }
  function mass(nb, x, y) { return cell(nb, Math.floor(x / 16), Math.floor(y / 16)); }
  // tinggi wajah di bawah piksel: 0 = permukaan atas; d = jarak ke tanah bawah (1 = baris paling bawah wajah)
  function faceDepth(nb, x, y) { if (!mass(nb, x, y)) return -1; for (var d = 1; d <= FACE; d++) if (!mass(nb, x, y + d)) return d; return 0; }
  function top(nb, x, y) { return faceDepth(nb, x, y) === 0; }
  // 16x32 bila sel di atas ikut berubah karena wajah: wajah naik ke sana, atau bibir di samping wajah sel sebelah (sudut dalam)
  function cliffTall(nb) {
    var faceAt = function (x, y) { return mass(nb, x, y) && !top(nb, x, y); };
    for (var y = -16; y < 0; y++) for (var x = 0; x < 16; x++) if (faceDepth(nb, x, y) > 0 || (top(nb, x, y) && (faceAt(x - 1, y) || faceAt(x + 1, y) || faceAt(x - 2, y) || faceAt(x + 2, y)))) return true;
    return false;
  }
  // bongkah di wajah tebing: [x, h] pusat, berulang 16 px mendatar; celah = dua pusat hampir sama dekat; terang di kiri-atas bongkah
  var BOULDER = [[3, 3], [11, 2], [7, 9], [15, 10], [2, 16], [10, 16], [6, 23], [14, 23]];
  function boulder(x, h) {
    var a = 1e9, b = 1e9, best = null;
    BOULDER.forEach(function (p) { [-16, 0, 16].forEach(function (o) { var dx = x - p[0] - o, dy = (h - p[1]) * 1.3, q = Math.sqrt(dx * dx + dy * dy); if (q < a) { b = a; a = q; best = [dx, dy]; } else if (q < b) b = q; }); });
    if (b - a < 1.1) return 1;
    if (b - a < 2.2 && best[0] + best[1] > 0) return 2;
    return best[0] + best[1] < -3 ? 4 : best[0] + best[1] > 3 ? 2 : 3;
  }
  function cliff(cv, name, H) {
    var nb = nbOf(name), oy = H - 16, x, y, gy;
    for (y = 0; y < H; y++) for (x = 0; x < 16; x++) {
      gy = y - oy;
      var d = faceDepth(nb, x, gy);
      if (d > 0) {  // wajah batu: bongkah bulat (titik terdekat dari BOULDER, berulang 16 px), celah gelap, kaki gelap, sisi kiri terang
        var h = FACE - d, lv = boulder(x, h);
        if (d <= 2) lv = 1; else if (d <= 4) lv = Math.min(lv, 2);
        if (!mass(nb, x - 1, gy) || top(nb, x - 1, gy)) lv = d <= 2 ? 2 : 4;
        else if (!mass(nb, x + 1, gy) || top(nb, x + 1, gy)) lv = 1;
        cv.dot(x, y, 'rock', lv);
        if (h === 0) cv.dot(x, y, 'rock', 4);
        if (h > 0 && h < 4 && (x === 3 || x === 4 || x === 11) && h < (x === 11 ? 3 : 4)) cv.dot(x, y, 'moss', h === 1 ? 3 : 2);  // lumut menjuntai
        if (d <= 3 && (x === 1 || x === 8 || x === 13)) cv.dot(x, y, 'moss', d === 3 ? 3 : 2);
        continue;
      }
      // permukaan atas: rumput; bibir di tepi yang turun (wajah atau tanah bawah)
      grassPx(cv, x, y, x, gy, 'b');
      var dropN = !top(nb, x, gy - 1), dropW = !top(nb, x - 1, gy), dropE = !top(nb, x + 1, gy), dropS = faceDepth(nb, x, gy + 1) > 0;
      var dropW2 = !top(nb, x - 2, gy), dropE2 = !top(nb, x + 2, gy), dropN2 = !top(nb, x, gy - 2);
      if (dropS) cv.dot(x, y, 'grass', 4);
      if (dropN) cv.dot(x, y, 'rock', 1); else if (dropN2) cv.dot(x, y, 'rock', 3);
      if (dropW) cv.dot(x, y, 'rock', 4); else if (dropW2) cv.dot(x, y, 'rock', 3);
      if (dropE) cv.dot(x, y, 'rock', 1); else if (dropE2) cv.dot(x, y, 'rock', 2);
      if (!dropN && !dropW && !dropE && (!top(nb, x - 1, gy - 1) || !top(nb, x + 1, gy - 1))) cv.dot(x, y, 'rock', 1);  // sudut dalam
    }
  }
  // tangga dipahat di wajah tebing: enam anak tangga, sisi batu di kiri dan kanan, bisa diinjak
  function cliffStairs(cv) {
    cliff(cv, 's', 32);
    for (var k = 0; k < 6; k++) {
      var y0 = 4 + k * 5;
      fill(cv, 3, y0, 10, 5, 'stone', 3);
      cv.hdots(3, 12, y0, 'stone', 4); cv.hdots(3, 12, y0 + 4, 'stone', 2);
      cv.dot(3, y0 + 1, 'stone', 4); cv.dot(12, y0 + 2, 'stone', 1);
    }
    cv.vdots(2, 4, 31, 'rock', 1); cv.vdots(13, 4, 31, 'rock', 1);
    cv.hdots(3, 12, 3, 'grass', 4);
  }

  /* ---------- prop: bergaris luar dari render, latar transparan ---------- */
  function blob(cv, list, mat, o) { var m = cv.mask(); list.forEach(function (e) { m.ell(e[0], e[1], e[2], e[3]); }); cv.commit(m, mat, o || { hi: 'tl', sh: 'br' }); return m; }
  // daun bertumpuk: gumpalan per lapis, bayangan bawah-kanan, kilau kiri-atas, bintik daun tetap
  function canopy(cv, list, mat) {
    list.forEach(function (e, i) {
      var m = cv.mask().ell(e[0], e[1], e[2], e[3]); cv.commit(m, mat, { hi: 'tl', sh: 'br', deep: true });
      for (var k = 0; k < 6; k++) { var a = rnd(i, k) * 6.28, r = rnd(k, i + 9) * 0.7; cv.dot(e[0] + Math.cos(a) * e[2] * r, e[1] + Math.sin(a) * e[3] * r, mat, rnd(i + k, 3) < 0.5 ? 2 : 4, true); }
    });
  }
  function trunk(cv, x, y0, y1, w) { var m = cv.mask().rect(x, y0, w, y1 - y0 + 1); cv.commit(m, 'bark', { hi: 'l', sh: 'r' }); for (var y = y0 + 2; y < y1; y += 4) cv.dot(x + 1 + (y % 3 ? 1 : 0), y, 'bark', 2); }
  function shadow(cv, cx, cy, rx, ry) { cv.groundShadow(cv.ox + cx, cv.oy + cy, rx, ry, 90); }

  // pohon rindang (trembesi), 64x88: batang pendek bercabang, tajuk lebar; kira-kira dua kali tinggi karakter 32x48
  function treeRindang(cv) {
    shadow(cv, 32, 85, 19, 4);
    trunk(cv, 28, 55, 86, 8);
    var r = cv.mask().poly([[25, 87], [28, 80], [36, 80], [39, 87]]); cv.commit(r, 'bark', { hi: 'l', sh: 'r' });
    var br = cv.mask().seg(31, 62, 20, 48, 4).seg(33, 62, 44, 49, 4); cv.commit(br, 'bark', { hi: 'tl', sh: 'br' });
    canopy(cv, [[32, 46, 27, 12], [16, 35, 13, 11], [48, 35, 13, 11], [32, 24, 19, 13], [21, 17, 12, 9], [43, 17, 12, 9], [32, 11, 12, 8]], 'leaf');
  }
  // cemara, 40x80: kerucut berlapis, gelap
  function treeCemara(cv) {
    shadow(cv, 20, 77, 11, 3);
    trunk(cv, 18, 66, 79, 5);
    [[68, 18], [58, 15], [48, 13], [38, 10], [28, 8], [18, 5]].forEach(function (l, i) {
      var m = cv.mask().poly([[20 - l[1], l[0]], [20, l[0] - 17], [20 + l[1], l[0]]]); cv.commit(m, 'leafD', { hi: 'tl', sh: 'br', deep: true });
      cv.hdots(20 - l[1] + 2, 20 + l[1] - 2, l[0] - 1, 'leafD', 2, true);
      cv.dot(20 - l[1] + 3 + i % 2, l[0] - 3, 'leafD', 4, true);
    });
    cv.dot(20, 1, 'leafD', 4);
  }
  // kelapa, 48x96: batang melengkung bercincin, pelepah menjuntai, buah
  function treeKelapa(cv) {
    shadow(cv, 22, 93, 10, 3);
    var t = cv.mask(), L = 68;
    for (var i = 0; i <= L; i++) { var u = i / L, x = 20 + 5 * u * u; t.rect(Math.round(x), 94 - i, u < 0.15 ? 5 : 4, 1); }
    cv.commit(t, 'palm', { hi: 'l', sh: 'r' });
    for (i = 3; i < L; i += 4) { var u2 = i / L; cv.hdots(Math.round(20 + 5 * u2 * u2), Math.round(20 + 5 * u2 * u2) + 3, 94 - i, 'palm', 2, true); }
    var tx = 26, ty = 27;  // the crown inside the 48 px frame (it was clipped on the right before 2026-12-22)
    [[-20, 8], [-18, -4], [-9, -12], [3, -14], [15, -9], [20, 2], [19, 12], [-12, 15], [10, 16]].forEach(function (f, k) {
      var m = cv.mask();
      for (var s = 0; s <= 24; s++) { var q = s / 24, fx = tx + f[0] * 0.98 * q, fy = ty + f[1] * 1.15 * q + 10 * q * q - 3 * q, wd = 3.8 * Math.sin(Math.PI * Math.min(1, q * 0.85 + 0.15)); m.seg(fx, fy, fx, fy + wd, 1.4); }
      cv.commit(m, 'leaf', { hi: 'top', sh: 'b', dl: k % 2 ? -1 : 0 });
    });
    blob(cv, [[23, 30, 2.6, 2.6], [28, 31, 2.6, 2.6], [25, 33, 2.4, 2.4]], 'palm', { hi: 'tl', sh: 'br', dl: -1 });
  }
  function bush(cv) {
    shadow(cv, 8, 14, 7, 2);
    canopy(cv, [[8, 10, 7, 5], [5, 7, 4, 3.5], [11, 7, 4, 3.5]], 'leaf');
    [[4, 9], [12, 11]].forEach(function (p) { cv.dot(p[0], p[1], 'flower', 4, true); });
  }
  // semak berduri: closed = sulur ungu-cokelat rapat berduri dan buah merah; cut = tunggul terpotong rendah (bisa diinjak)
  function thornBush(cv, cut) {
    var i, a;
    if (cut) {  // tunggul berpotongan miring (muka potong terang), ranting tertebas berserakan
      [[2, 11], [6, 12], [10, 10], [13, 12]].forEach(function (p) { var m = cv.mask().rect(p[0], p[1], 2, 15 - p[1]); cv.commit(m, 'thorn', { hi: 'l', sh: 'r' }); cv.dot(p[0], p[1], 'plank', 4); cv.dot(p[0] + 1, p[1], 'plank', 3); });
      var tw = cv.mask().seg(0, 15, 4, 13, 1).seg(7, 9, 11, 8, 1).seg(9, 15, 15, 14, 1); cv.commit(tw, 'thorn', { lv: 2 });
      cv.dot(8, 8, 'thorn', 4); cv.dot(3, 14, 'berry', 3); cv.dot(12, 14, 'berry', 3);
      return;
    }
    shadow(cv, 8, 15, 7, 2);
    // batang sulur melengkung, tiap batang berduri; tanpa gumpalan daun supaya terbaca tajam
    var m = cv.mask();
    for (i = 0; i < 7; i++) {
      a = -Math.PI + i * Math.PI / 6;
      var x1 = 8 + Math.cos(a) * 7, y1 = 14 + Math.sin(a) * 12;
      m.seg(8 + (i - 3) * 0.6, 15, x1, y1, 1.6);
    }
    m.ell(8, 11, 4.5, 3.5);
    cv.commit(m, 'thorn', { hi: 'tl', sh: 'br', deep: true });
    for (i = 0; i < 7; i++) {
      a = -Math.PI + i * Math.PI / 6;
      [0.45, 0.75].forEach(function (t, k) { var px = 8 + Math.cos(a) * 7 * t, py = 14 + Math.sin(a) * 12 * t, s2 = k ? 1 : -1; cv.dot(px + Math.sin(a) * s2 * 1.5, py - Math.cos(a) * s2 * 1.5, 'thorn', 4); });
    }
    [[5, 6], [11, 5], [8, 9], [3, 10], [13, 10]].forEach(function (p) { cv.dot(p[0], p[1], 'berry', 4, true); });
  }
  // pagar bambu: dua palang dan tiang; broken = palang patah, tiang miring
  function fence(cv, v, broken) {
    if (v) {
      var p = cv.mask().rect(6, 0, 4, 15); cv.commit(p, 'plank', { hi: 'l', sh: 'r' });
      for (var y = 3; y < 15; y += 5) cv.hdots(6, 9, y, 'plank', 2);
      cv.dot(6, 0, 'plank', 4);
      return;
    }
    if (broken) {
      var a = cv.mask().rect(1, 3, 3, 12); cv.commit(a, 'plank', { hi: 'l', sh: 'r' });
      var b = cv.mask().seg(11, 14, 15, 6, 3); cv.commit(b, 'plank', { hi: 'tl', sh: 'br' });
      var r = cv.mask().seg(4, 6, 9, 9, 2).seg(4, 11, 15, 14, 2); cv.commit(r, 'plank', { hi: 'top', sh: 'b', dl: -1 });
      return;
    }
    var rails = cv.mask().rect(0, 5, 16, 2).rect(0, 10, 16, 2); cv.commit(rails, 'plank', { hi: 'top', sh: 'b' });
    [1, 12].forEach(function (x) { var q = cv.mask().rect(x, 2, 3, 13); cv.commit(q, 'plank', { hi: 'l', sh: 'r' }); cv.dot(x, 2, 'plank', 4); cv.hdots(x, x + 2, 8, 'plank', 2); });
  }
  // jembatan kayu horizontal di atas air: papan melintang, tali di sisi utara dan selatan, tiang di ujung; broken = papan tengah
  // hilang (sungai terlihat di celah), ujung papan patah bergerigi dengan serat kayu terang, tali putus dan menjuntai.
  // broken 'l' / 'r' = dua sel yang bersama membentuk satu celah lebar: 'l' hanya punya potongan di kiri (celah terus ke tepi
  // kanan), 'r' hanya di kanan; potongannya 4 px lebih panjang supaya patahan tidak menempel di sambungan sel
  var BROKE_L = [1, 0, 2, 0, 1, 2, 1, 0, 1], BROKE_R = [15, 16, 14, 16, 15, 16, 14, 15, 16];  // ujung patah per baris dek (y 4-12)
  function bridge(cv, part, broken) {
    var deck = cv.mask().rect(0, 4, 16, 9), i, lo = [], hi = [], k = broken === true ? 0 : 4;
    for (i = 0; i < 9; i++) { lo[i] = broken === 'r' ? 0 : BROKE_L[i] + k; hi[i] = broken === 'l' ? 16 : BROKE_R[i] - k; }
    if (broken) { deck = cv.mask(); for (i = 0; i < 9; i++) deck.rect(0, 4 + i, lo[i], 1).rect(hi[i], 4 + i, 16 - hi[i], 1); }
    cv.commit(deck, 'wood', { lv: 3 });
    for (var x = 0; x < 16; x += 4) { cv.vdots(x, 4, 12, 'wood', 2, true); cv.vdots(x + 1, 4, 12, 'wood', 4, true); }
    cv.hdots(0, 15, 12, 'wood', 1, true);
    if (broken) for (i = 0; i < 9; i++) {  // serat terang di patahan kiri (menghadap cahaya), gelap di kanan; buih di kaki patahan
      if (lo[i]) cv.dot(lo[i] - 1, 4 + i, 'plank', i % 2 ? 3 : 4);
      if (hi[i] < 16) cv.dot(hi[i], 4 + i, 'wood', 1);
      if (i === 2 || i === 6) { if (broken !== 'r') cv.dot(lo[i], 4 + i, 'foam', 3); if (broken !== 'l') cv.dot(hi[i] - 1, 4 + i, 'foam', 3); }
    }
    var rope = cv.mask().rect(0, 3, 16, 1).rect(0, 13, 16, 1);
    if (broken) {
      rope = cv.mask();
      if (broken !== 'r') rope.rect(0, 3, 1 + k, 1).seg(1 + k, 3, 2 + k, 7, 1).rect(0, 13, 2 + k, 1).seg(2 + k, 13, 3 + k, 15, 1);
      if (broken !== 'l') rope.rect(15 - k, 3, 1 + k, 1).seg(14 - k, 3, 13 - k, 6, 1).rect(14 - k, 13, 2 + k, 1).seg(13 - k, 13, 13 - k, 15, 1);
    }
    cv.commit(rope, 'rope', { lv: 3 });
    var posts = [];
    if (part === 'w') posts = [0]; else if (part === 'e') posts = [13];
    posts.forEach(function (px) { var q = cv.mask().rect(px, 0, 3, 5).rect(px, 10, 3, 6); cv.commit(q, 'bark', { hi: 'l', sh: 'r' }); cv.dot(px, 0, 'bark', 4); cv.dot(px, 10, 'bark', 4); });
  }
  // sumur batu: bibir bulat, air gelap, dua tiang dan atap kecil, timba
  function well(cv) {
    shadow(cv, 16, 30, 13, 2);
    var body = cv.mask().rrect(4, 17, 24, 14, 4); cv.commit(body, 'stone', { hi: 'l', sh: 'br' });
    for (var y = 21; y < 30; y += 4) for (var x = 5 + (y % 8 ? 3 : 0); x < 27; x += 6) { cv.vdots(x, y, y + 2, 'stone', 2, true); }
    cv.hdots(5, 26, 24, 'stone', 2, true); cv.hdots(5, 26, 28, 'stone', 2, true);
    var rim = cv.mask().ell(16, 17, 12, 4.5); cv.commit(rim, 'stone', { hi: 'top', sh: 'b' });
    var hole = cv.mask().ell(16, 17, 9, 2.8); cv.commit(hole, 'water', { lv: 1 });
    cv.dot(13, 17, 'water', 3); cv.dot(14, 17, 'water', 4);
    [6, 24].forEach(function (px) { var p = cv.mask().rect(px, 5, 2, 14); cv.commit(p, 'bark', { hi: 'l', sh: 'r' }); });
    var rf = cv.mask().poly([[2, 7], [16, 1], [30, 7], [30, 9], [2, 9]]); cv.commit(rf, 'thatch', { hi: 'top', sh: 'b' });
    for (var yy = 1; yy < 10; yy++) for (var xx = 16; xx < 31; xx++) cv.shade(xx, yy, -1, 'thatch');  // the right slope turns from the light
    cv.hdots(3, 29, 7, 'thatch', 4, true); cv.hdots(3, 29, 9, 'thatch', 1, true);
    [7, 25].forEach(function (px) { for (var y2 = 10; y2 < 13; y2++) cv.shade(px, y2, -1); });
    cv.vdots(16, 8, 12, 'rope', 3);
    var bucket = cv.mask().rect(14, 12, 5, 4); cv.commit(bucket, 'wood', { hi: 'l', sh: 'br' });
  }
  // rumah 3/4: dinding depan, pintu di tengah bawah, jendela, atap; o = { w, h, wallH, roof, wall, roofKind, sign }
  // rumah (revisi 2026-12-22, masukan Farhan: "timbul seperti desa portofolio"): atap tebal yang menjorok 4 px dengan papan lisplang dan
  // bayangannya di dinding, alas batu berbalok, dinding bertekstur, sisi kanan terlihat dalam bayangan, jendela berkusen dengan daun
  // jendela, ambang dan kotak bunga, pintu berkusen dengan ambang atas dan dua anak tangga batu, cahaya dari kiri atas.
  function house(cv, o) {
    var W = o.w, H = o.h, wy = H - o.wallH - 1, cx = W >> 1, R = W - 9, base = H - 8, x, y;
    shadow(cv, cx + 3, H - 2, W / 2 - 1, 3.5);
    // sisi kanan, mundur ke kanan atas, dalam bayangan
    var sd = cv.mask().poly([[R, wy + 1], [W - 4, wy - 2], [W - 4, base - 2], [R, base]]); cv.commit(sd, o.wall, { lv: 2 });
    for (y = wy + 3; y < base - 1; y += 4) cv.hdots(R + 1, W - 5, y, o.wall, 1, true);
    var sb = cv.mask().poly([[R, base], [W - 4, base - 2], [W - 4, H - 6], [R, H - 4]]); cv.commit(sb, 'stone', { lv: 2 });
    // dinding depan dan teksturnya
    var wall = cv.mask().rect(4, wy, R - 4, base - wy); cv.commit(wall, o.wall, { hi: 'l', sh: 'r' });
    if (o.wall === 'plank') for (y = wy + 4; y < base; y += 4) { cv.hdots(5, R - 1, y, 'plank', 2, true); for (x = 9 + (y % 8 ? 9 : 0); x < R - 2; x += 18) cv.dot(x, y + 1, 'plank', 2, true); }
    else if (o.wall === 'bamboo') { for (x = 6; x < R - 1; x += 3) cv.vdots(x, wy + 1, base - 1, 'bamboo', 2, true); [wy + 9, base - 6].forEach(function (yy) { cv.hdots(5, R - 1, yy, 'rope', 3, true); }); }
    else {
      for (y = wy + 1; y < base; y++) for (x = 5; x < R; x++) { var q = rnd(x * 3, y * 5); if (q < 0.07) cv.dot(x, y, o.wall, 2, true); else if (q > 0.96) cv.dot(x, y, o.wall, 4, true); }
      [[4, 3], [R - 3, 3]].forEach(function (p) { var m = cv.mask().rect(p[0], wy, p[1], base - wy); cv.commit(m, 'bark', { hi: 'l', sh: 'r' }); });  // tiang sudut
      var bm = cv.mask().rect(4, base - 3, R - 4, 2); cv.commit(bm, 'bark', { hi: 'top', sh: 'b' });  // balok bawah
    }
    // alas batu berbalok, sedikit menonjol
    var st = cv.mask().rect(3, base, R - 2, 5); cv.commit(st, 'stone', { hi: 'top', sh: 'b' });
    cv.hdots(4, R - 1, base + 2, 'stone', 2, true);
    for (x = 6; x < R - 1; x += 6) { cv.dot(x, base + 1, 'stone', 2, true); cv.dot(x + 3, base + 3, 'stone', 2, true); }
    // pintu berkusen, ambang atas, dua anak tangga
    var dw = o.door || 16, dx = cx - (dw >> 1), dh = Math.min(o.wallH - 9, 30), dt = base - dh;
    var fr = cv.mask().rect(dx - 2, dt - 2, dw + 4, dh + 2); cv.commit(fr, 'bark', { hi: 'tl', sh: 'br' });
    var dr = cv.mask().rect(dx, dt, dw, dh); cv.commit(dr, 'wood', { hi: 'tl', sh: 'br' });
    for (x = dx + 4; x < dx + dw - 1; x += 4) cv.vdots(x, dt + 1, base - 1, 'wood', 2, true);
    cv.vdots(cx, dt, base - 1, 'bark', 1, true);
    cv.dot(cx - 2, dt + (dh >> 1), 'gold', 4); cv.dot(cx + 2, dt + (dh >> 1), 'gold', 4);
    var ln = cv.mask().rect(dx - 4, dt - 4, dw + 8, 2); cv.commit(ln, 'wood', { hi: 'top', sh: 'b' });
    for (y = dt; y < dt + 3; y++) for (x = dx; x < dx + dw; x++) cv.shade(x, y, -1);
    var s1 = cv.mask().rect(dx - 2, H - 5, dw + 4, 2); cv.commit(s1, 'stone', { hi: 'top', sh: 'b' });
    var s2 = cv.mask().rect(dx - 4, H - 3, dw + 8, 2); cv.commit(s2, 'stone', { hi: 'top', sh: 'b' });
    // jendela: kusen, kaca menyala, daun jendela, ambang, kotak bunga
    [cx - (dw >> 1) - 10 - 14, cx + (dw >> 1) + 10].forEach(function (wx, k) {
      if (wx < 9 || wx + 18 > R) return;
      var y0 = wy + 9;
      [[wx - 5, 4], [wx + 15, 4]].forEach(function (s) { var m = cv.mask().rect(s[0], y0, s[1], 14); cv.commit(m, o.shutter || 'cloth', { hi: 'tl', sh: 'br' }); for (var yy = y0 + 2; yy < y0 + 13; yy += 2) cv.hdots(s[0] + 1, s[0] + s[1] - 2, yy, o.shutter || 'cloth', 2, true); });
      var f = cv.mask().rect(wx - 1, y0 - 1, 16, 16); cv.commit(f, 'bark', { hi: 'tl', sh: 'br' });
      var gl = cv.mask().rect(wx + 1, y0 + 1, 12, 12); cv.commit(gl, 'lamp', { lv: 3 });
      cv.vdots(wx + 7, y0 + 1, y0 + 12, 'bark', 2); cv.hdots(wx + 1, wx + 12, y0 + 6, 'bark', 2);
      cv.hdots(wx + 1, wx + 5, y0 + 1, 'lamp', 4); cv.dot(wx + 1, y0 + 2, 'lamp', 4); cv.dot(wx + 2, y0 + 2, 'lamp', 4);
      cv.pane(wx + 1, y0 + 1, 12, 12); cv.shines(wx + 7, y0 + 7, 17.5, 15.4, 0.5, GLOW);  // 1.20: the lit glass and its glow
      var sill = cv.mask().rect(wx - 3, y0 + 15, 20, 2); cv.commit(sill, 'wood', { hi: 'top', sh: 'b' });
      var bx = cv.mask().rect(wx, y0 + 17, 14, 3); cv.commit(bx, 'wood', { lv: 2 });
      for (var i = 0; i < 6; i++) { cv.dot(wx + 1 + i * 2.4, y0 + 17, 'leaf', 3); cv.dot(wx + 2 + i * 2.4, y0 + 16, i % 2 ? 'berry' : 'flower2', 4); }
    });
    // bayangan atap di dinding: gelap tepat di bawah lisplang, memudar ke bawah (eaveShade portofolio)
    for (y = wy; y < wy + 9; y++) for (x = 4; x < W - 4; x++) if (cv.matAt(x, y) !== 'lamp') cv.shade(x, y, y < wy + 4 ? -2 : -1);
    // semak di kedua sudut depan, menapak di depan alas batu
    [[7, H - 6], [R - 3, H - 6]].forEach(function (b, i) { canopy(cv, [[b[0], b[1], 5, 3.4], [b[0] + (i ? -3 : 3), b[1] - 2, 3.4, 2.6]], 'leaf'); });
    // atap: menjorok 4 px dari dinding, bidang kiri lebih terang, garis jurai, lisplang tebal
    var ry = wy + 1, peak = 2, rf, hips;
    if (o.roofKind === 'joglo') { rf = cv.mask().poly([[0, ry], [16, peak + 16], [W / 2 - 12, peak + 16], [W / 2 - 7, peak], [W / 2 + 7, peak], [W / 2 + 12, peak + 16], [W - 16, peak + 16], [W, ry]]); hips = [[16, peak + 16, 30, ry], [W - 16, peak + 16, W - 30, ry], [W / 2 - 7, peak, W / 2 - 12, peak + 16], [W / 2 + 7, peak, W / 2 + 12, peak + 16]]; }
    else if (o.roofKind === 'kampung') { rf = cv.mask().poly([[0, ry], [14, peak], [W - 14, peak], [W, ry]]); hips = [[14, peak, 30, ry], [W - 14, peak, W - 30, ry]]; }
    else { rf = cv.mask().poly([[0, ry], [W / 2, peak - 1], [W, ry]]); hips = []; }
    cv.commit(rf, o.roof, { hi: 'top', sh: 'b' });
    for (y = peak + 4; y < ry; y += 4) for (x = 0; x < W; x++) { if (cv.matAt(x, y) === o.roof) cv.dot(x, y, o.roof, 2); if (cv.matAt(x, y + 1) === o.roof && (x + (y >> 2) * 3) % 7 === 0) cv.dot(x, y + 1, o.roof, o.roofKind === 'kampung' ? 4 : 2); }
    // the hip ends turn away from the light: left lighter, right darker; the gable roof splits at the ridge
    for (y = peak; y < ry; y++) for (x = 0; x < W; x++) {
      if (cv.matAt(x, y) !== o.roof) continue;
      var t = (y - peak) / (ry - peak), left = hips.length ? x < 14 + t * 16 : x < W / 2, right = hips.length ? x > W - 15 - t * 16 : x >= W / 2;
      if (left && hips.length) cv.shade(x, y, 1); if (right) cv.shade(x, y, -1);
    }
    hips.forEach(function (h) { var m = cv.mask().seg(h[0], h[1], h[2], h[3], 1); cv.commit(m, o.roof, { lv: 4, over: true }); });
    var fa = cv.mask().rect(0, ry, W, 4); cv.commit(fa, o.roofKind === 'pelana' ? 'thatch' : 'wood', { hi: 'top', sh: 'b' });  // lisplang
    cv.hdots(0, W - 1, ry + 4, 'dark', 2, true);
    if (o.roofKind === 'joglo') { cv.hdots(W / 2 - 7, W / 2 + 6, peak, 'gold', 4); cv.dot(W / 2 - 8, peak - 1, 'gold', 4); cv.dot(W / 2 + 7, peak - 1, 'gold', 4); }
    if (o.roofKind === 'kampung') cv.hdots(14, W - 15, peak, o.roof, 4);
    if (o.sign) o.sign(cv, W, wy, R);
    if (o.smoke) cv.smokeAt(cx + o.smoke[0], o.smoke[1]);  // 1.20: kitchen smoke seeping through the roof (no chimney on these roofs)
  }
  function innSign(cv, W, wy) {
    var X0 = W - 9 - 16, b = cv.mask().rect(X0, wy + 10, 14, 11); cv.commit(b, 'plank', { hi: 'tl', sh: 'br' });
    var bed = cv.mask().rect(X0 + 2, wy + 16, 10, 2).rect(X0 + 2, wy + 14, 3, 2); cv.commit(bed, 'berry', { lv: 3 });
    cv.dot(X0 + 10, wy + 13, 'cloth', 4); cv.dot(X0 + 11, wy + 12, 'cloth', 4); cv.dot(X0 + 10, wy + 12, 'cloth', 3);
    cv.vdots(X0 + 3, wy + 8, wy + 9, 'bark', 2); cv.vdots(X0 + 10, wy + 8, wy + 9, 'bark', 2);
  }
  function shopSign(cv, W, wy) {
    var aw = cv.mask().rect(6, wy - 1, W - 12, 4);
    cv.commit(aw, 'berry', { lv: 3 });
    for (var x = 6; x < W - 6; x++) if (((x - 6) / 5 | 0) % 2) { cv.dot(x, wy - 1, 'flower', 4); cv.dot(x, wy, 'flower', 3); cv.dot(x, wy + 1, 'flower', 3); cv.dot(x, wy + 2, 'flower', 2); }
    var pouch = cv.mask().ell(W - 9 - 5, wy + 14, 3.5, 4); cv.commit(pouch, 'gold', { hi: 'tl', sh: 'br' });
    cv.vdots(W - 9 - 5, wy + 6, wy + 9, 'rope', 3);
  }
  function darmoSign(cv, W, wy) {
    // pendapa kecil: dua tempayan di kiri dan kanan pintu
    [[W / 2 - 13, 'roof'], [W / 2 + 12, 'roof']].forEach(function (j) { var m = cv.mask().ell(j[0], cv.h - 7 - cv.oy, 3, 3.5); cv.commit(m, 'bank', { hi: 'tl', sh: 'br' }); });
  }
  // pondok panggung pemburu: tiang, lantai bambu, dinding anyaman, atap rumbia, tanduk dan kulit dijemur, tangga
  function hut(cv) {
    var W = 96, y, x;
    shadow(cv, 48, 86, 42, 2);
    [9, 33, 61, 84].forEach(function (px) { var p = cv.mask().rect(px, 60, 4, 26); cv.commit(p, 'bark', { hi: 'l', sh: 'r' }); var pad = cv.mask().rect(px - 1, 85, 6, 2); cv.commit(pad, 'stone', { hi: 'top', sh: 'b' }); });
    var under = cv.mask().rect(6, 61, 85, 4); cv.commit(under, 'dark', { lv: 1, behind: true });  // the floor's underside in shade
    var fl = cv.mask().rect(4, 56, 88, 5); cv.commit(fl, 'bamboo', { hi: 'top', sh: 'b' });
    var side = cv.mask().poly([[87, 33], [91, 30], [91, 54], [87, 56]]); cv.commit(side, 'bamboo', { lv: 2 });
    var wall = cv.mask().rect(9, 32, 78, 24); cv.commit(wall, 'bamboo', { hi: 'l', sh: 'r' });
    for (y = 33; y < 56; y += 2) for (x = 10 + (y % 4 ? 2 : 0); x < 86; x += 4) cv.dot(x, y, 'bamboo', 2, true);
    var dr = cv.mask().rect(41, 34, 16, 22); cv.commit(dr, 'dark', { lv: 2 });
    cv.dot(44, 39, 'lamp', 3); cv.dot(45, 39, 'lamp', 2); cv.dot(44, 40, 'lamp', 2);
    cv.shines(44, 40, 14, 12, 0.35, GLOW);  // 1.20: the oil lamp inside the doorway
    var hide = cv.mask().poly([[15, 37], [30, 37], [28, 51], [22, 54], [17, 51]]); cv.commit(hide, 'bank', { hi: 'tl', sh: 'br' });
    cv.vdots(22, 38, 51, 'bank', 2, true);
    var ant = cv.mask().seg(71, 38, 66, 31, 1.4).seg(71, 38, 76, 31, 1.4).seg(67, 33, 64, 34, 1).seg(75, 33, 78, 34, 1).rect(69, 37, 5, 4); cv.commit(ant, 'flower', { hi: 'tl', sh: 'br' });
    var bow = cv.mask().seg(60, 34, 62, 52, 1).seg(62, 52, 60, 54, 1); cv.commit(bow, 'wood', { hi: 'tl', sh: 'br' });
    var st = cv.mask();
    for (var k = 0; k < 6; k++) st.rect(42, 61 + k * 4, 14, 1);
    st.seg(41, 60, 41, 87, 1.6).seg(57, 60, 57, 87, 1.6);
    cv.commit(st, 'bark', { hi: 'top', sh: 'b' });
    for (y = 32; y < 42; y++) for (x = 9; x < 92; x++) { var mt = cv.matAt(x, y); if (mt === 'bamboo' || mt === 'bank' || mt === 'flower' || mt === 'wood') cv.shade(x, y, y < 36 ? -2 : -1); }  // the eave's shadow
    var rf = cv.mask().poly([[0, 36], [20, 3], [76, 3], [96, 36]]); cv.commit(rf, 'thatch', { hi: 'top', sh: 'b' });
    for (y = 6; y < 36; y += 4) for (x = 0; x < W; x++) if (cv.matAt(x, y) === 'thatch' && rnd(x, y) < 0.6) cv.dot(x, y, 'thatch', 2);
    for (y = 3; y < 36; y++) for (x = 0; x < W; x++) { if (cv.matAt(x, y) !== 'thatch') continue; var t = (y - 3) / 33; if (x < 20 + 10 * t) cv.shade(x, y, 1); else if (x > 76 - 10 * t) cv.shade(x, y, -1); }
    var hp = cv.mask().seg(20, 3, 30, 35, 1).seg(76, 3, 66, 35, 1); cv.commit(hp, 'thatch', { lv: 4, over: true });
    var fr = cv.mask().rect(0, 35, W, 3); cv.commit(fr, 'thatch', { hi: 'top', sh: 'b' });  // the thatch's thick cut edge
    for (x = 1; x < W - 1; x += 2) cv.dot(x, 38, 'thatch', 2);
    cv.hdots(20, 75, 3, 'thatch', 4);
  }


  var ITEMS = {}, BLOCK1 = { w: 1, h: 1 };
  function tile(id, o) { o.kind = 'tile'; o.anchor = { x: o.w >> 1, y: o.h - 1 }; ITEMS[id] = o; }
  function prop(id, o) { o.kind = 'prop'; o.pad = 0; o.anchor = { x: o.w >> 1, y: o.h - 1 }; ITEMS[id] = o; }
  var TILES = {}, OBJECTS = {};
  ['a', 'b', 'flower'].forEach(function (v) {
    tile('hutan_grass_' + v, { w: 16, h: 16, name: 'Rumput ' + v.toUpperCase().replace('FLOWER', 'berbunga'), footprint: null, draw: function (cv) { grass(cv, v); } });
    TILES['grass_' + v] = 'hutan_grass_' + v;
  });
  var NM = { center: 'tengah', n: 'tepi utara', s: 'tepi selatan', w: 'tepi barat', e: 'tepi timur' };
  function label(n) { return NM[n] || n.replace('corner_outer_', 'sudut luar ').replace('corner_inner_', 'sudut dalam '); }
  NAMES.forEach(function (n) {
    tile('hutan_path_' + n, { w: 16, h: 16, name: 'Jalan tanah ' + label(n), footprint: null, draw: function (cv) { path(cv, n); } });
    TILES['path_' + n] = 'hutan_path_' + n;
    tile('hutan_water_' + n, { w: 16, h: 16, name: 'Air sungai ' + label(n), frames: 4, ms: [180, 180, 180, 180], loop: true, footprint: BLOCK1, draw: function (cv, f) { water(cv, n, f); } });
    TILES['water_' + n] = 'hutan_water_' + n;
    if (n === 'center') return;
    var H = cliffTall(nbOf(n)) ? 32 : 16;
    tile('hutan_cliff_' + n, { w: 16, h: H, name: 'Tebing ' + label(n), footprint: { w: 1, h: H / 16 }, draw: function (cv) { cliff(cv, n, H); } });
    TILES['cliff_' + n] = 'hutan_cliff_' + n;
  });
  tile('hutan_cliff_stairs', { w: 16, h: 32, name: 'Tangga tebing', footprint: null, draw: cliffStairs });
  TILES.cliff_stairs = 'hutan_cliff_stairs';
  // prop dan objek berkeadaan; nama tile tanpa awalan "hutan_"
  function P(name, o) { prop('hutan_' + name, o); TILES[name] = 'hutan_' + name; }
  P('tree_rindang', { w: 64, h: 88, name: 'Pohon rindang', footprint: BLOCK1, draw: treeRindang });
  P('tree_cemara', { w: 40, h: 80, name: 'Pohon cemara', footprint: BLOCK1, draw: treeCemara });
  P('tree_kelapa', { w: 48, h: 96, name: 'Pohon kelapa', footprint: BLOCK1, draw: treeKelapa });
  P('bush', { w: 16, h: 16, name: 'Semak', footprint: BLOCK1, draw: bush });
  P('fence_h', { w: 16, h: 16, name: 'Pagar mendatar', footprint: BLOCK1, draw: function (cv) { fence(cv, false, false); } });
  P('fence_v', { w: 16, h: 16, name: 'Pagar tegak', footprint: BLOCK1, draw: function (cv) { fence(cv, true, false); } });
  P('fence_h_broken', { w: 16, h: 16, name: 'Pagar jebol', footprint: null, draw: function (cv) { fence(cv, false, true); } });
  P('well', { w: 32, h: 32, name: 'Sumur', footprint: { w: 2, h: 1 }, draw: well });
  P('house_darmo', { w: 112, h: 96, name: 'Rumah Mbah Darmo', footprint: { w: 7, h: 2 }, draw: function (cv) { house(cv, { w: 112, h: 96, wallH: 40, roof: 'roof', wall: 'plaster', roofKind: 'joglo', door: 18, sign: darmoSign, smoke: [22, 17] }); } });
  P('house_inn', { w: 128, h: 96, name: 'Penginapan Bu Sari', footprint: { w: 8, h: 2 }, draw: function (cv) { house(cv, { w: 128, h: 96, wallH: 40, roof: 'roof', wall: 'plank', roofKind: 'kampung', door: 18, sign: innSign, smoke: [-34, 3] }); } });
  P('house_shop', { w: 112, h: 96, name: 'Toko Pak Kerto', footprint: { w: 7, h: 2 }, draw: function (cv) { house(cv, { w: 112, h: 96, wallH: 40, roof: 'thatch', wall: 'bamboo', roofKind: 'pelana', door: 20, sign: shopSign }); } });
  P('hut_laras', { w: 96, h: 88, name: 'Pondok Nyi Laras', footprint: { w: 6, h: 2 }, draw: hut });
  // berkeadaan: semak berduri (gerbang parang) dan jembatan (gerbang Pak Wiryo)
  function S(obj, state, id, o) { P(id, o); (OBJECTS[obj] || (OBJECTS[obj] = {}))[state] = 'hutan_' + id; }
  S('thorn_bush', 'closed', 'thorn_bush_closed', { w: 16, h: 16, state: 'closed', name: 'Semak berduri', footprint: BLOCK1, draw: function (cv) { thornBush(cv, false); } });
  S('thorn_bush', 'cut', 'thorn_bush_cut', { w: 16, h: 16, state: 'cut', name: 'Semak berduri (ditebas)', footprint: null, draw: function (cv) { thornBush(cv, true); } });
  ['w', 'e'].forEach(function (p) { P('bridge_end_' + p, { w: 16, h: 16, name: 'Jembatan ujung ' + (p === 'w' ? 'barat' : 'timur'), footprint: null, draw: function (cv) { bridge(cv, p, false); } }); });
  S('bridge_mid', 'intact', 'bridge_mid', { w: 16, h: 16, state: 'intact', name: 'Jembatan tengah', footprint: null, draw: function (cv) { bridge(cv, 'mid', false); } });
  S('bridge_mid', 'broken', 'bridge_mid_broken', { w: 16, h: 16, state: 'broken', name: 'Jembatan tengah (rusak)', footprint: BLOCK1, draw: function (cv) { bridge(cv, 'mid', true); } });

  /* ---------- 1.20 (--godot --hutan --lights): light props and chapter 1 objects ----------
     Every light is noted where it is drawn (cv.shines, cv.pane, cv.smokeAt), as the portfolio village does; the colours of fire and
     jade are defined only here, so the 1.18 items keep their palette. since: 20 keeps them out of the 1.18 atlas. */
  function lampPost(cv) {
    shadow(cv, 8, 46, 5, 1.6);
    var base = cv.mask().rect(5, 43, 6, 4); cv.commit(base, 'stone', { hi: 'top', sh: 'br' });
    var post = cv.mask().rect(7, 17, 3, 27); cv.commit(post, 'bark', { hi: 'l', sh: 'r' });
    var cap = cv.mask().poly([[3, 9], [8, 3], [13, 9]]); cv.commit(cap, 'wood', { hi: 'tl', sh: 'br' });
    var box = cv.mask().rect(4, 9, 9, 9); cv.commit(box, 'dark', { lv: 2 });
    var gl = cv.mask().rect(5, 10, 7, 7); cv.commit(gl, 'lamp', { lv: 3 });
    cv.hdots(7, 9, 12, 'lamp', 4); cv.hdots(7, 9, 13, 'lamp', 4); cv.dot(8, 14, 'lamp', 4);
    var foot = cv.mask().rect(4, 17, 9, 2); cv.commit(foot, 'wood', { hi: 'top', sh: 'b' });
    cv.pane(5, 10, 7, 7); cv.shines(8, 13, 16, 14, 0.5, GLOW); cv.shines(8, 46, 26, 14, 0.4, GLOW);
  }
  // a flame on (cx, base): height h, its tip leaning `lean` px; orange body, pale core
  function flame(cv, cx, base, h, lean, w) {
    cv.def('fire', FIRE);
    var fm = cv.mask().poly([[cx - w, base], [cx + w, base], [cx + w * 0.7, base - h * 0.45], [cx + lean, base - h], [cx - w * 0.7, base - h * 0.45]]);
    cv.commit(fm, 'fire', { hi: 'none', sh: 'none', lv: 3, cast: false });
    var core = cv.mask().poly([[cx - w * 0.45, base], [cx + w * 0.45, base], [cx + lean * 0.5, base - h * 0.55]]);
    cv.commit(core, 'lamp', { lv: 4, cast: false, over: true });
  }
  var TORCH = [[7, 0], [6, 1], [8, 0], [6, -1]];
  function torch(cv, f) {
    shadow(cv, 8, 30, 3, 1.2);
    var pole = cv.mask().rect(7, 12, 3, 19); cv.commit(pole, 'bamboo', { hi: 'l', sh: 'r' });
    cv.hdots(7, 9, 19, 'bamboo', 2, true); cv.hdots(7, 9, 25, 'bamboo', 2, true);
    var cup = cv.mask().poly([[5, 9], [11, 9], [10, 13], [6, 13]]); cv.commit(cup, 'bark', { hi: 'tl', sh: 'br' });
    flame(cv, 8, 9, TORCH[f][0], TORCH[f][1], 2.6);
    cv.shines(8, 5, 20, 18, 0.55, FIRE); cv.shines(8, 30, 22, 10, 0.35, FIRE);
  }
  var FIRE4 = [[10, 0], [9, 1], [12, 0], [9, -1]];
  function campfire(cv, f) {
    shadow(cv, 16, 21, 13, 2);
    [[6, 19], [9, 21], [14, 21.5], [19, 21.5], [24, 21], [27, 19], [24, 16], [8, 16]].forEach(function (p) { var s = cv.mask().ell(p[0], p[1], 2.4, 1.8); cv.commit(s, 'stone', { hi: 'tl', sh: 'br' }); });
    var logs = cv.mask().seg(9, 21, 23, 16, 1.6).seg(9, 16, 23, 21, 1.6); cv.commit(logs, 'bark', { hi: 'top', sh: 'b' });
    flame(cv, 16, 19, FIRE4[f][0], FIRE4[f][1], 4.2);
    [[12, 20], [20, 19], [15, 21]].forEach(function (p, i) { cv.dot(p[0] + (f + i) % 2, p[1], 'fire', 4); });
    cv.shines(16, 12, 34, 26, 0.6, FIRE); cv.smokeAt(16 + FIRE4[f][1], 19 - FIRE4[f][0] - 1);
  }
  // Batu Ukir: a rough standing andesite stone (not a gravestone: no plinth, uneven crown, moss), a kawung relief in its face and a
  // spiral above it; lit, the carving glows jade (4 frames, the glow breathing)
  function batuUkir(cv, lit, f) {
    shadow(cv, 16, 38, 12, 1.8);
    var st = cv.mask().poly([[7, 38], [5, 27], [6, 15], [10, 6], [17, 3], [23, 5], [27, 13], [28, 26], [26, 38]]);
    cv.commit(st, 'stone', { hi: 'tl', sh: 'br', deep: true });
    for (var y = 9; y < 37; y += 5) cv.dot(y % 2 ? 9 : 24, y, 'stone', 2, true);
    cv.def('jade', JADE);
    var C = lit ? 'jade' : 'stone', on = lit ? (f === 1 || f === 2 ? 4 : 3) : 1;
    var k = cv.mask();
    [[16.5, 16.5, 2, 3], [16.5, 25.5, 2, 3], [12, 21, 3, 2], [21, 21, 3, 2]].forEach(function (e) { k.ell(e[0], e[1], e[2], e[3]); });
    cv.commit(k, C, { lv: on, cast: false, over: true });
    cv.dot(16, 21, C, lit ? 4 : 1, true);
    [[15, 8], [16, 8], [17, 9], [17, 10], [16, 11], [15, 10], [15, 9]].forEach(function (p) { cv.dot(p[0], p[1], C, lit ? 3 : 2, true); });
    [[11, 6, 4, 2], [8, 31, 3, 2.2], [24, 34, 3, 2]].forEach(function (m) { var mm = cv.mask().ell(m[0], m[1], m[2], m[3]); cv.commit(mm, 'moss', { hi: 'top', sh: 'b', over: true }); });
    [[4, 37], [29, 37]].forEach(function (p) { var pb = cv.mask().ell(p[0], p[1], 2, 1.4); cv.commit(pb, 'stone', { hi: 'tl', sh: 'br' }); });
    if (lit) cv.shines(16, 20, 30, 26, 0.5, JADE);
  }
  function papan(cv, posted) {
    shadow(cv, 16, 30, 13, 1.6);
    [5, 25].forEach(function (x) { var p = cv.mask().rect(x, 9, 3, 22); cv.commit(p, 'bark', { hi: 'l', sh: 'r' }); });
    var bd = cv.mask().rect(3, 9, 26, 14); cv.commit(bd, 'plank', { hi: 'tl', sh: 'br' });
    cv.hdots(4, 27, 15, 'plank', 2, true);
    var rf = cv.mask().poly([[1, 9], [16, 3], [31, 9]]); cv.commit(rf, 'roof', { hi: 'top', sh: 'b' });
    if (!posted) return;
    [[6, 11, 7, 8], [15, 12, 6, 7], [22, 11, 5, 9]].forEach(function (n, i) {
      var m = cv.mask().rect(n[0], n[1], n[2], n[3]); cv.commit(m, 'flower', { hi: 'tl', sh: 'br' });
      for (var y = n[1] + 2; y < n[1] + n[3] - 1; y += 2) cv.hdots(n[0] + 1, n[0] + n[2] - 2, y, 'dark', 3, true);
      cv.dot(n[0] + (n[2] >> 1), n[1], i === 1 ? 'gold' : 'berry', 4);
    });
  }
  // the seal of Gua Lumut: a rock arch with moss, a slab across the mouth with a jade ring. sealed: the ring sleeps, dull with a faint
  // glow; lit (after the boss): the ring and four runes wake and pulse (4 frames), and the slab still bars the way (chapter 1 ends there)
  function segelGua(cv, lit, f) {
    shadow(cv, 24, 46, 21, 2);
    var arch = cv.mask().ell(24, 30, 22, 26).clipY(0, 46);
    cv.commit(arch, 'rock', { hi: 'tl', sh: 'br', deep: true });
    [[10, 12], [17, 7], [26, 5], [34, 9], [40, 15]].forEach(function (p) { var m = cv.mask().ell(p[0], p[1], 4, 2.2); cv.commit(m, 'moss', { hi: 'top', sh: 'b' }); });
    var hole = cv.mask().ell(24, 33, 13, 16).clipY(0, 46);
    cv.commit(hole, 'dark', { lv: 1, cast: false });
    cv.def('jade', JADE);
    var slab = cv.mask().rrect(12, 19, 24, 28, 3); cv.commit(slab, 'stone', { hi: 'tl', sh: 'br' });
    var ring = cv.mask().ell(24, 31, 6.5, 6.5); ring.cut().ell(24, 31, 4.6, 4.6); ring.add();
    cv.commit(ring, 'jade', { lv: lit ? 4 : 1, cast: false, over: true });
    cv.dot(24, 31, 'jade', lit ? 4 : 1, true);
    if (!lit) { cv.shines(24, 31, 14, 12, 0.2, JADE); return; }
    // awake: veins run from the ring to four rune crosses, one burning brighter each frame
    cv.vdots(24, 21, 23, 'jade', 2, true); cv.vdots(24, 39, 41, 'jade', 2, true); cv.hdots(15, 17, 31, 'jade', 2, true); cv.hdots(31, 33, 31, 'jade', 2, true);
    [[24, 22], [33, 31], [24, 40], [15, 31]].forEach(function (p, i) {
      var on = i === f; cv.dot(p[0], p[1], 'jade', 4, true);
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { cv.dot(p[0] + d[0], p[1] + d[1], 'jade', on ? 4 : 3, true); });
    });
    cv.shines(24, 31, 30, 26, 0.5, JADE);
  }
  // glowing moss: low clumps with jade tips that brighten in turn (4 frames)
  function lumut(cv, f) {
    cv.def('jade', JADE);
    [[4, 12, 3.6, 2.6], [10, 13, 4.2, 2.4], [7, 10, 3, 2.2], [12, 10, 2.6, 2]].forEach(function (b) { var m = cv.mask().ell(b[0], b[1], b[2], b[3]); cv.commit(m, 'moss', { hi: 'top', sh: 'b' }); });
    [[3, 10], [6, 8], [9, 11], [11, 8], [13, 11], [5, 13], [8, 9], [14, 9]].forEach(function (p, i) { var b = (i + f) % 4 === 0; cv.dot(p[0], p[1], 'jade', b ? 4 : 3); if (b || i % 3 === 0) cv.dot(p[0], p[1] - 1, 'jade', b ? 3 : 2); });
    cv.shines(8, 10, 14, 10, 0.4, JADE);
  }
  var V20 = {};
  function L(name, o) { o.since = 20; P(name, o); V20['hutan_' + name] = 1; }
  function LS(obj, state, id, o) { o.since = 20; S(obj, state, id, o); V20['hutan_' + id] = 1; }
  L('street_lamp', { w: 16, h: 48, name: 'Lampu jalan', footprint: BLOCK1, draw: lampPost });
  L('torch', { w: 16, h: 32, name: 'Obor bambu', frames: 4, ms: [120, 120, 120, 120], loop: true, flicker: 1, footprint: null, draw: torch });
  L('campfire', { w: 32, h: 24, name: 'Api unggun', frames: 4, ms: [110, 110, 110, 110], loop: true, flicker: 1, footprint: { w: 2, h: 1 }, draw: campfire });
  LS('batu_ukir', 'dim', 'batu_ukir_dim', { w: 32, h: 40, state: 'dim', name: 'Batu Ukir (padam)', footprint: { w: 2, h: 1 }, draw: function (cv) { batuUkir(cv, false, 0); } });
  LS('batu_ukir', 'lit', 'batu_ukir_lit', { w: 32, h: 40, state: 'lit', name: 'Batu Ukir (menyala)', frames: 4, ms: [220, 220, 220, 220], loop: true, footprint: { w: 2, h: 1 }, draw: function (cv, f) { batuUkir(cv, true, f); } });
  LS('papan', 'blank', 'papan_blank', { w: 32, h: 32, state: 'blank', name: 'Papan pengumuman (kosong)', footprint: { w: 2, h: 1 }, draw: function (cv) { papan(cv, false); } });
  LS('papan', 'posted', 'papan_posted', { w: 32, h: 32, state: 'posted', name: 'Papan pengumuman (ada pesan)', footprint: { w: 2, h: 1 }, draw: function (cv) { papan(cv, true); } });
  LS('segel_gua', 'sealed', 'segel_gua_sealed', { w: 48, h: 48, state: 'sealed', name: 'Segel Gua Lumut (tidur)', footprint: { w: 3, h: 1 }, draw: function (cv) { segelGua(cv, false, 0); } });
  LS('segel_gua', 'lit', 'segel_gua_lit', { w: 48, h: 48, state: 'lit', name: 'Segel Gua Lumut (menyala)', frames: 4, ms: [240, 240, 240, 240], loop: true, footprint: { w: 3, h: 1 }, draw: function (cv, f) { segelGua(cv, true, f); } });
  LS('lumut', 'glow', 'lumut_glow', { w: 16, h: 16, state: 'glow', name: 'Lumut bercahaya', frames: 4, ms: [260, 260, 260, 260], loop: true, footprint: null, draw: lumut });

  /* ---------- 1.21 (--godot --hutan --lights --ambient): props for density and the ambient sprites ----------
     The props join env.hutan by name (since 21); the ambient ones (smoke puff, butterflies, bird, chicken, cat) go to their own
     sheet and block (manifest.ambient), not to the map tiles. */
  function bench(cv) {
    shadow(cv, 16, 14, 13, 1.5);
    [5, 25].forEach(function (x) { var l = cv.mask().rect(x, 9, 2, 5); cv.commit(l, 'bark', { hi: 'l', sh: 'r' }); });
    var seat = cv.mask().rect(3, 5, 26, 5); cv.commit(seat, 'wood', { hi: 'top', sh: 'b' });
    cv.hdots(4, 27, 7, 'wood', 2, true);
  }
  function crate(cv) {
    shadow(cv, 8, 15, 7, 1.2);
    var b = cv.mask().rect(2, 3, 12, 12); cv.commit(b, 'plank', { hi: 'tl', sh: 'br' });
    cv.hdots(3, 12, 7, 'plank', 2, true); cv.hdots(3, 12, 11, 'plank', 2, true);
    for (var i = 0; i < 10; i++) cv.dot(3 + i, 4 + i, 'wood', 2, true);
  }
  function barrel(cv) {
    shadow(cv, 8, 23, 6, 1.4);
    var b = cv.mask().rrect(3, 5, 10, 18, 3); cv.commit(b, 'wood', { hi: 'l', sh: 'r' });
    [8, 13, 19].forEach(function (y) { cv.hdots(3, 12, y, 'bark', 1, true); });
    var top = cv.mask().ell(8, 5, 5, 2); cv.commit(top, 'plank', { lv: 3 });
    cv.dot(6, 5, 'plank', 4);
  }
  function pot(cv) {
    shadow(cv, 8, 15, 5, 1.2);
    var p = cv.mask().poly([[4, 10], [12, 10], [11, 15], [5, 15]]); cv.commit(p, 'roof', { hi: 'l', sh: 'r' });
    var rim = cv.mask().rect(3, 9, 10, 2); cv.commit(rim, 'roof', { hi: 'top', sh: 'b' });
    canopy(cv, [[8, 6, 5, 3.5], [5, 5, 2.5, 2.5], [11, 5, 2.5, 2.5]], 'leaf');
    [[5, 4, 'flower2'], [9, 3, 'berry'], [11, 6, 'flower2']].forEach(function (f) { cv.dot(f[0], f[1], f[2], 4, true); });
  }
  function woodpile(cv) {
    shadow(cv, 16, 14, 14, 1.5);
    [[7, 10], [15, 10], [23, 10], [11, 5], [19, 5]].forEach(function (c) {
      var e = cv.mask().ell(c[0], c[1], 4, 3.6); cv.commit(e, 'bark', { hi: 'tl', sh: 'br' });
      var ring = cv.mask().ell(c[0] - 0.5, c[1] - 0.5, 2.4, 2.2); cv.commit(ring, 'plank', { lv: 3, over: true });
      cv.dot(c[0] - 1, c[1] - 1, 'plank', 4);
    });
  }
  function stump(cv) {
    shadow(cv, 8, 14, 7, 1.4);
    var b = cv.mask().rect(3, 8, 10, 6).seg(2, 13, 4, 11, 1).seg(13, 13, 12, 11, 1); cv.commit(b, 'bark', { hi: 'l', sh: 'r' });
    var top = cv.mask().ell(8, 8, 5, 2.6); cv.commit(top, 'plank', { lv: 3 });
    cv.hdots(6, 9, 8, 'plank', 2); cv.dot(8, 8, 'plank', 4);
  }
  // a boulder lit from the top left: its top face lighter, a crack, a dark rim where it meets the ground, a tuft of moss
  function rock(cv, big) {
    var k = big ? 1 : 0, cx = big ? 16 : 8, by = big ? 21 : 14, rx = big ? 13 : 6.5, ry = big ? 8 : 4.6;
    shadow(cv, cx + 1, by, rx + 1, big ? 2 : 1.5);
    var parts = big ? [[17, 14.5, 13, 7.5], [9, 12, 7, 6], [23, 11, 6, 4.5]] : [[8, 10, 6.2, 4.4], [6, 8.5, 3.6, 3]];
    blob(cv, parts, 'rock', { hi: 'tl', sh: 'br', deep: true });
    var top = cv.mask(); parts.forEach(function (e) { top.ell(e[0] - 1, e[1] - e[3] * 0.45, e[2] * 0.62, e[3] * 0.42); });
    cv.commit(top, 'rock', { lv: 4, over: true });
    var cr = big ? cv.mask().seg(19, 10, 21, 14, 1).seg(21, 14, 19, 18, 1) : cv.mask().seg(9, 8, 10, 11, 1);
    cv.commit(cr, 'rock', { lv: 1, over: true });
    for (var x = cx - rx + 2; x < cx + rx - 1; x++) cv.dot(x, by - 1 - k, 'rock', 1, true);
    if (big) { blob(cv, [[9, 7, 4, 2], [16, 8.5, 3, 1.5]], 'moss', { hi: 'top', sh: 'b', over: true }); cv.hdots(20, 26, 17, 'rock', 2, true); }
    else { cv.dot(5, 7, 'moss', 3, true); cv.dot(6, 6, 'moss', 4, true); cv.dot(7, 7, 'moss', 3, true); }
  }
  // 1.21 (chapter 1 PR 5): batu hutan lembap untuk sel "o" di dekat Batu Ukir. rock_mossy: bongkah bulat setinggi satu sel dengan
  // topi lumut yang menetes ke sisi; rock_standing: batu tegak polos sebahan Batu Ukir, lumut di puncak dan di kaki kirinya
  function rockMossy(cv) {
    shadow(cv, 8.5, 14, 7.5, 1.6);
    blob(cv, [[8, 9, 7, 5.8], [5, 7, 4, 3.8], [11, 7.5, 4, 3.4]], 'rock', { hi: 'tl', sh: 'br', deep: true });
    cv.commit(cv.mask().ell(7, 6.5, 4.5, 2.2), 'rock', { lv: 4, over: true });
    cv.commit(cv.mask().seg(10, 10, 11, 13, 1), 'rock', { lv: 1, over: true });
    for (var x = 3; x <= 13; x++) cv.dot(x, 14, 'rock', 1, true);
    blob(cv, [[7.5, 4.6, 5.6, 2.6], [3.6, 7, 2.4, 2.6], [12, 5.6, 2.6, 1.8]], 'moss', { hi: 'top', sh: 'b', over: true });
    [[2, 9], [3, 10], [3, 11], [9, 7], [10, 8], [13, 8]].forEach(function (p) { cv.dot(p[0], p[1], 'moss', 2, true); });
    cv.dot(6, 3, 'moss', 4, true); cv.dot(7, 3, 'moss', 4, true); cv.dot(9, 3, 'moss', 4, true);
  }
  function rockStanding(cv) {
    shadow(cv, 8.5, 22, 6.5, 1.5);
    blob(cv, [[8, 17.5, 6, 4.6], [7.6, 12, 4.8, 5.2], [7, 6.5, 3.6, 3.6], [6.6, 3.6, 2.2, 1.8]], 'rock', { hi: 'tl', sh: 'br', deep: true });
    cv.hdots(4, 6, 11, 'rock', 2, true); cv.hdots(9, 11, 16, 'rock', 2, true);
    cv.commit(cv.mask().seg(10, 7, 9, 12, 1), 'rock', { lv: 1, over: true });
    cv.hdots(3, 13, 21, 'rock', 1, true);
    blob(cv, [[6.6, 3.4, 2.8, 1.6], [9, 5, 2, 1.2]], 'moss', { hi: 'top', sh: 'b', over: true });
    blob(cv, [[4, 19, 2.2, 2.4], [6, 21, 2.4, 1.2]], 'moss', { hi: 'top', sh: 'b', over: true });
    cv.dot(3, 15, 'moss', 2, true); cv.dot(6, 3, 'moss', 4, true);
  }
  function mushrooms(cv) {
    [[4, 14, 4], [9, 13, 6], [13, 15, 3]].forEach(function (m) {
      var st = cv.mask().rect(m[0] - 1, m[1] - m[2] + 2, 2, m[2] - 1); cv.commit(st, 'flower', { hi: 'l', sh: 'r' });
      var cap = cv.mask().ell(m[0], m[1] - m[2] + 2, m[2] * 0.6 + 1, m[2] * 0.4 + 0.6); cv.commit(cap, 'berry', { hi: 'tl', sh: 'br' });
      cv.dot(m[0] - 1, m[1] - m[2] + 1, 'flower', 4, true);
    });
  }
  function fallenLog(cv) {
    shadow(cv, 24, 14, 22, 1.6);
    var l = cv.mask().rrect(4, 5, 41, 9, 4); cv.commit(l, 'bark', { hi: 'top', sh: 'b', deep: true });
    for (var x = 8; x < 44; x += 5) cv.dot(x, 8 + (x % 2), 'bark', 2, true);
    var end = cv.mask().ell(4, 9.5, 2.6, 4.4); cv.commit(end, 'plank', { hi: 'tl', sh: 'br' }); cv.dot(4, 9, 'plank', 4);
    blob(cv, [[22, 5, 5, 1.8], [36, 6, 4, 1.6]], 'moss', { hi: 'top', sh: 'b', over: true });
    var br = cv.mask().seg(30, 6, 33, 1, 1.2); cv.commit(br, 'bark', { lv: 2 });
  }
  function flowerbed(cv) {
    shadow(cv, 16, 30, 14, 1.6);
    var soil = cv.mask().rrect(2, 6, 28, 24, 3); cv.commit(soil, 'bank', { hi: 'tl', sh: 'br' });
    var C = ['flower2', 'berry', 'flower', 'gold'], k = 0;
    [10, 16, 21, 26].forEach(function (y, r) { for (var x = 6 + (r % 2) * 3; x < 27; x += 6) {
      var c = C[k++ % 4];
      blob(cv, [[x, y + 1.5, 2.6, 1.6]], 'leaf', { hi: 'top', sh: 'b', over: true });
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { cv.dot(x + d[0], y + d[1], c, 3, true); });
      cv.dot(x, y, 'gold', 4, true);
    } });
  }
  function steppingStones(cv) {
    [[4, 5, 3, 2], [11, 8, 3.4, 2.2], [5, 12, 3, 2]].forEach(function (s) { var m = cv.mask().ell(s[0], s[1], s[2], s[3]); cv.commit(m, 'stone', { hi: 'tl', sh: 'br' }); });
  }
  // a tuft of tall grass swaying (portfolio: 3 frames of 420 ms, one blade bent per frame further)
  function grassTuft(cv, f) {
    var sway = [0, 1, 2][f], m = cv.mask().ell(8, 14, 6, 1.8);
    // tapered blades, the tips leaning further each frame (the lean grows with height, so the roots stay put)
    [[3, 7, -2], [6, 11, -1], [8, 12, 0.5], [10, 10, 1.5], [13, 6, 2]].forEach(function (b) {
      var top = 15 - b[1], tip = Math.max(1, Math.min(14, b[0] + b[2] + sway * (b[1] / 12)));
      m.poly([[b[0] - 1.5, 15], [b[0] + 1.5, 15], [tip + 0.5, top], [tip - 0.5, top]]);
    });
    cv.commit(m, 'leaf', { hi: 'top', sh: 'b' });  // a shade darker than the grass tile, so the tuft reads on it
  }
  function wildflowers(cv) {
    [[3, 12, 'flower2'], [7, 10, 'flower'], [11, 13, 'berry'], [13, 9, 'flower2'], [6, 14, 'flower']].forEach(function (p) {
      cv.vdots(p[0], p[1] + 1, Math.min(14, p[1] + 3), 'leaf', 2); cv.dot(p[0], p[1], p[2], 4); cv.dot(p[0] - 1, p[1], p[2], 3); cv.dot(p[0] + 1, p[1], p[2], 3);
    });
  }
  // ambient: a smoke puff (the game scales and fades it), butterflies (portfolio: wings open and folded), a bird, a hen and a cat
  // smoke puffs in three sizes (5, 8, 14 px) so the game grows one from 5 to 14 px by swapping, not by scaling a single frame
  var PUFF = { 5: [[2.5, 3, 2, 1.7], [2, 2.2, 1.3, 1.3], [3, 2.2, 1.3, 1.3]], 8: [[4, 4.5, 3, 2.6], [3, 3.5, 2, 2], [5, 3.5, 2, 2]], 14: [[7, 8, 5.5, 4.6], [5, 6, 3.6, 3.4], [9, 5.6, 3.8, 3.6], [7, 4.4, 3, 2.8]] };
  function smokePuff(cv, n) { cv.def('smoke', '#d9d4cc'); blob(cv, PUFF[n], 'smoke', { hi: 'tl', sh: 'br', cast: false }); }
  var BF = { pink: '#ea93a4', gold: '#efbf52', blue: '#90a9c6' };
  function butterfly(cv, col, f) {
    cv.def('wing', BF[col]);
    var s = f ? 1 : 3;
    for (var d = -1; d <= 1; d += 2) for (var i = 1; i <= s; i++) { cv.dot(4 + d * i, i > 1 ? 1 : 2, 'wing', 4); cv.dot(4 + d * i, 3, 'wing', 3); if (i < 3) cv.dot(4 + d * i, 4, 'wing', 2); }
    cv.vdots(4, 2, 5, 'dark', 2);
  }
  function bird(cv, f) {
    var m = cv.mask().ell(5, 4, 2, 1.4);
    if (f) m.seg(1, 4, 5, 4, 1).seg(5, 4, 9, 4, 1); else m.seg(1, 1, 5, 4, 1).seg(5, 4, 9, 1, 1);
    cv.commit(m, 'dark', { hi: 'top', sh: 'b' });
  }
  // hen and cat, 16x16, seen from the side like the boar: s = 1 faces right, -1 the plan mirrored (light stays top left);
  // frames 0-1 idle (hen: pecks; cat: tail flicks), 2-5 walk (legs apart and together, body bobs)
  function hen(cv, s, f) {
    var X = function (x) { return 8 + s * (x - 8); }, walk = f >= 2, k = f - 2, bob = walk && k % 2 ? -1 : 0, peck = f === 1 ? 2 : 0;
    shadow(cv, 8, 15, 5, 1.2);
    var legs = cv.mask();
    var la = walk ? [1, 0, -1, 0][k] : 0, lift = walk ? [0, 1, 0, 2][k] : 0;  // stride, then a passing step on one foot lifted
    legs.seg(X(7) - s * la, lift === 1 ? 14 : 15, X(7), 11, 1).seg(X(10) + s * la, lift === 2 ? 14 : 15, X(10), 11, 1); cv.commit(legs, 'gold', { lv: 3 });
    var b = cv.mask().ell(X(8), 9 + bob, 5, 3.6).poly([[X(3), 9 + bob], [X(1), 5 + bob], [X(4), 7 + bob]]); cv.commit(b, 'flower', { hi: 'tl', sh: 'br' });
    var h = cv.mask().ell(X(12), 5 + bob + peck, 2.2, 2.4); cv.commit(h, 'flower', { hi: 'tl', sh: 'br' });
    cv.dot(X(12), 2 + bob + peck, 'berry', 4); cv.dot(X(13), 3 + bob + peck, 'berry', 3); cv.dot(X(13), 7 + bob + peck, 'berry', 3);
    cv.dot(X(14), 5 + bob + peck, 'gold', 4); cv.dot(X(12) + s, 4 + bob + peck, 'dark', 1);
    cv.dot(X(7), 9 + bob, 'flower', 2, true); cv.dot(X(8), 10 + bob, 'flower', 2, true);
  }
  function cat(cv, s, f) {
    cv.def('fur', '#e0954a');
    var X = function (x) { return 8 + s * (x - 8); }, walk = f >= 2, k = f - 2, bob = walk && k % 2 ? -1 : 0, flick = f === 1 ? 1 : 0;
    shadow(cv, 8, 15, 6, 1.2);
    var la = walk ? [1, 0, -1, 0][k] : 0, lift = walk ? [0, 1, 0, 2][k] : 0, legs = cv.mask();
    [[4, -la, 1], [6, la, 2], [10, la, 2], [12, -la, 1]].forEach(function (l) { legs.rect(X(l[0]) + l[1] - (s < 0 ? 1 : 0), 12, 1, lift === l[2] ? 2 : 3); });
    cv.commit(legs, 'fur', { lv: 2 });
    var tail = cv.mask().seg(X(3), 10 + bob, X(1), 7 - flick, 1).seg(X(1), 7 - flick, X(1) + s * flick, 4 - flick, 1); cv.commit(tail, 'fur', { hi: 'tl', sh: 'br' });
    var b = cv.mask().rrect(Math.min(X(3), X(12)), 8 + bob, 10, 5, 2); cv.commit(b, 'fur', { hi: 'tl', sh: 'br' });
    var hd = cv.mask().ell(X(12.5), 7 + bob, 2.8, 2.5).poly([[X(10.5), 6 + bob], [X(11), 3 + bob], [X(12.5), 5 + bob]]).poly([[X(13), 5 + bob], [X(14.5), 3 + bob], [X(15), 6 + bob]]);
    cv.commit(hd, 'fur', { hi: 'tl', sh: 'br' });
    [5, 8, 11].forEach(function (x) { cv.dot(X(x), 9 + bob, 'fur', 2, true); });
    cv.dot(X(13.5), 7 + bob, 'dark', 1); cv.dot(X(15), 8 + bob, 'berry', 3, true);
  }
  var V21 = {}, AMB = {};
  function D(name, o) { o.since = 21; P(name, o); V21['hutan_' + name] = 1; }
  function A(name, o) { o.since = 21; o.kind = 'prop'; o.pad = 0; o.anchor = { x: o.w >> 1, y: o.h - 1 }; ITEMS['hutan_amb_' + name] = o; AMB[name] = 'hutan_amb_' + name; }
  D('bench', { w: 32, h: 16, name: 'Bangku', footprint: { w: 2, h: 1 }, draw: bench });
  D('crate', { w: 16, h: 16, name: 'Peti', footprint: BLOCK1, draw: crate });
  D('barrel', { w: 16, h: 24, name: 'Tong', footprint: BLOCK1, draw: barrel });
  D('pot', { w: 16, h: 16, name: 'Pot bunga', footprint: BLOCK1, draw: pot });
  D('woodpile', { w: 32, h: 16, name: 'Tumpukan kayu', footprint: { w: 2, h: 1 }, draw: woodpile });
  D('stump', { w: 16, h: 16, name: 'Tunggul', footprint: BLOCK1, draw: stump });
  D('rock', { w: 16, h: 16, name: 'Batu', footprint: BLOCK1, draw: function (cv) { rock(cv, false); } });
  D('rock_big', { w: 32, h: 24, name: 'Batu besar', footprint: { w: 2, h: 1 }, draw: function (cv) { rock(cv, true); } });
  D('bridge_broken_l', { w: 16, h: 16, name: 'Jembatan rusak (kiri celah lebar)', footprint: BLOCK1, draw: function (cv) { bridge(cv, 'mid', 'l'); } });
  D('bridge_broken_r', { w: 16, h: 16, name: 'Jembatan rusak (kanan celah lebar)', footprint: BLOCK1, draw: function (cv) { bridge(cv, 'mid', 'r'); } });
  D('rock_mossy', { w: 16, h: 16, name: 'Batu berlumut', footprint: BLOCK1, draw: rockMossy });
  D('rock_standing', { w: 16, h: 24, name: 'Batu tegak berlumut', footprint: BLOCK1, draw: rockStanding });
  D('mushrooms', { w: 16, h: 16, name: 'Jamur liar', footprint: null, draw: mushrooms });
  D('fallen_log', { w: 48, h: 16, name: 'Kayu tumbang', footprint: { w: 3, h: 1 }, draw: fallenLog });
  D('flowerbed', { w: 32, h: 32, name: 'Petak bunga', footprint: { w: 2, h: 2 }, draw: flowerbed });
  D('stepping_stones', { w: 16, h: 16, name: 'Batu loncatan', footprint: null, draw: steppingStones });
  D('grass_tuft', { w: 16, h: 16, name: 'Rumpun rumput', frames: 3, ms: [420, 420, 420], loop: true, footprint: null, draw: grassTuft });
  D('wildflowers', { w: 16, h: 16, name: 'Bunga liar', footprint: null, draw: wildflowers });
  /* ---------- 1.21: the tree fern (pakis pohon) for the forest screens, and mossy trees for A2 and A3 near the moss's source ----------
     Game Designer (2026-12-22): coconuts stay in the village, 1-2 a screen; the forest gets the tree fern. Same size and footprint as
     tree_rindang (64x88, 1x1 at the trunk). */
  // a fibrous trunk with old frond stubs, flared roots, and an umbrella of arching fronds with leaflets, young fiddleheads on top
  function treePakis(cv, mossy) {
    shadow(cv, 32, 85, 17, 4);
    var tr = cv.mask().poly([[29, 30], [35, 30], [36, 80], [28, 80]]).poly([[24, 87], [28, 78], [36, 78], [40, 87]]);
    cv.commit(tr, 'bark', { hi: 'l', sh: 'r', deep: true });
    for (var y = 33; y < 80; y += 3) { cv.dot(29 + (y % 2), y, 'bark', 1, true); cv.dot(33 + ((y >> 1) % 2), y + 1, 'bark', 4, true); }  // fibres and stubs
    [[30, 40], [34, 52], [30, 64], [34, 73]].forEach(function (p) { cv.dot(p[0], p[1], 'bark', 4); cv.dot(p[0] + 1, p[1] + 1, 'bark', 1); });
    if (mossy) mossOn(cv, [[30, 70, 4, 2.4], [33, 56, 2.6, 1.8], [30, 45, 2.4, 1.6], [26, 85, 3.4, 1.6], [38, 85, 3, 1.4]]);
    // fronds: [angle in degrees from the crown, length, droop]; the back ones first, darker
    var C = [32, 30];
    function frond(a, L, droop, mat, lv, arch) {
      var m = cv.mask(), r = a * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r), prev = null;
      for (var i = 0; i <= 16; i++) {
        var t = i / 16, x = C[0] + ca * L * t, y = C[1] + sa * L * t * 0.55 + droop * t * t - (arch || 12) * t * (1 - t);
        if (prev) m.seg(prev[0], prev[1], x, y, Math.max(1, 1.6 * (1 - t)));
        if (i > 1 && i < 16) { var lf = 3.2 * (1 - t * 0.7); m.seg(x, y, x - sa * lf * 0.4, y + lf, 1); if (i % 2) m.seg(x, y, x + sa * 0.5, y - lf * 0.5, 1); }
        prev = [x, y];
      }
      cv.commit(m, mat, lv ? { lv: lv } : { hi: 'top', sh: 'b' });
    }
    [[-160, 27, 14, 16], [-20, 27, 14, 16], [-125, 20, 6, 14], [-55, 20, 6, 14]].forEach(function (f) { frond(f[0], f[1], f[2], 'leafD', 2, f[3]); });
    [[180, 31, 24, 14], [0, 31, 24, 14], [165, 29, 20, 10], [15, 29, 20, 10], [145, 22, 14, 6], [35, 22, 14, 6], [115, 15, 10, 4], [65, 15, 10, 4]].forEach(function (f) { frond(f[0], f[1], f[2], 'leaf', 0, f[3]); });
    // fiddleheads: young fronds still coiled on top
    [[28, 22], [36, 21]].forEach(function (p) { var m = cv.mask().ell(p[0], p[1], 1.8, 1.8).seg(p[0] + 0.5, p[1] + 1, 32, 29, 1); cv.commit(m, 'moss', { hi: 'tl', sh: 'br' }); cv.dot(p[0], p[1], 'moss', 2, true); });
    if (mossy) [[14, 44], [50, 44], [22, 40]].forEach(function (p) { cv.vdots(p[0], p[1], p[1] + 4, 'moss', 3, true); cv.dot(p[0], p[1] + 5, 'moss', 2, true); });  // hanging moss
  }
  // moss patches over what is drawn (only on solid pixels), lit from the top
  function mossOn(cv, list) { list.forEach(function (e) { var m = cv.mask().ell(e[0], e[1], e[2], e[3]); cv.commit(m, 'moss', { hi: 'top', sh: 'b', over: true, cast: false }); }); }
  function treeRindangMossy(cv) {
    treeRindang(cv);
    mossOn(cv, [[29, 82, 3, 2], [35, 70, 2.4, 2.4], [30, 62, 2.2, 1.6], [24, 52, 2.4, 1.4], [41, 52, 2.2, 1.4], [34, 86, 4, 1.4]]);
    [[12, 47], [24, 56], [44, 56], [54, 46], [33, 58]].forEach(function (p, i) { cv.vdots(p[0], p[1], p[1] + 3 + (i % 3), 'moss', 3, true); cv.dot(p[0], p[1] + 4 + (i % 3), 'moss', 2, true); });
  }
  function treeCemaraMossy(cv) {
    treeCemara(cv);
    mossOn(cv, [[19, 75, 2.4, 2], [21, 70, 1.6, 1.4], [16, 78, 2.4, 1.2]]);
  }
  D('tree_pakis', { w: 64, h: 88, name: 'Pakis pohon', footprint: BLOCK1, draw: function (cv) { treePakis(cv, false); } });
  D('tree_pakis_mossy', { w: 64, h: 88, name: 'Pakis pohon berlumut', footprint: BLOCK1, draw: function (cv) { treePakis(cv, true); } });
  D('tree_rindang_mossy', { w: 64, h: 88, name: 'Pohon rindang berlumut', footprint: BLOCK1, draw: treeRindangMossy });
  D('tree_cemara_mossy', { w: 40, h: 80, name: 'Cemara berlumut', footprint: BLOCK1, draw: treeCemaraMossy });

  A('smoke_puff', { w: 8, h: 8, name: 'Kepul asap', draw: function (cv) { smokePuff(cv, 8); } });
  A('smoke_puff_s', { w: 5, h: 5, name: 'Kepul asap kecil', draw: function (cv) { smokePuff(cv, 5); } });
  A('smoke_puff_l', { w: 14, h: 14, name: 'Kepul asap besar', draw: function (cv) { smokePuff(cv, 14); } });
  ['pink', 'gold', 'blue'].forEach(function (c) { A('butterfly_' + c, { w: 9, h: 7, name: 'Kupu-kupu ' + c, frames: 2, ms: [110, 110], loop: true, draw: function (cv, f) { butterfly(cv, c, f); } }); });
  A('bird', { w: 11, h: 7, name: 'Burung', frames: 2, ms: [160, 160], loop: true, draw: bird });
  [['chicken', hen, 'Ayam'], ['cat', cat, 'Kucing']].forEach(function (c) {
    ['left', 'right'].forEach(function (d) {
      A(c[0] + '_' + d, { w: 16, h: 16, name: c[2] + ' ' + (d === 'left' ? 'kiri' : 'kanan'), frames: 6, ms: [420, 420, 140, 140, 140, 140], loop: true, draw: function (cv, f) { c[1](cv, d === 'left' ? -1 : 1, f); } });
    });
  });

  /* ---------- 1.22 (--npcs): Si Belang, Tole's goat (GDD chapter 1, section 6: "baru (kecil)") ----------
     24x24, white with dark patches ("belang"), short back-curved horns, a beard. Four directions like a villager; frames 0-1 idle
     (the jaw chews: the beard dips), 2-5 walk (a stride, then a passing step with one pair of feet lifted). */
  function goat(cv, dir, f) {
    cv.def('goat', '#ece6d6').def('patch', '#4a3a40').def('horn', '#b9a27a').def('hoofG', '#3a2c30');
    var walk = f >= 2, k = f - 2, bob = walk && k % 2 ? -1 : 0, chew = f === 1 ? 1 : 0;
    var la = walk ? [1, 0, -1, 0][k] : 0, lift = walk ? [0, 1, 0, 2][k] : 0, ear = walk && k === 2 ? -1 : 0;  // front and back: an ear flick tells walk frame 2 from 0
    shadow(cv, 12, 22, 7, 1.4);
    if (dir === 'left' || dir === 'right') {
      var s = dir === 'left' ? -1 : 1, X = function (x) { return 12 + s * (x - 12); };
      var legs = cv.mask();
      [[7, -la, 1], [9, la, 2], [15, la, 2], [17, -la, 1]].forEach(function (l) { legs.rect(X(l[0]) + l[1] - (s < 0 ? 1 : 0), 17 + bob, 1, (lift === l[2] ? 4 : 5) - bob); });
      cv.commit(legs, 'goat', { lv: 2 });
      [[7, -la, 1], [9, la, 2], [15, la, 2], [17, -la, 1]].forEach(function (l) { if (lift !== l[2]) cv.dot(X(l[0]) + l[1] - (s < 0 ? 1 : 0), 21, 'hoofG', 2); });
      var tail = cv.mask().seg(X(5), 12 + bob, X(4), 9 + bob, 1); cv.commit(tail, 'goat', { hi: 'tl', sh: 'br' });
      var b = cv.mask().ell(X(11.5), 14 + bob, 6.5, 3.8); cv.commit(b, 'goat', { hi: 'tl', sh: 'br' });
      [[X(9), 13 + bob, 2.2, 1.6], [X(14), 15 + bob, 1.8, 1.4]].forEach(function (p) { var m = cv.mask().ell(p[0], p[1], p[2], p[3]); cv.commit(m, 'patch', { lv: 2, over: true, cast: false }); });
      var nk = cv.mask().poly([[X(15), 11 + bob], [X(17), 7 + bob], [X(19), 8 + bob], [X(18), 13 + bob]]); cv.commit(nk, 'goat', { hi: 'tl', sh: 'br' });
      var hd = cv.mask().ell(X(18.5), 7 + bob, 2.6, 2.2).ell(X(20.5), 8.5 + bob, 1.6, 1.3); cv.commit(hd, 'goat', { hi: 'tl', sh: 'br' });
      var hn = cv.mask().seg(X(17.5), 5 + bob, X(16), 3 + bob, 1).seg(X(16), 3 + bob, X(15), 4 + bob, 1); cv.commit(hn, 'horn', { hi: 'tl', sh: 'br' });
      cv.dot(X(16.5), 7 + bob, 'patch', 2); cv.dot(X(15.5), 7 + bob, 'patch', 2);  // ear
      cv.dot(X(19), 7 + bob, 'dark', 1); cv.dot(X(21.5), 8 + bob, 'patch', 2);
      cv.dot(X(20), 10 + bob + chew, 'goat', 3); cv.dot(X(20), 11 + bob + chew, 'goat', 2);  // beard
      return;
    }
    var up = dir === 'up', legs2 = cv.mask();
    [[9, 1, 0], [15, 2, 0], [10, 2, 1], [14, 1, 1]].forEach(function (l) { legs2.rect(l[0] - (l[2] ? 0 : 0.5), 17 + bob - l[2], 2, (lift === l[1] ? 4 : 5) - bob); });
    cv.commit(legs2, 'goat', { lv: 2 });
    [[9, 1], [15, 2]].forEach(function (l) { if (lift !== l[1]) cv.dot(l[0] - 0.5, 21, 'hoofG', 2), cv.dot(l[0] + 0.5, 21, 'hoofG', 2); });
    var bd = cv.mask().ell(12, (up ? 14 : 15.5) + bob, 5.5, up ? 4.4 : 3.6); cv.commit(bd, 'goat', { hi: 'tl', sh: 'br' });
    var pt = cv.mask().ell(up ? 10 : 14, (up ? 13 : 15) + bob, 2, 1.6); cv.commit(pt, 'patch', { lv: 2, over: true, cast: false });
    if (up) {
      var hb = cv.mask().ell(12, 8 + bob, 2.6, 2.2); cv.commit(hb, 'goat', { hi: 'tl', sh: 'br' });
      var tl = cv.mask().seg(12, 11 + bob, 12, (f === 1 ? 8 : 9) + bob, 1); cv.commit(tl, 'goat', { hi: 'tl', sh: 'br', over: true });
      [[9, 7], [15, 7]].forEach(function (e) { cv.dot(e[0], e[1] + bob + ear, 'patch', 2); });
      var hn2 = cv.mask().seg(10.5, 6 + bob, 10, 4 + bob, 1).seg(13.5, 6 + bob, 14, 4 + bob, 1); cv.commit(hn2, 'horn', { hi: 'tl', sh: 'br' });
      return;
    }
    var hf = cv.mask().ell(12, 10 + bob, 3.4, 3.2).rrect(10.5, 11 + bob, 3, 3, 1); cv.commit(hf, 'goat', { hi: 'tl', sh: 'br' });
    var hn3 = cv.mask().seg(10.5, 7.5 + bob, 9.5, 5 + bob, 1).seg(13.5, 7.5 + bob, 14.5, 5 + bob, 1); cv.commit(hn3, 'horn', { hi: 'tl', sh: 'br' });
    [[8, 10], [16, 10]].forEach(function (e) { cv.dot(e[0], e[1] + bob + ear, 'patch', 2); });  // ears out to the sides
    cv.dot(10.5, 10 + bob, 'dark', 1); cv.dot(13.5, 10 + bob, 'dark', 1); cv.dot(12, 13 + bob, 'patch', 2);
    cv.dot(12, 14 + bob + chew, 'goat', 3); cv.dot(12, 15 + bob + chew, 'goat', 2);
  }
  // the chapter 1 villagers (GDD chapter 1, section 6), from the existing character parts; role = their job in the story. A child
  // (Tole) is drawn with the small body in the large frame, so he stands two thirds as tall as the grown-ups
  var VILLAGERS = [
    { role: 'kepala desa', preset: { id: 'mbah-darmo', name: 'Mbah Darmo', accent: '#d9b552', skin: 'sawo', eye: 'cokelat', hair: { style: 'buzz', color: '#d9d4c8' },
      top: { style: 'batik', color: '#5a3a2a', color2: '#b08a4a' }, bottom: { style: 'longskirt', color: '#3e4a5e' }, shoes: { style: 'flats', color: '#3a2620' },
      acc: ['udeng', 'roundGlasses'], colors: { hat: '#3a2a30', frame: '#8a7a60' }, smile: true } },
    { role: 'tukang kayu', preset: { id: 'pak-wiryo', name: 'Pak Wiryo', accent: '#b0713f', skin: 'cokelat', eye: 'hitam', hair: { style: 'crop', color: 'hitam' },
      top: { style: 'kemeja', color: '#6f7f52' }, bottom: { style: 'cargo', color: '#5a4a3a' }, shoes: { style: 'boots', color: '#4a3426' }, acc: ['sling'], colors: { bag: '#8a5a36' } } },
    { role: 'pemburu', cls: 'hunter', preset: { id: 'nyi-laras', name: 'Nyi Laras', accent: '#5f8f3a', skin: 'sawo', eye: 'hitam', hair: { style: 'ponytail', color: 'hitam' },
      top: { style: 'vest', color: '#5f6e3a', shirt: '#d9c9a0' }, bottom: { style: 'slacks', color: '#4a3a2a' }, shoes: { style: 'boots', color: '#3a2a20' },
      acc: ['scarf'], colors: { scarf: '#a0453a' }, lashes: true } },
    { role: 'anak desa', child: true, preset: { id: 'tole', name: 'Tole', accent: '#d8483c', skin: 'cokelat', eye: 'hitam', hair: { style: 'textured', color: 'hitam' },
      top: { style: 'tee', color: '#d8483c' }, bottom: { style: 'shorts', color: '#37507e' }, shoes: { style: 'flats', color: '#6a4a34' }, smile: true, blush: true } }
  ];
  var V22 = {};
  ['down', 'up', 'left', 'right'].forEach(function (d) {
    ITEMS['hutan_npc_belang_' + d] = { since: 22, kind: 'prop', pad: 0, w: 24, h: 24, anchor: { x: 12, y: 22 }, name: 'Si Belang (' + d + ')', frames: 6, ms: [420, 420, 140, 140, 140, 140], loop: true, draw: function (cv, f) { goat(cv, d, f); } };
    V22['hutan_npc_belang_' + d] = 1;
  });

  /* Satu layar contoh 30x17 tile (480x270) untuk galeri dan bukti: desa di barat, jalan, sungai dengan jembatan rusak, tebing dengan
     tangga di utara, hutan di timur -> { cols, rows, ground: [{ id, col, row }], props: [{ id, col, row }] } (row = baris anchor) */
  function sampleMap() {
    var C = 30, R = 17, kind = [], r, c;
    for (r = 0; r < R; r++) { kind.push([]); for (c = 0; c < C; c++) kind[r].push('grass'); }
    function set(c0, r0, c1, r1, k) { for (var y = r0; y <= r1; y++) for (var x = c0; x <= c1; x++) kind[y][x] = k; }
    set(0, 0, 13, 2, 'cliff'); set(14, 0, 16, 1, 'cliff');            // dataran tinggi di utara
    set(0, 10, 18, 11, 'path'); set(9, 3, 10, 9, 'path'); set(7, 12, 8, 16, 'path');   // jalan desa, naik ke tangga tebing
    set(19, 0, 21, 16, 'water');                                        // sungai utara-selatan
    set(22, 4, 24, 6, 'water'); set(22, 3, 23, 3, 'water');           // teluk kecil: tepi, sudut luar dan dalam
    set(22, 10, 29, 11, 'path');
    var ground = [], props = [];
    function same(x, y, k) { return x < 0 || y < 0 || x >= C || y >= R ? k !== 'path' : kind[y][x] === k; }
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
      var k = kind[r][c];
      if (k === 'grass') { ground.push({ id: 'hutan_grass_' + ((c * 7 + r * 3) % 11 === 0 ? 'flower' : (c + r * 2) % 5 === 0 ? 'a' : 'b'), col: c, row: r }); continue; }
      var nb = { n: same(c, r - 1, k), s: same(c, r + 1, k), w: same(c - 1, r, k), e: same(c + 1, r, k), nw: same(c - 1, r - 1, k), ne: same(c + 1, r - 1, k), sw: same(c - 1, r + 1, k), se: same(c + 1, r + 1, k) };
      var name = 'center';
      if (!nb.n && !nb.w) name = 'corner_outer_nw'; else if (!nb.n && !nb.e) name = 'corner_outer_ne'; else if (!nb.s && !nb.w) name = 'corner_outer_sw'; else if (!nb.s && !nb.e) name = 'corner_outer_se';
      else if (!nb.n) name = 'n'; else if (!nb.s) name = 's'; else if (!nb.w) name = 'w'; else if (!nb.e) name = 'e';
      else if (!nb.nw) name = 'corner_inner_nw'; else if (!nb.ne) name = 'corner_inner_ne'; else if (!nb.sw) name = 'corner_inner_sw'; else if (!nb.se) name = 'corner_inner_se';
      if (k === 'cliff' && name === 'center') { ground.push({ id: 'hutan_grass_b', col: c, row: r }); continue; }
      if (k === 'cliff' && name === 's' && c === 10) name = 'stairs';
      ground.push({ id: 'hutan_' + k + '_' + name, col: c, row: r });
    }
    props.push({ id: 'hutan_bridge_end_w', col: 19, row: 10 }, { id: 'hutan_bridge_mid_broken', col: 20, row: 10 }, { id: 'hutan_bridge_end_e', col: 21, row: 10 });
    props.push({ id: 'hutan_house_darmo', col: 0, row: 8 }, { id: 'hutan_well', col: 7, row: 8 }, { id: 'hutan_house_inn', col: 11, row: 8 });
    props.push({ id: 'hutan_house_shop', col: 0, row: 16 }, { id: 'hutan_hut_laras', col: 11, row: 16 }, { id: 'hutan_tree_kelapa', col: 17, row: 16 });
    props.push({ id: 'hutan_fence_h', col: 9, row: 13 }, { id: 'hutan_fence_h_broken', col: 10, row: 13 }, { id: 'hutan_fence_v', col: 9, row: 14 }, { id: 'hutan_fence_v', col: 9, row: 15 });
    props.push({ id: 'hutan_tree_cemara', col: 1, row: 1 }, { id: 'hutan_tree_rindang', col: 11, row: 1 }, { id: 'hutan_bush', col: 15, row: 2 }, { id: 'hutan_bush', col: 18, row: 12 });
    props.push({ id: 'hutan_tree_rindang', col: 25, row: 9 }, { id: 'hutan_tree_cemara', col: 27, row: 5 }, { id: 'hutan_bush', col: 25, row: 2 });
    props.push({ id: 'hutan_tree_rindang', col: 25, row: 16 }, { id: 'hutan_tree_cemara', col: 22, row: 16 });
    props.push({ id: 'hutan_thorn_bush_closed', col: 23, row: 10 }, { id: 'hutan_thorn_bush_closed', col: 23, row: 11 }, { id: 'hutan_thorn_bush_cut', col: 25, row: 11 });
    props.sort(function (a, b) { return a.row - b.row || a.col - b.col; });
    return { cols: C, rows: R, ground: ground, props: props };
  }
  // pojok kiri-atas gambar sebuah item yang anchor-nya di tile (col, row), col = tile paling kiri (seperti gua)
  function place(id, col, row) { var it = ITEMS[id]; return { x: col * 16, y: (row + 1) * 16 - it.h }; }

  // list (the 1.18 atlas, --env hutan) leaves out the 1.20 and 1.21 items; --lights and --ambient pack them too
  SE.Env.addKit('hutan', { name: 'Hutan Tepi', mats: mats, items: ITEMS, list: Object.keys(ITEMS).filter(function (id) { return !V20[id] && !V21[id] && !ITEMS[id].since; }) });
  SE.EnvHutan = { TILES: TILES, OBJECTS: OBJECTS, NAMES: NAMES, nbOf: nbOf, sampleMap: sampleMap, place: place, V20: Object.keys(V20), V21: Object.keys(V21), AMBIENT: AMB, BELANG: Object.keys(V22), VILLAGERS: VILLAGERS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
