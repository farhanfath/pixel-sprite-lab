// Pixel Sprite Lab: selfcheck.mjs (npm test)
// Renders EVERY preset x pose x direction x frame x 2 sizes in Node (no DOM) and checks:
//  frame size, frame not empty, no pixels outside the frame or touching its edge, feet on the anchor,
//  animations actually move, the environment kit, and the manifest (in memory + export/ on disk if present).
// The example --chars files get the same frame checks, plus style checks (flannel check pattern, sling and watch sides).
// Also: the cast pose's release event, every VFX frame (element x size x effect x direction), manifest 1.1 fields
// (hitbox, events, vfx) and that an unchanged version-1.0 manifest (fixtures/manifest-v1.0.json) still validates.
// Run: node selfcheck.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { buildAll, loadChars, parseVfx, SIZES } from './skills/pixel-sprite-lab/export-sheet.mjs';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SE = require('./skills/pixel-sprite-lab/engine/node-load.cjs');

const fails = [];
function fail(msg) { if (fails.length < 40) console.log('  FAIL: ' + msg); fails.push(msg); }

let combos = 0, checks = 0;
const t0 = Date.now();
const EXAMPLES = ['characters.json', 'farhan.json'].flatMap((f) => loadChars(path.join(HERE, 'skills/pixel-sprite-lab/examples', f)));
for (const p of [...SE.PRESETS, ...EXAMPLES]) {
  for (const size of Object.keys(SIZES)) {
    const M = SE.METRICS[size];
    for (const pose of SE.Poses.list) {
      const PD = SE.Poses.POSES[pose];
      for (const dir of SE.Poses.DIRS) {
        const sigs = new Set();
        for (let f = 0; f < PD.frames.length; f++) {
          combos++;
          const tag = `${p.id}/${SIZES[size]}/${pose}_${dir}#${f}`;
          let r;
          try { r = SE.renderCharacter(p, { size, pose, dir, frame: f }); }
          catch (e) { fail(`${tag}: error ${e.message}`); continue; }
          checks++; if (r.w !== M.W || r.h !== M.H || r.data.length !== M.W * M.H * 4) fail(`${tag}: frame size ${r.w}x${r.h}`);
          checks++; if (r.oob) fail(`${tag}: ${r.oob} pixels outside the frame`);
          let opaque = 0, edge = 0, feet = 0;
          for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
            const a = r.data[(y * r.w + x) * 4 + 3];
            if (a !== 255) continue;
            opaque++;
            if (x === 0 || y === 0 || x === r.w - 1 || y === r.h - 1) edge++;
            if (y >= M.footY - 1 && y <= M.footY + 1) feet++;
          }
          checks++; if (opaque < (size === 'L' ? 300 : 150)) fail(`${tag}: frame (nearly) empty (${opaque} px)`);
          checks++; if (edge) fail(`${tag}: ${edge} pixels touching the frame edge`);
          const legsHidden = (pose === 'sit' || pose === 'type') && dir === 'up';
          checks++; if (!legsHidden && feet === 0) fail(`${tag}: feet not on anchor y=${M.footY + 1}`);
          sigs.add(Buffer.from(r.data.buffer, r.data.byteOffset, r.data.length).toString('base64'));
        }
        checks++; if (PD.frames.length > 1 && sigs.size < 2) fail(`${p.id}/${SIZES[size]}/${pose}_${dir}: all frames identical (not animated)`);
      }
    }
  }
}

// every style and accessory is drawn by at least one preset or example
const used = (k) => new Set([...SE.PRESETS, ...EXAMPLES].flatMap(k));
for (const [what, all, got] of [['hair', SE.Hair.list, used((p) => [p.hair.style])], ['top', Object.keys(SE.Outfit.tops), used((p) => [p.top.style])],
  ['bottom', Object.keys(SE.Outfit.bottoms), used((p) => [p.bottom.style])], ['shoes', Object.keys(SE.Outfit.shoes), used((p) => [p.shoes.style])], ['acc', SE.Acc.list, used((p) => p.acc || [])]])
  for (const k of all) { checks++; if (!got.has(k)) fail(`${what} "${k}" is not used by any preset or example, so it is never rendered`); }

