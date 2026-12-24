/* Sprite Lab — parts-body.js
 * Ukuran tubuh (2 skala detail), kepala, wajah/ekspresi, telinga, leher, lengan, tangan.
 * Semua koordinat logis menghadap depan / kiri; arah kanan = mirror oleh kanvas.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  // Dua skala detail. L = 32x48 (detail kaya), S = 24x32 (ringkas).
  var METRICS = {
    L: {
      id: 'L', W: 32, H: 48, cx: 16, big: true,
      head: { x: 8, y: 6, w: 16, h: 15, r: 6 },
      eyeY: 13, eyeW: 3, eyeIn: 3, browY: 11, noseY: 16, mouthY: 18, blushY: 16, earY: 13, earH: 3,
      neckY: 19, neckW: 4,
      torso: { x: 10, y: 22, w: 12, h: 12 }, torsoSide: { x: 12, w: 8 },
      shoulderY: 23.5, armW: 3, upper: 4.6, fore: 4.4, handR: 1.6,
      hipY: 33, hipH: 4, legW: 5, legX: 12.5, legSideX: 15.5,
      footY: 45, shoeH: 3, shoeW: 6, stride: 3.5,
      sitDrop: 5,
      shadow: { cy: 46.3, rx: 9, ry: 1.7 }
    },
    S: {
      id: 'S', W: 24, H: 32, cx: 12, big: false,
      head: { x: 6, y: 4, w: 12, h: 11, r: 4 },
      eyeY: 9, eyeW: 2, eyeIn: 2, browY: 7, noseY: 11, mouthY: 12, blushY: 11, earY: 9, earH: 2,
      neckY: 14, neckW: 2,
      torso: { x: 8, y: 15, w: 8, h: 7 }, torsoSide: { x: 9, w: 6 },
      shoulderY: 16, armW: 2, upper: 2.7, fore: 2.6, handR: 1.1,
      hipY: 21, hipH: 3, legW: 3, legX: 9.5, legSideX: 11.5,
      footY: 29, shoeH: 2, shoeW: 4, stride: 2.4,
      sitDrop: 3,
      shadow: { cy: 30.3, rx: 6.5, ry: 1.4 }
    }
  };

  /* ---------- kepala ---------- */
  function headMask(cv, M, V) {
    var h = M.head, mk = cv.mask();
    if (V.side) {
      mk.rrect(h.x, h.y, h.w, h.h, h.r);
      // rahang & dagu sedikit maju di tampak samping
      mk.rrect(h.x, h.y + Math.round(h.h * 0.35), Math.round(h.w * 0.62), Math.round(h.h * 0.65), M.big ? 3 : 2);
    } else {
      mk.rrect(h.x, h.y, h.w, h.h, h.r);
      // pipi: badan kepala bagian bawah lebih penuh
      mk.rrect(h.x, h.y + 3, h.w, h.h - 3, M.big ? 4 : 3);
    }
    return mk;
  }

  function drawEars(cv, M, V) {
    var h = M.head, mk = cv.mask();
    if (V.side) {
      var ex = h.x + Math.round(h.w * 0.5);
      mk.rect(ex, M.earY, M.big ? 2 : 2, M.earH);
      cv.commit(mk, 'skin', { hi: 'tl' });
      cv.dot(ex + 1, M.earY + 1, 'skin', 2);
      if (M.big) cv.dot(ex, M.earY + 1, 'skin', 2);
      return;
    }
    mk.rect(h.x - 1, M.earY, 1, M.earH).rect(h.x + h.w, M.earY, 1, M.earH);
    cv.commit(mk, 'skin', { hi: 'none', sh: 'b' });
    if (M.big) { cv.dot(h.x - 1, M.earY + 1, 'skin', 2); cv.dot(h.x + h.w, M.earY + 1, 'skin', 2); }
  }

  function drawNeck(cv, M, V) {
    var mk = cv.mask(), w = M.neckW;
    var x = V.side ? M.cx - w / 2 + 1 : M.cx - w / 2;
    mk.rect(x, M.neckY, w, M.torso.y - M.neckY + 1);
    cv.commit(mk, 'skin', { lv: 2 });
  }

  function drawHead(cv, M, V) {
    var mk = headMask(cv, M, V);
    drawEars(cv, M, V);
    cv.commit(mk, 'skin', { hi: 'tl', sh: 'br' });
    if (V.side) {
      // hidung
      var h = M.head;
      cv.dot(h.x - 1, M.noseY - 1, 'skin', 3);
      if (M.big) cv.dot(h.x - 1, M.noseY, 'skin', 2);
    }
  }

  /* ---------- wajah ---------- */
  // e: 'open' | 'blink' | 'down' | 'happy'; mouth: 'closed'|'smile'|'open'|'wide'|'o'
  // 'hurt' = mata terpejam menahan sakit (> <), 'ko' = mata silang (x x)
  function eyeL(cv, M, x0, y, e, outerLeft, P) {
    // mata besar 3x3: bulu mata atas, putih di sisi luar, iris + kilau
    var o = outerLeft ? 0 : 2, m = 1, inn = outerLeft ? 2 : 0;
    if (e === 'hurt') { cv.dot(x0 + o, y, 'eye', 0); cv.dot(x0 + 1, y + 1, 'eye', 0); cv.dot(x0 + inn, y + 1, 'eye', 0); cv.dot(x0 + o, y + 2, 'eye', 0); return; }
    if (e === 'ko') { [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(function (q) { cv.dot(x0 + q[0], y + q[1], 'eye', 0); }); return; }
    if (e === 'blink') {
      cv.hdots(x0, x0 + 2, y + 1, 'eye', 0);
      if (P.lashes) cv.dot(x0 + (outerLeft ? -1 : 3), y, 'eye', 0);
      return;
    }
    if (e === 'happy') {
      cv.dot(x0 + 1, y, 'eye', 0); cv.dot(x0, y + 1, 'eye', 0); cv.dot(x0 + 2, y + 1, 'eye', 0);
      return;
    }
    if (e === 'down') {
      cv.hdots(x0, x0 + 2, y + 1, 'eye', 0);
      cv.dot(x0 + o, y + 2, 'white', 3); cv.dot(x0 + m, y + 2, 'eye', 1); cv.dot(x0 + inn, y + 2, 'eye', 2);
      if (P.lashes) cv.dot(x0 + (outerLeft ? -1 : 3), y + 1, 'eye', 0);
      return;
    }
    cv.hdots(x0, x0 + 2, y, 'eye', 0);
    cv.dot(x0 + o, y + 1, 'white', 4); cv.dot(x0 + o, y + 2, 'white', 2);
    // kilau selalu di kiri-atas iris (cahaya kiri-atas), tak ikut mirror
    var irisA = x0 + Math.min(m, inn), irisB = x0 + Math.max(m, inn);
    cv.dot(irisA, y + 1, 'white', 4); cv.dot(irisB, y + 1, 'eye', 1);
    cv.dot(irisA, y + 2, 'eye', 3); cv.dot(irisB, y + 2, 'eye', 2);
    if (P.lashes) cv.dot(x0 + (outerLeft ? -1 : 3), y, 'eye', 0);
  }
  function eyeS(cv, M, x0, y, e, outerLeft, P) {
    if (e === 'hurt') { cv.dot(x0 + (outerLeft ? 0 : 1), y, 'eye', 0); cv.dot(x0 + (outerLeft ? 1 : 0), y + 1, 'eye', 0); return; }
    if (e === 'ko') { cv.dot(x0, y, 'eye', 0); cv.dot(x0 + 1, y + 1, 'eye', 0); return; }
    if (e === 'blink' || e === 'down') {
      cv.hdots(x0, x0 + 1, y + 1, 'eye', 0);
      return;
    }
    if (e === 'happy') { cv.dot(x0, y + 1, 'eye', 0); cv.dot(x0 + 1, y, 'eye', 0); return; }
    cv.dot(x0, y, 'eye', 0); cv.dot(x0 + 1, y, 'eye', 0);
    cv.dot(x0, y + 1, 'eye', 3); cv.dot(x0 + 1, y + 1, 'eye', 1);
    if (P.lashes) cv.dot(x0 + (outerLeft ? -1 : 2), y, 'eye', 0);
  }

  function mouthFront(cv, M, mo) {
    var c = M.cx, y = M.mouthY;
    if (M.big) {
      if (mo === 'closed') { cv.dot(c - 1, y, 'mouth', 1); cv.dot(c, y, 'mouth', 2); }
      else if (mo === 'smile') { cv.dot(c - 2, y - 1, 'mouth', 2); cv.dot(c - 1, y, 'mouth', 1); cv.dot(c, y, 'mouth', 1); cv.dot(c + 1, y - 1, 'mouth', 2); }
      else if (mo === 'open') { cv.dot(c - 1, y, 'mouth', 0); cv.dot(c, y, 'mouth', 0); cv.dot(c - 1, y + 1, 'mouth', 3); cv.dot(c, y + 1, 'mouth', 2); }
      else if (mo === 'wide') { cv.hdots(c - 2, c + 1, y, 'mouth', 0); cv.dot(c - 2, y + 1, 'mouth', 1); cv.dot(c - 1, y + 1, 'mouth', 3); cv.dot(c, y + 1, 'mouth', 3); cv.dot(c + 1, y + 1, 'mouth', 1); }
      else if (mo === 'o') { cv.dot(c - 1, y, 'mouth', 0); cv.dot(c, y, 'mouth', 0); cv.dot(c - 1, y + 1, 'mouth', 1); cv.dot(c, y + 1, 'mouth', 1); }
    } else {
      if (mo === 'closed') { cv.dot(c - 1, y, 'mouth', 2); cv.dot(c, y, 'mouth', 1); }
      else if (mo === 'smile') { cv.dot(c - 1, y, 'mouth', 1); cv.dot(c, y, 'mouth', 1); }
      else if (mo === 'open' || mo === 'o') { cv.dot(c - 1, y, 'mouth', 0); cv.dot(c, y, 'mouth', 0); cv.dot(c - 1, y + 1, 'mouth', 3); }
      else if (mo === 'wide') { cv.dot(c - 1, y, 'mouth', 0); cv.dot(c, y, 'mouth', 0); cv.dot(c - 1, y + 1, 'mouth', 3); cv.dot(c, y + 1, 'mouth', 3); }
    }
  }

  function drawFace(cv, M, V, rig, P) {
    if (V.back) return;
    var e = rig.eyes, mo = P.smile && !rig.grim && rig.mouth === 'closed' ? 'smile' : rig.mouth, by = M.browY + (rig.brow || 0);
    if (V.front) {
      var xl = M.cx - M.eyeIn - M.eyeW, xr = M.cx + M.eyeIn;
      if (M.big) {
        eyeL(cv, M, xl, M.eyeY, e, true, P); eyeL(cv, M, xr, M.eyeY, e, false, P);
        // alis (ikut warna rambut), sedikit miring
        cv.hdots(xl, xl + 1, by, 'brow', 2); cv.dot(xl + 2, by, 'brow', 1);
        cv.dot(xr, by, 'brow', 1); cv.hdots(xr + 1, xr + 2, by, 'brow', 2);
        cv.dot(M.cx, M.noseY, 'skin', 2);
        if (P.blush) { cv.dot(xl, M.blushY, 'blush', 3); cv.dot(xl + 1, M.blushY, 'blush', 4); cv.dot(xr + 1, M.blushY, 'blush', 4); cv.dot(xr + 2, M.blushY, 'blush', 3); }
      } else {
        eyeS(cv, M, xl, M.eyeY, e, true, P); eyeS(cv, M, xr, M.eyeY, e, false, P);
        if (rig.brow) { cv.dot(xl, by + 1, 'brow', 1); cv.dot(xr + 1, by + 1, 'brow', 1); }
        if (P.blush) { cv.dot(xl - 1, M.blushY, 'blush', 3); cv.dot(xr + 2, M.blushY, 'blush', 3); }
      }
      mouthFront(cv, M, mo);
      return;
    }
    // tampak samping (menghadap kiri secara logis)
    var h = M.head, ex = h.x + (M.big ? 2 : 1);
    if (M.big) {
      if (e === 'hurt') { cv.dot(ex + 1, M.eyeY, 'eye', 0); cv.dot(ex, M.eyeY + 1, 'eye', 0); cv.dot(ex + 1, M.eyeY + 2, 'eye', 0); }
      else if (e === 'ko') [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(function (q) { cv.dot(ex + q[0], M.eyeY + q[1], 'eye', 0); });
      else if (e === 'blink' || e === 'down') {
        cv.hdots(ex, ex + 1, M.eyeY + 1, 'eye', 0);
        if (e === 'down') { cv.dot(ex, M.eyeY + 2, 'eye', 1); cv.dot(ex + 1, M.eyeY + 2, 'white', 3); }
      } else if (e === 'happy') {
        cv.dot(ex, M.eyeY + 1, 'eye', 0); cv.dot(ex + 1, M.eyeY, 'eye', 0); cv.dot(ex + 2, M.eyeY + 1, 'eye', 0);
      } else {
        cv.hdots(ex, ex + 1, M.eyeY, 'eye', 0);
        cv.dot(ex, M.eyeY + 1, 'white', 4); cv.dot(ex + 1, M.eyeY + 1, 'eye', 1);
        cv.dot(ex, M.eyeY + 2, 'eye', 3); cv.dot(ex + 1, M.eyeY + 2, 'white', 2);
      }
      if (P.lashes) cv.dot(ex - 1, M.eyeY, 'eye', 0);
      cv.hdots(ex, ex + 2, by, 'brow', 2);
      if (P.blush) { cv.dot(ex + 2, M.blushY, 'blush', 3); cv.dot(ex + 3, M.blushY, 'blush', 4); }
      var mx = h.x + 1, my = M.mouthY;
      if (mo === 'closed') { cv.dot(mx, my, 'mouth', 1); cv.dot(mx + 1, my, 'mouth', 2); }
      else if (mo === 'smile') { cv.dot(mx, my, 'mouth', 1); cv.dot(mx + 1, my - 1, 'mouth', 2); }
      else if (mo === 'open' || mo === 'o') { cv.dot(mx, my, 'mouth', 0); cv.dot(mx, my + 1, 'mouth', 3); }
      else if (mo === 'wide') { cv.dot(mx, my, 'mouth', 0); cv.dot(mx + 1, my, 'mouth', 0); cv.dot(mx, my + 1, 'mouth', 3); }
    } else {
      if (e === 'ko') { cv.dot(ex, M.eyeY, 'eye', 0); cv.dot(ex + 1, M.eyeY + 1, 'eye', 0); }
      else if (e === 'blink' || e === 'down' || e === 'hurt') cv.dot(ex, M.eyeY + 1, 'eye', 0);
      else if (e === 'happy') cv.dot(ex, M.eyeY, 'eye', 0);
      else { cv.dot(ex, M.eyeY, 'eye', 0); cv.dot(ex, M.eyeY + 1, 'eye', 2); }
      if (P.lashes) cv.dot(ex - 1, M.eyeY, 'eye', 0);
      if (P.blush) cv.dot(ex + 1, M.blushY, 'blush', 3);
      var sx = h.x + 1;
      if (mo === 'open' || mo === 'wide' || mo === 'o') { cv.dot(sx - 1 + 1, M.mouthY, 'mouth', 0); }
      else cv.dot(sx, M.mouthY, 'mouth', 1);
    }
  }

  /* ---------- lengan ---------- */
  function lenOf(pts) { var s = 0; for (var i = 0; i < pts.length - 1; i++) s += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return s; }
  function pointAt(pts, f) {
    var total = lenOf(pts), want = total * f, acc = 0;
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + L >= want) { var t = L ? (want - acc) / L : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
      acc += L;
    }
    return pts[pts.length - 1].slice();
  }
  function subPath(pts, f) {
    var total = lenOf(pts), want = total * f, acc = 0, out = [pts[0]];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + L >= want) { var t = L ? (want - acc) / L : 0; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); return out; }
      out.push(b); acc += L;
    }
    return out;
  }
  function handPos(arm) {
    var p = arm.pts, a = p[p.length - 2], b = p[p.length - 1];
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return [b[0] + dx / L * 0.9, b[1] + dy / L * 0.9];
  }
  function drawHand(cv, M, arm) {
    var hp = handPos(arm), mk = cv.mask();
    mk.ell(hp[0], hp[1], M.handR, M.handR * (M.big ? 1.05 : 1));
    cv.commit(mk, 'skin', { hi: 'tl', dl: arm.dl || 0 });
  }
  // sleeve: {mat, cover (0..1), cuff:mat|null, roll:bool}
  function drawArm(cv, M, arm, sl) {
    var pts = arm.pts, wd = M.armW, dl = arm.dl || 0;
    var skin = cv.mask().path(pts, wd - (M.big ? 0.6 : 0.2));
    cv.commit(skin, 'skin', { hi: 'l', dl: dl });
    if (!arm.noHand) drawHand(cv, M, arm);
    var cover = Math.min(sl.cover, M.big ? 0.86 : 0.8);
    if (cover > 0) {
      var sp = subPath(pts, cover), smk = cv.mask().path(sp, wd);
      cv.commit(smk, sl.mat, { hi: 'l', dl: dl });
      if (M.big && sl.cuff) {
        var c0 = pointAt(pts, Math.max(0, cover - 0.1)), c1 = pointAt(pts, cover);
        cv.commit(cv.mask().seg(c0[0], c0[1], c1[0], c1[1], wd + 0.2), sl.cuff, { hi: 'l', dl: dl, cast: false });
      }
      if (sl.roll) {
        var r0 = pointAt(pts, Math.max(0, cover - 0.1)), r1 = pointAt(pts, cover);
        cv.commit(cv.mask().seg(r0[0], r0[1], r1[0], r1[1], wd + (M.big ? 0.6 : 0.2)), sl.mat, { lv: 4 + dl, cast: false });
      }
    }
  }

  SE.METRICS = METRICS;
  SE.Body = {
    headMask: headMask, drawHead: drawHead, drawNeck: drawNeck, drawFace: drawFace,
    drawArm: drawArm, drawHand: drawHand, handPos: handPos, pointAt: pointAt
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
