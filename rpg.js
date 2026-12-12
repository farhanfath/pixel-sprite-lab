/* Pixel Sprite Lab: rpg.js, the RPG Kit page (rpg.html). The engine lives in skills/pixel-sprite-lab/engine/.
 * Moves are data (MOVES below) and effects come from the engine registry (SE.Vfx.EFFECTS): a new effect or move is one
 * entry, not changes across the page. Every animated canvas runs only while on screen and the tab is visible, starts
 * paused on a still frame under prefers-reduced-motion, and draws from cached sprite canvases. */
(function () {
  'use strict';
  var SE = window.SpriteEngine;
  var errBox = document.getElementById('err');
  function showErr(msg) { errBox.hidden = false; errBox.textContent = 'Error: ' + msg; }
  window.addEventListener('error', function (e) { showErr(e.message); });

  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DIRS = SE.Poses.DIRS, NEW_POSES = ['attack', 'hurt', 'jump', 'ko'];
  var MASCOT = {"name":"Farhan","id":"farhan","team":"farhan","teamName":"Farhan","accent":"#e8b04a","skin":"sawo","eye":"hitam","hair":{"style":"quiff","color":"hitam"},"top":{"style":"flannel","color":"#a3262c","color2":"#25212a","shirt":"#e8e4da","open":true,"sleeve":{"cover":0.55,"roll":true}},"bottom":{"style":"jeans","color":"#2b3042"},"shoes":{"style":"sneakers","color":"#eeeae2"},"acc":["watch","sling"],"colors":{"bag":"#5a5866"},"prop":"tablet","smile":true};  // copy of examples/farhan.json[0]; npm test checks they match

  /* Moves: pose to play, the frame event that triggers the effect, and what the effect does.
     projectile: flies from the event point to the dummy, then impact plays at the contact point.
     impact without projectile: plays at the event point (melee), on the dummy (at: 'target') or on the hero (at: 'self').
     incoming: the hero is hit by this effect when the pose starts (hurt, KO). weapon: layer used for the move.
     The element skills (fireball, icespike, thunder, poisonrain, heal) come from the engine registry SE.Rpg.skills, with
     their default element and how the target reacts (react). */
  var MOVES = {
    slash: { label: 'Slash', pose: 'attack', on: 'hit', impact: 'slash', melee: true },
    arrow: { label: 'Arrow', pose: 'attack', on: 'release', projectile: 'arrow', weapon: 'bow' }
  };
  SE.Rpg.skillList.forEach(function (id) { MOVES[id] = Object.assign({ label: SE.Rpg.skills[id].name }, SE.Rpg.skills[id]); });
  MOVES.explosion = { label: 'Explosion', pose: 'cast', on: 'release', impact: 'explosion', at: 'target' };
  MOVES.hurt = { label: 'Hurt', pose: 'hurt', incoming: 'slash' };
  MOVES.ko = { label: 'KO', pose: 'ko', incoming: 'explosion' };
  MOVES.jump = { label: 'Jump', pose: 'jump' };
  // picking a skill also picks its element; the element buttons can still recolour it
  function setMove(v) { state.move = v; if (MOVES[v].element) state.el = MOVES[v].element; }

  var state = { hero: 'farhan', cls: 'warrior', move: 'slash', el: 'fire' };
  (function () {
    var q = new URLSearchParams(location.search);
    if (q.get('char') && (q.get('char') === 'farhan' || SE.presetById(q.get('char')))) state.hero = q.get('char');
    if (q.get('class') === 'none' || SE.Rpg.classes[q.get('class')]) state.cls = q.get('class');
    setMove(MOVES[q.get('move')] ? q.get('move') : (SE.Rpg.classes[state.cls] ? SE.Rpg.classes[state.cls].skill : 'slash'));
    if (SE.Vfx.ELEMENTS[q.get('el')]) state.el = q.get('el');
    var foc = q.get('focus');
    if (foc && document.getElementById(foc)) Array.prototype.forEach.call(document.querySelectorAll('main > section'), function (s) { if (s.id !== foc) s.hidden = true; });
  })();

  /* ---------- presets and cached sprites ---------- */
  function basePreset(id) { return id === 'farhan' ? MASCOT : SE.presetById(id); }
  function heroPreset(cls, weapon) {
    var p = basePreset(state.hero);
    if (cls && cls !== 'none') p = SE.Rpg.applyClass(p, cls);
    if (weapon && p.weapon !== weapon) p = Object.assign({}, p, { weapon: weapon });
    return p;
  }
  function toCanvas(r) {
    var c = document.createElement('canvas'); c.width = r.w; c.height = r.h;
    var ctx = c.getContext('2d'), img = ctx.createImageData(r.w, r.h);
    img.data.set(r.data); ctx.putImageData(img, 0, 0);
    return c;
  }
  var cache = new Map();
  function cached(key, make) { var c = cache.get(key); if (!c) { c = make(); cache.set(key, c); } return c; }
  function keyOf(p) { return p.id + '/' + (p.class || '-') + '/' + (p.weapon || '-'); }
  function sprite(p, size, pose, dir, f) {
    return cached('c|' + keyOf(p) + '|' + size + pose + dir + f, function () { var r = SE.renderCharacter(p, { size: size, pose: pose, dir: dir, frame: f }); var c = toCanvas(r); c.events = r.events; return c; });
  }
  function fxSprite(fx, el, dir, f) {
    return cached('v|' + fx + el + dir + f, function () { var r = SE.Vfx.render(fx, { element: el, size: 'L', dir: dir, frame: f }); var c = toCanvas(r); c.meta = r; return c; });
  }
  function envSprite(id) { return cached('e|' + id, function () { return toCanvas(SE.Env.render(id, 0)); }); }
  function total(fr) { return fr.reduce(function (a, b) { return a + b; }, 0); }
  function frameIn(fr, t, loop) {
    if (loop) t = ((t % total(fr)) + total(fr)) % total(fr);
    for (var i = 0; i < fr.length; i++) { if (t < fr[i]) return i; t -= fr[i]; }
    return fr.length - 1;
  }

  /* ---------- animation loops: one per canvas, paused when off screen or hidden ---------- */
  function loop(el, draw, stillAt) {
    var L = { playing: !still, visible: false, at: stillAt || 0, raf: 0, last: 0, draw: draw };
    function running() { return L.playing && L.visible && !document.hidden; }
    function tick(now) {
      if (!running()) { L.raf = 0; return; }
      // the first rAF time can be earlier than the performance.now() update() took: never step the clock back
      try { L.at += Math.max(0, Math.min(100, now - L.last)); L.last = now; draw(L.at); }
      catch (e) { L.raf = 0; showErr((e && e.stack) || String(e)); return; }
      L.raf = requestAnimationFrame(tick);
    }
    L.update = function () { if (running() && !L.raf) { L.last = performance.now(); L.raf = requestAnimationFrame(tick); } if (L.onstate) L.onstate(); };
    L.redraw = function () { draw(L.at); };
    document.addEventListener('visibilitychange', L.update);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { L.visible = es[es.length - 1].isIntersecting; L.update(); }).observe(el);
    else L.visible = true;
    draw(L.at);
    return L;
  }

  /* ---------- sound: procedural SFX (engine/sfx.js), played from the same samples npm test checks. Off until the visitor
     turns it on (remembered in localStorage); the AudioContext is only made inside a click or key press, as browsers
     require, so nothing sounds before the visitor acts, autoplay included. Reduced motion does not mute. ---------- */
  var SND = 'pixel-sprite-lab.sound', snd = { on: false, ctx: null, out: null, buf: {}, n: 0 };
  try { snd.on = localStorage.getItem(SND) === 'on'; } catch (e) {}
  function audioStart() {
    if (!snd.ctx) {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      snd.ctx = new C(); snd.out = snd.ctx.createGain(); snd.out.gain.value = 0.35; snd.out.connect(snd.ctx.destination);
    }
    if (snd.ctx.state === 'suspended') snd.ctx.resume();
    return snd.ctx;
  }
  // a remembered "on" waits for the visitor's first click or key press
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (snd.on) audioStart(); }, true); });
  // force: the editor's test button plays even with sound off (the click is the visitor asking for it)
  function play(s, force) {
    if (!(snd.on || force) || !(force ? audioStart() : snd.ctx)) return;
    var k = JSON.stringify(s), b = snd.buf[k];
    if (!b) {
      if (++snd.n > 64) { snd.buf = {}; snd.n = 1; }  // the editor makes a new sound per edit: keep the cache small
      var d = SE.Sfx.synth(s); b = snd.ctx.createBuffer(1, d.length, SE.Sfx.RATE); b.getChannelData(0).set(d); snd.buf[k] = b;
    }
    var src = snd.ctx.createBufferSource(); src.buffer = b; src.connect(snd.out); src.start();
  }
  // a looping canvas: play the sounds whose time falls between the last frame drawn and this one, only while it plays
  function cue(c, t, list, L) {
    var p = c.t; c.t = t;
    if (!snd.on || !snd.ctx || !L || !L.playing) return;
    if (t < p) p = -1; else if (t - p > 250) return;
    list.forEach(function (e) { if (e.at > p && e.at <= t) play(e.sound); });
  }
  function soundSync() { Array.prototype.forEach.call(document.querySelectorAll('.snd-btn'), function (b) { b.textContent = snd.on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(snd.on)); }); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.snd-btn'); if (!b) return;
    snd.on = !snd.on; try { localStorage.setItem(SND, snd.on ? 'on' : 'off'); } catch (er) {}
    if (snd.on) audioStart(); soundSync();
  });
  soundSync();

  /* ---------- segmented buttons ---------- */
  function seg(el, items, get, set) {
    el.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = it[1]; b.dataset.v = it[0];
      b.addEventListener('click', function () { set(it[0]); syncAll(); });
      el.appendChild(b);
    });
    el._sync = function () { Array.prototype.forEach.call(el.children, function (b) { b.setAttribute('aria-pressed', String(String(get()) === b.dataset.v)); }); };
    segs.push(el);
  }
  var segs = [];

  /* ---------- facts ---------- */
  [[String(NEW_POSES.length), 'action poses'], [String(SE.Rpg.weaponList.length), 'weapons'], [String(SE.Rpg.classList.length), 'classes'], [String(SE.Vfx.list.length), 'effects'], [String(Object.keys(SE.Vfx.ELEMENTS).length), 'elements + any hex'], [String(SE.Status.list.length), 'status effects'], [String(SE.Skills.BUILTIN.length), 'skill presets']].forEach(function (f) {
    var li = document.createElement('li'); li.innerHTML = '<b>' + f[0] + '</b> ' + f[1]; document.getElementById('rpgFacts').appendChild(li);
  });

  /* ---------- arena ---------- */
  var AW = 192, AH = 72, AZ = 3, FOOT = 62, SPEED = 150, M = SE.METRICS.L;
  var arenaSec = document.getElementById('arena'), arenaCv = document.getElementById('arenaCv'), actx = arenaCv.getContext('2d');
  var scene = document.createElement('canvas'); scene.width = AW; scene.height = AH;
  var sx = scene.getContext('2d'), cap = document.getElementById('arenaCap');
  var selHero = document.getElementById('selHero');
  [MASCOT].concat(SE.PRESETS).forEach(function (p) { var o = document.createElement('option'); o.value = p.id; o.textContent = p.id === 'farhan' ? 'Farhan (mascot)' : p.name; selHero.appendChild(o); });
  selHero.addEventListener('change', function () { state.hero = selHero.value; syncAll(); });
  seg(document.getElementById('segClass'), [['none', 'none']].concat(SE.Rpg.classList.map(function (c) { return [c, c]; })), function () { return state.cls; },
    function (v) { state.cls = v; if (SE.Rpg.classes[v]) setMove(SE.Rpg.classes[v].skill); });
  seg(document.getElementById('segMove'), Object.keys(MOVES).map(function (m) { return [m, MOVES[m].label]; }), function () { return state.move; }, setMove);
  seg(document.getElementById('segEl'), Object.keys(SE.Vfx.ELEMENTS).map(function (e) { return [e, e]; }), function () { return state.el; }, function (v) { state.el = v; });

  var dummy = (function () {
    var cv = new SE.Canvas(16, 40);  // as tall as a 32x48 character's chest
    cv.def('wood', SE.PAL.env.kayuTua); cv.def('straw', SE.PAL.env.kayuMuda); cv.def('rope', '#7a5a3e'); cv.def('mark', SE.PAL.cloth.merah);
    cv.groundShadow(8, 38.3, 6, 1.4, 84);
    cv.commit(cv.mask().rect(7, 18, 2, 19), 'wood');
    cv.commit(cv.mask().rect(4, 36, 8, 2), 'wood');
    cv.commit(cv.mask().ell(8, 15, 5, 6.5), 'straw');
    cv.commit(cv.mask().ell(8, 5.5, 3.6, 3.6), 'straw');
    cv.hdots(4, 12, 11, 'rope', 2, true); cv.hdots(4, 12, 19, 'rope', 2, true);
    cv.dot(8, 15, 'mark', 3, true); cv.dot(7, 15, 'mark', 2, true); cv.dot(9, 15, 'mark', 2, true); cv.dot(8, 14, 'mark', 4, true); cv.dot(8, 16, 'mark', 2, true);
    var r = { w: 16, h: 40, data: cv.render() }, c = toCanvas(r), fl = toCanvas(r), fx = fl.getContext('2d');
    fx.globalCompositeOperation = 'source-atop'; fx.fillStyle = 'rgba(255,246,230,0.85)'; fx.fillRect(0, 0, 16, 40);
    c.flash = fl; c.box = SE.Atlas.opaqueBox(r.data, 16, 40);
    return c;
  })();
  // a sprite washed with a colour (frozen, poisoned, healing glow), cached on the sprite itself
  function tinted(src, hex, a) {
    var t = src.tints || (src.tints = {}), key = hex + a;
    if (!t[key]) {
      var c = document.createElement('canvas'), g = c.getContext('2d'), rgb = SE.color.hex2rgb(hex);
      c.width = src.width; c.height = src.height; g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(' + rgb.join(',') + ',' + a + ')'; g.fillRect(0, 0, c.width, c.height);
      t[key] = c;
    }
    return t[key];
  }

  // timeline for the current hero/class/move, rebuilt when a control changes
  var plan = null;
  function makePlan() {
    var mv = MOVES[state.move], p = heroPreset(state.cls, mv.weapon), PD = SE.Poses.POSES[mv.pose];
    var P = { mv: mv, p: p, pose: mv.pose, fr: PD.frames, me: { x: 36, y: FOOT }, start: 600 };
    P.dummy = { x: mv.melee ? P.me.x + 30 : 150, y: FOOT };
    P.ox = P.me.x - M.cx; P.oy = P.me.y - (M.footY + 1);
    P.end = P.start + total(P.fr);
    var t = P.start;
    P.fr.forEach(function (d, i) {
      sprite(p, 'L', mv.pose, 'right', i).events.forEach(function (e) { if (e.type === mv.on) { P.at = t; P.spawn = { x: P.ox + e.x, y: P.oy + e.y }; } });
      if (PD.air && PD.air[0] === i) P.airFrom = t;
      if (PD.air && PD.air[PD.air.length - 1] === i) P.airTo = t + d;
      t += d;
    });
    var db = dummy.box, dLeft = P.dummy.x - 8 + db.x;
    P.hitAt = null; P.react = mv.react || 'hit';
    if (mv.projectile) {
      var E = SE.Vfx.EFFECTS[mv.projectile], pr = fxSprite(mv.projectile, state.el, 'right', 0).meta, hb = pr.hitbox;
      P.hitX = dLeft - (hb.x + hb.w - pr.anchor.x);  // projectile anchor x when its hitbox front reaches the dummy
      P.hitAt = P.at + (P.hitX - P.spawn.x) / SPEED * 1000;
      P.projMs = total(E.frames);
      if (mv.impact) P.boom = { fx: mv.impact, x: dLeft + 1, y: P.spawn.y, at: P.hitAt };
    } else if (mv.impact && mv.at) {
      // ground effects stand on the target's (heal: the hero's) foot point, others are centred on the dummy
      var BE = SE.Vfx.EFFECTS[mv.impact], self = mv.at === 'self', bAt = P.at + (self ? 0 : 160);
      P.boom = { fx: mv.impact, x: self ? P.me.x : P.dummy.x, y: BE.ground ? (self ? P.me.y : FOOT - 2) : P.dummy.y - 22, at: bAt };
      // the effect's own impact/tick frames time the reaction; an effect without events hits as it starts
      P.hits = []; var tt = bAt;
      BE.frames.forEach(function (d, i) { if (fxSprite(mv.impact, state.el, 'right', i).meta.events.length) P.hits.push(tt); tt += d; });
      P.hitAt = P.hits.length ? P.hits[0] : bAt;
    }
    else if (mv.impact) { P.hitAt = P.at; P.boom = { fx: mv.impact, x: P.spawn.x, y: P.spawn.y, at: P.at }; }
    if (!P.hits) P.hits = P.hitAt != null ? [P.hitAt] : [];
    if (mv.incoming) P.incoming = { fx: mv.incoming, x: P.me.x + 2, y: P.me.y - 22, at: P.start - 40 };
    P.boomEnd = P.boom ? P.boom.at + total(SE.Vfx.EFFECTS[P.boom.fx].frames) : 0;
    // sounds: a cast takes the picked element's kit, an attack the slash or arrow kit; hurt and KO hear what hits them
    var kit = mv.pose === 'attack' ? SE.Sfx.kitFor({ pose: 'attack', weapon: mv.weapon, projectile: mv.projectile }) : mv.pose === 'cast' ? SE.Sfx.kitFor({ element: state.el, pose: 'cast', projectile: mv.projectile }) : {};
    P.sounds = [];
    if (kit.cast) P.sounds.push({ at: P.start, sound: kit.cast });
    if (kit.travel) P.sounds.push({ at: P.at, sound: kit.travel });
    if (kit.impact) P.hits.forEach(function (h) { P.sounds.push({ at: h, sound: kit.impact }); });
    if (mv.incoming) P.sounds.push({ at: P.start, sound: SE.Sfx.KITS[mv.incoming === 'slash' ? 'slash' : 'fire'].impact });
    P.cycle = Math.max(P.end + (PD.hold ? 1400 : 600), (P.hitAt || 0) + 600, P.boomEnd + 600);
    // still frame for reduced motion: the moment the effect is most visible
    P.stillAt = P.hitAt != null ? (mv.projectile ? (P.at + P.hitAt) / 2 : P.hitAt + 60) : P.start + total(P.fr.slice(0, Math.min(2, P.fr.length - 1)));
    return P;
  }
  /* how the dummy reacts, in the picked element's colours: hit = knocked back with a white flash, freeze = white then
     frozen in the element colour, shock = flickers and jitters, poison = tinted and twitching on every tick.
     heal changes the hero instead (drawArena). -> { dx, flash, tint: [hex, alpha] } */
  function reaction(t) {
    var P = plan, since = P.hitAt != null ? t - P.hitAt : -1, r = { dx: 0 }, E = SE.Vfx.element(state.el), tick = -1;
    if (since < 0) return r;
    P.hits.forEach(function (h) { if (t >= h) tick = t - h; });
    if (P.react === 'freeze') { if (since < 900) { r.flash = since < 90; r.tint = [E.base, 0.6]; r.dx = since < 140 ? [1, -1][Math.floor(since / 70)] : 0; } }
    else if (P.react === 'shock') { if (since < 520) { var q = Math.floor(since / 50); r.flash = q % 2 === 0; r.tint = [E.base, 0.6]; r.dx = [2, -2, 1, -1, 2, -1, 1, -2, 1, -1, 0][q] || 0; } }
    else if (P.react === 'poison') { if (t < P.boomEnd + 300) { r.tint = [E.base, 0.5]; r.dx = tick >= 0 && tick < 140 ? [1, -1][Math.floor(tick / 70)] : 0; } }
    else if (P.react === 'hit' && since < 420) { r.flash = since < 120; r.dx = [3, -2, 2, -1, 1, 0][Math.floor(since / 70)]; }
    return r;
  }
  function drawFx(fx, x, y, since, dir) {
    var fr = SE.Vfx.EFFECTS[fx].frames; if (since < 0 || since >= total(fr)) return;
    var s = fxSprite(fx, state.el, dir || 'right', frameIn(fr, since));
    sx.drawImage(s, Math.round(x - s.meta.anchor.x), Math.round(y - s.meta.anchor.y));
  }
  function drawArena(at) {
    var P = plan, t = at % P.cycle;
    cue(arenaCue, t, P.sounds, arenaLoop);
    sx.imageSmoothingEnabled = false;
    for (var tx = 0; tx < AW; tx += 16) { sx.drawImage(envSprite('wall'), tx, 0); for (var ty = 32; ty < AH; ty += 16) sx.drawImage(envSprite('floor_wood_a'), tx, ty); }
    sx.fillStyle = 'rgba(40,24,40,0.22)'; sx.fillRect(0, 32, AW, 3);
    // hero: idle, the one-shot pose, then idle again (ko holds its last frame until the cycle restarts)
    var inPose = t >= P.start && (t < P.end || SE.Poses.POSES[P.pose].hold);
    var spr = inPose ? sprite(P.p, 'L', P.pose, 'right', frameIn(P.fr, t - P.start)) : sprite(P.p, 'L', 'idle', 'right', frameIn(SE.Poses.POSES.idle.frames, t, true));
    var lift = P.airFrom != null && t >= P.airFrom && t < P.airTo ? Math.round(Math.sin((t - P.airFrom) / (P.airTo - P.airFrom) * Math.PI) * 14) : 0;
    if (lift) { sx.fillStyle = 'rgba(46,28,42,0.33)'; sx.fillRect(P.me.x - 7, P.me.y - 1, 14, 2); }
    if (P.react === 'heal' && P.boom && t >= P.boom.at && t < P.boomEnd) { var HE = SE.Vfx.element(state.el), on = Math.floor((t - P.boom.at) / 90) % 2; spr = tinted(spr, on ? HE.core : HE.base, on ? 0.3 : 0.4); }
    sx.drawImage(spr, P.ox, P.oy - lift);
    // dummy: reacts to the move (see reaction)
    var rc = reaction(t), img = rc.flash ? dummy.flash : rc.tint ? tinted(dummy, rc.tint[0], rc.tint[1]) : dummy;
    sx.drawImage(img, P.dummy.x - 8 + rc.dx, P.dummy.y - 40);
    if (P.mv.projectile && t >= P.at && t < P.hitAt) {
      var pr = fxSprite(P.mv.projectile, state.el, 'right', frameIn(SE.Vfx.EFFECTS[P.mv.projectile].frames, t - P.at, true));
      sx.drawImage(pr, Math.round(P.spawn.x + (t - P.at) / 1000 * SPEED - pr.meta.anchor.x), P.spawn.y - pr.meta.anchor.y);
    }
    if (P.boom) drawFx(P.boom.fx, P.boom.x, P.boom.y, t - P.boom.at);
    if (P.incoming) drawFx(P.incoming.fx, P.incoming.x, P.incoming.y, t - P.incoming.at, 'left');
    actx.imageSmoothingEnabled = false;
    actx.drawImage(scene, 0, 0, AW * AZ, AH * AZ);
  }
  var arenaCue = { t: 0 }, arenaLoop = null, arenaBtn = document.getElementById('arenaPlay');
  arenaBtn.addEventListener('click', function () { arenaLoop.playing = !arenaLoop.playing; arenaLoop.update(); });
  function fitArena() {
    var box = arenaSec, cs = getComputedStyle(box), w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var z = Math.max(1, Math.min(4, Math.floor((w - 4) / AW)));
    if (z !== AZ || arenaCv.width !== AW * z) { AZ = z; arenaCv.width = AW * z; arenaCv.height = AH * z; if (arenaLoop) arenaLoop.redraw(); }
  }

  /* ---------- classes: each class on the mascot and one other character, idle then attack ---------- */
  var OTHER = 'nova', classCells = [];
  document.getElementById('otherName').textContent = SE.presetById(OTHER).name;
  SE.Rpg.classList.forEach(function (cls) {
    var C = SE.Rpg.classes[cls], fig = document.createElement('figure'), c = document.createElement('canvas');
    c.width = 4 * 40 * 2; c.height = 52 * 2;
    fig.innerHTML = '<figcaption><b>' + C.name + '</b> · <code>' + cls + '</code> · ' + C.weapon + ', ' + C.gear.join(', ') + ' · skill ' + C.skill + '</figcaption>';
    fig.insertBefore(c, fig.firstChild); c.setAttribute('role', 'img'); c.setAttribute('aria-label', C.name + ' class on two characters, idle and attacking');
    document.getElementById('classGrid').appendChild(fig);
    classCells.push({ ctx: c.getContext('2d'), ps: [SE.Rpg.applyClass(MASCOT, cls), SE.Rpg.applyClass(SE.presetById(OTHER), cls)] });
  });
  function drawClasses(at) {
    var A = SE.Poses.POSES.attack.frames, cyc = 1400 + total(A), t = at % cyc;
    classCells.forEach(function (cc, ci) {
      var g = cc.ctx; g.imageSmoothingEnabled = false; g.clearRect(0, 0, 320, 104);
      var tt = (t + ci * 300) % cyc, atk = tt >= 1400, f = atk ? frameIn(A, tt - 1400) : frameIn(SE.Poses.POSES.idle.frames, tt, true);
      cc.ps.forEach(function (p, pi) {
        ['down', 'right'].forEach(function (d, di) {
          var s = sprite(p, 'L', atk ? 'attack' : 'idle', d, f), x = (pi * 2 + di) * 40 + 4;
          g.drawImage(s, x * 2, 4 * 2 - 0, 32 * 2, 48 * 2);
        });
      });
    });
  }

  /* ---------- action poses for the arena's hero ---------- */
  var poseGrid = document.getElementById('poseGrid'), poseCells = NEW_POSES.map(function (pose) {
    var fig = document.createElement('figure'), c = document.createElement('canvas');
    c.width = 4 * 36 * 2; c.height = 54 * 2; c.setAttribute('role', 'img'); c.setAttribute('aria-label', pose + ' pose in four directions');
    var PD = SE.Poses.POSES[pose];
    fig.appendChild(c);
    var cap2 = document.createElement('figcaption');
    cap2.innerHTML = '<b>' + pose + '</b> · ' + PD.frames.length + ' frames · ' + PD.frames.join(', ') + ' ms' + (pose === 'attack' ? ' · <code>hit</code> on frame 3' : pose === 'jump' ? ' · <code>takeoff</code>, <code>land</code>' : pose === 'ko' ? ' · holds' : '');
    fig.appendChild(cap2); poseGrid.appendChild(fig);
    return { pose: pose, ctx: c.getContext('2d') };
  });
  function drawPoses(at) {
    var p = heroPreset(state.cls);
    poseCells.forEach(function (pc) {
      var PD = SE.Poses.POSES[pc.pose], cyc = total(PD.frames) + (PD.hold ? 900 : 500), t = at % cyc, f = frameIn(PD.frames, t), g = pc.ctx;
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, 288, 108);
      DIRS.forEach(function (d, i) {
        var lift = PD.air && PD.air.indexOf(f) >= 0 ? (f === PD.air[0] ? 3 : 5) : 0;
        g.drawImage(sprite(p, 'L', pc.pose, d, f), (i * 36 + 2) * 2, (6 - lift) * 2, 64, 96);
      });
    });
  }

  /* ---------- effects gallery: every registered effect in every element ---------- */
  var fxGrid = document.getElementById('fxGrid'), fxCells = SE.Vfx.list.map(function (fx) {
    var E = SE.Vfx.EFFECTS[fx], fig = document.createElement('figure'), c = document.createElement('canvas'), els = Object.keys(SE.Vfx.ELEMENTS), s = E.size.L, h = E.h ? E.h.L : s;
    c.width = els.length * (s + 4) * 2; c.height = (h + 4) * 2; c.setAttribute('role', 'img'); c.setAttribute('aria-label', fx + ' effect in ' + els.join(', '));
    fig.appendChild(c);
    var cp = document.createElement('figcaption');
    var evs = E.frames.map(function (_, f) { return fxSprite(fx, 'fire', 'right', f).meta.events.map(function (e) { return e.type + ' ' + (f + 1); }).join(''); }).filter(Boolean);
    cp.innerHTML = '<b>' + fx + '</b> · ' + E.frames.length + ' frames · ' + (E.loop ? 'loop' : 'one-shot') + (E.dirs ? ' · 4 directions' : '') + (E.projectile ? ' · projectile' : '') + (E.ground ? ' · on the ground' : '') + (evs.length ? ' · <code>' + evs.join('</code>, <code>') + '</code>' : '');
    fig.appendChild(cp); fxGrid.appendChild(fig);
    return { fx: fx, ctx: c.getContext('2d'), els: els, s: s, h: h };
  });
  function drawFxGrid(at) {
    fxCells.forEach(function (fc) {
      var E = SE.Vfx.EFFECTS[fc.fx], g = fc.ctx, cyc = total(E.frames) + (E.loop ? 0 : 300), f = frameIn(E.frames, at % cyc, E.loop);
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, g.canvas.width, g.canvas.height);
      fc.els.forEach(function (el, i) { g.drawImage(fxSprite(fc.fx, el, 'right', f), (i * (fc.s + 4) + 2) * 2, 4, fc.s * 2, fc.h * 2); });
    });
  }

  /* ---------- manifest sample: the hero's attack_right as exported ---------- */
  function sample() {
    var p = heroPreset(state.cls), row = SE.Poses.list.indexOf('attack') * DIRS.length + DIRS.indexOf('right');
    var a = SE.Atlas.buildAnimation(p, 'L', 'attack', 'right', row).anim;
    var ch = {}; ch[p.id] = { name: p.name, class: p.class, weapon: p.weapon, sizes: { '32x48': { animations: { attack_right: a, ko_right: { pose: 'ko', dir: 'right', loop: false, hold: true, frames: '…' } } } } };
    document.getElementById('useSample').textContent = JSON.stringify({ format: 'pixel-sprite-atlas', version: 1, minorVersion: 3, characters: ch }, function (k, v) { return v === undefined ? undefined : v; }, 1)
      .replace(/\{\n\s+"x": (\d+),\n\s+"y": (\d+),\n\s+"w": (\d+),\n\s+"h": (\d+),\n\s+"duration": (\d+)\n\s+\}/g, '{ "x": $1, "y": $2, "w": $3, "h": $4, "duration": $5 }')
      .replace(/\{\n\s+"type": "(\w+)",\n\s+"x": (\d+),\n\s+"y": (\d+)\n\s+\}/g, '{ "type": "$1", "x": $2, "y": $3 }');
  }

  /* ---------- wiring ---------- */
  function syncAll() {
    segs.forEach(function (s) { s._sync(); });
    selHero.value = state.hero;
    plan = makePlan();
    var mv = MOVES[state.move], p = plan.p;
    cap.textContent = p.name + (p.class ? ' · ' + p.class : '') + (p.weapon ? ' · ' + p.weapon : '') + ' · ' + mv.label + (mv.element ? ' · ' + state.el : '') + ' (' + mv.pose + (mv.on ? ', effect on the "' + mv.on + '" frame' : '') + ')' + (mv.weapon && !(p.class && SE.Rpg.classes[p.class].weapon === mv.weapon) ? ' · bow lent for this move' : '');
    if (arenaLoop) { if (still) arenaLoop.at = plan.stillAt; arenaLoop.redraw(); }
    if (poseLoop) poseLoop.redraw();
    sample();
  }
  plan = makePlan();
  var poseLoop = null;
  syncAll();
  fitArena();
  arenaLoop = loop(arenaSec, drawArena, plan.stillAt);
  arenaLoop.onstate = function () { arenaBtn.textContent = arenaLoop.playing ? 'Pause' : 'Play'; };
  arenaLoop.update();
  loop(document.getElementById('classes'), drawClasses, 1400 + 200);
  poseLoop = loop(document.getElementById('poses'), drawPoses, 260);
  loop(document.getElementById('effects'), drawFxGrid, 130);
  window.addEventListener('resize', fitArena);
  // shared with rpg-skills.js (Skill Editor, status gallery, battle): same sprite caches and the same loop rules
  window.RpgKit = { SE: SE, MASCOT: MASCOT, still: still, showErr: showErr, sprite: sprite, fxSprite: fxSprite, toCanvas: toCanvas, cached: cached, loop: loop, frameIn: frameIn, total: total, tinted: tinted, envSprite: envSprite, dummy: dummy, play: play, cue: cue };
  window.__rpgReady = true;
  window.__rpg = { arena: arenaLoop, plan: function () { return plan; } };  // test hook: QA and screenshot scripts set arena.at and redraw
})();
