/* Sprite Lab — character.js
 * Menyusun satu frame karakter: material dari preset, urutan lapisan, lalu render RGBA.
 * renderCharacter(preset, {size:'L'|'S', pose, dir, frame}) -> {w,h,data,anchor,oob,edge}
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
  }

  function renderCharacter(P, o) {
    var M = SE.METRICS[o.size || 'L'];
    if (!M) throw new Error('unknown size: ' + o.size);
    var cv = new SE.Canvas(M.W, M.H);
    defMats(cv, P);
    var dir = o.dir || 'down';
    var V = { dir: dir, front: dir === 'down', back: dir === 'up', side: dir === 'left' || dir === 'right', flip: dir === 'right' };
    var rig = SE.Poses.rig(M, o.pose || 'idle', dir, o.frame || 0);
    var top = SE.Outfit.tops[P.top.style], bot = SE.Outfit.bottoms[P.bottom.style];
    if (!top) throw new Error('unknown top.style: ' + P.top.style);
    if (!bot) throw new Error('unknown bottom.style: ' + P.bottom.style);
    var accs = (P.acc || []).map(function (id) { var a = SE.Acc.items[id]; if (!a) throw new Error('unknown accessory: ' + id); return a; });
    var sleeve = Object.assign({}, top.sleeve, P.top.sleeve || {});
    cv.flip = V.flip;
    function off(dy, dx) { cv.oy = dy || 0; cv.ox = dx || 0; }
    function layer(name) { accs.forEach(function (a) { if (a.layer === name) a.draw(cv, M, V, rig, P); }); }
    function arms(z) { rig.arms.forEach(function (a) { if (a.z === z) SE.Body.drawArm(cv, M, a, sleeve); }); }

    // 1. bayangan tanah
    cv.groundShadow(M.cx, M.shadow.cy, V.side ? M.shadow.rx * 0.8 : M.shadow.rx, M.shadow.ry, 84);
    // 2. rambut belakang
    off(rig.body + rig.head[1], rig.head[0]); SE.Hair.draw(cv, M, V, P, 'behind');
    // 3. lengan jauh / di belakang badan
    off(0); arms('back');
    // 4. kaki + sepatu (berselang: kaki jauh, sepatunya, kaki dekat, sepatunya)
    var shH = SE.Outfit.shoeH(P.shoes.style, M);
    rig.onLeg = function (lg) { SE.Outfit.drawShoe(cv, M, V, lg, P.shoes.style); };
    bot.draw(cv, M, V, rig, shH);
    if (bot.over) bot.over(cv, M, V, rig);
    // 5. badan
    off(rig.body);
    top.base(cv, M, V, P.top);
    layer('inner');
    if (top.over) top.over(cv, M, V, P.top);
    if (bot.belt && top.tuck) SE.Outfit.belt(cv, M, V, M.torso.y + M.torso.h - 1);
    layer('outer');
    if (top.neck) top.neck(cv, M, V);
    accs.forEach(function (a) { if (a.mid) a.mid(cv, M, V, rig, P); });
    // 6. lengan depan
    off(0); arms('front'); layer('arms');
    // 7. leher, kepala, wajah, rambut, aksesori kepala
    off(rig.body);
    SE.Body.drawNeck(cv, M, V);
    if (top.outer) top.outer(cv, M, V);
    off(rig.body + rig.head[1], rig.head[0]);
    layer('neck');
    SE.Body.drawHead(cv, M, V);
    SE.Body.drawFace(cv, M, V, rig, P);
    SE.Hair.draw(cv, M, V, P, 'front');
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
    cv.ox = 0; cv.oy = 0;
    var data = cv.render();
    // event frame (mis. proyektil lepas dari tangan), koordinat fisik dari kiri-atas frame
    var events = [];
    if (rig.release) { var rx = Math.round(rig.release[0]); events.push({ type: 'release', x: V.flip ? M.W - 1 - rx : rx, y: Math.round(rig.release[1]) }); }
    return { w: M.W, h: M.H, data: data, anchor: { x: M.cx, y: M.footY + 1 }, events: events, oob: cv.oob, edge: !!cv.edgeTouch };
  }

  SE.renderCharacter = renderCharacter;
  SE.mixHex = mix;
})(typeof globalThis !== 'undefined' ? globalThis : this);
