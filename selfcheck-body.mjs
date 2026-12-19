// Pixel Sprite Lab: selfcheck-body.mjs, called by selfcheck.mjs (npm test).
// Map foe bodies (manifest 1.14, --godot --map-foes --body; GDD v0.5 section 11): mapFoes[id].body is the box whose touch starts a
// fight, { x, y, w, h } px from the frame top-left with the footprint's anchor: the bounding box of the opaque pixels (alpha 255,
// not the soft ground shadow) of all the idle frames, the four directions together. Checks: Lendir Lumut's box pinned; the box measured again from the foe's
// renders (not the sheet) for every map foe and for a bigger test slime (so it is measured, not a number); opt-in (--body alone,
// with --godot only or with --map-foes only is refused, nothing written; without it the export is what it was); --body only adds
// (the 1.11 sample with --body is that sample plus body and conventions.body); 1.14 wins over 13 and 12; the 1.14 sample is exact;
// each manifest rule is shown to fail on a mutated sample (negative, outside the frame, 0 wide or high, missing an opaque pixel,
// the shadow counted, wider than the pixels, not whole px, missing, in a 1.13 file, without conventions.body).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

export function checkBody(T) {
  const { SE, HERE, need, buildAll, loadChars, parseVfx, parseFxSheets, parseMapFoes, vErrors } = T;
  const pixels = (b) => (rel) => b.files[rel] || null;  // the sheet's pixels: the validator then measures the body itself
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let mutations = 0;

  // the box from the renders of the map idle frames (Foes.render, the frames the sheet is built from)
  const rendered = (F) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (const d of SE.MapFoes.DIRS) SE.MapFoes.POSES.idle.frames.forEach((_, f) => {
      const r = SE.Foes.render(F, { pose: `map_idle_${d}`, frame: f });
      for (let i = 0; i < r.w * r.h; i++) if (r.data[i * 4 + 3] === 255) { const x = i % r.w, y = (i - x) / r.w; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    });
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  };
  const body = (foes) => buildAll([], parseVfx('none'), undefined, null, null, null, null, foes, true, false, true);

  // the 1.14 sample: no characters, --vfx none --map-foes builtin --godot --body; exact, valid, and the box of its pixels
  const g = body(parseMapFoes('builtin')), m = g.manifest;
  const fx = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.14.json'), 'utf8'));
  need(JSON.stringify(m) === JSON.stringify(fx), 'fixtures/manifest-v1.14.json differs from the current --map-foes builtin --godot --body export (regenerate it if the change is intended)');
  need(vErrors(fx, pixels(g), 0).length === 0, `fixtures/manifest-v1.14.json: invalid (${vErrors(fx, pixels(g), 0).slice(0, 2).join('; ')})`);
  need(m.minorVersion === 14 && typeof m.conventions.body === 'string' && Object.keys(m.mapFoes).join() === SE.MapFoes.list.join(), '--body: 1.14 with conventions.body and every map foe');
  // Lendir Lumut (32x24, anchor 16,22, footprint 4,7 24x16): the box measured on main 9e87843's sprite, pinned
  const L = m.mapFoes['lendir-lumut'];
  need(same(L.anchor, { x: 16, y: 22 }) && same(L.footprint, { x: 4, y: 7, w: 24, h: 16 }) && same(L.body, { x: 4, y: 6, w: 24, h: 17 }), `lendir-lumut: body ${JSON.stringify(L.body)}, expected {"x":4,"y":6,"w":24,"h":17} (anchor and footprint as in 1.11)`);
  for (const [id, f] of Object.entries(m.mapFoes)) need(same(f.body, rendered(SE.Foes.byId(id))), `${id}: body ${JSON.stringify(f.body)} is not the box of its rendered idle frames ${JSON.stringify(rendered(SE.Foes.byId(id)))}`);
  // a bigger slime (48x32, no moss tuft), built in memory only (not a built-in foe, so no manifest validation): its own box, not Lendir's numbers
  const Lf = SE.Foes.byId('lendir-lumut'), big = { ...Lf, id: 'lendir-besar', name: 'Lendir Besar', size: '48x32', parts: { ...Lf.parts, tuft: 'none' } };
  const gb = body([big]), bb = gb.manifest.mapFoes['lendir-besar'];
  need(bb.frameW === 48 && same(bb.body, rendered(big)) && !same(bb.body, L.body), `lendir-besar (test slime 48x32): body ${JSON.stringify(bb.body)}, its rendered idle box ${JSON.stringify(rendered(big))}`);

  // opt-in: --body needs --godot and --map-foes (refused, nothing written); without --body nothing changes
  const map = parseMapFoes('builtin');
  for (const [what, run] of [['alone', () => buildAll([], [], undefined, null, null, null, null, null, false, false, true)],
    ['with --godot only', () => buildAll([], [], undefined, null, null, null, null, null, true, false, true)],
    ['with --map-foes only', () => buildAll([], [], undefined, null, null, null, null, map, false, false, true)]]) {
    let e = ''; try { run(); } catch (err) { e = err.message; }
    need(/--body needs --godot and --map-foes/.test(e), `--body ${what}: should be refused (${e || 'accepted'})`);
  }
  const out = path.join(os.tmpdir(), `psl-body-${process.pid}`), X = path.join(HERE, 'skills/pixel-sprite-lab/export-sheet.mjs');
  const cli = spawnSync(process.execPath, [X, '--body', '--map-foes', 'builtin', '--vfx', 'none', '--out', out], { cwd: os.tmpdir(), encoding: 'utf8' });
  need(cli.status === 1 && /--body needs --godot and --map-foes/.test(cli.stderr) && !fs.existsSync(out), `--body without --godot from the command line: exit 1, nothing written (exit ${cli.status})`);
  const plain = buildAll([], parseVfx('none'), undefined, null, null, null, null, map, true).manifest;
  need(plain.minorVersion === 11 && plain.conventions.body === undefined && Object.values(plain.mapFoes).every((f) => f.body === undefined), '--godot --map-foes without --body: 1.11, no body');
  // --body only adds: the 1.11 sample's command with --body is that sample plus body and conventions.body, files byte for byte
  const robin = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/characters.json')).slice(0, 1);
  const args = [robin, parseVfx('fire'), undefined, null, parseFxSheets('keris-batik,black-hole'), null, null, map, true];
  const g11 = buildAll(...args), g14 = buildAll(...args, false, true), v111 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.11.json'), 'utf8'));
  const strip = (x0) => { const x = JSON.parse(JSON.stringify(x0)); x.minorVersion = 11; delete x.conventions.body; for (const f of Object.values(x.mapFoes)) delete f.body; return JSON.stringify(x); };
  need(g14.manifest.minorVersion === 14 && strip(g14.manifest) === JSON.stringify(v111) && JSON.stringify(g11.manifest) === JSON.stringify(v111), '--body changed something outside its own keys (the 1.11 sample + body and conventions.body)');
  need(Object.keys(g14.files).join() === Object.keys(g11.files).join() && Object.keys(g11.files).every((k) => Buffer.compare(Buffer.from(g14.files[k].data), Buffer.from(g11.files[k].data)) === 0)
    && Object.keys(g14.sounds).join() === Object.keys(g11.sounds).join() && Object.keys(g11.sounds).every((k) => g14.sounds[k].equals(g11.sounds[k])), '--body: a file added or changed');
  // 1.14 wins over 13 (advanced class) and 12 (--floors)
  const thief = loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples/advanced.json')).filter((p) => p.class === 'thief');
  const both = buildAll(thief, parseVfx('none'), undefined, null, null, null, null, map, true, true, true).manifest;
  need(both.minorVersion === 14 && both.godot.floors === true && both.characters['farhan-thief'].baseClass === 'archer' && !!both.mapFoes['lendir-lumut'].body, '--body with --floors and an advanced class: 1.14 (a 1.14 reader knows 1.13 and 1.12)');

  // each rule catches the 1.14 sample broken its own way (never a crash); the unbroken sample passes (above)
  const B = (x) => x.mapFoes['lendir-lumut'].body;
  for (const [what, fn, re] of [
    ['x negative', (x) => { B(x).x = -1; }, /lendir-lumut: body .*inside the frame/],
    ['past the frame (x + w > frameW)', (x) => { B(x).w = 29; }, /lendir-lumut: body .*inside the frame/],
    ['past the frame bottom', (x) => { B(x).h = 19; }, /lendir-lumut: body .*inside the frame/],
    ['0 wide', (x) => { B(x).w = 0; }, /lendir-lumut: body .*at least 1x1/],
    ['0 high', (x) => { B(x).h = 0; }, /lendir-lumut: body .*at least 1x1/],
    ['not whole px', (x) => { B(x).x = 4.5; }, /lendir-lumut: body .*whole px/],
    ['missing an opaque column', (x) => { B(x).w -= 1; }, /lendir-lumut: body .*not the box of the opaque idle pixels/],
    ['missing the bottom opaque row', (x) => { B(x).h -= 1; }, /lendir-lumut: body .*not the box of the opaque idle pixels/],
    ['the soft shadow counted (one row more)', (x) => { B(x).h += 1; }, /lendir-lumut: body .*not the box of the opaque idle pixels/],
    ['wider than the pixels', (x) => { B(x).x -= 1; B(x).w += 2; }, /lendir-lumut: body .*not the box of the opaque idle pixels/],
    ['the footprint instead', (x) => { x.mapFoes['lendir-lumut'].body = { ...x.mapFoes['lendir-lumut'].footprint }; }, /lendir-lumut: body .*not the box of the opaque idle pixels/],
    ['body missing', (x) => { delete x.mapFoes['lendir-lumut'].body; }, /lendir-lumut: body undefined/],
    ['body null', (x) => { x.mapFoes['lendir-lumut'].body = null; }, /lendir-lumut: body null/],
    ['in a 1.13 file', (x) => { x.minorVersion = 13; }, /conventions\.body only in a 1\.14/],
    ['conventions.body dropped (body left)', (x) => { delete x.conventions.body; }, /lendir-lumut: body .*none without/],
    ['1.14 with nothing of 1.14', (x) => { delete x.conventions.body; for (const f of Object.values(x.mapFoes)) delete f.body; }, /1\.14 without --body/],
    ['1.13 file with a body (no conventions.body)', (x) => { x.minorVersion = 13; delete x.conventions.body; }, /lendir-lumut: body .*none without/],
    ['conventions.body without godot', (x) => { delete x.godot; }, /conventions\.body only in a 1\.14/]]) {
    mutations++;
    const x = JSON.parse(JSON.stringify(fx));
    try { fn(x); } catch (e) { need(false, `body manifest mutation ${what}: the 1.14 sample has no Lendir body to break (${e.message})`); continue; }
    const E = vErrors(x, pixels(g), 0);
    need(E.length > 0 && !E.some((e) => e.startsWith('CRASH')) && E.some((e) => re.test(e)), `body manifest mutation not caught: ${what} (${E.slice(0, 3).join('; ') || 'no error'})`);
  }
  return { foes: Object.keys(m.mapFoes).length, mutations };
}
