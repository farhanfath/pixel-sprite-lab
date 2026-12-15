/* Sprite Lab — rpg-advanced.js
 * Kelas lanjutan ELYVANE: tiap kelas = kelas dasar (senjata + gear yang sama, gear bisa dikurangi) + warna gear + TEPAT SATU
 * aksesori kepala baru. Paladin, Berserker (dasar warrior), Archmage, Priest (dasar wizard), Hunter, Thief (dasar archer).
 * Dimuat sesudah rpg.js. Kelas masuk SE.Rpg.classes (applyClass, "class" di preset, --class), tapi TIDAK ke SE.Rpg.classList,
 * dan aksesori masuk SE.Acc.items tapi TIDAK ke SE.Acc.list: halaman, pemilih dan kelas dasar tidak berubah.
 * Koordinat aksesori ditulis dalam piksel logis ukuran L (kepala y 6..20); ukuran S diskalakan dari kepala (Y, u).
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  function U(M) { return M.big ? 1 : 0.72; }
  // y logis L -> y ukuran ini, relatif ke atas kepala
  function Yof(M) { var u = U(M); return function (y) { return M.head.y + (y - 6) * u; }; }
  function cxOf(M, V) { return V.side ? M.cx + 0.8 * U(M) : M.cx; }
  // titik [dx, y] relatif ke x0 -> koordinat ukuran ini
  function pts(M, x0, list) { var u = U(M), Y = Yof(M); return list.map(function (p) { return [x0 + p[0] * u, Y(p[1])]; }); }
  // hapus rambut di atas baris y yang tidak tertutup mask (kuncir, jambul tidak menembus tutup kepala), seperti topi penyihir
  // puncak: di 24x32 ujung tertinggi tidak di atas y logis 2.8 (Y 1.7), jadi garis tepinya tidak sampai baris 0 frame
  function T(M, y) { return M.big ? y : Math.max(y, 2.8); }
  function clearHairAbove(cv, mk, y) {
    var hair = cv.idx.hair, top = cv.Y(Math.floor(y));
    for (var yy = 0; yy < top; yy++) for (var x = 0; x < cv.w; x++) { var i = yy * cv.w + x; if (cv.m[i] === hair && !mk.d[i]) cv.m[i] = -1; }
  }

  var ACC = {
    // Paladin: jamang emas (mahkota ksatria wayang): pita dahi + jamang runcing di depan, permata merah
    jamang: {
      name: 'Jamang emas', layer: 'head',
      draw: function (cv, M, V) {
        var u = U(M), Y = Yof(M), c = cxOf(M, V), hx = M.head.x, mk = cv.mask();
        mk.rect(hx - (V.side ? 0 : 0.5), Y(7.6), M.head.w + (V.side ? 0 : 1), M.big ? 2.2 : 1.6);
        if (V.front) mk.poly(pts(M, c, [[-3.6, 8], [-2.2, 3.6], [0, T(M, 1.6)], [2.2, 3.6], [3.6, 8]]));
        else if (V.side) mk.poly(pts(M, hx, [[0.5, 8], [1.6, 3.4], [3.2, T(M, 2)], [5.2, 8]]));
        cv.commit(mk, 'gold', { hi: 'tl', sh: 'br' });
        if (V.front) { cv.dot(c - 0.5, Y(5.5), 'red', 3, true); if (M.big) cv.dot(c - 0.5, Y(6.5), 'red', 2, true); }
        else if (V.side) cv.dot(hx + 2.6 * u, Y(5.5), 'red', 3, true);
        else cv.hdots(c - 2 * u, c + 1 * u, Y(8.5), 'red', 2, true);
      }
    },
    // Berserker: ikat kepala merah, ujung kain berkibar ke belakang
    ikat: {
      name: 'Ikat kepala', layer: 'head',
      draw: function (cv, M, V) {
        var Y = Yof(M), hx = M.head.x, hr = M.head.x + M.head.w, mk = cv.mask(), tail = cv.mask();
        mk.rect(hx - 0.5, Y(8), M.head.w + 1, M.big ? 2.6 : 1.8);
        if (V.front) tail.poly(pts(M, hr, [[-1, 9], [4.5, 10.5], [3.5, 12.4], [0, 10.6]])).poly(pts(M, hr, [[-1, 10], [2.6, 14.6], [1, 15], [-1.2, 11]]));
        else if (V.side) tail.poly(pts(M, hr, [[-1, 8.4], [5.5, 9.2], [4.6, 11.4], [0, 10.6]])).poly(pts(M, hr, [[-1, 9.6], [4, 13.4], [2.4, 14.2], [-1.4, 11]]));
        else tail.poly(pts(M, M.cx, [[-2, 9], [-4, 15.5], [-1.2, 15.5], [0.4, 10]])).poly(pts(M, M.cx, [[0, 9], [2.4, 15], [4.8, 14], [2, 9]]));
        cv.commit(tail, 'hat', { hi: 'tl', sh: 'br' });
        cv.commit(mk, 'hat', { hi: 'top', sh: 'b' });
        if (V.back) cv.dot(M.cx - 0.5, Y(9), 'hat', 1, true);
      }
    },
    // Priest: udeng putih gaya pemangku Bali: kain membungkus kepala, simpul tegak di depan, pita emas tipis
    udeng: {
      name: 'Udeng putih', layer: 'head',
      draw: function (cv, M, V) {
        var u = U(M), Y = Yof(M), c = cxOf(M, V), hx = M.head.x, mk = cv.mask();
        mk.ell(c, Y(10.2), 9.1 * u, 6.4 * u); mk.clipY(-9, Y(10));
        clearHairAbove(cv, mk, Y(10));
        cv.commit(mk, 'hat', { hi: 'tl', sh: 'br' });
        var k = cv.mask();
        if (V.front) k.poly(pts(M, c, [[0.2, 7], [1.6, T(M, 1.4)], [3.6, T(M, 2.6)], [3.2, 7]]));
        else if (V.side) k.poly(pts(M, hx, [[2, 6.5], [2.6, T(M, 1.2)], [4.8, T(M, 2.2)], [5.4, 6.5]]));
        else k.poly(pts(M, c, [[-2, 6], [-3.6, 3], [-0.6, 3.6], [0.8, 6]]));
        cv.commit(k, 'hat', { hi: 'tl', sh: 'br' });
        if (M.big) for (var x = hx; x < hx + M.head.w; x++) if ((x + 1) % 3 === 0) cv.shade(x, Y(7), -1, 'hat');
        cv.hdots(hx + 1, hx + M.head.w - 2, Math.round(Y(9)), 'gold', 3, true);
      }
    },
    // Hunter: caping bambu lebar (topi petani), menutup rambut, sisi bawah teduh
    caping: {
      name: 'Caping', layer: 'head',
      draw: function (cv, M, V) {
        var u = U(M), Y = Yof(M), c = cxOf(M, V), by = 9.6, mk = cv.mask();
        mk.poly(pts(M, c, [[-12.5, by], [-3, 3.6], [0, T(M, 2)], [3, 3.6], [12.5, by], [11, by + 1.4], [-11, by + 1.4]]));
        clearHairAbove(cv, mk, Y(by + 1));
        cv.commit(mk, 'hat', { hi: 'tl', sh: 'br' });
        // anyaman: garis lingkar + puncak
        for (var x = Math.round(c - 9 * u); x <= c + 9 * u; x++) cv.shade(x, Y(7), -1, 'hat');
        if (M.big) for (var x2 = Math.round(c - 5); x2 <= c + 5; x2 += 2) cv.shade(x2, Y(5), -1, 'hat');
        cv.dot(c - 0.5, Y(T(M, 2)), 'leather', 2, true);
        if (!V.back) for (var x3 = M.head.x; x3 < M.head.x + M.head.w; x3++) cv.shade(x3, Y(by + 2), -1);
      }
    },
    // Thief: cadar kain menutup hidung sampai dagu, pinggir atas terang, simpul di belakang kepala
    cadar: {
      name: 'Cadar', layer: 'head',
      draw: function (cv, M, V) {
        var u = U(M), hx = M.head.x, y0 = M.noseY, h = M.big ? 6 : 4;
        if (V.back) {
          cv.commit(cv.mask().rect(hx, y0 - 1, M.head.w, M.big ? 2 : 1).poly([[M.cx - 1 * u, y0], [M.cx - 3 * u, y0 + 5 * u], [M.cx - 1 * u, y0 + 5 * u], [M.cx, y0 + 1]]), 'scarf', { hi: 'top', sh: 'br', over: false });
          return;
        }
        var mk = cv.mask();
        if (V.front) mk.rect(hx, y0, M.head.w, h); else mk.rect(hx - 2, y0, M.head.w - 4 * u, h);
        // kain hanya di atas kulit wajah (mulut, pipi): rambut panjang dan hijab tetap di depannya
        var f = cv.mask(), skin = cv.idx.skin, mouth = cv.idx.mouth, blush = cv.idx.blush;
        for (var i = 0; i < mk.d.length; i++) if (mk.d[i] && (cv.m[i] === skin || cv.m[i] === mouth || cv.m[i] === blush)) f.d[i] = 1;
        cv.commit(f, 'scarf', { hi: 'top', sh: 'br' });
        // pinggir atas emas: aksen terang yang tetap terbaca di gua gelap
        cv.hdots(V.front ? hx : hx - 2, V.front ? hx + M.head.w : hx + M.head.w - 6 * u, y0, 'gold', 4, true);
        if (V.side) cv.commit(cv.mask().poly([[hx + M.head.w - 2 * u, y0], [hx + M.head.w + 3 * u, y0 + 3 * u], [hx + M.head.w + 1.6 * u, y0 + 4.4 * u], [hx + M.head.w - 2 * u, y0 + 2 * u]]), 'scarf', { hi: 'tl', sh: 'br' });
      }
    },
    // Archmage: kuluk (tutup kepala bangsawan Jawa) biru berpuncak lancip, pita dahi, finial dan bulan sabit emas.
    // Siluet lancip tanpa pinggiran, beda dari topi Mage yang berpinggiran lebar dan ujungnya terkulai
    kuluk: {
      name: 'Kuluk', layer: 'head',
      draw: function (cv, M, V) {
        // badan tegak (pita emas di dahi) + atap runcing ke finial emas. Puncak isi di baris 2 (garis tepi baris 1), setinggi jambul
        // tanpa topi: frame tidak memberi ruang lebih tinggi. Tanpa pinggiran di luar kepala (beda dari topi Mage)
        var u = U(M), Y = Yof(M), c = cxOf(M, V), big = M.big, w = V.side ? 0.94 : 1;
        var apex = big ? 2.2 : 3.4, roofY = 5.8, bodyY = 5.6, half = (big ? 6.6 : 6.4) * w, halfTop = (big ? 6.2 : 6) * w;
        var body = cv.mask().poly(pts(M, c, [[-half, 10.4], [-halfTop, bodyY], [halfTop, bodyY], [half, 10.4]]));
        var roof = cv.mask().poly(pts(M, c, [[-halfTop, roofY], [-0.6 * w, apex], [0.6 * w, apex], [halfTop, roofY]]));
        clearHairAbove(cv, cv.mask().or(body).or(roof), Y(10.4));
        cv.commit(body, 'robe', { hi: 'tl', sh: 'br' });
        cv.commit(roof, 'robe', { hi: 'tl', sh: 'br' });
        cv.commit(cv.mask().rect(c - (half + 0.6 * w) * u, Y(10.4 - (big ? 1.8 : 1.4)), 2 * (half + 0.6 * w) * u, big ? 1.8 : 1.3), 'gold', { hi: 'top', sh: 'b' });
        cv.hdots(Math.round(c - halfTop * u), Math.round(c + halfTop * u) - 1, Math.round(Y(roofY) - 0.5), 'gold', 3, true);
        cv.dot(Math.round(c - 0.5), Math.round(Y(apex) + 0.2), 'gold', 4, true);  // finial
        if (!V.back) {
          // bulan sabit emas di depan (L: C 3x3 di antara atap dan pita); di 24x32 cukup satu kilau
          var ex = Math.round(V.side ? M.head.x + (big ? 5.5 : 4) * u : c - 0.5), ey = Math.round(Y(big ? 7 : 7.4));
          if (big) [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2], [2, 2]].forEach(function (p, i) { cv.dot(ex - 1 + p[0], ey - 1 + p[1], 'gold', i === 2 || i === 3 ? 4 : 3, true); });
          else cv.dot(ex, ey, 'gold', 4, true);
        }
      }
    }
  };
  for (var a in ACC) SE.Acc.items[a] = ACC[a];

  // HEAD: semua tutup kepala aksesori (lama + keenam baru). Tiap kelas lanjutan melepas semuanya dari preset lalu memasang
  // satu miliknya, jadi tepat satu tutup kepala, juga bila preset menulis "acc": ["cap"] atau ["ikat"] (applyClass)
  var HEAD = ['cap', 'beanie', 'headset'].concat(Object.keys(ACC));
  // base = kelas dasar; gear = gear dasar (boleh dikurangi, mis. tanpa topi penyihir); acc = satu-satunya aksesori tambahan
  var ADV = {
    paladin: { name: 'Paladin', base: 'warrior', weapon: 'sword', gear: ['armor', 'pauldrons'], acc: 'jamang', replace: HEAD, colors: { armor: '#e3cf8c' }, skill: 'slash' },
    berserker: { name: 'Berserker', base: 'warrior', weapon: 'sword', gear: ['armor', 'pauldrons'], acc: 'ikat', replace: HEAD, colors: { armor: '#4c4852', hat: '#cf3229' }, skill: 'slash' },
    archmage: { name: 'Archmage', base: 'wizard', weapon: 'staff', gear: ['robe'], acc: 'kuluk', replace: HEAD, colors: { robe: '#2a78b8', gem: '#ffe25a' }, skill: 'thunder' },
    priest: { name: 'Priest', base: 'wizard', weapon: 'staff', gear: ['robe'], acc: 'udeng', replace: HEAD, colors: { robe: '#ece5d3', gem: '#8fe07a', hat: '#f7f3ea' }, skill: 'heal' },
    hunter: { name: 'Hunter', base: 'archer', weapon: 'bow', gear: ['quiver', 'bracer'], acc: 'caping', replace: ['backpack'].concat(HEAD), colors: { leather: '#5a3a20', hat: '#d2ad62' }, skill: 'arrow' },
    thief: { name: 'Thief', base: 'archer', weapon: 'bow', gear: ['quiver', 'bracer'], acc: 'cadar', replace: ['backpack'].concat(HEAD), colors: { leather: '#b8924e', scarf: '#9a6ae0' }, skill: 'arrow' }
  };
  for (var id in ADV) SE.Rpg.classes[id] = ADV[id];
  SE.Rpg.advancedList = Object.keys(ADV);
  // tutup kepala: gear wizardHat + aksesori HEAD; kelas lanjutan memakai tepat satu (selfcheck-advanced.mjs)
  SE.Rpg.headwear = ['wizardHat'].concat(HEAD);
})(typeof globalThis !== 'undefined' ? globalThis : this);
