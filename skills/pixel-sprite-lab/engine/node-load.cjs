// Memuat semua modul mesin (UMD klasik) di Node, urutannya sama dengan <script> di index.html.
const path = require('path');
const FILES = ['engine/palette.js', 'engine/raster.js', 'engine/parts-body.js', 'engine/parts-hair.js', 'engine/parts-outfit.js',
  'engine/parts-acc.js', 'engine/poses.js', 'engine/rpg.js', 'engine/rpg-advanced.js', 'engine/character.js', 'engine/env-kit.js', 'engine/env-cave.js', 'engine/env-hutan.js', 'engine/atlas.js', 'engine/vfx.js', 'engine/vfx-sheet.js', 'engine/sfx.js', 'engine/status.js', 'engine/skills.js', 'engine/battle.js', 'engine/foes.js', 'engine/foes-map.js', 'engine/icons.js', 'engine/icons-elyvane.js', 'engine/village.js', 'engine/battle-bg.js', 'engine/battle-bg-hutan.js', 'engine/battle-ui.js', 'presets.js'];
for (const f of FILES) {
  const p = path.join(__dirname, '..', f);
  try { require(p); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && (f === 'engine/env-kit.js' || f === 'engine/env-cave.js')) continue; throw e; }
}
module.exports = globalThis.SpriteEngine;
module.exports.FILES = FILES;
