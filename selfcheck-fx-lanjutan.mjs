// node selfcheck-fx-lanjutan.mjs : the four advanced ELYVANE skills (fx-lanjutan.mjs) and their sheets (fx-lanjutan-sheets.mjs): the art,
// its timing against the presets, how much it covers, and that a cut frame is the drawn frame in the drawn place. Also run by selfcheck.mjs.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FPS } from './skills/pixel-sprite-lab/fx-dasar.mjs';
import { sha1 } from './skills/pixel-sprite-lab/fx-sheets.mjs';
import { badai_es, rantai_petir, meteor, hujan_panah_api } from './skills/pixel-sprite-lab/fx-lanjutan.mjs';
import { pack, plan, readLineups, sheet, stand } from './skills/pixel-sprite-lab/fx-lanjutan-sheets.mjs';
const SE = createRequire(import.meta.url)('./skills/pixel-sprite-lab/engine/node-load.cjs'), HERE = path.dirname(fileURLToPath(import.meta.url)), STEP = 1000 / FPS;
// sha1 over every frame's pixels, both layers, of the film shown to Farhan (stage40, the fire trails of stage41): the row GIF and a lone Babi. Change it only with him
const ART = { 'badai_es-f': '723e0a39711915fdef33afefe1254602b8ae2112', 'meteor-f': '2d0bdd1ba859bbc3f583e320ea612f87f78ba3e6', 'hujan_panah_api-f': 'dffed0b13751f53c86a03b82f571de0cf2820360', 'rantai_petir-b': '53118afb7c9ee846214d42da9dd0e24b83307e41', 'rantai_petir-l': '1a33120b1261d6e9cca67f733ef101f2fb31c511', 'hujan_panah_api-loose': 'ee9a7e0918ad3cb069986e386e172a1b3026556f' };
const GIF = { foes: ['lendir-lumut', 'babi-hutan', 'jamur-racun'] }, NAGA = { foes: ['naga-gua'], calls: ['lendir-lumut', 'lendir-lumut'] };

// where the foes stand: battle.gd foe_spot, worked out by hand (x grows away from the party)
assert.deepEqual(stand(GIF).map((s) => [s.x, s.y, s.narrow]), [[-40, -22, false], [0, 0, false], [40, 22, false]]);
assert.deepEqual(stand(NAGA).map((s) => [s.x, s.y, s.narrow]), [[0, 0, false], [-89, -22, false], [-129, 22, true]]);
assert.deepEqual(stand({ foes: ['babi-hutan', 'jamur-racun'] }).map((s) => [s.x, s.y]), [[-40, -22], [0, 0]]);

// the index: every row of the game, every set of foes that can still stand, every pair for the leap, and no piece nobody needs
const rows = readLineups(), P = plan(rows), used = new Set(['hujan_panah_api-loose']);
assert.equal(Object.keys(P.rows).length, rows.length, 'a row twice');
for (const L of rows) {
  const ids = L.foes.concat(L.calls || []), n = ids.length, R = P.rows[ids.join()];
  assert(ids.every((id) => SE.Foes.byId(id)) && L.foes.length <= 3 && (!L.calls || (L.foes.length === 1 && n === 3)), `${ids}: foes`);
  assert.equal(Object.keys(R.formations).length, 2 ** n - 1, `${ids}: formations`);
  assert(Object.keys(R.formations).every((k) => k.length === n && /^(?=.*1)[01]+$/.test(k)));
  assert.equal(R.bolts.length, n); assert.equal(Object.keys(R.leaps).length, n * (n - 1), `${ids}: leaps`);
  for (const f of Object.values(R.formations)) for (const s of ['badai_es', 'meteor', 'hujan_panah_api']) used.add(`${s}-${f}`);
  for (const b of [...R.bolts, ...Object.values(R.leaps)]) used.add(`rantai_petir-${b}`);
}
assert.deepEqual([...used].sort(), Object.keys(P.pieces).sort());
// a KO foe does not move the others: "101" of three is not a row of two
{ const R = P.rows['jamur-racun,jamur-racun,lendir-lumut'].formations; assert.notEqual(R[101], R[110]); assert.notEqual(R[101], P.rows['jamur-racun,lendir-lumut'].formations[11]); }
assert.throws(() => plan([{ foes: ['tidak-ada'] }]), /no foe/);

