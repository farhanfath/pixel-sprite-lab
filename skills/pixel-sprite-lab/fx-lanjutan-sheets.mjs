// Pixel Sprite Lab: fx-lanjutan-sheets.mjs (Node only). The four advanced skills of fx-lanjutan.mjs as sheets for ELYVANE, every frame cut
// to its own pixels. One sheet per layer of a piece, so a battle loads only the skills and the formation it shows.
// A formation = the foes still standing and where they stand. A KO foe leaves the others where they are, a next wave is a row of its
// own, a lone boss keeps its place when it calls its two foes; examples/elyvane-lineups.json has every row the game has.
// Usage: node fx-lanjutan-sheets.mjs [--lineups file.json] [--only skill,...] [--pieces name,...] (--list | --sizes | --out dir)
//   --list: the pieces and the index; --sizes: one JSON line per piece (cells, files, memory), nothing written;
//   --out: the sheets (lossless WebP) and fx-advanced.json. export-sheet.mjs --fx-advanced writes chapter 1's; every chapter is about twice that.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FPS, NARROW } from './fx-dasar.mjs';
import { encodeWebP } from './webp.mjs';
import { badai_es, rantai_petir, meteor, hujan_panah_api } from './fx-lanjutan.mjs';
const SE = createRequire(import.meta.url)('./engine/node-load.cjs'), HERE = path.dirname(fileURLToPath(import.meta.url));

export const LINEUPS = path.join(HERE, 'examples/elyvane-lineups.json');
const AREA = { badai_es, meteor, hujan_panah_api }, MAX = 2048, LOOSE = 13;
const run = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

/* ---------- where the foes stand: ELYVANE src/view/battle.gd foe_spot (FOE_ROWS, LONE_ROWS, BOSS_GAP, CALLED_GAP) ---------- */
const ROW = 22, LONE_ROWS = [1, 0, 2], BOSS_GAP = 25, CALLED_GAP = 40, looks = {};
// a foe as the effects need it: its frame's width, its height, and the middle of its body from its feet
const look = (id) => { if (looks[id]) return looks[id]; const F = SE.Foes.byId(id); if (!F) throw new Error(`no foe ${id}`); const m = SE.Foes.marks(F); return (looks[id] = { w: m.w, h: m.anchor.y - m.box.y, mid: m.center.y - m.anchor.y }); };
// every foe of a row from the middle row's place, as fx-lanjutan.mjs draws (the party at -x); narrow = the called foe close to the party
export function stand({ foes, calls = [] }) {
  const ids = foes.concat(calls), l = ids.map(look), lone = foes.length === 1;
  return ids.map((id, i) => { const row = lone ? LONE_ROWS[i] : i, clear = (l[i].w + l[lone ? 0 : Math.min(1, l.length - 1)].w) / 2;
    return { id, x: row === 1 ? 0 : lone ? -(clear + BOSS_GAP + (row === 2 ? CALLED_GAP : 0)) : -clear * (1 - row), y: (row - 1) * ROW, ...l[i], narrow: lone && i === 2 }; });
}
const spot = ({ x, y, w, h }) => ({ x, y, w, h });
// where the leap leaves the first body, enters the second and finds its feet, from the first one's feet
const leap = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.sign(dx); return [[d * a.w * 0.26, a.mid], [dx - d * b.w * 0.16, dy + b.mid], [dx, dy]]; };

