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
  // phase2 (round A3, a boss): listing it gives every other pose a phase-2 variant ("<pose>_p2") and adds the one-shot
  // transition "phase2", held on its last frame
  var ORDER = ['idle', 'attack', 'cast', 'hurt', 'ko', 'phase2'], NEED = ['idle', 'hurt', 'ko'];
  // attack/cast/hurt/ko keep the character timings, so one skill preset's phases fit heroes and foes alike
  var CP = SE.Poses.POSES;
  var POSES = {
    idle: { frames: [240, 180, 240, 180], loop: true },
    attack: { frames: CP.attack.frames.slice(), loop: false, hit: CP.attack.hit },
    cast: { frames: CP.cast.frames.slice(), loop: false, release: CP.cast.release },
    hurt: { frames: CP.hurt.frames.slice(), loop: false },
    ko: { frames: CP.ko.frames.slice(), loop: false, hold: true },
    phase2: { frames: [220, 180, 320, 420], loop: false, hold: true }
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
  // moss glow (ELYVANE chapter 1: the Babi Hutan Raja's back is grown over with the glowing moss): lumps of moss sitting on the top
  // edge of part pid at the columns xs, every other lump lit by a jade glow point. The exporter keeps it as its own layer (--moss)
  function moss(cv, pid, xs, k, kh, drop) {
    cv.def('moss', '#4f8a3a').def('mossGlow', '#8ff0cc');
    var mm = cv.mask(), tops = [];
    // a column whose top drops more than 3 px (drop: a reared back is steeper) from the last lump is where the head or the floor hides the back (lying flat): skipped
    xs.forEach(function (x, j) { var t = topAt(cv, pid, x); if (t < 0 || (tops.length && Math.abs(t - tops[tops.length - 1][1]) > (drop || 3))) return; tops.push([x, t, j]); mm.ell(x, t + 1 + (j % 2) * 0.8, (2.3 + (j % 3) * 0.5) * k, (2 + (j % 2) * 0.5) * kh); });
    cv.commit(mm, 'moss', { hi: 'top', sh: 'br', over: true, cast: false });
    // glow points: one in every lump, a brighter pair on every other one
    tops.forEach(function (p) { cv.dot(p[0], p[1] + 1, 'mossGlow', p[2] % 2 ? 3 : 4, true); if (!(p[2] % 2)) cv.dot(p[0] + 1, p[1], 'mossGlow', 4, true); });
  }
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
    // q.view (map walk, foes-map.js): "down" faces the viewer, "up" shows the back (no face), "left" mirrors the face only
    // (light stays top left); none = the battle look, facing right
    var ew = H >= 24 ? 3 : 2, ex = q.view === 'down' ? [cx - 2 - ew, cx + 2] : q.view === 'left' ? [cx - 4 - ew, cx + 2 - ew] : [cx - 2, cx + 4];
    if (q.view !== 'up') face(cv, ex[0], ex[1], ey, q.eyes || 'open', n, H >= 24);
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
    // tip (battle frames): the dome leans, its crown furthest, the rim stays inside the frame
    if (q.tip) cv.skew = function (y) { return Math.round(q.tip * Math.max(0, Math.min(1, (ccy + 2 - y) / cry))); };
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
    cv.skew = null;
    // face on the stem, just under the rim
    // q.view (map walk, foes-map.js) as on the slime: "down" centres the face, "left" mirrors it, "up" (the back) has none
    var ey = Math.max(cb.y1 + 2, stemTop + 2), n = base - ey >= 5 ? 3 : 2;
    var ex = q.view === 'down' ? [cx - 3, cx + 2] : q.view === 'left' ? [cx - 5, cx - 1] : [cx - 1, cx + 3];
    if (q.view === 'up') { /* the back of the stem */ }
    else if (ey + n < base) face(cv, ex[0], ex[1], ey, q.eyes || 'open', n);
    else { cv.dot(ex[0] + 1, cb.y1 + 1, 'eye', 1, true); cv.dot(ex[1], cb.y1 + 1, 'eye', 1, true); }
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
    if (q.view === 'down' || q.view === 'up') return quadEnd(cv, M, F, q, q.view === 'up');
    var W = M.W, k = W / 48, kh = M.H / 32, P = F.parts || {}, s = q.view === 'left' ? -1 : 1;
    var bx = q.bx || 0, by = q.by || 0, fy = q.fy || 0, hx = bx + (q.hx || 0), hy = Math.min(4, by + fy + (q.hy || 0));  // the jaw rests on the floor at most
    // plan (48x32, ground row 29) -> pixels: x around the anchor, y up from the ground. q.view "left" (map walk, foes-map.js)
    // mirrors the plan, not the pixels, so the light stays top left
    function X(x) { return M.cx + s * (x - 24) * k; }
    function Y(y) { return M.footY - (29 - y) * kh; }
    function pts(list, dx, dy) { return list.map(function (p) { return [X(p[0] + dx), Y(p[1] + dy)]; }); }
    cv.groundShadow(M.cx - s * k, M.footY + 1.3, 17 * k, 1.7 * kh, 84);
    var legW = Math.max(3, Math.round(3 * k)), hoof = Math.max(2, Math.round(2 * kh));
    function leg(x, top, dx, far, up) {
      var x0 = X(x + bx), y0 = Y(top), x1 = X(x + bx + dx), y1 = Math.round(M.footY - (up || 0) * kh);
      if (y1 - y0 < 1) return;
      var mk = cv.mask().poly([[x0 - legW / 2, y0], [x0 + legW / 2, y0], [x1 + legW / 2, y1 + 1], [x1 - legW / 2, y1 + 1]]);
      ground(mk, M);
      cv.commit(mk, 'body', { hi: 'none', sh: 'r', dl: far ? -2 : -1, behind: !far });
      var hf = cv.mask().rect(Math.round(x1 - legW / 2), y1 - hoof + 1, legW, hoof);
      cv.commit(hf, 'hoof', { lv: far ? 2 : 3, behind: !far });
    }
    var fl = q.fl || 0, bl = q.bl || 0, legTop = 22, fr = q.flat ? 0.78 : 1;
    // far legs, tail, then the body over them
    leg(14, legTop + by, bl + 1, true); leg(31, legTop + by + fy, fl + 1, true, q.up);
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
    leg(17, legTop + by, bl, false); leg(34, legTop + by + fy, fl, false, q.up);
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
    var snW = Math.max(3, Math.round(2.6 * k)), sn = cv.mask().rrect(X(40 + hx) - (s < 0 ? snW : 0), Y(19 + hy), snW, Math.round(5 * kh), 1);
    cv.commit(ground(sn, M), 'snout', { hi: 'tl', sh: 'br' });
    cv.dot(X(41.6 + hx), Y(20.6 + hy), 'snout', 1, true); if (k > 1.2) cv.dot(X(41.6 + hx), Y(21.6 + hy), 'snout', 1, true);
    var mo = q.mouth ? 1.5 : 0;
    for (var mx = 35; mx <= 39; mx++) cv.dot(X(mx + hx), Y(23 + hy + (mx < 37 ? mo : 0)), 'body', 1, true);
    // eye under a heavy brow (angry), or shut / x
    var ex = X(33 + hx), ey = Y(14 + hy), ek = q.eye || 'open';
    if (ek === 'open') { cv.dot(ex, ey, 'eye', 4); cv.dot(ex + s, ey, 'eye', 2); if (k > 1.2) cv.dot(ex, ey + 1, 'eye', 2); }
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
      var sm = cv.mask().poly([[px - s * 1.6 * k, t + 1.5], [px + s * 1.4 * k, t + 1.5], [px - s * 1.4 * k, t + 1 - hgt]]);
      var mp = cv.commit(sm, 'mane', { hi: 'none', sh: 'r', behind: true });
      if (crest) each(cv, mp, function (x, y, i) { if (y <= t + 1 - hgt * 0.6) cv.l[i] = 4; });
    }
    if (P.moss === 'glow') moss(cv, bpid, [14, 15.5, 17, 18.5, 20, 21.5, 23, 24.5, 26].map(function (u) { return X(u + bx); }), k, kh, q.up && 10);
    var tip = [X(42 + hx), Y(21 + hy)];
    ev.hit = { x: Math.round(tip[0]), y: Math.round(tip[1]), box: s > 0 ? [X(35 + hx), Y(16 + hy), tip[0] + 2, Y(26 + hy)] : [tip[0] - 2, Y(16 + hy), X(35 + hx), Y(26 + hy)] };
    ev.release = { x: Math.round(X(40 + hx)), y: Math.round(Y(22 + hy)) };
  }

  // map walk (foes-map.js) seen from the front ("down": snout, both eyes and both tusks to the viewer) or from behind ("up": rump,
  // tail, the ridge down the spine, ear tips over the back), on the side view's 48x32 plan and colours. A stride lifts the hooves of
  // one diagonal pair (fl > 0: near left, far right), so the walk reads from the front too
  function quadEnd(cv, M, F, q, back) {
    var k = M.W / 48, kh = M.H / 32, P = F.parts || {}, cx = M.cx, by = q.by || 0, hy = Math.min(4, by + (q.hy || 0));
    function Y(y) { return M.footY - (29 - y) * kh; }
    function mir(list, side) { return list.map(function (p) { return [cx + side * p[0] * k, Y(p[1])]; }); }
    cv.groundShadow(cx, M.footY + 1.3, 12 * k, 1.7 * kh, 84);
    var legW = Math.max(3, Math.round(3 * k)), hoof = Math.max(2, Math.round(2 * kh)), fl = q.fl || 0, bl = q.bl || 0;
    function leg(u, lift, far) {
      var x = Math.round(cx + u * k - legW / 2), y0 = Math.round(Y(21 + by)), y1 = M.footY - Math.max(0, lift);
      var mk = ground(cv.mask().rect(x, y0, legW, y1 - y0 + 1), M);
      cv.commit(mk, 'body', { hi: 'none', sh: 'r', dl: far ? -2 : -1, behind: true });
      cv.commit(cv.mask().rect(x, y1 - hoof + 1, legW, hoof), 'hoof', { lv: far ? 2 : 3, behind: true });
    }
    // the head (from behind: its crown and ears, low behind the rump) comes first where it is near, last where it is far
    function head() {
      var hm = cv.mask().ell(cx - 0.5, Y(13.5 + hy), 6.5 * k, 5 * kh).poly(mir([[-6.7, 14], [5.7, 14], [3.5, 23.5], [-4.5, 23.5]].map(function (p) { return [p[0], p[1] + hy]; }), 1));
      cv.commit(ground(hm, M), 'body', { hi: 'top', sh: 'br', behind: back });
      [-1, 1].forEach(function (sd) {
        var ear = cv.mask().poly(mir([[5.2, 10.5 + hy], [8.6, 6 + hy], [2.6, 8.8 + hy]], sd).map(function (p) { return [p[0] - (sd < 0 ? 1 : 0), p[1]]; }));
        cv.commit(ear, 'body', { hi: 'tl', sh: 'r', behind: true });
      });
      // crown gold (a boss): the side view's three-point crown seen from the front or behind, on the poll between the ears
      if (P.crown === 'gold') {
        cv.def('gold', '#e8c25a');
        var cw = cv.mask().poly([[-3.4, 11], [3.4, 11], [3.6, 7.6], [2.2, 9], [0, 5.8], [-2.2, 9], [-3.6, 7.6]].map(function (p) { return [cx - 0.5 + p[0] * k, Y(p[1] + hy)]; }));
        var cwp = cv.commit(cw, 'gold', { hi: 'tl', sh: 'br', behind: back });
        each(cv, cwp, function (x, y, i) { if (y >= Y(10 + hy)) cv.l[i] = 2; });
        if (!back) cv.dot(cx - 0.5, Y(9.4 + hy), 'eye', 4, true);
      }
    }
    if (back) head();
    // legs: near pair over the far pair; the body covers their tops
    var body = cv.mask().ell(cx - 0.5, Y(17 + by), (back ? 10.5 : 9.5) * k, (back ? 8 : 7.4) * kh);
    ground(body, M);
    var bpid = cv.commit(body, 'body', { hi: 'top', sh: 'br', deep: true });
    form(cv, bpid, 0.72, 0.8);
    leg(-4.5, fl, false); leg(4.5, -fl, false); leg(-7.5, -bl, true); leg(7.5, bl, true);
    var crest = P.mane === 'crest';
    if (back) {
      // ridge: bristles on the top edge at the spine; the tail hangs on the rump, a tuft at its end
      for (var u = -2; u <= 1; u++) {
        var t = topAt(cv, bpid, cx + u * k); if (t < 0) continue;
        var hg = (crest ? 4 : 3) * kh * (u === -1 || u === 0 ? 1 : 0.6);
        cv.commit(cv.mask().poly([[cx + u * k - 0.8, t + 1.5], [cx + u * k + 1.2, t + 1.5], [cx + u * k + 0.2 - (u < 0 ? 0.6 : -0.6), t + 1 - hg]]), 'mane', { hi: 'none', sh: 'r', behind: true });
      }
      var tp = q.tail ? [[-0.5, 12.8], [1.5, 12], [3, 10.8]] : [[-0.5, 12.8], [1.6, 13.4], [2.4, 15.4]];
      cv.commit(cv.mask().path(tp.map(function (p) { return [cx + p[0] * k, Y(p[1] + by)]; }), Math.max(1.2, k * 1.1)), 'mane', { hi: 'none', sh: 'none', lv: 2 });
      cv.dot(cx + tp[2][0] * k, Y(tp[2][1] + by + (q.tail ? -0.6 : 0.6)), 'mane', 1);
      if (P.moss === 'glow') moss(cv, bpid, [-7.5, -5.5, -3.5, -1.5, 0.5, 2.5, 4.5, 6.5].map(function (u) { return cx + u * k; }), k, kh);
      return;
    }
    // bristles over each shoulder where the head leaves the hump free
    [-1, 1].forEach(function (sd) {
      [7.5, 9.5].forEach(function (u, j) {
        var px = cx + sd * u * k - (sd < 0 ? 1 : 0), t = topAt(cv, bpid, px); if (t < 0) return;
        var hg = (crest ? 3.6 : 2.8) * kh * (j ? 0.6 : 1);
        cv.commit(cv.mask().poly([[px - 1, t + 1.5], [px + 1.2, t + 1.5], [px + sd * 0.8, t + 1 - hg]]), 'mane', { hi: 'none', sh: 'r', behind: true });
      });
    });
    if (P.moss === 'glow') moss(cv, bpid, [-9.5, -8, -6.5, 5.5, 7, 8.5].map(function (u) { return cx + u * k; }), k, kh);
    head();
    // snout disc with two nostrils, eyes under angry brows, a tusk out of each corner of the jaw
    var snW = 2 * Math.round(4 * k), sn = cv.mask().rrect(cx - snW / 2, Y(19.4 + hy), snW, Math.round(5 * kh), 2);
    cv.commit(ground(sn, M), 'snout', { hi: 'tl', sh: 'br' });
    cv.dot(cx - 2, Y(21.6 + hy), 'snout', 1, true); cv.dot(cx + 1, Y(21.6 + hy), 'snout', 1, true);
    var ey = Y(14.2 + hy), ek = q.eye || 'open';
    [[-5, -4], [4, 3]].forEach(function (e) {
      if (ek === 'open') { cv.dot(cx + e[0], ey, 'eye', 4); cv.dot(cx + e[1], ey, 'eye', 2); }
      else { cv.dot(cx + e[0], ey, 'body', 1); cv.dot(cx + e[1], ey, 'body', 1); }
    });
    [[-7, -6, -5, -4], [6, 5, 4, 3]].forEach(function (b) { b.forEach(function (x, j) { cv.dot(cx + x, Y(12.3 + hy + j * 0.34), 'mane', 1, true); }); });
    var long = P.tusks === 'great' ? 1.8 : P.tusks === 'long' ? 1.4 : 1;
    [-1, 1].forEach(function (sd) {
      var tk = mir([[3.2, 24.2 + hy], [4.8, 23.6 + hy], [5.8, 23.6 - 1.6 * long + hy], [5.4, 23.6 - 3.2 * long + hy]], sd).map(function (p) { return [p[0] - (sd < 0 ? 1 : 0), p[1]]; });
      cv.commit(ground(cv.mask().path(tk, Math.max(1.3, 1.2 * k)), M), 'tusk', { hi: 'tl', sh: 'br', cast: false });
    });
  }

  /* ---------- flyer: a cave bat hovering above its shadow, wings spread (plan 32x32, ground row 29) ----------
     per frame: f flap (-1 up .. 1 down), fold (0 open .. 1 wings drawn in), dx/dy body offset, mouth open, eyes, down (lying on
     the floor: 1 fallen, 2 flat). Front view with the head turned to its right, so a dive reads toward the party. */
  var FLY = {
    idle: [{ f: -1, dy: 1 }, { f: 0 }, { f: 1, dy: -1 }, { f: 0 }],
    attack: [{ f: -1, dx: -2 }, { f: -0.6, fold: 0.55, dx: 2, dy: 1, mouth: 1 }, { f: -0.2, fold: 0.8, dx: 4, dy: 2, mouth: 1 }, { f: 0.4, dx: 1 }],
    hurt: [{ f: 0.8, fold: 0.3, dx: -2, dy: -1, eyes: 'hurt' }, { f: -0.4, dx: -1, eyes: 'hurt' }, { f: 0 }],
    ko: [{ f: -1, fold: 0.2, dy: 2, eyes: 'ko' }, { f: -1.3, fold: 0.7, dy: 8, eyes: 'ko' }, { down: 1, eyes: 'ko' }, { down: 2, eyes: 'ko' }]
  };
  function flyer(cv, M, F, q, ev) {
    var k = M.W / 32, kh = M.H / 32, s0 = Math.min(k, kh), P = F.parts || {};
    function X(x) { return M.cx + (x - 16) * k; }
    function Y(y) { return M.footY - (29 - y) * kh; }
    function pts(list) { return list.map(function (p) { return [X(p[0]), Y(p[1])]; }); }
    var bx = 16 + (q.dx || 0), by = 15 + (q.dy || 0), f = q.f || 0, sp = 1 - 0.42 * (q.fold || 0), eyes = q.eyes || 'open';
    if (q.down) return bat(cv, M, F, q, X, Y, pts, k, kh, bx);
    cv.groundShadow(M.cx + (q.dx || 0) * k * 0.5, M.footY + 1.3, (4 + 2 * sp) * k * (1 - (q.dy || 0) * 0.04), 1.2 * kh, 60);
    // wings: membrane from the shoulder to the wrist and three finger tips, the trailing edge scalloped between them
    [-1, 1].forEach(function (s) {
      var lift = f + (s < 0 ? 0.15 : 0), S0 = [bx + s * 2.4, by - 2.2], Wr = [bx + s * 7.8 * sp, by - 6.5 + lift * 4.5];
      var T1 = [bx + s * 13 * sp, by - 6 + lift * 6.5], T2 = [bx + s * 12.4 * sp, by + 0.5 + lift * 4.8], T3 = [bx + s * 8.6 * sp, by + 4.6 + lift * 2.2], Lo = [bx + s * 2.6, by + 3];
      function mid(a, b, pull) { return [(a[0] + b[0]) / 2 - s * pull, (a[1] + b[1]) / 2 - pull * 0.5]; }
      var wm = cv.mask().poly(pts([S0, Wr, T1, mid(T1, T2, 2.2), T2, mid(T2, T3, 1.8), T3, mid(T3, Lo, 1.2), Lo]));
      var wp = cv.commit(wm, 'wing', { hi: 'tl', sh: 'br', dl: s < 0 ? -1 : 0 });
      // the hand: arm to the wrist, fingers to the tips (darker bone lines over the membrane), a thumb claw at the wrist
      cv.commit(cv.mask().path(pts([S0, Wr]), Math.max(1.2, 1.3 * s0)), 'body', { lv: 2, over: true, cast: false });
      [T1, T2, T3].forEach(function (T) { cv.commit(cv.mask().path(pts([Wr, [(Wr[0] * 2 + T[0]) / 3, (Wr[1] * 2 + T[1]) / 3], T]), 1), 'body', { lv: 1, over: true, cast: false }); });
      cv.dot(X(Wr[0]), Y(Wr[1] - 1), 'fang', 3);
      return wp;
    });
    // body (fur), pale chest, head with tall ears
    var bd = cv.mask().ell(X(bx), Y(by), 3.7 * k, 4.8 * kh);
    var bp = cv.commit(bd, 'body', { hi: 'top', sh: 'br', deep: true }); form(cv, bp, 0.7, 0.75);
    var ch = cv.mask().ell(X(bx + 0.8), Y(by + 1.8), 1.6 * k, 2.2 * kh).and(bd);
    cv.commit(ch, 'belly', { over: true, hi: 'none', sh: 'b' });
    var hm = cv.mask().ell(X(bx + 0.7), Y(by - 5.6), 3.3 * k, 2.9 * kh)
      .poly(pts([[bx - 2.4, by - 6.2], [bx - 3.6, by - 11.6], [bx - 0.5, by - 7.8]]))
      .poly(pts([[bx + 1.8, by - 7.9], [bx + 4.4, by - 11.8], [bx + 3.9, by - 6]]));
    var hp = cv.commit(hm, 'body', { hi: 'tl', sh: 'br' });
    cv.dot(X(bx - 2.5), Y(by - 9), 'belly', 2, true); cv.dot(X(bx + 3.4), Y(by - 9.2), 'belly', 2, true);  // inner ears
    // face, turned to its right: glowing eyes under a frown, a pug nose, fangs (the mouth opens to bite)
    var ex = X(bx - 0.6), ex2 = X(bx + 2.4), ey = Y(by - 6.2);
    if (eyes === 'open') { cv.dot(ex, ey, 'eye', 4); cv.dot(ex2, ey, 'eye', 4); cv.dot(ex - 1, ey - 1, 'eye', 2); cv.dot(ex2 + 1, ey - 1, 'eye', 2); }  // slanted: the outer corner raised
    else if (eyes === 'hurt') { cv.dot(ex, ey, 'body', 1); cv.dot(ex - 1, ey - 1, 'body', 1); cv.dot(ex2, ey, 'body', 1); cv.dot(ex2 + 1, ey - 1, 'body', 1); }
    else { cv.dot(ex, ey, 'body', 1); cv.dot(ex2, ey, 'body', 1); cv.dot(ex - 1, ey - 1, 'body', 1); cv.dot(ex2 + 1, ey + 1, 'body', 1); }
    cv.dot(X(bx + 1), Y(by - 4.6), 'body', 1);
    var my = Y(by - 3.6);
    if (q.mouth) { cv.dot(X(bx + 0.3), my, 'mouth', 1); cv.dot(X(bx + 1.6), my, 'mouth', 1); cv.dot(X(bx + 0.9), my + 1, 'mouth', 1); }
    cv.dot(X(bx + 0.2), my + (q.mouth ? 1 : 0), 'fang', 4); cv.dot(X(bx + 1.8), my + (q.mouth ? 1 : 0), 'fang', 4);
    // feet tucked under the body
    [-1.3, 1.5].forEach(function (u) { cv.dot(X(bx + u), Y(by + 5), 'body', 1); cv.dot(X(bx + u + 0.6), Y(by + 5.8), 'fang', 2); });
    ev.hit = { x: Math.round(X(bx + 3.8)), y: Math.round(Y(by - 4)), box: [X(bx), Y(by - 9), X(bx + 6), Y(by + 2)] };
    ev.release = ev.hit;
    return hp;
  }
  // fallen on the floor: lying on its side, wings spread flat and crumpled, ears down (down 2: flatter)
  function bat(cv, M, F, q, X, Y, pts, k, kh, bx) {
    var fl = q.down > 1 ? 0.7 : 1;
    cv.groundShadow(M.cx, M.footY + 1.3, 10 * k, 1.5 * kh, 84);
    var lw = cv.mask().poly(pts([[bx - 2, 26.4], [bx - 7.5, 24.2 + (1 - fl) * 2], [bx - 12.4, 26.6], [bx - 10, 27.4], [bx - 8, 28.6], [bx - 5, 28], [bx - 2, 28.8]]));
    cv.commit(ground(lw, M), 'wing', { hi: 'tl', sh: 'br', dl: -1 });
    var rw = cv.mask().poly(pts([[bx + 2, 25.8], [bx + 6.5, 23.6 + (1 - fl) * 2], [bx + 11.4, 26.2], [bx + 9.2, 27.4], [bx + 6.6, 28.6], [bx + 3, 28.8]]));
    cv.commit(ground(rw, M), 'wing', { hi: 'tl', sh: 'br' });
    [[bx - 7.5, 24.4 + (1 - fl) * 2, bx - 12, 26.6], [bx + 6.5, 23.8 + (1 - fl) * 2, bx + 11, 26.4]].forEach(function (b) { cv.commit(ground(cv.mask().path(pts([[b[0], b[1]], [b[2], b[3]]]), 1), M), 'body', { lv: 1, over: true, cast: false }); });
    var bd = cv.mask().ell(X(bx - 0.5), Y(27.2), 4.2 * k, 2.6 * kh * fl).ell(X(bx + 3.6), Y(27.4), 2.6 * k, 2.2 * kh * fl);
    var bp = cv.commit(ground(bd, M), 'body', { hi: 'top', sh: 'br', deep: true }); form(cv, bp, 0.7, 0.8);
    cv.commit(ground(cv.mask().poly(pts([[bx + 4.6, 26], [bx + 8.6, 25.2], [bx + 5.6, 27.2]])), M), 'body', { hi: 'tl', sh: 'br' });
    cv.dot(X(bx + 3.4), Y(26.6), 'body', 1); cv.dot(X(bx + 4.4), Y(27.4), 'body', 1); cv.dot(X(bx + 4.4), Y(26.6), 'body', 1); cv.dot(X(bx + 3.4), Y(27.4), 'body', 1);
    cv.dot(X(bx + 2.6), Y(28.2), 'fang', 4, true);
    return bp;
  }

  /* ---------- golem: a temple guardian of stacked andesite blocks (plan 48x48, ground row 45) ----------
     Broad shoulders, a small head under a two-tier candi roof, masonry courses, a carved kawung medallion and a band of tumpal
     triangles on the chest (relief: lit top left, dark bottom right). per frame: by body drop, lean, raise (fists over the head),
     slam (front fist down to the ground ahead), spread (arms out), glow (carvings and eyes alight), eyes, crumble (ko 1..3). */
  var GOLEM = {
    idle: [{}, { by: 1 }, { by: 1, glow: 0.35 }, {}],
    attack: [{ raise: 0.6, lean: -1, by: -1 }, { raise: 1, lean: -2, by: -1 }, { slam: 1, lean: 2, by: 1 }, { slam: 0.5, lean: 1 }],
    cast: [{ glow: 0.4, spread: 0.3 }, { glow: 0.75, spread: 0.7 }, { glow: 1, spread: 1, by: -1 }, { glow: 0.6, spread: 0.4 }],
    hurt: [{ lean: -2, by: -1, spread: 0.4, eyes: 'dim', chip: 1 }, { lean: -1, spread: 0.15, eyes: 'dim', chip: 1 }, {}],
    ko: [{ lean: -1, by: 1, eyes: 'dim', crack: 1 }, { crumble: 1, eyes: 'off' }, { crumble: 2, eyes: 'off' }, { crumble: 3, eyes: 'off' }]
  };
  function golem(cv, M, F, q, ev) {
    var k = M.W / 48, kh = M.H / 48, s0 = Math.min(k, kh), P = F.parts || {};
    // crown gold (a floor boss): the candi roof and its finial gilded; defined only then, so a plain golem's palette stays
    var roof = P.crown === 'gold' ? 'gold' : 'body';
    if (roof === 'gold') cv.def('gold', '#e8c25a');
    function X(x) { return M.cx + (x - 24) * k; }
    function Y(y) { return M.footY - (45 - y) * kh; }
    function pts(list, dx, dy) { return list.map(function (p) { return [X(p[0] + (dx || 0)), Y(p[1] + (dy || 0))]; }); }
    cv.groundShadow(M.cx, M.footY + 1.3, 17 * k, 1.8 * kh, 90);
    if (q.crumble > 1) return rubble(cv, M, F, q, X, Y, pts, k, kh);
    var by = (q.by || 0) + (q.crumble ? 5 : 0), ln = q.lean || 0, glow = q.glow || 0;
    // legs and feet (pillars on plinths), the hips
    [[15, 21.5], [26.5, 33]].forEach(function (L, i) {
      var lg = cv.mask().rect(X(L[0]), Y(34 + by), Math.round((L[1] - L[0]) * k), Math.round((45 - 34 - by) * kh) + 1);
      cv.commit(ground(lg, M), 'body', { hi: 'l', sh: 'r', dl: i ? 0 : -1 });
      var ft = cv.mask().rrect(X(L[0] - 1.5), Y(41.5), Math.round((L[1] - L[0] + 3) * k), Math.round(3.5 * kh) + 1, 1);
      cv.commit(ground(ft, M), 'body', { hi: 'top', sh: 'br', deep: true });
    });
    var hip = cv.mask().rrect(X(14 + ln * 0.3), Y(30 + by), Math.round(20 * k), Math.round(6 * kh), 2);
    cv.commit(hip, 'body', { hi: 'top', sh: 'br', dl: -1 });
    // arms behind the body when they are raised; the torso; then the arms in front
    function arm(s) {
      var la = ln * 0.5, sh = [24 + ln + s * 14.5, 16 + by], el, fi, fr = 4;
      if (q.raise) { el = [24 + la + s * 17, 16 + by - 6 * q.raise]; fi = [24 + la + s * (16.5 - 6 * q.raise), 31.5 + by - 24.5 * q.raise]; }
      else if (q.slam && s > 0) { el = [36 + ln, 24 + by]; fi = [36.5 + 3.5 * q.slam, 30 + 9 * q.slam]; }
      else if (q.spread) { el = [24 + la + s * (16 + 0.5 * q.spread), 23 + by - 3 * q.spread]; fi = [24 + la + s * (16.5 + 0.5 * q.spread), 30 + by - 5 * q.spread]; }
      else if (q.crumble) { el = [24 + s * 17, 28 + by]; fi = [24 + s * 17.5, 39.5]; }
      else { el = [24 + la + s * 16.3, 24 + by]; fi = [24 + la + s * 16.5, 31.5 + by]; }
      var am = cv.mask().path(pts([sh, el]), 5.6 * s0).path(pts([el, fi]), 5 * s0);
      var ap = cv.commit(am, 'body', { hi: 'tl', sh: 'br', dl: s < 0 ? -1 : 0 });
      var fm = cv.mask().rrect(X(fi[0] - fr), Y(fi[1] - fr * 0.9), Math.round(2 * fr * k), Math.round(1.9 * fr * kh), 2);
      ground(fm, M);
      cv.commit(fm, 'body', { hi: 'tl', sh: 'br', deep: true, dl: s < 0 ? -1 : 0 });
      // a stone band at the wrist
      cv.commit(cv.mask().path(pts([[el[0] - 2.2, el[1] + (fi[1] - el[1]) * 0.55], [el[0] + 2.2, el[1] + (fi[1] - el[1]) * 0.55]]), 1), 'body', { lv: 1, over: true, cast: false });
      return { pid: ap, fist: fi };
    }
    var tor = cv.mask().poly(pts([[9.5, 13.5], [38.5, 13.5], [41.5, 17], [37.5, 32], [10.5, 32], [6.5, 17]], ln, by));
    var tp = cv.commit(tor, 'body', { hi: 'top', sh: 'br', deep: true }), tb = form(cv, tp, 0.8, 0.86);
    // masonry: two courses of blocks with staggered joints
    [19.5, 25.5].forEach(function (cy, r) {
      for (var x = 6; x <= 42; x++) { cv.shade(X(x + ln), Y(cy + by), -1, 'body'); }
      [0, 1, 2].forEach(function (j) { var jx = 13 + j * 11 + (r ? 5.5 : 0); for (var y = 0; y < 5; y++) cv.shade(X(jx + ln), Y(cy + by + 1 + y), -1, 'body'); });
    });
    // relief: a kawung medallion (four raised petals around a boss) and the tumpal band (raised triangles) along the waist
    if (P.relief !== 'plain') {
      var mx = 24 + ln, my = 21.5 + by, rm = cv.mask();
      [[0, -2.8, 1.4, 2], [0, 2.8, 1.4, 2], [-2.8, 0, 2, 1.4], [2.8, 0, 2, 1.4]].forEach(function (p) { rm.ell(X(mx + p[0]), Y(my + p[1]), p[2] * k, p[3] * kh); });
      var rp = cv.commit(rm, 'body', { hi: 'tl', sh: 'br', deep: true, over: true });
      if (glow > 0.5) each(cv, rp, function (x, y, i) { if (cv.l[i] >= 3) { cv.m[i] = cv.mi('glow'); cv.l[i] = glow > 0.9 ? 4 : 3; } });
      cv.dot(X(mx), Y(my), glow ? 'glow' : 'body', glow ? 4 : 1);
      var tm = cv.mask();
      for (var t = 0; t < 5; t++) { var tx = 13.5 + t * 5.3 + ln; tm.poly(pts([[tx - 2.2, 31], [tx + 2.2, 31], [tx, 27.6]], 0, by)); }
      var tq = cv.commit(tm.and(tor), 'body', { hi: 'tl', sh: 'br', over: true });
      if (glow > 0.9) each(cv, tq, function (x, y, i) { if (cv.l[i] === 4) cv.m[i] = cv.mi('glow'); });
      // scroll tendrils (sulur) on the shoulders
      [-1, 1].forEach(function (s) { var c = [24 + ln + s * 9.5, 16.5 + by]; cv.commit(cv.mask().path(pts([[c[0] - s * 2, c[1] + 1.5], [c[0], c[1] + 2], [c[0] + s * 1.2, c[1]], [c[0], c[1] - 1]]), 1).and(tor), 'body', { lv: 1, over: true, cast: false }); });
    }
    if (q.crack || q.chip) [[15, 15], [16.5, 17], [15.5, 19], [17, 21]].forEach(function (p) { cv.shade(X(p[0] + ln), Y(p[1] + by), -2, 'body'); });
    // boulder shoulders, moss on them
    [-1, 1].forEach(function (s) { var sm = cv.mask().ell(X(24 + ln + s * 14.8), Y(15.5 + by), 5.4 * k, 4.6 * kh); cv.commit(sm, 'body', { hi: 'tl', sh: 'br', deep: true, dl: s < 0 ? 0 : -1 }); });
    if (P.moss !== 'none') [[8.5, 11.8, 2.6], [12, 12.8, 1.6], [40.5, 12, 2], [37.6, 12.9, 1.3], [16, 41.6, 1.8], [32, 41.8, 1.5]].forEach(function (m) {
      var mm = cv.mask().ell(X(m[0] + (m[1] < 30 ? ln : 0)), Y(m[1] + (m[1] < 30 ? by : 0)), m[2] * k, Math.max(1, m[2] * 0.6 * kh));
      var mp = cv.commit(mm, 'moss', { hi: 'top', sh: 'b', over: true, cast: false });
      each(cv, mp, function (x, y, i) { if ((x + y * 2) % 5 === 0) lv(cv, i, 1); });
    });
    var front = [arm(-1), arm(1)];
    // head: a small block sunk between the shoulders under a two-tier candi roof with a finial (ratna)
    var hx = ln + (q.crumble ? 3 : 0), hy = by + (q.crumble ? 3 : 0);
    var hd = cv.mask().rrect(X(19.5 + hx), Y(9 + hy), Math.round(9 * k), Math.round(7 * kh), 1);
    var hp = cv.commit(hd, 'body', { hi: 'tl', sh: 'br', deep: true });
    var rf = cv.mask().rect(X(18.5 + hx), Y(7.2 + hy), Math.round(11 * k), Math.max(2, Math.round(2 * kh)))
      .rect(X(20.5 + hx), Y(5.4 + hy), Math.round(7 * k), Math.max(2, Math.round(2 * kh)))
      .ell(X(24 + hx), Y(4.6 + hy), 1.4 * k, 1.4 * kh);
    cv.commit(rf, roof, { hi: 'top', sh: 'br', deep: true });
    for (var bx2 = 20; bx2 <= 28; bx2 += 2) cv.shade(X(bx2 + hx), Y(8.3 + hy), -1, roof);
    // brow and eyes: two slits that glow (dim when hurt, dark when it falls)
    for (var x2 = 20.5; x2 <= 27.5; x2++) cv.dot(X(x2 + hx), Y(11 + hy), 'body', 1, true);
    var ek = q.eyes || 'open', el2 = ek === 'off' ? ['body', 1] : ek === 'dim' ? ['glow', 2] : ['glow', glow > 0.5 ? 4 : 3];
    [[21.5, 12.2], [25.5, 12.2]].forEach(function (e) { cv.dot(X(e[0] + hx), Y(e[1] + hy), el2[0], el2[1]); cv.dot(X(e[0] + 1 + hx), Y(e[1] + hy), el2[0], Math.max(1, el2[1] - 1)); });
    for (var x3 = 22; x3 <= 26; x3++) cv.dot(X(x3 + hx), Y(14.4 + hy), 'body', 1, true);
    var fist = front[1].fist;
    ev.hit = { x: Math.round(X(fist[0] + 4)), y: Math.round(Y(fist[1])), box: [X(fist[0] - 4), Y(fist[1] - 5), X(fist[0] + 5), Y(fist[1] + 4)] };
    ev.release = { x: Math.round(X(24 + ln)), y: Math.round(Y(21.5 + by)) };
    return tp;
  }
  // ko: the blocks come apart (crumble 2) and settle into a mound with the roofed head on top, eyes dark (crumble 3)
  function rubble(cv, M, F, q, X, Y, pts, k, kh) {
    var late = q.crumble > 2, B = late
      ? [[7, 39, 10, 6.5], [16, 38, 11, 7.5], [27, 39, 9, 6.5], [35, 40.5, 7, 5], [12, 34, 9, 5.5], [21.5, 33, 10, 6], [30.5, 35, 7, 5]]
      : [[8, 37, 9, 8.5], [17, 35, 12, 10.5], [29, 37, 9, 8.5], [36, 40, 7, 5.5], [13, 29.5, 10, 6.5], [24, 28, 10, 7.5]];
    B.forEach(function (b, i) {
      var bm = cv.mask().rrect(X(b[0]), Y(b[1]), Math.round(b[2] * k), Math.round(b[3] * kh), 2);
      var bp = cv.commit(ground(bm, M), 'body', { hi: 'tl', sh: 'br', deep: true, dl: i % 3 === 1 ? -1 : 0 });
      if (i === 1 && (F.parts || {}).relief !== 'plain') { cv.dot(X(b[0] + 4), Y(b[1] + 3), 'body', 1, true); cv.dot(X(b[0] + 6), Y(b[1] + 3), 'body', 1, true); cv.dot(X(b[0] + 5), Y(b[1] + 2), 'body', 4, true); cv.dot(X(b[0] + 5), Y(b[1] + 4), 'body', 1, true); }
      return bp;
    });
    if ((F.parts || {}).moss !== 'none') [[10, 39.2], [33, 40.8]].forEach(function (m) { cv.commit(cv.mask().ell(X(m[0]), Y(m[1]), 2 * k, 1 * kh), 'moss', { hi: 'top', sh: 'b', over: true, cast: false }); });
    var hx = late ? 26 : 25, hy = late ? 26.5 : 21;
    var hd = cv.mask().rrect(X(hx - 4.5), Y(hy), Math.round(9 * k), Math.round(6.5 * kh), 1), rf = cv.mask().rect(X(hx - 5.5), Y(hy - 2), Math.round(11 * k), Math.max(2, Math.round(2 * kh)))
      .rect(X(hx - 3.5), Y(hy - 4), Math.round(7 * k), Math.max(2, Math.round(2 * kh)));
    // the fallen head keeps its gilded roof (crown gold); a plain golem commits head and roof as one stone, as before
    if ((F.parts || {}).crown === 'gold') { cv.def('gold', '#e8c25a'); cv.commit(hd, 'body', { hi: 'tl', sh: 'br', deep: true }); cv.commit(rf, 'gold', { hi: 'tl', sh: 'br', deep: true }); }
    else cv.commit(hd.or(rf), 'body', { hi: 'tl', sh: 'br', deep: true });
    for (var x = hx - 3.5; x <= hx + 3.5; x++) cv.dot(X(x), Y(hy + 2), 'body', 1, true);
    [[hx - 2.5, hy + 3.2], [hx + 1.5, hy + 3.2]].forEach(function (e) { cv.dot(X(e[0]), Y(e[1]), 'body', 1, true); cv.dot(X(e[0] + 1), Y(e[1]), 'body', 1, true); });
    return 0;
  }

  /* ---------- serpent: the cave dragon boss (round A3), a chain of circles along a spline (plan 96x96, ground row 93) ----------
     The tail lies on the floor behind it, the body coils up and back, the neck rises forward to a crowned head facing right
     (a Javanese naga makuta). Each body section is one part shaded as a tube lit from the top left, pale belly plates on the
     inner side, red fins on the back. per frame: ph breathing phase, hx/hy head offset (the neck bends to follow it), jaw (0
     shut .. 1.4 wide), down (0 coiled .. 1 lying on the floor), eyes (open | shut | ko), swell (chest), flame (breath at the
     mouth), glow (crown alight; phase 2 draws every pose with glow 1). */
  var SERP = {
    idle: [{ ph: 0 }, { ph: 1, hx: 1, hy: -2 }, { ph: 2, hx: 2, hy: -3.5, jaw: 0.15 }, { ph: 3, hx: 1, hy: -1.5 }],
    attack: [{ hx: -6, hy: -3, jaw: 0.3, swell: 0.5 }, { hx: -2, hy: -1, jaw: 1.4 }, { hx: 6, hy: 4, jaw: 0.1 }, { hx: 2, hy: 2, jaw: 0.2 }],
    cast: [{ hx: -2, hy: -2, swell: 0.6 }, { hx: -5, hy: -3.5, swell: 1.2, jaw: 0.2, throat: 1 }, { hx: -3, hy: 1, jaw: 1.4, flame: 1 }, { hx: -2, hy: 0, jaw: 0.5, flame: 0.45 }],
    hurt: [{ hx: -5, hy: -1, jaw: 0.6, eyes: 'shut' }, { hx: -3, jaw: 0.3, eyes: 'shut' }, { hx: -1 }],
    ko: [{ hx: -2, hy: 2, down: 0.12, jaw: 0.4, eyes: 'shut' }, { down: 0.45, jaw: 0.6, eyes: 'shut' }, { down: 0.85, jaw: 0.4, eyes: 'ko' }, { down: 1, jaw: 0.2, eyes: 'ko' }],
    // phase 2 starts: it bows, rears up and roars while the crown lights up, then stands lit (held)
    phase2: [{ hx: -2, hy: 2, eyes: 'shut', glow: 0.2 }, { hx: -4, hy: -3, jaw: 0.3, swell: 1, glow: 0.5 }, { hx: 1, hy: -2, jaw: 1.4, glow: 1 }, { hx: 1, hy: -1, glow: 1 }]
  };
  //            x    y    radius: tail on the floor behind (right), a coil (left, up, over the top, down the front), the neck up to the head
  var SPINE = [[82, 90.5, 1.2], [70, 90.5, 3], [54, 89.5, 5], [36, 87.5, 6.6], [20, 80, 7.6], [17, 66, 8], [27, 56, 8], [43, 58, 7.6],
    [52, 69, 7.2], [61, 64, 6.8], [62, 53, 6.2], [57, 44, 5.8], [55, 36, 5.6], [58, 31, 5.6]];
  // ko: slumped, the neck along the floor and the head lying on it
  var SPINE_DOWN = [[82, 90.5, 1.2], [70, 90.5, 3], [54, 89.5, 5], [36, 88, 6.6], [21, 85, 7.4], [17, 77, 7.8], [24, 71, 7.8], [36, 75, 7.6],
    [43, 83, 7.2], [48, 87, 6.6], [52, 87.5, 6.2], [55, 86.5, 5.8], [57, 85, 5.6], [58, 83, 5.6]];
  var NECK = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.1, 0.3, 0.55, 0.8, 1], CUTS = [5, 9, 14];  // sections tail..P4, P4..P8, P8..neck end
  function catmull(P, i, t) {
    var a = P[Math.max(0, i - 1)], b = P[i], c = P[Math.min(P.length - 1, i + 1)], d = P[Math.min(P.length - 1, i + 2)], t2 = t * t, t3 = t2 * t;
    return [0, 1, 2].map(function (k) { return 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3); });
  }
  function serpent(cv, M, F, q, ev) {
    var k = M.W / 96, kh = M.H / 96, s = Math.min(k, kh), ph = (q.ph || 0) * Math.PI / 2, dn = q.down || 0, glow = q.glow || 0;
    function X(x) { return M.cx + (x - 48) * k; }
    function Y(y) { return M.footY - (93 - y) * kh; }
    cv.def('flame', mix(F.colors.eye, '#ff6a2a', 0.45));
    cv.def('lit', mix(F.colors.accent, '#fff09a', 0.55));
    // breathing: a ripple runs down the coil, the chest swells, the tail tip flicks; the neck bends toward the head offset
    var P = SPINE.map(function (p, i) {
      var D = SPINE_DOWN[i], bx = p[0] + (D[0] - p[0]) * dn, by = p[1] + (D[1] - p[1]) * dn, r = p[2] + (D[2] - p[2]) * dn;
      var rip = i >= 4 && i <= 8 ? Math.sin(ph + i) * 0.8 * (1 - dn) : 0, flick = i === 0 ? Math.sin(ph + Math.PI) * 1.4 * (1 - dn) : 0;
      var sw = i >= 4 && i <= 9 ? 1 + Math.sin(ph) * 0.03 + (q.swell || 0) * 0.05 : 1;
      return [X(bx + rip * 0.6 + (q.hx || 0) * NECK[i]), Y(by + rip * 0.5 + flick + (q.hy || 0) * NECK[i]), r * s * sw];
    });
    cv.groundShadow(M.cx - 4 * k, M.footY + 1.3, 36 * k, 2 * kh, 84);
    // rasterise each section: light level and belly per pixel, commit it as one part, then set the levels
    var W = M.W, H = M.H, arc = 0, last = null, fins = [], sec0 = 0, belly = cv.mi('belly');
    CUTS.forEach(function (end, si) {
      var lvl = new Int8Array(W * H), bel = new Uint8Array(W * H), mk = cv.mask();
      for (var i = sec0; i < end && i < P.length - 1; i++) for (var t = 0; t < 1; t += 0.04) {
        var c = catmull(P, i, t), n = catmull(P, i, t + 0.04), tx = n[0] - c[0], ty = n[1] - c[1], tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        var nx = -ty, ny = tx, r = c[2];  // (nx, ny): the belly side
        if (last) arc += Math.hypot(c[0] - last[0], c[1] - last[1]);
        last = c;
        if (i >= 2 && Math.round(arc) % Math.round(5 * s) === 0 && (!fins.length || arc - fins[fins.length - 1].arc > 3 * s)) fins.push({ x: c[0] - nx * r, y: c[1] - ny * r, nx: -nx, ny: -ny, tx: tx, ty: ty, arc: arc });
        for (var y = Math.floor(c[1] - r - 1); y <= Math.ceil(c[1] + r + 1); y++) for (var x = Math.floor(c[0] - r - 1); x <= Math.ceil(c[0] + r + 1); x++) {
          if (x < 0 || y < 0 || x >= W || y >= H || y > M.footY) continue;
          var dx = x + 0.5 - c[0], dy = y + 0.5 - c[1];
          if (dx * dx + dy * dy > r * r) continue;
          var j = y * W + x, ux = dx / r, uy = dy / r, li = -0.62 * ux - 0.78 * uy, side = ux * nx + uy * ny;
          mk.d[j] = 1;
          lvl[j] = li > 0.5 ? 4 : li > -0.25 ? 3 : li > -0.7 ? 2 : 1;
          bel[j] = side > 0.38 ? 1 + (Math.round(arc / (2.2 * s)) % 2) : 0;
        }
      }
      var pid = cv.commit(mk, 'body', { hi: 'none', sh: 'none' });
      each(cv, pid, function (x, y, j) {
        cv.l[j] = lvl[j] || 3;
        if (bel[j]) { cv.m[j] = belly; cv.l[j] = Math.max(1, Math.min(4, lvl[j] + (bel[j] === 2 ? -1 : 0))); }
      });
      // scales: a sparse staggered grid of dark pixels with a lit one above, on the back side only
      each(cv, pid, function (x, y, j) {
        if (bel[j] || cv.m[j] === belly || y % 3 !== 1 || (x + (Math.floor(y / 3) % 2) * 2) % 4 !== 0 || cv.l[j] < 3) return;
        cv.l[j]--; if (y > 0 && cv.p[j - W] === pid && cv.l[j - W] === 3) cv.l[j - W] = 4;
      });
      if (q.throat && si === 2) each(cv, pid, function (x, y, j) { if (cv.m[j] === belly && y < P[13][1] + 12 * kh && cv.l[j] >= 2) { cv.m[j] = cv.mi('flame'); } });
      sec0 = end - 1;
    });
    // dorsal fins along the back, behind the body (tail end small, neck tall); phase 2 tips them with light
    fins.forEach(function (f, i) {
      if (f.arc < 14 * s) return;
      var hgt = (2 + 3.2 * Math.min(1, f.arc / (110 * s))) * s * (1 - dn * 0.4), w = 1.8 * s;
      var bx = f.x - f.nx * 0.8, by = f.y - f.ny * 0.8;
      var fm = cv.mask().poly([[bx - f.tx * w, by - f.ty * w], [bx + f.tx * w, by + f.ty * w], [bx + f.nx * hgt - f.tx * w * 1.3, by + f.ny * hgt - f.ty * w * 1.3]]);
      ground(fm, M);
      var mp = cv.commit(fm, 'fin', { hi: 'tl', sh: 'br', behind: true });
      if (i % 2) each(cv, mp, function (x, y, j) { if (cv.l[j] === 3) cv.l[j] = 2; });
      if (glow > 0.9) each(cv, mp, function (x, y, j) { if (cv.l[j] >= 3) cv.m[j] = cv.mi('flame'); });
    });
    head(cv, M, F, q, ev, X, Y, s * HS, k, kh, P[13][0], P[13][1], glow);
  }
  var HS = 1.3;  // the head is drawn this much larger than its plan, so it reads at 1x
  // the head at the neck's end (nx, ny in px), facing right: drawn on its own plan with the neck end at 64,22, scaled by HS. A
  // short deep muzzle with an upturned lip curl, a heavy brow over a slit eye, jaws hinged at the back, horns swept back, the
  // makuta crown on top
  function head(cv, M, F, q, ev, X, Y, s, k, kh, nx, ny, glow) {
    k *= HS; kh *= HS;
    function HX(x) { return nx + (x - 64) * k; } function HY(y) { return ny + (y - 22) * kh; }
    function HP(list) { return list.map(function (p) { return [HX(p[0]), HY(p[1])]; }); }
    var ja = (q.jaw || 0) * 0.3, ca = Math.cos(ja), sa = Math.sin(ja);
    function J(list) { return HP(list.map(function (p) { var dx = p[0] - 62, dy = p[1] - 25; return [62 + dx * ca - dy * sa, 25 + dx * sa + dy * ca]; })); }
    var eyes = q.eyes || 'open';
    // two horns swept back behind the head
    [[[59, 15.6], [62.5, 13], [58, 11.6], [53.5, 10.4], [49, 10.6], [46.5, 12], [50.5, 11.8], [55, 13.4]],
      [[61, 13.4], [64.5, 11.2], [61, 8.4], [57, 5.8], [52.5, 4.6], [50, 5.6], [54, 6.6], [58, 10]]].forEach(function (h, i) {
      var hp = cv.commit(cv.mask().poly(HP(h)), 'fang', { hi: 'tl', sh: 'br', behind: true, dl: i ? 0 : -1 });
      each(cv, hp, function (x, y, j) { if (x > HX(57) && cv.l[j] > 1) cv.l[j]--; });  // darker toward the root
    });
    // mouth, lower jaw (turned open about its hinge), then the skull and muzzle over them
    var lowTop = [[61, 25], [70, 25.6], [78, 25.2], [83, 24.8]];
    if (q.jaw) cv.commit(cv.mask().poly(HP([[61, 24], [84, 23.6]]).concat(J(lowTop.slice().reverse()))), 'fin', { lv: 1, cast: false });
    var jaw = cv.mask().poly(J(lowTop.concat([[83.5, 26.6], [77, 28.6], [69, 29.6], [62, 29]])));
    var jp = cv.commit(ground(jaw, M), 'body', { hi: 'none', sh: 'br' });
    each(cv, jp, function (x, y, j) { var b = J([[70, 28.6]])[0]; if (y >= b[1] - 0.5) { cv.m[j] = cv.mi('belly'); cv.l[j] = 2; } });
    var skull = cv.mask().ell(HX(66), HY(19.5), 8 * s, 7.4 * s).ell(HX(72.5), HY(12.8), 4.2 * s, 2.8 * s)
      .poly(HP([[63, 14], [70, 13.4], [76, 14.6], [80.5, 16], [84, 17.8], [85.5, 20.6], [84.4, 23.4], [78, 24.4], [70, 25.4], [60, 25]]));
    var spid = cv.commit(ground(skull, M), 'body', { hi: 'top', sh: 'br', deep: true });
    form(cv, spid, 0.8, 0.92);
    // the upper lip curls up at the tip of the muzzle (ukel), a nostril behind it, ridges on the muzzle
    var curl = cv.mask().path(HP([[82.5, 17.5], [85, 15.6], [86.2, 13.2], [85, 11.8], [83.6, 12.6]]), 1.5 * s);
    cv.commit(curl, 'body', { hi: 'tl', sh: 'br' });
    cv.dot(HX(82.6), HY(18.6), 'body', 1, true); cv.dot(HX(83.4), HY(18.6), 'body', 1, true);
    [[76, 15.4], [79, 16.4]].forEach(function (p) { cv.dot(HX(p[0]), HY(p[1]), 'body', 4, true); });
    // fangs: upper ones hang from the muzzle, lower ones stand on the jaw
    [[83, 24, 2], [78.5, 24.4, 2], [73, 25, 1]].forEach(function (f) { for (var n = 0; n < Math.max(1, Math.round(f[2] * s)); n++) cv.dot(HX(f[0]), HY(f[1]) + n, 'fang', n ? 3 : 4); });
    if (q.jaw) J([[81.5, 24.4], [76, 24.8]]).forEach(function (p) { cv.dot(p[0], p[1], 'fang', 4); if (q.jaw > 0.6) cv.dot(p[0], p[1] - 1, 'fang', 3); });
    // the eye under a heavy brow: a slit pupil, shut (a dark line) or ko (x)
    var ex = HX(70.5), ey = HY(17.2);
    if (eyes === 'open') {
      [[0, 0, 4], [1, 0, 4], [2, 0, 4], [3, 0, 3], [0, 1, 3], [1, 1, 3], [2, 1, 2], [3, 1, 2]].forEach(function (e) { cv.dot(ex + e[0], ey + e[1], 'eye', e[2]); });
      cv.dot(ex + 2, ey, 'body', 1); cv.dot(ex + 2, ey + 1, 'body', 1);
    } else if (eyes === 'shut') { cv.dot(ex, ey + 1, 'body', 1); cv.dot(ex + 1, ey + 1, 'body', 1); cv.dot(ex + 2, ey, 'body', 1); }
    else { cv.dot(ex, ey - 1, 'body', 1); cv.dot(ex + 2, ey - 1, 'body', 1); cv.dot(ex + 1, ey, 'body', 1); cv.dot(ex, ey + 1, 'body', 1); cv.dot(ex + 2, ey + 1, 'body', 1); }
    cv.commit(cv.mask().path(HP([[76.5, 15.6], [73.5, 14.8], [70, 15.2], [67, 16]]), 1.4 * s), 'body', { lv: 1, over: true, cast: false });
    // whisker (barbel) from the lip, curling down and back under the jaw; the ear ornament (sumping), a gold curl
    cv.commit(ground(cv.mask().path(HP([[80, 25], [79.5, 30.5], [76.5, 34.6], [72.5, 37.4]]), Math.max(1, 1.1 * s)), M), 'accent', { hi: 'tl', sh: 'none', lv: 3, cast: false });
    cv.commit(ground(cv.mask().path(HP([[61, 22], [57, 25], [56.5, 29.5], [59, 31.5], [61, 30]]), 1.8 * s), M), 'accent', { hi: 'tl', sh: 'br' });
    // crown (makuta): a peaked tier leaning back, a three-point front plate (jamang), a band over the brow, a gem;
    // alight (glow) it turns pale gold and sparks hang beside it
    var cm = glow > 0.4 ? 'lit' : 'accent', TIER = HP([[55.5, 13.5], [66, 13], [65, 9], [61.5, 6], [58, 4], [56.5, 7], [54.5, 10]]);
    var PLATE = HP([[63, 14.2], [72, 14.2], [72.5, 10.5], [71, 11.6], [70.2, 7.6], [68.6, 11], [67.2, 8.2], [66, 11.4], [64, 10]]);
    var tp = cv.commit(cv.mask().poly(TIER), cm, { hi: 'tl', sh: 'br' });
    each(cv, tp, function (x, y, j) { if (Math.abs(y + 0.5 - HY(9.6)) < 0.55) cv.l[j] = glow > 0.4 ? 2 : 1; });
    var pp = cv.commit(cv.mask().poly(PLATE), cm, { hi: 'tl', sh: 'br' });
    each(cv, pp, function (x, y, j) { if (y >= HY(12.8)) cv.l[j] = glow > 0.4 ? 3 : 2; });
    cv.commit(cv.mask().rect(Math.round(HX(54)), Math.round(HY(13)), Math.round(18 * k), Math.max(1, Math.round(1.2 * kh))), cm, { lv: 4, over: true, cast: false });
    var gx = HX(68), gy = HY(11.4);
    cv.dot(gx, gy, 'gem', 4); cv.dot(gx + 1, gy, 'gem', glow > 0.4 ? 4 : 2); cv.dot(gx, gy + 1, 'gem', glow > 0.4 ? 3 : 2); cv.dot(gx + 1, gy + 1, 'gem', glow > 0.4 ? 2 : 1);
    if (glow > 0.4) {
      // a ring of fire-light hugging the crown, and sparks beside it
      var cr = cv.mask().poly(TIER).poly(PLATE);
      for (var yy = 1; yy < cv.h - 1; yy++) for (var xx = 1; xx < cv.w - 1; xx++) {
        var jj = yy * cv.w + xx;
        if (cv.m[jj] >= 0 || !(cr.has(xx + 1, yy) || cr.has(xx - 1, yy) || cr.has(xx, yy + 1) || cr.has(xx, yy - 1))) continue;
        if (yy < HY(13)) cv.dot(xx, yy, 'flame', glow > 0.9 ? 4 : 3);
      }
      var sp = [[52, 5], [75, 6.5], [50.5, 9], [76.5, 10.5]], on = ((q.ph || 0) + (q.hx || 0) + 4) % 2;
      sp.forEach(function (p, i) { if (glow > 0.9 || i < 2) cv.dot(HX(p[0]), HY(p[1]), 'lit', (i + on) % 2 ? 4 : 3); });
      if (eyes === 'open') { cv.dot(ex - 1, ey, 'flame', 4); cv.dot(ex + 3, ey, 'flame', 3); }
    }
    // breath: a tongue of fire from the open mouth
    if (q.flame) {
      var fl = q.flame, fx = HX(84), fy = HY(25.4);
      var fm = cv.mask().poly([[fx - 1, fy - 1.5], [fx + 4 * fl, fy - 4 * fl], [fx + 8 * fl, fy - 2.5 * fl], [fx + 11 * fl, fy - 0.5], [fx + 8.5 * fl, fy + 3 * fl], [fx + 4 * fl, fy + 4 * fl], [fx - 1, fy + 2]]);
      var fp = cv.commit(fm, 'flame', { hi: 'none', sh: 'none', cast: false, lv: 2 });
      each(cv, fp, function (x, y, j) { var d = Math.abs(y + 0.5 - fy); cv.l[j] = d < 1.2 && x < fx + 6 * fl ? 4 : d < 2.4 ? 3 : 2; });
    }
    ev.hit = { x: Math.round(HX(86)), y: Math.round(HY(23)), box: [HX(70), HY(14), HX(88), HY(31)] };
    ev.release = { x: Math.round(HX(86)), y: Math.round(HY(24.5)) };
  }

  /* ---------- registry ---------- */
  var FAMILIES = {
    blob: {
      name: 'Blob', colors: ['body', 'belly', 'accent', 'eye'], parts: { cap: ['none', 'dome'], tuft: ['none', 'moss'], spots: [0, 1, 2, 3, 4, 5, 6] },
      min: [24, 20], poses: BLOB, air: { attack: [1] },
      draw: function (cv, M, F, q, ev) { ((F.parts || {}).cap === 'dome' ? mushroom : slime)(cv, M, F, q, ev); }
    },
    quadruped: {
      name: 'Quadruped', colors: ['body', 'snout', 'mane', 'tusk', 'hoof', 'eye'], parts: { tusks: ['short', 'long', 'great'], mane: ['ridge', 'crest'], crown: ['none', 'gold'], scar: ['none', 'eye'], moss: ['none', 'glow'] },
      min: [40, 28], poses: QUAD, air: {}, draw: quadruped
    },
    flyer: {
      name: 'Flyer', colors: ['body', 'wing', 'belly', 'fang', 'eye'], parts: {},
      min: [28, 28], poses: FLY, air: { idle: [0, 1, 2, 3], attack: [0, 1, 2, 3], hurt: [0, 1, 2], ko: [0, 1] }, draw: flyer
    },
    golem: {
      name: 'Golem', colors: ['body', 'moss', 'glow'], parts: { relief: ['kawung', 'plain'], moss: ['none', 'patch'], crown: ['none', 'gold'] },
      min: [40, 40], poses: GOLEM, air: {}, draw: golem
    },
    serpent: {
      name: 'Serpent', colors: ['body', 'belly', 'accent', 'fin', 'fang', 'gem', 'eye'], parts: {},
      min: [64, 56], poses: SERP, air: {}, draw: serpent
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

  /* ---------- battle frames (opt-in: render's battle, BATTLE[foe id][pose]): the chapter 1 foes with more frames ----------
     attack and cast keep the characters' battle frame count and times (Poses.BATTLE): the hit at 200 ms, the release at 320 ms, so one
     preset's phases fit both. Their first three frames are the wind-up: down and back, held longest, then the leap. Idle starts
     on the old first frame (marks and the game's head crops read it). Every other pose and foe keeps POSES */
  var SWING = [50, 100, 50, 90, 180, 110, 110], SPELL = [90, 130, 100, 100, 120, 130, 130];
  function strike(rigs) { return { frames: SWING, loop: false, hit: 3, rigs: rigs }; }
  function spell(rigs) { return { frames: SPELL, loop: false, release: 3, rigs: rigs }; }
  var BOAR = {
    idle: [{}, { by: 0.6, hy: 0.4 }, { by: 1, hy: 1 }, { by: 1, hy: 1.6, tail: 1 }, { by: 0.6, hy: 0, tail: 1 }, { hy: -1, eye: 'shut' }],
    attack: strike([{ bx: -1, by: 1, hy: 1, fl: 1 }, { bx: -2, by: 1, fy: 2, hy: 1, fl: 3, bl: 1, tail: 1 }, { bx: 1, by: -1, fy: 1, hy: 2, fl: 4, bl: -4, up: 3, tail: 1 },
      { bx: 2, hy: 3, hx: 1, fl: 1, bl: -2, tail: 1 }, { bx: 2, by: 2, hy: -2, hx: 1, fl: 1, bl: -2, tail: 1 }, { bx: 1, by: 1, hy: 0, fl: 1, bl: -1 }, { by: 1, hy: 1 }]),
    cast: spell([{ bx: -1, by: 1, hy: 1 }, { bx: -2, by: 1, fy: 2, hy: 1, fl: 1, eye: 'shut' }, { bx: -2, by: 2, fy: -2, hy: 1, up: 2, fl: 1 },
      { bx: -2, by: 2, fy: -4, hy: -1, up: 5, fl: 2, mouth: 1, tail: 1 }, { bx: -2, by: 2, fy: -4, hy: 0, up: 4, fl: 3, mouth: 1, tail: 1 }, { bx: 0, by: 1, fy: 1, hy: 1, fl: 1 }, { by: 1, hy: 1 }])
  };
  function boar(ms) { return { idle: { frames: ms, loop: true, rigs: BOAR.idle }, attack: BOAR.attack, cast: BOAR.cast }; }
  var BATTLE = {
    'lendir-lumut': {
      idle: { frames: [220, 160, 240, 140, 200, 160], loop: true, rigs: [{}, { sx: 1.03, sy: 0.95, sway: -1 }, { sx: 1.07, sy: 0.88, sway: -1 }, { sx: 1.02, sy: 0.96 }, { sx: 0.96, sy: 1.07, sway: 1, eyes: 'blink' }, { sx: 0.98, sy: 1.03, sway: 1 }] },
      attack: strike([{ sx: 1.1, sy: 0.84, dx: -1 }, { sx: 1.2, sy: 0.64, dx: -2 }, { sx: 0.84, sy: 1.16, dx: 0, dy: -4, sway: -2 },
        { sx: 1.12, sy: 0.88, dx: 2, dy: -1, sway: 1 }, { sx: 1.18, sy: 0.72, dx: 1, sway: 2 }, { sx: 0.94, sy: 1.1, dx: 1, sway: -1 }, { sx: 1.04, sy: 0.95 }])
    },
    'jamur-racun': {
      idle: { frames: [260, 200, 260, 160, 220, 200], loop: true, rigs: [{}, { sx: 1.03, sy: 0.94, tip: -1 }, { sx: 1.06, sy: 0.86, tip: -1 }, { sx: 1.03, sy: 0.92 }, { sx: 0.96, sy: 1.08, tip: 1, eyes: 'blink' }, { sx: 0.98, sy: 1.02, tip: 1 }] },
      attack: strike([{ sx: 1.06, sy: 0.84, tip: -2 }, { sx: 1.1, sy: 0.6, cap: 0.92, tip: -4 }, { sx: 0.9, sy: 1.12, dy: -6, tip: 1 },
        { sx: 1.1, sy: 0.82, tip: 4, dx: 1 }, { sx: 1.12, sy: 0.62, tip: 4, dx: 1 }, { sx: 0.96, sy: 1.08, tip: 1 }, { sx: 1.02, sy: 0.94 }]),
      cast: spell([{ sx: 1.04, sy: 0.9, cap: 0.94 }, { sx: 1.1, sy: 0.66, cap: 0.84, eyes: 'blink' }, { sx: 1.06, sy: 0.78, cap: 1, eyes: 'blink' },
        { sx: 0.94, sy: 1.1, cap: 1.16, eyes: 'happy', spores: 1 }, { sx: 0.97, sy: 1.04, cap: 1.1, eyes: 'happy', spores: 2 }, { sx: 1.05, sy: 0.92, cap: 0.98 }, { sx: 1, sy: 0.96 }])
    },
    'babi-hutan': boar([340, 260, 340, 200, 160, 300]),
    'babi-hutan-raja': boar([420, 320, 420, 240, 180, 380])
  };

  function render(F, o) {
    o = o || {};
    var fam = FAMILIES[F.family];
    if (!fam) throw new Error('unknown family: ' + F.family);
    var d = dims(F.size), pose = o.pose || 'idle', B = o.battle && Object.prototype.hasOwnProperty.call(BATTLE, F.id) && BATTLE[F.id][pose], PD = B || POSES[pose];
    if (o.battle && !B) throw new Error('no battle frames: ' + F.id + ' ' + pose);
    if (!PD) throw new Error('unknown foe pose: ' + pose);
    if (o.phase !== undefined && o.phase !== 1 && o.phase !== 2) throw new Error('foe phase must be 1 or 2, not ' + JSON.stringify(o.phase));
    if (o.phase === 2 && F.poses.indexOf('phase2') < 0) throw new Error(F.id + ' has no phase 2');
    var frame = (o.frame || 0) % PD.frames.length;
    var M = { W: d.w, H: d.h, cx: d.w >> 1, footY: d.h - 3 };
    var cv = new SE.Canvas(d.w, d.h), ev = {}, q = (B ? B.rigs : fam.poses[pose])[frame];
    defMats(cv, F);
    fam.draw(cv, M, F, o.phase === 2 ? Object.assign({}, q, { glow: 1 }) : q, ev);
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
     and, with opt.hitbox, the opaque box and the event's damage area, the same way as character sheets. A boss (poses list
     "phase2") then has a row per pose in phase 2 ("<pose>_p2_right", phase: 2) and last the transition "phase2_right". */
  function rows(F) {
    var poses = ORDER.filter(function (p) { return p !== 'phase2' && F.poses.indexOf(p) >= 0; }), out = poses.map(function (p) { return [p, 1]; });
    if (F.poses.indexOf('phase2') >= 0) out = out.concat(poses.map(function (p) { return [p, 2]; }), [['phase2', 1]]);
    return out;
  }
  function buildSheet(F, opt) {
    var d = dims(F.size), poses = rows(F);
    var maxF = 0; poses.forEach(function (p) { maxF = Math.max(maxF, POSES[p[0]].frames.length); });
    var img = new SE.Atlas.Image(maxF * d.w, poses.length * d.h), anims = {};
    img.palette = [];
    poses.forEach(function (pp, row) {
      var p = pp[0], ph = pp[1], PD = POSES[p];
      var frames = PD.frames.map(function (dur, f) {
        var r = render(F, ph === 2 ? { pose: p, frame: f, phase: 2 } : { pose: p, frame: f });
        img.blit(r.data, r.w, r.h, f * d.w, row * d.h, 1);
        img.palette = SE.Atlas.mergePalette(img.palette, r.palette);
        var fr = { x: f * d.w, y: row * d.h, w: d.w, h: d.h, duration: dur };
        if (opt && opt.hitbox) fr.hitbox = SE.Atlas.opaqueBox(r.data, r.w, r.h);
        if (r.events.length) fr.events = r.events.map(function (e) { var c = { type: e.type, x: e.x, y: e.y }; if (opt && opt.hitbox && e.hitbox) c.hitbox = e.hitbox; return c; });
        return fr;
      });
      var a = ph === 2 ? { pose: p, phase: 2, dir: 'right', loop: PD.loop, frames: frames } : { pose: p, dir: 'right', loop: PD.loop, frames: frames };
      if (PD.hold) a.hold = true;
      anims[p + (ph === 2 ? '_p2' : '') + '_right'] = a;
    });
    var mk = marks(F);
    return { image: img, frameW: d.w, frameH: d.h, anchor: mk.anchor, center: mk.center, top: mk.top, animations: anims };
  }
  // anchor, center (where effects hit) and top (damage numbers, status icons) of a foe, from its first idle frame; box = its
  // opaque box there
  function marks(F) {
    var r0 = render(F, { pose: 'idle', frame: 0 }), bb = SE.Atlas.opaqueBox(r0.data, r0.w, r0.h);
    var center = { x: bb.x + (bb.w >> 1), y: bb.y + (bb.h >> 1) };
    return { w: r0.w, h: r0.h, anchor: r0.anchor, center: center, top: { x: center.x, y: bb.y }, box: bb };
  }

  /* ---------- Battle placement (round A2): the RPG Kit's side view puts enemies on the left, facing right ----------
     SPOTS = the three enemy feet of rpg-skills.js. One foe takes the middle slot, two the outer ones, three all of them with the
     widest in the middle; a foe whose frame would cross the stage's left edge moves right until it clears it by 2 px.
     A boss (round A3: wider than 64, two slots) always takes the middle slot, and the foes with it (its phase-2 summons) stand
     on the back and front rows in the gap in front of it, BOSS_GAP px clear of its frame: room for a character striking the
     boss in melee (its feet 8 + 6 px from the boss's frame, rpg-skills.js; its body 9 px either side) plus 2 px, so the boss
     hides none of them and a hero hitting it stands on none of them. */
  var SPOTS = [[74, 80], [52, 102], [30, 124]], BOSS_W = 64, BOSS_GAP = 8 + 6 + 9 + 2;
  function place(list) {
    var n = list.length;
    if (n < 1 || n > 3) throw new Error('place: 1 to 3 foes');
    var wi = 0; list.forEach(function (F, i) { if (dims(F.size).w > dims(list[wi].size).w) wi = i; });
    var boss = dims(list[wi].size).w > BOSS_W, slots = n === 1 ? [1] : n === 2 && !boss ? [0, 2] : null;
    if (!slots) { var rest = [0, 2]; slots = list.map(function (F, i) { return i === wi ? 1 : rest.shift(); }); }
    // a middle foe wider than a character (32) pushes the back foe right by the excess half, off its head
    var mid = slots.indexOf(1), push = n === 3 ? Math.max(0, (dims(list[mid].size).w >> 1) - 16) : 0;
    var out = list.map(function (F, i) { var s = SPOTS[slots[i]], d = dims(F.size); return [Math.max(s[0] + (slots[i] === 0 ? push : 0), (d.w >> 1) + 2), s[1]]; });
    if (boss) { var bw = dims(list[wi].size).w; out.forEach(function (p, i) { if (i !== wi) p[0] = out[wi][0] + (bw >> 1) + BOSS_GAP + (dims(list[i].size).w >> 1); }); }
    return out;
  }
  /* Where a charging foe strikes from (its skill blinks it to the target): the skill's own distance dx, or more so its body
     on the hit frame stops 2 px short of the target's, then further back along its facing until its body (the opaque box of
     every frame of the pose) shares no column with any other unit's body it shares 8+ rows with, so a big
     foe never stands on a unit it is not hitting. Boxes: { x0, x1, y0, y1 } in stage px; sign +1 = facing right. */
  function heroBody(x, y) { return { x0: x - 9, x1: x + 9, y0: y - 40, y1: y }; }  // a character's body around its feet
  var boxMemo = typeof WeakMap === 'function' ? new WeakMap() : null;  // a preset's boxes, drawn once (every charge asks)
  function poseBox(F, pose, only) {
    var memo = boxMemo && (boxMemo.get(F) || (boxMemo.set(F, {}), boxMemo.get(F))), key = pose + '|' + only;
    if (memo && memo[key]) return Object.assign({}, memo[key]);
    var b = null, phases = pose !== 'phase2' && F.poses.indexOf('phase2') >= 0 ? [1, 2] : [1];  // a boss: both phases (its lit crown is taller)
    POSES[pose].frames.forEach(function (_, f) {
      if (only != null && f !== only) return;
      phases.forEach(function (ph) {
        var r = render(F, ph === 2 ? { pose: pose, frame: f, phase: 2 } : { pose: pose, frame: f }), o = SE.Atlas.opaqueBox(r.data, r.w, r.h);
        b = b ? { x0: Math.min(b.x0, o.x), x1: Math.max(b.x1, o.x + o.w - 1), y0: Math.min(b.y0, o.y), y1: Math.max(b.y1, o.y + o.h - 1) } : { x0: o.x, x1: o.x + o.w - 1, y0: o.y, y1: o.y + o.h - 1 };
      });
    });
    var a = marks(F).anchor, out = { x0: b.x0 - a.x, x1: b.x1 - a.x, y0: b.y0 - a.y, y1: b.y1 - a.y };  // relative to the feet
    if (memo) memo[key] = out;
    return Object.assign({}, out);
  }
  function strikeX(F, pose, target, others, sign, dx) {
    var pb = poseBox(F, pose), hb = poseBox(F, pose, POSES[pose].hit != null ? POSES[pose].hit : POSES[pose].release), front = sign > 0 ? hb.x1 : -hb.x0;
    var x = target.x - sign * Math.max(Math.abs(dx), front + target.half + 2);
    for (var n = 0, moved = true; moved && n < 8; n++) {
      moved = false;
      others.forEach(function (o) {
        var b = { x0: x + pb.x0, x1: x + pb.x1, y0: target.y + pb.y0, y1: target.y + pb.y1 };
        var rows = Math.min(b.y1, o.y1) - Math.max(b.y0, o.y0) + 1, cols = Math.min(b.x1, o.x1) - Math.max(b.x0, o.x0) + 1;
        if (rows >= 8 && cols > 0) { x -= sign * cols; moved = true; }
      });
    }
    return x;
  }
  // the afterimage a blink leaves (rpg-skills.js drawGhosts): a foe wider than a character leaves one faint copy and its smear
  // lines around its middle, not three copies of its whole body; null = the character trail, as it always was
  function trail(F) {
    if (dims(F.size).w <= 32) return null;
    var mk = marks(F), c = mk.anchor.y - mk.center.y;
    return { smear: [[c + 6, 5, 0.6], [c, 4, 0.5], [c - 6, 3, 0.35]], copies: [[0.65, 4, 0.25]] };
  }

  // battle line-ups from the GDD (section 5), for the Battle's "Enemies" choice and the bestiary previews
  var ROSTERS = [
    { id: 'lendir', name: '3 Lendir Lumut', foes: ['lendir-lumut', 'lendir-lumut', 'lendir-lumut'] },
    { id: 'kelelawar', name: '2 Kelelawar Gua + Jamur Racun', foes: ['kelelawar-gua', 'jamur-racun', 'kelelawar-gua'] },
    { id: 'babi', name: 'Babi Hutan + 2 Lendir', foes: ['lendir-lumut', 'babi-hutan', 'lendir-lumut'] },
    { id: 'golem', name: 'Golem Batu Candi', foes: ['golem-batu-candi'] },
    { id: 'golem-jamur', name: 'Golem + Jamur Racun', foes: ['golem-batu-candi', 'jamur-racun'] },
    { id: 'elite', name: 'Babi Hutan Raja + 2 Kelelawar (elite)', foes: ['kelelawar-gua', 'babi-hutan-raja', 'kelelawar-gua'] },
    // round A3: the boss alone (phase 2 at half HP), and as phase 2 leaves it: half HP, lit, with the 2 Lendir it summoned
    { id: 'naga', name: 'Naga Gua (boss)', foes: ['naga-gua'] },
    { id: 'naga-p2', name: 'Naga Gua phase 2 + 2 Lendir (boss)', foes: ['lendir-lumut', 'naga-gua', 'lendir-lumut'], phase: 2 }
  ];
  /* phase 2 in a battle (the RPG Kit plays it; the game has its own logic): due when a boss with a PHASE2 entry, alive and not
     yet in phase 2, is at or below its share of max HP (battle unit: { foe, hp, maxHp, spd }); entering it sets phase 2 and
     the phase-2 speed, which the battle uses from the next round's order on */
  function phase2Due(u) { var P = u.foe && Object.prototype.hasOwnProperty.call(PHASE2, u.foe.id) && PHASE2[u.foe.id]; return !!P && u.phase !== 2 && u.hp > 0 && u.hp <= u.maxHp * P.at; }
  function enterPhase2(u) { u.phase = 2; u.spd = PHASE2[u.foe.id].spd; return u; }
  // a battle unit for SE.Battle: the first skill is its attack, the rest its skills; same foe twice gets A, B, C
  function units(ids) {
    var seen = {};
    ids.forEach(function (id) { seen[id] = (seen[id] || 0) + 1; });
    var count = {};
    return ids.map(function (id) {
      var F = byId(id); if (!F) throw new Error('unknown foe: ' + id);
      count[id] = (count[id] || 0) + 1;
      return { name: F.name + (seen[id] > 1 ? ' ' + 'ABC'[count[id] - 1] : ''), foe: F, hp: F.stats.hp, spd: F.stats.spd, attack: F.skills[0], skills: F.skills.slice(1) };
    });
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
      hitStop: 0, shake: { amp: 0, ms: 0 }, damage: { kind: 'damage', power: 4, crit: 0 }, status: { id: 'poison', chance: 1, turns: 3 }, react: 'poison' }, CAST),
    // round A2: the bat's bite (the GDD's 50% lifesteal lives in the game's logic, not here), the golem's slam and stone skin
    // (target self, the engine's "buff" status; a heal of power 0, which the battle rounds up to 1 HP)
    Object.assign(charge('gigitan', 'Gigitan', '#8a3a5a', -12, 7, 50, 1), { react: 'hit' }),
    Object.assign(charge('hantam', 'Hantam', '#8a8478', -26, 12, 120, 3), { react: 'hit' }),
    S({ id: 'kulit-batu', name: 'Kulit Batu', element: '#a89a7a', target: 'self', pose: 'cast', trigger: 'release', effect: { id: 'heal', at: 'self', delay: 0, frames: [80, 80, 90, 100, 110, 130] },
      hitStop: 0, shake: { amp: 0, ms: 0 }, damage: { kind: 'heal', power: 0, crit: 0 }, status: { id: 'buff', chance: 1, turns: 3 }, react: 'heal' }, CAST),
    // the elite's roar: "buff" on itself and every ally (target ally + area), in its attack pose since a quadruped has no cast;
    // its one "home" move keeps the battle from dashing it to the first ally as a melee hit
    S({ id: 'raungan', name: 'Raungan', element: '#e8b04a', target: 'ally', area: { stagger: 120 }, pose: 'attack', trigger: 'hit', effect: { id: 'heal', at: 'target', delay: 0, frames: [80, 80, 90, 100, 110, 130] }, moves: [{ at: 0, who: 'caster', do: 'home' }],
      hitStop: 0, shake: { amp: 2, ms: 260 }, damage: { kind: 'heal', power: 0, crit: 0 }, status: { id: 'buff', chance: 1, turns: 2 }, react: 'heal' }, ATTACK),
    // round A3, the boss: a lunging bite (power 20) and a fire breath over the whole party (area, power 12, the explosion
    // tinted, Burn as Fireball has it); its phase 2 summons and speed are the game's logic (Foes.PHASE2), not preset fields
    Object.assign(charge('gigitan-naga', 'Gigitan Naga', '#c64a2a', -30, 20, 120, 3), { react: 'hit' }),
    S({ id: 'napas-api', name: 'Napas Api', element: '#e8662a', target: 'enemy', area: { stagger: 120 }, pose: 'cast', trigger: 'release', effect: { id: 'explosion', at: 'target', delay: 120, frames: [60, 80, 90, 110, 130, 150] },
      hitStop: 60, shake: { amp: 2, ms: 260 }, damage: { kind: 'damage', power: 12, crit: 0.05 }, status: { id: 'burn', chance: 0.5, turns: 3 }, react: 'hit' }, CAST)
  ];
  function byId(id) { return BUILTIN.concat(BOSSES).filter(function (f) { return f.id === id; })[0] || null; }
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
      parts: { tusks: 'great', mane: 'crest', crown: 'gold' }, stats: { hp: 160, spd: 11 }, poses: ['idle', 'attack', 'hurt', 'ko'], skills: ['seruduk-raja', 'raungan'] }),
    // round A2
    F({ id: 'kelelawar-gua', name: 'Kelelawar Gua', family: 'flyer', size: '32x32', element: '#8a3a5a', colors: { body: '#56465f', wing: '#94506a', belly: '#7a6a78', fang: '#f2ead8', eye: '#ff7a2a' },
      stats: { hp: 28, spd: 15 }, poses: ['idle', 'attack', 'hurt', 'ko'], skills: ['gigitan'] }),
    F({ id: 'golem-batu-candi', name: 'Golem Batu Candi', family: 'golem', size: '48x48', element: '#8a8478', colors: { body: '#86817a', moss: '#6f8a3a', glow: '#7fe6d4' },
      parts: { relief: 'kawung', moss: 'patch' }, stats: { hp: 90, spd: 5 }, poses: ['idle', 'attack', 'cast', 'hurt', 'ko'], skills: ['hantam', 'kulit-batu'] }),
    // round A3: the boss, 96x80 (measured against the battle stage in the spike), blue so it stands apart from the Lendir
    F({ id: 'naga-gua', name: 'Naga Gua', family: 'serpent', size: '96x80', element: '#c64a2a', colors: { body: '#34508a', belly: '#e2cf8e', accent: '#e0b448', fin: '#b8402e', fang: '#f4ecd6', gem: '#d83a3a', eye: '#ffd25a' },
      stats: { hp: 400, spd: 10 }, poses: ['idle', 'attack', 'cast', 'hurt', 'ko', 'phase2'], skills: ['gigitan-naga', 'napas-api'] })
  ];
  /* floor bosses (GDD v0.5 bagian 3), opt-in by id (--foes builtin,golem-penjaga): kept out of BUILTIN so --foes builtin, the
     battle and the bestiary stay as they were. Floor 1 Golem Penjaga = the temple golem drawn larger (64x64, the family scales
     from its 48x48 plan), darker stone, gold eyes (its carvings light up gold when it casts), a gilded roof; floor 2 Babi Hutan Raja is the built-in
     babi-hutan-raja as it is (64x40, gold crown), floor 3 the Naga Gua. */
  var BOSSES = [
    F({ id: 'golem-penjaga', name: 'Golem Penjaga', family: 'golem', size: '64x64', element: '#8a8478', colors: { body: '#77737f', moss: '#5f8f3a', glow: '#ffc84a' },
      parts: { relief: 'kawung', moss: 'patch', crown: 'gold' }, stats: { hp: 200, spd: 6 }, poses: ['idle', 'attack', 'cast', 'hurt', 'ko'], skills: ['hantam', 'kulit-batu'] })
  ];
  var FLOOR_BOSSES = ['golem-penjaga', 'babi-hutan-raja', 'naga-gua'];
  // phase 2 of a boss (GDD v0.2): at half its HP or less it plays "phase2", then its "_p2" poses, at this speed; the two
  // Lendir it summons are the game's to add (the RPG Kit shows them as their own line-up). Not a preset field.
  var PHASE2 = { 'naga-gua': { at: 0.5, spd: 13, summon: ['lendir-lumut', 'lendir-lumut'] } };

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
    // own keys only: "constructor" or "__proto__" must be refused, not read off the prototype
    var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); }, fam = own(FAMILIES, P.family) ? FAMILIES[P.family] : null;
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
      var allowed = own(fam.parts, k) ? fam.parts[k] : null;
      if (!allowed) err('parts.' + k, 'unknown field (a ' + P.family + (Object.keys(fam.parts).length ? ' has: ' + Object.keys(fam.parts).join(', ') : ' has no parts') + ')');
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
        else if (fam && !fam.poses[p]) err('poses[' + i + ']', 'a ' + P.family + ' has no ' + p + ' pose (it has: ' + ORDER.filter(function (q) { return fam.poses[q]; }).join(', ') + ')');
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
    // more height than the family minimum, a narrow slime's squash more width), so draw them once and look; a boss's
    // phase-2 rows too (its lit crown's flame ring reaches higher than phase 1)
    if (!E.length) rows(P).some(function (row) {
      var pose = row[0], ph = row[1];
      return POSES[pose].frames.some(function (_, f) {
        var r = render(P, ph === 2 ? { pose: pose, frame: f, phase: 2 } : { pose: pose, frame: f }), w = r.w, h = r.h, edge = r.oob > 0;
        for (var x = 0; x < w && !edge; x++) edge = r.data[x * 4 + 3] === 255 || r.data[((h - 1) * w + x) * 4 + 3] === 255;
        for (var y = 0; y < h && !edge; y++) edge = r.data[y * w * 4 + 3] === 255 || r.data[(y * w + w - 1) * 4 + 3] === 255;
        if (edge) err('size', P.size + ': the ' + pose + ' pose' + (ph === 2 ? ' in phase 2' : '') + ' (frame ' + f + ') draws pixels on or past the frame edge at this size; fit depends on width and height together, try another size');
        return edge;
      });
    });
    return E;
  }

  SE.Foes = { BATTLE: BATTLE,
    FORMAT: FORMAT, VERSION: VERSION, ORDER: ORDER, NEED: NEED, POSES: POSES, FAMILIES: FAMILIES, BUILTIN: BUILTIN, BOSSES: BOSSES, FLOOR_BOSSES: FLOOR_BOSSES, SKILLS: SKILLS,
    list: BUILTIN.map(function (f) { return f.id; }),
    byId: byId, marks: marks, rows: rows, PHASE2: PHASE2, phase2Due: phase2Due, enterPhase2: enterPhase2, place: place, BOSS_GAP: BOSS_GAP, strikeX: strikeX, poseBox: poseBox, heroBody: heroBody, trail: trail, SPOTS: SPOTS, ROSTERS: ROSTERS, units: units,
    skillById: skillById, validate: validate, render: render, buildSheet: buildSheet, dims: dims
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
