/* Sprite Lab — foes-map.js
 * Map walk for foes that roam the ELYVANE dungeon map (GDD v0.4 4a), opt-in. Drawn by the family's own battle drawing at the
 * foe's own frame size (Lendir Lumut: 32x24, two tiles wide against a 32x48 character), so the map shows the same creature the
 * battle does. Four directions, each with a short idle and a 4-frame hop (squash, take off, top, land), in the light of the
 * battle sprite (top left) for every direction: "down" faces the viewer, "up" shows its back, "left" moves the face only.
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
      walk: [{ sx: 1.14, sy: 0.82 }, { sx: 0.9, sy: 1.12, dy: -2, lean: 1 }, { sx: 0.96, sy: 1.04, dy: -4, lean: 1 }, { sx: 1.18, sy: 0.8 }]
    }
  };
  function kind(F) { return F && F.family === 'blob' && (F.parts || {}).cap !== 'dome' ? 'slime' : null; }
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

  function buildSheet(F) {
    if (!supports(F)) throw new Error(F.id + ': no map walk for this foe yet (roaming foes so far: slimes)');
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

  SE.MapFoes = { DIRS: DIRS, POSES: POSES, supports: supports, buildSheet: buildSheet,
    list: Foes.BUILTIN.filter(supports).map(function (f) { return f.id; }) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
