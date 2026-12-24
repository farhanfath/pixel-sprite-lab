/* Sprite Lab — rpg.js
 * Perlengkapan RPG sebagai lapisan tambahan, tanpa mengubah karakter dasar:
 *  - WEAPONS: pedang, tongkat, busur. Dipegang di tangan saat pose aksi, disandang di punggung saat pose lain.
 *  - GEAR: lapisan kelas (jubah, topi penyihir, zirah, pelindung bahu, tabung panah, pelindung lengan),
 *    antarmuka sama dengan aksesori (layer/draw/mid) jadi ikut urutan lapisan character.js.
 *  - CLASSES: wizard, warrior, archer = senjata + gear + warna. applyClass(preset, id) -> salinan preset.
 *  - SKILLS: skill khas tiap elemen (fireball, icespike, thunder, poisonrain, heal) = pose + efek dari Vfx + elemen bawaan.
 *    Halaman RPG Kit membaca daftar ini, jadi skill baru cukup satu entri di sini (efeknya satu entri di vfx.js).
 * Arah senjata "lokal": x = ke depan/keluar dari tangan pemegang, y = ke bawah. Ukuran dalam piksel skala L.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  function U(M) { return M.big ? 1 : 0.65; }
  function add(a, d, s) { return [a[0] + d[0] * s, a[1] + d[1] * s]; }
  function norm(d) { var L = Math.hypot(d[0], d[1]) || 1; return [d[0] / L, d[1] / L]; }

  // pose yang memegang senjata di tangan; pose lain menyandangnya di punggung
  var HOLD = ['idle', 'walk', 'run', 'attack', 'hurt', 'jump'];

  var WEAPONS = {
    sword: {
      name: 'Pedang', grip: 'swing', reach: 9.5,
      rest: { side: [0.45, 0.9], front: [0.4, 0.92], back: [0.4, 0.92] },
      // lengan terlempar keluar (hurt, jump) dari depan/belakang: bilah turun ke dalam supaya tetap di frame
      flail: [-0.25, 0.97],
      // per frame attack (null = sikap istirahat)
      attack: {
        side: [[-0.5, -0.87], [0.7, -0.7], [0.82, 0.57], [0.5, 0.87]],
        front: [[0.35, -0.94], [-0.6, -0.8], [-0.55, 0.83], null],
        back: [[0.35, -0.94], [-0.5, -0.87], [-0.2, -0.98], null]
      },
      stow: { front: { at: [4, -0.5], dir: [-0.6, 0.8] }, side: { at: [3.6, 0], dir: [0.2, 0.98] } },
      draw: function (cv, M, h, d) {
        var u = U(M), p = [-d[1], d[0]], bw = M.big ? 2 : 1.2;
        var b0 = add(h, d, 1.8 * u), b1 = add(h, d, (this.reach - 1.4) * u), tip = add(h, d, this.reach * u);
        cv.commit(cv.mask().seg(b0[0], b0[1], b1[0], b1[1], bw), 'blade', { hi: 'l', sh: 'br' });
        cv.commit(cv.mask().seg(b1[0], b1[1], tip[0], tip[1], bw * 0.6), 'blade', { lv: 3 });
        var gc = add(h, d, 1.2 * u), g0 = add(gc, p, 1.8 * u), g1 = add(gc, p, -1.8 * u);
        cv.commit(cv.mask().seg(g0[0], g0[1], g1[0], g1[1], M.big ? 1.2 : 1), 'gold', { hi: 'top', sh: 'b' });
        var p0 = add(h, d, -1.4 * u);
        cv.commit(cv.mask().seg(p0[0], p0[1], gc[0], gc[1], M.big ? 1.3 : 1), 'leather', { lv: 2 });
        if (M.big) cv.dot(p0[0], p0[1], 'gold', 3);
        return tip;
      }
    },
    staff: {
      name: 'Tongkat sihir', grip: 'swing', reach: 12, hold: ['cast'], stowIn: ['jump'], flail: [-0.3, -0.95],
      rest: { side: [0.14, -0.99], front: [0.12, -0.99], back: [0.12, -0.99] },
      attack: {
        side: [[-0.7, -0.7], [0.3, -0.95], [0.42, -0.9], [0.3, -0.95]],
        front: [[0.2, -0.98], [-0.3, -0.95], [-0.5, 0.86], null],
        back: [[0.2, -0.98], [-0.3, -0.95], [-0.1, -0.99], null]
      },
      stow: { front: { at: [4.5, 2], dir: [0.42, -0.9] }, side: { at: [3, 2], dir: [0.35, -0.94] } },
      draw: function (cv, M, h, d) {
        var u = U(M), t0 = add(h, d, -5 * u), t1 = add(h, d, 11 * u), orb = add(h, d, 12.4 * u), r = M.big ? 1.8 : 1.2;
        cv.commit(cv.mask().seg(t0[0], t0[1], t1[0], t1[1], M.big ? 1.4 : 1), 'staff', { hi: 'l', sh: 'r' });
        var p = [-d[1], d[0]], c0 = add(add(h, d, 11 * u), p, 1.4 * u), c1 = add(add(h, d, 11 * u), p, -1.4 * u);
        cv.commit(cv.mask().seg(c0[0], c0[1], c1[0], c1[1], 1), 'gold', { lv: 3 });
        cv.commit(cv.mask().ell(orb[0], orb[1], r, r), 'gem', { hi: 'tl', sh: 'br' });
        if (M.big) cv.dot(orb[0] - 0.6, orb[1] - 0.6, 'gem', 4);
        return orb;
      }
    },
    bow: {
      name: 'Busur', grip: 'shoot', reach: 0,
      rest: { side: [1, 0.12], front: [1, 0.12], back: [1, 0.12] },
      // arah bidik per frame attack; frame 1 = tali ditarik + anak panah terpasang
      attack: {
        side: [[0.96, 0.28], [1, 0], [1, 0], [0.96, 0.28]],
        front: [[0.3, 0.95], [0, 1], [0, 1], null],
        back: [[1, 0.1], [1, -0.3], [1, -0.3], null]
      },
      pull: [0, 1, 0, 0], arrow: [1, 1, 0, 0],
      stow: { front: { at: [3.4, 3], dir: [0.8, 0.6] }, side: { at: [3, 3], dir: [1, 0.15] } },
      draw: function (cv, M, h, d, st) {
        if (st && st.big) return this.drawBig(cv, h, d, st);
        var u = U(M), p = [-d[1], d[0]], pull = st && st.pull || 0;
        var tA = add(add(h, p, 6 * u), d, -2 * u), mA = add(add(h, p, 3.4 * u), d, -0.3 * u);
        var tB = add(add(h, p, -6 * u), d, -2 * u), mB = add(add(h, p, -3.4 * u), d, -0.3 * u);
        var nock = add(h, d, -(2.2 + 2.6 * pull) * u);
        var s = cv.mask().seg(tA[0], tA[1], nock[0], nock[1], 1).seg(nock[0], nock[1], tB[0], tB[1], 1);
        cv.commit(s, 'paper', { lv: 3, cast: false });
        cv.commit(cv.mask().path([tA, mA, h, mB, tB], M.big ? 1.4 : 1), 'staff', { hi: 'l', sh: 'br' });
        if (st && st.arrow) {
          var head = add(h, d, 2.6 * u);
          cv.commit(cv.mask().seg(nock[0], nock[1], head[0], head[1], 1), 'staff', { lv: 3, cast: false });
          cv.dot(head[0], head[1], 'blade', 4); cv.dot(nock[0], nock[1], 'red', 3);
        }
        return add(h, d, 2 * u);
      },
      // pose battle: busur 19 px, kayu gelap, tali tanpa garis luar supaya celah di antara tali dan kayu tetap terbuka
      drawBig: function (cv, h, d, st) {
        var p = [-d[1], d[0]], nock = add(h, d, -3.4 - (st.pull || 0));
        function at(s, b) { return add(add(h, p, s), d, -b); }
        cv.commit(cv.mask().path([at(8.6, 3.4), nock, at(-8.6, 3.4)], 1), 'paper', { lv: 3, cast: false, line: false });
        if (st.arrow) {
          var head = add(h, d, 2.2);
          cv.commit(cv.mask().seg(nock[0], nock[1], head[0], head[1], 1), 'paper', { lv: 4, cast: false });
          cv.dot(head[0], head[1], 'blade', 4); cv.dot(nock[0], nock[1], 'red', 3);
        }
        cv.commit(cv.mask().path([at(9.4, 2.6), at(8, 2.8), at(4.4, 0.6), h, at(-4.4, 0.6), at(-8, 2.8), at(-9.4, 2.6)], st.thick ? 2.4 : 1.5), st.wood || 'belt', { hi: st.thick ? 'tl' : 'l', sh: st.thick ? 'none' : 'br', cast: false });  // thick: tetap terbaca di depan celana gelap
        return add(h, d, 2);
      }
    }
  };

  // Di mana dan ke arah mana senjata digambar untuk satu frame: {mode:'hand'|'stow', at, d, st} (koordinat logis)
  function place(W, M, V, rig, pose, f) {
    var view = V.side ? 'side' : V.back ? 'back' : 'front', u = U(M);
    // pose battle dengan pisau di tangan (rig.knife): busur besar tersandang di punggung, ikut badan
    if (rig.knife) return { mode: 'stow', at: [M.cx + 8.4 + (rig.shift || 0) + (rig.lean || 0) * 0.2, M.torso.y + 4], d: norm([1, 0.24]), st: { big: true } };
    if (rig.blade) return { mode: 'hand', at: SE.Body.handPos(rig.hold), d: norm(rig.blade), st: rig.draw };  // pose battle
    var inHand = (HOLD.indexOf(pose) >= 0 || (W.hold && W.hold.indexOf(pose) >= 0)) && !(W.stowIn && W.stowIn.indexOf(pose) >= 0);
    if (pose === 'ko' && f > 0) inHand = false;
    if (!inHand) {
      var S = W.stow[view === 'side' ? 'side' : 'front'], sx = view === 'back' ? -1 : 1;
      var base = view === 'side' ? M.cx : M.cx;
      return { mode: 'stow', at: [base + S.at[0] * u * sx, M.torso.y + S.at[1] * u], d: norm([S.dir[0] * sx, S.dir[1]]), st: {} };
    }
    var ld = (pose === 'attack' && W.attack[view][f]) || (W.flail && view !== 'side' && (pose === 'hurt' || pose === 'jump') && W.flail) || W.rest[view];
    var hand = SE.Body.handPos(rig.hold);
    return { mode: 'hand', at: hand, d: norm([ld[0] * rig.fwd, ld[1]]), st: pose === 'attack' && W.pull ? { pull: W.pull[f], arrow: W.arrow[f] } : {} };
  }

  /* ---------- gear kelas: antarmuka sama dengan aksesori (layer + draw, opsional mid) ---------- */
  var GEAR = {
    wizardHat: {
      name: 'Topi penyihir', layer: 'head',
      draw: function (cv, M, V) {
        var big = M.big, c = M.cx + (V.side ? (big ? 0.8 : 0.5) : 0), by = M.head.y + (big ? 3.4 : 2.4), mk = cv.mask();
        var bend = V.side ? 1 : V.back ? -1 : 1;  // ujung topi terkulai ke belakang (samping) / ke satu sisi
        if (big) mk.poly([[c - 6, by + 0.4], [c - 2.6, by - 4.6], [c + 0.6 * bend, by - 7], [c + 5 * bend, by - 5.8], [c + 3.2 * bend, by - 4.8], [c + 6, by + 0.4]]);
        else mk.poly([[c - 4.4, by + 0.4], [c - 1.8, by - 2.8], [c + 0.4 * bend, by - 4.2], [c + 3.6 * bend, by - 3.6], [c + 2.4 * bend, by - 2.8], [c + 4.4, by + 0.4]]);
        var brim = cv.mask();
        if (V.side) brim.rrect(M.head.x - (big ? 3 : 2), by, M.head.w + (big ? 5 : 3), big ? 2 : 1, big ? 1 : 0);
        else brim.ell(c, by + 0.6, big ? 10.4 : 7.6, big ? 1.8 : 1.2);
        // rambut di atas pinggiran topi yang tidak tertutup topi dihapus (kuncir, sanggul, jambul tidak menembus topi)
        var hair = cv.idx.hair, top = cv.Y(Math.floor(by + 0.6));
        for (var y = 0; y < top; y++) for (var x = 0; x < cv.w; x++) {
          var i = y * cv.w + x;
          if (cv.m[i] === hair && !mk.d[i] && !brim.d[i]) cv.m[i] = -1;
        }
        cv.commit(mk, 'robe', { hi: 'tl', sh: 'br' });
        cv.commit(brim, 'robe', { hi: 'top', sh: 'b' });
        var band = Math.round(by - (big ? 1 : 0.6));
        cv.hdots(c - (big ? 4 : 3), c + (big ? 4 : 3), band, 'gold', 3, true);
        if (big && !V.back) { cv.dot(c - 1, by - 4, 'gold', 4, true); cv.dot(c - 1, by - 3, 'gold', 2, true); }
      }
    },
    robe: {
      name: 'Jubah', layer: 'outer',
      draw: function (cv, M, V, rig) {
        var t = M.torso, big = M.big, mk = cv.mask(), y0 = t.y, y1 = t.y + t.h - 1;
        if (V.front) { var pw = big ? 3 : 2; mk.rect(t.x, y0, pw, t.h).rect(t.x + t.w - pw, y0, pw, t.h); }
        else if (V.back) mk.rrect(t.x, y0, t.w, t.h, big ? 2 : 1);
        else mk.rect(M.torsoSide.x + (big ? 3 : 2), y0, M.torsoSide.w - (big ? 3 : 2), t.h).rect(M.torsoSide.x, y0, 1, t.h);
        cv.commit(mk, 'robe', { hi: 'tl', sh: 'br' });
        if (V.front && big) { cv.vdots(t.x + 2, y0, y1, 'gold', 3, true); cv.vdots(t.x + t.w - 3, y0, y1, 'gold', 3, true); }
        // rok jubah: mengikuti pinggul seperti rok panjang (digambar tanpa geser badan, sama seperti bawahan)
        var oy = cv.oy; cv.oy = 0;
        SE.Outfit.skirtShape(cv, M, V, rig, M.footY - M.hipY - (big ? 2 : 1) - rig.hipDy, 'robe');
        if (V.front && !rig.sit) cv.vdots(M.cx - 1, M.hipY + rig.hipDy + 1, M.footY - (big ? 3 : 2), 'robe', 1, true);
        cv.oy = oy;
        cv.hdots(V.side ? M.torsoSide.x : t.x, V.side ? M.torsoSide.x + M.torsoSide.w - 1 : t.x + t.w - 1, y1, 'gold', 3, true);
      }
    },
    armor: {
      name: 'Zirah ringan', layer: 'outer',
      draw: function (cv, M, V) {
        var t = M.torso, big = M.big, mk = cv.mask(), h = big ? 8 : 5;
        if (V.side) mk.rrect(M.torsoSide.x - (big ? 1 : 0), t.y + 1, M.torsoSide.w + (big ? 1 : 0), h, big ? 2 : 1);
        else mk.rrect(t.x, t.y + 1, t.w, h, big ? 3 : 1);
        cv.commit(mk, 'armor', { hi: 'tl', sh: 'br', deep: true });
        if (V.front) { if (big) { cv.vdots(M.cx - 1, t.y + 2, t.y + h - 1, 'armor', 4, true); cv.hdots(t.x + 2, t.x + t.w - 3, t.y + h - 2, 'armor', 2, true); } else cv.vdots(M.cx - 1, t.y + 2, t.y + h - 1, 'armor', 4, true); }
        if (V.back && big) cv.hdots(t.x + 2, t.x + t.w - 3, t.y + 4, 'armor', 2, true);
        var by = t.y + t.h - (big ? 2 : 1), x0 = V.side ? M.torsoSide.x : t.x, x1 = V.side ? M.torsoSide.x + M.torsoSide.w - 1 : t.x + t.w - 1;
        cv.commit(cv.mask().rect(x0, by, x1 - x0 + 1, big ? 2 : 1), 'leather', { hi: 'top', sh: 'b' });
        if (V.front) cv.dot(M.cx - 1, by, 'gold', 4, true);
      }
    },
    pauldrons: {
      name: 'Pelindung bahu', layer: 'arms',
      draw: function (cv, M, V, rig) {
        var big = M.big, y = M.shoulderY + rig.body - (big ? 0.6 : 0.4), mk = cv.mask(), rx = big ? 2.6 : 1.7, ry = big ? 1.9 : 1.2;
        if (V.side) mk.ell(M.cx + 0.4 + (rig.shift || 0) + (rig.lean || 0), y, rx, ry);
        else if (rig.pads) rig.pads.forEach(function (p, i) { mk.ell(p[0] + (i ? -1.1 : 1.1), p[1] - 0.6, rx, ry); });  // real-time: ikut bahu
        else mk.ell(M.torso.x - 0.2, y, rx, ry).ell(M.torso.x + M.torso.w + 0.2, y, rx, ry);
        cv.commit(mk, 'armor', { hi: 'tl', sh: 'br' });
      }
    },
    quiver: {
      name: 'Tabung panah', layer: 'outer',
      // tali tabung dari bahu kanan tokoh ke pinggul kiri (menyilang tali tas selempang bila ada)
      draw: function (cv, M, V) {
        var t = M.torso, big = M.big, s = cv.mask();
        if (V.front) s.seg(t.x + (big ? 2.5 : 1.5), t.y + 0.2, t.x + t.w - (big ? 3 : 2), t.y + (big ? 8 : 5), big ? 1.2 : 1);
        else if (V.back) s.seg(t.x + t.w - (big ? 2.5 : 1.5), t.y + 0.2, t.x + (big ? 3 : 2), t.y + (big ? 8 : 5), big ? 1.2 : 1);
        else s.seg(M.torsoSide.x + M.torsoSide.w - 1, t.y, M.torsoSide.x + 1, t.y + (big ? 6 : 4), big ? 1.2 : 1);
        cv.commit(s, 'leather', { lv: 2, cast: false });
      },
      mid: function (cv, M, V) {
        var t = M.torso, big = M.big, u = U(M), mk = cv.mask(), a, b;
        if (V.back) { a = [M.cx + 2.6 * u, t.y - 1.5 * u]; b = [M.cx - 2 * u, t.y + 9 * u]; }
        else if (V.side) { a = [M.torsoSide.x + M.torsoSide.w + 0.6 * u, t.y - 1.6 * u]; b = [M.torsoSide.x + M.torsoSide.w + 1.6 * u, t.y + 8 * u]; }
        else { a = [t.x + t.w + 3 * u, t.y - 3 * u]; b = null; }
        if (b) { mk.seg(a[0], a[1], b[0], b[1], big ? 3.2 : 2.2); cv.commit(mk, 'leather', { hi: 'l', sh: 'r' }); }
        // bulu panah mencuat di atas bahu
        var n = big ? 3 : 2;
        for (var i = 0; i < n; i++) {
          var fx = a[0] + (i - (n - 1) / 2) * (big ? 1.2 : 1), fy = a[1] - (big ? 2 : 1) + (i % 2);
          cv.commit(cv.mask().seg(fx, fy, fx, fy + (big ? 2 : 1), 1), i % 2 ? 'paper' : 'red', { hi: 'top', sh: 'b' });
        }
      }
    },
    bracer: {
      name: 'Pelindung lengan', layer: 'arms',
      draw: function (cv, M, V, rig) {
        var a = rig.hold; if (!a || (a.z !== 'front' && a.z !== 'over')) return;
        var p0 = SE.Body.pointAt(a.pts, 0.72), p1 = SE.Body.pointAt(a.pts, 0.9);
        cv.commit(cv.mask().seg(p0[0], p0[1], p1[0], p1[1], M.armW + (M.big ? 0.4 : 0.2)), 'leather', { hi: 'l', sh: 'br' });
      }
    }
  };

  // Kelas = senjata + gear + warna bawaan; replace = aksesori yang bentrok dengan gear (topi lain, ransel)
  var CLASSES = {
    wizard: { name: 'Wizard', weapon: 'staff', gear: ['robe', 'wizardHat'], replace: ['cap', 'beanie', 'headset'], colors: { robe: '#4b3d8f', gem: '#7fd8ff' }, skill: 'fireball' },
    warrior: { name: 'Warrior', weapon: 'sword', gear: ['armor', 'pauldrons'], replace: [], colors: { armor: '#a9b2bf' }, skill: 'slash' },
    archer: { name: 'Archer', weapon: 'bow', gear: ['quiver', 'bracer'], replace: ['backpack'], colors: { leather: '#7a4e2e' }, skill: 'arrow' }
  };

  /* Skill per elemen. pose + on: event pose yang memicu efek (cast: 'release'). projectile: efek yang terbang ke target lalu
     impact di titik kena; tanpa projectile, impact muncul di at: 'target' (kaki target) atau 'self' (kaki pemakai).
     element: warna bawaan (bisa diganti, mis. --vfx). react: cara target bereaksi di Arena
     (hit: terpental + kilat putih, freeze: membeku biru, shock: kilat + gemetar, poison: kehijauan, heal: pemakai menyala). */
  var SKILLS = {
    fireball: { name: 'Fireball', element: 'fire', pose: 'cast', on: 'release', projectile: 'fireball', impact: 'explosion', react: 'hit' },
    icespike: { name: 'Ice spike', element: 'ice', pose: 'cast', on: 'release', impact: 'icespike', at: 'target', react: 'freeze' },
    thunder: { name: 'Thunder bolt', element: 'electric', pose: 'cast', on: 'release', impact: 'thunder', at: 'target', react: 'shock' },
    poisonrain: { name: 'Poison rain', element: 'poison', pose: 'cast', on: 'release', impact: 'poisonrain', at: 'target', react: 'poison' },
    heal: { name: 'Heal', element: 'light', pose: 'cast', on: 'release', impact: 'heal', at: 'self', react: 'heal' }
  };

  // Salinan preset dengan kelas terpasang. Preset asli tidak diubah; warna yang sudah diset preset menang.
  function applyClass(P, id) {
    var C = Object.prototype.hasOwnProperty.call(CLASSES, id) ? CLASSES[id] : null;  // not "constructor" & co
    if (!C) throw new Error('unknown class: ' + id + ' (one of: ' + Object.keys(CLASSES).join(', ') + ')');
    var Q = JSON.parse(JSON.stringify(P));
    Q.class = id;
    Q.weapon = P.weapon || C.weapon;
    Q.gear = C.gear.slice();
    // C.acc: the one accessory of an advanced class (rpg-advanced.js); base classes have none
    Q.acc = (P.acc || []).filter(function (a) { return C.replace.indexOf(a) < 0 && a !== C.acc; }).concat(C.acc ? [C.acc] : []);
    Q.colors = Object.assign({}, C.colors, P.colors || {});
    return Q;
  }

  // Gambar senjata satu frame. stage: 'behind' (sebelum badan), 'mid' (punggung), 'front' (paling depan, lalu tangan di atasnya)
  function drawWeapon(cv, M, V, rig, W, wp, stage) {
    var want = wp.mode === 'stow' ? (V.front ? 'behind' : 'mid') : (rig.wz || (V.back ? 'behind' : 'front'));
    if (want !== stage) return null;
    var ox = cv.ox, oy = cv.oy;
    cv.ox = 0; cv.oy = wp.mode === 'stow' ? rig.body : 0;
    var tip = W.draw(cv, M, wp.at, wp.d, wp.st);
    if (stage === 'front' && rig.hold.z !== 'back') SE.Body.drawHand(cv, M, rig.hold);
    cv.ox = ox; cv.oy = oy;
    return tip;
  }

  // pisau pendek: pedang yang dipotong; bukan senjata kelas, jadi tidak ada di WEAPONS
  function drawKnife(cv, M, rig) {
    var tip = WEAPONS.sword.draw.call({ reach: 8 }, cv, M, SE.Body.handPos(rig.hold), norm(rig.blade));
    SE.Body.drawHand(cv, M, rig.hold);
    return tip;
  }

  SE.Rpg = {
    weapons: WEAPONS, gear: GEAR, classes: CLASSES, skills: SKILLS, HOLD: HOLD,
    weaponList: Object.keys(WEAPONS), gearList: Object.keys(GEAR), classList: Object.keys(CLASSES), skillList: Object.keys(SKILLS),
    place: place, drawWeapon: drawWeapon, drawKnife: drawKnife, applyClass: applyClass
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
