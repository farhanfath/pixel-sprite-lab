/* Sprite Lab — battle-bg-hutan.js (manifest 1.24, opt-in with --battle-bg-hutan)
 * Hutan Tepi by day seen from the side: the battle backdrop for ELYVANE chapter 1's forest screens, 480x270, original.
 * BattleBgHutan.render() -> { w, h, data } (opaque, always the same pixels). The trees, bushes and rocks are the approved kit's own sprites
 * (env-hutan.js) at 1:1, in four layers: each layer further back is mixed more towards the haze. Light from the top left, as in the kit.
 * As in Gua Lumut the back ends at floorY (110) and the floor below it is flat. The floor under the fighters is pale dry earth: neither
 * bright green (Lendir Lumut, poison) nor dark brown (Babi Hutan Raja); the grass is muted and stays behind and beside them.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine, V = SE.Village, W = V.W, H = V.H, FLOOR = 110, rnd = V.rnd, dith = V.dith, R = SE.color.ramp, hex = SE.color.hex2rgb;
  // the kit's materials; earth and grass are its dirt and grass, greyed so the units keep the strongest colours
  var M = { leaf: R('#5f9c48'), leafD: R('#3f7a50'), bark: R('#7a5233'), moss: R('#5f8f3a'), rock: R('#9a8f80'), grass: R('#7d9a58'), dirt: R('#b39d79') };
  var HAZE = hex('#dbe6b4'), BACK = hex('#6f9a78'), SUN = hex('#fff3c4'), DEEP = hex('#2c4a42');
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }
  // smooth noise in [0, 1): one hash per sx x sy cell, eased between them
  function noise(x, y, sx, sy, k) {
    var i = Math.floor(x / sx), j = Math.floor(y / sy), u = x / sx - i, v = y / sy - j;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    var n = function (a, b) { return rnd(i + a + k * 131, j + b + k * 57); };
    return (n(0, 0) * (1 - u) + n(1, 0) * u) * (1 - v) + (n(0, 1) * (1 - u) + n(1, 1) * u) * v;
  }

  /* ---------- the forest behind ---------- */
  // open air between the trees: brightest in the middle, flat bands dithered where they meet
  function air(a) {
    var C = [mix(M.leafD[2], HAZE, 0.3), mix(M.leafD[3], HAZE, 0.42), mix(M.leaf[3], HAZE, 0.55), mix(M.leaf[4], HAZE, 0.62), HAZE, mix(HAZE, SUN, 0.6)];
    a.rect(0, 0, W, FLOOR + 6, function (x, y) {
      var d = Math.sqrt(Math.pow((x - 240) / 215, 2) + Math.pow((y - 74) / 92, 2)), q = Math.max(0, Math.min(4.99, 5.3 - d * 4.6)), i = Math.floor(q);
      return C[(q - i - 0.7) / 0.3 > dith(x, y) ? i + 1 : i];
    });
  }
  // a kit sprite, its foot at (cx, fy), mixed t towards colour c
  function put(a, id, cx, fy, c, t, flip) {
    var s = SE.Env.render('hutan_' + id), x0 = cx - s.anchor.x, y0 = fy - s.anchor.y;
    for (var y = 0; y < s.h; y++) for (var x = 0; x < s.w; x++) {
      var i = (y * s.w + (flip ? s.w - 1 - x : x)) * 4;
      if (s.data[i + 3] === 255) a.px(x0 + x, y0 + y, mix([s.data[i], s.data[i + 1], s.data[i + 2]], c, t));
    }
  }
  // furthest: thin trunks and one line of crowns, two flat tones
  function far(a) {
    var body = mix(M.leafD[3], HAZE, 0.6), lit = mix(M.leaf[4], HAZE, 0.62), stem = mix(M.bark[3], HAZE, 0.62);
    for (var x = 4, k = 0; x < W; x += 13 + Math.floor(rnd(k, 5) * 9), k++) {
      if (Math.abs(x - 240) < 22) continue;
      a.rect(x, 30, 2 + (k % 2), 74, stem);
      var r = 11 + rnd(k, 6) * 7, cy = 30 + rnd(k, 7) * 20 + 14 * (1 - Math.min(1, Math.abs(x - 240) / 90));
      a.ell(x, cy, r, r * 0.72, body).ell(x - 2, cy - 3, r * 0.6, r * 0.34, lit);
    }
    a.rect(0, 88, W, 24, function (px, py) { return py > 98 - noise(px, 0, 9, 9, 3) * 10 ? mix(M.leaf[2], HAZE, 0.48) : null; });
  }
  var MID = [['tree_cemara', 40, 101], ['tree_rindang', 72, 102], ['tree_cemara', 104, 99], ['tree_rindang', 150, 101], ['tree_cemara', 184, 100], ['tree_rindang', 304, 101], ['tree_cemara', 340, 100], ['tree_rindang', 382, 102], ['tree_cemara', 410, 99], ['tree_rindang', 440, 103]];
  var NEAR = [['tree_rindang', 50, 109], ['tree_pakis', 94, 108], ['tree_rindang', 140, 109], ['tree_cemara', 184, 107], ['tree_cemara', 297, 106], ['tree_pakis', 330, 109], ['tree_cemara', 372, 107], ['tree_rindang', 410, 109]];
  // the sun through the gap: slanted shafts, one flat step lighter
  function shafts(a) {
    [[196, 13], [222, 20], [256, 11]].forEach(function (s) {
      for (var y = 0; y < FLOOR; y++) for (var x = 0; x < s[1] + y * 0.08; x++) {
        var px = Math.round(s[0] + y * 0.36 + x), i = (y * W + px) * 4;
        a.px(px, y, mix([a.d[i], a.d[i + 1], a.d[i + 2]], SUN, 0.16));
      }
    });
  }
  // undergrowth: a dark hedge along the foot of the trees, open where the trail goes in; it draws the line at floorY
  function hedge(a) {
    for (var x = 0; x < W; x++) {
      var gap = Math.abs(x - 240) - 19; if (gap < 0) continue;
      var h = Math.min(18, 3 + gap * 0.6) * (0.55 + 0.6 * noise(x, 0, 11, 9, 11)) + rnd(x >> 1, 12) * 3, y0 = Math.round(FLOOR - h);
      a.rect(x, y0, 1, FLOOR - y0, function (px, py) {
        var j = py - y0, n = rnd(px >> 1, py + 40);
        return mix(M.leafD[j === 0 ? 4 : j < 4 ? (n < 0.35 ? 4 : 3) : j > h - 2 - 2 * n ? 1 : n < 0.16 ? 3 : 2], HAZE, 0.12);
      });
    }
    put(a, 'rock_mossy', 219, 111, DEEP, 0.05); put(a, 'rock', 262, 111, DEEP, 0.05, true); put(a, 'mushrooms', 428, 111, DEEP, 0.1);
  }
  // two old trunks close to the viewer frame the stage, outside the fighters
  function trunks(a) {
    [[9, 12, 118], [470, 10, 115]].forEach(function (t, k) {
      a.rect(t[0] - 24, 0, 48, t[2], function (x, y) {
        var flare = Math.pow(Math.max(0, (y - t[2] + 20) / 20), 2) * (8 + 4 * noise(x, 0, 6, 9, k + 60)), w = t[1] + flare + noise(0, y, 9, 17, k + 62) * 2, d = (x - t[0]) / w;
        if (Math.abs(d) > 1) return null;
        if (Math.abs(d) > 1 - 1 / w) return M.bark[0];
        var groove = noise(x, y, 3, 19, k + 64), lv = d < -0.55 ? 3 : d < 0.25 ? 2 : 1;
        if (groove > 0.7) lv = Math.max(0, lv - 1);
        if (groove < 0.2 && d < 0.2) lv++;
        if (noise(x, y, 7, 9, k + 66) > 0.72 - Math.max(0, y - 80) * 0.006 && d < 0.5) return mix(M.moss[d < -0.2 ? 3 : 2], DEEP, 0.15);
        return mix(M.bark[lv], DEEP, 0.2);
      });
    });
  }
  // the crowns overhead: low at both sides, gone behind the turn queue
  function overhead(a) {
    [[120, -5, 18, 12], [96, -2, 20, 15], [70, 2, 22, 16], [46, 6, 24, 18], [20, 12, 26, 18], [-2, 22, 20, 16], [352, -5, 18, 12], [378, -3, 21, 15], [404, 1, 22, 15], [430, 5, 22, 18], [458, 10, 26, 18], [482, 21, 18, 17]].forEach(function (e, k) {
      var edge = function (x, y) { var u = (x - e[0]) / e[2], v = (y - e[1]) / e[3]; return u * u + v * v + (noise(x, y, 5, 4, k + 20) - 0.5) * 0.34; };
      a.ell(e[0], e[1], e[2] * 1.15, e[3] * 1.15, function (x, y) {
        var q = edge(x, y); if (q > 1) return null;
        if (edge(x, y + 1) > 1 || edge(x + 1, y) > 1 || edge(x - 1, y) > 1) return M.leafD[0];
        var l = ((x - e[0]) / e[2] + (y - e[1]) / e[3]) + (noise(x, y, 6, 4, k + 40) - 0.5) * 1.5;
        return mix(M.leafD[l > 0.75 ? 1 : l > -0.1 ? 2 : 3], DEEP, 0.18);
      });
    });
  }

  /* ---------- the floor ---------- */
  // < 1: bare earth. A wide clearing where the units stand, and the trail in from the gap
  function clearing(x, y) {
    var u = Math.abs(x - 238) / 222, v = Math.abs(y - 172) / 58, d = Math.pow(u, 2.6) + Math.pow(v, 2.6);
    if (y < 132) d = Math.min(d, Math.abs(x - 240) / (17 + (y - FLOOR) * 1.7));
    return d + (noise(x, y, 30, 9, 1) - 0.5) * 0.9 + (noise(x, y, 7, 3, 2) - 0.5) * 0.2;
  }
  // small flat marks, larger towards the viewer: blades in the grass (also over its edge), cracks and clods in the earth
  function marks(a) {
    for (var y = FLOOR + 3; y < H; y += 3) for (var x = 0, z = y < 140 ? 0 : y < 190 ? 1 : 2; x < W; x += 6 + z) {
      var r = rnd(x, y + 300), px = x + Math.floor(rnd(x, y + 301) * 6), py = y + Math.floor(rnd(x, y + 302) * 3), c = clearing(px, py);
      if (c > 0.97 ? r < 0.6 : c > 0.6 && r < 0.05) {
        for (var i = 0, tip = noise(px, py, 38, 9, 4) > 0.64 ? 3 : 4; i <= z + 1; i++) a.px(px, py - i, M.grass[i > z ? tip : 2]).px(px + 2, py - i + 1, M.grass[1 + (i > 0)]);
      } else if (c < 0.9 && r < 0.07) a.rect(px, py, 3 + z, 1, M.dirt[2]).px(px + 3 + z, py + 1, M.dirt[2]);
      else if (c < 0.9 && r > 0.96) a.rect(px, py, 2 + z, 1, M.dirt[4]).rect(px + 1, py + 1, 2 + z, 1, M.dirt[2]);
    }
  }
  function floor(a) {
    a.rect(0, FLOOR, W, H - FLOOR, function (x, y) {
      if (clearing(x, y) > 1) {
        if (clearing(x, y + 1) <= 1) return M.grass[1];            // the turf's lip over the earth
        var n = noise(x, y, 38, 9, 4);
        return M.grass[n > 0.64 ? 2 : 3];
      }
      if (clearing(x, y - 1) > 1 || clearing(x, y - 2) > 1) return M.dirt[2];  // its shadow
      var t = noise(x, y, 52, 7, 6) * 0.7 + noise(x, y, 13, 3, 7) * 0.3;
      return t > 0.66 ? mix(M.dirt[3], M.dirt[4], 0.3) : t < 0.33 ? mix(M.dirt[3], M.dirt[2], 0.4) : M.dirt[3];
    });
    marks(a);
    // shade of the trees on the first rows
    a.rect(0, FLOOR, W, 5, function (x, y) {
      if (y > FLOOR + 1 + noise(x, 0, 12, 9, 8) * 4) return null;
      var i = (y * W + x) * 4; return mix([a.d[i], a.d[i + 1], a.d[i + 2]], DEEP, Math.abs(x - 240) < 19 ? 0.18 : 0.42);
    });
    // flat litter: fallen leaves and pebbles, small, off the middle of the fighting ground
    for (var k = 0; k < 34; k++) {
      var x = Math.floor(rnd(k, 90) * W), y = 124 + Math.floor(rnd(k, 91) * 86);
      if (clearing(x, y) > 0.95) continue;
      if (k % 3) a.px(x, y, M.dirt[1]).px(x + 1, y, M.moss[2]).px(x + 1, y - 1, M.moss[3]);
      else a.rect(x, y, 3, 1, M.rock[2]).rect(x, y - 1, 2, 1, M.rock[4]).px(x + 2, y - 1, M.rock[3]).rect(x, y + 1, 3, 1, M.dirt[2]);
    }
    // small flowers in the grass at the sides
    [[14, 132], [30, 150], [9, 176], [22, 204], [468, 136], [452, 126], [471, 168], [458, 200], [70, 120], [402, 121]].forEach(function (p, i) {
      if (clearing(p[0], p[1]) > 1.1) a.px(p[0], p[1], i % 2 ? '#e8e2cc' : '#dcb060').px(p[0] + 2, p[1] + 1, i % 2 ? '#dcb060' : '#e8e2cc').px(p[0], p[1] + 1, M.grass[1]).px(p[0] + 2, p[1] + 2, M.grass[1]);
    });
  }

  function paint() {
    var a = new V.Art();
    air(a); far(a);
    MID.forEach(function (t, i) { put(a, t[0], t[1], t[2], HAZE, 0.42, i % 2); });
    shafts(a);
    NEAR.forEach(function (t, i) { put(a, t[0], t[1], t[2], BACK, 0.24, i % 2); });
    hedge(a); floor(a); trunks(a); overhead(a);
    return a.d;
  }
  var cache = null;
  SE.BattleBgHutan = { id: 'hutan-tepi', name: 'Hutan Tepi', W: W, H: H, floorY: FLOOR, render: function () { if (!cache) cache = paint(); return { w: W, h: H, data: new Uint8ClampedArray(cache) }; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
