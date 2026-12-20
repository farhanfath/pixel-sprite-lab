/* Sprite Lab — village.js (manifest 1.16, opt-in with --village)
 * Desa Watu, ELYVANE's hub (GDD v0.5 sections 3 and 9): one 480x270 backdrop and its two villagers, original.
 * Village.render() -> { w, h, data } (opaque, always the same pixels): the Penginapan (a joglo inn) on the left, the Toko (a thatched
 * stall) on the right, the split gate (candi bentar) to Gua Lumut in the middle. The middle is kept calm: the game's menu sits there.
 * Village.NPCS: character presets (existing parts only); spots[id] = where their feet stand on the backdrop.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine, W = 480, H = 270;
  var NPCS = [
    { id: 'npc-penginapan', name: 'Penjaga Penginapan', accent: '#e8b04a', skin: 'sawo', eye: 'cokelat', hair: { style: 'bun', color: 'hitam' },
      top: { style: 'cardigan', color: '#3f9a8c', shirt: '#f3e4c4' }, bottom: { style: 'longskirt', color: '#8a4b2a' }, shoes: { style: 'flats', color: '#4a2c20' },
      acc: ['scarf', 'earrings'], colors: { scarf: '#e8b04a' }, smile: true },
    { id: 'npc-toko', name: 'Penjaga Toko', accent: '#c0453c', skin: 'cokelat', eye: 'hitam', hair: { style: 'crop', color: 'hitam' },
      top: { style: 'batik', color: '#7a3b24', color2: '#e8c06a' }, bottom: { style: 'longskirt', color: '#37507e' }, shoes: { style: 'flats', color: '#3a2620' },
      acc: ['udeng'], colors: { hat: '#b5482f', bag: '#8a5a36' }, smile: true }
  ];
  var SPOTS = { 'npc-penginapan': { x: 122, y: 240 }, 'npc-toko': { x: 360, y: 240 } };

  function hex(c) { return typeof c === 'string' ? SE.color.hex2rgb(c) : c; }
  var R = SE.color.ramp;
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function dith(x, y) { return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }
  // a fixed hash in [0, 1): the same scatter every time
  function rnd(a, b) { var n = Math.imul(a * 374761 + b * 668265 + 1274, 1103515245); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }

  function Art() { this.d = new Uint8ClampedArray(W * H * 4); }
  var A = Art.prototype;
  A.px = function (x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H || !c) return this; c = hex(c); var i = (y * W + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255; return this; };
  // c: a colour or fn(x, y) -> colour (null = leave the pixel)
  A.rect = function (x, y, w, h, c) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.px(x + i, y + j, typeof c === 'function' ? c(x + i, y + j) : c); return this; };
  A.frame = function (x, y, w, h, c) { this.rect(x, y, w, 1, c).rect(x, y + h - 1, w, 1, c).rect(x, y, 1, h, c).rect(x + w - 1, y, 1, h, c); return this; };
  A.ell = function (cx, cy, rx, ry, c) { for (var y = Math.floor(cy - ry); y <= cy + ry; y++) for (var x = Math.floor(cx - rx); x <= cx + rx; x++) { var a = (x + 0.5 - cx) / rx, b = (y + 0.5 - cy) / ry; if (a * a + b * b <= 1) this.px(x, y, typeof c === 'function' ? c(x, y) : c); } return this; };
  A.poly = function (pts, c) {
    var ys = pts.map(function (p) { return p[1]; }), y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    for (var y = y0; y <= y1; y++) {
      var xs = [];
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) { var a = pts[i], b = pts[j], py = y + 0.5; if ((a[1] > py) !== (b[1] > py)) xs.push((b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]); }
      xs.sort(function (p, q) { return p - q; });
      for (var k = 0; k + 1 < xs.length; k += 2) for (var x = Math.ceil(xs[k] - 0.5); x + 0.5 < xs[k + 1]; x++) this.px(x, y, typeof c === 'function' ? c(x, y) : c);
    }
    return this;
  };
  A.line = function (x0, y0, x1, y1, c) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (var i = 0; i <= n; i++) this.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); return this; };
  A.rows = function (x, y, key, rows) { var s = this; rows.forEach(function (r, j) { for (var i = 0; i < r.length; i++) if (key[r[i]]) s.px(x + i, y + j, key[r[i]]); }); return this; };

  /* ---------- sky, mountains, hills ---------- */
  function sky(a) {
    var C = ['#4f86bd', '#6ea3cf', '#93c0dc', '#bcd8dc', '#e6e2c4', '#f8dba4', '#f9c98c'];
    a.rect(0, 0, W, 170, function (x, y) { var t = Math.min(y / 138, 0.999) * (C.length - 1), i = Math.floor(t); return C[t - i > dith(x, y) ? i + 1 : i]; });
    a.ell(318, 92, 15, 15, '#fbe6b0').ell(318, 92, 11, 11, '#fff6d8');
    [[36, 34, 1.1], [150, 20, 0.8], [392, 30, 1.2], [300, 46, 0.7], [462, 66, 0.8]].forEach(function (c) {
      var cloud = function (dy, col) { [[0, 0, 15, 5], [-12, 2, 10, 4], [13, 2, 12, 4], [4, -4, 9, 5]].forEach(function (e) { a.ell(c[0] + e[0] * c[2], c[1] + (e[1] + dy) * c[2], e[2] * c[2], e[3] * c[2], col); }); };
      cloud(1.6, '#cfe0e0'); cloud(0, '#f4f2e4');
    });
  }
  // a mountain side: peak (px, py), concave slopes down to y 170; lit from the left, in three tones
  function mountain(a, px, py, spread, tones, crater) {
    for (var x = 0; x < W; x++) {
      var d = Math.abs(x - px) - (crater || 0), t = Math.max(0, d) / spread, top = py + (170 - py) * Math.pow(Math.min(t, 1), 0.72) + (d > 0 ? Math.round(rnd(Math.floor(x / 3), px) * 3) : Math.round(rnd(x, 3) * 1.5));
      for (var y = Math.round(top); y < 172; y++) {
        var ridge = (x - px) + Math.sin(y * 0.22 + px) * 5 + (y - py) * 0.1, k = ridge < -spread * 0.16 ? 0 : ridge < 2 ? 1 : 2;
        if (y > 128 && (y - 128) / 60 > dith(x, y)) a.px(x, y, tones[3]); else a.px(x, y, tones[k]);
      }
    }
  }
  function hills(a) {
    // rice terraces (sawah): steps of light edge, green, and a strip of water
    var T = ['#a9cf6a', '#7fb356', '#6a9f50', '#9fd0cf'];
    [[-30, 188, 60, 66], [510, 196, 62, 68]].forEach(function (h) {
      for (var i = 0; i < 11; i++) {
        var rx = h[1] - i * 13, ry = h[2] - i * 5.2, cy = 184 - i * 0.6;
        a.ell(h[0], cy, rx, ry, T[2]).ell(h[0], cy + 1.4, rx - 1, ry - 0.4, i % 3 === 1 ? T[3] : T[1]).ell(h[0], cy + 3.4, rx - 2, ry - 1, T[0]).ell(h[0], cy + 4.6, rx - 3, ry - 1.4, T[1]);
      }
    });
    // the dark tree line behind the village
    for (var x = 0; x < W; x += 5) {
      var m = Math.abs(x - 240), y = 163 - Math.round(rnd(x, 9) * 5) - (m > 70 ? 6 : 0), r = 6 + rnd(x, 4) * 4;
      a.ell(x, y, r, r, '#3c6b52').ell(x - 1.6, y - 1.8, r - 2.6, r - 2.8, '#4f8560');
    }
  }
  function palm(a, x, y, h, lean) {
    var tr = R('#9a7048'), lf = R('#5f9c48'), tx = x + lean, ty = y - h, i, t;
    for (i = 0; i <= h; i++) { t = i / h; var cx = x + lean * t * t, w = t < 0.12 ? 5 : t < 0.5 ? 4 : 3; a.rect(cx - 1, y - i, w, 1, tr[2]); a.px(cx - 1, y - i, i % 5 ? tr[3] : tr[1]); a.px(cx + w - 2, y - i, tr[1]); }
    [[-24, 6], [-22, -5], [-13, -13], [0, -15], [14, -12], [23, -4], [24, 8], [-14, 14], [15, 15]].forEach(function (f, k) {
      for (i = 0; i <= 26; i++) {
        t = i / 26; var fx = tx + f[0] * t, fy = ty + f[1] * t + 11 * t * t - 4 * t, len = 5.4 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12));
        for (var s = 0; s <= len; s++) a.px(fx - (f[0] > 0 ? 0.35 : -0.35) * s, fy + s, s < 1 ? lf[4] : s > len - 1.4 ? lf[1] : k % 2 ? lf[2] : lf[3]);
      }
    });
    a.ell(tx - 2, ty + 3, 2.4, 2.6, tr[1]).ell(tx + 4, ty + 4, 2.4, 2.6, tr[1]).px(tx - 3, ty + 2, tr[4]);
  }

  /* ---------- ground ---------- */
  function ground(a) {
    var G = R('#79ad4c'), D = R('#cda56c');
    // half the path's width at row y, and its middle
    function path(x, y) {
      if (y < 182) return false;
      var t = (y - 182) / 88, e = Math.round((rnd(Math.floor(y / 3), 5) - 0.5) * 4);
      if (Math.abs(x - 240) < 13 + t * 62 + e) return true;
      var b = 238 + Math.round(Math.sin(x * 0.05) * 2);  // the branches to the two doors
      var h = 8 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, Math.abs(x - 238) - 140) / 34, 2)));  // rounded ends
      return Math.abs(y - b) < h;
    }
    a.rect(0, 166, W, H - 166, function (x, y) {
      if (path(x, y)) {
        if (!path(x - 1, y) || !path(x, y - 1)) return D[1];
        if (!path(x + 1, y) || !path(x, y + 1)) return D[2];
        var q = rnd(x >> 1, y); return q < 0.03 ? D[2] : q > 0.975 ? D[4] : D[3];
      }
      var far = y < 190 ? (190 - y) / 24 : 0, n = rnd(x >> 2, y >> 1);
      if (far > dith(x, y)) return G[2];
      return n < 0.1 ? G[2] : n > 0.93 ? G[4] : G[3];
    });
    // flat stepping stones (watu) up the middle
    for (var i = 0; i < 15; i++) {
      var t = i / 14, y = 190 + t * t * 72, w = 5 + t * 9, x = 240 + (i % 2 ? 1 : -1) * (4 + t * 15) + (rnd(i, 2) - 0.5) * 6, S = R('#a6a29c');
      a.ell(x, y + 1, w, 2 + t * 2.4, S[1]).ell(x, y, w, 2 + t * 2.2, S[3]).ell(x - 1, y - 0.8, w - 2, 1 + t * 1.2, S[4]);
    }
    // grass tufts and small flowers, off the path
    for (i = 0; i < 190; i++) {
      var gx = Math.floor(rnd(i, 21) * W), gy = 184 + Math.floor(rnd(i, 22) * 82);
      if (path(gx, gy) || path(gx + 3, gy) || path(gx - 3, gy)) continue;
      if (i % 9 === 0) { a.px(gx, gy - 1, '#f6f0dc'); a.px(gx - 1, gy, '#f6f0dc'); a.px(gx + 1, gy, '#f6f0dc'); a.px(gx, gy, '#f2b04a'); a.px(gx, gy + 1, G[1]); }
      else { a.line(gx, gy, gx, gy - 2, G[1]); a.line(gx + 2, gy, gx + 3, gy - 2, G[1]); a.px(gx + 1, gy - 1, G[4]); }
    }
  }

  /* ---------- the gate to Gua Lumut ---------- */
  // candi bentar: one stepped tower cut in two, brick and stone, moss at the foot
  function gate(a) {
    var B = R('#b5654a'), S = R('#a39c95'), M = R('#74a548');
    [-1, 1].forEach(function (s) {
      var steps = [[32, 8, 1], [27, 12, 0], [29, 3, 1], [22, 11, 0], [24, 3, 1], [17, 10, 0], [19, 3, 1], [12, 8, 0], [14, 3, 1], [7, 7, 0], [4, 5, 1]], y = 190;
      steps.forEach(function (st) {
        var w = st[0], h = st[1], x0 = s < 0 ? 240 - 13 - w : 240 + 13, C = st[2] ? S : B;
        a.rect(x0 - 1, y - h - 1, w + 2, h + 2, C[0]);
        a.rect(x0, y - h, w, h, function (x, yy) {
          var j = yy - (y - h);
          if (x === x0 + w - 1) return C[1];
          if (!st[2] && (j % 4 === 3 || (x - x0 + (Math.floor(j / 4) % 2) * 3) % 7 === 6)) return C[1];
          return j === 0 ? C[4] : x - x0 > w * 0.66 ? C[2] : C[3];
        });
        y -= h;
      });
      for (var i = 0; i < 16; i++) { var mx = s < 0 ? 240 - 14 - i * 2 : 240 + 14 + i * 2; a.rect(mx - 1, 188 - Math.round(rnd(i, s + 7) * 4), 2, 4, M[i % 3 ? 3 : 2]); }
    });
    // steps through the gate
    var St = R('#b3aca2');
    for (var k = 0; k < 4; k++) a.rect(228, 178 + k * 3, 25, 1, St[4]).rect(228, 179 + k * 3, 25, 2, St[2 + (k % 2)]);
  }
  // penjor: a tall bamboo pole bending over, palm-leaf ornament hanging from its tip
  function penjor(a, x, y, s) {
    var P = R('#d9b552'), L = R('#efe0a0'), i, t, px, py;
    for (i = 0; i <= 100; i++) { t = i / 100; px = x + s * 26 * Math.pow(t, 3.2); py = y - 92 * t + 18 * Math.pow(t, 6); a.rect(px, py, 2, 1, P[3]); a.px(px + 1, py, P[1]); if (i % 14 === 6) { a.line(px, py, px + s * 4, py + 5, '#6fa83f'); a.line(px, py, px - s * 3, py + 5, '#8fc455'); } }
    for (i = 0; i < 22; i++) { var w = i < 4 ? i : i < 14 ? 3 - (i % 3 === 2 ? 1 : 0) : Math.max(0, 22 - i >> 1); a.rect(px - w / 2, py + i, w + 1, 1, i % 3 ? L[3] : L[2]); }
    a.rect(px - 1, py + 7, 3, 2, '#d8483c');
  }
  // the village's stone: a standing boulder with a checkered cloth (poleng)
  function watu(a, x, y) {
    var S = R('#98979f'), M = R('#74a548');
    a.ell(x + 2, y, 19, 4, R('#79ad4c')[1]);
    a.poly([[x - 16, y], [x - 15, y - 18], [x - 8, y - 33], [x + 2, y - 37], [x + 11, y - 30], [x + 15, y - 14], [x + 16, y]], S[0]);
    a.poly([[x - 15, y - 1], [x - 14, y - 18], [x - 7, y - 32], [x + 2, y - 36], [x + 10, y - 29], [x + 14, y - 14], [x + 15, y - 1]], function (px, py) {
      var u = px - x + (py - y) * 0.12, n = rnd(px >> 1, py >> 1);
      return u < -9 ? S[4] : u < 3 ? (n < 0.07 ? S[2] : S[3]) : u < 9 ? S[2] : S[1];
    });
    a.poly([[x - 15, y - 20], [x + 13, y - 19], [x + 14, y - 11], [x - 15, y - 11]], function (px, py) { return (((px - x + 60) >> 2) + ((py - y + 60) >> 2)) % 2 ? '#f1ece0' : '#37323e'; });
    a.rect(x - 15, y - 21, 29, 1, '#d8483c').rect(x - 15, y - 11, 30, 1, '#d8483c');
    for (var i = 0; i < 12; i++) a.rect(x - 9 + i, y - 33 + Math.abs(i - 10) * 0.35 - rnd(i, 3) * 1.5, 1, 3 + rnd(i, 8) * 4, M[i % 3 ? 3 : 4]);
    for (i = 0; i < 15; i++) a.rect(x - 15 + i * 2, y - 1 - rnd(i, 6) * 3, 2, 3, M[i % 4 ? 2 : 3]);
  }

  /* ---------- buildings ---------- */
  // a roof slope: rows of tiles (or thatch), lit from the left, dark eave
  function roof(a, p, hexCol, thatch) {
    var C = R(hexCol), x0 = Math.min(p[0][0], p[3][0]), x1 = Math.max(p[1][0], p[2][0]), yb = Math.max(p[2][1], p[3][1]);
    a.poly([[p[0][0] - 1, p[0][1] - 1], [p[1][0] + 1, p[1][1] - 1], [p[2][0] + 2, p[2][1] + 1], [p[3][0] - 2, p[3][1] + 1]], C[0]);
    a.poly(p, function (x, y) {
      var j = y - p[0][1], u = (x - x0) / (x1 - x0), row = Math.floor(j / 5);
      if (y >= yb - 2) return C[1];
      if (thatch) { var n = rnd(x, row); return j % 5 === 4 ? (n < 0.6 ? C[1] : C[2]) : n < 0.22 ? C[2] : n > 0.8 && u < 0.7 ? C[4] : C[3]; }
      if (j % 5 === 4) return C[1];
      if ((x + (row % 2) * 3) % 6 === 0) return C[2];
      return j % 5 === 0 && u < 0.6 ? C[4] : u > 0.8 ? C[2] : C[3];
    });
  }
  function post(a, x, y0, y1, w, c) { var C = R(c); a.rect(x - 1, y0, w + 2, y1 - y0, C[0]).rect(x, y0, w, y1 - y0, C[3]).rect(x, y0, 1, y1 - y0, C[4]).rect(x + w - 1, y0, 1, y1 - y0, C[1]); }
  function lantern(a, x, y) { a.line(x, y - 4, x, y, '#3a2c28').ell(x + 0.5, y + 5, 5, 5.5, '#7a3424').ell(x + 0.5, y + 5, 4, 4.5, '#f2862a').ell(x, y + 4.6, 2.6, 3.2, '#ffd65c').rect(x - 1, y, 3, 1, '#7a3424').rect(x - 1, y + 10, 3, 1, '#7a3424').px(x, y + 12, '#d8483c'); }
  function jar(a, x, y, r, c) { var C = R(c); a.ell(x, y - r, r + 1, r + 1, C[0]).ell(x, y - r, r, r, C[3]).ell(x + r * 0.35, y - r + 1, r * 0.6, r * 0.8, C[2]).ell(x - r * 0.4, y - r * 1.3, r * 0.3, r * 0.4, C[4]).rect(x - r * 0.6, y - r * 2 - 2, r * 1.2 + 1, 2, C[0]).rect(x - r * 0.6, y - r * 2 - 1, r * 1.2 + 1, 1, C[4]); }

  // Penginapan: a joglo, stone terrace, carved walls, warm windows, a moon-and-bed sign
  function inn(a) {
    var K = R('#a8673c'), S = R('#aaa49b'), D = R('#6b3f2a');
    a.rect(8, 222, 152, 12, S[0]).rect(9, 223, 150, 10, function (x, y) { return y === 223 ? S[4] : (y - 223) % 5 === 4 || (x + (y > 228 ? 7 : 0)) % 15 === 0 ? S[1] : x > 118 ? S[2] : S[3]; });
    a.rect(20, 164, 128, 58, K[0]).rect(21, 164, 126, 58, function (x) { return x % 7 === 0 ? K[1] : x % 7 === 1 ? K[4] : x > 112 ? K[2] : K[3]; });
    a.rect(21, 164, 126, 7, K[1]).rect(21, 171, 126, 2, '#e6b13e');
    for (var x = 25; x < 144; x += 8) a.rows(x, 165, { g: '#e6b13e' }, ['.ggg.', 'g.g.g', '.ggg.', '..g..']);
    // double door, open to a lit room
    a.rect(67, 176, 34, 46, D[0]).rect(69, 178, 30, 44, '#ffd98a').rect(69, 178, 30, 13, '#f7b65c').rect(69, 206, 30, 16, '#d98f48').rect(69, 178, 6, 44, D[2]).rect(93, 178, 6, 44, D[2]).rect(70, 181, 4, 16, D[3]).rect(70, 200, 4, 18, D[3]).rect(94, 181, 4, 16, D[3]).rect(94, 200, 4, 18, D[3]);
    a.rect(79, 196, 12, 2, '#8a4b2a').rect(80, 198, 2, 8, '#8a4b2a').rect(88, 198, 2, 8, '#8a4b2a').rect(83, 191, 4, 5, '#e6f0f0').rect(84, 188, 2, 3, '#e8705a');
    // lattice windows
    [33, 113].forEach(function (wx) { a.rect(wx, 181, 24, 25, D[0]).rect(wx + 2, 183, 20, 21, function (px, py) { return (px - wx) % 5 === 1 || (py - 183) % 7 === 6 ? D[2] : py < 190 ? '#f7b65c' : '#ffd98a'; }).rect(wx - 1, 206, 26, 2, K[4]).rect(wx - 1, 208, 26, 1, K[0]); });
    [12, 58, 106, 152].forEach(function (px) { post(a, px, 162, 222, 5, '#8a5230'); a.rect(px - 2, 218, 9, 4, S[0]).rect(px - 1, 218, 7, 3, S[3]); });
    roof(a, [[44, 134], [124, 134], [166, 164], [2, 164]], '#b9553a');
    roof(a, [[62, 102], [106, 102], [126, 134], [42, 134]], '#c8623f');
    a.rect(58, 99, 52, 4, D[0]).rect(59, 100, 50, 2, '#e6b13e');
    a.poly([[56, 103], [52, 93], [56, 94], [61, 101]], '#e6b13e').poly([[112, 103], [116, 93], [112, 94], [107, 101]], '#e6b13e');  // ridge horns
    a.rows(79, 88, { g: '#e6b13e', r: '#c4372f', d: '#8a5a20' }, ['....g....', '....g....', '...ggg...', '..ggrgg..', '.ggrrrgg.', '.ggrrrgg.', '.gggrggg.', '..ggggg..', '...ddd...', '...ddd...', '...ddd...']);  // a gunungan finial
    lantern(a, 53, 170); lantern(a, 114, 170);
    // the sign: a bed under a moon
    a.line(140, 166, 140, 172, '#3a2c28').line(158, 166, 158, 172, '#3a2c28').rect(136, 172, 27, 19, D[0]).rect(137, 173, 25, 17, '#e9d3a2').rect(137, 189, 25, 1, '#b98d52');
    a.rows(139, 175, { b: '#6b3f2a', w: '#f8f4e8', r: '#c4372f', m: '#5b6cb0' }, ['...............mm....', '..............mm.....', 'b.............mm.....', 'b.............mm.m...', 'bwww...........mmm...', 'bwwwrrrrrrrrrrr......', 'brrrrrrrrrrrrrrr....b', 'brrrrrrrrrrrrrrrrrrrb', 'bbbbbbbbbbbbbbbbbbbbb', 'b...................b', 'b...................b'].map(function (r) { return r.slice(0, 22); }));
    // terrace steps and jars
    a.rect(64, 226, 40, 12, S[0]).rect(65, 226, 38, 5, S[4]).rect(65, 231, 38, 1, S[1]).rect(65, 232, 38, 5, S[3]);
    jar(a, 24, 236, 8, '#b4603c'); jar(a, 42, 239, 6, '#8a7a9a');
    a.line(24, 218, 18, 206, '#4f8a3c').line(24, 218, 30, 204, '#6fae4a').line(24, 218, 24, 202, '#86cf56').line(25, 218, 34, 211, '#4f8a3c');
  }
  // Toko: a thatched stall, striped awning, shelves of goods, a counter and a pouch sign
  function shop(a) {
    var K = R('#8f6a45'), C = R('#b98350'), D = R('#5a3a28'), i, x;
    a.rect(328, 158, 136, 76, K[0]).rect(329, 158, 134, 75, function (px) { return px % 9 === 0 ? K[1] : px % 9 === 1 ? K[4] : px > 426 ? K[2] : K[3]; });
    a.rect(338, 172, 116, 38, D[0]).rect(340, 174, 112, 34, '#4a3140').rect(340, 174, 112, 5, '#38243a');
    a.rect(340, 190, 112, 2, C[3]).rect(340, 192, 112, 1, C[1]);
    // goods on the shelf: bottles, a shield, books, a bowl of fruit, blades
    [['#d8483c', 346], ['#54c768', 355], ['#4d8ae0', 364]].forEach(function (b) { var r = R(b[0]); a.rect(b[1] + 1, 179, 3, 4, '#d8eef2').rect(b[1] + 1, 178, 3, 1, '#b0713f').ell(b[1] + 2.5, 186, 4, 4, r[0]).ell(b[1] + 2.5, 186, 3, 3.2, r[3]).px(b[1] + 1, 185, r[4]); });
    a.ell(384, 184, 7, 7, '#5a3a28').ell(384, 184, 6, 6, '#b5482f').ell(384, 184, 4, 4, '#d9653f').ell(384, 184, 1.8, 1.8, '#e6b13e');
    [['#7a55bc', 396, 12], ['#3f9a8c', 400, 10], ['#c4372f', 404, 13], ['#e6b13e', 409, 11]].forEach(function (b) { a.rect(b[1], 190 - b[2], 4, b[2], R(b[0])[1]).rect(b[1], 190 - b[2], 3, b[2], b[0]).rect(b[1], 192 - b[2], 3, 1, '#f2e7cb'); });
    [420, 429, 438].forEach(function (sx, k) { a.rect(sx + 1, 176, 2, 10, '#dfe8f2').rect(sx + 2, 176, 1, 10, '#93a2b8').rect(sx - 1, 186, 6, 1, '#e6b13e').rect(sx + 1, 187, 2, 3, k === 1 ? '#c4372f' : '#8a5230'); });
    // the counter with baskets
    a.rect(332, 208, 128, 26, C[0]).rect(330, 206, 132, 5, C[0]).rect(331, 207, 130, 2, C[4]).rect(331, 209, 130, 1, C[2]).rect(333, 211, 126, 22, function (px, y) { return px % 12 === 0 ? C[1] : y > 229 ? C[2] : px % 12 === 1 ? C[4] : C[3]; });
    a.rows(384, 215, { g: '#e6b13e', d: '#8a5a20' }, ['....g....', '...ggg...', '..ggdgg..', '.ggdddgg.', 'ggdddddgg', '.ggdddgg.', '..ggdgg..', '...ggg...', '....g....']);  // a carved diamond
    [[400, '#e8873a'], [420, '#97c93c'], [440, '#d8483c']].forEach(function (b, k) { for (i = 0; i < 5; i++) { var fx = b[0] + 2 + i * 3, fy = 201 - (i % 2) * 2, f = R(b[1]); a.ell(fx, fy, 2.6, 2.6, f[1]).ell(fx - 0.4, fy - 0.4, 2, 2, f[3]).px(fx - 1, fy - 1, f[4]); } a.rect(b[0] - 1, 202, 18, 5, '#6d4a3a').rect(b[0], 202, 16, 4, function (px, y) { return (px + y) % 2 ? '#d9b27c' : '#b98d52'; }); });
    [325, 462].forEach(function (px) { post(a, px, 152, 234, 5, '#7a4e2e'); });
    roof(a, [[358, 112], [434, 112], [476, 152], [316, 152]], '#d2ad62', true);
    a.rect(352, 108, 88, 6, '#6a4f2a').rect(353, 109, 86, 4, function (px) { return px % 9 < 2 ? '#8a6a35' : '#e0c07a'; });
    // awning: red and cream stripes with a scalloped edge
    for (x = 322; x < 470; x++) { var s = Math.floor((x - 322) / 12), r = R(s % 2 ? '#f0e2c0' : '#cf4a3a'), u = (x - 322) % 12, drop = u === 0 || u === 11 ? 1 : u === 1 || u === 10 ? 3 : 4; a.rect(x, 150, 1, 4, r[4]).rect(x, 154, 1, 11, u === 11 ? r[2] : r[3]).rect(x, 165, 1, drop, r[2]).px(x, 165 + drop, '#4a2a2a'); }
    a.rect(322, 149, 148, 1, '#4a2a2a');
    lantern(a, 334, 172); lantern(a, 457, 172);
    // the sign on the roof: a coin pouch
    a.rect(383, 118, 27, 23, D[0]).rect(384, 119, 25, 21, '#e9d3a2').rect(384, 139, 25, 1, '#b98d52');
    a.rows(389, 121, { l: '#9a6238', h: '#6d4a3a', g: '#e6b13e', y: '#ffe26a', t: '#b98350' }, ['...ll.ll...', '....lll....', '....ggg....', '...ttlll...', '..ttlllll..', '.ttlygglll.', '.ttlgyglllh', '.tllggglllh', '.lllllllllh', '..lllllllh.', '...hhhhhh..']);
    jar(a, 317, 243, 7, '#a8543a');
    // a crate of leaves and a sack by the counter
    a.rect(438, 230, 24, 16, D[0]).rect(439, 231, 22, 14, function (px, y) { return (y - 231) % 5 === 4 ? C[1] : C[3]; });
    for (i = 0; i < 9; i++) a.ell(441 + i * 2.4, 229 - (i % 3), 2.6, 2.6, i % 2 ? '#6fa83f' : '#86cf56');
    a.ell(425, 240, 8, 8, R('#c9a876')[0]).ell(425, 240, 7, 7, '#c9a876').ell(427, 242, 4.6, 4.6, R('#c9a876')[2]).rect(422, 230, 6, 3, '#8a5a36');
  }
  function fence(a, x0, x1, y) {
    var P = R('#c7a45a');
    a.rect(x0, y - 10, x1 - x0, 2, P[2]).rect(x0, y - 4, x1 - x0, 2, P[2]);
    for (var x = x0; x < x1; x += 6) a.rect(x - 1, y - 16, 5, 17, P[0]).rect(x, y - 15 + (x / 6 & 1), 3, 15, P[3]).rect(x, y - 15 + (x / 6 & 1), 1, 15, P[4]).rect(x, y - 8, 3, 1, P[1]);
  }
  function front(a) {
    // dark leaves framing the bottom corners
    [[6, 272, 1], [474, 272, -1]].forEach(function (c) {
      [[0, -34], [10, -30], [20, -24], [30, -16], [38, -8], [-8, -30]].forEach(function (f, k) {
        var C = R(k % 2 ? '#3f7a44' : '#528f48');
        for (var i = 0; i <= 40; i++) { var t = i / 40, w = 5 * Math.sin(Math.PI * Math.min(1, t + 0.06)), x = c[0] + c[2] * f[0] * t, y = c[1] + f[1] * t + 8 * t * t; a.rect(x - w / 2, y, w, 1, C[3]); a.px(x, y, C[1]); a.px(x - w / 2, y, C[4]); a.px(x + w / 2, y, C[1]); }
      });
    });
  }

  function paint() {
    var a = new Art();
    sky(a);
    mountain(a, 92, 92, 150, ['#9aa6cf', '#8b98c6', '#7d8aba', '#b9bfd2']);
    mountain(a, 404, 84, 170, ['#9aa6cf', '#8b98c6', '#7d8aba', '#b9bfd2']);
    mountain(a, 236, 40, 190, ['#7f93b8', '#6a7fa8', '#586b96', '#a3b3bd'], 8);
    [[240, 34, 5], [247, 27, 6], [257, 21, 7], [269, 17, 6]].forEach(function (s) { a.ell(s[0], s[1], s[2] * 1.5, s[2] * 0.7, '#e9ecec'); });  // the volcano's smoke
    hills(a);
    palm(a, 176, 186, 78, -9); palm(a, 312, 184, 70, 8); palm(a, 4, 190, 96, 10); palm(a, 474, 184, 100, -6);
    ground(a);
    gate(a); penjor(a, 188, 196, 1); penjor(a, 291, 196, -1);
    fence(a, 162, 186, 206); fence(a, 298, 322, 206);
    inn(a); shop(a);
    watu(a, 292, 226);
    front(a);
    return a.d;
  }
  var cache = null;
  SE.Village = { id: 'desa-watu', name: 'Desa Watu', W: W, H: H, NPCS: NPCS, spots: SPOTS, Art: Art, rnd: rnd, dith: dith, render: function () { if (!cache) cache = paint(); return { w: W, h: H, data: new Uint8ClampedArray(cache) }; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
