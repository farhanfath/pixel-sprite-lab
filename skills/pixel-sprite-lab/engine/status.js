/* Sprite Lab — status.js
 * Status effects drawn on a character's body (stage 4): burn, freeze, poison, stun and buff. Each is a looping overlay the
 * size of a character frame (32x48 or 24x32), with the same anchor (feet), so it goes on top of any character, the mascot
 * included, and follows the body from the size's metrics (head, torso, legs) in each of the four directions.
 * Colours come from an element ramp (SE.Vfx.element), so the overlay uses the same palette rules as everything else.
 * A new status is one entry in STATUS (frames in ms, element, draw, and what it does in a turn-based fight):
 *   tick: share of max HP lost at the start of each turn (burn, poison); skip: the turn is lost (freeze, stun);
 *   atk: damage multiplier while it lasts (buff); sfx: its procedural sound (burn hiss, freeze clink, poison bubble,
 *   stun buzz, buff chime). Sheets, manifest, RPG Kit gallery and battle arena follow the registry.
 * Status.render(id, {size, dir, frame}) -> {w,h,data,anchor,events,palette,oob,edge}; a foe (round A3): Status.render(id,
 *   {marks: SE.Foes.marks(foe), frame}) draws the same overlay on the foe's frame, fitted to its opaque box (body = the box,
 *   head = around its top mark), facing front.
 * Status.buildSheet(size, {}) -> {image, animations}: one row per status x direction, frames in columns.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  function rnd(f, i) { var x = Math.sin(f * 91.7 + i * 47.3) * 43758.5453; return x - Math.floor(x); }
  // body landmarks for a direction: left/right edge of the torso, and how wide the legs stand
  function body(M, V) {
    var t = M.torso, s = M.torsoSide;
    return V.side ? { l: s.x - 1, r: s.x + s.w, legs: 5 } : { l: t.x - 1, r: t.x + t.w, legs: M.legs || (M.big ? 8 : 6) };
  }
  // a foe's stand-in for the character metrics, from its marks (frame size, anchor, top, opaque box): the torso spans the box,
  // the legs its width, the head sits on the top mark; k (detail scale) from the box height, 1 to 2
  function foeMetrics(mk) {
    var b = mk.box, k = Math.max(1, Math.min(2, b.h / 40)), hw = Math.round(6 * k);
    return { W: mk.w, H: mk.h, cx: b.x + (b.w >> 1), footY: mk.anchor.y - 1, big: true, k: k, legs: Math.max(6, (b.w >> 1) - 4), ring: Math.max(10, Math.round(b.w * 0.45)),
      torso: { x: b.x + 2, y: b.y + Math.round(b.h * 0.35), w: b.w - 4, h: Math.round(b.h * 0.35) }, torsoSide: { x: b.x + 2, w: b.w - 4 },
      shoulderY: b.y + Math.round(b.h * 0.35), hipY: b.y + Math.round(b.h * 0.75), head: { x: mk.top.x - hw, y: mk.top.y, w: 2 * hw, h: Math.round(8 * k) } };
  }

  // tongue of fire standing on (x, by), h tall, swaying sideways at the tip
  function flame(cv, x, by, h, w, sway) {
    cv.commit(cv.mask().poly([[x - w / 2, by], [x - w * 0.3 + sway * 0.4, by - h * 0.55], [x + sway, by - h], [x + w * 0.3 + sway * 0.4, by - h * 0.55], [x + w / 2, by]]), 'fx', { hi: 'tl', sh: 'br' });
    if (h > 3) cv.commit(cv.mask().poly([[x - w * 0.22, by], [x + sway * 0.5, by - h * 0.55], [x + w * 0.22, by]]), 'core', { lv: 4 });
  }
  function burn(cv, M, V, f, k) {
    var B = body(M, V), t = M.torso;
    [[B.l, M.hipY + 3, 9], [B.r, M.hipY + 1, 10], [B.l - 0.5, t.y + 6, 7], [B.r + 0.5, t.y + 8, 7], [M.cx - B.legs * 0.6, M.footY + 0.5, 7], [M.cx + B.legs * 0.6, M.footY + 0.5, 8]].forEach(function (p, i) {
      var q = (f + i) % 4;
      flame(cv, p[0], p[1], p[2] * k * [1, 0.75, 1.15, 0.9][q], 4.2 * k, [0, 1, 0, -1][q] * k);
    });
    for (var i = 0; i < 4; i++) {  // embers drifting up beside the body, never across the face
      var y = M.hipY - ((f * 3 + i * 5) % 14) * k, x = M.cx + (i % 2 ? 1 : -1) * (B.r - M.cx + 2 + (i >> 1) * 2 * k) + (rnd(f, i) - 0.5) * k;
      cv.dot(x, y, i % 2 ? 'core' : 'fx', i % 2 ? 4 : 3);
    }
    return {};
  }

  function sparkle(cv, x, y, big) { cv.commit(cv.mask().rect(x - big, y, 2 * big + 1, 1).rect(x, y - big, 1, 2 * big + 1), 'core', { lv: 4 }); }
  function freeze(cv, M, V, f, k) {
    var B = body(M, V), by = M.footY + 0.6, top = M.footY - 7 * k, x0 = M.cx - B.legs - 1, x1 = M.cx + B.legs + 1, pts = [[x0, by]], n = 6;
    for (var i = 0; i <= n; i++) pts.push([x0 + (x1 - x0) * i / n, top + [2, -1, 1, -2, 0, -1, 2][i] * k]);
    pts.push([x1, by]);
    var shell = cv.mask().poly(pts);
    cv.commit(shell, 'fx', { hi: 'tl', sh: 'br' });
    var sx = x0 + 1 + ((f * 3) % (x1 - x0 - 2));  // a glint slides across the ice
    cv.commit(cv.mask().seg(sx, by - 1, sx + 3 * k, top + 1, 1).and(shell), 'core', { lv: 4 });
    // frost on the shoulders and the crown of the head
    [[B.l, M.shoulderY - 0.5], [B.r, M.shoulderY + 0.5]].forEach(function (p) {
      cv.commit(cv.mask().poly([[p[0], p[1] - 2 * k], [p[0] + 1.2 * k, p[1]], [p[0], p[1] + 2 * k], [p[0] - 1.2 * k, p[1]]]), 'fx', { lv: 3 });
    });
    var S = [[B.l - 1, M.torso.y + 3], [B.r + 1, M.hipY - 1], [M.cx + 4 * k, M.head.y + 1], [M.cx - 3 * k, M.footY - 3 * k]][f];
    sparkle(cv, Math.round(S[0]), Math.round(S[1]), M.big ? 1 : 0);
    return {};
  }

  function poison(cv, M, V, f, k) {
    var B = body(M, V), hx = V.side ? M.head.x + M.head.w - 1 : M.head.x + M.head.w;
    for (var i = 0; i < 3; i++) {  // bubbles rising beside the head; one pops at the top
      var p = (f + i * 1.4) % 4, r = (i === 1 ? 2 : 1.5) * k, x = hx + [1, 4, 0][i] * k, y = M.head.y + 9 * k - p * 2.4 * k;
      if (p > 3.2) { cv.dot(x - 1, y, 'core', 4); cv.dot(x + 1, y, 'core', 4); continue; }
      cv.commit(cv.mask().ell(x, Math.max(2 + r, y), r, r), 'fx', { lv: 3 });
      cv.dot(x - 0.4, Math.max(2 + r, y) - 0.4, 'core', 4);
    }
    [[B.l + 1.5, 0], [B.r - 1.5, 5]].forEach(function (d, i) {  // drops running down the clothes
      var y = M.torso.y + 1 + ((f * 3 + d[1]) % 9) * k;
      cv.commit(cv.mask().seg(d[0], y, d[0], y + 2 * k, 1.6), 'fx', { lv: 3 });
      cv.dot(d[0], y + 2 * k, 'core', 4);
    });
    for (var j = 0; j < 2; j++) cv.dot(M.cx + (j ? 1 : -1) * (B.legs + 1 + (f + j) % 2), M.footY - 1 - ((f + j * 2) % 4) * 2 * k, 'smoke', 3);
    return {};
  }

  function star(cv, x, y, big) {
    if (!big) { cv.dot(x, y, 'core', 4); return; }
    cv.commit(cv.mask().rect(x - 2, y, 5, 1).rect(x, y - 2, 1, 5).rect(x - 1, y - 1, 3, 3), 'fx', { lv: 3 });
    cv.dot(x, y, 'core', 4);
  }
  function stun(cv, M, V, f, k) {
    // three stars circling the head: 30 degrees a frame, so four frames loop the 120-degree pattern; seen from behind they turn the other way
    var cy = M.head.y - (M.big ? 1.5 : 0.5), rx = 8 * k, ry = 1.6 * k, s = V.back ? -1 : 1, cx = M.cx + (V.side ? -1 : 0);
    for (var i = 0; i < 3; i++) {
      var a = (s * f * 30 + i * 120) * Math.PI / 180, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      star(cv, Math.round(x), Math.round(Math.max(M.big ? 3 : 1, y)), Math.sin(a) > -0.3 && M.big);
    }
    if (M.big) cv.commit(cv.mask().seg(M.cx - 6 * k, cy + ry, M.cx - 4 * k, cy - ry, 1), 'smoke', { lv: 3 });  // dizzy swirl trace
    return {};
  }

  function buff(cv, M, V, f, k) {
    var B = body(M, V), gy = M.footY + 0.4, rx = (M.ring || (V.side ? 8 : 10) * k) * [1, 0.92, 0.86, 0.92][f], ry = 1.3 * k;
    var ring = cv.mask().ell(M.cx, gy, rx, ry).minus(cv.mask().ell(M.cx, gy, rx - 1.4, Math.max(0.5, ry - 0.9)));
    cv.commit(ring.and(cv.mask().rect(0, Math.ceil(M.footY), cv.w, cv.h)), 'core', { lv: 4 });  // front half only: the back half would cut the legs
    [B.l - 3 * k, B.l - 0.5, B.r + 0.5, B.r + 3 * k, M.cx - 1].forEach(function (x, i) {  // light rising past the body
      var y = M.footY - 2 - ((f * 5 + i * 7) % 20) * k, L = (i % 2 ? 3 : 4) * k;
      if (i === 4 && y < M.torso.y + M.torso.h) return;  // the middle streak stays below the chest, the others off the face
      if (y - L < M.head.y + M.head.h && x > M.head.x - 1 && x < M.head.x + M.head.w) return;
      cv.commit(cv.mask().seg(x, y, x, y - L, 1.4), 'fx', { lv: 3 });
      cv.dot(x, y - L - 1, 'core', 4);
    });
    return {};
  }

  /* Registry. frames: ms per frame (always a loop). element: colour (built-in element name or hex). Gameplay hints for a
     turn-based fight (read by engine/battle.js and written to the manifest): tick, skip, atk. */
  var snd = SE.Sfx.sound;  // sfx: the sound when the status lands, ticks or costs a turn (engine/sfx.js)
  var STATUS = {
    burn: { name: 'Burn', element: 'fire', frames: [110, 110, 110, 110], tick: 0.06, sfx: snd('noise', 5200, -12, 30, 120, 260, 1, 4500, 0.3), draw: burn, icon: ['..#..', '.##..', '.###.', '##.##', '.###.'] },
    freeze: { name: 'Freeze', element: 'ice', frames: [170, 140, 170, 140], skip: true, sfx: snd('triangle', 2637, 0, 0, 10, 220, 0.05, 12000, 0.4), draw: freeze, icon: ['#.#.#', '.###.', '##.##', '.###.', '#.#.#'] },
    poison: { name: 'Poison', element: 'poison', frames: [150, 150, 150, 150], tick: 0.08, sfx: snd('sine', 240, 19, 5, 40, 120, 0, 3000, 0.45), draw: poison, icon: ['..#..', '.###.', '#####', '#####', '.###.'] },
    stun: { name: 'Stun', element: 'electric', frames: [100, 100, 100, 100], skip: true, sfx: snd('saw', 110, 0, 10, 220, 120, 0.15, 1400, 0.3), draw: stun, icon: ['..#..', '.###.', '#####', '.###.', '.#.#.'] },
    buff: { name: 'Power up', element: '#e8b04a', frames: [120, 120, 120, 120], atk: 1.3, sfx: snd('triangle', 660, 12, 10, 80, 320, 0, 8000, 0.4), draw: buff, icon: ['..#..', '.###.', '#####', '..#..', '..#..'] }
  };

  function canvasFor(el, w, h) {
    var E = SE.Vfx.element(el), cv = new SE.Canvas(w, h);
    cv.def('fx', E.base); cv.def('core', E.core); cv.def('smoke', SE.mixHex(E.base, '#8e8c94', 0.6));
    return cv;
  }

  function render(id, o) {
    o = o || {};
    var S = STATUS[id]; if (!S) throw new Error('unknown status: ' + id + ' (one of: ' + Object.keys(STATUS).join(', ') + ')');
    var M = o.marks ? foeMetrics(o.marks) : SE.METRICS[o.size || 'L']; if (!M) throw new Error('unknown size: ' + o.size);
    var dir = o.marks ? 'down' : o.dir || 'down'; if (SE.Poses.DIRS.indexOf(dir) < 0) throw new Error('unknown dir: ' + dir);
    var V = { dir: dir, front: dir === 'down', back: dir === 'up', side: dir === 'left' || dir === 'right' };
    var cv = canvasFor(S.element, M.W, M.H), f = (o.frame || 0) % S.frames.length;
    cv.flip = dir === 'right';  // logical side view faces left, like the characters
    var m = S.draw(cv, M, V, f, o.marks ? M.k : M.W / 32) || {};
    var data = cv.render({ ao: false });
    return { w: M.W, h: M.H, data: data, anchor: o.marks ? o.marks.anchor : { x: M.cx, y: M.footY + 1 }, events: m.events || [], palette: cv.palette(), oob: cv.oob, edge: !!cv.edgeTouch };
  }

  // 7x7 HUD icon in the status colour (for battle UIs)
  function icon(id) {
    var S = STATUS[id]; if (!S) throw new Error('unknown status: ' + id);
    var cv = canvasFor(S.element, 7, 7);
    cv.commit(cv.mask().rows(1, 1, S.icon), 'fx', { hi: 'tl', sh: 'br' });
    return { w: 7, h: 7, data: cv.render({ ao: false }), palette: cv.palette() };
  }

  function buildSheet(size) {
    var M = SE.METRICS[size], ids = Object.keys(STATUS), dirs = SE.Poses.DIRS, maxF = 0;
    ids.forEach(function (id) { maxF = Math.max(maxF, STATUS[id].frames.length); });
    var img = new SE.Atlas.Image(maxF * M.W, ids.length * dirs.length * M.H), anims = {}, row = 0;
    img.palette = [];
    ids.forEach(function (id) {
      dirs.forEach(function (d) {
        var frames = STATUS[id].frames.map(function (dur, f) {
          var r = render(id, { size: size, dir: d, frame: f });
          img.blit(r.data, r.w, r.h, f * M.W, row * M.H, 1);
          img.palette = SE.Atlas.mergePalette(img.palette, r.palette);
          return { x: f * M.W, y: row * M.H, w: M.W, h: M.H, duration: dur };
        });
        anims[id + '_' + d] = { status: id, dir: d, loop: true, frames: frames };
        row++;
      });
    });
    return { image: img, frameW: M.W, frameH: M.H, anchor: { x: M.cx, y: M.footY + 1 }, animations: anims };
  }

  SE.Status = { STATUS: STATUS, list: Object.keys(STATUS), render: render, icon: icon, buildSheet: buildSheet };
})(typeof globalThis !== 'undefined' ? globalThis : this);
