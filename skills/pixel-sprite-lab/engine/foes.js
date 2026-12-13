/* Sprite Lab — foes.js
 * Non-human foes (round A1): a "pixel-sprite-foe" v1 preset picks a family (blob, quadruped), its colours and parts, a frame
 * size (drawn native, never scaled), its poses and skills. Each family draws rigid parts whose size and place change per pose
 * frame (squash/stretch, bob, lean, sway) on the same SE.Canvas as the characters, so ramps, outline, AO and the palette rule
 * hold unchanged. Foes face right only; the anchor is the bottom centre of the feet, on the characters' floor line.
 * Foes.render(F, {pose, frame}) -> {w,h,data,anchor,events,palette,oob,edge}; Foes.buildSheet(F, opt) -> one sheet, row = pose
 * (ORDER, the poses the preset has), column = frame, animations "<pose>_right", plus center (where effects hit) and top (damage
 * numbers, status icon). Foes.validate(F) -> ["field: problem"]. BUILTIN = the four slice foes; SKILLS = their skill presets.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  var FORMAT = 'pixel-sprite-foe', VERSION = 1;
  var ORDER = ['idle', 'attack', 'cast', 'hurt', 'ko'], NEED = ['idle', 'hurt', 'ko'];
  // attack/cast/hurt/ko keep the character timings, so one skill preset's phases fit heroes and foes alike
  var CP = SE.Poses.POSES;
  var POSES = {
    idle: { frames: [240, 180, 240, 180], loop: true },
    attack: { frames: CP.attack.frames.slice(), loop: false, hit: CP.attack.hit },
    cast: { frames: CP.cast.frames.slice(), loop: false, release: CP.cast.release },
    hurt: { frames: CP.hurt.frames.slice(), loop: false },
    ko: { frames: CP.ko.frames.slice(), loop: false, hold: true }
  };

  function mix(a, b, t) {
    var A = SE.color.hex2rgb(a), B = SE.color.hex2rgb(b);
    return '#' + [0, 1, 2].map(function (i) { var v = Math.round(A[i] + (B[i] - A[i]) * t); return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }
  function dims(size) { var m = /^(\d+)x(\d+)$/.exec(size); return { w: +m[1], h: +m[2] }; }
  // shift the level of every pixel part pid still owns
  function each(cv, pid, fn) { for (var y = 0; y < cv.h; y++) for (var x = 0; x < cv.w; x++) { var i = y * cv.w + x; if (cv.p[i] === pid) fn(x, y, i); } }
  function lv(cv, i, d) { var v = cv.l[i] + d; cv.l[i] = v < 1 ? 1 : v > 4 ? 4 : v; }
  function ground(mk, M) { mk.cut().rect(0, M.footY + 1, M.W, M.H); return mk.add(); }
  // top body row in column x (or -1)
  function topAt(cv, pid, x) { x = Math.round(x); for (var y = 0; y < cv.h; y++) if (cv.p[y * cv.w + x] === pid) return y; return -1; }
  function box(cv, pid) {
    var x0 = cv.w, y0 = cv.h, x1 = -1, y1 = -1;
    each(cv, pid, function (x, y) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; });
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }
  // light from top-left: lower band and far right side one step darker (the commit already rims the edges)
  function form(cv, pid, low, right) {
    var b = box(cv, pid), h = b.y1 - b.y0 + 1, w = b.x1 - b.x0 + 1;
    each(cv, pid, function (x, y, i) {
      var t = (y - b.y0) / h, u = (x - b.x0) / w;
      if (cv.l[i] === 3 && (t > low || (u > right && t > 0.3))) lv(cv, i, -1);
    });
    return b;
  }

  /* eyes: kind open | blink | happy | hurt | ko; (x, y) = top-left of the eye, n = height of an open eye (2 or 3) */
  function eye(cv, x, y, kind, n, left, wide) {
    x = Math.round(x); y = Math.round(y);
    var E = 'eye', w = wide ? 3 : 2;
    if (kind === 'open') {
      for (var j = 0; j < n; j++) for (var i = 0; i < w; i++) cv.dot(x + i, y + j, E, j === n - 1 && wide ? 2 : 1);
      cv.dot(x, y, 'shine', 4); if (wide) cv.dot(x + 1, y, 'shine', 4);
    } else if (kind === 'blink') { for (var b = 0; b < w; b++) cv.dot(x + b, y + n - 1, E, 1); }
    else if (kind === 'happy') { cv.dot(x, y + 1, E, 1); cv.dot(x + 1, y, E, 1); cv.dot(x + 2, y + 1, E, 1); }
    else if (kind === 'hurt') {  // > <
      if (left) { cv.dot(x, y, E, 1); cv.dot(x + 1, y + 1, E, 1); cv.dot(x, y + 2, E, 1); }
      else { cv.dot(x + 1, y, E, 1); cv.dot(x, y + 1, E, 1); cv.dot(x + 1, y + 2, E, 1); }
    } else {  // ko: x
      cv.dot(x, y, E, 1); cv.dot(x + 2, y, E, 1); cv.dot(x + 1, y + 1, E, 1); cv.dot(x, y + 2, E, 1); cv.dot(x + 2, y + 2, E, 1);
    }
  }
  function face(cv, ex1, ex2, ey, kind, n, wide) {
    eye(cv, ex1, ey, kind, n, true, wide); eye(cv, ex2, ey, kind, n, false, wide);
    var my = Math.round(ey + n), mx = Math.round((ex1 + ex2) / 2) + (wide ? 1 : 1);
    if (kind === 'hurt' || kind === 'ko') { cv.dot(mx, my, 'mouth', 1); cv.dot(mx + 1, my, 'mouth', 1); }
    else { cv.dot(mx - 1, my, 'mouth', 1); cv.dot(mx, my + 1, 'mouth', 1); cv.dot(mx + 1, my, 'mouth', 1); }
    if (kind !== 'ko') { var cw = wide ? 3 : 2; cv.dot(ex1 - 1, my, 'cheek', 3, true); cv.dot(ex1, my, 'cheek', 3, true); cv.dot(ex2 + cw, my, 'cheek', 3, true); cv.dot(ex2 + cw - 1, my, 'cheek', 3, true); }
  }

  /* ---------- blob: a slime (dome body, moss on top) or, with cap "dome", a mushroom (stem with a face, spotted cap) ----------
     per frame: sx/sy squash and stretch, dx lean, dy lift (negative = up), eyes, cap (cap swell), sway (tuft/cap), spores */
  var BLOB = {
    idle: [{}, { sx: 1.06, sy: 0.9, sway: -1 }, {}, { sx: 0.96, sy: 1.06, sway: 1, eyes: 'blink' }],
    attack: [{ sx: 1.16, sy: 0.78, dx: -2 }, { sx: 0.9, sy: 1.1, dx: 0, dy: -3, sway: -1 }, { sx: 1.12, sy: 0.88, dx: 2, dy: -1, sway: 1 }, { sx: 1.04, sy: 0.96, dx: 1 }],
    cast: [{ sx: 1.08, sy: 0.86, cap: 0.94 }, { sx: 0.96, sy: 1.06, cap: 1.08 }, { sx: 0.94, sy: 1.1, cap: 1.16, eyes: 'happy', spores: 1 }, { sx: 1, sy: 1, cap: 1.04, spores: 2 }],
    hurt: [{ sx: 1.18, sy: 0.76, dx: -2, eyes: 'hurt', sway: 1 }, { sx: 0.92, sy: 1.08, dx: -1, eyes: 'hurt', sway: -1 }, { sx: 1.02, sy: 0.98 }],
    ko: [{ sx: 1.06, sy: 0.88, dx: -1, eyes: 'hurt' }, { sx: 1.16, sy: 0.7, eyes: 'ko' }, { sx: 1.26, sy: 0.52, eyes: 'ko' }, { sx: 1.32, sy: 0.4, eyes: 'ko' }]
  };

  function slime(cv, M, F, q, ev) {
    var W = M.W, H = M.H, base = M.footY + Math.round(q.dy || 0), cx = M.cx + (q.dx || 0);
    var rx = W * 0.33 * (q.sx || 1), ry = H * 0.32 * (q.sy || 1), cy = base + 1 - ry * 0.86;
    cv.groundShadow(M.cx + (q.dx || 0) * 0.5, M.footY + 1.3, rx * (q.dy ? 0.7 : 0.95), 1.6, 84);
    var mk = cv.mask().ell(cx, cy, rx, ry); mk.cut().rect(0, base + 1, W, H); mk.add();
    var pid = cv.commit(mk, 'body', { hi: 'top', sh: 'br', deep: true }), b = form(cv, pid, 0.7, 0.68);
    var h = b.y1 - b.y0 + 1;
    // wet shine: a soft spot and a glint upper left, a thin reflected rim low on the left
    var sp = cv.mask().ell(cx - rx * 0.42, b.y0 + h * 0.3, Math.max(1.2, rx * 0.2), Math.max(1, h * 0.12));
    sp.and(cv.mask().ell(cx, cy, rx - 1, ry - 1));
    each(cv, pid, function (x, y, i) { if (sp.has(x, y)) cv.l[i] = 4; });
    cv.dot(cx - rx * 0.5, b.y0 + h * 0.22, 'shine', 4, true);
    for (var x = Math.round(cx - rx * 0.55); x <= Math.round(cx - rx * 0.1); x++) cv.shade(x, b.y1 - 1, 1, 'body');
    // moss: a patchy mat over the crown (deeper in places), two small lumps and pale speckles
    if ((F.parts || {}).tuft === 'moss') {
      var mm = cv.mask(), x0 = Math.round(cx - rx * 0.78), x1 = Math.round(cx + rx * 0.5);
      for (var mx = x0; mx <= x1; mx++) {
        var t0 = topAt(cv, pid, mx); if (t0 < 0) continue;
        var dep = 2 + ((mx - x0) % 5 === 1 || (mx - x0) % 7 === 4 ? 1 : 0) - (mx === x0 || mx === x1 ? 1 : 0);
        mm.rect(mx, t0, 1, dep);
      }
      [-0.45, 0.15].forEach(function (u) { var lx = cx + u * rx, lt = topAt(cv, pid, lx); if (lt >= 0) mm.ell(lx + (q.sway || 0) * 0.5, lt + 0.2, 2.2, 1.4); });
      var mp = cv.commit(mm, 'accent', { hi: 'top', sh: 'b', cast: false });
      each(cv, mp, function (x, y, i) { if (cv.l[i] === 3 && (x * 3 + y * 5) % 7 === 0) cv.l[i] = 4; });
    }
    var low = q.sy && q.sy < 0.6, n = H >= 24 && !low ? 3 : 2, ey = b.y0 + Math.max(3, Math.round(h * 0.4));
    if (low) ey = b.y0 + Math.max(2, Math.round(h * 0.35));
    face(cv, cx - 2, cx + 4, ey, q.eyes || 'open', n, H >= 24);
    ev.hit = { x: Math.round(cx + rx), y: Math.round(b.y0 + h * 0.55), box: [cx, b.y0, cx + rx + 2, b.y1 + 1] };
    ev.release = { x: Math.round(cx + rx * 0.5), y: b.y0 };
  }

  function mushroom(cv, M, F, q, ev) {
    var W = M.W, H = M.H, base = M.footY + Math.round(q.dy || 0), cx = M.cx + (q.dx || 0), sw = q.sway || 0;
    var stemW = Math.round(W * 0.34 * Math.min(1.1, q.sx || 1)), stemH = Math.max(3, Math.round(H * 0.38 * (q.sy || 1)));
    var cs = (q.cap || 1) * (q.sx || 1) * (q.sy && q.sy < 0.8 ? 1.04 : 1);
    var crx = W * 0.44 * Math.min(cs, 1.12), cry = H * 0.28 * (q.cap || 1) * (q.sy && q.sy < 0.8 ? 0.82 : 1);
    var stemTop = base - stemH + 1, ccx = cx + sw + (q.dx || 0) * 0.5, ccy = stemTop + 2;
    crx = Math.min(crx, ccx - 2, W - 3 - ccx);  // keep the rim and its outline off the frame edge
    cv.groundShadow(M.cx, M.footY + 1.3, W * 0.26, 1.5, 84);
    // stem with a flared foot
    var st = cv.mask().rrect(cx - stemW / 2, stemTop, stemW, stemH, 3).ell(cx, base - 0.5, stemW * 0.62, 2.2);
    ground(st, M);
    var spid = cv.commit(st, 'belly', { hi: 'tl', sh: 'br' });
    form(cv, spid, 0.8, 0.62);
    // gills under the cap, then the dome
    var gl = cv.mask().ell(ccx, ccy + 1, crx * 0.8, 2.2);
    cv.commit(gl, 'gill', { lv: 2 });
    var cap = cv.mask().ell(ccx, ccy + 1, crx, cry); cap.cut().rect(0, Math.round(ccy + 2), W, H); cap.add();
    var cpid = cv.commit(cap, 'body', { hi: 'top', sh: 'br', deep: true }), cb = form(cv, cpid, 0.74, 0.7);
    var ch = cb.y1 - cb.y0 + 1;
    var sp = cv.mask().ell(ccx - crx * 0.45, cb.y0 + ch * 0.3, crx * 0.2, ch * 0.13);
    each(cv, cpid, function (x, y, i) { if (sp.has(x, y)) cv.l[i] = 4; });
    // spots: fixed places on the dome (u across, v up from the rim), drawn only on the cap
    var SPOTS = [[-0.5, 0.55, 1.9], [0.12, 0.8, 1.7], [0.58, 0.45, 1.6], [-0.12, 0.3, 1.2], [0.86, 0.12, 1.1], [-0.84, 0.15, 1.1]];
    for (var s = 0; s < ((F.parts || {}).spots || 0); s++) {
      var S = SPOTS[s], px = ccx + S[0] * crx, py = cb.y1 - S[1] * ch;
      var m = cv.mask().ell(px, py, S[2] * crx / 13, S[2] * 0.85 * cry / 9);
      cv.commit(m, 'accent', { hi: 'tl', sh: 'none', over: true, cast: false });
    }
    // face on the stem, just under the rim
    var ey = Math.max(cb.y1 + 2, stemTop + 2), n = base - ey >= 5 ? 3 : 2;
    if (ey + n < base) face(cv, cx - 1, cx + 3, ey, q.eyes || 'open', n);
    else { cv.dot(cx, cb.y1 + 1, 'eye', 1, true); cv.dot(cx + 3, cb.y1 + 1, 'eye', 1, true); }
    // spores puffed from the crown
    var SP = q.spores === 1 ? [[-3, -2], [1, -3], [4, -2], [-1, -5]] : q.spores === 2 ? [[-6, -4], [-2, -6], [3, -7], [6, -4], [0, -9]] : [];
    SP.forEach(function (d, k) { cv.dot(ccx + d[0], cb.y0 + d[1], 'spore', k % 2 ? 3 : 4); if (q.spores === 1 && k < 2) cv.dot(ccx + d[0] + 1, cb.y0 + d[1], 'spore', 3); });
    ev.release = { x: Math.round(ccx), y: Math.max(0, cb.y0 - 2) };
    ev.hit = { x: Math.round(ccx + crx), y: Math.round(cb.y1), box: [ccx, cb.y0, ccx + crx + 2, base + 1] };
  }

  /* ---------- quadruped: a boar laid out on a 48x32 plan and drawn native at the preset size ----------
     per frame: bx/by body shift, hx/hy head shift, fy front (shoulders + head) drop, fl/bl front/back hoof stride, eye, tail */
  var QUAD = {
    idle: [{}, { by: 1, hy: 1 }, {}, { hy: -1, tail: 1 }],
    attack: [{ bx: -2, by: 1, hy: 2, fl: -1, bl: 1 }, { bx: 0, by: -1, hy: 3, fl: 2, bl: -2, tail: 1 }, { bx: 2, hy: 3, hx: 1, fl: 1, bl: -1, tail: 1 }, { bx: 1, hy: 1 }],
    cast: [{ by: 1, hy: 1 }, { bx: -1, hy: -2 }, { bx: -1, hy: -3, mouth: 1, tail: 1 }, { hy: -1 }],
    hurt: [{ bx: -2, hy: -2, eye: 'shut', fl: -1 }, { bx: -1, hy: -1, eye: 'shut' }, {}],
    ko: [{ by: 1, hy: 2, eye: 'shut' }, { by: 2, fy: 3, hy: 3, eye: 'shut' }, { by: 5, fy: 1, hy: 3, eye: 'shut', flat: 1 }, { by: 6, hy: 3, eye: 'ko', flat: 1 }]
  };

  function quadruped(cv, M, F, q, ev) {
    var W = M.W, k = W / 48, kh = M.H / 32, P = F.parts || {};
    var bx = q.bx || 0, by = q.by || 0, fy = q.fy || 0, hx = bx + (q.hx || 0), hy = Math.min(4, by + fy + (q.hy || 0));  // the jaw rests on the floor at most
    // plan (48x32, ground row 29) -> pixels: x around the anchor, y up from the ground
    function X(x) { return M.cx + (x - 24) * k; }
    function Y(y) { return M.footY - (29 - y) * kh; }
    function pts(list, dx, dy) { return list.map(function (p) { return [X(p[0] + dx), Y(p[1] + dy)]; }); }
    cv.groundShadow(M.cx - k, M.footY + 1.3, 17 * k, 1.7 * kh, 84);
    var legW = Math.max(3, Math.round(3 * k)), hoof = Math.max(2, Math.round(2 * kh));
    function leg(x, top, dx, far) {
      var x0 = X(x + bx), y0 = Y(top), x1 = X(x + bx + dx), y1 = M.footY;
      if (y1 - y0 < 1) return;
      var mk = cv.mask().poly([[x0 - legW / 2, y0], [x0 + legW / 2, y0], [x1 + legW / 2, y1 + 1], [x1 - legW / 2, y1 + 1]]);
      ground(mk, M);
      cv.commit(mk, 'body', { hi: 'none', sh: 'r', dl: far ? -2 : -1, behind: !far });
      var hf = cv.mask().rect(Math.round(x1 - legW / 2), y1 - hoof + 1, legW, hoof);
      cv.commit(hf, 'hoof', { lv: far ? 2 : 3, behind: !far });
    }
    var fl = q.fl || 0, bl = q.bl || 0, legTop = 22, fr = q.flat ? 0.78 : 1;
    // far legs, tail, then the body over them
    leg(14, legTop + by, bl + 1, true); leg(31, legTop + by + fy, fl + 1, true);
    var tl = q.tail ? [[7, 13], [5, 11], [4.5, 9]] : [[7, 13], [5, 12.5], [4, 14]];
    var tm = cv.mask().path(pts(tl, bx, by), Math.max(1.2, k * 1.1));
    cv.commit(tm, 'body', { hi: 'none', sh: 'none', lv: 2 });
    cv.dot(X(tl[2][0] + bx), Y(tl[2][1] + by), 'mane', 2);
    var bd = cv.mask()
      .ell(X(14 + bx), Y(18 + by), 8.5 * k, 6.5 * kh * fr)
      .ell(X(20 + bx), Y(20.5 + by + fy / 2), 9.5 * k, 4.8 * kh * fr)
      .ell(X(25 + bx), Y(16 + by + fy), 9 * k, 8.8 * kh * fr);
    ground(bd, M);
    var bpid = cv.commit(bd, 'body', { hi: 'top', sh: 'br', deep: true }), b = form(cv, bpid, 0.68, 0.9);
    leg(17, legTop + by, bl, false); leg(34, legTop + by + fy, fl, false);
    // neck and head: a wedge dropping to the snout
    var head = [[29, 9], [33, 10], [36.5, 13.5], [39.5, 17.5], [41.5, 19.5], [41.5, 23], [38.5, 24.5], [34, 23.5], [30, 21], [27.5, 15]];
    var hm = cv.mask().poly(pts(head, hx, hy)).ell(X(29 + (bx + hx) / 2), Y(15 + (by + fy + hy) / 2), 4.5 * k, 6 * kh);
    ground(hm, M);
    var hpid = cv.commit(hm, 'body', { hi: 'none', sh: 'br' });  // its AO draws the jowl line on the shoulder
    form(cv, hpid, 0.75, 0.86);
    each(cv, hpid, function (x, y, i) { if (y > 0 && cv.m[i - cv.w] < 0 && cv.l[i] === 3) cv.l[i] = 4; });  // light only on the open top edge
    // ear (back-swept), snout disc, nostril, mouth line
    var ear = cv.mask().poly(pts([[28.8, 11], [29.2, 4.8], [33, 9.6]], hx, hy));
    cv.commit(ear, 'body', { hi: 'tl', sh: 'r' });
    cv.dot(X(30 + hx), Y(9 + hy), 'snout', 1, true); cv.dot(X(30 + hx), Y(8 + hy), 'snout', 2, true);
    var sn = cv.mask().rrect(X(40 + hx), Y(19 + hy), Math.max(3, Math.round(2.6 * k)), Math.round(5 * kh), 1);
    cv.commit(ground(sn, M), 'snout', { hi: 'tl', sh: 'br' });
    cv.dot(X(41.6 + hx), Y(20.6 + hy), 'snout', 1, true); if (k > 1.2) cv.dot(X(41.6 + hx), Y(21.6 + hy), 'snout', 1, true);
    var mo = q.mouth ? 1.5 : 0;
    for (var mx = 35; mx <= 39; mx++) cv.dot(X(mx + hx), Y(23 + hy + (mx < 37 ? mo : 0)), 'body', 1, true);
    // eye under a heavy brow (angry), or shut / x
    var ex = X(33 + hx), ey = Y(14 + hy), ek = q.eye || 'open';
    if (ek === 'open') { cv.dot(ex, ey, 'eye', 4); cv.dot(ex + 1, ey, 'eye', 2); if (k > 1.2) cv.dot(ex, ey + 1, 'eye', 2); }
    else if (ek === 'shut') { cv.dot(ex - 1, ey, 'body', 1); cv.dot(ex, ey + 1, 'body', 1); cv.dot(ex + 1, ey, 'body', 1); }
    else { cv.dot(ex - 1, ey - 1, 'body', 1); cv.dot(ex + 1, ey - 1, 'body', 1); cv.dot(ex, ey, 'body', 1); cv.dot(ex - 1, ey + 1, 'body', 1); cv.dot(ex + 1, ey + 1, 'body', 1); }
    if (ek !== 'ko') for (var bxx = 31.5; bxx <= 35; bxx += 1 / k) cv.dot(X(bxx + hx), Y(12.2 + hy + (bxx - 31.5) * 0.35), 'mane', 1, true);
    // tusk: out of the lower jaw, curving up past the lip (long: higher and hooked back)
    // great: a thick tusk that sweeps out past the snout and hooks up over it to the brow line, a second one beside it (boss marker)
    var tk = P.tusks === 'great' ? [[35, 25.2], [39, 25.4], [41.8, 23], [42.4, 19], [41, 15.2], [38.4, 13.4]]
      : P.tusks === 'long' ? [[35.5, 25], [38, 24.6], [39.6, 21.8], [39.2, 18.6], [37.6, 17.4]] : [[36, 24.6], [38, 24], [39.2, 21.6], [38.8, 19.8]];
    if (P.tusks === 'great') {
      var far = cv.mask().path(pts([[34, 24.6], [37, 24.8], [39.2, 22.4], [39.4, 19.4], [38.2, 17]], hx, hy), Math.max(1.3, 1.1 * k));
      cv.commit(ground(far, M), 'tusk', { lv: 2, cast: false });
    }
    var tm2 = cv.mask().path(pts(tk, hx, hy), P.tusks === 'great' ? Math.max(1.6, 1.6 * k) : Math.max(1.3, 1.2 * k));
    cv.commit(ground(tm2, M), 'tusk', { hi: 'tl', sh: 'br', cast: false });
    // scar: a pale healed line across the brow and eye (no wound)
    if (P.scar === 'eye') [[31.2, 11.4], [32.2, 12.6], [33.2, 13.8], [34.2, 15], [35.2, 16.2]].forEach(function (p) { cv.dot(X(p[0] + hx), Y(p[1] + hy), 'snout', 4, true); });
    // crown: a small gold three-point crown on the poll, between the ear and the brow (boss marker)
    if (P.crown === 'gold') {
      cv.def('gold', '#e8c25a');
      var cw = cv.mask().poly(pts([[30.2, 10.6], [35.6, 11.6], [36, 8.6], [35, 9.6], [34.4, 6.2], [33.2, 9], [32, 5.6], [31.2, 8.8], [30, 7.6]], hx, hy));
      var cwp = cv.commit(cw, 'gold', { hi: 'tl', sh: 'br' });
      each(cv, cwp, function (x, y, i) { if (y >= Y(10 + hy)) cv.l[i] = 2; });
      cv.dot(X(33 + hx), Y(9.6 + hy), 'eye', 4, true);
    }
    // bristle ridge along the back, from the poll to the middle of the back (crest: taller, pale tips)
    var crest = P.mane === 'crest', tall = (crest ? 4.2 : 3.4) * (q.flat ? 0.55 : 1);
    for (var mxp = 31; mxp >= 13; mxp -= crest ? 2.2 : 2.5) {
      var px = X(mxp + bx), t = topAt(cv, mxp > 27 ? hpid : bpid, px);
      if (t < 0) t = topAt(cv, bpid, px);
      if (t < 0) continue;
      var hgt = tall * kh * (mxp > 26 ? 1 : mxp < 15 ? 0.55 : 0.85);
      var sm = cv.mask().poly([[px - 1.6 * k, t + 1.5], [px + 1.4 * k, t + 1.5], [px - 1.4 * k, t + 1 - hgt]]);
      var mp = cv.commit(sm, 'mane', { hi: 'none', sh: 'r', behind: true });
      if (crest) each(cv, mp, function (x, y, i) { if (y <= t + 1 - hgt * 0.6) cv.l[i] = 4; });
    }
    var tip = [X(42 + hx), Y(21 + hy)];
    ev.hit = { x: Math.round(tip[0]), y: Math.round(tip[1]), box: [X(35 + hx), Y(16 + hy), tip[0] + 2, Y(26 + hy)] };
    ev.release = { x: Math.round(X(40 + hx)), y: Math.round(Y(22 + hy)) };
  }

  /* ---------- serpent (spike, round A3 preview): a cave dragon as a chain of circles on an animated spline ----------
     Plan 96x96 (ground row 93): the tail lies on the floor, the body coils up and back, the neck rises forward to a head with
     a Javanese naga crown (makuta). Each section is one part (later sections overlap earlier ones, AO draws the seam); every
     pixel is shaded as a tube lit from the top left, the belly side gets pale plates. per frame: ph = breathing phase (0..3). */
  var SERP = { idle: [{ ph: 0 }, { ph: 1 }, { ph: 2 }, { ph: 3 }] };
  //            x    y    radius
  // tail on the floor behind (right), a coil (left, up, over the top, down the front), then the neck rising to the head
  var SPINE = [[80, 90, 1.2], [68, 90.5, 3], [52, 89.5, 5.4], [34, 87, 7.4], [19, 79, 8.6], [17, 64, 9], [29, 55, 9], [46, 58, 8.6],
    [56, 70, 8], [66, 62, 7.2], [66, 47, 6.4], [59, 36, 5.8], [60, 26, 5.4], [64, 22, 5.2]];
  var CUTS = [5, 9, 14];  // sections: tail..P4, P4..P8, P8..neck end (index into SPINE, exclusive ends); later ones overlap
  function catmull(P, i, t) {
    var a = P[Math.max(0, i - 1)], b = P[i], c = P[Math.min(P.length - 1, i + 1)], d = P[Math.min(P.length - 1, i + 2)], t2 = t * t, t3 = t2 * t;
    return [0, 1, 2].map(function (k) { return 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3); });
  }
  function serpent(cv, M, F, q) {
    var k = M.W / 96, kh = M.H / 96, s = Math.min(k, kh), ph = (q.ph || 0) * Math.PI / 2;
    function X(x) { return M.cx + (x - 48) * k; }
    function Y(y) { return M.footY - (93 - y) * kh; }
    // breathing: the neck and head rise and sink, a ripple runs down the coil, the tail tip flicks
    var P = SPINE.map(function (p, i) {
      var u = i / (SPINE.length - 1), lift = i >= 9 ? Math.sin(ph) * 1.8 * (i - 8) / 5 : 0;
      var rip = i >= 4 && i <= 8 ? Math.sin(ph + i) * 0.8 : 0, flick = i === 0 ? Math.sin(ph + Math.PI) * 1.4 : 0;
      return [X(p[0] + rip * 0.6), Y(p[1] - lift + flick + rip * 0.5), p[2] * s * (1 + (i >= 4 && i <= 8 ? Math.sin(ph) * 0.03 : 0)), u];
    });
    cv.groundShadow(M.cx - 4 * k, M.footY + 1.3, 36 * k, 2 * kh, 84);
    // rasterise each section: owner, light level and belly per pixel, then commit it as one part and set the levels
    var W = M.W, H = M.H, arc = 0, last = null, fins = [];
    var sec0 = 0;
    CUTS.forEach(function (end, si) {
      var lvl = new Int8Array(W * H), bel = new Uint8Array(W * H), mk = cv.mask();
      for (var i = sec0; i < end && i < P.length - 1; i++) for (var t = 0; t < 1; t += 0.04) {
        var c = catmull(P, i, t), n = catmull(P, i, t + 0.04), tx = n[0] - c[0], ty = n[1] - c[1], tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        var nx = -ty, ny = tx, r = c[2];  // (nx, ny): the belly side
        if (last) arc += Math.hypot(c[0] - last[0], c[1] - last[1]);
        last = c;
        if (i >= 2 && Math.round(arc) % Math.round(5 * s) === 0 && (!fins.length || arc - fins[fins.length - 1].arc > 3 * s)) fins.push({ x: c[0] - nx * r, y: c[1] - ny * r, nx: -nx, ny: -ny, tx: tx, ty: ty, r: r, arc: arc, sec: si });
        for (var y = Math.floor(c[1] - r - 1); y <= Math.ceil(c[1] + r + 1); y++) for (var x = Math.floor(c[0] - r - 1); x <= Math.ceil(c[0] + r + 1); x++) {
          if (x < 0 || y < 0 || x >= W || y >= H || y > M.footY) continue;
          var dx = x + 0.5 - c[0], dy = y + 0.5 - c[1], d2 = dx * dx + dy * dy;
          if (d2 > r * r) continue;
          var j = y * W + x, ux = dx / r, uy = dy / r, li = -0.62 * ux - 0.78 * uy, side = ux * nx + uy * ny;
          mk.d[j] = 1;
          lvl[j] = li > 0.45 ? 4 : li > -0.25 ? 3 : li > -0.7 ? 2 : 1;
          bel[j] = side > 0.38 ? 1 + (Math.round(arc / (2.2 * s)) % 2) : 0;
        }
      }
      var pid = cv.commit(mk, 'body', { hi: 'none', sh: 'none' });
      var belly = cv.mi('belly');
      each(cv, pid, function (x, y, j) {
        cv.l[j] = lvl[j] || 3;
        if (bel[j]) { cv.m[j] = belly; cv.l[j] = Math.max(1, Math.min(4, lvl[j] + (bel[j] === 2 ? -1 : 0))); }
      });
      // scales: a sparse darker stagger on the back side, riding with the arc
      each(cv, pid, function (x, y, j) { if (!bel[j] && cv.l[j] === 3 && (x * 2 + y * 3) % 7 === 0) cv.l[j] = 2; });
      sec0 = end - 1;
    });
    // dorsal fins along the back, behind the body (tail end small, neck tall)
    fins.forEach(function (f, i) {
      if (f.arc < 14 * s) return;
      var hgt = (2 + 3.2 * Math.min(1, f.arc / (110 * s))) * s, w = 1.8 * s;
      var bx = f.x - f.nx * 0.8, by = f.y - f.ny * 0.8;
      var fm = cv.mask().poly([[bx - f.tx * w, by - f.ty * w], [bx + f.tx * w, by + f.ty * w], [bx + f.nx * hgt - f.tx * w * 1.3, by + f.ny * hgt - f.ty * w * 1.3]]);
      ground(fm, M);
      var mp = cv.commit(fm, 'fin', { hi: 'tl', sh: 'br', behind: true });
      if (i % 2) each(cv, mp, function (x, y, j) { if (cv.l[j] === 3) cv.l[j] = 2; });
    });
    // gold collar where the neck leaves the coil
    var cc = catmull(P, 10, 0.3), cn = catmull(P, 10, 0.4), ctx = cn[0] - cc[0], cty = cn[1] - cc[1], cl = Math.hypot(ctx, cty) || 1;
    ctx /= cl; cty /= cl;
    var col = cv.mask().seg(cc[0] - cty * cc[2] * 1.1, cc[1] + ctx * cc[2] * 1.1, cc[0] + cty * cc[2] * 1.1, cc[1] - ctx * cc[2] * 1.1, 2.2 * s);
    var cpid = cv.commit(col, 'accent', { hi: 'tl', sh: 'br', over: true });
    each(cv, cpid, function (x, y, j) { if ((x + y) % 3 === 0) cv.l[j] = 4; });
    // head (facing right) at the end of the neck
    var hx = P[P.length - 1][0] - X(64), hy = P[P.length - 1][1] - Y(22);
    function HP(list) { return list.map(function (p) { return [X(p[0]) + hx, Y(p[1]) + hy]; }); }
    function HX(x) { return X(x) + hx; } function HY(y) { return Y(y) + hy; }
    // open jaws: the mouth and the lower jaw behind, then the skull and upturned snout over them
    var mouth = cv.mask().poly(HP([[66, 24], [86, 23.5], [84, 28], [68, 29]]));
    cv.commit(mouth, 'fin', { lv: 1, cast: false });
    var jaw = cv.mask().poly(HP([[62, 27], [72, 28.5], [84, 28.2], [86.5, 29], [84, 32], [74, 33.5], [64, 32.5]]));
    var jpid = cv.commit(jaw, 'body', { hi: 'none', sh: 'br' });
    each(cv, jpid, function (x, y, j) { if (y >= HY(31.5)) { cv.m[j] = cv.mi('belly'); cv.l[j] = 2; } });
    var skull = cv.mask().ell(HX(66), HY(20), 8 * s, 7 * s).poly(HP([[62, 13.5], [76, 14.5], [85, 17], [90, 18], [91.5, 20.5], [89.5, 23.5], [82, 24], [70, 25.5], [60, 25]]));
    var spid = cv.commit(skull, 'body', { hi: 'top', sh: 'br', deep: true });
    form(cv, spid, 0.8, 0.9);
    // fangs (upper down, lower up), nostril, snout ridges
    [[87, 24.4, 2], [81, 24.6, 2], [75, 25.2, 1]].forEach(function (f) { for (var q2 = 0; q2 < Math.max(1, Math.round(f[2] * s)); q2++) cv.dot(HX(f[0]), HY(f[1]) + q2, 'fang', q2 ? 3 : 4); });
    [[84, 27.6], [78, 27.8]].forEach(function (f) { cv.dot(HX(f[0]), HY(f[1]), 'fang', 4); if (s > 0.9) cv.dot(HX(f[0]), HY(f[1]) - 1, 'fang', 3); });
    cv.dot(HX(89.5), HY(19.5), 'body', 1, true); cv.dot(HX(88.5), HY(19.5), 'body', 1, true);
    [[79, 16.2], [82, 16.9]].forEach(function (p) { cv.dot(HX(p[0]), HY(p[1]), 'body', 4, true); });
    // glowing eye under a heavy brow
    var ex = HX(71), ey = HY(17.5);
    cv.dot(ex, ey, 'eye', 4); cv.dot(ex + 1, ey, 'eye', 4); cv.dot(ex + 2, ey, 'eye', 3); cv.dot(ex, ey + 1, 'eye', 3); cv.dot(ex + 1, ey + 1, 'eye', 2); cv.dot(ex + 2, ey + 1, 'eye', 2);
    cv.dot(ex + 1, ey, 'body', 1); cv.dot(ex + 1, ey + 1, 'body', 1);  // slit pupil
    var brow = cv.mask().path(HP([[76, 15.6], [71, 14.6], [66, 14.8], [62, 15.6]]), 1.6 * s);
    cv.commit(brow, 'body', { lv: 1, over: true, cast: false });
    // whisker (barbel) from the upper lip, curling down and back under the jaw
    var wk = cv.mask().path(HP([[86, 25.5], [84, 31], [80.5, 35.5], [78, 40]]), Math.max(1, 1.1 * s));
    cv.commit(ground(wk, M), 'accent', { hi: 'tl', sh: 'none', lv: 3, cast: false });
    // ear ornament (sumping): a gold curl behind the jaw
    var sm = cv.mask().path(HP([[61, 22], [57, 25], [56.5, 29.5], [59, 31.5], [61, 30]]), 1.8 * s);
    cv.commit(sm, 'accent', { hi: 'tl', sh: 'br' });
    // two horns swept back behind the head: the dragon silhouette, crown or not
    [[[60, 14], [54, 10.5], [48.5, 9.5]], [[62, 12], [57, 7.5], [52, 5.5]]].forEach(function (h, i) {
      var hm = cv.mask().path(HP(h), (i ? 2.4 : 2) * s);
      cv.commit(hm, 'fang', { hi: 'tl', sh: 'br', behind: true, lv: i ? 3 : 2 });
    });
    // crown (makuta): a peaked tier leaning back, a three-point front plate (jamang), a band over the brow
    if ((F.parts || {}).crown !== 'none') {
      var tierM = cv.mask().poly(HP([[58.5, 13.5], [69, 13], [68, 9], [64.5, 6], [61, 4], [59.5, 7], [57.5, 10]]));
      var tp = cv.commit(tierM, 'accent', { hi: 'tl', sh: 'br' });
      each(cv, tp, function (x, y, j) { if (Math.abs(y + 0.5 - HY(9.6)) < 0.55) cv.l[j] = 1; });
      var plate = cv.mask().poly(HP([[66, 14.2], [75, 14.2], [75.5, 10.5], [74, 11.6], [73.2, 7.6], [71.6, 11], [70.2, 8.2], [69, 11.4], [67, 10]]));
      var pp = cv.commit(plate, 'accent', { hi: 'tl', sh: 'br' });
      each(cv, pp, function (x, y, j) { if (y >= HY(12.8)) cv.l[j] = 2; });
      var band = cv.mask().rect(Math.round(HX(57)), Math.round(HY(13)), Math.round(18 * k), Math.max(1, Math.round(1.2 * kh)));
      cv.commit(band, 'accent', { lv: 4, over: true, cast: false });
      var gx = HX(71), gy = HY(11.4);
      cv.dot(gx, gy, 'gem', 4); cv.dot(gx + 1, gy, 'gem', 2); cv.dot(gx, gy + 1, 'gem', 2); cv.dot(gx + 1, gy + 1, 'gem', 1);
    }
  }

  /* ---------- registry ---------- */
  // families still in spike: drawn and tested for the poses they have, not yet accepted in a preset (Foes.validate refuses them)
  var SPIKE_FAMILIES = {
    serpent: { name: 'Serpent (spike)', colors: ['body', 'belly', 'accent', 'fin', 'fang', 'gem', 'eye'], parts: { crown: ['makuta', 'none'] }, min: [64, 64], poses: SERP, air: {}, draw: serpent }
  };
  var FAMILIES = {
    blob: {
      name: 'Blob', colors: ['body', 'belly', 'accent', 'eye'], parts: { cap: ['none', 'dome'], tuft: ['none', 'moss'], spots: [0, 1, 2, 3, 4, 5, 6] },
      min: [24, 20], poses: BLOB, air: { attack: [1] },
      draw: function (cv, M, F, q, ev) { ((F.parts || {}).cap === 'dome' ? mushroom : slime)(cv, M, F, q, ev); }
    },
    quadruped: {
      name: 'Quadruped', colors: ['body', 'snout', 'mane', 'tusk', 'hoof', 'eye'], parts: { tusks: ['short', 'long', 'great'], mane: ['ridge', 'crest'], crown: ['none', 'gold'], scar: ['none', 'eye'] },
      min: [40, 28], poses: QUAD, air: {}, draw: quadruped
    }
  };

  function defMats(cv, F) {
    var c = F.colors;
    cv.def('body', c.body, { tint: '#3b2448' });
    Object.keys(c).forEach(function (k) { if (k !== 'body') cv.def(k, c[k]); });
    cv.def('shine', '#fbf7ee');
    cv.def('mouth', mix(c.eye, '#7a2b3a', 0.5));
    cv.def('cheek', mix(c.belly || c.body, '#ff7a90', 0.5));
    cv.def('gill', mix(c.belly || c.body, '#5b3a4a', 0.35));
    cv.def('spore', mix(c.accent || c.body, '#fff3c4', 0.25));
  }

  function render(F, o) {
    o = o || {};
    var fam = FAMILIES[F.family] || SPIKE_FAMILIES[F.family];
    if (!fam) throw new Error('unknown family: ' + F.family);
    var d = dims(F.size), pose = o.pose || 'idle', PD = POSES[pose];
    if (!PD) throw new Error('unknown foe pose: ' + pose);
    var frame = (o.frame || 0) % PD.frames.length;
    var M = { W: d.w, H: d.h, cx: d.w >> 1, footY: d.h - 3 };
    var cv = new SE.Canvas(d.w, d.h), ev = {};
    defMats(cv, F);
    fam.draw(cv, M, F, fam.poses[pose][frame], ev);
    var data = cv.render(), events = [];
    function clampX(v) { return Math.max(0, Math.min(d.w - 1, v)); }
    function clampY(v) { return Math.max(0, Math.min(d.h - 1, v)); }
    function add(type, e) {
      var out = { type: type, x: clampX(e.x), y: clampY(e.y) };
      if (e.box) {
        var x0 = Math.max(0, Math.floor(e.box[0])), y0 = Math.max(0, Math.floor(e.box[1])), x1 = Math.min(d.w, Math.ceil(e.box[2])), y1 = Math.min(d.h, Math.ceil(e.box[3]));
        out.hitbox = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      }
      events.push(out);
    }
    if (pose === 'attack' && frame === PD.hit) add('hit', ev.hit);
    if (pose === 'cast' && frame === PD.release) add('release', ev.release);
    return { w: d.w, h: d.h, data: data, anchor: { x: M.cx, y: M.footY + 1 }, events: events, palette: cv.palette(), oob: cv.oob, edge: !!cv.edgeTouch };
  }

  /* One sheet: row = pose (ORDER, the preset's poses only), column = frame. Frames carry events (attack: "hit", cast: "release")
     and, with opt.hitbox, the opaque box and the event's damage area, the same way as character sheets. */
  function buildSheet(F, opt) {
    var d = dims(F.size), poses = ORDER.filter(function (p) { return F.poses.indexOf(p) >= 0; });
    var maxF = 0; poses.forEach(function (p) { maxF = Math.max(maxF, POSES[p].frames.length); });
    var img = new SE.Atlas.Image(maxF * d.w, poses.length * d.h), anims = {};
    img.palette = [];
    poses.forEach(function (p, row) {
      var PD = POSES[p];
      var frames = PD.frames.map(function (dur, f) {
        var r = render(F, { pose: p, frame: f });
        img.blit(r.data, r.w, r.h, f * d.w, row * d.h, 1);
        img.palette = SE.Atlas.mergePalette(img.palette, r.palette);
        var fr = { x: f * d.w, y: row * d.h, w: d.w, h: d.h, duration: dur };
        if (opt && opt.hitbox) fr.hitbox = SE.Atlas.opaqueBox(r.data, r.w, r.h);
        if (r.events.length) fr.events = r.events.map(function (e) { var c = { type: e.type, x: e.x, y: e.y }; if (opt && opt.hitbox && e.hitbox) c.hitbox = e.hitbox; return c; });
        return fr;
      });
      var a = { pose: p, dir: 'right', loop: PD.loop, frames: frames };
      if (PD.hold) a.hold = true;
      anims[p + '_right'] = a;
    });
    var r0 = render(F, { pose: 'idle', frame: 0 }), bb = SE.Atlas.opaqueBox(r0.data, r0.w, r0.h);
    var center = { x: bb.x + (bb.w >> 1), y: bb.y + (bb.h >> 1) };
    return { image: img, frameW: d.w, frameH: d.h, anchor: r0.anchor, center: center, top: { x: center.x, y: bb.y }, animations: anims };
  }

  /* ---------- skill presets of the slice foes (plain "pixel-sprite-skill" v1, existing effects only) ----------
     tabrak / seruduk: blink up to the target, strike (slash at the contact point), go home; semburan-spora: a small poison rain
     tinted like the spores. Not built-in: the battle's default skills stay as they were. */
  var ATTACK = { windup: { frames: [130, 70] }, impact: { frames: [110] }, recovery: { frames: [220], rest: 240 } };
  var CAST = { windup: { frames: [180, 140] }, impact: { frames: [120] }, recovery: { frames: [260], rest: 240 } };
  function S(o, ph) { return Object.assign({ format: 'pixel-sprite-skill', version: 1 }, o, { phases: JSON.parse(JSON.stringify(ph)) }); }
  function charge(id, name, element, x, power, hitStop, amp) {
    return S({ id: id, name: name, element: element, target: 'enemy', pose: 'attack', trigger: 'hit', effect: { id: 'slash', at: 'contact', delay: 0, frames: [50, 60, 70, 90] },
      moves: [{ at: 130, who: 'caster', do: 'blink', x: x, y: 0 }, { at: 560, who: 'caster', do: 'home' }], hitStop: hitStop, shake: { amp: amp, ms: 140 },
      damage: { kind: 'damage', power: power, crit: 0.1 } }, ATTACK);
  }
  var SKILLS = [
    Object.assign(charge('tabrak', 'Tabrak', '#7fae4a', -14, 6, 40, 1), { react: 'hit' }),
    Object.assign(charge('seruduk', 'Seruduk', '#8a5a3a', -22, 14, 80, 2), { status: { id: 'stun', chance: 0.25, turns: 1 }, react: 'hit' }),
    Object.assign(charge('seruduk-raja', 'Seruduk Raja', '#6a3a2a', -28, 18, 100, 3), { status: { id: 'stun', chance: 0.4, turns: 1 }, react: 'hit' }),
    S({ id: 'semburan-spora', name: 'Semburan Spora', element: '#a865c9', target: 'enemy', pose: 'cast', trigger: 'release', effect: { id: 'poisonrain', at: 'target', delay: 160, frames: [80, 80, 90, 90, 110, 130] },
      hitStop: 0, shake: { amp: 0, ms: 0 }, damage: { kind: 'damage', power: 4, crit: 0 }, status: { id: 'poison', chance: 1, turns: 3 }, react: 'poison' }, CAST)
  ];
  function skillById(id) { return SKILLS.filter(function (s) { return s.id === id; })[0] || (SE.Skills && SE.Skills.byId(id)) || null; }

  /* ---------- the four slice foes (GDD v0.2 section 5; stats as given, power lives in the skill) ---------- */
  function F(o) { return Object.assign({ format: FORMAT, version: VERSION }, o); }
  var BUILTIN = [
    F({ id: 'lendir-lumut', name: 'Lendir Lumut', family: 'blob', size: '32x24', element: '#6fae4a', colors: { body: '#4fb39a', belly: '#9ee0c8', accent: '#93b33c', eye: '#2a2234' },
      parts: { cap: 'none', tuft: 'moss', spots: 0 }, stats: { hp: 30, spd: 8 }, poses: ['idle', 'attack', 'hurt', 'ko'], skills: ['tabrak'] }),
    F({ id: 'jamur-racun', name: 'Jamur Racun', family: 'blob', size: '32x32', element: '#a865c9', colors: { body: '#9a4fb8', belly: '#efe0c4', accent: '#d8f07a', eye: '#2a2234' },
      parts: { cap: 'dome', tuft: 'none', spots: 5 }, stats: { hp: 35, spd: 7 }, poses: ['idle', 'cast', 'hurt', 'ko'], skills: ['semburan-spora'] }),
    F({ id: 'babi-hutan', name: 'Babi Hutan', family: 'quadruped', size: '48x32', element: '#8a5a3a', colors: { body: '#6e4a32', snout: '#c08a78', mane: '#33231c', tusk: '#f1e6cc', hoof: '#2e2228', eye: '#e0a040' },
      parts: { tusks: 'short', mane: 'ridge' }, stats: { hp: 60, spd: 9 }, poses: ['idle', 'attack', 'hurt', 'ko'], skills: ['seruduk'] }),
    F({ id: 'babi-hutan-raja', name: 'Babi Hutan Raja', family: 'quadruped', size: '64x40', element: '#6a3a2a', colors: { body: '#4e3a3a', snout: '#a07070', mane: '#2a1e24', tusk: '#fff4d6', hoof: '#221a20', eye: '#ff6a3a' },
      parts: { tusks: 'great', mane: 'crest', crown: 'gold' }, stats: { hp: 160, spd: 11 }, poses: ['idle', 'attack', 'hurt', 'ko'], skills: ['seruduk-raja'] })
  ];

  /* spike (round A3 preview): the cave dragon boss, phase 1, idle only, to measure 96x96 against the battle stage. Not a built-in:
     --foes and the manifest leave it out, and Foes.validate refuses its family until it has every pose and skill. */
  var SPIKES = [
    F({ id: 'naga-gua', name: 'Naga Gua', family: 'serpent', size: '96x96', element: '#c64a2a', colors: { body: '#2f6a5e', belly: '#e2cf8e', accent: '#e0b448', fin: '#b8402e', fang: '#f4ecd6', gem: '#d83a3a', eye: '#ffd25a' },
      parts: { crown: 'makuta' }, stats: { hp: 400, spd: 10 }, poses: ['idle'], skills: [] })
  ];

  /* Strict check -> ["field: problem"], same style as Skills.validate */
  var KEYS = ['format', 'version', 'id', 'name', 'family', 'size', 'element', 'colors', 'parts', 'stats', 'poses', 'skills'];
  function validate(P) {
    var E = [];
    function err(p, m) { E.push(p + ': ' + m); }
    function obj(v, p) { if (!v || typeof v !== 'object' || Array.isArray(v)) { err(p, 'must be an object'); return false; } return true; }
    function int(v, a, b, p) { if (typeof v !== 'number' || !Number.isInteger(v) || v < a || v > b) err(p, JSON.stringify(v) + ' must be a whole number from ' + a + ' to ' + b); }
    if (!obj(P, 'foe')) return E;
    Object.keys(P).forEach(function (k) { if (KEYS.indexOf(k) < 0) err(k, 'unknown field'); });
    if (P.format !== FORMAT) err('format', 'must be "' + FORMAT + '"');
    if (P.version !== VERSION) err('version', 'must be ' + VERSION);
    if (typeof P.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(P.id)) err('id', 'lowercase letters, digits and "-", up to 32');
    if (typeof P.name !== 'string' || !P.name.trim() || P.name.length > 32) err('name', 'a name of 1 to 32 characters');
    var fam = FAMILIES[P.family];
    if (!fam) err('family', JSON.stringify(P.family) + ' must be one of: ' + Object.keys(FAMILIES).join(', '));
    var m = typeof P.size === 'string' && /^([1-9]\d*)x([1-9]\d*)$/.exec(P.size);
    if (!m) err('size', JSON.stringify(P.size) + ' must be "WxH", e.g. "32x24"');
    else if (+m[1] < 16 || +m[1] > 96 || +m[2] < 16 || +m[2] > 96) err('size', P.size + ': width and height from 16 to 96');
    else if (fam && (+m[1] < fam.min[0] || +m[2] < fam.min[1])) err('size', P.size + ': a ' + P.family + ' needs at least ' + fam.min.join('x'));
    try { SE.Vfx.element(P.element); } catch (e) { err('element', e.message); }
    if (obj(P.colors, 'colors') && fam) {
      Object.keys(P.colors).forEach(function (k) { if (fam.colors.indexOf(k) < 0) err('colors.' + k, 'unknown field (a ' + P.family + ' has: ' + fam.colors.join(', ') + ')'); });
      fam.colors.forEach(function (k) { if (typeof P.colors[k] !== 'string' || !/^#[0-9a-f]{6}$/i.test(P.colors[k])) err('colors.' + k, JSON.stringify(P.colors[k]) + ' must be a colour "#rrggbb"'); });
    }
    if (P.parts !== undefined && obj(P.parts, 'parts') && fam) Object.keys(P.parts).forEach(function (k) {
      var allowed = fam.parts[k];
      if (!allowed) err('parts.' + k, 'unknown field (a ' + P.family + ' has: ' + Object.keys(fam.parts).join(', ') + ')');
      else if (allowed.indexOf(P.parts[k]) < 0) err('parts.' + k, JSON.stringify(P.parts[k]) + ' must be one of: ' + allowed.join(', '));
    });
    if (P.stats !== undefined && obj(P.stats, 'stats')) {
      Object.keys(P.stats).forEach(function (k) { if (k !== 'hp' && k !== 'spd') err('stats.' + k, 'unknown field (hp, spd; power lives in the skill)'); });
      int(P.stats.hp, 1, 9999, 'stats.hp'); int(P.stats.spd, 1, 99, 'stats.spd');
    }
    var poses = Array.isArray(P.poses) ? P.poses : null;
    if (!poses) err('poses', 'must be an array of poses (' + ORDER.join(', ') + ')');
    else {
      poses.forEach(function (p, i) {
        if (ORDER.indexOf(p) < 0) err('poses[' + i + ']', JSON.stringify(p) + ' must be one of: ' + ORDER.join(', '));
        else if (poses.indexOf(p) !== i) err('poses[' + i + ']', JSON.stringify(p) + ' is listed twice');
      });
      NEED.forEach(function (p) { if (poses.indexOf(p) < 0) err('poses', 'needs ' + NEED.join(', ') + ' (missing ' + p + ')'); });
    }
    if (!Array.isArray(P.skills) || !P.skills.length || P.skills.length > 4) err('skills', 'an array of 1 to 4 skill ids');
    else P.skills.forEach(function (id, i) {
      var Sk = skillById(id);
      if (!Sk) err('skills[' + i + ']', JSON.stringify(id) + ' is not a skill preset (foe skills: ' + SKILLS.map(function (s) { return s.id; }).join(', ') + ')');
      else if (P.skills.indexOf(id) !== i) err('skills[' + i + ']', JSON.stringify(id) + ' is listed twice');
      else if (poses && poses.indexOf(Sk.pose) < 0) err('skills[' + i + ']', id + ' uses the ' + Sk.pose + ' pose, which poses does not list');
    });
    // the size must hold every frame of the listed poses with nothing on the frame border (a mushroom's spores and ko need
    // more height than the family minimum, a narrow slime's squash more width), so draw them once and look
    if (!E.length) poses.some(function (pose) {
      return POSES[pose].frames.some(function (_, f) {
        var r = render(P, { pose: pose, frame: f }), w = r.w, h = r.h, edge = r.oob > 0;
        for (var x = 0; x < w && !edge; x++) edge = r.data[x * 4 + 3] === 255 || r.data[((h - 1) * w + x) * 4 + 3] === 255;
        for (var y = 0; y < h && !edge; y++) edge = r.data[y * w * 4 + 3] === 255 || r.data[(y * w + w - 1) * 4 + 3] === 255;
        if (edge) err('size', P.size + ': the ' + pose + ' pose (frame ' + f + ') does not fit, it reaches the frame edge; use a larger size');
        return edge;
      });
    });
    return E;
  }

  SE.Foes = {
    FORMAT: FORMAT, VERSION: VERSION, ORDER: ORDER, NEED: NEED, POSES: POSES, FAMILIES: FAMILIES, BUILTIN: BUILTIN, SKILLS: SKILLS, SPIKE_FAMILIES: SPIKE_FAMILIES, SPIKES: SPIKES,
    list: BUILTIN.map(function (f) { return f.id; }),
    byId: function (id) { return BUILTIN.filter(function (f) { return f.id === id; })[0] || null; },
    skillById: skillById, validate: validate, render: render, buildSheet: buildSheet, dims: dims
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
