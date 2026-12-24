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
    cast: { name: 'Mengeluarkan skill', frames: [180, 140, 120, 260], loop: false, release: 2 },
    // aksi RPG (tahap 2), sekali jalan. attack: ancang-ancang, ayun, kontak (event 'hit', atau 'release' untuk busur), pulih.
    attack: { name: 'Serang', frames: [130, 70, 110, 220], loop: false, hit: 2 },
    hurt: { name: 'Terkena', frames: [90, 170, 220], loop: false },
    // jump: jongkok, naik, puncak (kaki ditekuk), mendarat. Frame di udara (air) tidak menapak: game menggeser sprite ke atas.
    jump: { name: 'Lompat', frames: [110, 150, 170, 130], loop: false, air: [1, 2], takeoff: 1, land: 3 },
    // ko: terhuyung, berlutut, jatuh terduduk, terkulai. Frame terakhir ditahan (hold), tidak kembali ke idle.
    ko: { name: 'KO', frames: [130, 150, 170, 900], loop: false, hold: true }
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

  // bend: kaki tertekuk (lutut keluar di depan/belakang, lutut maju di samping) dengan ujung kaki terangkat `lift`
  function bentLegsFB(M, r, out, lift) {
    var hy = M.hipY + 2 + r.hipDy, fy = M.footY - (lift || 0);
    [[M.legX, -1], [M.W - M.legX, 1]].forEach(function (a, i) {
      var x = a[0], k = [x + a[1] * out, (hy + fy) / 2];
      r.legs.push({ who: i === 0 ? 'A' : 'B', pts: [[x, hy], k, [x + a[1] * out * 0.3, fy]], foot: [x + a[1] * out * 0.3, fy], lift: lift || 0 });
    });
  }

  // opt.grip: 'swing' (pedang, tongkat, tangan kosong) | 'shoot' (busur: tarik tali, lepas panah)
  function rig(M, pose, dir, f, opt) {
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
    var shoot = pose === 'attack' && opt && opt.grip === 'shoot', u = big ? 1 : 0.65;
    if (pose === 'attack') { r.body = f === 1 || f === 2 ? 1 : 0; r.brow = f < 3 ? -1 : 0; r.mouth = f === 2 && !shoot ? 'wide' : 'closed'; }
    if (pose === 'hurt') { r.eyes = f < 2 ? 'hurt' : 'open'; r.mouth = ['o', 'wide', 'closed'][f]; r.body = f === 1 ? 1 : 0; if (side && f < 2 && big) r.head = [1, 0]; }
    if (pose === 'jump') {
      var dj = [big ? 2 : 1, 0, 0, 1][f];
      r.body = dj; r.hipDy = dj; r.mouth = f === 1 ? 'open' : f === 2 ? 'smile' : 'closed'; r.brow = f === 0 ? -1 : 0;
    }
    if (pose === 'ko') {
      var dk = [1, big ? 4 : 2, big ? 7 : 4, big ? 7 : 4][f];
      r.body = dk; r.hipDy = f ? dk : 0; r.sit = f >= 2;
      r.eyes = f === 0 ? 'hurt' : f === 1 ? 'blink' : 'ko'; r.mouth = f === 0 ? 'o' : f === 3 ? 'o' : 'closed';
      if (f === 0 && side && big) r.head = [1, 0];
      if (f === 3) r.head = side && big ? [-1, 1] : [0, 1];
    }

    if (!side) {
      // tampak depan / belakang. Lengan A = kiri layar.
      var whoA = back ? 'L' : 'R', whoB = back ? 'R' : 'L';
      if (isSit) sitLegsFB(M, r);
      else if (pose === 'jump') { if (f === 1) legsFB(M, r, 3 * u, 3 * u); else bentLegsFB(M, r, (f === 2 ? 1.6 : 1.2) * u, f === 2 ? 4 * u : 0); }
      else if (pose === 'ko' && f) { if (f === 1) bentLegsFB(M, r, 1.4 * u, 0); else { legsFB(M, r, 0, 0); r.legs.forEach(function (lg, i) { var dx = (i ? 1 : -1) * 1.2 * u; lg.pts[1][0] += dx; lg.foot[0] += dx; }); } }
      else if (pose === 'hurt' && f === 1) legsFB(M, r, 0, big ? 2 : 1);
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
      } else if (pose === 'attack' && shoot) {
        // busur: lengan A (tangan kanan, kiri layar) memegang busur di depan dada, lengan B menarik tali
        var sxb = M.torso.x - M.armW / 2, syb = M.shoulderY + r.body;
        A = [[[sxb, syb], [sxb + 0.4, syb + M.upper], [sxb + 2.2 * u, syb + M.upper + 1.6 * u]],
          [[sxb, syb], [sxb + 1 * u, syb + 2.6 * u], [sxb + 3.4 * u, syb + 3.2 * u]],
          [[sxb, syb], [sxb + 1 * u, syb + 2.6 * u], [sxb + 3.4 * u, syb + 3.2 * u]],
          [[sxb, syb], [sxb + 0.2, syb + M.upper], [sxb + 1.4 * u, syb + M.upper + M.fore - 1 * u]]][f];
        B = [[[sxb, syb], [sxb + 0.2, syb + M.upper], [sxb + 1.4 * u, syb + M.upper + M.fore - 1 * u]],
          [[sxb, syb], [sxb + 0.4, syb + 2.8 * u], [sxb + 3 * u, syb + 1.4 * u]],
          [[sxb, syb], [sxb - 1 * u, syb + 2.4 * u], [sxb - 0.6 * u, syb + M.upper + 1 * u]],
          [[sxb, syb], [sxb + 0.2, syb + M.upper], [sxb + 1.4 * u, syb + M.upper + M.fore - 1 * u]]][f].map(function (p) { return mx(M, p); });
        if (back && (f === 1 || f === 2)) { zA = 'back'; zB = 'back'; }
      } else if (pose === 'attack') {
        // ayunan diagonal dengan tangan kanan tokoh (kiri layar dari depan, kanan layar dari belakang)
        var sxa = M.torso.x - M.armW / 2, sya = M.shoulderY + r.body;
        var W1 = [[[sxa, sya], [sxa - 2.2 * u, sya - 2.6 * u], [sxa - 1.6 * u, sya - 6.4 * u]],
          [[sxa, sya], [sxa - 0.6 * u, sya - 2.8 * u], [sxa + 2.6 * u, sya - 4.2 * u]],
          [[sxa, sya], [sxa + 0.6 * u, sya + 2.6 * u], [sxa + 3.6 * u, sya + 4.6 * u]],
          [[sxa, sya], [sxa - 0.2, sya + M.upper], [sxa + 1 * u, sya + M.upper + M.fore - 0.6 * u]]][f];
        var W2 = f === 0 ? [[sxa, sya], [sxa - 1 * u, sya + M.upper], [sxa - 1.8 * u, sya + M.upper + M.fore - 0.6 * u]] : armFB(M, r);
        if (back) { A = W2; B = W1.map(function (p) { return mx(M, p); }); if (f === 2) zB = 'back'; }
        else { A = W1; B = W2.map(function (p) { return mx(M, p); }); if (f < 2) zA = 'over'; }
      } else if (pose === 'hurt' && f < 2) {
        var sxh = M.torso.x - M.armW / 2, syh = M.shoulderY + r.body;
        A = f === 0 ? [[sxh, syh], [sxh - 1.4 * u, syh + 2.6 * u], [sxh + 0.6 * u, syh + 1.4 * u]] : [[sxh, syh], [sxh - 2 * u, syh + 2.6 * u], [sxh - 3.6 * u, syh + 5 * u]];
        B = A.map(function (p) { return mx(M, p); });
      } else if (pose === 'jump') {
        var sxj = M.torso.x - M.armW / 2, syj = M.shoulderY + r.body;
        A = [[[sxj, syj], [sxj - 1 * u, syj + 3.4 * u], [sxj - 1.2 * u, syj + 7.4 * u]],
          [[sxj, syj], [sxj - 2.2 * u, syj - 2.8 * u], [sxj - 2.6 * u, syj - 7 * u]],
          [[sxj, syj], [sxj - 2.4 * u, syj - 1.2 * u], [sxj - 3.6 * u, syj - 2.8 * u]],
          [[sxj, syj], [sxj - 1.4 * u, syj + 3 * u], [sxj - 2.6 * u, syj + 6 * u]]][f];
        B = A.map(function (p) { return mx(M, p); });
        if (back && f === 1) { zA = 'back'; zB = 'back'; }
      } else if (pose === 'ko' && f) {
        // lengan lemas ke tanah, sedikit keluar dari badan
        var sxo = M.torso.x - M.armW / 2, syo = M.shoulderY + r.body;
        A = [[sxo, syo], [sxo - 0.6 * u, syo + M.upper], [sxo - (f === 1 ? 0.4 : 1.6) * u, syo + M.upper + M.fore - (f === 1 ? 0 : 1.4 * u)]];
        B = A.map(function (p) { return mx(M, p); });
      } else if (pose === 'sit' || pose === 'sleep') {
        var sx4 = M.torso.x - M.armW / 2, sy4 = M.shoulderY + r.body;
        A = [[sx4, sy4], [sx4 - 0.1, sy4 + M.upper], [sx4 + (big ? 2 : 1.3), sy4 + M.upper + M.fore - (big ? 1.2 : 0.8)]];
        B = A.map(function (p) { return mx(M, p); });
      } else {
        A = armFB(M, r); B = armFB(M, r).map(function (p) { return mx(M, p); });
      }
      r.arms.push({ who: whoA, z: zA, pts: A });
      r.arms.push({ who: whoB, z: zB, pts: B });
      // tangan pemegang senjata: tangan kanan tokoh (busur: lengan A); fwd = arah "keluar" lengan itu dalam x logis
      r.hold = shoot || whoA === 'R' ? r.arms[0] : r.arms[1]; r.fwd = r.hold === r.arms[0] ? -1 : 1;
      return r;
    }

    // tampak samping
    var lx = M.legSideX, hy = M.hipY + 2 + r.hipDy, st = M.stride;
    if (isSit) {
      var ty = M.hipY + r.hipDy + (big ? 2 : 1.3), kx = lx - (big ? 5 : 3.4);
      r.legs.push({ who: farWho, z: 'far', thigh: true, pts: [[lx + 1.5, ty - 0.5], [kx + 0.8, ty - 0.5], [kx + 0.8, M.footY]], foot: [kx + 0.8, M.footY], lift: 0, dl: -1 });
      r.legs.push({ who: nearWho, z: 'near', thigh: true, pts: [[lx + 1.5, ty], [kx, ty], [kx, M.footY]], foot: [kx, M.footY], lift: 0 });
    } else if (pose === 'jump') {
      var J = [
        [[[lx, hy], [lx - 2.6 * u, hy + 2.6 * u], [lx - 0.6, M.footY]], [[lx, hy], [lx - 1.6 * u, hy + 2.6 * u], [lx + 1.2 * u, M.footY]]],
        [[[lx, hy], [lx - 0.4 * u, hy + 4 * u], [lx + 0.6 * u, M.footY - 3 * u]], [[lx, hy], [lx + 1.2 * u, hy + 4 * u], [lx + 2.6 * u, M.footY - 2 * u]]],
        [[[lx, hy], [lx - 3.2 * u, hy + 2 * u], [lx - 1.2 * u, M.footY - 4 * u]], [[lx, hy], [lx - 2.2 * u, hy + 2.6 * u], [lx + 0.4 * u, M.footY - 3.4 * u]]],
        [[[lx, hy], [lx - 2.2 * u, hy + 2.2 * u], [lx - 0.6, M.footY]], [[lx, hy], [lx - 1.2 * u, hy + 2.2 * u], [lx + 1.2 * u, M.footY]]]][f];
      r.legs.push({ who: farWho, z: 'far', dl: -1, pts: J[1], foot: J[1][2], lift: M.footY - J[1][2][1] });
      r.legs.push({ who: nearWho, z: 'near', pts: J[0], foot: J[0][2], lift: M.footY - J[0][2][1] });
    } else if (pose === 'ko' && f) {
      if (f === 1) {
        // berlutut: lutut dekat naik ke depan, kaki jauh berlutut di belakang
        r.legs.push({ who: farWho, z: 'far', dl: -1, pts: [[lx, hy], [lx + 1.6 * u, M.footY - 0.5]], foot: [lx + 2 * u, M.footY], lift: 0 });
        r.legs.push({ who: nearWho, z: 'near', pts: [[lx, hy], [lx - 3 * u, hy + 1.4 * u], [lx - 3 * u, M.footY]], foot: [lx - 3 * u, M.footY], lift: 0 });
      } else {
        // duduk di tanah, kaki lurus ke depan
        r.legs.push({ who: farWho, z: 'far', dl: -1, pts: [[lx + 1, hy - 1], [lx - 6 * u, M.footY - 0.5]], foot: [lx - 6 * u, M.footY], lift: 0 });
        r.legs.push({ who: nearWho, z: 'near', pts: [[lx + 1, hy], [lx - 7 * u, M.footY]], foot: [lx - 7 * u, M.footY], lift: 0 });
      }
    } else if (pose === 'hurt' && f === 1) {
      r.legs.push({ who: farWho, z: 'far', dl: -1, pts: [[lx, hy], [lx - st * 0.6, M.footY]], foot: [lx - st * 0.6, M.footY], lift: 0 });
      r.legs.push({ who: nearWho, z: 'near', pts: [[lx, hy], [lx + st, M.footY]], foot: [lx + st, M.footY], lift: 0 });
    } else if (pose === 'attack' && !shoot && (f === 1 || f === 2)) {
      r.legs.push({ who: farWho, z: 'far', dl: -1, pts: [[lx, hy], [lx + st, M.footY]], foot: [lx + st, M.footY], lift: 0 });
      r.legs.push({ who: nearWho, z: 'near', pts: [[lx, hy], [lx - st * 1.2, M.footY]], foot: [lx - st * 1.2, M.footY], lift: 0 });
    } else if (pose === 'attack' && shoot && f < 3) {
      r.legs.push({ who: farWho, z: 'far', dl: -1, pts: [[lx, hy], [lx + st * 0.8, M.footY]], foot: [lx + st * 0.8, M.footY], lift: 0 });
      r.legs.push({ who: nearWho, z: 'near', pts: [[lx, hy], [lx - st * 0.8, M.footY]], foot: [lx - st * 0.8, M.footY], lift: 0 });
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
    } else if (pose === 'attack' && shoot) {
      // busur di tangan dekat (lurus ke depan), tangan jauh menarik tali ke pipi lalu terlempar ke belakang saat lepas
      var sxs2 = M.cx, sys2 = M.shoulderY + r.body;
      near = [[[sxs2, sys2], [sxs2 - 1.6 * u, sys2 + 3 * u], [sxs2 - 4 * u, sys2 + 4.4 * u]],
        [[sxs2, sys2], [sxs2 - 3 * u, sys2 + 0.6 * u], [sxs2 - 6.2 * u, sys2 + 0.6 * u]],
        [[sxs2, sys2], [sxs2 - 3 * u, sys2 + 0.6 * u], [sxs2 - 6.2 * u, sys2 + 0.6 * u]],
        [[sxs2, sys2], [sxs2 - 0.8 * u, sys2 + M.upper], [sxs2 - 2.8 * u, sys2 + M.upper + M.fore - 1.6 * u]]][f];
      far = [armSide(M, r, 0.6),
        [[sxs2 + 1, sys2], [sxs2 - 2.4 * u, sys2 + 1.6 * u], [sxs2 - 1.6 * u, sys2 - 0.4 * u]],
        [[sxs2 + 1, sys2], [sxs2 + 2.2 * u, sys2 + 2 * u], [sxs2 + 4.4 * u, sys2 + 1.4 * u]],
        armSide(M, r, 0.6)][f];
    } else if (pose === 'attack') {
      // ancang-ancang di atas bahu belakang, ayun ke depan-atas, kontak lurus ke depan, pulih ke bawah
      var sxa2 = M.cx, sya2 = M.shoulderY + r.body;
      near = [[[sxa2, sya2], [sxa2 + 2 * u, sya2 - 2.4 * u], [sxa2 + 1 * u, sya2 - 6 * u]],
        [[sxa2, sya2], [sxa2 - 2.2 * u, sya2 - 2 * u], [sxa2 - 4.8 * u, sya2 - 4 * u]],
        [[sxa2, sya2], [sxa2 - 2.6 * u, sya2 + 0.8 * u], [sxa2 - 5 * u, sya2 + 1.6 * u]],
        [[sxa2, sya2], [sxa2 - 1 * u, sya2 + M.upper], [sxa2 - 3 * u, sya2 + M.upper + M.fore - 1.4 * u]]][f];
      far = [armSide(M, r, -1.6), armSide(M, r, 2), armSide(M, r, 2.4), armSide(M, r, 0.6)][f];
      if (f < 2) r.nearZ = 'over';
    } else if (pose === 'hurt' && f < 2) {
      var sxh2 = M.cx, syh2 = M.shoulderY + r.body;
      near = f === 0 ? [[sxh2, syh2], [sxh2 - 2 * u, syh2 + 2.6 * u], [sxh2 - 3.4 * u, syh2 + 0.2 * u]] : [[sxh2, syh2], [sxh2 + 1.6 * u, syh2 + 3.2 * u], [sxh2 + 3.4 * u, syh2 + 5.6 * u]];
      far = f === 0 ? [[sxh2 + 1, syh2], [sxh2 - 1.2 * u, syh2 + 2.8 * u], [sxh2 - 2.6 * u, syh2 + 0.8 * u]] : armSide(M, r, 3 * u);
      if (f === 0) r.nearZ = 'over';
    } else if (pose === 'jump') {
      var sxj2 = M.cx, syj2 = M.shoulderY + r.body;
      near = [armSide(M, r, 2.4 * u),
        [[sxj2, syj2], [sxj2 - 1.6 * u, syj2 - 3 * u], [sxj2 - 2.4 * u, syj2 - 7 * u]],
        [[sxj2, syj2], [sxj2 - 2.8 * u, syj2 - 0.4 * u], [sxj2 - 5.4 * u, syj2 - 1.6 * u]],
        armSide(M, r, 1.6 * u)][f];
      far = [armSide(M, r, 1.6 * u),
        [[sxj2 + 1, syj2], [sxj2 - 0.6 * u, syj2 - 3 * u], [sxj2 - 0.8 * u, syj2 - 7 * u]],
        [[sxj2 + 1, syj2], [sxj2 - 2 * u, syj2], [sxj2 - 4.4 * u, syj2 - 1]],
        armSide(M, r, 1 * u)][f];
      if (f === 1) r.nearZ = 'over';
    } else if (pose === 'ko' && f) {
      near = armSide(M, r, f === 1 ? -1.4 * u : -2.2 * u); far = armSide(M, r, f === 1 ? -0.6 * u : -1.4 * u);
    } else if (pose === 'sit' || pose === 'sleep') {
      var sx8 = M.cx, sy8 = M.shoulderY + r.body;
      near = [[sx8, sy8], [sx8 + 0.2, sy8 + M.upper], [sx8 - (big ? 3 : 2), sy8 + M.upper + M.fore - (big ? 1.5 : 1)]];
      far = [[sx8 + 1, sy8], [sx8 + 1, sy8 + M.upper], [sx8 - (big ? 2 : 1.4), sy8 + M.upper + M.fore - 2]];
    } else {
      near = armSide(M, r, 0.3); far = armSide(M, r, 0.6);
    }
    var raised = pose === 'cheer' || pose === 'stretch';
    r.arms.push({ who: farWho, z: 'back', dl: -1, pts: far });
    r.arms.push({ who: nearWho, z: r.nearZ || (raised ? 'over' : 'front'), pts: near });
    r.hold = r.arms[1]; r.fwd = -1;  // senjata di tangan dekat, menghadap ke depan (kiri logis)
    return r;
  }

  /* ---- gerakan battle: lebih banyak frame, badan ikut condong dan tertekuk ----
     Per kelas; hanya tampak samping dan skala L (yang dipakai di battle). POSES tidak berubah, jadi sheet lain tetap.
     Satu frame: body/hip = turun (px), shift = pinggul bergeser, lean = bahu dari pinggul (negatif = maju), head = kepala dari badan,
     tilt = miring kepala, feet = [depan, belakang] x tapak dari M.legSideX, hand/far = tangan dari bahu, elbow = arah siku (1 = belakang),
     blade = arah bilah, over = lengan di depan kepala, smear = sapuan bilah.
     feet juga [x, angkat]; bend = siku dari bahu; draw = {pull, arrow} busur; release = titik lepas; turn = frame ini menghadap arah sebaliknya.
     run = lari ke target (260 ms: 80 ms terakhir mengerem ke ancang-ancang attack), home = pulang (300 ms: berbalik, lari, lalu meluncur ke kuda-kuda idle).
     attack: jumlah durasi frame sebelum `hit` = 200 ms seperti POSES.attack; frame `hit` = kontak. */
  var BATTLE = {
    warrior: {
      idle: {
        frames: [440, 280, 380, 420, 160, 300], loop: true,
        rigs: [
          { body: 2, hip: 1, lean: -1, feet: [-3, 3], hand: [-4.6, 5.4], far: [1.6, 7.4], blade: [-0.8, -0.6] },
          { body: 1, hip: 1, lean: -1, head: [0, 1], feet: [-3, 3], hand: [-4.6, 5.6], far: [1.6, 7.6], blade: [-0.8, -0.6] },
          { body: 0, hip: 1, lean: -1, head: [0, 1], feet: [-3, 3], hand: [-4.6, 5.6], far: [1.8, 7.8], blade: [-0.76, -0.65] },
          { body: 0, hip: 1, lean: -1, feet: [-3, 3], hand: [-4.6, 5], far: [2, 7.8], blade: [-0.7, -0.71] },
          { body: 1, hip: 1, lean: -1, head: [0, -1], feet: [-3, 3], hand: [-4.6, 4.8], far: [1.8, 7.6], blade: [-0.7, -0.71], eyes: 'blink' },
          { body: 2, hip: 1, lean: -1, head: [0, -1], feet: [-3, 3], hand: [-4.6, 5], far: [1.6, 7.4], blade: [-0.76, -0.65] }
        ]
      },
      attack: {
        frames: [50, 100, 50, 90, 180, 110, 110], loop: false, hit: 3,
        rigs: [
          { body: 2, hip: 2, shift: 1, lean: 1, head: [-1, 0], feet: [-3, 4], hand: [4.5, -4], far: [-4, 5], blade: [0.35, -0.94], brow: -1, over: true },
          { body: 4, hip: 3, shift: 2, lean: 2, head: [-4, 0], feet: [-3, 5], hand: [4.4, -7], far: [-6.4, 4.4], blade: [0.6, -0.8], brow: -1, over: true },
          { body: 3, hip: 2, shift: -1, lean: -1, feet: [-5, 5], hand: [-5.4, -1.6], far: [3, 6], blade: [-0.56, -0.83], brow: -1, mouth: 'open', over: true,
            smear: [[22, 2], [13, 2], [7, 5], [3, 10], [2, 16], [4, 18], [6, 11], [10, 7], [15, 4]] },
          { body: 4, hip: 3, shift: 0, lean: -3, feet: [-6, 6], hand: [-3, 4.4], far: [6.4, 3.6], blade: [-0.8, 0.6], brow: -1, mouth: 'wide' },
          { body: 6, hip: 4, shift: 0, lean: -5, head: [0, 1], feet: [-6, 6], hand: [-1.6, 8], far: [7, 1], blade: [0.86, 0.5], brow: -1 },
          { body: 4, hip: 3, shift: 0, lean: -3, feet: [-5, 5], hand: [-3.6, 7], far: [4, 6], blade: [-0.5, 0.86], brow: -1 },
          { body: 2, hip: 2, shift: 0, lean: -2, feet: [-4, 4], hand: [-2, 5.4], far: [2, 7.4], blade: [-0.98, 0.1] }
        ]
      },
      hurt: {
        frames: [60, 150, 130, 140], loop: false,
        rigs: [
          { body: 3, hip: 1, shift: 2, lean: -4, head: [0, 1], feet: [-3, 4], hand: [-5.6, 6], far: [-6, 4], blade: [-0.5, 0.86], eyes: 'hurt', mouth: 'o' },
          { body: 7, hip: 4, shift: 4, lean: -8, head: [0, 2], tilt: -2, feet: [-3, 6], hand: [-1, 8], far: [2, 7], blade: [-0.9, 0.42], eyes: 'hurt', mouth: 'wide' },
          { body: 6, hip: 3, shift: 3, lean: -6, head: [0, 2], tilt: -1, feet: [-3, 6], hand: [-1.6, 8], far: [2, 7], blade: [-0.8, 0.6], eyes: 'hurt', mouth: 'closed' },
          { body: 3, hip: 2, shift: 1, lean: -3, head: [0, 1], feet: [-3, 4], hand: [-3.6, 7], far: [1.6, 7.4], blade: [-0.9, 0.42], brow: -1 }
        ]
      }
    }
  };
  // rig `b` ditimpa per frame oleh `o`: Mage dan Archer memakai badan Warrior, beda di tangan dan senjata
  function over(b, o) { return b.map(function (r, i) { return Object.assign({}, r, o[i]); }); }
  var WB = BATTLE.warrior;
  // lari ke target: tolak, kontak, ayun, kontak, rem
  var DASH = [
    { body: 2, hip: 2, lean: -2, feet: [-3, [5, 1]], far: [-5, 5], brow: -1 },
    { body: 3, hip: 2, lean: -4, feet: [-6, [6, 3]], far: [-6, 3.6], brow: -1 },
    { body: 1, hip: 1, lean: -4, feet: [[-3, 4], 1], far: [-1, 7], brow: -1 },
    { body: 3, hip: 2, lean: -4, feet: [[6, 3], -6], far: [4, 6], brow: -1 },
    { body: 4, hip: 3, shift: 1, lean: 1, head: [-1, 0], feet: [-6, 4], far: [-5, 4], brow: -1 }
  ];
  // pulang: berbalik, dua langkah, lalu berbalik lagi dan meluncur mundur ke kuda-kuda
  var HOME = [
    { body: 3, hip: 2, shift: 1, lean: -1, feet: [-3, 5], far: [3, 6.6], turn: true },
    { body: 3, hip: 2, lean: -3, feet: [-6, [6, 3]], far: [-6, 4] },
    { body: 1, hip: 1, lean: -3, feet: [[-3, 4], 1], far: [-1, 7] },
    { body: 3, hip: 2, lean: -3, feet: [[6, 3], -6], far: [4, 6] },
    { body: 1, hip: 1, lean: -3, feet: [1, [-3, 4]], far: [-2, 7] },
    { body: 3, hip: 2, lean: -2, feet: [-5, 4], far: [2.4, 7], turn: true }
  ];
  var RUN_MS = [45, 45, 45, 45, 80], HOME_MS = [60, 45, 45, 45, 45, 60];
  WB.run = { frames: RUN_MS, loop: false, rigs: over(DASH, [
    { hand: [4.8, -3], blade: [0.4, -0.92], over: true }, { hand: [5.6, -1], blade: [0.66, -0.75], over: true }, { hand: [5.8, 0], blade: [0.75, -0.66], over: true },
    { hand: [5.6, -1], blade: [0.66, -0.75], over: true }, { hand: [4.6, -3.6], blade: [0.45, -0.9], over: true }]) };
  WB.home = { frames: HOME_MS, loop: false, rigs: over(HOME, [
    { hand: [-3.4, 6.4], blade: [-0.85, 0.5] }, { hand: [4.4, 5], blade: [0.85, 0.5] }, { hand: [4.6, 5.4], blade: [0.8, 0.6] },
    { hand: [4.4, 5], blade: [0.85, 0.5] }, { hand: [4.6, 5.4], blade: [0.8, 0.6] }, { hand: [-3.2, 5.8], blade: [-0.85, -0.45] }]) };

  // Mage: tongkat di depan; attack = lempar sihir kecil dari tempatnya (tarik sedikit, dorong), cast = tarik tongkat ke atas lalu dorong ke depan
  var CAST = [
    { body: 3, hip: 2, lean: 0, feet: [-3, 3] },
    { body: 2, hip: 2, shift: 1, lean: 1, head: [-1, 0], feet: [-3, 4], brow: -1 },
    { body: 1, hip: 1, shift: 1, lean: 2, head: [-1, 0], feet: [-3, 4], brow: -1, mouth: 'o' },
    { body: 4, hip: 3, lean: -2, head: [2, 0], feet: [-6, 5], brow: -1, mouth: 'wide' },
    { body: 4, hip: 3, lean: -3, head: [2, 0], feet: [-6, 5], brow: -1 },
    { body: 3, hip: 2, lean: -2, feet: [-5, 4] },
    { body: 2, hip: 1, lean: -1, feet: [-4, 3] }
  ];
  var CAST_MS = [90, 130, 100, 100, 120, 130, 130], CAST_HIT = 3;
  // Warrior: seruan perang (Teriakan Perang, buff diri): pedang ditarik rendah, lalu diacungkan sambil berteriak
  WB.cast = { frames: CAST_MS, loop: false, release: CAST_HIT, rigs: [
    { body: 3, hip: 2, lean: -2, feet: [-3, 3], hand: [-2, 6.6], far: [0, 7.4], blade: [-0.94, 0.34], brow: -1 },
    { body: 6, hip: 4, shift: 1, lean: -3, head: [0, 1], feet: [-4, 5], hand: [1, 7], far: [-4.6, 5], blade: [-0.6, 0.8], brow: -1 },
    { body: 5, hip: 3, shift: 2, lean: -1, feet: [-4, 5], hand: [-6.4, 3.2], far: [3, 6], blade: [-0.86, -0.5], brow: -1, mouth: 'open' },
    { body: 2, hip: 2, shift: 3, lean: 1, head: [0, 0], feet: [-4, 6], hand: [-13, -3], bend: [-8, 3.6], far: [6.6, 4], blade: [-0.1, -0.99], release: [7, 24], brow: -1, mouth: 'wide' },
    { body: 3, hip: 2, shift: 3, lean: 1, head: [0, 0], feet: [-4, 6], hand: [-13, -2.6], bend: [-8, 3.6], far: [6.6, 4.4], blade: [-0.16, -0.98], brow: -1, mouth: 'wide' },
    { body: 3, hip: 2, shift: 1, lean: 0, feet: [-4, 5], hand: [-8, 3], far: [3, 7], blade: [-0.5, -0.86], brow: -1 },
    { body: 2, hip: 1, lean: -1, feet: [-3, 4], hand: [-5, 5], far: [2, 7.4], blade: [-0.76, -0.65] }] };
  BATTLE.wizard = {
    idle: { frames: WB.idle.frames, loop: true, rigs: over(WB.idle.rigs, [
      { hand: [-5.4, 6], blade: [-0.34, -0.94] }, { hand: [-5.4, 6], blade: [-0.34, -0.94] }, { hand: [-5.4, 6], blade: [-0.3, -0.95] },
      { hand: [-5.4, 5.6], blade: [-0.26, -0.97] }, { hand: [-5.4, 5.4], blade: [-0.26, -0.97] }, { hand: [-5.4, 5.6], blade: [-0.3, -0.95] }]) },
    attack: { frames: WB.attack.frames, loop: false, release: 3, rigs: [
      { body: 2, hip: 1, lean: -1, feet: [-3, 3], hand: [-3, 7.4], far: [1.8, 7.4], blade: [-0.5, -0.87] },
      { body: 3, hip: 2, shift: 1, lean: 0, feet: [-3, 4], hand: [-0.4, 8], far: [-1, 7.4], blade: [-0.58, -0.81], brow: -1 },
      { body: 2, hip: 1, lean: -1, feet: [-4, 3], hand: [-2.4, 5.4], far: [1, 7.6], blade: [-0.72, -0.69], brow: -1 },
      { body: 3, hip: 2, lean: -2, feet: [-5, 4], hand: [0.2, 4.4], far: [4, 6.6], blade: [-0.86, -0.5], release: [3, 24], brow: -1, mouth: 'open' },
      { body: 3, hip: 2, lean: -2, feet: [-5, 4], hand: [0.4, 4.6], far: [4, 6.8], blade: [-0.84, -0.54], brow: -1 },
      { body: 2, hip: 1, lean: -1, feet: [-4, 3], hand: [-3.4, 5], far: [2.8, 7.2], blade: [-0.62, -0.78] },
      { body: 2, hip: 1, lean: -1, feet: [-3, 3], hand: [-5, 5.6], far: [2, 7.4], blade: [-0.42, -0.91] }] },
    cast: { frames: CAST_MS, loop: false, release: CAST_HIT, rigs: over(CAST, [
      { hand: [2.4, 5], blade: [0.2, -0.98], far: [-3, 6] },
      { hand: [4.6, -2], blade: [0.3, -0.95], far: [-6.6, 3], over: true },
      { hand: [4.4, -5.6], blade: [0.16, -0.98], far: [-7.4, 1], over: true },
      { hand: [4.2, 0.6], bend: [4.4, 1.6], blade: [-0.96, -0.28], far: [-3, 0], release: [7, 24] },
      { hand: [4.4, 0.8], bend: [4.4, 1.8], blade: [-0.96, -0.24], far: [-3, 0] },
      { hand: [1, 6], blade: [-0.75, -0.66], far: [-3.4, 5] },
      { hand: [-3.4, 6], blade: [-0.5, -0.87], far: [1, 7.4] }]) },
    hurt: { frames: WB.hurt.frames, loop: false, rigs: over(WB.hurt.rigs, [
      { hand: [2.4, 6], blade: [-0.9, 0.3] }, { head: [1, 2], tilt: -1, hand: [5, 6.6], blade: [-0.92, 0.2] }, { hand: [3.2, 7], blade: [-0.92, 0.1] }, { hand: [-1.4, 7], blade: [-0.7, -0.6] }]) }
  };

  // Archer: busur di tangan jauh (far), tangan dekat (hand) menarik tali; badan mundur (shift) supaya ada celah antara busur dan badan.
  // cast = panah miring ke langit. Tidak lari di battle.
  function back(rigs, dx) { return rigs.map(function (r) { return Object.assign({}, r, { shift: (r.shift || 0) + dx, feet: [r.feet[0] + dx, r.feet[1] + dx] }); }); }
  BATTLE.archer = {
    idle: { frames: WB.idle.frames, loop: true, swap: true, rigs: over(back(WB.idle.rigs, 3), [
      { far: [-13.6, 4.4], hand: [0.6, 7.6], blade: [-1, 0.06] }, { far: [-13.6, 4.8], hand: [0.6, 7.8], blade: [-1, 0.06] }, { far: [-13.6, 5], hand: [0.6, 7.8], blade: [-1, 0.06] },
      { far: [-13.6, 4.6], hand: [0.4, 7.6], blade: [-1, 0] }, { far: [-13.6, 4], hand: [0.4, 7.4], blade: [-1, 0] }, { far: [-13.6, 3.8], hand: [0.6, 7.4], blade: [-1, 0.06] }]) },
    attack: { frames: [60, 60, 80, 90, 180, 110, 110], loop: false, hit: 3, swap: true, rigs: [
      { body: 2, hip: 2, shift: 3, lean: -1, feet: [-1, 7], far: [-13.4, 3], hand: [-7.6, 3.4], blade: [-1, 0], draw: { arrow: 1 }, brow: -1 },
      { body: 2, hip: 2, shift: 3, lean: 0, feet: [-2, 7], far: [-14.4, 1.4], hand: [-6.8, 1.8], blade: [-1, 0], draw: { pull: 2.6, arrow: 1 }, brow: -1 },
      { body: 3, hip: 3, shift: 4, lean: 1, head: [-1, 0], feet: [-3, 9], far: [-16, 0.4], hand: [-5.4, 0.8], bend: [3.4, 1.6], blade: [-1, 0], draw: { pull: 5.4, arrow: 1 }, brow: -1 },
      { body: 3, hip: 3, shift: 4, lean: 1, head: [-1, 0], feet: [-3, 9], far: [-16, 0.4], hand: [6.4, 0.6], bend: [4, 2.4], blade: [-1, 0], release: [7, 25], brow: -1, mouth: 'open' },
      { body: 3, hip: 3, shift: 3, lean: 1, feet: [-2, 8], far: [-15, 1.4], hand: [6, 4], bend: [4.4, 1.6], blade: [-1, 0], brow: -1 },
      { body: 3, hip: 2, shift: 3, lean: -1, feet: [-1, 7], far: [-13.4, 3], hand: [2.6, 7.4], blade: [-1, 0] },
      { body: 2, hip: 1, shift: 3, lean: -1, feet: [0, 6], far: [-13.6, 4], hand: [1, 7.6], blade: [-1, 0.06] }] },
    cast: { frames: CAST_MS, loop: false, release: CAST_HIT, swap: true, rigs: [
      { body: 3, hip: 2, shift: 3, lean: -1, feet: [-1, 7], far: [-13.4, 1], hand: [-7.6, 1.6], blade: [-1, 0], draw: { arrow: 1 }, brow: -1 },
      { body: 5, hip: 4, shift: 3, lean: 1, tilt: 1, feet: [-2, 8], far: [-15, -9], hand: [-10.4, -4.6], blade: [-0.88, -0.48], draw: { pull: 1, arrow: 1 }, brow: -1 },
      { body: 6, hip: 5, shift: 3, lean: 1, tilt: 2, feet: [-2, 9], far: [-14.6, -13], hand: [-10, -7.6], blade: [-0.8, -0.6], draw: { pull: 2, arrow: 1 }, brow: -1 },
      { body: 6, hip: 5, shift: 3, lean: 1, tilt: 2, feet: [-2, 9], far: [-14.6, -13], hand: [5.4, 2], bend: [4, 4], blade: [-0.8, -0.6], release: [7, 24], brow: -1, mouth: 'open' },
      { body: 5, hip: 4, shift: 3, lean: 1, tilt: 1, feet: [-2, 8], far: [-15, -10.4], hand: [5.4, 5], blade: [-0.84, -0.54], brow: -1 },
      { body: 3, hip: 2, shift: 3, lean: 0, feet: [-1, 7], far: [-14.4, 0.4], hand: [2.6, 7.4], blade: [-1, 0] },
      { body: 2, hip: 1, shift: 3, lean: -1, feet: [0, 6], far: [-13.6, 4], hand: [1, 7.6], blade: [-1, 0.06] }] },
    hurt: { frames: WB.hurt.frames, loop: false, swap: true, rigs: over(back(WB.hurt.rigs, 2), [
      { far: [-12, 3], hand: [-1.6, 6.4], blade: [-0.98, -0.2] }, { far: [-10.4, 3.6], hand: [1.6, 6.6], blade: [-0.97, 0.24] }, { far: [-11, 4], hand: [1.4, 6.8], blade: [-0.98, 0.18] }, { far: [-12.4, 4.4], hand: [0.4, 7.4], blade: [-0.99, 0.1] }]) }
  };
  // kelas lanjutan memakai gerakan kelas dasarnya; Thief juga menusuk (stab), lari dan pulang: Tusukan Bayangan dan Curi memukul dari dekat
  // fit(pose, o): pose dasar dengan beberapa frame ditimpa, supaya tutup kepala yang lebar tidak keluar frame
  function fit(p, o) { return Object.assign({}, p, { rigs: p.rigs.map(function (r, i) { return o[i] ? Object.assign({}, r, o[i]) : r; }) }); }
  BATTLE.paladin = WB;
  BATTLE.archmage = BATTLE.priest = BATTLE.wizard;
  BATTLE.berserker = Object.assign({}, WB, { cast: fit(WB.cast, { 3: { shift: 1, lean: 0 }, 4: { shift: 1, lean: 0 } }) });  // ujung ikat kepala
  BATTLE.hunter = {  // caping: kepala lebih maju ke arah bidikan
    idle: BATTLE.archer.idle,
    attack: fit(BATTLE.archer.attack, { 1: { head: [-2, 0] }, 2: { head: [-4, 0] }, 3: { head: [-4, 0] }, 4: { head: [-3, 0] } }),
    cast: fit(BATTLE.archer.cast, { 1: { head: [-3, 0], tilt: 0 }, 2: { head: [-3, 0], tilt: 0 }, 3: { head: [-3, 0], tilt: 0 }, 4: { head: [-3, 0], tilt: 0 }, 5: { head: [-2, 0] } }),
    hurt: fit(BATTLE.archer.hurt, { 1: { tilt: 0 } })
  };
  BATTLE.thief = Object.assign({}, BATTLE.archer, {
    // tusukan jarak dekat: busur di punggung, pisau ditarik ke pinggang lalu ditusukkan; frame terakhir busur kembali di tangan
    stab: { frames: WB.attack.frames, loop: false, hit: 3, swap: true, rigs: [
      { body: 3, hip: 2, shift: 3, lean: 0, feet: [-1, 6], hand: [1, 5], far: [-5, 5], blade: [-0.98, 0.2], knife: true, brow: -1 },
      { body: 6, hip: 4, shift: 4, lean: 1, head: [-2, 0], feet: [-2, 8], hand: [5, 2.6], far: [-7.4, 2.6], blade: [-1, 0], knife: true, brow: -1 },
      { body: 5, hip: 3, shift: 3, lean: -2, feet: [-4, 8], hand: [-3, 2.4], far: [-2, 6], blade: [-1, 0], knife: true, brow: -1 },
      { body: 6, hip: 4, shift: 3, lean: -3, feet: [-6, 9], hand: [-5.6, 1.4], far: [7, 2], blade: [-1, 0], knife: true, brow: -1 },
      { body: 6, hip: 4, shift: 3, lean: -3, head: [0, 1], feet: [-6, 9], hand: [-5.2, 2], far: [6.6, 3], blade: [-1, 0.06], knife: true, brow: -1 },
      { body: 4, hip: 3, shift: 3, lean: -2, feet: [-3, 8], hand: [-3.4, 4.6], far: [4.4, 1], blade: [-0.94, 0.34], knife: true },
      { body: 3, hip: 2, shift: 3, lean: -1, feet: [-1, 7], far: [-12.6, 4.8], hand: [1, 7.6], blade: [-1, 0.06] }] },
    run: { frames: RUN_MS, loop: false, swap: true, rigs: over(DASH, [
      { hand: [3, 5], blade: [-0.94, 0.34], knife: true }, { hand: [4.4, 3.8], blade: [-0.94, 0.34], knife: true }, { hand: [1.4, 6.4], blade: [-0.94, 0.34], knife: true },
      { hand: [-1.4, 5], blade: [-0.94, 0.34], knife: true }, { hand: [3.4, 5], blade: [-0.98, 0.2], knife: true }]) },
    home: { frames: HOME_MS, loop: false, swap: true, rigs: over(HOME, [
      { far: [-10, 5], hand: [1, 7.4], blade: [-0.96, 0.28] }, { far: [-7.6, 4.6], hand: [5, 4], blade: [-0.94, 0.34] }, { far: [-7.6, 4.2], hand: [1.6, 7], blade: [-0.96, 0.28] },
      { far: [-7.6, 4.6], hand: [-3.6, 5.4], blade: [-0.94, 0.34] }, { far: [-7.6, 4.2], hand: [1.6, 7], blade: [-0.96, 0.28] }, { far: [-10, 4.6], hand: [1, 7.4], blade: [-0.98, 0.2] }]) }
  });
  function battle(cls, pose, M, side) {
    var C = Object.prototype.hasOwnProperty.call(BATTLE, cls) ? BATTLE[cls] : null;
    if (!C || !C[pose] || !M.big || !side) throw new Error('no battle frames: ' + cls + ' ' + pose + ' (side view, size L only)');
    return C[pose];
  }
  // sendi tengah (siku, lutut) antara a dan b; bend 1 = menekuk ke belakang (x logis naik), -1 = ke depan
  function joint(a, b, l1, l2, bend) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.max(0.1, Math.hypot(dx, dy)), d = Math.min(L, l1 + l2);
    var p = (l1 * l1 - l2 * l2 + d * d) / (2 * d), q = Math.sqrt(Math.max(0, l1 * l1 - p * p)), nx = -dy / L, ny = dx / L;
    if (Math.abs(nx) > 0.15 ? nx * bend < 0 : ny < 0) q = -q;  // ruas hampir datar: sendi di bawah
    return [a[0] + dx / L * p + nx * q, a[1] + dy / L * p + ny * q];
  }
  function battleRig(M, B, dir, f) {
    var q = B.rigs[f % B.frames.length], swap = B.swap && !q.knife, r = base(), right = dir === 'right', near = right ? 'R' : 'L', far = right ? 'L' : 'R';
    r.body = q.body; r.hipDy = q.hip; r.shift = q.shift || 0; r.lean = q.lean; r.head = q.head || [0, 0]; r.tilt = q.tilt || 0;
    r.eyes = q.eyes || 'open'; r.mouth = q.mouth || 'closed'; r.brow = q.brow || 0; r.blade = q.blade; r.draw = Object.assign({ big: swap }, q.draw); r.knife = q.knife; r.release = q.release; r.smear = q.smear;
    // kaki digambar bergeser bersama pinggul (shift), jadi tapaknya dikurangi shift supaya tetap menapak
    var hip = [M.legSideX, M.hipY + 2 + q.hip];
    function leg(who, z, x) {
      var lift = x[1] || 0, ft = [M.legSideX + (lift ? x[0] : x) - r.shift, M.footY - lift], l = lift && !q.soft ? 5.2 : Math.min(5.2, Math.hypot(ft[0] - hip[0], ft[1] - hip[1]) * (q.soft ? 0.51 : 0.55));  // soft: kaki hampir lurus, juga saat terangkat
      var k = joint(hip, ft, l, l, -1); k[1] = Math.min(k[1], M.footY - 4);
      r.legs.push({ who: who, z: z, dl: z === 'far' ? -1 : 0, pts: [hip, k, ft], foot: ft, lift: lift });
    }
    leg(far, 'far', q.feet[1]); leg(near, 'near', q.feet[0]);
    var s = [M.cx + r.shift + r.lean, M.shoulderY + r.body];
    function arm(who, z, from, h, dl, bend) { var w = [s[0] + h[0], s[1] + h[1]]; r.arms.push({ who: who, z: z, dl: dl, pts: [from, bend ? [s[0] + bend[0], s[1] + bend[1]] : joint(from, w, M.upper, M.fore, 1), w] }); }
    arm(far, swap ? 'front' : 'back', [s[0] + 1, s[1]], q.far, swap ? 0 : -1); arm(near, q.over ? 'over' : 'front', s, q.hand, 0, q.bend);
    r.hold = r.arms[swap ? 0 : 1];  // knife: pisau di tangan dekat; swap: senjata di tangan jauh
    return r;
  }

  SE.Poses = { BATTLE: BATTLE, battle: battle, battleRig: battleRig, POSES: POSES, DIRS: DIRS, DIR_NAMES: DIR_NAMES, rig: rig, list: Object.keys(POSES) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
