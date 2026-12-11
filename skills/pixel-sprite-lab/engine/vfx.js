/* Sprite Lab — vfx.js
 * Efek prosedural dengan kanvas + ramp yang sama dengan karakter:
 *  fireball (proyektil, loop, 4 arah) dan explosion (ledakan, sekali jalan).
 * Warna elemen: 'fire' | 'ice' | 'electric' | 'poison', atau hex sembarang ('#9a6ae0').
 * Vfx.render(effect, {element, size:'L'|'S', dir, frame}) -> {w,h,data,anchor,hitbox,oob}
 * Vfx.buildSheet(element, size, {hitbox}) -> {image, animations} (format sama dengan sheet karakter; hitbox per frame hanya bila diminta).
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  // base = warna api/badan efek (tingkat 3 ramp), core = inti terang
  var ELEMENTS = {
    fire: { base: '#e0704a', core: '#ffd86b' },
    ice: { base: '#4f9ad6', core: '#e4f7ff' },
    electric: { base: '#d9b43a', core: '#fffbe0' },
    poison: { base: '#5f9a3e', core: '#d8f08a' }
  };
  // ukuran frame mengikuti skala karakter: L (32x48) dan S (24x32)
  var EFFECTS = {
    fireball: { frames: [90, 90, 90, 90], loop: true, dirs: true, size: { L: 16, S: 12 } },
    explosion: { frames: [60, 80, 90, 110, 130, 150], loop: false, dirs: false, size: { L: 32, S: 24 } }
  };
  var DV = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

  function element(spec) {
    if (ELEMENTS[spec]) return ELEMENTS[spec];
    if (/^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(spec))) { var b = spec.charAt(0) === '#' ? spec : '#' + spec; return { base: b, core: SE.mixHex(b, '#fff3c4', 0.7) }; }
    throw new Error('unknown element: ' + spec + ' (one of: ' + Object.keys(ELEMENTS).join(', ') + ', or a hex colour)');
  }
  // angka acak deterministik per (frame, i)
  function rnd(f, i) { var x = Math.sin(f * 127.1 + i * 311.7) * 43758.5453; return x - Math.floor(x); }

  function canvasFor(el, w) {
    var E = element(el), cv = new SE.Canvas(w, w);
    cv.def('fx', E.base); cv.def('core', E.core); cv.def('smoke', SE.mixHex(E.base, '#8e8c94', 0.7));
    return cv;
  }
  function circleBox(cx, cy, r) { var x = Math.floor(cx - r), y = Math.floor(cy - r), x1 = Math.ceil(cx + r), y1 = Math.ceil(cy + r); return { x: x, y: y, w: x1 - x, h: y1 - y }; }

  function fireball(cv, k, d, f) {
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

  function render(effect, o) {
    o = o || {};
    var E = EFFECTS[effect]; if (!E) throw new Error('unknown effect: ' + effect);
    var size = o.size || 'L', W = E.size[size]; if (!W) throw new Error('unknown size: ' + size);
    var k = W / E.size.L, f = (o.frame || 0) % E.frames.length, cv = canvasFor(o.element || 'fire', W);
    var dir = o.dir || 'right'; if (E.dirs && !DV[dir]) throw new Error('unknown dir: ' + dir);
    var m = effect === 'fireball' ? fireball(cv, k, DV[dir], f) : explosion(cv, k, f);
    var data = cv.render({ ao: false });
    return { w: W, h: W, data: data, anchor: m.anchor || { x: W / 2, y: W / 2 }, hitbox: m.hitbox || null, oob: cv.oob, edge: !!cv.edgeTouch };
  }

  /* Sheet per elemen per ukuran: baris fireball_down/up/left/right, lalu explosion. Kolom = frame. */
  function buildSheet(el, size, opt) {
    var rows = [];
    Object.keys(EFFECTS).forEach(function (fx) { (EFFECTS[fx].dirs ? SE.Poses.DIRS : [null]).forEach(function (d) { rows.push([fx, d]); }); });
    var W = 0, H = 0;
    rows.forEach(function (r) { var E = EFFECTS[r[0]], s = E.size[size]; W = Math.max(W, s * E.frames.length); H += s; });
    var img = new SE.Atlas.Image(W, H), anims = {}, y = 0;
    rows.forEach(function (row) {
      var fx = row[0], E = EFFECTS[fx], s = E.size[size], frames = [], anchor;
      E.frames.forEach(function (dur, f) {
        var r = render(fx, { element: el, size: size, dir: row[1] || undefined, frame: f });
        img.blit(r.data, r.w, r.h, f * s, y, 1);
        var fr = { x: f * s, y: y, w: s, h: s, duration: dur };
        if (opt && opt.hitbox && r.hitbox) fr.hitbox = r.hitbox;
        frames.push(fr); anchor = r.anchor;
      });
      var a = { effect: fx, loop: E.loop, frameW: s, frameH: s, anchor: anchor, frames: frames };
      if (row[1]) a.dir = row[1];
      anims[row[1] ? fx + '_' + row[1] : fx] = a;
      y += s;
    });
    return { image: img, animations: anims };
  }

  SE.Vfx = { ELEMENTS: ELEMENTS, EFFECTS: EFFECTS, element: element, render: render, buildSheet: buildSheet, list: Object.keys(EFFECTS) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
