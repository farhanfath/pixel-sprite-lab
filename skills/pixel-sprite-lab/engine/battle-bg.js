/* Sprite Lab — battle-bg.js (manifest 1.17, opt-in with --battle-bg)
 * Gua Lumut seen from the side: ELYVANE's battle backdrop, one 480x270 picture for all three cave floors, original.
 * BattleBg.render() -> { w, h, data } (opaque, always the same pixels). Its colours are the cave kit's (env-cave.js: rock, rtop, moss,
 * damp, void, floor), each mixed towards the kit's void: dark and low in contrast, so foes, HP bars, numbers and effects stay in front.
 * The wall ends at floorY (110). Below it the floor is flat paving only: nothing that stands up, so no foot looks blocked.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine, V = SE.Village, W = V.W, H = V.H, FLOOR = 110, rnd = V.rnd, dith = V.dith, R = SE.color.ramp;
  // the cave kit's materials
  var M = { rock: R('#5c566a'), rtop: R('#3b3546'), moss: R('#5f8f3a'), moss2: R('#93b33c'), damp: R('#4a5b66'), void: R('#2a2232'), floor: R('#7c7266') };
  var VOID = M.void[3], STEPS = 10, memo = {};
  // material m at ramp level lv, light l (0 = the void, 1 = the kit's own colour), in tenths: a soft light is a few flat bands, dithered
  // only where they meet
  function tone(m, lv, l, x, y) {
    var q = l * STEPS, i = Math.floor(q);
    if ((q - i - 0.6) / 0.4 > dith(x, y)) i++;
    i = Math.max(0, Math.min(STEPS, i));
    var k = m + lv + '/' + i;
    return memo[k] || (memo[k] = M[m][lv].map(function (v, c) { return Math.round(VOID[c] + (v - VOID[c]) * i / STEPS); }));
  }
  // light on the wall: best halfway down, less at the ceiling and towards the sides
  function wallLight(x, y) { return 0.5 - 0.24 * Math.pow(Math.abs(y - 78) / 78, 1.6) - 0.16 * Math.pow(Math.abs(x - 240) / 240, 2); }
  // light on the floor: a wide pool where the fighters stand
  function floorLight(x, y) { var a = (x - 238) / 300, b = (y - 166) / 112; return 0.68 - 0.32 * Math.min(1, a * a + b * b); }

  /* ---------- wall ---------- */
  function wall(a) {
    var y = 4, row = 0;
    while (y < 98) {
      var h = row % 3 === 1 ? 15 : 13, x = -Math.floor(rnd(row, 1) * 20);
      while (x < W) {
        var w = 22 + Math.floor(rnd(row, x + 50) * 15), d = (rnd(row, x + 90) - 0.5) * 0.12;
        block(a, x, y, w, h, d);
        x += w;
      }
      y += h; row++;
    }
    // the damp foot course of the kit's wall, moss growing up it
    a.rect(0, 98, W, FLOOR - 98, function (px, py) { var j = py - 98; return tone('damp', j === 0 ? 4 : j > 9 ? 1 : (px + 9) % 34 === 0 ? 1 : j > 6 ? 2 : 3, wallLight(px, py) - 0.02, px, py); });
  }
  // one stone: dark joint below and to the right, light on its top left corner
  function block(a, x, y, w, h, d) {
    a.rect(x, y, w, h, function (px, py) {
      var i = px - x, j = py - y, lv = 3;
      if (i === w - 1 || j === h - 1) lv = 1;
      else if ((i === 0 && j === 0) || (i === w - 2 && j === h - 2)) lv = 2;
      else if (j === 0 && i < w * 0.6) lv = 4;
      else if (i === 0 && j < h * 0.5) lv = 4;
      else if (j === h - 2 || i === w - 2) lv = 2;
      else if (rnd(px >> 1, py) < 0.012) lv = 2;
      return tone('rock', lv, wallLight(px, py) + d, px, py);
    });
  }
  // a half pillar against the wall, with a stepped head and foot
  function pilaster(a, cx) {
    a.rect(cx + 10, 22, 4, FLOOR - 22, function (px, py) { return tone('rock', 1, wallLight(px, py) - 0.12, px, py); });
    [[9, 22, FLOOR - 22], [12, 30, 5], [14, 24, 6], [12, 97, 5], [14, 102, 8]].forEach(function (s) {
      a.rect(cx - s[0], s[1], s[0] * 2, s[2], function (px, py) {
        var i = px - cx + s[0], j = py - s[1], n = s[0] * 2;
        return tone('rock', i === n - 1 || j === s[2] - 1 ? 1 : j === 0 || i === 0 ? 4 : i > n * 0.66 || (s[0] === 9 && (py - 22) % 17 === 0) ? 2 : 3, wallLight(px, py) + 0.1, px, py);
      });
    });
  }
  // the gate deeper into the cave (paduraksa, as the kit's north door): stepped lintel, dark inside
  function gate(a) {
    [[46, 98, 12], [40, 52, 46], [44, 46, 7], [36, 39, 8], [27, 33, 7], [17, 28, 6]].forEach(function (s) {
      a.rect(240 - s[0], s[1], s[0] * 2, s[2], function (px, py) {
        var i = px - 240 + s[0], j = py - s[1], n = s[0] * 2;
        return tone('rock', i === n - 1 || j === s[2] - 1 ? 1 : j === 0 || i === 0 ? 4 : s[2] > 20 && j % 12 === 11 ? 1 : i > n * 0.82 ? 2 : 3, wallLight(px, py) + 0.08, px, py);
      });
    });
    // opening: a jamb line, then darker towards the top, the floor of the passage catching the last light
    a.rect(240 - 22, 58, 44, FLOOR - 58, function (px, py) { return tone('rock', 1, 0.3, px, py); });
    a.rect(240 - 20, 60, 40, FLOOR - 60, function (px, py) { var t = (py - 60) / 50; return py > 103 ? tone('floor', 2, 0.12 + (py - 103) * 0.035, px, py) : tone('void', t > dith(px, py) * 1.4 ? 2 : 1, 1, px, py); });
    // kawung over the opening, as on the kit's doors
    [-32, 0, 32].forEach(function (dx) { a.rows(236 + dx, 40, { o: tone('rock', 4, 0.6, 0, 0), x: tone('rock', 1, 0.4, 0, 0) }, ['.oo.oo.', 'ooo.ooo', 'oo...oo', '...x...', 'oo...oo', 'ooo.ooo', '.oo.oo.'].slice(dx ? 2 : 0, dx ? 5 : 7)); });
  }
  // the cave's own rock over the stones: hangs lower at the sides, moss along its lip (none in the middle: the turn queue is there)
  function ceiling(a) {
    for (var x = 0; x < W; x++) {
      var m = Math.abs(x - 240) / 240, t = x / 9, b = Math.floor(t), f = t - b, n = rnd(b, 31) * (1 - f) + rnd(b + 1, 31) * f;
      var y1 = Math.round(5 + 24 * Math.pow(m, 2.2) + n * (3 + 9 * m));
      a.rect(x, 0, 1, y1, function (px, py) { return tone('rtop', (px * 7 + py * 13) % 16 === 3 ? 2 : py > y1 - 3 ? 2 : 3, 0.5 - m * 0.25, px, py); });
      a.px(x, y1, tone('rtop', 4, 0.55 - m * 0.2, x, y1)).px(x, y1 + 1, tone('rock', 1, 0.2, x, y1));
      var q = rnd(x >> 1, 17);
      if (q < 0.42 && m > 0.31) { var l = 2 + Math.floor(rnd(x >> 1, 18) * (4 + 9 * m)); for (var i = 0; i < l; i++) a.px(x, y1 + i, tone(i ? 'moss' : 'moss2', i < 2 ? 3 : 2, 0.66 - 0.22 * i / l - m * 0.1, x, y1 + i)); }
    }
  }

  /* ---------- floor ---------- */
  var ROWS = [110, 114, 119, 126, 135, 147, 162, 181, 204, 232, 271];
  function floor(a) {
    // paving in perspective: rows grow towards the viewer, joints run to one point above the gate
    a.rect(0, FLOOR, W, H - FLOOR, function (x, y) {
      var r = 0; while (y >= ROWS[r + 1]) r++;
      var u = function (px) { return (px - 240) / (y - 52) * 2.6 + 40 + (r % 2 ? 0.5 : 0) + (rnd(r, 7) - 0.5) * 0.3; };
      var id = Math.floor(u(x)), l = floorLight(x, y) + (rnd(id, r + 60) - 0.5) * 0.07, j = y - ROWS[r], edge = Math.floor(u(x - 1)) !== id;
      var green = moss(x, y, r);
      if (j === 0 || edge) return green && rnd(x >> 1, y >> 1) < green ? tone('moss', 2, l + 0.1, x, y) : tone('floor', 2, l - 0.06, x, y);
      if (y > 116 && j === 1 && rnd(x >> 2, y) < 0.4) return tone('floor', 4, l - 0.16, x, y);
      var n = rnd(x >> 2, y >> 1);
      if (y > 120 && n < 0.007) return tone('floor', 2, l, x, y);
      return tone('floor', 3, l, x, y);
    });
    // the wall's shadow on the first rows
    a.rect(0, FLOOR, W, 2, function (x, y) { return tone('floor', 1, y === FLOOR ? 0.2 : 0.4, x, y); });
  }
  // how much of a joint is moss: along the wall and at the far sides, never under the fighters
  function moss(x, y, r) {
    var side = Math.max(0, (Math.abs(x - 240) - 150) / 90), back = Math.max(0, (124 - y) / 14);
    return Math.min(0.7, side + back) * (rnd((x >> 4), r + 200) < 0.6 ? 1 : 0.25);
  }
  // flat moss patches at the sides, and tufts at the foot of the wall
  function growth(a) {
    [[18, 136, 24, 3], [462, 130, 26, 3], [6, 186, 30, 6], [474, 178, 28, 5], [452, 206, 18, 3]].forEach(function (p, k) {
      a.ell(p[0], p[1], p[2], p[3], function (x, y) { var dx = (x - p[0]) / p[2], dy = (y - p[1]) / p[3], n = rnd(x >> 2, (y >> 1) + k * 40); return dx * dx + dy * dy > 0.45 + n * 0.5 ? null : tone('moss', n > 0.7 ? 3 : 2, floorLight(x, y) + 0.08, x, y); });
    });
    for (var x = 0; x < W; x += 3) {
      if (Math.abs(x - 240) < 24 || rnd(x, 41) < 0.35) continue;
      var h = 2 + Math.floor(rnd(x, 42) * 5);
      for (var i = 0; i < h; i++) a.rect(x + (i > 2 ? 1 : 0), FLOOR - i, i < 2 ? 3 : 1, 1, tone(i === h - 1 ? 'moss2' : 'moss', i < 2 ? 2 : 3, 0.56 - Math.abs(x - 240) / 1600, x, i));
    }
  }

  function paint() {
    var a = new V.Art();
    wall(a); pilaster(a, 56); pilaster(a, 424); gate(a); ceiling(a); floor(a); growth(a);
    return a.d;
  }
  var cache = null;
  SE.BattleBg = { id: 'gua-lumut', name: 'Gua Lumut', W: W, H: H, floorY: FLOOR, render: function () { if (!cache) cache = paint(); return { w: W, h: H, data: new Uint8ClampedArray(cache) }; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