// style checks on the Farhan examples (flannel, textured hair, sling, watch)
{
  const rampSet = (hex) => new Set(SE.color.ramp(hex).slice(1).map((c) => c.join(',')));
  const count = (r, set, x0 = 0, x1 = r.w) => { let n = 0; for (let y = 0; y < r.h; y++) for (let x = x0; x < x1; x++) { const i = (y * r.w + x) * 4; if (r.data[i + 3] === 255 && set.has(`${r.data[i]},${r.data[i + 1]},${r.data[i + 2]}`)) n++; } return n; };
  const need = (c, m) => { checks++; if (!c) fail(m); };
  for (const p of EXAMPLES.filter((e) => e.top.style === 'flannel')) for (const size of Object.keys(SIZES)) {
    const M = SE.METRICS[size], tag = `${p.id}/${SIZES[size]}`, R = (pose, dir, frame = 0) => SE.renderCharacter(p, { size, pose, dir, frame });
    const red = rampSet(p.top.color), black = rampSet(p.top.color2), bag = rampSet(p.colors.bag), gear = rampSet('#3d404b');
    for (const dir of SE.Poses.DIRS) { const r = R('idle', dir); need(count(r, red) >= 8 && count(r, black) >= 8, `${tag}/idle_${dir}: flannel check needs both colours`); }
    // the check moves with the body (idle frame 1 is 1 px lower above the hips), not fixed to the screen
    const a = R('idle', 'down', 0), b = R('idle', 'down', 1), row = (r, y) => Buffer.from(r.data.subarray(y * r.w * 4, (y + 1) * r.w * 4)).toString('hex');
    for (let y = M.torso.y + 1; y < M.torso.y + M.torso.h - 3; y++) need(row(a, y) === row(b, y + 1), `${tag}: flannel row ${y} does not follow the body`);
    // sling: pouch in front and on the near side when facing right (right hip); back view shows only the strap
    const [bd, bu, bl, br] = SE.Poses.DIRS.map((d) => count(R('idle', d), bag));
    need(bd > bu && bu > 0, `${tag}: sling front ${bd} px should exceed back (strap only) ${bu} px`);
    need(br > bl && bl > 0, `${tag}: sling facing right ${br} px should exceed facing left ${bl} px`);
    // watch on the LEFT wrist: screen right from the front, screen left from the back, near side facing left, hidden facing right
    const half = M.W / 2, wd = R('idle', 'down'), wu = R('idle', 'up');
    need(count(wd, gear, half) > 0 && count(wd, gear, 0, half) === 0, `${tag}: watch should be on screen right (left wrist) facing down`);
    need(count(wu, gear, 0, half) > 0 && count(wu, gear, half) === 0, `${tag}: watch should be on screen left facing up`);
    need(count(R('idle', 'left'), gear) > 0 && count(R('idle', 'right'), gear) === 0, `${tag}: watch visible facing left, hidden facing right`);
  }
}

