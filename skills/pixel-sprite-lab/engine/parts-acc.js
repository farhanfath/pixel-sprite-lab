/* Sprite Lab — parts-acc.js
 * Aksesori (14) + properti pegangan (buku, tablet, papan klip).
 * Tiap aksesori menempel di satu lapisan urutan gambar:
 *  behind (di belakang tubuh) | inner (di antara kemeja & jas) | outer (di atas baju) |
 *  mid (punggung, sebelum lengan) | neck (sebelum kepala) | arms (sesudah lengan) | head (sesudah rambut)
 * Asimetri: mik headset & jam tangan selalu di sisi KIRI tokoh; saat menghadap kanan
 * (mirror) mik ada di sisi jauh, jadi hanya ujungnya yang tampak.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  // bingkai lensa: sisi atas paling gelap, sisi lain lebih terang agar mata tetap terbaca
  function frameBox(cv, x, y, w, h, round, lv, open) {
    for (var i = 0; i < w; i++) for (var j = 0; j < h; j++) {
      var edge = i === 0 || j === 0 || i === w - 1 || j === h - 1;
      if (!edge) continue;
      var corner = (i === 0 || i === w - 1) && (j === 0 || j === h - 1);
      if (round && corner) continue;
      if (open && j === h - 1) continue;
      // skala kecil: bingkai logam terang, supaya mata 2 px tidak tenggelam jadi "kacamata hitam"
      if (open) cv.dot(x + i, y + j, 'metal', j === 0 ? 3 : 2);
      else cv.dot(x + i, y + j, 'frame', j === 0 ? lv : lv + 1);
    }
  }

  var ACC = {
    glasses: {
      name: 'Kacamata kotak', layer: 'head',
      draw: function (cv, M, V) { glasses(cv, M, V, false); }
    },
    roundGlasses: {
      name: 'Kacamata bulat', layer: 'head',
      draw: function (cv, M, V) { glasses(cv, M, V, true); }
    },
    headset: {
      name: 'Headset + mik', layer: 'head',
      draw: function (cv, M, V) {
        var big = M.big, mk = cv.mask();
        if (!V.side) {
          if (big) mk.path([[7.5, 13], [7.4, 8], [10, 4.6], [16, 3.4], [22, 4.6], [24.6, 8], [24.5, 13]], 1.4);
          else mk.path([[5.5, 9], [5.6, 5], [8, 2.7], [12, 2.1], [16, 2.7], [18.4, 5], [18.5, 9]], 1.1);
          cv.commit(mk, 'gear', { hi: 'top', sh: 'br' });
          var cups = cv.mask();
          if (big) cups.rrect(5, 11, 3, 6, 1).rrect(24, 11, 3, 6, 1); else cups.rect(4, 8, 2, 3).rect(18, 8, 2, 3);
          cv.commit(cups, 'gear', { hi: 'tl', sh: 'br' });
          if (big) { cv.vdots(V.back ? 7 : 7, 12, 15, 'accent', 3); cv.vdots(24, 12, 15, 'accent', 3); }
          else { cv.dot(5, 9, 'accent', 3); cv.dot(18, 9, 'accent', 3); }
          // mik di sisi kiri tokoh: kanan layar saat tampak depan, kiri layar saat tampak belakang
          if (V.front) {
            var mic = cv.mask();
            if (big) mic.path([[25.5, 16.5], [24.5, 19], [20.5, 19.5]], 1.1); else mic.path([[19, 10.5], [18, 12.5], [15, 12.8]], 1);
            cv.commit(mic, 'gear', { lv: 2, cast: false });
            if (big) { cv.dot(19, 19, 'gear', 1); cv.dot(20, 19, 'accent', 3); } else cv.dot(14, 12, 'gear', 1);
          } else if (big) cv.dot(6, 17, 'gear', 2); else cv.dot(4, 11, 'gear', 2);
          return;
        }
        if (big) mk.path([[16.6, 12], [16.1, 7], [16.8, 3.6]], 1.4); else mk.path([[12.5, 8], [12.2, 4.5], [12.6, 2.1]], 1.1);
        cv.commit(mk, 'gear', { hi: 'tl', sh: 'br' });
        var cup = cv.mask();
        if (big) cup.rrect(15, 11, 4, 6, 1); else cup.rect(11, 8, 3, 3);
        cv.commit(cup, 'gear', { hi: 'tl', sh: 'br' });
        if (big) { cv.dot(16, 13, 'accent', 4); cv.dot(17, 14, 'accent', 3); } else cv.dot(12, 9, 'accent', 3);
        if (!V.flip) {
          var b = cv.mask();
          if (big) b.path([[15.5, 16.5], [12.5, 19], [9.5, 19.5]], 1.1); else b.path([[11, 10.5], [9, 12.4], [7, 12.8]], 1);
          cv.commit(b, 'gear', { lv: 2, cast: false });
          if (big) { cv.dot(8, 19, 'gear', 1); cv.dot(9, 19, 'accent', 3); } else cv.dot(6, 12, 'gear', 1);
        } else {
          // mik di sisi jauh: hanya ujungnya terlihat di depan mulut
          if (big) { cv.dot(8, 19, 'gear', 1); cv.dot(9, 19, 'gear', 2); } else cv.dot(6, 12, 'gear', 1);
        }
      }
    },
    beanie: {
      name: 'Kupluk', layer: 'head',
      draw: function (cv, M, V) {
        var big = M.big, mk = cv.mask(), cx = V.side ? M.cx + (big ? 0.8 : 0.5) : M.cx;
        if (big) { mk.ell(cx, 11, 9.4, 7.9); mk.clipY(-9, 9); }
        else { mk.ell(cx, 7.6, 7.1, 5.6); mk.clipY(-9, 6); }
        cv.commit(mk, 'hat', { hi: 'tl', sh: 'br' });
        var band = cv.mask();
        if (big) band.rrect(7, 8, 18 + (V.side ? 1 : 0), 3, 1); else band.rect(5, 5, 14, 2);
        cv.commit(band, 'hat', { hi: 'top', sh: 'b' });
        var y0 = big ? 8 : 5, y1 = big ? 10 : 6;
        for (var x = 4; x < M.W - 4; x++) for (var y = y0; y <= y1; y++) if (x % 2 === 0) cv.shade(x, y, -1, 'hat');
        if (big) { cv.dot(cx - 4, 5, 'hat', 4, true); cv.dot(cx - 3, 4, 'hat', 4, true); }
      }
    },
    cap: {
      name: 'Topi', layer: 'head',
      draw: function (cv, M, V) {
        var big = M.big, mk = cv.mask(), cx = V.side ? M.cx + (big ? 1 : 0.5) : M.cx;
        if (big) { mk.ell(cx, 10.6, 8.9, 6.9); mk.clipY(-9, 9); }
        else { mk.ell(cx, 7.2, 6.8, 5); mk.clipY(-9, 6); }
        if (V.back) { mk.cut(); if (big) mk.rect(15, 8, 2, 2); else mk.rect(11, 6, 2, 1); mk.add(); }
        cv.commit(mk, 'hat', { hi: 'tl', sh: 'br' });
        if (!V.back) {
          var br = cv.mask();
          if (V.front) { if (big) br.ell(16, 10.3, 9.6, 1.9); else br.ell(12, 6.9, 7.2, 1.3); }
          else { if (big) br.rrect(2, 9, 10, 2, 1); else br.rect(2, 6, 6, 1); }
          cv.commit(br, 'hat', { hi: 'top', sh: 'b' });
          // bayangan pinggiran topi di dahi
          var sy = big ? 11 : 8;
          if (V.front) for (var x = M.head.x; x < M.head.x + M.head.w; x++) cv.shade(x, sy, -1);
          else for (var x2 = M.head.x - 1; x2 < M.head.x + 6; x2++) cv.shade(x2, sy, -1);
          if (V.front) { if (big) { cv.hdots(15, 16, 6, 'accent', 3, true); cv.dot(15, 7, 'accent', 4, true); } else cv.dot(11, 4, 'accent', 3, true); }
          else if (big) cv.dot(13, 6, 'accent', 3, true);
        }
        if (big) cv.dot(cx - 0.5, 3, 'hat', 4, true);
      }
    },
    tie: {
      name: 'Dasi', layer: 'inner',
      draw: function (cv, M, V) {
        var c = M.cx, t = M.torso, mk = cv.mask();
        if (V.front) {
          if (M.big) { mk.rect(c - 1, t.y + 1, 2, 2); mk.poly([[c - 1.3, t.y + 3], [c + 1.3, t.y + 3], [c + 1.7, t.y + 9], [c, t.y + 10.6], [c - 1.7, t.y + 9]]); }
          else { mk.rect(c - 1, t.y + 1, 2, 1); mk.poly([[c - 1.3, t.y + 2], [c + 1.3, t.y + 2], [c + 1.3, t.y + 4.5], [c, t.y + 5.5], [c - 1.3, t.y + 4.5]]); }
          cv.commit(mk, 'tie', { hi: 'l', sh: 'br' });
          if (M.big) [[c - 1, t.y + 4], [c, t.y + 5], [c - 1, t.y + 7], [c, t.y + 8]].forEach(function (p) { cv.shade(p[0], p[1], 1, 'tie'); });
        } else if (V.side) {
          var x = M.torsoSide.x;
          if (M.big) cv.vdots(x, t.y + 1, t.y + 6, 'tie', 3); else cv.vdots(x, t.y + 1, t.y + 3, 'tie', 3);
        }
      }
    },
    lanyard: {
      name: 'Tali ID', layer: 'outer',
      draw: function (cv, M, V) {
        var c = M.cx, t = M.torso, big = M.big;
        if (V.front) {
          var s = cv.mask();
          if (big) s.seg(c - 3.5, t.y + 0.2, c - 0.8, t.y + 6.5, 1).seg(c + 3.5, t.y + 0.2, c + 0.8, t.y + 6.5, 1);
          else s.seg(c - 2.5, t.y + 0.2, c - 0.6, t.y + 3, 1).seg(c + 2.5, t.y + 0.2, c + 0.6, t.y + 3, 1);
          cv.commit(s, 'accent', { lv: 3, cast: false });
          var b = cv.mask();
          if (big) b.rect(c - 2, t.y + 6, 4, 4); else b.rect(c - 1, t.y + 3, 2, 2);
          cv.commit(b, 'paper', { hi: 'tl', sh: 'br' });
          if (big) { cv.hdots(c - 2, c + 1, t.y + 6, 'accent', 2); cv.dot(c - 1, t.y + 8, 'eye', 2); cv.dot(c, t.y + 8, 'paper', 2); cv.dot(c, t.y + 9, 'paper', 2); }
          else cv.dot(c - 1, t.y + 3, 'accent', 2);
        } else if (V.side) {
          var x = M.torsoSide.x, s2 = cv.mask();
          if (big) s2.seg(x + 2.5, t.y, x + 0.8, t.y + 6, 1); else s2.seg(x + 1.8, t.y, x + 0.6, t.y + 3, 1);
          cv.commit(s2, 'accent', { lv: 3, cast: false });
          var b2 = cv.mask();
          if (big) b2.rect(x - 1, t.y + 6, 2, 4); else b2.rect(x - 1, t.y + 3, 1, 2);
          cv.commit(b2, 'paper', { hi: 'tl', sh: 'br' });
        } else {
          if (big) cv.hdots(c - 3, c + 2, t.y, 'accent', 3, true); else cv.hdots(c - 2, c + 1, t.y, 'accent', 3, true);
        }
      }
    },
    scarf: {
      name: 'Syal', layer: 'neck',
      draw: function (cv, M, V) {
        var c = M.cx, t = M.torso, big = M.big, mk = cv.mask();
        if (V.side) { if (big) mk.rrect(c - 4, t.y - 2, 9, 3, 1).rect(c - 5, t.y, 2, 7); else mk.rect(c - 3, t.y - 1, 6, 2).rect(c - 3, t.y + 1, 1, 3); }
        else {
          if (big) mk.rrect(c - 5, t.y - 2, 10, 3, 1); else mk.rect(c - 3, t.y - 1, 6, 2);
          if (V.front) { if (big) mk.rect(c + 2, t.y + 1, 3, 7); else mk.rect(c + 1, t.y + 1, 2, 3); }
        }
        cv.commit(mk, 'scarf', { hi: 'tl', sh: 'br' });
        if (big) {
          for (var x = 0; x < M.W; x += 3) for (var y = t.y - 2; y < t.y + 9; y++) if (cv.matAt(x, y) === 'scarf') cv.shade(x, y, -1, 'scarf');
          if (V.front) { cv.dot(c + 2, t.y + 8, 'scarf', 2); cv.dot(c + 4, t.y + 8, 'scarf', 2); }
        }
      }
    },
    watch: {
      name: 'Jam tangan', layer: 'arms',
      draw: function (cv, M, V, rig) {
        rig.arms.forEach(function (a) {
          if (a.who !== 'L' || a.z !== 'front') return;
          var p = SE.Body.pointAt(a.pts, 0.94);
          cv.dot(p[0], p[1], 'gear', 2, true);
          if (M.big) { cv.dot(p[0] + (V.side ? 0 : 1), p[1] + (V.side ? 1 : 0), 'gear', 1, true); cv.dot(p[0], p[1] - 0, 'accent', 4, true); }
        });
      }
    },
    backpack: {
      name: 'Ransel', layer: 'outer',
      draw: function (cv, M, V) {
        var t = M.torso, c = M.cx, big = M.big;
        if (V.front) {
          var s = cv.mask();
          if (big) s.path([[t.x + 1.5, t.y], [t.x + 1.8, t.y + 8]], 1.6).path([[t.x + t.w - 1.5, t.y], [t.x + t.w - 1.8, t.y + 8]], 1.6);
          else s.path([[t.x + 1, t.y], [t.x + 1, t.y + 4]], 1).path([[t.x + t.w - 1, t.y], [t.x + t.w - 1, t.y + 4]], 1);
          cv.commit(s, 'bag', { hi: 'l', sh: 'r' });
          if (big) { cv.dot(t.x + 1, t.y + 5, 'metal', 4); cv.dot(t.x + t.w - 2, t.y + 5, 'metal', 4); }
          return;
        }
        if (V.side) {
          var s2 = cv.mask();
          if (big) s2.path([[c + 1, t.y - 0.5], [c - 1.5, t.y + 6]], 1.4); else s2.path([[c + 0.5, t.y - 0.5], [c - 1, t.y + 3]], 1);
          cv.commit(s2, 'bag', { hi: 'l', sh: 'r' });
        }
      },
      mid: function (cv, M, V) {
        var t = M.torso, big = M.big, mk = cv.mask(), pk = cv.mask();
        if (V.back) {
          if (big) { mk.rrect(t.x, t.y + 1, t.w, 10, 3); pk.rrect(t.x + 2, t.y + 6, t.w - 4, 4, 1); }
          else { mk.rrect(t.x, t.y + 1, t.w, 6, 2); pk.rect(t.x + 1, t.y + 4, t.w - 2, 2); }
        } else if (V.side) {
          var x = M.torsoSide.x + M.torsoSide.w;
          if (big) { mk.rrect(x - 1, t.y + 1, 5, 10, 2); pk.rect(x + 2, t.y + 5, 2, 4); }
          else { mk.rrect(x - 1, t.y + 1, 3, 6, 1); }
        } else return;
        cv.commit(mk, 'bag', { hi: 'tl', sh: 'br', deep: true });
        if (pk.count()) cv.commit(pk, 'bag', { hi: 'top', sh: 'br' });
        if (V.back && big) { cv.hdots(t.x + 2, t.x + t.w - 3, t.y + 2, 'bag', 4, true); cv.hdots(M.cx - 1, M.cx, t.y, 'bag', 1); }
      }
    },
    sling: {
      // tas selempang: tali di bahu KIRI tokoh, kantong di pinggul KANAN (depan).
      // Depan: tali dari kanan layar ke kantong di kiri layar. Belakang: hanya tali (kantong tertutup badan).
      // Kiri (sisi dekat = kiri tokoh): tali melintang, kantong sedikit mengintip di depan perut.
      // Kanan (mirror, sisi dekat = kanan tokoh): kantong terlihat penuh di pinggul.
      name: 'Tas selempang', layer: 'outer',
      draw: function (cv, M, V) {
        var t = M.torso, big = M.big, s = cv.mask(), b = cv.mask(), y = t.y;
        if (V.front) {
          if (big) { s.seg(t.x + t.w - 2.5, y + 0.2, t.x + 3.5, y + 7.5, 1.2); b.rrect(t.x - 1, y + 6, 6, 5, 1); }
          else { s.seg(t.x + t.w - 1.5, y + 0.2, t.x + 2, y + 4, 1); b.rect(t.x - 1, y + 4, 4, 3); }
        } else if (V.back) {
          if (big) s.seg(t.x + 2.5, y + 0.2, t.x + t.w - 2, y + 8.5, 1.2); else s.seg(t.x + 1.5, y + 0.2, t.x + t.w - 1.5, y + 5, 1);
        } else {
          var sx = M.torsoSide.x, sw = M.torsoSide.w;
          if (!V.flip) {
            // tali turun dari bahu ke depan; kantong mengintip di tepi perut
            if (big) { s.seg(sx + sw / 2 + 0.5, y - 0.3, sx + 0.5, y + 7, 1.2); b.rect(sx - 2, y + 6, 2, 4); }
            else { s.seg(sx + sw / 2, y - 0.3, sx + 0.5, y + 4, 1); b.rect(sx - 1, y + 4, 1, 2); }
          } else {
            // tali datang dari depan dada ke kantong di pinggul dekat
            if (big) { s.seg(sx + 0.5, y + 2, sx + 1, y + 6, 1.2); b.rrect(sx - 1, y + 6, 4, 5, 1); }
            else { s.seg(sx + 0.5, y + 1, sx + 0.5, y + 3.5, 1); b.rect(sx - 1, y + 4, 3, 3); }
          }
        }
        cv.commit(s, 'bag', { lv: 2, cast: false });
        if (!b.count()) return;
        cv.commit(b, 'bag', { hi: 'tl', sh: 'br' });
        // ritsleting + gesper kecil
        if (big) {
          if (V.front) { cv.hdots(t.x, t.x + 3, y + 8, 'bag', 1, true); cv.dot(t.x + 3, y + 7, 'metal', 4, true); }
          else if (V.flip) { cv.hdots(M.torsoSide.x - 1, M.torsoSide.x + 1, y + 8, 'bag', 1, true); cv.dot(M.torsoSide.x, y + 7, 'metal', 4, true); }
        }
      }
    },
    hairclip: {
      name: 'Jepit rambut', layer: 'head',
      draw: function (cv, M, V) {
        if (V.back) return;
        if (M.big) { var x = V.side ? 18 : 10; cv.dot(x, 9, 'accent', 4, true); cv.dot(x + 1, 9, 'accent', 3, true); cv.dot(x + 1, 8, 'accent', 2, true); }
        else cv.dot(V.side ? 13 : 7, 6, 'accent', 4, true);
      }
    },
    earrings: {
      name: 'Anting', layer: 'head',
      draw: function (cv, M, V) {
        if (V.side) { if (M.big) cv.dot(17, 16, 'gold', 4); else cv.dot(13, 11, 'gold', 4); return; }
        if (M.big) { cv.dot(7, 16, 'gold', 4); cv.dot(24, 16, 'gold', 3); } else { cv.dot(5, 11, 'gold', 4); cv.dot(18, 11, 'gold', 3); }
      }
    },
    pen: {
      name: 'Pulpen di saku', layer: 'outer',
      draw: function (cv, M, V) {
        if (!V.front) return;
        var t = M.torso;
        if (M.big) { cv.vdots(t.x + t.w - 3, t.y + 2, t.y + 3, 'accent', 3); cv.dot(t.x + t.w - 3, t.y + 2, 'metal', 4); }
        else cv.dot(t.x + t.w - 2, t.y + 1, 'accent', 3);
      }
    }
  };

  function glasses(cv, M, V, round) {
    var big = M.big;
    if (V.back) { if (big) { cv.dot(7, 13, 'frame', 1, true); cv.dot(24, 13, 'frame', 1, true); } return; }
    if (V.front) {
      var xl = M.cx - M.eyeIn - M.eyeW - 1, xr = M.cx + M.eyeIn - 1, y = M.eyeY - 1;
      var w = M.eyeW + 2, h = big ? 5 : 4;
      frameBox(cv, xl, y, w, h, round, 1, !big); frameBox(cv, xr, y, w, h, round, 1, !big);
      var bm = big ? 'frame' : 'metal';
      cv.hdots(xl + w, xr - 1, y + 1, bm, 2);
      cv.dot(xl - 1, y + 1, bm, big ? 1 : 2); cv.dot(xr + w, y + 1, bm, big ? 1 : 2);
      if (big) { cv.dot(xl + w - 2, y + h - 2, 'lens', 4); cv.dot(xr + w - 2, y + h - 2, 'lens', 4); }
      return;
    }
    // samping
    var ex = M.head.x + (big ? 1 : 0), ey = M.eyeY - 1;
    frameBox(cv, ex, ey, big ? 4 : 3, big ? 5 : 4, round, 1, !big);
    cv.hdots(ex + (big ? 4 : 3), M.head.x + Math.round(M.head.w * 0.5) - 1, ey + 1, big ? 'frame' : 'metal', 2);
  }

  /* properti dipegang (pose membaca) */
  function drawProp(cv, M, V, rig, kind) {
    var pr = rig.prop; if (!pr) return;
    var big = M.big, mk = cv.mask(), x = pr.x, y = pr.y;
    kind = kind || 'book';
    if (pr.item === 'paddle') {
      // bet ping-pong: daun merah bundar + gagang kayu
      var pr2 = big ? 2.6 : 1.8;
      cv.commit(cv.mask().seg(x + 1, y + pr2, x + 2, y + pr2 + (big ? 3 : 2), big ? 1.4 : 1), 'wood', { hi: 'l', sh: 'r' });
      cv.commit(cv.mask().ell(x, y, pr2, pr2 * 1.1), 'red', { hi: 'tl', sh: 'br' });
      return;
    }
    if (pr.item === 'controller') {
      // stik game: badan abu tua, tombol warna aksen
      var cw = big ? 8 : 5, ch = big ? 3 : 2, cx0 = Math.round(x - cw / 2), cy0 = Math.round(y - ch / 2);
      cv.commit(cv.mask().rrect(cx0, cy0, cw, ch, 1), 'gear', { hi: 'tl', sh: 'br' });
      if (big) { cv.dot(cx0 + 1, cy0 + 1, 'metal', 4); cv.dot(cx0 + cw - 2, cy0 + 1, 'accent', 4); }
      return;
    }
    if (pr.kind === 'hold') {
      var w = big ? 10 : 6, h = big ? 7 : 5, x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2);
      mk.rrect(x0, y0, w, h, kind === 'tablet' ? 1 : 0);
      var mat = kind === 'tablet' ? 'gear' : kind === 'clipboard' ? 'wood' : 'prop';
      cv.commit(mk, mat, { hi: 'tl', sh: 'br' });
      if (kind === 'book') {
        cv.vdots(x0 + Math.floor(w / 2), y0, y0 + h - 1, 'prop', 1);
        cv.hdots(x0 + 1, x0 + w - 2, y0, 'paper', 4);
        if (big) { cv.hdots(x0 + 1, x0 + 3, y0 + 3, 'prop', 4); cv.hdots(x0 + w - 4, x0 + w - 2, y0 + 3, 'prop', 4); }
        if (pr.page) { cv.dot(x0 + Math.floor(w / 2), y0 - 1, 'paper', 4); if (big) cv.dot(x0 + Math.floor(w / 2) + 1, y0 - 1, 'paper', 3); }
      } else if (kind === 'tablet') {
        cv.hdots(x0 + 1, x0 + w - 2, y0 + h - 1, 'gear', 1);
        if (big) { cv.dot(x0 + 1, y0 + 1, 'gear', 4); cv.dot(x0 + 2, y0 + 1, 'gear', 4); }
        if (pr.page) cv.dot(x0 + w - 2, y0 + 1, 'accent', 4);
      } else {
        cv.hdots(x0 + 1, x0 + w - 2, y0 + 1, 'paper', 4);
        cv.commit(cv.mask().rect(x0 + 1, y0 + 2, w - 2, h - 3), 'paper', { hi: 'none', sh: 'br' });
        cv.hdots(x0 + Math.floor(w / 2) - 1, x0 + Math.floor(w / 2), y0, 'metal', 4);
        if (big) [y0 + 3, y0 + 5].forEach(function (yy) { cv.hdots(x0 + 2, x0 + w - 3, yy, 'paper', 2); });
      }
    } else {
      var w2 = big ? 3 : 2, h2 = big ? 7 : 5, x1 = Math.round(x - 1), y1 = Math.round(y - h2 / 2);
      mk.poly([[x1, y1], [x1 + w2, y1 - 0.5], [x1 + w2 + 1, y1 + h2], [x1 + 1, y1 + h2 + 0.5]]);
      var mat2 = kind === 'tablet' ? 'gear' : kind === 'clipboard' ? 'wood' : 'prop';
      cv.commit(mk, mat2, { hi: 'tl', sh: 'br' });
      if (kind === 'book') cv.vdots(x1 + w2, y1, y1 + h2 - 1, 'paper', 4, true);
      if (kind === 'clipboard') cv.vdots(x1 + w2, y1 + 1, y1 + h2 - 1, 'paper', 4, true);
    }
  }

  SE.Acc = { list: Object.keys(ACC), items: ACC, drawProp: drawProp };
})(typeof globalThis !== 'undefined' ? globalThis : this);
