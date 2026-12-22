/* Sprite Lab — env-kit.js
 * Kit lingkungan piksel (grid 16 px, top-down 3/4) memakai mesin & palet yang sama dengan karakter.
 * SE.Env.render(id, frame) -> {w,h,data,anchor,footprint,seats,frames}
 * anchor = titik pijak di lantai (dipakai untuk urut-Y); footprint = petak lantai yang diblok (tile);
 * seats = titik duduk relatif anchor (untuk menempatkan karakter pose duduk/mengetik).
 * SE.Env.addKit(nama, {name, mats, items}) mendaftarkan kit opt-in (mis. env-cave.js); item kit tidak masuk list/env.png.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});
  var E = SE.PAL.env;

  function mats(cv) {
    cv.def('wood', E.kayu).def('woodL', E.kayuMuda).def('woodD', E.kayuTua)
      .def('wall', E.dinding).def('wallTop', E.dindingAtas).def('plint', E.plint)
      .def('carpet', E.karpet).def('carpet2', E.karpet2).def('tileF', E.ubin).def('tileF2', E.ubin2)
      .def('metal', E.logam).def('gear', '#3d404b').def('screen', E.layar).def('screenOff', E.layarMati)
      .def('code1', '#f3d36b').def('code2', '#f08a7a').def('code3', '#e8f4f2')
      .def('leaf', E.daun).def('leaf2', '#6fb35a').def('pot', E.pot).def('soil', '#4a3326')
      .def('sofa', E.sofa).def('glass', E.kaca).def('sky', '#f2c79a').def('paper', E.kertas)
      .def('chair', E.kursi).def('shelf', E.rak).def('red', '#c0453c').def('teal', '#2f9a96')
      .def('gold', '#e8c25a').def('purple', '#8a63c9').def('green', '#5aa65a').def('cream', '#e6d6b8')
      .def('mug', '#eeeae2').def('coffee', '#6b4630').def('rug', '#b4583a').def('rug2', '#e6c48a');
  }
  function fill(cv, x, y, w, h, m, lv) { cv.commit(cv.mask().rect(x, y, w, h), m, { lv: lv }); }

  var ITEMS = {
    /* ---------- tile lantai & dinding (tanpa garis luar, menyambung) ---------- */
    floor_wood_a: { w: 16, h: 16, kind: 'tile', name: 'Lantai kayu A', draw: function (cv) { planks(cv, [3, 11, 6, 14]); } },
    floor_wood_b: { w: 16, h: 16, kind: 'tile', name: 'Lantai kayu B', draw: function (cv) { planks(cv, [9, 2, 13, 7]); cv.dot(4, 9, 'wood', 2); cv.dot(5, 9, 'wood', 1); cv.dot(5, 10, 'wood', 2); } },
    floor_carpet_a: { w: 16, h: 16, kind: 'tile', name: 'Karpet A', draw: function (cv) { carpet(cv, 0); } },
    floor_carpet_b: { w: 16, h: 16, kind: 'tile', name: 'Karpet B', draw: function (cv) { carpet(cv, 1); } },
    floor_tile: { w: 16, h: 16, kind: 'tile', name: 'Ubin', draw: function (cv) {
      fill(cv, 0, 0, 16, 16, 'tileF', 3);
      fill(cv, 8, 0, 8, 8, 'tileF2', 3); fill(cv, 0, 8, 8, 8, 'tileF2', 3);
      cv.hdots(0, 15, 15, 'tileF', 2); cv.vdots(15, 0, 15, 'tileF', 2); cv.hdots(0, 15, 7, 'tileF', 2); cv.vdots(7, 0, 15, 'tileF', 2);
      cv.dot(1, 1, 'tileF', 4); cv.dot(9, 9, 'tileF', 4); cv.dot(2, 1, 'tileF', 4);
    } },
    wall: { w: 16, h: 32, kind: 'tile', name: 'Dinding + plint', draw: function (cv) { wall(cv); } },
    wall_window: { w: 32, h: 32, kind: 'tile', name: 'Dinding + jendela', draw: function (cv) {
      wall(cv);
      var f = cv.mask().rrect(4, 7, 24, 16, 1); cv.commit(f, 'woodL', { hi: 'tl', sh: 'br' });
      var gl = cv.mask().rect(6, 9, 20, 12); cv.commit(gl, 'glass', { lv: 3 });
      fill(cv, 6, 9, 20, 3, 'sky', 3); fill(cv, 6, 12, 20, 2, 'sky', 4);
      for (var i = 0; i < 5; i++) { cv.dot(9 + i, 18 - i, 'glass', 4); cv.dot(10 + i, 18 - i, 'glass', 4); cv.dot(18 + i, 19 - i, 'glass', 4); }
      cv.vdots(15, 9, 20, 'woodL', 2); cv.vdots(16, 9, 20, 'woodL', 4); cv.hdots(6, 25, 14, 'woodL', 3);
      var sill = cv.mask().rect(3, 22, 26, 2); cv.commit(sill, 'woodL', { hi: 'top', sh: 'b' });
      cv.hdots(4, 27, 24, 'wall', 2);
    } },
    wall_poster: { w: 16, h: 32, kind: 'tile', name: 'Dinding + poster', draw: function (cv) {
      wall(cv);
      var p = cv.mask().rect(3, 8, 10, 13); cv.commit(p, 'paper', { hi: 'tl', sh: 'br' });
      fill(cv, 4, 9, 8, 2, 'teal', 3);
      [[5, 3, 'gold'], [7, 5, 'red'], [9, 7, 'purple']].forEach(function (b) { fill(cv, b[0], 19 - b[1], 2, b[1], b[2], 3); cv.dot(b[0], 19 - b[1], b[2], 4); });
      cv.hdots(4, 11, 19, 'paper', 2); cv.dot(8, 7, 'red', 3);
    } },
    wall_clock: { w: 16, h: 32, kind: 'tile', name: 'Dinding + jam', draw: function (cv) {
      wall(cv);
      var c = cv.mask().ell(8, 13, 5, 5); cv.commit(c, 'woodD', { hi: 'tl', sh: 'br' });
      var face = cv.mask().ell(8, 13, 3.6, 3.6); cv.commit(face, 'paper', { hi: 'tl', sh: 'br' });
      cv.vdots(7, 10, 12, 'gear', 1); cv.hdots(8, 9, 12, 'gear', 1); cv.dot(7, 12, 'red', 3);
    } },
    wall_board: { w: 32, h: 32, kind: 'tile', name: 'Dinding + papan tulis', draw: function (cv) {
      wall(cv);
      var b = cv.mask().rect(3, 7, 26, 15); cv.commit(b, 'metal', { hi: 'tl', sh: 'br' });
      fill(cv, 4, 8, 24, 13, 'paper', 4);
      cv.hdots(6, 13, 10, 'teal', 2); cv.hdots(6, 10, 12, 'gear', 3); cv.hdots(6, 15, 14, 'gear', 3); cv.hdots(6, 11, 16, 'gear', 3);
      cv.hdots(18, 25, 11, 'red', 3); cv.dot(18, 13, 'red', 3); cv.dot(25, 13, 'red', 3); cv.hdots(18, 25, 15, 'red', 3); cv.dot(22, 18, 'gold', 3); cv.hdots(21, 23, 17, 'gold', 3);
      cv.hdots(4, 27, 21, 'metal', 2); cv.hdots(9, 11, 21, 'red', 3); cv.hdots(13, 14, 21, 'teal', 3);
    } },

    /* ---------- furnitur & dekorasi (dengan garis luar) ---------- */
    desk: { w: 48, h: 32, kind: 'prop', name: 'Meja kerja', anchor: { x: 24, y: 30 }, footprint: { w: 3, h: 1 },
      seats: [{ id: 'depan', dx: 0, dy: -20, dir: 'down', note: 'duduk di belakang meja, menghadap pemirsa' }, { id: 'belakang', dx: 0, dy: 12, dir: 'up', note: 'duduk di depan meja, membelakangi pemirsa' }],
      draw: function (cv) {
        var leg = cv.mask().rect(2, 16, 3, 14).rect(43, 16, 3, 14); cv.commit(leg, 'wood', { hi: 'l', sh: 'br' });
        var panel = cv.mask().rect(2, 16, 44, 10); cv.commit(panel, 'wood', { hi: 'none', sh: 'b' });
        fill(cv, 5, 17, 25, 8, 'woodD', 1);
        var dr = cv.mask().rect(31, 17, 12, 8); cv.commit(dr, 'wood', { hi: 'tl', sh: 'br' });
        cv.hdots(31, 42, 21, 'wood', 2); cv.hdots(35, 38, 19, 'metal', 4); cv.hdots(35, 38, 23, 'metal', 4);
        var top = cv.mask().rrect(0, 3, 48, 14, 1); cv.commit(top, 'woodL', { hi: 'top', sh: 'b' });
        cv.hdots(1, 46, 15, 'woodL', 2); cv.hdots(1, 46, 16, 'wood', 2);
        for (var x = 6; x < 44; x += 9) cv.hdots(x, x + 3, 7 + (x % 3), 'woodL', 4);
      } },
    monitor_front: { w: 20, h: 18, kind: 'prop', name: 'Monitor (menyala, animasi)', anchor: { x: 10, y: 17 }, frames: 4, onDesk: true,
      draw: function (cv, f) { monitor(cv, f, true); } },
    monitor_off: { w: 20, h: 18, kind: 'prop', name: 'Monitor (mati)', anchor: { x: 10, y: 17 }, onDesk: true,
      draw: function (cv) { monitor(cv, 0, false); } },
    monitor_back: { w: 20, h: 18, kind: 'prop', name: 'Monitor (punggung)', anchor: { x: 10, y: 17 }, onDesk: true,
      draw: function (cv) {
        var st = cv.mask().rect(7, 15, 6, 2).rect(9, 11, 2, 4); cv.commit(st, 'gear', { hi: 'tl', sh: 'br' });
        var b = cv.mask().rrect(1, 0, 18, 12, 2); cv.commit(b, 'gear', { hi: 'tl', sh: 'br' });
        var hump = cv.mask().rrect(5, 3, 10, 7, 2); cv.commit(hump, 'gear', { hi: 'tl', sh: 'br' });
        cv.hdots(7, 12, 5, 'gear', 1); cv.hdots(7, 12, 7, 'gear', 1); cv.dot(10, 9, 'teal', 4);
      } },
    keyboard: { w: 14, h: 5, kind: 'prop', name: 'Keyboard', anchor: { x: 7, y: 4 }, onDesk: true,
      draw: function (cv) {
        var k = cv.mask().rrect(0, 0, 14, 5, 1); cv.commit(k, 'metal', { hi: 'top', sh: 'br' });
        for (var y = 1; y <= 3; y++) for (var x = 1; x <= 12; x++) if ((x + y) % 2 === 0) cv.dot(x, y, 'metal', 4);
        cv.hdots(4, 9, 3, 'metal', 2);
      } },
    mug: { w: 6, h: 7, kind: 'prop', name: 'Mug kopi', anchor: { x: 3, y: 6 }, onDesk: true,
      draw: function (cv) {
        var m = cv.mask().rect(0, 1, 4, 5); cv.commit(m, 'mug', { hi: 'tl', sh: 'br' });
        var h = cv.mask().rect(4, 2, 1, 2); cv.commit(h, 'mug', { lv: 2 });
        cv.hdots(1, 2, 1, 'coffee', 2); cv.dot(1, 3, 'red', 3); cv.dot(2, 3, 'red', 3);
      } },
    papers: { w: 10, h: 7, kind: 'prop', name: 'Tumpukan kertas', anchor: { x: 5, y: 6 }, onDesk: true,
      draw: function (cv) {
        var p = cv.mask().rect(0, 2, 9, 4); cv.commit(p, 'paper', { hi: 'top', sh: 'br' });
        var p2 = cv.mask().rect(1, 0, 8, 4); cv.commit(p2, 'paper', { hi: 'top', sh: 'br' });
        cv.hdots(2, 6, 1, 'paper', 2); cv.hdots(2, 5, 2, 'paper', 2); cv.dot(7, 0, 'red', 3);
      } },
    chair_down: { w: 16, h: 26, kind: 'prop', name: 'Kursi (hadap depan)', anchor: { x: 8, y: 25 }, footprint: { w: 1, h: 1 }, draw: function (cv) { chair(cv, 'down'); } },
    chair_up: { w: 16, h: 26, kind: 'prop', name: 'Kursi (hadap belakang)', anchor: { x: 8, y: 25 }, footprint: { w: 1, h: 1 }, draw: function (cv) { chair(cv, 'up'); } },
    chair_left: { w: 16, h: 26, kind: 'prop', name: 'Kursi (hadap kiri)', anchor: { x: 8, y: 25 }, footprint: { w: 1, h: 1 }, draw: function (cv) { chair(cv, 'left'); } },
    chair_right: { w: 16, h: 26, kind: 'prop', name: 'Kursi (hadap kanan)', anchor: { x: 8, y: 25 }, footprint: { w: 1, h: 1 }, draw: function (cv) { cv.flip = true; chair(cv, 'left'); } },
    plant: { w: 16, h: 28, kind: 'prop', name: 'Tanaman', anchor: { x: 8, y: 27 }, footprint: { w: 1, h: 1 },
      draw: function (cv) {
        var pot = cv.mask().poly([[3, 18], [13, 18], [12, 27.5], [4, 27.5]]); cv.commit(pot, 'pot', { hi: 'l', sh: 'br' });
        var rim = cv.mask().rect(2, 17, 12, 2); cv.commit(rim, 'pot', { hi: 'top', sh: 'b' });
        cv.hdots(4, 11, 17, 'soil', 2);
        var lv = [[8, 9, 4, 6], [4.5, 12, 3.4, 4.2], [11.5, 12, 3.4, 4.2], [6, 5, 2.6, 4], [10.5, 5.5, 2.6, 4], [8, 2.5, 2, 2.6]];
        lv.forEach(function (l, i) { var m = cv.mask().ell(l[0], l[1], l[2], l[3]); cv.commit(m, i % 2 ? 'leaf2' : 'leaf', { hi: 'tl', sh: 'br' }); });
        cv.vdots(8, 7, 14, 'leaf', 1); cv.dot(5, 11, 'leaf', 1); cv.dot(11, 11, 'leaf2', 1);
      } },
    plant_big: { w: 20, h: 36, kind: 'prop', name: 'Tanaman besar', anchor: { x: 10, y: 35 }, footprint: { w: 1, h: 1 },
      draw: function (cv) {
        var pot = cv.mask().rrect(4, 26, 12, 10, 2); cv.commit(pot, 'cream', { hi: 'l', sh: 'br' });
        cv.hdots(5, 14, 27, 'soil', 2); cv.hdots(4, 15, 30, 'teal', 3);
        var st = cv.mask().seg(10, 26, 9, 10, 1.4).seg(9.5, 18, 5, 12, 1).seg(10, 16, 15, 9, 1); cv.commit(st, 'woodD', { lv: 2 });
        [[5, 10, 4, 3], [15, 8, 4, 3], [9, 5, 4, 3.4], [4, 18, 3.6, 2.6], [15.5, 17, 3.6, 2.6], [10, 13, 3, 2.4], [12, 2.6, 2.4, 2]].forEach(function (l, i) {
          var m = cv.mask().ell(l[0], l[1], l[2], l[3]); cv.commit(m, i % 2 ? 'leaf2' : 'leaf', { hi: 'tl', sh: 'br' });
          cv.dot(l[0], l[1], 'leaf', 1, true);
        });
      } },
    sofa: { w: 48, h: 28, kind: 'prop', name: 'Sofa', anchor: { x: 24, y: 27 }, footprint: { w: 3, h: 1 },
      seats: [{ id: 'kiri', dx: -9, dy: -4, dir: 'down' }, { id: 'kanan', dx: 9, dy: -4, dir: 'down' }],
      draw: function (cv) {
        var back = cv.mask().rrect(3, 1, 42, 14, 3); cv.commit(back, 'sofa', { hi: 'top', sh: 'br' });
        cv.vdots(24, 4, 13, 'sofa', 2);
        var seat = cv.mask().rect(6, 13, 36, 9); cv.commit(seat, 'sofa', { hi: 'top', sh: 'b' });
        cv.vdots(24, 13, 20, 'sofa', 2); cv.hdots(7, 41, 13, 'sofa', 4);
        var front = cv.mask().rect(5, 21, 38, 4); cv.commit(front, 'sofa', { lv: 2 });
        var arms = cv.mask().rrect(0, 8, 7, 17, 2).rrect(41, 8, 7, 17, 2); cv.commit(arms, 'sofa', { hi: 'top', sh: 'br' });
        cv.dot(2, 9, 'sofa', 4); cv.dot(43, 9, 'sofa', 4);
        var feet = cv.mask().rect(2, 25, 3, 2).rect(43, 25, 3, 2); cv.commit(feet, 'woodD', { lv: 2 });
        var pil = cv.mask().rrect(8, 6, 9, 8, 2); cv.commit(pil, 'gold', { hi: 'tl', sh: 'br' });
      } },
    bookshelf: { w: 32, h: 44, kind: 'prop', name: 'Rak buku', anchor: { x: 16, y: 43 }, footprint: { w: 2, h: 1 },
      draw: function (cv) {
        var c = cv.mask().rect(0, 0, 32, 44); cv.commit(c, 'shelf', { hi: 'tl', sh: 'br' });
        var top = cv.mask().rect(0, 0, 32, 3); cv.commit(top, 'shelf', { hi: 'top', sh: 'b' });
        var cols = ['red', 'teal', 'gold', 'purple', 'green', 'cream', 'sofa'];
        [4, 17, 30].forEach(function (y0, r) {
          fill(cv, 2, y0, 28, 11, 'shelf', 1);
          var x = 3, i = r * 3;
          while (x < 28) {
            var bw = 2 + ((i * 7) % 3), bh = 7 + ((i * 5) % 4), col = cols[(i * 3 + r) % cols.length];
            if (r === 1 && x > 19) { var pm = cv.mask().ell(25, y0 + 6, 3, 3); cv.commit(pm, 'leaf', { hi: 'tl', sh: 'br' }); fill(cv, 23, y0 + 8, 5, 3, 'pot', 3); break; }
            if (x + bw > 29) break;
            var b = cv.mask().rect(x, y0 + 11 - bh, bw, bh); cv.commit(b, col, { hi: 'l', sh: 'r' });
            cv.dot(x, y0 + 12 - bh + 1, col, 4); if (bh > 8) cv.hdots(x, x + bw - 1, y0 + 13 - bh + 2, col, 2);
            x += bw; i++;
          }
          cv.hdots(1, 30, y0 + 11, 'shelf', 4); cv.hdots(1, 30, y0 + 12, 'shelf', 2);
        });
      } },
    rug: { w: 64, h: 36, kind: 'floor', name: 'Karpet bulu', anchor: { x: 32, y: 35 },
      draw: function (cv) {
        var r = cv.mask().rrect(0, 0, 64, 36, 3); cv.commit(r, 'rug', { lv: 3 });
        var r2 = cv.mask().rrect(3, 3, 58, 30, 2); cv.commit(r2, 'rug2', { lv: 3 });
        var r3 = cv.mask().rrect(6, 6, 52, 24, 2); cv.commit(r3, 'rug', { lv: 3 });
        for (var x = 8; x < 56; x += 4) for (var y = 8; y < 28; y += 4) cv.dot(x + (y % 8 ? 2 : 0), y, 'rug2', 3);
        cv.hdots(4, 59, 33, 'rug', 2);
      } },
    coffee_table: { w: 32, h: 18, kind: 'prop', name: 'Meja kopi', anchor: { x: 16, y: 17 }, footprint: { w: 2, h: 1 },
      draw: function (cv) {
        var legs = cv.mask().rect(2, 8, 2, 9).rect(28, 8, 2, 9); cv.commit(legs, 'woodD', { hi: 'l', sh: 'r' });
        var top = cv.mask().rrect(0, 2, 32, 8, 2); cv.commit(top, 'wood', { hi: 'top', sh: 'b' });
        cv.hdots(1, 30, 9, 'wood', 2);
        var m = cv.mask().rect(6, 0, 4, 5); cv.commit(m, 'mug', { hi: 'tl', sh: 'br' });
        var bk = cv.mask().rect(18, 3, 9, 4); cv.commit(bk, 'teal', { hi: 'top', sh: 'br' });
        cv.hdots(18, 26, 3, 'paper', 4);
      } }
  };

  function planks(cv, seams) {
    // papan panjang: sambungan tipis, serat halus; kontras rendah agar lantai tenang
    for (var r = 0; r < 4; r++) {
      var y0 = r * 4;
      fill(cv, 0, y0, 16, 4, 'wood', 3);
      cv.hdots(0, 15, y0 + 3, 'wood', 2);
      var sx = seams[r];
      cv.vdots(sx, y0, y0 + 2, 'wood', 2);
      cv.dot((sx + 1) % 16, y0, 'wood', 4); cv.dot((sx + 2) % 16, y0, 'wood', 4);
      cv.dot((sx + 7) % 16, y0 + 1, 'wood', 2); cv.dot((sx + 8) % 16, y0 + 1, 'wood', 2);
    }
  }
  function carpet(cv, v) {
    fill(cv, 0, 0, 16, 16, v ? 'carpet2' : 'carpet', 3);
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
      if (((x + y * 3) % 5 === 0)) cv.dot(x, y, v ? 'carpet2' : 'carpet', 2);
      else if (v && (x * 7 + y) % 11 === 0) cv.dot(x, y, 'carpet2', 4);
      else if (!v && (x * 3 + y * 5) % 13 === 0) cv.dot(x, y, 'carpet', 4);
    }
  }
  function wall(cv) {
    var w = cv.w;
    fill(cv, 0, 0, w, 4, 'wallTop', 3); cv.hdots(0, w - 1, 0, 'wallTop', 4); cv.hdots(0, w - 1, 3, 'wallTop', 1);
    fill(cv, 0, 4, w, 23, 'wall', 3);
    cv.hdots(0, w - 1, 4, 'wall', 1); cv.hdots(0, w - 1, 5, 'wall', 2);
    for (var x = 0; x < w; x += 8) cv.vdots(x, 6, 24, 'wall', 4);
    cv.hdots(0, w - 1, 25, 'wall', 2); cv.hdots(0, w - 1, 26, 'wall', 2);
    fill(cv, 0, 27, w, 5, 'plint', 3); cv.hdots(0, w - 1, 27, 'plint', 4); cv.hdots(0, w - 1, 31, 'plint', 1);
  }
  function monitor(cv, f, on) {
    var st = cv.mask().rect(6, 15, 8, 2).rect(9, 12, 2, 3); cv.commit(st, 'gear', { hi: 'tl', sh: 'br' });
    var b = cv.mask().rrect(0, 0, 20, 13, 1); cv.commit(b, 'gear', { hi: 'tl', sh: 'br' });
    var s = cv.mask().rect(2, 2, 16, 9); cv.commit(s, on ? 'screen' : 'screenOff', { lv: on ? 1 : 3 });
    if (!on) { cv.dot(14, 3, 'screenOff', 4); cv.dot(15, 3, 'screenOff', 4); cv.dot(16, 4, 'screenOff', 4); return; }
    // kode bergulir: baris bergeser setiap frame, kursor berkedip
    var lines = [[0, 7, 'code1'], [2, 9, 'code3'], [2, 5, 'code2'], [0, 10, 'code3'], [2, 6, 'code1'], [4, 8, 'code3'], [0, 4, 'code2'], [2, 11, 'code3']];
    for (var r = 0; r < 4; r++) {
      var L = lines[(r + f) % lines.length], y = 3 + r * 2;
      cv.hdots(3 + L[0], 3 + L[0] + L[1] - 1, y, L[2], 3);
    }
    if (f % 2 === 0) cv.dot(4 + lines[(3 + f) % lines.length][0] + lines[(3 + f) % lines.length][1], 9, 'code3', 4);
    cv.hdots(2, 17, 2, 'screen', 2);
    cv.dot(17, 10, 'teal', 4);
  }
  function chair(cv, dir) {
    var base = cv.mask().seg(8, 21, 2, 23.5, 1.4).seg(8, 21, 14, 23.5, 1.4).seg(8, 21, 8, 24.5, 1.4); cv.commit(base, 'gear', { hi: 'top', sh: 'br' });
    var post = cv.mask().rect(7, 17, 2, 5); cv.commit(post, 'metal', { hi: 'l', sh: 'r' });
    if (dir === 'down') {
      var back = cv.mask().rrect(2, 0, 12, 12, 3); cv.commit(back, 'chair', { hi: 'tl', sh: 'br' });
      cv.hdots(4, 11, 2, 'chair', 4);
      var seat = cv.mask().rrect(1, 11, 14, 7, 2); cv.commit(seat, 'chair', { hi: 'top', sh: 'b' });
    } else if (dir === 'up') {
      var seat2 = cv.mask().rrect(1, 9, 14, 7, 2); cv.commit(seat2, 'chair', { hi: 'top', sh: 'b' });
      var back2 = cv.mask().rrect(2, 4, 12, 13, 3); cv.commit(back2, 'chair', { hi: 'tl', sh: 'br' });
      cv.vdots(7, 7, 14, 'chair', 2); cv.vdots(8, 7, 14, 'chair', 4);
    } else {
      var seat3 = cv.mask().rrect(1, 12, 13, 6, 2); cv.commit(seat3, 'chair', { hi: 'top', sh: 'b' });
      var back3 = cv.mask().rrect(10, 0, 4, 16, 2); cv.commit(back3, 'chair', { hi: 'tl', sh: 'br' });
      var arm = cv.mask().rect(3, 9, 7, 2); cv.commit(arm, 'gear', { hi: 'top', sh: 'b' });
    }
  }

  // opt-in kits (env-cave.js): own items and materials, kept out of ITEMS and list so the default atlas never changes
  var KITS = {}, KIT_OF = {}, own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  function addKit(name, def) {
    Object.keys(def.items).forEach(function (k) { if (own(ITEMS, k) || own(KIT_OF, k)) throw new Error('duplicate environment item: ' + k); KIT_OF[k] = name; });
    // def.list: the items its atlas (env-<kit>.png) holds, default all; the rest render (and pack for --godot) but stay out of it
    KITS[name] = { name: def.name, mats: def.mats, items: def.items, list: def.list || Object.keys(def.items) };
  }

  var cache = {};
  function render(id, frame) {
    var kit = own(KIT_OF, id) ? KITS[KIT_OF[id]] : null, it = kit ? kit.items[id] : own(ITEMS, id) ? ITEMS[id] : null;
    if (!it) throw new Error('unknown environment item: ' + id);
    frame = frame || 0;
    var key = id + '|' + frame;
    if (cache[key]) return cache[key];
    var flat = it.kind === 'tile', pad = flat ? 0 : it.pad !== undefined ? it.pad : 1;  // props diberi 1 px tepi agar garis luar tidak terpotong (pad 0: digambar dengan tepi sendiri)
    var cv = new SE.Canvas(it.w + pad * 2, it.h + pad * 2);
    if (kit) kit.mats(cv); else mats(cv);
    cv.ox = pad; cv.oy = pad;
    it.draw(cv, frame);
    cv.flip = false;
    var data = cv.render({ outline: !flat, ao: !flat });
    var an = it.anchor || { x: 0, y: 0 };
    var r = { id: id, pad: pad, w: cv.w, h: cv.h, data: data, kind: it.kind, anchor: { x: an.x + pad, y: an.y + pad }, footprint: it.footprint || null, seats: it.seats || null, frames: it.frames || 1, oob: cv.oob, name: it.name, onDesk: !!it.onDesk, palette: cv.palette(), kit: kit ? KIT_OF[id] : null, side: it.side || null, state: it.state || null,
      lights: cv.lights || null, panes: cv.panes || null, smoke: cv.smoke || null, flicker: it.flicker ? 1 : 0 };
    cache[key] = r;
    return r;
  }

  // util: shared helpers for item packs that extend the kit; add() registers more items.
  SE.Env = { items: ITEMS, list: Object.keys(ITEMS), render: render, TILE: 16, kits: KITS, addKit: addKit,
    util: { fill: fill, planks: planks, carpet: carpet, wall: wall, monitor: monitor, chair: chair },
    add: function (more) { for (var k in more) { ITEMS[k] = more[k]; if (SE.Env.list.indexOf(k) < 0) SE.Env.list.push(k); } } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
