/* Sprite Lab — rt-layers.js
 * Lapisan karakter real-time (class warrior): badan, wajah, rambut sebagai nomor bahan, dan tabel warnanya.
 * Satu bita per piksel: 0 = kosong, selain itu bahan * 5 + tingkat + 1. Dua nilai khusus, hanya di lapisan rambut: DARK = piksel di bawahnya satu
 * tingkat lebih gelap, CLEAR = piksel di bawahnya dikosongkan (topi yang memotong rambut dan kepala; Warrior tidak memakainya).
 * Urutan selalu badan, wajah, rambut: lapisan hanya berisi piksel yang terlihat, jadi pedang dan lengan di depan rambut sudah terpotong.
 * Gerakan tidak didaftar di sini: pose apa pun di RT.WARRIOR langsung bisa dipisah.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine, DARK = 255, CLEAR = 254;
  // wajah = tanda yang sudah ada di preset
  var FACES = { senyum: { smile: true }, tenang: {}, merona: { smile: true, blush: true }, lentik: { smile: true, lashes: true } };

  function wear(P, c) {
    var f = c.face ? FACES[c.face] : P, Q = Object.assign({}, P, { smile: f.smile, blush: f.blush, lashes: f.lashes });
    Q.hair = Object.assign({}, P.hair, c.hair && { style: c.hair }, c.hairColor && { color: c.hairColor });
    if (c.skin) Q.skin = c.skin;
    if (c.eye) Q.eye = c.eye;
    if (c.top) Q.top = Object.assign({}, P.top, { color: c.top });
    return Q;
  }
  function draw(P, at, o) { return SE.renderCharacter(P, Object.assign({ rt: true, index: true }, at, o)); }
  function dark(v) { return (v - 1) % 5 > 1 ? v - 1 : v; }  // aturan AO di Canvas.render

  // at: {pose, dir, frame}. P = tokoh bawaan; badan rebah berputar mengikuti rambut bawaannya
  function body(P, at) { var turn = draw(P, at).turn, r = draw(P, at, { bare: true, turn: turn }); r.turn = turn; return r; }
  function face(P, at, id, b) { return draw(wear(P, { face: id }), at, { bare: 'hair', turn: b.turn }).index.map(function (v, i) { return v === b.index[i] ? 0 : v; }); }
  function hair(P, at, id, b) {
    var r = draw(wear(P, { hair: id }), at, { turn: b.turn }), f = draw(P, at, { bare: 'hair', turn: b.turn });
    return r.index.map(function (v, i) { var u = f.index[i], shade = r.ao[i] && !f.ao[i]; return shade && v === dark(u) ? DARK : v === u ? 0 : v || CLEAR; });
  }
  function compose(b, f, h) { return b.map(function (v, i) { var u = f[i] || v; return h[i] === CLEAR ? 0 : h[i] === DARK ? dark(u) : h[i] || u; }); }

  // warna: tiap pilihan hanya menyebut bahan yang ikut berubah. alis: rambut 'buzz' dan 'hijab' memakai alis lebih gelap daripada rambutnya
  function colors(P) {
    var PAL = SE.PAL, own = SE.characterMats(P);
    function group(key, list, extra) {
      var all = list.map(function (id) { return SE.characterMats(wear(P, Object.assign({}, extra, mk(key, id)))); });
      var moves = own.map(function (_, m) { return m; }).filter(function (m) { return all.some(function (a) { return String(a[m].ramp) !== String(all[0][m].ramp); }); });
      var out = {}; list.forEach(function (id, i) { out[id] = {}; moves.forEach(function (m) { out[id][m] = all[i][m].ramp; }); }); return out;
    }
    function mk(k, v) { var o = {}; o[k] = v; return o; }
    return {
      mats: own.map(function (m) { return m.name; }), base: own.map(function (m) { return m.ramp; }),
      skin: group('skin', Object.keys(PAL.skin)), hair: group('hairColor', Object.keys(PAL.hair)), hairDarkBrow: group('hairColor', Object.keys(PAL.hair), { hair: 'buzz' }),
      eye: group('eye', Object.keys(PAL.eye)), top: group('top', [P.top.color].concat(Object.keys(PAL.cloth)))
    };
  }

  SE.RT.layers = { DARK: DARK, CLEAR: CLEAR, FACES: FACES, DARK_BROW: ['buzz', 'hijab'], wear: wear, body: body, face: face, hair: hair, compose: compose, colors: colors };
})(typeof globalThis !== 'undefined' ? globalThis : this);
