/* Pixel Sprite Lab: rpg-sheets.js, the sheet effects on the RPG Kit page (rpg.html): a gallery of the effects rendered from
 * pixelfx (engine/vfx-sheet.js, skills/pixel-sprite-lab/fx-sheets/), each next to the engine effect it can stand in for, and
 * the drawing helper the battle uses when "Sheet effects" is ticked. Nothing here loads with the page: the sheets are fetched
 * when the gallery comes near the screen or the battle asks for them. Runs after rpg.js (window.RpgKit). */
(function () {
  'use strict';
  var K = window.RpgKit, SE = K.SE, VS = SE.VfxSheet, STEP = Math.round(1000 / VS.FPS), got = {};

  // draws frame f of a loaded sheet with its pivot on (x, y); left = mirrored (sheets face right); add = additive blend
  function draw(g, sh, f, x, y, left, add) {
    var px = sh.json.meta.pixelfx, r = sh.json.frames[f].frame, ax = left ? r.w - px.pivot[0] : px.pivot[0];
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
    VS.list.forEach(function (id) {
      var R = VS.SHEETS[id], sh = got[id], px = sh.json.meta.pixelfx, sl = sh.json.meta.spriteLab, fw = px.frameSize[0], fh = px.frameSize[1];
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
      var g = C.g, px = C.sh.json.meta.pixelfx, cyc = C.len + 700, t = K.still ? C.hit + STEP : at % cyc, f = Math.floor(t / STEP);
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
    note.textContent = 'Loading ' + VS.list.length + ' sheets…';
    load(VS.list).then(function () { build(); note.textContent = ''; gl = K.loop(sec, drawGrid, 0); window.__rpgSheets.gallery = gl; })
      .catch(function (e) { start.done = false; note.textContent = 'Could not load the sheets: ' + e.message; });
  }
  window.__rpgSheets = { gallery: null };  // test hook: QA and capture scripts set gallery.at and redraw once the sheets are in
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: '300px' });
    io.observe(sec);
  } else start();
})();
