/* Sprite Lab — vfx.js
 * Efek prosedural dengan kanvas + ramp yang sama dengan karakter:
 *  fireball (proyektil, loop, 4 arah), explosion (ledakan, sekali jalan), slash (tebasan, sekali jalan, 4 arah),
 *  arrow (anak panah, proyektil, loop, 4 arah), dan skill khas tiap elemen (tahap 3, sekali jalan, di tanah):
 *  icespike (duri es dari tanah di bawah target), thunder (petir menyambar dari atas), poisonrain (hujan racun di area),
 *  heal (cincin dan tanda plus naik di sekitar pemakai).
 * Efek baru cukup ditambah ke EFFECTS (frames, loop, dirs, size, h?, ground?, draw): render, buildSheet, ekspor, uji dan
 * halaman RPG Kit ikut otomatis. draw(cv, k, frame, arah) -> {anchor?, hitbox?, events?}.
 * Baris sheet mengikuti urutan EFFECTS; efek baru ditambah di akhir supaya rect efek lama tidak bergeser.
 * Warna elemen: 'fire' | 'ice' | 'electric' | 'poison' | 'light', atau hex sembarang ('#9a6ae0').
 * Vfx.render(effect, {element, size:'L'|'S', dir, frame}) -> {w,h,data,anchor,hitbox,events,oob}
 * Vfx.buildSheet(element, size, {hitbox, extra}) -> {image, animations} (format sama dengan sheet karakter; hitbox per frame hanya bila diminta).
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  // base = warna api/badan efek (tingkat 3 ramp), core = inti terang
  var ELEMENTS = {
    fire: { base: '#e0704a', core: '#ffd86b' },
    ice: { base: '#4f9ad6', core: '#e4f7ff' },
    electric: { base: '#d9b43a', core: '#fffbe0' },
    poison: { base: '#5f9a3e', core: '#d8f08a' },
    light: { base: '#7fcf86', core: '#f4ffe6' }  // cahaya penyembuh: hijau muda + putih
  };
  var DV = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

  function element(spec) {
    if (Object.prototype.hasOwnProperty.call(ELEMENTS, spec)) return ELEMENTS[spec];  // own keys only: not "constructor"
    if (spec && typeof spec === 'object' && spec.base && spec.core) return spec;  // a sheet ramp (VfxSheet.RAMPS), for fx-forge.mjs
    if (/^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(spec))) { var b = spec.charAt(0) === '#' ? spec : '#' + spec; return { base: b, core: SE.mixHex(b, '#fff3c4', 0.7) }; }
    throw new Error('unknown element: ' + spec + ' (one of: ' + Object.keys(ELEMENTS).join(', ') + ', or a hex colour)');
  }
  // angka acak deterministik per (frame, i)
  function rnd(f, i) { var x = Math.sin(f * 127.1 + i * 311.7) * 43758.5453; return x - Math.floor(x); }

  function canvasFor(el, w, h) {
    var E = element(el), cv = new SE.Canvas(w, h);
    cv.def('fx', E.base); cv.def('core', E.core); cv.def('smoke', SE.mixHex(E.base, '#8e8c94', 0.7));
    cv.def('shaft', '#8a5a36'); cv.def('tip', '#c9ced6');
    return cv;
  }
  function circleBox(cx, cy, r) { var x = Math.floor(cx - r), y = Math.floor(cy - r), x1 = Math.ceil(cx + r), y1 = Math.ceil(cy + r); return { x: x, y: y, w: x1 - x, h: y1 - y }; }

  function fireball(cv, k, f, d) {
    var W = cv.w, c = [W / 2 + 1.5 * k * d[0], W / 2 + 1.5 * k * d[1]], pp = [-d[1], d[0]], r = 3.2 * k;
    // ekor: 3 gumpal mengecil ke belakang, bergoyang tegak lurus arah terbang
    [[2.6, 2.5], [4.6, 1.8], [6.2, 1.1]].forEach(function (t, i) {
      var wob = (rnd(f, i) - 0.5) * 1.6 * k, x = c[0] - d[0] * t[0] * k + pp[0] * wob, y = c[1] - d[1] * t[0] * k + pp[1] * wob;
      cv.commit(cv.mask().ell(x, y, t[1] * k, t[1] * k), 'fx', { lv: i ? 2 : 3 });
    });
    var flick = f % 2 ? 0.3 : 0;
    cv.commit(cv.mask().ell(c[0], c[1], r + flick, r + flick), 'fx', { lv: 2 });
    cv.commit(cv.mask().ell(c[0] - 0.4, c[1] - 0.4, r - 0.9 * k, r - 0.9 * k), 'fx', { lv: 3 });
    cv.commit(cv.mask().ell(c[0] - 0.6, c[1] - 0.6, r - 1.6 * k + flick, r - 1.6 * k + flick), 'core', { lv: 4 });
    // percikan di sekitar ekor
    for (var i = 0; i < 2; i++) {
      var s = (2 + rnd(f, i + 5) * 4) * k, o = (rnd(f, i + 9) - 0.5) * 5 * k;
      cv.dot(c[0] - d[0] * s + pp[0] * o, c[1] - d[1] * s + pp[1] * o, 'core', 4);
    }
    return { anchor: { x: Math.round(c[0]), y: Math.round(c[1]) }, hitbox: circleBox(c[0], c[1], r) };
  }

  function explosion(cv, k, f) {
    var C = cv.w / 2, R = [4, 8, 11, 12, 11, 9][f] * k;
    function puffs(n, rad, pr, mat, lv, seed) {
      for (var i = 0; i < n; i++) {
        var a = (i + rnd(seed, i) * 0.6) * Math.PI * 2 / n, rr = rad + (rnd(seed, i + 20) - 0.5) * 1.6 * k;
        var x = C + Math.cos(a) * rr, y = C + Math.sin(a) * rr - (f > 3 ? (f - 3) * 1.5 * k : 0);
        cv.commit(cv.mask().ell(x, y, pr, pr), mat, { lv: lv });
      }
    }
    if (f <= 2) {
      // bola api membesar: lapisan gelap ke terang, gumpal di tepi
      if (f) puffs(7, R - 2.4 * k, 2.6 * k, 'fx', 2, f);
      cv.commit(cv.mask().ell(C, C, R - k, R - k), 'fx', { lv: 2 });
      cv.commit(cv.mask().ell(C - 0.5, C - 0.5, R * 0.72, R * 0.72), 'fx', { lv: 3 });
      cv.commit(cv.mask().ell(C - 0.8, C - 0.8, R * 0.45, R * 0.45), 'core', { lv: 4 });
      return { hitbox: circleBox(C, C, R) };
    }
    // cincin pecah jadi asap yang naik dan menipis, bara kecil
    puffs(f === 3 ? 8 : 6, R - 3 * k, (f === 3 ? 2.8 : f === 4 ? 2.2 : 1.5) * k, 'smoke', f === 5 ? 4 : 3, f);
    if (f === 3) { puffs(5, R - 6 * k, 2 * k, 'fx', 3, 40); cv.commit(cv.mask().ell(C, C, 2 * k, 2 * k), 'core', { lv: 4 }); }
    for (var i = 0; i < 5 - f; i++) cv.dot(C + (rnd(f, i + 30) - 0.5) * 2 * R, C + (rnd(f, i + 35) - 0.5) * 2 * R, i % 2 ? 'core' : 'fx', i % 2 ? 4 : 3);
    return {};
  }

  // tebasan: busur sabit cembung ke arah d, tebal di tengah dan meruncing di ujung. Anchor = puncak busur (titik kontak).
  function slash(cv, k, f, d) {
    var W = cv.w, R = 10 * k, c = [W / 2 - d[0] * (R - 3 * k), W / 2 - d[1] * (R - 3 * k)], a0 = Math.atan2(d[1], d[0]);
    var span = [0.55, 1.05, 1.15, 1.2][f], from = [-1.05, -1.05, -1.1, -1.15][f], thick = [3.4, 5, 3.6, 1.8][f] * k;
    var outer = cv.mask(), inner = cv.mask(), x0 = W, y0 = W, x1 = -1, y1 = -1;
    for (var y = 0; y < W; y++) for (var x = 0; x < W; x++) {
      var dx = x + 0.5 - c[0], dy = y + 0.5 - c[1], r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - a0;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      var t = (a - from) / (span * 2); if (t < 0 || t > 1) continue;
      if (f === 3 && Math.floor(t * 7) % 2) continue;  // busur pecah saat memudar
      var w = thick * Math.sin(Math.PI * Math.min(1, t * 1.15));
      if (r > R + w / 2 || r < R - w / 2) continue;
      (r > R + w / 2 - k * (f === 1 ? 2 : 1.4) && f < 3 ? inner : outer).px(x, y);
      if (f < 3) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
    cv.commit(outer, 'fx', { lv: f === 3 ? 2 : 3 });
    cv.commit(inner, 'core', { lv: 4 });
    var apex = [c[0] + d[0] * R, c[1] + d[1] * R];
    return { anchor: { x: Math.round(apex[0]), y: Math.round(apex[1]) }, hitbox: x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
  }

  // anak panah: batang kayu, mata logam di depan, bulu warna elemen di belakang, jejak kecil berkedip
  function arrow(cv, k, f, d) {
    var W = cv.w, c = [W / 2, W / 2], p = [-d[1], d[0]], L = 4 * k;
    var tail = [c[0] - d[0] * L, c[1] - d[1] * L], head = [c[0] + d[0] * L, c[1] + d[1] * L];
    cv.commit(cv.mask().seg(tail[0], tail[1], head[0], head[1], 1), 'shaft', { lv: 3 });
    var h0 = [head[0] - d[0] * 1.6 * k, head[1] - d[1] * 1.6 * k];
    cv.commit(cv.mask().poly([[head[0] + d[0] * k, head[1] + d[1] * k], [h0[0] + p[0] * 1.5 * k, h0[1] + p[1] * 1.5 * k], [h0[0] - p[0] * 1.5 * k, h0[1] - p[1] * 1.5 * k]]), 'tip', { hi: 'tl', sh: 'br' });
    [1, -1].forEach(function (s) {
      var a = [tail[0] + d[0] * 1.8 * k, tail[1] + d[1] * 1.8 * k], b = [tail[0] - d[0] * 0.4 * k + p[0] * s * 1.6 * k, tail[1] - d[1] * 0.4 * k + p[1] * s * 1.6 * k];
      cv.commit(cv.mask().seg(a[0], a[1], b[0], b[1], 1), 'fx', { lv: 3 });
    });
    for (var i = 0; i < 2; i++) cv.dot(tail[0] - d[0] * (0.6 + i * 0.9 + f * 0.3) * k + p[0] * (rnd(f, i) - 0.5) * 2 * k, tail[1] - d[1] * (0.6 + i * 0.9 + f * 0.3) * k + p[1] * (rnd(f, i) - 0.5) * 2 * k, 'core', 4 - i);
    return { anchor: { x: Math.round(c[0]), y: Math.round(c[1]) }, hitbox: circleBox(head[0] - d[0] * 0.6 * k, head[1] - d[1] * 0.6 * k, 1.8 * k) };
  }

  /* ---------- skill per elemen (tahap 3): efek di tanah, anchor = titik tanah di kaki target (heal: kaki pemakai) ---------- */
  function boxOf(mk) {
    var x0 = mk.w, y0 = mk.h, x1 = -1, y1 = -1;
    for (var y = 0; y < mk.h; y++) for (var x = 0; x < mk.w; x++) if (mk.d[y * mk.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function ev(type, x, y) { return { type: type, x: Math.round(x), y: Math.round(y) }; }
  // awan dari gumpal-gumpal; s = skala (awan terbentuk / menipis)
  function cloud(cv, cx, cy, k, s, wide, lv) {
    [[-6, 0, 4], [0, -1, 5], [6, 0, 4], [-2.5, 2, 3.5], [3, 2, 3.5], [-10, 1.5, 3], [10, 1.5, 3]].slice(0, wide ? 7 : 5).forEach(function (p) {
      cv.commit(cv.mask().ell(cx + p[0] * k * s, cy + p[1] * k, p[2] * k * s, p[2] * k * s * 0.8), 'smoke', { lv: lv });
    });
    cv.commit(cv.mask().ell(cx, cy + 2.6 * k, (wide ? 11 : 7) * k * s, 1.2 * k), 'fx', { lv: 1 });  // sisi bawah gelap
  }
  function shard(cv, x, y, r) { cv.commit(cv.mask().poly([[x, y - r], [x + r * 0.7, y], [x, y + r], [x - r * 0.7, y]]), 'fx', { lv: 3 }); cv.dot(x, y - r * 0.3, 'core', 4); }
  function plus(cv, x, y, a) { cv.commit(cv.mask().rect(x - a, y, 2 * a + 1, 1).rect(x, y - a, 1, 2 * a + 1), 'core', { lv: 4 }); }

  // duri es: tumbuh dari tanah di bawah target, tahan (berkilau), lalu pecah jadi serpihan
  var SPIKES = [[0, 22, 3.4, 0], [-7, 14, 2.6, -0.22], [7, 16, 2.6, 0.2], [-11, 7, 1.8, -0.3], [11, 8, 1.8, 0.3]];
  function icespike(cv, k, f) {
    var W = cv.w, cx = W / 2, gy = cv.h - 4, grow = [0.3, 0.7, 1, 1, 0.4, 0][f], area = cv.mask();
    cv.commit(cv.mask().ell(cx, gy + 0.5, (f < 5 ? 13 : 10) * k, 1.4 * k), 'fx', { lv: f < 5 ? 2 : 1 });  // tanah membeku
    SPIKES.forEach(function (s) {
      var h = s[1] * k * grow, hw = s[2] * k, x = cx + s[0] * k;
      if (h >= 1.5) {
        var tip = [x + s[3] * h, gy - h], body = cv.mask().poly([[x - hw, gy + 0.5], tip, [x + hw, gy + 0.5]]);
        cv.commit(body, 'fx', { lv: 2 });
        cv.commit(cv.mask().poly([[x - hw, gy + 0.5], tip, [x + 0.3, gy + 0.5]]), 'fx', { lv: 3 });
        if (h > 4) cv.commit(cv.mask().seg(x - hw * 0.35, gy - 1, tip[0] - s[3], tip[1] + 2 * k, 1).and(body), 'core', { lv: 4 });
        area.or(body);
      }
      if (f >= 4) {  // pecahan ujung terlempar keluar lalu jatuh
        var out = s[0] < 0 ? -1 : s[0] > 0 ? 1 : (f === 4 ? -1 : 1), sx = Math.max(3, Math.min(W - 4, x + out * (f === 4 ? 3 : 5) * k));
        shard(cv, sx, f === 4 ? gy - s[1] * k * 0.75 : gy - 1.5 * k, (f === 4 ? 1.6 : 1.1) * k);
      }
    });
    if (f === 3) plus(cv, cx - 1, gy - 22 * k + 3, 1);  // kilau di ujung duri tengah
    var m = { anchor: { x: cx, y: gy } };
    if (f >= 1 && f <= 3) m.hitbox = boxOf(area);
    if (f === 2) m.events = [ev('impact', cx, gy - 10 * k)];
    return m;
  }

  // petir: awan di atas, kilat zig-zag menyambar ke tanah di titik target, kilau, lalu percikan
  function boltPts(cx, top, gy, seed, k) {
    var n = 6, pts = [[cx + (rnd(seed, 9) - 0.5) * 3 * k, top]];
    for (var i = 1; i < n; i++) pts.push([cx + (i % 2 ? 1 : -1) * (seed % 2 ? 1 : -1) * (1.5 + rnd(seed, i) * 2.5) * k, top + (gy - top) * i / n]);
    pts.push([cx, gy]);
    return pts;
  }
  function thunder(cv, k, f) {
    var cx = cv.w / 2, gy = cv.h - 4, cy = 8 * k, top = cy + 3 * k, area = cv.mask(), m = { anchor: { x: cx, y: gy } };
    cloud(cv, cx, cy, k, [0.75, 1, 1, 0.95, 0.8][f], false, f === 4 ? 3 : 2);
    if (f === 0) cv.commit(cv.mask().path(boltPts(cx, top, gy, 1, k).slice(0, 3), 1), 'fx', { lv: 3 });  // kilat pemandu
    if (f === 1 || f === 2) {
      var pts = boltPts(cx, top, gy, f, k), glow = cv.mask().path(pts, 3 * k);
      cv.commit(glow, 'fx', { lv: 3 });
      cv.commit(cv.mask().path(pts, 1.3), 'core', { lv: 4 });
      if (f === 2) { var b = pts[2]; cv.commit(cv.mask().path([b, [b[0] + 4 * k, b[1] + 4 * k], [b[0] + 3 * k, b[1] + 8 * k]], 1), 'fx', { lv: 4 }); }
      var burst = cv.mask().ell(cx, gy - 1, (f === 1 ? 3 : 2.4) * k, (f === 1 ? 2.4 : 2) * k);
      [-160, -120, -60, -20].forEach(function (a) { var r = (f === 1 ? 5.5 : 4) * k, t = a * Math.PI / 180; burst.seg(cx, gy - 1, cx + Math.cos(t) * r, gy - 1 + Math.sin(t) * r, 1); });
      cv.commit(burst, 'core', { lv: 4 });
      area.or(glow).or(burst);
      m.hitbox = boxOf(area);
      if (f === 1) m.events = [ev('impact', cx, gy - 2)];
    }
    if (f === 3) {  // kilat memudar terputus-putus
      var p3 = boltPts(cx, top, gy, 2, k);
      for (var i = 0; i < p3.length - 1; i += 2) cv.commit(cv.mask().seg(p3[i][0], p3[i][1], p3[i + 1][0], p3[i + 1][1], 1), 'fx', { lv: 3 });
    }
    if (f >= 2) {  // percikan di titik kena + bekas gosong
      cv.commit(cv.mask().ell(cx, gy + 0.5, 4 * k, 1.1 * k), 'smoke', { lv: 1 });
      for (var j = 0; j < 6 - f; j++) {
        var a2 = Math.PI * (1.05 + j * 0.9 / (5 - f) + rnd(f, j) * 0.2), r2 = (3 + f * 1.6 + rnd(f, j + 4) * 2) * k;
        cv.dot(cx + Math.cos(a2) * r2, gy - 1 + Math.sin(a2) * r2 * 0.8, j % 2 ? 'fx' : 'core', 4);
      }
    }
    return m;
  }

  // hujan racun: awan hijau, tetes jatuh di area lebar, genangan bergelembung dan asap naik
  function poisonrain(cv, k, f) {
    var cx = cv.w / 2, gy = cv.h - 4, cy = 8 * k, top = cy + 4 * k, m = { anchor: { x: cx, y: gy } };
    if (f < 5) cloud(cv, cx, cy, k, [0.7, 1, 1, 1, 0.8][f], true, f === 4 ? 3 : 2);
    var pud = [0, 0, 9, 12, 14, 11][f];
    if (pud) {
      cv.commit(cv.mask().ell(cx, gy, pud * k, 1.6 * k), 'fx', { lv: f === 5 ? 1 : 2 });
      for (var b = 0; b < (f === 5 ? 1 : 3); b++) cv.dot(cx + (rnd(f, b + 20) - 0.5) * pud * 1.4 * k, gy - 0.5, 'core', 4);
    }
    if (f >= 1 && f <= 4) {
      var span = gy - 2 - top;
      for (var i = 0; i < 7; i++) {
        if (f === 4 && i % 2) continue;
        var x = cx + (i - 3) * 4 * k, y = top + ((f * 0.37 + i * 0.29) % 1) * (span - 3 * k);
        cv.commit(cv.mask().seg(x, y, x, y + 2 * k, 1), 'fx', { lv: 3 });
        cv.dot(x, y + 2 * k + 1, 'core', 4);
      }
      m.hitbox = { x: Math.floor(cx - 14 * k), y: Math.floor(top), w: Math.ceil(28 * k) + 1, h: Math.ceil(gy + 2 - top) };
      if (f >= 2) m.events = [ev('tick', cx, (top + gy) / 2)];
    }
    if (f === 0) for (var d = 0; d < 3; d++) cv.dot(cx + (d - 1) * 6 * k, top + 1, 'fx', 3);
    if (f >= 3) for (var s = 0; s < 3; s++) {  // asap racun naik dari genangan
      var r = (f === 5 ? 1 : 1.6) * k, sx = cx + (s - 1) * 7 * k + (rnd(f, s) - 0.5) * 2 * k;
      cv.commit(cv.mask().ell(sx, gy - (2 + (f - 3) * 4 + s % 2 * 2) * k, r, r), 'smoke', { lv: f === 5 ? 4 : 3 });
    }
    return m;
  }

  // penyembuhan: cincin cahaya naik dari kaki, tanda plus dan kilau naik di sekitar badan
  function ring(cv, cx, y, rx, ry, broken) {
    var cut = Math.ceil(y);
    function band() { var b = cv.mask().ell(cx, y, rx, ry).minus(cv.mask().ell(cx, y, rx - 1.3, ry - 1)); if (broken) for (var x = 0; x < cv.w; x += 3) b.cut().rect(x, 0, 1, cv.h); return b; }
    cv.commit(band().and(cv.mask().rect(0, 0, cv.w, cut)), 'fx', { lv: 3 });  // sisi belakang
    cv.commit(band().and(cv.mask().rect(0, cut, cv.w, cv.h - cut)), 'core', { lv: 4 });  // sisi depan
  }
  function heal(cv, k, f) {
    var cx = cv.w / 2, gy = cv.h - 6, m = { anchor: { x: cx, y: gy } };
    var R = [[[0, 7, 2]], [[0, 11, 3], [8, 9, 2.4]], [[12, 10, 2.8], [22, 9, 2.4]], [[22, 9, 2.4], [32, 7, 2]], [[36, 6, 1.6, 1]], []][f];
    R.forEach(function (r) { ring(cv, cx, gy - r[0] * k, r[1] * k, r[2] * k, r[3]); });
    var P = [[[-6, 2, 0]], [[-7, 6, 1], [6, 10, 0]], [[-8, 16, 1], [7, 20, 1], [-3, 28, 0]], [[-7, 26, 1], [7, 30, 0], [0, 36, 2]], [[-5, 34, 1], [5, 36, 0]], [[-4, 36, 0], [4, 33, 0]]][f];
    P.forEach(function (p) { plus(cv, Math.round(cx + p[0] * k), Math.round(gy - p[1] * k), Math.max(1, Math.round((p[2] + 1) * k))); });
    if (f >= 1 && f <= 4) m.hitbox = { x: Math.floor(cx - 11 * k), y: Math.floor(gy - 36 * k), w: Math.ceil(22 * k) + 1, h: Math.ceil(36 * k) + 3 };
    if (f === 2 || f === 3) m.events = [ev('tick', cx, gy - 18 * k)];
    return m;
  }

  // peluru sihir (serangan dasar Mage): kepala 9 px bertepi gelap dengan inti putih, ekor meruncing yang berkedip
  function gem(cv) { cv.def('gem', '#2f9bf0'); cv.def('white', '#ffffff'); }  // biru permata tongkat, inti putih
  function magicbolt(cv, k, f, d) {
    var m = cv.w / 2 + 0.5, c = [m + 7 * k * d[0] - (d[0] > 0 ? 1 : 0), m + 7 * k * d[1] - (d[1] > 0 ? 1 : 0)], n = [d[1], d[0]], len = [16, 18, 14][f], w = [1, -1, 0][f];
    function at(back, side) { return [c[0] - d[0] * back * k + n[0] * side * k, c[1] - d[1] * back * k + n[1] * side * k]; }
    var t = at(len - 5, w), e = at(len - 1, w);
    gem(cv);
    cv.commit(cv.mask().poly([at(0, -3.2), at(6, -2 + w / 2), at(len - 4, w), at(6, 2 + w / 2), at(0, 3.2)]).seg(t[0], t[1], e[0], e[1], 1), 'gem', { lv: 3 });
    cv.commit(cv.mask().ell(c[0], c[1], 3.5 * k, 3.5 * k), 'gem', { lv: 3 });
    cv.commit(cv.mask().poly([at(0, -2), at(len - 6, w / 2), at(0, 2)]).ell(c[0], c[1], 2.6 * k, 2.6 * k), 'fx', { lv: 3, line: false });
    cv.commit(cv.mask().ell(c[0], c[1], 1.6 * k, 1.6 * k), 'white', { lv: 4, line: false });
    return { anchor: { x: Math.floor(c[0]), y: Math.floor(c[1]) }, hitbox: circleBox(c[0], c[1], 3.5 * k) };
  }
  // bintang: badan bulat r, empat sudut tegak panjang R dan empat sudut miring q yang lebih pendek; inti putih di dalamnya
  function star(cv, C, r, R, q) {
    function mk(r, R, q) {
      var s = cv.mask().ell(C, C, r, r).poly([[C - R, C], [C, C - r * 0.6], [C + R, C], [C, C + r * 0.6]]).poly([[C, C - R], [C + r * 0.6, C], [C, C + R], [C - r * 0.6, C]]);
      return s.seg(C - R + 0.5, C, C + R - 0.5, C, 1).seg(C, C - R + 0.5, C, C + R - 0.5, 1).seg(C - q, C - q, C + q, C + q, 1.4).seg(C - q, C + q, C + q, C - q, 1.4);
    }
    cv.commit(mk(r, R, q), 'gem', { lv: 3 });
    cv.commit(mk(r * 0.75, R * 0.8, q * 0.7), 'fx', { lv: 3, line: false });
    cv.commit(cv.mask().ell(C, C, r * 0.6, r * 0.6), 'white', { lv: 4, line: false });
  }
  // kilatan di ujung tongkat saat peluru lepas
  function flash(cv, k, f) {
    var C = cv.w / 2 + 0.5;
    gem(cv); star(cv, C, (f ? 1.5 : 2.2) * k, (f ? 2 : 3) * k, (f ? 0.5 : 1.6) * k);
    return { anchor: { x: Math.floor(C), y: Math.floor(C) } };
  }
  // percikan saat peluru sihir kena: bintang 19 px bertepi gelap, lalu serpihan tak beraturan yang menyebar dan hilang
  function spark(cv, k, f) {
    var C = cv.w / 2 + 0.5;
    gem(cv);
    if (f < 2) star(cv, C, (f ? 2.4 : 4.4) * k, (f ? 4.5 : 8) * k, (f ? 1 : 4.4) * k);
    if (f) [[-0.5, 1, 3], [0.65, 0.85, 2], [1.9, 1.05, 2], [2.75, 0.9, 3], [3.9, 1.1, 2]].forEach(function (p) {
      var r = (f === 1 ? 8 : 10.5) * p[1] * k, l = f === 1 ? p[2] * k : k, x = Math.cos(p[0]), y = Math.sin(p[0]);
      cv.commit(cv.mask().seg(C + x * (r - l), C + y * (r - l), C + x * r, C + y * r, f === 1 ? 2 * k : 1.5 * k), 'fx', { lv: 3 });
    });
    return { anchor: { x: Math.floor(C), y: Math.floor(C) }, events: f ? [] : [ev('impact', C, C)] };
  }

  /* Daftar efek (registry). Ukuran frame mengikuti skala karakter: L (32x48) dan S (24x32).
     projectile: terbang dan butuh hitbox di setiap frame. h: tinggi frame bila tidak persegi (petir dan hujan datang dari atas kepala target, heal setinggi karakter).
     ground: anchor = titik tanah; taruh di kaki target (heal: di kaki pemakai). events per frame: 'impact' (kena sekarang),
     'tick' (satu denyut racun/penyembuhan). Efek baru ditambah di akhir supaya rect efek lama tidak bergeser.
     opt: tidak ada di Vfx.list dan tidak ikut sheet kecuali diminta (buildSheet opt.extra), jadi ekspor lama tetap sama. */
  var EFFECTS = {
    fireball: { frames: [90, 90, 90, 90], loop: true, dirs: true, projectile: true, size: { L: 16, S: 12 }, draw: fireball },
    explosion: { frames: [60, 80, 90, 110, 130, 150], loop: false, dirs: false, size: { L: 32, S: 24 }, draw: explosion },
    slash: { frames: [50, 60, 70, 90], loop: false, dirs: true, size: { L: 32, S: 24 }, draw: slash },
    arrow: { frames: [80, 80], loop: true, dirs: true, projectile: true, size: { L: 16, S: 12 }, draw: arrow },
    icespike: { frames: [70, 70, 110, 160, 90, 110], loop: false, dirs: false, ground: true, size: { L: 32, S: 24 }, draw: icespike },
    thunder: { frames: [70, 60, 70, 90, 120], loop: false, dirs: false, ground: true, size: { L: 32, S: 24 }, h: { L: 64, S: 48 }, draw: thunder },
    poisonrain: { frames: [90, 90, 100, 100, 120, 150], loop: false, dirs: false, ground: true, size: { L: 48, S: 36 }, h: { L: 60, S: 45 }, draw: poisonrain },
    heal: { frames: [80, 80, 90, 100, 110, 130], loop: false, dirs: false, ground: true, size: { L: 32, S: 24 }, h: { L: 48, S: 36 }, draw: heal },
    magicbolt: { frames: [60, 60, 60], loop: true, dirs: true, projectile: true, opt: true, size: { L: 32, S: 24 }, draw: magicbolt },
    spark: { frames: [50, 60, 70], loop: false, dirs: false, opt: true, size: { L: 32, S: 24 }, draw: spark },
    flash: { frames: [40, 50], loop: false, dirs: false, opt: true, size: { L: 16, S: 12 }, draw: flash }
  };

  var LIST = Object.keys(EFFECTS).filter(function (fx) { return !EFFECTS[fx].opt; });

  function render(effect, o) {
    o = o || {};
    var E = EFFECTS[effect]; if (!E) throw new Error('unknown effect: ' + effect);
    var size = o.size || 'L', W = E.size[size]; if (!W) throw new Error('unknown size: ' + size);
    var H = E.h ? E.h[size] : W, k = W / E.size.L, f = (o.frame || 0) % E.frames.length, cv = canvasFor(o.element || 'fire', W, H);
    var dir = o.dir || 'right'; if (E.dirs && !DV[dir]) throw new Error('unknown dir: ' + dir);
    var m = E.draw(cv, k, f, DV[dir]);
    var data = cv.render({ ao: false });
    return { w: W, h: H, data: data, anchor: m.anchor || { x: W / 2, y: H / 2 }, hitbox: m.hitbox || null, events: m.events || [], palette: cv.palette(), oob: cv.oob, edge: !!cv.edgeTouch };
  }

  /* Sheet per elemen per ukuran: satu baris per efek (efek berarah: satu baris per arah), urutan EFFECTS. Kolom = frame.
     Frame: {x,y,w,h,duration} + events bila ada + hitbox bila opt.hitbox. */
  function buildSheet(el, size, opt) {
    var rows = [];
    (opt && opt.extra ? Object.keys(EFFECTS) : LIST).forEach(function (fx) { (EFFECTS[fx].dirs ? SE.Poses.DIRS : [null]).forEach(function (d) { rows.push([fx, d]); }); });
    var W = 0, H = 0;
    rows.forEach(function (r) { var E = EFFECTS[r[0]], s = E.size[size]; W = Math.max(W, s * E.frames.length); H += E.h ? E.h[size] : s; });
    var img = new SE.Atlas.Image(W, H), anims = {}, y = 0;
    img.palette = [];
    rows.forEach(function (row) {
      var fx = row[0], E = EFFECTS[fx], s = E.size[size], h = E.h ? E.h[size] : s, frames = [], anchor;
      E.frames.forEach(function (dur, f) {
        var r = render(fx, { element: el, size: size, dir: row[1] || undefined, frame: f });
        img.blit(r.data, r.w, r.h, f * s, y, 1);
        img.palette = SE.Atlas.mergePalette(img.palette, r.palette);
        var fr = { x: f * s, y: y, w: s, h: h, duration: dur };
        if (r.events.length) fr.events = r.events;
        if (opt && opt.hitbox && r.hitbox) fr.hitbox = r.hitbox;
        frames.push(fr); anchor = r.anchor;
      });
      var a = { effect: fx, loop: E.loop, frameW: s, frameH: h, anchor: anchor, frames: frames };
      if (row[1]) a.dir = row[1];
      anims[row[1] ? fx + '_' + row[1] : fx] = a;
      y += h;
    });
    return { image: img, animations: anims };
  }

  SE.Vfx = { ELEMENTS: ELEMENTS, EFFECTS: EFFECTS, element: element, render: render, buildSheet: buildSheet, list: LIST };
})(typeof globalThis !== 'undefined' ? globalThis : this);