// haircuts on one body (Farhan C): each draws hair above the skull in every direction and size, no two look alike,
// and the front view keeps the eye row clear of hair; the bust draws each one its own way too
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const C = EXAMPLES.find((e) => e.id === 'farhan-c'), CUTS = ['textured', 'crop', 'frenchcrop', 'quiff', 'comma'];
  const hairSet = new Set(SE.color.ramp(SE.PAL.hair.hitam).slice(1).map((c) => c.join(',')));
  const isHair = (r, x, y) => { const i = (y * r.w + x) * 4; return r.data[i + 3] === 255 && hairSet.has(`${r.data[i]},${r.data[i + 1]},${r.data[i + 2]}`); };
  for (const size of Object.keys(SIZES)) for (const dir of SE.Poses.DIRS) {
    const M = SE.METRICS[size], h = M.head, sigs = new Set();
    for (const style of CUTS) {
      const tag = `hair ${style}/${SIZES[size]}/${dir}`, r = SE.renderCharacter({ ...C, hair: { ...C.hair, style } }, { size, pose: 'idle', dir, frame: 0 });
      let top = 0; for (let x = 0; x < r.w; x++) if (isHair(r, x, h.y - 1)) top++;
      need(top >= h.w / 2, `${tag}: no hair above the skull (${top} px)`);
      if (dir === 'down') { let eye = 0; for (let x = h.x + 2; x < h.x + h.w - 2; x++) if (isHair(r, x, M.eyeY)) eye++; need(eye === 0, `${tag}: hair covers the eye row`); }
      sigs.add(Buffer.from(r.data.subarray(0, (h.y + h.h) * r.w * 4)).toString('base64'));
    }
    need(sigs.size === CUTS.length, `hair ${SIZES[size]}/${dir}: only ${sigs.size} of ${CUTS.length} haircuts look different`);
  }
  const AV = await import('./scripts/make-avatar.mjs');
  need(CUTS.every((s) => AV.BUST_HAIR_STYLES.includes(s)), 'bust: a haircut falls back to crop');
  const busts = new Set(CUTS.map((style) => Buffer.from(AV.renderBust({ ...C, hair: { ...C.hair, style } }).data).toString('base64')));
  need(busts.size === CUTS.length, `bust: only ${busts.size} of ${CUTS.length} haircuts look different`);
  // favicon 16x16: hair reaches the top row and both side columns (nothing cut off), the mouth is still in
  for (const style of CUTS) {
    const f = AV.faviconHead({ ...C, hair: { ...C.hair, style } }), A = (x, y) => f.data[(y * 16 + x) * 4 + 3];
    const has = (pts) => pts.some(([x, y]) => A(x, y)), span = [...Array(16).keys()];
    need(f.w === 16 && f.h === 16, `favicon ${style}: ${f.w}x${f.h}`);
    const r = SE.renderCharacter({ ...C, hair: { ...C.hair, style } }, { size: 'L', pose: 'idle', dir: 'down', frame: 0 });
    const opaque = (row) => row.filter(Boolean).length, sRows = [...Array(r.h).keys()].map((y) => [...Array(r.w).keys()].map((x) => r.data[(y * r.w + x) * 4 + 3]));
    need(Math.abs(opaque(span.map((x) => A(x, 0))) - opaque(sRows.find((row) => opaque(row)))) <= 2, `favicon ${style}: top of the hair cut off`);
    need(has(span.map((x) => [x, 0])) && has(span.map((y) => [0, y])) && has(span.map((y) => [15, y])), `favicon ${style}: hair cut off or window too big`);
    const isMouth = (i) => f.data[i * 4 + 3] && SE.color.hex2rgb('#a5474a').every((v, k) => Math.abs(v - f.data[i * 4 + k]) < 60);
    need(span.some((x) => [13, 14, 15].some((y) => isMouth(y * 16 + x))), `favicon ${style}: no mouth in the bottom rows`);
  }
}

// cast: one release event on the release frame only, inside the frame, in front of the body when seen from the side,
// mirrored between left and right
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const CAST = SE.Poses.POSES.cast;
  for (const p of [...SE.PRESETS, ...EXAMPLES]) for (const size of Object.keys(SIZES)) {
    const M = SE.METRICS[size], rel = {};
    for (const dir of SE.Poses.DIRS) for (let f = 0; f < CAST.frames.length; f++) {
      const tag = `${p.id}/${SIZES[size]}/cast_${dir}#${f}`, ev = SE.renderCharacter(p, { size, pose: 'cast', dir, frame: f }).events;
      if (f !== CAST.release) { need(ev.length === 0, `${tag}: event on a non-release frame`); continue; }
      need(ev.length === 1 && ev[0].type === 'release', `${tag}: expected one release event`);
      const e = ev[0] || {}; rel[dir] = e;
      need(e.x >= 0 && e.x < M.W && e.y >= 0 && e.y < M.H, `${tag}: release point outside the frame`);
    }
    if (rel.left && rel.right) {
      need(rel.left.x < M.cx && rel.right.x > M.cx, `${p.id}/${SIZES[size]}: side release should be in front of the body`);
      need(rel.left.x + rel.right.x === M.W - 1 && rel.left.y === rel.right.y, `${p.id}/${SIZES[size]}: left/right release points not mirrored`);
    }
  }
}

