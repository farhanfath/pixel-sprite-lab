// npm run fx-sheets -- [--pixelfx <path to a pixelfx clone>] [--only id,id] [--check]
// Our original sheet effects (lib 'spritelab') are drawn by skills/pixel-sprite-lab/fx-forge.mjs and need nothing else:
// without --pixelfx only they are rendered (npm test renders them again too). The pixelfx ones (lib 'pixelfx') need the clone.
// Renders the pixelfx sheet effects (engine/vfx-sheet.js SHEETS) with pixelfx's own tools/render.mjs and adapts them for Sprite Lab:
//   our element ramp + white as the palette, 15 fps, 1:1, facing right; straight alpha (pixelfx's sheet writer premultiplies,
//   which darkens the glow's edge on a Mix blend); alpha < 12 dropped, translucent pixels in steps of 8; colours far from every ramp hue (pixelfx's own smoke
//   and spark ramps, which the palette option does not reach) turned grey at the same lightness; frames before the registry's `from` and leading empty frames dropped; cut to the registry's length with the last two frames
//   fading out (a one-shot ends empty); cropped to the pixels the effect uses (+1 px); events from act.hits (else the frames
//   the registry names) as impact/tick on the pivot; hitStop/shake suggested from act.hits (else from our skill preset).
// Writes skills/pixel-sprite-lab/fx-sheets/<id>.png + <id>.json, fx-sheets/NOTICE.md and third_party/pixelfx/{LICENSE,NOTICE.md}.
// Nothing from pixelfx is copied into the repo except those notices; nothing is installed. --check renders into a temporary
// folder and fails if any byte differs from the committed sheets (pixelfx output is deterministic for a seed).
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { decodePNG, sha1, checkSheet, readSheet, rampHues, offHue } from '../skills/pixel-sprite-lab/fx-sheets.mjs';
import { forgeSheet } from '../skills/pixel-sprite-lab/fx-forge.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SE = createRequire(import.meta.url)(path.join(ROOT, 'skills/pixel-sprite-lab/engine/node-load.cjs'));
const PIN = '5294518ce7c72e48b6100a744596e0acf57f2826';  // the pixelfx commit the sheets were made from (v0.3.1)
const SEEDS = { 'explosions/small-explosion': 7, 'fire/fire-ring': 6, 'ice/icicle-fall': 4, 'lightning/lightning-strike': 5, 'nature/acid-splash': 6, 'holy/holy-pillar': 3, 'impacts/hit-spark': 4 };

const args = process.argv.slice(2), flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const PFX = flag('--pixelfx'), check = args.includes('--check');
const ids = flag('--only') ? flag('--only').split(',') : PFX ? SE.VfxSheet.list : SE.VfxSheet.own;
for (const id of ids) if (!SE.VfxSheet.SHEETS[id]) { console.error(`unknown sheet effect: ${id}`); process.exit(2); }
const needPfx = ids.some((id) => SE.VfxSheet.SHEETS[id].lib === 'pixelfx');
if (needPfx && (!PFX || !fs.existsSync(path.join(PFX, 'tools/render.mjs')))) {
  console.error('Usage: node scripts/render-fx-sheets.mjs --pixelfx <pixelfx clone> [--only id,id] [--check]\n  (git clone https://github.com/patch-gg/pixelfx && git -C pixelfx checkout ' + PIN.slice(0, 7) + ')\n  Without --pixelfx only our own sheets render: ' + SE.VfxSheet.own.join(', '));
  process.exit(2);
}
const git = needPfx ? spawnSync('git', ['-C', PFX, 'rev-parse', 'HEAD'], { encoding: 'utf8' }) : {}, commit = (git.stdout || '').trim();
if (needPfx && commit !== PIN) { console.error(`pixelfx clone is at ${commit || '(not a git checkout)'}, the sheets are pinned to ${PIN.slice(0, 7)}: git -C ${PFX} checkout ${PIN.slice(0, 7)}`); process.exit(2); }
const OUT = check ? fs.mkdtempSync(path.join(os.tmpdir(), 'fx-sheets-')) : path.join(ROOT, 'skills/pixel-sprite-lab/fx-sheets');
const FPS = SE.VfxSheet.FPS, STEP = Math.round(1000 / FPS);

