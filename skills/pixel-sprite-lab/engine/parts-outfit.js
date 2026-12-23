/* Sprite Lab — parts-outfit.js
 * Atasan (9 model), bawahan (6 model), sepatu (4 model).
 * Atasan dibagi dua fase: base (lapisan dalam) lalu over (jas/rompi/kardigan) agar dasi bisa di antaranya.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  function torsoMask(cv, M, V, cut) {
    var t = M.torso, mk = cv.mask(), r = M.big ? 2 : 1;
    var x = V.side ? M.torsoSide.x : t.x, w = V.side ? M.torsoSide.w : t.w, h = t.h - (cut || 0);
    mk.rrect(x, t.y, w, h - 2, r).rect(x, t.y + 2, w, h - 2);
    return mk;
  }
  function commitTorso(cv, M, V, mat, cut) { return cv.commit(torsoMask(cv, M, V, cut), mat, { hi: 'top', sh: 'br' }); }

  // lipatan kain umum (hanya skala besar)
  function folds(cv, M, V, mat) {
    if (!M.big) return;
    var t = M.torso, b = t.y + t.h - 1;
    if (V.front || V.back) {
      cv.shade(t.x + 2, t.y + 3, -1, mat); cv.shade(t.x + 3, t.y + 4, -1, mat);
      cv.shade(t.x + t.w - 3, t.y + 3, -1, mat);
      cv.shade(t.x + 1, b - 1, -1, mat); cv.shade(t.x + t.w - 3, b - 2, -1, mat); cv.shade(t.x + t.w - 4, b - 1, -1, mat);
    } else {
      cv.shade(M.torsoSide.x + 2, t.y + 4, -1, mat); cv.shade(M.torsoSide.x + 5, b - 2, -1, mat); cv.shade(M.torsoSide.x + 4, b - 1, -1, mat);
    }
  }
  function hemRib(cv, M, V, mat, lvA) {
    var t = M.torso, b = t.y + t.h - 1, x0 = V.side ? M.torsoSide.x : t.x, w = V.side ? M.torsoSide.w : t.w;
    for (var x = x0; x < x0 + w; x++) cv.dot(x, b, mat, (x % 2) ? lvA : lvA - 1, true);
  }

  var TOPS = {
    tee: {
      name: 'Kaos', sleeve: { mat: 'top', cover: 0.42 },
      base: function (cv, M, V) {
        commitTorso(cv, M, V, 'top');
        var t = M.torso, c = M.cx;
        if (V.front) {
          if (M.big) { cv.dot(c - 3, t.y, 'top', 1); cv.dot(c + 2, t.y, 'top', 1); cv.hdots(c - 2, c + 1, t.y + 1, 'top', 2); }
          else { cv.dot(c - 2, t.y, 'top', 2); cv.dot(c + 1, t.y, 'top', 2); }
          // sablon kecil warna aksen
          if (M.big) { cv.hdots(c - 2, c + 1, t.y + 4, 'accent', 3); cv.hdots(c - 1, c, t.y + 5, 'accent', 2); cv.dot(c - 2, t.y + 4, 'accent', 4); }
          else cv.hdots(c - 1, c, t.y + 2, 'accent', 3);
        } else if (V.back) { if (M.big) cv.hdots(c - 2, c + 1, t.y, 'top', 2); }
        else { if (M.big) { cv.dot(M.torsoSide.x, t.y + 4, 'accent', 3); cv.dot(M.torsoSide.x, t.y + 5, 'accent', 2); } }
        folds(cv, M, V, 'top');
      }
    },
    kemeja: {
      name: 'Kemeja', tuck: 1, sleeve: { mat: 'top', cover: 1, cuff: 'top' },
      base: function (cv, M, V) {
        commitTorso(cv, M, V, 'top', 1);
        var t = M.torso, c = M.cx, y = t.y;
        if (V.front) {
          if (M.big) {
            cv.dot(c - 3, y, 'top', 4); cv.dot(c - 3, y + 1, 'top', 3); cv.dot(c - 2, y + 1, 'top', 4); cv.dot(c - 1, y + 2, 'top', 2);
            cv.dot(c + 2, y, 'top', 4); cv.dot(c + 2, y + 1, 'top', 3); cv.dot(c + 1, y + 1, 'top', 4); cv.dot(c, y + 2, 'top', 2);
            cv.dot(c - 4, y, 'top', 1); cv.dot(c + 3, y, 'top', 1);
            cv.vdots(c, y + 3, y + t.h - 2, 'top', 2);
            [y + 4, y + 7].forEach(function (yy) { cv.dot(c, yy, 'top', 4); });
            cv.hdots(c + 2, c + 4, y + 3, 'top', 2); cv.hdots(c + 2, c + 4, y + 5, 'top', 2); cv.dot(c + 3, y + 4, 'top', 4);
          } else {
            cv.dot(c - 2, y, 'top', 4); cv.dot(c + 1, y, 'top', 4);
            cv.vdots(c, y + 1, y + t.h - 3, 'top', 2);
          }
        } else if (V.back) {
          if (M.big) { cv.hdots(c - 3, c + 2, y, 'top', 4); cv.hdots(t.x + 1, t.x + t.w - 2, y + 3, 'top', 2); cv.vdots(c, y + 4, y + 6, 'top', 2); }
          else cv.hdots(c - 2, c + 1, y, 'top', 4);
        } else {
          var sx = M.torsoSide.x;
          cv.dot(sx, y, 'top', 4); cv.dot(sx + 1, y, 'top', 4); cv.dot(sx + 1, y + 1, 'top', 3);
          if (M.big) { cv.vdots(sx + 1, y + 2, y + t.h - 2, 'top', 2); cv.dot(sx + 1, y + 4, 'top', 4); cv.dot(sx + 1, y + 7, 'top', 4); cv.hdots(sx + 3, sx + 4, y + 3, 'top', 2); }
        }
        folds(cv, M, V, 'top');
      }
    },
    batik: {
      name: 'Batik', tuck: 0, sleeve: { mat: 'top', cover: 0.45 },
      base: function (cv, M, V) {
        TOPS.kemeja.base(cv, M, V);
      },
      post: function (cv, M) {
        // motif parang sederhana: garis diagonal + titik isen (dibuat sendiri)
        var step = M.big ? 4 : 3;
        cv.patternMat('top', 'top2', function (x, y, lv) {
          if (lv === 4) return false;
          var d = (x + y) % step;
          if (d === 0) return true;
          return M.big && d === 2 && (x - y + 64) % 8 === 2;
        });
      }
    },
    suit: {
      name: 'Jas', tuck: 1, sleeve: { mat: 'top', cover: 1, cuff: 'shirt' },
      base: function (cv, M, V, P) { commitTorso(cv, M, V, P.inner || 'shirt', 1); },
      over: function (cv, M, V, P) {
        var t = M.torso, c = M.cx, y = t.y, mk = torsoMask(cv, M, V);
        if (V.front) {
          if (M.big) mk.cut().poly([[c - 3.2, y - 0.5], [c + 3.2, y - 0.5], [c + 0.6, y + 7.6], [c - 0.6, y + 7.6]]);
          else mk.cut().poly([[c - 1.6, y - 0.5], [c + 1.6, y - 0.5], [c + 0.25, y + 4.2], [c - 0.25, y + 4.2]]);
          if (M.big) mk.rect(c - 1, y + t.h - 1, 2, 1);
        } else if (V.side) {
          if (M.big) mk.cut().poly([[M.torsoSide.x - 0.5, y - 0.5], [M.torsoSide.x + 2.2, y - 0.5], [M.torsoSide.x - 0.5, y + 6]]);
          else mk.cut().poly([[M.torsoSide.x - 0.5, y - 0.5], [M.torsoSide.x + 1.5, y - 0.5], [M.torsoSide.x - 0.5, y + 3.5]]);
        }
        cv.commit(mk, 'top', { hi: 'top', sh: 'br' });
        if (V.front) {
          if (M.big) {
            // kerah jas (lapel) + kancing + saku dada
            [[c - 4, y + 1], [c - 3, y + 2], [c - 3, y + 3], [c - 2, y + 4], [c - 2, y + 5], [c - 1, y + 6]].forEach(function (p) { cv.dot(p[0], p[1], 'top', 4, true); });
            [[c + 3, y + 1], [c + 2, y + 2], [c + 2, y + 3], [c + 1, y + 4], [c + 1, y + 5], [c, y + 6]].forEach(function (p) { cv.dot(p[0], p[1], 'top', 2, true); });
            cv.dot(c - 5, y + 2, 'top', 1, true); cv.dot(c + 4, y + 2, 'top', 1, true);
            cv.dot(c - 1, y + 8, 'metal', 4, true); cv.dot(c - 1, y + 10, 'metal', 3, true);
            cv.dot(c + 3, y + 3, 'accent', 4, true); cv.dot(c + 4, y + 3, 'accent', 3, true);
            cv.hdots(t.x + 1, t.x + 3, y + 8, 'top', 2, true); cv.hdots(t.x + t.w - 4, t.x + t.w - 2, y + 8, 'top', 2, true);
          } else {
            cv.dot(c - 2, y + 1, 'top', 4, true); cv.dot(c + 1, y + 1, 'top', 2, true);
            cv.dot(c - 1, y + 5, 'metal', 4, true);
          }
        } else if (V.back) {
          if (M.big) { cv.hdots(c - 3, c + 2, y, 'top', 2, true); cv.vdots(c, y + 5, y + t.h - 1, 'top', 2, true); }
        } else {
          var sx = M.torsoSide.x;
          if (M.big) { cv.vdots(sx + 2, y + 1, y + 4, 'top', 4, true); cv.dot(sx, y + 8, 'metal', 4, true); cv.hdots(sx + 3, sx + 5, y + 8, 'top', 2, true); }
          else cv.dot(sx + 1, y + 1, 'top', 4, true);
        }
        folds(cv, M, V, 'top');
      }
    },
    hoodie: {
      name: 'Hoodie', sleeve: { mat: 'top', cover: 1, cuff: 'top' },
      base: function (cv, M, V) {
        commitTorso(cv, M, V, 'top');
        var t = M.torso, c = M.cx, y = t.y;
        if (V.front) {
          if (M.big) {
            var p = cv.mask().rrect(c - 4, y + 6, 8, 4, 1);
            cv.commit(p, 'top', { hi: 'top', sh: 'b', cast: false });
            cv.vdots(c - 4, y + 7, y + 9, 'top', 1, true); cv.vdots(c + 3, y + 7, y + 9, 'top', 1, true);
          } else cv.hdots(c - 2, c + 1, y + 4, 'top', 2, true);
          hemRib(cv, M, V, 'top', 2);
        } else if (V.back) {
          hemRib(cv, M, V, 'top', 2);
        } else {
          if (M.big) { cv.hdots(M.torsoSide.x + 1, M.torsoSide.x + 4, y + 6, 'top', 2, true); cv.dot(M.torsoSide.x + 4, y + 7, 'top', 2, true); }
          hemRib(cv, M, V, 'top', 2);
        }
        folds(cv, M, V, 'top');
      },
      neck: function (cv, M, V) {
        // tudung di belakang leher
        var t = M.torso, c = M.cx, y = t.y, mk = cv.mask();
        if (V.front) { if (M.big) mk.rrect(c - 5, y - 3, 10, 5, 2); else mk.rrect(c - 3, y - 2, 6, 3, 1); }
        else if (V.back) { if (M.big) mk.rrect(c - 4, y - 2, 8, 7, 3); else mk.rrect(c - 3, y - 1, 6, 4, 1); }
        else { if (M.big) mk.rrect(c + 1, y - 3, 5, 7, 2); else mk.rrect(c + 1, y - 2, 3, 4, 1); }
        cv.commit(mk, 'top', { hi: 'top', sh: 'br' });
        if (V.back && M.big) { cv.vdots(c - 1, y, y + 2, 'top', 2, true); cv.vdots(c, y, y + 2, 'top', 1, true); }
      },
      outer: function (cv, M, V) {
        var t = M.torso, c = M.cx, y = t.y;
        if (V.front) {
          if (M.big) { cv.vdots(c - 2, y + 1, y + 4, 'top2', 4); cv.vdots(c + 1, y + 1, y + 3, 'top2', 4); cv.dot(c - 2, y + 5, 'top2', 2); cv.dot(c + 1, y + 4, 'top2', 2); }
          else { cv.dot(c - 1, y + 1, 'top2', 4); cv.dot(c, y + 1, 'top2', 4); }
        } else if (V.side && M.big) { cv.vdots(M.torsoSide.x, y + 1, y + 4, 'top2', 4); }
      }
    },
    cardigan: {
      name: 'Kardigan', sleeve: { mat: 'top', cover: 1, cuff: 'top' },
      base: function (cv, M, V) { commitTorso(cv, M, V, 'top2'); if (M.big && V.front) { cv.hdots(M.cx - 1, M.cx, M.torso.y + 1, 'top2', 2); } },
      over: function (cv, M, V) {
        var t = M.torso, c = M.cx, y = t.y, mk = torsoMask(cv, M, V);
        if (V.front) {
          if (M.big) mk.cut().poly([[c - 2.5, y - 0.5], [c + 2.5, y - 0.5], [c + 1.5, y + t.h + 1], [c - 1.5, y + t.h + 1]]);
          else mk.cut().poly([[c - 1.5, y - 0.5], [c + 1.5, y - 0.5], [c + 1, y + t.h + 1], [c - 1, y + t.h + 1]]);
        } else if (V.side) mk.cut().rect(M.torsoSide.x, y, 1, t.h);
        cv.commit(mk, 'top', { hi: 'top', sh: 'br' });
        if (V.front) {
          var lx = M.big ? c - 3 : c - 2, rx = M.big ? c + 2 : c + 1;
          for (var yy = y + 1; yy < y + t.h; yy++) { cv.dot(lx, yy, 'top', 4, true); cv.dot(rx, yy, 'top', 4, true); }
          if (M.big) {
            [y + 4, y + 7, y + 10].forEach(function (yy) { cv.dot(lx, yy, 'top', 1, true); });
            cv.hdots(t.x + 1, t.x + 2, y + 8, 'top', 2, true); cv.hdots(t.x + t.w - 3, t.x + t.w - 2, y + 8, 'top', 2, true);
          } else cv.dot(lx, y + 3, 'top', 1, true);
        } else if (V.side) {
          cv.vdots(M.torsoSide.x + 1, y + 1, y + t.h - 1, 'top', 4, true);
          if (M.big) [y + 4, y + 7].forEach(function (yy) { cv.dot(M.torsoSide.x + 1, yy, 'top', 1, true); });
        }
        hemRib(cv, M, V, 'top', 2);
        folds(cv, M, V, 'top');
      }
    },
    vest: {
      name: 'Rompi', tuck: 1, sleeve: { mat: 'shirt', cover: 1, cuff: 'shirt' },
      base: function (cv, M, V) { commitTorso(cv, M, V, 'shirt', 1); },
      over: function (cv, M, V) {
        var t = M.torso, c = M.cx, y = t.y, mk = torsoMask(cv, M, V, 1);
        if (V.front) {
          if (M.big) mk.cut().poly([[c - 3.4, y - 0.5], [c + 3.4, y - 0.5], [c + 0.5, y + 5.6], [c - 0.5, y + 5.6]]);
          else mk.cut().poly([[c - 1.8, y - 0.5], [c + 1.8, y - 0.5], [c + 0.25, y + 3.2], [c - 0.25, y + 3.2]]);
          mk.add().rect(c - (M.big ? 2 : 1), y + t.h - 1, M.big ? 4 : 2, 1);
        } else if (V.side) {
          mk.cut().poly([[M.torsoSide.x - 0.5, y - 0.5], [M.torsoSide.x + 2.5, y - 0.5], [M.torsoSide.x - 0.5, y + 5]]);
        }
        cv.commit(mk, 'top', { hi: 'top', sh: 'br' });
        if (V.front) {
          if (M.big) { [y + 6, y + 8, y + 10].forEach(function (yy) { cv.dot(c, yy, 'metal', 4, true); }); cv.hdots(t.x + 1, t.x + 2, y + 7, 'top', 2, true); cv.hdots(t.x + t.w - 3, t.x + t.w - 2, y + 7, 'top', 2, true); }
          else cv.dot(c, y + 4, 'metal', 4, true);
        } else if (V.back && M.big) { cv.hdots(c - 2, c + 1, y + 7, 'top', 1, true); cv.dot(c - 1, y + 7, 'metal', 4, true); }
        folds(cv, M, V, 'top');
      }
    },
    jacket: {
      name: 'Jaket bomber', sleeve: { mat: 'top', cover: 1, cuff: 'top2' },
      base: function (cv, M, V) {
        commitTorso(cv, M, V, 'top');
        var t = M.torso, c = M.cx, y = t.y;
        if (V.front) {
          if (M.big) {
            cv.vdots(c, y + 2, y + t.h - 2, 'top', 1, true); cv.dot(c, y + 3, 'metal', 4, true);
            cv.hdots(c + 2, c + 3, y + 3, 'accent', 3, true); cv.dot(c + 2, y + 4, 'accent', 2, true); cv.dot(c + 3, y + 4, 'accent', 4, true);
            cv.dot(t.x + 2, y + 7, 'top', 2, true); cv.dot(t.x + 3, y + 8, 'top', 2, true); cv.dot(t.x + t.w - 3, y + 7, 'top', 2, true); cv.dot(t.x + t.w - 4, y + 8, 'top', 2, true);
          } else { cv.vdots(c, y + 1, y + t.h - 2, 'top', 1, true); cv.dot(c + 2, y + 2, 'accent', 3, true); }
        } else if (V.side) {
          if (M.big) cv.vdots(M.torsoSide.x, y + 2, y + t.h - 2, 'top', 1, true);
        } else if (V.back && M.big) { cv.hdots(c - 3, c + 2, y + 4, 'accent', 3, true); }
        hemRib(cv, M, V, 'top2', 3);
        folds(cv, M, V, 'top');
      },
      neck: function (cv, M, V) {
        var t = M.torso, c = M.cx, y = t.y, mk = cv.mask();
        if (V.side) { if (M.big) mk.rect(c - 2, y - 1, 6, 2); else mk.rect(c - 1, y - 1, 4, 1); }
        else { if (M.big) mk.rrect(c - 4, y - 2, 8, 3, 1); else mk.rect(c - 2, y - 1, 4, 1); }
        cv.commit(mk, 'top2', { hi: 'top', sh: 'br' });
      }
    }
  };

  /* flanel: kotak buffalo top (merah) x top2 (hitam), blok 2 px. Diukur dari badan (y - rig.body) supaya pola
     ikut naik-turun napas, bukan diam di layar; W genap jadi mirror arah kanan tetap sejajar blok. */
  function buffalo(cv, M, V, rig) {
    var oy = rig ? rig.body : 0;
    cv.patternMat('top', 'top2', function (x, y) { return ((x >> 1) + ((y - oy + 64) >> 1)) % 2 === 1; });
    // kilau di kotak hitam jadi abu kusam: turunkan satu tingkat
    var b = cv.mi('top2');
    for (var i = 0; i < cv.m.length; i++) if (cv.m[i] === b && cv.l[i] === 4) cv.l[i] = 3;
  }
  TOPS.flannel = {
    // top.open (bawaan true): terbuka di atas kaos (warna top.shirt); false = dikancing
    name: 'Flanel kotak', sleeve: { mat: 'top', cover: 1, cuff: 'top' },
    base: function (cv, M, V) {
      commitTorso(cv, M, V, 'shirt');
      if (V.front) { var c = M.cx, y = M.torso.y; if (M.big) { cv.hdots(c - 2, c + 1, y, 'shirt', 1); cv.hdots(c - 1, c, y + 1, 'shirt', 2); } else cv.hdots(c - 1, c, y, 'shirt', 1); }
    },
    over: function (cv, M, V, P) {
      var t = M.torso, c = M.cx, y = t.y, open = P.open !== false, big = M.big, mk = torsoMask(cv, M, V);
      if (V.front && open) {
        if (big) mk.cut().poly([[c - 3.5, y - 0.5], [c + 3.5, y - 0.5], [c + 2, y + t.h + 1], [c - 2, y + t.h + 1]]);
        else mk.cut().poly([[c - 2, y - 0.5], [c + 2, y - 0.5], [c + 1, y + t.h + 1], [c - 1, y + t.h + 1]]);
      } else if (V.side && open) mk.cut().rect(M.torsoSide.x, y, 1, t.h);
      cv.commit(mk, 'top', { hi: 'top', sh: 'br' });
      if (V.front) {
        if (open) {
          // tepi bukaan terang + kerah terlipat keluar
          var lx = big ? c - 4 : c - 3, rx = big ? c + 3 : c + 2;
          for (var yy = y + (big ? 3 : 2); yy < y + t.h; yy++) { cv.dot(lx + (big && yy > y + 6 ? 1 : 0), yy, 'top', 4, true); cv.dot(rx - (big && yy > y + 6 ? 1 : 0), yy, 'top', 2, true); }
          if (big) {
            [[c - 5, y], [c - 4, y + 1], [c - 4, y + 2], [c - 5, y + 1]].forEach(function (p) { cv.dot(p[0], p[1], 'top', 4, true); });
            [[c + 4, y], [c + 3, y + 1], [c + 3, y + 2], [c + 4, y + 1]].forEach(function (p) { cv.dot(p[0], p[1], 'top', 2, true); });
            cv.dot(c - 6, y + 2, 'top', 1, true); cv.dot(c + 5, y + 2, 'top', 1, true);
          } else { cv.dot(c - 3, y, 'top', 4, true); cv.dot(c + 2, y, 'top', 2, true); }
        } else {
          // kerah kemeja + plaket kancing
          if (big) {
            cv.dot(c - 3, y, 'top', 4); cv.dot(c - 3, y + 1, 'top', 3); cv.dot(c - 2, y + 1, 'top', 4); cv.dot(c - 1, y + 2, 'top', 2);
            cv.dot(c + 2, y, 'top', 4); cv.dot(c + 2, y + 1, 'top', 3); cv.dot(c + 1, y + 1, 'top', 4); cv.dot(c, y + 2, 'top', 2);
            cv.hdots(c - 1, c, y, 'shirt', 1);
            cv.vdots(c, y + 3, y + t.h - 1, 'top', 1, true);
            [y + 4, y + 7, y + 10].forEach(function (yy) { cv.dot(c, yy, 'white', 2, true); });
          } else { cv.dot(c - 2, y, 'top', 4); cv.dot(c + 1, y, 'top', 4); cv.vdots(c, y + 1, y + t.h - 1, 'top', 1, true); }
        }
      } else if (V.back) {
        if (big) { cv.hdots(c - 4, c + 3, y, 'top', 4, true); cv.hdots(t.x + 1, t.x + t.w - 2, y + 3, 'top', 2, true); }
        else cv.hdots(c - 2, c + 1, y, 'top', 4, true);
      } else {
        var sx = M.torsoSide.x;
        cv.dot(sx + 1, y, 'top', 4, true); cv.dot(sx + 2, y, 'top', 4, true);
        if (big) cv.vdots(sx + 1, y + 1, y + t.h - 1, 'top', open ? 4 : 1, true);
      }
      folds(cv, M, V, 'top');
    },
    post: function (cv, M, V, rig) {
      buffalo(cv, M, V, rig);
    }
  };

  /* ---------- bawahan ---------- */
  function drawLegs(cv, M, rig, mat, endLift) {
    var legs = rig.legs.slice().sort(function (a, b) { return (a.z === 'far' ? 0 : 1) - (b.z === 'far' ? 0 : 1); });
    legs.forEach(function (lg) {
      var p = lg.pts.map(function (q) { return q.slice(); });
      var last = p[p.length - 1];
      last[1] = lg.foot[1] - Math.max(endLift || 0, M.big ? 2 : 1);  // ujung bulat kaki tidak boleh lewat sol
      var mk = cv.mask().path(p, M.legW);
      lg.pid = cv.commit(mk, mat, { hi: lg.thigh ? 'tl' : 'l', sh: 'br', dl: lg.dl || 0 });
      if (rig.onLeg) rig.onLeg(lg);
    });
    return legs;
  }
  function pelvis(cv, M, V, rig, mat) {
    var t = M.torso, mk = cv.mask(), y = M.hipY + rig.hipDy;
    if (V.side) mk.rrect(M.torsoSide.x, y, M.torsoSide.w, M.hipH, 1);
    else mk.rrect(t.x, y, t.w, M.hipH, 1);
    cv.commit(mk, mat, { hi: 'top', sh: 'br' });
    return y;
  }
  function belt(cv, M, V, y) {
    var t = M.torso;
    if (V.side) { cv.hdots(M.torsoSide.x, M.torsoSide.x + M.torsoSide.w - 1, y, 'belt', 2, true); return; }
    cv.hdots(t.x, t.x + t.w - 1, y, 'belt', 2, true);
    if (V.front) { cv.dot(M.cx - 1, y, 'metal', 4, true); cv.dot(M.cx, y, 'metal', 3, true); }
  }
  function legDetail(cv, M, V, rig, fn) { rig.legs.forEach(function (lg) { fn(lg); }); }

  var BOTTOMS = {
    slacks: {
      name: 'Celana bahan',
      draw: function (cv, M, V, rig, sh) {
        drawLegs(cv, M, rig, 'pants', sh - 1);
        var y = pelvis(cv, M, V, rig, 'pants');
        if (M.big && !rig.sit) legDetail(cv, M, V, rig, function (lg) {
          if (lg.z === 'far' || lg.pts.length > 2) return;
          var x = lg.foot[0], y0 = M.hipY + 4 + rig.hipDy;
          if (!V.side) for (var yy = y0; yy < lg.foot[1] - sh; yy++) cv.dot(Math.floor(x), yy, 'pants', 4, true);
        });
        return y;
      }, belt: true
    },
    jeans: {
      name: 'Jeans',
      draw: function (cv, M, V, rig, sh) {
        var legs = drawLegs(cv, M, rig, 'pants', sh - 1);
        var y = pelvis(cv, M, V, rig, 'pants');
        var t = M.torso;
        if (M.big) {
          legs.forEach(function (lg) {
            var x = lg.foot[0], yb = lg.foot[1] - sh;
            var ox = V.side ? x + 2 : (x < M.cx ? x - 2 : x + 1);
            if (!rig.sit) for (var yy = M.hipY + 4 + rig.hipDy; yy < yb; yy += 2) cv.dot(Math.floor(ox), yy, 'pants', 4, true);
            cv.hdots(Math.floor(x) - 2, Math.floor(x) + 2, yb, 'pants', 4, true);
          });
          if (V.front) { cv.dot(t.x + 2, y + 1, 'pants', 1, true); cv.dot(t.x + 3, y + 2, 'pants', 1, true); cv.dot(t.x + t.w - 3, y + 1, 'pants', 1, true); cv.dot(t.x + t.w - 4, y + 2, 'pants', 1, true); }
          if (V.back) { cv.hdots(t.x + 2, t.x + 4, y + 2, 'pants', 2, true); cv.hdots(t.x + t.w - 5, t.x + t.w - 3, y + 2, 'pants', 2, true); }
        }
        return y;
      }, belt: true
    },
    cargo: {
      name: 'Celana kargo',
      draw: function (cv, M, V, rig, sh) {
        var legs = drawLegs(cv, M, rig, 'pants', sh - 1);
        var y = pelvis(cv, M, V, rig, 'pants');
        if (!rig.sit) legs.forEach(function (lg) {
          if (lg.pts.length > 2) return;
          var x = Math.floor(lg.foot[0]), py = M.hipY + rig.hipDy + (M.big ? 5 : 3);
          var px = V.side ? x : (x < M.cx ? x - (M.big ? 2 : 1) : x + (M.big ? 1 : 0));
          if (lg.z === 'far') return;
          if (M.big) { cv.hdots(px, px + 1, py, 'pants', 4, true); cv.dot(px, py + 1, 'pants', 2, true); cv.dot(px + 1, py + 1, 'pants', 2, true); cv.hdots(px, px + 1, py + 2, 'pants', 1, true); }
          else cv.dot(px, py, 'pants', 2, true);
        });
        return y;
      }, belt: true
    },
    skirt: {
      name: 'Rok selutut', legMat: 'leg',
      draw: function (cv, M, V, rig, sh) { drawLegs(cv, M, rig, 'leg', sh - 1); return M.hipY + rig.hipDy; },
      over: function (cv, M, V, rig) { skirtShape(cv, M, V, rig, M.big ? 6.5 : 4.5); }
    },
    longskirt: {
      name: 'Rok panjang', legMat: 'leg',
      draw: function (cv, M, V, rig, sh) { drawLegs(cv, M, rig, 'leg', sh - 1); return M.hipY + rig.hipDy; },
      over: function (cv, M, V, rig) { skirtShape(cv, M, V, rig, M.footY - M.hipY - (M.big ? 1.5 : 0.5) - rig.hipDy); }  // hipDy: duduk, berlutut (ko), jongkok (jump)
    },
    shorts: {
      name: 'Celana pendek', legMat: 'leg',
      draw: function (cv, M, V, rig, sh) {
        var legs = drawLegs(cv, M, rig, 'leg', sh - 1);
        legs.forEach(function (lg) {
          var p = lg.pts.slice(0, 2), a = p[0], b = p[1], f = M.big ? 0.42 : 0.4;
          if (lg.pts.length === 3 && lg.thigh) b = p[1]; else b = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
          cv.commit(cv.mask().seg(a[0], a[1], b[0], b[1], M.legW + 0.4), 'pants', { hi: 'l', dl: lg.dl || 0 });
        });
        return pelvis(cv, M, V, rig, 'pants');
      }
    }
  };
  function skirtShape(cv, M, V, rig, len, mat) {
    mat = mat || 'pants';
    var t = M.torso, y = M.hipY + rig.hipDy, mk = cv.mask(), fl = M.big ? 1.6 : 1;
    var x0 = V.side ? M.torsoSide.x : t.x, w = V.side ? M.torsoSide.w : t.w;
    var long = len > (M.big ? 7 : 5);
    if (rig.sit) {
      if (V.side) {
        // rok menutup paha ke depan (dan tulang kering bila rok panjang)
        var kn = rig.legs[rig.legs.length - 1].pts[1], th = M.big ? 5 : 3;
        mk.poly([[x0 + w, y], [x0, y], [kn[0] - (M.big ? 3 : 2), y + 1], [kn[0] - (M.big ? 3 : 2), y + th + 0.5], [x0 + w, y + th + 0.5]]);
        if (long) mk.rect(Math.round(kn[0] - (M.big ? 3 : 2)), y + th - 1, M.big ? 6 : 4, M.footY - y - th - (M.big ? 1 : 0));
        cv.commit(mk, mat, { hi: 'top', sh: 'br' });
        return;
      }
      len = long ? M.footY - y - (M.big ? 1.5 : 0.5) : Math.min(len, M.big ? 5 : 3);
    }
    var sway = 0;
    if (V.side && rig.legs.length) { var nl = rig.legs[rig.legs.length - 1]; sway = (nl.foot[0] - M.legSideX) * 0.25; }
    mk.poly([[x0, y], [x0 + w, y], [x0 + w + fl + sway, y + len], [x0 - fl + sway, y + len]]);
    cv.commit(mk, mat, { hi: 'top', sh: 'br' });
    if (M.big) {
      var xs = V.side ? [x0 + 2, x0 + 5] : [x0 + 3, x0 + 6, x0 + 9];
      xs.forEach(function (x) { for (var yy = y + 2; yy < y + len - 1; yy++) cv.dot(x + Math.round((yy - y) * 0.12 * (x < M.cx ? -1 : 1)), yy, mat, 2, true); });
    }
  }

  /* ---------- sepatu ---------- */
  var SHOES = {
    sneakers: { name: 'Sneakers', h: { L: 3, S: 2 } },
    formal: { name: 'Pantofel', h: { L: 3, S: 2 } },
    boots: { name: 'Bot', h: { L: 5, S: 3 } },
    flats: { name: 'Flat', h: { L: 2, S: 2 } }
  };
  function drawShoe(cv, M, V, lg, style) {
    var S = SHOES[style]; if (!S) throw new Error('unknown shoes.style: ' + style);
    var sh = S.h[M.id];
    var fx = lg.foot[0], fy = Math.round(lg.foot[1]), mk = cv.mask(), sx, w;
    if (V.side) { w = M.big ? 7 : 5; sx = Math.round(fx - (M.big ? 4.5 : 3.5)); }
    else { w = M.shoeW; sx = Math.round(fx - w / 2 + (fx < M.cx ? -0.5 : 0.5)); }
    var top = fy - sh + 1, dl = lg.dl || 0;
    mk.rrect(sx, top, w, sh, M.big ? 1 : (sh > 2 ? 1 : 0));
    if (V.side && sh > 2) { mk.cut().rect(sx, top, 2, sh - (M.big ? 2 : 1)); mk.add(); }
    cv.commit(mk, 'shoe', { hi: 'tl', sh: 'br', dl: dl });
    var solMat = style === 'sneakers' ? 'sole' : 'shoe', solLv = style === 'sneakers' ? 3 : 1;
    cv.hdots(sx, sx + w - 1, fy, solMat, solLv + dl, true);
    if (style === 'sneakers' && M.big) { var lx = V.side ? sx + 3 : sx + 2; cv.dot(lx, top, 'sole', Math.min(4, 4 + dl), true); cv.dot(lx + 1, top, 'sole', 3 + dl, true); }
    if (style === 'formal') cv.dot(sx + 1, top + (M.big ? 1 : 0), 'shoe', 4, true);
    if (style === 'boots') cv.hdots(sx + (V.side ? 2 : 0), sx + w - 1, top, 'shoe', 4 + dl, true);
  }

  SE.Outfit = {
    tops: TOPS, bottoms: BOTTOMS, shoes: SHOES, drawShoe: drawShoe,
    shoeH: function (style, M) { return SHOES[style].h[M.id]; },
    belt: belt, skirtShape: skirtShape
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
