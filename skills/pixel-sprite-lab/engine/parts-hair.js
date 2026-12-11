/* Sprite Lab — parts-hair.js
 * Model rambut. Setiap model punya data bentuk sendiri per skala (L=32x48, S=24x32):
 *  vol  = [pusatY relatif kepala, lebar ekstra, jari-jari Y, batas bawah relatif] (volume atas/samping)
 *  front/back/side = kedalaman rambut per kolom (w+2 kolom, kolom 0 = 1 px di luar kepala kiri).
 * Wajah = area di bawah garis rambut; extra() menambah bentuk khusus (jambul, cepol, kuncir, ikal).
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  function row(n, v, edge) { var a = []; for (var i = 0; i < n; i++) a.push(v); if (edge) { a[0] = edge[0]; a[n - 1] = edge[0]; if (edge.length > 1) { a[1] = edge[1]; a[n - 2] = edge[1]; } } return a; }

  var STY = {
    crop: {
      name: 'Pendek rapi',
      L: { vol: [6.5, 1.0, 8.6, 7], front: [0, 9, 7, 5, 4, 4, 5, 4, 4, 4, 4, 5, 4, 4, 5, 6, 9, 0], back: [0, 11, 13, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 13, 11, 0], side: [0, 5, 4, 4, 4, 4, 5, 6, 9, 7, 7, 12, 13, 14, 14, 13, 10, 0], strands: [4, 9, 13] },
      S: { vol: [5, 0.8, 6.4, 5], front: [0, 7, 5, 3, 3, 3, 2, 3, 3, 3, 3, 4, 7, 0], back: [0, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 8, 0], side: [0, 3, 3, 3, 3, 3, 6, 5, 5, 9, 10, 10, 8, 0] }
    },
    sidepart: {
      name: 'Belah samping',
      L: { vol: [6.3, 1.2, 8.8, 7], front: [0, 9, 7, 6, 6, 5, 5, 4, 3, 3, 3, 2, 2, 3, 4, 5, 9, 0], back: [0, 11, 13, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 13, 11, 0], side: [0, 6, 6, 5, 4, 4, 4, 5, 9, 7, 7, 12, 13, 14, 14, 13, 10, 0], strands: [5, 8] },
      S: { vol: [5, 1.0, 6.6, 5], front: [0, 7, 5, 4, 4, 3, 3, 2, 2, 2, 3, 4, 7, 0], back: [0, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 8, 0], side: [0, 4, 4, 3, 3, 3, 6, 5, 5, 9, 10, 10, 8, 0] },
      extra: function (mk, cv, M, V) {
        var h = M.head;
        if (V.front) mk.ell(h.x + h.w * 0.36, h.y + 1.2, h.w * 0.36, M.big ? 3.2 : 2.4);
        else if (V.side) mk.ell(h.x + h.w * 0.35, h.y + 0.8, h.w * 0.4, M.big ? 3 : 2.2);
      },
      after: function (cv, M, V) {
        var h = M.head;
        if (V.front) { var px = h.x + Math.round(h.w * 0.72); cv.dot(px, h.y - 1, 'hair', 1, true); cv.dot(px, h.y, 'hair', 1, true); if (M.big) cv.dot(px - 1, h.y + 1, 'hair', 2, true); }
        if (V.back && M.big) { cv.dot(M.cx + 3, h.y - 1, 'hair', 2, true); cv.dot(M.cx + 3, h.y, 'hair', 2, true); }
      }
    },
    spiky: {
      name: 'Jabrik',
      L: { vol: [6.8, 1.3, 8.2, 7], front: [0, 8, 6, 5, 6, 4, 5, 6, 4, 5, 6, 4, 5, 6, 4, 6, 8, 0], back: [0, 11, 13, 14, 13, 14, 13, 14, 13, 14, 13, 14, 13, 14, 13, 13, 11, 0], side: [0, 5, 6, 4, 5, 4, 5, 6, 9, 7, 7, 11, 13, 12, 13, 12, 10, 0], strands: [3, 7, 11] },
      S: { vol: [5.2, 1.0, 6.0, 5], front: [0, 6, 4, 4, 3, 4, 3, 4, 3, 4, 3, 4, 6, 0], back: [0, 8, 10, 9, 10, 9, 10, 9, 10, 9, 10, 10, 8, 0], side: [0, 3, 4, 3, 4, 3, 6, 5, 5, 9, 9, 10, 8, 0] },
      extra: function (mk, cv, M, V) {
        if (M.big) {
          if (V.side) {
            mk.poly([[10, 6], [9, 2.2], [14, 5]]).poly([[13, 5], [15.5, 1.6], [18, 5]]).poly([[17, 5], [21.5, 2.2], [21.5, 7]]).poly([[21, 7], [26.5, 5.5], [23.5, 11]]).poly([[23, 11], [26.5, 12], [23, 15]]);
          } else {
            mk.poly([[8.5, 9], [5.5, 4.5], [11, 6]]).poly([[10.5, 6.5], [11, 1.8], [15, 5]]).poly([[14, 5], [17, 1.4], [19.5, 5]]).poly([[18.5, 5], [22.5, 2], [22, 7]]).poly([[21, 7], [26.5, 4.8], [23.5, 10]]);
          }
        } else {
          if (V.side) mk.poly([[7.5, 4], [7.5, 2.2], [10.5, 3.4]]).poly([[10, 3.4], [12.5, 2.1], [14, 3.6]]).poly([[13.5, 3.5], [17.5, 2.6], [16.5, 6.5]]);
          else mk.poly([[6.5, 6], [4.6, 3], [8.5, 4.2]]).poly([[8, 4], [9.2, 2.1], [11.6, 3.6]]).poly([[11, 3.6], [13.6, 2.1], [14.6, 4]]).poly([[14, 4], [18, 2.8], [17, 6.5]]);
        }
      }
    },
    bob: {
      name: 'Bob sebahu',
      L: { vol: [7, 1.6, 9.2, 13], front: [14, 15, 14, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 14, 15, 14], back: [14, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 14], side: [0, 6, 5, 5, 5, 5, 6, 7, 15, 15, 15, 15, 15, 15, 15, 15, 15, 14], strands: [2, 6, 10, 14] },
      S: { vol: [5.5, 1.2, 7, 9], front: [10, 11, 10, 4, 4, 4, 4, 4, 4, 4, 4, 10, 11, 10], back: [10, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 10], side: [0, 4, 3, 3, 3, 4, 5, 11, 11, 11, 11, 11, 11, 10] }
    },
    long: {
      name: 'Panjang lurus',
      L: { vol: [7, 1.5, 9.2, 14], front: [17, 17, 15, 6, 5, 4, 4, 3, 2, 2, 3, 4, 4, 5, 6, 15, 17, 17], back: [15, 17, 18, 23, 25, 24, 25, 25, 24, 25, 25, 24, 25, 24, 23, 18, 17, 15], side: [0, 5, 4, 4, 4, 5, 6, 7, 16, 16, 17, 20, 24, 25, 25, 24, 20, 0], strands: [3, 8, 12] },
      S: { vol: [5.5, 1.2, 7, 10], front: [12, 13, 11, 3, 3, 3, 2, 2, 3, 3, 3, 11, 13, 12], back: [11, 12, 13, 16, 17, 17, 17, 17, 17, 17, 16, 13, 12, 11], side: [0, 3, 3, 3, 3, 4, 5, 10, 10, 11, 15, 17, 16, 0] },
      behind: function (cv, M, V) {
        if (!V.front) return;
        var h = M.head, mk = cv.mask();
        if (M.big) mk.rrect(h.x - 1, h.y + 8, h.w + 2, 17, 3); else mk.rrect(h.x - 1, h.y + 6, h.w + 2, 10, 2);
        cv.commit(mk, 'hair', { dl: -1, hi: 'none' });
      }
    },
    ponytail: {
      name: 'Kuncir kuda',
      L: { vol: [6.4, 0.8, 8.4, 7], front: [0, 9, 6, 4, 3, 3, 3, 3, 3, 4, 4, 5, 5, 4, 4, 5, 9, 0], back: [0, 11, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 11, 0], side: [0, 4, 3, 3, 3, 3, 4, 5, 9, 7, 7, 11, 13, 13, 13, 12, 10, 0], strands: [6, 11] },
      S: { vol: [5, 0.6, 6.2, 5], front: [0, 7, 4, 2, 2, 2, 2, 3, 3, 3, 3, 4, 7, 0], back: [0, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 8, 0], side: [0, 3, 2, 2, 2, 3, 6, 5, 5, 9, 10, 9, 8, 0] },
      behind: function (cv, M, V) {
        var mk = cv.mask();
        if (V.front) {
          // ujung kuncir mengintip di belakang bahu kanan (dari sisi pemirsa)
          if (M.big) mk.path([[24.5, 12], [25.5, 17], [24.8, 21]], 2.6); else mk.path([[18, 8], [18.6, 12]], 2);
          cv.commit(mk, 'hair', { dl: -1 });
        }
      },
      extra: function (mk, cv, M, V) {
        if (V.back) { if (M.big) mk.path([[16, 8], [16.2, 16], [16, 25]], 4.2); else mk.path([[12, 6], [12, 12], [12, 17]], 2.8); }
        if (V.side) { if (M.big) mk.path([[22.5, 8.5], [25.5, 12], [26, 19], [25, 25]], 3.6); else mk.path([[17, 6], [19, 9], [19, 14]], 2.6); }
      },
      after: function (cv, M, V) {
        // ikat rambut warna aksen
        if (V.back) { if (M.big) cv.hdots(15, 16, 9, 'accent', 3); else cv.dot(11, 6, 'accent', 3); }
        if (V.side) { if (M.big) { cv.dot(23, 9, 'accent', 3); cv.dot(24, 9, 'accent', 2); } else cv.dot(17, 6, 'accent', 3); }
      }
    },
    bun: {
      name: 'Cepol',
      L: { vol: [6.6, 0.6, 8.2, 7], front: [0, 9, 6, 3, 3, 3, 3, 2, 2, 2, 2, 3, 3, 3, 3, 6, 9, 0], back: [0, 11, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 11, 0], side: [0, 3, 3, 3, 3, 3, 4, 5, 9, 7, 7, 11, 12, 13, 13, 12, 10, 0], strands: [4, 12] },
      S: { vol: [5, 0.5, 6.2, 5], front: [0, 7, 4, 2, 2, 2, 2, 2, 2, 2, 2, 4, 7, 0], back: [0, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 8, 0], side: [0, 2, 2, 2, 2, 3, 6, 5, 5, 9, 9, 9, 8, 0] },
      extra: function (mk, cv, M, V) {
        var x = V.side ? M.cx + (M.big ? 4 : 3) : M.cx;
        if (M.big) mk.ell(x, 4.3, 3.4, 2.5); else mk.ell(x, 3.1, 2.4, 1.6);
      },
      after: function (cv, M, V) {
        var x = V.side ? M.cx + (M.big ? 4 : 3) : M.cx;
        if (M.big) { cv.hdots(x - 2, x + 1, 6, 'accent', 3, true); cv.dot(x - 2, 3, 'hair', 4, true); cv.dot(x - 1, 3, 'hair', 4, true); }
        else cv.hdots(x - 1, x, 4, 'accent', 3, true);
      }
    },
    curly: {
      name: 'Ikal mengembang',
      L: { vol: [6.2, 2.4, 9.4, 10], front: [10, 11, 8, 6, 5, 5, 4, 5, 4, 4, 5, 4, 5, 5, 6, 8, 11, 10], back: [12, 14, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 14, 12], side: [0, 6, 5, 5, 4, 5, 5, 7, 10, 10, 10, 13, 14, 15, 15, 14, 12, 10] },
      S: { vol: [4.8, 1.8, 7, 7], front: [7, 8, 6, 4, 3, 4, 3, 3, 4, 3, 4, 6, 8, 7], back: [9, 10, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 10, 9], side: [0, 4, 4, 3, 4, 4, 7, 7, 7, 10, 11, 11, 10, 8] },
      extra: function (mk, cv, M, V) {
        var h = M.head, cx = V.side ? M.cx + 1 : M.cx, cy = h.y + (M.big ? 6.2 : 4.8);
        var rx = h.w / 2 + (M.big ? 2.4 : 1.8), ry = M.big ? 9.4 : 7, r = M.big ? 2.3 : 1.6;
        for (var a = -170; a <= -10; a += 20) {
          var t = a * Math.PI / 180;
          mk.ell(cx + Math.cos(t) * rx * 0.92, cy + Math.sin(t) * ry * (M.big ? 0.85 : 0.8), r, r);
        }
      },
      after: function (cv, M, V) {
        // tekstur ikal: lengkung kecil gelap + kilau
        var h = M.head, step = M.big ? 4 : 3;
        for (var y = h.y - 3; y < h.y + h.h; y += step - 1) for (var x = h.x - 2; x < h.x + h.w + 2; x += step) {
          var xx = x + ((y / (step - 1)) % 2 ? 2 : 0);
          if (cv.matAt(xx, y) === 'hair' && cv.matAt(xx + 1, y) === 'hair' && cv.matAt(xx, y + 1) === 'hair') {
            cv.shade(xx, y, -1, 'hair'); cv.shade(xx + 1, y + 1, -1, 'hair');
            if (M.big) cv.shade(xx - 1, y - 1, 1, 'hair');
          }
        }
      }
    },
    buzz: {
      name: 'Cepak',
      L: { vol: [7, 0.2, 7.6, 6], front: [0, 7, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 7, 0], back: [0, 10, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 10, 0], side: [0, 3, 3, 3, 3, 3, 4, 5, 7, 6, 6, 10, 12, 12, 12, 11, 9, 0] },
      S: { vol: [5.5, 0.2, 5.8, 4], front: [0, 5, 3, 2, 2, 2, 2, 2, 2, 2, 2, 3, 5, 0], back: [0, 8, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 8, 0], side: [0, 2, 2, 2, 2, 2, 5, 4, 4, 8, 9, 9, 7, 0] },
      after: function (cv, M, V) {
        var h = M.head;
        if (!M.big) return;
        for (var y = h.y - 1; y < h.y + 12; y++) for (var x = h.x - 1; x <= h.x + h.w; x++)
          if ((x * 3 + y * 2) % 5 === 0 && cv.matAt(x, y) === 'hair') cv.shade(x, y, -1, 'hair');
      }
    },
    textured: {
      name: 'Pendek tebal berdiri',
      L: { vol: [5.9, 0.4, 9.2, 6], front: [0, 7, 6, 5, 4, 4, 4, 5, 4, 4, 5, 4, 4, 4, 5, 5, 7, 0], back: [0, 10, 12, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 12, 10, 0], side: [0, 5, 4, 4, 4, 4, 4, 5, 7, 6, 6, 10, 12, 13, 13, 12, 9, 0], strands: [3, 7, 10, 14] },
      S: { vol: [4.6, 0.4, 7.0, 4], front: [0, 5, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4, 5, 0], back: [0, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 8, 0], side: [0, 3, 3, 3, 3, 3, 5, 4, 4, 8, 10, 10, 8, 0] },
      // jambul pendek tegak di puncak (tekstur, bukan runcing seperti jabrik)
      extra: function (mk, cv, M, V) {
        var h = M.head, cx = V.side ? M.cx + (M.big ? 1 : 0.5) : M.cx, top = h.y + (M.big ? -2.6 : -1.8);
        if (M.big) {
          var tufts = V.side ? [[-5, 0.8], [-2, 0], [1, 0.2], [4, 1]] : [[-5, 1], [-2, 0], [1, -0.2], [4, 0.6]];
          tufts.forEach(function (t) { mk.ell(cx + t[0] + 0.5, top + t[1] + 1.2, 1.6, 1.4); });
        } else {
          [[-3, 0.6], [0, 0], [3, 0.5]].forEach(function (t) { mk.ell(cx + t[0] + (V.side ? 0.5 : 0), top + t[1] + 0.9, 1.3, 1.1); });
        }
      },
      // helai tegak: goresan gelap pendek miring di bagian atas + kilau ujung
      after: function (cv, M, V) {
        var h = M.head;
        if (M.big) {
          for (var x = h.x; x < h.x + h.w; x += 3) for (var k = 0; k < 2; k++) {
            var y = h.y - 2 + k;
            if (cv.matAt(x, y) === 'hair' && cv.matAt(x, y - 1) === 'hair') cv.shade(x + (k ? 1 : 0), y, -1, 'hair');
          }
          if (!V.back) for (var x2 = h.x + 1; x2 < h.x + h.w - 1; x2 += 4) if (cv.matAt(x2, h.y + 2) === 'hair') cv.shade(x2, h.y + 2, -1, 'hair');
        } else if (!V.back) { cv.shade(M.cx - 2, h.y, -1, 'hair'); cv.shade(M.cx + 1, h.y, -1, 'hair'); }
      }
    },
    frenchcrop: {
      name: 'French crop',
      L: { vol: [6.4, 0.2, 8.4, 6], front: [0, 6, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 0], back: [0, 9, 11, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 11, 9, 0], side: [0, 5, 5, 5, 5, 5, 5, 5, 7, 6, 6, 9, 11, 12, 12, 11, 9, 0], strands: [3, 6, 9, 12, 15] },
      S: { vol: [4.8, 0.2, 6.2, 4], front: [0, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 0], back: [0, 7, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 7, 0], side: [0, 3, 3, 3, 3, 3, 5, 4, 4, 7, 9, 9, 7, 0] },
      // atas rata: puncak kubah dipotong lurus
      extra: function (mk, cv, M, V) {
        var h = M.head;
        if (M.big) mk.rect(h.x + 2, h.y - 2, h.w - 4, 2); else mk.rect(h.x + 2, h.y - 1, h.w - 4, 1);
      },
      // tekstur bintik di atas, sisi pendek lebih gelap
      after: function (cv, M, V) {
        var h = M.head;
        if (M.big) for (var y = h.y - 2; y < h.y + 3; y++) for (var x = h.x; x < h.x + h.w; x++)
          if ((x * 2 + y * 3) % 5 === 0 && cv.matAt(x, y) === 'hair' && cv.matAt(x, y - 1) === 'hair') cv.shade(x, y, -1, 'hair');
        if (V.front) for (var y2 = h.y + 2; y2 < h.y + 6; y2++) { cv.shade(h.x, y2, -1, 'hair'); cv.shade(h.x + h.w - 1, y2, -1, 'hair'); }
      }
    },
    quiff: {
      name: 'Quiff pendek',
      L: { vol: [6.4, 0.2, 8.4, 6], front: [0, 6, 5, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 5, 6, 0], back: [0, 9, 11, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 11, 9, 0], side: [0, 3, 3, 3, 4, 4, 4, 5, 7, 6, 6, 9, 11, 12, 12, 11, 9, 0] },
      S: { vol: [4.8, 0.2, 6.2, 4], front: [0, 4, 3, 2, 2, 2, 2, 2, 2, 2, 2, 3, 4, 0], back: [0, 7, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 7, 0], side: [0, 2, 2, 2, 2, 3, 5, 4, 4, 7, 9, 9, 7, 0] },
      // jambul depan disisir naik ke belakang
      extra: function (mk, cv, M, V) {
        var h = M.head;
        if (V.side) { if (M.big) mk.ell(h.x + 4, h.y - 0.8, 4.8, 2.6).poly([[h.x, h.y + 1], [h.x + 0.5, h.y - 2], [h.x + 4, h.y - 3]]); else mk.ell(h.x + 3, h.y - 0.4, 3.4, 1.6); }
        else if (V.front) { if (M.big) mk.ell(M.cx - 1, h.y - 1.2, 6.2, 2.6); else mk.ell(M.cx - 0.5, h.y - 0.6, 4.2, 1.6); }
        else { if (M.big) mk.ell(M.cx + 1, h.y - 1.4, 4.5, 2); else mk.ell(M.cx + 0.5, h.y - 0.6, 3, 1.4); }
      },
      after: function (cv, M, V) {
        var h = M.head;
        if (!M.big) { if (V.front) { cv.shade(M.cx - 3, h.y, -1, 'hair'); cv.shade(M.cx, h.y - 1, -1, 'hair'); } return; }
        if (V.front) {
          // helai naik miring ke kanan-belakang + bayangan di bawah lengkung jambul
          for (var x = M.cx - 6; x <= M.cx + 2; x += 3) { cv.shade(x, h.y + 1, -1, 'hair'); cv.shade(x + 1, h.y, -1, 'hair'); cv.shade(x + 2, h.y - 1, -1, 'hair'); }
          for (var y = h.y + 2; y < h.y + 6; y++) { cv.shade(h.x, y, -1, 'hair'); cv.shade(h.x + h.w - 1, y, -1, 'hair'); }
        } else if (V.side) {
          for (var k = 0; k < 3; k++) { cv.shade(h.x + 2 + k * 3, h.y + 1, -1, 'hair'); cv.shade(h.x + 3 + k * 3, h.y, -1, 'hair'); }
        }
      }
    },
    comma: {
      name: 'Comma hair',
      L: { vol: [6.2, 0.6, 8.8, 6], front: [0, 7, 6, 6, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 4, 5, 6, 0], back: [0, 10, 12, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 12, 10, 0], side: [0, 6, 6, 5, 5, 5, 5, 5, 7, 6, 6, 10, 12, 13, 13, 12, 9, 0] },
      S: { vol: [4.8, 0.5, 6.6, 4], front: [0, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 3, 4, 0], back: [0, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 8, 0], side: [0, 4, 4, 3, 3, 3, 5, 4, 4, 8, 10, 10, 8, 0] },
      // poni disapu ke satu sisi, ujungnya melengkung ke dalam seperti koma
      extra: function (mk, cv, M, V) {
        var h = M.head;
        if (V.front) { if (M.big) mk.path([[h.x + 10, h.y + 1], [h.x + 5, h.y + 3.5], [h.x + 2.5, h.y + 5], [h.x + 3.5, h.y + 6.2]], 1.6); else mk.path([[h.x + 6, h.y + 0.5], [h.x + 2.5, h.y + 2.5], [h.x + 1.5, h.y + 3.8]], 1.2); }
        else if (V.side) { if (M.big) mk.path([[h.x + 7, h.y], [h.x + 2.5, h.y + 2.5], [h.x + 1, h.y + 4.5], [h.x + 2, h.y + 5.6]], 1.6); else mk.path([[h.x + 4, h.y], [h.x + 1.5, h.y + 2], [h.x + 1, h.y + 3.2]], 1.2); }
      },
      after: function (cv, M, V) {
        var h = M.head;
        if (!M.big) { if (V.front) { cv.shade(h.x + 8, h.y, -1, 'hair'); cv.shade(h.x + 8, h.y + 1, -1, 'hair'); } return; }
        if (V.front) {
          // belahan di kanan + helai miring mengikuti sapuan
          for (var y = h.y - 2; y < h.y + 3; y++) cv.shade(h.x + 11, y, -1, 'hair');
          [[3, 1], [6, 0], [9, -1]].forEach(function (s) { for (var i = 0; i < 4; i++) cv.shade(h.x + s[0] + 3 - i, h.y + s[1] + i, -1, 'hair'); });
          cv.shade(h.x + 2, h.y + 5, 1, 'hair'); cv.shade(h.x + 3, h.y + 6, 1, 'hair');
        } else if (V.back) {
          for (var y2 = h.y - 2; y2 < h.y + 2; y2++) cv.shade(h.x + h.w - 12, y2, -1, 'hair');
        } else if (V.side) {
          for (var k = 0; k < 3; k++) { cv.shade(h.x + 3 + k * 3, h.y + k, -1, 'hair'); cv.shade(h.x + 2 + k * 3, h.y + 1 + k, -1, 'hair'); }
        }
      }
    },
    hijab: { name: 'Hijab', custom: true }
  };

  function drawStd(cv, M, V, P, st) {
    var d = st[M.id], h = M.head, view = V.front ? 'front' : V.back ? 'back' : 'side';
    var line = d[view], mk = cv.mask();
    var vol = d.vol, cx = V.side ? M.cx + (M.big ? 1 : 0.5) : M.cx;
    mk.ell(cx, h.y + vol[0], h.w / 2 + vol[1], vol[2]);
    mk.clipY(-99, h.y + vol[3] - 1);
    // wajah terlihat di bawah garis rambut (kolom kepala)
    for (var i = 1; i <= h.w; i++) {
      var x = h.x - 1 + i;
      if (line[i] > 0) { mk.cut(); mk.vline(x, h.y + line[i], h.y + 40); mk.add(); }
    }
    for (var j = 0; j < line.length; j++) if (line[j] > 0) mk.vline(h.x - 1 + j, h.y - 1, h.y + line[j] - 1);
    if (st.extra) st.extra(mk, cv, M, V);
    cv.commit(mk, 'hair', { hi: st === STY.buzz ? 'none' : 'tl', sh: 'br' });
    // kilau "cincin" mengikuti lengkung kepala (sisi kiri-atas)
    if (st !== STY.buzz) ring(cv, M, V);
    // helai poni
    if (M.big && d.strands && !V.back) d.strands.forEach(function (c) {
      var x = h.x - 1 + c, y = h.y + line[c] - 2;
      if (V.front && line[c] > 1 && line[c] < 9) { cv.shade(x, y, -1, 'hair'); cv.shade(x, y - 1, -1, 'hair'); }
    });
    if (M.big && V.back) for (var k = 3; k < line.length - 3; k += 3) { cv.shade(h.x - 1 + k, h.y + line[k] - 2, -1, 'hair'); cv.shade(h.x - 1 + k, h.y + line[k] - 3, -1, 'hair'); }
    if (st.after) st.after(cv, M, V);
  }

  function ring(cv, M, V) {
    var h = M.head;
    var x0 = h.x + (M.big ? 1 : 1), x1 = M.cx + (M.big ? 1 : 0);
    if (V.side) { x0 = h.x + (M.big ? 3 : 2); x1 = M.cx + (M.big ? 4 : 2); }
    for (var x = x0; x <= x1; x++) {
      // cari piksel rambut teratas di kolom ini (koordinat logis)
      for (var y = 0; y < h.y + 6; y++) {
        if (cv.matAt(x, y) === 'hair') {
          var dy = M.big ? 2 : 1;
          if (M.big && (x === x0 || x === x1)) dy = 3;
          if (cv.matAt(x, y + dy) === 'hair') cv.shade(x, y + dy, 1, 'hair');
          break;
        }
      }
    }
  }

  // Hijab: menutup kepala, leher, dan bahu; jendela wajah oval + garis ciput
  function drawHijab(cv, M, V, P) {
    var h = M.head, mk = cv.mask(), big = M.big;
    if (V.front || V.back) {
      if (big) {
        mk.ell(16, 12.4, 9.6, 9.8);
        mk.poly([[6.5, 16], [25.5, 16], [27, 25.5], [16, 28.5], [5, 25.5]]);
      } else {
        mk.ell(12, 9, 7.4, 6.9);
        mk.poly([[4.5, 11], [19.5, 11], [20, 18.5], [12, 20.5], [4, 18.5]]);
      }
      if (V.front) { mk.cut(); if (big) mk.rrect(10, 9, 12, 12, 5); else mk.rrect(7, 6, 10, 9, 3); mk.add(); }
    } else {
      if (big) {
        mk.ell(16.6, 12.4, 9.4, 9.8);
        mk.poly([[9, 18], [26.5, 15], [26, 26.5], [11, 28]]);
        mk.cut(); mk.rrect(7, 9, 8, 12, 4); mk.add();
      } else {
        mk.ell(12.5, 9, 7.2, 6.9);
        mk.poly([[7, 12], [20, 10], [19.5, 19], [8, 20]]);
        mk.cut(); mk.rrect(5, 6, 6, 9, 3); mk.add();
      }
    }
    cv.commit(mk, 'hair', { hi: 'tl', sh: 'br' });
    ring(cv, M, V);
    // ciput (dalaman) warna aksen di dahi + lipatan kain
    if (V.front) {
      if (big) { cv.hdots(11, 20, 9, 'top2', 3, true); cv.dot(10, 10, 'top2', 2, true); cv.dot(21, 10, 'top2', 2, true); }
      else cv.hdots(8, 15, 6, 'top2', 3, true);
    } else if (V.side) {
      if (big) cv.vdots(14, 9, 18, 'top2', 3, true); else cv.vdots(10, 6, 12, 'top2', 3, true);
    }
    if (big) {
      var folds = V.side ? [[19, 21], [21, 23], [23, 21]] : [[11, 22], [13, 24], [21, 22], [19, 24]];
      folds.forEach(function (f) { cv.shade(f[0], f[1], -1, 'hair'); cv.shade(f[0] + (f[0] < 16 ? 1 : -1), f[1] + 1, -1, 'hair'); });
      if (V.front) { cv.shade(16, 25, -1, 'hair'); cv.shade(15, 26, -1, 'hair'); }
      // peniti kecil
      if (V.front) cv.dot(20, 21, 'metal', 4, true);
    } else if (V.front) { cv.shade(8, 16, -1, 'hair'); cv.shade(15, 16, -1, 'hair'); }
  }

  function draw(cv, M, V, P, layer) {
    var st = STY[P.hair.style];
    if (!st) throw new Error('unknown hair.style: ' + P.hair.style);
    if (layer === 'behind') { if (st.behind) st.behind(cv, M, V, P); return; }
    if (st.custom) drawHijab(cv, M, V, P);
    else drawStd(cv, M, V, P, st);
  }

  SE.Hair = { styles: STY, draw: draw, list: Object.keys(STY) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
