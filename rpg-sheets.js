/* Pixel Sprite Lab: rpg-sheets.js, the sheet effects on the RPG Kit page (rpg.html): a gallery of our original effects
 * (fx-forge.mjs; the fireball blast next to the pixelfx sheet it is measured against, the keris and wayang ones alone), a
 * gallery of the effects rendered from pixelfx (engine/vfx-sheet.js, skills/pixel-sprite-lab/fx-sheets/), each next to the
 * engine effect it can stand in for, and the drawing helper the battle uses when "Sheet effects" is ticked. Nothing here loads
 * with the page: the sheets are fetched when a gallery comes near the screen or the battle asks for them. Runs after rpg.js. */
(function () {
  'use strict';
  var K = window.RpgKit, SE = K.SE, VS = SE.VfxSheet, STEP = Math.round(1000 / VS.FPS), got = {};

  // draws frame f of a loaded sheet with its pivot on (x, y); left = mirrored (sheets face right); add = additive blend
  function draw(g, sh, f, x, y, left, add) {
    var px = VS.info(sh.json), r = sh.json.frames[f].frame, ax = left ? r.w - px.pivot[0] : px.pivot[0];
    g.save();
    if (add) g.globalCompositeOperation = 'lighter';
    if (left) { g.translate(Math.round(x + ax), Math.round(y - px.pivot[1])); g.scale(-1, 1); g.drawImage(sh.img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); }
    else g.drawImage(sh.img, r.x, r.y, r.w, r.h, Math.round(x - ax), Math.round(y - px.pivot[1]), r.w, r.h);
    g.restore();
  }
  function firstHit(sh) { var e = VS.events(sh.json); return e.length ? e[0].frame : 0; }
  function load(ids) {
    return Promise.all(ids.map(function (id) { return VS.load(id).then(function (s) { got[id] = s; return s; }); }));
  }
  K.Sheet = { STEP: STEP, draw: draw, firstHit: firstHit, load: load, get: function (id) { return got[id] || null; } };

  /* ---------- gallery ---------- */
  var sec = document.getElementById('sheets'), grid = document.getElementById('sheetGrid'), note = document.getElementById('sheetNote'), Z = 2, GAP = 12;
  var view = { add: false }, cells = [];
  var segB = document.getElementById('segBlend');
  [['mix', 'Mix'], ['add', 'Add (glow)']].forEach(function (b) {
    var el = document.createElement('button'); el.type = 'button'; el.textContent = b[1]; el.dataset.v = b[0];
    el.addEventListener('click', function () { view.add = b[0] === 'add'; sync(); if (gl) gl.redraw(); });
    segB.appendChild(el);
  });
  function sync() { Array.prototype.forEach.call(segB.children, function (el) { el.setAttribute('aria-pressed', String((el.dataset.v === 'add') === view.add)); }); }
  sync();

  function swatches(el) { return VS.ramp(el).map(function (h) { return '<i class="sw" style="background:' + h + '" title="' + h + '"></i>'; }).join(''); }
  function build() {
    VS.pixelfx.forEach(function (id) {
      var R = VS.SHEETS[id], sh = got[id], px = VS.info(sh.json), sl = sh.json.meta.spriteLab, fw = px.frameSize[0], fh = px.frameSize[1];
      var S = R.skill && SE.Skills.byId(R.skill), EF = S && S.effect && SE.Vfx.EFFECTS[S.effect.id], ew = EF ? EF.size.L : 0, eh = EF ? (EF.h ? EF.h.L : ew) : 0;
      var W = fw + (EF ? GAP + Math.max(ew, 24) : 0), H = Math.max(fh, eh + 8);
      var fig = document.createElement('figure'), c = document.createElement('canvas');
      c.width = W * Z; c.height = H * Z;
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', id + ' sheet effect' + (EF ? ' beside the engine ' + S.effect.id + ' effect it can replace' : '') + ', at a training dummy');
      fig.appendChild(c);
      var ev = VS.events(sh.json).map(function (e) { return e.type + ' ' + (e.frame + 1); }), cp = document.createElement('figcaption');
      cp.innerHTML = '<b>' + id + '</b> · ' + px.frames + ' frames · ' + px.fps + ' fps · one-shot · ' + fw + 'x' + fh + ' · <code>' + ev.join('</code>, <code>') + '</code><br>' +
        '<span class="ramp">' + swatches(R.element) + '</span> ' + R.element + (S ? ' · for <code>' + S.id + '</code> (right: the engine\'s <code>' + S.effect.id + '</code>)' : '') +
        ' · suggests hit-stop ' + sl.hitStop + ' ms, shake ' + sl.shake.amp + '/' + sl.shake.ms + ' ms<br>' + R.why + '. From pixelfx <code>' + R.src + '</code>.';
      fig.appendChild(cp); grid.appendChild(fig);
      // line the engine effect's first hit up with the sheet's (the preset's effect frame ms time it, as in a skill)
      var eHit = 0, eFr = S && S.effect ? S.effect.frames : null;
      if (eFr) { var evf = SE.Skills.eventFrames(S.effect.id), k = evf.indexOf(true); for (var i = 0; i < Math.max(0, k); i++) eHit += eFr[i]; }
      cells.push({ id: id, R: R, sh: sh, g: c.getContext('2d'), W: W, H: H, fw: fw, fh: fh, S: S, EF: EF, ew: ew, eh: eh, eFr: eFr, eHit: eHit, len: px.frames * STEP, hit: firstHit(sh) * STEP });
    });
  }
  function drawGrid(at) {
    cells.forEach(function (C) {
      var g = C.g, px = VS.info(C.sh.json), cyc = C.len + 700, t = K.still ? C.hit + STEP : at % cyc, f = Math.floor(t / STEP);
      g.setTransform(Z, 0, 0, Z, 0, 0); g.imageSmoothingEnabled = false;
      g.fillStyle = '#1d191e'; g.fillRect(0, 0, C.W, C.H);
      var ground = C.R.at !== 'contact', fy = ground ? px.pivot[1] : px.pivot[1] + 22, ex = C.fw + GAP + Math.max(C.ew, 24) / 2;
      g.fillStyle = '#2b2530'; g.fillRect(0, fy, C.W, C.H - fy);
      g.drawImage(K.dummy, Math.round((ground ? px.pivot[0] : px.pivot[0] + 10) - 8), fy - 40);
      if (C.EF) g.drawImage(K.dummy, Math.round(ex - 8), fy - 40);
      if (f < px.frames) draw(g, C.sh, f, px.pivot[0], px.pivot[1], false, view.add);
      if (C.EF) {
        var u = t - (C.hit - C.eHit);
        if (u >= 0 && u < K.total(C.eFr)) {
          var s = K.fxSprite(C.S.effect.id, C.S.element, 'right', K.frameIn(C.eFr, u)), m = s.meta;
          g.drawImage(s, Math.round(ex - m.anchor.x), Math.round((C.EF.ground ? fy : fy - 22) - m.anchor.y));
        }
      }
    });
  }
  var gl = null;
  function start() {
    if (start.done) return; start.done = true;
    note.textContent = 'Loading ' + VS.pixelfx.length + ' sheets…';
    load(VS.pixelfx).then(function () { build(); note.textContent = ''; gl = K.loop(sec, drawGrid, 0); window.__rpgSheets.gallery = gl; })
      .catch(function (e) { start.done = false; note.textContent = 'Could not load the sheets: ' + e.message; });
  }
  window.__rpgSheets = { gallery: null, own: null };  // test hook: QA and capture scripts set gallery.at and redraw once the sheets are in
  function whenNear(el, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(); } }, { rootMargin: '300px' });
    io.observe(el);
  }
  whenNear(sec, start);

  /* ---------- original effects: ours beside the pixelfx sheet it is measured against, or alone, at a dummy, first hits together ---------- */
  var osec = document.getElementById('ownfx'), ogrid = document.getElementById('ownGrid'), onote = document.getElementById('ownNote'), ocells = [], ogl = null;
  // the skill variants are these same frames in another colour: neither shown nor downloaded here
  var OWN = VS.own.filter(function (id) { return !VS.SHEETS[id].variant; });
  var segOB = document.getElementById('segOwnBlend');
  [['mix', 'Mix'], ['add', 'Add (glow)']].forEach(function (b) {
    var el = document.createElement('button'); el.type = 'button'; el.textContent = b[1]; el.dataset.v = b[0];
    el.addEventListener('click', function () { view.add = b[0] === 'add'; sync(); osync(); if (gl) gl.redraw(); if (ogl) ogl.redraw(); });
    segOB.appendChild(el);
  });
  function osync() { Array.prototype.forEach.call(segOB.children, function (el) { el.setAttribute('aria-pressed', String((el.dataset.v === 'add') === view.add)); }); }
  osync();
  // what the preset adds around the sheet: area (every foe, staggered or once on their middle), repeated hits, moves
  function staging(S, R) {
    return (S.area ? ' · every ' + (S.target === 'ally' ? 'ally' : 'foe') + ', ' + (R.at === 'group' ? 'once on their middle' : 'one sheet each, ' + S.area.stagger + ' ms apart') : '') +
      (S.multiHit ? ' · ' + S.multiHit.count + ' hits ' + S.multiHit.every + ' ms apart' : '') +
      (S.moves ? ' · moves: ' + S.moves.map(function (m) { return m.who + ' ' + m.do; }).join(', ') : '') + (S.projectile && S.projectile.path ? ' · shot ' + S.projectile.path : '');
  }
  function obuild() {
    OWN.forEach(function (id) {
      var R = VS.SHEETS[id], S = R.skill && SE.Skills.byId(R.skill), base = R.at === 'contact' ? 22 : 0, ids = R.vs ? [R.vs, id] : [id], parts = ids.map(function (k) { return { id: k, sh: got[k], px: VS.info(got[k].json) }; });
      var x = 14, G = 0, H = 0, hit = 0;
      parts.forEach(function (P) { P.x = x + P.px.pivot[0]; x += P.px.frameSize[0] + GAP; G = Math.max(G, P.px.pivot[1] + base); P.hit = firstHit(P.sh) * STEP; hit = Math.max(hit, P.hit); });
      parts.forEach(function (P) { H = Math.max(H, G - base - P.px.pivot[1] + P.px.frameSize[1], G + 8); P.off = hit - P.hit; P.len = P.px.frames * STEP; });
      var W = x - GAP + 14, fig = document.createElement('figure'), c = document.createElement('canvas'), sh = got[id], px = VS.info(sh.json), sl = sh.json.meta.spriteLab;
      c.width = W * Z; c.height = H * Z;
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', R.vs ? 'left: the pixelfx ' + R.vs + ' sheet, right: our ' + id + ', at training dummies' : 'our ' + id + ' effect at a training dummy');
      fig.appendChild(c);
      var ev = VS.events(sh.json).map(function (e) { return e.type + ' ' + (e.frame + 1); }), cp = document.createElement('figcaption');
      cp.innerHTML = '<b>' + id + '</b> · ours · ' + px.frames + ' frames · ' + px.fps + ' fps · one-shot · ' + px.frameSize[0] + 'x' + px.frameSize[1] + (ev.length ? ' · <code>' + ev.join('</code>, <code>') + '</code>' : '') + ' · seed ' + sl.source.seed + '<br>' +
        '<span class="ramp">' + swatches(R.element) + '</span> ' + R.element + (S ? ' · for <code>' + S.id + '</code>' + (SE.Skills.BUILTIN.indexOf(S) >= 0 ? '' : ' (opt-in preset)') + staging(S, R) +
        ' · hit-stop ' + sl.hitStop + ' ms, shake ' + sl.shake.amp + '/' + sl.shake.ms + ' ms' : ' · a UI effect, no skill') + '<br>' + (R.vs ? '<b>Left: pixelfx <code>' + R.vs + '</code>, right: ours.</b> ' : '') + R.why + '.' + (R.origin ? '<br><i>Origin:</i> ' + R.origin + '.' : '');
      fig.appendChild(cp); ogrid.appendChild(fig);
      ocells.push({ g: c.getContext('2d'), W: W, H: H, G: G, base: base, parts: parts, hit: hit, len: Math.max.apply(null, parts.map(function (P) { return P.off + P.len; })) });
    });
  }
  function drawOwn(at) {
    ocells.forEach(function (C) {
      var g = C.g, t = K.still ? C.hit + STEP : at % (C.len + 700);
      g.setTransform(Z, 0, 0, Z, 0, 0); g.imageSmoothingEnabled = false;
      g.fillStyle = '#1d191e'; g.fillRect(0, 0, C.W, C.H);
      g.fillStyle = '#2b2530'; g.fillRect(0, C.G, C.W, C.H - C.G);
      C.parts.forEach(function (P) {
        g.drawImage(K.dummy, Math.round(P.x + (C.base ? 10 : 0) - 8), C.G - 40);
        var f = Math.floor((t - P.off) / STEP);
        if (f >= 0 && f < P.px.frames) draw(g, P.sh, f, P.x, C.G - C.base, false, view.add);
      });
    });
  }
  function ostart() {
    var ids = OWN.concat(OWN.map(function (id) { return VS.SHEETS[id].vs; }).filter(Boolean));
    onote.textContent = 'Loading ' + ids.length + ' sheets…';
    load(ids).then(function () { obuild(); onote.textContent = ''; ogl = K.loop(osec, drawOwn, 0); window.__rpgSheets.own = ogl; })
      .catch(function (e) { onote.textContent = 'Could not load the sheets: ' + e.message; });
  }
  whenNear(osec, ostart);
})();