// the moments: the wind-up fits before the preset's first hit, the wave goes from foe to foe as the damage does, the arc arrives first
for (const [fx, preset] of [[badai_es, 'icespike'], [rantai_petir, 'thunder'], [meteor, 'meteor'], [hujan_panah_api, 'arrowrain']]) {
  const S = SE.Skills.byId(preset), hit = SE.Skills.timeline(S, { travel: 185, targets: 3 }).hits[0];  // 185: the shot straight up from the Hunter's bow (skill_player.gd: spawn y + 16)
  assert(fx.LEAD * STEP <= hit, `${preset}: it starts before the turn`);
  if (fx !== rantai_petir) assert.equal(fx.STEP * STEP, S.area ? S.area.stagger : 0, `${preset}: the stagger`);
}
assert(rantai_petir.STEP * STEP <= 160 && rantai_petir.STEP * STEP > 160 - STEP, 'the arc enters the second body on its damage (CHAIN_MS 160)');
assert.equal(hujan_panah_api.EVERY * STEP, 134);

// a clear pixel has no colour to compare (the art may leave one under it)
const seen = (d) => { const o = Buffer.from(d); for (let p = 0; p < o.length; p += 4) if (!o[p + 3]) o.fill(0, p, p + 4); return o; };
// a frame put together again from its sheet, on the canvas it was drawn on
function whole(A, image, f, foot) {
  const d = new Uint8ClampedArray(A.d.length);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const s = ((f.y + y) * image.w + f.x + x) * 4; if (image.data[s + 3]) d.set(image.data.subarray(s, s + 4), ((f.oy + foot + A.oy + y) * A.w + f.ox + A.ox + x) * 4); }
  return d;
}
const hero = ['farhan-warrior', 'farhan-wizard', 'farhan-archer'].map((id) => SE.renderCharacter(JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/rpg.json'), 'utf8')).find((c) => c.id === id), { size: 'L', dir: 'left', pose: 'idle', frame: 0, battle: true }));
const PARTY = hero.map((r, i) => ({ r, x: -162 - 22 * i, y: (i - 1) * 22, ax: 16, ay: 46 }));
const foes = (L) => stand(L).map((s) => { const F = SE.Foes.byId(s.id), r = SE.Foes.render(F, { pose: 'idle', frame: 0 }); return { r, x: s.x, y: s.y, ax: r.anchor.x, ay: r.anchor.y, foe: true }; });
// the share of a unit under the front layer; the art lies mirrored on the stage, x to the left, drawn from (ox, oy) one pixel up
function cover(u, A, ox, oy) {
  let n = 0, k = 0;
  for (let j = 0; j < u.r.h; j++) for (let i = 0; i < u.r.w; i++) if (u.r.data[(j * u.r.w + i) * 4 + 3] === 255) { n++; const x = u.x - (i - u.ax) - ox + A.ox, y = u.y + j - u.ay - oy + 1 + A.oy; if (x >= 0 && y >= 0 && x < A.w && y < A.h && A.d[(y * A.w + x) * 4 + 3] >= 128) k++; }
  return k / n;
}
let frames = 0; const got = {};
function check(name, piece, L, from = { x: 0, y: 0 }) {
  const arts = Array.from({ length: piece.count }, (_, f) => piece.draw(f)), S = sheet(name, { ...piece, draw: (f) => arts[f] }), foot = piece.at === 'hand' ? 0 : 1;
  for (const l of ['back', 'front']) {
    const b = S.block[l]; if (!b) { assert(arts.every((A) => !A[l].d.some((v, p) => p % 4 === 3 && v)), `${name} ${l}: a layer lost`); continue; }
    const im = S.files[b.sheet], cells = new Map(b.frames.map((f) => [`${f.x},${f.y}`, f]));
    assert(im.w === b.sheetW && im.h === b.sheetH && Math.max(im.w, im.h) <= 2048 && b.frames.length === piece.count, `${name} ${l}: sheet`);
    const C = [...cells.values()]; C.forEach((a, i) => { assert(a.w > 0 && a.h > 0 && a.x >= 0 && a.y >= 0 && a.x + a.w <= im.w && a.y + a.h <= im.h); C.slice(i + 1).forEach((c) => assert(a.x + a.w <= c.x || c.x + c.w <= a.x || a.y + a.h <= c.y || c.y + c.h <= a.y, `${name} ${l}: cells overlap`)); });
    b.frames.forEach((f, i) => { frames++;
      const A = arts[i][l]; assert(seen(whole(A, im, f, foot)).equals(seen(A.d)), `${name} ${l} ${i}: not the drawn frame`);
      // shortcut: the canvas (WIDE) cuts a few pixels of falling rock and of the current at the lowest foe; make it larger when the art may change again
      let cut = 0; for (let y = 0; y < A.h; y++) for (const x of [0, A.w - 1]) cut += A.d[(y * A.w + x) * 4 + 3] > 0; for (let x = 0; x < A.w; x++) cut += A.d[((A.h - 1) * A.w + x) * 4 + 3] > 0;
      assert(cut <= 24, `${name} ${l} ${i}: ${cut} px at the canvas' edge`); });
  }
  // agreed with Farhan: the party under 10%, a foe over 60% for no more than 300 ms
  if (L) { for (const u of [...foes(L), ...PARTY]) { const c = arts.map((A) => cover(u, A.front, from.x, from.y)); if (u.foe) assert(c.filter((v) => v > 0.6).length * STEP <= 300, `${name}: a foe hidden too long`); else assert(Math.max(...c) <= 0.1, `${name}: over the party, ${Math.max(...c)}`); } }
  // drawing keeps no state: a frame out of turn is the same
  const q = piece.count >> 1, again = piece.draw(q); for (const l of ['back', 'front']) assert(Buffer.from(again[l].d).equals(Buffer.from(arts[q][l].d)), `${name}: another frame ${q} the second time`);
  got[name] = sha1(arts.map((A) => sha1(Buffer.from(A.back.d)) + sha1(Buffer.from(A.front.d))).join());
  return { arts, S };
}
const film = plan([GIF]), G = film.rows[GIF.foes.join()], at = stand(GIF);
for (const s of ['badai_es', 'meteor', 'hujan_panah_api']) check(`${s}-f`, film.pieces[`${s}-${G.formations[111]}`], GIF);
check('rantai_petir-b', film.pieces[`rantai_petir-${G.bolts[1]}`], GIF, at[1]);
const { arts } = check('rantai_petir-l', film.pieces[`rantai_petir-${G.leaps['1-2']}`], GIF, at[1]);
check('hujan_panah_api-loose', film.pieces['hujan_panah_api-loose']);
if (process.argv.includes('--print')) console.log(got);
assert.deepEqual(got, ART, 'the art of the advanced skills changed');
// the tight case: the Naga with both its foes, the front one beside the Warrior
{ const N = P.rows['naga-gua,lendir-lumut,lendir-lumut'], S = stand(NAGA); assert.notEqual(N.bolts[1], N.bolts[2]);
  for (const s of ['badai_es', 'meteor', 'hujan_panah_api']) check(`${s} naga`, P.pieces[`${s}-${N.formations[111]}`], NAGA);
  check('bolt narrow', P.pieces[`rantai_petir-${N.bolts[2]}`], NAGA, S[2]); check('leap to the Naga', P.pieces[`rantai_petir-${N.leaps['2-0']}`], NAGA, S[2]); }
// the comparison sees one pixel, in place or in colour; an empty layer gives no sheet, an empty frame a region of its own
{ const fr = arts.map((A) => A.front), p = pack(fr, 1), f = p.block.frames[5], A = fr[5]; assert(!seen(whole(A, p.image, { ...f, ox: f.ox + 1 }, 1)).equals(seen(A.d)));
  const o = (() => { for (let i = 0; ; i++) if (p.image.data[((f.y + (i / f.w | 0)) * p.image.w + f.x + i % f.w) * 4 + 3]) return ((f.y + (i / f.w | 0)) * p.image.w + f.x + i % f.w) * 4; })(); p.image.data[o] ^= 1; assert(!seen(whole(A, p.image, f, 1)).equals(seen(A.d)));
  const none = { ...A, d: new Uint8ClampedArray(A.d.length) }; assert.equal(pack([none], 1), null); const e = pack([none, A, A], 1).block.frames; assert.deepEqual([e[0].w, e[0].h, e[1].x === e[2].x && e[1].y === e[2].y], [1, 1, true]); }
// the command line refuses what it does not know
for (const [a, m] of [[[], /one of --list/], [['--list', '--pieces', 'x'], /no piece x/], [['--list', '--only', 'x'], /no such skill/], [['--x'], /unknown argument/], [['--out'], /needs a value/]]) { const r = spawnSync(process.execPath, [path.join(HERE, 'skills/pixel-sprite-lab/fx-lanjutan-sheets.mjs'), ...a], { encoding: 'utf8' }); assert(r.status === 1 && m.test(r.stderr), `${a}: ${r.stderr}`); }
console.log(`selfcheck-fx-lanjutan OK: ${rows.length} rows, ${Object.keys(P.pieces).length} pieces, ${frames} cut frames as drawn`);
