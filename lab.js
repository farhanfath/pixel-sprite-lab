/* Pixel Sprite Lab: lab.js, the page UI (canvas + DOM). The engine lives in skills/pixel-sprite-lab/engine/ and never touches the DOM. */
(function () {
  'use strict';
  var SE = window.SpriteEngine;
  var errBox = document.getElementById('err');
  function showErr(msg) { errBox.hidden = false; errBox.textContent = 'Error: ' + msg; }
  window.addEventListener('error', function (e) { showErr(e.message); });

  var POSES = SE.Poses.POSES, DIRS = SE.Poses.DIRS;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SIZE_LABEL = { L: '32×48', S: '24×32' };
  var state = { id: SE.PRESETS[0].id, pose: 'idle', dir: 'down', size: 'L', zoom: 4, view: 'single', gridPose: 'idle', custom: null, ver: 0 };

  /* ---------- cache sprite ---------- */
  var cache = new Map();
  function toCanvas(r) {
    var c = document.createElement('canvas'); c.width = r.w; c.height = r.h;
    var ctx = c.getContext('2d'), img = ctx.createImageData(r.w, r.h);
    img.data.set(r.data); ctx.putImageData(img, 0, 0);
    return c;
  }
  function presetOf(id) { return (state.custom && id === state.id) ? state.custom : SE.presetById(id); }
  function sprite(id, size, pose, dir, f) {
    var key = id + (state.custom && id === state.id ? '~' + state.ver : '') + '|' + size + '|' + pose + '|' + dir + '|' + f;
    var c = cache.get(key);
    if (!c) { c = toCanvas(SE.renderCharacter(presetOf(id), { size: size, pose: pose, dir: dir, frame: f })); cache.set(key, c); }
    return c;
  }
  var envCache = new Map();
  function envSprite(id, f) {
    var key = id + '|' + (f || 0);
    var c = envCache.get(key);
    if (!c) { var r = SE.Env.render(id, f || 0); c = toCanvas(r); c.meta = r; envCache.set(key, c); }
    return c;
  }
  function frameAt(pose, t) {
    var fr = POSES[pose].frames, total = fr.reduce(function (a, b) { return a + b; }, 0), m = t % total;
    for (var i = 0; i < fr.length; i++) { if (m < fr[i]) return i; m -= fr[i]; }
    return 0;
  }

  /* ---------- segmented buttons ---------- */
  function seg(el, items, get, set) {
    el.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = it[1]; b.dataset.v = it[0];
      b.addEventListener('click', function () { set(it[0]); sync(); });
      el.appendChild(b);
    });
    el._sync = function () { Array.prototype.forEach.call(el.children, function (b) { b.setAttribute('aria-pressed', String(String(get()) === b.dataset.v)); }); };
    segs.push(el);
  }
  var segs = [];
  function sync() {
    segs.forEach(function (s) { s._sync(); });
    selChar.value = state.id;
    Array.prototype.forEach.call(grid.children, function (c) { c.setAttribute('aria-pressed', String(c.dataset.id === state.id)); });
    fillMixer();
    stageDirty = true;
  }

  /* ---------- header facts ---------- */
  var facts = document.getElementById('facts');
  [[String(SE.PRESETS.length), 'characters'], [String(SE.Poses.list.length), 'poses'], [String(DIRS.length), 'directions'], ['2', 'frame sizes'], [String(SE.Hair.list.length), 'hair styles'], [String(Object.keys(SE.Outfit.tops).length), 'tops'], [String(SE.Acc.list.length), 'accessories']].forEach(function (f) {
    var li = document.createElement('li'); li.innerHTML = '<b>' + f[0] + '</b> ' + f[1]; facts.appendChild(li);
  });
  var counts = { hair: SE.Hair.list.length, tops: Object.keys(SE.Outfit.tops).length, bottoms: Object.keys(SE.Outfit.bottoms).length, shoes: Object.keys(SE.Outfit.shoes).length, acc: SE.Acc.list.length };
  Array.prototype.forEach.call(document.querySelectorAll('[data-count]'), function (el) { el.textContent = counts[el.dataset.count]; });

  /* ---------- stage controls ---------- */
  var selChar = document.getElementById('selChar');
  SE.PRESETS.forEach(function (p) {
    var o = document.createElement('option'); o.value = p.id; o.textContent = p.name; selChar.appendChild(o);
  });
  selChar.addEventListener('change', function () { state.id = selChar.value; state.custom = null; sync(); });
  seg(document.getElementById('segPose'), SE.Poses.list.map(function (p) { return [p, p]; }), function () { return state.pose; }, function (v) { state.pose = v; });
  seg(document.getElementById('segDir'), DIRS.map(function (d) { return [d, d]; }), function () { return state.dir; }, function (v) { state.dir = v; });
  seg(document.getElementById('segSize'), [['S', '24×32'], ['L', '32×48']], function () { return state.size; }, function (v) { state.size = v; });
  seg(document.getElementById('segZoom'), [['2', '2×'], ['3', '3×'], ['4', '4×']], function () { return state.zoom; }, function (v) { state.zoom = +v; });
  seg(document.getElementById('segView'), [['single', 'Single'], ['compare', 'Compare sizes'], ['dirs', '4 directions']], function () { return state.view; }, function (v) { state.view = v; });
  seg(document.getElementById('segGridPose'), SE.Poses.list.map(function (p) { return [p, p]; }), function () { return state.gridPose; }, function (v) { state.gridPose = v; });

  /* ---------- mixer ---------- */
  var mixGrid = document.getElementById('mixGrid'), mixAcc = document.getElementById('mixAcc');
  function ensureCustom() {
    if (!state.custom) state.custom = JSON.parse(JSON.stringify(SE.presetById(state.id)));
    return state.custom;
  }
  function changed() { state.ver++; stageDirty = true; }
  function hexOf(v, table) { return table && table[v] ? table[v] : v; }
  function sel(label, opts, get, set) {
    var l = document.createElement('label'); l.textContent = label;
    var s = document.createElement('select');
    opts.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; s.appendChild(op); });
    s.addEventListener('change', function () { set(ensureCustom(), s.value); changed(); });
    l.appendChild(s); mixGrid.appendChild(l);
    return function () { s.value = get(presetOf(state.id)); };
  }
  function colorIn(label, get, set) {
    var l = document.createElement('label'); l.textContent = label;
    var row = document.createElement('span'); row.className = 'colorrow';
    var c = document.createElement('input'); c.type = 'color';
    c.addEventListener('input', function () { set(ensureCustom(), c.value); changed(); });
    row.appendChild(c); l.appendChild(row); mixGrid.appendChild(l);
    return function () { c.value = get(presetOf(state.id)); };
  }
  var PAL = SE.PAL, fillers = [];
  fillers.push(sel('Skin', Object.keys(PAL.skin).map(function (k) { return [k, k]; }), function (p) { return p.skin; }, function (p, v) { p.skin = v; }));
  fillers.push(sel('Eyes', Object.keys(PAL.eye).map(function (k) { return [k, k]; }), function (p) { return p.eye; }, function (p, v) { p.eye = v; }));
  fillers.push(sel('Hair', SE.Hair.list.map(function (k) { return [k, k]; }), function (p) { return p.hair.style; }, function (p, v) { p.hair.style = v; }));
  fillers.push(colorIn('Hair / hijab colour', function (p) { return hexOf(p.hair.color, PAL.hair); }, function (p, v) { p.hair.color = v; }));
  fillers.push(sel('Top', Object.keys(SE.Outfit.tops).map(function (k) { return [k, k]; }), function (p) { return p.top.style; }, function (p, v) { p.top.style = v; }));
  fillers.push(colorIn('Top colour', function (p) { return hexOf(p.top.color, PAL.cloth); }, function (p, v) { p.top.color = v; }));
  fillers.push(sel('Bottom', Object.keys(SE.Outfit.bottoms).map(function (k) { return [k, k]; }), function (p) { return p.bottom.style; }, function (p, v) { p.bottom.style = v; }));
  fillers.push(colorIn('Bottom colour', function (p) { return hexOf(p.bottom.color, PAL.cloth); }, function (p, v) { p.bottom.color = v; }));
  fillers.push(sel('Shoes', Object.keys(SE.Outfit.shoes).map(function (k) { return [k, k]; }), function (p) { return p.shoes.style; }, function (p, v) { p.shoes.style = v; }));
  fillers.push(colorIn('Accent colour', function (p) { return p.accent; }, function (p, v) { p.accent = v; }));
  var accBoxes = SE.Acc.list.map(function (id) {
    var l = document.createElement('label'), c = document.createElement('input');
    c.type = 'checkbox'; c.value = id;
    c.addEventListener('change', function () {
      var p = ensureCustom(); p.acc = (p.acc || []).filter(function (a) { return a !== id; });
      if (c.checked) p.acc.push(id);
      changed();
    });
    l.appendChild(c); l.appendChild(document.createTextNode(id)); mixAcc.appendChild(l);
    return c;
  });
  function fillMixer() {
    fillers.forEach(function (f) { f(); });
    var acc = presetOf(state.id).acc || [];
    accBoxes.forEach(function (c) { c.checked = acc.indexOf(c.value) >= 0; });
  }
  document.getElementById('btnReset').addEventListener('click', function () { state.custom = null; sync(); });
  document.getElementById('btnSheet').addEventListener('click', function () {
    var sh = SE.Atlas.buildCharacterSheet(presetOf(state.id), state.size);
    var c = toCanvas({ w: sh.image.w, h: sh.image.h, data: sh.image.data });
    c.toBlob(function (blob) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = state.id + '-' + SIZE_LABEL[state.size].replace('×', 'x') + '.png'; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    });
  });

  /* ---------- stage ---------- */
  var stage = document.getElementById('stage'), sctx = stage.getContext('2d'), stageCap = document.getElementById('stageCap');
  var stageDirty = true, floorPat = null, stageAvail = 460;
  function stageCells() {
    if (state.view === 'compare') return [{ size: 'S', dir: state.dir }, { size: 'L', dir: state.dir }];
    if (state.view === 'dirs') return DIRS.map(function (d) { return { size: state.size, dir: d }; });
    return [{ size: state.size, dir: state.dir }];
  }
  function drawStage(t) {
    var z = state.zoom, cells = stageCells(), cw = 32 * z + 28, ch = 48 * z + 64;
    var W = Math.max(cells.length * cw, Math.min(460, stageAvail)), H = Math.max(ch, 260), x0 = (W - cells.length * cw) / 2;
    if (stage.width !== W || stage.height !== H) { stage.width = W; stage.height = H; stage.style.width = W + 'px'; stage.style.height = H + 'px'; }
    sctx.imageSmoothingEnabled = false;
    sctx.fillStyle = '#171418'; sctx.fillRect(0, 0, W, H);
    // wooden floor under the feet
    var tile = envSprite('floor_wood_a'), ts = 16 * z, fy = H - 28 - 8 * z;
    for (var y = fy; y < H - 24; y += ts) for (var x = 0; x < W; x += ts) sctx.drawImage(tile, 0, 0, 16, Math.min(16, (H - 24 - y) / z), x, y, ts, Math.min(ts, H - 24 - y));
    sctx.fillStyle = 'rgba(23,20,24,0.35)'; sctx.fillRect(0, fy, W, H - 24 - fy);
    sctx.fillStyle = '#171418'; sctx.fillRect(0, H - 24, W, 24);
    var f = frameAt(state.pose, t);
    cells.forEach(function (c, i) {
      var M = SE.METRICS[c.size], spr = sprite(state.id, c.size, state.pose, c.dir, f);
      var ax = x0 + i * cw + cw / 2, ay = fy + 5 * z;
      sctx.drawImage(spr, Math.round(ax - M.cx * z), Math.round(ay - (M.footY + 1) * z), M.W * z, M.H * z);
      sctx.fillStyle = '#b8a99b'; sctx.font = '12px system-ui, sans-serif'; sctx.textAlign = 'center';
      sctx.fillText(SIZE_LABEL[c.size] + ' · ' + c.dir, ax, H - 8);
    });
    var p = presetOf(state.id);
    stageCap.textContent = p.name + ' · ' + state.pose + ' · frame ' + (f + 1) + '/' + POSES[state.pose].frames.length + ' (' + POSES[state.pose].frames[f] + ' ms)' + (state.custom ? ' · custom mix' : '');
  }

  /* ---------- character grid ---------- */
  var grid = document.getElementById('grid');
  var gridCells = SE.PRESETS.map(function (p, i) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'chara'; b.dataset.id = p.id;
    var c = document.createElement('canvas'); c.width = 96; c.height = 144;
    var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = p.name;
    var rl = document.createElement('span'); rl.className = 'rl';
    rl.innerHTML = '<i class="chip" style="background:' + p.accent + '"></i>' + p.teamName;
    b.appendChild(c); b.appendChild(nm); b.appendChild(rl);
    b.setAttribute('aria-label', p.name + ', ' + p.teamName);
    b.addEventListener('click', function () { state.id = p.id; state.custom = null; sync(); document.getElementById('studio').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); });
    grid.appendChild(b);
    return { id: p.id, ctx: c.getContext('2d'), off: i * 137, dir: ['down', 'down', 'left', 'right', 'down'][i % 5] };
  });
  function drawGrid(t) {
    gridCells.forEach(function (g) {
      var size = state.size, M = SE.METRICS[size], z = 3, pose = state.gridPose;
      var dir = pose === 'walk' ? g.dir : 'down';
      var f = frameAt(pose, t + g.off), spr = sprite(g.id, size, pose, dir, f);
      g.ctx.imageSmoothingEnabled = false;
      g.ctx.clearRect(0, 0, 96, 144);
      g.ctx.drawImage(spr, Math.round(48 - M.cx * z), Math.round(140 - (M.footY + 1) * z), M.W * z, M.H * z);
    });
  }

  /* ---------- sample room ---------- */
  var RW = 320, RH = 192, RZ = 3;
  var room = document.getElementById('room'); room.width = RW * RZ; room.height = RH * RZ;
  var sceneSec = document.getElementById('scene');
  var rctx = room.getContext('2d');
  var scene = document.createElement('canvas'); scene.width = RW; scene.height = RH;
  var scx = scene.getContext('2d');
  var bg = document.createElement('canvas'); bg.width = RW; bg.height = RH;
  (function buildBg() {
    var b = bg.getContext('2d');
    for (var ty = 2; ty < 12; ty++) for (var tx = 0; tx < 20; tx++) {
      var lounge = tx >= 13 && ty >= 6;
      var id = lounge ? ((tx + ty) % 2 ? 'floor_carpet_a' : 'floor_carpet_b') : ((tx * 7 + ty * 3) % 5 === 0 ? 'floor_wood_b' : 'floor_wood_a');
      b.drawImage(envSprite(id), tx * 16, ty * 16);
    }
    var walls = ['wall', 'wall_window', null, 'wall', 'wall_clock', 'wall', 'wall_board', null, 'wall', 'wall_poster', 'wall', 'wall_window', null, 'wall', 'wall', 'wall', 'wall_poster', 'wall', 'wall', 'wall'];
    walls.forEach(function (w, i) { if (w) b.drawImage(envSprite(w), i * 16, 0); });
    // wall shadow on the floor
    b.fillStyle = 'rgba(40,24,40,0.22)'; b.fillRect(0, 32, RW, 3);
  })();
  // furniture: anchor = floor point; z = draw order (foot Y), can be overridden
  var props = [
    { id: 'rug', x: 256, y: 190, z: -1 },
    { id: 'desk', x: 56, y: 104 }, { id: 'monitor_front', x: 50, y: 86, on: 'desk', anim: true }, { id: 'keyboard', x: 50, y: 93, on: 'desk' }, { id: 'mug', x: 72, y: 90, on: 'desk' },
    { id: 'desk', x: 120, y: 104 }, { id: 'monitor_front', x: 126, y: 86, on: 'desk', anim: true }, { id: 'keyboard', x: 126, y: 93, on: 'desk' }, { id: 'papers', x: 104, y: 91, on: 'desk' },
    { id: 'desk', x: 184, y: 104 }, { id: 'monitor_back', x: 198, y: 86, on: 'desk' }, { id: 'mug', x: 172, y: 91, on: 'desk' },
    { id: 'chair_up', x: 56, y: 132 }, { id: 'chair_up', x: 120, y: 132 }, { id: 'chair_down', x: 184, y: 79, z: 70 },
    { id: 'bookshelf', x: 240, y: 76 }, { id: 'plant_big', x: 304, y: 76 }, { id: 'plant', x: 10, y: 64 },
    { id: 'sofa', x: 256, y: 158 }, { id: 'coffee_table', x: 256, y: 186 }, { id: 'plant', x: 310, y: 186 }
  ];
  props.forEach(function (p) { if (p.on) p.z = 104 + 0.5; if (p.z === undefined) p.z = p.y; });
  var LOOP = [[24, 148], [204, 148], [204, 180], [24, 180]];
  var loopLen = 0; LOOP.forEach(function (a, i) { var b = LOOP[(i + 1) % LOOP.length]; loopLen += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); });
  function onLoop(d) {
    d = ((d % loopLen) + loopLen) % loopLen;
    for (var i = 0; i < LOOP.length; i++) {
      var a = LOOP[i], b = LOOP[(i + 1) % LOOP.length], L = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (d <= L) {
        var t = d / L, dx = b[0] - a[0], dy = b[1] - a[1];
        return { x: a[0] + dx * t, y: a[1] + dy * t, dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up') };
      }
      d -= L;
    }
    return { x: LOOP[0][0], y: LOOP[0][1], dir: 'right' };
  }
  var TALK = [
    ['The draft is ready!', 'I swapped the cover art', 'Publish at 7 pm?'],
    ['Nice, let me check.', 'The colours pop now!', 'OK, scheduled.']
  ];
  var actors = [
    { id: 'luna', act: 'type', x: 56, y: 122, dir: 'up', note: 'typing (back view)' },
    { id: 'ezra', act: 'type', x: 120, y: 122, dir: 'up', note: 'typing (back view)', off: 240 },
    { id: 'kai', act: 'type', x: 184, y: 84, dir: 'down', note: 'typing behind the desk', off: 90 },
    { id: 'leo', act: 'talk', x: 228, y: 128, dir: 'right', who: 0, note: 'chatting' },
    { id: 'nina', act: 'talk', x: 262, y: 128, dir: 'left', who: 1, note: 'chatting' },
    { id: 'dara', act: 'read', x: 298, y: 116, dir: 'down', note: 'reading a tablet' },
    { id: 'elio', act: 'sofa', x: 247, y: 155, dir: 'down', z: 160, note: 'resting on the sofa' },
    { id: 'milo', act: 'walk', speed: 24, phase: 0, note: 'walking' },
    { id: 'rafi', act: 'walk', speed: 24, phase: 0.5, note: 'walking' }
  ];
  var legend = document.getElementById('roomLegend');
  actors.forEach(function (a) {
    var p = SE.presetById(a.id), li = document.createElement('li');
    li.innerHTML = '<i class="chip" style="background:' + p.accent + '"></i><b>' + p.name + '</b> — ' + a.note;
    legend.appendChild(li);
  });

  function bubble(ctx, text, x, y) {
    var k = RZ > 1 ? 1 : 0.8;  // smaller bubbles when the room is drawn at 1x on phones
    ctx.font = '600 ' + Math.round(13 * k) + 'px system-ui, sans-serif';
    var w = Math.ceil(ctx.measureText(text).width) + 16 * k, h = Math.round(24 * k), bx = Math.round(x - w / 2), by = Math.round(y - h);
    bx = Math.max(4, Math.min(room.width - w - 4, bx));
    ctx.fillStyle = '#2a1d24'; ctx.fillRect(bx - 2, by - 2, w + 4, h + 4);
    ctx.fillStyle = '#fff6e6'; ctx.fillRect(bx, by, w, h);
    ctx.fillStyle = '#2a1d24'; ctx.beginPath(); ctx.moveTo(x - 7, by + h + 1); ctx.lineTo(x + 3, by + h + 1); ctx.lineTo(x - 5, by + h + 10); ctx.fill();
    ctx.fillStyle = '#fff6e6'; ctx.beginPath(); ctx.moveTo(x - 5, by + h - 1); ctx.lineTo(x + 1, by + h - 1); ctx.lineTo(x - 4, by + h + 6); ctx.fill();
    ctx.fillStyle = '#2a1d24'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + 8 * k, by + h / 2 + 1);
  }

  function drawRoom(t) {
    scx.imageSmoothingEnabled = false;
    scx.drawImage(bg, 0, 0);
    var list = [], M = SE.METRICS.L, bubbles = [];
    props.forEach(function (p) {
      var f = p.anim ? Math.floor(t / 260) % 4 : 0, c = envSprite(p.id, f), m = c.meta;
      list.push({ c: c, x: p.x - m.anchor.x, y: p.y - m.anchor.y, z: p.z });
    });
    var talkPhase = Math.floor(t / 2600), speaker = talkPhase % 2;
    actors.forEach(function (a) {
      var pose = a.act, x = a.x, y = a.y, dir = a.dir, f;
      if (a.act === 'walk') {
        var d = t / 1000 * a.speed + a.phase * loopLen, pos = onLoop(d);
        x = pos.x; y = pos.y; dir = pos.dir; f = Math.floor(d / 5) % 4;
      } else if (a.act === 'talk') {
        pose = a.who === speaker ? 'talk' : 'idle';
        f = frameAt(pose, t + (a.who * 300));
        if (a.who === speaker) bubbles.push({ text: TALK[a.who][Math.floor(talkPhase / 2) % 3], x: x, y: y - 50 });
      } else if (a.act === 'sofa') { pose = 'sit'; f = frameAt('sit', t); }
      else f = frameAt(pose, t + (a.off || 0));
      var c = sprite(a.id, 'L', pose, dir, f);
      list.push({ c: c, x: Math.round(x - M.cx), y: Math.round(y - (M.footY + 1)), z: a.z !== undefined ? a.z : y });
    });
    list.sort(function (a, b) { return a.z - b.z; });
    list.forEach(function (o) { scx.drawImage(o.c, o.x, o.y); });
    rctx.imageSmoothingEnabled = false;
    rctx.drawImage(scene, 0, 0, RW * RZ, RH * RZ);
    bubbles.forEach(function (b) { bubble(rctx, b.text, b.x * RZ, b.y * RZ); });
  }

  /* ---------- kit gallery ---------- */
  var kitList = document.getElementById('kitList'), kitAnim = [];
  SE.Env.list.forEach(function (id) {
    var it = SE.Env.items[id], fig = document.createElement('figure'), c = document.createElement('canvas');
    var spr = envSprite(id, 0), z = it.w > 40 || it.h > 40 ? 2 : 3;
    c.width = spr.width * z; c.height = spr.height * z;
    var ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.drawImage(spr, 0, 0, c.width, c.height);
    if ((it.frames || 1) > 1) kitAnim.push({ id: id, ctx: ctx, z: z, n: it.frames });
    var cap = document.createElement('figcaption');
    cap.textContent = id + ' · ' + it.w + '×' + it.h + (it.footprint ? ' · tiles ' + it.footprint.w + '×' + it.footprint.h : '') + (it.frames > 1 ? ' · ' + it.frames + ' frames' : '');
    fig.appendChild(c); fig.appendChild(cap); kitList.appendChild(fig);
  });

  /* ---------- arena: cast -> fireball -> explosion -> dummy reacts, on its own rAF loop ----------
     Runs only while the section is on screen and the tab is visible; with reduced motion it starts paused on a still frame.
     The fireball leaves on the frame whose manifest entry carries a "release" event, and explodes when its hitbox meets the dummy's. */
  var MASCOT = {"name":"Farhan","id":"farhan","team":"farhan","teamName":"Farhan","accent":"#e8b04a","skin":"sawo","eye":"hitam","hair":{"style":"quiff","color":"hitam"},"top":{"style":"flannel","color":"#a3262c","color2":"#25212a","shirt":"#e8e4da","open":true,"sleeve":{"cover":0.55,"roll":true}},"bottom":{"style":"jeans","color":"#2b3042"},"shoes":{"style":"sneakers","color":"#eeeae2"},"acc":["watch","sling"],"colors":{"bag":"#5a5866"},"prop":"tablet","smile":true};  // copy of examples/farhan.json[0]; npm test checks they match
  var AW = 176, AH = 64, AZ = 3, A_FOOT = 56, A_SPEED = 150;
  var arenaSec = document.getElementById('arena'), arenaCv = document.getElementById('arenaCv'), actx = arenaCv.getContext('2d');
  var aScene = document.createElement('canvas'); aScene.width = AW; aScene.height = AH;
  var asx = aScene.getContext('2d');
  var arenaBtn = document.getElementById('arenaPlay');
  var arena = { el: 'fire', playing: !still, visible: false, at: 0, raf: 0, last: 0, plan: null };
  seg(document.getElementById('segElement'), Object.keys(SE.Vfx.ELEMENTS).map(function (e) { return [e, e]; }), function () { return arena.el; }, function (v) { arena.el = v; if (!arenaRunning()) drawArena(arena.at); });
  var vfxCache = new Map();
  function vfxSprite(fx, dir, f) {
    var key = arena.el + '|' + fx + '|' + dir + '|' + f, c = vfxCache.get(key);
    if (!c) { var r = SE.Vfx.render(fx, { element: arena.el, size: 'L', dir: dir, frame: f }); c = toCanvas(r); c.meta = r; vfxCache.set(key, c); }
    return c;
  }
  function dummySprite() {
    var cv = new SE.Canvas(16, 40);  // as tall as a 32x48 character's chest, so the fireball hits the straw body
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
  }
  // built on first draw: the mascot's idle/cast animations (manifest entries + rendered frames), the dummy and the timing
  function arenaPlan() {
    if (arena.plan) return arena.plan;
    var M = SE.METRICS.L, P = { me: { x: 28, y: A_FOOT }, dummy: { x: 148, y: A_FOOT } };
    ['idle', 'cast'].forEach(function (pose) {
      var a = SE.Atlas.buildAnimation(MASCOT, 'L', pose, 'right');
      P[pose] = a.anim; P[pose].sprites = a.renders.map(toCanvas);
    });
    P.dummySpr = dummySprite();
    P.ox = P.me.x - M.cx; P.oy = P.me.y - (M.footY + 1);  // sprite top-left in the scene
    P.castAt = 700;
    var t = P.castAt;
    P.cast.frames.forEach(function (fr) {
      (fr.events || []).forEach(function (e) { if (e.type === 'release') { P.releaseAt = t; P.spawn = { x: P.ox + e.x, y: P.oy + e.y }; } });
      t += fr.duration;
    });
    P.castEnd = t;
    var fb = SE.Vfx.render('fireball', { size: 'L', dir: 'right', frame: 0 }), hb = fb.hitbox, db = P.dummySpr.box;
    var dLeft = P.dummy.x - 8 + db.x;  // dummy hitbox left edge in the scene
    // fireball anchor x when its hitbox front edge reaches the dummy
    P.hitX = dLeft - (hb.x + hb.w - fb.anchor.x);
    P.boomX = dLeft + 1;  // the explosion centres on the contact point, just inside the dummy
    P.hitAt = P.releaseAt + (P.hitX - P.spawn.x) / A_SPEED * 1000;
    P.boomMs = SE.Vfx.EFFECTS.explosion.frames.reduce(function (a, b) { return a + b; }, 0);
    P.cycle = P.hitAt + P.boomMs + 700;
    return (arena.plan = P);
  }
  function frameIn(anim, t) { for (var i = 0; i < anim.frames.length; i++) { if (t < anim.frames[i].duration) return i; t -= anim.frames[i].duration; } return anim.frames.length - 1; }
  function drawArena(at) {
    var P = arenaPlan(), M = SE.METRICS.L, t = at % P.cycle;
    asx.imageSmoothingEnabled = false;
    for (var tx = 0; tx < AW; tx += 16) { asx.drawImage(envSprite('wall'), tx, 0); asx.drawImage(envSprite('floor_wood_a'), tx, 32); asx.drawImage(envSprite('floor_wood_a'), tx, 48); }
    asx.fillStyle = 'rgba(40,24,40,0.22)'; asx.fillRect(0, 32, AW, 3);
    // mascot: idle, then the one-shot cast, then idle again
    var me = (t >= P.castAt && t < P.castEnd) ? P.cast.sprites[frameIn(P.cast, t - P.castAt)] : P.idle.sprites[frameAt('idle', t)];
    asx.drawImage(me, P.ox, P.oy);
    // dummy: knocked back and flashing for 420 ms after the hit
    var since = t - P.hitAt, hit = since >= 0 && since < 420, shake = hit ? [3, -2, 2, -1, 1, 0][Math.floor(since / 70)] : 0;
    asx.drawImage(hit && since < 120 ? P.dummySpr.flash : P.dummySpr, P.dummy.x - 8 + shake, P.dummy.y - 40);
    if (t >= P.releaseAt && t < P.hitAt) {
      var fb = vfxSprite('fireball', 'right', Math.floor((t - P.releaseAt) / 90) % 4), x = P.spawn.x + (t - P.releaseAt) / 1000 * A_SPEED;
      asx.drawImage(fb, Math.round(x - fb.meta.anchor.x), P.spawn.y - fb.meta.anchor.y);
    } else if (since >= 0 && since < P.boomMs) {
      var bf = 0, rest = since, fr = SE.Vfx.EFFECTS.explosion.frames;
      while (bf < fr.length - 1 && rest >= fr[bf]) { rest -= fr[bf]; bf++; }
      var ex = vfxSprite('explosion', 'down', bf);
      asx.drawImage(ex, P.boomX - ex.meta.anchor.x, P.spawn.y - ex.meta.anchor.y);
    }
    actx.imageSmoothingEnabled = false;
    actx.drawImage(aScene, 0, 0, AW * AZ, AH * AZ);
  }
  function arenaRunning() { return arena.playing && arena.visible && !document.hidden; }
  function arenaTick(now) {
    if (!arenaRunning()) { arena.raf = 0; return; }
    try { arena.at += Math.min(100, now - arena.last); arena.last = now; drawArena(arena.at); }
    catch (e) { arena.raf = 0; showErr((e && e.stack) || String(e)); return; }
    arena.raf = requestAnimationFrame(arenaTick);
  }
  function arenaUpdate() {
    arenaBtn.textContent = arena.playing ? 'Pause' : 'Play';
    if (arenaRunning() && !arena.raf) { arena.last = performance.now(); arena.raf = requestAnimationFrame(arenaTick); }
  }
  function fitArena() {
    var z = Math.max(1, Math.min(3, Math.floor((innerW(arenaSec) - 4) / AW)));
    if (z !== AZ || arenaCv.width !== AW * z) { AZ = z; arenaCv.width = AW * z; arenaCv.height = AH * z; drawArena(arena.at); }
  }
  arenaBtn.addEventListener('click', function () { arena.playing = !arena.playing; arenaUpdate(); });
  document.addEventListener('visibilitychange', arenaUpdate);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { arena.visible = es[es.length - 1].isIntersecting; arenaUpdate(); }).observe(arenaSec);
  else arena.visible = true;
  window.addEventListener('resize', fitArena);

  /* ---------- manifest sample ---------- */
  (function () {
    var M = SE.METRICS.L, p = SE.PRESETS[0], fr = POSES.walk.frames, row = SE.Poses.list.indexOf('walk') * DIRS.length + DIRS.indexOf('left');
    var castRow = SE.Poses.list.indexOf('cast') * DIRS.length + DIRS.indexOf('right'), cast = SE.Atlas.buildAnimation(p, 'L', 'cast', 'right', castRow).anim;
    var fb = SE.Vfx.buildSheet('fire', 'L').animations.fireball_right;
    var sample = {
      format: 'pixel-sprite-atlas', version: 1, minorVersion: 1,
      characters: { [p.id]: { name: p.name, team: p.team, teamName: p.teamName, accent: p.accent, sizes: { '32x48': {
        sheet: 'chars-32x48/' + p.id + '.png', frameW: M.W, frameH: M.H, anchor: { x: M.cx, y: M.footY + 1 },
        animations: { walk_left: { pose: 'walk', dir: 'left', loop: true, frames: fr.map(function (d, i) { return { x: i * M.W, y: row * M.H, w: M.W, h: M.H, duration: d, hitbox: '…' }; }) }, cast_right: cast, '…': (SE.Poses.list.length * DIRS.length) + ' animations in total' } }, '24x32': '…' } } },
      env: { sheet: 'env.png', tile: 16, items: { desk: { kind: 'prop', frames: [{ x: 0, y: 0, w: 50, h: 34, duration: 0 }], anchor: { x: 25, y: 31 }, footprint: { w: 3, h: 1 }, seats: SE.Env.items.desk.seats.map(function (s) { return { id: s.id, dx: s.dx, dy: s.dy, dir: s.dir }; }) } } },
      vfx: { fire: { base: SE.Vfx.ELEMENTS.fire.base, core: SE.Vfx.ELEMENTS.fire.core, sizes: { '32x48': { sheet: 'vfx-32x48/fire.png', animations: { fireball_right: fb, explosion: '…' } }, '24x32': '…' } } }
    };
    // short objects and arrays on one line, the rest indented
    function pretty(v, ind) {
      var one = JSON.stringify(v).replace(/([:,])(?=\S)/g, '$1 ').replace(/\{(?=\S)/g, '{ ').replace(/(\S)(?=\})/g, '$1 ');  // sample strings hold no braces
      if (v === null || typeof v !== 'object' || one.length + ind.length <= 110) return one;
      var nx = ind + '  ', arr = Array.isArray(v);
      var body = (arr ? v : Object.keys(v)).map(function (k) { return nx + (arr ? pretty(k, nx) : JSON.stringify(k) + ': ' + pretty(v[k], nx)); });
      return (arr ? '[' : '{') + '\n' + body.join(',\n') + '\n' + ind + (arr ? ']' : '}');
    }
    document.getElementById('manifestSample').textContent = pretty(sample, '');
  })();

  /* ---------- hero line-up ---------- */
  var lineup = document.getElementById('lineup'), lctx = lineup.getContext('2d'), LZ = 3;
  var CAST = [['maya', 'idle'], ['kai', 'talk'], ['nova', 'cheer'], ['rafi', 'read'], ['ezra', 'stretch']].filter(function (c) { return SE.presetById(c[0]); });
  var SLOT = 26;  // sprite pixels between feet
  function drawLineup(t) {
    var z = LZ, M = SE.METRICS.L, W = lineup.width, H = lineup.height, fy = H - 12 * z;
    lctx.imageSmoothingEnabled = false;
    lctx.clearRect(0, 0, W, H);
    var tile = envSprite('floor_wood_a');
    for (var x = 0; x < W; x += 16 * z) lctx.drawImage(tile, 0, 0, 16, 12, x, fy, 16 * z, 12 * z);
    lctx.fillStyle = 'rgba(23,20,24,0.3)'; lctx.fillRect(0, fy, W, H - fy);
    CAST.forEach(function (c, i) {
      var f = frameAt(c[1], still ? 0 : t + i * 410), spr = sprite(c[0], 'L', c[1], 'down', f);
      var ax = (8 + SLOT / 2 + i * SLOT) * z, ay = fy + 5 * z;
      lctx.drawImage(spr, Math.round(ax - M.cx * z), Math.round(ay - (M.footY + 1) * z), M.W * z, M.H * z);
    });
  }

  /* ---------- fit canvases to the layout (integer zoom only, so pixels stay square) ---------- */
  function innerW(el) { var cs = getComputedStyle(el); return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); }
  function fit() {
    var box = stage.parentElement; stageAvail = innerW(box);
    var rz = Math.max(1, Math.min(3, Math.floor((innerW(sceneSec) - 4) / RW)));
    if (rz !== RZ) { RZ = rz; room.width = RW * RZ; room.height = RH * RZ; }
    LZ = window.innerWidth >= 560 ? 3 : 2;
    var lw = (SLOT * CAST.length + 16) * LZ, lh = (SE.METRICS.L.H + 8) * LZ;
    if (lineup.width !== lw || lineup.height !== lh) { lineup.width = lw; lineup.height = lh; lineup.style.width = lw + 'px'; lineup.style.height = lh + 'px'; lineupDrawn = false; }
  }
  fit();
  window.addEventListener('resize', fit);

  /* ---------- loop ---------- */
  var t0 = performance.now(), lastGrid = -1;
  var failed = false, lineupDrawn = false;
  function tick(now) {
    try { step(now); } catch (e) { failed = true; showErr((e && e.stack) || String(e)); return; }
    requestAnimationFrame(tick);
  }
  function step(now) {
    var t = Math.max(0, now - t0);  // a rAF timestamp can be slightly earlier than t0
    drawStage(t);
    if (!still || !lineupDrawn) { drawLineup(t); lineupDrawn = true; }
    var gStep = Math.floor(t / 50);
    if (gStep !== lastGrid) { drawGrid(t); lastGrid = gStep; }
    drawRoom(t);
    kitAnim.forEach(function (k) {
      var s = envSprite(k.id, Math.floor(t / 260) % k.n);
      k.ctx.clearRect(0, 0, s.width * k.z, s.height * k.z); k.ctx.drawImage(s, 0, 0, s.width * k.z, s.height * k.z);
    });
  }
  // optional URL parameters (for repeatable screenshots): ?char=aria&pose=walk&dir=left&size=S&zoom=3&view=dirs&grid=walk
  (function () {
    var q = new URLSearchParams(location.search);
    if (q.get('char') && SE.presetById(q.get('char'))) state.id = q.get('char');
    if (POSES[q.get('pose')]) state.pose = q.get('pose');
    if (DIRS.indexOf(q.get('dir')) >= 0) state.dir = q.get('dir');
    if (q.get('size') === 'S' || q.get('size') === 'L') state.size = q.get('size');
    if (['2', '3', '4'].indexOf(q.get('zoom')) >= 0) state.zoom = +q.get('zoom');
    if (['single', 'compare', 'dirs'].indexOf(q.get('view')) >= 0) state.view = q.get('view');
    if (POSES[q.get('grid')]) state.gridPose = q.get('grid');
    // ?focus=scene : show one section only (used for screenshots)
    var foc = q.get('focus');
    if (foc && document.getElementById(foc)) Array.prototype.forEach.call(document.querySelectorAll('main > section'), function (sec) { if (sec.id !== foc) sec.hidden = true; });
  })();
  sync();
  // still frame for reduced motion / before the first tick: the fireball in flight
  fitArena(); arena.at = arenaPlan().releaseAt + 260; drawArena(arena.at); arenaUpdate();
  if (location.hash === '#scene' || location.hash === '#characters') setTimeout(function () { document.querySelector(location.hash).scrollIntoView(); }, 0);
  requestAnimationFrame(tick);
  window.__labReady = true;
})();

/* Copy buttons (install / CLI): clipboard API, then execCommand, then leave the text selected for Ctrl+C. */
(function () {
  'use strict';
  var status = document.getElementById('copyStatus');
  function selectText(el) { var r = document.createRange(); r.selectNodeContents(el); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function done(btn, ok, el) {
    if (!ok) { selectText(el); status.textContent = 'Could not copy automatically: the text is selected, press Ctrl+C (Cmd+C on Mac).'; return; }
    status.textContent = 'Copied to clipboard.';
    btn.textContent = 'Copied'; btn.setAttribute('data-done', '');
    clearTimeout(btn._t); btn._t = setTimeout(function () { btn.textContent = 'Copy'; btn.removeAttribute('data-done'); }, 1600);
  }
  Array.prototype.forEach.call(document.querySelectorAll('button[data-copy]'), function (btn) {
    btn.addEventListener('click', function () {
      var el = document.getElementById(btn.getAttribute('data-copy')), text = el.textContent;
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { done(btn, true, el); }, function () { done(btn, legacyCopy(text), el); });
      else done(btn, legacyCopy(text), el);
    });
  });
})();
