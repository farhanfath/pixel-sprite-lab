/* Sprite Lab — battle-ui.js (manifest 1.24, opt-in with --battle-ui)
 * Two small pieces for ELYVANE's battle HUD, original: crit_plate (52x20), the slanted plate behind a critical hit's number (text = the
 * box its number is centred in), and exp (16x16), the EXP icon: a violet star, apart from gold Koin, green HP and blue MP.
 */
(function (g) {
  'use strict';
  var SE = g.SpriteEngine;
  function critPlate(cv) {
    cv.def('shard', '#d8483c').def('plate', '#4a1c2c').def('rim', '#e6b13e');
    cv.commit(cv.mask().poly([[9, 2], [50, 1], [43, 17], [2, 18]]), 'shard', { hi: 'tl', sh: 'br' });
    cv.commit(cv.mask().poly([[10, 4], [47, 3], [42, 15], [5, 16]]), 'plate', { lv: 3 });
    cv.commit(cv.mask().seg(11, 4, 46, 3, 1), 'rim', { lv: 4 });
    cv.commit(cv.mask().seg(6, 15, 24, 15, 1), 'rim', { lv: 2 });
  }
  function exp(cv) {
    cv.def('star', '#a868dc').def('glint', '#f6f3ec');
    cv.commit(cv.mask().rows(1, 1, ['......#......', '......#......', '.....###.....', '.....###.....', '#############', '.###########.', '..#########..',
      '...#######...', '...#######...', '..#########..', '..####.####..', '.###.....###.', '.#.........#.']), 'star', { hi: 'tl', sh: 'br' });
    cv.commit(cv.mask().rect(6, 5, 1, 3).rect(5, 6, 3, 1), 'glint', { lv: 4 });
  }
  var ITEMS = { crit_plate: { w: 52, h: 20, draw: critPlate, text: { x: 8, y: 4, w: 36, h: 12 } }, exp: { w: 16, h: 16, draw: exp } };
  function render(id) { var it = ITEMS[id], cv = new SE.Canvas(it.w, it.h); it.draw(cv); return { w: it.w, h: it.h, data: cv.render({ ao: false }), oob: cv.oob }; }
  SE.BattleUi = { items: ITEMS, list: Object.keys(ITEMS), render: render };
})(typeof globalThis !== 'undefined' ? globalThis : this);
