/* Sprite Lab — raster.js
 * Inti tanpa DOM: kanvas "material + tingkat" lalu dirender ke buffer RGBA.
 * Alur: bentuk (Mask) -> commit(material) dengan shading otomatis (cahaya kiri-atas)
 * -> detail titik -> render(): oklusi antar-bagian (AO), garis luar selektif, bayangan tanah.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  /* ---------- Mask: bentuk biner dalam koordinat logis (sebelum mirror/offset) ---------- */
  function Mask(cv) {
    this.cv = cv; this.w = cv.w; this.h = cv.h;
    this.d = new Uint8Array(cv.w * cv.h);
    this.v = 1; this.flip = cv.flip; this.ox = cv.ox; this.oy = cv.oy; this.skew = cv.skew;
    this.out = {};
  }
  var MP = Mask.prototype;
  MP.set = function (x, y) {
    x = x + this.ox; y = y + this.oy;
    if (this.skew) x += this.skew(y);
    if (this.flip) x = this.w - 1 - x;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) {
      var k = x + ',' + y;
      if (this.v) this.out[k] = 1; else delete this.out[k];
      return this;
    }
    this.d[y * this.w + x] = this.v;
    return this;
  };
  MP.add = function () { this.v = 1; return this; };
  MP.cut = function () { this.v = 0; return this; };
  MP.px = function (x, y) { return this.set(Math.round(x), Math.round(y)); };
  MP.rect = function (x, y, w, h) {
    x = Math.round(x); y = Math.round(y);
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.set(x + i, y + j);
    return this;
  };
  MP.hline = function (x0, x1, y) { for (var x = Math.round(x0); x <= Math.round(x1); x++) this.set(x, Math.round(y)); return this; };
  MP.vline = function (x, y0, y1) { for (var y = Math.round(y0); y <= Math.round(y1); y++) this.set(Math.round(x), y); return this; };
  // elips kontinu: piksel (x,y) ikut bila pusatnya (x+.5,y+.5) di dalam
  MP.ell = function (cx, cy, rx, ry) {
    for (var y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (var x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1.0001) this.set(x, y);
      }
    return this;
  };
  // kotak bersudut bulat (sudut r piksel, bergaya pixel-art)
  MP.rrect = function (x, y, w, h, r) {
    x = Math.round(x); y = Math.round(y);
    var t = (r - 0.5) * (r - 0.5) + 0.01;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      if (r > 0) {
        var px = i + 0.5, py = j + 0.5;
        var dx = Math.max(r - px, 0, px - (w - r)), dy = Math.max(r - py, 0, py - (h - r));
        if (dx > 0 && dy > 0 && dx * dx + dy * dy > t) continue;
      }
      this.set(x + i, y + j);
    }
    return this;
  };
  // ruas tebal kontinu dari (x0,y0) ke (x1,y1)
  MP.seg = function (x0, y0, x1, y1, wd) {
    var r = wd / 2, vx = x1 - x0, vy = y1 - y0, L2 = vx * vx + vy * vy || 1e-9;
    for (var y = Math.floor(Math.min(y0, y1) - r - 1); y <= Math.ceil(Math.max(y0, y1) + r + 1); y++)
      for (var x = Math.floor(Math.min(x0, x1) - r - 1); x <= Math.ceil(Math.max(x0, x1) + r + 1); x++) {
        var px = x + 0.5, py = y + 0.5;
        var t = ((px - x0) * vx + (py - y0) * vy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        var ex = x0 + vx * t - px, ey = y0 + vy * t - py;
        if (ex * ex + ey * ey <= r * r + 0.001) this.set(x, y);
      }
    return this;
  };
  MP.path = function (pts, wd) {
    for (var i = 0; i < pts.length - 1; i++) this.seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], wd);
    return this;
  };
  // poligon kontinu (even-odd, uji pusat piksel)
  MP.poly = function (pts) {
    var minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
    pts.forEach(function (p) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); });
    for (var y = Math.floor(minY); y <= Math.ceil(maxY); y++)
      for (var x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
        var px = x + 0.5, py = y + 0.5, ins = false;
        for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          var a = pts[i], b = pts[j];
          if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins;
        }
        if (ins) this.set(x, y);
      }
    return this;
  };
  // bitmap teks: karakter selain ' ' dan '.' = isi
  MP.rows = function (x, y, rows) {
    for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) {
      var ch = rows[j][i];
      if (ch !== ' ' && ch !== '.') this.set(x + i, y + j);
    }
    return this;
  };
  MP.or = function (m) { for (var i = 0; i < this.d.length; i++) if (m.d[i]) this.d[i] = 1; for (var k in m.out) this.out[k] = 1; return this; };
  MP.minus = function (m) { for (var i = 0; i < this.d.length; i++) if (m.d[i]) this.d[i] = 0; for (var k in m.out) delete this.out[k]; return this; };
  MP.and = function (m) { for (var i = 0; i < this.d.length; i++) if (!m.d[i]) this.d[i] = 0; this.out = {}; return this; };
  MP.has = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[y * this.w + x] === 1; };
  MP.count = function () { var n = 0; for (var i = 0; i < this.d.length; i++) n += this.d[i]; return n; };
  // batasi ke baris logis tertentu (mis. potong rambut di atas telinga)
  MP.clipY = function (y0, y1) {
    var a = y0 + this.oy, b = y1 + this.oy;
    for (var y = 0; y < this.h; y++) if (y < a || y > b) for (var x = 0; x < this.w; x++) this.d[y * this.w + x] = 0;
    var o = this.out; this.out = {};
    for (var k in o) { var yy = +k.split(',')[1]; if (yy >= a && yy <= b) this.out[k] = 1; }
    return this;
  };

  /* ---------- Canvas: material + tingkat warna + id bagian ---------- */
  function Canvas(w, h) {
    this.w = w; this.h = h;
    var n = w * h;
    this.m = new Int16Array(n).fill(-1);
    this.l = new Int8Array(n);
    this.p = new Int16Array(n).fill(-1);
    this.gs = new Uint8Array(n);
    this.mats = []; this.idx = {};
    this.np = 0; this.noCast = {}; this.noRecv = {}; this.noLine = {};
    this.flip = false; this.ox = 0; this.oy = 0;
    this.skew = null;  // baris kanvas -> geser x (badan membungkuk, kepala miring); null = tegak
    this.oob = 0;
  }
  var CP = Canvas.prototype;
  CP.def = function (name, hex, opt) {
    var rp = Array.isArray(hex) ? hex : SE.color.ramp(hex, opt);
    if (this.idx[name] === undefined) { this.idx[name] = this.mats.length; this.mats.push({ name: name, ramp: rp }); }
    else this.mats[this.idx[name]].ramp = rp;
    return this;
  };
  CP.mi = function (name) {
    var i = this.idx[name];
    if (i === undefined) throw new Error('material not defined: ' + name);
    return i;
  };
  CP.mask = function () { return new Mask(this); };
  CP.at = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.m[y * this.w + x] >= 0; };
  CP.X = function (x, y) { x = x + this.ox + (this.skew && y !== undefined ? this.skew(this.Y(y)) : 0); return this.flip ? this.w - 1 - x : x; };
  CP.Y = function (y) { return y + this.oy; };

  /* commit: tulis mask dengan shading otomatis.
     o.lv: tingkat tetap; o.dl: geser tingkat (mis. -1 untuk lengan jauh);
     o.hi: 'top' | 'tl' | 'none'; o.sh: 'br' | 'b' | 'none'; o.deep: sudut kanan-bawah tingkat 1;
     o.behind: hanya isi piksel kosong; o.over: hanya di atas piksel terisi;
     o.cast:false = tidak memberi bayangan AO; o.recv:false = tidak menerima AO; o.line:false = tanpa garis luar */
  CP.commit = function (mk, mat, o) {
    o = o || {};
    var mi = this.mi(mat), pid = ++this.np, w = this.w, h = this.h, d = mk.d;
    if (o.cast === false) this.noCast[pid] = 1;
    if (o.recv === false) this.noRecv[pid] = 1;
    if (o.line === false) this.noLine[pid] = 1;
    var hi = o.hi || 'top', sh = o.sh || 'br';
    function inM(x, y) { return x >= 0 && y >= 0 && x < w && y < h && d[y * w + x] === 1; }
    var n = 0;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i = y * w + x;
      if (!d[i]) continue;
      if (o.behind && this.m[i] >= 0) continue;
      if (o.over && this.m[i] < 0) continue;
      var lv;
      if (o.lv !== undefined) lv = o.lv;
      else {
        lv = 3;
        var R = !inM(x + 1, y), B = !inM(x, y + 1), T = !inM(x, y - 1), Lf = !inM(x - 1, y);
        if (sh === 'br' && (R || B)) lv = 2;
        if (sh === 'b' && B) lv = 2;
        if (sh === 'r' && R) lv = 2;
        if (o.deep && R && B) lv = 1;
        if (hi === 'top' && T && !R && !Lf) lv = 4;
        if (hi === 'tl' && (T || Lf) && !R && !B) lv = 4;
        if (hi === 'l' && Lf && !T && !B) lv = 4;
      }
      if (o.dl) lv += o.dl;
      lv = lv < 1 ? 1 : lv > 4 ? 4 : lv;
      this.m[i] = mi; this.l[i] = lv; this.p[i] = pid; n++;
    }
    this.oob += Object.keys(mk.out).length;
    return pid;
  };
  // titik detail (koordinat logis). occ: hanya bila sudah terisi.
  CP.dot = function (x, y, mat, lv, occ) {
    x = this.X(Math.round(x), Math.round(y)); y = this.Y(Math.round(y));
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) { if (!occ) this.oob++; return; }
    var i = y * this.w + x;
    if (occ && this.m[i] < 0) return;
    if (this.m[i] < 0) { this.p[i] = ++this.np; this.noCast[this.p[i]] = 1; }
    this.m[i] = this.mi(mat); this.l[i] = lv;
  };
  // light metadata (manifest 1.20), noted while drawing in frame px (the item's ox/oy applied); pixels do not change:
  // shines = a light the game adds after dark (rx/ry may reach past the frame), pane = glass that stays lit, smokeAt = where smoke rises
  CP.shines = function (x, y, rx, ry, a, c) { (this.lights || (this.lights = [])).push({ x: Math.round(x + this.ox), y: Math.round(y + this.oy), rx: rx, ry: ry, a: a, c: c }); };
  CP.pane = function (x, y, w, h) { (this.panes || (this.panes = [])).push({ x: x + this.ox, y: y + this.oy, w: w, h: h }); };
  CP.smokeAt = function (x, y) { this.smoke = { x: Math.round(x + this.ox), y: Math.round(y + this.oy) }; };
  CP.hdots = function (x0, x1, y, mat, lv, occ) { for (var x = Math.round(x0); x <= Math.round(x1); x++) this.dot(x, y, mat, lv, occ); };
  CP.vdots = function (x, y0, y1, mat, lv, occ) { for (var y = Math.round(y0); y <= Math.round(y1); y++) this.dot(x, y, mat, lv, occ); };
  // ubah tingkat piksel yang sudah ada (koordinat logis); onlyMat opsional
  CP.shade = function (x, y, dl, onlyMat) {
    x = this.X(Math.round(x), Math.round(y)); y = this.Y(Math.round(y));
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    var i = y * this.w + x;
    if (this.m[i] < 0) return;
    if (onlyMat && this.m[i] !== this.mi(onlyMat)) return;
    var v = this.l[i] + dl; this.l[i] = v < 1 ? 1 : v > 4 ? 4 : v;
  };
  CP.matAt = function (x, y) {
    x = this.X(Math.round(x), Math.round(y)); y = this.Y(Math.round(y));
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    var m = this.m[y * this.w + x];
    return m < 0 ? null : this.mats[m].name;
  };
  // pola tekstil (koordinat fisik supaya kontinu): fn(x,y,lv) -> true = warnai dgn mat2
  CP.pattern = function (pid, mat2, fn) {
    var m2 = this.mi(mat2);
    for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) {
      var i = y * this.w + x;
      if (this.p[i] === pid && fn(x, y, this.l[i])) { this.m[i] = m2; }
    }
  };
  CP.patternMat = function (mat, mat2, fn) {
    if (this.idx[mat] === undefined) return;
    var a = this.mi(mat), b = this.mi(mat2);
    for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) {
      var i = y * this.w + x;
      if (this.m[i] === a && fn(x, y, this.l[i])) this.m[i] = b;
    }
  };
  // semua warna yang boleh muncul di render(): tiap tingkat ramp tiap material (+ bayangan tanah, semi-transparan)
  CP.palette = function () {
    var out = []; this.mats.forEach(function (mt) { mt.ramp.forEach(function (c) { out.push([c[0], c[1], c[2]]); }); });
    return out;
  };
  var SHADOW = [46, 28, 42];
  CP.groundShadow = function (cx, cy, rx, ry, a) {
    for (var y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry); y++)
      for (var x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx); x++) {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
        var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, q = dx * dx + dy * dy;
        if (q <= 1) this.gs[y * this.w + x] = Math.max(this.gs[y * this.w + x], q < 0.45 ? a : Math.round(a * 0.6));
      }
  };

  /* render: AO + garis luar selektif + bayangan tanah -> RGBA */
  CP.render = function (opt) {
    opt = opt || {};
    var w = this.w, h = this.h, n = w * h, m = this.m, p = this.p, l = this.l;
    var lv = new Int8Array(l);
    var self = this, ix = opt.index ? new Uint8Array(n) : null, ao = opt.index ? new Uint8Array(n) : null;  // opt.index: juga simpan bahan * 5 + tingkat + 1 (0 = kosong) dan piksel yang kena AO
    // AO: piksel yang bersebelahan (atas/kiri/kanan) dengan bagian yang digambar sesudahnya jadi lebih gelap
    if (opt.ao !== false) {
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var i = y * w + x;
        if (m[i] < 0 || self.noRecv[p[i]]) continue;
        var hit = false;
        if (y > 0) hit = cast(i - w, i);
        if (!hit && x > 0) hit = cast(i - 1, i);
        if (!hit && x < w - 1) hit = cast(i + 1, i);
        if (hit && ao) ao[i] = 1;
        if (hit && lv[i] > 1) lv[i] = lv[i] - 1;
      }
    }
    function cast(j, i) { return m[j] >= 0 && p[j] > p[i] && !self.noCast[p[j]]; }
    var out = new Uint8ClampedArray(n * 4);
    for (var k = 0; k < n; k++) {
      if (m[k] >= 0) {
        var c = this.mats[m[k]].ramp[lv[k]];
        if (ix) ix[k] = m[k] * 5 + lv[k] + 1;
        out[k * 4] = c[0]; out[k * 4 + 1] = c[1]; out[k * 4 + 2] = c[2]; out[k * 4 + 3] = 255;
      }
    }
    if (opt.outline !== false) {
      for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
        var q = yy * w + xx;
        if (m[q] >= 0) continue;
        var best = -1, bp = -1;
        var nb = [yy > 0 ? q - w : -1, yy < h - 1 ? q + w : -1, xx > 0 ? q - 1 : -1, xx < w - 1 ? q + 1 : -1];
        for (var t = 0; t < 4; t++) { var j = nb[t]; if (j >= 0 && m[j] >= 0 && p[j] > bp && !this.noLine[p[j]]) { bp = p[j]; best = j; } }
        if (best >= 0) {
          var oc = this.mats[m[best]].ramp[0];
          if (ix) ix[q] = m[best] * 5 + 1;
          out[q * 4] = oc[0]; out[q * 4 + 1] = oc[1]; out[q * 4 + 2] = oc[2]; out[q * 4 + 3] = 255;
        }
      }
      // garis luar di tepi bingkai = piksel keluar frame
      for (var e = 0; e < w; e++) { if (m[e] >= 0 || m[(h - 1) * w + e] >= 0) this.edgeTouch = true; }
      for (var f = 0; f < h; f++) { if (m[f * w] >= 0 || m[f * w + w - 1] >= 0) this.edgeTouch = true; }
    }
    for (var s = 0; s < n; s++) {
      if (out[s * 4 + 3] === 0 && this.gs[s]) { out[s * 4] = SHADOW[0]; out[s * 4 + 1] = SHADOW[1]; out[s * 4 + 2] = SHADOW[2]; out[s * 4 + 3] = this.gs[s]; }
    }
    if (ix) { this.ix = ix; this.ao = ao; }
    return out;
  };

  Canvas.SHADOW = SHADOW;
  SE.Canvas = Canvas;
  SE.Mask = Mask;
})(typeof globalThis !== 'undefined' ? globalThis : this);
