/* Sprite Lab — character.js
 * Menyusun satu frame karakter: material dari preset, urutan lapisan, lalu render RGBA.
 * renderCharacter(preset, {size:'L'|'S', pose, dir, frame}) -> {w,h,data,anchor,oob,edge}
 * bare: true = tanpa rambut dan wajah; bare: 'hair' = tanpa rambut; index: true = juga index, ao (Canvas.render) dan turn; turn = putaran
 * rebah dari render lain, supaya rambut lain jatuh di badan yang sama (rt-layers.js)
 * part: 'legs' = celana dan sepatu saja, utuh sampai di balik badan; part: 'upper' = tanpa celana dan sepatu, yang tertutup kaki ikut terpotong
   (real-time, badan atas dan kaki terpisah; tanpa garis luar di pinggang)
 * battle: true = frame gerakan battle kelas itu (Poses.BATTLE: idle, attack, hurt; tampak samping, L)
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});

  function mix(a, b, t) {
    var A = SE.color.hex2rgb(a), B = SE.color.hex2rgb(b);
    return '#' + [0, 1, 2].map(function (i) { var v = Math.round(A[i] + (B[i] - A[i]) * t); return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }
  function col(v, table, fallback) { if (!v) return fallback; return table && table[v] ? table[v] : v; }

  function defMats(cv, P) {
    var PAL = SE.PAL, c = P.colors || {};
    var skin = col(P.skin, PAL.skin, PAL.skin.sawo);
    var hair = col(P.hair.color, PAL.hair, PAL.hair.hitam);
    var accent = col(P.accent, PAL.team, '#d9a441');
    cv.def('skin', skin, { tint: '#6b2f45', ol: 0.34 });
    cv.def('blush', mix(skin, '#ff6f86', 0.38));
    cv.def('hair', hair);
    cv.def('brow', P.hair.style === 'hijab' || P.hair.style === 'buzz' ? mix(hair, '#2b2026', 0.6) : hair);
    cv.def('eye', col(P.eye, PAL.eye, PAL.eye.cokelat));
    cv.def('white', '#f6f1e8');
    cv.def('mouth', '#a5474a');
    cv.def('top', col(P.top.color, PAL.cloth));
    cv.def('top2', col(P.top.color2, PAL.cloth, accent));
    cv.def('shirt', col(P.top.shirt, PAL.cloth, '#eeeae2'));
    cv.def('pants', col(P.bottom.color, PAL.cloth));
    cv.def('leg', col(P.bottom.leg, PAL.cloth, skin));
    cv.def('belt', '#3a2c28');
    cv.def('shoe', col(P.shoes.color, PAL.cloth, '#3b2a22'));
    cv.def('sole', '#efe9de');
    cv.def('accent', accent);
    cv.def('metal', '#c9c6c0');
    cv.def('gold', '#e8c25a');
    cv.def('gear', '#3d404b');
    cv.def('frame', col(c.frame, PAL.cloth, '#2b2830'));
    cv.def('lens', '#d8f0f6');
    cv.def('hat', col(c.hat, PAL.cloth, accent));
    cv.def('tie', col(c.tie, PAL.cloth, accent));
    cv.def('scarf', col(c.scarf, PAL.cloth, accent));
    cv.def('bag', col(c.bag, PAL.cloth, '#7a5a3e'));
    cv.def('paper', '#f3ecdc');
    cv.def('prop', col(c.prop, PAL.cloth, accent));
    cv.def('wood', '#b7804e');
    cv.def('red', '#c0453c');
    // perlengkapan RPG (rpg.js): warna dari kelas, bisa ditimpa lewat colors.*
    cv.def('robe', col(c.robe, PAL.cloth, '#4b3d8f'));
    cv.def('gem', col(c.gem, PAL.cloth, '#7fd8ff'));
    cv.def('armor', col(c.armor, PAL.cloth, '#a9b2bf'));
    cv.def('leather', col(c.leather, PAL.cloth, '#7a4e2e'));
    cv.def('blade', '#d3dae3');
    cv.def('staff', '#8a5a36');
  }

  function renderCharacter(P, o) {
    if (P.class && !P.gear) P = SE.Rpg.applyClass(P, P.class);
    var RT = o.rt ? SE.RT.frame(P.class, o.pose, o.dir, o.frame || 0) : null;  // gerakan real-time (rt.js)
    var M = RT ? RT.M : SE.METRICS[o.size || 'L'];
    if (!M) throw new Error('unknown size: ' + o.size);
    var cv = new SE.Canvas(M.W, M.H);
    defMats(cv, P);
    var dir = o.dir || 'down', pose = o.pose || 'idle', frame = o.frame || 0;
    if (RT) dir = RT.dir;
    var BT = o.battle ? SE.Poses.battle(P.class, pose, M, dir === 'left' || dir === 'right') : null;
    if (BT && BT.rigs[frame % BT.frames.length].turn) dir = dir === 'left' ? 'right' : 'left';
    var V = { dir: dir, front: dir === 'down', back: dir === 'up', side: dir === 'left' || dir === 'right', flip: dir === 'right' };
    var W = P.weapon ? SE.Rpg.weapons[P.weapon] : null;
    if (P.weapon && !W) throw new Error('unknown weapon: ' + P.weapon + ' (one of: ' + SE.Rpg.weaponList.join(', ') + ')');
    if (RT && W) W = Object.assign({}, W, { reach: RT.reach });
    var rig = RT ? RT.rig : BT ? SE.Poses.battleRig(M, BT, dir, frame) : SE.Poses.rig(M, pose, dir, frame, { grip: W ? W.grip : 'swing' });
    var PD = RT ? {} : BT || SE.Poses.POSES[pose]; frame = frame % (RT ? RT.count : PD.frames.length);
    var wp = W ? SE.Rpg.place(W, M, V, rig, pose, frame) : null, tip = null;
    function weapon(stage) { if (wp) tip = SE.Rpg.drawWeapon(cv, M, V, rig, W, wp, stage) || tip; }
    // legs: kaki sendirian, dengan bayangan badan di atasnya. upper: gambar utuh tanpa piksel kaki; garis luar ikut bagian di sebelahnya
    function cut(d) {
      function leg(i) { return cv.m[i] >= 0 && cv.p[i] > leg0 && cv.p[i] <= leg1; }
      function upper(i) { return cv.m[i] >= 0 && !leg(i); }
      for (var i = 0; i < M.W * M.H; i++) {
        if (o.part === 'legs') { if (leg(i)) for (var e = 0; e < 4; e++) alone[i * 4 + e] = d[i * 4 + e]; }
        else if (!upper(i) && (leg(i) || ![i - M.W, i + M.W, i - 1, i + 1].some(upper))) d[i * 4 + 3] = 0;
      }
      // paha membulat di atas pinggul: tertutup badan searah, tetapi terlihat kalau badannya menghadap arah lain. Sisakan garis luar saja
      if (o.part === 'legs') for (var y = 0, y0 = M.hipY + rig.hipDy; y < y0; y++) for (var x = 0; x < M.W; x++) {
        var q = (y * M.W + x) * 4, u = (y0 * M.W + x) * 4, dark = cv.mats[cv.idx.pants].ramp[0];
        alone[q + 3] = y === y0 - 1 && cv.m[u / 4] >= 0 && alone[u + 3] === 255 ? 255 : 0; for (var c = 0; c < 3; c++) alone[q + c] = alone[q + 3] ? dark[c] : 0;
      }
      return { w: M.W, h: M.H, data: o.part === 'legs' ? alone : d, anchor: { x: M.cx, y: M.footY + 1 }, tip: tip && [V.flip ? M.W - 1 - Math.round(tip[0]) : Math.round(tip[0]), Math.round(tip[1])], oob: cv.oob, edge: !!cv.edgeTouch };
    }
    var top = SE.Outfit.tops[P.top.style], bot = SE.Outfit.bottoms[P.bottom.style];
    if (!top) throw new Error('unknown top.style: ' + P.top.style);
    if (!bot) throw new Error('unknown bottom.style: ' + P.bottom.style);
    // gear kelas lebih dulu, supaya aksesori tokoh (tali tas, kacamata) tetap tampak di atasnya
    var accs = (P.gear || []).map(function (id) { var a = SE.Rpg.gear[id]; if (!a) throw new Error('unknown gear: ' + id); return a; })
      .concat((P.acc || []).map(function (id) { var a = SE.Acc.items[id]; if (!a) throw new Error('unknown accessory: ' + id); return a; }));
    var sleeve = Object.assign({}, top.sleeve, P.top.sleeve || {});
    cv.flip = V.flip;
    function off(dy, dx) { cv.oy = dy || 0; cv.ox = dx || 0; cv.skew = null; }
    // pose battle: pinggul bergeser (shift), badan condong dari pinggang (lean, bahu paling jauh), kepala miring (tilt, ubun-ubun paling jauh)
    var sh = rig.shift || 0, lean = rig.lean || 0, tilt = rig.tilt || 0;
    function ramp(y0, y1, d) { return d ? function (y) { return Math.round(d * Math.max(0, Math.min(1, (y1 - y) / (y1 - y0)))); } : null; }
    function onTorso() { off(rig.body, sh); cv.skew = ramp(M.torso.y + rig.body, M.torso.y + M.torso.h - 1 + rig.body, lean); }
    function onHead() { var dy = rig.body + rig.head[1]; off(dy, rig.head[0] + sh + lean); cv.skew = ramp(M.head.y + dy, M.head.y + M.head.h + dy, tilt); }
    function layer(name) { accs.forEach(function (a) { if (a.layer === name) a.draw(cv, M, V, rig, P); }); }
    function arms(z) { rig.arms.forEach(function (a) { if (a.z === z) SE.Body.drawArm(cv, M, a, sleeve); }); }

    // rambut memakai koordinat bingkai L (beberapa model menulisnya langsung); bingkai real-time lebih lapang, jadi kanvasnya yang digeser
    var HM = RT ? SE.METRICS.L : M;
    function hair(stage) { if (o.bare) return; var x = M.cx - HM.cx, y = M.head.y - HM.head.y; cv.ox += x; cv.oy += y; SE.Hair.draw(cv, HM, V, P, stage); cv.ox -= x; cv.oy -= y; }

    // 1. bayangan tanah
    cv.groundShadow(M.cx, M.shadow.cy, V.side ? M.shadow.rx * 0.8 : M.shadow.rx, M.shadow.ry, 84);
    // 2. rambut belakang
    if (o.part !== 'legs') { onHead(); hair('behind'); }
    // 3. lengan jauh / di belakang badan
    if (o.part !== 'legs') { off(0); arms('back'); weapon('behind'); }
    if (RT && V.front && o.part !== 'legs') { off(rig.body, sh); SE.RT.tails(cv, V, rig); }  // dari depan: di belakang kaki, supaya sepatu tidak tertutup
    // 4. kaki + sepatu (berselang: kaki jauh, sepatunya, kaki dekat, sepatunya)
    off(0, sh);
    var leg0 = cv.np, alone;
    var shH = SE.Outfit.shoeH(P.shoes.style, M);
    rig.onLeg = function (lg) { SE.Outfit.drawShoe(cv, M, V, lg, P.shoes.style); };
    bot.draw(cv, M, V, rig, shH);
    if (bot.over) bot.over(cv, M, V, rig);
    var leg1 = cv.np;
    if (o.part === 'legs') { alone = cv.render(); onTorso(); top.base(cv, M, V, P.top); return cut(cv.render()); }
    if (RT && !V.front) { off(rig.body, sh); SE.RT.tails(cv, V, rig); }
    // 5. badan
    onTorso();
    top.base(cv, M, V, P.top);
    layer('inner');
    if (top.over) top.over(cv, M, V, P.top);
    if (bot.belt && top.tuck) SE.Outfit.belt(cv, M, V, M.torso.y + M.torso.h - 1);
    layer('outer');
    if (top.neck) top.neck(cv, M, V);
    accs.forEach(function (a) { if (a.mid) a.mid(cv, M, V, rig, P); });
    weapon('mid');
    // 6. lengan depan
    off(0); arms('front'); layer('arms');
    // 7. leher, kepala, wajah, rambut, aksesori kepala
    off(rig.body, sh + lean);
    SE.Body.drawNeck(cv, M, V);
    if (top.outer) top.outer(cv, M, V);
    onHead();
    layer('neck');
    SE.Body.drawHead(cv, M, V);
    if (o.bare !== true) SE.Body.drawFace(cv, M, V, rig, P);
    if (RT) { var hd = rig.body + rig.head[1]; cv.oy += rig.hair[1]; cv.skew = ramp(M.head.y - 3 + hd, M.head.y + 6 + hd, rig.hair[0]); }  // rambut tertinggal dari kepala
    hair('front');
    if (RT) onHead();
    layer('head');
    // 7b. lengan terangkat di depan kepala (sorak/peregangan tampak samping)
    off(0); arms('over');
    // 8. properti yang dipegang + tangan di atasnya
    off(0);
    if (rig.prop) {
      SE.Acc.drawProp(cv, M, V, rig, P.prop);
      rig.arms.forEach(function (a) { if (a.z === 'front') SE.Body.drawHand(cv, M, a); });
    }
    if (top.post) top.post(cv, M, V, rig);
    if (rig.smear) cv.commit(cv.mask().poly(rig.smear), 'blade', { lv: 4, cast: false });
    weapon('front');
    if (rig.knife) tip = SE.Rpg.drawKnife(cv, M, rig);
    cv.ox = 0; cv.oy = 0;
    if (rig.glint && tip) [[0, 0, 4], [-1, 0, 4], [1, 0, 4], [0, -1, 4], [0, 1, 4], [-2, 0, 3], [2, 0, 3], [0, -2, 3], [0, 2, 3]].forEach(function (g) { cv.dot(tip[0] + g[0], tip[1] + g[1], 'blade', g[2]); });  // kilat di ujung pedang: ancang-ancang berat
    var turn = rig.spin || rig.air ? SE.RT.settle(cv, rig.spin || 0, rig.air, M.footY, V.flip, o.turn) : null;
    var data = cv.render({ index: o.index });
    if (o.part === 'upper') return cut(data);
    // event frame (mis. proyektil lepas dari tangan), koordinat fisik dari kiri-atas frame
    var events = [];
    function px(x) { x = Math.round(x); return V.flip ? M.W - 1 - x : x; }
    function ev(type, p, box) {
      var e = { type: type, x: Math.max(0, Math.min(M.W - 1, px(p[0]))), y: Math.max(0, Math.min(M.H - 1, Math.round(p[1]))) };
      if (box) {  // daerah kena, dipotong ke dalam frame; arah kanan dicerminkan
        var x0 = Math.max(0, Math.floor(box[0])), y0 = Math.max(0, Math.floor(box[1])), x1 = Math.min(M.W, Math.ceil(box[2])), y1 = Math.min(M.H, Math.ceil(box[3]));
        e.hitbox = { x: V.flip ? M.W - x1 : x0, y: y0, w: x1 - x0, h: y1 - y0 };
      }
      events.push(e);
    }
    if (rig.release) ev('release', rig.release);
    else if ((pose === 'attack' || pose === 'stab') && frame === PD.hit) {
      var hand = SE.Body.handPos(rig.hold);
      if (W && W.grip === 'shoot' && !rig.knife) ev('release', tip || hand);
      else {
        // titik kontak: 3/4 panjang senjata dari tangan (tanpa senjata: kepalan); kotak kena = senjata + 2 px
        var el = rig.hold.pts[rig.hold.pts.length - 2], fd = [hand[0] - el[0], hand[1] - el[1]], fl = Math.hypot(fd[0], fd[1]) || 1;
        var end = tip || [hand[0] + fd[0] / fl * 1.5, hand[1] + fd[1] / fl * 1.5], k = W ? 0.75 : 1;
        var hp = [hand[0] + (end[0] - hand[0]) * k, hand[1] + (end[1] - hand[1]) * k];
        ev('hit', hp, [Math.min(hand[0], end[0]) - 2, Math.min(hand[1], end[1]) - 2, Math.max(hand[0], end[0]) + 3, Math.max(hand[1], end[1]) + 3]);
      }
    }
    if (pose === 'jump' && (frame === PD.takeoff || frame === PD.land)) ev(frame === PD.takeoff ? 'takeoff' : 'land', [M.cx, M.footY + 1]);
    return { w: M.W, h: M.H, data: data, anchor: { x: M.cx, y: M.footY + 1 }, events: events, palette: cv.palette(), index: cv.ix, ao: cv.ao, turn: turn, oob: cv.oob, edge: !!cv.edgeTouch };
  }

  // ramp tiap bahan, urut seperti di index
  SE.characterMats = function (P) { var cv = new SE.Canvas(1, 1); defMats(cv, P.class && !P.gear ? SE.Rpg.applyClass(P, P.class) : P); return cv.mats; };
  SE.renderCharacter = renderCharacter;
  SE.mixHex = mix;
})(typeof globalThis !== 'undefined' ? globalThis : this);