/* ---------- the plan: which pieces there are, and which one a moment of a fight needs ---------- */
// -> { pieces: { name: { skill, at, lead, count, draw(i) } }, rows: { "a,b,c": { formations: { "101": "f12" }, bolts: ["b0", ...], leaps: { "0-2": "l3" } } } }
// "101" = the foes standing, in the row's order (calls after the boss). Two rows whose foes stand alike share their pieces.
export function plan(lineups) {
  const pieces = {}, rows = {}, seen = { f: new Map(), b: new Map(), l: new Map() };
  const name = (kind, v, add) => { const m = seen[kind], k = JSON.stringify(v); if (!m.has(k)) { m.set(k, kind + m.size); add(m.get(k)); } return m.get(k); };
  for (const L of lineups) {
    const S = stand(L), n = S.length, R = rows[L.foes.concat(L.calls || []).join()] = { ...(L.calls && { calls: L.calls.length }), formations: {}, bolts: [], leaps: {} };
    for (let mask = 1; mask < 1 << n; mask++) {
      const on = S.filter((_, i) => mask >> i & 1), key = S.map((_, i) => mask >> i & 1).join('');
      R.formations[key] = name('f', on.map(spot), (id) => { for (const [skill, fx] of Object.entries(AREA)) pieces[`${skill}-${id}`] = { skill, at: 'middle', lead: fx.LEAD, count: fx.LEAD + fx.HITS, draw: (i) => fx.at(i - fx.LEAD, on.map(spot)) }; });
    }
    const T = rantai_petir;
    S.forEach((a, i) => {
      R.bolts.push(name('b', [a.mid, a.narrow], (id) => { pieces[`rantai_petir-${id}`] = { skill: 'rantai_petir', at: 'target', lead: T.LEAD, count: T.LEAD + T.HITS, draw: (f) => T.main(f - T.LEAD, a.mid, a.narrow ? NARROW : 1) }; }));
      S.forEach((b, j) => { if (i !== j) R.leaps[`${i}-${j}`] = name('l', leap(a, b), (id) => { pieces[`rantai_petir-${id}`] = { skill: 'rantai_petir', at: 'target', lead: -T.JUMP, count: T.JUMPS, draw: (f) => T.jump(f + T.JUMP, ...leap(a, b)) }; }); });
    });
  }
  pieces['hujan_panah_api-loose'] = { skill: 'hujan_panah_api', at: 'hand', lead: 0, count: LOOSE, draw: (f) => hujan_panah_api.loose(f) };
  return { pieces, rows };
}

