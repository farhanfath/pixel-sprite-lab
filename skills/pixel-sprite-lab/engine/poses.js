/* Sprite Lab — poses.js
 * Rangka (rig) per pose x arah x frame, dihitung dari ukuran tubuh M (jadi berlaku untuk dua skala).
 * Koordinat logis: tampak depan/belakang apa adanya, tampak samping = menghadap kiri
 * (arah kanan dirender dengan mirror + penanganan aksesori asimetris).
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  var POSES = {
    idle: { name: 'Berdiri', frames: [700, 450, 700, 130], loop: true },
    walk: { name: 'Jalan', frames: [140, 140, 140, 140], loop: true },
    sit: { name: 'Duduk', frames: [900, 600, 130], loop: true },
    type: { name: 'Mengetik', frames: [110, 110, 110, 110], loop: true },
    talk: { name: 'Bicara', frames: [150, 150, 150, 150], loop: true },
    read: { name: 'Membaca', frames: [900, 900, 900, 140], loop: true },
    // pose aktivitas tambahan
    run: { name: 'Lari', frames: [95, 95, 95, 95], loop: true },
    cheer: { name: 'Sorak', frames: [260, 260], loop: true },
    stretch: { name: 'Peregangan', frames: [800, 800], loop: true },
    play: { name: 'Main (ping-pong)', frames: [200, 200], loop: true },
    game: { name: 'Main game', frames: [150, 150], loop: true },
    use: { name: 'Pakai alat', frames: [380, 380], loop: true },
    sleep: { name: 'Tidur', frames: [1000, 1000], loop: true },
    // aksi: ancang-ancang, kumpulkan tenaga, lepas (frame 2 = event 'release' di titik r.release), pulih. Sekali jalan.
    cast: { name: 'Mengeluarkan skill', frames: [180, 140, 120, 260], loop: false, release: 2 }
  };
  var DIRS = ['down', 'up', 'left', 'right'];
  var DIR_NAMES = { down: 'Depan', up: 'Belakang', left: 'Kiri', right: 'Kanan' };

  function mx(M, p) { return [M.W - p[0], p[1]]; }

  function base() {
    return { body: 0, head: [0, 0], arms: [], legs: [], eyes: 'open', mouth: 'closed', brow: 0, sit: false, hipDy: 0, sway: 0, prop: null };
  }

  /* ---- depan & belakang ---- */
  function armFB(M, r, o) {
    o = o || {};
    var sx = M.torso.x - M.armW / 2, sy = M.shoulderY + r.body;
    var e = o.e || [sx - 0.2, sy + M.upper], w = o.w || [sx + 0.1, sy + M.upper + M.fore];
    return [[sx, sy], e, w];
  }
  function legsFB(M, r, liftL, liftR) {
    var hy = M.hipY + 2 + r.hipDy;
    [[M.legX, liftL], [M.W - M.legX, liftR]].forEach(function (a, i) {
      r.legs.push({ who: i === 0 ? 'A' : 'B', pts: [[a[0], hy], [a[0], M.footY - a[1]]], foot: [a[0], M.footY - a[1]], lift: a[1] });
    });
  }
  function sitLegsFB(M, r) {
    var hy = M.hipY + r.hipDy, kneeY = hy + (M.big ? 3.5 : 2.2);
    [M.legX - 0.3, M.W - M.legX + 0.3].forEach(function (x, i) {
      r.legs.push({ who: i === 0 ? 'A' : 'B', thigh: true, pts: [[x, hy + 1], [x, kneeY], [x, M.footY]], foot: [x, M.footY], lift: 0 });
    });
  }

  /* ---- samping (menghadap kiri) ---- */
  function armSide(M, r, a, o) {
    o = o || {};
    var sx = M.cx, sy = M.shoulderY + r.body;
    var e = o.e || [sx + a * 0.45, sy + M.upper];
    var w = o.w || [sx + a, sy + M.upper + M.fore - Math.abs(a) * 0.22];
    return [[sx, sy], e, w];
  }

  function rig(M, pose, dir, f) {
    var r = base(), side = dir === 'left' || dir === 'right', back = dir === 'up';
    var nearWho = dir === 'right' ? 'R' : 'L', farWho = nearWho === 'L' ? 'R' : 'L';
    var big = M.big, k = big ? 1 : 0.7;
    var P = POSES[pose];
    if (!P) throw new Error('unknown pose: ' + pose);
    f = f % P.frames.length;

    var isSit = pose === 'sit' || pose === 'type' || pose === 'game' || pose === 'sleep';
    var isWalk = pose === 'walk' || pose === 'run', run = pose === 'run';
    if (isSit) { r.sit = true; r.body = M.sitDrop; r.hipDy = M.sitDrop; }

    // ekspresi & napas
    if (pose === 'idle') { r.body += f === 1 ? 1 : 0; if (f === 3) r.eyes = 'blink'; }
    if (pose === 'sit') { r.body += f === 1 ? 1 : 0; if (f === 2) r.eyes = 'blink'; }
    if (pose === 'talk') { r.mouth = ['open', 'closed', 'wide', 'smile'][f]; r.brow = f === 2 ? -1 : 0; if (f === 3) r.eyes = 'happy'; }
    if (pose === 'read') { r.eyes = f === 3 ? 'blink' : 'down'; r.head = [0, 1]; r.body += f === 2 ? 1 : 0; }
    if (pose === 'type') { r.eyes = f === 2 ? 'down' : 'open'; }
    if (isWalk) { r.body = (f % 2 === 0) ? 1 : 0; }  // kontak: pinggul paling rendah
    if (run) { r.body = (f % 2 === 0) ? 1 : 0; r.mouth = 'open'; }
    if (pose === 'cheer') { r.eyes = 'happy'; r.mouth = f ? 'wide' : 'open'; r.body = f ? 0 : 1; }
    if (pose === 'stretch') { r.eyes = f ? 'blink' : 'open'; r.mouth = f ? 'o' : 'closed'; r.body = f ? 1 : 0; }
    if (pose === 'play') { r.eyes = 'open'; r.mouth = f ? 'open' : 'closed'; r.body = f ? 1 : 0; }
    if (pose === 'game') { r.eyes = f ? 'open' : 'down'; r.mouth = f ? 'smile' : 'closed'; }
    if (pose === 'use') { r.eyes = 'down'; r.body += f ? 1 : 0; }
    if (pose === 'sleep') { r.eyes = 'blink'; r.head = [0, 1]; r.body += f ? 1 : 0; r.mouth = f ? 'o' : 'closed'; }
    if (pose === 'cast') { r.body = f === 0 ? 1 : 0; r.brow = f < 3 ? -1 : 0; r.mouth = f === 2 ? 'wide' : f === 1 ? 'o' : 'closed'; }

    if (!side) {
      // tampak depan / belakang. Lengan A = kiri layar.
      var whoA = back ? 'L' : 'R', whoB = back ? 'R' : 'L';
      if (isSit) sitLegsFB(M, r);
      else if (isWalk) {
        var lift = (big ? 2 : 1) + (run ? 1 : 0);
        legsFB(M, r, f === 2 ? lift : 0, f === 0 ? lift : 0);
      } else legsFB(M, r, 0, 0);

      var A, B, zA = 'front', zB = 'front';
      if (isWalk) {
        var ph = [1, 0, -1, 0][f] * (run ? 2 : 1);
        A = armFB(M, r); A[2] = [A[2][0] + 0.3 * ph, A[2][1] + ph * k]; A[1] = [A[1][0], A[1][1] + ph * 0.5];
        B = armFB(M, r); B[2] = [B[2][0] - 0.3 * ph, B[2][1] - ph * k];
        if (run) { A[1][0] -= 0.8; B[1][0] -= 0.8; A[2][1] -= 1.5; B[2][1] -= 1.5; }  // siku menekuk saat lari
        B = B.map(function (p) { return mx(M, p); });
      } else if (pose === 'cheer' || pose === 'stretch') {
        // lengan terangkat: sorak = terbuka ke samping, peregangan = lurus ke atas
        var sxc = M.torso.x - M.armW / 2, syc = M.shoulderY + r.body, up = big ? 1 : 0.65, hi = f ? 1.5 * up : 0;
        A = pose === 'cheer'
          ? [[sxc, syc], [sxc - 2.6 * up, syc - 3.6 * up], [sxc - 3.4 * up, syc - 8.6 * up - hi]]
          : [[sxc, syc], [sxc + 0.2, syc - 4.4 * up], [sxc + 1.2 * up, syc - 9 * up - hi]];
        B = A.map(function (p) { return mx(M, p); });
        if (back) { zA = 'back'; zB = 'back'; }
      } else if (pose === 'play' || pose === 'use' || pose === 'game') {
        // tangan ke depan: pegang bet, stik, atau tombol mesin
        var sxp = M.torso.x - M.armW / 2, syp = M.shoulderY + r.body, gm = pose === 'game';
        var dA = pose === 'use' ? [-1, 0][f] : pose === 'play' ? [0, -2][f] : [0, -1.4][f];
        var dB = pose === 'use' ? [0, -1][f] : 0;
        A = [[sxp, syp], [sxp + 0.2, syp + M.upper], [sxp + (big ? (gm ? 4.6 : 3.4) : 2.6), syp + M.upper + (big ? 2 : 1.3) + dA * (big ? 1 : 0.6)]];
        B = [[sxp, syp], [sxp + 0.2, syp + M.upper], [sxp + (big ? (gm ? 4.6 : 3.4) : 2.6), syp + M.upper + (big ? 2 : 1.3) + dB * (big ? 1 : 0.6)]].map(function (p) { return mx(M, p); });
        if (back) { zA = 'back'; zB = 'back'; A[1][0] -= 0.6 + (f ? 1.1 : 0); B[1][0] += 0.6 + (f ? 0 : 1.1); }  // dari belakang: siku bergantian
        else if (gm) r.prop = { kind: 'hold', item: 'controller', x: M.cx, y: syp + M.upper + (big ? 2.5 : 1.6) + dA * (big ? 1 : 0.6) };
        else if (pose === 'play') r.prop = { kind: 'hold', item: 'paddle', x: M.cx - (big ? 3 : 2), y: syp + M.upper + (big ? 1 : 0.6) + dA };
      } else if (pose === 'type') {
        var dyA = [-1, 0, -1, 0][f] * (big ? 1 : 0.6), dyB = [0, -1, 0, 0][f] * (big ? 1 : 0.6);
        var sx = M.torso.x - M.armW / 2, sy = M.shoulderY + r.body;
        A = [[sx, sy], [sx + 0.2, sy + M.upper], [sx + (big ? 3.4 : 2.2), sy + M.upper + (big ? 2.4 : 1.6) + dyA]];
        B = [[sx, sy], [sx + 0.2, sy + M.upper], [sx + (big ? 3.4 : 2.2), sy + M.upper + (big ? 2.4 : 1.6) + dyB]].map(function (p) { return mx(M, p); });
        if (back) { zA = 'back'; zB = 'back'; A[1][0] -= 0.6 + (dyA ? 1.1 : 0); B[1][0] += 0.6 + (dyB ? 1.1 : 0); }  // dari belakang: siku bergantian bergerak
      } else if (pose === 'read') {
        var sx2 = M.torso.x - M.armW / 2, sy2 = M.shoulderY + r.body;
        A = [[sx2, sy2], [sx2 + 0.3, sy2 + M.upper], [sx2 + (big ? 3.6 : 2.4), sy2 + M.upper - (big ? 0.4 : 0.2)]];
        B = A.map(function (p) { return mx(M, p); });
        if (back) { zA = 'back'; zB = 'back'; }
        else r.prop = { kind: 'hold', x: M.cx, y: sy2 + M.upper - (big ? 1.5 : 1), page: f === 1 };
      } else if (pose === 'talk') {
        A = armFB(M, r);
        var g1 = (f % 2 === 0);
        var sx3 = M.W - (M.torso.x - M.armW / 2), sy3 = M.shoulderY + r.body;
        B = [[sx3, sy3], [sx3 + (big ? 0.9 : 0.5), sy3 + M.upper], g1 ? [sx3 - (big ? 3 : 2), sy3 + M.upper - (big ? 1 : 0.6)] : [sx3 - (big ? 1.2 : 0.8), sy3 + M.upper + (big ? 1.4 : 0.8)]];
        if (back) zB = 'back';
      } else if (pose === 'cast') {
        // 0 tangan ditarik ke pinggang, 1 bertemu di dada, 2 didorong ke depan (ke arah pandang), 3 turun lagi
        var sxk = M.torso.x - M.armW / 2, syk = M.shoulderY + r.body, uk = big ? 1 : 0.65;
        A = [
          [[sxk, syk], [sxk - 1.2 * uk, syk + M.upper], [sxk - 0.4 * uk, syk + M.upper + M.fore - 1.5 * uk]],
          [[sxk, syk], [sxk + 0.3, syk + M.upper], [sxk + 3.8 * uk, syk + M.upper - 1.2 * uk]],
          [[sxk, syk], [sxk + 1.4 * uk, syk + 2.6 * uk], [sxk + 4.2 * uk, syk + 1.6 * uk]],
          [[sxk, syk], [sxk + 0.2, syk + M.upper], [sxk + 1.6 * uk, syk + M.upper + M.fore - 1 * uk]]
        ][f];
        B = A.map(function (p) { return mx(M, p); });
        if (back && (f === 1 || f === 2)) { zA = 'back'; zB = 'back'; }
        if (f === P.release) r.release = [M.W / 2, back ? syk - 1 : syk + 2 * uk];
      } else if (pose === 'sit' || pose === 'sleep') {
        var sx4 = M.torso.x - M.armW / 2, sy4 = M.shoulderY + r.body;
        A = [[sx4, sy4], [sx4 - 0.1, sy4 + M.upper], [sx4 + (big ? 2 : 1.3), sy4 + M.upper + M.fore - (big ? 1.2 : 0.8)]];
        B = A.map(function (p) { return mx(M, p); });
      } else {
        A = armFB(M, r); B = armFB(M, r).map(function (p) { return mx(M, p); });
      }
      r.arms.push({ who: whoA, z: zA, pts: A });
      r.arms.push({ who: whoB, z: zB, pts: B });
      return r;
    }

    // tampak samping
    var lx = M.legSideX, hy = M.hipY + 2 + r.hipDy, st = M.stride;
    if (isSit) {
      var ty = M.hipY + r.hipDy + (big ? 2 : 1.3), kx = lx - (big ? 5 : 3.4);
      r.legs.push({ who: farWho, z: 'far', thigh: true, pts: [[lx + 1.5, ty - 0.5], [kx + 0.8, ty - 0.5], [kx + 0.8, M.footY]], foot: [kx + 0.8, M.footY], lift: 0, dl: -1 });
      r.legs.push({ who: nearWho, z: 'near', thigh: true, pts: [[lx + 1.5, ty], [kx, ty], [kx, M.footY]], foot: [kx, M.footY], lift: 0 });
    } else if (pose === 'cast' && (f === 1 || f === 2)) {
      // kuda-kuda: kaki dekat maju, kaki jauh di belakang
      r.legs.push({ who: farWho, z: 'far', dl: -1, pts: [[lx, hy], [lx + st, M.footY]], foot: [lx + st, M.footY], lift: 0 });
      r.legs.push({ who: nearWho, z: 'near', pts: [[lx, hy], [lx - st, M.footY]], foot: [lx - st, M.footY], lift: 0 });
    } else if (isWalk) {
      var lift2 = (big ? 2 : 1) + (run ? 1 : 0);
      if (run) st = st * 1.4;
      if (f === 0 || f === 2) {
        var nearFwd = f === 0;
        var fF = [lx - st, M.footY], fB = [lx + st, M.footY];
        r.legs.push({ who: farWho, z: 'far', dl: -1, pts: [[lx, hy], nearFwd ? fB : fF], foot: nearFwd ? fB : fF, lift: 0 });
        r.legs.push({ who: nearWho, z: 'near', pts: [[lx, hy], nearFwd ? fF : fB], foot: nearFwd ? fF : fB, lift: 0 });
      } else {
        var swingNear = f === 3;
        var plant = [lx, M.footY], swing = [lx + (big ? 1 : 0.5), M.footY - lift2], knee = [lx - (big ? 1.6 : 1), hy + (big ? 4.5 : 3)];
        r.legs.push({ who: farWho, z: 'far', dl: -1, pts: swingNear ? [[lx, hy], plant] : [[lx, hy], knee, swing], foot: swingNear ? plant : swing, lift: swingNear ? 0 : lift2 });
        r.legs.push({ who: nearWho, z: 'near', pts: swingNear ? [[lx, hy], knee, swing] : [[lx, hy], plant], foot: swingNear ? swing : plant, lift: swingNear ? lift2 : 0 });
      }
    } else {
      r.legs.push({ who: farWho, z: 'far', dl: -1, pts: [[lx + 0.6, hy], [lx + 0.6, M.footY]], foot: [lx + 0.6, M.footY], lift: 0 });
      r.legs.push({ who: nearWho, z: 'near', pts: [[lx - 0.4, hy], [lx - 0.4, M.footY]], foot: [lx - 0.4, M.footY], lift: 0 });
    }

    var near, far, sw = (big ? 3 : 2) * (run ? 1.5 : 1);
    if (isWalk) {
      var a = [1, 0, -1, 0][f] * sw;
      near = armSide(M, r, a); far = armSide(M, r, -a);
      if (run) { near[1][0] += 0.6; far[1][0] += 0.6; near[2][1] -= 2; far[2][1] -= 2; }
    } else if (pose === 'cheer' || pose === 'stretch') {
      var sxs = M.cx, sys = M.shoulderY + r.body, u2 = big ? 1 : 0.65, h2 = f ? 1.5 * u2 : 0;
      // tampak samping: lengan maju ke depan wajah supaya tidak tertutup kepala
      near = pose === 'cheer' ? [[sxs, sys], [sxs - 2.6 * u2, sys - 3.4 * u2], [sxs - 4.6 * u2, sys - 8.4 * u2 - h2]] : [[sxs, sys], [sxs - 1.2 * u2, sys - 4.4 * u2], [sxs - 1.8 * u2, sys - 9 * u2 - h2]];
      far = pose === 'cheer' ? [[sxs + 1, sys], [sxs - 2.4 * u2, sys - 3.4 * u2], [sxs - 6.4 * u2, sys - 8 * u2 - h2]] : [[sxs + 1, sys], [sxs - 3 * u2, sys - 2.2 * u2], [sxs - 7.6 * u2, sys - 5.4 * u2 - h2]];
    } else if (pose === 'play') {
      // ayunan bet ping-pong: siap (f0) lalu pukul ke depan-atas (f1)
      var sxq = M.cx, syq = M.shoulderY + r.body, u3 = big ? 1 : 0.65;
      near = f ? [[sxq, syq], [sxq - 2.6 * u3, syq + 1.4 * u3], [sxq - 6.4 * u3, syq - 0.8 * u3]] : [[sxq, syq], [sxq - 0.8 * u3, syq + 3.4 * u3], [sxq - 4.2 * u3, syq + 5 * u3]];
      far = armSide(M, r, 1);
      r.prop = { kind: 'side', item: 'paddle', x: near[2][0] - 1.2 * u3, y: near[2][1] - 1.4 * u3 };
    } else if (pose === 'use' || pose === 'game') {
      var sxu = M.cx, syu = M.shoulderY + r.body, u4 = big ? 1 : 0.65, d1 = [-1, 0][f] * u4, d2 = [0, -1][f] * u4;
      near = [[sxu, syu], [sxu - 0.4, syu + M.upper], [sxu - 4.4 * u4, syu + M.upper + 0.6 * u4 + d1]];
      far = [[sxu + 1, syu], [sxu + 0.6, syu + M.upper - 0.5], [sxu - 3.6 * u4, syu + M.upper + d2]];
      if (pose === 'game') r.prop = { kind: 'side', item: 'controller', x: sxu - 4.6 * u4, y: syu + M.upper + 0.4 * u4 + d1 };
    } else if (pose === 'type') {
      var dy = [-1, 0, -1, 0][f] * (big ? 1 : 0.6), dy2 = [0, -1, 0, 0][f] * (big ? 1 : 0.6);
      var sx5 = M.cx, sy5 = M.shoulderY + r.body;
      near = [[sx5, sy5], [sx5 - 0.4, sy5 + M.upper], [sx5 - (big ? 5 : 3.4), sy5 + M.upper + (big ? 0.6 : 0.4) + dy]];
      far = [[sx5 + 1, sy5], [sx5 + 0.6, sy5 + M.upper - 0.5], [sx5 - (big ? 4 : 2.8), sy5 + M.upper + dy2]];
    } else if (pose === 'read') {
      var sx6 = M.cx, sy6 = M.shoulderY + r.body;
      near = [[sx6, sy6], [sx6 + 0.4, sy6 + M.upper], [sx6 - (big ? 3.4 : 2.4), sy6 + M.upper - (big ? 1 : 0.6)]];
      far = [[sx6 + 1, sy6], [sx6 + 1, sy6 + M.upper - 0.5], [sx6 - (big ? 3 : 2), sy6 + M.upper - 1.2]];
      r.prop = { kind: 'side', x: sx6 - (big ? 5 : 3.4), y: sy6 + M.upper - (big ? 2 : 1.2), page: f === 1 };
    } else if (pose === 'talk') {
      var g2 = f % 2 === 0, sx7 = M.cx, sy7 = M.shoulderY + r.body;
      near = [[sx7, sy7], [sx7 - 0.2, sy7 + M.upper], g2 ? [sx7 - (big ? 4 : 2.8), sy7 + M.upper - (big ? 1 : 0.6)] : [sx7 - (big ? 3 : 2), sy7 + M.upper + (big ? 1.5 : 1)]];
      far = armSide(M, r, 0.6);
    } else if (pose === 'cast') {
      var sxc2 = M.cx, syc2 = M.shoulderY + r.body, u5 = big ? 1 : 0.65;
      near = [
        [[sxc2, syc2], [sxc2 + 1.8 * u5, syc2 + M.upper - 0.6 * u5], [sxc2 + 3.2 * u5, syc2 + M.upper + 1.4 * u5]],
        [[sxc2, syc2], [sxc2 - 0.4, syc2 + M.upper], [sxc2 - 3 * u5, syc2 + M.upper - 1 * u5]],
        [[sxc2, syc2], [sxc2 - 3 * u5, syc2 + 0.8 * u5], [sxc2 - 6.4 * u5, syc2 + 0.8 * u5]],
        [[sxc2, syc2], [sxc2 - 0.6 * u5, syc2 + M.upper], [sxc2 - 2.2 * u5, syc2 + M.upper + M.fore - 1.4 * u5]]
      ][f];
      far = [
        [[sxc2 + 1, syc2], [sxc2 + 2.4 * u5, syc2 + M.upper - 0.8 * u5], [sxc2 + 3.6 * u5, syc2 + M.upper + 0.8 * u5]],
        [[sxc2 + 1, syc2], [sxc2 + 0.6, syc2 + M.upper - 0.5], [sxc2 - 2.4 * u5, syc2 + M.upper - 1.2 * u5]],
        [[sxc2 + 1, syc2], [sxc2 - 2.2 * u5, syc2 + 1.8 * u5], [sxc2 - 5.2 * u5, syc2 + 2 * u5]],
        armSide(M, r, 0.6)
      ][f];
      if (f === P.release) r.release = [near[2][0] - 2.4 * u5, near[2][1]];
    } else if (pose === 'sit' || pose === 'sleep') {
      var sx8 = M.cx, sy8 = M.shoulderY + r.body;
      near = [[sx8, sy8], [sx8 + 0.2, sy8 + M.upper], [sx8 - (big ? 3 : 2), sy8 + M.upper + M.fore - (big ? 1.5 : 1)]];
      far = [[sx8 + 1, sy8], [sx8 + 1, sy8 + M.upper], [sx8 - (big ? 2 : 1.4), sy8 + M.upper + M.fore - 2]];
    } else {
      near = armSide(M, r, 0.3); far = armSide(M, r, 0.6);
    }
    var raised = pose === 'cheer' || pose === 'stretch';
    r.arms.push({ who: farWho, z: 'back', dl: -1, pts: far });
    r.arms.push({ who: nearWho, z: raised ? 'over' : 'front', pts: near });
    return r;
  }

  SE.Poses = { POSES: POSES, DIRS: DIRS, DIR_NAMES: DIR_NAMES, rig: rig, list: Object.keys(POSES) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
