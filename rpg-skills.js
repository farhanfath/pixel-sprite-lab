/* Pixel Sprite Lab: rpg-skills.js, the stage-4 parts of the RPG Kit page (rpg.html): the Skill Editor, the status effect
 * gallery and the turn-based battle. Skills are "pixel-sprite-skill" presets (engine/skills.js), statuses come from
 * engine/status.js and the rules from engine/battle.js; this file only plays them. It reuses rpg.js's sprite caches and
 * loop helper (window.RpgKit): every canvas runs one rAF loop only while on screen and the tab is visible, and starts
 * paused on a still frame under prefers-reduced-motion (where the screen shake is also off). */
(function () {
  'use strict';
  var K = window.RpgKit, SE = K.SE, M = SE.METRICS.L, FOOT = M.footY + 1, still = K.still, GHOST = 220;
  var sprite = K.sprite, fxSprite = K.fxSprite, frameIn = K.frameIn, total = K.total, cached = K.cached, toCanvas = K.toCanvas;

  /* ---------- pixel font (3x5, rows as octal digits) for damage numbers and banners ---------- */
  var FONT = {
    0: '75557', 1: '26227', 2: '71747', 3: '71317', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717',
    '+': '02720', '!': '22202', ' ': '00000', A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553',
    H: '55755', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', R: '65655', S: '34216',
    T: '72222', U: '55557', V: '55552', W: '55775', Y: '55222', Z: '71247'
  };
  function textW(s, z) { return s.length * 4 * z - z; }
  function text(g, s, x, y, z, fill, edge) {
    function glyphs(dx, dy, col) {
      g.fillStyle = col;
      for (var i = 0; i < s.length; i++) {
        var gl = FONT[s[i]] || FONT[' '];
        for (var r = 0; r < 5; r++) { var bits = +gl[r]; for (var c = 0; c < 3; c++) if (bits & (4 >> c)) g.fillRect(x + (i * 4 + c) * z + dx, y + r * z + dy, z, z); }
      }
    }
    x = Math.round(x); y = Math.round(y);
    if (edge) [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]].forEach(function (d) { glyphs(d[0], d[1], edge); });
    glyphs(0, 0, fill);
  }

  /* ---------- skill store: built-in presets + the ones saved in this browser ---------- */
  var STORE = 'pixel-sprite-lab.skills.v1';
  function saved() { try { var a = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(a) ? a.filter(function (s) { return !SE.Skills.validate(s).length; }) : []; } catch (e) { return []; } }
  function saveAll(list) { try { localStorage.setItem(STORE, JSON.stringify(list)); return true; } catch (e) { return false; } }
  function allSkills() { var m = {}; SE.Skills.BUILTIN.concat(saved()).forEach(function (s) { m[s.id] = s; }); return m; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- drawing helpers shared by the editor preview and the battle ---------- */
  function statusSprite(id, dir, f) { return cached('s|' + id + dir + f, function () { return toCanvas(SE.Status.render(id, { size: 'L', dir: dir, frame: f })); }); }
  function statusIcon(id) { return cached('i|' + id, function () { return toCanvas(SE.Status.icon(id)); }); }
  function castPreset(p, S) { return S.weapon && p.weapon !== S.weapon ? Object.assign({}, p, { weapon: S.weapon }) : p; }
  /* foes (engine/foes.js, ?foes=<roster>): drawn native, facing right, from their anchor; a pose a foe lacks (run, cheer, a
     cast it has not got) shows its idle frame. Effects hit a foe's center, numbers and status icons sit above its top. A boss
     in phase 2 (ph 2) draws its "_p2" poses; its transition is the pose "phase2". */
  function foeSprite(F, pose, f, ph) {
    if (F.poses.indexOf(pose) < 0) pose = 'idle';
    f = Math.min(f || 0, SE.Foes.POSES[pose].frames.length - 1);
    var p2 = ph === 2 && pose !== 'phase2';
    return cached('foe|' + F.id + '|' + pose + f + (p2 ? '|p2' : ''), function () { var r = SE.Foes.render(F, p2 ? { pose: pose, frame: f, phase: 2 } : { pose: pose, frame: f }); var c = toCanvas(r); c.events = r.events; return c; });
  }
  // a status on a foe (round A3): the status overlay drawn to the foe's opaque box, on its frame (engine/status.js)
  function foeStatus(F, id, f) { return cached('foe|' + F.id + '|s|' + id + f, function () { return toCanvas(SE.Status.render(id, { marks: foeMarks(F), frame: f })); }); }
  function foeMarks(F) { return cached('foe|' + F.id + '|marks', function () { return SE.Foes.marks(F); }); }
  function anc(V) { return V.foe ? foeMarks(V.foe).anchor : { x: M.cx, y: FOOT }; }
  function reach(V) { return V.foe ? foeMarks(V.foe).w >> 1 : 8; }
  // where an effect lands on a unit standing at V (a character: 22 px above the feet)
  function hitPt(V) { if (!V.foe) return { x: V.x, y: V.y - 22 }; var mk = foeMarks(V.foe); return { x: V.x - mk.anchor.x + mk.center.x, y: V.y - mk.anchor.y + mk.center.y }; }
  // a unit's body in stage px (SE.Foes.strikeX keeps a charging foe off the bodies it is not hitting)
  function bodyOf(V) { if (!V.foe) return SE.Foes.heroBody(V.x, V.y); var mk = foeMarks(V.foe), x0 = V.x - mk.anchor.x + mk.box.x, y0 = V.y - mk.anchor.y + mk.box.y; return { x0: x0, x1: x0 + mk.box.w - 1, y0: y0, y1: y0 + mk.box.h - 1 }; }
  // (a foe's numbers start 20 px down at least, so a tall boss's rise and fade stay on the stage)
  function numY(V) { if (!V.foe) return V.y - 52; var mk = foeMarks(V.foe); return Math.max(20, V.y - mk.anchor.y + mk.top.y - 16); }
  function numColor(S, crit, heal) { return heal ? '#9be3a0' : crit ? '#ffd86b' : SE.Vfx.element(S.element).core; }
  // unit view: { p, x, y, dir, pose, frame, flash, tint: [hex, a], dx, lift, status: [ids], dummy }
  function drawUnit(g, U, t) {
    var ox = Math.round(U.x + (U.dx || 0)), oy = Math.round(U.y - (U.lift || 0));
    if (U.foe) {
      // a status shows as a pulsing tint in its colour, its overlay fitted to the foe's box and its icon above the foe
      var mk = foeMarks(U.foe), fs = foeSprite(U.foe, U.pose || 'idle', U.frame || 0, U.phase), sts = U.status || [];
      if (U.flash) fs = K.tinted(fs, '#fff6e6', 0.85); else if (U.tint) fs = K.tinted(fs, U.tint[0], U.tint[1]);
      else if (sts.length) fs = K.tinted(fs, SE.Vfx.element(SE.Status.STATUS[sts[0]].element).base, Math.floor(t / 400) % 2 ? 0.22 : 0.34);
      var fx0 = ox - mk.anchor.x, fy0 = oy - mk.anchor.y;
      g.drawImage(fs, fx0, fy0);
      sts.forEach(function (id) { g.drawImage(foeStatus(U.foe, id, frameIn(SE.Status.STATUS[id].frames, t, true)), fx0, fy0); });
      sts.forEach(function (id, k) { g.drawImage(statusIcon(id), Math.round(fx0 + mk.top.x - (sts.length * 8 - 1) / 2) + k * 8, fy0 + mk.top.y - 9); });
      return;
    }
    if (U.dummy) {
      var d = U.flash ? K.dummy.flash : U.tint ? K.tinted(K.dummy, U.tint[0], U.tint[1]) : K.dummy;
      g.drawImage(d, ox - 8, oy - 40);
    } else {
      var spr = sprite(U.p, 'L', U.pose || 'idle', U.dir, U.frame || 0);
      if (U.flash) spr = K.tinted(spr, '#fff6e6', 0.85); else if (U.tint) spr = K.tinted(spr, U.tint[0], U.tint[1]);
      g.drawImage(spr, ox - M.cx, oy - FOOT);
    }
    (U.status || []).forEach(function (id) {
      var fr = SE.Status.STATUS[id].frames;
      g.drawImage(statusSprite(id, U.dummy ? 'down' : U.dir, frameIn(fr, t, true)), ox - M.cx, oy - FOOT + (U.dummy ? 4 : 0));
    });
  }
  function idleFrame(t, seed) { return frameIn(SE.Poses.POSES.idle.frames, t + (seed || 0) * 370, true); }

  /* One skill played from a caster to a target (both unit views; an area skill gets the list of target views). Melee moves
     (trigger "hit", no projectile, no moves) dash to the target first and back after. state(t) says, for t ms since the start,
     where everything is; hit i on the first target lands at hitAt[i], strike s on target s.target at strikes[k].at (hit-stops
     before it included). top: the stage's top in scene y (a projectile with path "up" flies off it). others: the views of the
     living units on the target's side (a foe's charge stays off them). */
  function Action(S, caster, target, res, top, others) {
    var dir = caster.dir, sign = dir === 'right' ? 1 : -1, tgs = Array.isArray(target) ? target : [target], self = S.target === 'self' || tgs[0] === caster;
    var melee = S.trigger === 'hit' && !S.projectile && !self && !S.moves;
    // tgts stays whole when the caster is the first of an area skill's allies: it plays on every one of them
    this.S = S; this.caster = caster; this.target = self ? caster : tgs[0]; this.tgts = S.target === 'self' ? [caster] : tgs; this.res = res || {}; this.sign = sign;
    this.p = caster.foe ? null : castPreset(caster.p, S);
    // melee: stop in front of the target; a foe is as wide as its frame, so a foe on either side keeps both bodies apart
    var gap = caster.foe || this.target.foe ? reach(caster) + reach(this.target) + 6 : 22;
    this.home = caster.x; this.stand = melee ? this.target.x - sign * gap : caster.x; this.lead = melee ? 260 : 0;
    var tf = S.phases.windup.frames.length, an = anc(caster);
    var ev = (caster.foe ? foeSprite(caster.foe, S.pose, tf) : sprite(this.p, 'L', S.pose, dir, tf)).events[0] || (caster.foe ? foeMarks(caster.foe).center : { x: M.cx + sign * 8, y: 26 });
    // a foe's charge (engine/foes.js) blinks to its target first: it strikes from there
    var bl = caster.foe && (S.moves || []).filter(function (m) { return m.who === 'caster' && m.do === 'blink'; })[0];
    // ... from where SE.Foes.strikeX says: its body short of the target's and off every other unit it would cover
    var me = this; if (bl) this.blinkX = SE.Foes.strikeX(caster.foe, S.pose, { x: this.target.x, y: this.target.y + bl.y, half: this.target.foe ? reach(this.target) : 9 },
      (others || []).filter(function (o) { return o !== caster && me.tgts.indexOf(o) < 0; }).map(bodyOf), sign, bl.x);
    var sx = bl ? this.blinkX : this.stand, sy = bl ? this.target.y + bl.y : caster.y;
    this.spawn = { x: sx - an.x + ev.x, y: sy - an.y + ev.y };
    var front = this.target.x - sign * (this.target.foe ? Math.max(7, reach(this.target) - 4) : 7), up = S.projectile && S.projectile.path === 'up';
    this.tl = SE.Skills.timeline(S, { travel: up ? this.spawn.y - (top || 0) + 16 : S.projectile ? Math.abs(front - this.spawn.x) : 0, dir: dir, targets: this.tgts.length });
    // a shot at a foe drifts from the hand to the foe's center on the way; at a character it flies level, as before
    this.aimY = this.target.foe && S.projectile && !up ? hitPt(this.target).y : this.spawn.y; this.travel = Math.abs(front - this.spawn.x);
    this.contact = S.projectile && !up ? { x: front, y: this.aimY } : this.spawn;
    // a charging foe that stops short of its target (a big one, kept off the others) lands its strike on the target's front
    if (bl) { var fr = this.target.x - sign * reach(this.target); if (sign * (fr - this.spawn.x) > 4) this.contact = { x: fr, y: hitPt(this.target).y }; }
    if (S.effect) {
      var E = SE.Vfx.EFFECTS[S.effect.id], at = S.effect.at, A0 = this;
      this.fxAts = this.tgts.map(function (Tg) { var T = at === 'self' ? { x: A0.stand, y: caster.y, foe: caster.foe } : Tg; return at === 'contact' ? A0.contact : E.ground ? { x: T.x, y: T.y - 1 } : hitPt(T); });
      this.fxAt = this.fxAts[0];
    }
    var lead = this.lead, tl = this.tl;
    this.strikes = tl.strikes.map(function (s) { return { at: lead + SE.Skills.wall(tl, s.at), target: s.target, hit: s.hit }; });
    this.hitAt = this.hitsOf(0);
    this.end = lead + tl.total + lead;
    // sounds at wall-clock ms since the start: the preset's sfx (else its element's kit), the status sound after the first hit
    var kit = SE.Sfx.forSkill(S);
    this.sounds = tl.sounds.map(function (x) { return { at: lead + SE.Skills.wall(tl, x.at), sound: kit[x.event] }; });
    var st = 'status' in this.res ? this.res.status || (this.res.all || []).map(function (r) { return r.status; }).filter(Boolean)[0] : S.status && S.status.id;  // battle: if it landed; editor: always
    if (st) this.sounds.push({ at: this.hitAt[0] + 120, sound: SE.Status.STATUS[st].sfx });
  }
  Action.prototype.hitsOf = function (i) { return this.strikes.filter(function (s) { return s.target === i; }).map(function (s) { return s.at; }); };
  // the caster's place at timeline ms u from the preset's moves: a blink puts them beside the target (x along their facing,
  // facing the target), home brings them back; every blink leaves an afterimage where they were
  Action.prototype.placeAt = function (u) {
    var A = this, p = { x: A.stand, y: A.caster.y, dir: A.caster.dir, ghosts: [] };
    (A.S.moves || []).forEach(function (m) {
      if (m.who !== 'caster' || u < m.at) return;
      var from = { x: p.x, y: p.y, dir: p.dir };
      if (m.do === 'blink') { p.x = A.blinkX != null ? A.blinkX : A.target.x + m.x * A.sign; p.y = A.target.y + m.y; p.dir = (p.x < A.target.x) ? 'right' : 'left'; }
      else { p.x = A.home; p.y = A.caster.y; p.dir = A.caster.dir; }
      if (u - m.at < GHOST) p.ghosts.push({ x: from.x, y: from.y, dir: from.dir, tx: p.x, ty: p.y, age: u - m.at });
    });
    return p;
  };
  // how far the targets are pulled (0..1 of the pull's x) at timeline ms u
  Action.prototype.pullAt = function (u) {
    var f = 0, px = 0, last = null;
    (this.S.moves || []).forEach(function (m) {
      if (m.who !== 'target' || u < m.at) return;
      if (m.do === 'pull') { last = m; px = m.x; f = Math.min(1, (u - m.at) / Math.max(1, m.ms)); }
      else { var f0 = last ? Math.min(1, (m.at - last.at) / Math.max(1, last.ms)) : 0; f = f0 * (1 - Math.min(1, (u - m.at) / Math.max(1, m.ms))); }
    });
    return f * px;
  };
  Action.prototype.state = function (t) {
    var A = this, S = A.S, tl = A.tl, ts = t - A.lead, u = SE.Skills.clock(tl, ts), st = { u: u, casterX: A.stand, dir: A.caster.dir };
    if (t < A.lead) { st.casterX = A.home + (A.stand - A.home) * t / A.lead; st.pose = 'run'; st.frame = frameIn(SE.Poses.POSES.run.frames, t, true); }
    else if (ts >= tl.total) {
      var back = Math.min(1, (ts - tl.total) / (A.lead || 1));
      st.casterX = A.lead ? A.stand + (A.home - A.stand) * back : A.home;
      if (A.lead && back < 1) { st.pose = 'run'; st.frame = frameIn(SE.Poses.POSES.run.frames, ts, true); st.dir = A.caster.dir === 'right' ? 'left' : 'right'; }
    } else { var f = SE.Skills.poseFrame(tl, u); if (f >= 0) { st.pose = S.pose; st.frame = f; } }
    if (S.moves) { var pl = A.placeAt(u); if (ts < tl.total) { st.casterX = pl.x; st.casterY = pl.y; st.dir = pl.dir; } st.ghosts = pl.ghosts; st.pull = A.pullAt(u); }
    if (tl.projectile && u >= tl.projectile.from && u < tl.projectile.to) {
      var E = SE.Vfx.EFFECTS[S.projectile.effect], d = (u - tl.projectile.from) / 1000 * S.projectile.speed;
      st.projectile = tl.projectile.path === 'up' ? { x: A.spawn.x, y: A.spawn.y - d, frame: frameIn(E.frames, u - tl.projectile.from, true), dir: 'up' } : { x: A.spawn.x + A.sign * d, y: A.aimY === A.spawn.y ? A.spawn.y : A.spawn.y + (A.aimY - A.spawn.y) * Math.min(1, d / Math.max(1, A.travel)), frame: frameIn(E.frames, u - tl.projectile.from, true) };
    }
    // the engine effect: once per hit of a multiHit skill, on every target of an area skill (target i stagger * i later)
    if (tl.effect) {
      st.fxs = [];
      for (var i = 0; i < A.tgts.length; i++) tl.effect.repeat.forEach(function (r) { var s = tl.effect.start + r + i * tl.stagger; if (u >= s && u < s + (tl.effect.end - tl.effect.start)) st.fxs.push({ i: i, f: frameIn(S.effect.frames, u - s) }); });
      if (st.fxs.length && st.fxs[0].i === 0) st.fx = st.fxs[0].f;
    }
    st.stopped = tl.stops.some(function (s) { var w = A.lead + SE.Skills.wall(tl, s.at); return t >= w && t < w + s.ms; });
    st.hitsBy = A.tgts.map(function (_, i) { return A.hitsOf(i).filter(function (h) { return t >= h; }).length; });
    st.hits = st.hitsBy[0];
    // shake from the last shake that has started (the first hit, or every strike of an area or multiHit skill)
    var sh = null;
    tl.shakes.forEach(function (s) { var w = A.lead + SE.Skills.wall(tl, s.at); if (t >= w) sh = { since: t - w, amp: s.amp, ms: s.ms }; });
    if (!still && sh && sh.since < sh.ms) {
      var a = Math.max(1, Math.round(sh.amp * (1 - sh.since / sh.ms))), q = Math.floor(sh.since / 32);
      st.shake = [[1, -1, 1, 0, -1, 1][q % 6] * a, [0, 1, -1, 1, 0, -1][q % 6] * Math.ceil(a / 2)];
    }
    return st;
  };
  // what target i (default the first) looks like t ms into the action (after its first hit): hurt pose and flash, reaction
  // tint, knockback; pulled toward the others' middle (or the caster, alone) while a pull lasts
  Action.prototype.targetLook = function (t, st, i) {
    var A = this, S = A.S, hitAt = i ? A.hitsOf(i) : A.hitAt, n = i ? st.hitsBy[i] : st.hits, since = t - hitAt[0], r = {};
    if (st.pull) {
      var me = A.tgts[i || 0], cx = 0; A.tgts.forEach(function (v) { cx += v.x; }); cx /= A.tgts.length;
      var to = A.tgts.length > 1 ? cx - me.x : st.casterX - me.x; r.dx = Math.round(Math.sign(to) * Math.min(Math.abs(to), st.pull));
    }
    if (since < 0) return r;
    var E = SE.Vfx.element(S.element), react = S.react, res = A.res.all ? A.res.all[i || 0] : A.res;
    if (st.stopped) r.flash = true;
    if (react === 'heal') { var on = Math.floor(since / 90) % 2; if (since < 700) r.tint = [on ? E.core : E.base, on ? 0.3 : 0.4]; return r; }
    var last = t - hitAt[n - 1];
    if (res.ko && since >= 0) r.ko = since;
    else if (last < 480) { r.pose = 'hurt'; r.frame = frameIn(SE.Poses.POSES.hurt.frames, last); }
    if (last < 90) r.flash = true;
    if (react === 'freeze' && since < 900) r.tint = [E.base, 0.55];
    else if (react === 'shock' && since < 520) { r.flash = r.flash || Math.floor(since / 50) % 2 === 0; r.dx = [2, -2, 1, -1, 2, -1, 1, -2, 1, -1, 0][Math.floor(since / 50)] || 0; }
    else if (react === 'poison' && last < 700) r.tint = [E.base, 0.45];
    else if (last < 420) r.dx = A.sign * ([3, 2, 2, 1, 1, 0][Math.floor(last / 70)] || 0);
    return r;
  };
  // battle, "Sheet effects" ticked: a sheet effect (rpg-sheets.js) stands in for the preset's effect. The preset keeps the
  // timing: the sheet's first impact/tick frame plays on the preset's first hit, and it freezes with the hit-stop. An area
  // skill plays it on every target (stagger * i later), or once on the middle of their feet when the sheet is at 'group'.
  Action.prototype.useSheet = function (sh) {
    var A = this, VS = SE.VfxSheet, R = VS.SHEETS[sh.id], n = A.tgts.length, start = A.tl.hits[0] - K.Sheet.firstHit(sh) * K.Sheet.STEP;
    var mid = { x: A.tgts.reduce(function (s, v) { return s + v.x; }, 0) / n, y: A.tgts.reduce(function (s, v) { return s + v.y; }, 0) / n - 1 };
    A.sheet = sh;
    A.sheets = R.at === 'group' ? [{ at: mid, start: start }] : A.tgts.map(function (v, i) {
      return { at: R.at === 'contact' ? A.contact : A.S.target === 'self' ? { x: A.stand, y: A.caster.y } : { x: v.x, y: v.y - 1 }, start: start + i * A.tl.stagger };
    });
    A.sheetAt = A.sheets[0].at; A.sheetStart = start;
    var lastStart = A.sheets[A.sheets.length - 1].start;
    A.end = Math.max(A.end, A.lead + lastStart + (A.tl.total - A.tl.end) + sh.json.frames.length * K.Sheet.STEP + 100);
  };
  Action.prototype.drawFx = function (g, st) {
    var A = this, S = A.S, el = S.element, d = A.caster.dir;
    if (st.projectile) { var pr = fxSprite(S.projectile.effect, el, st.projectile.dir || d, st.projectile.frame); g.drawImage(pr, Math.round(st.projectile.x - pr.meta.anchor.x), Math.round(st.projectile.y - pr.meta.anchor.y)); }
    if (A.sheet) {
      A.sheets.forEach(function (o) { var f = Math.floor((st.u - o.start) / K.Sheet.STEP); if (f >= 0 && f < A.sheet.json.frames.length) K.Sheet.draw(g, A.sheet, f, o.at.x, o.at.y, d === 'left'); });
      return;
    }
    (st.fxs || []).forEach(function (o) { var s = fxSprite(S.effect.id, el, d, o.f), p = A.fxAts[o.i]; g.drawImage(s, Math.round(p.x - s.meta.anchor.x), Math.round(p.y - s.meta.anchor.y)); });
  };
  // afterimages of a blinking caster: the sprite where they were, in the skill's colour, fading
  // a blink leaves a fading trail: a smear of three streaks (shoulder, waist, knee) from the old spot to the new, and three
  // afterimages stepping back along the dash, the nearest the new spot lightest and most opaque, in the effect's ramp
  // (its sheet element's, or the skill colour); all fade over GHOST ms. Only moves skills (flash cut) have ghosts.
  Action.prototype.drawGhosts = function (g, st) {
    var A = this, R = SE.VfxSheet.SHEETS[SE.VfxSheet.DEMO[A.S.id]], ramp = R ? SE.VfxSheet.ramp(R.element) : null, base = SE.Vfx.element(A.S.element).base;
    var col = function (k) { return ramp ? ramp[k] : base; }, an = anc(A.caster), tf = A.S.phases.windup.frames.length;
    // a foe wider than a character leaves a lighter trail (SE.Foes.trail); a character's is unchanged
    var tr = A.caster.foe && cached('foe|' + A.caster.foe.id + '|trail', function () { return SE.Foes.trail(A.caster.foe); });
    (st.ghosts || []).forEach(function (h) {
      var life = 1 - h.age / GHOST, src = A.caster.foe ? foeSprite(A.caster.foe, A.S.pose, tf, A.unit && A.unit.phase === 2 && A.unit.p2At != null && A.t0 >= A.unit.p2At ? 2 : 1) : sprite(A.p, 'L', A.S.pose, h.dir, tf);
      (tr ? tr.smear : [[26, 5, 0.9], [17, 4, 0.7], [8, 3, 0.5]]).forEach(function (s) {  // smear: height above the feet, ramp step, alpha
        var x0 = h.x, y0 = h.y - s[0], x1 = h.tx, y1 = h.ty - s[0], n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
        g.fillStyle = col(s[1]);
        for (var i = 0; i <= n; i++) { g.globalAlpha = s[2] * life * (0.25 + 0.75 * i / n); g.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); }
      });
      (tr ? tr.copies : [[0.15, 2, 0.3], [0.4, 3, 0.45], [0.65, 4, 0.65]]).forEach(function (c) {  // copies: share of the way to the new spot, ramp step, alpha
        g.globalAlpha = c[2] * life;
        g.drawImage(K.tinted(src, col(c[1]), 0.7), Math.round(h.x + (h.tx - h.x) * c[0] - an.x), Math.round(h.y + (h.ty - h.y) * c[0] - an.y));
      });
      g.globalAlpha = 1;
    });
  };
  // floating numbers: one per hit (damage split over ticks), rising and fading
  function drawNumbers(g, list, t) {
    list.forEach(function (n) {
      var s = t - n.at; if (s < 0 || s >= 900) return;
      var z = n.big ? 2 : 1, w = textW(n.text, z), y = n.y - Math.min(14, s / 30) - (n.big ? 4 : 0);
      g.globalAlpha = s > 650 ? 1 - (s - 650) / 250 : 1;
      text(g, n.text, n.x - w / 2, y, z, n.color, '#1d191e');
      g.globalAlpha = 1;
    });
  }
  function background(g, W, H, wallH, top) {
    for (var tx = 0; tx < W; tx += 16) { for (var wy = wallH - 32; wy > -32 - (top || 0); wy -= 32) g.drawImage(K.envSprite('wall'), tx, wy); for (var ty = wallH; ty < H; ty += 16) g.drawImage(K.envSprite('floor_wood_a'), tx, ty); }
    g.fillStyle = 'rgba(40,24,40,0.22)'; g.fillRect(0, wallH, W, 3);
  }
  function fitCanvas(cv, box, W, H, maxZ) {
    var cs = getComputedStyle(box), w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var z = Math.max(1, Math.min(maxZ, Math.floor((w - 4) / W)));
    if (cv.width !== W * z || cv.height !== H * z) { cv.width = W * z; cv.height = H * z; return true; }
    return false;
  }
  function blit(cv, scene, shake) {
    var g = cv.getContext('2d'), z = cv.width / scene.width;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#171418'; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(scene, (shake ? shake[0] : 0) * z, (shake ? shake[1] : 0) * z, cv.width, cv.height);
  }

  /* ================= Skill Editor ================= */
  var ed = {
    sec: document.getElementById('skills'), cv: document.getElementById('skCv'), tlc: document.getElementById('skTl'), cap: document.getElementById('skCap'),
    form: document.getElementById('skFields'), timing: document.getElementById('skTiming'), json: document.getElementById('skJson'), err: document.getElementById('skErr'),
    pick: document.getElementById('skPreset'), note: document.getElementById('skNote'), hero: document.getElementById('skHero')
  };
  var EW = 192, EH = 80, CASTERS = [['wizard', 'Farhan wizard'], ['warrior', 'Farhan warrior'], ['archer', 'Farhan archer']];
  var edScene = document.createElement('canvas'); edScene.width = EW; edScene.height = EH;
  var cur = clone(SE.Skills.byId(new URLSearchParams(location.search).get('skill')) || SE.Skills.BUILTIN[0]), good = cur, edAction = null, edCycle = 0;
  CASTERS.forEach(function (c) { var o = document.createElement('option'); o.value = c[0]; o.textContent = c[1]; ed.hero.appendChild(o); });
  ed.hero.addEventListener('change', function () { rebuild(); });

  function getPath(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? undefined : a[k]; }, o); }
  var EF = SE.Vfx.EFFECTS, PROJ = SE.Vfx.list.filter(function (f) { return EF[f].projectile; }), FX = SE.Vfx.list.filter(function (f) { return !EF[f].projectile; });
  var FIELDS = [
    ['name', 'Name', 'text'], ['id', 'Id', 'text'], ['element', 'Element', 'select', Object.keys(SE.Vfx.ELEMENTS).concat(['custom'])], ['color', 'Colour', 'color'],
    ['target', 'Target', 'select', SE.Skills.TARGETS], ['pose', 'Pose', 'select', ['cast', 'attack']], ['trigger', 'Trigger', 'select', ['release', 'hit']],
    ['weapon', 'Weapon', 'select', [''].concat(SE.Rpg.weaponList)], ['projectile.effect', 'Projectile', 'select', [''].concat(PROJ)], ['projectile.speed', 'Speed px/s', 'number', 40, 800, 10],
    ['effect.id', 'Effect', 'select', [''].concat(FX)], ['effect.at', 'Lands at', 'select', SE.Skills.ATS], ['effect.delay', 'Delay ms', 'number', 0, 2000, 10],
    ['hitStop', 'Hit-stop ms', 'number', 0, 500, 10], ['shake.amp', 'Shake px', 'number', 0, 8, 1], ['shake.ms', 'Shake ms', 'number', 0, 1500, 10],
    ['damage.kind', 'Kind', 'select', SE.Skills.KINDS], ['damage.power', 'Power', 'number', 0, 999, 1], ['damage.crit', 'Crit chance', 'number', 0, 1, 0.05],
    ['status.id', 'Status', 'select', [''].concat(SE.Status.list)], ['status.chance', 'Status chance', 'number', 0, 1, 0.05], ['status.turns', 'Turns', 'number', 1, 9, 1],
    ['react', 'Reaction', 'select', SE.Skills.REACTS]
  ];
  var inputs = {};
  FIELDS.forEach(function (F) {
    var lab = document.createElement('label'), sp = document.createElement('span'), el;
    lab.className = 'field'; sp.textContent = F[1]; lab.appendChild(sp);
    if (F[2] === 'select') { el = document.createElement('select'); F[3].forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v || 'none'; el.appendChild(o); }); }
    else { el = document.createElement('input'); el.type = F[2]; if (F[2] === 'number') { el.min = F[3]; el.max = F[4]; el.step = F[5]; el.inputMode = 'decimal'; } if (F[2] === 'text') { el.maxLength = 32; el.spellcheck = false; } }
    el.addEventListener(F[2] === 'select' || F[2] === 'color' ? 'change' : 'input', function () { setField(F, el); });
    lab.appendChild(el); ed.form.appendChild(lab); inputs[F[0]] = el;
  });
  function poseDefaults(pose, trigger) {
    var PD = SE.Poses.POSES[pose], i = pose === 'cast' ? PD.release : PD.hit, rest = (cur.phases && cur.phases.recovery && cur.phases.recovery.rest) || 240;
    return { windup: { frames: PD.frames.slice(0, i) }, impact: { frames: PD.frames.slice(i, i + 1) }, recovery: { frames: PD.frames.slice(i + 1), rest: rest } };
  }
  // one field changed: keep the preset coherent (a new pose brings its frames, a new effect its frames and landing spot)
  function setField(F, el) {
    var k = F[0], v = F[2] === 'number' ? (el.value === '' ? NaN : +el.value) : el.value, S = cur;
    if (k === 'element') { if (v !== 'custom') S.element = v; else S.element = inputs.color.value; }
    else if (k === 'color') S.element = v;
    else if (k === 'pose') { S.pose = v; S.trigger = v === 'cast' ? 'release' : S.weapon === 'bow' ? 'release' : 'hit'; S.phases = poseDefaults(v); }
    else if (k === 'weapon') { if (v) S.weapon = v; else delete S.weapon; if (S.pose === 'attack') S.trigger = v === 'bow' ? 'release' : 'hit'; }
    else if (k === 'projectile.effect') {
      if (v) S.projectile = { effect: v, speed: (S.projectile && S.projectile.speed) || 150 };
      else { delete S.projectile; if (S.sfx) { delete S.sfx.travel; if (!Object.keys(S.sfx).length) delete S.sfx; } }  // no flight, no travel sound
    }
    else if (k === 'effect.id') {
      if (!v) delete S.effect;
      else { var g2 = EF[v].ground, at = S.effect && S.effect.at; if (!at || (g2 && at === 'contact') || (!g2 && at === 'self')) at = g2 ? (S.target === 'self' ? 'self' : 'target') : 'contact'; S.effect = { id: v, at: at, delay: g2 && at === 'target' ? 160 : 0, frames: EF[v].frames.slice() }; }
    }
    else if (k === 'status.id') { if (!v) delete S.status; else S.status = Object.assign({ chance: 0.5, turns: 2 }, S.status, { id: v }); }
    else if (k === 'damage.kind') { S.damage.kind = v; if (v === 'heal') { S.react = 'heal'; if (S.target === 'enemy') S.target = 'self'; } else { if (S.react === 'heal') S.react = 'hit'; S.target = 'enemy'; } }
    else { var path = k.split('.'), o = S; for (var i = 0; i < path.length - 1; i++) o = o[path[i]] || (o[path[i]] = {}); o[path[path.length - 1]] = v; }
    refresh(true);
  }
  function syncForm() {
    FIELDS.forEach(function (F) {
      var el = inputs[F[0]], v;
      if (F[0] === 'element') v = SE.Vfx.ELEMENTS[cur.element] ? cur.element : 'custom';
      else if (F[0] === 'color') v = /^#[0-9a-f]{6}$/i.test(cur.element) ? cur.element : SE.Vfx.ELEMENTS[cur.element] ? SE.Vfx.ELEMENTS[cur.element].base : '#9a6ae0';
      else v = getPath(cur, F[0]);
      if (document.activeElement !== el) el.value = v == null ? '' : v;
      var parent = F[0].split('.')[0];
      el.disabled = (['projectile', 'effect', 'status'].indexOf(parent) >= 0 && F[0].indexOf('.') > 0 && !/\.(effect|id)$/.test(F[0]) && !cur[parent]) || (F[0] === 'color' && !!SE.Vfx.ELEMENTS[cur.element]);
    });
    // per-frame timing: one number per caster frame in each phase, the recovery rest, and one per effect frame
    ed.timing.innerHTML = '';
    var rows = [['windup', 'Wind-up'], ['impact', 'Impact'], ['recovery', 'Recovery']].map(function (r) { return [r[1] + ' (' + cur.pose + ')', cur.phases && cur.phases[r[0]] && cur.phases[r[0]].frames, ['phases', r[0], 'frames']]; });
    if (cur.effect) rows.push(['Effect ' + cur.effect.id, cur.effect.frames, ['effect', 'frames']]);
    rows.forEach(function (r) {
      if (!Array.isArray(r[1])) return;
      var row = document.createElement('div'), lab = document.createElement('span');
      row.className = 'sk-row'; lab.textContent = r[0]; row.appendChild(lab);
      r[1].forEach(function (ms, i) { row.appendChild(msInput(ms, r[0] + ' frame ' + (i + 1), function (v) { r[1][i] = v; })); });
      if (r[2][1] === 'recovery') { var rs = document.createElement('span'); rs.className = 'sk-rest'; rs.textContent = '+ rest'; row.appendChild(rs); row.appendChild(msInput(cur.phases.recovery.rest || 0, 'Rest after recovery', function (v) { cur.phases.recovery.rest = v; })); }
      ed.timing.appendChild(row);
    });
    syncSfx();
  }
  /* sound: one event at a time (cast, travel, impact). A preset without sfx plays its element's kit; editing a field
     copies the kit into the preset first */
  var sfx = { ev: document.getElementById('skSfxEv'), use: document.getElementById('skSfxUse'), box: document.getElementById('skSfx'), note: document.getElementById('skSfxNote'), play: document.getElementById('skSfxPlay'), wav: document.getElementById('skSfxWav') }, sfxIn = {};
  var SF = [['wave', 'Wave', 'select', SE.Sfx.WAVES], ['freq', 'Pitch Hz', 'number', 20, 8000, 10], ['slide', 'Slide (semitones)', 'number', -48, 48, 1], ['attack', 'Attack ms', 'number', 0, 1000, 5], ['hold', 'Hold ms', 'number', 0, 2000, 5], ['release', 'Release ms', 'number', 0, 2000, 5], ['noise', 'Noise 0-1', 'number', 0, 1, 0.05], ['filter', 'Low-pass Hz', 'number', 100, 20000, 100], ['volume', 'Volume 0-1', 'number', 0, 1, 0.05]];
  sfx.ev.value = 'impact';
  SF.forEach(function (F) {
    var lab = document.createElement('label'), sp = document.createElement('span'), el;
    lab.className = 'field'; sp.textContent = F[1]; lab.appendChild(sp);
    if (F[2] === 'select') { el = document.createElement('select'); F[3].forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; el.appendChild(o); }); }
    else { el = document.createElement('input'); el.type = 'number'; el.min = F[3]; el.max = F[4]; el.step = F[5]; el.inputMode = 'decimal'; }
    el.addEventListener(F[2] === 'select' ? 'change' : 'input', function () { var s = ownSfx()[sfx.ev.value]; if (!s) return; s[F[0]] = F[2] === 'select' ? el.value : el.value === '' ? NaN : +el.value; refresh(false); syncSfx(); });
    lab.appendChild(el); sfx.box.appendChild(lab); sfxIn[F[0]] = el;
  });
  function ownSfx() { if (!cur.sfx) cur.sfx = clone(SE.Sfx.kitFor(cur)); return cur.sfx; }
  function curSound() { return (cur.sfx || SE.Sfx.kitFor(cur))[sfx.ev.value]; }
  function syncSfx() {
    var s = curSound(), ev = sfx.ev.value, bad = s ? SE.Sfx.validateSound(s, ev) : [];
    sfx.use.checked = !!s;
    SF.forEach(function (F) { var el = sfxIn[F[0]]; if (document.activeElement !== el) el.value = s ? s[F[0]] : ''; el.disabled = !s; });
    sfx.play.disabled = sfx.wav.disabled = !s || bad.length > 0;
    sfx.note.textContent = (cur.sfx ? '' : 'This preset has no sounds of its own, so it plays its element\'s kit; changing a field copies the kit into the preset. ') +
      (s ? (bad.length ? bad[0] : SE.Sfx.duration(s) + ' ms, 16-bit WAV at 44.1 kHz.') : 'No ' + ev + ' sound.') + (ev === 'travel' && !cur.projectile ? ' Travel plays only when a projectile flies.' : '');
  }
  sfx.ev.addEventListener('change', syncSfx);
  sfx.use.addEventListener('change', function () {
    var o = ownSfx(), ev = sfx.ev.value;
    if (sfx.use.checked) o[ev] = clone(SE.Sfx.kitFor(Object.assign({}, cur, { projectile: cur.projectile || {} }))[ev] || SE.Sfx.KITS.fire[ev]); else delete o[ev];
    refresh(true);
  });
  sfx.play.addEventListener('click', function () { var s = curSound(); if (s && !SE.Sfx.validateSound(s, '').length) K.play(s, true); });
  sfx.wav.addEventListener('click', function () {
    var s = curSound(); if (!s || SE.Sfx.validateSound(s, '').length) return;
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([SE.Sfx.wav(SE.Sfx.synth(s))], { type: 'audio/wav' }));
    a.href = url; a.download = cur.id + '_' + sfx.ev.value + '.wav'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  function msInput(v, label, set) {
    var el = document.createElement('input');
    el.type = 'number'; el.min = 0; el.max = 3000; el.step = 10; el.value = v; el.inputMode = 'numeric'; el.setAttribute('aria-label', label + ' (ms)');
    el.addEventListener('input', function () { set(el.value === '' ? NaN : +el.value); refresh(false); });
    return el;
  }
  function refresh(form) {
    var errs = SE.Skills.validate(cur);
    ed.err.innerHTML = '';
    errs.forEach(function (e) { var li = document.createElement('li'); li.textContent = e; ed.err.appendChild(li); });
    ed.err.hidden = !errs.length;
    if (!errs.length) { good = clone(cur); rebuild(); }
    ed.note.textContent = errs.length ? errs.length + ' problem' + (errs.length > 1 ? 's' : '') + ': the preview shows the last valid version' : 'Valid ' + SE.Skills.FORMAT + ' v' + SE.Skills.VERSION;
    if (document.activeElement !== ed.json) ed.json.value = JSON.stringify(cur, null, 2);
    if (form) syncForm();
  }
  ed.json.addEventListener('input', function () {
    var r = SE.Skills.parse(ed.json.value);
    if (!r.skill || typeof r.skill !== 'object') { ed.err.hidden = false; ed.err.innerHTML = ''; var li = document.createElement('li'); li.textContent = r.errors[0]; ed.err.appendChild(li); return; }
    cur = r.skill; refresh(true);
  });

  function edCaster() { return { p: SE.Rpg.applyClass(K.MASCOT, ed.hero.value || 'wizard'), x: 44, y: EH - 12, dir: 'right' }; }
  function rebuild() {
    var c = edCaster(), self = good.target !== 'enemy';
    var target = self ? c : { dummy: true, x: 150, y: EH - 12, dir: 'left' };
    edAction = new Action(good, c, target, {});
    edCycle = edAction.end + 700;
    var n = SE.Skills.hitCount(good), q = Math.max(1, Math.round(good.damage.power / n));
    edAction.numbers = edAction.hitAt.map(function (h) { return { at: h, text: (good.damage.kind === 'heal' ? '+' : '') + q, color: numColor(good, false, good.damage.kind === 'heal') }; });
    ed.cap.textContent = good.name + ': ' + good.pose + ' (' + good.trigger + ' on frame ' + (good.phases.windup.frames.length + 1) + ')' + (good.projectile ? ', ' + good.projectile.effect : '') + (good.effect ? ', ' + good.effect.id + ' at ' + good.effect.at : '') +
      ', ' + edAction.hitAt.length + ' hit' + (edAction.hitAt.length > 1 ? 's' : '') + ', hit-stop ' + good.hitStop + ' ms, shake ' + good.shake.amp + ' px' + (good.status ? ', ' + Math.round(good.status.chance * 100) + '% ' + good.status.id : '') + ', ' + edAction.tl.total + ' ms';
    if (edLoop) { if (still) edLoop.at = edAction.hitAt[0] + 40; edLoop.redraw(); }
  }
  function drawEditor(at) {
    var A = edAction, t = at % edCycle, g = edScene.getContext('2d'), st = A.state(t), loopN = Math.floor(at / edCycle);
    K.cue(edCue, t, A.sounds, edLoop);
    g.imageSmoothingEnabled = false;
    background(g, EW, EH, 30);
    var c = A.caster, look = A.targetLook(t, st), S = A.S;
    var cv = { p: A.p, x: st.casterX, y: c.y, dir: st.dir, pose: st.pose, frame: st.frame };
    if (A.target === c) { Object.assign(cv, { flash: look.flash, tint: look.tint }); if (S.status && st.hits) cv.status = [S.status.id]; drawUnit(g, cv, t); }
    else {
      drawUnit(g, cv, t);
      drawUnit(g, Object.assign({}, A.target, { flash: look.flash, tint: look.tint, dx: look.dx, status: S.status && st.hits ? [S.status.id] : [] }), t);
    }
    A.drawFx(g, st);
    // every other loop shows the critical-hit number style when the skill can crit
    var crit = S.damage.crit > 0 && loopN % 2 === 1, who = A.target;
    drawNumbers(g, A.numbers.map(function (n) { return { at: n.at, x: who.x, y: who.y - (who.dummy ? 46 : 52), text: crit ? String(Math.round(+n.text.replace('+', '') * 1.5)) + '!' : n.text, color: crit ? numColor(S, true) : n.color, big: crit }; }), t);
    blit(ed.cv, edScene, st.shake);
    drawTimeline(t);
  }
  /* timeline: wall-clock axis (hit-stop shown as its own band), one row per track; playhead at the preview's time */
  var PHC = { windup: '#8a6a3a', impact: '#a3473a', recovery: '#3f5a7a' };
  function drawTimeline(t) {
    var cvs = ed.tlc, dpr = window.devicePixelRatio || 1, w = cvs.clientWidth || 600, h = 150;
    if (cvs.width !== Math.round(w * dpr)) { cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr); }
    var g = cvs.getContext('2d'), A = edAction, tl = A.tl, S = A.S, L = A.lead, stop = S.hitStop, h0 = tl.hitStop.at;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    var x0 = 86, span = A.end, X = function (u) { return x0 + (L + (u > h0 ? u + stop : u)) / span * (w - x0 - 8); };
    g.font = '11px system-ui, sans-serif'; g.textBaseline = 'middle';
    function row(y, label) { g.fillStyle = '#b8a99b'; g.fillText(label, 4, y + 7); }
    function box(a, b, y, col, lab) { var xa = X(a), xb = X(b); g.fillStyle = col; g.fillRect(xa, y, Math.max(1, xb - xa - 1), 14); if (lab && xb - xa > 26) { g.fillStyle = '#f1e8dc'; g.fillText(lab, xa + 3, y + 7); } }
    ['windup', 'impact', 'recovery'].forEach(function (k) { var P = tl.phases[k]; box(P[0], P[1], 4, PHC[k], k === 'windup' ? 'wind-up' : k); });
    row(4, 'phases');
    row(24, tl.casterAnim);
    tl.pose.forEach(function (p, i) { box(p.at, p.at + p.ms, 24, i % 2 ? '#6a5870' : '#584a5e', p.ms + ''); });
    if (tl.projectile) { row(44, tl.projectile.anim); box(tl.projectile.from, tl.projectile.to, 44, '#7a6a3a', (tl.projectile.to - tl.projectile.from) + ' ms'); }
    if (tl.effect) { row(64, tl.effect.anim); tl.effect.times.forEach(function (a, i) { box(a, a + tl.effect.frames[i], 64, i % 2 ? '#4f6a5a' : '#425a4c', tl.effect.frames[i] + ''); }); }
    row(84, 'hits / stop');
    tl.hits.forEach(function (hh, i) { var x = X(hh) + (i ? 0 : 0); g.fillStyle = '#ffd86b'; g.beginPath(); g.moveTo(x, 84); g.lineTo(x + 5, 92); g.lineTo(x - 5, 92); g.fill(); });
    var k = (w - x0 - 8) / span;
    if (stop) { g.fillStyle = 'rgba(255,246,230,.35)'; g.fillRect(X(h0), 96, stop * k, 8); g.fillStyle = '#f1e8dc'; g.fillText('stop ' + stop, X(h0) + stop * k + 4, 100); }
    if (S.shake.amp) { g.strokeStyle = '#e8b04a'; g.beginPath(); var sx0 = X(h0), sw = S.shake.ms * k; for (var i = 0; i <= 12; i++) g.lineTo(sx0 + sw * i / 12, 116 + (i % 2 ? -3 : 3) * (1 - i / 12)); g.stroke(); row(110, 'shake'); }
    // sounds: when each starts and how long it rings (cast, travel, impact)
    row(130, 'sound'); var kit = SE.Sfx.forSkill(S);
    tl.sounds.forEach(function (x) { var d = SE.Sfx.duration(kit[x.event]); box(x.at, x.at + d, 130, x.event === 'impact' ? '#7a4a6a' : '#5a4a7a', x.event); });
    var px = x0 + Math.min(t, span) / span * (w - x0 - 8);
    g.fillStyle = '#e8b04a'; g.fillRect(px, 0, 1.5, h);
  }

  // preset list: built-ins, then the ones saved in this browser
  function fillPicker(sel) {
    ed.pick.innerHTML = '';
    [['Built-in', SE.Skills.BUILTIN], ['Saved in this browser', saved()]].forEach(function (grp) {
      if (!grp[1].length) return;
      var og = document.createElement('optgroup'); og.label = grp[0];
      grp[1].forEach(function (s) { var o = document.createElement('option'); o.value = (grp[0] === 'Built-in' ? 'b:' : 'u:') + s.id; o.textContent = s.name + ' (' + s.id + ')'; og.appendChild(o); });
      ed.pick.appendChild(og);
    });
    if (sel) ed.pick.value = sel;
  }
  function load(v) {
    var id = v.slice(2), s = v[0] === 'b' ? SE.Skills.byId(id) : saved().filter(function (x) { return x.id === id; })[0];
    if (s) { cur = clone(s); refresh(true); }
  }
  ed.pick.addEventListener('change', function () { load(ed.pick.value); });
  function say(msg) { ed.note.textContent = msg; }
  document.getElementById('skSave').addEventListener('click', function () {
    if (SE.Skills.validate(cur).length) { say('Fix the problems first: only valid presets are saved'); return; }
    if (SE.Skills.byId(cur.id)) { say('"' + cur.id + '" is a built-in id: give the copy its own id first'); inputs.id.focus(); return; }
    var list = saved().filter(function (s) { return s.id !== cur.id; }); list.push(clone(cur));
    if (!saveAll(list)) { say('Could not save: browser storage is full or blocked'); return; }
    fillPicker('u:' + cur.id); say('Saved "' + cur.id + '" in this browser; it is now in the battle Skill menu'); battleSkillsChanged();
  });
  document.getElementById('skCopy').addEventListener('click', function () {
    var base = cur.id.replace(/-copy(-\d+)?$/, ''), all = allSkills(), id = base + '-copy', i = 2;
    while (all[id]) id = base + '-copy-' + i++;
    cur = clone(cur); cur.id = id.slice(0, 32); cur.name = (cur.name + ' copy').slice(0, 32); refresh(true); say('Copied: edit it, then Save');
  });
  document.getElementById('skDelete').addEventListener('click', function () {
    var list = saved(), n = list.length; list = list.filter(function (s) { return s.id !== cur.id; });
    if (list.length === n) { say('Only presets saved in this browser can be deleted'); return; }
    saveAll(list); fillPicker(); cur = clone(SE.Skills.BUILTIN[0]); refresh(true); say('Deleted'); battleSkillsChanged();
  });
  document.getElementById('skDownload').addEventListener('click', function () {
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(cur, null, 2) + '\n'], { type: 'application/json' }));
    a.href = url; a.download = cur.id + '.skill.json'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
  document.getElementById('skFile').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    f.text().then(function (txt) {
      var raw; try { raw = JSON.parse(txt); } catch (er) { say(f.name + ': ' + er.message); return; }
      var arr = Array.isArray(raw) ? raw : [raw], ok = [], bad = [];
      arr.forEach(function (s, i) { var er2 = SE.Skills.validate(s); if (er2.length) bad.push((s && s.id || '#' + (i + 1)) + ': ' + er2[0]); else if (SE.Skills.byId(s.id)) bad.push(s.id + ': built-in id'); else ok.push(s); });
      if (ok.length) { var ids = ok.map(function (s) { return s.id; }), list = saved().filter(function (s) { return ids.indexOf(s.id) < 0; }).concat(ok); saveAll(list); fillPicker('u:' + ok[0].id); cur = clone(ok[0]); refresh(true); battleSkillsChanged(); }
      say((ok.length ? 'Loaded ' + ok.length + ' preset' + (ok.length > 1 ? 's' : '') + '. ' : '') + (bad.length ? 'Refused: ' + bad.join('; ') : ''));
      e.target.value = '';
    });
  });
  var edCue = { t: 0 }, edLoop = null, edBtn = document.getElementById('skPlay');
  fillPicker('b:' + cur.id);
  refresh(true);
  function fitEd() { if (fitCanvas(ed.cv, ed.sec.querySelector('.sk-stage'), EW, EH, 3) && edLoop) edLoop.redraw(); }
  fitEd();
  edLoop = K.loop(ed.sec, drawEditor, edAction.hitAt[0] + 40);
  edLoop.onstate = function () { edBtn.textContent = edLoop.playing ? 'Pause' : 'Play'; };
  edBtn.addEventListener('click', function () { edLoop.playing = !edLoop.playing; edLoop.update(); });
  edLoop.update();

  /* ================= Status effects gallery: each status on the mascot and Nova, 4 directions, both sizes ================= */
  var stGrid = document.getElementById('statusGrid'), stBodies = [K.MASCOT, SE.presetById('nova')];
  var stCells = SE.Status.list.map(function (id) {
    var S = SE.Status.STATUS[id], fig = document.createElement('figure'), c = document.createElement('canvas');
    c.width = 8 * 34 * 2; c.height = (50 + 34) * 2; c.setAttribute('role', 'img'); c.setAttribute('aria-label', S.name + ' on two characters in four directions, at 32x48 and 24x32');
    fig.appendChild(c);
    var cp = document.createElement('figcaption');
    cp.innerHTML = '<b>' + S.name + '</b> · <code>' + id + '</code> · ' + S.frames.length + ' frames, loop · ' + (S.tick ? 'loses ' + Math.round(S.tick * 100) + '% HP a turn' : S.skip ? 'loses the turn' : 'damage x' + S.atk);
    fig.appendChild(cp); stGrid.appendChild(fig);
    return { id: id, ctx: c.getContext('2d') };
  });
  function smallSprite(p, dir, f) { return cached('cS|' + p.id + dir + f, function () { return toCanvas(SE.renderCharacter(p, { size: 'S', pose: 'idle', dir: dir, frame: f })); }); }
  function smallStatus(id, dir, f) { return cached('sS|' + id + dir + f, function () { return toCanvas(SE.Status.render(id, { size: 'S', dir: dir, frame: f })); }); }
  function drawStatus(at) {
    stCells.forEach(function (sc) {
      var g = sc.ctx, fr = SE.Status.STATUS[sc.id].frames, f = frameIn(fr, at, true), fi = idleFrame(at);
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, g.canvas.width, g.canvas.height);
      stBodies.forEach(function (p, pi) {
        SE.Poses.DIRS.forEach(function (d, di) {
          var x = (pi * 4 + di) * 34 + 1;
          g.drawImage(sprite(p, 'L', 'idle', d, fi), x * 2, 2, 64, 96); g.drawImage(statusSprite(sc.id, d, f), x * 2, 2, 64, 96);
          g.drawImage(smallSprite(p, d, fi), (x + 4) * 2, 104, 48, 64); g.drawImage(smallStatus(sc.id, d, f), (x + 4) * 2, 104, 48, 64);
        });
      });
    });
  }
  K.loop(document.getElementById('status'), drawStatus, 300);

  /* ================= Battle: side view, party on the right, enemies on the left ================= */
  // HEAD: wall added above the stage while "Sheet effects" is on, so tall sheets (meteors, arrows from the sky, the fireball's
  // smoke) are not cut at the stage top; off, the stage is exactly as before
  var BW = 288, BH = 132, WALL = 44, HEAD_ON = 56, HEAD = 0;
  var bt = { sec: document.getElementById('battle'), cv: document.getElementById('btCv'), cap: document.getElementById('btCap'), menu: document.getElementById('btMenu'), order: document.getElementById('btOrder'), party: document.getElementById('btParty'), auto: document.getElementById('btAuto'), sheets: document.getElementById('btSheets'), btnNew: document.getElementById('btNew') };
  var btScene = document.createElement('canvas'); btScene.width = BW; btScene.height = BH;
  var PARTY = [
    { name: 'Farhan', p: SE.Rpg.applyClass(K.MASCOT, 'wizard'), hp: 100, spd: 12, attack: 'slash', skills: ['fireball', 'icespike', 'thunder'] },
    { name: 'Nova', p: SE.Rpg.applyClass(SE.presetById('nova'), 'warrior'), hp: 125, spd: 9, attack: 'slash', skills: ['heal'] },
    { name: 'Maya', p: SE.Rpg.applyClass(SE.presetById('maya'), 'archer'), hp: 95, spd: 14, attack: 'arrow', skills: ['poisonrain'] }
  ];
  var ENEMIES = [
    { name: 'Theo', p: SE.Rpg.applyClass(SE.presetById('theo'), 'warrior'), hp: 110, spd: 10, attack: 'slash', skills: ['thunder'] },
    { name: 'Zara', p: SE.Rpg.applyClass(SE.presetById('zara'), 'wizard'), hp: 90, spd: 11, attack: 'slash', skills: ['poisonrain', 'heal'] },
    { name: 'Ezra', p: SE.Rpg.applyClass(SE.presetById('ezra'), 'archer'), hp: 100, spd: 8, attack: 'arrow', skills: ['icespike'] }
  ];
  var SPOTS = { party: [[214, 80], [236, 102], [258, 124]], enemy: [[74, 80], [52, 102], [30, 124]] };
  var q = new URLSearchParams(location.search), seed = (+q.get('seed') >>> 0) || 7, B = null, run = null;
  // "Enemies": off (the default) the three heroes above; a foe roster (engine/foes.js, ?foes=<id>) fights instead, its foes
  // placed by SE.Foes.place and their own skills added to the battle's under "foe:<id>" (skill ids cannot hold ":"), so a
  // saved skill with the same id is neither replaced nor hidden; only those keys stay out of the party's menu
  var ROSTERS = SE.Foes ? SE.Foes.ROSTERS : [], FOE_SKILL = {}, roster = ROSTERS.filter(function (r) { return r.id === q.get('foes'); })[0] || null;
  (SE.Foes ? SE.Foes.SKILLS : []).forEach(function (S) { FOE_SKILL[S.id] = S; });
  bt.foes = document.getElementById('btFoes');
  if (bt.foes) {
    ROSTERS.forEach(function (r) { var o = document.createElement('option'); o.value = r.id; o.textContent = r.name; bt.foes.appendChild(o); });
    bt.foes.value = roster ? roster.id : '';
    bt.foes.addEventListener('change', function () { roster = ROSTERS.filter(function (r) { return r.id === bt.foes.value; })[0] || null; newBattle(); renderMenu(); if (btLoop) btLoop.redraw(); });
  }
  function battleSkills() { var m = allSkills(); if (roster) Object.keys(FOE_SKILL).forEach(function (id) { m['foe:' + id] = FOE_SKILL[id]; }); return m; }
  function foeKey(id) { return FOE_SKILL[id] ? 'foe:' + id : id; }
  bt.auto.checked = q.get('auto') !== '0' && !still;

  function newBattle() {
    var enemies = roster ? SE.Foes.units(roster.foes).map(function (e) { e.attack = foeKey(e.attack); e.skills = e.skills.map(foeKey); return e; }) : ENEMIES, foeAt = roster && SE.Foes.place(enemies.map(function (e) { return e.foe; }));
    // a phase-2 line-up starts its boss as phase 2 leaves it: phase-2 speed (round 1 already), lit, at its phase-2 HP share
    var p2 = roster && roster.phase === 2;
    if (p2) enemies.forEach(function (e) { var P = SE.Foes.PHASE2[e.foe.id]; if (P) e.spd = P.spd; });
    B = SE.Battle.create({ party: PARTY, enemies: enemies, skills: battleSkills(), seed: seed });
    if (p2) B.units.forEach(function (u) { var P = u.foe && SE.Foes.PHASE2[u.foe.id]; if (P) { u.hp = Math.round(u.maxHp * P.at); SE.Foes.enterPhase2(u); u.p2At = -1e9; } });
    B.units.forEach(function (u) { var s = u.foe ? foeAt[+u.key.slice(1)] : SPOTS[u.side][+u.key.slice(1)]; u.view = { p: u.p, x: s[0], y: s[1], dir: u.side === 'party' ? 'left' : 'right' }; if (u.foe) u.view.foe = u.foe; u.shown = u.hp; u.koAt = null; });
    run = { step: 'begin', at: btLoop ? btLoop.at : 0, numbers: [], sounds: [], banner: null, act: null };
    bt.cap.textContent = 'Battle ' + seed + ': ' + PARTY.map(function (p) { return p.name; }).join(', ') + ' against ' + enemies.map(function (p) { return p.name; }).join(', ') + '.';
    optIn();
    renderHud();
  }
  function battleSkillsChanged() { optIn(); renderMenu(); }
  // the opt-in presets of the original sheet effects (SE.Skills.OPTIN, and the ELYVANE ults cahaya and kebangkitan): with
  // "Sheet effects" on and their sheets loaded, warriors also know keris and wizards wayang; off, the battle has exactly its usual skills
  var OPT_CLASS = { warrior: ['keris', 'flashcut', 'cahaya'], wizard: ['wayang', 'meteor', 'blackhole', 'kebangkitan'], archer: ['arrowrain'] };
  var OPT = SE.Skills.OPTIN.concat(SE.Skills.ELYVANE);
  function optIn() {
    if (!B) return;
    var on = bt.sheets.checked && OPT.every(function (S) { return K.Sheet.get(SE.VfxSheet.DEMO[S.id]); });
    B.skills = battleSkills();
    if (on) OPT.forEach(function (S) { B.skills[S.id] = S; });
    B.units.forEach(function (u) {
      (u.p && OPT_CLASS[u.p.class] || []).forEach(function (id) {
        var i = u.skills.indexOf(id);
        if (on && i < 0) u.skills.push(id);
        if (!on && i >= 0) u.skills.splice(i, 1);
      });
    });
  }
  function unitName(k) { return SE.Battle.unit(B, k).name; }
  // a boss enters phase 2 (SE.Foes.phase2Due/enterPhase2) once the HP that took it there is shown: it finishes its hurt, plays
  // its transition (pose "phase2") and then its "_p2" poses; the next action (its own, after a tick) waits for the transition
  var P2T = SE.Foes ? SE.Foes.POSES.phase2.frames.reduce(function (s, x) { return s + x; }, 0) : 0;
  function phase2Check(now) { B.units.forEach(function (x) { if (SE.Foes.phase2Due(x)) { SE.Foes.enterPhase2(x); x.p2Pending = true; } }); if (now != null) phase2Shown(now); }
  function phase2Shown(at) {
    B.units.forEach(function (u) {
      if (!u.p2Pending || (run.act && run.step === 'act' && run.act.tg.some(function (T) { return T.u === u && T.applied < T.hitAt.length; }))) return;
      u.p2Pending = false; u.p2At = at + 480; run.hold = u.p2At + P2T + 150;
      run.numbers.push({ at: u.p2At, x: u.view.x, y: numY(u.view), text: 'PHASE 2', color: '#ffd86b', big: true });
      say2(u.name + ' enters phase 2: its crown lights up and it moves faster.');
    });
  }
  function say2(msg) { bt.cap.textContent = msg; }

  // drives the fight on the loop's clock: begin turn -> (ticks / skip) -> choose -> act -> next
  function advance(now) {
    if (run.step === 'begin') {
      var w = SE.Battle.winner(B);
      if (w) { run.step = 'over'; run.banner = { text: w === 'party' ? 'VICTORY' : 'DEFEAT', at: now, side: w }; say2((w === 'party' ? 'Victory' : 'Defeat') + ' in round ' + B.round + '.' + (bt.auto.checked ? ' A new battle starts in a moment.' : '')); renderHud(); return; }
      var r = SE.Battle.begin(B), u = SE.Battle.unit(B, r.unit);
      if (roster) phase2Check(now + 300);  // a burn or poison tick can take a boss to phase 2
      r.ticks.forEach(function (tk, i) { run.sounds.push({ at: now + i * 250, sound: SE.Status.STATUS[tk.status].sfx }); u.shown = Math.max(0, u.shown - tk.amount); run.numbers.push({ at: now + i * 250, x: u.view.x, y: numY(u.view), text: String(tk.amount), color: SE.Vfx.element(SE.Status.STATUS[tk.status].element).core }); });
      if (r.ko) u.koAt = now;
      run.wait = now + (r.ticks.length ? 650 : 0) + (r.skip ? 750 : 0);
      if (r.skip) run.sounds.push({ at: now + (r.ticks.length ? 300 : 0), sound: SE.Status.STATUS[r.skip].sfx });
      if (r.skip) run.numbers.push({ at: now + (r.ticks.length ? 300 : 0), x: u.view.x, y: numY(u.view), text: r.skip === 'freeze' ? 'FROZEN' : 'STUN', color: SE.Vfx.element(SE.Status.STATUS[r.skip].element).core });
      run.step = r.skip || r.ko ? 'done' : 'choose'; run.turn = r;
      if (r.skip) say2(u.name + ' is ' + (r.skip === 'freeze' ? 'frozen' : 'stunned') + ' and loses the turn.');
      renderHud();
    }
    // a boss's phase 2 started by a tick at its own turn start plays out before it acts (run.hold, as for the next turn)
    if (run.step === 'choose' && now >= run.wait && !(run.hold > now)) {
      var cu = SE.Battle.current(B);
      if (cu.side === 'enemy' || bt.auto.checked) { var a = SE.Battle.ai(B, cu.key); start(cu, a.skill, a.target, now); }
      else if (!run.menu) { run.menu = { unit: cu.key, stage: 'root' }; renderMenu(); }
    }
    if (run.step === 'act' && now >= run.act.t0 + run.act.end) run.step = 'done', run.wait = now + 250;
    if (run.step === 'done' && now >= run.wait && !(run.hold > now)) { SE.Battle.next(B); run.step = 'begin'; renderHud(); }
    if (run.step === 'over' && bt.auto.checked && now - run.banner.at > 3200) { seed = (seed % 9999) + 1; newBattle(); }
  }
  function start(u, skillId, targetKey, now) {
    run.menu = null; renderMenu();
    if (skillId === 'defend') { SE.Battle.act(B, u.key, 'defend'); run.step = 'done'; run.wait = now + 500; run.numbers.push({ at: now, x: u.view.x, y: numY(u.view), text: 'GUARD', color: '#f1e8dc' }); say2(u.name + ' defends: half damage until their next turn.'); renderHud(); return; }
    var S = B.skills[skillId], res = SE.Battle.act(B, u.key, skillId, targetKey), all = res.all || [res], t = SE.Battle.unit(B, res.target);
    if (roster) phase2Check(null);
    var tgs = all.map(function (r) { return SE.Battle.unit(B, r.target); });
    var A = new Action(S, u.view, res.all ? tgs.map(function (x) { return x.view; }) : t.view, res, -HEAD, B.units.filter(function (x) { return x.side !== u.side && SE.Battle.alive(x); }).map(function (x) { return x.view; })), shId = bt.sheets.checked && SE.VfxSheet.DEMO[S.id], sh = shId && K.Sheet.get(shId);
    if (sh) A.useSheet(sh);
    A.t0 = now; A.unit = u; A.tgt = t; A.tg = tgs.map(function (x, i) { return { u: x, res: all[i], applied: 0, hitAt: A.hitsOf(i) }; });
    A.sounds.forEach(function (x) { run.sounds.push({ at: now + x.at, sound: x.sound }); });
    run.act = A; run.step = 'act';
    A.strikes.forEach(function (k) {
      var r = all[k.target], v = tgs[k.target].view, n = r.parts.length;
      // a buff-only skill (heal of power 0: Kulit Batu, Raungan) shows its status once, not "+0" "+1"
      if (r.heal && !S.damage.power) { if (!k.hit && r.status) run.numbers.push({ at: now + k.at, x: v.x, y: numY(v), text: SE.Status.STATUS[r.status].name.toUpperCase(), color: numColor(S, false, true) }); return; }
      run.numbers.push({ at: now + k.at, x: v.x + (n > 1 ? (k.hit - 1) * (S.multiHit && r.crit ? 15 : 7) : 0), y: numY(v) - (k.hit % 2) * 4, text: (r.heal ? '+' : '') + r.parts[k.hit] + (r.crit && !r.heal ? '!' : ''), color: numColor(S, r.crit, r.heal), big: r.crit && !r.heal });
    });
    if (res.all) say2(u.name + ' uses ' + S.name + ': ' + all.map(function (r, i) { return tgs[i].name + ' ' + r.amount + (r.crit ? ' (critical)' : '') + (r.status ? ' ' + SE.Status.STATUS[r.status].name.toLowerCase() : '') + (r.ko ? ' knocked out' : ''); }).join(', ') + '.');
    else say2(u.name + ' uses ' + S.name + (t !== u ? ' on ' + t.name : '') + ': ' + (res.heal ? '+' : '') + res.amount + (res.heal ? ' HP' : ' damage') + (res.crit && !res.heal ? ' (critical)' : '') + (res.status ? ', ' + SE.Status.STATUS[res.status].name.toLowerCase() : '') + (res.ko ? ', ' + t.name + ' is knocked out' : '') + '.');
  }
  function drawBattle(at) {
    if (!B) return;
    advance(at);
    // due sounds play while the loop runs; ones left behind by a jump in time are dropped
    if (run.sounds.length) run.sounds = run.sounds.filter(function (e) { if (e.at > at) return true; if (at - e.at < 250 && btLoop && btLoop.playing) K.play(e.sound); return false; });
    var g = btScene.getContext('2d'), A = run.act && run.step === 'act' ? run.act : null, t = A ? at - A.t0 : 0, st = A ? A.state(t) : null;
    g.imageSmoothingEnabled = false;
    g.save(); g.translate(0, HEAD);
    background(g, BW, BH, WALL, HEAD);
    // hits that have landed lower the shown HP (each target of an area skill on its own hits)
    if (A) A.tg.forEach(function (T, i) {
      while (T.applied < st.hitsBy[i]) {
        var part = T.res.parts[T.applied++];
        T.u.shown = T.res.heal ? Math.min(T.u.maxHp, T.u.shown + part) : Math.max(0, T.u.shown - part);
        if (T.res.ko && T.applied === T.hitAt.length) T.u.koAt = at;
      }
    });
    if (roster) phase2Shown(at);
    // a foe that has blinked to its target stands in front of it
    var depth = function (u) { return A && A.unit === u && u.foe && st.casterY != null ? st.casterY + 0.5 : u.view.y; };
    var units = B.units.slice().sort(function (a, b) { return depth(a) - depth(b); }), banner = run.banner;
    var tgOf = function (u) { if (!A) return -1; for (var k = 0; k < A.tg.length; k++) if (A.tg[k].u === u) return k; return -1; };
    units.forEach(function (u, i) {
      var V = Object.assign({}, u.view, { pose: 'idle', frame: u.view.foe ? frameIn(SE.Foes.POSES.idle.frames, at + i * 370, true) : idleFrame(at, i), status: Object.keys(u.status) }), ti = tgOf(u), look = ti >= 0 ? A.targetLook(t, st, ti) : null;
      if (u.koAt != null && (ti < 0 || t >= A.tg[ti].hitAt[A.tg[ti].hitAt.length - 1])) { V.pose = 'ko'; V.frame = frameIn(SE.Poses.POSES.ko.frames, at - u.koAt); V.status = []; }
      else if (banner && banner.side === u.side) { V.pose = 'cheer'; V.frame = frameIn(SE.Poses.POSES.cheer.frames, at, true); }
      if (A && A.unit === u) { V.x = st.casterX; if (st.casterY != null) V.y = st.casterY; V.dir = st.dir; V.p = A.p; if (st.pose) { V.pose = st.pose; V.frame = st.frame; } }
      if (look) { if (look.pose && u.koAt == null) { V.pose = look.pose; V.frame = look.frame; } V.flash = look.flash; V.tint = look.tint; V.dx = look.dx; if (A.unit === u && st.pose) { V.pose = st.pose; V.frame = st.frame; } }
      if (u.foe && u.phase === 2 && u.p2At != null && at >= u.p2At) { V.phase = 2; if (V.pose === 'idle' && at - u.p2At < P2T) { V.pose = 'phase2'; V.frame = frameIn(SE.Foes.POSES.phase2.frames, at - u.p2At); } }
      if (u.defend && V.pose === 'idle') V.tint = ['#e8e4da', 0.18];
      drawUnit(g, V, at);
      // HP bar and status icons under the feet
      var bx = Math.round(u.view.x) - 11, by = u.view.y + 2, f = u.shown / u.maxHp;
      g.fillStyle = '#1d191e'; g.fillRect(bx - 1, by - 1, 24, 4);
      g.fillStyle = '#43384a'; g.fillRect(bx, by, 22, 2);
      g.fillStyle = f > 0.5 ? '#7fcf86' : f > 0.25 ? '#e8b04a' : '#e0704a'; g.fillRect(bx, by, Math.round(22 * f), 2);
      if (!u.foe) Object.keys(u.status).forEach(function (id, k) { g.drawImage(statusIcon(id), bx + 24 + k * 7, by - 3); });  // a foe's are above it
    });
    if (A) { A.drawGhosts(g, st); A.drawFx(g, st); }
    drawNumbers(g, run.numbers, at);
    run.numbers = run.numbers.filter(function (n) { return at - n.at < 900; });
    if (banner) { var z = 3, w2 = textW(banner.text, z); text(g, banner.text, (BW - w2) / 2, 52, z, banner.side === 'party' ? '#ffd86b' : '#e0704a', '#1d191e'); }
    g.restore();
    // turn order: a head per unit still to move this round, the current one raised with a gold mark
    var cur = SE.Battle.current(B), ox = 4;
    B.order.slice(B.turn).forEach(function (k, i) {
      var u = SE.Battle.unit(B, k); if (!SE.Battle.alive(u)) return;
      var y = i ? 3 : 1, mk = u.foe && foeMarks(u.foe);
      g.fillStyle = u.side === 'party' ? '#3f5a7a' : '#7a3a3a'; g.fillRect(ox - 1, y - 1, 20, 18);
      if (mk) g.drawImage(foeSprite(u.foe, 'idle', 0, u.phase === 2 && u.p2At != null && at >= u.p2At ? 2 : 1), u.foe.family === 'quadruped' || u.foe.family === 'serpent' ? mk.box.x + mk.box.w - 18 : mk.center.x - 9, mk.box.y, 18, 16, ox, y, 18, 16);  // its head: a beast's front end, else its top middle
      else g.drawImage(sprite(u.p, 'L', 'idle', 'down', 0), 6, 1, 18, 16, ox, y, 18, 16);
      if (u === cur && !banner) { g.fillStyle = '#e8b04a'; g.fillRect(ox - 1, y + 17, 20, 2); }
      ox += 22;
    });
    blit(bt.cv, btScene, st && st.shake);
  }

  // HUD (HTML): the party's HP and statuses, the turn order in words, and the action menu
  function renderHud() {
    if (!B) return;
    bt.party.innerHTML = '';
    B.units.forEach(function (u) {
      var li = document.createElement('li'), cur = SE.Battle.current(B) === u && run && run.step !== 'over';
      li.className = 'bt-unit ' + u.side + (cur ? ' is-turn' : '') + (u.hp ? '' : ' is-ko');
      li.innerHTML = '<b></b> <meter min="0"></meter> <span class="hp"></span> <span class="st"></span>';
      li.querySelector('b').textContent = u.name;
      var m = li.querySelector('meter'); m.max = u.maxHp; m.value = u.hp; m.low = u.maxHp * 0.26; m.high = u.maxHp * 0.51; m.optimum = u.maxHp;
      li.querySelector('.hp').textContent = u.hp + '/' + u.maxHp + (u.defend ? ' · guarding' : '');
      li.querySelector('.st').textContent = Object.keys(u.status).map(function (id) { return SE.Status.STATUS[id].name + ' ' + u.status[id]; }).join(', ');
      bt.party.appendChild(li);
    });
    bt.order.textContent = 'Round ' + B.round + ': ' + B.order.slice(B.turn).filter(function (k) { return SE.Battle.alive(SE.Battle.unit(B, k)); }).map(unitName).join(' → ');
  }
  function button(label, fn, cls) { var b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (cls) b.className = cls; b.addEventListener('click', fn); bt.menu.appendChild(b); return b; }
  function renderMenu() {
    bt.menu.innerHTML = '';
    var m = run && run.menu; bt.menu.hidden = !m;
    if (!m) return;
    var u = SE.Battle.unit(B, m.unit), go = function (skill, target) { if (!btLoop.playing) { btLoop.playing = true; btLoop.update(); } start(u, skill, target, btLoop.at); };
    var head = document.createElement('p'); head.className = 'bt-who'; head.textContent = u.name + "'s turn" + (m.stage === 'target' ? ': ' + B.skills[m.skill].name + ', pick a target' : m.stage === 'skill' ? ': pick a skill' : ''); bt.menu.appendChild(head);
    if (m.stage === 'root') {
      button('Attack', function () { m.stage = 'target'; m.skill = u.attack; renderMenu(); }, 'btn btn-sm');
      button('Skill', function () { m.stage = 'skill'; renderMenu(); }, 'btn btn-sm');
      button('Defend', function () { go('defend'); }, 'btn btn-sm');
    } else if (m.stage === 'skill') {
      Object.keys(B.skills).filter(function (id) { return id.indexOf('foe:') !== 0; }).forEach(function (id) { var S = B.skills[id]; button(S.name, function () { if (S.target === 'self') go(id, u.key); else if (S.area) go(id, null); else { m.stage = 'target'; m.skill = id; renderMenu(); } }); });
      button('Back', function () { m.stage = 'root'; renderMenu(); });
    } else {
      SE.Battle.targets(B, u, B.skills[m.skill]).forEach(function (t) { button(t.name + ' ' + t.hp + '/' + t.maxHp, function () { go(m.skill, t.key); }); });
      button('Back', function () { m.stage = 'root'; renderMenu(); });
    }
    var first = bt.menu.querySelector('button'); if (first && bt.sec.contains(document.activeElement)) first.focus();
  }
  bt.auto.addEventListener('change', function () { if (run && run.menu && bt.auto.checked) { run.menu = null; renderMenu(); } if (bt.auto.checked && !btLoop.playing) { btLoop.playing = true; btLoop.update(); } });
  // sheet effects are fetched the first time they are switched on (?sheets=1 starts with them)
  function sheetsOn() {
    HEAD = bt.sheets.checked ? HEAD_ON : 0; btScene.height = BH + HEAD; fitBt();
    if (bt.sheets.checked) K.Sheet.load(Object.keys(SE.VfxSheet.DEMO).map(function (k) { return SE.VfxSheet.DEMO[k]; })).then(function () { optIn(); renderMenu(); }).catch(function (e) { say2('Sheet effects did not load: ' + e.message); bt.sheets.checked = false; optIn(); renderMenu(); });
    else { optIn(); renderMenu(); }
  }
  bt.sheets.checked = q.get('sheets') === '1'; sheetsOn();
  bt.sheets.addEventListener('change', sheetsOn);
  bt.btnNew.addEventListener('click', function () { seed = (seed % 9999) + 1; newBattle(); if (btLoop) btLoop.redraw(); });
  var btLoop = null, btBtn = document.getElementById('btPlay');
  function fitBt() { if (fitCanvas(bt.cv, bt.sec.querySelector('.bt-stage'), BW, BH + HEAD, 4) && btLoop) btLoop.redraw(); }
  newBattle(); fitBt();
  btLoop = K.loop(bt.sec, drawBattle, 0);
  btLoop.onstate = function () { btBtn.textContent = btLoop.playing ? 'Pause' : 'Play'; };
  btBtn.addEventListener('click', function () { btLoop.playing = !btLoop.playing; btLoop.update(); });
  btLoop.update();
  window.addEventListener('resize', function () { fitEd(); fitBt(); });

  // test hook for QA and capture scripts: loops (set .at and redraw), the editor's preset and the battle state
  window.__rpgSkills = { editor: edLoop, battle: btLoop, preset: function () { return cur; }, action: function () { return edAction; }, fight: function () { return { B: B, run: run, seed: seed }; }, newBattle: function (s) { seed = s >>> 0 || 1; newBattle(); btLoop.redraw(); } };
})();