/* ---------- the sheet of one layer ---------- */
// a frame's own box; null when it is empty
function box({ d, w: W, h: H }) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let p = 0; p < W * H; p++) if (d[p * 4 + 3]) { const x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
// cells on shelves, the tallest first, at the width that wastes least
function shelves(cells) {
  const S = [...cells].sort((a, b) => b.h - a.h || b.w - a.w); let best = null;
  for (let W = Math.max(...S.map((c) => c.w)); ; W = Math.min(MAX, W + 64)) {
    let x = 0, y = 0, h = 0, w = 0; const at = S.map((c) => { if (x + c.w > W) { y += h; x = h = 0; } const p = [x, y]; h = Math.max(h, c.h); x += c.w; w = Math.max(w, x); return p; });
    if (y + h <= MAX && (!best || w * (y + h) < best.w * best.h)) best = { w, h: y + h, at };
    if (W === MAX) break;
  }
  if (!best) throw new Error(`the frames do not fit ${MAX} x ${MAX}`);
  S.forEach((c, i) => { [c.sx, c.sy] = best.at[i]; });
  return best;
}
// arts = one layer's frames -> { image, block, box: bytes were every frame the box of all, own: bytes of the cells }. A frame of the block:
// { x, y, w, h } on the sheet, { ox, oy } its top left pixel from the anchor, as drawn (facing right). Equal frames share a cell; an empty
// frame is one clear pixel, so every frame has a region.
export function pack(arts, foot) {
  const cells = new Map(), B = arts.map(box); if (!B.some(Boolean)) return null;
  const refs = arts.map((A, i) => {
    const b = B[i], data = Buffer.alloc(b ? b.w * b.h * 4 : 4); if (b) for (let j = 0; j < b.h; j++) data.set(A.d.subarray(((b.y + j) * A.w + b.x) * 4, ((b.y + j) * A.w + b.x + b.w) * 4), j * b.w * 4);
    const w = b ? b.w : 1, h = b ? b.h : 1, k = `${w}x${h} ${createHash('sha1').update(data).digest('hex')}`; if (!cells.has(k)) cells.set(k, { w, h, data });
    return [cells.get(k), b ? b.x - A.ox : 0, b ? b.y - A.oy - foot : 0];
  });
  const list = [...cells.values()], s = shelves(list), data = new Uint8ClampedArray(s.w * s.h * 4), all = B.filter(Boolean);
  for (const c of list) for (let j = 0; j < c.h; j++) data.set(c.data.subarray(j * c.w * 4, (j + 1) * c.w * 4), ((c.sy + j) * s.w + c.sx) * 4);
  const lo = (k) => Math.min(...all.map((b) => b[k])), hi = (k, l) => Math.max(...all.map((b) => b[k] + b[l]));
  return { image: { w: s.w, h: s.h, data }, block: { sheetW: s.w, sheetH: s.h, frames: refs.map(([c, ox, oy]) => ({ x: c.sx, y: c.sy, w: c.w, h: c.h, ox, oy })) },
    box: (hi('x', 'w') - lo('x')) * (hi('y', 'h') - lo('y')) * 4 * arts.length, own: list.reduce((n, c) => n + c.w * c.h * 4, 0) };
}
// one piece, both layers: { block, files: { rel: image }, box, own }. Drawn one pixel above the feet's row, but for what leaves the hand
export function sheet(name, { skill, at, lead, count, draw }) {
  const arts = run(count, draw), out = { block: { skill, at, lead, count }, files: {}, box: 0, own: 0 };
  for (const l of ['back', 'front']) {
    const p = pack(arts.map((L) => L[l]), at === 'hand' ? 0 : 1); if (!p) continue;
    const rel = `fx-advanced/${name}-${l}.webp`; out.files[rel] = p.image; out.block[l] = { sheet: rel, ...p.block }; out.box += p.box; out.own += p.own;
  }
  return out;
}

/* ---------- the command line ---------- */
export const readLineups = (file = LINEUPS) => JSON.parse(fs.readFileSync(file, 'utf8')).lineups;
export const CHAPTER1 = (rows) => rows.filter((L) => L.chapter === 1);
// export-sheet.mjs --fx-advanced (1.27): every piece the rows need, drawn now -> { block: manifest.fxAdvanced, files: { rel: bytes } }. The index is a file
// of its own: it is large, and only a battle reads it
export function buildFxAdvanced(lineups = CHAPTER1(readLineups())) {
  const P = plan(lineups), files = {}, pieces = {};
  for (const [name, piece] of Object.entries(P.pieces)) { const s = sheet(name, piece); pieces[name] = s.block; for (const [rel, im] of Object.entries(s.files)) files[rel] = encodeWebP(im.w, im.h, im.data); }
  const block = { index: 'fx-advanced.json', fps: FPS, sheets: Object.keys(files).length, rows: Object.keys(P.rows) };
  files[block.index] = Buffer.from(JSON.stringify({ fps: FPS, pieces, rows: P.rows }));
  return { block, files };
}
function main(argv) {
  const o = {}; for (let i = 0; i < argv.length; i++) { const k = argv[i].slice(2); if (!argv[i].startsWith('--') || !['lineups', 'only', 'pieces', 'list', 'sizes', 'out'].includes(k)) throw new Error(`unknown argument ${argv[i]}`); if (k === 'list' || k === 'sizes') { o[k] = true; continue; } o[k] = argv[++i]; if (!o[k]) throw new Error(`--${k} needs a value`); }
  if (!o.list && !o.sizes && !o.out) throw new Error('one of --list, --sizes, --out dir');
  const P = plan(readLineups(o.lineups)), only = o.only && o.only.split(','), names = o.pieces ? o.pieces.split(',') : Object.keys(P.pieces).filter((n) => !only || only.includes(P.pieces[n].skill));
  for (const n of names) if (!P.pieces[n]) throw new Error(`no piece ${n}`);
  if (!names.length) throw new Error('no such skill');
  if (o.list) { console.log(JSON.stringify({ pieces: names, rows: P.rows }, null, 1)); return; }
  const blocks = {};
  for (const n of names) {
    const s = sheet(n, P.pieces[n]); blocks[n] = s.block; let file = 0, ram = 0;
    for (const [rel, im] of Object.entries(s.files)) { const b = encodeWebP(im.w, im.h, im.data); file += b.length; ram += im.w * im.h * 4; if (o.out) { const f = path.join(o.out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); } }
    if (o.sizes) console.log(JSON.stringify({ name: n, skill: s.block.skill, file, ram, own: s.own, box: s.box }));
  }
  if (o.out) fs.writeFileSync(path.join(o.out, 'fx-advanced.json'), JSON.stringify({ fps: FPS, pieces: blocks, rows: P.rows }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { try { main(process.argv.slice(2)); } catch (e) { console.error(`Error: ${e.message}`); process.exitCode = 1; } }
