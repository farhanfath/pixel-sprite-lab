/* Sprite Lab — icons.js (manifest 1.15, opt-in with --icons)
 * 16x16 HUD icons in named groups, drawn with the engine canvas (shading and outline like everything else).
 * GROUPS[group][id] = draw(cv) on a 16x16 canvas. Icons.render(group, id) -> { w, h, data, palette }.
 * skill.lindungi (ELYVANE GDD v0.5 6c, Paladin "Lindungi"): the shield shown over the ally the Paladin guards for a round:
 * a heater shield, gold rim, blue face, gold cross.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine || (g.SpriteEngine = {});
  var SIZE = 16;
  // the shield's outline inside a 16x16 frame (x 1..14, y 1..14), the outline drawn around it
  var SHIELD = ['##############', '##############', '##############', '##############', '##############', '##############',
    '.############.', '.############.', '..##########..', '..##########..', '...########...', '....######....', '.....####.....', '......##......'];
  function lindungi(cv) {
    cv.def('rim', '#d9a23a'); cv.def('face', '#4a78c0');
    var out = cv.mask().rows(1, 1, SHIELD), face = cv.mask();
    for (var y = 0; y < SIZE; y++) for (var x = 0; x < SIZE; x++) if (out.has(x, y) && out.has(x - 1, y) && out.has(x + 1, y) && out.has(x, y - 1) && out.has(x, y + 1)) face.set(x, y);
    cv.commit(out, 'rim', { hi: 'tl', sh: 'br' });
    cv.commit(face, 'face', { hi: 'tl', sh: 'br' });
    cv.commit(cv.mask().rect(7, 3, 2, 9).rect(5, 5, 6, 2), 'rim', { lv: 4 });
  }
  var GROUPS = { skill: { lindungi: lindungi } };
  function render(group, id) {
    var G = Object.prototype.hasOwnProperty.call(GROUPS, group) ? GROUPS[group] : null;
    if (!G || !Object.prototype.hasOwnProperty.call(G, id)) throw new Error('unknown icon: ' + group + '.' + id);
    var cv = new SE.Canvas(SIZE, SIZE);
    G[id](cv);
    return { w: SIZE, h: SIZE, data: cv.render({ ao: false }), palette: cv.palette() };
  }
  SE.Icons = { SIZE: SIZE, GROUPS: GROUPS, groups: Object.keys(GROUPS), list: function (group) { return Object.keys(GROUPS[group]); }, render: render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
