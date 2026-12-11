// Pixel Sprite Lab: export-sheet.mjs
// Writes one PNG sheet per character per size, an environment atlas and manifest.json.
// No dependencies: the engine is loaded through engine/node-load.cjs, PNGs are written by the engine's
// own encoder with Node's built-in zlib.
// Usage: node export-sheet.mjs [--chars characters.json] [--out dir]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';

const require = createRequire(import.meta.url);
const SE = require('./engine/node-load.cjs');

export const SIZES = { L: '32x48', S: '24x32' };

const USAGE = `Usage: node export-sheet.mjs [--chars <file.json>] [--out <dir>]
  --chars  JSON array of character definitions (same fields as presets.js). Default: the built-in presets.
  --out    output folder. Default: ./export in the current directory.`;

function png(img) { return Buffer.from(SE.Atlas.encodePNG(img.w, img.h, img.data, (b) => zlib.deflateSync(b, { level: 9 }))); }

// Reads a --chars file: fills id/accent/team defaults and renders one frame of each so bad input fails early with its name.
export function loadChars(file) {
  const list = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(list) || !list.length) throw new Error(`${file}: expected a non-empty JSON array of characters`);
  const ids = new Set();
  return list.map((c, i) => {
    const label = `${file}[${i}]${c && c.name ? ` (${c.name})` : ''}`;
    if (!c || typeof c.name !== 'string' || !c.name.trim()) throw new Error(`${label}: "name" is required`);
    for (const k of ['hair', 'top', 'bottom', 'shoes']) if (!c[k] || typeof c[k].style !== 'string') throw new Error(`${label}: "${k}.style" is required`);
    const p = { accent: '#d9a441', team: 'custom', teamName: 'Custom', acc: [], ...c };
    p.id = String(c.id || c.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!p.id) throw new Error(`${label}: cannot make a file name from id/name`);
    if (ids.has(p.id)) throw new Error(`${label}: duplicate id "${p.id}"`);
    ids.add(p.id);
    if (!SE.Hair.styles[p.hair.style]) throw new Error(`${label}: unknown hair.style "${p.hair.style}" (one of: ${SE.Hair.list.join(', ')})`);
    if (!SE.Outfit.shoes[p.shoes.style]) throw new Error(`${label}: unknown shoes.style "${p.shoes.style}" (one of: ${Object.keys(SE.Outfit.shoes).join(', ')})`);
    try { SE.renderCharacter(p, { size: 'L', pose: 'idle', dir: 'down', frame: 0 }); }
    catch (e) { throw new Error(`${label}: ${e.message}`); }
    return p;
  });
}

// Environment atlas: simple shelf packing, 256 px wide, every animation frame is its own cell.
function buildEnv() {
  const W = 256, cells = [];
  SE.Env.list.forEach((id) => {
    const it = SE.Env.items[id];
    for (let f = 0; f < (it.frames || 1); f++) cells.push({ id, f, r: SE.Env.render(id, f) });
  });
  const order = cells.slice().sort((a, b) => b.r.h - a.r.h || a.id.localeCompare(b.id));
  let x = 0, y = 0, rowH = 0;
  order.forEach((c) => {
    if (x + c.r.w > W) { x = 0; y += rowH; rowH = 0; }
    c.x = x; c.y = y; x += c.r.w; rowH = Math.max(rowH, c.r.h);
  });
  const img = new SE.Atlas.Image(W, y + rowH);
  const items = {};
  cells.forEach((c) => {
    img.blit(c.r.data, c.r.w, c.r.h, c.x, c.y, 1);
    const it = SE.Env.items[c.id];
    const e = items[c.id] || (items[c.id] = {
      name: it.name, kind: it.kind, frames: [],
      anchor: c.r.anchor, footprint: c.r.footprint, seats: c.r.seats ? c.r.seats.map((s) => ({ id: s.id, dx: s.dx, dy: s.dy, dir: s.dir })) : null,
      onDesk: c.r.onDesk, loop: (it.frames || 1) > 1
    });
    e.frames.push({ x: c.x, y: c.y, w: c.r.w, h: c.r.h, duration: (it.frames || 1) > 1 ? 260 : 0 });
  });
  return { img, items };
}

export function buildAll(presets = SE.PRESETS) {
  const files = {};
  const manifest = {
    format: 'pixel-sprite-atlas', version: 1, generator: 'export-sheet.mjs',
    conventions: {
      directions: SE.Poses.DIRS,
      poses: SE.Poses.list,
      animationName: '<pose>_<dir>',
      sheetLayout: 'row = pose x direction (poses order, then directions order), column = frame',
      anchor: 'foot point (bottom centre of the feet) from the frame top-left; place it on the floor and use its y for depth sorting',
      durationUnit: 'ms', tile: SE.Env.TILE
    },
    teams: {},
    characters: {},
    env: null
  };
  presets.forEach((p) => {
    if (!manifest.teams[p.team]) manifest.teams[p.team] = { name: p.teamName, accent: p.accent };
    const ch = { name: p.name, team: p.team, teamName: p.teamName, accent: p.accent, sizes: {} };
    for (const [k, label] of Object.entries(SIZES)) {
      const sh = SE.Atlas.buildCharacterSheet(p, k);
      const rel = `chars-${label}/${p.id}.png`;
      files[rel] = sh.image;
      ch.sizes[label] = { sheet: rel, sheetW: sh.image.w, sheetH: sh.image.h, frameW: sh.frameW, frameH: sh.frameH, anchor: sh.anchor, animations: sh.animations };
    }
    manifest.characters[p.id] = ch;
  });
  const env = buildEnv();
  files['env.png'] = env.img;
  manifest.env = { sheet: 'env.png', sheetW: env.img.w, sheetH: env.img.h, tile: SE.Env.TILE, items: env.items };
  return { manifest, files };
}

function main(argv) {
  let out = path.resolve('export'), chars = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { console.log(USAGE); return 0; }
    if ((a === '--out' || a === '--chars') && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      if (a === '--out') out = path.resolve(argv[++i]); else chars = path.resolve(argv[++i]);
    } else { console.error(`Unknown or incomplete argument: ${a}\n${USAGE}`); return 2; }
  }
  let presets;
  try { presets = chars ? loadChars(chars) : SE.PRESETS; }
  catch (e) { console.error(`Error: ${e.message}`); return 1; }
  const { manifest, files } = buildAll(presets);
  let n = 0, bytes = 0;
  for (const [rel, img] of Object.entries(files)) {
    const p = path.join(out, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const b = png(img); fs.writeFileSync(p, b); n++; bytes += b.length;
  }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
  console.log(`exported ${presets.length} characters: ${n} PNG (${(bytes / 1024).toFixed(0)} KB) + manifest.json -> ${path.relative(process.cwd(), out) || out}`);
  return 0;
}

// realpath on both sides: an installed skill is often reached through a symlink or junction
const isMain = process.argv[1] && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) process.exitCode = main(process.argv.slice(2));