// VFX: every element x size x effect x direction x frame has the declared size, is not empty, stays inside the frame
// (1 px margin for the outline), and its hitbox lies inside the frame; elements differ in colour
let vfxFrames = 0;
{
  const need = (c, m) => { checks++; if (!c) fail(m); };
  const ELS = [...Object.keys(SE.Vfx.ELEMENTS), '#9a6ae0'];
  for (const el of ELS) for (const size of Object.keys(SIZES)) for (const fx of SE.Vfx.list) {
    const E = SE.Vfx.EFFECTS[fx], W = E.size[size];
    need(E.frames.length === (fx === 'fireball' ? 4 : 6), `vfx ${fx}: ${E.frames.length} frames`);
    for (const dir of E.dirs ? SE.Poses.DIRS : ['down']) {
      const sigs = new Set();
      for (let f = 0; f < E.frames.length; f++) {
        vfxFrames++;
        const tag = `vfx ${el}/${SIZES[size]}/${fx}_${dir}#${f}`, r = SE.Vfx.render(fx, { element: el, size, dir, frame: f });
        need(r.w === W && r.h === W && r.data.length === W * W * 4, `${tag}: frame size ${r.w}x${r.h}`);
        need(!r.oob && !r.edge, `${tag}: pixels outside the frame or on its edge`);
        let op = 0; for (let i = 3; i < r.data.length; i += 4) if (r.data[i] === 255) op++;
        need(op >= 6, `${tag}: empty`);
        const hb = r.hitbox;
        if (hb) need(hb.x >= 0 && hb.y >= 0 && hb.x + hb.w <= W && hb.y + hb.h <= W && hb.w > 0 && hb.h > 0, `${tag}: hitbox outside the frame`);
        need(fx !== 'fireball' || !!hb, `${tag}: a fireball frame needs a hitbox`);
        sigs.add(Buffer.from(r.data).toString('base64'));
      }
      need(sigs.size === E.frames.length, `vfx ${el}/${SIZES[size]}/${fx}_${dir}: frames repeat`);
    }
  }
  const core = (el) => Buffer.from(SE.Vfx.render('fireball', { element: el }).data).toString('base64');
  need(new Set(ELS.map(core)).size === ELS.length, 'vfx: elements should differ in colour');
  let bad = 0; try { SE.Vfx.render('fireball', { element: 'lava' }); } catch (e) { bad = 1; }
  need(bad, 'vfx: unknown element should throw');
  need(JSON.stringify(parseVfx('fire,arcane=#9a6ae0')) === '[{"name":"fire","element":"fire"},{"name":"arcane","element":"#9a6ae0"}]' && parseVfx('none').length === 0, 'vfx: --vfx parsing');
}

// the Arena demo in lab.js carries a copy of the mascot from examples/farhan.json: keep them equal
{
  const m = fs.readFileSync(path.join(HERE, 'lab.js'), 'utf8').match(/var MASCOT = (\{.*\});/);
  checks++; if (!m || JSON.stringify(JSON.parse(m[1])) !== JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, 'skills/pixel-sprite-lab/examples/farhan.json'), 'utf8'))[0])) fail('lab.js MASCOT differs from examples/farhan.json[0]');
}

// environment kit
let envFrames = 0;
for (const id of SE.Env.list) {
  const it = SE.Env.items[id];
  for (let f = 0; f < (it.frames || 1); f++) {
    envFrames++;
    try {
      const r = SE.Env.render(id, f);
      let op = 0; for (let i = 3; i < r.data.length; i += 4) if (r.data[i]) op++;
      checks++; if (!op) fail(`env ${id}#${f}: empty`);
      checks++; if (r.oob) fail(`env ${id}#${f}: ${r.oob} pixels outside`);
      checks++; if (r.anchor.x < 0 || r.anchor.x > r.w || r.anchor.y < 0 || r.anchor.y > r.h) fail(`env ${id}: anchor outside the sprite`);
    } catch (e) { fail(`env ${id}#${f}: error ${e.message}`); }
  }
}