function render(id) {
  if (SE.VfxSheet.SHEETS[id].lib === 'spritelab') { const f = forgeSheet(id); const sz = SE.VfxSheet.info(f.json).frameSize; return { png: f.png, json: f.json, from: { frames: f.frames.length, size: sz, start: 0 } }; }
  const R = SE.VfxSheet.SHEETS[id], ramp = SE.VfxSheet.ramp(R.element), seed = SEEDS[R.src];
  const opts = { palette: ramp };
  for (const [k, v] of Object.entries(R.opts || {})) opts[k] = v === 'ramp' ? ramp : v === 'dark' ? ramp[0] : v;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pixelfx-'));
  try {
    const r = spawnSync(process.execPath, ['tools/render.mjs', R.src, '--sheet', '--fps', String(FPS), '--seed', String(seed), '--opts', JSON.stringify(opts), '--out', tmp], { cwd: PFX, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`pixelfx render.mjs ${R.src} failed: ${r.stderr || r.stdout}`);
    const name = R.src.split('/')[1], dir = path.join(tmp, R.src);
    const src = JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8')), img = decodePNG(fs.readFileSync(path.join(dir, `${name}.png`)));
    const px = src.meta.pixelfx, [W, H] = px.frameSize;
    if (px.fps !== FPS) throw new Error(`${R.src}: rendered at ${px.fps} fps`);
    // frames as straight-alpha RGBA; pixelfx's sheet stores colour * alpha
    let frames = src.frames.map(({ frame: f }) => {
      const d = new Uint8Array(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const s = ((f.y + y) * img.w + f.x + x) * 4, o = (y * W + x) * 4, a = img.data[s + 3];
        if (a < 12) continue;
        // translucent glow in steps of 8 (alpha and colour): invisible at 1:1, about a third smaller as PNG; opaque pixels stay exact
        const q = a < 255 ? 8 : 1;
        for (let c = 0; c < 3; c++) d[o + c] = Math.min(255, Math.round(Math.min(255, img.data[s + c] * 255 / a) / q) * q);
        d[o + 3] = a < 255 ? Math.min(248, Math.round(a / 8) * 8) : 255;
      }
      return d;
    });
    const empty = (d) => !d.some((v, i) => i % 4 === 3 && v), hues = rampHues(R.element);
    let lead = Math.min(R.from || 0, frames.length - 1); while (lead < frames.length - 1 && empty(frames[lead])) lead++;
    frames = frames.slice(lead);
    const n = Math.min(frames.length, Math.round(R.ms / 1000 * FPS));
    frames = frames.slice(0, n);
    for (const d of frames) for (let i = 0; i < d.length; i += 4) if (d[i + 3] && offHue(d[i], d[i + 1], d[i + 2], hues)) {
      const v = Math.round(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]); d[i] = d[i + 1] = d[i + 2] = v;
    }
    if (!empty(frames[n - 1])) { for (let i = 3; i < frames[n - 2].length; i += 4) frames[n - 2][i] >>= 1; frames[n - 1].fill(0); }
    // crop to the pixels used by any frame, 1 px clear on every side, the pivot inside
    let x0 = px.pivot[0], y0 = px.pivot[1], x1 = x0, y1 = y0;
    frames.forEach((d) => { for (let i = 3; i < d.length; i += 4) if (d[i]) { const p = (i - 3) / 4, x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
    x0--; y0--; x1++; y1++;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, pivot = [px.pivot[0] - x0, px.pivot[1] - y0];
    const cols = Math.min(n, Math.max(1, Math.ceil(Math.sqrt((n * h) / w)))), rows = Math.ceil(n / cols);
    const sheet = new Uint8Array(cols * w * rows * h * 4), SW = cols * w;
    frames.forEach((d, i) => {
      const fx = (i % cols) * w, fy = Math.floor(i / cols) * h;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const sx = x0 + x, sy = y0 + y; if (sx < 0 || sy < 0 || sx >= W || sy >= H) continue;
        const s = (sy * W + sx) * 4, o = ((fy + y) * SW + fx + x) * 4;
        for (let c = 0; c < 4; c++) sheet[o + c] = d[s + c];
      }
    });
    const png = Buffer.from(SE.Atlas.encodePNG(SW, rows * h, sheet, (b) => zlib.deflateSync(b, { level: 9 })));
    // events: act.hits (effect time, s) -> frames; hits cut off with the tail are dropped. No act: the registry's frames.
    const act = px.act, hits = (act ? act.hits.map((x) => ({ ...x, f: Math.round(x.t * FPS) - lead })) : (R.hits || [lead]).map((f) => ({ f: f - lead }))).filter((x) => x.f >= 0 && x.f < n - 1);
    if (!hits.length) throw new Error(`${id}: no hit left after the cut`);
    const preset = R.skill && SE.Skills.byId(R.skill), h0 = act && act.hits[0];
    const hitStop = h0 ? Math.round((h0.freeze || 0) * 1000) : preset ? preset.hitStop : 0;
    const shake = h0 ? { amp: Math.round(h0.amp || 0), ms: Math.round((h0.shake || 0) * 1000) } : preset ? { ...preset.shake } : { amp: 0, ms: 0 };
    const json = {
      frames: frames.map((_, i) => {
        const ev = hits.filter((x) => x.f === i).map(() => ({ type: R.hit, x: pivot[0], y: pivot[1] }));
        return { frame: { x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h }, duration: STEP, ...(ev.length && { events: ev.slice(0, 1) }) };
      }),
      meta: {
        image: `${id}.png`, size: { w: SW, h: rows * h }, frameTags: [{ name: id, from: 0, to: n - 1, direction: 'forward' }],
        pixelfx: { id: R.src, fps: FPS, loop: false, frames: n, frameSize: [w, h], pivot, columns: cols },
        spriteLab: {
          format: 'pixel-sprite-vfx-sheet', version: 1, element: R.element, skill: R.skill, ramp, hitStop, shake,
          source: { lib: 'pixelfx', repo: 'https://github.com/patch-gg/pixelfx', commit, effect: R.src, seed, opts: R.opts || {}, license: 'MIT', notice: 'NOTICE.md' },
          sha1: sha1(png)
        }
      }
    };
    return { png, json, from: { frames: src.frames.length, size: [W, H], start: lead } };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

const LICENSE = needPfx ? fs.readFileSync(path.join(PFX, 'LICENSE'), 'utf8') : '', NOTICE = needPfx ? fs.readFileSync(path.join(PFX, 'NOTICE.md'), 'utf8') : '';
const noticeMd = `# Sheet effects: third-party notice

The sheets in this folder were rendered from [pixelfx](https://github.com/patch-gg/pixelfx) (commit \`${PIN.slice(0, 7)}\`)
by \`scripts/render-fx-sheets.mjs\`, with Sprite Lab's element colours. No pixelfx code or font is included.
pixelfx is MIT licensed; its licence and notice follow. Credit them when you ship these sheets in a game.

| Sheet | pixelfx effect | Element |
|---|---|---|
${SE.VfxSheet.pixelfx.map((id) => `| \`${id}\` | ${SE.VfxSheet.SHEETS[id].src} | ${SE.VfxSheet.SHEETS[id].element} |`).join('\n')}

## pixelfx LICENSE

\`\`\`
${LICENSE.trim()}
\`\`\`

## pixelfx NOTICE.md

${NOTICE.trim().replace(/^# Notices\s*/, '')}
`;

let bad = 0;
fs.mkdirSync(OUT, { recursive: true });
for (const id of ids) {
  const r = render(id);
  fs.writeFileSync(path.join(OUT, `${id}.png`), r.png);
  fs.writeFileSync(path.join(OUT, `${id}.json`), JSON.stringify(r.json, null, 1));
  const m = SE.VfxSheet.info(r.json), ev = r.json.frames.flatMap((f, i) => (f.events || []).map((e) => `${e.type}@${i}`));
  const errs = checkSheet(readSheet(id, OUT), needPfx ? noticeMd : null);
  console.log(`${id.padEnd(15)} ${(r.json.meta.spriteLab.source.lib === 'pixelfx' ? r.json.meta.spriteLab.source.effect : 'fx-forge (ours)').padEnd(28)} ${r.from.frames} -> ${m.frames} frames from ${r.from.start}, ${r.from.size.join('x')} -> ${m.frameSize.join('x')}, ${(r.png.length / 1024).toFixed(1)} KB, ${ev.join(' ')}${errs.length ? '\n  ' + errs.join('\n  ') : ''}`);
  if (errs.length) bad++;
  if (check) {
    const committed = path.join(ROOT, 'skills/pixel-sprite-lab/fx-sheets');
    // JSON compared with LF line ends: a Windows checkout may have turned them into CRLF
    const read = (d, f) => { const b = fs.readFileSync(path.join(d, f)); return f.endsWith('.json') ? Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')) : b; };
    for (const f of [`${id}.png`, `${id}.json`]) if (!fs.existsSync(path.join(committed, f)) || !read(committed, f).equals(read(OUT, f))) { console.log(`  DIFFERS from the committed ${f}`); bad++; }
  }
}
if (check) fs.rmSync(OUT, { recursive: true, force: true });
else if (needPfx) {
  fs.writeFileSync(path.join(OUT, 'NOTICE.md'), noticeMd);
  const tp = path.join(ROOT, 'third_party/pixelfx');
  fs.mkdirSync(tp, { recursive: true });
  fs.writeFileSync(path.join(tp, 'LICENSE'), LICENSE);
  fs.writeFileSync(path.join(tp, 'NOTICE.md'), NOTICE);
}
console.log(bad ? `FAIL: ${bad} problem(s)` : check ? 'OK: renders match the committed sheets byte for byte' : `OK: ${ids.length} sheet(s) written to ${path.relative(ROOT, OUT)}`);
process.exit(bad ? 1 : 0);
