/* Sprite Lab — foes-map.js
 * Map walk for foes that roam the ELYVANE dungeon map (GDD v0.4 4a), opt-in. Drawn by the family's own battle drawing at the
 * foe's own frame size (Lendir Lumut: 32x24, two tiles wide against a 32x48 character), so the map shows the same creature the
 * battle does. Four directions, each with a short idle and a 4-frame walk, in the light of the battle sprite (top left) for every
 * direction. Blobs (Lendir Lumut; chapter 1: Jamur Racun) hop (squash, take off, top, land): "down" faces the viewer, "up" shows
 * the back, "left" moves the face only. Quadrupeds (chapter 1: Babi Hutan, 48x32) trot: "right" is the battle side view, "left"
 * the same plan mirrored (the light stays top left), "down" and "up" a front and a back view with a diagonal pair of hooves
 * lifted per step. The Babi Hutan Raja (64x40, crown; ELYVANE chapter 1's boss, 1.23) walks like them, its crown drawn in every view.
 * Its poses are registered on SE.Foes.POSES and the family's poses as "map_<pose>_<dir>", outside SE.Foes.ORDER, so battle
 * presets, sheets and validation never see them.
 * MapFoes.supports(F); MapFoes.buildSheet(F, opt) -> { image, frameW, frameH, anchor, animations } (row = pose x direction,
 * POSES order then DIRS order, column = frame; animations "<pose>_<dir>").
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine;
  if (!SE || !SE.Foes) return;
  var Foes = SE.Foes, DIRS = ['down', 'up', 'left', 'right'];
  var POSES = { idle: { frames: [320, 320], loop: true }, walk: { frames: [110, 90, 120, 140], loop: true } };
  // per family that roams: frame specs for the family's draw(); lean = toward the way it goes on the side views
  var FRAMES = {
    slime: {
      idle: [{}, { sx: 1.05, sy: 0.92 }],
      // cap (the mushroom's cap swell; the slime has none): flatter on landing, so the mushroom's take-off and landing differ too
      walk: [{ sx: 1.14, sy: 0.82 }, { sx: 0.9, sy: 1.12, dy: -2, lean: 1 }, { sx: 0.96, sy: 1.04, dy: -4, lean: 1 }, { sx: 1.18, sy: 0.8, cap: 0.92 }]
    },
    quadruped: {
      idle: [{}, { by: 1, hy: 1 }],
      walk: [{ fl: 2, bl: -2 }, { by: -1, hy: -1, fl: 1, bl: -1 }, { fl: -2, bl: 2 }, { by: -1, hy: -1, fl: -1, bl: 1, tail: 1 }]
    }
  };
  // the mushroom is a blob too and hops like the slime (the blob family has one pose table)
  function kind(F) { return !F ? null : F.family === 'blob' ? 'slime' : F.family === 'quadruped' ? 'quadruped' : null; }
  function supports(F) { return !!kind(F); }

  Object.keys(FRAMES).forEach(function (k) {
    var fam = Foes.FAMILIES[k === 'slime' ? 'blob' : k];
    Object.keys(POSES).forEach(function (p) {
      DIRS.forEach(function (d) {
        var name = 'map_' + p + '_' + d, side = d === 'left' ? -1 : d === 'right' ? 1 : 0;
        Foes.POSES[name] = { frames: POSES[p].frames.slice(), loop: true };
        fam.poses[name] = FRAMES[k][p].map(function (q) { return Object.assign({}, q, { view: d, dx: (q.lean || 0) * side }); });
      });
    });
  });

  // battle, melee foes: out to the target (run, facing right, 260 ms, the last 80 braking) and home (facing left, 300 ms, the last
  // frame back in the fighting direction). Blobs hop with their map walk; the boars' map trot swings 2 px, too little to see at
  // this speed, so they gallop: gather, stretch, gather, brake
  var GALLOP = [{ by: 1, hy: 1, fl: -4, bl: 4 }, { by: -1, hy: -1, fl: 5, bl: -5, up: 3, tail: 1 }, { by: -1, hy: 0, fl: -4, bl: 4, up: 1, tail: 1 }, { bx: -1, by: 1, hy: 2, fl: 3, bl: 2, tail: 1 }];
  Object.keys(Foes.BATTLE).forEach(function (id) {
    var hop = kind(Foes.byId(id)) === 'slime', q = hop ? FRAMES.slime.walk : GALLOP;
    function go(side) { return function (f) { return Object.assign({}, f, { view: side < 0 ? 'left' : 'right' }, f.lean ? { dx: f.lean * side } : {}); }; }
    Foes.BATTLE[id].run = { frames: [60, 60, 60, 80], loop: false, rigs: q.map(go(1)) };
    Foes.BATTLE[id].home = { frames: [70, 75, 75, 80], loop: false, dir: 'left', rigs: q.slice(0, 3).map(go(-1)).concat(go(1)(q[3])) };
  });

  function buildSheet(F) {
    if (!supports(F)) throw new Error(F.id + ': no map walk for this foe yet (roaming foes so far: blobs and quadrupeds)');
    var d = Foes.dims(F.size), names = [];
    Object.keys(POSES).forEach(function (p) { DIRS.forEach(function (dir) { names.push([p, dir]); }); });
    var maxF = 0; Object.keys(POSES).forEach(function (p) { maxF = Math.max(maxF, POSES[p].frames.length); });
    var img = new SE.Atlas.Image(maxF * d.w, names.length * d.h), anims = {};
    img.palette = [];
    names.forEach(function (n, row) {
      var PD = POSES[n[0]];
      anims[n[0] + '_' + n[1]] = { pose: n[0], dir: n[1], loop: true, frames: PD.frames.map(function (dur, f) {
        var r = Foes.render(F, { pose: 'map_' + n[0] + '_' + n[1], frame: f });
        img.blit(r.data, r.w, r.h, f * d.w, row * d.h, 1);
        img.palette = SE.Atlas.mergePalette(img.palette, r.palette);
        return { x: f * d.w, y: row * d.h, w: d.w, h: d.h, duration: dur };
      }) };
    });
    return { image: img, frameW: d.w, frameH: d.h, anchor: Foes.marks(F).anchor, animations: anims };
  }

  // list = "--map-foes builtin" (the dungeon's roamer, unchanged since 1.10); chapter1 = "--map-foes chapter1" (1.19); all = every
  // built-in foe with a map walk, the crowned boss not among them (as before 1.23); boss = the chapter 1 boss, named by id (1.23)
  var all = Foes.BUILTIN.filter(function (f) { return supports(f) && (f.parts || {}).crown !== 'gold'; }).map(function (f) { return f.id; });
  SE.MapFoes = { DIRS: DIRS, POSES: POSES, supports: supports, buildSheet: buildSheet,
    list: ['lendir-lumut'], chapter1: ['jamur-racun', 'babi-hutan'], boss: ['babi-hutan-raja'], all: all };
})(typeof globalThis !== 'undefined' ? globalThis : this);
