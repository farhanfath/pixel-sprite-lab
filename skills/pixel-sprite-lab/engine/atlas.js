/* Sprite Lab — atlas.js
 * Pengemas sprite sheet + manifest, encoder PNG mandiri (deflate disuntik: zlib Node
 * atau CompressionStream di browser), dan util blit/skala. Tanpa dependency.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  /* ---------- PNG ---------- */
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(buf) { var c = 0xffffffff; for (var i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function u32(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; }
  function chunk(type, data) {
    var t = [type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)];
    var body = new Uint8Array(4 + data.length); body.set(t, 0); body.set(data, 4);
    var out = new Uint8Array(12 + data.length);
    out.set(u32(data.length), 0); out.set(body, 4); out.set(u32(crc32(body)), 8 + data.length);
    return out;
  }
  // deflate: fungsi (Uint8Array) -> Uint8Array zlib stream (mis. require('zlib').deflateSync)
  function encodePNG(w, h, rgba, deflate) {
    var raw = new Uint8Array((w * 4 + 1) * h);
    for (var y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1); }
    var ihdr = new Uint8Array(13); ihdr.set(u32(w), 0); ihdr.set(u32(h), 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    var parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', new Uint8Array(deflate(raw))), chunk('IEND', new Uint8Array(0))];
    var len = parts.reduce(function (s, p) { return s + p.length; }, 0), out = new Uint8Array(len), o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }

  /* ---------- gambar RGBA sederhana ---------- */
  function Image(w, h, bg) {
    this.w = w; this.h = h; this.data = new Uint8ClampedArray(w * h * 4);
    if (bg) for (var i = 0; i < w * h; i++) { this.data[i * 4] = bg[0]; this.data[i * 4 + 1] = bg[1]; this.data[i * 4 + 2] = bg[2]; this.data[i * 4 + 3] = bg[3] == null ? 255 : bg[3]; }
  }
  // tempel dengan alpha blending
  Image.prototype.blit = function (src, sw, sh, dx, dy, scale, flipX) {
    scale = scale || 1;
    for (var y = 0; y < sh * scale; y++) for (var x = 0; x < sw * scale; x++) {
      var sx = Math.floor(x / scale), sy = Math.floor(y / scale);
      if (flipX) sx = sw - 1 - sx;
      var si = (sy * sw + sx) * 4, a = src[si + 3];
      if (!a) continue;
      var tx = dx + x, ty = dy + y;
      if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) continue;
      var di = (ty * this.w + tx) * 4, d = this.data;
      if (a === 255) { d[di] = src[si]; d[di + 1] = src[si + 1]; d[di + 2] = src[si + 2]; d[di + 3] = 255; }
      else {
        var t = a / 255, da = d[di + 3] / 255, oa = t + da * (1 - t);
        for (var c = 0; c < 3; c++) d[di + c] = Math.round((src[si + c] * t + d[di + c] * da * (1 - t)) / (oa || 1));
        d[di + 3] = Math.round(oa * 255);
      }
    }
  };
  Image.prototype.fillRect = function (x, y, w, h, c) {
    for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
      var di = (j * this.w + i) * 4; this.data[di] = c[0]; this.data[di + 1] = c[1]; this.data[di + 2] = c[2]; this.data[di + 3] = c[3] == null ? 255 : c[3];
    }
  };

  // gabungan palet tanpa duplikat (palet = warna yang boleh ada di sheet; dicek oleh selfcheck)
  function mergePalette(a, b) {
    var seen = {}, out = [];
    a.concat(b).forEach(function (c) { var k = c[0] + ',' + c[1] + ',' + c[2]; if (!seen[k]) { seen[k] = 1; out.push(c); } });
    return out;
  }

  // kotak pembatas piksel opak penuh (bayangan tanah semi-transparan tidak ikut): {x,y,w,h} atau null
  function opaqueBox(data, w, h) {
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] === 255) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  /* Satu animasi persis seperti di manifest (rect di baris `row`), plus frame hasil render.
     Frame: {x,y,w,h,duration} + events bila ada (cast/attack busur: release, attack: hit, jump: takeoff/land) + hitbox bila opt.hitbox. */
  function buildAnimation(preset, size, pose, dir, row, opt) {
    var M = SE.METRICS[size], PD = SE.Poses.POSES[pose], renders = [];
    var frames = PD.frames.map(function (dur, f) {
      var r = SE.renderCharacter(preset, { size: size, pose: pose, dir: dir, frame: f });
      renders.push(r);
      var fr = { x: f * M.W, y: (row || 0) * M.H, w: M.W, h: M.H, duration: dur };
      if (opt && opt.hitbox) fr.hitbox = opaqueBox(r.data, r.w, r.h);
      // event 'hit' membawa daerah kena (hitbox) hanya bila diminta, sama seperti hitbox frame
      if (r.events.length) fr.events = r.events.map(function (e) { var c = { type: e.type, x: e.x, y: e.y }; if (opt && opt.hitbox && e.hitbox) c.hitbox = e.hitbox; return c; });
      return fr;
    });
    var anim = { pose: pose, dir: dir, loop: PD.loop, frames: frames };
    if (PD.hold) anim.hold = true;  // ko: tahan frame terakhir, jangan kembali ke idle
    return { anim: anim, renders: renders };
  }

  /* ---------- atlas karakter ----------
   Satu sheet per karakter per ukuran. Baris = pose x arah (urutan POSES x DIRS), kolom = frame.
   Nama animasi: "<pose>_<arah>", mis. "walk_left". Pose baru ditambah di akhir, jadi rect pose lama tidak bergeser. */
  function buildCharacterSheet(preset, size, opt) {
    var M = SE.METRICS[size], poses = SE.Poses.list, dirs = SE.Poses.DIRS;
    var maxF = 0; poses.forEach(function (p) { maxF = Math.max(maxF, SE.Poses.POSES[p].frames.length); });
    var img = new Image(maxF * M.W, poses.length * dirs.length * M.H);
    var anims = {}, row = 0;
    img.palette = [];
    poses.forEach(function (p) {
      dirs.forEach(function (d) {
        var a = buildAnimation(preset, size, p, d, row, opt);
        a.renders.forEach(function (r, f) { img.blit(r.data, r.w, r.h, f * M.W, row * M.H, 1); img.palette = mergePalette(img.palette, r.palette); });
        anims[p + '_' + d] = a.anim;
        row++;
      });
    });
    return { image: img, frameW: M.W, frameH: M.H, anchor: { x: M.cx, y: M.footY + 1 }, animations: anims };
  }

  SE.Atlas = { encodePNG: encodePNG, crc32: crc32, Image: Image, opaqueBox: opaqueBox, buildAnimation: buildAnimation, buildCharacterSheet: buildCharacterSheet, mergePalette: mergePalette };
})(typeof globalThis !== 'undefined' ? globalThis : this);