// manifest: version 1.0 (no minorVersion) and 1.1 (optional hitbox, events, vfx); the animation count follows the
// manifest's own conventions.poses, so a 1.0 file without the cast pose stays valid
// hitbox: true = every frame must have one (--hitbox), false = none may (default export), undefined = either (1.0 fixture)
function validateManifest(man, pngSize, label, nChars = SE.PRESETS.length, hitbox) {
  const need = (c, m) => { checks++; if (!c) fail(`${label}: ${m}`); };
  need(man.format === 'pixel-sprite-atlas' && man.version === 1 && [undefined, 1].includes(man.minorVersion), 'format/version');
  const poses = man.conventions.poses;
  need(poses.every((p) => SE.Poses.POSES[p]), 'unknown pose in conventions');
  need(Object.keys(man.characters).length === nChars, 'character count');
  const inFrame = (b, w, h) => b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0 && b.x + b.w <= w && b.y + b.h <= h;
  for (const [id, ch] of Object.entries(man.characters)) {
    for (const label2 of Object.values(SIZES)) {
      const s = ch.sizes[label2];
      need(!!s, `${id} missing size ${label2}`); if (!s) continue;
      const dim = pngSize(s.sheet);
      need(dim && dim.w === s.sheetW && dim.h === s.sheetH, `${id}/${label2}: sheet size mismatch`);
      need(s.anchor.x > 0 && s.anchor.x < s.frameW && s.anchor.y > 0 && s.anchor.y <= s.frameH, `${id}/${label2}: anchor`);
      need(Object.keys(s.animations).length === poses.length * SE.Poses.DIRS.length, `${id}/${label2}: animation count`);
      for (const [an, a] of Object.entries(s.animations)) {
        need(an === `${a.pose}_${a.dir}` && a.frames.length > 0, `${id}/${an}: name/frames`);
        for (const fr of a.frames) {
          need(fr.x >= 0 && fr.y >= 0 && fr.x + fr.w <= s.sheetW && fr.y + fr.h <= s.sheetH && fr.w === s.frameW && fr.h === s.frameH && fr.duration > 0, `${id}/${an}: rect/duration`);
          if (hitbox !== undefined) need((fr.hitbox !== undefined) === hitbox, `${id}/${an}: hitbox ${hitbox ? 'missing (--hitbox)' : 'present without --hitbox'}`);
          if (fr.hitbox !== undefined) need(fr.hitbox === null || inFrame(fr.hitbox, fr.w, fr.h), `${id}/${an}: hitbox outside the frame`);
          if (fr.events !== undefined) need(Array.isArray(fr.events) && fr.events.every((e) => typeof e.type === 'string' && e.x >= 0 && e.x < fr.w && e.y >= 0 && e.y < fr.h), `${id}/${an}: event outside the frame`);
        }
      }
      if (man.minorVersion >= 1 && poses.includes('cast')) for (const d of SE.Poses.DIRS) {
        const ev = s.animations[`cast_${d}`].frames.flatMap((fr, i) => (fr.events || []).map((e) => [i, e.type]));
        need(ev.length === 1 && ev[0][0] === SE.Poses.POSES.cast.release && ev[0][1] === 'release', `${id}/${label2}/cast_${d}: release event`);
      }
    }
  }
  const e = man.env; const ed = pngSize(e.sheet);
  need(ed && ed.w === e.sheetW && ed.h === e.sheetH, 'env: atlas size');
  need(Object.keys(e.items).length === SE.Env.list.length, 'env: item count');
  const boxes = [];
  for (const [id, it] of Object.entries(e.items)) for (const fr of it.frames) {
    need(fr.x >= 0 && fr.y >= 0 && fr.x + fr.w <= e.sheetW && fr.y + fr.h <= e.sheetH, `env ${id}: rect outside the atlas`);
    boxes.push([id, fr]);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i][1], b = boxes[j][1];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) need(false, `env: ${boxes[i][0]} overlaps ${boxes[j][0]}`);
  }
  for (const [name, v] of Object.entries(man.vfx || {})) for (const label2 of Object.values(SIZES)) {
    const s = v.sizes[label2], dim = s && pngSize(s.sheet);
    need(dim && dim.w === s.sheetW && dim.h === s.sheetH, `vfx ${name}/${label2}: sheet size mismatch`); if (!s) continue;
    const want = SE.Vfx.list.reduce((n, fx) => n + (SE.Vfx.EFFECTS[fx].dirs ? SE.Poses.DIRS.length : 1), 0);
    need(Object.keys(s.animations).length === want, `vfx ${name}/${label2}: animation count`);
    for (const [an, a] of Object.entries(s.animations)) {
      const E = SE.Vfx.EFFECTS[a.effect], W = E && E.size[label2 === '32x48' ? 'L' : 'S'];
      need(E && a.frames.length === E.frames.length && a.frameW === W && a.frameH === W, `vfx ${name}/${an}: frame count/size`);
      need(a.anchor.x >= 0 && a.anchor.x < a.frameW && a.anchor.y >= 0 && a.anchor.y < a.frameH, `vfx ${name}/${an}: anchor`);
      for (const fr of a.frames) {
        need(fr.x + fr.w <= s.sheetW && fr.y + fr.h <= s.sheetH && fr.w === a.frameW && fr.h === a.frameH && fr.duration > 0, `vfx ${name}/${an}: rect/duration`);
        if (fr.hitbox) need(inFrame(fr.hitbox, fr.w, fr.h), `vfx ${name}/${an}: hitbox outside the frame`);
        if (hitbox === false) need(fr.hitbox === undefined, `vfx ${name}/${an}: hitbox present without --hitbox`);
      }
    }
  }
}
// an unchanged manifest written by the version-1.0 exporter (one character from examples/characters.json); the
// PNGs are not committed, so sheet sizes are taken as declared
{
  const v10 = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/manifest-v1.0.json'), 'utf8')), dims = {};
  for (const ch of Object.values(v10.characters)) for (const s of Object.values(ch.sizes)) dims[s.sheet] = { w: s.sheetW, h: s.sheetH };
  dims[v10.env.sheet] = { w: v10.env.sheetW, h: v10.env.sheetH };
  checks++; if (v10.minorVersion !== undefined || v10.conventions.poses.includes('cast')) fail('fixtures/manifest-v1.0.json is not a 1.0 manifest');
  validateManifest(v10, (rel) => dims[rel], 'fixtures/manifest-v1.0.json', 1);
}
const { manifest, files } = buildAll();
validateManifest(manifest, (rel) => files[rel] && { w: files[rel].w, h: files[rel].h }, 'manifest (memory)', SE.PRESETS.length, false);
// --hitbox (two characters to keep the run short): every frame has one, and the default manifest is much smaller
let hitboxRatio = 0;
{
  const two = SE.PRESETS.slice(0, 2), hb = buildAll(two, undefined, { hitbox: true }), plain = buildAll(two);
  validateManifest(hb.manifest, (rel) => hb.files[rel] && { w: hb.files[rel].w, h: hb.files[rel].h }, 'manifest --hitbox (memory)', 2, true);
  const size = (m) => JSON.stringify(m, null, 1).length;
  hitboxRatio = size(plain.manifest) / size(hb.manifest);
  checks++; if (hitboxRatio > 0.75) fail(`default manifest is ${(hitboxRatio * 100).toFixed(0)}% of the --hitbox one: hitboxes should be off by default`);
}
JSON.parse(JSON.stringify(manifest));

const outDir = path.join(HERE, 'export'), mf = path.join(outDir, 'manifest.json');
let disk = 'not present (run export-sheet.mjs)';
if (fs.existsSync(mf)) {
  const man = JSON.parse(fs.readFileSync(mf, 'utf8'));
  const readPng = (rel) => {
    const p = path.join(outDir, rel); if (!fs.existsSync(p)) return null;
    const b = fs.readFileSync(p);
    if (b.readUInt32BE(0) !== 0x89504e47) return null;
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  };
  validateManifest(man, readPng, 'export/manifest.json', SE.PRESETS.length, man.conventions.hitbox !== undefined);
  checks++; if (JSON.stringify(man) !== JSON.stringify(manifest)) fail('export/manifest.json is stale: run export-sheet.mjs again');
  disk = 'valid';
}

const ms = Date.now() - t0;
console.log(`Pixel Sprite Lab self-check`);
console.log(`  characters: ${SE.PRESETS.length} presets + ${EXAMPLES.length} examples x ${SE.Poses.list.length} poses x ${SE.Poses.DIRS.length} directions x ${Object.keys(SIZES).length} sizes = ${combos} frames rendered`);
console.log(`  vfx: ${Object.keys(SE.Vfx.ELEMENTS).length} elements + 1 custom colour x ${SE.Vfx.list.length} effects x 2 sizes = ${vfxFrames} frames rendered`);
console.log(`  environment: ${SE.Env.list.length} items, ${envFrames} frames`);
console.log(`  manifest: memory valid=${!fails.some((f) => f.startsWith('manifest (memory)'))}, 1.0 fixture valid=${!fails.some((f) => f.startsWith('fixtures/'))}, --hitbox valid=${!fails.some((f) => f.startsWith('manifest --hitbox'))} (default is ${(hitboxRatio * 100).toFixed(0)}% of its size), disk ${disk}`);
console.log(`  checks: ${checks}, failed: ${fails.length}, time ${ms} ms`);
console.log(fails.length ? 'RESULT: FAIL' : 'RESULT: PASS');
process.exit(fails.length ? 1 : 0);
